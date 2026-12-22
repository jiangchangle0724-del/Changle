import { useMemo, type CSSProperties } from "react";
import { GAMES } from "../../games/registry";
import type { Lang } from "../../i18n";
import { Art } from "../../ui/Art";

/** The games there are to collect, and the ones someone has played with how often. */
export function shelfOf(played: Record<string, number>) {
  const all = GAMES.filter((g) => g.ready && (!g.hidden || played[g.id]));
  const lit = all.filter((g) => played[g.id]).sort((a, b) => played[b.id] - played[a.id]);
  return { lit, dark: all.filter((g) => !played[g.id]), all };
}

/** 玩具架: every game's toy on a glass shelf. Played ones are lit; the others stand in the dark until you have. A tap goes to the game. */
export function Cabinet({ played, lang }: { played: Record<string, number>; lang: Lang }) {
  const zh = lang === "zh";
  const { lit, dark } = useMemo(() => shelfOf(played), [played]);
  return (
    <ul className="cabinet">
      {[...lit, ...dark].map((g) => {
        const n = played[g.id] ?? 0;
        const name = zh ? g.name.zh : g.name.en;
        return (
          <li key={g.id}>
            <a href={`/g/${g.slug}`} className={n ? "cab is-lit" : "cab"} style={{ "--gel": g.gel } as CSSProperties}>
              <Art name={g.id} />
              <span className="cab-name">{name}</span>
              <span className="ui-visually-hidden">{n ? (zh ? `，玩过 ${n} 次` : `, played ${n} ${n === 1 ? "time" : "times"}`) : zh ? "，还没玩过" : ", not played yet"}</span>
              {n > 1 && (
                <span className="cab-n tabular" aria-hidden="true">
                  ×{n}
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
