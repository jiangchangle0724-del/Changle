// The big screen (a TV, a computer, or a phone mirrored to a TV): the whole crowd, large, and over it
// as little as will do: the players' 团子 either side of the clock along the top, the crowd's moment
// along the bottom. It never marks who is a player: it is sent no such thing (src/room/room.ts). Laid
// out on a 1920 x 1080 stage that scales to the screen; the arena itself is drawn at the screen's own
// size underneath. Its lobby is an invitation: the code to scan, the eight places, and the game being
// played behind it.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { ARENAS, FIELD, fieldFor, MATCH_MS, READY_MS, SCORE_TO_WIN, type ArenaId, type MatchState, type Mode } from "../../engine";
import type { EventView, GameView, Play, RoomView } from "../../room/protocol";
import { BASE, joinUrl, onChangle, playHere } from "../base";
import { currentLang, other, t } from "../i18n";
import { Arena, preloadArena } from "./Arena";
import { ArenaFallback } from "./ArenaFallback";
import { ArenaVote } from "./Lobby";
import { Icon } from "./chrome";
import { Dango, seatStyle } from "./Dango";
import { Frames } from "./Frames";
import { Heads, lineUp } from "./Heads";
import { cardUp, ModeCard, ModeFilm, peopleHere, PlayPick } from "./ModeCard";
import { BeatCall, CaughtList, Flame, ModeCallBanner, modeShow, PLAY_LINE, PLAY_NAME, staring, useModeCalls, useModeSounds } from "./modes";
import { QUESTS } from "./quest";
import { PenaltyStamp } from "./Penalty";
import { clockText, roundLine, useClock } from "./Play";
import { intoRound } from "./Coach";
import { Qr } from "./Qr";
import { Ready, useReady } from "./Ready";
import { inRound, MoreTitles, NextLine, NextTurns, ResultTable, resultLabel, resultTitle, TricksterResult, Victory } from "./Result";
import { Seats } from "./Seats";
import { TvWays } from "./TvWays";
import {
  arenaEvents,
  CalloutBanner,
  DrillCall,
  INTRO_WINDOW_MS,
  LotCall,
  MomentBanner,
  OvertimeBanner,
  FooledBanner,
  clockOf,
  named,
  useCallout,
  useDrill,
  useFinalCall,
  useFooledCall,
  useOvertimeCall,
  useRoundSounds
} from "./roundFx";
import { freshEvents } from "../fresh";
import { BRIEF_STAMP_MS, STAMP_MS, useLanded } from "./useLanded";
import { brief, REPLAY_PACE, useHighlight, useReplay, type Clip, type Playing } from "./replay";
import type { ScreenPart } from "../camera";
import { wallNow } from "../now";
import { openPlayground, type Guest, type Playground } from "../playground";
import { DEMO_ROUND_MS, openDemo } from "../practice";
import { reducedNow } from "../prefs";
import { installAudioUnlock, say, sfx, soundOn, unlockAudio } from "../sound";
import type { NetStats } from "../line";
import type { Listen, Session } from "./Room";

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

/** how much of the day is left as each place's title picture comes up: evening, its lamps coming on */
const TITLE_FROM = 0.32;
/** the part of the 1920 x 1080 stage the warm-up is played in: under the title, left of the code to scan, over the players along the foot */
const WARM_STAGE = { left: 36, right: 1384, top: 178, bottom: 790 };
/** (more than eight players stand there in two rows) */
const WARM_BOTTOM_TABLE = 658;
/** a place voted ahead takes the screen after this long: a few taps in a row don't flick through them */
const VOTE_SETTLES_MS = 1_200;
/** a newcomer's 团子 lands this long after they come in (Arena3D's GUEST_DIVE_MS and marker.ts's dive) */
const LANDS_AFTER_MS = 1_650;

