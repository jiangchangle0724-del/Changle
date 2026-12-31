// The TV's page, /party/screen: the room's clock, its sound, its stage. It runs on a Mac, an iPad or a
// phone mirrored to the TV (AirPlay), so the room hears it a little late: the host can measure how
// late from their phone. It opens the room as soon as it loads (a reload goes back into its own: the
// code is in the address), shows the code to scan, and reports its clock to the room every second, so
// the phones can set theirs by it. When a dance plays it plays its tune (tunes.ts, on synth.ts's
// instruments) or a song's video (tube.ts: YouTube's own player, in sight in the corner; it tells the
// room where the song's beat really is). The picture is a 3D stage (stage/show.ts, a file of its own
// that comes in behind the page) with everybody on it; the words are tv/hud.tsx's. A device that can't
// draw the stage gets flat neon dancers instead (coach/crowd.ts).
// Nothing on it is for steering (Steve, 2026-11-12: the phones pick the songs and start them): it has
// no buttons, and speaks its host's phone's language. It asks for a tap only to set itself up, because
// a browser plays a page's sound only after a tap on it: one anywhere on the page, and on an iPhone or
// in Safari one more on the video, the first time (YouTube's player wants its own).
import { h, render as paint } from "preact";
import qrcode from "qrcode-generator";
import { calibrateFromTaps, type CalibrationResult, type RoomState } from "../../../party-base/src/index";
import { METRONOME_ID, routineById } from "../shared/catalog";
import { lookAt } from "../shared/looks";
import { COMBO_FULL, SONG_SYNC_MS, type Floor, type Person, type Results, type RoutineInfo, type ServerMsg, type Team } from "../shared/protocol";
import { partStart, partsRound } from "../shared/lesson";
import { PREVIEW_BEATS, anchorsOf, buildShow, danceStart, goldIn, introOf, nextChange, planRun, runKey, spotAt, type RunBeat, type Show } from "../shared/show";
import { SONGS, festiveSeason, songById, songDrift, songMoves, type Song } from "../shared/songs";
import { starsOf } from "../shared/stars";
import { goldOk } from "../shared/taps";
import { themeOf } from "../shared/themes";
import { TAKE_FRAMES, bestClip, type Clip, type Take } from "./coach/clip";
import { Crowd, type Dancer as FlatDancer } from "./coach/crowd";
import { doingAt } from "./coach/index";
import { footOn, sheetOf, type Doing } from "./coach/moves";
import { ClockSync, PAGE_ORIGIN, RoomSocket, ScreenAwake, TABLE, backToTable, clockText, el, getLang, pageClock, setLang, tableUrl, tr, wsUrl } from "./common";
import { stayFresh } from "./fresh";
import { TRACKSUIT, outfitOf, suitFile } from "./stage/outfits";
import type { Moment, Scene, Show as Show3D } from "./stage/show";
import { loadStage } from "./stage/load";
import type { PlayerNow } from "./stage/troupe";
import { Synth, playBeat } from "./synth";
import { track } from "./track";
import { Tube, tapFirst } from "./tube";
import { bandFor, playTuneBeat, tuneFor } from "./tunes";
import { LOBBY_BEAT_MS, demoAt, demoOrder, type Demo } from "./tv/demo";
import { Hud, type HudView, type LessonView, type Mood } from "./tv/hud";
import { manTeaches } from "./speech";
import { TeacherVoice } from "./voice";
import { BIT, framed, tell, type Guest, type Line, type OwnRoom } from "./tv/bit";
import { SOLO, bootOff, columnShare, coverWith, heightTaken, meetPhone, over, phoneInto, phoneUp, roomCode, underShare, type SoloStage } from "./tv/solo";
import { allPerfectText, awardName, calls, difficultyName, goldCheerText, litCount, moveName, moveOther, moveSteps, partHint, partTitle, praise, ratingWords, remindWords, routineName, showMinutes, songArtist, songTitle, stageHint, stageName, stepsList } from "./words";

/** Calibration: 8 clicks, 1.2 s apart (so a tap up to 400 ms late still pairs with the right click). */
const CAL_CLICKS = 8;
const CAL_GAP_MS = 1200;
const CAL_LEAD_MS = 2000;
const CAL_TRIES = 3;
/** A calibration that says the room hears the sound this much EARLY paired taps with the wrong clicks. */
const CAL_MIN_OFFSET_MS = -100;

const synth = new Synth();
const awake = new ScreenAwake();
let sock: Line | null = null;
/** A song's short turn (tv/bit.ts): the room it has in this page. */
let own: OwnRoom | null = null;
let code: string | null = null;
let state: RoomState | null = null;
let routine: RoutineInfo | null = null;
let results: Results | null = null;
let floor: Floor | null = null;
/** Each player's 团子 and how their phone follows them (none: they haven't let it yet). */
let people: Record<string, Person> = {};
/** A phone in the room that isn't following its player: nothing it could say about their dancing. */
const adrift = (id: string) => people[id]?.how === "none";
/** 分两队比赛, when the host has it on: who is on which team, and the dances each has won. */
let teams: Record<string, Team> | null = null;
let teamWins: [number, number] = [0, 0];
/** The players in the order they came, each with their team when there are teams. */
const lineUp = (): { p: RoomState["players"][number]; team: Team | undefined }[] => (state?.players ?? []).map((p) => ({ p, team: teams?.[p.id] }));
/** Everyone's colour is their 团子's (shared/looks.ts), here as on their phone. */
const colorOf = (id: string) => lookAt(people[id]?.look).color;
let syncRtt: number | null = null;
let fatal: Extract<ServerMsg, { t: "fatal" }> | null = null;
let rejoining = false;
const heres = new Map<string, number>();
const sync = new ClockSync((id) => sock?.send({ t: "ping", id }), 10);

/** The calibration under way: its clicks, the host's taps, and how it came out. */
let cal: { clicks: number[]; taps: number[]; endAt: number; attempt: number; result: CalibrationResult | null; suspect: boolean } | null = null;
let calTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * What is playing: the show, its beats in speaker time (no TV delay: this page plays them, the room
 * hears them later), when the dance's beat 0 is, the next beat to schedule, and the 8-counts played
 * (for the bass line).
 */
interface Playing {
  key: string;
  show: Show | null;
  run: RunBeat[];
  zero: number | null;
  next: number;
  phrase: number;
  /** its teaching has words for the steps (a song's own moves do), beside the coach */
  steps: boolean;
}
let playing: Playing = { key: "", show: null, run: [], zero: null, next: 0, phrase: 0, steps: false };
/** How many times the beats were planned (the checks: the lead running into the dance plans nothing new). */
let plans = 0;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The 3D stage: undefined while it's on its way, null when this device can't draw it. */
let stage: Show3D | null | undefined;
/** The flat dancers instead of it: the coach, and everybody along the bottom. */
let flat: { coach: Crowd; crowd: Crowd } | null = null;
const pulses = new Map<string, { e: number; at: number; hitAt: number; goldAt: number; shown: number; shownAt: number; rated?: { r: number; gold: boolean; at: number }; wrong?: { mask: number; at: number }; streak?: number }>();
/** When the whole floor last got a beat PERFECT together (page clock), and how near their words must come (ms) */
let allPerfectAt = -1e9;
const ALL_PERFECT_MS = 450;
/** ... and not again for this long, so it stays a moment (ms) */
const ALL_PERFECT_GAP_MS = 6000;
/** Camera players' joints as they last came (client/camera/body.ts liveJoints), and when (page clock). */
const lives = new Map<string, { p: number[]; at: number }>();
/** A camera player's joints this old (ms) and they're drawn from the coach's move again */
const LIVE_MS = 700;
/** The results whose stars were last lit (their key): shown again, they don't light up again. */
let starsShown = "";
/** What the TV keeps of each camera player's dance, for the results' highlight (coach/replay.ts): cleared as a new dance starts. */
const takes = new Map<string, Take>();
/** The kept dance's beat (ms): the results have no show playing to ask. */
let takeBeatMs = 500;
const takeOf = (id: string): Take => {
  let t = takes.get(id);
  if (!t) takes.set(id, (t = { frames: [], rated: [] }));
  return t;
};
/** Each player's beats so far in this dance, for the stars filling up over their head: how many counted. */
const tally = new Map<string, number>();
/** The results' star on the turntable: their best eight beats as their camera saw them, or the song's own moves. */
let starring: { id: string; clip: Clip | null; why: string; moves: string[] } | null = null;
/**
 * The gold move just danced (show.ts isGoldBeat): when the speaker played it, who has said how they
 * did on it (their phones' pulses with g) and who got it; the floor's cheer once they've all said.
 */
let goldTally: { at: number; seen: Set<string>; ok: Set<string>; shown: boolean } | null = null;
/** The cheer for a gold move: on the TV this long (ms). */
const GOLD_CHEER_MS = 2600;
let goldCheerUntil = 0;
/** How slowly a little dancer calms down between its player's moves (ms): it shouldn't flicker beat by beat. */
const CALM_MS = 700;
/** The last hit's pop, and how many in a row (each a note higher) */
let popAt = 0;
let popStep = 0;
let cheer = "";
/** When the last dance ended (speaker time), for the results' moves to keep a beat. */
let endedAt = 0;
/** How many dances this page has seen begin. */
let danced = 0;
/** The lobby's beat 0 (speaker time), and when anybody last did anything in it. */
let lobbyAt = 0;
let stirredAt = 0;

