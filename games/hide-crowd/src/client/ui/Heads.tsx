// Everyone in the round along the top of the screen, each a 团子 in their own colour with their points
// beside it (names would cover the crowd on a phone; the calls say them, and the big screen has room for
// them). Their faces follow the round: glad for a moment after a tag, dizzy after being spotted, asleep
// while their phone is away; points fly up into whoever they go to. The best so far wears the crown. A
// whole table (more than eight, 淘汰挑战赛's walk across) stands closer: faces, with how far they've got under them.
import { useEffect, useRef, useState } from "preact/hooks";
import { FIELD } from "../../engine";
import type { EventView, GameView, PlayerView, RoomView } from "../../room/protocol";
import type { DangoMood } from "../dango";
import { freshEvents } from "../fresh";
import { t } from "../i18n";
import { Dango, seatStyle } from "./Dango";
import { Flame } from "./modes";

/** how long a face lasts after what caused it */
const FACE_MS = 1_900;

/** Whose face shows something just now, by colour: a tag's two players, a trickster who drew a punch. */
export function useFaces(events: readonly EventView[]): ReadonlyMap<number, DangoMood> {
  const [faces, setFaces] = useState<ReadonlyMap<number, DangoMood>>(() => new Map());
  const latest = events.length ? events[events.length - 1].id : 0;
  const seen = useRef(latest);
  const timers = useRef(new Set<number>());
  useEffect(() => {
    const now: [number, DangoMood][] = [];
    for (const event of freshEvents(events, seen)) {
      if (event.t === "tag") {
        if (event.whoSeat !== undefined) now.push([event.whoSeat, "happy"]);
        if (event.whomSeat !== undefined) now.push([event.whomSeat, "dizzy"]);
      } else if (event.t === "fooled" && event.whoSeat !== undefined) now.push([event.whoSeat, "sly"]);
      // (the other ways to play: handed on, taken, blown up, seen moving, home)
      else if (event.t === "hot" || event.t === "crown") {
        if (event.whoSeat !== undefined) now.push([event.whoSeat, "happy"]);
        if (event.whomSeat !== undefined) now.push([event.whomSeat, event.t === "hot" ? "shock" : event.who ? "dizzy" : "happy"]);
      } else if (event.t === "boom" && event.whomSeat !== undefined) now.push([event.whomSeat, "dizzy"]);
      else if (event.t === "caught" && event.whoSeat !== undefined) now.push([event.whoSeat, "dizzy"]);
      else if ((event.t === "lap" || event.t === "home") && event.whoSeat !== undefined) now.push([event.whoSeat, "happy"]);
    }
    if (!now.length) return;
    setFaces((before) => new Map([...before, ...now]));
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setFaces((before) => {
        const after = new Map(before);
        for (const [seat, mood] of now) if (after.get(seat) === mood) after.delete(seat);
        return after;
      });
    }, FACE_MS);
    timers.current.add(timer);
  }, [latest]);
  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);
  return faces;
}

/** What just went on each player's score, by colour (+1, or a side quest's +2): it flies up into their chip. */
function useGains(players: readonly PlayerView[]): ReadonlyMap<number, number> {
  const last = useRef<ReadonlyMap<number, number> | null>(null);
  const [gains, setGains] = useState<ReadonlyMap<number, number>>(() => new Map());
  const scores = players.map((player) => `${player.seat}:${player.score}`).sort().join();
  useEffect(() => {
    const before = last.current;
    last.current = new Map(players.map((player) => [player.seat, player.score]));
    if (!before) return;
    setGains(new Map(players.flatMap((player) => (player.score > (before.get(player.seat) ?? player.score) ? [[player.seat, player.score - before.get(player.seat)!] as const] : []))));
  }, [scores]);
  return gains;
}

/** The round's players as the top bar lists them: this phone's own first, or in a knockout in their order as it stands. */
export function lineUp(view: RoomView): PlayerView[] {
  const players = view.players.filter((player) => player.inRound);
  if (view.game?.scoreToWin === null && view.knockout) return [...players].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  return [...players].sort((a, b) => Number(b.you) - Number(a.you));
}

/** The one player ahead of all the others, if there is one. */
export function leader(players: readonly PlayerView[]): PlayerView | null {
  const top = Math.max(0, ...players.map((player) => player.score));
  const best = players.filter((player) => player.score === top);
  return top > 0 && best.length === 1 ? best[0] : null;
}

/** More of them than have room for a chip each. */
const isTable = (players: number) => players > FIELD;

