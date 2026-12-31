/**
 * Sixteen phones, one table, and nobody waits for anybody.
 *
 * Every phone runs the whole game itself (sim.ts gives the same table for the same hands, to the last bit). Your own
 * hand counts at once: your shot leaves on the very next frame, whatever the network does. Of the others only their
 * hands travel, a few bytes each. Until a hand arrives, a phone supposes it goes on doing what it did; when it turns
 * out otherwise, the phone goes back to that moment, puts the hand right and runs forward again before the next
 * picture. A bead takes a third of a second to reach the middle, so a shot that comes in late is put in its place long
 * before it touches anything: the pucks don't jump.
 *
 * One phone is the hub: it gathers the hands and passes them round. How the bytes get there (straight from phone to
 * phone, or through the rooms server for whoever can't) is link.ts's business: here is only `send`.
 */
import { REST, TICK, load, mark, save, tick, width, type Happened, type Table } from "./sim";

/** Ticks of hands kept; ticks that can be played again (1.2 s); ticks after which the hub stops waiting for a hand (0.4 s). */
const RING = 256;
const KEEP = 72;
const LATE = 24;
/** A hand nobody has told us about. */
const NONE = 0xffff;
/** Silent this long, a hand goes to rest; this long, and the house plays for it until it is back. */
const QUIET_MS = 1500;
export const GONE_MS = 4000;
/** A straight line that has said nothing for so long is not to be trusted: through the server as well, until it speaks again. */
export const DUMB_MS = 900;
/** Told only once every hand up to then is known: nobody hears a goal that is taken back. */
const SURE = new Set([
  "goal",
  "over",
  "drop",
  "bite",
  "home",
  "ring",
  "turn",
  "slain",
  "rage",
  "sky",
  "clear",
  "save",
  "lost5",
  "even",
  "chill",
]);

/** What a frame brings: `now`, to be seen and heard at once; `sure`, what nothing can change any more. */
export type Shown = { now: Happened[]; sure: Happened[] };
const NOTHING: Shown = { now: [], sure: [] };

/** The table that can go back in time. */
export class Rewind {
  readonly g: Table;
  /** Every hand is known up to this tick. */
  final = 0;
  /** The first tick it knows for sure: where the whole table was given to it (`at`). */
  since = 0;
  /** The last run: ticks played again, and how far a puck was put right. */
  again = 0;
  jump = 0;
  /** What was put right, still sliding into place (`ease`): x and z for each bead, and for each puck. */
  readonly err: number[][];
  readonly perr: number[][];
  private dirty = Infinity;
  private readonly n: number;
  private readonly snaps: Float64Array[];
  private readonly rows: Int32Array;
  private readonly used: Int32Array;
  private readonly own: Uint8Array;
  private readonly told = new Map<string, number[]>();
  private swept = 0;
  private readonly happened: Happened[][];
  private readonly hands: number[];
  private readonly bx: Float64Array;
  private readonly bz: Float64Array;
  private readonly on: Uint8Array;

  constructor(g: Table) {
    const w = width(g);
    this.g = g;
    this.n = g.men.length;
    this.snaps = Array.from({ length: KEEP }, () => new Float64Array(w));
    this.rows = new Int32Array(this.n * RING).fill(-1);
    this.used = new Int32Array(this.n * RING).fill(-1);
    this.own = new Uint8Array(this.n * RING);
    this.happened = Array.from({ length: KEEP }, () => []);
    this.hands = new Array<number>(this.n).fill(REST);
    this.err = g.beads.map(() => [0, 0]);
    this.perr = g.pucks.map(() => [0, 0]);
    this.bx = new Float64Array(g.beads.length);
    this.bz = new Float64Array(g.beads.length);
    this.on = new Uint8Array(g.beads.length);
    this.final = this.since = g.k;
    save(g, this.snaps[g.k % KEEP]);
  }

  /** The i-th person's hand at tick k. `mine`: my own, which counts at once but is settled only when the hub says the same. News for a tick already settled is ignored. */
  put(i: number, k: number, v: number, mine = false) {
    if (k <= this.final || k <= this.g.k - KEEP + 2 || k > this.g.k + 90) return;
    const at = this.n * (k % RING) + i;
    this.own[at] = mine ? 1 : 0;
    if (this.rows[at] === v) return;
    this.rows[at] = v;
    if (k <= this.g.k && this.used[at] !== v) this.dirty = Math.min(this.dirty, k);
  }
  has(i: number, k: number) {
    return this.rows[this.n * (k % RING) + i];
  }
  /** My own hand at tick k, not yet said back by the hub. */
  waits(i: number, k: number) {
    return this.own[this.n * (k % RING) + i] === 1;
  }

