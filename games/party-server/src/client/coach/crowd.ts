// Everyone on the TV: each player a neon stick figure in their own colour, along the bottom of the
// screen, dancing the coach's move as hard as they are moving (their phone's pulse: the motion
// sensor, or their taps), lighting up and throwing sparks on each beat they hit. A player whose
// phone's camera watches them (the camera mode) dances as they really do: their own joints, a dozen
// times a second, smoothed, the parts the last beat got wrong red a moment (as Dance Central shows
// what to fix). Over each dancer, a word for each beat as the dance games say it: PERFECT, SUPER,
// GOOD, OK, MISS (shared/taps.ts ratingOf). So a player sees themselves on the TV. Drawn in 2D (no
// graphics chip needed), from the same poses as the coach.
import { poseOf, type Doing } from "./moves";
import { BASE, groove, mix, over, type Pose } from "./pose";

/** One player as the TV knows them: their movement now (0 to 1) and their last beat on the beat. */
export interface Dancer {
  id: string;
  name: string;
  color: string;
  /** energy from their last pulse, and when it came (page clock, ms) */
  e: number;
  at: number;
  /** when they last hit a beat (page clock, ms) */
  hitAt: number;
  /** when they last got a gold move (page clock, ms): a gold ring under them, gold sparks */
  goldAt?: number;
  /** their own joints, when their camera watches them (client/camera/body.ts liveJoints) */
  live?: readonly number[];
  /** their last beat's rating (0 to 4), whether it was a gold move got, and when it came */
  rated?: { r: number; gold: boolean; at: number };
  /** the parts their camera saw wrong on their last beat (a bit each, body.ts PARTS), and when */
  wrong?: { mask: number; at: number };
  /** their beats on the beat in a row: from STREAK_FROM, shown with their word (×12) */
  streak?: number;
  /** said over their head all along instead of a word: what their phone needs (it isn't following them) */
  note?: string;
}
const STREAK_FROM = 5;

/** The ratings' colours (MISS to PERFECT), and how long a word stays over a dancer (ms). */
export const RATED = ["#ff6b8b", "#b49bff", "#63d39f", "#7ad7ff", "#fff3a8"];
const WORD_MS = 900;
/** A part got wrong, and how long it stays red (ms) */
const WRONG = "#ff4d6d";
const WRONG_MS = 600;
/** A camera player's bones (liveJoints' joints: 0 head, then right and left of shoulders, elbows, wrists, hips, knees, ankles, toes) and each one's part in body.ts PARTS */
const BONES: [number, number, number][] = [
  [1, 3, 0],
  [3, 5, 1],
  [2, 4, 2],
  [4, 6, 3],
  [7, 9, 4],
  [9, 11, 5],
  [8, 10, 6],
  [10, 12, 7],
  [11, 13, 8],
  [12, 14, 9],
  [1, 2, -1],
  [7, 8, -1],
];

/** A gold move's colour, and how long a dancer glows with it (ms). */
const GOLD = "#ffd84a";
const GOLD_MS = 1100;

/** Each player's colour, in the order they joined: bright on the night background. */
export const PLAYER_COLORS = ["#7ad7ff", "#ff7aa8", "#ffd84a", "#63d39f", "#b49bff", "#ff9f5a", "#5ef0d8", "#ff6b8b", "#c6f05a", "#8fb7ff", "#ffb0e0", "#9af0a0", "#f0c05a", "#d79bff", "#6bd0ff"];

const HIP_Y = 0.875;
const UPPER = 0.29;
const FORE = 0.27;
const THIGH = 0.4;
const SHIN = 0.4;
/** A player whose phone has said nothing for this long stands still, dimmed. */
const QUIET_MS = 2500;

type P2 = [number, number];

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  color: string;
}

export class Crowd {
  readonly canvas = document.createElement("canvas");
  private readonly g: CanvasRenderingContext2D;
  private host: HTMLElement | null = null;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private readonly sparks: Spark[] = [];
  private readonly lastHit = new Map<string, number>();
  private readonly lastGold = new Map<string, number>();

  constructor(private readonly reduced: boolean) {
    this.canvas.className = "crowd-canvas";
    this.g = this.canvas.getContext("2d")!;
  }

  attach(host: HTMLElement) {
    this.host = host;
    if (this.canvas.parentElement !== host) host.append(this.canvas);
    this.w = this.h = 0;
  }

  private resize() {
    if (!this.host) return;
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }

