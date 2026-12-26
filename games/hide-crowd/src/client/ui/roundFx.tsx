// What a round sounds like, and the crowd's moments on screen. On a phone: your own punches, hits and
// spills, your bites at the night market's stalls, the ferry horn, the bike's bell and its crash, the
// busker, the transit hall's lights going out, the gong, the stage's count, the follow spot, the
// firecrackers or the fireworks, the last five seconds, the whistle and the fanfare. On the big screen (and
// in practice): every punch, hit and bite in the room, and a light loop for the place. And the
// theatre's drill, counted big in the middle of the screen.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { BLACKOUT_MS, DRILL_BEAT_MS, DRILL_GO_MS, DRILL_MS, DRILL_WINDOW, MATCH_MS, PUNCH_WINDUP_MS, SPOT_MS, THIN_MS, runCall, type ArenaId, type Mode, type TagCall } from "../../engine";
import type { AvatarView, AwardView, EventView, GameView, RoomView } from "../../room/protocol";
import { other, t, type Key } from "../i18n";
import { callQueue } from "../callQueue";
import type { DangoMood } from "../dango";
import { freshEvents } from "../fresh";
import { wallNow } from "../now";
import { buzz, installAudioUnlock, loadVoices, say, setMusicMood, sfx, startMusic, stopMusic, type MusicMood } from "../sound";
import { Icon, type IconName } from "./chrome";
import { Dango, seatStyle } from "./Dango";
import { QUESTS } from "./quest";
import { CLOSE_AFTER_MS } from "./useLanded";

/** the round's last this many seconds, the music is tense */
const TENSE_S = 30;

