import { useState } from "react";
import { useGameRun } from "../../games/GameRun";
import { NextUp } from "../../games/NextUp";
import { Sheet } from "../../ui/Sheet";

/**
 * At a lap's end on one phone: another game with the same people. The site's own 下一道 (games/NextUp.tsx),
 * in a sheet, so the street stays where it is behind it.
 */
export function Another({ zh, onAll }: { zh: boolean; onAll: () => void }) {
  const run = useGameRun();
  const [open, setOpen] = useState(false);
  if (!run) return null;
  return (
    <>
      <button type="button" className="btn btn-lg btn-ghost st-done" onClick={() => setOpen(true)}>
        {zh ? "换个游戏" : "Next game"}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} lang={zh ? "zh" : "en"} title={zh ? "换个游戏" : "Another game"}>
        <div className="st-next">
          <NextUp after="draw" onStart={run.next} onAll={onAll} titled={false} />
        </div>
      </Sheet>
    </>
  );
}
