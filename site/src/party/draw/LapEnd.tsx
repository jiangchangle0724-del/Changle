import { ImageDown, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { T } from "../../i18n";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import type { Line } from "./awards";
import type { Chain } from "./pass/chain";
import { PictureSheet, type Picture } from "./PictureSheet";
import { Replay, type Ink } from "./Replay";
import { StreetEnd } from "./Street";
import { glows } from "./Wall";

export type Placing = { id: string; name: string; pts: number; face?: ReactNode };
/** `note`: what is said of it in place of who guessed it, and `chain`: the whole book it is a page of (传画). */
export type Piece = { key: string; ink: readonly Ink[] | null; word: T; by: string; got: string[]; note?: string; chain?: Chain };
/** Played alone (画给团子猜): what 团子 makes of it, in place of the winners, and what the pictures say. */
export type Alone = { title: string; pose: string; score: number; of: number; today: boolean };
/** The end of a round of 传画: laughs in place of points, and what this street and its pictures say then. */
export type Passed = { title: string; none: string; about: string; laughs: (n: number) => string };
export type LapProps = { zh: boolean; lap: number; top: Placing[]; awards: Line[]; pieces: Piece[]; actions: ReactNode; alone?: Alone; passed?: Passed };

/**
 * The end of a lap (everyone has drawn once): the drawings as neon signs along a street in the rain,
 * with the winners on the cinema (Street.tsx). A phone that can't light it gets the same as a page.
 */
export function LapEnd(p: LapProps) {
  const [flat, setFlat] = useState(() => !glows());
  const burst = useRef<HTMLCanvasElement>(null);
  // (alone with 团子, a good half of them have to be right)
  const well = !p.alone || p.alone.score * 2 >= p.alone.of;
  const cheer = useCallback(() => {
    if (!reduced() && well) confetti(burst.current, { x: 0.5, y: 0.24, count: 170, spread: 120, power: 17 });
  }, [well]);
  useEffect(() => {
    if (!flat) return;
    const t = window.setTimeout(cheer, 250);
    return () => window.clearTimeout(t);
  }, [flat, cheer]);
  return (
    <>
      <canvas ref={burst} className="draw-confetti" aria-hidden="true" />
      {flat ? <Page {...p} /> : <StreetEnd {...p} onArrive={cheer} onFlat={() => setFlat(true)} />}
    </>
  );
}

/** The podium: second, first and third side by side, first standing tallest. */
function Podium({ top, zh, passed }: { top: Placing[]; zh: boolean; passed?: Passed }) {
  const order = [top[1], top[0], top[2]];
  return (
    <ol className="lap-podium" aria-label={zh ? "前三名" : "Top three"}>
      {order.map((p, i) => {
        if (!p) return <li key={`none-${i}`} className="lap-step is-empty" aria-hidden="true" />;
        const place = top.indexOf(p) + 1;
        return (
          <motion.li
            key={p.id}
            className={`lap-step is-${place}`}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 20, delay: place === 1 ? 0.45 : place === 2 ? 0.25 : 0.05 }}
          >
            {p.face}
            <span className="lap-name">{p.name}</span>
            <span className="lap-pts tabular">{passed ? passed.laughs(p.pts) : zh ? `${p.pts} 分` : `${p.pts} ${p.pts === 1 ? "pt" : "pts"}`}</span>
            <span className="lap-block tabular" aria-label={zh ? `第 ${place} 名` : `Place ${place}`}>
              {place}
            </span>
          </motion.li>
        );
      })}
    </ol>
  );
}