export function useRoundSounds(game: GameView, seconds: number, options: { screen: boolean; music: boolean; final?: boolean; won?: boolean }) {
  const { screen, music } = options;
  // the whistle and the place's loop, while the round is on
  useEffect(() => {
    installAudioUnlock();
    if (game.phase !== "playing") return;
    if (music) startMusic(game.arena);
    return () => stopMusic();
  }, [game.phase, game.arena, music]);
  const started = game.phase === "playing" && game.readyMs <= 0;
  useEffect(() => {
    if (started) sfx.whistle();
  }, [started]);

  // the loop follows the round: tense for its last half minute, a heartbeat in overtime, bigger in a final
  const mood: MusicMood = game.overtime ? "overtime" : game.phase === "playing" && seconds > 0 && seconds <= TENSE_S ? "tense" : "calm";
  useEffect(() => {
    if (music && game.phase === "playing") setMusicMood(mood, !!options.final);
  }, [mood, music, game.phase, !!options.final]);

  // someone won: as the crowd rounds on them (party.ts) it cheers, and the screen with the music plays
  // the ring a dance tune; not for whoever opens the page on results already up
  const played = useRef(false);
  if (game.phase === "playing") played.current = true;
  const won = game.phase === "over" && !!options.won;
  useEffect(() => {
    if (!won || !played.current) return;
    const cheer = window.setTimeout(() => sfx.cheer(screen ? 1 : 0.55), CLOSE_AFTER_MS - 250);
    const tune = music ? window.setTimeout(() => startMusic(game.arena, true), CLOSE_AFTER_MS + 500) : 0;
    return () => {
      window.clearTimeout(cheer);
      window.clearTimeout(tune);
      stopMusic();
    };
  }, [won, music, screen]);

  // the round's last half minute: a chime as the crowd starts to leave
  useEffect(() => {
    if (game.thinning) sfx.thinning();
  }, [game.thinning]);

  // the transit hall: a light switch pulled, its lever's clack on the big screen (its puller's phone
  // hears it from the event, below; it's the only one told)
  const pulled = game.lights ? game.lights.box : -1;
  useEffect(() => {
    if (screen && pulled >= 0 && (game.lights?.sinceMs ?? Infinity) < 1_000) sfx.lever();
  }, [pulled, screen]);

  // what just happened
  const seen = useRef(game.events.length ? game.events[game.events.length - 1].id : 0);
  useEffect(() => {
    const fresh = freshEvents(game.events, seen);
    if (!fresh.length) return;
    for (const event of fresh) {
      if (event.t === "over") {
        sfx.fanfare();
        stopMusic();
      } else if (event.t === "tag" && (screen || event.byYou)) {
        sfx.bonk();
        sfx.thud(0.33);
      } else if (event.t === "tag" && event.onYou) {
        sfx.spotted();
        sfx.thud(0.35);
        buzz([40, 50, 90]);
      } else if (event.t === "foul" && event.onYou) {
        sfx.thud(0.35);
        buzz([40, 50, 90]);
      } else if (event.t === "foul" && (screen || event.byYou)) {
        sfx.oops();
        sfx.thud(0.32);
        if (event.byYou) buzz([30, 50, 30, 50, 30]);
      } else if (event.t === "fooled" && (screen || event.byYou)) {
        // (a trickster drew a punch: it falls like a passer-by, and the room hears the sad trombone)
        sfx.thud(0.32);
        sfx.fooled();
        if (event.byYou) buzz(30);
      } else if (event.t === "fooled" && event.onYou) {
        sfx.thud(0.3);
        sfx.fooledThem();
        buzz([20, 30, 20]);
      } else if (event.t === "bite" && (screen || event.byYou)) {
        sfx.bite(event.stall ?? 0, game.arena);
        if (event.byYou) buzz(20);
      } else if (event.t === "feast" && (screen || event.byYou)) {
        sfx.feast();
        if (event.byYou) buzz([30, 40, 30]);
      } else if (event.t === "bike") {
        // the seawall's bike knocked someone down: everyone hears it (anyone can be in its way)
        sfx.crash();
        if (event.onYou) buzz([40, 50, 90]);
      } else if (event.t === "decoy" && event.byYou) {
        // (only its maker hears of a distraction)
        sfx.psst();
      } else if (event.t === "lights" && event.byYou) {
        sfx.lever();
        buzz(24);
      }
    }
  }, [game.events]);

  // a punch thrown, on the big screen: anyone's (it sees them all anyway), one whoosh however many at once
  // (the drill's whole crowd has its own, in the count's sound). A phone's own is heard as it's pressed (Play)
  const poses = useRef<string[]>([]);
  const moment = game.moment?.kind ?? null;
  useEffect(() => {
    if (!screen) return;
    let thrown = false;
    game.avatars.forEach((avatar, index) => {
      const before = poses.current[index];
      if (avatar.p === "windup" && before !== "windup" && before !== undefined && moment !== "drill") thrown = true;
      poses.current[index] = avatar.p;
    });
    if (thrown) sfx.whoosh();
  }, [game.avatars, screen]);

  // the ferry horn, the bike's bell, the busker, the lights going out, the gong, the stage's count, the
  // follow spot, the firecrackers, the fireworks
  useEffect(() => {
    if (moment === "horn") sfx.horn();
    if (moment === "bike") sfx.bell(game.moment?.bike?.sinceMs ?? 0);
    if (moment === "dance") sfx.busker();
    if (moment === "blackout") sfx.lightsOut(Math.max(0, BLACKOUT_MS - (game.moment?.endsInMs ?? BLACKOUT_MS)));
    if (moment === "gong") sfx.gong();
    if (moment === "spot") sfx.spot(Math.max(0, SPOT_MS - (game.moment?.endsInMs ?? SPOT_MS)));
    if (moment === "drill") sfx.drill(Math.max(0, DRILL_MS - (game.moment?.endsInMs ?? DRILL_MS)));
    if (moment === "crackers") sfx.crackers((game.moment?.crackers ?? []).map((cracker) => ({ landsInMs: cracker.landsInMs, bangsInMs: cracker.bangsInMs })));
    if (moment === "fireworks") sfx.fireworks();
  }, [moment]);

  // the last five seconds
  useEffect(() => {
    if (game.phase === "playing" && seconds > 0 && seconds <= 5) sfx.tick(seconds === 1);
  }, [seconds]);
}

/** a screen that shows a round within this long of its start opens on the camera's sweep (Arena3D) */
export const INTRO_WINDOW_MS = 2_500;

type Blow = "tag" | "foul" | "swing" | "hide" | "blast" | "bike" | "over";
/** what each event does to whoever it happened to: a blow, and which kind (missing: nothing anyone falls from) */
const BLOWS: Partial<Record<EventView["t"], Blow>> = {
  tag: "tag",
  foul: "foul",
  // (a punch a trickster drew falls just as a punch on a passer-by does)
  fooled: "foul",
  swing: "swing",
  hide: "hide",
  blast: "blast",
  bike: "bike",
  over: "over",
  // (the other ways to play: handed on or taken as a tag is; knocked down for nothing, or seen moving; 砰！ has its own shake)
  hot: "tag",
  crown: "tag",
  shove: "foul",
  caught: "foul",
  boom: "blast"
};

