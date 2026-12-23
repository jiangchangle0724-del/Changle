import { ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { nextUp } from "../../games/menu";
import { readPlayed } from "../../games/played";
import type { GameId } from "../../games/registry";
import { takeOff } from "../../lib/flight";
import { afterTap, Tick } from "../../lib/tick";
import { useStore } from "../../store";
import { Art } from "../../ui/Art";
import { useSay } from "./say";
import { S } from "./text";

/**
 * 换个游戏, on one phone's last page: the one these people would play next, a tap away, in one line (a table's
 * host has the same: online/table/NextDish.tsx). ‹ has two more of them and the way to all the others.
 */
export function NextGame({ onStart }: { onStart: (id: GameId) => void }) {
  const say = useSay();
  const { lang, players, family } = useStore();
  const game = useMemo(() => nextUp("straightface", Math.max(1, players.length), readPlayed(), family)[0], [players.length, family]);
  if (!game) return null;
  return (
    <button
      type="button"
      className="sf-night-next"
      onClick={(e) => {
        // its picture goes along to its own opening (GameToy.tsx)
        takeOff(e.currentTarget.querySelector(".ui-art"));
        afterTap(() => onStart(game.id));
      }}
    >
      <Art name={game.id} eager />
      <b>{say(S.otherGame)}</b>
      <span>{game.name[lang]}</span>
      <ChevronRight aria-hidden="true" />
      <Tick />
    </button>
  );
}