const app = document.getElementById("app")!;

// ---------- songs: YouTube's player lives outside #app, which the page redraws (an iframe moved or
// redrawn would load its video again); in the top left corner, framed as the stage's own screen

const tube = new Tube();
const tubeBox = el("div", "tube-box");
const tubeCaption = el("p", "tube-caption");
tubeBox.append(tube.box, tubeCaption);
document.body.append(tubeBox);
tube.onChange = () => renderTube();
/** This room has measured its TV's delay. */
let calibrated = false;
/** This room has learned its TV's delay from how everyone danced. */
let learned = false;
/** What this page has told the room about the song starting (once per start). */
let songReadySent = "";
let songFailedSent = "";
let songAtSent = 0;
/** When this page last told the room the song's video stopped (songStall), performance.now. */
let stallSent = 0;
/** The song's video hasn't played for this long though its moment has come: the dance waits for it. */
const STALL_MS = 1200;
/** ...and in a short turn it isn't waited for longer than this. */
const BIT_HELD_MS = 7000;
/** The video tapped once while this page sets itself up (an iPhone, Safari): any song's will do. */
const SETUP_VIDEO = SONGS[0]!.videoId;

/**
 * Where this page is in setting itself up: its sound to turn on (a tap anywhere), YouTube's sound
 * (an iPhone or Safari: a tap on the video), done; or nothing to set up yet (no room).
 */
function setupStep(): "sound" | "video" | "done" | "none" {
  if (!sock || fatal) return "none";
  if (!synth.running) return "sound";
  if (!tube.armed && !tube.failedLately) return "video";
  return "done";
}

/** A short turn has begun: the stage, heavy to make, is made then. */
let bitGo: () => void = () => {};
const bitOn = new Promise<void>((ok) => (bitGo = ok));

/** One phone by itself (tv/solo.ts): the song it's about to start, and what this page does for the phone's page over it. */
let soloSong: string | null = null;
const forPhone: SoloStage = {
  wake,
  room: roomCode,
  need(id) {
    soloSong = id;
    songTick();
    render();
  },
  video() {
    if (!soloSong || !songById(soloSong)) return "none";
    if (tube.status === "bad" || tube.status === "offline") return tube.status;
    return tube.armed ? (tube.ready ? "ready" : "loading") : tube.ready ? "tap" : "soon";
  },
  // (no name over an empty stage)
  demo: () => (stage === undefined ? null : (demoNow(pageClock())?.song ?? null)),
  cover: coverWith,
  chime: () => synth.sparkle(),
};

/** The song it's about to start, when that has a costume and colours of its own. */
const soonNow = (): string | null => (soloSong && (songById(soloSong) || routineById(soloSong)) ? soloSong : null);

/** The song the room is on (learning, dancing, or its results), as a show. */
function currentSong(): { show: Show; song: Song } | null {
  if (!state || !routine || (state.phase !== "learning" && state.phase !== "dancing" && state.phase !== "results")) return null;
  const sh = buildShow(routine.routineId, routine.mode);
  return sh && sh.song ? { show: sh, song: sh.song } : null;
}
/** The dance that's on, a song or a practice dance: whose colours and costume it is. */
function onNow(): string | null {
  if (!state || !routine || (state.phase !== "learning" && state.phase !== "dancing" && state.phase !== "results")) return null;
  return songById(routine.routineId) || routineById(routine.routineId) ? routine.routineId : null;
}

/**
 * Every 25 ms: the song's video. Ready (held at its start) while the room waits for it, then played
 * so its first beat lands where the room has the dance's; while it plays, where its beat really is
 * goes to the room when that's off.
 */
function songTick() {
  tube.tick();
  const cur = currentSong();
  // (setting up on an iPhone or in Safari: a video to tap once, before any song is picked. Only in the
  // lobby: a practice dance has its own tune, and the results their own thing to show)
  const setup = !SOLO && state?.phase === "lobby" && setupStep() === "video" && tapFirst();
  // (one phone by itself: the song's video is got ready while its player steps back)
  const soon = soloSong && (!cur || state?.phase === "results") ? songById(soloSong) : null;
  document.body.classList.toggle("has-tube", setup || !!cur || !!soon);
  if (setup || soon) {
    tube.load(soon ? soon.videoId : SETUP_VIDEO);
    return;
  }
  if (!cur) {
    if (tube.status !== "idle") tube.unload();
    return;
  }
  // (a short turn without its song: the teacher's own drums)
  if (own?.drums) {
    document.body.classList.remove("has-tube");
    if (tube.status !== "idle") tube.unload();
    return;
  }
  tube.load(cur.song.videoId, cur.show.videoFrom);
  const st = state!;
  const r = routine!;
  // 暂停: the video waits where it is
  if (r.pausedAt !== undefined) {
    tube.pause();
    return;
  }
  // the dance is over: the song fades out with it (it doesn't play on without the coach)
  if (st.phase === "results") {
    tube.fadeOut();
    return;
  }
  // held for the video (it stopped): it keeps trying to play; once it does, where it is goes to the
  // room, and the dance starts again from there
  if (r.heldAt !== undefined) {
    if (own && pageClock() - r.heldAt > BIT_HELD_MS && tube.status !== "tap") return own.onWithDrums();
    const z = st.phase === "dancing" && tube.playing ? tube.zero(600) : null;
    const local = performance.now();
    if (z !== null && local - songAtSent > 600) {
      const intro = r.introMs ?? cur.show.introMs;
      // (a song that drifts: its beat where the video is now)
      sock?.send({ t: "songAt", startAt: z + intro + songDrift(cur.song, (pageClock() - z - intro) / cur.show.beatMs) });
      songAtSent = local;
    }
    return;
  }
  if (st.phase === "learning" && r.leadStartAt === null) {
    // the room waits for the video: held ready, or won't play here
    const key = `${r.routineId}|${r.mode}|${st.updatedAt ?? ""}`;
    // (Safari: not before someone has tapped the video once, or it would start without its sound)
    if (tube.ready && tube.armed && songReadySent !== key) {
      sock?.send({ t: "songReady" });
      songReadySent = key;
    }
    if ((tube.status === "bad" || tube.status === "offline") && songFailedSent !== key) {
      sock?.send({ t: "songFailed", why: tube.status });
      songFailedSent = key;
    }
    return;
  }
  const a = anchorsOf(st.phase, st.routineStartAt, r);
  if (!a) return;
  const start = danceStart(cur.show, a);
  if (start === null) return;
  tube.playAt(start - introOf(cur.show, a));
  // its moment has come and it isn't playing (stalled, an ad, stopped till someone taps it): the
  // dance waits for it, rather than going on without the song
  if (st.phase === "dancing" && pageClock() < start + cur.show.danceMs && tube.stuckMs() > STALL_MS && performance.now() - stallSent > 3000) {
    sock?.send({ t: "songStall" });
    stallSent = performance.now();
  }
  if (st.phase === "dancing" && st.routineStartAt !== null && tube.playing) {
    const z = tube.zero();
    const local = performance.now();
    if (z !== null && local - songAtSent > 1500) {
      // (a song played by hand that slows down: the beat follows it, from where the dance is now)
      const measured = z + introOf(cur.show, a) + songDrift(cur.song, (pageClock() - start) / cur.show.beatMs);
      if (Math.abs(measured - st.routineStartAt) >= SONG_SYNC_MS) {
        sock?.send({ t: "songAt", startAt: measured });
        songAtSent = local;
      }
    }
  }
}

/** The line under the video: what it's doing, or what it needs. */
function renderTube() {
  const song = currentSong()?.song;
  const name = song ? `${songTitle(song)} · ${songArtist(song)}` : "";
  const text: Record<Tube["status"], string> = {
    idle: "",
    loading: tr("正在打开 YouTube……", "Opening YouTube…"),
    buffering: tr("正在准备歌（可能先静音放一段广告）", "Getting the song ready (there may be a muted ad first)"),
    ready: tr(`准备好了：${name}`, `Ready: ${name}`),
    starting: name,
    playing: name,
    tap: tr("在这台设备上点一下视频，歌才能出声", "Tap the video on this device so the song can play with sound"),
    offline: tr("连不上 YouTube", "Can't reach YouTube"),
    bad: tr("这个视频不让在别的网站放", "This video can't be played outside YouTube"),
  };
  // (setting up: the video waits for its one tap; a song picked before then asks for it too)
  const waiting = tube.status === "ready" && !tube.armed;
  const loading = tube.status === "loading" || tube.status === "buffering";
  if (!song) tubeCaption.textContent = waiting ? tr("点一下这个视频（只要这一次），歌才能出声", "Tap this video (just this once) so the songs can play with sound") : loading ? tr("正在准备视频……", "Getting the video ready…") : text[tube.status];
  else tubeCaption.textContent = waiting ? tr("第一次放歌：在这台设备上点一下视频，让它能出声", "The first song: tap the video on this device so it can play with sound") : text[tube.status];
  const tap = waiting || tube.status === "tap";
  tubeCaption.classList.toggle("is-warn", tap || tube.status === "bad" || tube.status === "offline");
  if (BIT) tubeBox.classList.toggle("is-tap", tap);
}