/**
 * What the arena shows of the round's events: the latest blow (the shake, how a body falls), and the
 * night market's latest stall tasted (it lights up for everyone), with whether that bite was a feast.
 */
export function arenaEvents(game: GameView): { impactId: number; impactType: Blow; flash: { id: number; stall: number; feast: boolean } | null } {
  let blow: EventView | undefined;
  let bite: EventView | undefined;
  let feast = 0;
  for (let index = game.events.length - 1; index >= 0 && (!blow || !bite); index--) {
    const event = game.events[index];
    if (event.t === "bite") bite ??= event;
    else if (event.t === "feast") feast = bite ? feast : event.id;
    // (the dumpling or the crown landing out of nowhere is no blow)
    else if (BLOWS[event.t] && !((event.t === "hot" || event.t === "crown") && !event.who)) blow ??= event;
  }
  return {
    impactId: blow?.id ?? 0,
    impactType: (blow && BLOWS[blow.t]) ?? "swing",
    flash: bite ? { id: bite.id, stall: bite.stall ?? 0, feast: feast > bite.id } : null
  };
}

const MOMENT: Record<NonNullable<GameView["moment"]>["kind"], { text: Key; icon: IconName }> = {
  horn: { text: "momentHorn", icon: "ship" },
  bike: { text: "momentBike", icon: "bike" },
  dance: { text: "momentDance", icon: "note" },
  blackout: { text: "momentBlackout", icon: "bulb" },
  gong: { text: "momentGong", icon: "gong" },
  drill: { text: "momentDrill", icon: "fist" },
  spot: { text: "momentSpot", icon: "spot" },
  crackers: { text: "momentCrackers", icon: "cracker" },
  fireworks: { text: "momentFireworks", icon: "firework" }
};

export const MOMENT_ICON = Object.fromEntries(Object.entries(MOMENT).map(([kind, { icon }]) => [kind, icon])) as Record<keyof typeof MOMENT, IconName>;

/** How long the "the crowd is leaving" pill shows. */
const THINNING_SHOWN_MS = 5_000;

/**
 * The round's last half minute has started, the crowd is leaving (engine THIN_MS): said for a few
 * seconds, as soon as no moment's banner is up (a ferry's horn can sound just then, and goes first).
 */
export function useThinningNews(game: GameView): boolean {
  const since = useRef<number | null>(null);
  const ready = game.phase === "playing" && game.thinning && !game.moment;
  if (!game.thinning) since.current = null;
  else if (ready && since.current === null) since.current = wallNow();
  // (the room's frames come many times a second while a round is on, so this is looked at often enough)
  return ready && since.current !== null && wallNow() - since.current < THINNING_SHOWN_MS;
}

/** On the big screen: the whole crowd stops, or starts to leave: say why, while it lasts (a phone has its short order: Order.tsx). */
export function MomentBanner(props: { game: GameView; tv?: boolean; idle?: ComponentChildren }) {
  const moment = props.game.moment;
  const thinning = useThinningNews(props.game);
  if (props.game.phase !== "playing") return null;
  if (thinning) {
    return (
      <p class={`moment-banner${props.tv ? " is-tv" : ""}`} role="status" key="thinning">
        <Icon name="leave" size={props.tv ? 34 : 20} />
        <span>{t("thinning", { n: THIN_MS / 1_000 })}</span>
      </p>
    );
  }
  if (!moment) return <>{props.idle ?? null}</>;
  return (
    <p class={`moment-banner${props.tv ? " is-tv" : ""}`} role="status" key={moment.kind}>
      <Icon name={MOMENT[moment.kind].icon} size={props.tv ? 34 : 20} />
      <span>{t(MOMENT[moment.kind].text)}</span>
    </p>
  );
}

export interface Drill {
  /** the count: 0, 1, 2 for 三, 二, 一, then 3 for the call (出拳！) */
  beat: number;
  /** a punch pressed now lands with the crowd's (from the call until the window closes) */
  cue: boolean;
}

/** How far into the theatre's drill this screen is (ms), or null outside one. */
export function drillElapsed(game: GameView, receivedAt: number, at = wallNow()): number | null {
  if (game.phase !== "playing" || game.moment?.kind !== "drill") return null;
  return DRILL_MS - game.moment.endsInMs + Math.max(0, at - receivedAt);
}

