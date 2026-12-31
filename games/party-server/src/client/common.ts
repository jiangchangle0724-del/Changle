// What both pages share: the language, the room's WebSocket, clock sync and the screen wake lock.
import { estimateClockOffset, type ClockOffsetEstimate, type ClockProbe } from "../../../party-base/src/index";
import type { ClientMsg, Lang, ServerMsg } from "../shared/protocol";
import { keepStill } from "../../../../site/src/lib/still";

export type { Lang };

// A double tap never zooms. iPhone Safari honours touch-action (party.css gives it to every
// element) only on a tap near something that listens for clicks, so the page itself listens.
document.documentElement.addEventListener("click", () => {});
// (an iPhone draws whatever is pinned to the screen too high once a keyboard has gone: here the bar stays at its foot)
keepStill();

/** WeChat's own browser (a QR code scanned in WeChat opens there): the whole site starts in Chinese there. */
const inWeChat = () => /MicroMessenger/i.test(navigator.userAgent);

/** The phone's language, as the whole site goes by (Steve, 2026-11-14); in WeChat, Chinese; once switched, that. */
let lang: Lang = (() => {
  try {
    const saved = localStorage.getItem("party:lang");
    if (saved === "zh" || saved === "en") return saved;
  } catch {
    // (no storage: the browser's language decides)
  }
  return inWeChat() || /^zh/i.test(navigator.language) ? "zh" : "en";
})();

export const getLang = () => lang;
/** The page's language; `keep`: remembered for next time (the TV's, taken from its host, isn't). */
export function setLang(l: Lang, keep = true) {
  lang = l;
  document.documentElement.lang = l === "zh" ? "zh-CN" : "en";
  if (!keep) return;
  try {
    localStorage.setItem("party:lang", l);
  } catch {
    // fine: it just won't be remembered
  }
}
/** The text in the page's language. */
export const tr = (zh: string, en: string) => (lang === "zh" ? zh : en);

/** An element, with text set safely. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function wsUrl(code: string, params: Record<string, string>): string {
  return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/party/api/rooms/${code}/ws?${new URLSearchParams(params)}`;
}

/**
 * Nobody says when an attempt to connect has come to nothing (a phone at the edge of its Wi-Fi, or between that and
 * mobile data): the browser itself takes a minute or two. Not through in this long, it's given up and begun again.
 * The next ones in a row have longer: a network that slow still gets in. (As the site's own tables: site/src/online/socket.ts.)
 */
export const KNOCK_MS = [6_000, 9_000, 14_000];

/** The room's WebSocket. It comes back by itself after a drop, until the room says it's over. */
export class RoomSocket {
  private ws: WebSocket | null = null;
  private tries = 0;
  /** attempts in a row that came to nothing without a word */
  private hung = 0;
  private stopped = false;

  constructor(
    private readonly url: () => string,
    private readonly onMsg: (m: ServerMsg) => void,
    private readonly onStatus: (open: boolean) => void,
  ) {
    this.open();
  }

  private open() {
    const ws = new WebSocket(this.url());
    this.ws = ws;
    const knock = setTimeout(() => {
      if (this.ws !== ws || this.stopped) return;
      this.hung++;
      this.ws = null;
      ws.close();
      this.open();
    }, KNOCK_MS[Math.min(this.hung, KNOCK_MS.length - 1)]);
    ws.onopen = () => {
      clearTimeout(knock);
      this.hung = 0;
      this.tries = 0;
      this.onStatus(true);
    };
    ws.onmessage = (e) => {
      let m: ServerMsg;
      try {
        m = JSON.parse(String(e.data)) as ServerMsg;
      } catch {
        return;
      }
      if (m.t === "fatal") this.stopped = true;
      this.onMsg(m);
    };
    ws.onclose = () => {
      clearTimeout(knock);
      if (this.ws !== ws) return;
      this.onStatus(false);
      if (!this.stopped) setTimeout(() => this.open(), Math.min(5000, 400 * 2 ** this.tries++));
    };
  }