// ---------- the room

/**
 * As the page loads: back into its own room (its code is in the address), or a new one. Its sound
 * too, where the browser lets it start without a tap (Chrome, come from a tap on /party's link);
 * elsewhere the first tap starts it (wake()).
 */
async function begin() {
  // (a short turn waits for the game around it, or here for a tap)
  if (BIT) return bitHere();
  synth.start();
  void awake.on();
  const hash = location.hash.replace("#", "").toUpperCase();
  if (/^[A-HJ-NP-Z2-9]{4}$/.test(hash)) {
    rejoining = true;
    connect(hash);
  } else await openRoom();
  render();
}

/**
 * A tap anywhere on the page (the first ones): its sound on, since a browser starts a page's sound
 * only from a tap; the screen kept on; a phone turned sideways, once.
 */
let turned = false;
function wake() {
  if (!synth.running) synth.resume();
  if (!awake.held) void awake.on();
  if (!turned && sock) {
    turned = true;
    if (!SOLO && !BIT) sideways();
  }
}
for (const type of ["pointerup", "touchend", "click", "keydown"]) document.addEventListener(type, wake, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => synth.outOfSight(document.hidden));

/**
 * A phone as the stage (mirrored to the TV, the TV shows its screen as it is): sideways and full
 * screen, where the browser lets a page do that after a tap (Android's Chrome). On an iPhone it
 * can't: the page asks to be turned (.rotate, upright only).
 */
function sideways() {
  if (!matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) > 600) return;
  const turn = () => {
    const o = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
    o?.lock?.("landscape").catch(() => {});
  };
  const root = document.documentElement;
  if (typeof root.requestFullscreen === "function" && !document.fullscreenElement) root.requestFullscreen({ navigationUI: "hide" }).then(turn, () => {});
  else turn();
}

/** An old page loads itself anew between dances (one device by itself: its phone half does, join.ts). */
const opened = stayFresh(() => (state?.phase === "lobby" ? 0 : state?.phase === "results" ? 20 : null));

async function openRoom(tries = 0): Promise<void> {
  rejoining = false;
  try {
    const res = await fetch("/party/api/rooms", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ speakerAt: pageClock() }) });
    const { code: c } = (await res.json()) as { code?: string };
    if (!c) throw new Error("no code");
    history.replaceState(null, "", `#${c}`);
    connect(c);
  } catch {
    // (a moment without a network: asked for again before anyone's told)
    if (tries < 3) return void setTimeout(() => void openRoom(tries + 1), 700 * 2 ** tries);
    fatal = { t: "fatal", key: "noRoom" };
    render();
    addEventListener("online", () => location.reload(), { once: true });
  }
}

function connect(c: string) {
  code = c;
  fatal = null;
  sock = new RoomSocket(() => wsUrl(c, { role: "speaker" }), onMsg, (open) => {
    if (open) for (let i = 0; i < 5; i++) setTimeout(() => sync.ping(), i * 150);
    if (open && !SOLO) opened();
    render();
  });
}

function onMsg(m: ServerMsg) {
  switch (m.t) {
    case "state": {
      const before = state?.phase;
      const was = new Set(state?.players.map((p) => p.id));
      // (a new dance: the last one's takes go)
      if (m.state.phase === "learning" && before !== "learning") takes.clear();
      state = m.state;
      routine = m.routine;
      if (SOLO && code) phoneInto(code);
      // (the song got ready is the room's own now)
      if (state.phase === "learning" || state.phase === "dancing") soloSong = null;
      results = m.results;
      people = m.people ?? {};
      teams = m.teams ?? null;
      teamWins = m.teamWins ?? [0, 0];
      // (turned off in the middle of a sentence: it stops there, and the music plays on)
      if (m.quiet === true && !quiet) synth.hushVoice();
      quiet = m.quiet === true;
      calibrated = m.calibrated === true;
      learned = m.learned === true;
      rejoining = false;
      if (state.phase === "ended") leaveForTable();
      // (a dance begins: the first, or another; from a table the site has counted the first)
      if (state.phase === "dancing" && (before === "learning" || before === "results") && routine?.routineId !== METRONOME_ID && !BIT) {
        if (danced++) track("again", SOLO ? "one" : "tv");
        else if (!TABLE) track("start", SOLO ? "one" : "tv");
      }
      // (this page has no buttons: it speaks its host's language)
      if (m.lang && m.lang !== getLang()) setLang(m.lang, false);
      if (state.phase !== "dancing") floor = null;
      if (state.phase === "results" && before === "dancing") {
        synth.fanfare();
        endedAt = pageClock();
        if (results?.players.length || BIT) setTimeout(() => stage?.world.fireworks(4), 500);
        if (BIT) setTimeout(() => leaveBit("over"), BIT_BOW_MS);
      }
      if (BIT && state.phase === "dancing" && before === "learning") tell("dance");
      if (state.phase === "results") starring = pickStar();
      if (state.phase === "learning" || (state.phase === "dancing" && before !== "dancing" && before !== "learning")) {
        tally.clear();
        starring = null;
      }
      if (state.phase === "lobby" && before !== "lobby") {
        pulses.clear();
        lobbyAt = pageClock() + 400;
      }
      stirredAt = pageClock();
      // somebody new: a note as they land (without the stage, as they come in)
      if (before !== undefined && !stage) for (const p of state.players) if (!was.has(p.id)) synth.pop(state.players.length % 5);
      // a song starting (again): its video from its start
      if (routine?.routineId.startsWith("song-") && ((state.phase === "learning" && before !== "learning") || (state.phase === "dancing" && before === "results"))) tube.stop();
      plan();
      if (state.phase === "calibrating" && before !== "calibrating") startCalibration(1);
      if (state.phase !== "calibrating") stopCalibration();
      if (state.phase === "learning" && before !== "learning") pickedAt = performance.now();
      stickersFor();
      render();
      return;
    }
    case "floor": {
      const { t: _t, ...f } = m;
      if (floor && f.bursts > floor.bursts) {
        stage?.world.fireworks(4);
        synth.boom();
      } else if (floor && f.streak > floor.streak && Math.floor(f.streak / 8) > Math.floor(floor.streak / 8)) synth.sparkle();
      floor = f;
      render();
      return;
    }
    case "pong":
      if (sync.pong(m.id, m.serverAt)) {
        const est = sync.estimate();
        syncRtt = est.rttMs;
        // speaker time = room time + offset (the estimate: room ≈ performance.now() + est.offsetMs,
        // and speaker time is PAGE_ORIGIN + performance.now())
        sock?.send({ t: "clock", offsetMs: PAGE_ORIGIN - est.offsetMs, rttMs: est.rttMs });
      }
      return;
    case "tap":
      if (cal && !cal.result) cal.taps.push(m.at);
      render();
      return;
    case "here":
      return;
    case "pulse": {
      const local = performance.now();
      stirredAt = pageClock();
      const was = pulses.get(m.playerId);
      const hit = m.v === "hit";
      // a verdict on a gold move: counted for the floor's cheer, and the dancer turns gold
      const gold = !!m.g && goldOk(m.v, state?.difficulty ?? "easy");
      if (m.g && goldTally && !goldTally.shown) {
        goldTally.seen.add(m.playerId);
        if (gold) goldTally.ok.add(m.playerId);
      }
      // (a beat judged: the word over them, and the parts their camera saw wrong, red a moment)
      const rated = m.v && m.r !== undefined ? { r: m.r, gold, at: local } : was?.rated;
      const wrong = m.v ? { mask: m.o ?? 0, at: local } : was?.wrong;
      // (their run of beats on the beat, shown beside their word)
      const streak = m.v ? (hit ? (was?.streak ?? 0) + 1 : 0) : (was?.streak ?? 0);
      pulses.set(m.playerId, { e: m.e, at: local, hitAt: hit ? local : (was?.hitAt ?? 0), goldAt: gold ? local : (was?.goldAt ?? 0), shown: was?.shown ?? 0, shownAt: was?.shownAt ?? local, rated, wrong, streak });
      if (m.v && m.r !== undefined) wordOver(m.playerId, m.r, gold, streak);
      if (m.v && state?.phase === "dancing" && playing.show) {
        // (as the results will count them: on easy a beat moved on is a beat danced)
        const worth = hit ? 1 : m.v === "close" ? (state.difficulty === "easy" ? 1 : 0.5) : 0;
        if (worth) tally.set(m.playerId, (tally.get(m.playerId) ?? 0) + worth);
        starsOver(m.playerId);
      }
      if (m.v === "hit" && m.r === 4) allPerfect(local);
      if (m.v && m.r !== undefined && state?.phase === "dancing" && takes.has(m.playerId)) takeOf(m.playerId).rated.push({ at: local, r: m.r, gold });
      if (hit && local - popAt > 90) {
        popStep = local - popAt < 700 ? popStep + 1 : 0;
        popAt = local;
        synth.pop(popStep);
      }
      return;
    }
    case "pose": {
      const local = performance.now();
      lives.set(m.playerId, { p: m.p, at: local });
      // (kept while the dance plays, for the results' highlight)
      if (state?.phase === "dancing") {
        if (playing.show) takeBeatMs = playing.show.beatMs;
        const f = takeOf(m.playerId).frames;
        f.push({ at: local, p: m.p });
        if (f.length > TAKE_FRAMES) f.splice(0, f.length - TAKE_FRAMES);
      }
      return;
    }
    case "fatal":
      // from a changle.ca table: a room that's over or gone sends this stage back there
      if (TABLE && (m.key === "noRoom" || m.key === "ended")) {
        fatal = m;
        synth.hush();
        leaveForTable();
        render();
        return;
      }
      // a reload of a room that's gone: open a new one
      if (rejoining && (m.key === "noRoom" || m.key === "ended")) {
        void openRoom();
        return;
      }
      fatal = m;
      synth.hush();
      render();
      return;
    default:
      return;
  }
}