/** a punch pressed this long into the drill still lands inside the crowd's window (it lands a wind-up later) */
const CUE_ENDS = DRILL_WINDOW[1] - PUNCH_WINDUP_MS;
/** (the cue lights a moment before the call: a thumb takes that long to come down) */
const CUE_STARTS = DRILL_GO_MS - 120;

/**
 * The theatre's drill as this screen counts it, on the beat: the room's frames come often but not on
 * the beat, so it wakes itself on each one (and when the punch's window closes).
 */
export function useDrill(game: GameView, receivedAt: number): Drill | null {
  const [, wake] = useState(0);
  const elapsed = drillElapsed(game, receivedAt);
  useEffect(() => {
    if (elapsed === null) return;
    const next = [DRILL_BEAT_MS, DRILL_BEAT_MS * 2, CUE_STARTS, DRILL_GO_MS, CUE_ENDS, DRILL_MS].find((mark) => mark > elapsed);
    if (next === undefined) return;
    const timer = window.setTimeout(() => wake((n) => n + 1), next - elapsed + 4);
    return () => window.clearTimeout(timer);
  });
  if (elapsed === null || elapsed >= DRILL_MS) return null;
  return { beat: Math.min(3, Math.floor(Math.max(0, elapsed) / DRILL_BEAT_MS)), cue: elapsed >= CUE_STARTS && elapsed < CUE_ENDS };
}

const COUNT: readonly Key[] = ["drill3", "drill2", "drill1", "drillGo"];

/** The stage's count, big in the middle: 三, 二, 一 in a disc, then 出拳！ in the gel (the banner says it in words). */
export function DrillCall(props: { drill: Drill | null; tv?: boolean }) {
  if (!props.drill) return null;
  const { beat } = props.drill;
  return (
    <p class={`drill-call${beat === 3 ? " is-go" : ""}${props.tv ? " is-tv" : ""}`} aria-hidden="true" key={beat}>
      <span>{t(COUNT[beat])}</span>
    </p>
  );
}

/** What the announcer can call: a tag's call (engine TagCall), or a shutdown said before it. */
export type CallName = TagCall | "shutdown";

export const CALL: Record<CallName, Key> = {
  first: "callFirst",
  kill: "callKill",
  double: "callDouble",
  triple: "callTriple",
  quadra: "callQuadra",
  penta: "callPenta",
  spree: "callSpree",
  rampage: "callRampage",
  unstoppable: "callUnstoppable",
  godlike: "callGodlike",
  legendary: "callLegendary",
  shutdown: "callShutdown"
};
/** How big a moment each call is: its sound, from a kill or a first blood up to a penta. */
const TIER: Record<CallName, number> = { kill: 1, first: 1, double: 1, spree: 2, triple: 2, shutdown: 2, rampage: 3, quadra: 3, unstoppable: 3, penta: 4, godlike: 4, legendary: 4 };
/** How long a call stays up (its CSS fades it out over the last --dur-exit). */
const CALL_MS = 1_900;
/** At most this many calls wait their turn: the announcer never falls far behind the game. */
const CALLS_WAITING = 3;

export interface Callout {
  call: CallName;
  who?: string;
  /** their colours, with the names */
  whoSeat?: number;
  whomSeat?: number;
  /** a tag's own call: whom they got ("谁杀了谁"; a shutdown says whose run in its line below) */
  whom?: string;
  you: boolean;
  /** this phone's player was the one spotted */
  onYou?: boolean;
  id: number;
  /** a shutdown: whose run it ended (终结了 Mia 的三连杀) */
  sub?: string;
}

/** A run that was ended, by name: 二连杀 to 五连杀, a longer one by its number. */
function runName(streak: number): string {
  const call = runCall(streak);
  return call ? t(CALL[call]) : t("callRunOf", { n: streak });
}

/**
 * The announcer, by the rules of Honor of Kings and League of Legends (Steve, 2026-11-25, and every
 * tag since 2026-12-04): every tag is called on every screen for a moment with who got whom (first
 * blood, then by the tagger's tags this round: a clean run 二连杀 up to 五连杀, or by the count 大杀特杀
 * up to 天下无双, engine tagCall), a shutdown (终结) first when it ended someone's run, one call after
 * another; and said: the announcer's voice (`say`) on the big screen for every call, on a phone for
 * the calls about it (its tags, or a tag on it), or for every call when the room has no big screen
 * that can be heard (`hears.screens`: the view's `speakers`; a phone plays only its own things beside
 * one that can). Before the voice has loaded, the synthesised stinger instead. The one who made it
 * feels it too.
 */