  private settle() {
    for (;;) {
      const k = this.final + 1;
      if (k > this.g.k || k >= this.dirty) return;
      for (let i = 0; i < this.n; i++) {
        const at = this.n * (k % RING) + i;
        if (this.rows[at] < 0 || this.own[at]) return;
      }
      this.final = k;
    }
  }

  /** Tick k, with what is known and what is supposed. */
  private one(k: number) {
    const { g, n, rows, used, hands } = this;
    for (let i = 0; i < n; i++) {
      const at = n * (k % RING) + i;
      const v = rows[at];
      if (v >= 0) hands[i] = v;
      else {
        const b = used[n * ((k - 1 + RING) % RING) + i];
        hands[i] = b < 0 ? REST : b;
      }
      used[at] = hands[i];
      rows[n * ((k + RING - 90) % RING) + i] = -1;
    }
    g.events.length = 0;
    tick(g, hands);
    save(g, this.snaps[k % KEEP]);
    this.happened[k % KEEP] = g.events.splice(0);
  }

  /** Bring the table to tick K. `again` false: leave what must be played again for the next frame (a slow phone does it every other one). */
  run(K: number, again = true): Shown {
    const { g, told } = this;
    const now: Happened[] = [];
    const sure: Happened[] = [];
    const was = this.final;
    this.again = 0;
    this.jump = 0;
    const fresh = (k: number) => {
      for (const e of this.happened[k % KEEP]) {
        if (SURE.has(e.k)) continue;
        // (the same thing comes round again when it is played again, a tick or two off: it is told once.
        // A shot is one hand's at one moment, whichever bead it turns out to be.)
        const key = e.k === "shot" ? `shot|${e.m}` : `${e.k}|${e.m ?? e.s ?? ""}|${e.b ?? ""}|${e.p ?? ""}|${e.i ?? ""}`;
        const near = e.k === "shot" ? 4 : 14;
        const at = told.get(key);
        if (at?.some((t) => Math.abs(k - t) < near)) continue;
        if (at) at.push(k);
        else told.set(key, [k]);
        e.late = K - k;
        now.push(e);
      }
    };
    if (this.dirty <= g.k && again) {
      // somebody's hand was not what we supposed: back to just before it, and forward again
      const top = g.k;
      const from = Math.max(this.dirty, top - KEEP + 2, this.final + 1);
      g.beads.forEach((b, i) => {
        this.bx[i] = b.x;
        this.bz[i] = b.z;
        this.on[i] = b.on;
      });
      const px = g.pucks.map((p) => [p.x, p.z, p.out, p.air]);
      load(g, this.snaps[(from - 1) % KEEP]);
      for (let k = from; k <= top; k++) {
        this.one(k);
        fresh(k);
        this.again++;
      }
      g.beads.forEach((b, i) => {
        const e = this.err[i];
        if (b.on === 1 && this.on[i] === 1) {
          e[0] += this.bx[i] - b.x;
          e[1] += this.bz[i] - b.z;
        } else if (b.on === 1) {
          // (a shot we hear of late still comes out of its spout, and catches up)
          const M = g.men[b.man];
          e[0] = M.x - b.x;
          e[1] = -M.dir * 9.2 - b.z;
        }
      });
      g.pucks.forEach((p, i) => {
        if (p.out < 0 && px[i][2] < 0 && !(p.air > 0) && !(px[i][3] > 0)) {
          const dx = px[i][0] - p.x;
          const dz = px[i][1] - p.z;
          this.perr[i][0] += dx;
          this.perr[i][1] += dz;
          this.jump = Math.max(this.jump, Math.sqrt(dx * dx + dz * dz));
        }
      });
      this.dirty = Infinity;
    } else if (this.dirty > g.k) this.dirty = Infinity;
    while (g.k < K) {
      this.one(g.k + 1);
      fresh(g.k);
    }
    this.settle();
    for (let k = was + 1; k <= this.final; k++) for (const e of this.happened[k % KEEP]) if (SURE.has(e.k)) sure.push(e);
    if (g.k - this.swept >= 30) {
      this.swept = g.k;
      for (const [key, at] of told) {
        while (at.length && at[0] < g.k - KEEP - 14) at.shift();
        if (!at.length) told.delete(key);
      }
    }
    return { now, sure };
  }

