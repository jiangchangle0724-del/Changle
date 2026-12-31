// A round on a phone: the arena (3D, or flat without WebGL) from edge to edge, and over it as little as
// will do. Along the top everyone's 团子 with their points, and the clock; the stick and the three moves
// under the thumbs; between them, only while it matters, what the crowd is doing (Order.tsx), the side
// quest's spot you're at, or a first round's tip. Sideways the arena fills the screen; on a computer it
// sits above the controls. A phone that joined during the round watches until the next one.
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { ARENA, ARENAS, BLEND_COOLDOWN_MS, DIZZY_MS, MATCH_MS, PUNCH_COOLDOWN_MS, PUNCH_OUT_MS, PUNCH_WINDUP_MS, READY_MS, STALL_REACH, STALLS, fieldFor, reachTo, topOf, type ArenaId } from "../../engine";
import { dayIn } from "../../room/daily";
import type { AvatarView, ClientMsg, EventView, GameView, MeView, PlayerView, RoomView } from "../../room/protocol";
import type { DangoMood } from "../dango";
import { t, type Key } from "../i18n";
import { Arena } from "./Arena";
import { ArenaFallback } from "./ArenaFallback";
import { Icon, IconButton } from "./chrome";
import { Controls } from "./Controls";
import { Dango } from "./Dango";
import { BarsHint } from "./HomeScreen";
import { Coach, intoRound, useCoach } from "./Coach";
import { Heads, useFaces } from "./Heads";
import { LevelGoals } from "./Levels";
import { Stopwatch } from "./Today";
import { cardUp, ModeCard, peopleHere } from "./ModeCard";
import { BeatCall, ModeCallBanner, ModeLineCard, modeLine, modeNotice, modeShow, staring, useModeCalls, useModeLine, useModeSounds } from "./modes";
import { Order } from "./Order";
import { QUESTS } from "./quest";
import { Ready, useReady } from "./Ready";
import { Victory } from "./Result";
import {
  arenaEvents,
  useFinalCall,
  useOvertimeCall,
  useFooledCall,
  FooledBanner,
  OvertimeBanner,
  CalloutBanner,
  DrillCall,
  INTRO_WINDOW_MS,
  clockOf,
  named,
  useCallout,
  useDrill,
  useRoundSounds
} from "./roundFx";
import { freshEvents } from "../fresh";
import { countPictures, type NetStats } from "../line";
import { readyAgain, type Press } from "../moves";
import { wallNow } from "../now";
import { coast, COAST_MS, drawn } from "../predict";
import { sfx } from "../sound";
import { wide } from "../turned";

/** (a tag has no word of its own: the call says it on every screen, with both faces, and the point flies up into your chip) */
const NOTICE: Partial<Record<EventView["t"], Key>> = { foul: "foul", fooled: "fooledYou", swing: "swing", hide: "hidden", bite: "tasted", feast: "feast", decoy: "decoyDone", lights: "lightsDone", blast: "blasted", bike: "biked" };
const BAD: readonly Key[] = ["foul", "crowdHit", "fooledYou", "blasted", "biked"];
const GOOD: readonly Key[] = ["fooledThem", ...ARENAS.map((arena) => QUESTS[arena].feast)];
const tastedCount = (bites: number) => [0, 1, 2, 3].filter((stall) => bites & (1 << stall)).length;

interface Notice {
  key: Key;
  id: number;
  vars?: Record<string, string | number>;
  /** a smaller line under it (getting up in another body: who it was that spotted you) */
  sub?: string;
  tone?: "good" | "bad";
}