export function useCallout(events: readonly EventView[], hears: { screen: boolean; screens: number }, round: number, session: number, finished: boolean): Callout | null {
  const last = events.length ? events[events.length - 1].id : 0;
  const seen = useRef(last);
  const [shown, setShown] = useState<Callout | null>(null);
  const hearing = useRef(hears);
  hearing.current = hears;
  const [queue] = useState(() => callQueue<{ callout: Callout; mine: boolean }>((item) => {
    if (!item) return setShown(null);
    setShown(item.callout);
    // (and if the sound was only unlocked since the round began, or a line didn't come, it loads now)
    loadVoices();
    const ears = hearing.current;
    if (ears.screen || item.mine || ears.screens === 0) {
      if (!say(item.callout.call)) sfx.callout(TIER[item.callout.call]);
    }
    if (item.callout.you && item.callout.call !== "shutdown") buzz([20, 40, 20, 40, 70]);
  }, CALL_MS, CALLS_WAITING));
  useEffect(() => { loadVoices(); }, []);
  // Allow the last live call during landing, then yield to replay or results.
  useEffect(() => () => queue.reset(), [round, session, finished]);
  useEffect(() => {
    const fresh = freshEvents(events, seen);
    if (!fresh.length || finished) return;
    const waiting: { callout: Callout; mine: boolean }[] = [];
    for (const event of fresh) {
      if (!event.call) continue;
      const mine = event.byYou || event.onYou;
      if (event.ended) {
        waiting.push({
          callout: { call: "shutdown", who: event.who, whoSeat: event.whoSeat, whomSeat: event.whomSeat, you: event.byYou, onYou: event.onYou, id: event.id * 2, sub: t("callShutdownOf", { name: event.whom ?? "?", run: runName(event.ended) }) },
          mine
        });
      }
      waiting.push({ callout: { call: event.call, who: event.who, whom: event.whom, whoSeat: event.whoSeat, whomSeat: event.whomSeat, you: event.byYou, onYou: event.onYou, id: event.id * 2 + 1 }, mine });
    }
    if (waiting.length) queue.add(waiting);
  }, [last, finished]);
  return shown;
}

/** A knockout's announcer, as its final starts: "Final round!" on the big screen and the finalists' phones. */
export function useFinalCall(view: RoomView, screen: boolean): void {
  const final = !!view.knockout?.final && view.game?.phase === "playing" && (screen || !!view.game.me);
  useEffect(() => {
    if (!final) return;
    loadVoices();
    say("final");
  }, [final ? view.round : 0]);
}

/**
 * A knockout's announcer, once a stage's results are up (call it where they show): a phone's own lot
 * (Qualified, Eliminated, Champion), and after the final, the big screen's "Champion!". Once a round.
 */
export function useLotCall(view: RoomView, screen: boolean): void {
  const knockout = view.result?.knockout;
  const lot = !knockout
    ? null
    : screen
      ? knockout.done && knockout.champion
        ? "champion"
        : null
      : knockout.you === "champion"
        ? "champion"
        : knockout.you === "through" || knockout.you === "back"
          ? "qualified"
          : knockout.you === "out"
            ? "eliminated"
            : null;
  useEffect(() => {
    if (lot) say(lot);
  }, [lot ? `${view.result?.round}-${lot}` : ""]);
}

/** The big screen's results: says the knockout's lot as they show (a hook can't sit behind the TV's condition). */
export function LotCall(props: { view: RoomView }) {
  useLotCall(props.view, true);
  return null;
}

/**
 * A trickster (捣蛋鬼) drew a punch: on the big screen (and a phone with no big screen in the room),
 * 被骗了！ in the middle for a moment, with the trickster's name (never who threw it).
 */
export function useFooledCall(round: number, events: EventView[], options: { screen: boolean; screens: number }): { id: number; who: string; seat?: number } | null {
  const [shown, setShown] = useState<{ id: number; who: string; seat?: number } | null>(null);
  const seen = useRef(events.length ? events[events.length - 1].id : 0);
  const latest = events.length ? events[events.length - 1].id : 0;
  useEffect(() => setShown(null), [round]);
  useEffect(() => {
    const fresh = freshEvents(events, seen);
    if (!fresh.length) return;
    if (!options.screen && options.screens > 0) return;
    const event = [...fresh].reverse().find((item) => item.t === "fooled");
    if (!event) return;
    setShown({ id: event.id, who: event.who ?? "", seat: event.whoSeat });
  }, [latest]);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown((now) => (now?.id === shown.id ? null : now)), FOOLED_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [shown?.id]);
  return shown;
}

