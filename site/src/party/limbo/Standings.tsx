import { useRef } from "react";
import { useMoreBelow } from "../../online/useActionsInView";
import { EaseMark } from "./EaseSwitch";
import type { Standing } from "./tally";

/**
 * The end of a game: a record set on this phone, and who got how far. A big table's standings are longer than
 * the room there is for them, and scroll; while there is more of them below, the edge fades.
 */
export function Standings({ record, board, winner, name, color, eased, markOf, zh }: { record: string | null; /** none: practising alone, or a game nobody won */ board: Standing[]; winner: string | null; name: (id: string) => string; color: (id: string) => string; eased: (id: string) => boolean; markOf: (r: Standing) => string; zh: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const more = useMoreBelow(box, board.length > 1);
  return (
    <div className="lb-final" ref={box} data-more={more || undefined}>
      {record && <p className="lb-record">{record}</p>}
      {board.length > 0 && (
        <ol className="lb-board">
          {board.map((r) => (
            <li key={r.id} className={r.id === winner ? "is-top" : ""} style={{ ["--who" as string]: color(r.id) }}>
              <b className="lb-place tabular">{r.place}</b>
              <span className="lb-board-name">
                <span>{name(r.id)}</span>
                {eased(r.id) && <EaseMark />}
              </span>
              <span className="lb-board-title">{r.title[zh ? 0 : 1]}</span>
              <span className="lb-board-deg tabular">{markOf(r)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
