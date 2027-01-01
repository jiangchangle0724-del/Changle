/**
 * 打碟 · 教她踩拍子 (Dec 31): where a song's beats fall, from a few taps along with it on a phone.
 *
 * The big screen knows how fast a song of ours goes (tempos.ts), but not where in the video its first beat is: YouTube's player gives a page no sound to
 * listen to, so her step is as fast as the song's and may still land between two of its beats. Someone who hears it taps along, once a beat, from a
 * "one" on; the screen keeps it for that video (tempo/steps.ts, and the rooms server for every table after: worker/steps.ts). A song whose tempo nobody
 * has gets that from the taps too, a few more of them. Pure: taps in, a step out.
 */

/** taps it takes when the song's tempo is known, and when it isn't; a pause this long starts the count again */
export const TAPS = { known: 8, unknown: 16, most: 32, gapMs: 1600 } as const;
/** A song's beat: how many a minute, and when a "one" of four falls, milliseconds after its start (0 up to four beats). */
export type Step = { bpm: number; first: number };

/** how uneven taps may be, of a beat (a hand is within a tenth of it) */
const UNEVEN = 0.12;
/** taps this near the song's own tempo (or half or twice it) are taps on it */
const NEAR = 0.07;
/** the same, of another version's tempo: its KTV version goes just as the song does, a concert's doesn't quite, and a beat is off in half a minute */
const SAME = 0.015;

const mod = (x: number, m: number) => ((x % m) + m) % m;
/** A tempo as songs have them: a whole number when it's near one. */
const whole = (bpm: number) => (Math.abs(bpm - Math.round(bpm)) <= 0.45 ? Math.round(bpm) : Math.round(bpm * 2) / 2);

/**
 * The step in `taps` (milliseconds into the song, one after another); `bpm`: the song's tempo where it's known, `near`: another version's. `more`: too few yet; `uneven`: no one
 * time in them.
 */
export function stepOf(taps: readonly number[], bpm: number | null, near = false): Step | "more" | "uneven" {
  const n = taps.length;
  if (n < TAPS.known) return "more";
  // one tap after another at an even pace: the line nearest all of them
  const mi = (n - 1) / 2;
  const mt = taps.reduce((s, t) => s + t, 0) / n;
  let up = 0;
  let down = 0;
  taps.forEach((t, i) => {
    up += (i - mi) * (t - mt);
    down += (i - mi) ** 2;
  });
  const each = up / down;
  if (!(each > 0)) return "uneven";
  const off = Math.sqrt(taps.reduce((s, t, i) => s + (t - mt - (i - mi) * each) ** 2, 0) / n);
  if (off > UNEVEN * each) return "uneven";
  const tapped = 60_000 / each;

  // on the song's own beats, or on every other one, or twice on each
  let song = bpm;
  let every = 1;
  if (song) {
    const k = [0.25, 0.5, 1, 2].reduce((a, b) => (Math.abs(Math.log(tapped / song! / b)) < Math.abs(Math.log(tapped / song! / a)) ? b : a));
    if (Math.abs(Math.log(tapped / song / k)) > (near ? SAME : NEAR)) song = null;
    else if (k === 2) every = 2;
  }
  if (!song) {
    if (n < TAPS.unknown) return "more";
    song = tapped;
    while (song > 176) {
      song /= 2;
      every *= 2;
    }
    while (song < 50) song *= 2;
    song = whole(song);
  }
  // where in the beat they fall: the middle of them all, round the clock
  const beat = 60_000 / song;
  let c = 0;
  let s = 0;
  for (let i = 0; i < n; i += every) {
    c += Math.cos((2 * Math.PI * taps[i]) / beat);
    s += Math.sin((2 * Math.PI * taps[i]) / beat);
  }
  if (Math.hypot(c, s) / Math.ceil(n / every) < 0.75) return "uneven";
  const phase = mod((Math.atan2(s, c) / (2 * Math.PI)) * beat, beat);
  // (the first tap's beat is a "one")
  const one = phase + Math.round((taps[0] - phase) / beat) * beat;
  return { bpm: Math.round(song * 100) / 100, first: Math.round(mod(one, 4 * beat)) };
}

/** How far apart two places in a song are, going by its beats (`beats`: of how many), milliseconds. */
export const apart = (a: number, b: number, bpm: number, beats = 1) => {
  const round = (60_000 / bpm) * beats;
  const d = mod(a - b, round);
  return Math.min(d, round - d);
};

/** taps this near each other at two tables heard the same beat (their speakers, their hands) */
const SAME_MS = 130;
/** Tables a song's step is taken to have, however many tapped it. */
const TABLES = 8;

/**
 * A song's step as the tables that tapped it have it (`n` of them agree), and what the next one says: the middle of theirs when it agrees; when it
 * doesn't, one that three or more agree on loses one of them and stays, any other gives way to it.
 */
export function agree(was: (Step & { n: number }) | null, now: Step): Step & { n: number } {
  if (!was) return { ...now, n: 1 };
  if (Math.abs(was.bpm - now.bpm) < 0.3 && apart(was.first, now.first, now.bpm) <= SAME_MS) {
    // (which beat is the "one" goes by the last to say; where in the beat it falls, by them all)
    const beat = 60_000 / now.bpm;
    const off = mod(was.first - now.first + beat / 2, beat) - beat / 2;
    return { bpm: now.bpm, first: Math.round(mod(now.first + (off * was.n) / (was.n + 1), 4 * beat)), n: Math.min(TABLES, was.n + 1) };
  }
  return was.n >= 3 ? { ...was, n: was.n - 1 } : { ...now, n: 1 };
}

/** A step someone sent, if it can be one. */
export function okStep(bpm: unknown, first: unknown): Step | null {
  if (typeof bpm !== "number" || !(bpm >= 40 && bpm <= 220) || typeof first !== "number" || !Number.isFinite(first)) return null;
  return { bpm: Math.round(bpm * 100) / 100, first: Math.round(mod(first, 240_000 / bpm)) };
}
/** A YouTube video's id. */
export const VIDEO = /^[\w-]{11}$/;
