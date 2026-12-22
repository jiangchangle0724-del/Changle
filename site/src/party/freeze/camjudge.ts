/**
 * The camera judge (摄像头当裁判) as numbers. Each frame the pose model gives everyone it sees as 33
 * points (0 to 1 across the picture, with how sure it is of each). People are followed from frame
 * to frame by where their hips are. Once the hold has begun, each person's points are kept as the
 * still picture of them; from then on, how far their points stray from it, measured in their own
 * torso lengths, says whether they moved. Someone far from the camera, drawn small, is held to the
 * same bar (charliegerard/squid-game-tfjs does this for its webcam red-light-green-light). Like the
 * phone in the hand (motion.ts) it smooths over about 120 ms, so one jumpy frame doesn't count, and
 * learns the model's own jitter on each person in the first 300 ms, raising the bar above it.
 * Kept apart from the camera so the test can drive it.
 */
export type Pt = { x: number; y: number; visibility?: number };
export type Box = { x0: number; y0: number; x1: number; y1: number };
/** `pts`: their points now; `size`: how long they are from shoulders to hips */
export type Seen = { id: number; box: Box; pts: Pt[]; size: number; moved: boolean; score: number };
/** how far the whole picture has slid since the hold began (steady.ts): a phone in a hand is never quite still */
export type Slide = { x: number; y: number };

/** nose, shoulders, elbows, wrists, hips, knees, ankles */
const JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
/** how sure the model must be of a point to judge by it */
const SURE = 0.5;
const LEARN_MS = 300;
/** the bar, in torso lengths: at least this, at most the top, else 2.5 times the jitter it learned */
const BAR = 0.22;
const BAR_TOP = 0.5;
const SMOOTH_S = 0.12;
/** a person not seen for this long has left the picture */
const GONE_MS = 1500;

const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export const hipsOf = (p: Pt[]) => mid(p[23]!, p[24]!);
/** shoulders to hips: a body's own yardstick */
export function torsoOf(p: Pt[]) {
  const s = mid(p[11]!, p[12]!);
  const h = hipsOf(p);
  return Math.max(0.02, Math.hypot(s.x - h.x, s.y - h.y));
}

/** The box around a body, a little wider than its points (the head is above the nose). */
export function boxOf(p: Pt[]): Box {
  let x0 = 1;
  let y0 = 1;
  let x1 = 0;
  let y1 = 0;
  for (const q of p) {
    if ((q.visibility ?? 1) < 0.3) continue;
    x0 = Math.min(x0, q.x);
    y0 = Math.min(y0, q.y);
    x1 = Math.max(x1, q.x);
    y1 = Math.max(y1, q.y);
  }
  if (x1 < x0) return { x0: 0, y0: 0, x1: 0, y1: 0 };
  const t = torsoOf(p);
  return { x0: Math.max(0, x0 - t * 0.15), y0: Math.max(0, y0 - t * 0.35), x1: Math.min(1, x1 + t * 0.15), y1: Math.min(1, y1 + t * 0.1) };
}

const cover = (a: Box, b: Box) => {
  const w = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0));
  const h = Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  const area = (q: Box) => (q.x1 - q.x0) * (q.y1 - q.y0);
  return (w * h) / Math.max(1e-6, area(a) + area(b) - w * h);
};
const sureOf = (p: Pt[]) => JOINTS.reduce((s, j) => s + (p[j]?.visibility ?? 1), 0);

/** The model sometimes finds one person twice: the one it is surer of stays. */
export function distinct(people: Pt[][]): Pt[][] {
  const kept: Pt[][] = [];
  for (const p of people.filter((q) => q.length >= 29).sort((a, b) => sureOf(b) - sureOf(a)))
    if (!kept.some((q) => cover(boxOf(p), boxOf(q)) > 0.55 && Math.hypot(hipsOf(p).x - hipsOf(q).x, hipsOf(p).y - hipsOf(q).y) < torsoOf(q) * 0.7)) kept.push(p);
  return kept;
}

