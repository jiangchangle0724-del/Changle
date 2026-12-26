import { BookOpenText, Dices } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fits, menu } from "../games/menu";
import type { GameId, GameMeta } from "../games/registry";
import { homeSfx as sfx } from "../lib/homeAudio";
import { reduced, setLight } from "../lib/motion";
import { Tick } from "../lib/tick";
import { hostHat } from "../online/table/season";
import { nyeNow } from "../router";
import { useStore } from "../store";
import { readGroup } from "./group";
import { dishAtFront, dishLeft } from "./places";
import { Table, type TableHandle } from "./Table";
import "./table.css";

// The week of Christmas it snows, a moment after the page is up; without a signal it doesn't, and nothing else changes.
const Snow = lazy(() =>
  new Promise((later) => setTimeout(later, 1200)).then(() => import("../season/Snow")).catch(() => ({ default: () => null })),
);

/**
 * The first thing anyone sees: a table that turns, and the game at its front. The one button that starts it is 开局 in the bar
 * by the thumb (Dock.tsx; Steve, 2026-12-26: how many of us, and the start, belong in there). Where that bar is at the top, a
 * computer or a phone on its side, the same button stands here too, under the game.
 */
export function Hero({
  board,
  played,
  onStart,
  onOpen,
}: {
  board: GameMeta[];
  played: GameId[];
  /** 开局, with this game at the front */
  onStart: (id: GameId) => void;
  onOpen: (g: GameMeta) => void;
}) {
  const { ui, tr, lang, players, family } = useStore();
  const zh = lang === "zh";
  const table = useRef<TableHandle>(null);
  // tonight's people; until anyone has been counted, as many as last time (four to begin with)
  const count = players.length || readGroup();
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
          {tr(g.blurb)}
        </p>
        <p className="pick-meta">
          <span lang={zh ? "en" : "zh-CN"}>{zh ? g.name.en : g.name.zh}</span>
          <span>{ui("playersCount", { n: range })}</span>
          <span>{zh ? `${g.minutes} 分钟` : `${g.minutes} min`}</span>
        </p>
        <div className="pick-go">
          <button type="button" className="pick-side" onClick={() => table.current?.whirl()}>
            <Dices aria-hidden="true" />
            {zh ? "随便转" : "Surprise me"}
            <Tick />
          </button>
          <button type="button" className="pick-start" onClick={() => (sfx.tap(), onStart(g.id))}>
            {zh ? "开局" : "Play"}
            <Tick />
          </button>
          <button type="button" className="pick-side" onClick={() => onOpen(g)}>
            <BookOpenText aria-hidden="true" />
            {zh ? "怎么玩" : "Rules"}
          </button>
        </div>
      </div>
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
