import { useState } from "react";
import { useGameRun } from "../../games/GameRun";
import { NextUp } from "../../games/NextUp";
import { Sheet } from "../../ui/Sheet";

/** The case is closed on one phone: another game with the same people. The site's own 下一道 (games/NextUp.tsx) in a sheet, so the photo stays where it is behind it. */
export function AnotherGame({ lang, onAll }: { lang: "zh" | "en"; onAll: () => void }) {
  const run = useGameRun();
  const [open, setOpen] = useState(false);
  if (!run) return null;
  const say = lang === "zh" ? "换个游戏" : "Another game";
  return (
    <>
      <button type="button" className="uc-quiet" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {say}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} lang={lang} title={say}>
        <div className="uc-next">
          <NextUp after="undercover" onStart={run.next} onAll={onAll} titled={false} />
        </div>
      </Sheet>
    </>
  );
}
