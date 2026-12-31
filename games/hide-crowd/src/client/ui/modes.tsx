// The other ways to play (engine modes.ts) on a phone and on the big screen: what the floor has to show
// (modeFx.ts), the big calls (接住！, 砰！, 皇冠易主！, 第一个到！), 木头人's knocks and its 停！, the word
// about you, and what it all sounds like. Whose hands the dumpling is in and who wears the crown is said by
// name on every screen; which body that is, only on their own phone.
import { useEffect, useRef, useState } from "preact/hooks";
import { STOP_GRACE_MS, type Mode } from "../../engine";
import type { EventView, GameView, Play, RoomView } from "../../room/protocol";
import { callQueue } from "../callQueue";
import type { DangoMood } from "../dango";
import { freshEvents } from "../fresh";
import { other, t, type Key } from "../i18n";
import { wallNow } from "../now";
import { buzz, hushMusic, sfx } from "../sound";
import { Icon, type IconName } from "./chrome";
import { Dango, seatStyle } from "./Dango";
import type { ModeShow } from "./modeFx";

export const PLAY_NAME: Record<Play, Key> = { gauntlet: "playGauntlet", classic: "playClassic", hot: "playHot", crown: "playCrown", statues: "playStatues" };
export const PLAY_LINE: Record<Play, Key> = { gauntlet: "playGauntletLine", classic: "playClassicLine", hot: "playHotLine", crown: "playCrownLine", statues: "playStatuesLine" };
export const PLAY_ICON: Record<Play, IconName> = { gauntlet: "cup", classic: "fist", hot: "flame", crown: "crown", statues: "statue" };
/** each one's colour by its token (styles.css has the same as --mode), for a picture drawn by hand */
export const PLAY_COLOUR: Record<Play, string> = { gauntlet: "gel-amber", classic: "gel", hot: "gel-coral", crown: "gel-lemon", statues: "gel-cyan" };
/** about how long each takes (minutes) */
export const PLAY_MINUTES: Record<Play, number> = { gauntlet: 10, classic: 3, hot: 3, crown: 2, statues: 2 };
export const MODE_HOW: Record<Mode, Key> = { classic: "howClassic", hot: "howHot", crown: "howCrown", statues: "howStatues" };

/** its fuse seems to run faster over its last this long */
const HASTE_MS = 9_000;
/** 木头人: how long 走！ and 停！ stay up */
const WALK_SAID_MS = 750;
const STOP_SAID_MS = 1_250;

/** What the arena has to show of the round's mode (null: 混战, which has its own). */
export function modeShow(game: GameView): ModeShow | null {
  if (game.mode === "classic") return null;
  const { hot, crown, me } = game;
  return {
    mode: game.mode,
    mine: hot?.you && me?.heat !== undefined ? { heat: me.heat, lean: me.lean ?? null } : null,
    glow: hot && hot.body !== null ? { body: hot.body, seat: hot.seat } : null,
    haste: hot?.name ? Math.max(0, Math.min(1, 1 - hot.leftMs / HASTE_MS)) : 0,
    crowned: !!crown?.you && game.phase === "playing",
    beat: game.beat ?? null,
    marks: game.events.flatMap((event) => (MARKED.has(event.t) && event.body !== undefined ? [{ id: event.id, kind: event.t as "boom" | "glint" | "sneeze" | "caught", body: event.body }] : []))
  };
}
const MARKED = new Set<EventView["t"]>(["boom", "glint", "sneeze", "caught"]);

/** What a round is played to, under the clock. */
export function modeLine(game: GameView, stage: boolean): string | null {
  const keep = game.keep ?? 1;
  if (game.mode === "hot") return stage && keep > 1 ? t("lineHotStage", { n: keep }) : t("lineHot");
  if (game.mode === "crown") return game.crown?.goalMs ? t("lineCrown", { n: game.crown.goalMs / 1_000 }) : t("lineCrownStage", { n: keep });
  if (game.mode === "statues") return stage && keep > 1 ? t("lineStatuesStage", { n: keep }) : t("lineStatues", { n: game.beat?.laps ?? 1 });
  return null;
}

