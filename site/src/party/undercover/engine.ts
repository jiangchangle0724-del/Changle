/**
 * 谁是卧底 · the stage's machinery. Everyone is a puppet with one place to be (a seat on the turning
 * table, the little stage in the middle, a place in the line-up); this moves them there, turns the
 * table under a finger, moves the camera, and writes it all straight to the elements, so a frame
 * never waits for React. It sleeps when nothing is moving.
 *
 * How a move works: a puppet always belongs exactly to its place, plus a difference that a spring
 * takes to nothing. When its place changes, the difference is what keeps it where it is now, at the
 * speed it has now. So any move can be cut short by any other, and the table can turn meanwhile.
 */
import { angleAt, BODY, HAT, HEAD, HUB_UP, lineup, onTable, room, shortest, type Frame, type Room, type Spot } from "./layout";

export type Shot =
  /** round the table: `front` is turned to the front, `centre` stands in the middle under the lamp */
  | { kind: "ring"; front?: string | null; centre?: string | null; /** closer to the middle: 1 is as it is */ zoom?: number }
  /** facing us in rows; `pick` steps forward */
  | { kind: "line"; ids: string[]; pick?: string | null; /** px kept over each head */ head?: number; label?: number }
  /** one of them alone in the light */
  | { kind: "close"; id: string };

export type Pose = "rest" | "cover" | "cheer" | "wave" | "point" | "shy" | "slump" | "talk";

type Spring = { x: number; v: number };
/** A spring's next step, exactly: `w` how fast (per second), `z` how damped (1: no bounce). */
function spring(s: Spring, to: number, w: number, z: number, dt: number) {
  const d = s.x - to;
  if (z >= 1) {
    const e = Math.exp(-w * dt);
    const t = (s.v + w * d) * dt;
    s.x = to + (d + t) * e;
    s.v = (s.v - w * t) * e;
    return;
  }
  const wd = w * Math.sqrt(1 - z * z);
  const e = Math.exp(-z * w * dt);
  const c = Math.cos(wd * dt);
  const n = Math.sin(wd * dt);
  const b = (s.v + z * w * d) / wd;
  s.x = to + e * (d * c + b * n);
  s.v = e * ((b * wd - z * w * d) * c - (d * wd + z * w * b) * n);
}
const still = (s: Spring, to: number, near: number, slow: number) => Math.abs(s.x - to) < near && Math.abs(s.v) < slow;

/** The parts of a puppet the engine writes to (Puppet.tsx hands them over). */
export type Parts = { root: HTMLElement; fig: HTMLElement; left: HTMLElement; right: HTMLElement; dim: HTMLElement; eyes: SVGGElement | null; name: HTMLElement; shadow: HTMLElement };

type Puppet = {
  id: string;
  parts: Parts | null;
  seat: Spring;
  seatTo: number;
  /** what is left of the way to its place: across, down, size, light */
  dx: Spring;
  dy: Spring;
  ds: Spring;
  dl: Spring;
  hop: { at: number; ms: number; h: number } | null;
  squash: Spring;
  lean: Spring;
  armL: Spring;
  armR: Spring;
  pose: Pose;
  /** a place given last frame, to know how far a new one is */
  at: { x: number; y: number; s: number; l: number; z: number; a: number };
  put: boolean;
  /** a look stolen at somebody, instead of where everyone looks */
  glance: string | null;
  /** what was last written, so nothing is written twice */
  shown: Record<"t" | "k" | "s" | "f" | "z" | "l" | "e" | "al" | "ar" | "o" | "mid", string>;
  bias: number;
};
const NOTHING = { t: "", k: "", s: "", f: "", z: "", l: "", e: "", al: "", ar: "", o: "", mid: "" };

type Turn =
  | { kind: "rest" }
  | { kind: "drag" }
  | { kind: "coast"; to: number }
  | { kind: "whirl"; from: number; to: number; at: number; ms: number };

const TAU = Math.PI * 2;
/** the arms' turn for each pose, in degrees out from hanging: left, right */
const ARMS: Record<Pose, [number, number]> = { rest: [26, 26], talk: [44, 44], cover: [-97, -97], cheer: [152, 152], wave: [30, 148], point: [24, 96], shy: [-34, -34], slump: [8, 8] };
/** the unit the puppets are laid out in (stage.css --u); the engine scales them from there */
export const U = 120;

export type Listeners = {
  /** the seat at the front changed under a finger or a whirl; `still`: and it stays there */
  onFront?: (id: string, still: boolean) => void;
  /** a seat went by the front: something to hear */
  onPass?: (speed: number) => void;
  /** a whirl has come to rest */
  onSettled?: (id: string) => void;
  /** the first touch that turned the table */
  onGrab?: () => void;
};