/** From a changle.ca table: once the room is over, back there (a moment later, its end on the screen first). */
let leaving = false;
function leaveForTable() {
  if (!TABLE || leaving) return;
  leaving = true;
  const over = code;
  setTimeout(() => backToTable(over, true), 1500);
}

// ---------- a song's short turn (tv/bit.ts), over another of changle.ca's games

/** Its last pose and the fireworks, then back to the game. */
const BIT_BOW_MS = 4200;

/** The page is there: the game around it says when. Opened by itself: a tap anywhere. */
function bitHere() {
  setLang(document.documentElement.lang === "en" ? "en" : "zh", false);
  window.partyBit = { start: (o) => startBit(o?.people ?? []), skip: () => skipLesson(), stop: () => leaveBit("gone") };
  if (!framed) document.addEventListener("click", () => startBit([]), { once: true });
  // (its teacher's clothes on their way before it begins: they change into them on the stage)
  for (const suit of new Set([TRACKSUIT.suit, outfitOf(BIT!.song).suit])) fetch(suitFile(suit)).catch(() => {});
  render();
  tell("here");
}
function startBit(people: Guest[]) {
  if (own || !BIT) return;
  synth.start();
  synth.resume();
  void awake.on();
  // (a phone held upright has room for two beside the teacher, as they all take a bow)
  sock = own = window.partyRoom!(BIT.song, BIT.tv ? people : people.slice(0, 2), onMsg);
  own.begin();
  bitGo();
  render();
  tell("on");
}
function skipLesson() {
  if (state?.phase === "learning") own?.host({ type: "START_DANCING" });
}
/** Over, or stopped: quiet here, and the game around it takes over. */
let bitLeft = false;
function leaveBit(is: "over" | "gone") {
  if (bitLeft) return;
  bitLeft = true;
  own?.end();
  synth.hush();
  tube.unload();
  tell(is);
  if (!framed) location.replace("/party");
}

/** What a short turn says of itself (tv/hud.tsx BitBar, BitBow). */
function bitView(mood: Mood): NonNullable<HudView["bit"]> {
  const loading = state?.phase === "learning" && routine?.leadStartAt === null;
  const tap = loading && !own?.drums && tube.ready && !tube.armed;
  const lesson = state?.phase === "learning" && !loading;
  return { key: `${mood}|${loading}|${tap}|${lesson}|${bitLeft}`, tap, loading, lesson, onStop: () => leaveBit("gone"), onSkip: skipLesson, onDrums: () => own?.send({ t: "songFailed", why: "offline" }) };
}

// ---------- calibration

function startCalibration(attempt: number) {
  stopCalibration();
  const t0 = pageClock() + CAL_LEAD_MS;
  const times = Array.from({ length: CAL_CLICKS }, (_, i) => t0 + i * CAL_GAP_MS);
  for (const t of times) synth.click(t, "cal");
  cal = { clicks: times, taps: [], endAt: times[times.length - 1]! + 1500, attempt, result: null, suspect: false };
  calTimer = setTimeout(finishCalibration, cal.endAt - pageClock());
  render();
}

function finishCalibration() {
  if (!cal || state?.phase !== "calibrating") return;
  const r = calibrateFromTaps(cal.clicks, cal.taps);
  cal.result = r;
  cal.suspect = r.ok && r.offsetMs < CAL_MIN_OFFSET_MS;
  if (r.ok && !cal.suspect) sock?.send({ t: "calibrated", audioOffsetMs: r.offsetMs });
  else if (cal.attempt < CAL_TRIES) {
    const next = cal.attempt + 1;
    calTimer = setTimeout(() => startCalibration(next), 2500);
  }
  render();
}

function stopCalibration() {
  if (calTimer) clearTimeout(calTimer);
  calTimer = null;
  if (cal && !cal.result) synth.hush();
  cal = null;
}

// ---------- the beat

/** The beats to play, planned again only when the run changes (show.ts's runKey). */
function plan() {
  const a = state ? anchorsOf(state.phase, state.routineStartAt, routine) : null;
  const show = a && routine ? buildShow(routine.routineId, routine.mode) : null;
  const key = show && a ? runKey(show, a) : "";
  if (key === playing.key) return;
  synth.hush();
  if (!show) voice.over();
  const run = show && a ? planRun(show, a) : [];
  const start = show && a ? danceStart(show, a) : null;
  // (beats gone by: a page reloaded mid-dance picks up at the next one)
  let next = 0;
  const now = pageClock();
  while (next < run.length && run[next]!.t < now - 5) next++;
  playing = { key, show, run, zero: show && a && start !== null ? start - a.fromBeat * show.beatMs : null, next, phrase: 0, steps: run.some((b) => (b.stage === "watch" || b.stage === "follow") && !!b.move && !!moveSteps(b.move)) };
  if (run.length) plans++;
}

/** The teacher's voice for the dance that's on, fetched as it's picked: the moves its lesson teaches, in their order. */
const voice = new TeacherVoice(synth);
let quiet = false;
let voiceFor = "";
function getVoice() {
  const show = routine && (state?.phase === "learning" || state?.phase === "dancing") ? buildShow(routine.routineId, routine.mode) : null;
  if (!show || show.kind === "metronome" || quiet || !synth.running) return;
  const own = !!tuneFor(show.routine?.id);
  const named = [...show.lead.filter((b) => b.part === "look" || b.part === "link"), ...(own ? show.dance : [])].flatMap((b) => (b.move ? [b.move.id] : []));
  voice.ready(manTeaches(show.id), [...new Set(named)]);
}

/** Every 25 ms: the sounds of the next 150 ms go to the audio clock. */
function schedule() {
  // (as soon as a dance is picked; again when the page's sound comes on, the host turns the voice on, or the language changes)
  const wants = `${routine?.routineId}|${routine?.mode}|${state?.phase === "learning" || state?.phase === "dancing"}|${getLang()}|${quiet}|${synth.running}`;
  if (wants !== voiceFor) {
    voiceFor = wants;
    getVoice();
  }
  const p = playing;
  if (!p.show) return;
  const now = pageClock();
  const until = now + 150;
  while (p.next < p.run.length && p.run[p.next]!.t <= until) {
    // (counted first: whatever goes wrong with one beat's sounds, the next one still comes)
    const i = p.next++;
    const b = p.run[i]!;
    const prev = i > 0 ? p.run[i - 1]! : null;
    if (b.count === 1 && b.stage !== "countdown" && prev) p.phrase++;
    // (a song's own music plays from its intro on: the synth only teaches its moves)
    const song = p.show.kind === "song" && (b.stage === "intro" || b.stage === "countdown" || b.stage === "dance") && !own?.drums;
    const tune = tuneFor(p.show.routine?.id);
    if (b.t >= now - 5 && !song) playBeat(synth, b, prev, p.phrase, p.show.kind === "metronome", tune ?? (p.show.kind === "song" ? bandFor(p.show.id) : null), !tune);
    // (a move learned: a firework, as the teacher says so)
    if (prev?.part === "full" && b.part !== "full") setTimeout(() => stage?.world.fireworks(1), Math.max(0, b.t - now));
    if (b.t >= now - 5 && !quiet && p.show.kind !== "metronome") voice.beat(p.run, i, manTeaches(p.show.id), !!tune);
  }
}
/**
 * The lobby's music: the pop dance's own tune, softly, a player more in the band as people come in.
 * It stops as a dance is picked, and when nobody has done anything for a while.
 */
