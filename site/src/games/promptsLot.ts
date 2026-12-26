/*
 * 替罪羊 (a 加料卡): the light runs round everyone who has, slower and slower, and stops at whoever drinks for all of
 * them. Who that is has been settled already (promptsTable.ts, and online engine/games/prompts.ts): this only shows it.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { lotRun } from "../shared/prompts";

/** Who the light is on just now (null: nobody), and how to set it off: `each` with every step, `done` once it has stood on the last one. */
export function useLot() {
  const [on, setOn] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  const stop = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setOn(null);
  }, []);
  const run = useCallback(
    (among: readonly string[], it: string, done: () => void, each?: (k: number, last: boolean) => void) => {
      stop();
      const steps = lotRun(among, it);
      for (const [k, s] of steps.entries())
        timers.current.push(
          window.setTimeout(() => {
            setOn(s.id);
            each?.(k, k === steps.length - 1);
          }, s.at),
        );
      timers.current.push(
        window.setTimeout(() => {
          stop();
          done();
        }, steps.at(-1)!.till),
      );
    },
    [stop],
  );
  useEffect(() => stop, [stop]);
  return { on, run, stop };
}