  /** What was put right is not shown as a jump: it slides into place within a tenth of a second. */
  ease(dt: number) {
    const k = Math.exp(-dt * 16);
    for (const e of this.err) {
      e[0] *= k;
      e[1] *= k;
    }
    for (const e of this.perr) {
      e[0] *= k;
      e[1] *= k;
    }
  }

  /** One number for the table at a settled tick: two phones that agree have the same. -1: too long ago. */
  mark(k = this.final) {
    return k <= this.g.k - KEEP || k > this.g.k || k < this.since ? -1 : mark(this.snaps[k % KEEP]);
  }
  /** The whole table at the last settled tick. */
  row() {
    return this.snaps[this.final % KEEP];
  }
  /** The whole table as somebody else has it at tick k: go on from there. */
  at(k: number, row: ArrayLike<number>) {
    load(this.g, row);
    this.final = this.since = k;
    this.dirty = Infinity;
    save(this.g, this.snaps[k % KEEP]);
    this.rows.fill(-1);
    this.used.fill(-1);
    this.own.fill(0);
    for (const e of this.err) e[0] = e[1] = 0;
    for (const e of this.perr) e[0] = e[1] = 0;
  }
  /** This phone is the hub now: what it knows is what counts, its own hand too. */
  crown() {
    this.own.fill(0);
  }
}

// ---------- what goes over the air: the first byte says what it is
/** A seat to the hub: [1, 1 when it needs the whole table, up to where it knows everything (4), its own clock in ms (4), first tick (4), ticks, hands, whose (1 each), then the hands (2 each), tick by tick]. */
const HANDS = 1;
/** The hub to one seat, or to several at once: [2, echoes (and 128: everything they haven't said they have, not just the newest), people, ticks, the hub's clock in ticks (8), first tick (4), then for each echo: whose line, its clock come back (4), how long it lay there in ms (2); then everyone's hands (2 each), tick by tick; then single hands of earlier ticks that have only just come: whose, how many ticks before the first, the hand (2)]. */
const ROWS = 2;
/** The hub to a seat: the whole table at a settled tick, in pieces: [4, piece, pieces, 0, tick (4), the numbers]. */
const WHOLE = 4;
/** The hub to everyone, now and then: a settled tick and its mark, so a phone that has gone wrong finds out: [5, 0, 0, 0, tick (4), mark (4)]. */
const MARK = 5;
/** A piece of the whole table, small enough for every phone's channel. */
const PIECE = 14_336;
/** The newest ticks go in every message, so each goes several times; what still didn't get there goes again in every sixth. */
const NEWEST = 8;
const FULL_EVERY = 6;
/** Older ones than that go by themselves, twice, as soon as the hub has them: the most in one message. */
const SINGLES = 48;
/** The most ticks in one: all that can still be played again. */
const MOST = KEEP - 4;
/** Ticks between two marks. */
const MARK_EVERY = 150;

type Sent = (bytes: ArrayBuffer) => void;
type Clock = () => number;

/** A phone at the table, or a screen that only watches (`mine` empty). Its frames go to the hub by `send`; what comes back is fed to `hear`. */
export class Seat {
  readonly r: Rewind;
  mine: number[];
  /** how many share the hub's last message: those who go through the server, this phone among them (1: straight to it) */
  company = 1;
  /** the way there and back, in ms; how many ticks apart it sends (link.ts: rarer through the server) */
  rtt = 0;
  every = 2;
  /** when it last heard from the hub, and whether what it knows has a hole that only the whole table can fill */
  heard = 0;
  lost = false;
  /** how often it was sent the whole table */
  healed = 0;
  /** false every other frame on a phone that can't keep up (scene.ts) */
  again = true;
  private off: number | null = null;
  private best: { rtt: number; off: number; t: number }[] = [];
  private put = 0;
  private last = 0;
  private fire = 0;
  private asked = -1e9;
  private knocked = -1e9;
  private marks: { k: number; m: number } | null = null;
  private parts: { k: number; n: number; got: (Uint8Array | undefined)[] } | null = null;
  private readonly line: number;
  private readonly send: Sent;
  private readonly now: Clock;

