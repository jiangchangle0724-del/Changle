/**
 * 结算 · the last bottle, drawn (TruthFinale.tsx shows it). It comes up off the table, shakes, the cork
 * flies, and what was in it fills the whole screen and drains away to a pool. Everyone floats in that; the
 * light looks for whoever earned a title, and they jump out of it. Then it rises once more, and leaves the
 * scoreboard behind.
 *
 * Everything here is worked out from the moment alone (`t`, in ms since the host ended the game): nothing is
 * carried from one drawing to the next. So every phone and the big screen show the same thing at the same
 * time, a slow phone drops frames and not the story, a tap can jump ahead, and a test can look at any moment.
 *
 * Two canvases, with the people (page elements) between them: `back` has the dark, the bottle, the light and
 * the liquid behind everyone; `front` the liquid before them, the foam, the spray and the confetti.
 */

export type Point = { x: number; y: number };
/** The bottle as it lies on the table when it all begins: its middle, which way its mouth points (degrees clockwise from the top), and how long it is. */
export type Lying = Point & { angle: number; long: number };
export type Colors = {
  night: string;
  moon: string;
  honey: string;
  /** the room's own light at this heat (truthGlass.ts: GLASS_ROOMS) */
  gel: string;
  gel2: string;
};

/* ---------- when what happens ---------- */

/** What happens when, in ms from the start, for so many titles. */
export type Script = {
  titles: number;
  /** the cork */
  pop: number;
  /** the screen is full */
  full: number;
  /** drained to the pool: the first title begins */
  pool: number;
  /** a title lasts so long; in it: */
  each: number;
  /** the last title is over and it rises again */
  last: number;
  /** full again: behind it the scoreboard takes everyone's place */
  cover: number;
  /** the pool lies low, and it's over */
  end: number;
  /** ...and the last of the confetti has come down */
  clear: number;
};
/** Within a title: the light has found them, they are up in it, they go back. */
export const LEAP = 720;
export const UP = 1240;
export const DIVE = 2260;

export function scriptOf(titles: number): Script {
  const pop = 1500;
  const full = 3300;
  const each = 2700;
  // (nobody has a title yet: from the full screen straight to the board)
  if (!titles) return { titles, pop, full, pool: full, each, last: full, cover: full, end: full + 1250, clear: full + 5400 };
  const pool = 4450;
  const last = pool + titles * each;
  return { titles, pop, full, pool, each, last, cover: last + 850, end: last + 2150, clear: last + 6250 };
}
export type Beat = "shake" | "pour" | "tide" | "board" | number;
/** Where in it `t` is: a number is that title. */
export function beatAt(s: Script, t: number): Beat {
  if (t < s.pop) return "shake";
  if (t >= s.cover) return "board";
  if (t < s.pool) return "pour";
  if (t < s.last) return Math.min(s.titles - 1, Math.floor((t - s.pool) / s.each));
  return "tide";
}
/** Where a tap goes from here: the next title, or the board. */
export function nextBeat(s: Script, t: number): number {
  const beat = beatAt(s, t);
  if (beat === "shake") return s.pop;
  if (beat === "pour") return s.titles ? s.pool : s.cover;
  if (typeof beat === "number") return s.pool + (beat + 1) * s.each;
  return beat === "tide" ? s.cover : s.end;
}

/* ---------- where everyone is ---------- */

/** A place in the pool: the middle of whoever floats there, how large they are, and which row (0: in front). */
export type Slot = Point & { size: number; row: number };
/** They sit in a swim ring: its middle under theirs, half its width and height, and how thick it is, in their size; and where the water comes to. */
export const RING = { down: 0.37, rx: 0.56, ry: 0.17, thick: 0.19, water: 0.45 };
export type Stage = {
  w: number;
  h: number;
  /** a wide one: the words on the left, the leap on the right (the big screen, a phone on its side) */
  wide: boolean;
  slots: Slot[];
  /** where a leap ends, and how large they are there */
  high: Point & { size: number };
  /** the top of everyone's heads in the pool: the words stay over it */
  crowd: number;
  /** how high the pool stands while titles are given, from the foot, as a part of the height */
  pool: number;
  /** ...and in the end */
  low: number;
};

/** What the page round it needs: how high the pool lies in the end, from the foot (a phone's is over its buttons), and, on a
    tall screen, where the title over the leap ends and how much the name under it takes, in px. */
export type Needs = { low: number; above: number; below: number };

export function stageOf(n: number, w: number, h: number, needs: Needs): Stage {
  const wide = w > h * 1.1;
  // (a short phone: the pool gives way first)
  const pool = wide ? 0.27 : clamp(0.25 - (0.3 * Math.max(0, 760 - h)) / h, 0.15, 0.25);
  // as many beside each other as stay large enough to know, in one row or two or three
  const least = Math.max(40, Math.min(w, h) * (wide ? 0.11 : 0.125));
  const room = w - least * 0.3;
  const per = Math.max(1, Math.floor(room / (least * 1.2)));
  const rows = Math.min(3, Math.ceil(n / per));
  const size = Math.min(room / Math.ceil(n / rows) / 1.2, Math.min(w, h) * (wide ? 0.19 : 0.2));
  const slots: Slot[] = [];
  let left = n;
  for (let row = rows - 1; row >= 0; row--) {
    const here = Math.ceil(left / (row + 1));
    left -= here;
    // (those behind stand a little higher and smaller, between the ones before them)
    const s = size * (1 - row * 0.1);
    const gap = Math.min(s * 1.36, (w - s * 0.24) / here);
    for (let i = 0; i < here; i++) slots.push({ x: w / 2 + (i - (here - 1) / 2) * gap, y: h * (1 - pool) - s * RING.water - row * size * 0.6, size: s, row });
  }
  // (their hats too, and the hop they give)
  const crowd = h * (1 - pool) - size * (RING.water + 0.78 + (rows - 1) * 0.55);
  if (wide) {
    const across = Math.min(h * 0.42, crowd * 0.64);
    return { w, h, wide, slots, crowd, high: { x: w * 0.72, y: crowd * 0.56, size: across }, pool, low: needs.low };
  }
  // (a crown takes a fifth more, over their head)
  const free = crowd - needs.above - needs.below;
  const across = Math.max(72, Math.min(w * 0.44, h * 0.25, 420, free / 1.2));
  return { w, h, wide, slots, crowd, high: { x: w / 2, y: needs.above + Math.max(0, free - across * 1.2) * 0.45 + across * 0.7, size: across }, pool, low: needs.low };
}

