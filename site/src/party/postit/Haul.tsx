import { Check, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { T } from "../../i18n";
import { reduced } from "../../lib/motion";
import { Tick } from "../../lib/tick";
import type { PaperColor } from "./art";
import { BUZZ, buzz, paper as sound } from "./feel";
import { NoteCard, Written } from "./notes";
import "./haul.css";

export type Answer = { word: T; ok: boolean; /** somebody talked: it doesn't count */ foul?: boolean };

/**
 * What a turn brought home: every note it went through, landing on the wall one by one, each right one a
 * step higher. A nod can be misread, or a guess waved through: tapping a note changes it over.
 */
export function Haul({ who, turn, paper, zh, onFlip, film }: { who: string; turn: Answer[]; paper: PaperColor; zh: boolean; onFlip: (i: number) => void; /** the turn's film, to open */ film?: ReactNode }) {
  const gap = Math.min(150, 2000 / Math.max(1, turn.length));
  const [landed, setLanded] = useState(() => (reduced() ? turn.length : 0));
  const count = turn.length;
  useEffect(() => {
    if (reduced()) return;
    let n = 0;
    let right = 0;
    let id = 0;
    const next = () => {
      const x = turn[n];
      if (!x) return;
      if (x.ok) right++;
      sound.land(right, x.ok);
      buzz(BUZZ.land);
      setLanded(++n);
      id = window.setTimeout(next, gap);
    };
    id = window.setTimeout(next, 260);
    return () => window.clearTimeout(id);
    // (as the turn ended: changing a note over later is not another landing)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  const right = turn.slice(0, landed).filter((x) => x.ok).length;
  const cols = count <= 2 ? 2 : count <= 9 ? 3 : 4;
  // each a little askew, the same way every time
  const tilts = useMemo(() => turn.map((x, i) => ((x.word.zh.charCodeAt(0) * 7 + i * 13) % 9) - 4), [turn]);
  return (
    <section className="pi-haul">
      <h2 className="pi-haul-title">
        <span>{zh ? `${who}${/[a-z0-9]$/i.test(who) ? " " : ""}猜对` : `${who} got`}</span>
        <strong className="tabular">{right}</strong>
        <span>{zh ? "个" : "right"}</span>
      </h2>
      {film}
      {count ? (
        <>
          <ul className="pi-haul-wall" style={{ "--cols": cols } as CSSProperties}>
            {turn.map((x, i) => (
              <li key={i} className={`${i < landed ? "is-in" : ""}`}>
                <button
                  type="button"
                  className={`pi-haul-note ${x.ok ? "is-ok" : "is-pass"}`}
                  style={{ "--tilt": `${tilts[i]}deg` } as CSSProperties}
                  aria-pressed={x.ok}
                  aria-label={`${zh ? x.word.zh : x.word.en}: ${x.ok ? (zh ? "猜对" : "right") : zh ? "没猜出" : "passed"}`}
                  onClick={() => {
                    sound.stick();
                    buzz(BUZZ.tick);
                    onFlip(i);
                  }}
                >
                  <NoteCard paper={paper}>
                    <Written word={x.word} zh={zh} />
                  </NoteCard>
                  {x.ok ? (
                    <i className="pi-haul-tick" aria-hidden="true">
                      <Check strokeWidth={3.6} />
                    </i>
                  ) : (
                    x.foul && <b className="pi-haul-foul">{zh ? "说话了" : "Talked"}</b>
                  )}
                  <Tick />
                </button>
              </li>
            ))}
          </ul>
          <p className="pi-haul-hint">
            <RotateCcw size={14} strokeWidth={2.6} aria-hidden="true" />
            {zh ? "记错了？点一下那张就改过来" : "Got one wrong? Tap a note to change it"}
          </p>
        </>
      ) : (
        <p className="pi-haul-none">{zh ? "一张都没撕下来，下次提示给力点" : "Not a single note. Better clues next time"}</p>
      )}
    </section>
  );
}
