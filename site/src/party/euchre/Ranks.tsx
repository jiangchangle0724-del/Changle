import { useEffect, useRef, useState, type CSSProperties } from "react";
import { sameColor } from "../../shared/euchre";
import type { ECard, ESuit, EuchreView } from "../../shared/protocol";
import { cardName, Face, Suit } from "./Cards";
import type { Who } from "./Seat";
import { besideRail, scoreAt, type Layout } from "./space";
import { SuitWord, type Lang } from "./words";

/** The seven trumps from the top: the jack, the other jack of its colour, then A K Q 10 9. */
export const trumpsOf = (t: ESuit): ECard[] => [`J${t}`, `J${sameColor(t)}`, ...["A", "K", "Q", "10", "9"].map((r) => `${r}${t}`)];

/**
 * What's trump, always by my left thumb; a tap shows all seven of them from the biggest down, which are
 * gone and which are mine, and under them the last trick. It answers what a new player keeps asking: what
 * beats what, is there anything left that beats this one, and what did everyone just play.
 */
export function Ranks({ v, L, lang, who, us }: { v: EuchreView; L: Layout; lang: Lang; who: (seat: number) => Who; us: 0 | 1 }) {
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trump = v.trump;
  useEffect(() => setOpen(false), [v.handNo, trump]);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  if (!trump) return null;
  const gone = new Set([...(v.seen ?? []), ...v.trick].map((p) => p.card));
  const last = v.lastTrick;
  const name = (seat: number) => (seat === v.mySeat ? (zh ? "你" : "You") : who(seat).name);
  const bottom = L.h - L.dock.top + 8;
  // (held sideways, the lower left is where my partner whispers, in as many lines as it takes: it stands beside our score, or under it)
  const at: CSSProperties = L.wide ? { left: L.side, top: L.top + (scoreAt(L).edge < L.side + 60 ? 96 : 58) } : { left: besideRail(L), bottom };
  return (
    <div className="eu-ranks" ref={box}>
      {open && (
        <div className="eu-ranks-sheet" style={{ left: "50%", width: Math.min(L.w - 24, 420), ...(L.wide ? { top: L.top + 4 } : { bottom: bottom + 60 }) }}>
          <p>{zh ? `${SuitWord(trump, lang)}做主，从大到小` : `${SuitWord(trump, lang)} are trump, highest first`}</p>
          <ul className="eu-ranks-all">
            {trumpsOf(trump).map((c) => {
              const out = gone.has(c) || (v.buried ?? null) === c;
              const mine = v.hand.includes(c);
              return (
                <li key={c} className={`${out ? "is-gone" : ""} ${mine ? "is-mine" : ""}`}>
                  <span className="ec-still" aria-hidden="true">
                    <Face card={c} trump={trump} zh={zh} />
                  </span>
                  <small>
                    <span className="ui-visually-hidden">{cardName(c, null, zh)} </span>
                    {out ? (zh ? "出过了" : "gone") : mine ? (zh ? "你的" : "yours") : " "}
                  </small>
                </li>
              );
            })}
          </ul>
          {last && (
            <div className={`eu-ranks-last ${last.winner % 2 === us ? "is-us" : "is-them"}`}>
              <p>
                {zh ? "上一墩" : "Last trick"}
                <b>{zh ? `${name(last.winner)}拿走` : `${name(last.winner)} took it`}</b>
              </p>
              <ul style={{ gridColumn: `${8 - last.plays.length} / -1`, gridTemplateColumns: `repeat(${last.plays.length}, 1fr)` }}>
                {last.plays.map((p) => (
                  <li key={p.card} className={p.seat === last.winner ? "is-won" : undefined}>
                    <span className="ec-still" aria-hidden="true">
                      <Face card={p.card} trump={trump} zh={zh} />
                    </span>
                    <small>
                      {name(p.seat)}
                      <span className="ui-visually-hidden"> {cardName(p.card, trump, zh)}</span>
                    </small>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <button type="button" className="eu-ranks-open" style={at} aria-expanded={open} aria-label={zh ? `主牌是${SuitWord(trump, lang)}，看从大到小` : `${SuitWord(trump, lang)} are trump: see them in order`} onClick={() => setOpen(!open)}>
        <Suit suit={trump} />
        <small>{zh ? "主" : "trump"}</small>
      </button>
    </div>
  );
}