function warmPart(table: boolean): ScreenPart {
  const { innerWidth: width, innerHeight: height } = window;
  const k = Math.min(width / STAGE_W, height / STAGE_H);
  const x = (width - STAGE_W * k) / 2;
  const y = (height - STAGE_H * k) / 2;
  return { left: (x + WARM_STAGE.left * k) / width, right: (x + WARM_STAGE.right * k) / width, top: (y + WARM_STAGE.top * k) / height, bottom: (y + (table ? WARM_BOTTOM_TABLE : WARM_STAGE.bottom) * k) / height };
}

/** The place most of the table wants (a tie leaves the one that's up), or null: nobody has voted. */
function voted(view: RoomView, up: ArenaId | null): ArenaId | null {
  const most = Math.max(...ARENAS.map((arena) => view.arenaVotes[arena]));
  if (most <= 0) return null;
  return up && view.arenaVotes[up] === most ? up : ARENAS.find((arena) => view.arenaVotes[arena] === most)!;
}

type ArenaView = Omit<Parameters<typeof Arena>[0], "label" | "youLabel" | "fallback">;

/**
 * The crowd behind the lobby. While the big screen waits for players, four computers play there (practice.ts,
 * run in the page; silent), round after round round the places. As soon as someone's in, the crowd is
 * everyone's to warm up in: their 团子 drops into it, their phone's stick walks it about (playground.ts), and
 * while anyone's at it the camera shows the whole floor; the place voted for comes up as it's voted. (None of
 * it with reduced motion.)
 */