/** The latest thing that happened to this phone's player, as a word on screen for a moment (`offset`: the room's clock minus this device's). */
function useNotice(game: GameView, offset: number): Notice | null {
  const { events, me, arena, mode } = game;
  const [notice, setNotice] = useState<Notice | null>(null);
  const seen = useRef(events.length ? events[events.length - 1].id : 0);
  const timer = useRef(0);
  // (every frame brings a new list: look again only when something new has happened, and leave the
  // word's own timer to run until a newer word takes its place, or the word would never go)
  const latest = events.length ? events[events.length - 1].id : 0;
  useEffect(() => {
    const fresh = freshEvents(events, seen);
    if (!fresh.length) return;
    // (the other ways to play have words of their own: modes.tsx)
    const own = mode === "classic" ? undefined : [...fresh].reverse().find((event) => (event.onYou || event.byYou) && modeNotice(event, mode));
    if (own) {
      const said = modeNotice(own, mode)!;
      setNotice({ key: said.key, id: own.id, vars: said.vars, tone: said.good ? "good" : said.bad ? "bad" : undefined });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setNotice((now) => (now?.id === own.id ? null : now)), own.t === "hot" ? 1_200 : 2_200);
      return;
    }
    const mine = [...fresh].reverse().find((event) => NOTICE[event.t] && (event.onYou || event.byYou));
    if (!mine) return;
    // (the side quest's words are the place's own: a snack tasted, a view snapped, a door, a lantern)
    const quest = QUESTS[arena];
    let key = mine.t === "bite" ? quest.done : mine.t === "feast" ? quest.feast : NOTICE[mine.t];
    // (a trickster: their punch is a feint; a punch they drew is theirs to crow about)
    if (me?.trickster && mine.t === "swing") key = "feinted";
    if (mine.t === "foul" && mine.onYou) key = "crowdHit";
    if (mine.t === "fooled") key = mine.onYou ? "fooledThem" : "fooledYou";
    if (!key) return;
    let vars: Notice["vars"] = mine.t === "bite" ? { snack: t(quest.spots[mine.stall ?? 0].name), n: 4 - tastedCount(me?.bites ?? 0) } : undefined;
    if (mine.t === "fooled") vars = { name: mine.name ?? "?" };
    // (a wrong punch: how long till the next one, longer each time in a row)
    if (key === "foul") vars = { n: Math.max(1, Math.round(((me?.punchReadyAt ?? 0) - offset - wallNow()) / 1000)) };
    // getting up in another body after a tag: who it was stays on screen, under it
    const tagged = mine.t === "hide" ? [...events].reverse().find((event) => event.t === "tag" && event.onYou && event.id < mine.id) : undefined;
    const sub = tagged?.name ? t("spottedByAfter", { name: tagged.name }) : undefined;
    setNotice({ key, id: mine.id, vars, sub });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice((now) => (now?.id === mine.id ? null : now)), mine.t === "hide" || mine.t === "feast" || mine.t === "decoy" || mine.t === "lights" || mine.t === "blast" || mine.t === "bike" ? 2_600 : key === "foul" || key === "fooledYou" ? DIZZY_MS : 1_400);
  }, [latest]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return notice;
}

/** The side quest's spot this body is at, or just beside (a thumb's width of slack); -1: none. */
export function besideSpot(at: { x: number; y: number }): number {
  if (at.y > ARENA.marginY + STALL_REACH.depth + 2.5) return -1;
  return STALLS.findIndex((middle) => Math.abs(at.x - middle) <= STALL_REACH.halfWidth + 2);
}

/** true for a while after the value last changed */
function useJustChanged(value: number, lasts: number): boolean {
  const [until, setUntil] = useState(0);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    setUntil(wallNow() + lasts);
    const timer = window.setTimeout(() => setUntil(0), lasts);
    return () => window.clearTimeout(timer);
  }, [value]);
  return until > wallNow();
}

/**
 * The side quest on your phone, while you're at one of its four spots (and a moment after): the four,
 * lit once done, and a ring filling round the one you're standing at.
 */
function Quest(props: { me: MeView; arena: ArenaId }) {
  const { me } = props;
  const quest = QUESTS[props.arena];
  return (
    <div class={`quest quest--${props.arena}`} role="group" aria-label={t(quest.label, { n: tastedCount(me.bites) })}>
      <span class="quest-title">{t(quest.title)}</span>
      {quest.spots.map((snack, stall) => {
        const done = (me.bites & (1 << stall)) !== 0;
        const tasting = !done && me.at === stall && me.tasting > 0;
        return (
          <span
            key={stall}
            class={`quest-snack stall-${stall}${done ? " is-done" : ""}${tasting ? " is-tasting" : ""}`}
            style={tasting ? { "--tasting": String(me.tasting) } : undefined}
            title={t(snack.name)}
          >
            <Icon name={snack.icon} size={18} />
          </span>
        );
      })}
    </div>
  );
}

