/**
 * 戏精大赏: the weather on the set (living.tsx loads it as the curtain goes up). Rain, snow, petals, lanterns…
 * drawn on two canvases: one behind the actors, and a few bigger, softer ones that pass in front of them.
 *
 * Thirty pictures a second, small sprites drawn once and stamped, and nothing at all while the page is
 * hidden: a television's browser has to keep up with it for five minutes. One that can't gets coarser
 * pictures, then none: the act comes first. With reduced motion it's one still picture.
 */
import type { Sky as Weather } from "../../data/dramaStaging";

type Range = [number, number];
type Sprite = HTMLCanvasElement;
type G = CanvasRenderingContext2D;

/** How something drifts. Sizes are in hundredths of the set's height, speeds in heights a second. */
type Drift = {
  n: number;
  size: Range;
  vx: Range;
  vy: Range;
  /** side to side: how far (heights), how often (turns a second) */
  sway?: Range;
  /** turns a second */
  spin?: number;
  /** flat things flutter: they turn their edge to us */
  flip?: boolean;
  alpha: Range;
  /** goes dim and bright again, times a second */
  blink?: number;
  /** adds light instead of covering what's behind */
  glow?: boolean;
  /** already as soft as it gets */
  haze?: boolean;
  /** how many of them pass in front of the actors */
  front?: number;
  sprites: () => Sprite[];
};

type P = { x: number; y: number; s: number; vx: number; vy: number; a: number; ph: number; f: number; rot: number; vr: number; k: number; life?: number };

const rnd = ([a, b]: Range) => a + Math.random() * (b - a);
const pick = <X>(xs: X[]) => xs[Math.floor(Math.random() * xs.length)];

/* ------------------------------------------------------------------ what's stamped */

const stamps = new Map<string, Sprite>();
/** A small picture, drawn once: `w` across, in its own pixels. */
function stamp(key: string, w: number, h: number, draw: (g: G) => void): Sprite {
  const had = stamps.get(key);
  if (had) return had;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (g) draw(g);
  stamps.set(key, c);
  return c;
}
/** A soft round one: bright in the middle, gone at the edge. */
const soft = (rgb: string, core = 0.15) =>
  stamp(`soft${rgb}${core}`, 64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, `rgba(${rgb},1)`);
    r.addColorStop(core, `rgba(${rgb},.85)`);
    r.addColorStop(0.5, `rgba(${rgb},.22)`);
    r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
const flake = () =>
  stamp("flake", 32, 32, (g) => {
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 15);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.55, "rgba(246,250,255,.9)");
    r.addColorStop(1, "rgba(235,243,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 32, 32);
  });
const petal = (from: string, to: string) =>
  stamp(`petal${from}`, 48, 48, (g) => {
    const c = g.createLinearGradient(8, 6, 38, 44);
    c.addColorStop(0, from);
    c.addColorStop(1, to);
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(24, 45);
    g.bezierCurveTo(4, 34, 4, 12, 18, 5);
    g.quadraticCurveTo(22, 4, 24, 10);
    g.quadraticCurveTo(26, 4, 30, 5);
    g.bezierCurveTo(44, 12, 44, 34, 24, 45);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,.35)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(24, 40);
    g.quadraticCurveTo(22, 24, 24, 13);
    g.stroke();
  });
const leaf = (from: string, to: string) =>
  stamp(`leaf${from}`, 48, 48, (g) => {
    const c = g.createLinearGradient(6, 8, 42, 40);
    c.addColorStop(0, from);
    c.addColorStop(1, to);
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(4, 44);
    g.bezierCurveTo(4, 16, 22, 4, 44, 4);
    g.bezierCurveTo(44, 26, 30, 44, 4, 44);
    g.fill();
    g.strokeStyle = "rgba(70,24,6,.5)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(2, 46);
    g.quadraticCurveTo(20, 28, 40, 8);
    g.stroke();
  });
const paper = (c: string) =>
  stamp(`paper${c}`, 20, 32, (g) => {
    g.fillStyle = c;
    g.fillRect(2, 2, 16, 28);
    g.fillStyle = "rgba(255,255,255,.28)";
    g.fillRect(2, 2, 16, 9);
  });