const LOBBY_TUNE = tuneFor("pop-medium");
const LOBBY_MUSIC_MS = 6 * 60_000;
let lobbyNext = 0;
let lobbyPlaying = false;
function lobbyMusic() {
  // (a phone in somebody's hand stays quiet till they start a song)
  if (SOLO) return;
  const now = pageClock();
  if (!LOBBY_TUNE || state?.phase !== "lobby" || !synth.running || now - stirredAt > LOBBY_MUSIC_MS || document.hidden) {
    if (lobbyPlaying) synth.softOff();
    lobbyPlaying = false;
    return;
  }
  if (!lobbyPlaying) {
    lobbyPlaying = true;
    lobbyNext = Math.max(0, Math.ceil((now + 30 - lobbyAt) / LOBBY_BEAT_MS));
  }
  const level = state.players.length === 0 ? "gentle" : state.players.length < 3 ? "teach" : "full";
  while (lobbyAt + lobbyNext * LOBBY_BEAT_MS <= now + 150) {
    const n = lobbyNext++;
    const t = lobbyAt + n * LOBBY_BEAT_MS;
    if (t >= now - 5) synth.softly(() => playTuneBeat(synth, LOBBY_TUNE, { t, ms: LOBBY_BEAT_MS, count: (n % 8) + 1, stage: "dance", move: null, danceBeat: n }, null, 0, level));
  }
}
setInterval(() => {
  schedule();
  lobbyMusic();
  songTick();
}, 25);

/** The dance's grid (its beat 0, its tempo), for the timing check. */
function danceGrid() {
  const sh = playing.show;
  if (!sh || playing.zero === null) return null;
  return { bpm: sh.bpm, beatsPerBar: 4, startAt: playing.zero, totalBeats: sh.dance.length };
}

// ---------- the page

/** The clock readout for the timing checks and field tests: /party/screen?timing */
const measure = new URLSearchParams(location.search).has("timing");
const clockBox = measure ? el("div", "measure-clock") : null;
if (clockBox) document.body.append(clockBox);

/** When a dance was picked (page clock): its name stays in lights a moment. */
let pickedAt = 0;
/** A song's intro shows its name this long, unless the dance is nearly on (ms). */
const TITLE_MS = 5200;

const running = () => !!state && (state.phase === "learning" || state.phase === "dancing") && playing.run.length > 0;

/** What the TV is showing now. */
function moodNow(now: number): Mood {
  if (fatal) return fatal.key === "ended" ? "ended" : "fatal";
  if (!state) return "connecting";
  switch (state.phase) {
    case "lobby":
    case "calibrating":
    case "results":
    case "ended":
      return state.phase;
  }
  if (routine?.pausedAt !== undefined) return "paused";
  if (routine?.heldAt !== undefined && state.phase === "dancing") return "held";
  const spot = spotAt(playing.run, now);
  if (!spot) return playing.run.length && now > playing.run[0]!.t ? "dance" : "title";
  const b = playing.run[spot.i]!;
  if (b.stage === "intro") {
    const left = playing.run.findIndex((x, i) => i > spot.i && x.stage === "countdown") - spot.i;
    return now - playing.run[0]!.t < TITLE_MS && left > 9 ? "title" : "dance";
  }
  return b.stage === "warmup" || b.stage === "watch" || b.stage === "follow" ? "learn" : "dance";
}

// ---------- the words over the stage (tv/hud.tsx)

const tagsRef = { current: null as HTMLDivElement | null };
/** What the page last showed: a frame redraws it only when it changes. */
let shown = "";
/** The code and the QR (made once a code). */
let qr = { code: "", svg: "" };
/** The move whose step-by-step the page shows, as the element words.ts makes. */
let steps = { of: "", el: null as HTMLElement | null };

const roomUrl = () => `${location.origin}/party/r/${code ?? ""}`;
function qrOf(): string {
  if (code && qr.code !== code) {
    // (least redundancy: nothing smudges a TV, and bigger squares scan from the sofa)
    const q = qrcode(0, "L");
    q.addData(roomUrl());
    q.make();
    qr = { code, svg: q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }) };
  }
  return code ? qr.svg : "";
}

function whole(r: Show): string {
  return `${difficultyName(r.difficulty)} · ${showMinutes(r)}`;
}

/** The dance the room is on, for its name in lights. */
function dance(): HudView["song"] {
  if (!routine) return null;
  const sh = buildShow(routine.routineId, routine.mode);
  if (!sh) return null;
  if (sh.song) return { id: sh.song.id, title: songTitle(sh.song), artist: songArtist(sh.song), about: whole(sh) };
  if (sh.routine) return { id: sh.routine.id, title: routineName(sh.routine), artist: tr("练习舞", "Practice dance"), about: whole(sh) };
  return { id: sh.id, title: tr("120 拍节拍器", "120 BPM metronome"), artist: "", about: "" };
}

