import { Check } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { personHue } from "../lib/people";
import { afterTap, Tick } from "../lib/tick";
import { Guest } from "../online/table/Guest";
import { NameFace } from "../party/common";
import { useStore } from "../store";
import "./PlayerPicker.css";

type Who = { id: string; name: string };

/** How many side by side, so the rows come out even: four in one row, five as three and two, eight as four and four. */
const across = (n: number) => (n <= 4 ? Math.max(n, 3) : n <= 6 || n === 9 ? 3 : n <= 12 ? 4 : 5);

/** Tap a person: there they stand, in the color and the hat they have everywhere tonight. Used wherever a game says "pick someone". */
export function PlayerPicker<P extends Who>({
  players,
  onPick,
  selected,
  exclude,
  face,
  figure,
}: {
  players: P[];
  onPick: (p: P) => void;
  /** more than one can be picked: these are */
  selected?: string[];
  exclude?: string[];
  /** a face of the game's own instead of the whole of them */
  face?: (p: P, size: number) => ReactNode;
  /** them, when they aren't from this phone's list (somebody at the table: Sitter) */
  figure?: (p: P, on: boolean) => ReactNode;
}) {
  // a long table in smaller tiles, so nobody is below the fold
  const size = players.length > 8 ? 40 : 52;
  const here = useStore().players;
  const them = (p: P, on: boolean) => {
    if (face) return face(p, size);
    const i = here.findIndex((x) => x.id === p.id || x.name === p.name);
    const one = figure ? figure(p, on) : i >= 0 && <Guest c={personHue(i)} hat={here[i].h} mood={on ? "happy" : "idle"} later />;
    return one ? <span className="who-figure">{one}</span> : <NameFace name={p.name} size={size} />;
  };
  return (
    <div className={players.length > 8 ? "who-picker is-many" : "who-picker"} style={{ "--across": across(players.length) } as CSSProperties} role="group">
      {players.map((p) => {
        const on = !!selected?.includes(p.id);
        return (
          <button key={p.id} type="button" className="who" aria-pressed={selected ? on : undefined} disabled={exclude?.includes(p.id)} onClick={() => afterTap(() => onPick(p))}>
            <span className="who-face">
              {them(p, on)}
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
