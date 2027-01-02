// How long a throw takes to play: the beats every screen plays it by (client/ui/ridePlan.ts has them in
// words), and what the server waits for (room.ts: a computer's next throw comes once the last token is
// down). Plain numbers and sums, for both.
import { BOARD, type GameEvent } from "../engine";

const N = BOARD.length;

type Roll = Extract<GameEvent, { t: "roll" }>;
type Move = Extract<GameEvent, { t: "move" }>;

/** One stretch of a move: the dice's, or a card's or a city's that follows it. */
export interface Leg {
  from: number;
  to: number;
  /** 1 forward; -1 back (only the red-eye card goes back, three spaces). */
  dir: 1 | -1;
  /** Spaces walked: 0 when the throw leaves the token where it is (Mexico City's ban). */
  steps: number;
  /** Paid for passing Departure on the way. */
  salary: number;
  /** What moved it: the dice, a card (its id), or a city's rule. */
  by: "dice" | "card" | "rule";
  card?: string;
  /** A far move after the first: a quick fade to where it lands, not a walk all that way. */
  cut: boolean;
}

/** When each beat happens, in ms after `start`. */
export interface RideTimes {
  /** The dice settle and the number jumps out; the camera pushes in from here… */
  dice: number;
  /** …to here, where the walk starts. */
  walk: number;
  /** Each leg's start, and the time for each of its spaces (`cut`: its fade instead). */
  legs: { at: number; per: number; cut?: number }[];
  /** The last step lands: the stamp comes down. */
  land: number;
  /** The decision window is back and the camera pulls out… */
  ready: number;
  /** …and the ride is over. */
  end: number;
}

export const BEAT = {
  dice: 600,
  push: 300,
  /** A space's walk: 290 ms, quicker on a long move, never under 230 ms (each space still to be
   * counted; the camera then turns 40 degrees a second). It was 200 and 150: too quick to follow. */
  slow: 290,
  quick: 230,
  /** A move's walk takes no more than this (until it's at its quickest). */
  walk: 3000,
  /** A card's move: a pause on the card's space, then 230 ms a space, or a fade cut past 6 spaces. */
  pause: 300,
  cardStep: 230,
  cutPast: 6,
  cut: 500,
  /** Staying put: one hop. */
  hop: 300,
  /** The stamp: down 80, held 120, lifted 150. */
  stamp: 350,
  /** It touches the page this long after the landing: the thump, the buzz and the camera's knock are
   * for this moment, not for the one it starts down at. */
  touch: 80,
  gate: 400,
  pull: 500,
  /** A throw older than this is history, not a ride (a phone coming back to the page). */
  fresh: 9000,
};

/**
 * How much quicker a computer team's throw goes than a person's (the roll's `q`, room.ts): 1, briskly,
 * every one of them (nobody has to follow a computer's every step, and somebody is waiting for their own turn);
 * 2, fast forward (whoever plays alone against computers asked for it: ui/Hurry.tsx).
 */
export type Quick = 1 | 2;
type Beats = Omit<typeof BEAT, "touch" | "fresh">;
const QUICK: Record<Quick, Beats> = {
  // (a space still takes its 230 ms: it's the rest that goes)
  1: { dice: 440, push: 60, slow: 230, quick: 230, walk: 3000, pause: 220, cardStep: 190, cutPast: 6, cut: 360, hop: 220, stamp: 230, gate: 260, pull: 320 },
  2: { dice: 170, push: 0, slow: 66, quick: 42, walk: 420, pause: 60, cardStep: 42, cutPast: 6, cut: 140, hop: 90, stamp: 130, gate: 90, pull: 120 },
};
/** The beats a throw is played by. */
export const beatsOf = (q?: Quick): Beats => (q ? QUICK[q] : BEAT);

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** How fast a team's moves go by now: its turn number this game, and whether this is a throw after doubles. */
export const paceOf = (turn: number, again: boolean) => Math.min(turn <= 3 ? 1 : turn <= 10 ? 0.85 : 0.7, again ? 0.85 : 1);

