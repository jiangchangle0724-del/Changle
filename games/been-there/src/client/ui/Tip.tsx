// The bubble a new player's tip comes in (ui/tips.ts says which and when), with a little tail pointing at
// what it's about. Said once it has been up a moment; a tap on it puts it away.
import type { ComponentChildren } from "preact";
import { useEffect, useReducer } from "preact/hooks";
import type { GameState } from "../../engine";
import { prefs } from "../prefs";
import { parseTold, tipNow, untold, type TipId } from "./tips";

/** How long a tip has to have been up to count as said (ms). */
const SEEN_MS = 1400;

/** Say this one has been told once more. */
export function tell(id: TipId, times = 1) {
  const told = parseTold(prefs.told);
  prefs.told = JSON.stringify({ ...told, [id]: (told[id] ?? 0) + times });
}
export const isNew = (id: TipId) => untold(parseTold(prefs.told), id);

/** Tips put away on this visit, until the next turn. */
let away: { id: TipId; turn: number } | null = null;

/** The tip to show beside the table now (`quiet`: something else is up, nothing is said), and putting it away. */
export function useTip(s: GameState, seat: number | undefined, quiet: boolean): [TipId | null, () => void] {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const next = quiet ? null : tipNow(s, seat, parseTold(prefs.told));
  const id = next && away?.id === next && away.turn === s.turns ? null : next;
  useEffect(() => {
    if (!id) return;
    const seen = performance.now();
    // (counted as it goes, if it was up long enough to be read)
    return () => {
      if (performance.now() - seen > SEEN_MS) tell(id);
    };
  }, [id]);
  return [
    id,
    () => {
      if (id) away = { id, turn: s.turns };
      again(0);
    },
  ];
}

export function Tip({ at, children, onClick }: { at: "hero" | "wallet" | "mine" | "trade"; children: ComponentChildren; onClick: () => void }) {
  return (
    <button type="button" class={`tip at-${at}`} onClick={onClick}>
      {children}
    </button>
  );
}