/** How far a body's points are from its still picture, in torso lengths: the mean of the three that strayed most. What the whole picture slid by isn't theirs. */
export function strayOf(ref: Pt[], now: Pt[], slide: Slide = { x: 0, y: 0 }) {
  const t = torsoOf(ref);
  const d: number[] = [];
  for (const j of JOINTS) {
    const a = ref[j];
    const b = now[j];
    if (!a || !b || (a.visibility ?? 1) < SURE || (b.visibility ?? 1) < SURE) continue;
    d.push(Math.hypot(b.x - a.x - slide.x, b.y - a.y - slide.y) / t);
  }
  if (!d.length) return 0;
  d.sort((x, y) => y - x);
  const top = d.slice(0, 3);
  return top.reduce((s, x) => s + x, 0) / top.length;
}

type Track = { id: number; pts: Pt[]; seenAt: number; ref: Pt[] | null; refAt: number; /** the picture's slide when `ref` was taken */ from: Slide; last: number; ema: number; noise: number; moved: boolean; peak: number };

export function camJudge() {
  let tracks: Track[] = [];
  let nextId = 1;
  let armed = false;
  const view = (tr: Track): Seen => ({ id: tr.id, box: boxOf(tr.pts), pts: tr.pts, size: torsoOf(tr.pts), moved: tr.moved, score: tr.peak });
  return {
    /** start judging: each person's next frame is their still picture */
    arm() {
      armed = true;
      for (const tr of tracks) Object.assign(tr, { ref: null, ema: 0, noise: 0, moved: false, peak: 0 });
    },
    /** stop judging (who moved stays, for the photo) */
    disarm() {
      armed = false;
    },
    /** forget who moved, for the next round */
    clear() {
      armed = false;
      for (const tr of tracks) Object.assign(tr, { ref: null, ema: 0, noise: 0, moved: false, peak: 0 });
    },
    get armed() {
      return armed;
    },
    /** One frame: everyone the model sees in it, at time `t` (ms), and how far the picture has slid since the hold began. Gives back everyone followed. */
    feed(people: Pt[][], t: number, slide: Slide = { x: 0, y: 0 }): Seen[] {
      // follow each body: the nearest hips from the last frame, within a torso and a half
      const free = new Set(tracks);
      const pairs = people
        .filter((p) => p.length >= 29)
        .flatMap((p, i) => tracks.map((tr) => ({ i, tr, d: Math.hypot(hipsOf(p).x - hipsOf(tr.pts).x, hipsOf(p).y - hipsOf(tr.pts).y) / torsoOf(tr.pts) })))
        .filter((x) => x.d < 1.5)
        .sort((a, b) => a.d - b.d);
      const taken = new Map<number, Track>();
      for (const { i, tr } of pairs) {
        if (taken.has(i) || !free.has(tr)) continue;
        taken.set(i, tr);
        free.delete(tr);
      }
      people.forEach((p, i) => {
        if (p.length < 29) return;
        let tr = taken.get(i);
        if (!tr) {
          tr = { id: nextId++, pts: p, seenAt: t, ref: null, refAt: 0, from: slide, last: 0, ema: 0, noise: 0, moved: false, peak: 0 };
          tracks.push(tr);
        }
        tr.pts = p;
        tr.seenAt = t;
        if (!armed) return;
        if (!tr.ref) {
          tr.ref = p;
          tr.refAt = t;
          tr.from = slide;
          tr.last = t;
          return;
        }
        const dt = Math.min(0.1, Math.max(0.001, (t - tr.last) / 1000));
        tr.last = t;
        tr.ema += (strayOf(tr.ref, p, { x: slide.x - tr.from.x, y: slide.y - tr.from.y }) - tr.ema) * (1 - Math.exp(-dt / SMOOTH_S));
        if (t - tr.refAt < LEARN_MS) tr.noise = Math.max(tr.noise, tr.ema);
        else if (tr.ema > Math.min(BAR_TOP, Math.max(BAR, tr.noise * 2.5))) tr.moved = true;
        tr.peak = Math.max(tr.peak, tr.ema);
      });
      tracks = tracks.filter((tr) => t - tr.seenAt < GONE_MS || tr.moved);
      return tracks.filter((tr) => tr.seenAt === t || tr.moved).map(view);
    },
  };
}
