import { EYE_WORDS } from "../../data/drawEye";

/*
 * 画给团子猜 (你画我猜 for one), without a screen: which six words, and when 团子 says what. The net
 * (eye.ts) only says how sure it is of everything it knows; what makes it a guesser is here.
 */

export const ROUNDS = 6;
export const SECONDS = 20;
/** 团子 looks at the board this often (ms) */
export const LOOK_MS = 320;

/** as sure as this and it speaks, if it hasn't for GAP_MS; it says something every LONG_MS anyway */
const SURE = 0.24;
const GAP_MS = 1050;
const LONG_MS = 2500;
/** as sure as this of the right one, and it is out at once */
const KNOWS = 0.44;
const QUICK_MS = 320;

/** What 团子 said: a thing it knows (its place in EYE_WORDS), and whether that was it. */
export type Said = { word: number; right: boolean };

export class Guesser {
  private said = new Set<number>();
  private last = 0;

  /** `now`: ms since the first line went on the board. */
  constructor(private target: number) {}

  /** It has looked (`sure`: how sure it is of each thing, eye.ts). What does it say, if anything? */
  hear(sure: ArrayLike<number>, now: number): Said | null {
    let rest = 0;
    let best = -1;
    for (let i = 0; i < sure.length; i++) {
      if (this.said.has(i)) continue;
      rest += sure[i];
      if (best < 0 || sure[i] > sure[best]) best = i;
    }
    if (best < 0) return null;
    rest = Math.max(rest, 0.05);
    const since = now - this.last;
    const speaks = (sure[best] / rest >= SURE && since >= GAP_MS) || since >= LONG_MS;
    if ((sure[this.target] / rest >= KNOWS && since >= QUICK_MS) || (best === this.target && speaks)) return { word: this.target, right: true };
    if (!speaks) return null;
    this.said.add(best);
    this.last = now;
    return { word: best, right: false };
  }
}

/** a die that always falls the same way for the same number (mulberry32) */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Six words to draw, from the ones it nearly always gets to the ones it needs drawn clearly. `not`: just had. */
export function sixWords(random: () => number, not: readonly number[] = []): number[] {
  const out: number[] = [];
  for (const level of [1, 1, 2, 2, 3, 3]) {
    const all = EYE_WORDS.flatMap((w, i) => (w.level === level && !not.includes(i) && !out.includes(i) ? [i] : []));
    out.push(all[Math.floor(random() * all.length)]);
  }
  return out;
}

/** The day as a number (20261222), in this phone's own time. */
export const dayOf = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

/** Today's six: the same for everyone, another six tomorrow. */
export const todays = (day: number) => sixWords(dice(day * 7919));
