import { useEffect, useRef, useState } from "react";
import { sfx } from "../../lib/sfx";
import type { OrderUpView } from "../../shared/protocol";
import { liftSound } from "./Board";

/** What changes on a table of phones, as it happens: the lid that has just come off, the clue that has just been said, the devil. */
export function useTable(v: OrderUpView, sound: boolean) {
  const [fresh, setFresh] = useState<number | null>(null);
  const [devil, setDevil] = useState(false);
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
    const turn = [...v.turns].reverse().find((c) => c.hits.includes(last.i) || c.miss === last.i || c.foul === last.i);
    if (turn && sound) {
      if (turn.foul === last.i) sfx.buzz();
      else liftSound(last.what, turn.team, turn.hits.length);
    }
    const t = [window.setTimeout(() => setFresh(null), 1500)];
    if (last.what === "chili") t.push(window.setTimeout(() => setDevil(true), 700));
    else if (v.phase === "end" && sound) t.push(window.setTimeout(() => sfx.win(), 1200));
    return () => t.forEach((x) => window.clearTimeout(x));
    // (once for each lid)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.at]);
  useEffect(() => {
    if (v.turns.length > turns.current && sound) sfx.woodblock(1.2);
    turns.current = v.turns.length;
  }, [v.turns.length, sound]);
  return { fresh, devil, setDevil };
}