/** Somebody at a moment: the middle of them, how large, how far turned. */
export type Pose = Point & { size: number; turn: number; /** up in the light */ up: boolean; /** the light is on them */ lit: boolean };

/* ---------- arithmetic ---------- */

const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const outCubic = (k: number) => 1 - (1 - k) ** 3;
const inCubic = (k: number) => k ** 3;
const inOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const outBack = (k: number, s = 1.5) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
/** up and down once between a and b */
const swell = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)));

/** the same scatter on every screen */
function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type RGB = readonly [number, number, number];
const rgb = (hex: string): RGB => {
  const h = hex.trim().replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) || 0) as unknown as RGB;
};
const mix = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const ink = ([r, g, b]: RGB, a = 1) => `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${a})`;

/* ---------- a swim ring ---------- */

/** A ring's picture is this wide and high, in the size of whoever sits in it, its middle in the middle. */
export const RING_BOX = { w: 1.7, h: 0.85 };

/**
 * Half a swim ring, `size` being whoever sits in it: the half behind them or the half before them, striped in
 * their color, lit from above. Painted once and moved as a picture.
 */
export function paintRing(el: HTMLCanvasElement, half: "back" | "front", size: number, color: string, colors: Pick<Colors, "night" | "moon">) {
  const px = 2;
  el.width = Math.round(size * RING_BOX.w * px);
  el.height = Math.round(size * RING_BOX.h * px);
  const c = el.getContext("2d");
  if (!c) return;
  const [hue, moon, night] = [rgb(color), rgb(colors.moon), rgb(colors.night)];
  const front = half === "front";
  c.scale(px, px);
  c.translate((size * RING_BOX.w) / 2, (size * RING_BOX.h) / 2);
  const [rx, ry, thick] = [RING.rx * size, RING.ry * size, RING.thick * size];
  const from = front ? 0 : Math.PI;
  const arc = (a: number, b: number, width: number, style: string, dy = 0) => {
    c.strokeStyle = style;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(0, dy, rx, ry, 0, a, b);
    c.stroke();
  };
  // the stripes, wider where the ring comes towards us
  const n = 6;
  for (let i = 0; i < n; i++) {
    const at = (k: number) => from + Math.PI * (k - (front ? 0.045 : 0) * Math.sin(k * TAU));
    arc(at(i / n) - 0.012, at((i + 1) / n) + 0.012, thick, ink(i % 2 ? mix(moon, hue, 0.06) : hue));
  }
  // round: dark below, light above, and a shine along its shoulder
  c.globalCompositeOperation = "source-atop";
  const g = c.createLinearGradient(0, -ry - thick / 2, 0, ry + thick / 2);
  if (front) {
    g.addColorStop(0.3, ink(moon, 0.1));
    g.addColorStop(0.62, ink(night, 0));
    g.addColorStop(1, ink(night, 0.5));
  } else {
    g.addColorStop(0, ink(moon, 0.25));
    g.addColorStop(0.3, ink(night, 0.12));
    g.addColorStop(0.55, ink(night, 0.5));
  }
  c.fillStyle = g;
  c.fillRect(-size, -size, 2 * size, 2 * size);
  c.lineCap = "round";
  if (front) {
    arc(0.28, Math.PI - 0.28, thick * 0.34, ink(moon, 0.22), -thick * 0.2);
    arc(1.75, 2.5, thick * 0.15, ink(moon, 0.9), -thick * 0.22);
    arc(1.5, 1.58, thick * 0.15, ink(moon, 0.9), -thick * 0.22);
  }
}

/* ---------- the film ---------- */

type Splash = { t: number; x: number; k: number };
type Drop = { b: number; a: number; v: number; r: number; k: number };
type Bubble = { x: number; r: number; v: number; o: number; s: number; near: boolean };
type Bit = { b: number; side: number; a: number; v: number; w: number; h: number; c: number; r: number; f: number };

/** bubbles: a third of them always, the rest only in a low pool, which would look flat without */
const MOST = 230;

/** the bottle's picture (scripts/art/truth_bottle.py): its size, where the cork ends and the lip begins, and its label */
const BOTTLE = { w: 362, h: 1000, cork: 57, lip: 60, label: { x: 0.226, y: 0.568, w: 0.548, h: 0.255 } };

export type Pictures = { bottle: CanvasImageSource | null; label: CanvasImageSource | null };

export class TruthFilm {
  readonly script: Script;
  readonly stage: Stage;
  private readonly splashes: Splash[] = [];
  private readonly drops: Drop[];
  private readonly bubbles: Bubble[];
  private readonly bits: Bit[];
  private readonly c: { night: RGB; moon: RGB; honey: RGB; gel: RGB; gel2: RGB };
  /** a sheet of finished bubbles, drops of light and a soft round glow: drawn once, stamped many times */
  private readonly stamps: { bubble: HTMLCanvasElement; glow: HTMLCanvasElement; foam: HTMLCanvasElement; shaft: HTMLCanvasElement };
  /** sizes on a phone 390 wide are 1 */
  private readonly u: number;