/** Your own 团子's face over your body: what's happening to you now. */
export function moodOf(avatar: AvatarView | undefined, face: DangoMood | undefined): DangoMood {
  if (avatar?.p === "stunned") return "dizzy";
  if (avatar?.p === "windup" || avatar?.p === "punch") return "fierce";
  if (face === "happy" || face === "sly") return face;
  return avatar?.p === "glance" ? "sly" : avatar?.p === "dance" ? "happy" : "calm";
}

/**
 * Under the clock: what the round is played to (first to 5, or a knockout's stage), and which of a match's
 * places. `short`: on a phone, where a full room's 团子 come right up to it.
 */
export function roundLine(view: RoomView, game: GameView, short = false): string {
  const knockout = view.knockout;
  // (overtime: what ends it)
  if (game.overtime) return t(game.mode === "crown" ? "otCrown" : knockout?.final ? "otFinal" : "otStage");
  const own = modeLine(game, !!knockout);
  if (own) return knockout && !short ? `${t(knockout.final ? "koFinalShort" : "cardStage", { i: knockout.stage })} · ${own}` : own;
  const what =
    game.scoreToWin !== null
      ? t("firstTo", { n: game.scoreToWin })
      : knockout?.final
        ? t(short ? "koFinalShort" : "koFinal")
        : t(short ? "koStageShort" : "koStage", { i: knockout?.stage ?? 1, n: knockout?.through ?? 1 });
  return view.match ? `${what} · ${t("matchPlace", { i: view.match.index, n: view.match.of })}` : what;
}

/**
 * A trickster's round starts with who they are now, what to do and what it's worth to them (`worth`), in the
 * middle, for a few seconds (each stage they play as one).
 */
function TricksterIntro(props: { round: number; out?: boolean; worth: Key | null }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    setShown(true);
    const timer = window.setTimeout(() => setShown(false), TRICK_INTRO_MS);
    return () => window.clearTimeout(timer);
  }, [props.round, !!props.out]);
  if (!shown) return null;
  return (
    <div class="trick-intro" role="status">
      <strong>{t(props.out ? "outNow" : "trickIntro")}</strong>
      <span>{t(props.out ? "outNowWhy" : "trickIntroWhy")}</span>
      {props.worth && <b>{t(props.worth)}</b>}
    </div>
  );
}

/** How long a trickster's round opens with what they are. */
const TRICK_INTRO_MS = 6_000;

/** What a trickster's round can bring them: 淘汰挑战赛's way back in, or (more people here than a round takes) that they play the next one. */
function trickWorth(view: RoomView, game: GameView, out: boolean): Key | null {
  if (view.knockout?.wild) return "trickIntroWild";
  return !out && !view.knockout && peopleHere(view) > fieldFor(game.mode) ? "trickIntroTurn" : null;
}

/** Under a trickster's clock: what to do, and in a stage with a way back, whether it's theirs as it stands. */
function trickLine(view: RoomView, you: PlayerView | undefined): string {
  return t(you?.wild ? "trickLineHave" : view.knockout?.wild ? "trickLineWild" : "trickLine");
}

/** A phone that isn't in the round: why (out of the knockout, or joined while one is on), or just watching. */
function watchingLine(view: RoomView): string {
  if (view.knockout?.modes && !view.knockout.done) return view.knockout.out ? t("gauntletWatching", { i: view.knockout.out }) : t(view.players.some((player) => player.bot && player.inRound) ? "gauntletLate" : "gauntletLateTable");
  if (view.knockout?.out) return t("koWatching", { i: view.knockout.out });
  if (view.knockout && !view.knockout.done) return t("koLate");
  return t("watching");
}

