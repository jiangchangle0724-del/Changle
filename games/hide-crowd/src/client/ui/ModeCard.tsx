// A round of one of the other ways to play, or a stage of 淘汰挑战赛, opens on a card: what it is in a
// breath, with a little film of it, before the camera comes down and the count begins (engine CARD_MS). And
// the pictures to choose what to play from, for the lobby, practice and the big screen.
import { useEffect } from "preact/hooks";
import { CARD_MS, FIELD, READY_MS, fieldFor, type Mode } from "../../engine";
import type { ClientMsg, GameView, Play, RoomView } from "../../room/protocol";
import { art } from "../base";
import { other, t, type Key } from "../i18n";
import { wallNow } from "../now";
import { sfx } from "../sound";
import { Icon } from "./chrome";
import { LevelCardText } from "./Levels";
import { MODE_HOW, PLAY_ICON, PLAY_LINE, PLAY_MINUTES, PLAY_NAME } from "./modes";

export const PLAYS: readonly Play[] = ["gauntlet", "classic", "hot", "crown", "statues"];

/** a film's drawing (tools/studio/frames.ts), and how many of them each has */
const WIDE = 440;
const TALL = 264;
const SHOTS: Record<Mode, { file: string; shots: number }> = {
  classic: { file: "how-punch.webp", shots: 8 },
  hot: { file: "how-hot.webp", shots: 8 },
  crown: { file: "how-crown.webp", shots: 8 },
  statues: { file: "how-statues.webp", shots: 8 }
};

/** One of the ways to play, acted out by the crowd's own people. `walk`: a 混战 that's about not being noticed, so they only walk. */
export function ModeFilm(props: { mode: Mode; walk?: boolean; eager?: boolean }) {
  const { file, shots } = props.walk ? { file: "how-walk.webp", shots: 8 } : SHOTS[props.mode];
  return (
    <span class={`film is-${props.walk ? "walk" : props.mode}`} style={{ "--shots": shots }}>
      <img src={art(file)} alt="" width={WIDE * shots} height={TALL} loading={props.eager ? "eager" : "lazy"} decoding="async" draggable={false} />
    </span>
  );
}

/** The card is up while there's more to go than the count itself takes. */
export const cardUp = (game: GameView, receivedAt: number) => game.phase === "playing" && game.readyMs - Math.max(0, wallNow() - receivedAt) > READY_MS;

/** How the round (or the stage) is won, in a line. */
function goal(view: RoomView, game: GameView): string {
  const stage = view.knockout?.modes ? view.knockout : null;
  if (stage) {
    const n = stage.path[stage.stage - 1] ?? 2;
    return stage.final ? t("cardFinal", { n }) : t("cardThrough", { n, k: stage.through });
  }
  if (game.mode === "hot") return t("cardLast");
  if (game.mode === "crown") return t("cardCrownGoal", { n: (game.crown?.goalMs ?? 0) / 1_000 });
  if (game.mode === "statues") return `${t("cardLaps", { n: game.beat?.laps ?? 1 })} · ${t("cardFirst")}`;
  return "";
}

export function ModeCard(props: { view: RoomView; game: GameView; receivedAt: number; tv?: boolean }) {
  const { view, game } = props;
  const left = game.readyMs - Math.max(0, wallNow() - props.receivedAt) - READY_MS;
  const up = game.phase === "playing" && left > 0;
  useEffect(() => {
    if (up) sfx.card();
  }, [up]);
  if (!up) return null;
  const stage = view.knockout?.modes ? view.knockout : null;
  return (
    <div class={`mode-card is-${game.mode}${left < 260 ? " is-going" : ""}${props.tv ? " is-tv" : ""}`} role="status" key={view.round}>
      <ModeFilm mode={game.mode} eager />
      {/* (闯关: which level, and what it asks; the last one's a gauntlet, whose stages say what they are) */}
      {view.level && !stage ? (
      <div class="mode-card-text is-level">
        <LevelCardText level={view.level} mode={game.mode} />
      </div>
      ) : (
      <div class="mode-card-text">
        <p class="mode-card-stage">
          {stage ? (
            <>
              <b>{t(stage.final ? "koFinalName" : "cardStage", { i: stage.stage })}</b>
              <Road view={view} />
            </>
          ) : (
            <b>{t(game.arena)}</b>
          )}
        </p>
        <h2>
          <span>{t(PLAY_NAME[game.mode])}</span>
          <small aria-hidden="true">{other(PLAY_NAME[game.mode])}</small>
        </h2>
        <p class="mode-card-how">{t(MODE_HOW[game.mode])}</p>
        <p class="mode-card-foot">
          <b class="mode-card-goal">{goal(view, game)}</b>
          <CardNote view={view} />
        </p>
      </div>
      )}
      <i class="mode-card-left" style={{ animationDuration: `${CARD_MS}ms` }} aria-hidden="true" />
    </div>
  );
}