  /** One frame: everyone dancing `doing` at beat position `p` (local: this page's clock, for the fades). */
  /** The rating words, MISS to PERFECT, then a gold move's (words.ts ratingWords: the TV's language). */
  words: readonly string[] = ["MISS", "OK", "GOOD", "SUPER", "PERFECT", "GOLD!"];
  /** Each camera player's joints as drawn: eased towards the newest, so a dozen a second look smooth. */
  private readonly eased = new Map<string, Float32Array>();

  frame(doing: Doing, p: number, secs: number, local: number, dancers: readonly Dancer[]) {
    this.resize();
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    const n = dancers.length;
    if (!n) return;
    // one row; each figure as tall as fits, with room for the name under it and a word over it
    // (on a short screen, a 720p TV, the name and the word are smaller and the figure stands higher,
    // so neither is cut off at the canvas's edge)
    const slot = this.w / n;
    const nameSize = Math.max(12, Math.min(22, slot * 0.16, this.h * 0.15));
    const floorY = Math.min(this.h * 0.8, this.h - nameSize * 1.35 - 6);
    const tall = Math.min(this.h * 0.64, Math.max(floorY - this.wordSize(slot) * 1.1, this.h * 0.5), slot * 1.5);
    const scale = tall / 2.15;
    const moving = poseOf(doing, p, secs);
    const still = groove(over(BASE, {}), p - Math.floor(p), 0.25);
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let i = 0; i < n; i++) {
      const d = dancers[i]!;
      const quiet = local - d.at > QUIET_MS;
      const e = quiet ? 0 : Math.min(1, d.e * 1.4);
      const pose = e >= 0.999 ? moving : mix(still, moving, e, false);
      const hitAge = local - d.hitAt;
      const lit = hitAge >= 0 && hitAge < 380 ? 1 - hitAge / 380 : 0;
      // a new hit: sparks off the figure
      if (d.hitAt > (this.lastHit.get(d.id) ?? 0)) {
        this.lastHit.set(d.id, d.hitAt);
        if (!this.reduced && hitAge < 300) this.spark((i + 0.5) * slot, this.h * 0.78 - tall * 0.75, d.color, local);
      }
      const cx = (i + 0.5) * slot;
      // a gold move got: a gold ring on the floor under them, fading, and gold sparks as it comes
      const goldAge = local - (d.goldAt ?? -1e9);
      if (goldAge >= 0 && goldAge < GOLD_MS) {
        if ((d.goldAt ?? 0) > (this.lastGold.get(d.id) ?? 0)) {
          this.lastGold.set(d.id, d.goldAt ?? 0);
          if (!this.reduced) for (let k = 0; k < 2; k++) this.spark(cx, this.h * 0.78 - tall * 0.75, GOLD, local);
        }
        g.globalAlpha = 1 - goldAge / GOLD_MS;
        g.strokeStyle = GOLD;
        g.lineWidth = Math.max(2, slot * 0.025);
        g.shadowColor = GOLD;
        g.shadowBlur = 14;
        // (round the feet, its bottom clear of the name under them)
        const rx = Math.min(slot * 0.36, tall * 0.42);
        const ry = rx * 0.18;
        g.beginPath();
        g.ellipse(cx, floorY + 2 - ry, rx, ry, 0, 0, Math.PI * 2);
        g.stroke();
        g.shadowBlur = 0;
        g.globalAlpha = 1;
      }
      const alpha = quiet ? 0.28 : 0.45 + 0.55 * Math.max(e, lit);
      if (d.live) {
        const wrongAge = local - (d.wrong?.at ?? -1e9);
        this.liveFigure(this.ease(d.id, d.live), cx, floorY, scale * (1 + 0.06 * lit), d.color, Math.max(alpha, 0.8), lit, wrongAge >= 0 && wrongAge < WRONG_MS ? (d.wrong?.mask ?? 0) : 0);
      } else {
        this.eased.delete(d.id);
        this.figure(pose, cx, floorY, scale * (1 + 0.06 * lit), d.color, alpha, lit);
      }
      // the word for their last beat, over their head
      const wordAge = local - (d.rated?.at ?? -1e9);
      if (d.rated && wordAge >= 0 && wordAge < WORD_MS) {
        const run = d.rated.r >= 2 && (d.streak ?? 0) >= STREAK_FROM ? ` ×${d.streak}` : "";
        this.word((d.rated.gold ? this.words[5]! : this.words[d.rated.r]!) + run, d.rated.gold ? GOLD : RATED[d.rated.r]!, cx, floorY - 2.02 * scale, slot, wordAge);
      }
      if (d.note) {
        const size = this.wordSize(slot) * 0.7;
        g.globalAlpha = 1;
        g.shadowBlur = 0;
        g.fillStyle = GOLD;
        g.font = `700 ${Math.round(size)}px system-ui, -apple-system, "PingFang SC", sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "bottom";
        g.fillText(d.note, cx, Math.max(size * 1.2, floorY - 2.02 * scale), slot - 6);
      }
      // the name
      g.shadowBlur = 0;
      g.globalAlpha = quiet ? 0.5 : 1;
      g.fillStyle = d.color;
      g.font = `700 ${nameSize}px system-ui, -apple-system, "PingFang SC", sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "top";
      g.fillText(d.name, cx, floorY + 6, slot - 8);
      g.globalAlpha = 1;
    }
    this.sparkFrame(local);
  }

