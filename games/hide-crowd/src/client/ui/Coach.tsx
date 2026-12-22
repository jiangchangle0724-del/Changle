// A phone's first round, one line at a time, each where it's needed and gone once it's been done: find
// yourself with the stick, walk like a passer-by, whom a punch reaches, the four spots. Your own 团子
// says them. Learnt once, a tip never comes back (hc.tips on this phone), whether the round was practice
// or a table's: nobody reads the rules at a party.
import { useEffect, useRef, useState } from "preact/hooks";
import { MATCH_MS } from "../../engine";
import type { GameView } from "../../room/protocol";
import { t, type Key } from "../i18n";
import { Dango } from "./Dango";

const SEEN = "hc.tips";
/** (the old three cards: a phone that had been through them knows the first two things) */
const OLD = "hc.coach";

export type TipName = "move" | "walk" | "reach" | "quest";
/** what each says, where it points, and how long it stays at the most (ms) */
export const TIPS: Record<TipName, { text: Key; side: "stick" | "punch" | "middle"; lasts: number }> = {
  move: { text: "tipMove", side: "stick", lasts: 9_000 },
  walk: { text: "tipWalk", side: "stick", lasts: 7_000 },
  reach: { text: "tipReach", side: "punch", lasts: 7_000 },
  quest: { text: "tipQuest", side: "middle", lasts: 6_000 }
};

export interface Situation {
  /** how far into the round (ms; less than nothing while everyone gets ready) */
  into: number;
  /** this phone has pushed its stick this round */
  moved: boolean;
  /** a punch would reach someone now */
  reach: boolean;
  punched: boolean;
  /** a moment's order, or a word about this player, is up: tips wait */
  busy: boolean;
  /** one of the four spots done */
  bites: number;
}

/** Which tip the moment calls for, of those this phone hasn't learnt yet (null: none). Pure, for the tests. */
export function tipFor(now: Situation, learnt: ReadonlySet<TipName>): TipName | null {
  if (!learnt.has("move")) return now.moved ? null : "move";
  if (now.busy || now.into < 0) return null;
  if (!learnt.has("walk")) return now.into > 700 ? "walk" : null;
  if (!learnt.has("reach") && now.reach && now.into > 6_000) return "reach";
  if (!learnt.has("quest") && now.into > 20_000 && now.bites === 0) return "quest";
  return null;
}

function remembered(): Set<TipName> {
  try {
    if (localStorage.getItem(OLD) === "1" && localStorage.getItem(SEEN) === null) return new Set<TipName>(["move", "walk"]);
    return new Set((localStorage.getItem(SEEN) ?? "").split(" ").filter((name): name is TipName => name in TIPS));
  } catch {
    return new Set();
  }
}

function remember(learnt: ReadonlySet<TipName>): void {
  try {
    localStorage.setItem(SEEN, [...learnt].join(" "));
  } catch {
    // private mode: shown again next time
  }
}

/** The tip up now. One that has begun stays its time (or until it's done), then it's learnt for good. */
export function useCoach(game: GameView, situation: Situation, on: boolean): TipName | null {
  const [learnt, setLearnt] = useState<ReadonlySet<TipName>>(remembered);
  const [up, setUp] = useState<TipName | null>(null);
  const live = on && game.phase === "playing";
  const wanted = live && !up ? tipFor(situation, learnt) : null;
  useEffect(() => {
    if (wanted) setUp(wanted);
  }, [wanted]);
  const learn = (name: TipName) => {
    setUp(null);
    setLearnt((before) => {
      const after = new Set(before).add(name);
      remember(after);
      return after;
    });
  };
  const learning = useRef(learn);
  learning.current = learn;
  // done: the stick pushed, a punch thrown, a spot stood at
  const done = up === "move" ? situation.moved : up === "reach" ? situation.punched : up === "quest" ? situation.bites > 0 : false;
  useEffect(() => {
    if (!up) return;
    // (a beat after it's done, so it doesn't vanish under the thumb that did it)
    const timer = window.setTimeout(() => learning.current(up), done ? 500 : TIPS[up].lasts);
    return () => window.clearTimeout(timer);
  }, [up, done]);
  // (a moment's order comes first: the tip steps aside, and comes back after it)
  return live && up && !(situation.busy && up !== "move") ? up : null;
}

/** How far into the round a frame is (less than nothing while everyone gets ready). */
export const intoRound = (game: GameView) => (game.readyMs > 0 ? -game.readyMs : MATCH_MS - game.remainingMs);

export function Coach(props: { tip: TipName | null; seat: number }) {
  if (!props.tip) return null;
  const { text, side } = TIPS[props.tip];
  return (
    <aside class={`tip is-${side}`} aria-live="polite" key={props.tip}>
      <Dango seat={props.seat} mood="happy" />
      <p>{t(text)}</p>
    </aside>
  );
}
