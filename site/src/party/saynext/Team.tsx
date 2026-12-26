import { useEffect, useState, type ComponentProps } from "react";
import type { Side, Table } from "../../shared/saynext/rules";
import { Stand, worn, type Stander } from "../stand/Stand";
import type { Burning } from "./Fuse";
import { SIDE_COLOR, sideName } from "./say";

/** The last third of the fuse: whoever has to answer throws their arms up. */
export function useHot({ until, span }: Burning): boolean {
  const [hot, setHot] = useState(false);
  useEffect(() => {
    setHot(false);
    if (until === undefined) return;
    const id = window.setTimeout(() => setHot(true), Math.max(0, until - 0.35 * span - performance.now()));
    return () => window.clearTimeout(id);
  }, [until, span]);
  return hot;
}

/**
 * A team of 接得上 on its stand: it has the light while it has to answer, the bomb stands on whoever was named, and
 * when it's over the ones who had nothing to say see stars.
 */
export function Team({ side, people, t, hot = false, won, me, zh, wins }: { side: Side; people: Stander[]; /** the rounds it has won, as lights beside its name */ wins?: number; t: Pick<Table, "phase" | "turn" | "called">; hot?: boolean; /** who has won it all */ won?: Side | null; me?: { id: string; name: string }; zh: boolean }) {
  const on = t.turn === side;
  const burning = t.phase === "burn" || t.phase === "vote";
  const out = t.phase === "boom" || t.phase === "end";
  const lost = won ? won !== side : on;
  return (
    <Stand
      color={SIDE_COLOR[side]}
      name={
        wins === undefined ? (
          sideName(side, zh)
        ) : (
          <span className="sn-lights" aria-label={`${sideName(side, zh)} ${wins}`}>
            {sideName(side, zh)}
            <i data-on={wins > 0 || undefined} />
            <i data-on={wins > 1 || undefined} />
          </span>
        )
      }
      people={people}
      me={me}
      lit={!burning || on}
      wear={(id) => (burning && on && t.called === id ? "bomb" : undefined)}
      mood={(id) => (out ? (lost ? "dizzy" : "cheer") : burning && on && (hot || t.called === id) ? "wow" : "idle")}
    />
  );
}

/** The fuse is out: the ones it went off on, and the bang behind them. */
export const Out = (props: ComponentProps<typeof Team>) => (
  <div className="sn-out">
    <Team {...props} />
    <img src={worn("bang")} alt="" width={360} height={360} draggable={false} />
  </div>
);