// ---------- the big calls ----------

type CallKind = "hot" | "lands" | "boom" | "crown" | "crownLands" | "home";
interface ModeCall {
  id: number;
  kind: CallKind;
  who?: string;
  whoSeat?: number;
  whom?: string;
  whomSeat?: number;
  n?: number;
  you: boolean;
  onYou: boolean;
}
const CALL_WORD: Record<CallKind, Key> = { hot: "callHot", lands: "callHotLands", boom: "callBoom", crown: "callCrown", crownLands: "callCrownLands", home: "callHome" };
const CALL_MS = 1_500;

function callOf(event: EventView): ModeCall | null {
  const base = { id: event.id, who: event.who, whoSeat: event.whoSeat, whom: event.whom, whomSeat: event.whomSeat, n: event.n, you: event.byYou, onYou: event.onYou };
  if (event.t === "hot") return { ...base, kind: event.who ? "hot" : "lands" };
  if (event.t === "crown") return { ...base, kind: event.who ? "crown" : "crownLands" };
  if (event.t === "boom") return { ...base, kind: "boom" };
  if (event.t === "home") return { ...base, kind: "home" };
  return null;
}

/** The calls, one after another, never far behind the game. */
export function useModeCalls(game: GameView, round: number): ModeCall | null {
  const { events } = game;
  const last = events.length ? events[events.length - 1].id : 0;
  const seen = useRef(last);
  const [shown, setShown] = useState<ModeCall | null>(null);
  const [queue] = useState(() => callQueue<ModeCall>((item) => setShown(item), CALL_MS, 2));
  useEffect(() => () => queue.reset(), [round]);
  useEffect(() => {
    const fresh = freshEvents(events, seen).flatMap((event) => callOf(event) ?? []);
    if (fresh.length && game.phase === "playing") queue.add(fresh);
  }, [last]);
  return game.phase === "playing" ? shown : null;
}

function Side(props: { seat?: number; mood: DangoMood; name?: string; you?: boolean; crown?: boolean; fire?: boolean }) {
  if (props.seat === undefined || !props.name) return null;
  return (
    <span class={`callout-side is-${props.mood}${props.you ? " is-you" : ""}${props.fire ? " is-burning" : ""}`} style={seatStyle(props.seat)}>
      <span class="callout-face">
        {props.fire && <Flame />}
        <Dango seat={props.seat} mood={props.mood} crown={props.crown} />
      </span>
      <small>{props.you ? t("marker") : props.name}</small>
    </span>
  );
}

/** Fire, as the calls and the top bar draw it. */
export function Flame() {
  return (
    <svg class="flame" viewBox="0 0 64 72" aria-hidden="true">
      <path class="flame-edge" d="M32 2c4 12 22 20 25 40c2 16-10 28-25 28S5 58 7 42C9 30 17 27 18 16c6 3 9 8 9 14c4-7 7-16 5-28z" />
      <path class="flame-core" d="M33 28c2 9 12 13 12 25c0 8-6 13-13 13s-13-5-13-12c0-9 7-11 8-19c3 3 4 6 4 9c2-4 3-9 2-16z" />
    </svg>
  );
}

export function ModeCallBanner(props: { call: ModeCall | null; tv?: boolean }) {
  const { call } = props;
  if (!call) return null;
  const { kind, who, whom, n = 0 } = call;
  const word = kind === "home" && n === 1 ? t("callHomeFirst") : t(CALL_WORD[kind], { n });
  const under = kind === "home" && n === 1 ? other("callHomeFirst") : other(CALL_WORD[kind], { n });
  const why = kind === "boom" && whom ? t(n > 0 ? "callBoomLeft" : "callBoomOut", { name: call.onYou ? t("marker") : whom, n }) : null;
  // (handed on, or taken: who did it on the left, whose it is now on the right; else just the one it's about)
  const passed = kind === "hot" || kind === "crown";
  return (
    <div class={`callout is-mode is-${kind}${call.you ? " is-you" : ""}${call.onYou ? " is-on-you" : ""}${props.tv ? " is-tv" : ""}`} role="status" key={call.id}>
      {passed && <Side seat={call.whoSeat} mood="happy" name={who} you={call.you} crown={kind === "crown"} />}
      {kind === "home" && <Side seat={call.whoSeat} mood="happy" name={who} you={call.you} crown={n === 1} />}
      <span class="callout-mid">
        <strong class="callout-call">{word}</strong>
        {why && <span class="callout-why">{why}</span>}
        <span class="callout-other" aria-hidden="true">
          {under}
        </span>
      </span>
      {kind !== "home" && <Side seat={call.whomSeat} mood={kind === "crownLands" ? "happy" : kind === "crown" ? "dizzy" : "shock"} name={whom} you={call.onYou} crown={kind === "crownLands"} fire={kind === "hot" || kind === "lands"} />}
    </div>
  );
}

