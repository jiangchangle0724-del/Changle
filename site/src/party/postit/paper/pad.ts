import { Paper, type Ink, type Sheet, type Vec3 } from "./engine";
import { sameFace, stampOn, writeFace, type Face } from "./faces";
import { peeling, type Way } from "./peel";

/**
 * The pad of paper a turn is played on: a stack of sheets, each with something written on it, and the
 * ones on their way off. It draws only while something moves. Whoever holds it says what the sheets
 * are (deal), tears the top one off (tear), and may lean on it first (hold): the paper follows a head
 * or a finger before it lets go.
 */
type Leaf = { face: Face; ink: Ink | null };
type Flight = { ink: Ink; way: Way; from: number; since: number; ms: number };

const clamp = (t: number, a = 0, b = 1) => Math.max(a, Math.min(b, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, t: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};

/** How long a sheet takes to go, by itself. */
const TEAR_MS = 430;
const FLIP_MS = 400;
/** a pull this far on its way stays as far as the paper gives without letting go */
export const GIVES = 0.3;

export class Pad {
  private paper: Paper | null;
  /** the same pad without WebGL: the sheets are flat, and slide off */
  private flat: CanvasRenderingContext2D | null = null;
  private stack: Leaf[] = [];
  private flights: Flight[] = [];
  private w = 0;
  private h = 0;
  private top = 0;
  private dpr = 1;
  private zh = true;
  private want = { way: "down" as Way, p: 0, quick: false };
  private way: Way = "down";
  private p = 0;
  /** the turned-up corner of the sheet on top: 0 flat, 1 as it rests, more in a draught */
  private corner = 1;
  private draught = 0;
  private freed = -1e9;
  private raf = 0;
  private last = 0;
  private idle = 0;
  private gone = false;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private color: Vec3,
    /** the phone asks for less motion: a sheet fades instead of flying */
    private still = false,
    plain = false,
  ) {
    this.paper = plain ? null : Paper.on(canvas);
    if (this.paper) this.paper.onRestore = () => this.wake();
    else this.flat = canvas.getContext("2d");
  }

  /** The canvas's size in CSS pixels; the sheets start `top` down from its top edge. */
  size(w: number, h: number, top: number, zh: boolean) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && top === this.top && zh === this.zh && dpr === this.dpr) return;
    Object.assign(this, { w, h, top, zh, dpr });
    if (this.paper) this.paper.resize(w, h, dpr);
    else {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    // what is written was written for the old size
    for (const l of this.stack) this.drop(l);
    this.flights.forEach((f) => this.paper?.drop(f.ink));
    this.flights = [];
    this.write();
    this.draw();
    this.wake();
  }

  /** What the sheets say, the top one first. Sheets already on the pad stay as they are. */
  deal(faces: Face[]) {
    const had = this.stack;
    this.stack = faces.map((face) => {
      const i = had.findIndex((l) => sameFace(l.face, face));
      return i >= 0 ? had.splice(i, 1)[0] : { face, ink: null };
    });
    had.forEach((l) => this.drop(l));
    this.write();
    this.wake();
  }

  /** The pen's own lettering has arrived: write everything again. */
  rewrite() {
    for (const l of this.stack) this.drop(l);
    this.write();
    this.wake();
  }

  /** The first two sheets must be ready; the third is written when nothing else is going on. */
  private write() {
    if (!this.w) return;
    const ready = (l: Leaf | undefined) => {
      if (!l || l.ink) return;
      l.ink = writeFace(this.w, this.h - this.top, this.dpr, l.face, this.zh);
      this.paper?.load(l.ink);
    };
    ready(this.stack[0]);
    ready(this.stack[1]);
    window.clearTimeout(this.idle);
    this.idle = window.setTimeout(() => !this.gone && ready(this.stack[2]), 520);
  }

  private drop(l: Leaf) {
    this.paper?.drop(l.ink);
    l.ink = null;
  }

  /** Lean on the top sheet, `p` of the way off (up to GIVES it only gives); `quick` for a finger, which it must not trail. */
  hold(way: Way, p: number, quick = false) {
    this.want = { way, p: clamp(p), quick };
    this.wake();
  }

  /** A draught: the phone moved, and the corner lifts. */
  stir(speed: number) {
    if (this.still) return;
    this.draught = Math.max(this.draught, clamp(speed / 160) * 0.8);
    this.wake();
  }

  /** The top sheet comes off; the one under it is on top from now on. */
  tear(way: Way, mark?: "ok") {
    const leaf = this.stack.shift();
    if (!leaf?.ink) return;
    if (mark) stampOn(leaf.ink, this.w, this.h - this.top, mark, "");
    const from = this.p > 0.01 && this.way === way ? this.p : 0;
    this.flights.push({ ink: leaf.ink, way, from, since: performance.now(), ms: this.still ? 150 : (way === "down" ? TEAR_MS : FLIP_MS) * (1 - from * 0.6) });
    this.want = { way, p: 0, quick: false };
    this.p = 0;
    this.corner = 0;
    this.freed = performance.now();
    this.write();
    this.wake();
  }

  /** Stamp the sheet on top where it lies. */
  stamp(text: string) {
    const ink = this.stack[0]?.ink;
    if (!ink) return;
    stampOn(ink, this.w, this.h - this.top, "time", text);
    this.wake();
  }

  end() {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.idle);
    this.paper?.end();
  }

  private wake() {
    if (this.raf || this.gone || !this.w) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.gone) return;
    const dt = clamp(now - this.last, 0, 50);
    this.last = now;
    this.flights = this.flights.filter((f) => {
      if (now - f.since < f.ms) return true;
      this.paper?.drop(f.ink);
      return false;
    });
    const { want } = this;
    // changing over from one way to the other goes through flat
    const aim = want.way === this.way ? want.p : 0;
    if (want.quick && want.way === this.way) this.p = aim;
    else this.p += (aim - this.p) * (1 - Math.exp(-dt / (aim > this.p ? 38 : 70)));
    // (asked for once and held: the frame after this one starts on the new way)
    let turned = false;
    if (this.p < 0.002 && aim === 0) {
      this.p = 0;
      turned = this.way !== want.way && want.p > 0;
      this.way = want.way;
    }
    this.draught *= Math.exp(-dt / 160);
    const rest = 1 + this.draught;
    // (the corner of a sheet just uncovered springs up a moment after the one above has cleared it)
    if (now - this.freed > TEAR_MS * 0.55) this.corner += (rest - this.corner) * (1 - Math.exp(-dt / 90));
    this.draw(now);
    const moving = turned || this.flights.length > 0 || Math.abs(aim - this.p) > 0.002 || want.way !== this.way || Math.abs(rest - this.corner) > 0.01 || this.draught > 0.01;
    if (moving) this.raf = requestAnimationFrame(this.frame);
  };

  /** The sheet on top as it lies: held along the top, its foot standing off, one corner turned up by `k`. */
  private lying(w: number, h: number, k: number): Partial<Sheet> {
    const c = Math.min(w, h);
    return {
      bow: { dx: 0, dy: -1, from: -h * 0.05, k: 0.00042 * (500 / h) * clamp(k, 0, 1.6) },
      curl: { dx: Math.SQRT1_2, dy: -Math.SQRT1_2, at: (w + h) * 0.5 * Math.SQRT1_2 - c * 0.2 * k, r: c * 0.1, wrap: 1.75 },
    };
  }

  /** The same sheet pulled `p` of the way off. Going up, it starts from the corner already turned up; going down, that corner lies down first. */
  private pulled(w: number, h: number, way: Way, p: number, corner: number): { sheet: Partial<Sheet>; cast: Sheet["cast"] } {
    if (way === "down") {
      const lay = 0.045;
      if (p < lay) {
        const s = this.lying(w, h, corner * (1 - p / lay));
        return { sheet: s, cast: this.shadeOf(s) };
      }
      return peeling(w, h, "down", (p - lay) / (1 - lay));
    }
    const go = peeling(w, h, "up", p);
    const k = smooth(0, 0.2, p);
    if (k >= 1) return go;
    const from = this.lying(w, h, corner);
    const [a, b] = [from.curl!, go.sheet.curl!];
    const reach = (dx: number, dy: number) => (w * Math.abs(dx) + h * Math.abs(dy)) / 2;
    const angle = mix(Math.atan2(a.dy, a.dx), Math.atan2(b.dy, b.dx), k);
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    const at = reach(dx, dy) - mix(reach(a.dx, a.dy) - a.at, reach(b.dx, b.dy) - b.at, k);
    const sheet: Partial<Sheet> = { ...go.sheet, curl: { dx, dy, at, r: mix(a.r, b.r, k), wrap: mix(a.wrap!, b.wrap!, k) }, bow: { ...from.bow!, k: from.bow!.k * (1 - k) } };
    return { sheet, cast: this.shadeOf(sheet) };
  }

  private shadeOf(s: Partial<Sheet>): Sheet["cast"] {
    const c = s.curl!;
    return { dx: c.dx, dy: c.dy, at: c.at, soft: c.r * 1.1, dark: 0.46 };
  }

  private draw(now = performance.now()) {
    const { w, top } = this;
    const h = this.h - top;
    if (!w || h <= 0) return;
    const [now0, next] = this.stack;
    if (!this.paper) return this.drawFlat(now, h);
    const base = { w, h, paper: this.color, lamp: 0.42 };
    const mid = -top / 2;
    const at = (s: Partial<Sheet>, ink: Ink | null | undefined, more: Partial<Sheet> = {}): { sheet: Sheet } => ({ sheet: { ...base, ...s, ...more, x: s.x ?? 0, y: mid + (s.y ?? 0), ink } });
    const things: Parameters<Paper["draw"]>[0] = [];
    const held = this.pulled(w, h, this.way, this.p, this.corner);
    if (now0 && (this.p > 0 || this.corner > 0)) things.push(at({}, next?.ink, { cast: held.cast }));
    const flights = this.flights.map((f) => {
      const t = clamp((now - f.since) / f.ms);
      if (this.still) return { f, sheet: {} as Partial<Sheet>, cast: undefined, alpha: 1 - t };
      const p = mix(f.from, 1, t * (0.55 + 0.45 * t));
      const { sheet, cast } = this.pulled(w, h, f.way, p, 0);
      return { f, sheet, cast, alpha: 1 - smooth(0.9, 1, p) };
    });
    const newest = flights[flights.length - 1];
    if (now0) things.push(at(held.sheet, now0.ink, this.p > 0 ? {} : { cast: newest?.cast }));
    // the band the pad is bound with stands a little over it
    if (top) things.push({ shade: { x: 0, y: this.h / 2 - top + 3, w: w * 1.1, h: 6, soft: 9, dark: 0.34 } });
    for (let i = flights.length - 1; i >= 0; i--) things.push(at(flights[i].sheet, flights[i].f.ink, { alpha: flights[i].alpha }));
    this.paper.draw(things);
  }

  private drawFlat(now: number, h: number) {
    const ctx = this.flat;
    if (!ctx) return;
    const { w, top } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, this.h);
    const fill = `rgb(${this.color.map((c) => Math.round(c * 255)).join(",")})`;
    const one = (ink: Ink | null | undefined, y: number, turn: number, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(w / 2, top + h / 2 + y);
      ctx.rotate(turn);
      ctx.shadowColor = "rgba(14, 12, 34, 0.35)";
      ctx.shadowBlur = y ? 24 : 0;
      ctx.fillStyle = fill;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.shadowBlur = 0;
      if (ink) ctx.drawImage(ink.canvas, -w / 2, -h / 2, w, h);
      ctx.restore();
    };
    one(this.stack[1]?.ink, 0, 0, 1);
    one(this.stack[0]?.ink, (this.way === "down" ? 1 : -1) * this.p * h, 0, 1);
    for (const f of [...this.flights].reverse()) {
      const t = clamp((now - f.since) / f.ms);
      const s = f.way === "down" ? 1 : -1;
      if (this.still) one(f.ink, 0, 0, 1 - t);
      else one(f.ink, s * (f.from + (1 - f.from) * t * t) * h * 1.15, s * t * t * 0.12, 1);
    }
  }
}
