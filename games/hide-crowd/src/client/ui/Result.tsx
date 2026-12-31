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
import { FIELD, SCORE_TO_WIN, type Mode } from "../../engine";
import type { ClientMsg, PlaceView, PlayerView, RoomView, TallyView } from "../../room/protocol";
import { wallNow } from "../now";
import { reducedNow } from "../prefs";
import { t, type Key } from "../i18n";
import { Icon } from "./chrome";
import { Dango, seatStyle } from "./Dango";
import { levelTitle } from "./Levels";
import { Road } from "./ModeCard";
import { PLAY_NAME } from "./modes";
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
  // (闯关: cleared, or not)
  if (view.level?.end) return levelTitle(view.level);
  // a knockout: this phone's lot (through, out, champion), or on the big screen what the stage did
  const knockout = result.knockout;
  if (knockout?.table) {
    // 淘汰挑战赛, all over: a person's crown, or a computer's (and then the people are all out)
    const [first] = knockout.table;
    if (first?.you) return t("koYouChampion");
    if (first?.bot && !knockout.table.some((place) => !place.bot && place.out === undefined)) return t("gauntletAllOut", { name: first.name });
    return first ? t("koChampion", { name: first.name }) : t("koNoChampion");
  }
  if (knockout) {
    if (knockout.you === "champion") return t("koYouChampion");
    if (knockout.done) return knockout.champion ? t("koChampion", { name: knockout.champion }) : t("koNoChampion");
    if (knockout.you === "through") return t(knockout.nextMode ? "gauntletYouThrough" : "koYouThrough");
    if (knockout.you === "back") return t("gauntletYouBack");
    if (knockout.you === "out") return t("koYouOut");
    return t(knockout.nextMode ? "gauntletThroughN" : "koThrough", { n: knockout.through });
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

/** A title that needs smaller letters on a phone (a Chinese one is as wide as twice its letters). */
export const isLong = (title: string) => [...title].reduce((wide, letter) => wide + (letter > "\u2e7f" ? 2 : 1), 0) > 24;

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
    .filter(({ player }) => player.inRound || (match && (player.trickster !== undefined || (player.total ?? 0) > 0)))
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

/** The number that decided a place, as it's said: seconds with the crown, or how many. */
export const boardValue = (place: PlaceView, mode: Mode): string => (mode === "crown" ? t("crownSeconds", { n: Math.floor(place.n / 10) }) : String(place.n));

/** More than five rows stand closer; a whole table's closer still on the big screen. */
const sizeClass = (rows: number) => `${rows > 5 ? " is-many" : ""}${rows > FIELD ? " is-table" : ""}`;

const BOARD_COLUMN: Record<Mode, Key> = { classic: "colClassic", hot: "colHot", crown: "colCrown", statues: "colStatues" };

/**
 * The results of one of the other ways to play, or of a stage of 淘汰挑战赛: everyone in it, best first, with
 * the number that decided it, through or out stamped on; and once a gauntlet's all over, everyone in that, with
 * the stage each went out in. `back`: the trickster who has the last place that goes on (they weren't in it).
 */
function BoardTable(props: { board: readonly PlaceView[]; mode: Mode; final: boolean; stage: boolean; back?: { name: string; seat: number; n: number; you: boolean } }) {
  const { board, mode, final, stage, back } = props;
  const cut = board.filter((place) => place.through).length;
  return (
    <table class={`result-table is-board${sizeClass(board.length)}`}>
      <thead>
        <tr>
          <th scope="col">
            <span class="sr-only">{t("players")}</span>
          </th>
          <th scope="col">{final ? <span class="sr-only">{t("koStampOut")}</span> : t(BOARD_COLUMN[mode])}</th>
        </tr>
      </thead>
      <tbody>
        {board.flatMap((place, index) => {
          const first = index === 0 && (final || !stage || (cut === 1 && !back));
          // (someone who came back stands below the line, in the place of whoever's bumped above it)
          const swapped = place.swap !== undefined;
          const line = stage && !final && index === cut - 1 && (cut > 1 || !!back);
          const stamp = final ? (first ? "koStampChampion" : null) : !stage ? null : cut === 1 && first ? "koStampChampion" : place.through ? (swapped ? "gauntletBack" : "gauntletThrough") : swapped ? "gauntletBumped" : "koStampOut";
          const row = (
            <tr key={index} class={`${place.you ? "is-you" : ""}${first ? " is-winner" : ""}${line && !back ? " is-cut" : ""}`} style={{ "--i": index, ...seatStyle(place.seat) }}>
              <th scope="row">
                <span class="result-player">
                  <span class="result-place" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span class="result-face">
                    <Dango seat={place.seat} mood={first || stamp === "gauntletBack" ? "happy" : stamp === "koStampOut" ? "dizzy" : stamp === "gauntletBumped" ? "shock" : "calm"} crown={first} />
                  </span>
                  <span class="result-name">{place.name}</span>
                  {place.bot && <small class="result-bot">{t("computer")}</small>}
                  {stamp && <span class={`result-stamp ${stamp === "gauntletBack" ? "is-back" : stamp === "koStampOut" || stamp === "gauntletBumped" ? "is-out" : "is-through"}`}>{t(stamp)}</span>}
                </span>
              </th>
              <td class="tabular">{final ? (place.out ? t("gauntletOutAt", { n: place.out }) : "") : boardValue(place, mode)}</td>
            </tr>
          );
          if (!line || !back) return [row];
          return [
            row,
            <tr key="back" class={`is-back is-cut${back.you ? " is-you" : ""}`} style={{ "--i": index + 1, ...seatStyle(back.seat) }}>
              <th scope="row">
                <span class="result-player">
                  <span class="result-place" aria-hidden="true" />
                  <span class="result-face">
                    <Dango seat={back.seat} mood="happy" />
                  </span>
                  <span class="result-name">{back.name}</span>
                  <span class="result-stamp is-back">{t("gauntletBack")}</span>
                </span>
              </th>
              <td class="tabular">{t("fooledN", { n: back.n })}</td>
            </tr>
          ];
        })}
      </tbody>
    </table>
  );
}

export function ResultTable(props: { view: RoomView; now?: boolean }) {
  const result = props.view.result;
  const table = result?.knockout?.table;
  if (table) return <BoardTable board={table} mode={result!.mode} final stage={false} />;
  if (result?.board) {
    const back = result.tricksters?.find((item) => item.back && !result.board!.some((place) => place.seat === item.seat));
    return <BoardTable board={result.board} mode={result.mode} final={false} stage={!!result.knockout} back={back} />;
  }
  return <TagTable {...props} />;
}

function TagTable(props: { view: RoomView; now?: boolean }) {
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
    <table class={`result-table${sizeClass(players.length)}`}>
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
          // (a match with more people here than a round takes: the ones who tricked this round are in it too, a point for every punch they drew)
          const tricked = match && !player.inRound ? player.trickster : undefined;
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
                    <Dango seat={player.seat} mood={first ? "happy" : stamp === "koStampOut" ? "dizzy" : tricked !== undefined ? "sly" : "calm"} crown={first} />
                  </span>
                  <span class="result-name">{player.name}</span>
                  {tricked !== undefined && <small class="result-bot">{t("trickster")}</small>}
                  {stamp && <span class={`result-stamp ${stamp === "koStampOut" ? "is-out" : "is-through"}`}>{t(stamp)}</span>}
                  {award && (
                    <b class="result-award" title={t(awardName(award.award, quest).why)}>
                      {t(awardName(award.award, quest).title)}
                    </b>
                  )}
                </span>
              </th>
              <td>
                <Count to={tricked ?? player.score} delay={ROWS_FROM_MS + index * ROW_STEP_MS + COUNT_AFTER_MS} now={!!props.now} target={target} />
              </td>
              <td class="tabular">{tricked !== undefined ? "" : player.tagged}</td>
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

/** Where the match or the knockout goes next, if it goes on: the place, and for a knockout how many play and how many trick them (`short`: the place alone, on a button). */
export function nextUp(view: RoomView, short = false): string | null {
  const result = view.result;
  const knockout = result?.knockout;
  if (knockout?.next && (knockout.nextMode || short)) return t(knockout.next);
  if (knockout?.next) return t(knockout.nextTricksters ? "nextTricksters" : "nextPlayers", { place: t(knockout.next), n: knockout.nextPlayers, k: knockout.nextTricksters ?? 0 });
  return result?.match?.next ? t(result.match.next) : null;
}

/** What the next one is called: 下一场, 下一关, 开始决赛 (or once it's all over, another go). */
function nextName(view: RoomView): string {
  const knockout = view.result?.knockout;
  const match = view.result?.match;
  if (knockout?.table) return t("gauntletAgain");
  if (knockout?.nextMode) return t("gauntletNext", { mode: t(PLAY_NAME[knockout.nextMode]) });
  if (knockout) return t(knockout.done ? "koAgain" : knockout.nextPlayers <= 3 ? "koFinalGo" : "koNextGo");
  return t(match ? (match.done ? "matchAgain" : "matchNextGo") : "again");
}

/** The big screen's line on it (a phone has it on the button that starts it). `receivedAt`: when this view was made, by this screen's clock. */
export function NextLine(props: { view: RoomView; receivedAt: number }) {
  const place = nextUp(props.view);
  if (place && props.view.result?.knockout?.nextMode)
    return (
      <div class="result-next is-gauntlet">
        <Road view={props.view} />
        <p>
          <strong>{nextName(props.view)}</strong>
          <small>{place}</small>
        </p>
        <Countdown {...props} />
      </div>
    );
  return place ? <p class="result-next">{t("nextIs", { next: props.view.result?.knockout && props.view.result.knockout.nextPlayers <= 3 ? t("koFinalName") : nextName(props.view), place })}</p> : null;
}

/** More people here than a round takes: on the big screen, whoever plays the next one (the others trick them). */
export function NextTurns(props: { view: RoomView }) {
  const { turns, players } = props.view;
  if (!turns) return null;
  return (
    <p class="result-turns">
      <span class="result-turns-label">{t("turnsRow")}</span>
      {players
        .filter((player) => turns.includes(player.seat) && player.online)
        .map((player) => (
          <span key={player.seat} class="result-turn">
            <Dango seat={player.seat} mood="happy" />
            {player.name}
          </span>
        ))}
    </p>
  );
}

/** 淘汰挑战赛: how long until the next stage starts by itself. */
function Countdown(props: { view: RoomView; receivedAt: number }) {
  const left = props.view.result?.knockout?.nextInMs;
  const [, tick] = useState(0);
  // (no frames come between two stages: this screen counts on by itself, from when it was told, not from when the
  // results came up: the big screen, whose replay and penalty come first, said sixteen seconds with two to go)
  const ends = props.receivedAt + (left ?? 0);
  useEffect(() => {
    if (left === undefined) return;
    const timer = window.setInterval(() => tick((n) => n + 1), 250);
    return () => window.clearInterval(timer);
  }, [left === undefined]);
  if (left === undefined) return null;
  return <span class="result-countdown tabular">{t("gauntletIn", { n: Math.max(0, Math.ceil((ends - wallNow()) / 1_000)) })}</span>;
}

/**
 * The punches a round's tricksters (捣蛋鬼) drew, most first (theirs in the light on their own phone), and
 * whoever comes back into the gauntlet for it. (In a match they're in the table itself: TagTable.)
 */
export function TricksterResult(props: { view: RoomView }) {
  const { result } = props.view;
  const list = result?.match ? [] : result?.tricksters ?? [];
  if (!list.length) return null;
  return (
    <p class="result-tricksters">
      <span class="result-tricksters-label">{t("trickResult")}</span>
      {list.map((item) => (
        <span key={item.seat} class={`result-trickster${item.you ? " is-you" : ""}${item.back ? " is-back" : ""}`}>
          <Dango seat={item.seat} mood={item.back ? "happy" : "sly"} />
          {item.name}
          <b class="tabular">{item.n}</b>
          {item.back && <i>{t("gauntletBack")}</i>}
        </span>
      ))}
    </p>
  );
}

/** A phone's own round in tags: who spotted them and whom they spotted (names, and how often when more than once). */
export function Mine(props: { mine: { by: TallyView[]; got: TallyView[] } }) {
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

/** 淘汰挑战赛: how this phone's player came back (in a computer's place, or for the punches they drew); and all over, where they came. */
function YourPlace(props: { view: RoomView }) {
  const { result } = props.view;
  if (result?.knockout?.you === "back") {
    const place = result.board?.find((item) => item.you);
    const drew = result.tricksters?.find((item) => item.you && item.back)?.n;
    if (drew !== undefined) return <p class="result-yours">{t("gauntletWildWhy", { n: drew })}</p>;
    if (place?.swap) return <p class="result-yours">{t("gauntletBackWhy", { name: place.swap })}</p>;
  }
  const mine = result?.knockout?.table?.find((place) => place.you);
  if (!mine || mine.n === 1) return null;
  return <p class="result-yours">{t("gauntletPlaceYou", { n: mine.n })}</p>;
}

export function Result(props: { view: RoomView; receivedAt: number; send: (message: ClientMsg) => void; onTable?: () => void; practice?: boolean }) {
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
  const you = view.players.find((player) => player.you);
  const knockout = result.knockout ?? null;
  const title = resultTitle(view);
  const next = nextName(view);
  const place = nextUp(view, true);
  // (a gauntlet goes on by itself: under what's next, how long until then, and where)
  const under = place && knockout?.nextMode ? (
    <small>
      <Countdown view={view} receivedAt={props.receivedAt} /> · {place}
    </small>
  ) : null;
  const gauntlet = !!knockout?.nextMode || !!knockout?.table;
  // (混战 takes two people; anything else fills up with computers)
  const enough = online >= (view.settings.play === "classic" && !props.practice ? 2 : 1);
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
        <h2 id="result-title" class={`result-title${isLong(title) ? " is-long" : ""}`}>
          {title}
        </h2>
        {knockout?.nextMode && <Road view={view} />}
        <YourPlace view={view} />
        {result.mine && <Mine mine={result.mine} />}
        {/* (out of a knockout, there's still a part to play: this phone is told whose) */}
        {!!knockout?.next && (knockout.nextTricksters ?? 0) > 0 && view.knockout?.out != null && <p class="result-trick-next">{t(knockout.nextWild ? "koYouTrickWild" : "koYouTrickNext")}</p>}
        {/* (more people here than a round takes: whether this phone plays the next one) */}
        {view.turns && you && !props.practice && <p class={`result-trick-next${view.turns.includes(you.seat) ? " is-up" : ""}`}>{t(view.turns.includes(you.seat) ? "turnYou" : "turnTrick")}</p>}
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
                disabled={!enough}
                onClick={() => {
                  // (another go once it's all over: a gauntlet's or a match's next stage is still the same one)
                  if (!place) track("again", props.practice ? "one" : "net");
                  send({ t: "start" });
                }}
              >
                {next}
                {under ?? (place && <small>{place}</small>)}
              </button>
              <button type="button" class="btn btn-quiet btn-lg" onClick={() => send({ t: "lobby" })}>
                {t(gauntlet || result.mode !== "classic" || props.practice ? "changePlay" : "otherArena")}
              </button>
            </>
          ) : (
            <p class="dock-wait" role="status">
              {knockout?.nextMode ? next : t("waitNext")}
              {under ?? (place && <small>{t("nextIs", { next, place })}</small>)}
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
