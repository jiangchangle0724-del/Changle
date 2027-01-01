import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { reduced } from "../../lib/motion";
import { isZh, type Owner, type Team, type Turn } from "../../shared/passphrase/rules";
import { isEve } from "./eve";
import { Beam, Bubble, Flight, Streak, Title } from "./Scene";
import { mark, ownerName, wide } from "./say";
import type { Show } from "./useShow";
import { art, neighbours, roomOf, whoIs } from "./who";
import "./board.css";
import "./scene.css";

/**
 * A building at night, twenty-five windows, five by five, each with its blind down and a word on the blind. Behind it is
 * whoever lives there: the blind goes up when the window is chosen. On one phone each word is printed both ways up for the
 * people across the table; on somebody's own phone and on the big screen nobody sits across: there (`own`) it is printed
 * once and has the whole blind. With the key (`keyed`) a captain sees through the blinds, and the lights round the edge say
 * which team started.
 */
export function Board({
  words,
  shown,
  up,
  zh,
  own,
  night,
  keyed,
  first,
  turns,
  picked,
  aim,
  flipping,
  over,
  onTap,
  every,
  on,
  show,
}: {
  words: string[];
  shown: (Owner | null)[];
  /** which windows were opened in the game (at the end the rest are open too, a little back) */
  up: boolean[];
  /** the reader's language (each word knows its own) */
  zh: boolean;
  own?: boolean;
  /** 午夜场: the building is a motel */
  night?: boolean;
  keyed?: Owner[] | null;
  first?: Team;
  /** what has been said and found so far: who is at home depends on it */
  turns?: readonly Turn[];
  picked?: number | null;
  /** the ones a captain has in mind for the clue they are writing */
  aim?: readonly number[];
  /** somebody is knocking there: three knocks, and a shadow comes to the blind */
  flipping?: number | null;
  over?: boolean;
  /** missing: nothing to press */
  onTap?: (i: number) => void;
  /** a window that is open can be pressed too (底牌 on a captain's own phone: tap again, and it wasn't) */
  every?: boolean;
  /** what stands on a window: who points at it */
  on?: (i: number) => ReactNode;
  /** what is happening to the building right now (useShow.ts) */
  show?: Show;
}) {
  const home = useMemo(() => neighbours({ words, shown, turns, night }), [words, shown, turns, night]);
  const life = useLife(!keyed && !over && !every, words.flatMap((w, i) => (shown[i] || flipping === i ? [] : [{ i, one: !!own && !w.includes(" ") }])));
  const fresh = show?.fresh ?? null;
  return (
    <div
      className="psp-board side-picture"
      data-own={own || undefined}
      data-over={over || undefined}
      data-night={night || undefined}
      data-dark={show?.dark || undefined}
      data-deal={show?.deal || undefined}
      data-keyed={keyed ? first : undefined}
      role="group"
      aria-label={keyed ? (zh ? "底牌" : "The key") : zh ? "二十五扇窗" : "Twenty-five windows"}
    >
      <div className="psp-grid">
        {words.map((word, i) => {
          const what = shown[i];
          const told = what ?? (keyed ? keyed[i] : null);
          const label = [word || (zh ? `第 ${i + 1} 扇窗` : `Window ${i + 1}`), told && ownerName(told, zh), every && what && (zh ? "开过了" : "opened")].filter(Boolean).join(zh ? "，" : ", ");
          const lang = isZh(word) ? "zh-CN" : "en";
          const fit = { lang, style: { "--w": wide(word).toFixed(2) } as CSSProperties, "data-two": word.includes(" ") || undefined, "data-long": wide(word) > 5.4 || undefined };
          const isFresh = fresh === i;
          const jumped = !!show?.flights.some((f) => f.i === i);
          // (an agent who has been found leaves by parachute: useShow.ts. At the end they are all back for the picture)
          const left = (what === "red" || what === "blue") && !over && !every && !isFresh;
          const face = (
            <>
              <span className="psp-win">
                {what && (
                  <span className="psp-room" style={{ "--room": `url(${roomOf(what, i, night)})` } as CSSProperties}>
                    {!left && <img className="psp-who" src={whoIs(what, i, home.get(i))} alt="" width={288} height={288} draggable={false} />}
                  </span>
                )}
                <span className="psp-blind">
                  {!own && !what && (
                    <span className="psp-back" {...fit} aria-hidden="true">
                      {word}
                    </span>
                  )}
                  {word && (!what || isFresh) && (
                    <span className={what ? "psp-word is-going" : "psp-word"} {...fit} aria-hidden={what ? true : undefined}>
                      {word}
                    </span>
                  )}
                </span>
                {life?.what === "peek" && life.at === i && !what && <i className="psp-eyes" aria-hidden="true" />}
                {flipping === i && <i className="psp-shadow" aria-hidden="true" />}
                {word && what && (
                  <span className="psp-word is-plate" {...fit}>
                    {word}
                  </span>
                )}
              </span>
              {told && (
                <span className="psp-mark" aria-hidden="true">
                  {mark(told, zh)}
                </span>
              )}
            </>
          );
          const meant = !!aim?.includes(i);
          const row = Math.floor(i / 5);
          const data = {
            style: { "--wave": row + (i % 5), "--col": i % 5, "--floor": row } as CSSProperties,
            "data-owner": told ?? undefined,
            "data-up": what ? "" : undefined,
            "data-left": left ? "" : undefined,
            "data-back": over && !up[i] ? "" : undefined,
            "data-fresh": isFresh ? "" : undefined,
            "data-jumped": jumped ? "" : undefined,
            "data-picked": picked === i || meant ? "" : undefined,
            "data-flipping": flipping === i ? "" : undefined,
            "data-walk": life?.what === "walk" && life.at === row && !what ? "" : undefined,
            "data-peek": life?.what === "peek" && life.at === i && !what ? "" : undefined,
            "data-party": life?.what === "party" && life.at === i && !what ? "" : undefined,
            // (no two lamps are the same yellow)
            "data-lamp": (i * 7 + row) % 4,
          };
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
      {show?.beam && <Beam key={show.beam.key} team={show.beam.team} />}
      {show?.flights.map((f) => <Flight key={f.key} i={f.i} team={f.team} />)}
      {show?.bubble && <Bubble key={show.bubble.i} i={show.bubble.i} line={show.bubble.line} zh={zh} />}
      {show?.streak && <Streak key={show.streak.key} n={show.streak.n} i={show.streak.i} team={show.streak.team} zh={zh} />}
      {show?.title && <Title words={words} first={first} night={night} coop={show.title.coop} zh={zh} />}
    </div>
  );
}

type Life = { what: "walk" | "peek" | "party"; at: number } | null;
const LASTS = { walk: 4600, peek: 2800, party: 3800 } as const;
/**
 * A building is never quite still. Now and then somebody walks down a corridor, past all five windows of a floor; or lifts a
 * blind a little and looks out; and the night the year turns two of them dance. Anybody, behind any blind that is shut, and on
 * each screen somebody else: it says nothing about any of them. `shut`: those (`one`: its word is on one line, and stays whole
 * when the blind goes up a little).
 */
function useLife(on: boolean, shut: { i: number; one: boolean }[]): Life {
  const [life, setLife] = useState<Life>(null);
  const now = useRef(shut);
  now.current = shut;
  useEffect(() => {
    if (!on || reduced()) return setLife(null);
    let t = 0;
    const next = () => {
      t = window.setTimeout(
        () => {
          const u = Math.random();
          const what = isEve() && u < 0.34 ? "party" : u < 0.7 ? "peek" : "walk";
          const there = what === "peek" ? now.current.filter((w) => w.one) : now.current;
          const at = what === "walk" ? Math.floor(Math.random() * 5) : there[Math.floor(Math.random() * there.length)]?.i;
          if (at === undefined) return next();
          setLife({ what, at });
          t = window.setTimeout(() => {
            setLife(null);
            next();
          }, LASTS[what]);
        },
        4000 + Math.random() * 6000,
      );
    };
    next();
    return () => window.clearTimeout(t);
  }, [on]);
  return life;
}

/** The assassin: the power is out, and somebody with a lamp. It leaves by itself. */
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
      <img src={art("killer")} alt="" width={640} height={640} />
      <strong>{zh ? "刺客！" : "The assassin!"}</strong>
    </div>
  );
}

const PEOPLE = ["red1", "red2", "red3", "blue1", "blue2", "blue3", "killer", "room6", "chute-red", "chute-blue", "van-red", "van-blue"];
const TOWN = ["mask", "noodle", "gamer", "catlady", "singer", "lifter", "worker", "cook", "sleeper", "nosy", "granny", "planter", "room1", "room2", "room3", "room4", "room5"];
const MOTEL = ["robe", "movie", "hiding", "disco", "charmer", "cop", "grump", "tub", "room7", "room8", "room9"];
/** Everyone who may be behind a window, here before the first blind goes up. */
export function useArt(night?: boolean) {
  useEffect(() => {
    // (a table in its lobby has other things to fetch first)
    const t = window.setTimeout(() => {
      for (const name of [...PEOPLE, ...(night ? MOTEL : TOWN)]) new Image().src = art(name);
    }, 400);
    return () => window.clearTimeout(t);
  }, [night]);
}
