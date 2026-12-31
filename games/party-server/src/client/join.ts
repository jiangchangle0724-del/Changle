// A phone's page, /party/join: get on the stage with the code, set its clock by the speaker's (8 pings,
// then a few every 15 s), and light up as a glow stick while its player dances with it in their hand.
// The first one in is the host: they pick the songs and steer everything the room does (the TV has no
// buttons, and speaks the host's language). While a dance plays the motion sensor (motion.ts), or the
// camera (camera.ts), finds the player's moves; the phone judges each beat against the beat the room
// hears (shared/taps.ts) and sends the room the dance's beats a bar at a time. This file is the page's
// clockwork; what it shows is phone/ui.tsx's.
import { h, render as paint } from "preact";
import type { RoomState } from "../../../party-base/src/index";
import { METRONOME_ID, ROUTINES } from "../shared/catalog";
import { LOOKS, lookAt, lookName } from "../shared/looks";
import type { HostAction, How, Person, Results, RoutineInfo, ServerMsg, Team } from "../shared/protocol";
import { PREVIEW_BEATS, anchorsOf, buildShow, danceStart, goldIn, msAt, nextChange, planRun, runKey, spotAt, type Mode, type RunBeat, type Show } from "../shared/show";
import { SONGS, festiveSeason, songById } from "../shared/songs";
import { starsOf } from "../shared/stars";
import { BeatJudge, goldOk, ratingOf, type Batch, type Judged, type Verdict } from "../shared/taps";
import type { PhoneCamera } from "./camera";
import { ClockSync, RoomSocket, ScreenAwake, TABLE, backToTable, clockText, getLang, setLang, tableUrl, tapTime, tr, wsUrl } from "./common";
import { stayFresh } from "./fresh";
import { MotionSense } from "./motion";
import { bestScore, keepBest } from "./phone/best";
import { Phone } from "./phone/ui";
import { live, type Do, type Mate, type PhoneView, type SheetOf, type Solo } from "./phone/view";
import { makeCard } from "./share";
import { phoneHere, type Cover, type SoloStage, type VideoIs } from "./tv/solo";
import { track as count } from "./track";
import { awardName, danceName, difficultyName, goldAheadText, moveName, nextName, partTitle, ratingWords, songArtist, stageName, teamName, teamOutcome, teamPoints } from "./words";

const app = document.getElementById("app")!;

/** One phone by itself (/party/solo, tv/solo.ts): this page lies over the stage, in a frame of its own. */
const SOLO = new URLSearchParams(location.search).has("solo") && window.parent !== window;
const stage = (): SoloStage | undefined => (SOLO ? window.parent.partySolo : undefined);
document.documentElement.classList.toggle("is-solo", SOLO);

const myId = loadId();
const myKey = loadKey();
let code = (new URLSearchParams(location.search).get("code") ?? "").toUpperCase();
/** The code came with the link (or has been typed whole): the form needn't ask for it. */
let codeKnown = /^[A-HJ-NP-Z2-9]{4}$/.test(code);
const scanned = codeKnown;
let counted = false;
let name = loadName();
let sock: RoomSocket | null = null;
let state: RoomState | null = null;
let routine: RoutineInfo | null = null;
let results: Results | null = null;
/** Each player's 团子, how their phone follows them, the song they'd like. */
let people: Record<string, Person> = {};
/** 分两队比赛, when the host has it on: who is on which team, and the dances each has won. */
let teams: Record<string, Team> | null = null;
let teamWins: [number, number] = [0, 0];
/** The host would rather the teacher said nothing out loud. */
let quiet = false;
let fatal: Extract<ServerMsg, { t: "fatal" }> | null = null;
let notice = "";
let noticeTimer: ReturnType<typeof setTimeout> | null = null;
let calTaps = 0;
/** The timing readouts and the metronome, for the checks and a field test: /party/join?timing */
const measure = new URLSearchParams(location.search).has("timing");
let endArmed = false;
const awake = new ScreenAwake();

// The host's page going away (closed, or gone to another page, the table's included): the room ends
// for everyone, the TV too, a few seconds later, unless this page is back by then (a reload). Steve
// (12-04): the host gone, the others go with them. (A dropped connection: after the room's grace.)
addEventListener("pagehide", () => {
  if (myId && state?.players.some((p) => p.id === myId && p.isHost) && sock?.isOpen) sock.send({ t: "bye" });
});
const sync = new ClockSync((id) => sock?.send({ t: "ping", id }), 16);
let est = sync.estimate();
let waitingForSpeaker = false;

/**
 * The speaker's clock now, by this phone's estimate: null until 6 probes are in. The first ones go
 * out while the page is still loading, and a pong handled late makes its probe off by half the
 * delay (a page busy for 400 ms: 200 ms). With 6, the 5 quickest that the estimate keeps leave
 * those out.
 */
const MIN_PROBES = 6;
const clockSet = () => sync.count >= MIN_PROBES;
/** The speaker's clock at a moment of this page's performance.now() (now, by default). */
const speakerNow = (local = performance.now()): number | null => (clockSet() ? local + est.offsetMs : null);
/** Back on the room after a drop: once its state is in, the dance's bars sent so far go again. */
let resend = false;

/** The motion sensor: each peak of the phone's motion is a move. */
const motion = new MotionSense((local) => {
  tapMove(local);
  if (state?.phase === "lobby" && waves < WAVED) {
    waves++;
    if (waves >= WAVED) render();
  }
});
/** Between dances: the phone waved this many times, and its player has seen it work. */
const WAVED = 4;
let waves = 0;
/** When the checks last tapped (partyDebug.tap: this page's clock): the TV's energy for that pretend player. */
let tappedAt = -1e9;

/** Which 团子 this phone asks for as it joins: the one it had last time, or any; and the one it has. */
let wishLook = (() => {
  try {
    const k = Number(localStorage.getItem("party:look") ?? "x");
    if (Number.isInteger(k) && k >= 0 && k < LOOKS.length) return k;
  } catch {
    // no storage: any
  }
  return Math.floor(Math.random() * LOOKS.length);
})();
function keepLook(k: number) {
  wishLook = k;
  try {
    localStorage.setItem("party:look", String(k));
  } catch {
    // fine
  }
}

/**
 * How this phone follows its player now. Not at all (none) until they've let it use the sensor or
 * the camera: then nothing is judged, and nobody is told they missed a beat.
 */
function following(): How {
  if (cam?.on) return "camera";
  return motion.live || performance.now() - tappedAt < 3000 ? "hand" : "none";
}
let toldHow: How | null = null;
/** The room hears how this phone follows its player whenever that changes; the page shows it. */
function tellHow() {
  const h = following();
  if (h === toldHow || !sock?.isOpen || !state?.players.some((p) => p.id === myId)) return;
  toldHow = h;
  sock.send({ t: "how", how: h });
  render();
}
setInterval(tellHow, 500);

