// The big screen (a TV, a computer, or a phone mirrored to a TV): the whole crowd, large, and over it
// as little as will do: the players' 团子 either side of the clock along the top, the crowd's moment
// along the bottom. It never marks who is a player: it is sent no such thing (src/room/room.ts). Laid
// out on a 1920 x 1080 stage that scales to the screen; the arena itself is drawn at the screen's own
// size underneath. Its lobby is an invitation: the code to scan, the eight places, and the game being
// played behind it.
import qrcode from "qrcode-generator";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { MATCH_MS, READY_MS, SCORE_TO_WIN } from "../../engine";
import type { EventView, GameView, RoomView } from "../../room/protocol";
import { BASE, joinUrl, onChangle } from "../base";
import { currentLang, other, t } from "../i18n";
import { Arena, preloadArena } from "./Arena";
import { ArenaFallback } from "./ArenaFallback";
import { ArenaVote } from "./Lobby";
import { Icon } from "./chrome";
import { Dango } from "./Dango";
import { Frames } from "./Frames";
import { Heads, lineUp } from "./Heads";
import { QUESTS } from "./quest";
import { PenaltyStamp } from "./Penalty";
import { clockText, roundLine, useClock } from "./Play";
import { Ready, useReady } from "./Ready";
import { inRound, NextLine, ResultTable, resultLabel, resultTitle, TricksterResult } from "./Result";
import { Seats } from "./Seats";
import {
  arenaEvents,
  Awards,
  CalloutBanner,
  DrillCall,
  INTRO_WINDOW_MS,
  LotCall,
  MomentBanner,
  OvertimeBanner,
  FooledBanner,
  named,
  useCallout,
  useDrill,
  useFinalCall,
  useFooledCall,
  useOvertimeCall,
  useRoundSounds
} from "./roundFx";
import { freshEvents } from "../fresh";
import { useLanded } from "./useLanded";
import { REPLAY_PACE, useHighlight, useReplay, type Clip, type Playing } from "./replay";
import { openDemo } from "../practice";
import { reducedNow } from "../prefs";
import { installAudioUnlock, say, sfx, soundOn, unlockAudio } from "../sound";
import type { NetStats } from "./Room";

const STAGE_W = 1920;
const STAGE_H = 1080;

