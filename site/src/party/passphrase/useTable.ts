import { useEffect, useRef, useState } from "react";
import { sfx } from "../../lib/sfx";
import type { PassphraseView } from "../../shared/protocol";
import { flipSound } from "./Board";

/** What changes on a table of phones, as it happens: the card that has just turned over, the clue that has just been said, the assassin. */
export function useTable(v: PassphraseView, sound: boolean) {
  const [fresh, setFresh] = useState<number | null>(null);
  const [killer, setKiller] = useState(false);
  const seen = useRef<number | null>(v.last?.at ?? null);
  const turns = useRef(v.turns.length);
  const last = v.last;
  useEffect(() => {
    if (!last || last.at === seen.current) {
      if (!last) seen.current = null;
      return;
    }
    seen.current = last.at;
    setFresh(last.i);
    const turn = [...v.turns].reverse().find((c) => c.hits.includes(last.i) || c.miss === last.i || c.given === last.i || c.sham === last.i);
    if (turn && sound) {
      if (turn.given === last.i || turn.sham === last.i) sfx.flip();
      else flipSound(last.what, turn.team, turn.hits.length);
    }
    const t = [window.setTimeout(() => setFresh(null), 1500)];
    if (last.what === "killer") t.push(window.setTimeout(() => setKiller(true), 700));
    else if (v.phase === "end" && sound) t.push(window.setTimeout(() => sfx.win(), 1200));
    return () => t.forEach((x) => window.clearTimeout(x));
    // (once for each card)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.at]);
  useEffect(() => {
    if (v.turns.length > turns.current && sound) sfx.woodblock(1.2);
    turns.current = v.turns.length;
  }, [v.turns.length, sound]);
  return { fresh, killer, setKiller };
}
