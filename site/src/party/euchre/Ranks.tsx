import { useEffect, useRef, useState, type CSSProperties } from "react";
import { sameColor } from "../../shared/euchre";
import type { ECard, ESuit, EuchreView } from "../../shared/protocol";
import { cardName, Face, Suit } from "./Cards";
import { besideRail, type Layout } from "./space";
import { SuitWord, type Lang } from "./words";

/** The seven trumps from the top: the jack, the other jack of its colour, then A K Q 10 9. */
export const trumpsOf = (t: ESuit): ECard[] => [`J${t}`, `J${sameColor(t)}`, ...["A", "K", "Q", "10", "9"].map((r) => `${r}${t}`)];

/**
 * What's trump, always by my left thumb; a tap shows all seven of them from the biggest down, which are
 * gone and which are mine. It answers the two questions a new player keeps asking: what beats what, and
 * is there anything left that beats this one.
 */
export function Ranks({ v, L, lang }: { v: EuchreView; L: Layout; lang: Lang }) {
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
  const bottom = L.h - L.dock.top + 8;
  // (held sideways, the lower left is where my partner whispers, in as many lines as it takes)
  const at: CSSProperties = L.wide ? { left: 16, top: L.top + 58 } : { left: besideRail(L), bottom };
  return (
    <div className="eu-ranks" ref={box}>
      {open && (
        <div className="eu-ranks-sheet" style={{ left: "50%", width: Math.min(L.w - 24, 420), ...(L.wide ? { top: L.top + 4 } : { bottom: bottom + 60 }) }}>
          <p>{zh ? `${SuitWord(trump, lang)}做主，从大到小` : `${SuitWord(trump, lang)} are trump, highest first`}</p>
          <ul>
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
        </div>
      )}
      <button type="button" className="eu-ranks-open" style={at} aria-expanded={open} aria-label={zh ? `主牌是${SuitWord(trump, lang)}，看从大到小` : `${SuitWord(trump, lang)} are trump: see them in order`} onClick={() => setOpen(!open)}>
        <Suit suit={trump} />
        <small>{zh ? "主" : "trump"}</small>
      </button>
    </div>
  );
}