const heart = (c: string) =>
  stamp(`heart${c}`, 48, 48, (g) => {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(24, 43);
    g.bezierCurveTo(-6, 22, 6, 3, 17, 6);
    g.quadraticCurveTo(22, 8, 24, 14);
    g.quadraticCurveTo(26, 8, 31, 6);
    g.bezierCurveTo(42, 3, 54, 22, 24, 43);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.45)";
    g.beginPath();
    g.ellipse(15, 15, 4, 6, -0.6, 0, Math.PI * 2);
    g.fill();
  });
const bubble = () =>
  stamp("bubble", 64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 20, 32, 32, 30);
    r.addColorStop(0, "rgba(190,230,255,0)");
    r.addColorStop(0.8, "rgba(200,225,255,.22)");
    r.addColorStop(1, "rgba(255,255,255,.75)");
    g.fillStyle = r;
    g.beginPath();
    g.arc(32, 32, 30, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,.9)";
    g.lineWidth = 3;
    g.lineCap = "round";
    g.beginPath();
    g.arc(32, 32, 21, -2.6, -1.8);
    g.stroke();
  });
const lantern = () =>
  stamp("lantern", 72, 96, (g) => {
    const halo = g.createRadialGradient(36, 46, 6, 36, 46, 36);
    halo.addColorStop(0, "rgba(255,190,90,.55)");
    halo.addColorStop(1, "rgba(255,140,40,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, 72, 96);
    const c = g.createLinearGradient(0, 18, 0, 70);
    c.addColorStop(0, "#ff9a3c");
    c.addColorStop(0.55, "#ffc766");
    c.addColorStop(1, "#fff0b8");
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(24, 20);
    g.quadraticCurveTo(36, 13, 48, 20);
    g.quadraticCurveTo(56, 44, 46, 68);
    g.lineTo(26, 68);
    g.quadraticCurveTo(16, 44, 24, 20);
    g.fill();
    g.strokeStyle = "rgba(190,80,10,.4)";
    g.lineWidth = 1.5;
    for (const x of [30, 36, 42]) {
      g.beginPath();
      g.moveTo(x, 17);
      g.quadraticCurveTo(x + (x - 36) * 0.9, 44, x, 68);
      g.stroke();
    }
    g.fillStyle = "#fffbe0";
    g.beginPath();
    g.ellipse(36, 67, 8, 4, 0, 0, Math.PI * 2);
    g.fill();
  });
const spark = (rgb: string) =>
  stamp(`spark${rgb}`, 48, 48, (g) => {
    const r = g.createRadialGradient(24, 24, 0, 24, 24, 12);
    r.addColorStop(0, `rgba(${rgb},1)`);
    r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, 48, 48);
    g.fillStyle = `rgba(${rgb},.95)`;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const d = i % 2 ? 2.4 : 23;
      g.lineTo(24 + Math.cos(a) * d, 24 + Math.sin(a) * d);
    }
    g.fill();
  });