/** The round's clock as it reads: minutes and seconds (3:00 down to 0:00). */
export const clockText = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function useClock(game: GameView | null, receivedAt: number): number {
  const [, force] = useState(0);
  useEffect(() => {
    if (!game || game.phase !== "playing") return;
    const timer = window.setInterval(() => force((n) => n + 1), 250);
    return () => window.clearInterval(timer);
  }, [game?.phase]);
  if (!game) return 0;
  // (full, and still, while everyone gets ready)
  return Math.max(0, game.remainingMs - Math.max(0, wallNow() - receivedAt - game.readyMs));
}

/** the crowd's front row, in the middle: who stands there stands behind what's said at the foot of a phone (world units) */
const FOOT_ROW = 43;
const FOOT_MIDDLE = 47;
const FOOT_HALF = 21;

const classicMode = (game: GameView) => game.mode === "classic";

/** Whether someone stands where a punch thrown now would land: your own body on by its stick, the others as they walk (predict.ts). */
function anyoneInReach(game: GameView, mine: AvatarView, maxSpeed: number, receivedAt: number, heardAt: number, trip: number): boolean {
  const now = wallNow();
  const me = game.avatars.indexOf(mine);
  const on = drawn(mine, true, false, heardAt, now, trip, maxSpeed, game.drift, topOf(game.mode), game.off, { bodies: game.avatars, me });
  const from = { x: on.x, y: on.y, facing: Math.hypot(on.vx, on.vy) > 0.65 ? Math.atan2(on.vy, on.vx) : mine.f };
  const since = Math.min(COAST_MS, now - receivedAt);
  return game.avatars.some((other, index) => index !== me && !other.o && (other.p !== "stunned" || !!other.z) && reachTo(from, coast(other, since)) !== null);
}

