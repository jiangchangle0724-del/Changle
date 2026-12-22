// The end of a round on a phone: on one side the winner, still dancing in the middle of the crowd (the
// arena itself, its shot moved over to make room), with who won and whom you spotted over it; on the
// other a card with everyone's tags, how often they were spotted and the title each earned, and the
// host's Play again (the same place) or Pick another arena (back to the lobby, or practice's picker).
// Held upright, the winner's above the card. (The penalty stamp comes first, see Room.tsx.)
//
// It plays in quickly (Steve, 2026-11-25: a quick animated results page): the title pops, the rows
// come in best first and fill their points one by one, the titles stamp on, all in about a second
// and a half. A tap on it shows everything at once; with reduced motion it's all there from the start.
import { useEffect, useState } from "preact/hooks";
import { SCORE_TO_WIN } from "../../engine";
import type { ClientMsg, PlayerView, RoomView, TallyView } from "../../room/protocol";
import { reducedNow } from "../prefs";
import { t } from "../i18n";
import { Icon } from "./chrome";
import { Dango, seatStyle } from "./Dango";
import { awardName, useLotCall } from "./roundFx";
import { PosterSheet } from "./PosterSheet";
import { track } from "../track";
import type { AwardView } from "../../room/protocol";

/** When a row's points start to fill (after the row comes in), and how long each point takes. */
const COUNT_AFTER_MS = 150;
const COUNT_STEP_MS = 90;
/** A row comes in this long after the one above it (the CSS staggers by --i the same way: half of --dur-exit). */
const ROW_STEP_MS = 75;
const ROWS_FROM_MS = 200;

export function resultTitle(view: RoomView): string {
  const result = view.result;
  if (!result) return "";
  // a knockout: this phone's lot (through, out, champion), or on the big screen what the stage did
  const knockout = result.knockout;
  if (knockout) {
    if (knockout.you === "champion") return t("koYouChampion");
    if (knockout.done) return knockout.champion ? t("koChampion", { name: knockout.champion }) : t("koNoChampion");
    if (knockout.you === "through") return t("koYouThrough");
    if (knockout.you === "out") return t("koYouOut");
    return t("koThrough", { n: knockout.through });
  }
  // the last place of a match: the match's winner
  const match = result.match;
  if (match?.done) {
    if (match.youWon) return t("matchYouWin");
    if (match.winner) return t("matchWins", { name: match.winner });
    return view.players.some((player) => (player.total ?? 0) > 0) ? t("matchDraw") : t("noScore");
  }
  if (result.youWon) return t("youWin");
  if (result.winner) return t("wins", { name: result.winner });
  return view.players.some((player) => player.inRound && player.score > 0) ? t("draw") : t("noScore");
}

/** The colours of everyone in the round, as they sit. */
export const inRound = (view: RoomView): number[] => view.players.filter((player) => player.inRound).map((player) => player.seat);

/**
 * The round's players, best first: most tags, then least spotted, then the order they joined in. In
 * a match, the most points so far first, and everyone who has played in it (they may have left).
 */
export function ranked(players: readonly PlayerView[], match = false, knockout = false): PlayerView[] {
  // (a knockout's stage: in the order it ended, ties already decided)
  if (knockout) return players.filter((player) => player.rank !== undefined).sort((a, b) => a.rank! - b.rank!);
  return players
    .map((player, order) => ({ player, order }))
    .filter(({ player }) => player.inRound || (match && (player.total ?? 0) > 0))
    .sort((a, b) => (match ? (b.player.total ?? 0) - (a.player.total ?? 0) : 0) || b.player.score - a.player.score || a.player.tagged - b.player.tagged || a.order - b.order)
    .map(({ player }) => player);
}

/** Above the result: which round this was (in a match, which of its places), or practice's. */
export function resultLabel(view: RoomView, practice = false): string {
  const label = plainLabel(view, practice);
  // (it went to overtime: said beside it)
  return view.result?.overtime ? t("otOver", { label }) : label;
}

