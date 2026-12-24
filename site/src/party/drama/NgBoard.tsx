import { Sparkles } from "lucide-react";
import type { CSSProperties } from "react";
import { NG_WHYS, ngSide, ngTime } from "../../data/dramaNg";
import type { DramaNgEnd } from "../../shared/protocol";
import { useStore } from "../../store";
import "./ng.css";

/* 不 NG 挑战, at the reveal: how each team did, on a phone and (bigger) on the big screen. */

/** A team's colour, for whatever is about it. */
export const inTeam = (k: number): CSSProperties => ({ ["--team" as string]: `var(${ngSide(k).gel})` }) as CSSProperties;

/** What a team was stopped for: 笑场 2 次，忘词了 1 次. */
export function whysOf(whys: (number | null)[], zh: boolean): string {
  const n = NG_WHYS.map((w, i) => ({ w, n: whys.filter((x) => x === i).length })).filter((x) => x.n);
  if (!n.length) return "";
  return n.map((x) => (zh ? `${x.w.zh}${x.n > 1 ? ` ${x.n} 次` : ""}` : `${x.w.en.toLowerCase()}${x.n > 1 ? ` ×${x.n}` : ""}`)).join(zh ? "，" : ", ");
}

/** How it ended, quickest first. */
export function NgBoard({ end, losers, nameOf, me }: { end: DramaNgEnd; losers: string[]; nameOf: (pid: string) => string; me?: string }) {
  const zh = useStore().lang === "zh";
  return (
    <ol className="dm-ng-board">
      {end.rows.map((r, i) => {
        const team = end.teams[r.team] ?? [];
        const why = whysOf(r.whys, zh);
        return (
          <li key={r.team} style={{ ...inTeam(r.team), ["--i" as string]: i } as CSSProperties} className={`${r.team === end.win ? "is-win" : ""} ${team.some((p) => losers.includes(p)) ? "is-last" : ""}`}>
            <b className="tabular">{r.out ? "–" : i + 1}</b>
            <span>
              <strong>
                {zh ? ngSide(r.team).name.zh : ngSide(r.team).name.en}
                {r.team === end.win && <Sparkles size={16} strokeWidth={2.4} aria-hidden="true" />}
              </strong>
              <small>{team.map((p) => (p === me ? (zh ? "你" : "you") : nameOf(p))).join(zh ? "、" : ", ")}</small>
              <em>{r.out ? (zh ? "没演到最后" : "Never got to the end") : !r.whys.length ? (zh ? "一条过" : "One take") : `${zh ? `NG ${r.whys.length} 次` : `${r.whys.length} ${r.whys.length === 1 ? "cut" : "cuts"}`}${why ? (zh ? `：${why}` : `: ${why}`) : ""}`}</em>
            </span>
            <strong className="tabular">{r.out ? (zh ? "没拍完" : "–") : ngTime(r.ms, zh)}</strong>
          </li>
        );
      })}
    </ol>
  );
}

/** Who won, in one line. */
export function ngHeadline(end: DramaNgEnd, zh: boolean): string {
  if (end.win === null) return zh ? "谁都没拍完！" : "Nobody finished!";
  const s = ngSide(end.win);
  const one = !end.rows.find((r) => r.team === end.win)?.whys.length;
  return zh ? `${s.name.zh}${one ? "一条过，" : ""}赢了！` : `${s.name.en} wins${one ? " in one take" : ""}!`;
}
