// Everyone in the round along the top of the screen, each a 团子 in their own colour with their points
// beside it (names would cover the crowd on a phone; the calls say them, and the big screen has room for
// them). Their faces follow the round: glad for a moment after a tag, dizzy after being spotted, asleep
// while their phone is away; points fly up into whoever they go to. The best so far wears the crown.
import { useEffect, useRef, useState } from "preact/hooks";
import type { EventView, GameView, PlayerView, RoomView } from "../../room/protocol";
import type { DangoMood } from "../dango";
import { freshEvents } from "../fresh";
import { t } from "../i18n";
import { Dango, seatStyle } from "./Dango";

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

/** `players`: part of the line-up (the big screen's two sides), `from` how many stand before them; `names`: with names and pips. */
export function Heads(props: { view: RoomView; game: GameView; names?: boolean; players?: readonly PlayerView[]; from?: number; label?: string }) {
  const { view, game, names } = props;
  const faces = useFaces(game.events);
  const players = props.players ?? lineUp(view);
  const gains = useGains(players);
  const knockout = game.scoreToWin === null ? view.knockout : null;
  const ahead = leader(view.players.filter((player) => player.inRound));
  return (
    <ol class={`heads${names ? " has-names" : ""}${players.length > 5 ? " is-many" : ""}`} aria-label={props.label ?? t("score")}>
      {players.flatMap((player, index) => {
        const mood = faces.get(player.seat) ?? (player.online ? "calm" : "asleep");
        const behind = !!knockout && !knockout.final && !player.through;
        const gain = gains.get(player.seat);
        const head = (
          <li
            key={player.seat}
            class={`head${player.you ? " is-you" : ""}${player.online ? "" : " is-away"}${behind ? " is-behind" : ""}`}
            style={seatStyle(player.seat)}
            aria-label={`${player.you ? t("you") : player.name} ${player.score}`}
          >
            {/* (keyed by the face: each new one lands with a bounce) */}
            <span class="head-face" key={mood}>
              <Dango seat={player.seat} mood={mood} crown={player === ahead} />
            </span>
            {names ? <span class="head-name">{player.name}</span> : player.you && <span class="head-you">{t("you")}</span>}
            {names && game.scoreToWin !== null && (
              <span class="head-pips" aria-hidden="true">
                {Array.from({ length: game.scoreToWin }, (_, pip) => (
                  <i key={pip} class={pip < player.score ? "is-on" : ""} />
                ))}
              </span>
            )}
            <b class="head-score tabular" key={`score-${player.score}`}>
              {player.score}
            </b>
            {gain !== undefined && (
              <i class="head-gain" key={`gain-${player.score}`} aria-hidden="true">
                +{gain}
              </i>
            )}
          </li>
        );
        // (a knockout's cut: a line after the last one going through as it stands)
        const place = index + (props.from ?? 0);
        const cut = !!knockout && !knockout.final && place === knockout.through - 1 && place < lineUp(view).length - 1;
        return cut ? [head, <li key="cut" class="head-cut" role="separator" aria-label={t("koCut")} />] : [head];
      })}
    </ol>
  );
}