  /** `at`: what tick it should be about now, before the hub has said so (the table's own start). */
  constructor(o: { r: Rewind; mine: number[]; line: number; send: Sent; now: Clock; at?: number }) {
    this.r = o.r;
    this.mine = o.mine;
    this.line = o.line;
    this.send = o.send;
    this.now = o.now;
    if (o.at !== undefined) this.off = o.at - this.now() / 1000 / TICK;
  }

  /** What tick it is: the hub's clock, as near as the network lets us know it. */
  clock() {
    return this.off === null ? 0 : this.now() / 1000 / TICK + this.off;
  }

  hear(bytes: ArrayBuffer) {
    const d = new DataView(bytes);
    if (d.byteLength < 8) return;
    const what = d.getUint8(0);
    if (what === ROWS) this.rows(d);
    else if (what === MARK && d.byteLength >= 12) this.marks = { k: d.getUint32(4), m: d.getUint32(8) };
    else if (what === WHOLE) this.piece(bytes, d);
  }

  private rows(d: DataView) {
    const full = d.getUint8(1) > 127;
    const e = d.getUint8(1) & 127;
    const N = d.getUint8(2);
    const n = d.getUint8(3);
    const size = 16 + 7 * e + 2 * N * n;
    if (N !== this.r.g.men.length || d.byteLength < size || (d.byteLength - size) % 4) return;
    const t = this.now();
    this.heard = t;
    this.company = e;
    const hub = d.getFloat64(4);
    const from = d.getUint32(12);
    for (let j = 0, at = 16; j < e; j++, at += 7) {
      if (d.getUint8(at) !== this.line) continue;
      const back = d.getUint32(at + 1);
      if (!back) break; // (it hasn't heard from us yet)
      this.set(Math.max(0, (Math.round(t) >>> 0) - back - d.getUint16(at + 5)), hub, t);
    }
    if (this.off === null) this.off = hub - t / 1000 / TICK;
    if (full) this.lost = from > this.r.final + 1;
    for (let j = 0, at = 16 + 7 * e; j < n; j++)
      for (let i = 0; i < N; i++, at += 2) {
        const v = d.getUint16(at);
        if (v !== NONE) this.r.put(i, from + j, v);
      }
    for (let at = size; at < d.byteLength; at += 4) if (d.getUint8(at) < N) this.r.put(d.getUint8(at), from - d.getUint8(at + 1), d.getUint16(at + 2));
  }

  private set(rtt: number, hub: number, t: number) {
    const off = hub + rtt / 2 / 1000 / TICK - t / 1000 / TICK;
    this.best.push({ rtt, off, t });
    this.best = this.best.filter((q) => t - q.t < 4000).slice(-60);
    const good = this.best.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    this.rtt = good.rtt;
    // far off (the first word from it, or its clock stood still for a while): there at once; else a little at a time
    // (further off than a slow message can explain)
    const far = this.off !== null && Math.abs(off - this.off) > 40 + rtt / 1000 / TICK;
    if (far) this.best = [{ rtt, off, t }];
    if (this.off === null || far) this.off = off;
    else if (this.best.length < 6) this.off = good.off;
    else this.off += Math.max(-0.05, Math.min(0.05, good.off - this.off));
  }

  private piece(bytes: ArrayBuffer, d: DataView) {
    const i = d.getUint8(1);
    const n = d.getUint8(2);
    const k = d.getUint32(4);
    if (!n || i >= n) return;
    if (this.parts?.k !== k || this.parts.n !== n) {
      if (this.parts && this.parts.k > k) return;
      this.parts = { k, n, got: new Array<Uint8Array | undefined>(n).fill(undefined) };
    }
    this.parts.got[i] = new Uint8Array(bytes, 8);
    if (this.parts.got.some((p) => !p)) return;
    const all = this.parts.got as Uint8Array[];
    this.parts = null;
    const size = width(this.r.g) * 8;
    if (all.reduce((s, p) => s + p.length, 0) !== size || (k < this.r.final && !this.lost)) return;
    const whole = new Uint8Array(size);
    let at = 0;
    for (const p of all) {
      whole.set(p, at);
      at += p.length;
    }
    this.r.at(k, new Float64Array(whole.buffer));
    this.put = k;
    this.lost = false;
    this.healed++;
    this.marks = null;
    this.asked = -1e9;
    this.heard = this.now();
  }

