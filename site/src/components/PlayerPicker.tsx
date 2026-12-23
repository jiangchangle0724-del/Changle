import { Check } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { afterTap, Tick } from "../lib/tick";
import { NameFace } from "../party/common";
import "./PlayerPicker.css";

type Who = { id: string; name: string };

/** How many side by side, so the rows come out even: four in one row, five as three and two, eight as four and four. */
const across = (n: number) => (n <= 4 ? Math.max(n, 3) : n <= 6 || n === 9 ? 3 : n <= 12 ? 4 : 5);

/** Tap a person: their face in the color they have everywhere tonight, big enough for a thumb. Used wherever a game says "pick someone". */
export function PlayerPicker<P extends Who>({
  players,
  onPick,
  selected,
  exclude,
  face,
}: {
  players: P[];
  onPick: (p: P) => void;
  /** more than one can be picked: these are */
  selected?: string[];
  exclude?: string[];
  /** their face, when it isn't one from this phone's list (an online seat's) */
  face?: (p: P, size: number) => ReactNode;
}) {
  // a long table in smaller tiles, so nobody is below the fold
  const size = players.length > 8 ? 40 : 52;
  return (
    <div className={players.length > 8 ? "who-picker is-many" : "who-picker"} style={{ "--across": across(players.length) } as CSSProperties} role="group">
      {players.map((p) => {
        const on = !!selected?.includes(p.id);
        return (
          <button key={p.id} type="button" className="who" aria-pressed={selected ? on : undefined} disabled={exclude?.includes(p.id)} onClick={() => afterTap(() => onPick(p))}>
            <span className="who-face">
              {face ? face(p, size) : <NameFace name={p.name} size={size} />}
              {on && <Check className="who-check" strokeWidth={3.5} aria-hidden="true" />}
            </span>
            <span className="who-name">{p.name}</span>
            <Tick />
          </button>
        );
      })}
    </div>
  );
}
