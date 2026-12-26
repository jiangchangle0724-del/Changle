/**
 * 房间的 WebSocket：断了自己回来（退避 0.4、0.8、1.6、最多 2 秒），房间说结束就不再试。
 * 手机网络回来（浏览器的 online 事件）就马上重连，不等退避：关 Wi-Fi 再开要 5 秒内回来，
 * 断网 4 秒时退避已经排到几秒以后，光等它会超时。
 *
 * 断了不一定有人说（12-24，藏在人群里那边碰到的，主站 `site/src/online/socket.ts` 是同一套）：
 * - 去连的那一下卡住（有网但不通：走到 Wi-Fi 边上、Wi-Fi 换流量），浏览器自己要一两分钟才放弃。KNOCK_MS 还没连上就不等了，
 *   重来；接连几次的多等一会儿，网真的很慢的也进得来。
 * - 连着的那条其实已经不通。页面亮着的时候每 ASK_MS 问一声「?」，房间自动回「!」（不叫醒房间），LOST_MS 什么都没听到就当断了。
 *   老的房间服务器不会回，所以回过一次才算数。
 * - 从别的 App 回来、解开锁屏，那条多半已经死了：马上问一声，WAKE_MS 没有回音就重连。手机说自己没网了，马上当断了。
 */
import { LINE_ASK, LINE_OK, type ClientMsg, type ServerMsg } from './protocol';

const KNOCK_MS = [6_000, 9_000, 14_000];
const ASK_MS = 4_000;
const LOST_MS = 9_500;
const WAKE_MS = 3_500;
/** 隔这么久才看一眼的，是页面自己卡住了（下东西、手机太慢），不是没人说话。 */
const STALL_MS = 3_000;

export function wsUrl(code: string, params: Record<string, string>, base = location.origin): string {
  const u = new URL(`/hang-on/api/rooms/${code}/ws`, base);
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  u.search = new URLSearchParams(params).toString();
  return u.toString();
}

type Timer = ReturnType<typeof setTimeout>;
const hidden = (): boolean => typeof document !== 'undefined' && document.visibilityState === 'hidden';

export class RoomSocket {
  private ws: WebSocket | null = null;
  private tries = 0;
  private stopped = false;
  private timer: Timer | null = null;
  /** 跟着现在这条走的几个钟：去连等多久、一秒看一眼、刚回来等回音。 */
  private knock: Timer | null = null;
  private beat: ReturnType<typeof setInterval> | null = null;
  private wake: Timer | null = null;
  /** 接连几次去连都没有下文。 */
  private hung = 0;
  /** 上一次说的是连上了还是断了：断着的时候一次次重来，不重复说。 */
  private told: boolean | null = null;
  /** 最后一次听到房间的声音、最后一次问、最后一次看；这条线回过「!」没有。 */
  private heard = 0;
  private asked = 0;
  private looked = 0;
  private answers = false;

  constructor(
    private readonly url: () => string,
    private readonly onMsg: (m: ServerMsg) => void,
    private readonly onStatus: (open: boolean) => void,
  ) {
    if (typeof globalThis.addEventListener === 'function') {
      globalThis.addEventListener('online', this.onOnline);
      globalThis.addEventListener('offline', this.onOffline);
    }
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisible);
    this.open();
  }

  /** 网回来了、人回来了：断网时开的那条可能卡在连接中，扔掉重开。 */
  private readonly onOnline = (): void => {
    if (this.stopped || this.isOpen) return;
    this.letGo();
    this.tries = this.hung = 0;
    this.open();
  };
  private readonly onOffline = (): void => {
    if (!this.stopped && this.ws) this.drop();
  };
  private readonly onVisible = (): void => {
    if (this.stopped || hidden()) return;
    const ws = this.ws;
    if (ws?.readyState !== WebSocket.OPEN) return this.onOnline();
    // 收起来的那段时间没听到的不算；这一声「ping」老的房间服务器也会回
    const at = (this.heard = this.looked = performance.now());
    ws.send(JSON.stringify({ t: 'ping', id: 0 } satisfies ClientMsg));
    if (this.wake) clearTimeout(this.wake);
    this.wake = setTimeout(() => {
      if (this.ws === ws && this.heard === at) this.drop();
    }, WAKE_MS);
  };

  private open(): void {
    if (this.stopped) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url());
    } catch {
      this.retry();
      return;
    }
    this.ws = ws;
    this.answers = false;
    this.knock = setTimeout(() => {
      if (this.ws !== ws) return;
      this.hung++;
      this.drop();
    }, KNOCK_MS[Math.min(this.hung, KNOCK_MS.length - 1)]);
    ws.onopen = () => {
      if (this.ws !== ws) return;
      if (this.knock) clearTimeout(this.knock);
      this.knock = null;
      this.tries = this.hung = 0;
      this.heard = this.looked = performance.now();
      this.ask(ws);
      this.beat = setInterval(() => this.look(ws), 1000);
      this.tell(true);
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      this.heard = performance.now();
      if (e.data === LINE_OK) {
        this.answers = true;
        return;
      }
      let m: ServerMsg;
      try {
        m = JSON.parse(String(e.data)) as ServerMsg;
      } catch {
        return;
      }
      if (m.t === 'fatal') this.stopped = true;
      this.onMsg(m);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.letGo();
      this.tell(false);
      this.retry();
    };
    ws.onerror = () => {
      // onclose 紧跟着来
    };
  }

  private ask(ws: WebSocket): void {
    this.asked = performance.now();
    ws.send(LINE_ASK);
  }
  /** 一秒看一眼：这条还通不通。页面收起来的时候不问也不算（手机会把钟调慢）。 */
  private look(ws: WebSocket): void {
    if (this.ws !== ws || ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (hidden() || now - this.looked > STALL_MS) this.heard = now;
    this.looked = now;
    if (hidden()) return;
    if (this.answers && now - this.heard > LOST_MS) this.drop();
    else if (now - this.asked >= ASK_MS) this.ask(ws);
  }

  /** 放开现在这条（它以后说什么都不听了）。 */
  private letGo(): void {
    const ws = this.ws;
    this.ws = null;
    for (const t of [this.timer, this.knock, this.beat, this.wake]) if (t) clearTimeout(t);
    this.timer = this.knock = this.beat = this.wake = null;
    try {
      ws?.close();
    } catch {
      // 已经关了
    }
  }
  /** 这条不通：不要了，马上再来。 */
  private drop(): void {
    this.letGo();
    this.tell(false);
    this.retry(150);
  }
  private tell(open: boolean): void {
    if (this.told === open) return;
    this.told = open;
    this.onStatus(open);
  }

  private retry(wait = Math.min(2000, 400 * 2 ** this.tries++)): void {
    if (this.stopped || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.open();
    }, wait);
  }

  send(m: ClientMsg): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(m));
    return true;
  }

  get isOpen(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /** 马上断开并立刻重连（改名字、测试「关 Wi-Fi 再开」用）。 */
  kick(): void {
    if (this.stopped) return;
    const had = !!this.ws;
    this.letGo();
    if (had) this.tell(false);
    this.tries = this.hung = 0;
    this.open();
  }

  close(): void {
    this.stopped = true;
    if (typeof globalThis.removeEventListener === 'function') {
      globalThis.removeEventListener('online', this.onOnline);
      globalThis.removeEventListener('offline', this.onOffline);
    }
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisible);
    this.letGo();
  }
}