  /** Once a frame: my hands as they are now; gives back what there is to show. */
  frame(hands: number[]): Shown {
    if (this.off === null) {
      if (this.now() - this.knocked > 250) {
        this.knocked = this.now();
        this.say(0);
      }
      return NOTHING;
    }
    const { r } = this;
    // (the hub has gone quiet: no further than what can still be played again)
    const K = Math.min(Math.floor(this.clock()), r.final + KEEP - 4);
    for (let k = Math.max(this.put, K - LATE) + 1; k <= K; k++) this.mine.forEach((i, j) => r.put(i, k, hands[j], true));
    this.put = Math.max(this.put, K);
    const out = r.run(Math.max(K, r.g.k), this.again);
    const m = this.marks;
    if (m && r.final >= m.k) {
      const mine = r.mark(m.k);
      if (mine >= 0 && mine !== m.m) this.lost = true;
      this.marks = null;
    }
    // a finger going down or up goes out at once, the rest every other frame
    const fire = hands.reduce((q, v, j) => q | (((v >> 11) & 1) << j), 0);
    const tick = Math.floor(this.clock());
    if (tick - this.last >= this.every || (fire !== this.fire && tick - this.last >= this.every / 2) || tick < this.last - 60) {
      this.last = tick;
      this.fire = fire;
      this.say(K);
    }
    return out;
  }

  /** Everything of mine the hub hasn't said back yet, and up to where I know everybody's. */
  private say(K: number) {
    const { r, mine } = this;
    let from = Math.max(r.final + 1, K - 40, 1);
    while (from < K && mine.length && !mine.some((i) => r.waits(i, from))) from++;
    const n = mine.length && K ? Math.max(0, K - from + 1) : 0;
    const m = mine.length;
    const t = this.now();
    const ask = this.lost && t - this.asked > 600;
    if (ask) this.asked = t;
    const b = new ArrayBuffer(16 + m + 2 * n * m);
    const d = new DataView(b);
    d.setUint8(0, HANDS);
    d.setUint8(1, ask ? 1 : 0);
    d.setUint32(2, r.final);
    d.setUint32(6, Math.max(1, Math.round(t) >>> 0));
    d.setUint32(10, from);
    d.setUint8(14, n);
    d.setUint8(15, m);
    mine.forEach((i, j) => d.setUint8(16 + j, i));
    for (let j = 0, at = 16 + m; j < n; j++)
      for (const i of mine) {
        const v = r.has(i, from + j);
        d.setUint16(at, v < 0 ? NONE : v);
        at += 2;
      }
    this.send(b);
  }
}

/** One of the others, as the hub sees it: which hands are its, up to where it knows everything, its clock and when that came, when it last spoke, and when straight; so which way it is spoken to. */
type Far = {
  line: number;
  hands: number[];
  ack: number;
  ping: number;
  at: number;
  seen: number;
  straight: number;
  k: number;
  fire: number;
  direct: boolean;
  whole: boolean;
};

/** The phone the others gather round. It plays too, and for whoever isn't there. */
export class HubSide {
  readonly r: Rewind;
  readonly lines = new Map<number, Far>();
  /** ticks between two frames to those linked directly, and to those reached through the server */
  every = 2;
  slow = 4;
  again = true;
  /** bytes sent straight to phones, and frames handed to the server (the tests read them) */
  bytes = 0;
  relayed = 0;
  private put: number;
  private last = 0;
  private lastSlow = 0;
  private due = false;
  private held: number[] = [];
  private owner = new Map<number, Far>();
  private marked = 0;
  private told = 0;
  private late: { i: number; k: number; left: number }[] = [];
  private t0: number;
  private readonly now: Clock;
  private readonly send: (line: number, bytes: ArrayBuffer, sure: boolean) => void;
  private readonly relay: (lines: number[], bytes: ArrayBuffer) => void;

  /** `at`: what tick it is now (a table taken over goes on from there). */
  constructor(o: {
    r: Rewind;
    now: Clock;
    at?: number;
    send: (line: number, bytes: ArrayBuffer, sure: boolean) => void;
    relay: (lines: number[], bytes: ArrayBuffer) => void;
  }) {
    this.r = o.r;
    this.now = o.now;
    this.send = o.send;
    this.relay = o.relay;
    this.t0 = this.now() - (o.at ?? 0) * TICK * 1000;
    this.put = o.r.final;
    this.last = this.lastSlow = this.marked = Math.floor(o.at ?? 0);
    this.r.crown();
  }

