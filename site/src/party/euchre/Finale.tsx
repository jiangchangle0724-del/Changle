import { RotateCcw, Share2 } from "lucide-react";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { clearConfetti, confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { team } from "../../shared/euchre";
import type { EuchreView } from "../../shared/protocol";
import { botPic } from "./art";
import type { Who } from "./Seat";
import type { Layout } from "./space";
import type { Lang } from "./words";

/** Whoever took the most tricks in the whole game; on a tie, the one who made more of the hands they named. */
export function bestOf(v: EuchreView): number | null {
  const t = v.tally;
  if (!t || !t.taken.some((n) => n > 0)) return null;
  const key = (s: number) => t.taken[s] * 100 + t.made[s] * 10 + t.alone[s];
  return [0, 1, 2, 3].reduce((a, b) => (key(b) > key(a) ? b : a));
}

export function SeatPic({ who, seat, size, mood }: { who: Who; seat: number; size: number; mood: "happy" | "sad" | "idle" }) {
  return who.bot ? <img src={botPic(who.bot, "front", mood)} width={size} height={size} alt="" draggable={false} data-seat={seat} /> : <span className="eu-seatpic">{who.face?.(Math.round(size * 0.74))}</span>;
}

/**
 * The game is over: who won in big words over the table, what each of the four did under it, and the two
 * things to do next where the hand was.
 */
export function Finale({ v, who, L, lang, sides, onAgain, onShare, sharing, note, tv = false }: { v: EuchreView; who: (seat: number) => Who; L: Layout; lang: Lang; sides: [string, string]; onAgain?: () => void; onShare?: () => void; sharing?: boolean; note?: ReactNode; tv?: boolean }) {
  const zh = lang === "zh";
  const base = v.mySeat ?? 0;
  const us = team(base);
  const won = v.winner === us;
  const watching = v.mySeat === null;
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    if (reduced() || (!won && !watching)) return;
    const shots = [0, 420, 900].map((ms, i) => window.setTimeout(() => confetti(c, { x: [0.5, 0.18, 0.82][i], y: 0.5, count: tv ? 150 : 90, spread: 90, power: tv ? 26 : 19 }), ms));
    return () => {
      shots.forEach((t) => window.clearTimeout(t));
      clearConfetti(c);
    };
  }, [won, watching, tv]);
  const best = bestOf(v);
  const t = v.tally;
  const order = [0, 1, 2, 3].map((r) => (base + [0, 2, 1, 3][r]) % 4);
  const title = watching ? (zh ? `${sides[won ? 0 : 1]}赢了！` : `${sides[won ? 0 : 1]} wins!`) : won ? (zh ? "我们赢了！" : "We win!") : zh ? "对方赢了" : "They win";
  return (
    <>
      <canvas className="eu-confetti" ref={canvas} aria-hidden="true" />
      <div className={`eu-over ${watching ? "is-plain" : won ? "is-good" : "is-bad"}`} style={{ left: L.cx, top: L.wide ? L.top + (L.h - L.top) * 0.2 : L.cy + L.R * 0.02, ["--r" as string]: `${L.R}px` } as CSSProperties}>
        <strong>{title}</strong>
        <span className="tabular">
          {v.score[us]} : {v.score[1 - us]}
        </span>
      </div>
      <div className="eu-finale">
        <ul>
          {order.map((seat) => (
            <li key={seat} className={`is-${team(seat) === us ? "us" : "them"} ${seat === best ? "is-best" : ""}`}>
              {seat === best && <em>{zh ? "牌王" : "Ace"}</em>}
              <SeatPic who={who(seat)} seat={seat} size={tv ? 120 : 62} mood={team(seat) === v.winner ? "happy" : "idle"} />
              <b>{who(seat).name}</b>
              {t && (
                <span>
                  {zh ? `${t.taken[seat]} 墩` : `${t.taken[seat]} tricks`}
                  <small>{t.named[seat] ? (zh ? `叫主 ${t.named[seat]} 次成 ${t.made[seat]}` : `made ${t.made[seat]} of ${t.named[seat]}`) : zh ? "没叫过主" : "never named"}</small>
                </span>
              )}
            </li>
          ))}
        </ul>
        {(onShare || onAgain) && (
          <div className="eu-finale-do">
            {onShare && (
              <button type="button" className="eu-btn" onClick={onShare} disabled={sharing} aria-busy={sharing}>
                <Share2 size={20} aria-hidden="true" />
                {zh ? "分享" : "Share"}
              </button>
            )}
            {onAgain && (
              <button type="button" className="eu-btn is-main" onClick={onAgain}>
                <RotateCcw size={20} aria-hidden="true" />
                {zh ? "再来一局" : "Play again"}
              </button>
            )}
          </div>
        )}
        {note}
      </div>
    </>
  );
}
