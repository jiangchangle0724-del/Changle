import { Brush } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useStore } from "../../store";

export type Seat = { id: string; name: string; pts: number; face: (size: number) => ReactNode };

/** how many side by side: everyone in one row up to seven, more in two even rows */
const across = (n: number) => (n <= 7 ? n : Math.ceil(n / 2));

/**
 * Everyone at the table, along the bottom of the board the whole game long (你画我猜 on one phone): whose
 * turn it is to draw wears the brush, the points are under the names. While the drawing is up, whoever
 * guessed it is tapped right here (`onPick`): there is no list to open.
 */
export function People({ seats, drawer, gain, onPick, says }: { seats: Seat[]; drawer?: string; gain?: { ids: string[]; pts: number } | null; onPick?: (id: string) => void; says?: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const many = seats.length > 7;
  return (
    <section className="dg-people" data-picking={onPick ? "" : undefined} data-many={many ? "" : undefined} style={{ "--across": across(seats.length) } as CSSProperties} aria-label={says ?? (zh ? "玩家" : "Players")}>
      <p className="dg-says" aria-hidden="true">
        {says}
      </p>
      <ul>
        {seats.map((s) => {
          const won = gain?.ids.includes(s.id);
          const body = (
            <>
              <span className="dg-face">
                {s.face(many ? 36 : 44)}
                {s.id === drawer && (
                  <span className="dg-brush">
                    <Brush size={many ? 11 : 13} strokeWidth={2.6} aria-label={zh ? "在画" : "drawing"} />
                  </span>
                )}
                {won && (
                  <b className="dg-gain" aria-hidden="true">
                    +{gain!.pts}
                  </b>
                )}
              </span>
              <span className="dg-name">{s.name}</span>
              <span className="dg-pts tabular" data-none={s.pts ? undefined : ""}>
                {s.pts}
                <i>{zh ? " 分" : s.pts === 1 ? " pt" : " pts"}</i>
              </span>
            </>
          );
          return (
            <li key={s.id} data-won={won ? "" : undefined} data-drawing={s.id === drawer ? "" : undefined}>
              {onPick && s.id !== drawer ? (
                <button type="button" onClick={() => onPick(s.id)} aria-label={zh ? `${s.name} 猜中了` : `${s.name} got it`}>
                  {body}
                </button>
              ) : (
                <div>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