/**
 * Beside it, what's this phone's own: that it's a trickster (and can come back), or its one comeback, still to be
 * had or gone; or for whoever's still in, and on the big screen, that a trickster may take a place.
 */
function CardNote(props: { view: RoomView }) {
  const { knockout, players } = props.view;
  const stage = knockout?.modes ? knockout : null;
  const note = (key: Key, extra = "") => <span class={`mode-card-spare${extra}`}>{t(key)}</span>;
  if (players.find((player) => player.you)?.trickster !== undefined) return note(stage?.wild ? "cardTrick" : "cardTrickPlain", " is-trick");
  if (stage?.spare !== undefined) return note(stage.spare ? "gauntletSpare" : "gauntletSpent", stage.spare ? "" : " is-spent");
  return stage?.wild && players.some((player) => player.trickster !== undefined) ? note("cardWild", " is-trick") : null;
}

/** 淘汰挑战赛's road: a mark for each stage, how it's played, the one that's on lit. */
export function Road(props: { view: RoomView }) {
  const knockout = props.view.knockout;
  if (!knockout?.modes) return null;
  const at = knockout.stage - 1;
  // (between two stages, the one just played is behind you)
  const over = props.view.phase === "over";
  return (
    <span class="road" aria-hidden="true">
      {knockout.modes.map((mode, index) => (
        <span key={index} class={`road-stop${index < at || (index === at && over) ? " is-done" : index === at || (over && index === at + 1) ? " is-on" : ""}`}>
          <Icon name={PLAY_ICON[mode]} size={16} />
        </span>
      ))}
    </span>
  );
}

/** How many people are here (computers aside). */
export const peopleHere = (view: RoomView) => view.players.filter((player) => player.online && !player.bot).length;

/** What's picked, in a line; and with more people here than a round of it takes, how they all get to play. */
export function playLines(view: RoomView): string[] {
  const { play } = view.settings;
  const n = peopleHere(view);
  if (n <= FIELD) return [t(PLAY_LINE[play])];
  if (play === "gauntlet") return [t("playGauntletTable", { n })];
  const k = n - fieldFor(play);
  return k > 0 ? [t(PLAY_LINE[play]), t(k === 1 ? "playTurnsOne" : "playTurns", { n, k })] : [t(PLAY_LINE[play])];
}

/**
 * What to play: 淘汰挑战赛 first, then each way by itself. In the lobby the host picks (everyone sees which);
 * in practice a tap picks it, and the places come next.
 */
export function PlayPick(props: { view: RoomView; send?: (message: ClientMsg) => void; big?: boolean }) {
  const { view, send } = props;
  const picked = view.settings.play;
  return (
    <section class={`play-pick${props.big ? " is-big" : ""}`} aria-label={t("pickPlay")}>
      {!props.big && <h2 class="section-title">{t("pickPlay")}</h2>}
      <div class="play-options" role={send ? "radiogroup" : undefined} aria-label={send ? t("pickPlay") : undefined}>
        {PLAYS.map((play) => {
          const mine = play === picked;
          const body = (
            <>
              <span class="play-mark">
                <Icon name={PLAY_ICON[play]} size={props.big ? 40 : 24} />
              </span>
              <span class="play-text">
                <strong>{t(PLAY_NAME[play])}</strong>
                <small>{t("playMinutes", { n: PLAY_MINUTES[play] })}</small>
              </span>
            </>
          );
          return send ? (
            <button type="button" key={play} role="radio" aria-checked={mine} class={`play-option is-${play}${mine ? " is-mine" : ""}`} onClick={() => mine || send({ t: "play", play })}>
              {body}
            </button>
          ) : (
            <div key={play} class={`play-option is-${play}${mine ? " is-mine" : ""}`}>
              {body}
            </div>
          );
        })}
      </div>
      {playLines(view).map((line, index) => (
        <p key={index} class={`play-line${index ? " is-turns" : ""}`}>
          {line}
        </p>
      ))}
    </section>
  );
}