/** When the sensor was turned on (page clock): readings should come within a moment of it. */
let motionAsked = Infinity;
/** The motion sensor on, in a tap (iPhones ask in one); quietly: the page says so when it can't be. */
function wakeMotion() {
  if (motion.on || motion.denied || cam?.on || !MotionSense.supported()) return;
  void motion.start().then((ok) => {
    if (ok) {
      motionAsked = performance.now();
      setTimeout(render, 2600);
    }
    tellHow();
    if (sock) render();
  });
}
// (a phone that needn't ask starts by itself; one that must, with whatever tap comes first, a reload's too)
// (one phone by itself isn't held: the tap turns the stage's sound on instead)
for (const type of ["pointerup", "touchend", "click"])
  document.addEventListener(
    type,
    () => {
      if (!SOLO) return void (sock && wakeMotion());
      stage()?.wake();
      mayTalk();
    },
    { capture: true, passive: true },
  );

/**
 * The camera mode (as Just Dance's: the phone stands in front of its player and watches the whole
 * body). Its code, the pose model and its WebAssembly load the first time it's turned on
 * (/party/camera.js, camera.ts); until then this page carries none of it.
 */
let cam: PhoneCamera | null = null;
let camLoad: Promise<PhoneCamera | null> | null = null;
let camOpening = false;
/** What the camera made of each beat of the run it judged (its index there): how alike, the parts wrong. */
let camHow = { run: null as readonly RunBeat[] | null, beats: new Map<number, { alike: number; off: number }>() };
function loadCamera(): Promise<PhoneCamera | null> {
  if (cam) return Promise.resolve(cam);
  camLoad ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "/party/camera.js?v=__CAMERA__";
    s.onload = () => {
      const m = (window as Window & { partyCamera?: { PhoneCamera: new (hooks: unknown) => PhoneCamera } }).partyCamera;
      cam = m
        ? new m.PhoneCamera({
            speakerNow: (local: number) => speakerNow(local),
            heard: () => (tracking.judge && running() && state?.difficulty ? { run: tracking.heard, difficulty: state.difficulty } : null),
            decide: (i: number, t: number | null, how: { alike: number; off: number }) => {
              if (camHow.run !== tracking.heard) camHow = { run: tracking.heard, beats: new Map() };
              camHow.beats.set(i, how);
              tracking.judge?.decide(i, t);
            },
            shares: SOLO,
            // (the player's joints, for their dancer on the TV to move as they do)
            pose: (p: number[]) => {
              if (running() && sock?.isOpen) sock.send({ t: "pose", p });
            },
          })
        : null;
      resolve(cam);
    };
    s.onerror = () => {
      camLoad = null;
      resolve(null);
    };
    document.head.append(s);
  });
  return camLoad;
}
const camSupported = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

/** This phone's key to its place: only the server is sent it (the id goes to everyone in the room). */
function loadKey(): string {
  try {
    const s = localStorage.getItem("party:key");
    if (s && /^[0-9a-f]{32}$/.test(s)) return s;
  } catch {
    // no storage: a new one each visit, like the id
  }
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  try {
    localStorage.setItem("party:key", key);
  } catch {
    // fine
  }
  return key;
}

function loadId(): string {
  try {
    const s = localStorage.getItem("party:id");
    if (s && /^[A-Za-z0-9_-]{8,64}$/.test(s)) return s;
  } catch {
    // no storage: a new id each visit
  }
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  const id = Array.from(a, (b) => (b % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);
  try {
    localStorage.setItem("party:id", id);
  } catch {
    // fine
  }
  return id;
}

function loadName(): string {
  try {
    return localStorage.getItem("party:name") ?? "";
  } catch {
    return "";
  }
}

// ---------- the room

/** An old page loads itself anew between dances, when nobody's choosing one. */
const opened = stayFresh(() => (sheet || ready ? null : state?.phase === "lobby" ? 0 : state?.phase === "results" ? 20 : null), SOLO ? parent : window);

/** `back`: this tab was in the room already (a reload). */
function join(back = false) {
  code = code.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{4}$/.test(code)) {
    codeKnown = false;
    say(tr("房间码是大屏上的 4 个字", "The room code is the 4 characters on the big screen"));
    return;
  }
  codeKnown = true;
  try {
    localStorage.setItem("party:name", name);
  } catch {
    // fine
  }
  void awake.on();
  if (!counted && !back) count("join", "tv", scanned ? "scan" : "code");
  counted = true;
  if (!SOLO) history.replaceState(null, "", `?code=${code}${TABLE ? `&table=${TABLE}` : ""}${measure ? "&timing" : ""}`);
  try {
    // a reload of this tab goes straight back in
    sessionStorage.setItem("party:room", code);
  } catch {
    // fine: a reload shows the form again
  }
  fatal = null;
  if (!MotionSense.asks() && !SOLO) wakeMotion();
  sock = new RoomSocket(() => wsUrl(code, { id: myId, key: myKey, name: name.trim(), look: String(wishLook), lang: getLang() }), onMsg, (open) => {
    if (open) {
      opened();
      burst(8);
      resend = true;
      toldHow = null;
      // (the TV speaks the host's language)
      sock?.send({ t: "lang", lang: getLang() });
    }
    render();
  });
  render();
}

/** n pings, 120 ms apart: the shortest round trips set the clock. */
function burst(n: number) {
  for (let i = 0; i < n; i++) setTimeout(() => sync.ping(), i * 120);
}

function onMsg(m: ServerMsg) {
  switch (m.t) {
    case "state": {
      const before = state?.phase;
      state = m.state;
      routine = m.routine;
      results = m.results;
      people = m.people ?? {};
      teams = m.teams ?? null;
      teamWins = m.teamWins ?? [0, 0];
      quiet = m.quiet === true;
      const mine = people[myId]?.look;
      if (mine !== undefined && mine !== wishLook) keepLook(mine);
      if (state.phase === "calibrating" && before !== "calibrating") calTaps = 0;
      if (state.phase !== before) {
        endArmed = false;
        // (whatever was open belongs to the screen that's gone)
        if (before !== undefined && sheet) openSheet(null);
      }
      if (SOLO && state.phase !== before) {
        phaseAt = performance.now();
        saidAfter = false;
        // (the stage lets go of the video it got ready when its own word of this comes: sooner, and
        // it would be fetched all over again)
        if (state.phase === "learning" || state.phase === "dancing") {
          ready = null;
          askedAt = 0;
        }
      }
      if (state.phase === "results" && results) {
        // (once a dance: what's offered next stays put while the last bars come in)
        if (before !== "results") danced(results.routineId);
        if (songById(results.routineId)) keepBest(results.routineId, scoreNow());
      }
      if (state.phase === "ended") leaveForTable();
      track();
      // (bars sent while the connection was down never got there; the room keeps the newest of
      // each beat, so sending one twice does no harm. After the state: a bar of a dance the room
      // has moved on from is dropped by track() first.)
      if (resend) {
        resend = false;
        for (const b of tracking.batches) sock?.send({ t: "beats", from: b.from, offs: b.offs });
      }
      render();
      return;
    }
    case "pong":
      if (sync.pong(m.id, m.speakerAt)) {
        est = sync.estimate();
        waitingForSpeaker = false;
      } else if (m.speakerAt === null && !waitingForSpeaker) {
        // the speaker page hasn't set its clock yet: ask again in a moment
        waitingForSpeaker = true;
        setTimeout(() => {
          waitingForSpeaker = false;
          burst(4);
        }, 1500);
      }
      return;
    case "error":
      say(errorText(m.code, m.message));
      return;
    case "fatal":
      fatal = m;
      if (m.key === "ended" || m.key === "noRoom") leaveForTable();
      render();
      return;
    default:
      return;
  }
}

