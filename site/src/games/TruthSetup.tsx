import { Flame, SlidersHorizontal } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Sheet } from "../components/Sheet";
import type { Heat } from "../data/truthDare";
import { useStore } from "../store";
import { GAME_BY_ID } from "./registry";
import { Choice } from "./Setup";
import "./GameShell.css";
import "./TruthDare.css";

/**
 * What this game is set to, in a line above the button, and the sheet behind it: how hot, who is at the
 * table, the table's own cards. The same line and the same sheet as in every other game (GameShell's
 * `setup`), one phone or online; here the line keeps its place while someone is up (`away`), so the
 * table never moves.
 */
export function TruthSetup({ says, away, children }: { says: (string | false | undefined)[]; away: boolean; children: ReactNode }) {
  const zh = useStore().lang === "zh";
  const [open, setOpen] = useState(false);
  // the game went on with the sheet still up (online, somebody else's spin): it goes too
  useEffect(() => {
    if (away) setOpen(false);
  }, [away]);
  // (with 加题 or 这桌的人 open over it, Esc is theirs)
  const shut = () => {
    if (!document.querySelector("dialog[open]")) setOpen(false);
  };
  return (
    <>
      <button type="button" className="game-setup td-setup" aria-haspopup="dialog" inert={away || undefined} onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden="true" />
        <span className="game-setup-says">{says.filter(Boolean).join(" · ")}</span>
        <span className="game-setup-change">{zh ? "换" : "Change"}</span>
      </button>
      <Sheet open={open} onClose={shut} title={zh ? "这局怎么玩" : "This game"} gel={GAME_BY_ID.truth?.gel}>
        <div className="game-setup-body">{children}</div>
        <div className="game-setup-done">
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setOpen(false)}>
            {zh ? "好了" : "Done"}
          </button>
        </div>
      </Sheet>
    </>
  );
}

/** How far the cards go, each with a word about whom it's for. */
export function HeatChoice({ heat, onPick }: { heat: Heat; onPick: (h: Heat) => void }) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="td-heat" data-heat={heat}>
      <Choice<Heat>
        label={ui("heat")}
        value={heat}
        onPick={onPick}
        note={
          heat === 1
            ? zh ? "谁都能玩，不尴尬" : "Fine for anyone"
            : heat === 2
              ? zh ? "大胆一点，熟人局" : "Bolder, for friends"
              : zh ? "只给成年人，更狠" : "Adults only, and it goes further"
        }
        options={[
          { value: 1, label: heatName(1, zh) },
          { value: 2, label: heatName(2, zh) },
          {
            value: 3,
            label: (
              <>
                <Flame size={16} aria-hidden="true" />
                {heatName(3, zh)}
              </>
            ),
          },
        ]}
      />
    </div>
  );
}

export const heatName = (h: Heat, zh: boolean) => (h === 1 ? (zh ? "温和" : "Mild") : h === 2 ? (zh ? "辣" : "Spicy") : zh ? "特辣" : "Extreme");