const note = () =>
  stamp("note", 72, 34, (g) => {
    g.fillStyle = "#7fbf8a";
    g.fillRect(1, 1, 70, 32);
    g.strokeStyle = "#2f6b45";
    g.lineWidth = 2.5;
    g.strokeRect(5, 5, 62, 24);
    g.fillStyle = "#d6efd2";
    g.beginPath();
    g.ellipse(36, 17, 10, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#2f6b45";
    g.fillRect(34.5, 11, 3, 12);
  });
const coin = () =>
  stamp("coin", 40, 40, (g) => {
    const c = g.createLinearGradient(6, 4, 34, 36);
    c.addColorStop(0, "#fff0a8");
    c.addColorStop(0.5, "#ffc93d");
    c.addColorStop(1, "#c98410");
    g.fillStyle = c;
    g.beginPath();
    g.arc(20, 20, 18, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(140,86,6,.75)";
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(20, 20, 13, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "rgba(140,86,6,.75)";
    g.fillRect(15.5, 15.5, 9, 9);
  });
const puff = (rgb: string) =>
  stamp(`puff${rgb}`, 128, 128, (g) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const d = i ? 26 : 0;
      const r = g.createRadialGradient(64 + Math.cos(a) * d, 64 + Math.sin(a) * d * 0.7, 0, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d * 0.7, 36);
      r.addColorStop(0, `rgba(${rgb},.2)`);
      r.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    }
  });

/** The same thing out of focus: for what passes right in front of us. */
const blurred = new Map<Sprite, Sprite>();
function near(s: Sprite): Sprite {
  const had = blurred.get(s);
  if (had) return had;
  const small = document.createElement("canvas");
  const w = Math.max(8, Math.round(s.width / 4));
  const h = Math.max(8, Math.round(s.height / 4));
  small.width = w + 4;
  small.height = h + 4;
  small.getContext("2d")?.drawImage(s, 2, 2, w, h);
  const c = document.createElement("canvas");
  c.width = (w + 4) * 4;
  c.height = (h + 4) * 4;
  const g = c.getContext("2d");
  if (g) {
    g.imageSmoothingQuality = "high";
    // (laid over itself a little apart: a soft edge without a filter)
    g.globalAlpha = 0.3;
    for (const [x, y] of [
      [0, 0],
      [3, 1],
      [-3, -1],
      [1, -3],
      [-1, 3],
    ])
      g.drawImage(small, x, y, c.width, c.height);
  }
  blurred.set(s, c);
  return c;
}

/* ------------------------------------------------------------------ the weathers */

const PARTY = ["#ffb82e", "#ff5fa2", "#31b9ff", "#4be38f", "#b072ff", "#fff3d6"];
const DRIFTS: Partial<Record<Weather, Drift>> = {
  snow: { n: 110, size: [0.5, 1.7], vx: [-0.03, 0.02], vy: [0.06, 0.15], sway: [0.02, 0.25], alpha: [0.55, 1], front: 9, sprites: () => [flake()] },
  petals: { n: 26, size: [2, 3.6], vx: [-0.09, -0.02], vy: [0.05, 0.1], sway: [0.035, 0.3], spin: 0.16, flip: true, alpha: [0.8, 1], front: 4, sprites: () => [petal("#ffdbe8", "#ff8fb6"), petal("#fff0f5", "#ffb3cc"), petal("#ffc3d8", "#f46a9b")] },
  leaves: { n: 18, size: [2.4, 4], vx: [-0.12, -0.03], vy: [0.06, 0.12], sway: [0.05, 0.28], spin: 0.2, flip: true, alpha: [0.85, 1], front: 3, sprites: () => [leaf("#ffb347", "#d9631e"), leaf("#f0803c", "#a83a17"), leaf("#ffd766", "#d99a1e")] },
  embers: { n: 54, size: [0.9, 2.4], vx: [-0.03, 0.05], vy: [-0.17, -0.06], sway: [0.02, 0.5], alpha: [0.5, 1], blink: 1.3, glow: true, front: 5, sprites: () => [soft("255,150,50", 0.3), soft("255,96,30", 0.3), soft("255,214,120", 0.3)] },
  confetti: { n: 70, size: [1, 1.8], vx: [-0.03, 0.03], vy: [0.12, 0.24], sway: [0.03, 0.5], spin: 0.6, flip: true, alpha: [0.95, 1], front: 7, sprites: () => PARTY.map(paper) },
  dust: { n: 44, size: [0.5, 1.3], vx: [-0.012, 0.016], vy: [-0.012, 0.008], sway: [0.02, 0.1], alpha: [0.25, 0.8], blink: 0.25, glow: true, front: 4, sprites: () => [soft("255,226,170", 0.25)] },
  fireflies: { n: 20, size: [1.4, 2.6], vx: [-0.02, 0.02], vy: [-0.014, 0.014], sway: [0.05, 0.12], alpha: [0, 1], blink: 0.35, glow: true, front: 3, sprites: () => [soft("214,255,120", 0.2), soft("255,238,140", 0.2)] },
  lanterns: { n: 11, size: [4.5, 9], vx: [-0.006, 0.012], vy: [-0.032, -0.014], sway: [0.012, 0.09], alpha: [0.75, 1], front: 1, sprites: () => [lantern()] },
  hearts: { n: 20, size: [1.8, 3.8], vx: [-0.015, 0.015], vy: [-0.12, -0.06], sway: [0.03, 0.3], alpha: [0.75, 1], front: 3, sprites: () => ["#ff5f8f", "#ff8fb4", "#ffc2d6"].map(heart) },
  bubbles: { n: 24, size: [1.8, 5], vx: [-0.012, 0.018], vy: [-0.1, -0.04], sway: [0.025, 0.25], alpha: [0.6, 0.95], front: 3, sprites: () => [bubble()] },
  glitter: { n: 54, size: [1, 2.6], vx: [-0.01, 0.01], vy: [0.03, 0.09], sway: [0.015, 0.3], spin: 0.1, alpha: [0, 1], blink: 1.1, glow: true, front: 5, sprites: () => [spark("255,226,130"), spark("255,255,255"), spark("255,170,220")] },
  money: { n: 24, size: [3.6, 5.4], vx: [-0.04, 0.04], vy: [0.09, 0.17], sway: [0.06, 0.35], spin: 0.22, flip: true, alpha: [0.95, 1], front: 4, sprites: () => [note()] },
  fog: { haze: true, n: 9, size: [40, 74], vx: [0.012, 0.045], vy: [-0.003, 0.003], alpha: [0.22, 0.5], front: 2, sprites: () => [puff("176,192,222")] },
  smoke: { haze: true, n: 12, size: [26, 52], vx: [-0.02, 0.03], vy: [-0.05, -0.02], sway: [0.03, 0.08], alpha: [0.18, 0.4], front: 1, sprites: () => [puff("150,144,160"), puff("178,170,176")] },
  steam: { haze: true, n: 11, size: [18, 38], vx: [-0.012, 0.018], vy: [-0.1, -0.05], sway: [0.03, 0.12], alpha: [0.24, 0.56], front: 1, sprites: () => [puff("255,248,236")] },
  mirror: { n: 34, size: [2.4, 6], vx: [0.1, 0.19], vy: [-0.004, 0.004], sway: [0.03, 0.07], alpha: [0.25, 0.7], blink: 0.4, glow: true, front: 4, sprites: () => ["255,90,190", "70,190,255", "255,214,90", "160,120,255", "120,255,190"].map((c) => soft(c, 0.42)) },
  sand: { n: 60, size: [0.4, 1], vx: [0.5, 1.1], vy: [0.01, 0.07], sway: [0.015, 0.7], alpha: [0.35, 0.85], front: 8, sprites: () => [soft("236,196,130", 0.35)] },
};

/* ------------------------------------------------------------------ the two canvases */

/** The widest a canvas gets, in its own pixels: weather is soft, a big television stretches it. */
const WIDEST = 1440;
/** A picture this long after the one before is late, ms; after this many late ones, less to draw. */
const LATE = 75;
const TOO_MANY = 36;

export class SetWeather {
  private kind: Weather = "";
  private back: P[] = [];
  private near: P[] = [];
  private drops: { x: number; y: number; z: number }[] = [];
  private rings: { x: number; y: number; t: number }[] = [];
  private bits: (P & { g: number; sp: Sprite; far: boolean })[] = [];
  private bolt: { at: number; path: [number, number][][] } | null = null;
  private W = 0;
  private H = 0;
  private raf = 0;
  private last = 0;
  private t = 0;
  /** 0 to 1: one weather gives way to the next */
  private up = 0;
  private next: Weather | null = null;
  private dead = false;
  private seen: ResizeObserver | null = null;
  /** late pictures, less the ones on time since; and how much coarser it draws for them (8: not at all) */
  private late = 0;
  private coarse = 1;

  constructor(
    private far: HTMLCanvasElement,
    private front: HTMLCanvasElement,
    private still: boolean,
  ) {
    this.fit();
    if (typeof ResizeObserver !== "undefined") {
      this.seen = new ResizeObserver(() => {
        this.fit();
        if (this.still) this.paint(0);
      });
      this.seen.observe(far);
    }
  }

  private fit() {
    const box = this.far;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1, WIDEST / (box.clientWidth || 1)) / this.coarse;
    const w = Math.round(box.clientWidth * dpr);
    const h = Math.round(box.clientHeight * dpr);
    if (!w || !h || (w === this.W && h === this.H)) return;
    this.W = w;
    this.H = h;
    for (const c of [this.far, this.front]) {
      c.width = w;
      c.height = h;
    }
  }

  /** The sky over this step (nothing: it clears). */
  set(kind: Weather) {
    if (this.coarse > 4 || kind === (this.next ?? this.kind)) return;
    if (this.still || !this.kind) {
      this.next = null;
      this.begin(kind);
      if (this.still) this.paint(0);
      else this.run();
      return;
    }
    this.next = kind;
    this.run();
  }

  private begin(kind: Weather) {
    this.kind = kind;
    this.up = this.still ? 1 : 0;
    this.back = [];
    this.near = [];
    this.drops = [];
    this.rings = [];
    const d = DRIFTS[kind];
    // (a phone's set is small: fewer of everything)
    const share = Math.min(1, Math.max(0.55, this.far.clientWidth / 1100));
    if (d) {
      const kinds = d.sprites().length;
      const make = (near: boolean): P => {
        const s = rnd(d.size) * (near ? 2.4 : 1);
        return { x: Math.random(), y: Math.random(), s, vx: rnd(d.vx) * (near ? 1.6 : 1), vy: rnd(d.vy) * (near ? 1.6 : 1), a: rnd(d.alpha), ph: Math.random() * 7, f: 0.7 + Math.random() * 0.6, rot: d.spin ? Math.random() * 7 : (Math.random() - 0.5) * 0.24, vr: (Math.random() - 0.5) * 2 * (d.spin ?? 0) * Math.PI * 2, k: Math.floor(Math.random() * kinds) };
      };
      this.back = Array.from({ length: Math.round(d.n * share) }, () => make(false));
      this.near = Array.from({ length: Math.round((d.front ?? 0) * share) }, () => make(true));
    } else if (kind === "rain" || kind === "storm") this.drops = Array.from({ length: Math.round((kind === "storm" ? 420 : 280) * share) }, () => ({ x: Math.random() * 1.2, y: Math.random(), z: Math.random() }));
    else if (kind === "stars") this.back = Array.from({ length: Math.round(90 * share) }, () => ({ x: Math.random(), y: Math.random() ** 1.6 * 0.55, s: rnd([0.35, 1.25]), vx: 0, vy: 0, a: rnd([0.35, 1]), ph: Math.random() * 7, f: rnd([0.2, 0.9]), rot: 0, vr: 0, k: 0 }));
  }

  /** Lightning, as the thunder cracks. */
  lightning() {
    if (this.still || this.coarse > 4) return;
    const path: [number, number][][] = [];
    const grow = (x: number, y: number, to: number, wide: number) => {
      const pts: [number, number][] = [[x, y]];
      while (y < to) {
        y += rnd([0.03, 0.07]);
        x += (Math.random() - 0.5) * wide;
        pts.push([x, y]);
        if (path.length < 5 && Math.random() < 0.22) grow(x, y, y + rnd([0.08, 0.2]), wide * 1.2);
      }
      path.push(pts);
    };
    grow(rnd([0.15, 0.85]), -0.02, rnd([0.45, 0.62]), 0.055);
    this.bolt = { at: this.t, path };
    this.run();
  }

  /** Something bursts: paper from both wings, or coins out of the floor. */
  burst(what: "confetti" | "coins") {
    if (this.still || this.coarse > 4) return;
    const n = what === "coins" ? 16 : 64;
    const sp = what === "coins" ? [coin()] : PARTY.map(paper);
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0;
      const [x, y, vx, vy, s] =
        what === "coins"
          ? [0.5 + (Math.random() - 0.5) * 0.24, 0.86, (Math.random() - 0.5) * 0.5, rnd([-0.95, -0.5]), rnd([2, 3.2])]
          : [left ? 0.02 : 0.98, 0.72, (left ? 1 : -1) * rnd([0.15, 0.75]), rnd([-1.25, -0.6]), rnd([1.2, 2.2])];
      this.bits.push({ x, y, vx, vy, s, a: 1, ph: Math.random() * 7, f: rnd([1.5, 3]), rot: Math.random() * 7, vr: rnd([-6, 6]), k: 0, life: 0, g: what === "coins" ? 1.9 : 0.85, sp: pick(sp), far: i % 4 !== 0 });
    }
    this.run();
  }

  private run() {
    if (this.raf || this.dead || this.still) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (ms: number) => {
    this.raf = 0;
    if (this.dead) return;
    // (thirty a second is plenty; a page that was away doesn't leap)
    if (this.last && ms - this.last < 30) {
      this.raf = requestAnimationFrame(this.tick);
      return;
    }
    const dt = this.last ? Math.min(0.08, (ms - this.last) / 1000) : 1 / 30;
    if (this.last) this.late = ms - this.last > LATE ? this.late + 1 : Math.max(0, this.late - 0.5);
    this.last = ms;
    if (this.late > TOO_MANY) this.ease();
    this.t += dt;
    if (this.next !== null) {
      this.up -= dt / 0.7;
      if (this.up <= 0) {
        const to = this.next;
        this.next = null;
        this.begin(to);
      }
    } else this.up = Math.min(1, this.up + dt / 1.4);
    this.paint(dt);
    if (this.kind || this.bits.length || this.bolt || this.next) this.raf = requestAnimationFrame(this.tick);
  };

  /** This screen can't keep up. */
  private ease() {
    this.late = 0;
    this.coarse *= 2;
    if (this.coarse > 4) {
      // (the light, the props and the shaking wall are still there)
      this.kind = "";
      this.next = null;
      this.back = this.near = [];
      this.drops = [];
      this.bits = [];
    } else this.fit();
  }

  private paint(dt: number) {
    const a = this.far.getContext("2d");
    const b = this.front.getContext("2d");
    const { W, H, t } = this;
    if (!a || !b || !W) return;
    for (const g of [a, b]) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, W, H);
    }
    const d = DRIFTS[this.kind];
    if (d) {
      const sp = d.sprites();
      for (const [g, ps, close] of [
        [a, this.back, false],
        [b, this.near, true],
      ] as const) {
        g.globalCompositeOperation = d.glow ? "lighter" : "source-over";
        for (const p of ps) this.drift(g, p, d, close && !d.haze ? near(sp[p.k % sp.length]) : sp[p.k % sp.length], dt, close);
      }
    }
    if (this.kind === "rain" || this.kind === "storm") this.rain(a, b, dt, this.kind === "storm");
    if (this.kind === "stars") {
      a.globalCompositeOperation = "lighter";
      const s = soft("235,240,255", 0.12);
      for (const p of this.back) {
        const r = (p.s * H) / 100;
        a.globalAlpha = this.up * p.a * (0.45 + 0.55 * Math.sin(t * p.f * 6.28 + p.ph) ** 2);
        a.drawImage(s, p.x * W - r * 2, p.y * H - r * 2, r * 4, r * 4);
      }
    }
    if (this.bolt) this.strike(a);
    if (this.bits.length) {
      this.bits = this.bits.filter((p) => {
        p.life = (p.life ?? 0) + dt;
        p.vy += p.g * dt;
        p.vx *= 1 - 0.9 * dt;
        p.x += (p.vx * dt * H) / W;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const g = p.far ? a : b;
        const fade = Math.min(1, Math.max(0, 3.2 - p.life));
        this.put(g, p.sp, p.x * W, p.y * H, (p.s * H) / 100, p.rot, Math.cos(t * p.f * 6 + p.ph), fade);
        return p.y < 1.1 && p.life < 3.2;
      });
    }
  }

  private put(g: G, s: Sprite, x: number, y: number, r: number, rot: number, flat: number, alpha: number) {
    const k = (r * 2) / s.width;
    const c = Math.cos(rot) * k;
    const n = Math.sin(rot) * k;
    g.globalAlpha = Math.max(0, Math.min(1, alpha));
    g.setTransform(c * flat, n * flat, -n, c, x, y);
    g.drawImage(s, -s.width / 2, -s.height / 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  private drift(g: G, p: P, d: Drift, s: Sprite, dt: number, close: boolean) {
    const { W, H, t } = this;
    const pad = (p.s * 2 * H) / 100 / Math.min(W, H) + 0.03;
    p.x += (p.vx * dt * H) / W;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    // round again from the other side
    if (p.y > 1 + pad && p.vy > 0) (p.y = -pad), (p.x = Math.random());
    else if (p.y < -pad && p.vy < 0) (p.y = 1 + pad), (p.x = Math.random());
    if (p.x > 1 + pad) p.x = -pad;
    else if (p.x < -pad) p.x = 1 + pad;
    const [amp, often] = d.sway ?? [0, 0];
    const wave = Math.sin(t * often * p.f * 6.28 + p.ph);
    const x = p.x * W + wave * amp * H;
    const glow = d.blink ? 0.5 + 0.5 * Math.sin(t * d.blink * p.f * 6.28 + p.ph * 2) : 1;
    // (what comes up from the floor fades in, and thins out as it goes up)
    const thin = p.vy < -0.02 && !this.still ? Math.min(1, (1.03 - p.y) * 7) * Math.min(1, p.y * 2.4 + 0.12) : 1;
    this.put(g, s, x, p.y * H, (p.s * H) / 100, p.rot, d.flip ? Math.cos(t * p.f * 2.6 + p.ph) * 0.85 + 0.15 : 1, this.up * p.a * glow * thin * (close ? 0.7 : 1));
  }

  private rain(a: G, b: G, dt: number, hard: boolean) {
    const { W, H, t } = this;
    const lean = hard ? 0.24 : 0.1;
    const paths = [new Path2D(), new Path2D(), new Path2D()];
    for (const p of this.drops) {
      p.y += dt * (1.5 + p.z * 1.3);
      p.x -= (dt * (1.5 + p.z * 1.3) * lean * H) / W;
      const land = 0.8 + p.z * 0.2;
      if (p.y > land) {
        if (p.z > 0.35 && this.rings.length < 40 && Math.random() < 0.5) this.rings.push({ x: p.x, y: land - 0.02, t: 0 });
        p.y = -0.1 - Math.random() * 0.2;
        p.x = Math.random() * 1.25;
      }
      const long = H * (0.04 + p.z * 0.06);
      const path = paths[Math.min(2, Math.floor(p.z * 3))];
      path.moveTo(p.x * W, p.y * H);
      path.lineTo(p.x * W + long * lean, p.y * H - long);
    }
    a.lineCap = "round";
    a.strokeStyle = "rgb(196,216,244)";
    paths.forEach((path, i) => {
      a.globalAlpha = this.up * [0.3, 0.44, 0.62][i] * (hard ? 1.12 : 1);
      a.lineWidth = Math.max(0.8, (H / 400) * [0.8, 1.1, 1.7][i]);
      a.stroke(path);
    });
    // a few right in front of us
    b.lineCap = "round";
    b.strokeStyle = "rgb(222,234,252)";
    b.globalAlpha = this.up * 0.3;
    b.lineWidth = (H / 400) * 2.2;
    b.beginPath();
    for (let i = 0; i < (hard ? 9 : 5); i++) {
      const y = ((t * (2.4 + (i % 3) * 0.3) + i * 0.37) % 1.4) - 0.2;
      const x = ((i * 0.618 + Math.floor(t * 2.4 + i * 0.37) * 0.31) % 1) * W;
      b.moveTo(x - y * lean * H, y * H);
      b.lineTo(x - y * lean * H + H * 0.17 * lean, (y - 0.17) * H);
    }
    b.stroke();
    // where they land
    a.strokeStyle = "rgb(214,228,250)";
    a.lineWidth = H / 420;
    this.rings = this.rings.filter((r) => {
      r.t += dt;
      const k = r.t / 0.45;
      a.globalAlpha = this.up * 0.5 * (1 - k);
      a.beginPath();
      a.ellipse(r.x * W, r.y * H, H * 0.018 * (0.3 + k), H * 0.005 * (0.3 + k), 0, 0, 6.283);
      a.stroke();
      return k < 1;
    });
  }

  private strike(g: G) {
    const { W, H, t } = this;
    const age = t - this.bolt!.at;
    if (age > 0.34) {
      this.bolt = null;
      return;
    }
    // on, off for a blink, on again
    const lit = age < 0.09 || age > 0.15 ? 1 - age * 2.4 : 0;
    if (lit <= 0) return;
    g.globalCompositeOperation = "lighter";
    g.lineJoin = "round";
    for (const [wide, alpha, color] of [
      [9, 0.22, "rgb(130,170,255)"],
      [3.6, 0.55, "rgb(200,220,255)"],
      [1.5, 1, "rgb(255,255,255)"],
    ] as const) {
      g.strokeStyle = color;
      g.lineWidth = (wide * H) / 400;
      g.globalAlpha = alpha * lit;
      g.beginPath();
      for (const line of this.bolt!.path) line.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H)));
      g.stroke();
    }
  }

  stop() {
    this.dead = true;
    this.seen?.disconnect();
    cancelAnimationFrame(this.raf);
    // (Safari keeps a canvas's memory until it's small)
    for (const c of [this.far, this.front]) c.width = c.height = 1;
  }
}