  send(m: ClientMsg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  /** For the checks: the connection drops and comes back after `ms`, as on bad Wi-Fi. */
  pause(ms: number) {
    const ws = this.ws;
    if (!ws) return;
    this.ws = null;
    this.onStatus(false);
    ws.close();
    setTimeout(() => {
      if (!this.stopped && !this.ws) this.open();
    }, ms);
  }

  get isOpen(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

/**
 * How this page's clock relates to another (the speaker's, for a phone; the room's, for the
 * speaker), NTP-style: pings out, the other clock's reading back, and party-base's
 * estimateClockOffset() over the recent probes, which keeps the ones with the shortest round trip.
 * remote ≈ performance.now() + estimate().offsetMs
 */
export class ClockSync {
  private probes: ClockProbe[] = [];
  private pending = new Map<number, number>();
  private nextId = 1;

  constructor(
    private readonly sendPing: (id: number) => void,
    private readonly keep = 16,
  ) {}

  ping(): void {
    const id = this.nextId++;
    this.pending.set(id, performance.now());
    if (this.pending.size > 32) this.pending.delete(this.pending.keys().next().value as number);
    this.sendPing(id);
  }

  /** A pong came: the other clock's reading when the ping got there (null: it isn't known yet). */
  pong(id: number, remoteAt: number | null): boolean {
    const receivedAt = performance.now();
    const sentAt = this.pending.get(id);
    this.pending.delete(id);
    if (sentAt === undefined || remoteAt === null) return false;
    this.probes.push({ sentAt, speakerAt: remoteAt, receivedAt });
    if (this.probes.length > this.keep) this.probes.shift();
    return true;
  }

  estimate(): ClockOffsetEstimate {
    return estimateClockOffset(this.probes);
  }

  get count(): number {
    return this.probes.length;
  }
}

/**
 * The changle.ca table these pages came from (`?table=`, the site's NetStage and TvStage send it;
 * docs/briefs/dance.md), or null when they were opened on their own. A table's number as the site
 * makes it.
 */
export const TABLE: string | null = (() => {
  const t = new URLSearchParams(location.search).get("table");
  return t && /^[A-Za-z0-9]{1,8}$/.test(t) ? t : null;
})();

/**
 * Back to that table: a phone to its page there (/t/TABLE); the stage to the page it came from, the
 * TV's (/tv/TABLE) or a phone that only watches (/t/TABLE). `over`: the room has ended, so first a
 * note for the table (`sessionStorage["dance.over"]`, the stage `"dance.over.tv"` too: the site's
 * cameBackFromEnd), which then takes everyone back to its lobby.
 */
export function tableUrl(stage = false): string | null {
  if (!TABLE) return null;
  let fromTv = false;
  try {
    fromTv = stage && new URL(document.referrer).pathname.replace(/\/$/, "") === `/tv/${TABLE}`;
  } catch {
    // no referrer: a phone's page
  }
  return fromTv ? `/tv/${TABLE}` : `/t/${TABLE}`;
}
export function backToTable(over: string | null, stage = false): void {
  const url = tableUrl(stage);
  if (!url) return;
  if (over)
    try {
      sessionStorage.setItem("dance.over", over);
      if (stage) sessionStorage.setItem("dance.over.tv", over);
    } catch {
      // no session storage: the table sees the room is over from its server
    }
  location.assign(url);
}

/** Keeps the screen on while the page is open (asked again when the page comes back into view). */
export class ScreenAwake {
  private lock: { release(): Promise<void> } | null = null;
  private wanted = false;

  constructor() {
    document.addEventListener("visibilitychange", () => {
      if (this.wanted && document.visibilityState === "visible") void this.request();
    });
  }

  async on(): Promise<boolean> {
    this.wanted = true;
    return this.request();
  }

  get held(): boolean {
    return this.lock !== null;
  }

  private async request(): Promise<boolean> {
    const wl = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void>; addEventListener(t: "release", f: () => void): void }> } }).wakeLock;
    if (!wl) return false;
    try {
      const lock = await wl.request("screen");
      lock.addEventListener("release", () => {
        if (this.lock === lock) this.lock = null;
      });
      this.lock = lock;
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * The room's one clock is the speaker page's, and this is it: milliseconds since 1970 by the
 * speaker's device (performance.timeOrigin plus performance.now()). Not performance.now() alone:
 * that starts again at 0 when the page reloads, and every time the room holds (the dance's beat 0,
 * when it ends) would jump with it. Within the page it never goes back; across a reload it carries
 * on. (Safari before 15 has no timeOrigin: the same thing from Date.now(), read once.)
 */
export const PAGE_ORIGIN = typeof performance.timeOrigin === "number" && performance.timeOrigin > 0 ? performance.timeOrigin : Date.now() - performance.now();
export const pageClock = () => PAGE_ORIGIN + performance.now();

/**
 * When a tap happened, on this page's performance.now() clock: the event's own time (the finger,
 * not the moment a busy page got round to it), unless the browser gives something else.
 */
export function tapTime(e: Event): number {
  const now = performance.now();
  const ts = e.timeStamp;
  return ts > 0 && now - ts >= 0 && now - ts < 1000 ? ts : now;
}

/** Speaker time shown as seconds with milliseconds (the last 5 digits of the seconds), for the side-by-side photo that measures sync. */
export const clockText = (ms: number) => ((ms / 1000) % 100000).toFixed(3);
