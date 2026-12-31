import { forwardRef, useEffect, useState, type CSSProperties } from "react";
import type { LapProps } from "./LapEnd";
import type { Street as Plan } from "./neon/plan";

/** the space over the lit panel that the house's cornice takes, and a little air */
const CORNICE = 34;
/** more awards than the panel has lines: the letters are changed this often */
const CHANGE_MS = 3600;

/**
 * What is on the cinema at the start of the street: the winners on its wall, and the awards in letters
 * on its lit panel (the panel itself, its bulbs and the wall are the street's, neon/streetGlsl.ts).
 * Everything is in `--u`: as big as the house is, on a phone or on the big screen.
 */
export const Cinema = forwardRef<HTMLDivElement, Pick<LapProps, "zh" | "top" | "awards" | "alone" | "passed"> & { plan: Plan }>(function Cinema({ zh, top, awards, alone, passed, plan }, ref) {
  const { w, top: roof, bottom, panel, rows, two } = plan.cinema;
  const pages = rows ? Math.ceil(awards.length / rows) : 0;
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (pages < 2) return;
    const t = window.setInterval(() => setPage((n) => n + 1), CHANGE_MS);
    return () => window.clearInterval(t);
  }, [pages]);
  const now = pages ? awards.slice((page % pages) * rows, (page % pages) * rows + rows) : [];
  const wall = (rows ? panel.y - 8 : bottom) - roof - CORNICE;
  const u = Math.max(0.5, Math.min(w / 372, wall / (alone ? 176 : top.length ? 186 : 90)));
  return (
    <div ref={ref} className="st-cinema" style={{ width: w, top: roof, height: bottom - roof, opacity: 0, "--u": `${u}px` } as CSSProperties}>
      <div className="st-winners" style={{ top: CORNICE, height: wall }}>
        <h2 className={zh ? "zh-display" : "en-display"}>{(alone ?? passed)?.title ?? (zh ? "这一圈画完了" : "Everyone has drawn")}</h2>
        {alone ? (
          <img className="st-host" src={`/art/v1/mascot/${alone.pose}.webp`} alt="" width={360} height={360} />
        ) : top.length > 0 ? (
          <ol>
            {[1, 0, 2].map((k) => {
              const p = top[k];
              return p ? (
                <li key={p.id} className={`is-${k + 1}`}>
                  <span className="st-face">
                    {p.face}
                    <b className="tabular">{k + 1}</b>
                  </span>
                  <span className="st-name">{p.name}</span>
                  <span className="st-pts tabular">{passed ? passed.laughs(p.pts) : zh ? `${p.pts} 分` : `${p.pts} ${p.pts === 1 ? "pt" : "pts"}`}</span>
                </li>
              ) : (
                <li key={`none-${k}`} aria-hidden="true" />
              );
            })}
          </ol>
        ) : (
          <p>{passed ? passed.none : zh ? "这一圈谁也没猜中" : "Nobody guessed a thing"}</p>
        )}
      </div>
      {rows > 0 && (
        <ul key={page} className="st-letters" data-two={two ? "" : undefined} style={{ left: panel.x - plan.cinema.x, top: panel.y - roof, width: panel.w, height: panel.h, "--rows": rows } as CSSProperties}>
          {now.map((a) => (
            <li key={a.key} style={{ "--n": a.who.length + a.why.length + 1 } as CSSProperties}>
              <b>{a.title}</b>
              <span>
                {/* (in English it reads on from the name: Mia got "Cat" in 3s) */}
                <strong>{a.who}</strong> {zh ? a.why : a.why.charAt(0).toLowerCase() + a.why.slice(1)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
