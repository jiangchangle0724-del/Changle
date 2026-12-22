import { RotateCcw, Share2 } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { clearConfetti, confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { Guest } from "../../online/table/Guest";
import { track } from "../../lib/track";
import { team } from "../../shared/euchre";
import type { EuchreView } from "../../shared/protocol";
import { botPic } from "./art";
import { Trim } from "./Moments";
import type { Player } from "./report";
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
  if (who.bot) return <img src={botPic(who.bot, "front", mood)} width={size} height={size} alt="" draggable={false} data-seat={seat} />;
  if (who.look)
    return (
      <span className="eu-seatguest" style={{ width: size, height: size }}>
        <Guest {...who.look} mood={who.away ? "sleep" : mood === "happy" ? "cheer" : mood === "sad" ? "dizzy" : "idle"} />
      </span>
    );
  return <span className="eu-seatpic">{who.face?.(Math.round(size * 0.74))}</span>;
}

let artist: Promise<typeof import("./report")> | null = null;
/**
 * The code that draws the picture to send round: fetched a moment after the table (Board.tsx) and kept. The
 * site is updated many times a day, and a file asked for only at the end of a game may be gone by then.
 */
export const loadReport = () =>
  (artist ??= import("./report").catch((e) => {
    artist = null;
    throw e;
  }));

/** The picture to send round (report.ts), drawn while the confetti falls: a phone's share sheet opens only straight from the tap. */
function useReport(v: EuchreView, lang: Lang, players: Player[] | undefined, mode: "one" | "net") {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const made = useRef<Promise<Blob> | null>(null);
  const draw = () => {
    if (!players) return Promise.reject(new Error("nobody"));
    return (made.current ??= loadReport().then((r) => r.renderReport({ lang, v, players })));
  };
  useEffect(() => {
    made.current = null;
    if (!players) return;
    const id = window.setTimeout(() => void draw().catch(() => (made.current = null)), 1500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, !!players]);
  const share = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const blob = await draw();
      const { sharePicture } = await loadReport();
      if (await sharePicture(blob, lang)) track("share", "euchre", mode);
    } catch {
      made.current = null;
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return { share, busy, failed };
}

/**
 * The game is over: who won in big words over the table, what each of the four did under it, and the two
 * things to do next where the hand was.
 */
export function Finale({ v, who, L, lang, sides, players, mode = "one", cheer, onAgain, note, tv = false }: { v: EuchreView; who: (seat: number) => Who; L: Layout; lang: Lang; sides: [string, string]; /** the four as the picture to share names them; without them there is no picture (the big screen) */ players?: Player[]; mode?: "one" | "net"; /** a word more under the score */ cheer?: string | null; onAgain?: () => void; note?: ReactNode; tv?: boolean }) {
  const zh = lang === "zh";
  const report = useReport(v, lang, players, mode);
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
  // (on the TV it is names, however long: they stay between the two scores)
  const wide = [...title].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2e80 ? 1.02 : 0.72), 0);
  return (
    <>
      <canvas className="eu-confetti" ref={canvas} aria-hidden="true" />
      <div className={`eu-over ${watching ? "is-plain" : won ? "is-good" : "is-bad"} ${cheer ? "has-cheer" : ""}`} style={{ left: L.cx, top: L.wide ? L.top + (L.h - L.top) * 0.56 : L.cy + L.R * 0.02, ["--r" as string]: `${L.R}px` } as CSSProperties}>
        <strong style={tv ? { fontSize: Math.min(L.R * 0.34, 1000 / wide) } : undefined}>
          <Trim text={title} />
        </strong>
        <span className="tabular">
          {v.score[us]} : {v.score[1 - us]}
        </span>
        {cheer && <em>{cheer}</em>}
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
                  <small>{t.named[seat] ? (zh ? `叫成 ${t.made[seat]}/${t.named[seat]}` : `made ${t.made[seat]}/${t.named[seat]}`) : zh ? "没叫过主" : "no calls"}</small>
                </span>
              )}
            </li>
          ))}
        </ul>
        {(players || onAgain) && (
          <div className="eu-finale-do">
            {players && (
              <button type="button" className="eu-btn" onClick={() => void report.share()} aria-busy={report.busy}>
                <Share2 size={20} aria-hidden="true" />
                {report.failed ? (zh ? "再试一次" : "Try again") : zh ? "发战报" : "Share"}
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