export function Play(props: {
  reconnecting: boolean;
  generation: number;
  landed: boolean;
  view: RoomView;
  game: GameView;
  receivedAt: number;
  /** the same for this phone's own body: up to when that frame had heard its stick (clock.ts) */
  heardAt: number;
  serverOffset: number;
  /** the line to the room (Room.tsx): how far ahead this phone draws its own body */
  net?: NetStats;
  /** false when it couldn't go out (the line is down) */
  send: (message: ClientMsg) => boolean | void;
  onMenu: () => void;
  /** full screen, or on an iPhone the Home Screen guide; null where neither helps (already from the Home Screen) */
  fullscreen: { on: boolean; toggle: () => void } | null;
  /** the place's music too (practice: this phone is the only screen) */
  music?: boolean;
  /** the results are up beside the arena: the winner's shot makes room for them, the top bar's points and clock go */
  results?: boolean;
  /** an iPhone in Safari: the full-screen guide, for the line about hiding Safari's bars */
  fullGuide?: () => void;
  children?: ComponentChildren;
}) {
  const { view, game } = props;
  // a punch, or blending in, is seen here at once, before the room's frame of it comes (moves.ts): only
  // one the room will take (it's ready, the round is on, and this player isn't knocked down) that went
  // out (the line is up). The keyboard's Space and a gamepad's A used to wind a punch up here that the
  // room had turned down (a second opinion from GPT, 2026-12-12).
  const [pressed, setPressed] = useState<{ punch: Press | null; blend: Press | null }>({ punch: null, blend: null });
  const trip = props.net?.trip ?? 0;
  const punchReadyAt = readyAgain(pressed.punch, game.me?.punchReadyAt ?? 0, props.receivedAt, trip);
  const blendReadyAt = readyAgain(pressed.blend, game.me?.blendReadyAt ?? 0, props.receivedAt, trip);
  const takes = useRef<(move: "punch" | "blend") => Press | null>(() => null);
  takes.current = (move) => {
    const { me } = game;
    const at = wallNow();
    if (!me || game.phase !== "playing" || game.readyMs > at - props.receivedAt) return null;
    if (at + props.serverOffset < (move === "punch" ? punchReadyAt : blendReadyAt)) return null;
    if (game.avatars.find((avatar) => avatar.me)?.p === "stunned") return null;
    // (a level with only so many punches, and they're all thrown)
    if (move === "punch" && view.level?.fists === 0) return null;
    return move === "punch"
      ? { at, told: me.punchReadyAt, readyAt: at + props.serverOffset + PUNCH_COOLDOWN_MS }
      : { at, told: me.blendReadyAt, readyAt: at + props.serverOffset + BLEND_COOLDOWN_MS };
  };
  const send = useCallback(
    (message: ClientMsg) => {
      const move = message.t === "punch" || message.t === "blend" ? message.t : null;
      const press = move && takes.current(move);
      const sent = props.send(message) !== false;
      if (move && press && sent) {
        // (heard as it's thrown, not as the room's frame of it comes)
        if (move === "punch") sfx.whoosh();
        setPressed((before) => ({ ...before, [move]: press }));
      }
      return sent;
    },
    [props.send]
  );
  // (how the phone keeps up with its pictures: the menu says, and the room's log)
  useEffect(() => (game.phase === "playing" ? countPictures() : undefined), [game.phase]);
  const punchAt = pressed.punch?.at ?? 0;
  /** (your 团子's own face over your body goes with the fist, not with the room's frame of it) */
  const punching = !!punchAt && wallNow() - punchAt < PUNCH_WINDUP_MS + PUNCH_OUT_MS;
  // Safari's pinch zoom, off during a round (two thumbs on the glass look like a pinch to it)
  useEffect(() => {
    const stop = (event: Event) => event.preventDefault();
    document.addEventListener("gesturestart", stop, { passive: false } as AddEventListenerOptions);
    document.addEventListener("gesturechange", stop, { passive: false } as AddEventListenerOptions);
    return () => {
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
    };
  }, []);
  const remaining = useClock(game, props.receivedAt);
  const seconds = Math.ceil(remaining / 1_000);
  // (今日一关: how long it's taking stands where the time left would)
  const timed = !!view.level && dayIn(view.level.id) !== null;
  useRoundSounds(game, seconds, { screen: false, music: !!props.music, final: !!view.knockout?.final, won: !!view.result?.winner });
  useModeSounds(view, game, props.receivedAt, { screen: false, alone: view.screens === 0 });
  const me = game.me && { ...game.me, punchReadyAt, blendReadyAt };
  const classic = classicMode(game);
  const card = cardUp(game, props.receivedAt);
  const shown = arenaEvents(game);
  // (the camera's opening sweep when the arena comes up: only if the round has just begun, not for a
  // phone that comes in late; the next round on the same arena starts its own, Arena3D)
  const intro = game.phase === "playing" && (game.readyMs > READY_MS - INTRO_WINDOW_MS || (game.readyMs <= 0 && game.remainingMs > MATCH_MS - INTRO_WINDOW_MS / 2));
  const ready = useReady(game, props.receivedAt);
  // (once it's over, who won has the screen)
  const said = useNotice(game, props.serverOffset);
  const notice = game.phase === "over" && !classicMode(game) ? null : said;
  const call = useModeCalls(game, view.round);
  const line = useModeLine(game);
  const drill = useDrill(game, props.receivedAt);
  // (the announcer is the big screen's, when there is one)
  const callout = useCallout(game.events, { screen: false, screens: view.screens }, view.round, props.generation, game.phase === "over" && props.landed);
  useFinalCall(view, false);
  const overtime = useOvertimeCall(view.round, game, !!view.knockout?.final, false);
  const fooled = useFooledCall(view.round, game.events, { screen: false, screens: view.screens });
  const you = view.players.find((player) => player.you);
  const seat = you?.seat ?? 0;
  // (a round by yourself: the menu holds it)
  const waits = !!props.music && game.phase === "playing";
  const trickster = !!me?.trickster;
  const faces = useFaces(game.events);
  const mine = game.avatars.find((avatar) => avatar.me);
  // whether a punch would reach anyone now: someone on their feet in front of you, as this phone has you both
  // (the arena rings them)
  const reach = !!me && !!mine && game.phase === "playing" && game.readyMs <= 0 && mine.p !== "stunned" && anyoneInReach(game, mine, me.maxSpeed, props.receivedAt, props.heardAt, trip);
  // a first round's tips, by what this phone has done so far this round
  const [did, setDid] = useState({ round: 0, moved: false, punched: false });
  const done = did.round === view.round ? did : { round: view.round, moved: false, punched: false };
  const onMove = useCallback(() => setDid((before) => (before.round === view.round && before.moved ? before : { round: view.round, moved: true, punched: before.round === view.round && before.punched })), [view.round]);
  useEffect(() => {
    if (punchAt) setDid((before) => ({ round: view.round, moved: before.round === view.round && before.moved, punched: true }));
  }, [punchAt]);
  const ordered = game.phase === "playing" && !!game.moment;
  const tip = useCoach(
    game,
    { into: intoRound(game), moved: done.moved, reach, punched: done.punched, busy: ordered || !!notice || !!callout || !classic, bites: me?.bites ?? 0 },
    !!me && !trickster && !card
  );
  const quested = useJustChanged(me?.bites ?? 0, 2_600);
  const atSpot = classic && !!mine && besideSpot(mine) >= 0;
  // what's said to you stands at the foot of the screen, unless that's where you are: then it's over the
  // crowd's heads instead (decided as it comes up, so it doesn't hop about while it's read)
  const talking = ordered || !!notice || !!line || tip === "quest" || atSpot || quested;
  const talk = useRef({ up: false, on: false });
  if (!talk.current.on || !talking) talk.current.up = !!mine && mine.y > FOOT_ROW && Math.abs(mine.x - FOOT_MIDDLE) < FOOT_HALF;
  talk.current.on = talking;
  const arenaProps = {
    avatars: named(game.avatars),
    arena: game.arena,
    drift: game.drift,
    maxSpeed: me?.maxSpeed ?? 0,
    receivedAt: props.receivedAt,
    lead: me ? trip : 0,
    heardAt: props.heardAt,
    off: game.off ?? 0,
    net: props.net,
    punchAt: me ? punchAt : 0,
    blendAt: me ? pressed.blend?.at ?? 0 : 0,
    impactId: shown.impactId,
    impactType: shown.impactType,
    flash: shown.flash,
    moment: game.moment,
    glance: game.glance ?? null,
    lights: game.lights ?? null,
    clock: clockOf(view, game),
    intro,
    ready: game.readyMs > 0,
    // (beside the card, or held upright, above it)
    aside: props.results ? (wide() ? { x: -0.56, y: -0.32 } : { x: 0, y: 0.3 }) : null,
    you: me ? { seat, mood: game.hot?.you ? "shock" : moodOf(mine && punching && mine.p !== "stunned" ? { ...mine, p: "punch" } : mine, faces.get(seat)) } : null,
    show: modeShow(game),
    hold: card,
    aiming: reach && !!me && wallNow() + props.serverOffset >= me.punchReadyAt,
    alike: view.level?.look ?? null
  } as const;
  return (
    <section class={`play is-mode-${game.mode}${staring(game) ? " is-stare" : ""}${me ? " is-playing" : " is-watching"}${trickster ? " is-trickster" : ""}${tip ? ` has-tip-${tip}` : ""}${game.phase === "over" ? " is-over" : ""}${props.results ? " is-done" : ""}${talk.current.up ? " talk-up" : ""}`}>
      <div class="play-arena">
        <Arena {...arenaProps} label={t(game.arena)} youLabel={t("marker")} fallback={<ArenaFallback {...arenaProps} />} />
      </div>
      <header class="play-hud">
        <IconButton icon={waits ? "pause" : "more"} label={t(waits ? "pause" : "menu")} onClick={props.onMenu} class="hud-btn" />
        <Heads view={view} game={game} />
        {you && you.trickster !== undefined && (
          <div class="hud-trick" aria-label={`${t("trickFooled")} ${you.trickster}`}>
            <Dango seat={seat} mood="sly" />
            <span>{t("trickFooled")}</span>
            <b key={you.trickster} class="tabular">{you.trickster}</b>
          </div>
        )}
        <div class="hud-time">
          {/* (烫手团子: the clock that counts is its fuse's, round whoever has it) */}
          {timed && <Stopwatch game={game} receivedAt={props.receivedAt} over={view.level?.end?.ms ?? null} last={seconds <= 10 && game.phase === "playing"} />}
          {game.mode !== "hot" && !timed && <div
            class={`hud-clock tabular${game.overtime ? " is-overtime" : seconds <= 10 && game.phase === "playing" ? " is-last" : ""}`}
            role="timer"
            aria-label={game.overtime ? t("otLabel") : t("secondsLeft", { n: seconds })}
          >
            {game.overtime ? t("otClock") : clockText(game.phase === "playing" ? seconds : 0)}
          </div>}
          {(!view.level || view.knockout) && <span class="hud-goal">{trickster && !game.overtime ? trickLine(view, you) : roundLine(view, game, true)}</span>}
          {props.net?.slow && (
            <p class="hud-line" role="status">
              <Icon name="signal" size={14} />
              {/* (to the nearest ten: it's read, not watched) */}
              <span>{props.net.uneven ? t("lineUneven") : t("lineSlow", { ms: Math.round(props.net.ms / 10) * 10 })}</span>
            </p>
          )}
          {view.you.host && !props.net?.slow && view.screens > 0 && view.speakers === 0 && (
            <p class="hud-line" role="status">
              <Icon name="sound" size={14} />
              <span>{t("tvSilent")}</span>
            </p>
          )}
          {view.level && !view.knockout && <LevelGoals key={view.round} level={view.level} playing={game.phase === "playing"} ready={game.readyMs <= 0} />}
        </div>
        {props.fullscreen && (
          <IconButton icon={props.fullscreen.on ? "exitFull" : "full"} label={t(props.fullscreen.on ? "exitFullscreen" : "fullscreen")} onClick={props.fullscreen.toggle} class="hud-btn hud-full" />
        )}
      </header>
      {card ? <ModeCard view={view} game={game} receivedAt={props.receivedAt} /> : <Ready game={game} left={ready} />}
      {game.phase === "over" && !props.results && <Victory view={view} />}
      {!!me && !trickster && game.mode !== "statues" && <Order game={game} />}
      {!ordered && !notice && <ModeLineCard line={line} />}
      <BeatCall game={game} receivedAt={props.receivedAt} home={!me && !!you?.home} />
      <ModeCallBanner call={call} />
      {/* (a word about your own punch takes the count's place) */}
      {!notice && <DrillCall drill={drill} />}
      <CalloutBanner callout={callout} />
      <OvertimeBanner shown={overtime} />
      <FooledBanner shown={fooled} />
      {trickster && game.phase === "playing" && !card && <TricksterIntro key={you?.fallen ? "out" : "in"} round={view.round} out={you?.fallen} worth={trickWorth(view, game, !!you?.fallen)} />}
      {classic && me && !trickster && game.phase === "playing" && game.readyMs <= 0 && !ordered && !tip && (atSpot || quested) && <Quest me={me} arena={game.arena} />}
      {/* (once it's off: until then its place has the count) */}
      {props.fullGuide && game.phase === "playing" && game.readyMs <= 0 && <BarsHint onMore={props.fullGuide} wait={!!tip} />}
      {/* (a word about your own punch or fall comes first) */}
      <Coach tip={notice ? null : tip} seat={seat} />
      {notice && (
        <p class={`play-notice${notice.tone === "bad" || BAD.includes(notice.key) ? " is-bad" : notice.tone === "good" || GOOD.includes(notice.key) ? " is-good" : ""}`} role="status" key={notice.id}>
          {t(notice.key, notice.vars)}
          {notice.sub && <small class="play-notice-sub">{notice.sub}</small>}
        </p>
      )}
      {game.phase === "playing" && !props.reconnecting && !card &&
        (me ? (
          <Controls key={[view.round, trickster, props.generation].join(":")} me={me} offset={props.serverOffset} send={send} drill={drill} reach={reach} onMove={onMove} plain={game.mode === "statues"} />
        ) : (
          <p class="play-watching" role="status">
            <Icon name="eye" size={18} />
            {you?.home ? t("beatHome") : watchingLine(view)}
          </p>
        ))}
      {props.children}
    </section>
  );
}