function hudView(now: number): HudView {
  const mood = moodNow(now);
  const st = state;
  const p = playing;
  const spot = running() ? spotAt(p.run, now) : null;
  const b = spot ? p.run[spot.i]! : null;
  const nx = spot ? nextChange(p.run, spot.i, spot.frac) : null;
  const into = b?.stage === "dance" && p.zero !== null && p.show ? Math.min(p.show.danceMs, Math.max(0, now - p.zero)) : null;
  const g = spot && b?.stage === "dance" ? goldIn(p.run, spot.i, 3) : null;
  const demo = demoNow(now);
  const shows = demo?.song ? songById(demo.song) : null;
  const move = b?.move ?? null;
  const of = move ? `${move.id}|${b?.part ?? ""}|${getLang()}` : "";
  if (mood === "learn" && steps.of !== of) steps = { of, el: move ? stepsList(move, false, b?.part) : null };
  litCount(steps.el, b && !b.ready ? b.count : 0);
  const kind = b?.stage === "watch" ? "watch" : b?.stage === "follow" ? "follow" : b?.stage === "warmup" ? "warmup" : "other";
  // (in a lesson, the same move once more isn't news)
  const next = nx && nx.beat.move && !(mood === "learn" && nx.beat.move.id === move?.id) ? nx.beat : null;
  // (in the intro: the first move of the dance, as what's coming)
  const lead = b && !b.move && (b.stage === "intro" || b.stage === "countdown") ? p.run.find((x) => x.danceBeat === 0) : null;
  const r = st?.phase === "results" ? results : null;
  return {
    mood,
    code,
    url: roomUrl().replace(/^https?:\/\//, ""),
    qr: qrOf(),
    setup: mood === "lobby" || mood === "title" || mood === "connecting" ? setupStep() : synth.running ? "done" : "sound",
    players: lineUp().map(({ p: pl, team }) => ({ id: pl.id, name: pl.name, color: colorOf(pl.id), isHost: pl.isHost, adrift: adrift(pl.id), ...(people[pl.id]?.want ? { want: people[pl.id]!.want! } : {}), ...(team !== undefined ? { team } : {}) })),
    teams: teams ? teamWins : null,
    demo: shows ? { id: shows.id, title: songTitle(shows), artist: songArtist(shows) } : null,
    note: noteNow(mood),
    song: dance(),
    through: into === null || !p.show ? null : into / p.show.danceMs,
    clock: into === null || !p.show ? "" : left(p.show.danceMs - into),
    stage: b ? { name: stageName(b.stage), hint: stageHint(b.stage, p.show?.kind === "metronome"), kind } : null,
    card: move ? { key: `${move.id}@${spot!.i - (b!.count - 1)}`, name: moveName(move), other: moveOther(move), move: move.id, count: b!.count, gold: !!b!.gold } : null,
    next: next?.move ? { key: `${next.move.id}@${next.t}`, name: moveName(next.move), move: next.move.id, beats: nx!.beats } : lead?.move && spot ? { key: `${lead.move.id}@first`, name: moveName(lead.move), move: lead.move.id, beats: (lead.t - now) / (p.show?.beatMs ?? 500) } : null,
    steps: mood === "learn" ? steps.el : null,
    lesson: mood === "learn" && spot && b?.part ? lessonView(p.run, spot.i) : null,
    countdown: b?.stage === "countdown" ? b.count : b?.danceBeat === 0 ? 0 : null,
    goldIn: g,
    cheer,
    streak: floor?.streak ?? 0,
    dancers: floor?.dancers ?? 0,
    pull: teams && routine?.routineId !== METRONOME_ID && running() ? (floor?.teams ?? [null, null]) : null,
    calibrate: mood === "calibrating" ? { got: cal?.taps.length ?? 0, of: CAL_CLICKS, text: calText() } : null,
    held: mood === "held" ? { title: tr("等视频", "Waiting for the video"), text: tube.status === "tap" || tube.status === "ready" ? tr("视频停了：在这台设备上点一下视频，舞跟着接上。", "The video stopped: tap it on this device and the dance picks up with it.") : tr("视频卡住了，大家先歇一下；视频一动，舞就从那里接上。", "The video is stuck: take a breath. The dance picks up as soon as it plays again.") } : null,
    results: r,
    star: r && starring ? { id: starring.id, name: r.players.find((x) => x.id === starring!.id)?.name ?? "", why: starring.why } : null,
    remind: r?.remind ? remindWords(r.remind) : null,
    back: tableUrl(true),
    flat: stage === null,
    solo: SOLO,
    bit: BIT ? bitView(mood) : null,
  };
}

/** A lesson's part that's on, for its words (tv/hud.tsx): made once a beat. */
let taught: { key: string; v: LessonView } | null = null;
function lessonView(run: readonly RunBeat[], i: number): LessonView {
  const b = run[i]!;
  const key = `${playing.key}|${i}|${getLang()}`;
  if (taught?.key === key) return taught.v;
  const from = partStart(run, i);
  const part = b.part!;
  const parts = partsRound(run, i);
  const id = b.move!.id;
  const feet = footOn(id);
  // (on to another move: a word for the last one first, and which one this is)
  const fresh = !!b.ready && b.count < 7 && part === "look" && b.n! > 1;
  const v: LessonView = {
    key: `${b.n}${part}`,
    part,
    praise: fresh ? praise(b.n!) : null,
    title: fresh ? tr(`第 ${b.n} 个：${moveName(b.move!)}`, `Move ${b.n}: ${moveName(b.move!)}`) : partTitle(part, parts.includes("feet") || parts.includes("hands")),
    hint: part === "link" && run[from + 12]?.move ? `${moveName(run[from]!.move!)} → ${moveName(run[from + 12]!.move!)}` : partHint(part, !!sheetOf(id)),
    n: b.n!,
    of: b.of!,
    parts,
    calls: calls(b.move!, part).map((word, k) => ({ word, foot: part === "hands" ? 0 : feet[k]! })),
    count: b.count,
    ready: !!b.ready,
  };
  taught = { key, v };
  return v;
}

/** What the coach is showing in the lobby: songs in their costumes, those asked for first (tv/demo.ts). Null outside it. */
function demoNow(now: number): Demo | null {
  if (state?.phase !== "lobby" || reducedMotion) return null;
  return demoAt(now - lobbyAt, demoOrder(festiveSeason(new Date().getMonth()), wantedNow()));
}

/** The songs asked for on the phones, the most wanted first. */
function wantedNow(): string[] {
  const n = new Map<string, number>();
  for (const pl of state?.players ?? []) {
    const w = people[pl.id]?.want;
    if (w) n.set(w, (n.get(w) ?? 0) + 1);
  }
  return [...n].sort((x, y) => y[1] - x[1]).map(([id]) => id);
}

/** The time left in the song, as m:ss. */
const left = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms / 1000) % 60)).padStart(2, "0")}`;

/** The small line in the lobby or under a song's name: what's going on behind the scenes, when that's worth a line. */
function noteNow(mood: Mood): string {
  const bits: string[] = [];
  if (sock && !sock.isOpen) bits.push(tr("连接断了，正在重连", "Connection lost, reconnecting"));
  if (mood === "title" && currentSong() && (tube.status === "loading" || tube.status === "buffering")) bits.push(tr("正在准备歌……", "Getting the song ready…"));
  if (mood === "lobby") {
    if (!awake.held && setupStep() === "done") bits.push(tr("这台设备可能会自己黑屏：在它的设置里把自动锁屏关掉", "This device may turn its screen off: switch off auto-lock in its settings"));
    else if (calibrated) bits.push(tr(`已校准：电视晚 ${state!.audioOffsetMs} 毫秒`, `Calibrated: the TV is ${state!.audioOffsetMs} ms behind`));
    else if (learned) bits.push(tr("照大家上一首跳的，拍子已经对准了", "The beat is set from how everyone danced last time"));
  }
  return bits.join(" · ");
}

function calText(): string {
  if (cal?.result && (!cal.result.ok || cal.suspect)) {
    const why = cal.suspect ? tr("点的和声音对不上", "the taps didn't line up with the sound") : cal.result.reason === "too_few_taps" ? tr("点得太少", "too few taps") : tr("点得太散", "the taps were too spread out");
    return cal.attempt < CAL_TRIES ? tr(`没成功（${why}），马上再来一次。`, `That didn't work (${why}). Again in a moment.`) : tr(`没成功（${why}）。主人可以跳过，回到大厅再校准一次。`, `That didn't work (${why}). The host can skip it and calibrate again from the lobby.`);
  }
  return tr("会响 8 下。主人每听到电视响一声，就点一下手机上的大按钮。", "8 sounds. Each time the host hears one from the TV, they tap the big button on their phone.");
}

let lightOf = "";
function render() {
  if (SOLO && fatal && !roomCode()) {
    // (no room to be had: said here, so the phone's page steps aside)
    document.documentElement.classList.remove("is-here");
    bootOff();
  }
  const v = hudView(pageClock());
  shown = keyOf(v);
  const song = state?.phase === "lobby" ? (soloSong ? soonNow() : (v.demo?.id ?? null)) : onNow();
  // the page's colours: the dance's
  const t = themeOf(song);
  const light = `${t.a}|${t.b}|${t.neon}`;
  if (light !== lightOf) {
    lightOf = light;
    for (const [k, c] of [["--a", t.a], ["--b", t.b], ["--n", t.neon]] as const) document.documentElement.style.setProperty(k, c);
  }
  const key = v.results ? `${v.results.routineId}:${v.results.together}:${v.results.bestStreak}:${v.results.players.map((p) => `${p.id}=${p.participation}`).join(",")}` : "";
  const fresh = !!key && key !== starsShown && !reducedMotion;
  if (key && key !== starsShown) {
    starsShown = key;
    if (fresh) starSounds(v.results!);
  }
  document.body.dataset.mood = v.mood;
  document.body.classList.toggle("is-run", v.mood === "dance" || v.mood === "learn");
  document.body.classList.toggle("is-flat", stage === null);
  paint(h(Hud, { v, from: stage?.stickers ?? null, fresh: fresh || freshUntil > performance.now(), tagsRef }), app);
  if (fresh) freshUntil = performance.now() + 6000;
  for (const p of state?.players ?? []) starsOver(p.id);
  renderTube();
}
let freshUntil = 0;

/** What a frame looks at to know the page must be drawn again. */
function keyOf(v: HudView): string {
  return [v.mood, v.code, v.setup, v.bit?.key, v.card?.key, v.card?.count, v.lesson?.key, v.lesson?.title, v.lesson?.ready, v.next?.key, v.next && v.next.beats <= 4 ? Math.ceil(v.next.beats) : "", v.stage?.name, v.countdown, v.goldIn, v.clock, v.cheer, v.streak, v.note, v.players.length, getLang(), v.calibrate?.got, v.demo?.id].join("|");
}

/** The stars' sounds as they light up, a star at a time (hud.tsx's Stars, the same timing). */
function starSounds(r: Results) {
  r.players.slice(0, 9).forEach((p, i) => {
    const { stars, superstar } = starsOf(p.participation);
    for (let k = 0; k < stars; k++) setTimeout(() => synth.pop(k), (0.5 + i * 0.18 + k * 0.13) * 1000 + 160);
    if (superstar) setTimeout(() => synth.boom(0.25), (0.5 + i * 0.18 + stars * 0.13) * 1000 + 160);
  });
}

/** The word over a player for the beat just judged: it pops up, and goes by itself. */
function wordOver(id: string, r: number, gold: boolean, streak: number) {
  const tag = SOLO ? app.querySelector<HTMLElement>(".solo-word") : tagsRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] .tag-word`);
  if (!tag) return;
  const words = ratingWords();
  const w = el("b", `word ${gold ? "is-gold" : `r${r}`}`, gold ? words[5]! : words[r]!);
  if (r >= 2 && streak >= 5) w.append(el("i", "", `×${streak}`));
  w.addEventListener("animationend", () => w.remove(), { once: true });
  tag.replaceChildren(w);
}

/** The stars filling up over a player as the dance goes on (as the results will count them). */
function starsOver(id: string) {
  const bar = SOLO ? app.querySelector<HTMLElement>(".solo-stars > i") : tagsRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] .tag-stars > i`);
  const total = playing.show?.dance.length;
  if (!bar || !total) return;
  const score = (100 * (tally.get(id) ?? 0)) / total;
  // (even steps between the stars, whatever score each takes)
  const { stars } = starsOf(score);
  const at = [0, 15, 35, 55, 75, 90];
  const part = stars >= 5 ? 0 : (score - at[stars]!) / (at[stars + 1]! - at[stars]!);
  bar.style.width = `${Math.min(100, (stars + Math.max(0, part)) * 20).toFixed(1)}%`;
}

// ---------- the results' star

/** Who takes the turntable at the end: the best eight beats a camera saw, or whoever had the longest run; and the moves they show. */
function pickStar(): typeof starring {
  const r = results;
  if (!r?.players.length) return null;
  const show = buildShow(r.routineId, "dance");
  const count = new Map<string, number>();
  for (const b of show?.dance ?? []) if (b.move) count.set(b.move.id, (count.get(b.move.id) ?? 0) + 1);
  const moves = [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
  const clip = bestClip(takes, takeBeatMs);
  if (clip && r.players.some((p) => p.id === clip.id)) return { id: clip.id, clip, moves, why: clip.perfect >= clip.beats ? tr(`本场高光：连续 ${clip.beats} 拍完美`, `Highlight: ${clip.beats} PERFECT beats in a row`) : tr(`本场高光：${clip.beats} 拍里 ${clip.perfect} 拍完美`, `Highlight: ${clip.perfect} of ${clip.beats} beats PERFECT`) };
  const k = (["hype", "effort", "steady"] as const).find((a) => r.awards[a]);
  const id = k ? r.awards[k]! : r.players[0]!.id;
  return { id, clip: null, moves, why: k ? tr(`今晚${awardName(k)}`, `Tonight's ${awardName(k).toLowerCase()}`) : tr("今晚的明星", "Tonight's star") };
}

