/** 木头人蹦迪 · what the music is doing right now, for the words on the screen (the club reads the beat itself, every frame). */
import { useEffect, useState } from "react";
import { partAt, type Tempo } from "./club/time";

export type { Tempo };

/** how long 「骗你的！」 stays up after a fake stop */
const FOOLED_MS = 2200;

export function usePart(t: Tempo | null, live: boolean): { part: "wait" | "play" | "slow" | "fake"; fooled: boolean } {
  const read = () => {
    const now = performance.now();
    return t ? { part: partAt(t, now), fooled: !!t.fakeEnd && now >= t.fakeEnd && now < t.fakeEnd + FOOLED_MS } : { part: "play" as const, fooled: false };
  };
  const [at, setAt] = useState(read);
  useEffect(() => {
    setAt(read());
    if (!live || !t) return;
    const now = performance.now();
    const ids = [t.start, t.slowAt, t.slowEnd, t.fakeAt, t.fakeEnd, t.fakeEnd ? t.fakeEnd + FOOLED_MS : undefined].filter((x): x is number => !!x && x > now).map((x) => window.setTimeout(() => setAt(read()), x - now + 4));
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, live]);
  return at;
}