function act(action: HostAction) {
  sock?.send({ t: "act", action });
}

/** From a changle.ca table: once the room is over, back there (a moment later, its end on the screen first). */
let leaving = false;
function leaveForTable() {
  if (!TABLE || leaving) return;
  leaving = true;
  const over = code;
  setTimeout(() => backToTable(over), 1500);
}

function errorText(code: string, message: string): string {
  switch (code) {
    case "not_host":
      return tr("只有主人能这样做", "Only the host can do that");
    case "no_speaker":
      return tr("大屏没连上：投屏的那台设备要亮着屏，开着这个房间", "The big screen isn't connected: the device on the TV needs its screen on, with this room open");
    case "bad_phase":
      return tr("现在不能这样做", "Not right now");
    case "room_full":
      return tr("房间满了", "The room is full");
    case "too_early":
      return tr("等这支舞跳完", "Wait until the dance is over");
    case "no_routine":
      return tr("先选一支舞", "Pick a dance first");
    case "song_blocked":
      return tr("YouTube 不让这首歌在别的网站放，换一首吧", "YouTube won't play this song outside YouTube: pick another");
    case "song_offline":
      return SOLO ? tr("连不上 YouTube，看看网络再试", "Can't reach YouTube: check the connection and try again") : tr("电视连不上 YouTube", "The TV can't reach YouTube");
    case "not_for_songs":
      return tr("跳歌的时候不能回到上一段", "A song can't go back a part");
    default:
      return message;
  }
}

// ---------- the dance: the beats as the room hears them, and this player's taps against them

interface Tracking {
  key: string;
  show: Show | null;
  /** every beat still to come, in speaker time as the room hears it (the TV's delay added) */
  heard: RunBeat[];
  /** speaker time of the dance's beat 0, as heard */
  zero: number | null;
  judge: BeatJudge | null;
  /** the last beat judged, and the dance beats judged so far (for this player's own meter) */
  last: Judged | null;
  recent: Verdict[];
  /** the dance's bars sent so far (sent again after a drop), and how many beats, for the checks */
  batches: Batch[];
  sent: number;
}
let tracking: Tracking = { key: "", show: null, heard: [], zero: null, judge: null, last: null, recent: [], batches: [], sent: 0 };

/** The beats to follow, planned again when the run changes; the judge starts once the clock is set. */
function track() {
  const s = state;
  const a = s ? anchorsOf(s.phase, s.routineStartAt, routine) : null;
  const show = a && routine ? buildShow(routine.routineId, routine.mode) : null;
  const key = show && a && s ? `${runKey(show, a)}|${s.audioOffsetMs}` : "";
  if (key !== tracking.key) {
    const old = tracking;
    // what the last run judged and hadn't sent yet (part of a bar) goes now: a pause or 这一段再来
    // mustn't lose those beats (the room takes what was danced before the 8-count it went back to)
    if (old.judge) {
      for (const b of old.judge.take(true)) {
        old.batches.push(b);
        sock?.send({ t: "beats", from: b.from, offs: b.offs });
      }
    }
    const heard = show && a && s ? planRun(show, a, s.audioOffsetMs) : [];
    const start = show && a ? danceStart(show, a) : null;
    // the same dance again from an 8-count: its bars from before it are kept, to send again after a reconnect
    const kept = show && a && show === old.show ? old.batches.filter((b) => b.from + b.offs.length <= a.fromBeat) : [];
    tracking = { key, show, heard, zero: show && a && s && start !== null ? start - msAt(show, a.fromBeat) + s.audioOffsetMs : null, judge: null, last: null, recent: [], batches: kept, sent: 0 };
    judgedShown = -1;
    streak = 0;
    if (show !== old.show) {
      slowly.clear();
      again.clear();
    }
  }
  const now = speakerNow();
  if (!tracking.judge && tracking.heard.length && now !== null && s?.difficulty) tracking.judge = new BeatJudge(tracking.heard, s.difficulty, now);
}

/** A peak of the phone's motion (at `local`, this page's clock): a move. */
function tapMove(local: number) {
  const at = speakerNow(local);
  if (at === null || !tracking.judge) return;
  tracking.judge.move(at);
}

/**
 * One phone by itself, its camera watching: a move that went wrong slowly (under ONCE_MORE of its beats)
 * is taught slowly once more before it comes at full speed, without anybody touching the phone. Once a move.
 */
const ONCE_MORE = 0.45;
const slowly = new Map<number, { hit: number; of: number }>();
const again = new Set<number>();
function onceMore(b: RunBeat) {
  // (a beat into the full speed's count-in: the last slow one has been judged by then)
  if (b.part !== "full" || !b.ready || b.count !== 6 || again.has(b.n!)) return;
  const s = slowly.get(b.n!);
  if (!s || s.of < 5 || s.hit / s.of >= ONCE_MORE || cam?.status !== "ok") return;
  again.add(b.n!);
  slowly.delete(b.n!);
  act({ type: "LESSON", to: "again" });
}

/** Before the lesson's first part, a practice dance's warm-up is on (or about to be): the host's button goes on from it. */
let warming = false;
function isWarming(): boolean {
  const run = tracking.heard;
  const now = speakerNow();
  const first = run.find((b) => b.part);
  return !!first && run[0]!.stage === "warmup" && (now === null || now < first.t);
}

/** Judge the beats whose window has closed; send the dance's whole bars to the room. */
function judgeBeats(now: number) {
  const j = tracking.judge;
  if (!j) return;
  const judged = j.settle(now);
  // (a beat stood still on goes as the one before it: that one's been said, here and over the player on the TV)
  const said = (x: Judged) => x.beat.score && (!x.beat.held || camHow.run === tracking.heard);
  for (const x of judged) {
    if (said(x)) tracking.last = x;
    if (x.beat.part === "slow") {
      const s = slowly.get(x.beat.n!) ?? { hit: 0, of: 0 };
      slowly.set(x.beat.n!, { hit: s.hit + (x.verdict === "miss" ? 0 : 1), of: s.of + 1 });
    }
    if (x.beat.danceBeat !== null) {
      tracking.recent.push(x.verdict);
      if (tracking.recent.length > 8) tracking.recent.shift();
    }
  }
  const batches = j.take(j.done);
  for (const b of batches) {
    tracking.batches.push(b);
    sock?.send({ t: "beats", from: b.from, offs: b.offs });
    tracking.sent += b.offs.length;
  }
  for (const x of judged) if (said(x)) showVerdict(x);
}

// ---------- songs to offer