  /** A camera player's joints, eased towards the newest (about a tenth of a second behind them). */
  private ease(id: string, to: readonly number[]): Float32Array {
    let e = this.eased.get(id);
    if (!e || e.length !== to.length) {
      e = Float32Array.from(to);
      this.eased.set(id, e);
      return e;
    }
    for (let k = 0; k < to.length; k++) e[k]! += (to[k]! - e[k]!) * 0.35;
    return e;
  }

  /** A camera player as they are: their joints (cm), the floor at (cx, floorY), `scale` pixels a metre; the parts in `wrong` red. */
  private liveFigure(j: Float32Array, cx: number, floorY: number, scale: number, color: string, alpha: number, lit: number, wrong: number) {
    drawLive(this.g, j, cx, floorY, scale, color, alpha, lit, wrong, this.reduced);
  }

  /** A beat's word's size (px), before it pops. */
  private wordSize(slot: number): number {
    return Math.max(12, Math.min(30, slot * 0.2, this.h * 0.17));
  }

  /** A beat's word over a dancer: it pops in, rises a little and fades (still, with reduced motion). */
  private word(text: string, color: string, x: number, y: number, slot: number, age: number) {
    const g = this.g;
    const t = age / WORD_MS;
    const pop = this.reduced ? 1 : 1 + 0.35 * Math.max(0, 1 - age / 160) ** 2;
    const size = this.wordSize(slot) * pop;
    // (inside the canvas: under its top edge, however tall the dancers; a Chinese word is taller than its size)
    y = Math.max(y, size * 1.2 + (this.reduced ? 0 : 10 * t));
    g.save();
    g.globalAlpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    g.font = `900 ${Math.round(size)}px system-ui, -apple-system, "PingFang SC", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "bottom";
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = this.reduced ? 4 : 14;
    g.fillText(text, x, y - (this.reduced ? 0 : 10 * t), slot - 6);
    g.restore();
  }

  /** A stick figure from a pose, the floor at (cx, floorY), `scale` pixels a metre. */
  private figure(p: Pose, cx: number, floorY: number, scale: number, color: string, alpha: number, lit: number) {
    const g = this.g;
    const X = (x: number) => cx + x * scale;
    const Y = (y: number) => floorY - y * scale;
    // the trunk leans with the hips' and the chest's tilt (roll: + leans to the screen's left)
    const th = p.roll + p.cRoll;
    const u: P2 = [-Math.sin(th), Math.cos(th)];
    const r: P2 = [Math.cos(th), Math.sin(th)];
    const pr: P2 = [Math.cos(p.roll), Math.sin(p.roll)];
    const pu: P2 = [-Math.sin(p.roll), Math.cos(p.roll)];
    const P: P2 = [p.rx + p.px, HIP_Y + p.py];
    const S: P2 = [P[0] + u[0] * 0.48, P[1] + u[1] * 0.48];
    const at = (o: P2, a: number, b: number): P2 => [o[0] + r[0] * a + u[0] * b, o[1] + r[1] * a + u[1] * b];
    const shR = at(S, 0.19, p.sR[0]);
    const shL = at(S, -0.19, p.sL[0]);
    const wR = at(S, p.hR[0], p.hR[1]);
    const wL = at(S, p.hL[0], p.hL[1]);
    const eR = bend(shR, wR, UPPER, FORE, 1);
    const eL = bend(shL, wL, UPPER, FORE, -1);
    const hR: P2 = [P[0] + pr[0] * 0.1 - pu[0] * 0.04, P[1] + pr[1] * 0.1 - pu[1] * 0.04];
    const hL: P2 = [P[0] - pr[0] * 0.1 - pu[0] * 0.04, P[1] - pr[1] * 0.1 - pu[1] * 0.04];
    const aR: P2 = [p.rx + p.fR.x, 0.075 + p.fR.lift];
    const aL: P2 = [p.rx + p.fL.x, 0.075 + p.fL.lift];
    const kR = bend(hR, aR, THIGH, SHIN, 1);
    const kL = bend(hL, aL, THIGH, SHIN, -1);
    const head: P2 = [S[0] + u[0] * 0.24, S[1] + u[1] * 0.24];
    g.globalAlpha = alpha;
    g.strokeStyle = lit > 0 ? mixWhite(color, lit * 0.7) : color;
    g.fillStyle = g.strokeStyle;
    g.shadowColor = color;
    g.shadowBlur = this.reduced ? 6 : 10 + 16 * lit;
    g.lineWidth = Math.max(3, scale * 0.075);
    const line = (...pts: P2[]) => {
      g.beginPath();
      g.moveTo(X(pts[0]![0]), Y(pts[0]![1]));
      for (const q of pts.slice(1)) g.lineTo(X(q[0]), Y(q[1]));
      g.stroke();
    };
    // the body: hips up to the shoulders, the shoulders across, then the limbs
    line([ (hR[0] + hL[0]) / 2, (hR[1] + hL[1]) / 2 ], S);
    line(shL, shR);
    line(hL, hR);
    line(shR, eR, wR);
    line(shL, eL, wL);
    line(hR, kR, aR);
    line(hL, kL, aL);
    // feet, turned out a little
    line(aR, [aR[0] + 0.07, aR[1] - 0.03]);
    line(aL, [aL[0] - 0.07, aL[1] - 0.03]);
    // the head
    g.beginPath();
    g.arc(X(head[0]), Y(head[1]), 0.12 * scale, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }

  private spark(x: number, y: number, color: string, local: number) {
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 120;
      this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, born: local, color: Math.random() < 0.3 ? "#ffffff" : color });
    }
    if (this.sparks.length > 400) this.sparks.splice(0, this.sparks.length - 400);
  }

  private sparkFrame(local: number) {
    const g = this.g;
    g.shadowBlur = 0;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      const age = (local - s.born) / 1000;
      if (age > 0.7 || age < 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      const x = s.x + s.vx * age;
      const y = s.y + s.vy * age + 160 * age * age;
      g.globalAlpha = 1 - age / 0.7;
      g.fillStyle = s.color;
      g.beginPath();
      g.arc(x, y, 2.6, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }
}

/**
 * A camera player as they are (body.ts liveJoints: cm), the floor at (cx, floorY), `scale` pixels a
 * metre, in their colour (lit: whiter), the parts in `wrong` red. Also the results' replay (replay.ts).
 */
export function drawLive(g: CanvasRenderingContext2D, j: ArrayLike<number>, cx: number, floorY: number, scale: number, color: string, alpha: number, lit: number, wrong: number, reduced: boolean) {
  const X = (k: number) => cx + (j[2 * k]! / 100) * scale;
  const Y = (k: number) => floorY - (j[2 * k + 1]! / 100) * scale;
  const ink = lit > 0 ? mixWhite(color, lit * 0.7) : color;
  g.globalAlpha = alpha;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.shadowBlur = reduced ? 6 : 10 + 16 * lit;
  g.lineWidth = Math.max(3, scale * 0.075);
  const bone = (x1: number, y1: number, x2: number, y2: number, red: boolean) => {
    g.strokeStyle = red ? WRONG : ink;
    g.shadowColor = red ? WRONG : color;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  };
  // the back: from between the hips to between the shoulders; then the limbs
  bone((X(7) + X(8)) / 2, (Y(7) + Y(8)) / 2, (X(1) + X(2)) / 2, (Y(1) + Y(2)) / 2, (wrong & (1 << 10)) !== 0);
  for (const [a, b, part] of BONES) bone(X(a), Y(a), X(b), Y(b), part >= 0 && (wrong & (1 << part)) !== 0);
  // the head
  g.fillStyle = ink;
  g.shadowColor = color;
  g.beginPath();
  g.arc(X(0), Y(0), 0.12 * scale, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
}

/** The middle joint of a two-bone limb from a to b, bent towards `side` (+1: the screen's right). */
function bend(a: P2, b: P2, l1: number, l2: number, side: number): P2 {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let d = Math.hypot(dx, dy) || 1e-6;
  d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, d));
  const cos = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const ang = Math.acos(cos);
  const base = Math.atan2(dy, dx);
  // the two ways it could bend: the one on `side` (outward)
  const a1 = base + ang;
  const a2 = base - ang;
  const p1: P2 = [a[0] + Math.cos(a1) * l1, a[1] + Math.sin(a1) * l1];
  const p2: P2 = [a[0] + Math.cos(a2) * l1, a[1] + Math.sin(a2) * l1];
  return (p1[0] - p2[0]) * side >= 0 ? p1 : p2;
}

/** A colour towards white by t (0 to 1). */
function mixWhite(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.round(v + (255 - v) * t);
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