  constructor(
    readonly winners: readonly (readonly number[])[],
    n: number,
    w: number,
    h: number,
    colors: Colors,
    private readonly lying: Lying | null,
    needs: Needs = { low: 0.07, above: h * 0.27, below: 70 },
    /** a phone that can't keep up draws fewer of everything small */
    private readonly few = false,
  ) {
    this.script = scriptOf(winners.length);
    this.stage = stageOf(n, w, h, needs);
    this.u = clamp(Math.min(w, h) / 390, 0.8, 2.3);
    this.c = { night: rgb(colors.night), moon: rgb(colors.moon), honey: rgb(colors.honey), gel: rgb(colors.gel), gel2: rgb(colors.gel2) };
    const roll = dice(20261225);
    const many = few ? 0.55 : 1;
    this.drops = Array.from({ length: Math.round(150 * many) }, () => ({ b: roll() ** 1.4 * 1150, a: (roll() - 0.5) * 1.15, v: 0.55 + roll() * 0.75, r: 1.6 + roll() ** 2 * 6, k: roll() }));
    this.bubbles = Array.from({ length: Math.round(MOST * many) }, () => ({ x: roll(), r: 1.4 + roll() ** 3 * 9, v: 70 + roll() * 170, o: roll(), s: roll() * TAU, near: roll() > 0.62 }));
    this.bits = Array.from({ length: Math.round(110 * many) }, (_, i) => ({ b: roll() * 260 + (i % 2) * 180, side: i % 2 ? 1 : -1, a: 0.25 + roll() * 0.75, v: 0.6 + roll() * 0.75, w: 5 + roll() * 5, h: 8 + roll() * 7, c: Math.floor(roll() * 5), r: roll() * TAU, f: 3 + roll() * 7 }));
    const s = this.script;
    winners.forEach((who, i) => {
      const from = s.pool + i * s.each;
      for (const p of who) {
        const slot = this.stage.slots[p];
        if (!slot) continue;
        this.splashes.push({ t: from + LEAP, x: slot.x, k: 1 }, { t: from + DIVE + 270, x: slot.x, k: 0.8 });
      }
    });
    this.stamps = { bubble: this.bubbleStamp(), glow: this.glowStamp(), foam: this.foamStamp(), shaft: this.shaftStamp() };
  }

  /* ---------- stamps ---------- */