/** The dances this phone's room has done tonight, so the next ones offered are others; and the songs whose video can't be had here. */
const done: string[] = [];
const gone = new Set<string>();
let after: string[] = [];
/** This phone's best at the dance just done, before it. */
let bestBefore = 0;
/** This player's score in the results that are up (0: none). */
const scoreNow = () => results?.players.find((p) => p.id === myId)?.participation ?? 0;
const isRecord = () => bestBefore > 0 && scoreNow() > bestBefore;
function danced(id: string) {
  if (!done.includes(id)) done.push(id);
  after = [];
  bestBefore = bestScore(id);
}
/** Any song, but not one they've just danced: in the season a New Year one as likely as a famous one. */
function anySong(but: readonly string[]): string {
  const season = festiveSeason(new Date().getMonth());
  const fit = SONGS.filter((s) => (!s.festive || season) && !but.includes(s.id) && !gone.has(s.id));
  const from = fit.length ? fit : SONGS;
  return from[Math.floor(Math.random() * from.length)]!.id;
}
/** Three for after this one: those asked for first (kept while the results are up; the asked-for ones move in as they come). */
function afterNow(): string[] {
  const n = new Map<string, number>();
  for (const p of Object.values(people)) if (p.want) n.set(p.want, (n.get(p.want) ?? 0) + 1);
  const wanted = [...n].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  while (after.length < 3) after.push(anySong([...done, ...after]));
  return [...new Set([...wanted, ...after])].slice(0, 3);
}

// ---------- the page

/** What the run's lines show, so a frame only touches the page when it changes. */
let shown = "";
/** The beat the room hears now: whether it's scored, and its stage. */
let heardBeat: { scored: boolean; stage: RunBeat["stage"] | null } = { scored: false, stage: null };

const running = () => !!state && (state.phase === "learning" || state.phase === "dancing") && tracking.heard.length > 0;
const isHost = () => !!state?.players.find((p) => p.id === myId)?.isHost;

function say(text: string) {
  notice = text;
  if (noticeTimer) clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice = "";
    render();
  }, 3500);
  render();
}

/** What's over the page (a song picked, the settings, someone); the phone's back button closes it. */
let sheet: SheetOf | null = null;
let sheetInHistory = false;
function openSheet(s: SheetOf | null) {
  sheet = s;
  if (s && !sheetInHistory) {
    history.pushState({ sheet: true }, "");
    sheetInHistory = true;
  } else if (!s && sheetInHistory) {
    // (the back button's entry goes too; its popstate finds the sheet closed)
    sheetInHistory = false;
    history.back();
  }
  render();
}
addEventListener("popstate", () => {
  sheetInHistory = false;
  if (sheet) {
    sheet = null;
    render();
  } else if (ready) unready();
});

// ---------- one phone by itself: getting ready for the song picked

/**
 * The song picked, while its player stands the phone up and steps back. `auto`: the word's been given
 * (both hands, or the button), so it starts by itself once its video is there. `next`: the one offered
 * after a dance, taken with a raised hand, so its player is back there already.
 */
let ready: { id: string; mode: Mode; auto: boolean; next: boolean } | null = null;
/** They'd rather not be watched (kept): the dance starts by itself, and nothing is scored. */
let noCam = kept("party:solo-cam") === "0";
/** When the room's phase last changed (page clock). */
let phaseAt = 0;
/** Both hands over the head this long (ms): start. After a dance a little longer (both: again; one hand: the next song), and not at once: people cheer. */
const UP_MS = 900;
const AGAIN_MS = 1500;
const CHEER_MS = 5000;
/** The camera rests when nothing needs it for this long (ms). */
const REST_MS = 30000;
/** When the room was asked to start a dance (page clock); 0 once it has. */
let askedAt = 0;
/** The song's video still isn't here after this long: it's said that the connection is slow. */
const SLOW_MS = 8000;

function kept(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function keep(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // fine
  }
}