export class StageEngine {
  private puppets = new Map<string, Puppet>();
  private order: string[] = [];
  private frame: Frame = { w: 390, h: 640, top: 60, bottom: 200, left: 0, right: 0 };
  room: Room = room(this.frame, 6);
  private shot: Shot = { kind: "ring" };
  private rot: Spring = { x: 0, v: 0 };
  private turn: Turn = { kind: "rest" };
  private front = 0;
  private cam = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, z: { x: 1, v: 0 } };
  private line: Spot[] = [];
  private raf = 0;
  private last = 0;
  private started = false;
  /** whom everyone looks at (us, when it's nobody), and a finger on the screen, which they watch before anything else */
  private look: string | null = null;
  private finger: { x: number; y: number } | null = null;
  private grab: { angle: number; rot: number; dx: number; dy: number; x: number; linear: boolean; moved: boolean; /** it was still turning, and the finger stopped it */ caught: boolean; from: number } | null = null;
  private trail: { t: number; x: number }[] = [];
  private world: HTMLElement | null = null;
  private back: HTMLElement | null = null;
  private inlay: SVGElement | HTMLElement | null = null;
  private vars: HTMLElement | null = null;
  on: Listeners = {};
  reduced = false;
  /** a finger may turn the table: freely, one seat at a time, or not */
  spin: "free" | "step" | "off" = "off";

  constructor(reduced = false) {
    this.reduced = reduced;
  }

  attach(els: { vars: HTMLElement; world: HTMLElement; back: HTMLElement; inlay: SVGElement | HTMLElement | null }) {
    this.vars = els.vars;
    this.world = els.world;
    this.back = els.back;
    this.inlay = els.inlay;
    this.wake();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    window.clearInterval(this.glancing);
    this.world = this.back = this.inlay = this.vars = null;
  }

  bind(id: string, parts: Parts | null) {
    const p = this.puppets.get(id) ?? this.make(id);
    p.parts = parts;
    p.shown = { ...NOTHING };
    this.puppets.set(id, p);
    if (parts) this.wake();
  }

  private make(id: string): Puppet {
    const s = (x = 0): Spring => ({ x, v: 0 });
    let h = 7;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return { id, parts: null, seat: s(), seatTo: 0, dx: s(), dy: s(), ds: s(), dl: s(), hop: null, squash: s(), lean: s(), armL: s(26), armR: s(26), pose: "rest", at: { x: 0, y: 0, s: 40, l: 1, z: 0, a: 1 }, put: false, glance: null, shown: { ...NOTHING }, bias: (h % 7) - 3 };
  }

  /** Everyone at the table, in the order they sit. */
  seats(ids: string[]) {
    const same = ids.length === this.order.length && ids.every((id, i) => id === this.order[i]);
    if (same) return;
    const was = this.order.length;
    const at = this.frontId();
    this.order = [...ids];
    ids.forEach((id, i) => {
      const p = this.puppets.get(id) ?? this.make(id);
      this.puppets.set(id, p);
      // the next one along sits to the right of whoever is at the front, so a push to the left brings
      // them round; someone new comes in where their seat is, the others shuffle along
      p.seatTo = (i * TAU) / ids.length;
      if (!p.put || !was) p.seat = { x: p.seatTo, v: 0 };
      else p.seatTo = p.seat.x + shortest(p.seat.x, p.seatTo);
    });
    for (const id of [...this.puppets.keys()]) if (!ids.includes(id) && !this.puppets.get(id)?.parts) this.puppets.delete(id);
    this.measure();
    if (at && ids.includes(at)) this.rot.x = this.home(at);
    this.front = this.frontIndex();
    this.wake();
  }

  /** How big the stage is and what is free of it. */
  size(f: Frame) {
    const g = this.frame;
    if (g.w === f.w && g.h === f.h && g.top === f.top && g.bottom === f.bottom && g.left === f.left && g.right === f.right) return;
    const first = !this.started;
    this.frame = f;
    this.keep(() => this.measure(), first || g.w !== f.w);
    if (first || g.w !== f.w) this.camera(true);
    this.wake();
  }

  private measure() {
    this.room = room(this.frame, Math.max(1, this.order.length));
    // a name may be as wide as the way to the next one's
    let name = Math.max(52, 2.1 * this.room.R * Math.sin(Math.PI / Math.max(3, this.order.length)));
    if (this.shot.kind === "line") {
      const l = lineup(this.frame, this.shot.ids.length, { label: this.shot.label ?? 30, head: this.shot.head ?? 0, max: this.room.wide ? this.frame.h * 0.2 : 112 });
      this.line = l.spots;
      name = l.across - 2;
      // what each has to its left and its right, for a tag wider than its owner to stay on the screen
      this.shot.ids.forEach((id, i) => {
        const el = this.puppets.get(id)?.parts?.name;
        if (!el || !l.spots[i]) return;
        el.style.setProperty("--uc-x", `${l.spots[i].x.toFixed(0)}px`);
        el.style.setProperty("--uc-rest", `${(this.frame.w - l.spots[i].x).toFixed(0)}px`);
      });
    }
    if (this.vars) {
      this.vars.style.setProperty("--uc-r", `${this.room.R.toFixed(2)}px`);
      this.vars.style.setProperty("--uc-cx", `${this.room.cx.toFixed(1)}px`);
      this.vars.style.setProperty("--uc-cy", `${this.room.cy.toFixed(1)}px`);
      this.vars.style.setProperty("--uc-name", `${name.toFixed(0)}px`);
      // (a TV's words are bigger, and so is what they need)
      this.vars.toggleAttribute("data-tight", name < (this.room.wide ? 92 : 60));
      // the room behind is drawn 3.1 rings wide (tall screens) or 5.2 (wide ones): bigger when that isn't enough
      const { R, cx, cy, wide } = this.room;
      const half = Math.max(cx, this.frame.w - cx);
      const cover = wide ? Math.max(1, half / (2.6 * R), cy / (1.8 * R)) : Math.max(1, half / (1.55 * R), cy / (3.3 * R));
      this.vars.style.setProperty("--uc-cover", cover.toFixed(3));
    }
  }

  /** Where everyone is meant to be. `now`: cut to it. */
  aim(shot: Shot, now = false) {
    const was = this.shot;
    this.keep(() => {
      this.shot = shot;
      this.measure();
    }, now || !this.started);
    // whoever the picture is about has their seat at the front (theirs is the empty one when they're in the middle)
    const frontOf = (s: Shot) => (s.kind === "ring" ? s.front : s.kind === "close" ? s.id : null);
    const front = frontOf(shot);
    if (front && this.order.includes(front) && (front !== frontOf(was) || !this.started) && this.turn.kind !== "drag" && this.turn.kind !== "whirl") this.turnTo(front, now || !this.started);
    this.camera(now || !this.started);
    this.wake();
  }

  /** Change places without anyone jumping: what they are off by becomes the way they still have to go. */
  private keep(change: () => void, cut: boolean) {
    const before = new Map<string, ReturnType<StageEngine["place"]>>();
    if (!cut && !this.reduced) for (const p of this.puppets.values()) if (p.put) before.set(p.id, this.place(p));
    change();
    if (cut || this.reduced) {
      for (const p of this.puppets.values()) {
        p.dx = { x: 0, v: 0 };
        p.dy = { x: 0, v: 0 };
        p.ds = { x: 0, v: 0 };
        p.dl = { x: 0, v: 0 };
        p.hop = null;
      }
      return;
    }
    let k = 0;
    for (const p of this.puppets.values()) {
      const a = before.get(p.id);
      if (!a) continue;
      const b = this.place(p);
      p.dx.x += a.x - b.x;
      p.dy.x += a.y - b.y;
      p.ds.x += a.s - b.s;
      p.dl.x += a.l - b.l;
      const far = Math.hypot(a.x - b.x, a.y - b.y);
      if (far > this.room.R * 0.3) {
        // a hop, higher the further it goes; a row of people goes one just after another
        p.hop = { at: performance.now() + Math.min(160, k * 16), ms: 330 + Math.min(150, far * 0.35), h: Math.min(this.room.R * 0.42, far * 0.3) };
        p.squash.v += 1.5;
        k++;
      }
    }
  }

  private home(id: string) {
    const i = this.order.indexOf(id);
    return this.turned(Math.max(0, i));
  }

  /** How far the table is turned with seat `i` at the front. */
  private turned(i: number) {
    return (-i * TAU) / Math.max(1, this.order.length);
  }

  private frontIndex() {
    const n = this.order.length;
    if (!n) return 0;
    return ((Math.round((-this.rot.x * n) / TAU) % n) + n) % n;
  }

  frontId(): string | null {
    return this.order[this.frontIndex()] ?? null;
  }

  /** Turn the table until someone is at the front, the short way. */
  turnTo(id: string, now = false) {
    // (a turn asked for by a button isn't the finger's any more: the seats it passes are nobody's choice)
    this.mine = false;
    const to = this.rot.x + shortest(this.rot.x, this.home(id));
    if (now || this.reduced) {
      this.rot = { x: to, v: 0 };
      this.turn = { kind: "rest" };
      this.front = this.frontIndex();
    } else this.turn = { kind: "coast", to };
    this.wake();
  }

  /** A long turn that stops on someone: who that is was settled before it began. */
  whirl(id: string, rounds = 2, ms = 2600) {
    const n = this.order.length;
    if (!n || !this.order.includes(id)) return;
    const from = this.rot.x;
    const to = from + shortest(from, this.home(id)) - TAU * rounds;
    if (this.reduced) {
      this.turnTo(id, true);
      window.setTimeout(() => this.on.onSettled?.(id), 250);
      return;
    }
    this.turn = { kind: "whirl", from, to, at: performance.now(), ms };
    this.wake();
  }

  pose(id: string, pose: Pose) {
    const p = this.puppets.get(id);
    if (!p || p.pose === pose) return;
    p.pose = pose;
    this.wake();
  }

  private lamp = false;
  private startled = false;
  /** The lamp has come on for the first time (Stage.tsx: the pictures are here). */
  open() {
    this.lamp = true;
    if (this.startled) this.enter();
  }

  /** Everyone jumps, one just after another: the light has found them. In the dark it waits for the lamp. */
  enter() {
    this.startled = !this.lamp || !this.started;
    if (this.startled || this.reduced) return;
    const now = performance.now();
    this.order.forEach((id, i) => {
      const p = this.puppets.get(id);
      if (!p) return;
      p.hop = { at: now + 30 + i * Math.min(55, 440 / this.order.length), ms: 420, h: this.room.R * 0.34 };
      p.squash.v += 1.4;
    });
    this.wake();
  }

  /** A little jump on the spot. */
  hop(id: string, h = 0.5) {
    const p = this.puppets.get(id);
    if (!p || this.reduced) return;
    p.hop = { at: performance.now(), ms: 380, h: this.room.unit * h };
    p.squash.v += 2;
    p.lean.v += p.bias * 26;
    this.wake();
  }

  /** A knock from outside: a stamp, the lamp coming on. */
  jolt(force = 1) {
    if (this.reduced) return;
    for (const p of this.puppets.values()) p.squash.v += 3.2 * force;
    this.wake();
  }

  lookAt(id: string | null) {
    if (this.look === id) return;
    this.look = id;
    this.wake();
  }

  private glancing = 0;
  /** While the table talks it over, they steal looks at each other. */
  glance(on: boolean) {
    window.clearInterval(this.glancing);
    this.glancing = 0;
    for (const p of this.puppets.values()) p.glance = null;
    this.wake();
    if (!on || this.reduced) return;
    this.glancing = window.setInterval(() => {
      const n = this.order.length;
      const p = this.puppets.get(this.order[Math.floor(Math.random() * n)]);
      if (!p) return;
      const at = this.order[Math.floor(Math.random() * n)];
      p.glance = at === p.id ? null : at;
      this.wake();
    }, 520);
  }

  /** Where someone's middle is on the screen, for a thread or a flash of light; null when they aren't there. */
  middleOf(id: string, up = 0.55): { x: number; y: number; s: number } | null {
    const p = this.puppets.get(id);
    if (!p) return null;
    const a = this.place(p);
    const z = this.camTo().z;
    const c = this.camTo();
    return { x: c.x + a.x * z, y: c.y + (a.y - up * a.s) * z, s: a.s * z };
  }

  /** Where someone's place is: from the middle of the table, in px, before the camera. */
  private place(p: Puppet): { x: number; y: number; s: number; l: number; z: number; a: number } {
    const { R, unit, cx, cy } = this.room;
    const shot = this.shot;
    if (shot.kind === "line") {
      const i = shot.ids.indexOf(p.id);
      const spot = this.line[i];
      if (spot) {
        const mine = shot.pick === p.id;
        const l = shot.pick ? (mine ? 1 : 0.18) : 1;
        return { x: spot.x - cx, y: spot.y - cy + (mine ? spot.s * 0.1 : 0), s: spot.s * (mine ? 1.13 : 1), l, z: 200 + i + (mine ? 40 : 0), a: 1 };
      }
      // not in this line-up: down behind the table
      const g = onTable(p.seat.x + this.rot.x);
      return { x: g.x * R * 0.8, y: g.y * R * 0.6, s: unit * 0.4, l: 0, z: 1, a: 0 };
    }
    const middle = shot.kind === "close" ? shot.id : shot.centre;
    if (middle === p.id) return { x: 0, y: -HUB_UP * Math.cos(Math.PI / 6) * R + R * 0.035, s: unit * (1.16 + Math.min(0.24, this.order.length * 0.014)), l: 1, z: 101, a: 1 };
    let angle = p.seat.x + this.rot.x;
    // whoever sits straight behind the one in the middle leans out to be seen; and at a small table (big
    // people, tall hats) whoever is straight behind the one at the front
    const lean = middle ? 0.46 : this.order.length === 4 ? 0.42 : this.order.length === 6 ? 0.2 : 0;
    if (lean) angle += lean * Math.exp(-((shortest(Math.PI, angle) / 0.44) ** 2));
    const g = onTable(angle);
    const far = (1 - Math.cos(angle)) / 2;
    return { x: g.x * R, y: g.y * R, s: unit * g.k, l: middle ? 0.12 : 1 - 0.62 * Math.pow(far, 0.8), z: 100 + Math.round(Math.cos(angle) * 60), a: 1 };
  }

  private camTo(): { x: number; y: number; z: number } {
    const { R, cx, cy, unit } = this.room;
    const f = this.frame;
    const shot = this.shot;
    if (shot.kind === "ring") {
      const z = shot.zoom ?? 1;
      if (z === 1) return { x: cx, y: cy, z };
      const midY = f.top + (f.h - f.top - f.bottom) * 0.56;
      return { x: cx, y: midY + 0.42 * unit * z * 1.2, z };
    }
    if (shot.kind === "close") {
      const s = unit * (1.16 + Math.min(0.24, this.order.length * 0.014));
      const free = f.h - f.top - f.bottom;
      // (on a wide screen the people in front would come between us and them if it went any closer)
      const z = Math.max(1.12, Math.min(this.room.wide ? 1.62 : 2.3, (free * 0.5) / (s * HAT), ((f.w - f.left - f.right) * 0.46) / (s * BODY)));
      // their middle at the middle of what is free, a little low: there's a hat, and the lamp
      return { x: cx, y: f.top + free * 0.6 + (HEAD / 2) * s * z + HUB_UP * R * 0.6 * z, z };
    }
    return { x: cx, y: cy, z: 1 };
  }

  private camera(cut: boolean) {
    if (!cut && !this.reduced) return;
    const c = this.camTo();
    this.cam = { x: { x: c.x, v: 0 }, y: { x: c.y, v: 0 }, z: { x: c.z, v: 0 } };
  }

  wake() {
    if (this.raf || !this.world) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (!this.world) return;
    const dt = this.last ? Math.min(0.12, Math.max(0.001, (now - this.last) / 1000)) : 1 / 60;
    this.last = now;
    this.started = true;
    if (this.startled && this.lamp) this.enter();
    let busy = this.turnTable(now, dt);
    busy = this.moveCamera(dt) || busy;
    for (const id of this.puppets.keys()) busy = this.movePuppet(this.puppets.get(id)!, now, dt) || busy;
    if (busy) this.raf = requestAnimationFrame(this.tick);
    else this.last = 0;
  };

  /** Everything where it belongs, at once: for a picture taken in a hurry, or a phone that wants no movement. */
  finish() {
    const t = this.turn;
    if (t.kind === "coast" || t.kind === "whirl") this.rot = { x: t.to, v: 0 };
    this.turn = { kind: "rest" };
    this.front = this.frontIndex();
    this.keep(() => {}, true);
    this.camera(true);
    this.wake();
    if (t.kind === "whirl") this.on.onSettled?.(this.order[this.front]);
  }

  private turnTable(now: number, dt: number): boolean {
    const t = this.turn;
    let busy = false;
    if (t.kind === "drag") {
      this.rot.v *= Math.exp(-dt * 6);
      busy = true;
    } else if (t.kind === "coast") {
      spring(this.rot, t.to, 6.2, 1, dt);
      if (still(this.rot, t.to, 0.0008, 0.006)) {
        this.rot = { x: t.to, v: 0 };
        this.turn = { kind: "rest" };
      } else busy = true;
    } else if (t.kind === "whirl") {
      const p = Math.min(1, (now - t.at) / t.ms);
      // it draws back first, lets go, and dies away slowly enough to count the seats going by
      const back = 0.22;
      const k = p < 0.1 ? back * Math.sin((p / 0.1) * (Math.PI / 2)) : back + (t.to - t.from - back) * (1 - Math.pow(1 - (p - 0.1) / 0.9, 3.6));
      const x = t.from + k;
      this.rot.v = (x - this.rot.x) / dt;
      this.rot.x = x;
      if (p >= 1) {
        this.rot = { x: t.to, v: 0 };
        this.turn = { kind: "rest" };
      } else busy = true;
    }
    const front = this.frontIndex();
    if (front !== this.front && this.order.length) {
      this.front = front;
      if (t.kind !== "rest") this.on.onPass?.(Math.abs(this.rot.v));
      if (t.kind === "drag" || (t.kind === "coast" && this.mine)) this.on.onFront?.(this.order[front], false);
    }
    if (!busy && t.kind !== "rest") {
      const id = this.order[front];
      if (t.kind === "whirl") this.on.onSettled?.(id);
      else if (this.mine) this.on.onFront?.(id, true);
      this.mine = false;
    }
    if (this.inlay) {
      const deg = `${((this.rot.x * -180) / Math.PI).toFixed(2)}deg`;
      if (this.inlay.dataset.at !== deg) {
        this.inlay.dataset.at = deg;
        this.inlay.style.setProperty("--uc-turn", deg);
      }
    }
    return busy;
  }
  /** the table is moving because of a finger */
  private mine = false;

  private moveCamera(dt: number): boolean {
    const to = this.camTo();
    const { x, y, z } = this.cam;
    spring(x, to.x, 7, 1, dt);
    spring(y, to.y, 7, 1, dt);
    spring(z, to.z, 7, 1, dt);
    const done = still(x, to.x, 0.1, 1) && still(y, to.y, 0.1, 1) && still(z, to.z, 0.0006, 0.004);
    if (done) {
      x.x = to.x;
      y.x = to.y;
      z.x = to.z;
      x.v = y.v = z.v = 0;
    }
    const w = `translate3d(${x.x.toFixed(2)}px, ${y.x.toFixed(2)}px, 0) scale(${z.x.toFixed(4)})`;
    if (this.world && this.world.dataset.at !== w) {
      this.world.dataset.at = w;
      this.world.style.transform = w;
      // the room is further off than the table: it moves less
      const { cx, cy } = this.room;
      const far = 0.42;
      if (this.back) this.back.style.transform = `translate3d(${(cx + (x.x - cx) * far).toFixed(2)}px, ${(cy + (y.x - cy) * far).toFixed(2)}px, 0) scale(${(1 + (z.x - 1) * far).toFixed(4)})`;
    }
    return !done;
  }

  private movePuppet(p: Puppet, now: number, dt: number): boolean {
    spring(p.seat, p.seatTo, 7, 1, dt);
    let busy = !still(p.seat, p.seatTo, 0.0006, 0.004);
    const to = this.place(p);
    p.put = true;
    const waiting = p.hop && now < p.hop.at;
    if (!waiting) {
      spring(p.dx, 0, 9.5, 1, dt);
      spring(p.dy, 0, 9.5, 1, dt);
      spring(p.ds, 0, 9.5, 1, dt);
    }
    spring(p.dl, 0, 9, 1, dt);
    if (still(p.dx, 0, 0.08, 1) && still(p.dy, 0, 0.08, 1) && still(p.ds, 0, 0.02, 0.3)) p.dx.x = p.dy.x = p.ds.x = p.dx.v = p.dy.v = p.ds.v = 0;
    else busy = true;
    if (still(p.dl, 0, 0.004, 0.03)) p.dl.x = p.dl.v = 0;
    else busy = true;

    // up in the air, and the give as it lands
    let up = 0;
    if (p.hop && now >= p.hop.at) {
      const u = (now - p.hop.at) / p.hop.ms;
      if (u >= 1) {
        p.squash.v += Math.min(4.6, 1.6 + p.hop.h / 16);
        p.hop = null;
      } else up = p.hop.h * 4 * u * (1 - u);
    }
    if (p.hop) busy = true;
    spring(p.squash, 0, 19, 0.42, dt);
    spring(p.lean, 0, 13, 0.4, dt);
    if (!still(p.squash, 0, 0.002, 0.02) || !still(p.lean, 0, 0.05, 0.5)) busy = true;
    else p.squash.x = p.squash.v = p.lean.x = p.lean.v = 0;

    const [l, r] = ARMS[p.pose];
    spring(p.armL, l, 17, 0.62, dt);
    spring(p.armR, r, 17, 0.62, dt);
    if (this.reduced) {
      p.armL.x = l;
      p.armR.x = r;
    }
    if (!still(p.armL, l, 0.2, 2) || !still(p.armR, r, 0.2, 2)) busy = true;

    p.at = { x: to.x + p.dx.x, y: to.y + p.dy.x, s: Math.max(1, to.s + p.ds.x), l: Math.max(0, Math.min(1, to.l + p.dl.x)), z: to.z, a: to.a };
    this.write(p, up);
    return busy;
  }

  private write(p: Puppet, up: number) {
    const el = p.parts;
    if (!el) return;
    const { x, y, s, l, z, a } = p.at;
    const k = s / U;
    const t = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    if (p.shown.t !== t) {
      p.shown.t = t;
      el.root.style.transform = t;
    }
    // a name is nearly the same size wherever its owner stands: it has to be read
    const nk = Math.max(0.9, Math.min(1.25, 0.66 + s / 180)).toFixed(2);
    // … and beside the screen's edge a long one goes in from it, instead of out over it with its owner in the middle
    const { x: at, z: zoom } = this.cam;
    const toLeft = Math.round(at.x / zoom.x + x) - 4;
    const toRight = Math.round((this.frame.w - at.x) / zoom.x - x) - 4;
    const more = Math.round((Number(nk) - 1) * 50);
    const nt = `translateX(${Math.min(toLeft, toRight) > 68 ? "-50%" : `clamp(${more}% - ${toLeft}px, -50%, ${toRight}px - ${100 + more}%)`}) scale(${nk})`;
    if (p.shown.k !== nt) {
      p.shown.k = nt;
      el.name.style.transform = nt;
    }
    // (whoever stands in the middle has nobody's name beside theirs)
    const mid = p.id === (this.shot.kind === "close" ? this.shot.id : this.shot.kind === "ring" ? this.shot.centre : null) ? "1" : "";
    if (p.shown.mid !== mid) {
      p.shown.mid = mid;
      el.name.toggleAttribute("data-mid", !!mid);
    }
    // how big they are here, for what hangs over the head and for the part a thumb can press
    const su = (Math.round(s / 2) * 2).toFixed(0);
    if (p.shown.s !== su) {
      p.shown.s = su;
      el.root.style.setProperty("--s", `${su}px`);
    }
    // things on a turning table lean the other way
    const swing = this.shot.kind === "ring" && this.turn.kind !== "rest" ? Math.max(-11, Math.min(11, this.rot.v * -2.4)) : 0;
    const q = Math.max(-0.24, Math.min(0.24, p.squash.x));
    const f = `translate3d(0, ${(-up).toFixed(2)}px, 0) rotate(${(p.lean.x + swing).toFixed(2)}deg) scale(${(k * (1 + q * 0.7)).toFixed(4)}, ${(k * (1 - q)).toFixed(4)})`;
    if (p.shown.f !== f) {
      p.shown.f = f;
      el.fig.style.transform = f;
      const h = Math.max(0.25, 1 - up / (s * 1.5));
      el.shadow.style.transform = `scale(${(k * (0.7 + 0.3 * h)).toFixed(3)})`;
      el.shadow.style.opacity = (0.35 + 0.65 * h).toFixed(2);
    }
    const zi = String(z);
    if (p.shown.z !== zi) {
      p.shown.z = zi;
      el.root.style.zIndex = zi;
    }
    const li = (1 - l).toFixed(2);
    if (p.shown.l !== li) {
      p.shown.l = li;
      el.dim.style.opacity = li;
      el.name.style.opacity = (0.6 + 0.4 * l).toFixed(2);
      // hats and arms have one picture each: in the dark they are turned down
      el.root.toggleAttribute("data-dim", l < 0.45);
    }
    const o = a < 0.5 ? "0" : "1";
    if (p.shown.o !== o) {
      p.shown.o = o;
      el.root.toggleAttribute("data-away", o === "0");
    }
    const al = p.armL.x.toFixed(1);
    if (p.shown.al !== al) {
      p.shown.al = al;
      el.left.style.transform = `rotate(${al}deg)`;
    }
    const ar = (-p.armR.x).toFixed(1);
    if (p.shown.ar !== ar) {
      p.shown.ar = ar;
      el.right.style.transform = `rotate(${ar}deg)`;
    }
    if (el.eyes) {
      const g = this.gaze(p);
      const e = `translate(${g.x}px, ${g.y}px)`;
      if (p.shown.e !== e) {
        p.shown.e = e;
        el.eyes.style.transform = e;
      }
    }
  }

  /** How far the eyes are turned, in hundredths of the face, by halves: a finer step isn't seen. */
  private gaze(p: Puppet): { x: number; y: number } {
    let dx: number;
    let dy: number;
    if (this.finger) {
      dx = this.finger.x - this.cam.x.x - p.at.x * this.cam.z.x;
      dy = this.finger.y - this.cam.y.x - (p.at.y - 0.6 * p.at.s) * this.cam.z.x;
    } else {
      const at = p.glance ?? this.look;
      const o = at && at !== p.id ? this.puppets.get(at) : null;
      if (!o) return { x: 0, y: 0 };
      dx = o.at.x - p.at.x;
      dy = o.at.y - 0.7 * o.at.s - (p.at.y - 0.6 * p.at.s);
    }
    const d = Math.hypot(dx, dy) || 1;
    const m = Math.min(1, d / 60);
    return { x: Math.round((dx / d) * m * 6.4) / 2, y: Math.round((dy / d) * m * 4.4) / 2 };
  }

  /* ---------------------------------------------------------------- the finger */

  /** The finger comes down at (x, y) of the stage; `on`: whom it came down on. */
  down(x: number, y: number, t: number, on?: string | null) {
    this.finger = { x, y };
    this.wake();
    if (this.spin === "off" || this.shot.kind !== "ring" || this.turn.kind === "whirl") return;
    // someone's head is above where they stand: the finger has them by the feet
    let dx = 0;
    let dy = 0;
    const p = on ? this.puppets.get(on) : null;
    if (p) {
      dx = this.cam.x.x + p.at.x * this.cam.z.x - x;
      dy = this.cam.y.x + p.at.y * this.cam.z.x - y;
    }
    const g = this.under(x + dx, y + dy);
    const caught = this.turn.kind === "coast" && Math.abs(this.rot.v) > 0.5;
    if (caught) {
      this.turn = { kind: "drag" };
      this.rot.v = 0;
      this.mine = true;
    }
    this.grab = { angle: g.angle, rot: this.rot.x, dx, dy, x, linear: g.r < 0.5 || g.r > 2.2, moved: false, caught, from: this.frontIndex() };
    this.trail = [{ t, x: this.rot.x }];
  }

  private under(x: number, y: number) {
    const z = this.cam.z.x * this.room.R;
    // past the far edge the sum runs away: keep to the table
    return angleAt((x - this.cam.x.x) / z, Math.max(-0.85, Math.min(1.9, (y - this.cam.y.x) / z)));
  }

  /** It moves: the table is stuck to it. True once this is a turn of the table and no longer a tap. */
  move(x: number, y: number, t: number): boolean {
    if (this.finger) {
      this.finger = { x, y };
      this.wake();
    }
    const g = this.grab;
    if (!g) return false;
    if (!g.moved) {
      if (Math.abs(x - g.x) < 7) return false;
      g.moved = true;
      g.x = x;
      g.rot = this.rot.x;
      g.angle = this.under(x + g.dx, y + g.dy).angle;
      this.turn = { kind: "drag" };
      this.mine = true;
      this.on.onGrab?.();
    }
    const by = g.linear ? (x - g.x) / (this.room.R * this.cam.z.x * onTable(0).k) : shortest(g.angle, this.under(x + g.dx, y + g.dy).angle);
    let to = g.rot + by;
    if (!g.linear) {
      // counted on from where it is, so a long drag can go right round
      to = this.rot.x + shortest(this.rot.x, g.rot + by);
    }
    if (this.spin === "step") {
      // one seat at a time: past that it gives less and less
      const step = TAU / Math.max(1, this.order.length);
      const base = this.turned(g.from);
      const at = shortest(base, to);
      const over = Math.abs(at) - step * 1.1;
      if (over > 0) to = this.rot.x + shortest(this.rot.x, base + Math.sign(at) * (step * 1.1 + over * 0.18));
    }
    this.rot.x = to;
    this.trail.push({ t, x: to });
    while (this.trail.length > 2 && t - this.trail[0].t > 90) this.trail.shift();
    this.wake();
    return true;
  }

  /** It lets go: the table carries on at the finger's speed and settles with someone at the front. True if it was a turn. */
  up(t: number): boolean {
    const g = this.grab;
    this.grab = null;
    this.finger = null;
    this.wake();
    if (!g || (!g.moved && !g.caught)) return false;
    const a = this.trail[0];
    const b = this.trail[this.trail.length - 1];
    const v = b.t - a.t > 8 && t - b.t < 90 ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0;
    this.rot.v = Math.max(-16, Math.min(16, v));
    const n = Math.max(1, this.order.length);
    const step = TAU / n;
    let to = Math.round((this.rot.x + this.rot.v * 0.24) / step) * step;
    if (this.spin === "step") {
      const base = this.rot.x - shortest(this.turned(g.from), this.rot.x);
      const by = Math.max(-1, Math.min(1, Math.round((to - base) / step)));
      to = base + by * step;
    }
    this.turn = { kind: "coast", to };
    this.wake();
    return true;
  }

  /** The gesture was taken away (a call, a notification): settle where it is. */
  cancel() {
    if (this.grab?.moved || this.grab?.caught) this.up(performance.now() + 1000);
    this.grab = null;
    this.finger = null;
    this.wake();
  }
}