// ---------- 木头人: its knocks, 停！ and 走！ ----------

/** How far into what the big dumpling is doing this screen is (ms). */
const beatInto = (game: GameView, receivedAt: number) => (game.beat ? game.beat.sinceMs + Math.max(0, wallNow() - receivedAt) : 0);

/** Everyone must stand still now: the edges of the screen glow. */
export const staring = (game: GameView) => game.phase === "playing" && game.readyMs <= 0 && game.beat?.phase === "stop";

const KNOCK: readonly Key[] = ["drill1", "drill2", "drill3"];

/** What the big dumpling says, in a bubble beside it: 一, 二, 三 at its knocks, then 停！; and 走！ as it looks away. */
export function BeatCall(props: { game: GameView; receivedAt: number; home?: boolean; tv?: boolean }) {
  const { game } = props;
  const beat = game.beat;
  if (!beat || game.phase !== "playing" || game.readyMs > 0) return null;
  const into = beatInto(game, props.receivedAt);
  const extra = props.tv ? " is-tv" : "";
  if (beat.phase === "call") {
    const knock = Math.min(2, Math.floor((into / (beat.callMs ?? 1_200)) * 3));
    return (
      <p class={`beat-say is-knock${extra}`} key={`${beat.n}-${knock}`} aria-hidden="true">
        <span>{t(KNOCK[knock])}</span>
      </p>
    );
  }
  if (beat.phase === "stop") {
    if (into > STOP_SAID_MS) return null;
    return (
      <p class={`beat-say is-stop${extra}`} key={`${beat.n}-stop`} role="status">
        <span>{t("beatStop")}</span>
      </p>
    );
  }
  if (into > WALK_SAID_MS || props.home) return null;
  return (
    <p class={`beat-say is-walk${extra}`} key={`${beat.n}-walk`} role="status">
      <span>{t("beatGo")}</span>
    </p>
  );
}

// ---------- the line about you ----------

const LINE_MS = 2_800;

interface Line {
  key: string;
  icon: IconName;
  what: string;
  why?: string;
  tone?: "good" | "bad" | "danger" | "hot";
}