function LobbyCrowd(props: { view: RoomView; online: boolean; send: Session["send"]; listen: Listen; onPlaying: (playing: boolean) => void }) {
  const { view, online, send, listen } = props;
  const [shown, setShown] = useState<ArenaView | null>(null);
  const table = view.players.length > FIELD;
  const [part, setPart] = useState(() => warmPart(table));
  const [playing, setPlaying] = useState(false);
  const playground = useRef<Playground | null>(null);
  /** the demo's round as it stood when the first player came in: the warm-up walks on from it */
  const round = useRef<MatchState | null>(null);
  const up = useRef<ArenaId | null>(null);
  const guests: Guest[] = view.players.filter((player) => player.online).map((player) => ({ seat: player.seat, name: player.name }));
  const peopled = guests.length > 0;
  up.current = shown?.arena ?? null;

  useEffect(() => {
    const fit = () => setPart(warmPart(table));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [table]);

  useEffect(() => {
    if (reducedNow()) return;
    if (!peopled) {
      setPlaying(false);
      const demo = openDemo(currentLang(), ({ game }) => {
        if (!game) return;
        const events = arenaEvents(game);
        setShown({
          avatars: game.avatars,
          arena: game.arena,
          drift: game.drift,
          maxSpeed: 0,
          receivedAt: wallNow(),
          impactId: events.impactId,
          impactType: events.impactType,
          flash: events.flash,
          moment: game.moment,
          lights: game.lights ?? null,
          // (a short round goes from the evening to the night)
          clock: { leftMs: (game.remainingMs * MATCH_MS * TITLE_FROM) / DEMO_ROUND_MS }
        });
      });
      return () => {
        round.current = demo.round();
        demo.close();
      };
    }
    const from = round.current;
    round.current = null;
    let heard = 0;
    const opened = openPlayground({
      arena: voted(view, from?.arena ?? null) ?? from?.arena ?? ARENAS[Math.floor(Math.random() * ARENAS.length)],
      from,
      onFrame: ({ arena, avatars, impact, playing: now }) => {
        setPlaying(now);
        setShown({ avatars, arena, drift: { x: 0, y: 0 }, maxSpeed: 0, receivedAt: wallNow(), impactId: impact.id, impactType: impact.type, moment: null, clock: { leftMs: MATCH_MS * TITLE_FROM } });
        if (impact.id === heard) return;
        heard = impact.id;
        if (impact.type === "tag") sfx.bonk();
        else if (impact.type === "foul") sfx.oops();
        else sfx.whoosh();
        if (impact.type !== "swing") sfx.thud(0.33);
      },
      onBonk: (by, who) => send({ t: "bonk", by, who })
    });
    playground.current = opened;
    return () => {
      playground.current = null;
      opened.close();
    };
  }, [peopled]);

  // who's in the lobby: whoever's new drops into the crowd, a plop as they land
  const seats = useRef(new Set<number>());
  useEffect(() => {
    playground.current?.gather(guests);
    const fresh = guests.some((guest) => !seats.current.has(guest.seat));
    seats.current = new Set(guests.map((guest) => guest.seat));
    if (!fresh || !playground.current) return;
    const timer = window.setTimeout(() => sfx.plop(), LANDS_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [guests.map((guest) => `${guest.seat} ${guest.name}`).join("|")]);

  // the place voted for comes up as it's voted, everyone in it
  const wanted = voted(view, up.current);
  useEffect(() => {
    if (!wanted || !peopled) return;
    const timer = window.setTimeout(() => playground.current?.go(wanted), VOTE_SETTLES_MS);
    return () => window.clearTimeout(timer);
  }, [wanted, peopled]);

  // the phones' sticks and punches; and the room's told there's a floor to play on (again after every
  // reconnection, and should it ever think there's none)
  useEffect(
    () =>
      listen((message) => {
        if (message.t === "warm") playground.current?.stick(message.seat, message.x, message.y);
        else if (message.t === "warmPunch") playground.current?.punch(message.seat);
      }),
    [listen]
  );
  useEffect(() => {
    if (!online || reducedNow()) return;
    // (a page nobody sees has its crowd standing still: no floor to play on until it's back)
    const tell = () => send({ t: "stage", on: !document.hidden });
    tell();
    document.addEventListener("visibilitychange", tell);
    return () => document.removeEventListener("visibilitychange", tell);
  }, [online, view.stage]);

  useEffect(() => props.onPlaying(playing), [playing]);

  if (!shown) return null;
  const arenaProps = { ...shown, title: true, stage: playing ? part : null, bigScreen: true };
  return (
    // (a new element for each place: it comes up out of the dark)
    <div key={shown.arena} class={`tv-arena is-demo${playing ? " is-stage" : ""}`} style={{ "--part": [part.top, 1 - part.right, 1 - part.bottom, part.left].map((edge) => `${(edge * 100).toFixed(2)}%`).join(" ") }} aria-hidden="true">
      <Arena {...arenaProps} label="" youLabel="" fallback={<ArenaFallback {...arenaProps} />} />
    </div>
  );
}

/** What's to be played, and what the round is played to and what whoever's spotted most takes; with more people here than a round takes, how they all get to play. */
function goalLine(view: RoomView): string {
  const { settings } = view;
  const n = peopleHere(view);
  if (settings.play === "gauntlet") return t(n > FIELD ? "playGauntletTable" : "playGauntletLine", { n });
  if (n > fieldFor(settings.play)) return t(settings.play === "classic" && settings.match ? "tvGoalTable" : "tvGoalTurns", { n: ARENAS.length });
  if (settings.play !== "classic") return t(PLAY_LINE[settings.play]);
  const knockout = settings.match && view.players.filter((player) => player.online).length >= 4;
  return t(knockout ? "tvGoalKnockout" : !settings.penalties ? "tvGoalOff" : settings.custom ? "tvGoalCustom" : "tvGoal", { n: SCORE_TO_WIN, m: MATCH_MS / 60_000 });
}

/** On the big screen's lobby: a film of what's to be played (淘汰挑战赛: of every way to play). */
function Films(props: { play: Exclude<Play, "classic"> }) {
  const modes: readonly Mode[] = props.play === "gauntlet" ? ["statues", "hot", "classic", "crown"] : [props.play];
  return (
    <ol class={`frames is-tv is-modes${modes.length > 1 ? "" : " is-one"}`}>
      {modes.map((mode) => (
        <li key={mode}>
          <ModeFilm mode={mode} eager />
          {modes.length > 1 && <p>{t(PLAY_NAME[mode])}</p>}
        </li>
      ))}
    </ol>
  );
}

function TvLobby({ view, table, online, send, listen }: { view: RoomView; table: string | null; online: boolean; send: Session["send"]; listen: Listen }) {
  useEffect(() => {
    if (!location.search.includes("flat=1")) void preloadArena().catch(() => undefined);
  }, []);
  // (while the warm-up is being played, the floor takes the middle of the screen: the title steps back, the films and the goal wait)
  const [playing, setPlaying] = useState(false);
  const link = joinUrl(view.code, table);
  const host = onChangle() ? "changle.ca" : location.host;
  return (
    <>
      <LobbyCrowd view={view} online={online} send={send} listen={listen} onPlaying={setPlaying} />
      <Stage class={`tv-lobby${playing ? " is-playing" : ""}`}>
        <header class="tv-lobby-head">
          <h1 class="tv-title">
            <span>{t("title")}</span>
            <span>{other("title")}</span>
          </h1>
          <h2 class="tv-play">
            {t(PLAY_NAME[view.settings.play])}
            <small>{other(PLAY_NAME[view.settings.play])}</small>
          </h2>
          {/* (混战: its rules in three films; anything else, a film of each way there is to play) */}
          {view.settings.play === "classic" ? <Frames tv /> : <Films play={view.settings.play} />}
          <p class="tv-goal">{goalLine(view)}</p>
          <p class="tv-warm" aria-hidden={!playing}>
            {t("tvWarm")}
          </p>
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
 * side of it with their points. In a knockout they stand in their order, left to right, the cut a line (a whole
 * table, walking across: the eight who'd go on on the left, the others on the right).
 */
function TvBar(props: { view: RoomView; game: GameView; seconds: number }) {
  const { view, game, seconds } = props;
  const players = lineUp(view);
  const table = players.length > FIELD;
  const half = table ? FIELD : Math.ceil(players.length / 2);
  return (
    <header class={`tv-bar${table ? " is-table" : ""}`}>
      <div class="tv-bar-side is-left">
        <Heads view={view} game={game} names players={players.slice(0, half)} />
      </div>
      <div
        class={`tv-clock tabular${game.overtime ? " is-overtime" : seconds <= 10 && game.phase === "playing" ? " is-last" : ""}`}
        role="timer"
        aria-label={game.overtime ? t("otLabel") : t("secondsLeft", { n: seconds })}
      >
        {game.mode === "hot" && game.phase === "playing" ? <Fuse game={game} /> : <b>{game.overtime ? t("otClock") : clockText(game.phase === "playing" ? seconds : 0)}</b>}
        <span>{roundLine(view, game)}</span>
      </div>
      <div class="tv-bar-side is-right">
        <Heads view={view} game={game} names players={players.slice(half)} from={half} />
      </div>
    </header>
  );
}

/** 烫手团子, in the clock's place: whoever has it, burning, their fuse running down round them. */
function Fuse(props: { game: GameView }) {
  const hot = props.game.hot;
  if (!hot?.name) return <b class="tv-fuse is-none" aria-hidden="true"><Flame /></b>;
  const left = hot.lastsMs ? Math.min(1, hot.leftMs / hot.lastsMs) : 1;
  return (
    <b class={`tv-fuse${hot.leftMs < 5_000 ? " is-last" : ""}`} style={{ ...seatStyle(hot.seat), "--left": left }}>
      <Flame />
      <Dango seat={hot.seat} mood="shock" />
      <span class="sr-only">{t("hotThem", { name: hot.name })}</span>
    </b>
  );
}

/**
 * While a round is on: its tricksters (捣蛋鬼) and the punches each has drawn; in 淘汰挑战赛, the one who'd come
 * back for it as it stands, in the light. (A whole table's: the best with their names, the others their faces.)
 */
function TricksterRow(props: { view: RoomView; game: GameView }) {
  const list = props.view.players.filter((player) => player.trickster !== undefined).sort((a, b) => Number(!!b.wild) - Number(!!a.wild) || b.trickster! - a.trickster!);
  if (!list.length || props.game.phase !== "playing") return null;
  const label = t(props.view.knockout?.wild ? "trickRowWild" : "trickRow");
  const many = list.length > TRICKSTERS_NAMED;
  return (
    <p class={`trick-row${many || props.view.knockout?.wild ? " is-tall" : ""}`} aria-label={label}>
      <span class="trick-row-label">{label}</span>
      <span class="trick-row-all">
        {list.map((player, index) => (
          <span key={player.seat} class={`trick-row-who${player.wild ? " is-back" : ""}`} aria-label={`${player.name} ${player.trickster}`}>
            <Dango seat={player.seat} mood="sly" />
            {(!many || (index < TRICKSTERS_NAMED && player.trickster! > 0)) && <span class="trick-row-name">{player.name}</span>}
            {(!many || player.trickster! > 0) && <b class="tabular">{player.trickster}</b>}
          </span>
        ))}
      </span>
    </p>
  );
}

/** with more tricksters than this, only the best of them have their names there */
const TRICKSTERS_NAMED = 4;

/** a round's first few seconds, once it has begun */
const intoFirst = (game: GameView) => {
  const into = intoRound(game);
  return into >= 0 && into < 8_000;
};

function TvRound({ generation, view, receivedAt, net }: { generation: number; view: RoomView; receivedAt: number; net?: NetStats }) {
  const game = view.game!;
  const remaining = useClock(game, receivedAt);
  const seconds = Math.ceil(remaining / 1_000);
  useRoundSounds(game, seconds, { screen: true, music: true, final: !!view.knockout?.final, won: !!view.result?.winner });
  useModeSounds(view, game, receivedAt, { screen: true, alone: false });
  const call = useModeCalls(game, view.round);
  const card = cardUp(game, receivedAt);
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
  // (淘汰挑战赛's next stage starts by itself, room/gauntlet.ts NEXT_STAGE_TV_MS: all of this shorter, or its results never showed)
  const goesOn = view.result?.knockout?.nextInMs !== undefined;
  const best = useHighlight(game, receivedAt, view.round);
  const clip = useMemo(() => best && (goesOn ? brief(best) : best), [best, goesOn]);
  const replay = useReplay(clip, game.phase === "over" && landed, view.round, replayHit);
  const playing = replay.playing;
  const callout = useCallout(game.events, { screen: true, screens: view.screens }, view.round, generation, !!playing || (game.phase === "over" && landed));
  const over = game.phase === "over" && view.result && landed && replay.done;
  // the penalty takes the screen first, then the results
  const [stampDone, setStampDone] = useState(false);
  const round = view.result?.round ?? 0;
  const stamping = !!view.result?.penalty && !stampDone;
  useEffect(() => {
    setStampDone(false);
    if (!view.result?.penalty || !over) return;
    const timer = window.setTimeout(() => setStampDone(true), goesOn ? BRIEF_STAMP_MS : STAMP_MS);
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
    clock: clockOf(view, game),
    intro,
    replay: playing ? { focus: playing.clip.focus, angle: playing.clip.angle, pace: REPLAY_PACE, hit: playing.hit, tag: !playing.clip.fooled, names: replayNames(playing) } : null,
    // (the results stand on the right: whoever won dances on, on the left)
    aside: over && !stamping ? { x: -0.5, y: -0.34 } : null,
    show: playing ? null : modeShow(game),
    hold: card,
    bigScreen: true,
    net
  } as const;
  return (
    <>
      <div class={`tv-arena is-mode-${game.mode}${staring(game) ? " is-stare" : ""}`}>
        <Arena {...arenaProps} label={t(game.arena)} youLabel="" fallback={<ArenaFallback {...arenaProps} />} />
      </div>
      <Stage class={`tv-hud${playing ? " is-replay" : ""}${game.phase === "over" ? " is-over" : ""}`}>
        <TvBar view={view} game={game} seconds={seconds} />
        {card ? <ModeCard view={view} game={game} receivedAt={receivedAt} tv /> : <Ready game={game} left={ready} tv />}
        <BeatCall game={game} receivedAt={receivedAt} tv />
        <ModeCallBanner call={playing ? null : call} tv />
        {game.mode === "statues" && game.phase === "playing" && <CaughtList events={game.events} />}
        {/* (nobody is marked: said for a round's first few seconds, then the crowd has the screen to itself) */}
        <MomentBanner game={game} tv idle={game.mode !== "statues" && !playing && intoFirst(game) ? <p class="tv-hint">{t("nobodyMarked")}</p> : null} />
        <TricksterRow view={view} game={game} />
        <DrillCall drill={drill} tv />
        <CalloutBanner callout={callout} tv />
        <OvertimeBanner shown={overtime} tv />
        <FooledBanner shown={fooled} tv />
        {game.phase === "over" && !playing && !over && <Victory view={view} tv />}
        <ReplayOverlay playing={playing} />
        {feasted && game.phase === "playing" && (
          <p class="tv-feast" role="status" key={feasted}>
            <Icon name="firework" size={30} />
            {t(QUESTS[game.arena].feastTv)}
          </p>
        )}
        {over && (
          <div class={`tv-over${stamping ? "" : " is-result"}`}>
            {stamping ? (
              <PenaltyStamp penalty={view.result!.penalty!} table={inRound(view)} custom={view.settings.custom} tv />
            ) : (
              <>
                <header class="tv-result-head">
                  <p class="result-round">{resultLabel(view)}</p>
                  <h2 class="tv-result-title">{resultTitle(view)}</h2>
                </header>
                <section class={`tv-result${view.turns ? " has-turns" : ""}`}>
                  <ResultTable view={view} />
                  <TricksterResult view={view} />
                  <MoreTitles view={view} />
                  <NextLine view={view} receivedAt={receivedAt} />
                  <NextTurns view={view} />
                  <LotCall view={view} />
                  {view.result?.knockout?.nextInMs === undefined && <p class="tv-wait">{t("nextWhenReady")}</p>}
                </section>
              </>
            )}
          </div>
        )}
      </Stage>
    </>
  );
}

export function TvPage(props: { reconnecting: boolean; online: boolean; generation: number; view: RoomView | null; receivedAt: number; net?: NetStats; send: Session["send"]; listen: Listen; table: string | null; notice: string | null }) {
  const { reconnecting, generation, view, receivedAt, net, table, notice } = props;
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
        <TvWays lang={currentLang()} people={false} started={false} onPlay={table ? () => playHere("", table) : undefined} />
      </main>
    );
  return (
    <main class={`tv is-${view.phase}`} data-phase={view.phase}>
      {view.game ? <TvRound generation={generation} view={view} receivedAt={receivedAt} net={net} /> : <TvLobby view={view} table={table} online={props.online} send={props.send} listen={props.listen} />}
      {reconnecting && <p class="conn-banner is-floating" role="status">{t("reconnecting")}</p>}
      <TvWays lang={currentLang()} people={view.players.some((player) => player.online)} started={view.phase !== "lobby"} onPlay={() => playHere(view.code, table)} />
    </main>
  );
}

/** The big screen's own address, for a link that opens it on another device. */
export const tvHref = (code: string, table: string | null) => `${BASE}/tv/${code}${table ? `?table=${table}` : ""}`;
