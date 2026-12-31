/**
 * 趁热打铁: the lines between the phones of one table. A star: everyone is linked to the hub. They find each other through the
 * rooms server and then talk straight from phone to phone (a WebRTC data channel, which loses a message now and then and
 * never waits for it). Whoever can't be reached that way, or not yet, goes through the server: a little later, and rarer.
 */
import { GAME, openWire, sealWire, TALK, WIRE_VERSION } from "../../shared/strike/wire";

/** Asked how a phone looks from outside, so that two in different homes can find each other (Cloudflare's, free, no account). On one Wi-Fi it isn't needed. */
const ICE: RTCConfiguration = { iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] };
/** Not through by then: once more, with longer to wait each time. */
const TRY_MS = [8_000, 12_000, 20_000, 40_000, 90_000];
/** A direct line that has said nothing for so long is not to be trusted: through the server until it speaks again. */
const DUMB_MS = 900;

type Talk = { n: number; o?: string; a?: string; c?: RTCIceCandidateInit | null };
type Far = { line: number; n: number; pc: RTCPeerConnection; fast: RTCDataChannel; sure: RTCDataChannel; early: RTCIceCandidateInit[]; set: boolean; open: boolean; heard: number };
export type StarOptions = {
  /** this phone's number at the table, the hub's, and whose turn at it this is */
  me: number;
  hub: number;
  term: number;
  /** through the server; false: that line is down too */
  post: (bytes: ArrayBuffer) => boolean;
  /** the game's own message from that phone, and whether it came straight */
  hear: (line: number, bytes: ArrayBuffer, direct: boolean) => void;
  /** somebody at this table has a newer page than this one */
  old?: () => void;
  /** tests: never straight */
  noDirect?: boolean;
};

export class Star {
  readonly o: StarOptions;
  private readonly far = new Map<number, Far>();
  private calls = 0;
  private tries = 0;
  private again = 0;
  private closed = false;

  constructor(o: StarOptions) {
    this.o = o;
    if (o.me !== o.hub && o.me >= 0 && o.hub >= 0) this.call();
    window.addEventListener("online", this.wake);
  }

  /** Is that phone linked straight, and has it been heard lately? */
  direct(line: number): boolean {
    const f = this.far.get(line);
    return !!f?.open && f.fast.readyState === "open" && performance.now() - f.heard < DUMB_MS;
  }
  /** How many are linked straight (for whoever wonders). */
  get links() {
    return [...this.far.values()].filter((f) => f.open).length;
  }

  /** Straight to that phone; false: not just now. `sure`: it must arrive (the whole table), however long it takes. */
  send(line: number, bytes: ArrayBuffer, sure = false): boolean {
    const f = this.far.get(line);
    const ch = sure ? f?.sure : f?.fast;
    if (!f?.open || ch?.readyState !== "open") return false;
    // (a line that can't keep up gets the next one: what is old is no use)
    if (!sure && ch.bufferedAmount > 40_000) return true;
    try {
      ch.send(bytes);
      return true;
    } catch {
      return false;
    }
  }
  /** Through the server, to several at once: it costs one message. */
  through(lines: number[], bytes: ArrayBuffer): boolean {
    return this.o.post(sealWire(GAME, this.o.term, lines, bytes));
  }

  /** What came from the server for this phone. */
  take(raw: ArrayBuffer) {
    const w = openWire(raw);
    if (!w || w.term !== (this.o.term & 255) || this.closed) return;
    if (w.version !== WIRE_VERSION) return void (w.version > WIRE_VERSION && this.o.old?.());
    if (w.kind === GAME) this.o.hear(w.from, w.body, false);
    else {
      let talk: Talk;
      try {
        talk = JSON.parse(new TextDecoder().decode(w.body)) as Talk;
      } catch {
        return;
      }
      void this.talk(w.from, talk).catch(() => {});
    }
  }

  private say(line: number, talk: Talk) {
    this.o.post(sealWire(TALK, this.o.term, [line], new TextEncoder().encode(JSON.stringify(talk))));
  }