/** The song's moves, drawn as stickers while it gets ready. */
function stickersFor() {
  if (!stage || !routine) return;
  const sh = buildShow(routine.routineId, routine.mode);
  if (!sh || sh.kind === "metronome") return;
  const order: string[] = [];
  for (const b of [...sh.lead, ...sh.dance, ...sh.tail]) if (b.move && !order.includes(b.move.id)) order.push(b.move.id);
  stage.stickers.want(sh.song?.id ?? sh.routine?.id ?? null, order.length ? order : sh.song ? songMoves(sh.song) : []);
}

// ---------- each frame

/** Everybody as the stage draws them. */
const QUIET_MS = 5000;
function playersNow(local: number, now: number): PlayerNow[] {
  const dancedFor = state?.phase === "dancing" && playing.zero !== null ? now - playing.zero : 0;
  return lineUp().map(({ p: pl, team }) => {
    const pu = pulses.get(pl.id);
    // up at once, down slowly
    if (pu) {
      // (a phone lying still stops sending: what it last said fades)
      const e = local - pu.at > 900 ? 0 : pu.e;
      pu.shown = Math.max(e, pu.shown * Math.exp(-Math.max(0, local - pu.shownAt) / CALM_MS));
      pu.shownAt = local;
    }
    const live = lives.get(pl.id);
    const clip = state?.phase === "results" && starring?.id === pl.id ? starring.clip : null;
    return {
      id: pl.id,
      name: pl.name,
      look: people[pl.id]?.look ?? 0,
      ...(team !== undefined ? { team } : {}),
      // (a short turn's have no phone to follow: they dance along, each a little their own way)
      e: BIT ? 0.62 + 0.3 * Math.sin(local / 900 + pl.id.length + 2.4 * (state?.players.indexOf(pl) ?? 0)) : (pu?.shown ?? 0),
      // (nodding off: the dance has been on a while and their phone lies still)
      quiet: !BIT && dancedFor > QUIET_MS && local - Math.max(pu?.at ?? -1e9, live?.at ?? -1e9) > QUIET_MS,
      fan: adrift(pl.id),
      hitAt: pu?.hitAt ?? 0,
      goldAt: pu?.goldAt ?? 0,
      rating: pu?.rated?.r ?? null,
      ...(clip ? { live: clipAt(clip, now) } : live && local - live.at < LIVE_MS ? { live: live.p } : {}),
      ...(pu?.wrong ? { wrong: pu.wrong } : {}),
    };
  });
}

/** The highlight's joints now: its eight beats round and round, a breath between. */
function clipAt(c: Clip, now: number): number[] {
  const span = c.to - c.from;
  const t = c.from + Math.min(span, (now - endedAt) % (span + 700));
  let i = c.frames.findIndex((f) => f.at > t);
  if (i < 0) i = c.frames.length;
  return c.frames[Math.max(0, i - 1)]!.p;
}

/** How much of the width the words and the video take each side (tv.css's sizes): the coach stands clear of them. */
function sidesNow(mood: Mood): [number, number] {
  const w = innerWidth;
  const u = Math.min(w / 1920, innerHeight / 1080);
  // (one device by itself: upright, everything is over or under the coach; on its side, the phone's page is the column on the right)
  if (SOLO && innerHeight > w) return [0, 0];
  if (SOLO && over.how === "full") return [0, columnShare()];
  if (SOLO && over.how === "under") return [0, underShare()];
  if (mood === "lobby" || mood === "connecting") return [0, (584 * u) / w];
  // (many dancers: a list of them down the left)
  if (mood === "results") return [(results?.players.length ?? 0) > 9 ? (568 * u) / w : 0, 0];
  const video = document.body.classList.contains("has-tube");
  // (one device on its side: the phone's page is in the corner under the steps, as wide as the video at least)
  return [video || (mood === "learn" && playing.steps) ? (48 * u + Math.max(470 * u, video || SOLO ? 356 : 0)) / w : 0, mood === "title" ? 0 : (568 * u) / w];
}

/** How much of the height a lesson's words take along the bottom (upright, heightTaken says it). */
const lowNow = () => (!SOLO ? 0.15 : innerHeight > innerWidth ? 0 : (innerHeight <= 480 ? 112 : 74) / innerHeight);

const SCENES: Record<Mood, Scene> = { lobby: "lobby", connecting: "lobby", fatal: "lobby", ended: "lobby", calibrating: "still", title: "title", learn: "learn", dance: "dance", paused: "still", held: "still", results: "results" };

function momentNow(now: number, local: number): Moment {
  const mood = moodNow(now);
  const p = playing;
  const spot = running() ? spotAt(p.run, now) : null;
  const f = floor;
  const song = state?.phase === "lobby" || state?.phase === "calibrating" ? null : onNow();
  const lesson = playing.steps && (mood === "learn" || mood === "title");
  const base = { scene: mood === "learn" && !lesson ? ("dance" as const) : SCENES[mood], lesson, song, players: SOLO && mood !== "results" ? [] : playersNow(local, now), star: null as string | null, mouth: quiet ? 0 : synth.speaking(), sides: sidesNow(mood), heights: BIT && SOLO && mood === "results" && innerHeight > innerWidth ? { top: 0.2, bottom: 0.1 } : SOLO ? heightTaken(mood === "results" ? "results" : mood === "lobby" || mood === "connecting" || mood === "calibrating" || mood === "ended" ? "lobby" : "run", mood === "dance" || mood === "learn") : null, local, hype: f?.streak ? (f.streak % COMBO_FULL || COMBO_FULL) / COMBO_FULL : 0, lit: f?.streak ? f.streak % COMBO_FULL || COMBO_FULL : 0, gold: false };
  if (mood === "results") {
    const beatMs = (results && buildShow(results.routineId, "dance")?.beatMs) || 500;
    // (a song counted in long beats: its results at a livelier pace)
    const beat = Math.max(0, (now - endedAt) / (beatMs > 700 ? beatMs / 2 : beatMs));
    const moves = starring?.moves ?? [];
    const on = (b: number): { doing: Doing; p: number } => (b < 4 || !moves.length ? { doing: { kind: "cheer" }, p: b % 2 } : { doing: { kind: "move", id: moves[Math.floor((b - 4) / 8) % moves.length]! }, p: (b - 4) % 8 });
    const next = Math.floor(beat) + 1;
    return { ...base, ...on(beat), then: { ...on(next), in: next - beat }, beat, on: 0.7, star: starring?.id ?? null };
  }
  // (one device by itself, getting ready: the coach, dressed for it, shows the sign to start)
  if (mood === "lobby" && SOLO && over.how === "under") {
    const beat = Math.max(0, now - lobbyAt) / LOBBY_BEAT_MS;
    return { ...base, song: soonNow(), doing: { kind: "move", id: "side-wave" }, p: beat % 8, beat, on: 0.5 };
  }
  const demo = mood === "lobby" ? demoNow(now) : null;
  if (demo) return { ...base, song: demo.song, doing: demo.doing, p: demo.p, then: demo.then, beat: demo.beat, on: lobbyPlaying ? 0.6 : 0.35 };
  if (!spot || mood === "title") return { ...base, doing: { kind: "idle" }, p: 0, beat: spot ? spot.i + spot.frac : local / 600, on: spot ? 0.5 : 0 };
  const b = p.run[spot.i]!;
  const { doing, p: pos } = doingAt(b, spot.frac);
  const nx = nextChange(p.run, spot.i, spot.frac);
  // (a lesson: closer to what's practised, its steps on the floor, the words along the bottom clear of them)
  const taking = b.part && b.move ? { focus: b.part === "feet" || b.part === "hands" ? b.part : null, low: lowNow(), ...(SOLO && innerHeight <= 480 ? { high: 0.19 } : {}), prints: b.part === "feet" || b.part === "slow" ? { id: b.move.id, p: b.count - (b.ready ? 9 : 1) + spot.frac } : null } : {};
  return { ...base, ...taking, doing, p: pos, then: nx ? { ...doingAt(nx.beat, 0), in: nx.beats } : null, beat: spot.i + spot.frac, on: b.stage === "dance" ? 1 : 0.55, gold: !!b.gold };
}