  /** Who is at the table now: each line and the hands on it. */
  seat(list: { line: number; hands: number[] }[]) {
    const t = this.now();
    const here = new Set(list.map((x) => x.line));
    for (const line of this.lines.keys()) if (!here.has(line)) this.lines.delete(line);
    for (const { line, hands } of list) {
      const q = this.lines.get(line);
      if (q) q.hands = hands;
      else this.lines.set(line, { line, hands, ack: this.r.final, ping: 0, at: t, seen: t, straight: -1e9, k: 0, fire: 0, direct: false, whole: false });
    }
    this.owner = new Map();
    for (const q of this.lines.values()) for (const i of q.hands) this.owner.set(i, q);
  }

  /** Whether this phone plays the i-th hand: its own, the house's, and those of someone who has been gone a while. */
  plays(i: number) {
    const q = this.owner.get(i);
    return !q || this.now() - q.seen > GONE_MS;
  }

  clock() {
    return (this.now() - this.t0) / 1000 / TICK;
  }

  /** A hand the hub has just been told, or fills in. It is never taken back: some have settled it as soon as they hear it. */
  private know(i: number, k: number, v: number) {
    if (k <= this.r.final || this.r.has(i, k) >= 0) return;
    this.r.put(i, k, v);
    if (k < this.last - NEWEST + 2 * this.every) this.late.push({ i, k, left: 2 });
  }

  hear(line: number, bytes: ArrayBuffer, direct: boolean) {
    const q = this.lines.get(line);
    const d = new DataView(bytes);
    if (!q || d.byteLength < 16 || d.getUint8(0) !== HANDS) return;
    const n = d.getUint8(14);
    const m = d.getUint8(15);
    if (d.byteLength !== 16 + m + 2 * n * m) return;
    const t = this.now();
    // (for a moment the same words may come both ways: link.ts)
    if (direct) q.straight = t;
    q.direct = t - q.straight < DUMB_MS;
    q.seen = t;
    q.ack = Math.min(Math.max(q.ack, d.getUint32(2)), this.r.final + KEEP);
    const ping = d.getUint32(6);
    if (ping >= q.ping || q.ping - ping > 5000) {
      q.ping = ping;
      q.at = t;
    }
    if (d.getUint8(1) & 1) q.whole = true;
    const from = d.getUint32(10);
    for (let h = 0; h < m; h++) {
      const i = d.getUint8(16 + h);
      if (this.owner.get(i) !== q) continue;
      for (let j = 0; j < n; j++) {
        const v = d.getUint16(16 + m + 2 * (j * m + h));
        if (v >= 4096) continue;
        this.know(i, from + j, v);
        if (from + j > q.k) {
          q.k = from + j;
          if (v >> 11 !== q.fire) {
            q.fire = v >> 11;
            this.due = true;
          }
        }
      }
    }
  }

  /** Once a frame. `hand(i)`: what the i-th person is doing, asked only of those this phone plays (`plays`). */
  frame(hand: (i: number) => number): Shown {
    const { r } = this;
    let K = Math.floor(this.clock());
    if (K - r.g.k > 45 && K - r.final > KEEP - 4) {
      // this phone was away and nobody took over: the table stood still meanwhile
      this.t0 += (K - r.g.k - 1) * TICK * 1000;
      K = r.g.k + 1;
      const t = this.now();
      for (const q of this.lines.values()) q.seen = Math.max(q.seen, t - QUIET_MS);
    }
    const N = r.g.men.length;
    const from = Math.max(this.put, K - LATE) + 1;
    for (let i = 0; i < N; i++) {
      if (!this.plays(i)) continue;
      const v = hand(i);
      for (let k = Math.max(from, r.final + 1); k <= K; k++) this.know(i, k, v);
      if (v >> 11 !== this.held[i]) {
        this.held[i] = v >> 11;
        this.due = true;
      }
    }
    this.put = Math.max(this.put, K);
    // nobody waits for a phone that has gone quiet
    for (let i = 0; i < N; i++) {
      const q = this.owner.get(i);
      const by = !q || this.now() - q.seen > GONE_MS ? K : K - LATE;
      for (let k = r.final + 1; k <= by; k++)
        if (r.has(i, k) < 0) {
          const v = r.has(i, k - 1);
          this.know(i, k, v < 0 || (q && this.now() - q.seen > QUIET_MS) ? REST : v);
        }
    }
    const out = r.run(Math.max(K, r.g.k), this.again);
    this.pass(K);
    return out;
  }

