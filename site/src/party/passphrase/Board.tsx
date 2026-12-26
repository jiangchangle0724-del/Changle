import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { haptic, sfx } from "../../lib/sfx";
import { isZh, type Owner, type Team } from "../../shared/passphrase/rules";
import { mark, ownerName } from "./say";
import "./board.css";

const pic = (name: string) => `/art/v1/passphrase/${name}.webp`;
/** Who steps out from behind card `i`: a team has three agents, the town two people. */
export const whoIs = (o: Owner, i: number) => pic(o === "killer" ? "killer" : `${o}${o === "civil" ? ((i * 3) % 2) + 1 : ((i * 7) % 3) + 1}`);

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
 * Twenty-five cards, five by five, each word printed both ways up for the people across the table. With the key
 * (`keyed`) a captain sees who is behind them, and the lights round the edge say which team started.
 */
export function Board({
  words,
  shown,
  up,
  zh,
  keyed,
  first,
  picked,
  flipping,
  fresh,
  over,
  onTap,
  on,
  className = "",
}: {
  words: string[];
  shown: (Owner | null)[];
  /** which cards were turned in the game (at the end the rest are shown too, a little back) */
  up: boolean[];
  /** the reader's language (each word knows its own) */
  zh: boolean;
  keyed?: Owner[] | null;
  first?: Team;
  picked?: number | null;
  flipping?: number | null;
  /** the one just turned over: a silhouette swings round and shows itself */
  fresh?: number | null;
  over?: boolean;
  /** missing: nothing to press */
  onTap?: (i: number) => void;
  /** what stands on a card: who points at it */
  on?: (i: number) => ReactNode;
  className?: string;
}) {
  return (
    <div className={`psp-board side-picture ${className}`} data-over={over || undefined} data-keyed={keyed ? first : undefined} role="group" aria-label={keyed ? (zh ? "底牌" : "The key") : zh ? "词卡" : "The cards"}>
      <div className="psp-grid">
        {words.map((word, i) => {
          const what = shown[i];
          const told = what ?? (keyed ? keyed[i] : null);
          const label = told ? `${word}${zh ? "，" : ", "}${ownerName(told, zh)}` : word;
          const lang = isZh(word) ? "zh-CN" : "en";
          const fit = { "--n": Math.max(...word.split(" ").map((w) => [...w].length)) } as CSSProperties;
          const face = (
            <span className="psp-face">
              {what ? (
                <img className="psp-who" src={whoIs(what, i)} alt="" width={288} height={288} draggable={false} />
              ) : (
                <span className="psp-back" lang={lang} style={fit} aria-hidden="true">
                  {word}
                </span>
              )}
              {told && (
                <span className="psp-mark" aria-hidden="true">
                  {mark(told, zh)}
                </span>
              )}
              <span className="psp-word" lang={lang} style={fit}>
                {word}
              </span>
            </span>
          );
          const data = { "data-owner": told ?? undefined, "data-up": what ? "" : undefined, "data-back": over && !up[i] ? "" : undefined, "data-fresh": fresh === i ? "" : undefined, "data-picked": picked === i ? "" : undefined, "data-flipping": flipping === i ? "" : undefined };
          return onTap && !what ? (
            <button key={word} type="button" className="psp-card" {...data} aria-pressed={picked === i} aria-label={label} onClick={() => onTap(i)}>
              {face}
              {on?.(i)}
            </button>
          ) : (
            <div key={word} className="psp-card" {...data} role="img" aria-label={label}>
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