const scoring = () => !noCam && camSupported();
const videoNow = (): VideoIs => stage()?.video() ?? "none";
function stepNow(video: VideoIs): "ask" | "tap" | "look" | "wait" {
  if (scoring() && !cam?.on) return "ask";
  // (its player stays by the phone till that's done, rather than being called back for it)
  if (video === "tap" || video === "soon") return "tap";
  return cam?.on && !ready?.auto ? "look" : "wait";
}
/** Out loud, in the browser's own voice; where there's none, the words are on the screen as well. */
function talk(words: string, volume = 1) {
  if (typeof speechSynthesis === "undefined") return;
  const u = new SpeechSynthesisUtterance(words);
  u.lang = getLang() === "zh" ? "zh-CN" : "en-CA";
  u.rate = 1.05;
  u.volume = volume;
  // (only when there's something to stop: some browsers drop what follows a needless cancel)
  if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
/** (an iPhone lets a page talk only once it has in a tap: the first one says nothing, quietly) */
let talks = false;
function mayTalk() {
  if (talks) return;
  talks = true;
  talk(" ", 0);
}
/**
 * Getting ready, its player is across the room: what the camera sees is said out loud too, once each
 * time it changes and holds.
 */
let told = { what: "", at: 0 };
let sees = { what: "", since: 0 };
function sayOut() {
  // (not while the video wants its tap: they're at the phone still)
  if (!ready || !cam?.on || stepNow(videoNow()) !== "look") return;
  const local = performance.now();
  const what = cam.status === "ok" ? "ok" : cam.status === "feet" ? "feet" : cam.status === "nobody" ? "nobody" : "";
  if (what !== sees.what) sees = { what, since: local };
  const holds = what === "ok" ? 500 : 2600;
  if (!what || what === told.what || local - sees.since < holds || local - told.at < 2500) return;
  told = { what, at: local };
  talk(what === "ok" ? tr("看到你了，举起双手开始", "Got you. Raise both hands to start") : what === "feet" ? tr("再退后一点，让我看到你的脚", "A little further back, so I can see your feet") : tr("站到镜头前面来", "Come and stand in front of the camera"));
}
/** After a dance, once the stars are out: how it went, and the two signs for what's next. */
let saidAfter = false;
function sayAfter() {
  if (saidAfter || !cam?.on) return;
  saidAfter = true;
  const n = starsOf(scoreNow()).stars;
  const next = danceName(afterNow()[0]!) ?? "";
  talk(
    tr(
      `${n ? `${["一", "两", "三", "四", "五"][n - 1]}颗星！` : "跳完啦！"}${isRecord() ? "新纪录！" : ""}再跳一遍，举双手。下一首${next}，举一只手。`,
      `${n ? `${["One star", "Two stars", "Three stars", "Four stars", "Five stars"][n - 1]}!` : "What a dance!"} ${isRecord() ? "A new best! " : ""}Again: both hands up. Next, ${next}: one hand up.`,
    ),
  );
}
/** The page the sheet left in the history goes. */
function leaveHistory() {
  if (!sheetInHistory) return;
  sheetInHistory = false;
  history.back();
}
function unready() {
  ready = null;
  stage()?.need(null);
  leaveHistory();
  render();
}
function go() {
  const r = ready;
  const video = videoNow();
  if (!r || video === "tap" || video === "soon") return;
  if (!r.auto) stage()?.chime();
  if (video === "loading" || !state || !sock?.isOpen) {
    // (the word's been given and the song isn't here yet, or the room: it starts by itself once they are)
    if (!r.auto) {
      r.auto = true;
      render();
    }
    return;
  }
  ready = null;
  told = { what: "", at: 0 };
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  leaveHistory();
  askedAt = performance.now();
  act({ type: "START_LEARNING", routineId: r.id, mode: r.mode });
  render();
}
/** How far along the signs are, 0 to 1 (not from the first moment: a hand on its way past the head is none). `up` starts a dance; after one, `both` and `one`: arms really up, as hands on the head to catch a breath aren't. */
function signsNow(ms: number): { up: number; both: number; one: number } {
  if (!cam?.on) return { up: 0, both: 0, one: 0 };
  const s = cam.signs();
  const part = (held: number) => Math.min(1, Math.max(0, held - 200) / (ms - 200));
  return { up: part(s.up), both: part(s.both), one: part(s.one) };
}
/** The next song, or the picked one, got ready on the stage: the camera, the video, its player. */
function startSolo(id: string, mode: Mode, next = false) {
  // (the sheet's place in the history is getting ready's now: back returns to the songs)
  sheet = null;
  ready = { id, mode, auto: next, next };
  phaseAt = performance.now();
  stage()?.need(id);
  // (let in before: on again in this same tap)
  if (scoring() && !cam?.on && kept("party:solo-cam") === "1") doing.camera(true);
  render();
}
function soloNow(): Solo {
  const video = ready ? videoNow() : "none";
  const seen = cam?.on === true && (cam.status === "ok" || cam.status === "feet");
  const round = (x: number) => Math.round(x * 20) / 20;
  const after = state?.phase === "results" && cam?.on && !ready ? (performance.now() - phaseAt > CHEER_MS ? signsNow(AGAIN_MS) : { both: 0, one: 0 }) : null;
  return {
    demo: stage()?.demo() ?? null,
    ready: ready ? { id: ready.id, mode: ready.mode, step: stepNow(video), video, slow: (video === "loading" || video === "soon") && performance.now() - phaseAt > SLOW_MS, seen, up: round(signsNow(UP_MS).up) } : null,
    signs: after && { both: round(after.both), one: round(after.one) },
    scoring: scoring(),
  };
}
let soloShown = "";
if (SOLO)
  setInterval(() => {
    const local = performance.now();
    sayOut();
    if (ready) {
      const video = videoNow();
      if (video === "bad" || video === "offline") {
        const { id, next } = ready;
        // (a song that won't play here isn't offered again tonight, and a player across the room who
        // asked for the next one gets another. No YouTube at all: another wouldn't come either)
        if (video === "bad") {
          gone.add(id);
          after = after.filter((x) => x !== id);
        }
        if (video === "bad" && next && gone.size <= 3) startSolo(afterNow()[0]!, "dance", true);
        else {
          const why = errorText(video === "bad" ? "song_blocked" : "song_offline", "");
          if (cam?.on) talk(why);
          say(why);
          unready();
        }
      } else {
        const step = stepNow(video);
        if (step === "wait" || (step === "look" && signsNow(UP_MS).up >= 1)) go();
      }
    } else if (state?.phase === "results" && !sheet && local - phaseAt > CHEER_MS) {
      sayAfter();
      const up = signsNow(AGAIN_MS);
      if (up.both >= 1 || up.one >= 1) {
        phaseAt = local;
        stage()?.chime();
        if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
        if (up.both >= 1) act({ type: "START_DANCING" });
        else startSolo(afterNow()[0]!, "dance", true);
      }
    }
    // (the room was asked to start and hasn't: the stage needn't keep the video for it)
    if (askedAt && !ready && local - askedAt > 4000) {
      askedAt = 0;
      stage()?.need(null);
    }
    // (the camera isn't left watching a room where nobody's dancing)
    if (cam?.on && !ready && (state?.phase === "lobby" || state?.phase === "results") && local - phaseAt > REST_MS) doing.camera(false);
    const key = JSON.stringify(soloNow());
    if (key !== soloShown) {
      soloShown = key;
      render();
    }
  }, 100);
/** (the bar grows between redraws too: the camera has something to say, the letters arrive) */
const barGrows = SOLO && "ResizeObserver" in window ? new ResizeObserver(() => coverStage()) : null;
let barSeen: HTMLElement | null = null;
/** How much of the screen this page takes from the stage under it. */
function coverStage() {
  if (!SOLO) return;
  const bar = document.querySelector<HTMLElement>(".solo-bar");
  if (bar !== barSeen) {
    barGrows?.disconnect();
    if (bar) barGrows?.observe(bar);
    barSeen = bar;
  }
  const how: Cover = ready && !sheet ? "under" : bar && !sheet ? "bar" : "full";
  stage()?.cover(how, bar ? bar.offsetHeight : 0);
}

/** The card to save or send, drawn. */
let card: { src: string; files: File[] | null } | null = null;

const doing: Do = {
  join() {
    // (an iPhone asks for the motion sensor in this same tap: nothing else to turn on after it)
    wakeMotion();
    join();
  },
  setCode(c) {
    code = c.toUpperCase();
    if (!c) codeKnown = false;
    render();
  },
  setName(n) {
    name = n;
  },
  look(step) {
    if (sock && state) sock.send({ t: "look", look: ((people[myId]?.look ?? wishLook) + step + LOOKS.length) % LOOKS.length });
    else {
      keepLook((wishLook + step + LOOKS.length) % LOOKS.length);
      render();
    }
  },
  lang() {
    setLang(getLang() === "zh" ? "en" : "zh");
    sock?.send({ t: "lang", lang: getLang() });
    render();
  },
  act,
  start(id, mode) {
    if (SOLO) return startSolo(id, mode);
    act({ type: "START_LEARNING", routineId: id, mode });
    openSheet(null);
  },
  go,
  unready,
  noCamera() {
    noCam = !noCam;
    keep("party:solo-cam", noCam ? "0" : "1");
    if (noCam && cam?.on) doing.camera(false);
    render();
  },
  want(id) {
    sock?.send({ t: "want", id: people[myId]?.want === id ? null : id });
  },
  pick(id) {
    openSheet({ kind: "dance", id });
    // (one phone by itself: the camera is next, so its files start coming)
    if (SOLO && scoring() && !cam?.on) void loadCamera().then((c) => c?.prepare());
  },
  surprise() {
    doing.pick(anySong(done));
  },
  open: openSheet,
  motion() {
    void motion.start().then((ok) => {
      if (ok) motionAsked = performance.now();
      else say(motion.denied ? tr("没拿到体感权限。可以在设置里允许，或者开摄像头跳。", "No motion access. Allow it in Settings, or use the camera.") : tr("这台手机读不到体感，开摄像头跳也行。", "This phone has no motion sensor: use the camera instead."));
      setTimeout(render, 2600);
      render();
    });
  },
  camera(on) {
    if (!on) {
      cam?.stop();
      if (!SOLO) wakeMotion();
      tellHow();
      render();
      return;
    }
    if (sheet) openSheet(null);
    camOpening = true;
    render();
    void (async () => {
      const c = await loadCamera();
      const ok = c ? await c.start() : false;
      camOpening = false;
      if (ok) motion.stop();
      else say(cameraProblem(c ? c.status : "failed"));
      if (SOLO) {
        if (ok) keep("party:solo-cam", "1");
        // (it won't open: they follow along without it, this time)
        else noCam = true;
      }
      tellHow();
      render();
    })();
  },
  flip() {
    void cam?.flip().then(render);
  },
  calTap(e) {
    const at = speakerNow(tapTime(e));
    if (at === null) return;
    sock?.send({ t: "tap", at });
    calTaps++;
    render();
  },
  end() {
    if (endArmed) {
      act({ type: "END_ROOM" });
      return;
    }
    endArmed = true;
    render();
    setTimeout(() => {
      endArmed = false;
      render();
    }, 4000);
  },
  again() {
    fatal = null;
    sock = null;
    state = null;
    code = "";
    codeKnown = false;
    history.replaceState(null, "", location.pathname);
    render();
  },
  async share() {
    const r = results;
    const me = r?.players.find((p) => p.id === myId);
    if (!r || !me) return;
    const today = new Date();
    const two = (n: number) => String(n).padStart(2, "0");
    const t = r.teams;
    const canvas = await makeCard(
      {
        zh: getLang() === "zh",
        dance: danceName(r.routineId) ?? "",
        difficulty: difficultyName(r.difficulty),
        easy: r.difficulty === "easy",
        name: me.name,
        score: me.participation,
        bestStreak: me.bestStreak,
        gold: me.gold,
        golds: r.golds,
        awards: (["steady", "hype", "effort"] as const).filter((k) => r.awards[k] === myId).map(awardName),
        team: t ? { outcome: teamOutcome(t), score: `${teamPoints(t.scores[0])} : ${teamPoints(t.scores[1])}`, mine: t.of[myId] === undefined ? null : teamName(t.of[myId]) } : null,
        date: `${today.getFullYear()}-${two(today.getMonth() + 1)}-${two(today.getDate())}`,
      },
      { id: r.routineId, look: people[myId]?.look ?? wishLook, winner: t?.winner ?? null },
    );
    count("share", SOLO ? "one" : "tv");
    card = { src: canvas.toDataURL("image/jpeg", 0.92), files: null };
    openSheet({ kind: "card" });
    canvas.toBlob((blob) => {
      if (!blob || !card) return;
      const files = [new File([blob], "changle-dance.jpg", { type: "image/jpeg" })];
      try {
        if (typeof navigator.share === "function" && navigator.canShare?.({ files })) card.files = files;
      } catch {
        // can't: the picture is there to press and hold
      }
      render();
    }, "image/jpeg", 0.92);
  },
  async send() {
    if (!card?.files) return;
    try {
      await navigator.share({ files: card.files });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) say(tr("没发出去，长按图片保存吧", "That didn't send: press and hold the picture to save it"));
    }
  },
};