  private pass(K: number) {
    const slow: Far[] = [];
    if (K - this.last >= this.every || (this.due && K > this.last)) {
      this.last = K;
      this.due = false;
      const full = this.told++ % FULL_EVERY === 0;
      for (const q of this.lines.values()) if (q.direct) this.tell([q], K, full);
      if (!full) this.late = this.late.filter((x) => --x.left > 0 && x.k > this.r.final - KEEP);
    }
    if (K - this.lastSlow >= this.slow) {
      for (const q of this.lines.values()) if (!q.direct && this.now() - q.seen < 20_000) slow.push(q);
      this.lastSlow = K;
      // (rarer, and nothing is lost on that way: each time everything they haven't said they have)
      if (slow.length) this.tell(slow, K, true);
    }
    for (const q of this.lines.values())
      if (q.whole) {
        q.whole = false;
        this.whole([q]);
      }
    if (this.r.final - this.marked >= MARK_EVERY && this.lines.size) {
      this.marked = this.r.final;
      const b = new ArrayBuffer(12);
      const d = new DataView(b);
      d.setUint8(0, MARK);
      d.setUint32(4, this.r.final);
      d.setUint32(8, this.r.mark());
      const far = [...this.lines.values()];
      for (const q of far) if (q.direct) this.send(q.line, b, false);
      const through = far.filter((q) => !q.direct && this.now() - q.seen < 20_000);
      if (through.length)
        this.relay(
          through.map((q) => q.line),
          b,
        );
    }
  }

  /** Everyone's hands since what these know: one of them directly, or several at once through the server. */
  private tell(to: Far[], K: number, full: boolean) {
    const { r } = this;
    const N = r.g.men.length;
    const t = this.now();
    const ack = Math.min(...to.map((q) => q.ack));
    const from = Math.max(ack + 1, full ? K - MOST : K - NEWEST, 1);
    const n = Math.max(0, Math.min(MOST, K - from + 1));
    const e = to.length;
    const single = full ? [] : this.late.filter((x) => x.k < from && x.k > ack).slice(-SINGLES);
    const b = new ArrayBuffer(16 + 7 * e + 2 * N * n + 4 * single.length);
    const d = new DataView(b);
    d.setUint8(0, ROWS);
    d.setUint8(1, e | (full ? 128 : 0));
    d.setUint8(2, N);
    d.setUint8(3, n);
    d.setFloat64(4, this.clock());
    d.setUint32(12, from);
    let at = 16;
    for (const q of to) {
      d.setUint8(at, q.line);
      d.setUint32(at + 1, q.ping);
      d.setUint16(at + 5, Math.min(65_000, Math.round(t - q.at)));
      at += 7;
    }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < N; i++, at += 2) {
        const v = r.has(i, from + j);
        d.setUint16(at, v < 0 ? NONE : v);
      }
    for (const { i, k } of single) {
      d.setUint8(at, i);
      d.setUint8(at + 1, from - k);
      d.setUint16(at + 2, r.has(i, k));
      at += 4;
    }
    if (to[0].direct) {
      this.send(to[0].line, b, false);
      this.bytes += b.byteLength;
    } else {
      this.relay(
        to.map((q) => q.line),
        b,
      );
      this.relayed++;
    }
  }

  /** The whole table at a settled moment, for a phone that has only just come, or was away too long to catch up (24 KB for sixteen). */
  whole(to: Far[] = [...this.lines.values()]) {
    const { r } = this;
    const row = r.row();
    const all = new Uint8Array(row.buffer, row.byteOffset, row.byteLength);
    const n = Math.ceil(all.length / PIECE);
    for (let i = 0; i < n; i++) {
      const part = all.subarray(i * PIECE, (i + 1) * PIECE);
      const b = new ArrayBuffer(8 + part.length);
      const d = new DataView(b);
      d.setUint8(0, WHOLE);
      d.setUint8(1, i);
      d.setUint8(2, n);
      d.setUint32(4, r.final);
      new Uint8Array(b, 8).set(part);
      for (const q of to) if (q.direct) this.send(q.line, b, true);
      const through = to.filter((q) => !q.direct).map((q) => q.line);
      if (through.length) this.relay(through, b);
    }
    for (const q of to) q.ack = r.final;
  }
}
