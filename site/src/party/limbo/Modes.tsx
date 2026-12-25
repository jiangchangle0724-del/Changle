import { Check } from "lucide-react";
import { useState, type ReactNode } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { haptic, sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { MODE_PICS, modeName, modeSays, type LimboPick } from "./guide";
import "../../games/GameShell.css";

/** How long the one just tapped shows as chosen before the sheet goes. */
const SEEN_MS = 190;

/**
 * The way to play, as every game offers its choices (GameShell.tsx `setup`): one line over the button,
 * what is on and what it is about, and the others in a sheet, a picture and a few words each. One tap
 * there is the whole of it: it's chosen, the sheet goes, and the stage behind plays it. Under them,
 * whatever else there is to choose (`children`: whose bar is higher), and the line says it (`also`).
 */
export function ModeLine({ modes, value, off = [], also, children, onPick }: { modes: LimboPick[]; value: LimboPick; /** can't be played just now (blind lean alone) */ off?: LimboPick[]; also?: string; children?: ReactNode; onPick: (m: LimboPick) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const pick = (m: LimboPick) => {
    if (m !== value) {
      onPick(m);
      sfx.pluck(6, 0.5);
      haptic(10);
    }
    window.setTimeout(() => setOpen(false), m === value ? 0 : SEEN_MS);
  };
  return (
    <>
      <button type="button" className="game-setup lb-set" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="game-setup-says">
          <b>{modeName(value, zh)}</b> · {also || modeSays(value, zh)}
        </span>
        <span className="game-setup-change">{zh ? "换" : "Change"}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} lang={lang} gel={GAME_BY_ID.limbo.gel} title={zh ? "这局怎么玩" : "This game"}>
        <div className="lb-modes" role="group" aria-label={zh ? "玩法" : "Ways to play"}>
          {modes.map((m) => {
            const cant = off.includes(m);
            return (
              <button key={m} type="button" className="lb-mode" aria-pressed={value === m} disabled={cant} onClick={() => pick(m)}>
                {MODE_PICS[m]}
                <span>
                  <b>{modeName(m, zh)}</b>
                  <small>{cant ? (zh ? "至少两个人才能比" : "Takes two at least") : modeSays(m, zh)}</small>
                </span>
                {value === m && <Check size={20} strokeWidth={3} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        {children}
      </Sheet>
    </>
  );
}