/** Why the camera didn't open. */
function cameraProblem(status: string): string {
  if (SOLO) return status === "denied" ? tr("没拿到摄像头权限，这次先不打分。想打分就在浏览器设置里允许摄像头。", "No camera access, so no score this time. Allow the camera in your browser's settings to be scored.") : tr("摄像头打不开，这次先不打分，跟着跳就好。", "The camera won't open, so no score this time: just follow along.");
  if (status === "denied") return tr("没拿到摄像头权限：在设置里允许，或者开体感跳。", "No camera access: allow it in Settings, or use motion.");
  if (status === "noCamera") return tr("这台手机打不开摄像头，开体感跳吧。", "This phone can't open its camera: use motion.");
  return tr("这台手机跑不动摄像头模式，开体感跳吧。", "The camera mode can't run on this phone: use motion.");
}

function mates(): Mate[] {
  return (state?.players ?? []).map((p) => {
    const x = people[p.id];
    const look = x?.look ?? 0;
    return { id: p.id, name: p.name, look, color: lookAt(look).color, isHost: p.isHost, how: x?.how ?? "none", ...(x?.want ? { want: x.want } : {}), ...(teams?.[p.id] !== undefined ? { team: teams[p.id]! } : {}) };
  });
}

function viewNow(): PhoneView {
  const all = mates();
  const me = all.find((m) => m.id === myId) ?? null;
  const phase = state?.phase;
  // (one phone by itself: the songs are up before there's a room)
  const screen: PhoneView["screen"] = fatal || phase === "ended" ? "over" : SOLO && (!state || !me) ? "lobby" : !sock ? "join" : !state || !me ? "joining" : phase === "lobby" ? "lobby" : phase === "calibrating" ? "calibrating" : phase === "results" ? "results" : "run";
  const id = routine?.routineId ?? "";
  const song = songById(id);
  const show = routine ? buildShow(id, routine.mode) : null;
  return {
    screen,
    key: screen,
    code,
    codeKnown,
    name,
    look: me?.look ?? wishLook,
    notice,
    me,
    mates: all,
    teams: teams ? { wins: teamWins } : null,
    speaker: state?.speakerConnected !== false,
    follow: following(),
    motion: { can: MotionSense.supported(), asks: MotionSense.asks(), on: motion.on, denied: motion.denied, dead: motion.on && !motion.live && performance.now() - motionAsked > 2500 },
    waved: waves >= WAVED,
    camera: { can: camSupported(), opening: camOpening, on: !!cam?.on, view: cam?.on ? cam.view : null, wechat: /MicroMessenger/i.test(navigator.userAgent) },
    sheet,
    card: card ? { src: card.src, canSend: !!card.files } : null,
    endArmed,
    run:
      screen === "run"
        ? {
            id,
            title: danceName(id) ?? "",
            artist: song ? songArtist(song) : "",
            lesson: phase === "learning",
            teach: phase === "learning" && routine?.mode === "learn",
            warm: isWarming(),
            paused: routine?.pausedAt !== undefined,
            held: routine?.heldAt !== undefined,
            // (the warm-up, the teaching or the dance is going: every button needs a short hold)
            running: phase === "dancing" || (phase === "learning" && routine?.leadStartAt != null),
            song: show?.kind === "song",
          }
        : null,
    results: phase === "results" ? results : null,
    record: phase === "results" && isRecord(),
    after: phase === "results" ? afterNow() : [],
    over: fatal ? fatal.key : phase === "ended" ? "ended" : null,
    calTaps,
    back: tableUrl(),
    measure,
    quiet,
    solo: SOLO ? soloNow() : null,
  };
}

function render() {
  const v = viewNow();
  document.body.dataset.screen = v.screen;
  if (v.screen !== "run") {
    shown = "";
    lastBeat = null;
  }
  paint(h(Phone, { v, d: doing }), app);
  coverStage();
  if (SOLO) phoneHere(window.parent.document);
  // (a new screen's lines start empty: filled at the next frame)
  if (live.stage && !live.stage.dataset.on) {
    live.stage.dataset.on = "1";
    shown = "";
  }
}

// ---------- the light: a pulse on every beat the room hears, white on a hit, gold on a gold move

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
/** (the checks: when each beat's pulse of light began, this page's clock) */
const pulsesOfLight: number[] = [];
let beatLit = { at: -1e9, k: 0 };
let hitLit = { at: -1e9, k: 0 };
let upUntil = 0;
let lastBeat: number | null = null;
/** The beats on the beat in a row, for the word. */
let streak = 0;
let judgedShown = -1;