/** Where things stand for this phone, for a moment as they change: whose hands it's in, whose head it's on, that you're out. */
export function useModeLine(game: GameView): Line | null {
  const { hot, crown } = game;
  const you = !!(hot?.you || crown?.you);
  const state = game.phase !== "playing" || game.readyMs > 0 ? "" : hot ? `hot-${hot.name === null ? "none" : hot.seat}` : crown ? `crown-${crown.name === null ? "none" : crown.seat}` : "";
  const [since, setSince] = useState({ state: "", at: 0 });
  useEffect(() => setSince({ state, at: wallNow() }), [state]);
  // (your crown has just glinted: move)
  const glint = [...game.events].reverse().find((event) => event.t === "glint");
  const glinted = useRef(glint?.id ?? 0);
  const [flashed, setFlashed] = useState(0);
  useEffect(() => {
    if (!glint || glint.id <= glinted.current) return;
    glinted.current = glint.id;
    if (crown?.you) setFlashed(wallNow());
  }, [glint?.id]);
  if (!state || !game.me || game.me.trickster) return null;
  const fresh = since.state !== state || wallNow() - since.at < LINE_MS;
  if (hot) {
    if (you && fresh) return { key: `mine-${state}`, icon: "flame", what: t("hotYou"), why: t("hotYouWhy"), tone: "hot" };
    if (you && game.me.lean === null && (game.me.heat ?? 0) > 0) return { key: "close", icon: "flame", what: t("hotClose"), tone: "hot" };
    if (you || !fresh) return null;
    return hot.name === null ? { key: state, icon: "flame", what: t("hotNobody"), why: t("hotNobodyWhy") } : { key: state, icon: "flame", what: t("hotThem", { name: hot.name }), why: t("hotThemWhy") };
  }
  if (crown) {
    if (you && wallNow() - flashed < 1_600) return { key: `glint-${flashed}`, icon: "burst", what: t("crownYouWhy"), tone: "danger" };
    if (!fresh) return null;
    if (you) return { key: `mine-${state}`, icon: "crown", what: t("crownYou"), tone: "good" };
    return crown.name === null ? { key: state, icon: "crown", what: t("crownNobody"), why: t("crownNobodyWhy") } : { key: state, icon: "crown", what: t("crownThem", { name: crown.name }), why: t("crownThemWhy") };
  }
  return null;
}

export function ModeLineCard(props: { line: Line | null }) {
  const { line } = props;
  if (!line) return null;
  return (
    <p class={`order is-line${line.tone ? ` is-${line.tone}` : ""}`} role="status" key={line.key}>
      <span class="order-icon">
        <Icon name={line.icon} size={22} />
      </span>
      <span class="order-text">
        <strong>{line.what}</strong>
        {line.why && <small>{line.why}</small>}
      </span>
    </p>
  );
}

/** The word on your own phone about something you did, or that was done to you (Play.tsx useNotice). */
export function modeNotice(event: EventView, mode: Mode): { key: Key; vars?: Record<string, string | number>; good?: boolean; bad?: boolean } | null {
  const name = event.name ?? "?";
  switch (event.t) {
    case "shove":
      if (event.byYou) return { key: mode === "statues" ? "noteShoveWalk" : mode === "crown" ? "noteShoveCrown" : "noteShove", vars: { name }, good: mode === "statues" };
      return { key: mode === "statues" ? "noteShovedWalk" : "noteShoved", vars: { name }, bad: true };
    case "sneeze":
      return event.byYou ? { key: "noteSneeze", bad: true } : null;
    case "caught":
      return event.byYou ? { key: "noteCaught", bad: true } : null;
    case "lap":
      return event.byYou ? { key: "noteLap", vars: { n: event.n ?? 1 }, good: true } : null;
    case "hot":
      return event.byYou ? { key: "noteHotOn", good: true } : null;
    case "crown":
      return event.onYou && event.who ? { key: "noteCrownLost", vars: { name: event.who }, bad: true } : null;
    default:
      return null;
  }
}

/** 木头人 on the big screen: whoever has just moved, by name, down the side. */
export function CaughtList(props: { events: readonly EventView[] }) {
  const [list, setList] = useState<{ id: number; name: string; seat: number }[]>([]);
  const last = props.events.length ? props.events[props.events.length - 1].id : 0;
  const seen = useRef(last);
  useEffect(() => {
    const fresh = freshEvents(props.events as EventView[], seen).filter((event) => event.t === "caught" && event.who);
    if (!fresh.length) return;
    const added = fresh.map((event) => ({ id: event.id, name: event.who!, seat: event.whoSeat ?? 0 }));
    setList((before) => [...before, ...added].slice(-5));
    const timer = window.setTimeout(() => setList((before) => before.filter((item) => !added.some((mine) => mine.id === item.id))), 2_600);
    return () => window.clearTimeout(timer);
  }, [last]);
  if (!list.length) return null;
  return (
    <ul class="caught-list">
      {list.map((item) => (
        <li key={item.id} style={seatStyle(item.seat)}>
          <Dango seat={item.seat} mood="dizzy" />
          {t("caughtWho", { name: item.name })}
        </li>
      ))}
    </ul>
  );
}