/** The 1920 x 1080 stage, scaled to fit the screen and centred. */
function Stage({ children, class: extra = "" }: { children: ComponentChildren; class?: string }) {
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const fit = () => setK(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <div class={`tv-stage ${extra}`} style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${k})` }}>
      {children}
    </div>
  );
}

export function Qr({ text }: { text: string }) {
  const path = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    let d = "";
    for (let row = 0; row < count; row++) for (let col = 0; col < count; col++) if (qr.isDark(row, col)) d += `M${col + 2} ${row + 2}h1v1h-1z`;
    return { d, size: count + 4 };
  }, [text]);
  return (
    <svg class="qr" viewBox={`0 0 ${path.size} ${path.size}`} role="img" aria-label={text} shape-rendering="crispEdges">
      <rect width={path.size} height={path.size} class="qr-paper" />
      <path d={path.d} class="qr-ink" />
    </svg>
  );
}

function TvBrand() {
  return (
    <div class="tv-brand">
      <span class="tv-brand-name">{t("title")}</span>
      <span class="tv-brand-sub">{other("title")}</span>
    </div>
  );
}

/** A big screen only plays sound after a click (or a key) on it: say so, until it can. */
function TvSoundHint() {
  const [heard, setHeard] = useState(false);
  useEffect(() => {
    installAudioUnlock();
    const done = () => setHeard(true);
    for (const name of ["pointerdown", "keydown"]) document.addEventListener(name, done, { once: true });
    return () => {
      for (const name of ["pointerdown", "keydown"]) document.removeEventListener(name, done);
    };
  }, []);
  if (heard || !soundOn()) return null;
  return (
    <button type="button" class="tv-sound" onClick={unlockAudio}>
      <Icon name="sound" size={30} />
      {t("tvSound")}
    </button>
  );
}

/**
 * While the big screen waits for players, four computer players play behind the lobby (practice.ts,
 * run in the page; silent, dimmed), round after round round the places (none with reduced motion).
 */
function useDemo(): { view: RoomView; receivedAt: number } | null {
  const [demo, setDemo] = useState<{ view: RoomView; receivedAt: number } | null>(null);
  useEffect(() => {
    if (reducedNow()) return;
    return openDemo(currentLang(), (next) => setDemo({ view: next, receivedAt: Date.now() }));
  }, []);
  return demo;
}

/** The demo's crowd, behind the lobby; and which of the steps it is showing, lit for a moment. */
function DemoBackdrop(props: { demo: { view: RoomView; receivedAt: number } }) {
  const game = props.demo.view.game;
  if (!game) return null;
  const shown = arenaEvents(game);
  const arenaProps = {
    avatars: game.avatars,
    arena: game.arena,
    drift: game.drift,
    maxSpeed: 0,
    receivedAt: props.demo.receivedAt,
    impactId: shown.impactId,
    impactType: shown.impactType,
    flash: shown.flash,
    moment: game.moment,
    glance: null,
    lights: game.lights ?? null,
    intro: false,
    bigScreen: true
  } as const;
  return (
    <div class="tv-arena is-demo" aria-hidden="true">
      <Arena {...arenaProps} label="" youLabel="" fallback={<ArenaFallback {...arenaProps} />} />
    </div>
  );
}

/** What the round is played to, and what whoever's spotted most takes. */
function goalLine(view: RoomView): string {
  const { settings } = view;
  const knockout = settings.match && view.players.filter((player) => player.online).length >= 4;
  return t(knockout ? "tvGoalKnockout" : !settings.penalties ? "tvGoalOff" : settings.custom ? "tvGoalCustom" : "tvGoal", { n: SCORE_TO_WIN, m: MATCH_MS / 60_000 });
}

function TvLobby({ view, table }: { view: RoomView; table: string | null }) {
  useEffect(() => {
    if (!location.search.includes("flat=1")) void preloadArena().catch(() => undefined);
  }, []);
  const demo = useDemo();
  const link = joinUrl(view.code, table);
  const host = onChangle() ? "changle.ca" : location.host;
  return (
    <>
      {demo && <DemoBackdrop demo={demo} />}
      <Stage class="tv-lobby">
        <header class="tv-lobby-head">
          <h1 class="tv-title">
            <span>{t("title")}</span>
            <span>{other("title")}</span>
          </h1>
          <Frames tv />
          <p class="tv-goal">{goalLine(view)}</p>
        </header>
        <aside class="tv-join">
          <Qr text={link} />
          <strong>{t("scanToJoin")}</strong>
          <span>{t(table ? "orEnter" : "orRoom", { host })}</span>
          <b class="code tv-code">{table ?? view.code}</b>
        </aside>
        <div class="tv-lobby-foot">
          <Seats view={view} />
          <ArenaVote view={view} big />
          <p class="tv-wait" role="status">
            {view.players.length ? t("waitHost") : t("joinPhones")}
            <TvSoundHint />
          </p>
        </div>
      </Stage>
    </>
  );
}

/** Someone at the night market just tasted all four: say so on the big screen for a moment (not who). */
function useFeast(events: EventView[]): number | null {
  const [shown, setShown] = useState<number | null>(null);
  const seen = useRef(events.length ? events[events.length - 1].id : 0);
  const timer = useRef(0);
  // (every frame brings a new list: look again only when something new has happened, and leave the
  // line's own timer to run, or it would never go)
  const latest = events.length ? events[events.length - 1].id : 0;
  useEffect(() => {
    const fresh = freshEvents(events, seen);
    if (!fresh.length) return;
    const feast = fresh.find((event) => event.t === "feast");
    if (!feast) return;
    setShown(feast.id);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown((now) => (now === feast.id ? null : now)), 2_800);
  }, [latest]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return shown;
}

/** The replay's blow lands again: the call said again (or the sad trombone, for a punch a trickster drew). */
function replayHit(clip: Clip): void {
  if (clip.fooled) sfx.fooled();
  else if (!clip.call || !say(clip.call)) sfx.bonk();
  sfx.thud(0.34);
}

/**
 * The replay on the big screen: bars top and bottom, 精彩回放 with a red light, and once the blow has
 * landed again, what it was (三连杀, 被骗了！) and whose.
 */
function ReplayOverlay(props: { playing: Playing | null }) {
  const playing = props.playing;
  useEffect(() => {
    if (playing) sfx.replay();
  }, [!!playing]);
  if (!playing) return null;
  const clip = playing.clip;
  return (
    <div class="replay" role="status" aria-label={t("replay")}>
      {/* (a flash as the tape cuts in: the crowd goes back to where it was) */}
      <div class="replay-flash" />
      <div class="replay-bar is-top" />
      <div class="replay-bar is-bottom" />
      <p class="replay-tag">
        <span class="replay-dot" aria-hidden="true" />
        {t("replay")}
        <small>{other("replay")}</small>
      </p>
      {/* (the call again, along the foot of the picture: the blow itself stays in sight) */}
      {playing.hit > 0 &&
        (clip.fooled ? (
          <FooledBanner shown={{ id: 1, who: clip.who ?? "", seat: clip.whoSeat }} tv />
        ) : (
          clip.call && <CalloutBanner callout={{ call: clip.call, who: clip.who ?? undefined, whoSeat: clip.whoSeat, whom: clip.whom ?? undefined, whomSeat: clip.whomSeat, you: false, id: 1 }} tv />
        ))}
    </div>
  );
}

/** The two a replay is about, over their bodies: whoever threw it, and whoever it hit (a trickster drew it: them). */
function replayNames({ clip, hit }: Playing) {
  const { focus } = clip;
  if (clip.fooled) return clip.who ? [{ body: focus.hit, name: clip.who, seat: clip.whoSeat, mood: "sly" as const }] : [];
  return [
    ...(clip.who ? [{ body: focus.by, name: clip.who, seat: clip.whoSeat, mood: hit ? ("happy" as const) : ("fierce" as const) }] : []),
    ...(clip.whom ? [{ body: focus.hit, name: clip.whom, seat: clip.whomSeat, mood: hit ? ("dizzy" as const) : ("calm" as const) }] : [])
  ];
}

/**
 * Along the top: the clock in the middle, what the round's played to under it, and the players either
 * side of it with their points. In a knockout they stand in their order, left to right, the cut a line.
 */
function TvBar(props: { view: RoomView; game: GameView; seconds: number }) {
  const { view, game, seconds } = props;
  const players = lineUp(view);
  const half = Math.ceil(players.length / 2);
  return (
    <header class="tv-bar">
      <div class="tv-bar-side is-left">
        <Heads view={view} game={game} names players={players.slice(0, half)} />
      </div>
      <div
        class={`tv-clock tabular${game.overtime ? " is-overtime" : seconds <= 10 && game.phase === "playing" ? " is-last" : ""}`}
        role="timer"
        aria-label={game.overtime ? t("otLabel") : t("secondsLeft", { n: seconds })}
      >
        <b>{game.overtime ? t("otClock") : clockText(game.phase === "playing" ? seconds : 0)}</b>
        <span>{roundLine(view, game)}</span>
      </div>
      <div class="tv-bar-side is-right">
        <Heads view={view} game={game} names players={players.slice(half)} from={half} />
      </div>
    </header>
  );
}

/** While a knockout's stage is on: its tricksters (捣蛋鬼), out of it and playing tricks, and the punches each has drawn. */
function TricksterRow(props: { view: RoomView; game: GameView }) {
  const list = props.view.players.filter((player) => player.trickster !== undefined);
  if (!list.length || props.game.phase !== "playing") return null;
  return (
    <p class="trick-row" aria-label={t("trickRow")}>
      <span class="trick-row-label">{t("trickRow")}</span>
      {list.map((player) => (
        <span key={player.seat} class="trick-row-who">
          <Dango seat={player.seat} mood="sly" />
          {player.name}
          <b class="tabular">{player.trickster}</b>
        </span>
      ))}
    </p>
  );
}

function TvRound({ generation, view, receivedAt, net }: { generation: number; view: RoomView; receivedAt: number; net?: NetStats }) {
  const game = view.game!;
  const remaining = useClock(game, receivedAt);
  const seconds = Math.ceil(remaining / 1_000);
  useRoundSounds(game, seconds, { screen: true, music: true, final: !!view.knockout?.final });
  const shown = arenaEvents(game);
  const feasted = useFeast(game.events);
  const drill = useDrill(game, receivedAt);
  useFinalCall(view, true);
  const overtime = useOvertimeCall(view.round, game, !!view.knockout?.final, true);
  const fooled = useFooledCall(view.round, game.events, { screen: true, screens: view.screens });
  const intro = game.phase === "playing" && (game.readyMs > READY_MS - INTRO_WINDOW_MS || (game.readyMs <= 0 && game.remainingMs > MATCH_MS - INTRO_WINDOW_MS / 2));
  const ready = useReady(game, receivedAt);
  // (the last blow lands, in slow motion, then the round's best moment plays again, before the penalty
  // and the results take the screen)
  const landed = useLanded(game.phase === "over", view.result?.round ?? 0, !!view.result?.winner);
  const clip = useHighlight(game, receivedAt, view.round);
  const replay = useReplay(clip, game.phase === "over" && landed, view.round, replayHit);
  const playing = replay.playing;
  const callout = useCallout(game.events, { screen: true, screens: view.screens }, view.round, generation, !!playing || (game.phase === "over" && landed));
  const over = game.phase === "over" && view.result && landed && replay.done;
  // the penalty takes the screen first, then the results
  const [stampDone, setStampDone] = useState(false);
  const round = view.result?.round ?? 0;
  useEffect(() => {
    setStampDone(false);
    if (!view.result?.penalty || !over) return;
    const timer = window.setTimeout(() => setStampDone(true), 7_000);
    return () => window.clearTimeout(timer);
  }, [round, !!view.result?.penalty, !!over]);
  const arenaProps = {
    avatars: playing ? playing.avatars : named(game.avatars),
    arena: game.arena,
    drift: playing ? { x: game.drift.x * REPLAY_PACE, y: game.drift.y * REPLAY_PACE } : game.drift,
    maxSpeed: 0,
    receivedAt: playing ? playing.receivedAt : receivedAt,
    impactId: shown.impactId,
    impactType: shown.impactType,
    flash: playing ? null : shown.flash,
    moment: playing ? null : game.moment,
    glance: playing ? null : game.glance ?? null,
    lights: playing ? null : game.lights ?? null,
    intro,
    replay: playing ? { focus: playing.clip.focus, angle: playing.clip.angle, pace: REPLAY_PACE, hit: playing.hit, tag: !playing.clip.fooled, names: replayNames(playing) } : null,
    bigScreen: true,
    net
  } as const;
  return (
    <>
      <div class="tv-arena">
        <Arena {...arenaProps} label={t(game.arena)} youLabel="" fallback={<ArenaFallback {...arenaProps} />} />
      </div>
      <Stage class={`tv-hud${playing ? " is-replay" : ""}`}>
        <TvBar view={view} game={game} seconds={seconds} />
        <Ready game={game} left={ready} tv />
        {/* (nobody is marked: said for a round's first few seconds, then the crowd has the screen to itself) */}
        <MomentBanner game={game} tv idle={game.readyMs <= 0 && game.remainingMs > MATCH_MS - 8_000 ? <p class="tv-hint">{t("nobodyMarked")}</p> : null} />
        <TricksterRow view={view} game={game} />
        <DrillCall drill={drill} tv />
        <CalloutBanner callout={callout} tv />
        <OvertimeBanner shown={overtime} tv />
        <FooledBanner shown={fooled} tv />
        <ReplayOverlay playing={playing} />
        {feasted && game.phase === "playing" && (
          <p class="tv-feast" role="status" key={feasted}>
            <Icon name="firework" size={30} />
            {t(QUESTS[game.arena].feastTv)}
          </p>
        )}
        {over && (
          <div class="tv-over">
            {view.result!.penalty && !stampDone ? (
              <PenaltyStamp penalty={view.result!.penalty} table={inRound(view)} custom={view.settings.custom} tv />
            ) : (
              <section class="tv-result">
                <p class="result-round">{resultLabel(view)}</p>
                <h2 class="tv-result-title">{resultTitle(view)}</h2>
                <ResultTable view={view} />
                <TricksterResult view={view} />
                <Awards
                  awards={tvAwards(view)}
                  label={view.result!.knockout?.done ? "koTitles" : view.result!.match?.done ? "matchTitles" : "awards"}
                  quest={view.result!.knockout?.done || view.result!.match?.done ? null : game.arena}
                />
                <NextLine view={view} />
                <LotCall view={view} />
                <p class="tv-wait">{t("nextWhenReady")}</p>
              </section>
            )}
          </div>
        )}
      </Stage>
    </>
  );
}

/**
 * The titles on the big screen: the round's, a match's last place's, or a knockout's once it's won (none
 * between its stages: who's through is the news); a full room shows the first four, so it all fits.
 */
function tvAwards(view: RoomView) {
  const result = view.result!;
  const knockout = result.knockout;
  const awards = knockout ? (knockout.done ? knockout.awards : []) : result.match?.done ? result.match.awards : result.awards ?? [];
  return view.players.filter((player) => player.inRound || player.rank !== undefined).length > 5 ? awards.slice(0, 4) : awards;
}

export function TvPage({ reconnecting, generation, view, receivedAt, net, table, notice }: { reconnecting: boolean; generation: number; view: RoomView | null; receivedAt: number; net?: NetStats; table: string | null; notice: string | null }) {
  useEffect(() => {
    document.documentElement.classList.add("is-tv");
    return () => document.documentElement.classList.remove("is-tv");
  }, []);
  if (notice || !view)
    return (
      <main class="tv">
        <Stage class="tv-notice">
          <TvBrand />
          <p class="tv-notice-text" role="status">
            {notice ?? t("connecting")}
          </p>
        </Stage>
      </main>
    );
  return (
    <main class={`tv is-${view.phase}`} data-phase={view.phase}>
      {view.game ? <TvRound generation={generation} view={view} receivedAt={receivedAt} net={net} /> : <TvLobby view={view} table={table} />}
      {reconnecting && <p class="conn-banner is-floating" role="status">{t("reconnecting")}</p>}
    </main>
  );
}

/** The big screen's own address, for a link that opens it on another device. */
export const tvHref = (code: string, table: string | null) => `${BASE}/tv/${code}${table ? `?table=${table}` : ""}`;
