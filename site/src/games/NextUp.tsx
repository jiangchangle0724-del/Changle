import { LayoutGrid } from "lucide-react";
import { useMemo, type MouseEvent } from "react";
import { takeOff } from "../lib/flight";
import { afterTap, Tick } from "../lib/tick";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { kindFor, nextUp } from "./menu";
import { readPlayed } from "./played";
import type { GameId } from "./registry";
import "../ui/Tile.css";
import "./NextUp.css";

/**
 * 下一道: the next game, a tap away, with the same people. Three that this many can start on this phone right
 * now, of different kinds and not what they have just played (menu.ts, `nextUp`), and the way to all of them.
 * It stands at the foot of the tally, which has its own way to the hall instead; a game's own last screen may have it too.
 */
export function NextUp({ after, onStart, onAll }: { after: GameId; onStart: (id: GameId) => void; onAll?: () => void }) {
  const { lang, players, family } = useStore();
  const zh = lang === "zh";
  const games = useMemo(() => nextUp(after, Math.max(1, players.length), readPlayed(), family), [after, players.length, family]);
  const start = (id: GameId) => (e: MouseEvent<HTMLButtonElement>) => {
    // its picture goes along to its own opening (GameToy.tsx)
    takeOff(e.currentTarget.querySelector(".ui-art"));
    afterTap(() => onStart(id));
  };
  return (
    <section className="next-up" aria-label={zh ? "下一道" : "Next up"}>
      <h3>{zh ? "下一道" : "Next up"}</h3>
      <div className="next-up-row">
        {games.map((g) => (
          <button key={g.id} type="button" className={`next-up-dish ui-category-${kindFor(g, family)}`} onClick={start(g.id)}>
            <span className="ui-tile-stage">
              <Art name={g.id} eager />
            </span>
            <span>{g.name[lang]}</span>
            <Tick />
          </button>
        ))}
        {onAll && (
          <button type="button" className="next-up-dish next-up-all" onClick={onAll}>
            <span className="ui-tile-stage">
              <LayoutGrid aria-hidden="true" />
            </span>
            <span>{zh ? "全部游戏" : "All games"}</span>
          </button>
        )}
      </div>
    </section>
  );
}
