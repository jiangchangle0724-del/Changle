import { LINE_ASK, LINE_OK, type ClientMsg, type ErrorCode, type ServerMsg } from "../shared/protocol";
import { wsUrl } from "./config";
import { sessionToken } from "../lib/api";
import { phoneKey } from "./phone";
import { helloLook } from "./table/look";

export type Status = "connecting" | "open" | "reconnecting" | "stopped";
/** `voted`, with "kicked": it was the table's vote (shared/vote.ts) */
export type Stop = { kind: "error"; code: ErrorCode; voted?: boolean } | { kind: "replaced" } | { kind: "left" };

type Handlers = {
  onStatus: (s: Status) => void;
  onMessage: (m: ServerMsg) => void;
  onStop: (why: Stop) => void;
  onOffset: (ms: number) => void;
  /** a binary message (the DJ booth's song files, passed on by the rooms server to a big screen) */
  onBytes?: (data: ArrayBuffer) => void;
  /**
   * Whether what this phone shows is known to be current. False from the moment the page is hidden
   * (locked, another app) or the line is lost: the table may have moved on without us hearing.
   * True again once the server has answered on the same line (so everything it sent before has
   * arrived), or a fresh view has come down a new line.
   */
  onFresh?: (fresh: boolean) => void;
};

const PING_MS = 15_000;
const SILENT_MS = 40_000;
// While the page is on screen it asks every few seconds whether the line is still up (LINE_ASK: the
// answer costs the table nothing). No answer for this long: it's down, whatever the phone thinks.
const ASK_MS = 4_000;
const LOST_MS = 9_500;
// The table says something back to every move. Not a word in this long, to it or anything else: down as well.
const ANSWER_MS = 4_000;
// with those answers coming, the clock needs setting only now and then
const CLOCK_MS = 60_000;
// Nobody says when an attempt to connect has come to nothing (a phone at the edge of its Wi-Fi, or
// between that and mobile data): not through in this long, it's given up and begun again. The next
// ones in a row have longer: a network that slow still gets in.
const KNOCK_MS = [6_000, 9_000, 14_000];

/** How this phone's 团子 looks (`h: null`, nothing on its head, goes without saying). */
function lookOf() {
  const { c, h } = helloLook();
  return { ...(c !== undefined ? { c } : {}), ...(h ? { h } : {}) };
}

/**
 * One phone's line to its table. Says hello on every (re)connect, keeps the clock in step
 * with the server, and comes back on its own after the phone sleeps or the network drops.
 */
export class RoomSocket {
  private ws: WebSocket | null = null;
  private attempts = 0;
  private retryTimer: number | null = null;
  private pingTimer: number | null = null;
  private watchdog: number | null = null;
  private askTimer: number | null = null;
  private knockTimer: number | null = null;
  /** attempts in a row that came to nothing without a word */
  private hung = 0;
  /** this line has answered a LINE_ASK (a rooms server from before it never does) */
  private quick = false;
  /** till when only a better answer sets the clock (`clock`) */
  private closely = 0;
  private pinged = 0;
  /** just back on screen: the line gets this long to answer before it counts as down */
  private patience = 0;
  private stopped = false;
  private bestRtt = Infinity;
  private lastHeard = 0;
  private queue: ClientMsg[] = [];
  /** moves sent down this line, and nothing heard since */
  private unheard: (() => void)[] = [];
  /** the ping whose answer makes the view current again (see Handlers.onFresh), while one is wanted */
  private freshAsk: number | null = null;
  private fresh = true;
  status: Status = "connecting";

  constructor(
    private code: string,
    private pid: string,
    private name: string,
    private create: boolean,
    private h: Handlers,
    /** a big screen (TV or computer) watching the table, and the game it opens with */
    private as: { screen?: boolean; game?: string } = {},
  ) {}

  start() {
    this.stopped = false;
    document.addEventListener("visibilitychange", this.onVisible);
    window.addEventListener("online", this.onOnline);
    window.addEventListener("offline", this.onOffline);
    this.open();
  }

  stop(why?: Stop) {
    if (this.stopped) return;
    this.stopped = true;
    this.clearTimers();
    document.removeEventListener("visibilitychange", this.onVisible);
    window.removeEventListener("online", this.onOnline);
    window.removeEventListener("offline", this.onOffline);
    const ws = this.ws;
    this.ws = null;
    try {
      ws?.close(1000, "bye");
    } catch {
      /* already closed */
    }
    this.setStatus("stopped");
    if (why) this.h.onStop(why);
  }