/** How long 被骗了！ stays up. */
const FOOLED_SHOWN_MS = 2_000;

export function FooledBanner(props: { shown: { id: number; who: string; seat?: number } | null; tv?: boolean }) {
  if (!props.shown) return null;
  return (
    <div class={`callout is-fooled${props.tv ? " is-tv" : ""}`} role="status" key={props.shown.id}>
      <CalloutSide seat={props.shown.seat} mood="sly" name={props.shown.who} />
      <span class="callout-mid">
        <strong class="callout-call">{t("fooledCall")}</strong>
        <span class="callout-other" aria-hidden="true">
          {other("fooledCall")}
        </span>
      </span>
      {props.shown.who && <span class="sr-only">{t("fooledWho", { name: props.shown.who })}</span>}
    </div>
  );
}

/** Once a round is over the bodies carry names: a trickster's says so (捣蛋鬼 Ann). */
export function named(avatars: AvatarView[]): AvatarView[] {
  if (!avatars.some((avatar) => avatar.k)) return avatars;
  return avatars.map((avatar) => (avatar.k && avatar.n !== undefined ? { ...avatar, n: t("tricksterName", { name: avatar.n }) } : avatar));
}

/** the other ways to play have no clock to watch, or a far off one: about how long each lasts by itself, and as a stage of 淘汰挑战赛 */
const LASTS_ABOUT: Record<Mode, readonly [number, number]> = { classic: [MATCH_MS, 90_000], hot: [150_000, 80_000], crown: [110_000, 75_000], statues: [110_000, 75_000] };

export interface RoundClock {
  leftMs: number;
  wholeMs: number;
  last: boolean;
  overtime: boolean;
  /** a gauntlet's stage: its share of the day */
  part?: [number, number];
}

/** The round's clock as the arena's light reads it (daylight.ts): a match's last place and a knockout's final start late in the day. */
export function clockOf(view: RoomView, game: GameView): RoundClock {
  const { match, knockout } = view;
  const stage = knockout?.modes ? knockout : null;
  const wholeMs = LASTS_ABOUT[game.mode][stage ? 1 : 0];
  return {
    leftMs: game.mode === "classic" && !stage ? game.remainingMs : wholeMs - Math.max(0, game.intoMs),
    wholeMs,
    last: !!knockout?.final || (!!match && match.of > 1 && match.index >= match.of),
    overtime: !!game.overtime,
    // (a level that's played after dark: the end of the day from the start)
    ...(stage ? { part: [(stage.stage - 1) / stage.stages, stage.stage / stage.stages] as [number, number] } : view.level?.twists.includes("dark") ? { part: [0.9, 1] as [number, number] } : {})
  };
}

/**
 * Overtime, as it starts: a banner in the middle (加时赛！ and why) for a few seconds on every screen,
 * and the announcer's "Overtime!" on the big screen and the phones of those still playing.
 */
export function useOvertimeCall(round: number, game: GameView, final: boolean, screen: boolean): { id: number; final: boolean } | null {
  const event = [...game.events].reverse().find((item) => item.t === "overtime");
  const [shown, setShown] = useState<{ id: number; final: boolean } | null>(null);
  const seen = useRef(event?.id ?? 0);
  useEffect(() => setShown(null), [round]);
  useEffect(() => {
    // (numbered below the last seen: another round's, as in freshEvents)
    if (event && event.id < seen.current) seen.current = 0;
    if (!event || event.id <= seen.current) return;
    seen.current = event.id;
    setShown({ id: event.id, final });
    loadVoices();
    if (screen || game.me) {
      if (!say("overtime")) sfx.callout(4);
    }
  }, [event?.id]);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown((now) => (now?.id === shown.id ? null : now)), OVERTIME_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [shown?.id]);
  return shown;
}

/** How long overtime's banner stays up. */
const OVERTIME_SHOWN_MS = 3_200;

