import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { haptic, sfx } from "../../lib/sfx";
import { isZh, type Owner, type Team } from "../../shared/passphrase/rules";
import { mark, ownerName } from "./say";
import "./board.css";

const pic = (name: string) => `/art/v1/passphrase/${name}.webp`;
/** Who steps out from behind card `i`: a team has three agents, the town two people. */
export const whoIs = (o: Owner, i: number) => pic(o === "killer" ? "killer" : `${o}${o === "civil" ? ((i * 3) % 2) + 1 : ((i * 7) % 3) + 1}`);

/**
 * How wide a word is, in heights of its letters: a Chinese character is as wide as it is tall, a Latin letter is what it is
 * ("Mummy" isn't "Lilly"; Figtree's widths, rounded up). Of two words, each on its line, the longer one.
 */
const wide = (word: string) =>
  isZh(word)
    ? [...word].length
    : Math.max(...word.split(" ").map((w) => [...w].reduce((sum, c) => sum + (/[mw]/i.test(c) ? 0.92 : /[ijlI]/.test(c) ? 0.3 : /[frt]/.test(c) ? 0.42 : /[A-Z]/.test(c) ? 0.72 : 0.6), 0)));

/** What a card sounds like turning over, by who was behind it and whose turn it was. */
export function flipSound(what: Owner, team: Team, streak = 0) {
  sfx.flip();
  if (what === "killer") {
    window.setTimeout(() => sfx.slam(), 260);
    window.setTimeout(() => sfx.sadTrombone(), 1500);
    haptic([60, 50, 120, 60, 200]);
  } else if (what === team) {
    window.setTimeout(() => {
      sfx.correct();
      sfx.pluck(4 + streak, 0.7);
    }, 420);
    haptic([10, 30, 14]);
  } else {
    window.setTimeout(() => sfx.wrong(), 420);
    haptic(40);
  }
}

/**
 * Twenty-five cards, five by five, each word printed both ways up for the people across the table. On somebody's own
 * phone and on the big screen nobody sits across: there (`own`) a word is printed once and has the whole card. With the
 * key (`keyed`) a captain sees who is behind them, and the lights round the edge say which team started.
 */
export function Board({
  words,
  shown,
  up,
  zh,
  own,
  keyed,
  first,
  picked,
  aim,
  flipping,
  fresh,
  over,
  onTap,
  every,
  on,
}: {
  words: string[];
  shown: (Owner | null)[];
  /** which cards were turned in the game (at the end the rest are shown too, a little back) */
  up: boolean[];
  /** the reader's language (each word knows its own) */
  zh: boolean;
  own?: boolean;
  keyed?: Owner[] | null;
  first?: Team;
  picked?: number | null;
  /** the ones a captain has in mind for the clue they are writing */
  aim?: readonly number[];
  flipping?: number | null;
  /** the one just turned over: a silhouette swings round and shows itself */
  fresh?: number | null;
  over?: boolean;
  /** missing: nothing to press */
  onTap?: (i: number) => void;
  /** a card that has been turned over can be pressed too (底牌 on a captain's own phone: tap again, and it wasn't) */
  every?: boolean;
  /** what stands on a card: who points at it */
  on?: (i: number) => ReactNode;
}) {
  return (
    <div className="psp-board side-picture" data-own={own || undefined} data-over={over || undefined} data-keyed={keyed ? first : undefined} role="group" aria-label={keyed ? (zh ? "底牌" : "The key") : zh ? "词卡" : "The cards"}>
      <div className="psp-grid">
        {words.map((word, i) => {
          const what = shown[i];
          const told = what ?? (keyed ? keyed[i] : null);
          const label = [word || (zh ? `第 ${i + 1} 张` : `Card ${i + 1}`), told && ownerName(told, zh), every && what && (zh ? "翻过了" : "turned over")].filter(Boolean).join(zh ? "，" : ", ");
          const lang = isZh(word) ? "zh-CN" : "en";
          const fit = { lang, style: { "--w": wide(word).toFixed(2) } as CSSProperties, "data-two": word.includes(" ") || undefined };
          const face = (
            <span className="psp-face">
              {what ? (
                <img className="psp-who" src={whoIs(what, i)} alt="" width={288} height={288} draggable={false} />
              ) : (
                !own && (
                  <span className="psp-back" {...fit} aria-hidden="true">
                    {word}
                  </span>
                )
              )}
              {told && (
                <span className="psp-mark" aria-hidden="true">
                  {mark(told, zh)}
                </span>
              )}
              {word && (
                <span className="psp-word" {...fit}>
                  {word}
                </span>
              )}
            </span>
          );
          const meant = !!aim?.includes(i);
          const data = { "data-owner": told ?? undefined, "data-up": what ? "" : undefined, "data-back": over && !up[i] ? "" : undefined, "data-fresh": fresh === i ? "" : undefined, "data-picked": picked === i || meant ? "" : undefined, "data-flipping": flipping === i ? "" : undefined };
          return onTap && (every || !what) ? (
            <button key={word || i} type="button" className="psp-card" {...data} aria-pressed={every ? !!what : picked === i || meant} aria-label={label} onClick={() => onTap(i)}>
              {face}
              {on?.(i)}
            </button>
          ) : (
            <div key={word || i} className="psp-card" {...data} role="img" aria-label={label}>
              {face}
              {on?.(i)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The assassin: every light goes out but one. It leaves by itself. */
export function Killer({ zh, onDone }: { zh: boolean; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const t = window.setTimeout(() => done.current(), 3000);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="psp-killer" role="alert">
      <i aria-hidden="true" />
      <img src={pic("killer")} alt="" width={640} height={640} />
      <strong>{zh ? "刺客！" : "The assassin!"}</strong>
    </div>
  );
}

/** Everyone who may be behind a card, here before the first one turns. */
export function useArt() {
  useEffect(() => {
    for (const name of ["red1", "red2", "red3", "blue1", "blue2", "blue3", "civil1", "civil2", "killer"]) new Image().src = pic(name);
  }, []);
}
