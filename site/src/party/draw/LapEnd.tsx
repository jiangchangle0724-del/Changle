import { Crosshair, Download, Eye, Paintbrush, RotateCcw, Shapes, Zap, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { useState, type ReactNode } from "react";
import type { T } from "../../i18n";
import type { DrawAward } from "../../shared/protocol";
import { drawingCard, shareCard } from "./card";
import { Replay, type Ink } from "./Replay";

export type Placing = { id: string; name: string; pts: number; face?: ReactNode };
export type Piece = { key: string; ink: readonly Ink[] | null; word: T; by: string; got: string[] };

const ICONS: Record<DrawAward["id"], LucideIcon> = { artist: Paintbrush, eye: Eye, fast: Zap, close: Crosshair, abstract: Shapes };

/** An award's name and what it's for, in the reader's language. */
export function awardText(a: DrawAward, zh: boolean): { title: string; why: string } {
  const n = a.n ?? 0;
  switch (a.id) {
    case "artist":
      return zh ? { title: "神笔马良", why: `画被猜中 ${n} 次` } : { title: "Master artist", why: `Guessed right ${n} ${n === 1 ? "time" : "times"}` };
    case "eye":
      return zh ? { title: "火眼金睛", why: `${n} 次第一个猜中` } : { title: "Sharpest eye", why: `First to get it ${n} ${n === 1 ? "time" : "times"}` };
    case "fast":
      return zh ? { title: "闪电手", why: `${n} 秒猜中「${a.word?.zh ?? ""}」` } : { title: "Quickest guess", why: `Got "${a.word?.en ?? ""}" in ${n}s` };
    case "close":
      return zh ? { title: "差一点先生", why: `${n} 次差一点` } : { title: "So close", why: `Nearly right ${n} times` };
    case "abstract":
      return zh ? { title: "抽象派大师", why: `「${a.word?.zh ?? ""}」没人看出来` } : { title: "Abstract master", why: `Nobody saw "${a.word?.en ?? ""}" in it` };
  }
}

/** The podium: second, first and third side by side, first standing tallest. */
function Podium({ top, zh }: { top: Placing[]; zh: boolean }) {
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
            <span className="lap-pts tabular">{zh ? `${p.pts} 分` : `${p.pts} ${p.pts === 1 ? "pt" : "pts"}`}</span>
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
function PieceCard({ p, zh }: { p: Piece; zh: boolean }) {
  const [plays, setPlays] = useState(0);
  const [busy, setBusy] = useState(false);
  const word = zh ? p.word.zh : p.word.en;
  return (
    <li className="lap-piece">
      {p.ink ? (
        <button type="button" className="lap-piece-art" onClick={() => setPlays((n) => n + 1)} aria-label={zh ? `再画一遍：${word}` : `Draw it again: ${word}`}>
          <Replay key={plays} ink={p.ink} play={plays > 0} ms={2200} />
          <RotateCcw className="lap-piece-again" size={18} aria-hidden="true" />
        </button>
      ) : (
        <div className="plate-surface lap-piece-missing">{zh ? "这幅这台手机没看到" : "Not seen on this phone"}</div>
      )}
      <div className="lap-piece-meta">
        <span className={`lap-piece-word ${zh ? "zh-display" : "en-display"}`}>{word}</span>
        <span className="hint">
          {zh ? `${p.by} 画` : `by ${p.by}`}
          {p.got.length ? (zh ? ` · ${p.got.join("、")} 猜中` : ` · got it: ${p.got.join(", ")}`) : zh ? " · 没人猜中" : " · nobody got it"}
        </span>
      </div>
      {p.ink && (
        <button
          type="button"
          className="icon-btn lap-piece-save"
          disabled={busy}
          aria-label={zh ? `存成图片：${word}` : `Save as a picture: ${word}`}
          onClick={async () => {
            setBusy(true);
            try {
              const blob = await drawingCard(p.ink!, { word: p.word, by: p.by, zh });
              if (blob) await shareCard(blob, `${zh ? "你画我猜" : "draw-and-guess"}-${p.word.en.replace(/\W+/g, "-").toLowerCase()}`);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Download size={20} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

/**
 * The end of a lap (everyone has drawn once): the podium, the lap's awards, and its drawings to watch
 * again or keep, then what's next (`actions`).
 */
export function LapEnd({ zh, lap, top, awards, pieces, actions }: { zh: boolean; lap: number; top: Placing[]; awards: { a: DrawAward; who: string; face?: ReactNode }[]; pieces: Piece[]; actions: ReactNode }) {
  return (
    <div className="lap-end stack">
      <header className="lap-head">
        <h2 className={zh ? "zh-display" : "en-display"}>{zh ? "这一圈画完了！" : "Everyone has drawn!"}</h2>
        <p className="hint">{zh ? `第 ${lap} 圈 · ${pieces.length} 幅画` : `Lap ${lap} · ${pieces.length} ${pieces.length === 1 ? "drawing" : "drawings"}`}</p>
      </header>
      {top.length > 0 && <Podium top={top.slice(0, 3)} zh={zh} />}
      {awards.length > 0 && (
        <ul className="lap-awards">
          {awards.map(({ a, who, face }, i) => {
            const Icon = ICONS[a.id];
            const { title, why } = awardText(a, zh);
            return (
              <motion.li key={a.id} className={`lap-award is-${a.id}`} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7 + i * 0.12 }}>
                <span className="lap-award-icon">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <span className="lap-award-text">
                  <span className="lap-award-title">{title}</span>
                  <span className="hint">
                    {who} · {why}
                  </span>
                </span>
                {face}
              </motion.li>
            );
          })}
        </ul>
      )}
      {pieces.length > 0 && (
        <section className="lap-gallery" aria-label={zh ? "这一圈的画" : "This lap's drawings"}>
          <h3 className="hint">{zh ? "这一圈的画（点一下再画一遍）" : "This lap's drawings (tap one to watch it again)"}</h3>
          <ul className="lap-pieces">
            {pieces.map((p) => (
              <PieceCard key={p.key} p={p} zh={zh} />
            ))}
          </ul>
        </section>
      )}
      <div className="lap-actions stack">{actions}</div>
    </div>
  );
}