  /**
   * Send now if the line is up; actions taken while reconnecting wait (a few) for it. `lost`: called when the line
   * turns out to have been down already, so this can't have got there. A line can die without a word (a phone between
   * its Wi-Fi and mobile data): everything looks as ever, and what is tapped goes nowhere.
   */
  send(msg: ClientMsg, lost?: () => void) {
    const ws = this.ws;
    if (ws && ws.readyState === WebSocket.OPEN && this.status === "open") {
      ws.send(JSON.stringify(msg));
      if (lost) {
        const at = Date.now();
        this.unheard.push(lost);
        window.setTimeout(() => {
          if (!this.stopped && this.ws === ws && this.lastHeard < at) this.drop();
        }, ANSWER_MS);
      }
      return true;
    }
    if (msg.t === "act" && this.queue.length < 8) this.queue.push(msg);
    return false;
  }

  /** Send bytes now if the line is up (else nothing: the caller tries again). */
  sendBytes(data: ArrayBuffer) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.status !== "open") return false;
    this.ws.send(data);
    return true;
  }

  /** Bytes sent but not yet on their way (the caller waits for a big file to drain). */
  get buffered() {
    return this.ws?.bufferedAmount ?? 0;
  }

  rename(name: string) {
    this.name = name;
  }

  /** Say hello again on the open line (after signing in or out, so the seat shows the right face). */
  rehello() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.status === "open") this.sayHello(this.ws);
  }

  private sayHello(ws: WebSocket) {
    // signed in? the table learns who you are (face, history) from the session, never from the name
    const auth = sessionToken() || undefined;
    if (this.as.screen) {
      ws.send(JSON.stringify({ t: "hello", pid: this.pid, name: "", create: this.create, screen: true, game: this.as.game, many: true } satisfies ClientMsg));
      return;
    }
    ws.send(JSON.stringify({ t: "hello", pid: this.pid, name: this.name, create: this.create, auth, key: phoneKey() || undefined, look: lookOf(), many: true } satisfies ClientMsg));
  }

  /** Try again right away (after "opened elsewhere", or a tap on the banner). */
  kick() {
    if (this.stopped) return;
    this.attempts = 0;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ping();
      return;
    }
    this.clearRetry();
    this.hung = 0;
    this.open();
  }

  private setStatus(s: Status) {
    if (this.status === s) return;
    this.status = s;
    this.h.onStatus(s);
  }

  private setFresh(fresh: boolean) {
    if (!fresh) this.freshAsk = null;
    if (this.fresh === fresh) return;
    this.fresh = fresh;
    this.h.onFresh?.(fresh);
  }

  private open() {
    if (this.stopped) return;
    this.clearTimers();
    // (an attempt still out when a new one is asked for: it's let go, or it would open a line nobody uses)
    const old = this.ws;
    this.ws = null;
    try {
      old?.close();
    } catch {
      /* gone */
    }
    this.setStatus(this.attempts === 0 ? "connecting" : "reconnecting");
    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl(this.code));
    } catch {
      this.retry();
      return;
    }
    this.ws = ws;
    ws.binaryType = "arraybuffer";
    this.knockTimer = window.setTimeout(() => {
      if (this.ws !== ws) return;
      this.hung += 1;
      this.drop();
    }, KNOCK_MS[Math.min(this.hung, KNOCK_MS.length - 1)]);
    ws.onopen = () => {
      if (this.ws !== ws) return;
      if (this.knockTimer !== null) window.clearTimeout(this.knockTimer);
      this.knockTimer = null;
      this.hung = 0;
      this.lastHeard = Date.now();
      this.quick = false;
      this.sayHello(ws);
      this.ping();
      this.pingTimer = window.setInterval(() => {
        if (!this.quick || Date.now() - this.pinged > CLOCK_MS - 1000) this.ping();
      }, PING_MS);
      this.askTimer = window.setInterval(() => {
        if (document.visibilityState === "visible" && ws.readyState === WebSocket.OPEN) ws.send(LINE_ASK);
      }, ASK_MS);
      this.watchdog = window.setInterval(() => {
        const now = Date.now();
        const watched = this.quick && document.visibilityState === "visible" && now > this.patience;
        if (now - this.lastHeard > (watched ? LOST_MS : SILENT_MS)) this.drop();
      }, 1000);
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      this.lastHeard = Date.now();
      this.unheard = [];
      if (e.data === LINE_OK) {
        this.quick = true;
        return;
      }
      if (e.data instanceof ArrayBuffer) {
        this.h.onBytes?.(e.data);
        return;
      }
      let said: ServerMsg | ServerMsg[];
      try {
        said = JSON.parse(String(e.data)) as ServerMsg | ServerMsg[];
      } catch {
        return;
      }
      // (at a big table what comes thick and fast comes several at once: worker/index.ts, `tell`)
      if (!Array.isArray(said)) take(said);
      else for (const msg of said) if (this.ws === ws) take(msg);
    };
    const take = (msg: ServerMsg) => {
      if (msg.t === "pong") {
        const rtt = Date.now() - msg.c;
        if (Date.now() > this.closely) this.bestRtt *= 1.15; // let a better path win later
        if (rtt <= this.bestRtt) {
          this.bestRtt = rtt;
          this.h.onOffset(msg.s - (msg.c + rtt / 2));
        }
        // the line answered after the page came back: whatever the table sent while we were away
        // has arrived before this (the same line keeps its order), so the view is current
        if (this.freshAsk !== null && msg.c >= this.freshAsk) {
          this.freshAsk = null;
          this.setFresh(true);
        }
        return;
      }
      if (msg.t === "error") {
        this.stop({ kind: "error", code: msg.code, voted: msg.voted });
        return;
      }
      if (msg.t === "room") {
        if (this.status !== "open") {
          this.attempts = 0;
          this.create = false; // only the very first hello opens a table
          this.setStatus("open");
          const waiting = this.queue.splice(0);
          for (const m of waiting) ws.send(JSON.stringify(m));
        }
        if (this.bestRtt === Infinity) this.h.onOffset(msg.now - Date.now());
      }
      this.h.onMessage(msg);
      // a view down a new line is current by definition (the hand-off waits for it: the message
      // handler has seen it already)
      if (msg.t === "room" && this.freshAsk === null && !this.fresh) this.setFresh(true);
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.clearTimers();
      if (this.stopped) return;
      if (e.code === 4000) {
        this.stop({ kind: "replaced" });
        return;
      }
      if (e.code === 4001) {
        this.stop({ kind: "error", code: "kicked" });
        return;
      }
      if (e.code === 4004) return; // the error message already stopped us
      this.retry();
    };
    ws.onerror = () => {
      /* onclose follows */
    };
  }

  /**
   * Something's about to be timed to a few hundredths of a second (打碟's 教她踩拍子): the clock set by the best of a few answers. The one
   * from when the page opened, the page busy and the phone too, can be a tenth of a second out.
   */
  clock() {
    this.closely = Date.now() + 2500;
    for (let k = 0; k < 7; k++) window.setTimeout(() => this.ping(), k * 200);
  }

  private ping() {
    this.pinged = Date.now();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: "ping", c: Date.now() } satisfies ClientMsg));
  }

  /** A socket that went quiet (the phone slept through it): close it and dial again. */
  private drop() {
    const ws = this.ws;
    this.ws = null;
    this.clearTimers();
    try {
      ws?.close();
    } catch {
      /* gone */
    }
    this.retry(true);
  }

  private retry(now = false) {
    if (this.stopped) return;
    this.attempts += 1;
    this.setStatus("reconnecting");
    this.setFresh(false);
    this.unheard.splice(0).forEach((lost) => lost());
    const delay = now ? 150 : Math.min(8000, 300 * Math.pow(1.9, this.attempts - 1)) * (0.8 + Math.random() * 0.4);
    this.clearRetry();
    this.retryTimer = window.setTimeout(() => this.open(), delay);
  }

  private onVisible = () => {
    if (this.stopped) return;
    if (document.visibilityState !== "visible") {
      // locked or put away: the table may move on while this phone hears nothing (the screen it
      // shows when it wakes is the old one for a moment: taps made on it wait, see onFresh)
      this.setFresh(false);
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.setFresh(false);
      this.attempts = 0;
      this.hung = 0;
      this.clearRetry();
      this.open();
      return;
    }
    // the socket may be a ghost after sleep: if nothing answers soon, redial. Its answer, when it
    // comes, is also what makes the view current again
    const asked = Date.now();
    this.patience = asked + LOST_MS;
    this.freshAsk = asked;
    this.ping();
    window.setTimeout(() => {
      if (!this.stopped && this.lastHeard < asked) this.drop();
    }, 3500);
  };

  /** The network's back: an attempt from before it is lost with the old one. */
  private onOnline = () => {
    if (this.ws?.readyState !== WebSocket.OPEN) this.kick();
  };

  /** The phone itself says it has no network: no need to wait and see. */
  private onOffline = () => {
    if (!this.stopped && this.ws) this.drop();
  };

  private clearRetry() {
    if (this.retryTimer !== null) window.clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  private clearTimers() {
    this.clearRetry();
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    if (this.watchdog !== null) window.clearInterval(this.watchdog);
    if (this.askTimer !== null) window.clearInterval(this.askTimer);
    if (this.knockTimer !== null) window.clearTimeout(this.knockTimer);
    this.knockTimer = null;
    this.pingTimer = null;
    this.watchdog = null;
    this.askTimer = null;
  }
}
