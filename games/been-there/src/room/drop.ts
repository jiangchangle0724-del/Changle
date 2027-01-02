// 空投 · The drop: every few rounds, between two turns, a plane comes over and throws parcels out on parachutes, and
// every phone at the table catches what it can, all of them at once: whoever isn't on turn has waited long enough.
// (Around Chinese New Year it rains red envelopes instead: 红包雨.)
//
// The fall is worked out from one number (`seed`), so the room and every screen have the same one, and where a parcel
// is at any moment is a sum (`placeAt`): a phone finds the one under a finger by it, and the big screen draws it. What a
// phone has caught it tells the room as it goes, for everybody to see, and once more when the last one is down. A team
// with several phones has what its best one caught; a computer team is as good as somebody who's rather good at it.
// Plain numbers and sums, for the room and the page both (client/ui/Drop.tsx, client/ui/rain.ts).
import { random } from "../engine/rng";

export const DROP = {
  /** The first comes once the teams have had this many turns between them, each of the others so many after the last:
   * four or five in a game to the target. */
  first: 8,
  every: 20,
  /** So many parcels, each worth this… */
  parcels: 24,
  each: 5,
  /** …and a big one that bursts at the third tap, worth this. */
  knocks: 3,
  big: 40,
  /** The team that catches the most has this on top. */
  most: 50,
  /** With that money about, a game to the target goes so much further, and is about as long as it was without (1,500 games of
   * computers a table: 19 rounds for four teams, 31 for two). */
  target: 500,
  /** What a computer team catches, of each 100 there are: from, to. */
  bot: [42, 82],
  /** What came of the last move has been seen, its money too, this long after the token is down or the answer is in (ms)… */
  after: 900,
  /** …and a first visit's postcard (client/ui/Touchdown.tsx: up for 1.9 s, and out of the way). */
  stamp: 2700,
  /** No world event (engine/world.ts) for so long after one. */
  quiet: 60_000,
  /** The plane comes over, and what to do is on the screen, this long (ms); then the first one falls… */
  fly: 2300,
  /** …one after another, this far apart… */
  apart: 228,
  /** …the last of them on the ground this long after the first set out. */
  fall: 8700,
  /** The phones' last word on what they caught may take this long to come in (a bad line)… */
  late: 1500,
  /** …and then it's seen who has what, this long, before the game goes on. */
  show: 3200,
} as const;

/** The big one is number 24: after the parcels, 0 to 23. */
export const BIG: number = DROP.parcels;
/** All there is to catch in one fall. */
export const DROP_ALL = DROP.parcels * DROP.each + DROP.big;
/** What those caught come to (none of them twice). */
export const worthOf = (got: readonly number[]): number => got.reduce((a, i) => a + (i === BIG ? DROP.big : DROP.each), 0);

export interface Falling {
  /** When it comes in at the top, and how long it's on the way down (ms). */
  at: number;
  dur: number;
  /** Across the screen: 0 left, 1 right. */
  x: number;
  /** How near to you: 0 far (small, slow) to 1 close by (big, quick). */
  near: number;
  /** Its swing: how far (of the screen's width), how often (ms), and where in it it sets out (0 to 1). */
  swing: number;
  beat: number;
  phase: number;
  /** Which of the pictures it is (0 to 3). */
  look: number;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** One fall: the parcels in the order they come, then the big one. */
export function fallOf(seed: number): Falling[] {
  const h = { seed };
  const r = () => random(h);
  // (each about three fifths of the screen on from the last, so that two never come down side by side)
  const from = r();
  const first = Math.floor(r() * 4);
  const all: Falling[] = Array.from({ length: DROP.parcels }, (_, i) => {
    const near = r();
    return {
      at: i * DROP.apart + r() * 90,
      dur: mix(3300, 2500, near),
      x: 0.1 + 0.8 * ((from + i * 0.618034 + r() * 0.08) % 1),
      near,
      swing: mix(0.018, 0.04, r()),
      beat: mix(1500, 2200, r()),
      phase: r(),
      look: (first + i * 3 + Math.floor(i / 4)) % 4,
    };
  });
  all.push({ at: mix(2700, 3500, r()), dur: 4300, x: mix(0.34, 0.66, r()), near: 1, swing: 0.05, beat: 2600, phase: r(), look: 0 });
  return all;
}

/** How far a thing has come, 0 at the top to 1 at the bottom, `t` ms into the fall; outside that it isn't there. */
export const along = (f: Falling, t: number): number => (t - f.at) / f.dur;

/** Above the top edge, and below the bottom one: where they come from and go to (of the screen's height). */
const TOP = -0.14;
const END = 1.14;

/**
 * Where it is `t` ms into the fall: across and down the screen (0 to 1), and how far it leans (degrees). Null before it
 * sets out and once it's gone. `still`: for a phone that asks for less motion it doesn't fall, it's in one place while it lasts.
 */
export function placeAt(f: Falling, t: number, still = false): { x: number; y: number; lean: number } | null {
  const k = along(f, t);
  if (k < 0 || k > 1) return null;
  if (still) return { x: f.x, y: 0.2 + 0.58 * ((f.phase * 7.3 + f.near) % 1), lean: 0 };
  const a = 2 * Math.PI * (t / f.beat + f.phase);
  // (it hangs from its parachute: at the end of a swing it leans out and is a little higher)
  return { x: f.x + f.swing * Math.sin(a), y: mix(TOP, END, k) - 0.008 * Math.abs(Math.sin(a)), lean: 13 * Math.sin(a) };
}

/** How much of what there is has been within reach by `t`, 0 to 1: a computer team's count goes up with it. */
export const shareBy = (t: number): number => Math.max(0, Math.min(1, (t - 900) / (DROP.fall - 1700)));

/** What a page says it has caught, if that can be (each once, all of them in this fall), or null. */
export function readCatch(raw: unknown): number[] | null {
  if (!Array.isArray(raw) || raw.length > DROP.parcels + 1) return null;
  const got = new Set<number>();
  for (const i of raw) {
    if (!Number.isInteger(i) || i < 0 || i > BIG) return null;
    got.add(i);
  }
  return [...got];
}

/** A computer team's catch, in dollars: so much of it, the big one or not. */
export function botCatch(random: () => number): number {
  const [from, to] = DROP.bot;
  const got = (mix(from, to, random()) / 100) * DROP_ALL;
  return Math.round(got / DROP.each) * DROP.each;
}

export type DropLook = "air" | "red";
/** Chinese New Year's Day, by year (月, 日 by the solar calendar). */
const NEW_YEAR: Record<number, [number, number]> = { 2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3], 2031: [1, 23], 2032: [2, 11] };
const DAY = 24 * 3600_000;
/** What falls on a day: red envelopes from a week before Chinese New Year to the Lantern Festival two weeks after
 * it (in Vancouver, which has kept to UTC-7 since March 2026), parcels the rest of the year. */
export function dropLook(now: number): DropLook {
  const there = now - 7 * 3600_000;
  const day = NEW_YEAR[new Date(there).getUTCFullYear()];
  if (!day) return "air";
  const from = Date.UTC(new Date(there).getUTCFullYear(), day[0] - 1, day[1]);
  return there >= from - 7 * DAY && there < from + 15 * DAY ? "red" : "air";
}
