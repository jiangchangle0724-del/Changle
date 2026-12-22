import type { Plan } from "./plan";
import { ON, Street, type Sign } from "./street";
import { Works } from "./works";

/*
 * The street the lap ends in, made while the lap is still being played.
 *
 * Its programs are long. An iPhone stood still over them for seconds, at the very moment everyone was
 * looking: the last answer had just lit up. So the wall (Wall.tsx) makes them behind the round's back, a
 * step at a time, whenever nothing on it moves and no finger is down. What is made stays until the game
 * is left: the next lap's end and the pictures to keep are drawn with the same.
 */

let works: Works | null = null;
let steps: Generator<void> | null = null;
/** which making of the programs the steps belong to */
let turn = 0;
/** a phone that can't make them: the lap's end finds that out by itself, and shows its page instead */
let hopeless = false;
let holders = 0;
let leaving: ReturnType<typeof setTimeout> | undefined;

function drop() {
  works?.destroy();
  works = steps = null;
}

/** The game is on the screen: what is made is kept. Returns: not any more. */
export function holdStreet(): () => void {
  holders++;
  clearTimeout(leaving);
  let mine = true;
  return () => {
    if (!mine) return;
    mine = false;
    holders--;
    // (from a round to the lap's end one goes and the other comes: only when nobody has come is the game left)
    clearTimeout(leaving);
    if (!holders) leaving = setTimeout(() => holders || drop(), 1500);
  };
}

/** a street as big as a stamp with one of everything on it */
const STAMP = 48;
const PLAN: Plan = {
  long: STAMP,
  city: 14,
  ground: 32,
  reach: 1.4,
  lots: [{ x: 0, w: STAMP, top: 6, own: 30, shop: 0, foot: 10, tint: "#c08a90", panel: [8, 6, 30, 8] }],
  signs: [{ x: 10, y: 6, size: 20, word: { x: 24, y: 28, h: 8, max: 40 } }],
};
const SIGNS: Sign[] = [{ lines: [{ c: "#ffffff", w: 0.05, p: [0.1, 0.1, 0.5, 0.8, 0.9, 0.2] }], word: "画", color: "#ff5fa2" }];

/** Everything there is to do, in steps of about one program each. */
function* making(w: Works): Generator<void> {
  for (const p of Object.values(w.prog)) {
    while (!w.card.made(p)) yield;
    w.card.check(p);
    if (!w.card.patient) yield;
  }
  w.lay();
  yield;
  // (a graphics card finishes a program only when it first draws with it, and for each kind of picture it
  // draws on: once onto the canvas, once into a picture to keep)
  for (const keep of [false, true]) {
    const s = new Street(w, keep);
    try {
      s.stop(true);
      s.resize(STAMP, STAMP, 1);
      s.set(SIGNS, PLAN);
      s.lit = [{ ...ON }];
      s.spark(0, 0.5, 0.5, "#ffcf6b");
      yield;
      for (const _ of s.passes(performance.now())) yield;
    } finally {
      s.destroy();
    }
  }
}

/** One step more. False: there is nothing left to do. */
export function makeAhead(): boolean {
  if (hopeless) return false;
  try {
    if (!works) works = new Works();
    else if (works.gone) return true; // (taken away for now: it starts again when they're back)
    else if (turn === works.turn) {
      if (steps?.next().done) steps = null;
      return !!steps;
    }
    turn = works.turn;
    steps = making(works);
    return true;
  } catch {
    hopeless = true;
    drop();
    return false;
  }
}

/** For a street that is wanted now: what it is drawn with, whatever is missing made on the spot. */
export function streetWorks(): Works {
  if (works?.gone) drop();
  steps?.return(undefined);
  steps = null;
  works ??= new Works();
  works.finish();
  turn = works.turn;
  return works;
}
