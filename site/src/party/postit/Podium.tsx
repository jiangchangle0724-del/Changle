import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { seatArt } from "../../games/rogueArt";
import { play, reduced } from "../../lib/motion";
import { sfx } from "../../lib/sfx";
import { noteArt, warm, type PaperColor } from "./art";
import { BUZZ, buzz, paper as sound } from "./feel";
import { Who } from "./notes";
import "./podium.css";

export type Standing = { id: string; name: string; /** their seat colour, 0 to 14 */ color: number; /** a side's own paper */ paper?: PaperColor; score: number };

/**
 * The end of a round: everyone's 团子 with the notes they got right piled on their head. The piles grow
 * together, a note at a time, so whoever is still growing at the end has won, and the table sees it coming.
 */
export function Podium({ rows, paper, zh, onDone }: { rows: Standing[]; paper: PaperColor; zh: boolean; onDone?: () => void }) {
  const top = Math.max(0, ...rows.map((r) => r.score));
  const low = Math.min(...rows.map((r) => r.score));
  const [grown, setGrown] = useState(() => (reduced() ? top : 0));
  const [over, setOver] = useState(reduced());
  const done = useRef(onDone);
  done.current = onDone;
  const root = useRef<HTMLOListElement>(null);
  useEffect(() => {
    warm(...rows.flatMap((r) => [seatArt(r.color, "cheer"), seatArt(r.color, "tipsy")]));
    const pace = Math.max(110, Math.min(230, 2600 / Math.max(1, top)));
    let n = 0;
    let id = 0;
    const end = () => {
      setOver(true);
      sfx.win();
      buzz(BUZZ.timeUp);
      done.current?.();
    };
    if (reduced()) {
      end();
      return;
    }
    const next = () => {
      if (n >= top) {
        id = window.setTimeout(end, 260);
        return;
      }
      n++;
      setGrown(n);
      sound.land(n);
      buzz(BUZZ.land);
      // the last two hang in the air
      id = window.setTimeout(next, n >= top - 2 ? pace * 1.9 : pace);
    };
    id = window.setTimeout(next, 420);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // the winner jumps
  useEffect(() => {
    if (!over) return;
    root.current?.querySelectorAll(".is-top .pi-podium-who").forEach((el) => play(el, [{ translate: "0 0" }, { translate: "0 -16%", offset: 0.3 }, { translate: "0 0", offset: 0.6 }, { translate: "0 -5%", offset: 0.8 }, { translate: "0 0" }], { duration: 620, easing: "ease-out" }));
  }, [over]);
  const cols = rows.length <= 4 ? rows.length : rows.length <= 6 ? 3 : 4;
  // (a phone on its side: six fit beside each other)
  const across = rows.length <= 6 ? rows.length : Math.min(6, Math.ceil(rows.length / 2));
  // a pile never grows higher than its row has room for
  const step = Math.min(rows.length <= 2 ? 11 : 8, 96 / Math.max(1, top));
  const turns = useMemo(() => Array.from({ length: top }, (_, i) => ((i * 47) % 19) - 9), [top]);
  return (
    <ol className="pi-podium" style={{ "--cols": cols, "--across": across, "--step": `${step}px`, "--tall": top, "--wide": rows.length <= 2 ? "172px" : undefined } as CSSProperties} ref={root}>
      {rows.map((r) => {
        const won = over && top > 0 && r.score === top;
        const last = over && rows.length > 1 && low < top && r.score === low;
        return (
          <li key={r.id} className={`${won ? "is-top" : ""} ${last ? "is-low" : ""}`}>
            <span className="pi-podium-pile" aria-hidden="true">
              {Array.from({ length: Math.min(grown, r.score) }, (_, i) => (
                <img key={i} src={noteArt(r.paper ?? paper)} alt="" width={320} height={320} draggable={false} style={{ "--i": i, "--r": `${turns[i]}deg` } as CSSProperties} />
              ))}
              {won && <img className="pi-podium-crown" src="/art/v1/rogue/crown.webp" alt="" width={280} height={280} draggable={false} style={{ "--i": r.score } as CSSProperties} />}
            </span>
            <span className="pi-podium-who">
              {won || last ? <img src={seatArt(r.color, won ? "cheer" : "tipsy")} alt="" width={280} height={280} draggable={false} /> : <Who color={r.color} paper={r.paper ?? paper} bare />}
            </span>
            <strong className="pi-podium-score tabular" key={Math.min(grown, r.score)} aria-label={zh ? `${r.score} 个` : `${r.score} right`}>
              {Math.min(grown, r.score)}
            </strong>
            <span className="pi-podium-name">{r.name}</span>
          </li>
        );
      })}
    </ol>
  );
}