/** A beat judged: the word, the light, a hop. */
function showVerdict(j: Judged) {
  if (j.i === judgedShown || !state?.difficulty) return;
  judgedShown = j.i;
  if (following() === "none") return;
  const how = camHow.run === tracking.heard ? camHow.beats.get(j.i) : undefined;
  const r = ratingOf(j.verdict, j.off, state.difficulty, how ? how.alike : null);
  const gold = !!j.beat.gold && goldOk(j.verdict, state.difficulty);
  streak = j.verdict === "hit" ? streak + 1 : 0;
  const local = performance.now();
  if (gold) {
    hitLit = { at: local, k: 0.95 };
    navigator.vibrate?.([60, 40, 90]);
  } else if (j.verdict === "hit") hitLit = { at: local, k: 0.34 + 0.12 * Math.max(0, r - 2) };
  live.word?.closest<HTMLElement>(".run")?.toggleAttribute("data-gold", gold);
  if (j.verdict === "hit" || gold) upUntil = local + 300;
  const w = live.word;
  // (nothing said for a beat gone by: the light just stays down)
  if (!w || (r === 0 && !gold)) return;
  const words = ratingWords();
  w.textContent = gold ? words[5]! : words[r]!;
  w.dataset.r = gold ? "5" : String(r);
  if (streak >= 5) {
    const n = document.createElement("i");
    n.textContent = `×${streak}`;
    w.append(n);
  }
  w.animate(
    still
      ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
      : [{ transform: "scale(0.4)", opacity: 0 }, { transform: "scale(1.18)", opacity: 1, offset: 0.16 }, { transform: "scale(1)", offset: 0.3 }, { transform: "scale(1)", opacity: 1, offset: 0.78 }, { transform: "translateY(-14px)", opacity: 0 }],
    { duration: gold ? 1200 : 850, easing: "ease-out", fill: "forwards" },
  );
}

/**
 * One phone by itself: a practice dance winds down for a minute after its last beat (a song ends with
 * its own music). Its player is across the room, so a few seconds in, the results come by themselves.
 */
const WIND_DOWN_MS = 9000;
let wound: number | null = null;
function windDown(t: number) {
  const { zero, show } = tracking;
  if (zero === null || !show?.tailMs || wound === zero || t < zero + show.danceMs + WIND_DOWN_MS) return;
  wound = zero;
  act({ type: "FINISH_NOW" });
}

/** Every frame: on each beat the room hears, a pulse of light; the move and the count; the judge; your 团子. */
function frame() {
  const t = speakerNow();
  const local = performance.now();
  if (t !== null && !tracking.judge && tracking.heard.length) track();
  const run = tracking.heard;
  let bob = 0;
  if (t !== null && running()) {
    // (half a frame early, so the pulse lands on the beat on average rather than after it)
    const spot = spotAt(run, t + 8);
    const k = spot ? spot.i : -1;
    const b = spot ? run[spot.i]! : null;
    if (k !== lastBeat) {
      // (a phone that comes in mid-beat waits for the next one rather than pulsing off the beat)
      const first = lastBeat === null;
      lastBeat = k;
      if (b && !first && spot!.frac < 0.5) {
        pulsesOfLight.push(local);
        if (pulsesOfLight.length > 400) pulsesOfLight.shift();
        if (SOLO && cam?.on) onceMore(b);
        beatLit = { at: local, k: b.stage === "watch" || b.stage === "intro" || b.ready ? 0.05 : (b.count - 1) % 4 === 0 ? 0.22 : 0.13 };
      }
    }
    if (spot && b && b.stage !== "watch") bob = Math.exp(-spot.frac * 3.4);
    // (with the camera on, a beat is settled once the camera has seen enough to judge it)
    judgeBeats(cam?.on && state?.difficulty && tracking.show ? t - cam.lagMs(state.difficulty, tracking.show.beatMs) : t);
    showBeat(t);
    if (SOLO) windDown(t);
  } else {
    lastBeat = null;
    // (paused, or stuck with the TV's video, or picked and not on yet)
    const wait = !live.stage || !state || running() ? null : routine?.pausedAt !== undefined ? tr("暂停了", "Paused") : routine?.heldAt !== undefined ? tr("等电视上的视频", "Waiting for the video on the TV") : routine?.routineId === METRONOME_ID ? tr("准备好了就开始", "Start when everyone's ready") : tr("电视在准备歌……", "The TV is getting the song ready…");
    if (wait && live.stage!.textContent !== wait) {
      live.stage!.textContent = wait;
      live.stage!.closest(".run")?.toggleAttribute("data-dim", true);
    }
  }
  const flash = live.flash;
  if (flash) {
    const o = Math.max(beatLit.k * Math.exp((beatLit.at - local) / 130), hitLit.k * Math.exp((hitLit.at - local) / 230));
    flash.style.opacity = o < 0.004 ? "0" : o.toFixed(3);
  }
  // your 团子: down and up with the beat, and with how hard you're moving; arms up on a hit
  const me = live.me;
  if (me) {
    const e = energyNow();
    const up = local < upUntil || (state?.phase === "lobby" && e > 0.5);
    me.classList.toggle("is-up", up);
    if (!still) {
      const lift = up ? 9 : 0;
      const sway = state?.phase === "lobby" ? Math.sin(local / 90) * 9 * Math.min(1, e * 1.3) : 0;
      me.style.transform = `translateY(${(-lift - 5 * e).toFixed(1)}%) rotate(${sway.toFixed(1)}deg) scale(${(1 + 0.03 * bob).toFixed(3)}, ${(1 - 0.045 * bob).toFixed(3)})`;
    }
  }
  if (live.level) live.level.style.transform = `scaleX(${Math.min(1, energyNow() * 1.15).toFixed(2)})`;
  showCamera();
  if (live.sync) live.sync.textContent = clockSet() ? `${tr("已对时", "Clock set")} · ${tr("往返", "round trip")} ${Math.round(est.rttMs)} ms${est.confident ? "" : ` · ${tr("还不太准", "not settled yet")}`}` : tr("对时中……", "Setting the clock…");
  if (live.clock) live.clock.textContent = t === null ? tr("还没对时", "Clock not set yet") : `${clockText(t)}\n${tr("往返", "round trip")} ${Math.round(est.rttMs)} ms · ${est.samples} ${tr("次", "probes")}${state ? `\n${tr("电视延迟", "TV delay")} ${state.audioOffsetMs} ms` : ""}`;
  requestAnimationFrame(frame);
}

/** The camera's lines: whether it sees all of the player, and how like the coach they look. */
function showCamera() {
  if (!cam?.on) return;
  const put = (e: HTMLElement | null, text: string) => {
    if (e && e.textContent !== text) e.textContent = text;
  };
  const st = cam.status;
  put(live.camStatus, st === "ok" ? tr("看到你了：头到脚都在", "Got you: head to toe") : st === "feet" ? tr("往后退一点：要看到你的脚", "Step back a little: it needs to see your feet") : st === "loading" ? (cam.part > 0.02 ? tr(`摄像头正在准备 ${Math.round(cam.part * 100)}%`, `Getting the camera ready: ${Math.round(cam.part * 100)}%`) : tr("正在打开摄像头……", "Opening the camera…")) : tr("看不到你：站到手机前面 2 到 3 米", "Can't see you: stand 2 to 3 m in front of the phone"));
  live.camStatus?.classList.toggle("is-ok", st === "ok");
  if (document.body.dataset.sees !== st) document.body.dataset.sees = st;
  // (by itself: the bar has one line, so what stops it seeing you goes first)
  if (SOLO && st !== "ok") put(live.camAlike, st === "feet" ? tr("退后一点，要看到脚", "Step back: it needs your feet") : tr("看不到你了", "Can't see you"));
  else if (SOLO && !tracking.last) put(live.camAlike, tr("看到你了，准备好", "Got you: get ready"));
  else put(live.camAlike, tr(`像老师 ${Math.round(cam.alike * 100)}%`, `Like the coach: ${Math.round(cam.alike * 100)}%`));
}

