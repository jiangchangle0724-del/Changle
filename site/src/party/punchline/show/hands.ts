/*
 * One phone, a show of hands. The hands on it are counted by tapping the answers (each tap is one more
 * hand there) or, between two answers, by pulling the line between them.
 */

/** The hands counted so far, one number per answer; `of` is how many may be raised (a person's one hand, or three in the final). */
export type Tally = { counts: number[]; of: number; set: (counts: number[]) => void };

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** One more hand for `slot`: between two answers, once every hand is counted, it comes over from the other side. */
export function raise(t: Tally, slot: number): number[] {
  const next = t.counts.slice();
  if (next.length === 2) {
    if (next[slot] >= t.of) return next;
    if (sum(next) >= t.of) next[1 - slot] -= 1;
    next[slot] += 1;
    return next;
  }
  if (next[slot] < t.of) next[slot] += 1;
  return next;
}

export const lower = (t: Tally, slot: number) => t.counts.map((n, i) => (i === slot ? Math.max(0, n - 1) : n));

/**
 * How much of the screen the first of two answers has: half with no votes in, and the further one
 * pulls ahead the more it takes, though even an answer nobody liked keeps enough to be read.
 */
export const REACH = 0.3;
export const shareOf = (a: number, b: number, of = a + b) => 0.5 + (REACH * (a - b)) / Math.max(1, of);

/** And back: where the line was pulled to, in hands for the first answer (every hand counted). */
export const handsAt = (share: number, of: number) => Math.min(of, Math.max(0, Math.round(((share - 0.5 + REACH) / (2 * REACH)) * of)));