export function OvertimeBanner(props: { shown: { id: number; final: boolean } | null; tv?: boolean }) {
  if (!props.shown) return null;
  return (
    <div class={`callout is-overtime${props.tv ? " is-tv" : ""}`} role="status" key={props.shown.id}>
      <strong class="callout-call">{t("otCall")}</strong>
      <span class="callout-why">{t(props.shown.final ? "otWhyFinal" : "otWhyStage")}</span>
      <span class="callout-other" aria-hidden="true">
        {other("otCall")}
      </span>
    </div>
  );
}

/** Who got whom, over a tag's call (你击杀了 Mia, Steve 击杀了你, Steve 击杀了 Mia); a shutdown: just who. */
function whoLine(callout: Callout): string | null {
  if (callout.call === "shutdown" || !callout.whom) return callout.you ? t("marker") : callout.who ?? null;
  if (callout.you) return t("callSlainByYou", { whom: callout.whom });
  if (!callout.who) return null;
  return callout.onYou ? t("callSlainYou", { who: callout.who }) : t("callSlain", { who: callout.who, whom: callout.whom });
}

/** One side of a call: a player's 团子 with their name under it (你 on their own phone). */
function CalloutSide(props: { seat?: number; mood: DangoMood; name?: string; you?: boolean; crown?: boolean }) {
  if (props.seat === undefined) return null;
  return (
    <span class={`callout-side is-${props.mood}${props.you ? " is-you" : ""}`} style={seatStyle(props.seat)}>
      <Dango seat={props.seat} mood={props.mood} crown={props.crown} />
      {(props.you || props.name) && <small>{props.you ? t("marker") : props.name}</small>}
    </span>
  );
}

/** the calls that crown whoever made them */
const CROWNED: readonly CallName[] = ["quadra", "penta", "unstoppable", "godlike", "legendary"];

/**
 * The call on screen: whoever made it on the left, glad, whoever they got on the right, dizzy, and the
 * call between them, big, with the other language under it (a shutdown: whose run it ended).
 */
export function CalloutBanner(props: { callout: Callout | null; tv?: boolean }) {
  const callout = props.callout;
  if (!callout) return null;
  const who = whoLine(callout);
  return (
    <div class={`callout is-${callout.call}${callout.you ? " is-you" : ""}${callout.onYou ? " is-on-you" : ""}${props.tv ? " is-tv" : ""}`} role="status" key={callout.id}>
      <CalloutSide seat={callout.whoSeat} mood="happy" name={callout.who} you={callout.you} crown={CROWNED.includes(callout.call)} />
      <span class="callout-mid">
        <strong class="callout-call">{t(CALL[callout.call])}</strong>
        {callout.sub && <span class="callout-why">{callout.sub}</span>}
        <span class="callout-other" aria-hidden="true">
          {other(CALL[callout.call])}
        </span>
      </span>
      <CalloutSide seat={callout.whomSeat} mood="dizzy" name={callout.whom} you={callout.onYou} />
      {who && <span class="sr-only">{who}</span>}
    </div>
  );
}

const AWARD: Record<AwardView["award"], { title: Key; why: Key }> = {
  double: { title: "awardDouble", why: "awardDoubleWhy" },
  triple: { title: "awardTriple", why: "awardTripleWhy" },
  quadra: { title: "awardQuadra", why: "awardQuadraWhy" },
  penta: { title: "awardPenta", why: "awardPentaWhy" },
  eagleEye: { title: "awardEagleEye", why: "awardEagleEyeWhy" },
  ghost: { title: "awardGhost", why: "awardGhostWhy" },
  friendlyFire: { title: "awardFriendlyFire", why: "awardFriendlyFireWhy" },
  airPunch: { title: "awardAirPunch", why: "awardAirPunchWhy" },
  punchingBag: { title: "awardPunchingBag", why: "awardPunchingBagWhy" },
  foodie: { title: "awardFoodie", why: "awardFoodieWhy" },
  trickster: { title: "awardTrickster", why: "awardTricksterWhy" }
};

/**
 * What a title is called, and what it's for. The side quest's is the place's own (`quest`: 夜市吃货,
 * 打卡达人...); over a whole match (null), a plain one.
 */
export function awardName(award: AwardView["award"], quest: ArenaId | null): { title: Key; why: Key } {
  if (award !== "foodie") return AWARD[award];
  return quest ? { title: QUESTS[quest].award, why: QUESTS[quest].awardWhy } : { title: "awardQuester", why: "awardQuesterWhy" };
}
