import { memo } from "react";
import type { T } from "../../i18n";
import { isRed, rankOf, sameColor, suitOf } from "../../shared/euchre";
import type { ECard, ESuit } from "../../shared/protocol";
import { courtPic, suitPic } from "./art";

/*
 * The cards' faces. A big rank and suit at the left edge, which is all a fanned hand shows; the court
 * cards are the site's own characters, the aces a glossy suit. Everything is sized from the card's own
 * width (--cw), so one drawing does for the hand, the table and the TV.
 */

export const SUIT_PATH: Record<ESuit, string> = {
  S: "M12 1.5C16.8 7.3 22 9.9 22 14.6a4.7 4.7 0 0 1-8.6 2.6c.3 2.6 1.2 4.4 2.6 5.3H8c1.4-.9 2.3-2.7 2.6-5.3A4.7 4.7 0 0 1 2 14.6C2 9.9 7.2 7.3 12 1.5z",
  H: "M12 21.8C5.2 16.2 1.8 12.5 1.8 8.2A5.5 5.5 0 0 1 12 5.2a5.5 5.5 0 0 1 10.2 3C22.2 12.5 18.8 16.2 12 21.8z",
  D: "M12 1.3Q16 7 20.8 12 16 17 12 22.7 8 17 3.2 12 8 7 12 1.3z",
  C: "M12 1.5a4.8 4.8 0 0 1 4.3 6.9 4.8 4.8 0 1 1-2.8 8.5c.3 2.7 1.2 4.7 2.5 5.6H8c1.3-.9 2.2-2.9 2.5-5.6a4.8 4.8 0 1 1-2.8-8.5A4.8 4.8 0 0 1 12 1.5z",
};

export const SUIT_NAME: Record<ESuit, T> = {
  S: { zh: "黑桃", en: "spades" },
  H: { zh: "红心", en: "hearts" },
  D: { zh: "方块", en: "diamonds" },
  C: { zh: "梅花", en: "clubs" },
};

/** A suit's shape in the text's own size: red suits red, black suits ink (`plain`: the text's colour). */
export function Suit({ suit, plain = false, className = "" }: { suit: ESuit; plain?: boolean; className?: string }) {
  return (
    <svg className={`eu-suit ${plain ? "" : isRed(suit) ? "is-red" : "is-ink"} ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={SUIT_PATH[suit]} />
    </svg>
  );
}

/** How the nine's and the ten's pips stand, row by row. */
const ROWS: Record<string, number[]> = { "9": [3, 3, 3], "10": [3, 4, 3] };

/**
 * A card's face. `trump`: the suit that's trump now. Its cards wear a gold edge; its jack is the
 * biggest card there is (大王) and the other jack of its colour the next (小王), and says which suit it plays as.
 */
export const Face = memo(function Face({ card, trump, zh }: { card: ECard; trump: ESuit | null; zh: boolean }) {
  const s = suitOf(card);
  const r = rankOf(card);
  const right = r === "J" && s === trump;
  const left = r === "J" && !!trump && s === sameColor(trump);
  const court = r === "J" || r === "Q" || r === "K";
  return (
    <span className={`ec-face ${isRed(s) ? "is-red" : "is-ink"} ${s === trump || left ? "is-trump" : ""} ${court ? "is-court" : ""}`}>
      {court ? (
        <img className="ec-court" src={courtPic(r, s)} alt="" draggable={false} />
      ) : r === "A" ? (
        <img className="ec-ace" src={suitPic(s)} alt="" draggable={false} />
      ) : (
        <span className="ec-pips">
          {ROWS[r].map((n, i) => (
            <span key={i}>
              {Array.from({ length: n }, (_, k) => (
                <Suit key={k} suit={s} plain />
              ))}
            </span>
          ))}
        </span>
      )}
      <span className="ec-index">
        <b className={r === "10" ? "is-ten" : undefined}>{r}</b>
        <Suit suit={s} plain />
        {(right || left) && (
          <em className={right ? "is-first" : undefined}>
            {left && <Suit suit={trump!} />}
            {right ? (zh ? "大王" : "1st") : zh ? "小王" : "2nd"}
          </em>
        )}
      </span>
    </span>
  );
});

/** What a card is called, for a screen reader. */
export function cardName(card: ECard, trump: ESuit | null, zh: boolean) {
  const s = suitOf(card);
  const r = rankOf(card);
  const words: Record<string, T> = { J: { zh: "J", en: "jack" }, Q: { zh: "Q", en: "queen" }, K: { zh: "K", en: "king" }, A: { zh: "A", en: "ace" } };
  const rank = words[r] ? words[r][zh ? "zh" : "en"] : r;
  const name = zh ? `${SUIT_NAME[s].zh}${rank}` : `${rank} of ${SUIT_NAME[s].en}`;
  if (r === "J" && s === trump) return zh ? `${name}，大王` : `${name}, the highest trump`;
  if (r === "J" && trump && s === sameColor(trump)) return zh ? `${name}，小王，算${SUIT_NAME[trump].zh}` : `${name}, the second highest trump, counts as ${SUIT_NAME[trump].en}`;
  return s === trump ? (zh ? `${name}，主牌` : `${name}, trump`) : name;
}