// ---------- what it sounds like ----------

/** The fuse's ticks: slow at first, then faster and faster (ms between them, with this long to go). */
export const fuseGap = (leftMs: number) => (leftMs > 12_000 ? 1_000 : leftMs > 6_000 ? 500 : leftMs > 2_500 ? 250 : 125);

/** `screen`: the big screen (everything); on a phone the buzzes for its own things, and everything it sounds like when there is no big screen (`alone`). */
export function useModeSounds(view: RoomView, game: GameView, receivedAt: number, options: { screen: boolean; alone: boolean }): void {
  const all = options.screen || options.alone;
  const playing = game.phase === "playing" && game.mode !== "classic";

  // what has just happened
  const last = game.events.length ? game.events[game.events.length - 1].id : 0;
  const seen = useRef(last);
  useEffect(() => {
    const fresh = freshEvents(game.events, seen);
    if (game.mode === "classic") return;
    for (const event of fresh) {
      const mine = event.byYou || event.onYou;
      if (!all && !mine && event.t !== "boom" && event.t !== "glint") continue;
      if (event.t === "hot") {
        if (event.who) sfx.bonk();
        sfx.hot(!!event.who);
        if (event.onYou) buzz([60, 40, 60, 40, 120]);
        else if (event.byYou) buzz([30, 30, 30]);
      } else if (event.t === "boom") {
        sfx.boom();
        if (event.onYou) buzz([200, 60, 260]);
      } else if (event.t === "crown") {
        if (event.who) sfx.bonk();
        sfx.crown(!!event.who);
        if (mine) buzz([30, 40, 70]);
      } else if (event.t === "glint") {
        if (all || game.crown?.you) sfx.glint();
        if (game.crown?.you) buzz(40);
      } else if (event.t === "shove") {
        sfx.bonk();
        sfx.thud(0.33);
        if (event.onYou) buzz([40, 50, 90]);
      } else if (event.t === "sneeze") {
        sfx.sneeze();
        if (event.byYou) buzz([30, 60, 60]);
      } else if (event.t === "caught") {
        sfx.caught(event.byYou);
        if (event.byYou) buzz([80, 60, 160]);
      } else if (event.t === "lap" || event.t === "home") {
        sfx.home(event.t === "home");
        if (event.byYou) buzz([30, 40, 60]);
      }
    }
  }, [last]);

  // the fuse, ticking by its own clock (the frames come often, but not on its beat)
  const hot = game.hot;
  const burning = playing && !!hot?.name;
  const near = !!hot?.you;
  const fuseEnds = useRef(0);
  fuseEnds.current = hot ? receivedAt + hot.leftMs : 0;
  useEffect(() => {
    if (!burning || (!all && !near)) return;
    let timer = 0;
    const tick = () => {
      const left = fuseEnds.current - wallNow();
      if (left > 60) {
        sfx.fuse(Math.max(0, Math.min(1, 1 - left / HASTE_MS)), near);
        if (near && left < 5_000) buzz(14);
      }
      timer = window.setTimeout(tick, fuseGap(left));
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [burning, near, all, hot?.seat]);

  // the big dumpling: its knocks, the tock as it turns, and the music gone while it looks
  const beat = playing && game.readyMs <= 0 ? game.beat : undefined;
  const phase = beat?.phase;
  useEffect(() => {
    if (!phase || !beat) return;
    const into = beatInto(game, receivedAt);
    if (phase === "call") sfx.knocks(beat.callMs ?? 1_200, into);
    else if (phase === "stop") {
      sfx.stare();
      buzz(50);
    } else if (beat.n > 0) sfx.walkOn();
    hushMusic(phase === "stop");
    return () => hushMusic(false);
  }, [phase, beat?.n]);
}

/** 木头人: how much of the grace is left once it has turned (for the flat arena, and the tests): 1 at the turn, 0 once a stick still held is seen. */
export const graceLeft = (game: GameView, receivedAt: number) => (game.beat?.phase === "stop" ? Math.max(0, 1 - beatInto(game, receivedAt) / STOP_GRACE_MS) : 1);
