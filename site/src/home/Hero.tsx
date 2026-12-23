import { BookOpenText, Dices } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fits, menu } from "../games/menu";
import type { GameId, GameMeta } from "../games/registry";
import { takeOff } from "../lib/flight";
import { haptic, homeSfx as sfx } from "../lib/homeAudio";
import { reduced, setLight } from "../lib/motion";
import { toCount } from "../lib/crowd";
import { afterTap, Tick } from "../lib/tick";
import { hostHat } from "../online/table/season";
import { nyeNow } from "../router";
import { useStore } from "../store";
import { Crew } from "./Crew";
import { dishAtFront, dishLeft } from "./places";
import { Table, type TableHandle } from "./Table";
import "./table.css";

// The week of Christmas it snows, a moment after the page is up; without a signal it doesn't, and nothing else changes.
const Snow = lazy(() =>
  new Promise((later) => setTimeout(later, 1200)).then(() => import("../season/Snow")).catch(() => ({ default: () => null })),
);

/**
 * The first thing anyone sees: a table that turns, the game at its front, and one button that starts
 * it. Everything else on the page can wait.
 */
export function Hero({
  board,
  played,
  onStart,
  onOpen,
  onPeople,
}: {
  board: GameMeta[];
  played: GameId[];
  /** start this game now on this phone, with this many seats */
  onStart: (id: GameId, seats: number) => void;
  onOpen: (g: GameMeta) => void;
  onPeople: () => void;
}) {
  const { ui, tr, lang, players, family, setCount } = useStore();
  const zh = lang === "zh";
  const table = useRef<TableHandle>(null);
  // tonight's people; until anyone has been counted, as many as last time (four to begin with), who are only kept once it matters
  const guess = useMemo(() => toCount([], readGroup(), lang), [lang]);
  const people = players.length ? players : guess;
  const count = people.length;
  const games = useMemo(
    () => menu(board, count, played),
    // the order is set when the table is laid: a game just played doesn't move it under the finger
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, family],
  );
  const lucky = games.filter((x) => fits(x, count) && x.ready && !x.speaker && !x.stage).length;
  const [first] = useState(() => Math.max(0, games.findIndex((x) => x.id === dishLeft())));
  const [at, setAt] = useState(first);
  const [still, setStill] = useState(true);
  const g = games[at] ?? games[0];

  const onFront = useCallback(
    (i: number, stopped: boolean) => {
      setAt(i);
      setStill(stopped);
      // the whole room takes the color once it stops: --light repaints every screen part that reads it
      if (!stopped || !games[i]) return;
      setLight(games[i].gel, 0.6);
      dishAtFront(games[i].id);
    },
    [games],
  );
  useEffect(() => {
    if (!games[first]) return;
    setLight(games[first].gel, 0.6);
    dishAtFront(games[first].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [snowing] = useState(() => hostHat(nyeNow()) === "santa" && !reduced());
  const [intro] = useState(firstVisit);
  const [touched, setTouched] = useState(!intro);
  const seat = (n: number) => {
    if (n > count) sfx.pop();
    else sfx.tap();
    haptic(4);
    setCount(n, guess);
    keepGroup(n);
  };
  // on one phone right away, or a game that needs a big screen first: its card says how
  const here = g.ready && !g.speaker && !g.stage;
  const start = () => {
    if (!here) return onOpen(g);
    sfx.settle();
    haptic(12);
    // its dish goes along to the game's own stage (GameToy.tsx)
    takeOff(document.querySelector(".susan-dish[data-front] .susan-toy"));
    // (whoever stands here now is who sits down)
    if (!players.length) setCount(count, guess);
    afterTap(() => onStart(g.id, count));
  };
  const range = g.minPlayers === g.maxPlayers ? `${g.minPlayers}` : `${g.minPlayers}–${g.maxPlayers}`;

  return (
    <section className="hero" aria-label={zh ? "挑一个游戏" : "Pick a game"} style={{ ["--gel" as string]: g.gel }}>
      <div className="hero-light" aria-hidden="true" />
      <Table ref={table} games={games} first={first} lucky={lucky} onFront={onFront} onOpen={onOpen} intro={intro} onTouched={() => setTouched(true)} />
      {snowing && (
        <Suspense fallback={null}>
          <Snow />
        </Suspense>
      )}
      <div className={still ? "pick" : "pick is-turning"}>
        {!touched && <span className="pick-hint">{zh ? "左右滑，转一转" : "Swipe to turn the table"}</span>}
        <h2 className="pick-name" key={g.id} aria-live={still ? "polite" : "off"}>
          {tr(g.name)}
        </h2>
        <p className="pick-line" key={`${g.id}-line`}>
          {tr((family && g.familyBlurb) || g.blurb)}
        </p>
        <p className="pick-meta">
          <span lang={zh ? "en" : "zh-CN"}>{zh ? g.name.en : g.name.zh}</span>
          <span className={fits(g, count) || !here ? undefined : "is-off"}>{ui("playersCount", { n: range })}</span>
          <span>{zh ? `${g.minutes} 分钟` : `${g.minutes} min`}</span>
        </p>
        <div className="pick-go">
          <button type="button" className="pick-side" onClick={() => table.current?.whirl()}>
            <Dices aria-hidden="true" />
            {zh ? "随便转" : "Surprise me"}
            <Tick />
          </button>
          <button type="button" className="pick-start" onClick={start}>
            {here ? (zh ? "开局" : "Play") : zh ? "怎么开局" : "How to start"}
            <Tick />
          </button>
          <button type="button" className="pick-side" onClick={() => onOpen(g)}>
            <BookOpenText aria-hidden="true" />
            {zh ? "怎么玩" : "Rules"}
          </button>
        </div>
      </div>
      <Crew
        people={people}
        onCount={seat}
        onPeople={() => {
          // (whoever stands here now are the ones the table is laid for)
          setCount(count, guess);
          onPeople();
        }}
      />
    </section>
  );
}

const ENTERED = "changle.entered";
function firstVisit() {
  try {
    if (sessionStorage.getItem(ENTERED)) return false;
    sessionStorage.setItem(ENTERED, "1");
    return true;
  } catch {
    return true;
  }
}
const GROUP = "changle.group";
function readGroup() {
  try {
    const n = Number(localStorage.getItem(GROUP));
    return n >= 1 && n <= 15 ? n : 4;
  } catch {
    return 4;
  }
}
function keepGroup(n: number) {
  try {
    localStorage.setItem(GROUP, String(n));
  } catch {
    /* private window: 4 again next time */
  }
}