  private make(line: number, n: number): Far {
    this.drop(line);
    const pc = new RTCPeerConnection(ICE);
    // both ends make both channels themselves: nothing to wait for
    const fast = pc.createDataChannel("hands", { ordered: false, maxRetransmits: 0, negotiated: true, id: 1 });
    const sure = pc.createDataChannel("table", { negotiated: true, id: 2 });
    fast.binaryType = sure.binaryType = "arraybuffer";
    const f: Far = { line, n, pc, fast, sure, early: [], set: false, open: false, heard: 0 };
    this.far.set(line, f);
    const mine = () => this.far.get(line) === f && !this.closed;
    pc.onicecandidate = (e) => mine() && e.candidate && this.say(line, { n, c: e.candidate.toJSON() });
    fast.onopen = () => {
      if (!mine()) return;
      f.open = true;
      f.heard = performance.now();
      this.tries = 0;
      window.clearTimeout(this.again);
    };
    const gone = () => {
      if (!mine()) return;
      f.open = false;
      if (this.o.me !== this.o.hub) this.later(600);
    };
    fast.onclose = gone;
    pc.onconnectionstatechange = () => (pc.connectionState === "failed" || pc.connectionState === "closed") && gone();
    fast.onmessage = sure.onmessage = (e: MessageEvent) => {
      if (!mine() || !(e.data instanceof ArrayBuffer)) return;
      f.heard = performance.now();
      this.o.hear(line, e.data, true);
    };
    return f;
  }

  /** A seat calls the hub. */
  private call() {
    window.clearTimeout(this.again);
    if (this.closed || this.o.noDirect || typeof RTCPeerConnection !== "function") return;
    const n = ++this.calls;
    const { hub } = this.o;
    const wait = TRY_MS[Math.min(this.tries++, TRY_MS.length - 1)];
    let f: Far;
    try {
      f = this.make(hub, n);
    } catch {
      return; // (a browser that forbids it: through the server, then)
    }
    void f.pc
      .createOffer()
      .then((d) => f.pc.setLocalDescription(d))
      .then(() => this.far.get(hub) === f && this.say(hub, { n, o: f.pc.localDescription?.sdp }))
      .catch(() => {});
    this.again = window.setTimeout(() => !this.far.get(hub)?.open && this.call(), wait);
  }
  private later(ms: number) {
    window.clearTimeout(this.again);
    this.again = window.setTimeout(() => this.call(), ms);
  }
  private readonly wake = () => {
    if (this.o.me === this.o.hub || this.far.get(this.o.hub)?.open) return;
    this.tries = 0;
    this.later(300);
  };

  private async talk(line: number, t: Talk) {
    const hub = this.o.me === this.o.hub;
    if (hub && typeof t.o === "string") {
      if (this.o.noDirect || typeof RTCPeerConnection !== "function") return;
      const f = this.make(line, t.n);
      await f.pc.setRemoteDescription({ type: "offer", sdp: t.o });
      await this.settled(f);
      await f.pc.setLocalDescription(await f.pc.createAnswer());
      if (this.far.get(line) === f) this.say(line, { n: t.n, a: f.pc.localDescription?.sdp });
      return;
    }
    const f = this.far.get(line);
    if (!f || f.n !== t.n) return;
    if (!hub && typeof t.a === "string") {
      await f.pc.setRemoteDescription({ type: "answer", sdp: t.a });
      await this.settled(f);
    } else if (t.c) {
      // (it can come before the words it belongs to)
      if (!f.set) f.early.push(t.c);
      else await f.pc.addIceCandidate(t.c).catch(() => {});
    }
  }
  private async settled(f: Far) {
    f.set = true;
    for (const c of f.early.splice(0)) await f.pc.addIceCandidate(c).catch(() => {});
  }

  private drop(line: number) {
    const f = this.far.get(line);
    if (!f) return;
    this.far.delete(line);
    f.fast.onclose = f.pc.onconnectionstatechange = null;
    f.pc.close();
  }
  close() {
    this.closed = true;
    window.clearTimeout(this.again);
    window.removeEventListener("online", this.wake);
    for (const line of [...this.far.keys()]) this.drop(line);
  }
}