/** `players`: part of the line-up (the big screen's two sides), `from` how many stand before them; `names`: with names and pips. */
export function Heads(props: { view: RoomView; game: GameView; names?: boolean; players?: readonly PlayerView[]; from?: number; label?: string }) {
  const { view, game, names } = props;
  const faces = useFaces(game.events);
  const players = props.players ?? lineUp(view);
  const gains = useGains(players);
  const knockout = game.scoreToWin === null ? view.knockout : null;
  const { mode, hot, crown, beat } = game;
  // (烫手团子: pips only when there's more than one life to lose)
  const lives = hot?.lives ?? 0;
  const all = lineUp(view).length;
  const table = isTable(all);
  const ahead = mode === "classic" ? leader(view.players.filter((player) => player.inRound)) : null;
  return (
    <ol class={`heads${names ? " has-names" : ""}${table ? " is-table" : players.length > 5 ? " is-many" : ""}`} aria-label={props.label ?? t("score")}>
      {players.flatMap((player, index) => {
        const mood = faces.get(player.seat) ?? (player.fallen || !player.online ? "asleep" : "calm");
        // (the dumpling's in their hands, with its fuse burning down round them; the crown's on their head)
        const burning = !!hot?.name && hot.seat === player.seat && game.phase === "playing";
        const wears = !!crown?.name && crown.seat === player.seat;
        const goal = crown?.goalMs ? Math.min(1, ((player.kept ?? 0) * 100) / crown.goalMs) : 0;
        const value = mode === "crown" ? Math.floor((player.kept ?? 0) / 10) : mode === "hot" ? player.lives ?? 0 : mode === "statues" ? player.laps ?? 0 : player.score;
        const behind = !!knockout && !knockout.final && !player.through;
        const gain = gains.get(player.seat);
        const head = (
          <li
            key={player.seat}
            class={`head${player.you ? " is-you" : ""}${player.online ? "" : " is-away"}${behind ? " is-behind" : ""}${burning ? " is-burning" : ""}${wears ? " is-crowned" : ""}${player.fallen ? " is-fallen" : ""}${player.home ? " is-home" : ""}`}
            style={{ ...seatStyle(player.seat), ...(burning ? { "--left": hot!.lastsMs ? Math.min(1, hot!.leftMs / hot!.lastsMs) : 1 } : goal ? { "--left": goal } : {}) }}
            aria-label={`${player.you ? t("you") : player.name} ${mode === "hot" ? (player.fallen ? t("koStampOut") : t("livesLeft", { n: value })) : mode === "crown" ? t("crownSeconds", { n: value }) : mode === "statues" ? t("lapsDone", { n: value }) : value}`}
          >
            {/* (keyed by the face: each new one lands with a bounce) */}
            <span class="head-face" key={mood}>
              {burning && <Flame />}
              <Dango seat={player.seat} mood={mood} crown={player === ahead || wears} />
            </span>
            {names ? <span class="head-name">{player.name}</span> : player.you && <span class="head-you">{t("you")}</span>}
            {names && game.scoreToWin !== null && (
              <span class="head-pips" aria-hidden="true">
                {Array.from({ length: game.scoreToWin }, (_, pip) => (
                  <i key={pip} class={pip < player.score ? "is-on" : ""} />
                ))}
              </span>
            )}
            {mode === "hot" && lives < 2 ? null : mode === "hot" || (mode === "statues" && !player.home) ? (
              <span class={`head-pips is-${mode}`} aria-hidden="true">
                {/* (lives left; times across) */}
                {Array.from({ length: mode === "hot" ? lives : beat?.laps ?? 1 }, (_, pip) => (
                  <i key={pip} class={pip < value ? "is-on" : ""} />
                ))}
              </span>
            ) : mode === "statues" ? (
              <b class="head-score tabular" key={`home-${player.home}`}>
                {player.home}
              </b>
            ) : (
              <b class={`head-score tabular${mode === "crown" ? " is-seconds" : ""}`} key={mode === "crown" ? "kept" : `score-${player.score}`}>
                {value}
              </b>
            )}
            {gain !== undefined && mode === "classic" && (
              <i class="head-gain" key={`gain-${player.score}`} aria-hidden="true">
                +{gain}
              </i>
            )}
          </li>
        );
        // (a knockout's cut: a line after the last one going through as it stands)
        const place = index + (props.from ?? 0);
        // (a whole table on the big screen: the clock stands there, between its two sides)
        const cut = !!knockout && !knockout.final && place === knockout.through - 1 && place < all - 1 && !(table && names);
        return cut ? [head, <li key="cut" class="head-cut" role="separator" aria-label={t("koCut")} />] : [head];
      })}
    </ol>
  );
}