function plainLabel(view: RoomView, practice: boolean): string {
  const result = view.result;
  if (!result) return "";
  if (result.knockout) return result.knockout.final ? t("koFinalOver") : t("koStageOver", { i: result.knockout.stage });
  if (result.match) return t("matchPlaceOver", { i: result.match.index, n: result.match.of });
  return t(practice ? "practiceOver" : "roundOver", { n: result.round });
}

/** A number that counts up from nothing, a point at a time, once its row is in (at once when `now`). */
function Count(props: { to: number; delay: number; now: boolean; target: number }) {
  const instant = props.now || reducedNow();
  const [shown, setShown] = useState(instant ? props.to : 0);
  useEffect(() => {
    if (instant) {
      setShown(props.to);
      return;
    }
    let timer = 0;
    const step = (n: number) => {
      setShown(n);
      if (n < props.to) timer = window.setTimeout(() => step(n + 1), COUNT_STEP_MS);
    };
    if (props.to > 0) timer = window.setTimeout(() => step(1), props.delay);
    return () => window.clearTimeout(timer);
  }, [props.to, instant]);
  return (
    <span class="result-count">
      <span class="score-pips" aria-hidden="true">
        {Array.from({ length: Math.max(props.target, props.to) }, (_, pip) => (
          <i key={pip} class={pip < shown ? "is-on" : ""} />
        ))}
      </span>
      {/* (keyed by the number: each new point pops in) */}
      <b key={shown} class="tabular">
        {shown}
      </b>
    </span>
  );
}

/**
 * The titles beside the names: the round's, a match's last place's, or a knockout's once it's won
 * (between its stages, none: who's through is the news).
 */
export function resultAwards(view: RoomView): AwardView[] {
  const result = view.result;
  if (!result) return [];
  if (result.knockout) return result.knockout.done ? result.knockout.awards : [];
  return result.match?.done ? result.match.awards : result.awards ?? [];
}