/** The move, the count and what's next, as the room hears them (when they change). */
function showBeat(t: number) {
  const run = tracking.heard;
  const spot = spotAt(run, t);
  const b = spot ? run[spot.i]! : null;
  const nx = spot ? nextChange(run, spot.i, spot.frac) : null;
  const preview = nx && nx.beats <= PREVIEW_BEATS ? nx.beat : null;
  // (the room takes 看结果 a second after the dance's last beat is heard; the button comes half a
  // second after that, so a quick tap never lands before the room's clock gets there)
  const danceHeard = tracking.zero !== null && tracking.show ? t >= tracking.zero + tracking.show.danceMs + 1500 : false;
  const key = `${spot?.i ?? -1}|${preview ? `${preview.stage}${preview.move?.id}` : ""}|${getLang()}|${danceHeard}`;
  if (key === shown) return;
  shown = key;
  if (live.finish) live.finish.hidden = !danceHeard;
  // a new stretch of scored beats starts with no verdict from the one before
  const scored = !!b?.score;
  if (scored && !heardBeat.scored) tracking.last = null;
  heardBeat = { scored, stage: b?.stage ?? null };
  if (warming !== isWarming()) {
    warming = !warming;
    render();
  }
  const box = live.stage?.closest<HTMLElement>(".run");
  if (box) {
    // (watching the coach, or nothing on yet: the light's down)
    const dim = !b || b.stage === "watch" || b.stage === "intro" || !!b.ready;
    box.toggleAttribute("data-dim", dim);
  }
  const put = (e: HTMLElement | null, text: string) => {
    if (e) e.textContent = text;
  };
  if (!b) {
    put(live.stage, run.length > 0 && t < run[0]!.t ? tr("马上开始，看电视", "Starting: watch the TV") : "");
    put(live.move, "");
    put(live.next, "");
    return;
  }
  put(live.stage, b.stage === "dance" ? "" : b.stage === "intro" ? tr("听前奏，准备好", "The intro: get ready") : b.part ? partTitle(b.part, false) : stageName(b.stage));
  put(live.move, b.move ? moveName(b.move) : "");
  const g = goldIn(run, spot!.i, 4);
  // (on the gold move itself, only that)
  put(live.next, [g === null ? "" : goldAheadText(g), preview && g === null ? `${tr("接下来：", "Next: ")}${nextName(preview, b)}` : ""].filter(Boolean).join(" · "));
  const dots = live.dots?.children;
  if (dots) for (let i = 0; i < dots.length; i++) dots[i]!.className = i === b.count - 1 ? "is-now" : i < b.count - 1 ? "is-on" : "";
}

// ---------- the pulse: how this player is moving, for their 团子 on the TV

/** How hard this player is moving now (0 to 1): the sensor's energy, or a tap's that fades. */
function energyNow(): number {
  const local = performance.now();
  const tap = Math.exp(-Math.max(0, local - tappedAt) / 350);
  return Math.max(motion.level(local), cam?.level(local) ?? 0, tap);
}

let pulse = { at: 0, e: -1, judged: -1 };
/** Eight times a second: the energy, while a dance plays with a beat's verdict once it's judged; between dances only while they're waving it. */
setInterval(() => {
  if (!sock?.isOpen || !state) return;
  const e = Math.round(energyNow() * 100) / 100;
  const now = performance.now();
  if (!running()) {
    if (state.phase !== "lobby" && state.phase !== "results") return;
    if (Math.abs(e - pulse.e) < 0.04 && (e < 0.1 || now - pulse.at < 600)) return;
    sock.send({ t: "pulse", e });
    pulse = { at: now, e, judged: pulse.judged };
    return;
  }
  const j = tracking.last;
  // (a phone that isn't following its player has nothing to say about their beats)
  const fresh = j && j.i !== pulse.judged && following() !== "none" ? j : null;
  // (nothing new: one now and then, so the TV sees a player who stopped)
  if (!fresh && Math.abs(e - pulse.e) < 0.04 && now - pulse.at < 600) return;
  // (a beat judged: how well, for the TV's word over this player, and the parts a camera saw wrong)
  const how = fresh && camHow.run === tracking.heard ? camHow.beats.get(fresh.i) : undefined;
  const r = fresh && state.difficulty ? ratingOf(fresh.verdict, fresh.off, state.difficulty, how ? how.alike : null) : null;
  sock.send({ t: "pulse", e, v: fresh ? fresh.verdict : null, ...(fresh?.beat.gold ? { g: true as const } : {}), ...(r !== null ? { r } : {}), ...(how?.off ? { o: how.off } : {}) });
  pulse = { at: now, e, judged: fresh ? fresh.i : pulse.judged };
}, 125);

// the clock drifts and Wi-Fi changes: a few more pings every 15 s
setInterval(() => {
  if (sock?.isOpen) burst(3);
}, 15000);

// for scripts/timing-check.cjs and scripts/song-check.cjs: what this phone thinks and has done, and
// a host's action (song-check starts the short test dance, which no page lists, with it)
Object.assign(window, {
  partyDebug: {
    clock: () => ({ ...est }),
    state: () => state,
    myId,
    people: () => people,
    judged: () => tracking.last,
    sent: () => tracking.sent,
    dancing: () => tracking.judge?.dancing ?? false,
    act,
    /** the connection drops for `ms` (song-check: the bars sent meanwhile must still get there) */
    drop: (ms: number) => sock?.pause(ms),
    /** a pretend hand: a reading of the motion sensor (m/s², gravity out) at this page's time */
    motion: (a: number, t: number) => motion.feed(a, t),
    /** a pretend move now (the checks: a player moving on the times they're given) */
    tap: () => {
      tapMove(performance.now());
      tappedAt = performance.now();
    },
    energy: energyNow,
    pulsesOfLight,
    /** a pretend camera and player (camera.ts pretend): the coach's moves `lagMs` late, a `wrong` move all along, or `still` */
    camera: async (how?: { lagMs?: number; wrong?: string; still?: boolean }) => {
      const c = await loadCamera();
      c?.pretend(how);
      render();
      return !!c;
    },
    solo: () => (SOLO ? soloNow() : null),
    cameraState: () => (cam ? { on: cam.on, status: cam.status, alike: cam.alike } : null),
    cameraOff: () => {
      cam?.stop();
      render();
    },
  },
});

setLang(getLang());
render();
requestAnimationFrame(frame);
// this tab was in this room before a reload: back in without the form
try {
  if (code && !SOLO && sessionStorage.getItem("party:room") === code) join(true);
} catch {
  // no session storage: the form
}
// one phone by itself: the songs are up already; the stage says when it's there, and when its room is
if (SOLO) {
  window.partyPhone = () => {
    if (ready) stage()?.need(ready.id);
    const c = stage()?.room();
    if (c && c !== code) {
      code = c;
      join(true);
    } else render();
  };
  window.partyPhone();
}
