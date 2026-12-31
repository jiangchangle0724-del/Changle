import { Brush, Check } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useStore } from "../../store";

/** What someone just said, over their head: a wrong guess, a nearly right one. */
export type Bubble = { key: number; text: string; near?: boolean };

export type Seat = {
  id: string;
  name: string;
  pts: number;
  face: (size: number) => ReactNode;
  /** online: has got it this round, has something to say, is the reader */
  done?: boolean;
  bubble?: Bubble | null;
  me?: boolean;
};

/** how wide a guess reads: a Chinese character counts two letters */
const widthOf = (text: string) => Array.from(text).reduce((n, c) => n + (c > "\u2e80" ? 2 : 1), 0);

/** how many side by side: everyone in one row up to seven, more in two even rows */
const across = (n: number) => (n <= 7 ? n : Math.ceil(n / 2));

/**
 * Everyone at the table, along the bottom of the board the whole game long (你画我猜): whose turn it is
 * to draw wears the brush, the points are under the names. On one phone, while the drawing is up,
 * whoever guessed it is tapped right here (`onPick`): there is no list to open. Online each guess pops
 * up over the head of whoever typed it.
 */
export function People({ seats, drawer, gain, onPick, says, points = true }: { seats: Seat[]; drawer?: string; gain?: Record<string, number> | null; onPick?: (id: string) => void; says?: string; /** nobody's counting (国王游戏 borrows one word of this) */ points?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const many = seats.length > 7;
  return (
    <section className="dg-people" data-picking={onPick ? "" : undefined} data-many={many ? "" : undefined} style={{ "--across": across(seats.length) } as CSSProperties} aria-label={says ?? (zh ? "玩家" : "Players")}>
      {says !== undefined && (
        <p className="dg-says" aria-hidden="true">
          {says}
        </p>
      )}
      <ul>
        {seats.map((s) => {
          const won = gain?.[s.id];
          const body = (
            <>
              <span className="dg-face">
                {s.face(many ? 36 : 44)}
                {s.id === drawer && (
                  <span className="dg-brush">
                    <Brush size={many ? 11 : 13} strokeWidth={2.6} aria-label={zh ? "在画" : "drawing"} />
                  </span>
                )}
                {s.done && (
                  <span className="dg-brush is-done">
                    <Check size={many ? 12 : 14} strokeWidth={3.4} aria-label={zh ? "猜中了" : "got it"} />
                  </span>
                )}
                {!!won && (
                  <b className="dg-gain" aria-hidden="true">
                    +{won}
                  </b>
                )}
                {s.bubble && (
                  <span className="dg-bubble" key={s.bubble.key} data-near={s.bubble.near ? "" : undefined} data-long={widthOf(s.bubble.text) > 10 ? "" : undefined}>
                    {s.bubble.text}
                  </span>
                )}
              </span>
              <span className="dg-name">{s.name}</span>
              {points && (
                <span className="dg-pts tabular" data-none={s.pts ? undefined : ""}>
                  {s.pts}
                  <i>{zh ? " 分" : s.pts === 1 ? " pt" : " pts"}</i>
                </span>
              )}
            </>
          );
          return (
            <li key={s.id} data-won={won ? "" : undefined} data-drawing={s.id === drawer ? "" : undefined} data-done={s.done ? "" : undefined} data-me={s.me ? "" : undefined}>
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