export function ResultTable(props: { view: RoomView; now?: boolean }) {
  const awards = new Map(resultAwards(props.view).map((award) => [award.seat, award]));
  // (the side quest's title is the place's own; over a whole match, a plain one)
  const quest = props.view.result?.knockout?.done || props.view.result?.match?.done ? null : props.view.game?.arena ?? null;
  const match = props.view.result?.match ?? null;
  const knockout = props.view.result?.knockout ?? null;
  const players = ranked(props.view.players, !!match, !!knockout);
  // (a knockout's stage has no target: as many pips as points)
  const target = props.view.game?.scoreToWin ?? (knockout ? 0 : SCORE_TO_WIN);
  // (a crown for the round's winner, or once a match is over, the match's, or a knockout's champion; none in a draw)
  const crowned = knockout?.done ? knockout.champion : match?.done ? match.winner : props.view.result?.winner ?? null;
  return (
    <table class={`result-table${players.length > 5 ? " is-many" : ""}`}>
      <thead>
        <tr>
          <th scope="col">
            <span class="sr-only">{t("players")}</span>
          </th>
          <th scope="col">{t("tags")}</th>
          <th scope="col">{t("spottedCol")}</th>
          {match && <th scope="col">{t("matchTotal")}</th>}
        </tr>
      </thead>
      <tbody>
        {players.map((player, index) => {
          const first = !!crowned && player.name === crowned;
          // (equal scores share a place; a knockout's places are all decided)
          const place = knockout ? player.rank ?? index + 1 : players.findIndex((other) => (match ? other.total === player.total : other.score === player.score)) + 1;
          // a knockout: through or out, stamped on; the champion's stamp once it's won; a line under the last through
          const stamp = !knockout ? null : knockout.done && first ? "koStampChampion" : player.through && !knockout.final ? "koStampThrough" : "koStampOut";
          const cut = !!knockout && !knockout.final && index === knockout.through - 1 && index < players.length - 1;
          const award = awards.get(player.seat);
          return (
            <tr key={index} class={`${player.you ? "is-you" : ""}${first ? " is-winner" : ""}${cut ? " is-cut" : ""}`} style={{ "--i": index, ...seatStyle(player.seat) }}>
              <th scope="row">
                <span class="result-player">
                  <span class="result-place" aria-hidden="true">
                    {place}
                  </span>
                  <span class="result-face">
                    <Dango seat={player.seat} mood={first ? "happy" : stamp === "koStampOut" ? "dizzy" : "calm"} crown={first} />
                  </span>
                  <span class="result-name">{player.name}</span>
                  {stamp && <span class={`result-stamp ${stamp === "koStampOut" ? "is-out" : "is-through"}`}>{t(stamp)}</span>}
                  {award && (
                    <b class="result-award" title={t(awardName(award.award, quest).why)}>
                      {t(awardName(award.award, quest).title)}
                    </b>
                  )}
                </span>
              </th>
              <td>
                <Count to={player.score} delay={ROWS_FROM_MS + index * ROW_STEP_MS + COUNT_AFTER_MS} now={!!props.now} target={target} />
              </td>
              <td class="tabular">{player.tagged}</td>
              {match && <td class="tabular result-total">{player.total ?? 0}</td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Titles earned by someone who isn't in the table (out of the knockout before its final): a chip each, under it. */
export function MoreTitles(props: { view: RoomView }) {
  const { view } = props;
  const result = view.result;
  if (!result) return null;
  const quest = result.knockout?.done || result.match?.done ? null : view.game?.arena ?? null;
  const shown = new Set(ranked(view.players, !!result.match, !!result.knockout).map((player) => player.seat));
  const list = resultAwards(view).filter((award) => !shown.has(award.seat));
  if (!list.length) return null;
  return (
    <p class="result-titles">
      {list.map((award) => (
        <span key={award.seat} class={award.you ? "is-you" : ""} title={t(awardName(award.award, quest).why)}>
          <Dango seat={award.seat} mood="happy" />
          {award.name}
          <b>{t(awardName(award.award, quest).title)}</b>
        </span>
      ))}
    </p>
  );
}

/** Where the match or the knockout goes next, if it goes on: the place, and for a knockout how many play and how many trick them. */
export function nextUp(view: RoomView): string | null {
  const result = view.result;
  const knockout = result?.knockout;
  if (knockout?.next) return t(knockout.nextTricksters ? "nextTricksters" : "nextPlayers", { place: t(knockout.next), n: knockout.nextPlayers, k: knockout.nextTricksters ?? 0 });
  return result?.match?.next ? t(result.match.next) : null;
}

/** What the next one is called: 下一场, 下一关, 开始决赛 (or once it's all over, another go). */
function nextName(view: RoomView): string {
  const knockout = view.result?.knockout;
  const match = view.result?.match;
  if (knockout) return t(knockout.done ? "koAgain" : knockout.nextPlayers <= 3 ? "koFinalGo" : "koNextGo");
  return t(match ? (match.done ? "matchAgain" : "matchNextGo") : "again");
}

/** The big screen's line on it (a phone has it on the button that starts it). */
export function NextLine(props: { view: RoomView }) {
  const place = nextUp(props.view);
  return place ? <p class="result-next">{t("nextIs", { next: props.view.result?.knockout && props.view.result.knockout.nextPlayers <= 3 ? t("koFinalName") : nextName(props.view), place })}</p> : null;
}

/**
 * A knockout's stage just played: the punches its tricksters (捣蛋鬼) drew, most first (theirs in the
 * light on their own phone).
 */
export function TricksterResult(props: { view: RoomView }) {
  const list = props.view.result?.tricksters ?? [];
  if (!list.length) return null;
  return (
    <p class="result-tricksters">
      <span class="result-tricksters-label">{t("trickResult")}</span>
      {list.map((item) => (
        <span key={item.name} class={`result-trickster${item.you ? " is-you" : ""}`}>
          <Dango seat={item.seat} mood="sly" />
          {item.name}
          <b class="tabular">{item.n}</b>
        </span>
      ))}
    </p>
  );
}

/** A phone's own round in tags: who spotted them and whom they spotted (names, and how often when more than once). */
function Mine(props: { mine: { by: TallyView[]; got: TallyView[] } }) {
  const lines = [
    { label: t("mineBy"), list: props.mine.by, bad: true },
    { label: t("mineGot"), list: props.mine.got, bad: false }
  ].filter((line) => line.list.length > 0);
  if (!lines.length) return null;
  return (
    <dl class="result-mine">
      {lines.map((line) => (
        <div key={line.label} class={line.bad ? "is-by" : "is-got"}>
          <dt>{line.label}</dt>
          <dd>
            {line.list.map((item) => (
              <span key={item.name} class="result-who">
                <Dango seat={item.seat} mood={line.bad ? "fierce" : "dizzy"} />
                {item.name}
                {item.n > 1 && <small class="tabular">{t("times", { n: item.n })}</small>}
              </span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Who won, said big as the camera comes down to them (the blow has landed by then: the CSS waits), until
 * the replay, the penalty or the results take the screen.
 */
export function Victory(props: { view: RoomView; tv?: boolean }) {
  const { view } = props;
  const result = view.result;
  if (!result) return null;
  const star = result.knockout ? (result.knockout.done ? result.knockout.championSeat : null) : result.winnerSeat;
  return (
    <p class={`victory${props.tv ? " is-tv" : ""}`} role="status">
      {star !== null && star !== undefined && <Dango seat={star} mood="happy" crown />}
      <strong>{resultTitle(view)}</strong>
    </p>
  );
}

export function Result(props: { view: RoomView; send: (message: ClientMsg) => void; onTable?: () => void; practice?: boolean }) {
  const { view, send } = props;
  const result = view.result;
  // a tap on the results (not on a button) shows it all at once
  const [now, setNow] = useState(false);
  const [poster, setPoster] = useState(false);
  useEffect(() => {
    setNow(false);
    setPoster(false);
  }, [result?.round]);
  // (a knockout: this phone's lot, said as the results come up)
  useLotCall(view, false);
  if (!result) return null;
  const online = view.players.filter((player) => player.online).length;
  const knockout = result.knockout ?? null;
  const next = nextName(view);
  const place = nextUp(view);
  return (
    <>
    <div
      class={`result-layer${now ? " is-now" : ""}`}
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest("button")) setNow(true);
      }}
    >
      <header class="result-scene">
        <p class="result-round">{resultLabel(view, props.practice)}</p>
        <h2 id="result-title" class="result-title">
          {resultTitle(view)}
        </h2>
        {result.mine && <Mine mine={result.mine} />}
        {/* (out of a knockout, there's still a part to play: this phone is told whose) */}
        {!!knockout?.next && (knockout.nextTricksters ?? 0) > 0 && view.knockout?.out != null && <p class="result-trick-next">{t("koYouTrickNext")}</p>}
        {props.onTable && (
          <button type="button" class="btn btn-ghost result-table-back" onClick={props.onTable}>
            <Icon name="back" size={18} />
            {t("backToTable")}
          </button>
        )}
      </header>
      <section class="result" aria-labelledby="result-title">
        <ResultTable view={view} now={now} />
        <TricksterResult view={view} />
        <MoreTitles view={view} />
        <div class="result-actions">
          {view.you.host ? (
            <>
              <button
                type="button"
                class="btn btn-primary btn-lg"
                disabled={online < 2}
                onClick={() => {
                  track("again", props.practice ? "one" : "net");
                  send({ t: "start" });
                }}
              >
                {next}
                {place && <small>{place}</small>}
              </button>
              <button type="button" class="btn btn-quiet btn-lg" onClick={() => send({ t: "lobby" })}>
                {t("otherArena")}
              </button>
            </>
          ) : (
            <p class="dock-wait" role="status">
              {t("waitNext")}
              {place && <small>{t("nextIs", { next, place })}</small>}
            </p>
          )}
          <button type="button" class="btn btn-quiet btn-lg result-share" aria-label={t("share")} title={t("share")} onClick={() => setPoster(true)}>
            <Icon name="share" size={20} />
          </button>
        </div>
      </section>
    </div>
    <PosterSheet open={poster} onClose={() => setPoster(false)} view={view} practice={props.practice} />
    </>
  );
}