/** Without the stage: a neon coach in the middle, everybody along the bottom, in 2D. */
function frameFlat(m: Moment) {
  if (!flat) return;
  const words = ratingWords();
  flat.crowd.words = words;
  const secs = m.local / 1000;
  // (out of the words' way, as the stage's camera does)
  worldBox.style.setProperty("--left", `${(100 * m.sides[0]).toFixed(1)}%`);
  worldBox.style.setProperty("--right", `${(100 * m.sides[1]).toFixed(1)}%`);
  if (m.heights) {
    worldBox.style.setProperty("--top", `${(100 * m.heights.top).toFixed(1)}%`);
    worldBox.style.setProperty("--bottom", `${(100 * m.heights.bottom).toFixed(1)}%`);
  }
  flat.coach.frame(m.doing, m.p, secs, m.local, [{ id: "coach", name: "", color: "#f5f4fd", e: 1, at: m.local, hitAt: 0 }]);
  const list: FlatDancer[] = m.players.map((p) => {
    const pu = pulses.get(p.id);
    return { id: p.id, name: p.name, color: lookAt(p.look).color, e: p.e, at: p.quiet ? -1e9 : m.local, hitAt: p.hitAt, goldAt: p.goldAt, live: p.live, rated: pu?.rated, wrong: pu?.wrong, streak: pu?.streak ?? 0, ...(p.fan ? { note: tr("点一下手机", "tap your phone") } : {}) };
  });
  flat.crowd.frame(m.doing, m.p, secs, m.local, list);
}

/**
 * The gold moves: as one is played, a new tally; once every dancer's phone has said how they did on
 * it (or a second after the phones have heard it), the floor's cheer: how many got it, with
 * fireworks when half or more did. Nothing when nobody got it.
 */
function frameGold(now: number) {
  const spot = running() ? spotAt(playing.run, now) : null;
  const b = spot ? playing.run[spot.i]! : null;
  if (b?.gold && goldTally?.at !== b.t) goldTally = { at: b.t, seen: new Set(), ok: new Set(), shown: false };
  const g = goldTally;
  if (g && !g.shown && state) {
    const dancers = Math.max(1, floor?.dancers ?? state.players.length);
    const heard = g.at + state.audioOffsetMs;
    if (g.seen.size >= dancers || now > heard + 1300) {
      g.shown = true;
      const n = g.ok.size;
      if (n > 0) {
        cheer = goldCheerText(n, dancers);
        goldCheerUntil = now + GOLD_CHEER_MS;
        if (n >= Math.ceil(dancers / 2)) {
          stage?.world.fireworks(3);
          synth.boom(0.35);
        } else synth.sparkle();
      }
    }
  }
  if (cheer && now > goldCheerUntil) cheer = "";
}

/**
 * The whole floor PERFECT on the same beat (two dancers or more, each one dancing now with a PERFECT
 * word that came within ALL_PERFECT_MS): the floor says so, the lights flash, a boom.
 */
function allPerfect(local: number) {
  if (local - allPerfectAt < ALL_PERFECT_GAP_MS || !state) return;
  const dancing = state.players.map((p) => pulses.get(p.id)).filter((pu) => pu && local - pu.at < 2500);
  if (dancing.length < 2) return;
  if (!dancing.every((pu) => pu!.rated && pu!.rated.r === 4 && local - pu!.rated.at < ALL_PERFECT_MS)) return;
  allPerfectAt = local;
  stage?.world.pop(1);
  synth.boom(0.25);
  // (the gold move's cheer, if one is up, keeps its place)
  if (pageClock() > goldCheerUntil) {
    cheer = allPerfectText();
    goldCheerUntil = pageClock() + 1600;
  }
}

/** Everyone's name over their 团子. */
function placeTags() {
  const box = tagsRef.current;
  if (!box || !stage || !state) return;
  const kids = box.children;
  const at = new Map(stage.tags(state.players.map((p) => p.id)).map((t) => [t.id, t]));
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i] as HTMLElement;
    const t = at.get(k.dataset.id!);
    k.style.visibility = t ? "" : "hidden";
    if (!t) continue;
    k.style.transform = `translate3d(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px, 0)`;
    k.style.setProperty("--size", `${t.size.toFixed(0)}px`);
  }
}

/** (one device by itself) Where the coach stands clear, for the words at its feet. */
let clearWas = "";
function clearOf([l, r]: readonly [number, number]) {
  const key = `${(100 * l).toFixed(1)}%|${(100 * r).toFixed(1)}%`;
  if (key === clearWas) return;
  clearWas = key;
  const [left, right] = key.split("|") as [string, string];
  document.documentElement.style.setProperty("--clear-l", left);
  document.documentElement.style.setProperty("--clear-r", right);
}

let drawnAt = 0;
/** Every frame: the stage, the names, the words when they change. */
function frame() {
  const now = pageClock();
  const local = performance.now();
  // (one device by itself, between dances: half the pictures, so a phone stays cool for the dance)
  const rest = SOLO && !running() && local - drawnAt < 28;
  if (stage !== undefined && !document.hidden && !rest) {
    drawnAt = local;
    const m = momentNow(now, local);
    if (SOLO) clearOf(m.sides);
    if (stage) {
      stage.frame(m);
      if (!SOLO) placeTags();
      if (stage.tooSlow) {
        stage.dispose();
        stage = null;
        goFlat();
        render();
      }
    } else frameFlat(m);
  }
  frameGold(now);
  const v = hudView(now);
  if (keyOf(v) !== shown) render();
  if (clockBox) clockBox.textContent = `${clockText(now)}${syncRtt !== null ? `\n${tr("到服务器往返", "round trip to the room")} ${Math.round(syncRtt)} ms` : ""}${state ? `\n${tr("电视延迟", "TV delay")} ${state.audioOffsetMs} ms` : ""}`;
  requestAnimationFrame(frame);
}

// the speaker's clock goes to the room every second
setInterval(() => {
  if (sock?.isOpen) sync.ping();
}, 1000);
// (a page left in the background stops its audio clock on some browsers: wake() starts it again
// with the next tap)

// ---------- the stage, behind everything

// (it's in the page already, with its ring of light on)
const worldBox = document.querySelector<HTMLElement>(".world") ?? el("div", "world");
if (!worldBox.isConnected) document.body.prepend(worldBox);

function goFlat() {
  flat = { coach: new Crowd(reducedMotion), crowd: new Crowd(reducedMotion) };
  const a = el("div", "flat-coach");
  const b = el("div", "flat-crowd");
  worldBox.replaceChildren(a, b);
  flat.coach.attach(a);
  flat.crowd.attach(b);
}
void (BIT ? bitOn : SOLO ? phoneUp : Promise.resolve()).then(() => loadStage(reducedMotion)).then((s) => {
  stage = s;
  if (s) {
    s.attach(worldBox);
    s.stickers.onReady = () => {
      if (running() || state?.phase === "learning") render();
    };
    s.troupe.onLand = () => synth.pop((state?.players.length ?? 1) % 6);
    stickersFor();
    worldBox.classList.add("is-in");
  } else goFlat();
  render();
});

// for scripts/timing-check.cjs and scripts/song-check.cjs: what this page plays and shows
Object.assign(window, {
  partyDebug: {
    /** the best eight beats danced with a camera, and whether the results show them */
    highlight: () => {
      const c = bestClip(takes, takeBeatMs);
      return c ? { name: state?.players.find((p) => p.id === c.id)?.name ?? null, perfect: c.perfect, beats: c.beats, frames: c.frames.length, shown: state?.phase === "results" && starring?.clip === c ? true : state?.phase === "results" && starring?.id === c.id } : null;
    },
    /** each dancer on the floor: drawn from their own joints now (a camera), and their last beat's rating */
    crowd: () => (state?.players ?? []).map((p) => ({ name: p.name, live: performance.now() - (lives.get(p.id)?.at ?? -1e9) < LIVE_MS, rated: pulses.get(p.id)?.rated?.r ?? null, wrong: pulses.get(p.id)?.wrong?.mask ?? 0, streak: pulses.get(p.id)?.streak ?? 0 })),
    cal: () => cal,
    grid: danceGrid,
    run: () => playing.run.map((b) => ({ t: b.t, ms: b.ms, stage: b.stage, move: b.move?.id ?? null, count: b.count, score: b.score, danceBeat: b.danceBeat, ...(b.part ? { part: b.part, n: b.n, ...(b.ready ? { ready: true } : {}) } : {}), ...(b.gold ? { gold: true } : {}) })),
    floor: () => floor,
    /** what the teacher has said lately */
    said: () => voice.said,
    results: () => results,
    plans: () => plans,
    /** speaker time now, and its origin (the checks turn it into another page's clock) */
    now: pageClock,
    origin: () => PAGE_ORIGIN,
    sync: () => sync.estimate(),
    /** the connection drops for `ms`, as when a new version goes live (fresh-check) */
    drop: (ms: number) => sock?.pause(ms),
    state: () => state,
    pulses: () => Object.fromEntries(pulses),
    tube: () => ({ status: tube.status, zero: tube.zero() }),
    videoOf: (id: string) => songById(id)?.videoId ?? null,
    /** the dance's end, for the checks: the song fades out */
    fade: () => tube.fadeOut(),
    routine: () => routine,
    /** what this page still needs to set itself up */
    setup: setupStep,
    /** what the TV is showing, and what it shows it with */
    mood: () => moodNow(pageClock()),
    stage: () => (stage ? { level: stage.world.level, stickers: stage.stickers.waiting } : stage),
  },
});

setLang(getLang(), false);
render();
requestAnimationFrame(frame);
if (SOLO && !BIT) meetPhone(forPhone);
void begin();
