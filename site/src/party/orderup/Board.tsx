import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { haptic, sfx } from "../../lib/sfx";
import type { Owner, Team } from "../../shared/orderup/rules";
import { mark, ownerName } from "./say";
import "./board.css";

export const OU_ART = "/art/v1/orderup";
const pic = (name: string) => `${OU_ART}/${name}.webp`;

/** What a lid sounds like coming off, by what was under it and whose turn it was. */
export function liftSound(what: Owner, team: Team, streak = 0) {
  sfx.lift();
  if (what === "chili") {
    window.setTimeout(() => sfx.slam(), 260);
    window.setTimeout(() => sfx.sadTrombone(), 900);
    haptic([60, 50, 120, 60, 200]);
  } else if (what === team) {
    window.setTimeout(() => {
      sfx.correct();
      sfx.pluck(4 + streak, 0.7);
    }, 200);
    haptic([10, 30, 14]);
  } else {
    window.setTimeout(() => sfx.wrong(), 200);
    haptic(40);
  }
}

/** Twenty-five dishes, five by five. What isn't known yet has its lid on; a caller (`keyed`) sees whose is under it. */
export function Board({
  words,
  shown,
  up,
  lang,
  zh,
  keyed,
  picked,
  lifting,
  fresh,
  over,
  onTap,
  on,
  className = "",
}: {
  words: string[];
  shown: (Owner | null)[];
  /** which lids came off in the game (at the end the rest are shown too, a little back) */
  up: boolean[];
  /** the words' language */
  lang: "zh" | "en";
  /** the reader's */
  zh: boolean;
  keyed?: Owner[] | null;
  picked?: number | null;
  lifting?: number | null;
  /** the one just lifted: it steams, and its broth runs out over the table */
  fresh?: number | null;
  over?: boolean;
  /** missing: nothing to press */
  onTap?: (i: number) => void;
  /** what stands on a lid: who points at it */
  on?: (i: number) => ReactNode;
  className?: string;
}) {
  return (
    <div className={`ou-board side-picture ${className}`} data-over={over || undefined} data-keyed={keyed ? "" : undefined} role="group" aria-label={zh ? "菜桌" : "The table"}>
      <div className="ou-grid">
        {words.map((word, i) => {
          const what = shown[i];
          const secret = !what && keyed ? keyed[i] : null;
          const told = what ?? secret;
          const label = told ? `${word}${zh ? "，" : ", "}${ownerName(told, zh)}` : word;
          const face = (
            <>
              {fresh === i && what && <i className="ou-flood" data-owner={what} aria-hidden="true" />}
              <span className="ou-plate" aria-hidden="true">
                {what && <img className="ou-food" src={pic(what)} alt="" width={288} height={288} draggable={false} />}
                {(!what || fresh === i) && <img className="ou-lid" src={pic("lid")} alt="" width={288} height={288} draggable={false} />}
                {fresh === i && (
                  <span className="ou-steam">
                    <i />
                    <i />
                    <i />
                  </span>
                )}
              </span>
              {told && (
                <span className="ou-mark" aria-hidden="true">
                  {mark(told, zh)}
                </span>
              )}
              <span className="ou-word" lang={lang === "zh" ? "zh-CN" : "en"} style={{ "--n": Math.max(...word.split(" ").map((w) => w.length)) } as CSSProperties}>
                {word}
              </span>
              {on?.(i)}
            </>
          );
          const data = { "data-owner": told ?? undefined, "data-up": what ? "" : undefined, "data-back": over && !up[i] ? "" : undefined, "data-fresh": fresh === i ? "" : undefined, "data-picked": picked === i ? "" : undefined, "data-lifting": lifting === i ? "" : undefined };
          return onTap && !what ? (
            <button key={word} type="button" className="ou-dish" {...data} aria-pressed={picked === i} aria-label={label} onClick={() => onTap(i)}>
              {face}
            </button>
          ) : (
            <div key={word} className="ou-dish" {...data} role="img" aria-label={label}>
              {face}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The devil pepper: the room goes red and the pot goes over. It leaves by itself. */
export function Devil({ zh, onDone }: { zh: boolean; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const t = window.setTimeout(() => done.current(), 2600);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="ou-devil" role="alert">
      <span className="ou-devil-pot" aria-hidden="true">
        <img src={pic("pot")} alt="" width={720} height={720} />
        <img src={pic("over")} alt="" width={720} height={720} />
      </span>
      <strong>{zh ? "魔鬼椒！" : "The devil pepper!"}</strong>
    </div>
  );
}

/** The pictures a lid hides, here before the first one comes off. */
export function useArt() {
  useEffect(() => {
    for (const name of ["red", "clear", "plain", "chili", "pot", "over"]) new Image().src = pic(name);
  }, []);
}
