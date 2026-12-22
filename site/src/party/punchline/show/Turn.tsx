import { useEffect } from "react";
import { sfx } from "../../../lib/sfx";
import type { PunchMatch } from "../../../shared/protocol";
import { askMs, SAY_MS } from "../../../shared/punchline";
import { useCountdown, usePassed } from "./clock";
import type { Lang, Tx, Who } from "./pieces";

/*
 * 开口说: nobody has written a thing. Each of them has the stage in turn and says theirs out loud, so
 * what is up there in giant type is who it is (or the stock line the die gave them to read out).
 */

/** Whose turn it is starts this long into it, in ms: the first one's waits for the prompt. */
export const turnAt = (m: PunchMatch) => (m.turn ? 120 : askMs(m.prompt));

/** Only their name is up there: it needn't be said again beside their face. */
export const onlyName = (m: PunchMatch, slot: number, who: Who) => m.turn !== undefined && !!m.answers[slot].by && m.answers[slot].text === who(m.answers[slot].by!).name;

/** What the table is waiting for, on the edge of the prompt: this one's line. */
export function TurnCall({ m, phaseAt, now, who, tx }: { m: PunchMatch; phaseAt: number; now: () => number; who: Who; tx: Tx }) {
  const on = usePassed(phaseAt + turnAt(m), now);
  const a = m.answers[m.turn ?? 0];
  if (!on || !a?.by) return null;
  const name = who(a.by).name;
  return (
    <span className="pn-call is-how" role="status">
      {a.text === name ? tx(`${name}，说一句！`, `${name}, say yours!`) : tx(`${name}，念出来！`, `${name}, read it out!`)}
    </span>
  );
}

/** The seconds they have to come up with it. Nothing happens at zero but the buzzer: the table says when they are done. */
export function TurnClock({ m, phaseAt, now, sound, lang, short = false }: { m: PunchMatch; phaseAt: number; now: () => number; sound: boolean; lang: Lang; /** just the number */ short?: boolean }) {
  const from = phaseAt + turnAt(m);
  const left = useCountdown(from + SAY_MS, now);
  const on = now() >= from;
  useEffect(() => {
    if (!sound || !on) return;
    if (left === 0) sfx.timeUp();
    else if (left <= 5) sfx.countdown(left);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, on]);
  if (!on) return null;
  return (
    <b className={`pn-clock pn-turn-clock tabular ${left <= 5 ? "is-late" : ""}`} role="timer">
      {left || (short ? 0 : lang === "zh" ? "时间到" : "Time!")}
    </b>
  );
}