/** One drawing of the lap: tap it to watch it drawn again; keep it as a picture. */
function PieceCard({ p, zh, onKeep }: { p: Piece; zh: boolean; onKeep: () => void }) {
  const [plays, setPlays] = useState(0);
  const word = zh ? p.word.zh : p.word.en;
  return (
    <li className="lap-piece">
      {p.ink ? (
        <button type="button" className="lap-piece-art" onClick={() => setPlays((n) => n + 1)} aria-label={zh ? `再画一遍：${word}` : `Draw it again: ${word}`}>
          <Replay key={plays} ink={p.ink} play={plays > 0} ms={2200} />
          <RotateCcw className="lap-piece-again" size={18} aria-hidden="true" />
        </button>
      ) : (
        <div className="plate-surface lap-piece-missing">{zh ? "这幅画没留下来" : "This drawing wasn't kept"}</div>
      )}
      <div className="lap-piece-meta">
        <span className={`lap-piece-word ${zh ? "zh-display" : "en-display"}`}>{word}</span>
        <span className="hint">
          {zh ? `${p.by} 画` : `by ${p.by}`}
          {p.note ? ` · ${p.note}` : p.got.length ? (zh ? ` · ${p.got.join("、")} 猜中` : ` · got it: ${p.got.join(", ")}`) : zh ? " · 没人猜中" : " · nobody got it"}
        </span>
      </div>
      {p.ink && (
        <button type="button" className="icon-btn lap-piece-save" aria-label={zh ? `存成图片：${word}` : `Save as a picture: ${word}`} onClick={onKeep}>
          <ImageDown size={20} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

/** The same without the street: the podium, the lap's awards, and its drawings to watch again or keep. */
function Page({ zh, lap, top, awards, pieces, actions, alone, passed }: LapProps) {
  const [picture, setPicture] = useState<Picture | null>(null);
  const keep = (what: Picture["what"]) => setPicture({ what, zh, lap, alone, passed, top: top.slice(0, 3).map(({ name, pts }) => ({ name, pts })), pieces: what === "street" ? pieces : [pieces[what]] });
  return (
    <div className="lap-end stack">
      <header className="lap-head">
        <h2 className={zh ? "zh-display" : "en-display"}>{(alone ?? passed)?.title ?? (zh ? "这一圈画完了！" : "Everyone has drawn!")}</h2>
        <p className="hint">{passed ? passed.about : alone ? (zh ? "画给团子猜" : "Draw for Dumpling") : zh ? `第 ${lap} 圈 · ${pieces.length} 幅画` : `Lap ${lap} · ${pieces.length} ${pieces.length === 1 ? "drawing" : "drawings"}`}</p>
      </header>
      {top.length > 0 && <Podium top={top.slice(0, 3)} zh={zh} passed={passed} />}
      {awards.length > 0 && (
        <ul className="lap-awards">
          {awards.map((a) => (
            <li key={a.key} className="lap-award">
              <span className="lap-award-text">
                <span className="lap-award-title">{a.title}</span>
                <span className="hint">
                  {[a.who, a.why].filter(Boolean).join(" · ")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {pieces.length > 0 && (
        <section className="lap-gallery" aria-label={passed ? (zh ? "这一轮的画" : "This round's drawings") : zh ? "这一圈的画" : "This lap's drawings"}>
          <h3 className="hint">{passed ? (zh ? "这一轮的画（点一下再画一遍）" : "This round's drawings (tap one to watch it again)") : zh ? "这一圈的画（点一下再画一遍）" : "This lap's drawings (tap one to watch it again)"}</h3>
          <ul className="lap-pieces">
            {pieces.map((p, i) => (
              <PieceCard key={p.key} p={p} zh={zh} onKeep={() => keep(i)} />
            ))}
          </ul>
        </section>
      )}
      <div className="lap-actions stack">
        <button type="button" className="btn btn-ghost btn-block" onClick={() => keep("street")}>
          <ImageDown size={20} aria-hidden="true" />
          {passed ? (zh ? "这一轮存成一张图" : "The whole round as a picture") : zh ? "整圈存成一张图" : "The whole lap as a picture"}
        </button>
        {actions}
      </div>
      <PictureSheet picture={picture} onClose={() => setPicture(null)} />
    </div>
  );
}