  private sheet(size: number, draw: (c: CanvasRenderingContext2D) => void) {
    const el = document.createElement("canvas");
    el.width = el.height = size;
    const c = el.getContext("2d");
    if (c) draw(c);
    return el;
  }
  private bubbleStamp() {
    const { moon, honey } = this.c;
    return this.sheet(64, (c) => {
      const g = c.createRadialGradient(32, 32, 14, 32, 32, 30);
      g.addColorStop(0, ink(moon, 0.02));
      g.addColorStop(0.72, ink(honey, 0.16));
      g.addColorStop(0.92, ink(moon, 0.75));
      g.addColorStop(1, ink(moon, 0));
      c.fillStyle = g;
      c.beginPath();
      c.arc(32, 32, 30, 0, TAU);
      c.fill();
      // the light in it, top left, and its answer underneath
      c.fillStyle = ink(moon, 0.95);
      c.beginPath();
      c.ellipse(22, 20, 6.5, 4, -0.7, 0, TAU);
      c.fill();
      c.strokeStyle = ink(moon, 0.4);
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(32, 32, 21, 0.4, 1.3);
      c.stroke();
    });
  }
  private glowStamp() {
    const { moon, honey } = this.c;
    return this.sheet(128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, ink(moon, 1));
      g.addColorStop(0.18, ink(mix(honey, moon, 0.4), 0.7));
      g.addColorStop(0.5, ink(honey, 0.2));
      g.addColorStop(1, ink(honey, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
  }
  private foamStamp() {
    const { moon, honey } = this.c;
    return this.sheet(48, (c) => {
      const g = c.createRadialGradient(19, 17, 2, 24, 24, 22);
      g.addColorStop(0, ink(moon, 1));
      g.addColorStop(0.7, ink(mix(moon, honey, 0.28), 0.96));
      g.addColorStop(1, ink(mix(moon, honey, 0.6), 0));
      c.fillStyle = g;
      c.beginPath();
      c.arc(24, 24, 22, 0, TAU);
      c.fill();
    });
  }

  private shaftStamp() {
    const { moon, honey } = this.c;
    return this.sheet(64, (c) => {
      // soft at its sides, gone at its foot
      for (let x = 0; x < 64; x++) {
        const k = Math.exp(-(((x - 31.5) / 13) ** 2));
        const g = c.createLinearGradient(0, 0, 0, 64);
        g.addColorStop(0, ink(moon, 0.62 * k));
        g.addColorStop(0.4, ink(mix(moon, honey, 0.5), 0.3 * k));
        g.addColorStop(1, ink(honey, 0));
        c.fillStyle = g;
        c.fillRect(x, 0, 1, 64);
      }
    });
  }

  /* ---------- the liquid ---------- */

  /** how much of the screen it fills, from the foot */
  level(t: number) {
    const { pop, full, pool, last, cover, end, titles } = this.script;
    const { pool: mid, low } = this.stage;
    const over = 1.12;
    if (t < pop + 160) return -0.06;
    if (t < full) return lerp(-0.06, over, smooth(pop + 160, full, t) ** 1.15);
    const drain = (from: number, to: number, down: number) => lerp(over, down, inOut(clamp((t - from) / (to - from))));
    if (!titles) return drain(full + 60, end, low);
    if (t < pool) return drain(full + 60, pool, mid);
    if (t < last) return mid;
    if (t < cover) return lerp(mid, over, inOut((t - last) / (cover - last)));
    return drain(cover + 60, end, low);
  }
  /** it is on the move: the waves are high */
  private rough(t: number) {
    const { pop, pool, last, end, titles } = this.script;
    const first = smooth(pop + 120, pop + 420, t) * (1 - smooth((titles ? pool : end) - 260, (titles ? pool : end) + 500, t));
    const again = titles ? smooth(last - 40, last + 240, t) * (1 - smooth(end - 260, end + 600, t)) : 0;
    return Math.max(first, again);
  }
  /** its edge at `x` (the near one; `far`: across the pool), as a height on the screen */
  edge(x: number, t: number, far = false) {
    const { h } = this.stage;
    const { u } = this;
    const s = t / 1000;
    const p = far ? 1.7 : 0;
    const a = (h * (0.0045 + 0.02 * this.rough(t))) / (far ? 1.5 : 1);
    let y = h * (1 - this.level(t)) + a * (0.56 * Math.sin((x * 0.0105) / u + s * 2.1 + p) + 0.3 * Math.sin((x * 0.0231) / u - s * 3.2 + p * 2) + 0.14 * Math.sin((x * 0.049) / u + s * 5.1 + p));
    // where somebody has just come out of it or gone back in, rings go out from there
    for (const it of this.splashes) {
      const d = (t - it.t) / 1000;
      if (d < 0 || d > 1.5) continue;
      const wide = (34 + d * 230) * u;
      const off = Math.abs(x - it.x) - d * 190 * u;
      y -= it.k * 17 * u * Math.exp(-d * 3) * Math.cos(d * 13 + (off / wide) * 2) * Math.exp(-((off / wide) ** 2));
    }
    return far ? y - this.deep(t) : y;
  }
  /** how much of its top one sees: less as it comes up to the eye */
  private deep(t: number) {
    return this.stage.h * 0.034 * (1 - smooth(0.4, 1, this.level(t)));
  }

  private run(c: CanvasRenderingContext2D, t: number, far: boolean) {
    const { w } = this.stage;
    const step = Math.max(6, w / 70);
    for (let x = 0; x <= w + step; x += step) {
      const y = this.edge(x, t, far);
      if (x) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
  }

  /* ---------- the bottle ---------- */

  private bottle(t: number) {
    const { w, h } = this.stage;
    const { pop, full } = this.script;
    const { u } = this;
    const long = Math.min(h * (this.stage.wide ? 0.7 : 0.56), w * 1.35);
    const from = this.lying ?? { x: w / 2, y: h * 0.5, angle: 0, long: long * 0.8 };
    const k = outBack(clamp(t / 560), 1.1);
    const at = ((((from.angle + 180) % 360) + 360) % 360) - 180;
    // three times, harder each time; then the cork, and the bottle kicks back
    const shake = 0.34 * swell(t, 560, 830) + 0.66 * swell(t, 900, 1180) + 1.05 * swell(t, 1230, pop + 30);
    const kick = t < pop ? 0 : Math.exp(-(t - pop) / 170) * Math.sin((t - pop) / 38);
    const sink = smooth(pop + 700, full, t);
    return {
      x: lerp(from.x, w / 2, clamp(k, 0, 1.2)) + Math.sin(t * 0.082) * 8 * u * shake,
      y: lerp(from.y, h * (this.stage.wide ? 0.62 : 0.6), clamp(k, 0, 1.2)) + kick * 16 * u + sink * h * 0.05,
      turn: lerp(at, 0, k) + (Math.sin(t * 0.082 + 0.9) * 3.6 * shake + sink * 5),
      long: lerp(from.long, long, k) * (1 + 0.035 * shake),
      shake,
      // how far the cork has crept out
      cork: clamp(0.25 * swell(t, 560, 830) + smooth(900, pop, t)),
    };
  }
  /** the mouth of the bottle, where it all comes out */
  private mouth(t: number): Point {
    const b = this.bottle(t);
    const a = (b.turn * Math.PI) / 180;
    const r = b.long * (0.5 - BOTTLE.lip / BOTTLE.h);
    return { x: b.x + Math.sin(a) * r, y: b.y - Math.cos(a) * r };
  }

  private drawBottle(c: CanvasRenderingContext2D, t: number, pics: Pictures) {
    const { pop, full } = this.script;
    if (t > full + 80) return;
    const b = this.bottle(t);
    const { night } = this.c;
    const [bw, bh] = [(b.long * BOTTLE.w) / BOTTLE.h, b.long];
    // its light on the dark behind it, brighter the harder it shakes
    const glow = (0.35 + 0.65 * clamp(b.shake + smooth(1200, pop, t))) * smooth(0, 500, t) * (1 - smooth(pop + 500, full, t));
    this.glow(c, b.x, b.y, bh * (0.95 + 0.25 * b.shake), glow * 0.62);
    if (!pics.bottle) return;
    c.save();
    c.translate(b.x, b.y);
    c.rotate((b.turn * Math.PI) / 180);
    const popped = t >= pop;
    const cut = (BOTTLE.cork / BOTTLE.h) * bh;
    if (!popped) {
      // the cork, creeping up out of the neck behind the lip
      const up = (b.cork * 20 * bh) / BOTTLE.h;
      c.drawImage(pics.bottle, 0, 0, BOTTLE.w, BOTTLE.cork + 6, -bw / 2, -bh / 2 - up, bw, cut + (6 / BOTTLE.h) * bh);
    }
    c.drawImage(pics.bottle, 0, BOTTLE.cork, BOTTLE.w, BOTTLE.h - BOTTLE.cork, -bw / 2, -bh / 2 + cut, bw, bh - cut);
    if (popped) {
      c.fillStyle = ink(night, 0.85);
      c.beginPath();
      c.ellipse(0, -bh / 2 + cut + bh * 0.004, bw * 0.096, bh * 0.005, 0, 0, TAU);
      c.fill();
    }
    if (pics.label) {
      const l = BOTTLE.label;
      c.globalCompositeOperation = "multiply";
      c.drawImage(pics.label, -bw / 2 + l.x * bw, -bh / 2 + l.y * bh, l.w * bw, l.h * bh);
      c.globalCompositeOperation = "source-over";
    }
    // what's inside is boiling
    const boil = smooth(560, pop, t) * (1 - smooth(pop + 200, pop + 900, t));
    if (boil > 0.02) {
      c.globalAlpha = boil;
      for (let i = 0; i < 26; i++) {
        const q = this.bubbles[i];
        if (!q) break;
        const k = (q.o + (t / 1000) * (0.7 + q.v / 200)) % 1;
        const r = (2 + q.r * 0.5) * this.u;
        this.stamp(c, this.stamps.bubble, (q.x - 0.5) * bw * lerp(0.62, 0.16, smooth(0.45, 0.8, k)), bh * lerp(0.42, -0.4, k), r);
      }
      c.globalAlpha = 1;
    }
    c.restore();
  }

  /** The bottle, empty, at the bottom of the pool: it rocks a little, and the last of the air comes out of it. */
  private sunk(c: CanvasRenderingContext2D, t: number, pics: Pictures) {
    const { full, pool, last, cover, titles } = this.script;
    if (!titles || !pics.bottle || t < full || t > cover) return;
    const { w, h, wide } = this.stage;
    const deep = h * this.stage.pool;
    const long = Math.min(w * (wide ? 0.3 : 0.7), deep * 1.7);
    const down = smooth(full, pool - 150, t);
    const s = t / 1000;
    const x = w * (wide ? 0.3 : 0.47) + Math.sin(s * 0.7) * 5 * this.u;
    const y = lerp(h * 0.72, h - deep * 0.34, down);
    const turn = lerp(12, 74, down) + Math.sin(s * 0.9) * 2.4;
    c.save();
    c.translate(x, y);
    c.rotate((turn * Math.PI) / 180);
    c.globalAlpha = 0.8 * smooth(full, full + 300, t) * (1 - smooth(last + 200, cover, t));
    const wideOf = (long * BOTTLE.w) / BOTTLE.h;
    const cut = (BOTTLE.cork / BOTTLE.h) * long;
    c.drawImage(pics.bottle, 0, BOTTLE.cork, BOTTLE.w, BOTTLE.h - BOTTLE.cork, -wideOf / 2, -long / 2 + cut, wideOf, long - cut);
    if (pics.label) {
      const l = BOTTLE.label;
      c.globalCompositeOperation = "multiply";
      c.drawImage(pics.label, -wideOf / 2 + l.x * wideOf, -long / 2 + l.y * long, l.w * wideOf, l.h * long);
      c.globalCompositeOperation = "source-over";
    }
    c.restore();
    // out of its neck
    const a = (turn * Math.PI) / 180;
    const mouth = { x: x + Math.sin(a) * long * 0.45, y: y - Math.cos(a) * long * 0.45 };
    c.save();
    for (let i = 0; i < 9; i++) {
      const q = this.bubbles[i * 5 % this.bubbles.length];
      const k = (s * (0.34 + q.o * 0.16) + i / 9) % 1;
      const by = mouth.y - k * deep * 1.05;
      const bx = mouth.x + Math.sin(k * 7 + q.s) * 7 * this.u + k * 12 * this.u;
      const under = by - this.edge(bx, t, true);
      if (under < 3) continue;
      c.globalAlpha = 0.8 * down * clamp(under / (20 * this.u)) * smooth(0, 0.12, k);
      this.stamp(c, this.stamps.bubble, bx, by, (2.4 + q.o * 4.2) * this.u * (0.7 + 0.5 * k));
    }
    c.restore();
  }

  private glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
    if (a <= 0.004) return;
    c.save();
    c.globalAlpha = clamp(a);
    c.drawImage(this.stamps.glow, x - r, y - r, 2 * r, 2 * r);
    c.restore();
  }
  private stamp(c: CanvasRenderingContext2D, what: HTMLCanvasElement, x: number, y: number, r: number) {
    c.drawImage(what, x - r, y - r, 2 * r, 2 * r);
  }

  /* ---------- everyone ---------- */

  /** the title being given at `t`, how far into it, and whom it goes to */
  private title(t: number) {
    const beat = beatAt(this.script, t);
    return typeof beat === "number" ? { i: beat, at: t - this.script.pool - beat * this.script.each, who: this.winners[beat] } : null;
  }
  /** where a winner stands up there: side by side when there are more */
  private spot(k: number, of: number): Point & { size: number } {
    const { high, w, wide } = this.stage;
    if (of < 2) return high;
    const size = Math.min(high.size * (of === 2 ? 0.8 : 0.66), (wide ? w * 0.46 : w * 0.92) / of / 1.12);
    return { x: high.x + (k - (of - 1) / 2) * size * 1.14, y: high.y, size };
  }
  /** Somebody at a moment: afloat, looking up as the light goes by, or up in it. */
  pose(i: number, t: number): Pose {
    const slot = this.stage.slots[i];
    if (!slot) return { x: 0, y: 0, size: 0, turn: 0, up: false, lit: false };
    const base = this.stage.h * (1 - this.stage.pool);
    const s = t / 1000;
    // (in the pool: up and down with the water under them, those behind a little less)
    const ride = (this.edge(slot.x, t) - base) * (1 - slot.row * 0.25);
    const rest: Pose = { x: slot.x, y: slot.y + ride, size: slot.size, turn: Math.sin(s * 1.6 + i * 2.1) * 5, up: false, lit: false };
    const now = this.title(t);
    if (!now) {
      return rest;
    }
    const beam = this.beam(t);
    const lit = !!beam && now.at < LEAP && Math.abs(beam.x - slot.x) < slot.size * 0.62;
    const k = now.who.indexOf(i);
    if (k < 0) {
      // the others: a hop each when somebody has it
      const hop = Math.abs(Math.sin(clamp((now.at - UP - ((i * 53) % 160)) / 760) * TAU)) * (now.at > UP && now.at < UP + 1000 ? 1 : 0);
      return { ...rest, y: rest.y - hop * slot.size * 0.22, lit };
    }
    const to = this.spot(k, now.who.length);
    if (now.at < LEAP) {
      // they duck before they jump
      const duck = swell(now.at, LEAP - 170, LEAP + 40);
      return { ...rest, y: rest.y + duck * slot.size * 0.3, lit };
    }
    if (now.at < DIVE) {
      const up = clamp((now.at - LEAP) / (UP - LEAP));
      const y = lerp(rest.y, to.y, outBack(up, 1.35));
      const hang = Math.sin((now.at - UP) / 260) * to.size * 0.018 * smooth(UP, UP + 200, now.at);
      return { x: lerp(rest.x, to.x, outCubic(up)), y: y + hang, size: lerp(rest.size, to.size, outBack(up, 1.2)), turn: rest.turn * (1 - up) + (to.x >= rest.x ? 1 : -1) * 360 * outCubic(up) + Math.sin((now.at - UP) / 210) * 3 * smooth(UP, UP + 150, now.at), up: true, lit: true };
    }
    const down = clamp((now.at - DIVE) / 290);
    return { x: lerp(to.x, rest.x, down), y: lerp(to.y, rest.y, inCubic(down)), size: lerp(to.size, rest.size, inCubic(down)), turn: lerp(0, to.x >= rest.x ? -160 : 160, down) * (1 - smooth(0.85, 1, down)), up: down < 0.9, lit: down < 0.5 };
  }

  /** Their swim ring: it stays on the water when they jump out of it, and rocks. */
  ring(i: number, t: number): Pose {
    const slot = this.stage.slots[i];
    if (!slot) return { x: 0, y: 0, size: 0, turn: 0, up: false, lit: false };
    const base = this.stage.h * (1 - this.stage.pool);
    const ride = (this.edge(slot.x, t) - base) * (1 - slot.row * 0.25);
    const slope = (this.edge(slot.x + slot.size * 0.4, t) - this.edge(slot.x - slot.size * 0.4, t)) / (slot.size * 0.8);
    return { x: slot.x, y: slot.y + ride + slot.size * RING.down, size: slot.size, turn: (Math.atan(slope) * 180) / Math.PI + Math.sin(t / 620 + i * 2.1) * 2.5, up: false, lit: false };
  }

  /** The light: where it falls, how wide, how strong. */
  beam(t: number): (Point & { wide: number; a: number }) | null {
    const now = this.title(t);
    if (!now) return null;
    const { w, slots, high } = this.stage;
    const home = (i: number) => {
      const who = this.winners[i];
      const xs = who?.map((p) => slots[p]?.x ?? w / 2) ?? [w / 2];
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    const to = home(now.i);
    const from = now.i ? home(now.i - 1) : w * 0.5;
    const foot = this.edge(to, t);
    const wide = (slots[0]?.size ?? 60) * (now.who.length > 1 ? 1.1 : 0.85);
    if (now.at < LEAP) {
      // it looks about: past one end, past the other, and there
      const k = clamp(now.at / (LEAP - 60));
      const away = (1 - k) ** 1.6;
      const x = lerp(from, to, smooth(0.35, 1, k)) + Math.sin(k * 9.6) * w * 0.42 * away * smooth(0, 0.12, k);
      return { x, y: foot, wide, a: smooth(0, 140, now.at) };
    }
    const up = outCubic(clamp((now.at - LEAP) / (UP - LEAP)));
    const gone = 1 - smooth(DIVE + 60, this.script.each, now.at);
    const many = now.who.length;
    return { x: lerp(to, high.x, up), y: lerp(foot, high.y + high.size * 0.62, up), wide: lerp(wide, high.size * (many > 1 ? 1.35 : 0.82), up), a: gone * (0.85 + 0.15 * Math.sin(t / 90)) };
  }

  /* ---------- drawing ---------- */

  /** Everything behind the people. */
  back(c: CanvasRenderingContext2D, t: number, pics: Pictures) {
    const { w, h } = this.stage;
    const { night, moon, honey, gel, gel2 } = this.c;
    const { cover } = this.script;
    c.clearRect(0, 0, w, h);
    const board = t >= cover;
    if (!board) {
      // the room goes dark round the bottle; once it has all been under, the table is gone
      const dark = smooth(0, 420, t);
      c.fillStyle = ink(night, t < this.script.full ? 0.94 * dark : 1);
      c.fillRect(0, 0, w, h);
      const lamp = c.createRadialGradient(w / 2, h * 0.1, 0, w / 2, h * 0.1, Math.max(w, h) * 0.85);
      lamp.addColorStop(0, ink(mix(gel, honey, 0.25), 0.34 * dark));
      lamp.addColorStop(0.55, ink(gel, 0.1 * dark));
      lamp.addColorStop(1, ink(gel, 0));
      c.fillStyle = lamp;
      c.fillRect(0, 0, w, h);
    }
    const beam = this.beam(t);
    if (beam && beam.a > 0.01) {
      const top = { x: lerp(w / 2, beam.x, 0.25), y: -h * 0.12 };
      const g = c.createLinearGradient(top.x, top.y, beam.x, beam.y);
      g.addColorStop(0, ink(moon, 0.95 * beam.a));
      g.addColorStop(0.4, ink(mix(moon, honey, 0.5), 0.55 * beam.a));
      g.addColorStop(1, ink(honey, 0.24 * beam.a));
      // (a soft edge: the same cone again and again, each narrower)
      for (let i = 0; i < 9; i++) {
        const k = 1.3 - i * 0.115;
        c.fillStyle = g;
        c.globalAlpha = 0.105;
        c.beginPath();
        c.moveTo(top.x - 16 * k * this.u, top.y);
        c.lineTo(top.x + 16 * k * this.u, top.y);
        c.lineTo(beam.x + beam.wide * k, beam.y);
        c.quadraticCurveTo(beam.x, beam.y + beam.wide * 0.34 * k, beam.x - beam.wide * k, beam.y);
        c.closePath();
        c.fill();
      }
      c.globalAlpha = 1;
      this.glow(c, beam.x, beam.y - beam.wide * 0.4, beam.wide * 1.9, 0.34 * beam.a);
    }

    if (this.level(t) <= 0) {
      this.drawBottle(c, t, pics);
      return;
    }
    // what's behind everyone: down from the far edge
    const top = h * (1 - this.level(t)) - this.deep(t);
    const g = c.createLinearGradient(0, top, 0, Math.max(top + h * 0.5, h));
    g.addColorStop(0, ink(mix(honey, moon, 0.12), 0.97));
    g.addColorStop(0.14, ink(mix(honey, gel2, 0.55), 0.97));
    g.addColorStop(0.42, ink(mix(gel2, gel, 0.72), 0.97));
    g.addColorStop(0.75, ink(mix(gel, night, 0.42), 0.98));
    g.addColorStop(1, ink(mix(gel, night, 0.7), 0.98));
    c.beginPath();
    this.run(c, t, true);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    // light through it
    c.save();
    c.clip();
    this.shafts(c, t, top, 0.5);
    c.restore();
    this.drawBottle(c, t, pics);
    this.sunk(c, t, pics);
    this.rise(c, t, false);
    // its top, seen a little from above: the light lies on it
    if (this.deep(t) > 0.5) {
      const y = h * (1 - this.level(t));
      const f = c.createLinearGradient(0, y - this.deep(t), 0, y + 4);
      f.addColorStop(0, ink(mix(honey, moon, 0.35), 0.9));
      f.addColorStop(1, ink(mix(honey, gel, 0.4), 0.55));
      c.fillStyle = f;
      c.beginPath();
      this.run(c, t, true);
      const step = Math.max(6, w / 70);
      for (let x = w + step; x >= -step; x -= step) c.lineTo(x, this.edge(x, t));
      c.closePath();
      c.fill();
    }
  }

  /** daylight falling through it, swaying */
  private shafts(c: CanvasRenderingContext2D, t: number, top: number, a: number) {
    const { w, h } = this.stage;
    for (let i = 0; i < 5; i++) {
      const x = w * (0.06 + i * 0.22) + Math.sin(t / 1300 + i * 1.9) * w * 0.05;
      const wide = w * (0.2 + 0.07 * Math.sin(i * 2.3));
      c.save();
      c.globalAlpha = a * (0.6 + 0.4 * Math.sin(t / 900 + i * 2.7));
      c.transform(1, 0, 0.2 * Math.sin(i * 1.7 + 0.4), 1, x, top - 12);
      c.drawImage(this.stamps.shaft, -wide / 2, 0, wide, h * (0.55 + 0.12 * Math.cos(i * 3.1)));
      c.restore();
    }
  }

  /** bubbles on their way up: behind everyone, or before them */
  private rise(c: CanvasRenderingContext2D, t: number, near: boolean) {
    const { w, h } = this.stage;
    const lively = 0.55 + 0.45 * this.rough(t);
    const more = 1 - smooth(0.3, 0.55, this.level(t));
    c.save();
    for (const [i, q] of this.bubbles.entries()) {
      if (q.near !== near) continue;
      const a = i % 3 ? lively * more : lively;
      if (a < 0.02) continue;
      const r = q.r * this.u * (near ? 1.25 : 0.9);
      const span = h * 1.12 + 40;
      const y = h + 20 - ((q.o * span + (t / 1000) * q.v * this.u) % span);
      const x = q.x * w + Math.sin(t / 420 + q.s) * (3 + r) * 0.9;
      const under = y - this.edge(x, t, !near);
      if (under < r * 0.6) continue;
      c.globalAlpha = a * clamp(under / (24 * this.u)) * (near ? 0.85 : 0.6);
      this.stamp(c, this.stamps.bubble, x, y, r);
    }
    c.restore();
  }

  /** Everything before the people. */
  front(c: CanvasRenderingContext2D, t: number) {
    const { w, h } = this.stage;
    const { night, moon, honey, gel, gel2 } = this.c;
    const { pop, end, cover } = this.script;
    c.clearRect(0, 0, w, h);
    const lv = this.level(t);
    // at its height nobody sees through it (what's behind it changes there); in the end only the pool behind the page stays
    const hides = smooth(0.8, 1.02, lv);
    const stays = 1 - smooth(end - 500, end + 250, t);
    if (lv > 0 && stays > 0.01) {
      const top = h * (1 - lv);
      const g = c.createLinearGradient(0, top, 0, Math.max(top + h * 0.5, h));
      g.addColorStop(0, ink(mix(honey, moon, 0.1), lerp(0.42, 1, hides)));
      g.addColorStop(0.16, ink(mix(honey, gel2, 0.6), lerp(0.55, 1, hides)));
      g.addColorStop(0.45, ink(mix(gel2, gel, 0.75), lerp(0.6, 1, hides)));
      g.addColorStop(1, ink(mix(gel, night, 0.55), lerp(0.75, 1, hides)));
      c.globalAlpha = stays;
      c.beginPath();
      this.run(c, t, false);
      c.lineTo(w, h);
      c.lineTo(0, h);
      c.closePath();
      c.fillStyle = g;
      c.fill();
      if (hides > 0.02) {
        c.save();
        c.globalAlpha = 1;
        this.shafts(c, t, Math.max(top, -h * 0.05), 0.55 * hides);
        c.restore();
      }
      // the light along its edge
      c.strokeStyle = ink(moon, 0.8);
      c.lineWidth = 2.2 * this.u;
      c.beginPath();
      this.run(c, t, false);
      c.stroke();
      this.rise(c, t, true);
      c.globalAlpha = stays;
      this.foam(c, t);
      c.globalAlpha = 1;
    }
    this.jet(c, t);
    for (const it of this.splashes) this.splash(c, t, it);
    this.cork(c, t);
    // the flash of it: once
    if (t >= pop && t < pop + 620) {
      const m = this.mouth(pop);
      const k = 1 - clamp((t - pop) / 340);
      this.glow(c, m.x, m.y, Math.max(w, h) * (0.62 + 0.5 * (1 - k)), k);
      this.glow(c, m.x, m.y, Math.min(w, h) * 0.3, k);
      const r = outCubic((t - pop) / 620);
      c.strokeStyle = ink(moon, 0.75 * (1 - r));
      c.lineWidth = (1 - r) * 16 * this.u;
      c.beginPath();
      c.arc(m.x, m.y, r * Math.max(w, h) * 0.62, 0, TAU);
      c.stroke();
    }
    this.confetti(c, t - cover - 520);
  }

  /** foam along the near edge, more of it while it moves */
  private foam(c: CanvasRenderingContext2D, t: number) {
    const { w } = this.stage;
    const rough = this.rough(t);
    const n = Math.round((w / (9 * this.u)) * (this.few ? 0.6 : 1));
    c.save();
    for (let i = 0; i < n; i++) {
      const q = this.bubbles[i % this.bubbles.length];
      const x = ((i + 0.5 + 0.4 * Math.sin(q.s + t / 900)) / n) * w;
      const r = (1.2 + (q.r % 3.2) * 0.8 + rough * (2 + (q.v % 7))) * this.u * 0.9;
      c.globalAlpha = Math.min(1, 0.55 + 0.45 * rough);
      this.stamp(c, this.stamps.foam, x, this.edge(x, t) + (q.o - 0.35) * r * 1.4, r);
    }
    c.restore();
  }

  /** What shoots out of the neck: a column of foam, and drops that fly and fall. */
  private jet(c: CanvasRenderingContext2D, t: number) {
    const { pop, full } = this.script;
    const { h } = this.stage;
    const { u } = this;
    const { moon, honey } = this.c;
    const d = t - pop;
    if (d < 0 || t > full + 200) return;
    const m = this.mouth(t);
    const force = smooth(0, 90, d) * (1 - smooth(950, 1600, d));
    if (force > 0.01) {
      const tall = h * 0.46 * force * (0.93 + 0.07 * Math.sin(t / 23));
      this.glow(c, m.x, m.y - tall * 0.3, tall * 0.75, 0.55 * force);
      const n = this.few ? 44 : 90;
      for (let i = 0; i < n; i++) {
        const q = this.drops[i % this.drops.length];
        // each puff climbs, spreads and thins out
        const k = (i / n + (d / 1000) * 2.6 + q.k * 0.2) % 1;
        const wide = lerp(3, 54, k ** 1.35) * u;
        c.globalAlpha = Math.min(1, force * (1 - k) ** 0.7 * 1.05);
        this.stamp(c, this.stamps.foam, m.x + Math.sin(i * 12.9 + q.k * 40) * wide * 0.8, m.y - tall * k, (5 + 13 * k ** 0.8 + q.k * 7) * u);
      }
      c.globalAlpha = 1;
    }
    c.lineCap = "round";
    for (const q of this.drops) {
      const s = (d - q.b) / 1000;
      if (s < 0 || s > 1.7) continue;
      const v = q.v * h * 1.3;
      const at = (s: number) => ({ x: m.x + Math.sin(q.a) * v * s * 0.74, y: m.y - Math.cos(q.a) * v * s + h * 1.12 * s * s });
      const p = at(s);
      if (p.y > h + 20) continue;
      const r = q.r * u * (1 - 0.25 * s);
      c.globalAlpha = clamp(1.7 - s) * 0.95;
      if (q.k < 0.3) {
        this.stamp(c, this.stamps.glow, p.x, p.y, r * 2.8);
        continue;
      }
      // (fast ones leave a streak)
      const was = at(Math.max(0, s - 0.03));
      c.strokeStyle = ink(q.k > 0.7 ? moon : mix(honey, moon, 0.4), 0.9);
      c.lineWidth = r * 1.5;
      c.beginPath();
      c.moveTo(was.x, was.y);
      c.lineTo(p.x, p.y);
      c.stroke();
      this.stamp(c, this.stamps.foam, p.x, p.y, r);
    }
    c.globalAlpha = 1;
  }

  /** The cork: up, over, and past us. */
  private cork(c: CanvasRenderingContext2D, t: number) {
    const { pop } = this.script;
    const d = (t - pop) / 1000;
    if (d < 0 || d > 0.62) return;
    const m = this.mouth(pop);
    const { w, h } = this.stage;
    const k = d / 0.62;
    const size = this.u * lerp(15, 210, k ** 2.1);
    const x = m.x + w * 0.24 * k ** 1.4;
    const y = m.y - h * (1.5 * k - 0.86 * k * k);
    const { honey, moon, night } = this.c;
    const wood = mix(honey, moon, 0.45);
    c.save();
    c.translate(x, y);
    c.rotate(k * 9.5);
    c.globalAlpha = 1 - smooth(0.82, 1, k);
    const g = c.createLinearGradient(-size / 2, 0, size / 2, 0);
    g.addColorStop(0, ink(mix(wood, night, 0.42)));
    g.addColorStop(0.35, ink(wood));
    g.addColorStop(1, ink(mix(wood, night, 0.5)));
    c.fillStyle = g;
    const [a, b] = [size * 0.42, size * 0.62];
    const r = size * 0.12;
    c.beginPath();
    c.moveTo(-a + r, -b);
    c.arcTo(a, -b, a, b, r);
    c.arcTo(a * 0.94, b, -a, b, r);
    c.arcTo(-a * 0.94, b, -a, -b, r);
    c.arcTo(-a, -b, a, -b, r);
    c.closePath();
    c.fill();
    c.fillStyle = ink(mix(wood, night, 0.55), 0.5);
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.arc(((i * 37) % 10) / 10 * a - a * 0.4, ((i * 53) % 10) / 10 * b * 1.4 - b * 0.7, size * 0.035, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  /** Out of the pool and back into it: drops thrown up. */
  private splash(c: CanvasRenderingContext2D, t: number, it: Splash) {
    const d = (t - it.t) / 1000;
    if (d < 0 || d > 0.95) return;
    const { u } = this;
    const y0 = this.stage.h * (1 - this.stage.pool);
    const n = this.few ? 12 : 22;
    for (let i = 0; i < n; i++) {
      const q = this.drops[(i * 7) % this.drops.length];
      const a = ((i + q.k) / n - 0.5) * 2.1;
      const v = (250 + q.v * 330) * it.k * u;
      const x = it.x + Math.sin(a) * v * d * 0.75;
      const y = y0 - Math.cos(a) * v * d + 980 * u * d * d;
      if (y > y0 + 14 * u) continue;
      c.globalAlpha = clamp(1.05 - d);
      this.stamp(c, this.stamps.foam, x, y, (1.6 + q.r * 0.75) * u * (1 - d * 0.4));
    }
    c.globalAlpha = 1;
  }

  /** Up out of both ends of the pool when the board is there, and down again over all of it. */
  private confetti(c: CanvasRenderingContext2D, d: number) {
    if (d < 0 || d > 4600) return;
    const { w, h } = this.stage;
    const { moon, honey, gel, gel2 } = this.c;
    const colors = [honey, moon, gel, gel2, mix(honey, moon, 0.5)];
    for (const q of this.bits) {
      const s = (d - q.b) / 1000;
      if (s < 0) continue;
      const v = q.v * h * 1.4;
      const drag = (1 - Math.exp(-s * 1.7)) / 1.7;
      const x = (q.side < 0 ? 0 : w) - q.side * Math.cos(q.a) * v * drag * Math.min(1, w / h + 0.25) + Math.sin(s * 2.2 + q.r) * 9 * this.u;
      const y = h * 0.86 - Math.sin(q.a) * v * drag * 1.05 + 62 * this.u * s * s;
      if (y > h + 20 || y < -40) continue;
      c.save();
      c.translate(x, y);
      c.rotate(q.r + s * q.f * 0.7);
      c.scale(1, Math.cos(s * q.f + q.r));
      c.globalAlpha = 1 - smooth(3.4, 4.4, s);
      c.fillStyle = ink(colors[q.c]);
      c.fillRect((-q.w * this.u) / 2, (-q.h * this.u) / 2, q.w * this.u, q.h * this.u);
      c.restore();
    }
    c.globalAlpha = 1;
  }
}
