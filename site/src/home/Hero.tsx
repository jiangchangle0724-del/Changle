import { BookOpenText, Dices, Minus, Plus, UsersRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameId, GameMeta } from "../games/registry";
import { takeOff } from "../lib/flight";
import { haptic, homeSfx as sfx } from "../lib/homeAudio";
import { setLight } from "../lib/motion";
import { initialOf, personColor, seatNumber } from "../lib/people";
import { useStore } from "../store";
import { dishAtFront, dishLeft } from "./places";
import { Table, type TableHandle } from "./Table";
import "./table.css";

/** playable on one phone by this many people */
export const fits = (g: GameMeta, n: number) => n >= (g.solo?.min ?? g.minPlayers) && n <= g.maxPlayers;
/** Easy to start, fun at any size: what the table serves first. */
const STARTERS: GameId[] = ["truth", "undercover", "king", "superlatives", "prompts", "draw", "rogue", "postit", "wheel", "dice", "tune", "drama", "punchline", "limbo", "freeze", "euchre", "trip"];

/** Every game on the board, the ones that suit this many people first, what was played last further round. */
export function menu(board: GameMeta[], n: number, played: GameId[]): GameMeta[] {
  const rank = (g: GameMeta) => {
    const i = STARTERS.indexOf(g.id);
    return (i < 0 ? 40 : i) + (played.slice(0, 2).includes(g.id) ? 20 : 0) + (fits(g, n) && !g.speaker && !g.stage ? 0 : 100);
  };
  return [...board].sort((a, b) => rank(a) - rank(b));
}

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
  const { ui, tr, lang, players, family, setQuickSeats, clearPlayers } = useStore();
  const zh = lang === "zh";
  const table = useRef<TableHandle>(null);
  // how many of us: the names on this phone, or a number until there are any
  const [group, setGroup] = useState(readGroup);
  const count = players.length || group;
  // nobody has put a name down (a quick start only counts seats): the number itself can still be changed here
  const named = players.some((p) => !seatNumber(p.name));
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

  const [intro] = useState(firstVisit);
  const [touched, setTouched] = useState(!intro);
  const seats = (n: number) => {
    sfx.tap();
    haptic(4);
    const next = Math.min(15, Math.max(1, n));
    setGroup(next);
    keepGroup(next);
    if (!players.length) return;
    if (next > 1) setQuickSeats(next);
    else clearPlayers();
  };
  // on one phone right away, or a game that needs a big screen first: its card says how
  const here = g.ready && !g.speaker && !g.stage;
  const start = () => {
    if (!here) return onOpen(g);
    sfx.settle();
    haptic(12);
    // its dish goes along to the game's own stage (GameToy.tsx)
    takeOff(document.querySelector(".susan-dish[data-front] .susan-toy"));
    onStart(g.id, count);
  };
  const people = g.minPlayers === g.maxPlayers ? `${g.minPlayers}` : `${g.minPlayers}–${g.maxPlayers}`;

  return (
    <section className="hero" aria-label={zh ? "挑一个游戏" : "Pick a game"} style={{ ["--gel" as string]: g.gel }}>
      <div className="hero-light" aria-hidden="true" />
      <Table ref={table} games={games} first={first} lucky={lucky} onFront={onFront} onOpen={onOpen} intro={intro} onTouched={() => setTouched(true)} />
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
          <span className={fits(g, count) || !here ? undefined : "is-off"}>{ui("playersCount", { n: people })}</span>
          <span>{zh ? `${g.minutes} 分钟` : `${g.minutes} min`}</span>
        </p>
        <div className="pick-go">
          <button type="button" className="pick-side" onClick={() => table.current?.whirl()}>
            <Dices aria-hidden="true" />
            {zh ? "随便转" : "Surprise me"}
          </button>
          <button type="button" className="pick-start" onClick={start}>
            {here ? (zh ? "开局" : "Play") : zh ? "怎么开局" : "How to start"}
          </button>
          <button type="button" className="pick-side" onClick={() => onOpen(g)}>
            <BookOpenText aria-hidden="true" />
            {zh ? "怎么玩" : "Rules"}
          </button>
        </div>
      </div>
      <div className="seats tonight">
        {named ? (
          <button type="button" className="roster" onClick={onPeople}>
            {players.slice(0, 7).map((p, i) => (
              <span key={p.id} className="roster-face" style={{ background: personColor(i) }} aria-hidden="true">
                {initialOf(p.name)}
              </span>
            ))}
            {players.length > 7 && (
              <span className="roster-face roster-more" aria-hidden="true">
                +{players.length - 7}
              </span>
            )}
            <span className="ui-visually-hidden">
              {ui("players")}: {players.map((p) => p.name).join(zh ? "、" : ", ")}.{" "}
            </span>
            <span className="roster-count">{ui("playersCount", { n: players.length })}</span>
          </button>
        ) : (
          <div className="seats-count" role="group" aria-label={zh ? "今晚几个人" : "How many of us"}>
            <button type="button" onClick={() => seats(count - 1)} disabled={count <= 1} aria-label={zh ? "少一个人" : "One fewer"}>
              <Minus size={18} aria-hidden="true" />
            </button>
            <output>{ui("playersCount", { n: count })}</output>
            <button type="button" onClick={() => seats(count + 1)} disabled={count >= 15} aria-label={zh ? "多一个人" : "One more"}>
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        )}
        <button type="button" className="seats-names" onClick={onPeople}>
          <UsersRound aria-hidden="true" />
          {named ? (zh ? "改名单" : "Edit") : zh ? "写上名字" : "Add names"}
        </button>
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