/** ms a space for a throw's own walk. */
export const perSpace = (steps: number, pace: number, q?: Quick) => {
  const B = beatsOf(q);
  return Math.max(B.quick, clamp(B.walk / Math.max(1, steps), B.quick, B.slow) * pace);
};

export function timesFor(legs: Leg[], jail: boolean, pace = 1, rolled = true, q?: Quick): RideTimes {
  const B = beatsOf(q);
  const dice = rolled ? B.dice : 0;
  const walk = dice + B.push * pace;
  let t = walk;
  const out: RideTimes["legs"] = [];
  legs.forEach((l, i) => {
    if (i) t += B.pause * pace;
    if (!l.steps) {
      out.push({ at: t, per: B.hop });
      t += B.hop;
    } else if (l.cut) {
      out.push({ at: t, per: 0, cut: B.cut });
      t += B.cut;
    } else {
      const per = i ? B.cardStep : perSpace(l.steps, pace, q);
      out.push({ at: t, per });
      t += l.steps * per;
    }
  });
  const ready = t + B.stamp + (jail ? B.gate : 0);
  return { dice, walk, legs: out, land: t, ready, end: ready + B.pull };
}

const fwd = (from: number, to: number) => (((to - from) % N) + N) % N;

/** The most a throw can take a token forward: double six, and a car permit's one more. */
const MOST_THROWN = 13;

/** A move as a leg. The dice's goes forward as far as it went (what they came to, or a Singapore car
 * permit's one more or less); a card's goes forward to where it sends the token, except the
 * red-eye, which goes back three. */
export function legOf(e: Move, roll: Roll | null, first: boolean, by: Leg["by"]): Leg {
  const salary = e.salary ?? 0;
  const base = { from: e.from, to: e.to, salary, by };
  const d = fwd(e.from, e.to);
  if (roll) {
    // (both dice banned by Mexico City: a move of no spaces; with a permit's one less, a space back)
    if (d === 0) return { ...base, dir: 1, steps: 0, cut: false };
    if (d > MOST_THROWN && !salary) return { ...base, dir: -1, steps: N - d, cut: false };
    return { ...base, dir: 1, steps: d, cut: !first && d > BEAT.cutPast };
  }
  if (!salary && N - d === 3) return { ...base, dir: -1, steps: 3, cut: false };
  const steps = d || N;
  return { ...base, dir: 1, steps, cut: !first && steps > BEAT.cutPast };
}

/** What a walk of `steps` spaces takes on a board that has no throw to keep in step with (ms): the
 * rides' own pace. */
export const footMs = (steps: number) => (steps ? steps * perSpace(steps, 1) : 0);

/**
 * How long every screen plays the moves of one step on the server for (ms from now), to the moment the
 * decision window is back; 0 when nobody moved. `events` are the step's, `turn` which of its turns this
 * is for the team that moved (its pace), `q` how much quicker than a person's its moves go.
 */
export function playMs(events: readonly GameEvent[], turn: number, q?: Quick): number {
  const legs: Leg[] = [];
  let seat = -1;
  let roll: Roll | null = null;
  let rolled = false;
  let jail = false;
  for (const e of events) {
    if (e.t === "roll" && (seat < 0 || e.p === seat)) {
      roll = e;
      if (!legs.length) rolled = true;
      seat = e.p;
    } else if (e.t === "move" && (seat < 0 || e.p === seat)) {
      seat = e.p;
      legs.push(legOf(e, roll, !legs.length, roll ? "dice" : "card"));
      roll = null;
    } else if (e.t === "jail" && e.p === seat) jail = true;
  }
  return legs.length ? timesFor(legs, jail, paceOf(Math.max(1, turn), false), rolled, q).ready : 0;
}
