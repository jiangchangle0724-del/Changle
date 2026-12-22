// A phone's page, /party/join: join with the code, set its clock by the speaker's (8 pings, then a
// few every 15 s), and flash on every beat the room hears.
// The first one in is the host: they pick a dance or a song and steer it, everything the room does
// (the TV has no buttons, and speaks the host's language); they can measure the TV's delay too (a
// big button to tap along with the TV). While a dance plays, the phone shows the move and the count and has one big button
// to tap on every beat: it stands in for the motion sensor (the plan's 假体感) until task A2. The
// phone judges each tap against the beat the room hears (shared/taps.ts) and sends the room the
// dance's beats a bar at a time. The real phone screen is task C4
// (docs/codex-tasks/dance-C4-phone-screen.md): this page keeps the timing and leaves the look to it.
import type { RoomState } from "../../../party-base/src/index";
import { METRONOME_ID, ROUTINES } from "../shared/catalog";
import { SONGS, festiveSeason, type Song } from "../shared/songs";
import { LOOKS, lookName } from "../shared/looks";
import type { HostAction, How, Results, RoutineInfo, ServerMsg, Team } from "../shared/protocol";
import { PREVIEW_BEATS, anchorsOf, buildShow, danceStart, goldIn, nextChange, planRun, runEnd, runKey, spotAt, type Mode, type RunBeat, type Show } from "../shared/show";
import { shareButton } from "./share";
import { starsOf } from "../shared/stars";
import { BeatJudge, goldOk, ratingOf, type Batch, type Judged, type Verdict } from "../shared/taps";
import { ClockSync, RoomSocket, ScreenAwake, TABLE, backToTable, clockText, el, getLang, setLang, tableUrl, tapTime, tr, wsUrl } from "./common";
import type { PhoneCamera } from "./camera";
import { MotionSense } from "./motion";
import { awardName, bodyHint, danceName, difficultyName, goldAheadText, goldVerdictText, moveName, remindBox, restHint, routineName, showMinutes, songArtist, songTitle, stageName, styleName, teamName, teamOutcome, teamPoints, teamWhy, teamWinsLine, verdictText } from "./words";

const app = document.getElementById("app")!;
const flash = document.getElementById("flash")!;

const myId = loadId();
const myKey = loadKey();
let code = (new URLSearchParams(location.search).get("code") ?? "").toUpperCase();
let name = loadName();
let sock: RoomSocket | null = null;
let state: RoomState | null = null;
let routine: RoutineInfo | null = null;
let results: Results | null = null;
/** 分两队比赛, when the host has it on: who is on which team, and the dances each has won. */
let teams: Record<string, Team> | null = null;
let teamWins: [number, number] = [0, 0];
let fatal: Extract<ServerMsg, { t: "fatal" }> | null = null;
let notice = "";
let noticeTimer: ReturnType<typeof setTimeout> | null = null;
let taps = 0;
/** The timing readouts and the metronome, for the checks and a field test: /party/join?timing */
const measure = new URLSearchParams(location.search).has("timing");
let endArmed = false;
/** The host's choice in the lobby: which dance, learn it first or just dance. */
let pick = ROUTINES[0]?.id ?? "";
let mode: Mode = "learn";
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
  padPop();
});
/** When the checks last tapped (partyDebug.tap: this page's clock): the TV's energy for that pretend player. */
let tappedAt = -1e9;

/** Which 团子 this phone asks for as it joins: the one it had last time, or any. */
const wishLook = (() => {
  try {
    const k = Number(localStorage.getItem("party:look") ?? "x");
    if (Number.isInteger(k) && k >= 0 && k < LOOKS.length) return k;
  } catch {
    // no storage: any
  }
  return Math.floor(Math.random() * LOOKS.length);
})();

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

/** The motion sensor on, in a tap (iPhones ask in one); quietly: motionSwitch() says so when it can't be. */
function wakeMotion() {
  if (motion.on || motion.denied || cam?.on || !MotionSense.supported()) return;
  void motion.start().then((ok) => {
    if (ok) motionAsked = performance.now();
    tellHow();
    if (sock) render();
  });
}
// (a phone that needn't ask starts by itself; one that must, with whatever tap comes first, a reload's too)
for (const type of ["pointerup", "touchend"]) document.addEventListener(type, () => sock && wakeMotion(), { capture: true, passive: true });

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
    s.src = "/party/camera.js";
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

function join() {
  code = code.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{4}$/.test(code)) {
    say(tr("房间码是大屏上的 4 个字", "The room code is the 4 characters on the big screen"));
    return;
  }
  try {
    localStorage.setItem("party:name", name);
  } catch {
    // fine
  }
  void awake.on();
  history.replaceState(null, "", `?code=${code}${TABLE ? `&table=${TABLE}` : ""}${measure ? "&timing" : ""}`);
  try {
    // a reload of this tab goes straight back in
    sessionStorage.setItem("party:room", code);
  } catch {
    // fine: a reload shows the form again
  }
  fatal = null;
  if (!MotionSense.asks()) wakeMotion();
  sock = new RoomSocket(() => wsUrl(code, { id: myId, key: myKey, name: name.trim(), look: String(wishLook), lang: getLang() }), onMsg, (open) => {
    if (open) {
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
      teams = m.teams ?? null;
      teamWins = m.teamWins ?? [0, 0];
      if (state.phase === "calibrating" && before !== "calibrating") taps = 0;
      endArmed = false;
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
      renderSync();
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
      return tr("电视连不上 YouTube", "The TV can't reach YouTube");
    case "not_for_songs":
      return tr("跳歌的时候不能回到上一段", "A song can't go back a part");
    default:
      return message;
  }
}

function say(text: string) {
  notice = text;
  if (noticeTimer) clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice = "";
    render();
  }, 3500);
  render();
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
    tracking = { key, show, heard, zero: show && a && s && start !== null ? start - a.fromBeat * show.beatMs + s.audioOffsetMs : null, judge: null, last: null, recent: [], batches: kept, sent: 0 };
    goldShown = { i: -1, until: 0 };
  }
  const now = speakerNow();
  if (!tracking.judge && tracking.heard.length && now !== null && s?.difficulty) tracking.judge = new BeatJudge(tracking.heard, s.difficulty, now);
}

/** The verdict's box bounces: a move the sensor felt. */
function padPop() {
  const pad = parts.pad;
  if (!pad) return;
  pad.classList.remove("hit");
  void pad.offsetWidth;
  pad.classList.add("hit");
}

/** A peak of the phone's motion (at `local`, this page's clock): a move. */
function tapMove(local: number) {
  const at = speakerNow(local);
  if (at === null || !tracking.judge) return;
  tracking.judge.move(at);
}

/** Judge the beats whose window has closed; send the dance's whole bars to the room. */
function judgeBeats(now: number) {
  const j = tracking.judge;
  if (!j) return;
  const judged = j.settle(now);
  for (const x of judged) {
    tracking.last = x;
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
  if (judged.length) renderBeat();
}

// ---------- the page

const parts: { count?: HTMLElement; sync?: HTMLElement; clock?: HTMLElement; stage?: HTMLElement; move?: HTMLElement; body?: HTMLElement; next?: HTMLElement; pad?: HTMLElement; verdict?: HTMLElement; meter?: HTMLElement; level?: HTMLElement; finish?: HTMLButtonElement; camStatus?: HTMLElement; camAlike?: HTMLElement } = {};
/** What the run's lines show, so a frame only touches the page when it changes. */
let shown = "";
/** The beat the room hears now: whether it's scored (the big button counts), and its stage. */
let heardBeat: { scored: boolean; stage: RunBeat["stage"] | null } = { scored: false, stage: null };

const running = () => !!state && (state.phase === "learning" || state.phase === "dancing") && tracking.heard.length > 0;

/** A button is being held (holdButton): the page isn't redrawn under the finger, only once it lets go. */
let held = false;
let drawAfterHold = false;

function render() {
  if (held) {
    drawAfterHold = true;
    return;
  }
  app.replaceChildren();
  for (const k of Object.keys(parts) as (keyof typeof parts)[]) parts[k] = undefined;
  shown = "";
  app.append(topBar());
  if (fatal) {
    const box = el("section", "start");
    const text = fatal.key === "noRoom" ? tr("找不到这个房间，看看房间码对不对", "No room with that code: check it on the big screen") : fatal.key === "full" ? tr("房间满了（最多 15 人）", "The room is full (15 at most)") : fatal.key === "ended" ? tr("房间已结束", "The room has ended") : tr("加入不了", "Couldn't join");
    box.append(el("h1", "title", text));
    const again = el("button", "btn big", tr("换个房间码", "Try another code"));
    again.onclick = () => {
      fatal = null;
      sock = null;
      state = null;
      code = "";
      history.replaceState(null, "", location.pathname);
      render();
    };
    box.append(again);
    if (fatal.key === "ended" || fatal.key === "noRoom") {
      const start = el("a", "btn", tr("自己开一局一起跳", "Start your own Dance Along"));
      start.href = "/g/dance-along?from=qr";
      box.append(start);
    }
    app.append(box);
    return;
  }
  if (!sock) {
    app.append(joinForm());
    return;
  }
  const run = running();
  document.body.classList.toggle("is-run", run);
  const main = el("main", "phone");
  const called = state?.players.find((p) => p.id === myId)?.name ?? (name.trim() || lookName(wishLook, getLang()));
  const line = el("p", "room-line", `${tr("房间", "Room")} ${code} · ${called}${isHost() ? ` · ${tr("主人", "host")}` : ""}`);
  // 分两队比赛: which team this phone dances for
  const mine = teams?.[myId];
  if (mine !== undefined) line.append(el("span", `team-chip t${mine}`, teamName(mine)));
  main.append(line);
  if (measure) {
    parts.sync = el("p", "sync");
    main.append(parts.sync);
  }
  if (run) main.append(dancePanel());
  else {
    main.append(el("h2", "phase", phaseTitle()));
    parts.count = el("div", "count");
    main.append(parts.count);
    if (state?.phase === "calibrating" && isHost()) main.append(tapPad());
    if (state?.phase === "results" && results) main.append(myResults(results));
    if (state?.phase === "lobby" || state?.phase === "results") {
      const m = motionSwitch();
      if (m) main.append(m);
      const c = cameraSwitch();
      if (c) main.append(c);
    }
  }
  if (isHost()) main.append(hostPanel());
  // the host's pick: what to do with it, over the page (danceSheet)
  const sheet = sheetOpen && isHost() && state?.phase === "lobby" ? danceSheet() : null;
  if (!sheet) sheetOpen = false;
  if (notice) main.append(el("p", "notice", notice));
  if (state && !run) main.append(playerList());
  if (measure) {
    parts.clock = el("div", "measure-clock");
    main.append(parts.clock);
  }
  app.append(main);
  // (while the sheet is up, the page behind it can't be tapped, tabbed to or read out)
  if (sheet) {
    for (const c of Array.from(app.children)) (c as HTMLElement).inert = true;
    app.append(sheet);
  }
  renderSync();
  renderBeat();
}

function topBar(): HTMLElement {
  const bar = el("header", "bar");
  bar.append(el("span", "brand", tr("一起跳", "Dance Along")));
  const tools = el("span", "bar-tools");
  // from a changle.ca table: the way back to it
  const back = tableUrl();
  if (back) {
    const a = el("a", "chip", tr("回到桌子", "Back to the table"));
    a.href = back;
    tools.append(a);
  }
  const lang = el("button", "chip", getLang() === "zh" ? "EN" : "中文");
  lang.onclick = () => {
    setLang(getLang() === "zh" ? "en" : "zh");
    sock?.send({ t: "lang", lang: getLang() });
    render();
  };
  tools.append(lang);
  bar.append(tools);
  return bar;
}

function joinForm(): HTMLElement {
  const form = el("form", "start");
  form.append(el("h1", "title", tr("一起跳 · 加入", "Dance Along · Join")));
  const codeField = el("label", "field");
  codeField.append(el("span", "", tr("房间码", "Room code")));
  const codeInput = el("input");
  codeInput.id = "code";
  codeInput.value = code;
  codeInput.maxLength = 4;
  codeInput.autocapitalize = "characters";
  codeInput.autocomplete = "off";
  codeInput.oninput = () => (code = codeInput.value);
  codeField.append(codeInput);
  form.append(codeField);
  const nameField = el("label", "field");
  nameField.append(el("span", "", tr("你的名字（不填也行）", "Your name (or leave it)")));
  const nameInput = el("input");
  nameInput.id = "name";
  nameInput.value = name;
  nameInput.maxLength = 16;
  nameInput.placeholder = lookName(wishLook, getLang());
  nameInput.setAttribute("autocomplete", "nickname");
  nameInput.oninput = () => (name = nameInput.value);
  nameField.append(nameInput);
  form.append(nameField);
  const go = el("button", "btn big", tr("加入", "Join"));
  go.type = "submit";
  form.append(go);
  if (MotionSense.asks()) form.append(el("p", "hint", tr("手机会问能不能用「运动与方向」：点允许，它才知道你在跳。", "Your phone will ask about motion access: allow it, so it can feel you dance.")));
  if (notice) form.append(el("p", "notice", notice));
  form.onsubmit = (e) => {
    e.preventDefault();
    // (an iPhone asks for the motion sensor in this same tap: nothing else to turn on after it)
    wakeMotion();
    join();
  };
  return form;
}

function isHost(): boolean {
  return !!state?.players.find((p) => p.id === myId)?.isHost;
}

function phaseTitle(): string {
  if (!state) return tr("连接中……", "Connecting…");
  const host = isHost();
  switch (state.phase) {
    case "lobby":
      if (!state.speakerConnected) return tr("等大屏连上", "Waiting for the big screen");
      return host ? tr("选一支舞，人齐了就开始", "Pick a dance and start when everyone's in") : tr("等主人选舞", "Waiting for the host to pick a dance");
    case "calibrating":
      return host ? tr("量电视的延迟：听到电视的声音就点下面的大按钮", "The TV's delay: tap the big button each time you hear the TV") : tr("主人在量电视的延迟", "The host is measuring the TV's delay");
    case "learning":
      if (routine?.pausedAt !== undefined) return host ? tr("暂停了，点「继续」接着跳", "Paused: tap Carry on to go on") : tr("暂停了，等主人继续", "Paused: the host will carry on");
      return host ? tr("准备好了就点「开始跳」", "Tap Dance when everyone's ready") : tr("准备", "Get ready");
    case "dancing":
      if (routine?.pausedAt !== undefined) return host ? tr("暂停了，点「继续」接着跳", "Paused: tap Carry on to go on") : tr("暂停了，等主人继续", "Paused: the host will carry on");
      if (routine?.heldAt !== undefined) return tr("等电视上的视频：它一动就接着跳", "Waiting for the video on the TV: the dance picks up when it plays");
      return tr("跟着闪光的节奏动起来", "Move with the flashes");
    case "results":
      return tr("跳完了", "That's the song");
    case "ended":
      return tr("房间已结束", "The room has ended");
  }
}

/** Calibration: the host taps each time the TV clicks. */
function tapPad(): HTMLElement {
  const pad = el("button", "btn tap-pad", `${tr("点", "Tap")}\n${taps} / 8`);
  // pointerdown, not click: a click comes after the finger lifts, later than the tap
  pad.addEventListener(
    "pointerdown",
    (e) => {
      const at = speakerNow(tapTime(e));
      if (at === null) return;
      sock?.send({ t: "tap", at });
      taps++;
      pad.textContent = `${tr("点", "Tap")}\n${taps} / 8`;
      pad.classList.remove("hit");
      void pad.offsetWidth;
      pad.classList.add("hit");
    },
    { passive: true },
  );
  return pad;
}

/**
 * While a dance plays: the move and the count (filled every frame), the verdict on each beat, this
 * player's meter. Nothing to tap: the phone in hand (the motion sensor) or its camera does the
 * dancing (Steve, 12-04: no tapping on the beat).
 */
function dancePanel(): HTMLElement {
  const box = el("section", "dance");
  parts.stage = el("p", "dance-stage");
  parts.move = el("p", "dance-move");
  parts.body = el("p", "dance-body");
  parts.count = el("div", "count");
  parts.next = el("p", "dance-next");
  box.append(parts.stage, parts.move, parts.body, parts.count, parts.next);
  const m = motionSwitch();
  if (following() === "none") {
    // (nothing is following them: the way to turn it on instead of a verdict on every beat)
    if (m) box.append(m);
  } else {
    const pad = el("div", "dance-pad");
    parts.verdict = el("span", "dance-verdict", verdictText(null));
    pad.append(parts.verdict);
    parts.pad = pad;
    parts.meter = el("p", "dance-meter");
    box.append(pad, parts.meter);
    if (m) box.append(m);
  }
  const c = cameraSwitch();
  if (c) box.append(c);
  return box;
}

/** When the sensor was turned on (page clock): readings should come within a moment of it. */
let motionAsked = Infinity;

/**
 * Hold the phone and dance: the switch for the motion sensor (iPhones ask once, in this tap). The
 * big button keeps working beside it. Nothing on a computer.
 */
function motionSwitch(): HTMLElement | null {
  if (!MotionSense.supported() || cam?.on) return null;
  const box = el("div", "motion");
  if (motion.on && !motion.live && performance.now() - motionAsked > 2500) {
    box.append(el("p", "hint", tr("这台手机读不到动作：开摄像头跳吧。", "This phone can't feel you move: use its camera.")));
    return box;
  }
  if (motion.on) {
    box.append(el("p", "motion-on", tr("手机跟上你了：拿在手里，跟着老师跳就行", "Your phone is with you: hold it and dance with the coach")));
    const lv = el("span", "motion-level");
    lv.append(el("i"));
    parts.level = lv;
    box.append(lv);
    return box;
  }
  const b = el("button", "btn primary motion-btn", tr("点一下，让手机跟上你", "Tap so your phone can follow you"));
  b.onclick = async () => {
    const ok = await motion.start();
    if (ok) motionAsked = performance.now();
    if (!ok) say(motion.denied ? tr("没拿到体感权限。可以在设置里允许，或者开摄像头跳。", "No motion access. Allow it in Settings, or use the camera.") : tr("这台手机读不到体感，开摄像头跳也行。", "This phone has no motion sensor: use the camera instead."));
    render();
  };
  box.append(b);
  if (motion.denied) box.append(el("p", "hint", tr("刚才点了不允许：把这个页面关掉，重新扫码进来，再点允许。", "It was turned down: close this page, scan the code again, and allow it this time.")));
  return box;
}

/**
 * Stand the phone up and dance hands-free: the camera mode's switch, and once it's on, what the
 * camera sees (the picture as a mirror, the body drawn on it), whether it sees all of the player, and
 * during a dance how like the coach they look. The motion sensor goes off while it's on.
 */
function cameraSwitch(): HTMLElement | null {
  if (!camSupported()) return null;
  const box = el("div", "camera");
  if (cam?.on) {
    box.append(cam.view);
    parts.camStatus = el("p", "cam-status");
    box.append(parts.camStatus);
    if (running()) {
      parts.camAlike = el("p", "cam-alike");
      box.append(parts.camAlike);
    }
    const row = el("div", "cam-row");
    const flip = el("button", "btn quiet", tr("换前后摄像头", "Switch camera"));
    flip.onclick = async () => {
      await cam?.flip();
      render();
    };
    const off = el("button", "btn quiet", tr("关摄像头", "Camera off"));
    off.onclick = () => {
      cam?.stop();
      render();
    };
    row.append(flip, off);
    box.append(row, el("p", "hint", tr("画面只在这台手机上，不录也不上传。", "The picture stays on this phone: nothing is recorded or sent.")));
    showCamera();
    return box;
  }
  const b = el("button", "btn camera-btn", camOpening ? tr("正在打开摄像头…第一次要下载一会儿", "Opening the camera… the first time takes a moment") : tr("开摄像头：手机立起来，不用拿着跳", "Use the camera: stand your phone up, dance hands-free"));
  b.disabled = camOpening;
  b.onclick = async () => {
    camOpening = true;
    render();
    const c = await loadCamera();
    const ok = c ? await c.start() : false;
    camOpening = false;
    if (ok) motion.stop();
    else say(cameraProblem(c ? c.status : "failed"));
    render();
  };
  box.append(b, el("p", "hint", tr("像 Just Dance 的摄像头模式：手机立在 2 到 3 米外对着你，看你整个人跳，手和脚都算。", "Like Just Dance's camera mode: the phone stands 2 to 3 m away facing you and watches your whole body, hands and feet.")));
  if (/MicroMessenger/i.test(navigator.userAgent)) box.append(el("p", "hint", tr("微信里可能打不开摄像头：点右上角「…」，选在浏览器打开。", "WeChat may not open the camera: tap … at the top right and open this page in your browser.")));
  return box;
}

/** Why the camera didn't open. */
function cameraProblem(status: string): string {
  if (status === "denied") return tr("没拿到摄像头权限：在设置里允许，或者开体感跳。", "No camera access: allow it in Settings, or use motion.");
  if (status === "noCamera") return tr("这台手机打不开摄像头，开体感跳吧。", "This phone can't open its camera: use motion.");
  return tr("这台手机跑不动摄像头模式，开体感跳吧。", "The camera mode can't run on this phone: use motion.");
}

/** The camera's lines, every frame: whether it sees all of the player, and how like the coach they look. */
function showCamera() {
  if (!cam?.on) return;
  if (parts.camStatus) {
    const st = cam.status;
    const text =
      st === "ok"
        ? tr("看到你了：头到脚都在", "Got you: head to toe")
        : st === "feet"
          ? tr("往后退一点：要看到你的脚", "Step back a little: it needs to see your feet")
          : st === "loading"
            ? tr("正在打开摄像头…", "Opening the camera…")
            : tr("看不到你：站到手机前面 2 到 3 米", "Can't see you: stand 2 to 3 m in front of the phone");
    if (parts.camStatus.textContent !== text) parts.camStatus.textContent = text;
    parts.camStatus.classList.toggle("is-ok", st === "ok");
  }
  if (parts.camAlike) {
    const text = tr(`像老师 ${Math.round(cam.alike * 100)}%`, `Like the coach: ${Math.round(cam.alike * 100)}%`);
    if (parts.camAlike.textContent !== text) parts.camAlike.textContent = text;
  }
}

function myResults(r: Results): HTMLElement {
  const box = el("section", "my-results");
  const dn = danceName(r.routineId);
  if (dn) box.append(el("p", "dance-stage", `${dn} · ${difficultyName(r.difficulty)}`));
  // every few dances: have some water, or a rest (the TV says it too)
  if (r.remind) box.append(remindBox(r.remind));
  // 分两队比赛: who won, and this phone's side of it
  if (r.teams) {
    const t = r.teams;
    const side = t.of[myId];
    const card = el("div", `team-result${t.winner !== null ? ` t${t.winner}` : ""}`);
    card.append(el("p", "team-result-title", teamOutcome(t)));
    card.append(el("p", "team-result-score", `${teamName(0)} ${teamPoints(t.scores[0])} : ${teamPoints(t.scores[1])} ${teamName(1)}`));
    if (side !== undefined && t.winner !== null) card.append(el("p", "team-result-mine", side === t.winner ? tr(`你们${teamName(side)}赢了这一首`, `Your team, ${teamName(side)}, took this one`) : tr(`你们${teamName(side)}这一首输了，下一首赢回来`, `Your team, ${teamName(side)}, lost this one: win the next`)));
    card.append(el("p", "hint", `${teamWhy(t)} · ${teamWinsLine(t.wins)}`));
    box.append(card);
  }
  const me = r.players.find((p) => p.id === myId);
  if (!me) {
    box.append(el("p", "lead", tr("这一首你没有动手机。下一首拿着手机跳，或者开摄像头跳，就能上榜。", "Your phone didn't move this time. Dance with it in hand, or with its camera on, to get on the board.")));
  } else {
    // (your stars, as the TV lights them: shared/stars.ts)
    const { stars, superstar } = starsOf(me.participation);
    const st = el("p", "my-stars", `${"★".repeat(stars)}${"☆".repeat(5 - stars)}`);
    st.setAttribute("role", "img");
    st.setAttribute("aria-label", tr(`${stars} 颗星`, `${stars} of 5 stars`));
    box.append(st);
    if (superstar) box.append(el("p", "my-superstar", tr("超级巨星！", "SUPERSTAR!")));
    box.append(el("p", "my-score", r.difficulty === "easy" ? tr(`你跟上了 ${me.participation}% 的拍子`, `You moved on ${me.participation}% of the beats`) : tr(`得分 ${me.participation}`, `Score ${me.participation}`)));
    const mine = (["steady", "hype", "effort"] as const).filter((k) => r.awards[k] === myId);
    if (mine.length) box.append(el("p", "my-award", `${tr("你拿到：", "You won: ")}${mine.map(awardName).join(" · ")}`));
    box.append(el("p", "lead", tr(`连着踩准最多 ${me.bestStreak} 拍`, `Your best run: ${me.bestStreak} beats on the beat`)));
    if (r.golds) box.append(el("p", "my-gold", tr(`金色动作跳中 ${me.gold} / ${r.golds}`, `Gold moves: ${me.gold} of ${r.golds}`)));
    const today = new Date();
    const two = (n: number) => String(n).padStart(2, "0");
    const t = r.teams;
    // (not for the metronome: a timing test, not a dance)
    if (r.routineId !== METRONOME_ID) box.append(shareButton({
      zh: getLang() === "zh",
      dance: dn,
      difficulty: difficultyName(r.difficulty),
      easy: r.difficulty === "easy",
      name: me.name,
      score: me.participation,
      bestStreak: me.bestStreak,
      gold: me.gold,
      golds: r.golds,
      awards: mine.map(awardName),
      team: t ? {
        outcome: teamOutcome(t),
        score: `${teamName(0)} ${teamPoints(t.scores[0])} : ${teamPoints(t.scores[1])} ${teamName(1)}`,
        mine: t.of[myId] === undefined ? null : teamName(t.of[myId]),
      } : null,
      date: `${today.getFullYear()}-${two(today.getMonth() + 1)}-${two(today.getDate())}`,
    }, t?.winner ?? null));
  }
  return box;
}

/** While a dance runs, a host's button needs holding this long (party.css .btn.hold fills in as long). */
const HOLD_MS = 700;

/**
 * A button that acts only once held for HOLD_MS: while a dance runs the host dances with the phone in
 * hand, and a palm brushing the screen mustn't pause or stop it for everyone (the dance apps keep
 * their dancing screen safe from stray touches the same way). A key held as long works too.
 */
function holdButton(label: string, cls: string, fire: () => void): HTMLButtonElement {
  const b = el("button", `${cls} hold`, `${label}${tr("（按住）", " (hold)")}`);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const letGo = () => {
    timer = null;
    held = false;
    b.classList.remove("is-holding");
    if (drawAfterHold) {
      drawAfterHold = false;
      render();
    }
  };
  const stop = () => {
    if (timer === null) return;
    clearTimeout(timer);
    letGo();
  };
  const start = () => {
    if (timer !== null || held) return;
    held = true;
    b.classList.add("is-holding");
    timer = setTimeout(() => {
      if (b.isConnected) fire();
      letGo();
    }, HOLD_MS);
  };
  b.addEventListener("pointerdown", (e) => {
    // (the finger stays this button's while held, even if it slides a little)
    b.setPointerCapture?.(e.pointerId);
    start();
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"] as const) b.addEventListener(ev, stop);
  b.addEventListener("keydown", (e) => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
      e.preventDefault();
      start();
    }
  });
  b.addEventListener("keyup", stop);
  b.addEventListener("blur", stop);
  // (a long press on a phone mustn't open the text menu)
  b.addEventListener("contextmenu", (e) => e.preventDefault());
  return b;
}

function hostPanel(): HTMLElement {
  const box = el("section", "host-panel");
  // while the warm-up or the dance plays, every button needs a short hold (holdButton)
  const running = (state?.phase === "dancing" || (state?.phase === "learning" && routine?.leadStartAt != null)) && routine?.pausedAt === undefined;
  const button = (label: string, action: HostAction, cls = "btn") => {
    const b = running ? holdButton(label, cls, () => act(action)) : el("button", cls, label);
    if (!running) b.onclick = () => act(action);
    box.append(b);
    return b;
  };
  if (running) box.append(el("p", "hint", tr("跳舞的时候，按钮要按住一下才算，免得手掌碰到。", "While you dance, hold a button for a moment to use it, so a palm can't press it.")));
  const phase = state?.phase;
  switch (phase) {
    case "lobby": {
      box.append(routinePicker());
      button(tr("校准电视延迟", "Calibrate the TV delay"), { type: "START_CALIBRATION" });
      // (the timing test of docs/field-notes/2026-11-01.md)
      if (measure) button(tr("开始：120 拍节拍器", "Start: 120 BPM metronome"), { type: "START_LEARNING", routineId: METRONOME_ID }, "btn quiet");
      break;
    }
    case "calibrating":
      button(tr("跳过校准", "Skip calibration"), { type: "SKIP_CALIBRATION" });
      break;
    case "learning":
      if (routine?.pausedAt !== undefined) {
        button(tr("继续", "Carry on"), { type: "RESUME" }, "btn primary");
        button(tr("停下，回大厅", "Stop, back to the lobby"), { type: "BACK_TO_LOBBY" });
        break;
      }
      button(tr("开始跳", "Dance"), { type: "START_DANCING" }, "btn primary");
      if (routine?.leadStartAt !== null && routine?.leadStartAt !== undefined) button(tr("暂停", "Pause"), { type: "PAUSE" });
      button(tr("停下，回大厅", "Stop, back to the lobby"), { type: "BACK_TO_LOBBY" });
      break;
    case "dancing":
      if (routine?.pausedAt !== undefined) {
        button(tr("继续", "Carry on"), { type: "RESUME" }, "btn primary");
        button(tr("停下，回大厅", "Stop, back to the lobby"), { type: "BACK_TO_LOBBY" });
        break;
      }
      button(tr("暂停", "Pause"), { type: "PAUSE" });
      // (a song plays on in its video: no going back a part)
      if (!routine?.routineId.startsWith("song-")) button(tr("这一段再来", "This part again"), { type: "RESTART_SECTION" });
      // 看结果 once the whole dance has been heard (the cool-down can be skipped)
      parts.finish = button(tr("看结果", "See the results"), { type: "FINISH_NOW" }, "btn primary");
      parts.finish.hidden = true;
      button(tr("停下，回大厅", "Stop, back to the lobby"), { type: "BACK_TO_LOBBY" });
      break;
    case "results":
      button(tr("再跳一遍", "Dance it again"), { type: "START_DANCING" }, "btn primary");
      button(tr("换一支舞", "Pick another dance"), { type: "BACK_TO_LOBBY" });
      break;
    default:
      break;
  }
  // (not while a dance runs: stop it first)
  if (state && state.phase !== "ended" && !running) {
    const end = el("button", endArmed ? "btn danger" : "btn quiet", endArmed ? tr("确定结束房间", "Yes, end the room") : tr("结束房间", "End the room"));
    end.onclick = () => {
      if (endArmed) act({ type: "END_ROOM" });
      else {
        endArmed = true;
        render();
        setTimeout(() => {
          endArmed = false;
          render();
        }, 4000);
      }
    };
    box.append(end);
  }
  return box;
}

/** The host's list: the songs (YouTube, the real ones), then the library's dances, easy first; and whether to learn it first. */
function routinePicker(): HTMLElement {
  const box = el("div", "picker");
  box.append(el("p", "picker-title", tr("热歌（电视上放 YouTube 原版）", "Songs (the real ones, from YouTube on the TV)")));
  const songs = el("div", "picker-list");
  // (the songs with their own famous dance first; from December to February the New Year songs before them)
  const festive = festiveSeason(new Date().getMonth());
  const rank = (s: Song) => (festive && s.festive ? 2 : s.aligned ? 1 : 0);
  for (const song of [...SONGS].sort((a, b) => rank(b) - rank(a))) {
    const b = el("button", song.id === pick ? "pick is-on" : "pick");
    b.setAttribute("aria-pressed", String(song.id === pick));
    b.append(el("span", "pick-name", `${songTitle(song)} · ${songArtist(song)}`));
    const own = song.festive ? ` · ${tr("新年舞", "a New Year dance")}` : song.aligned ? ` · ${tr("原版舞", "its own dance")}` : "";
    b.append(el("span", "pick-meta", `${difficultyName(song.difficulty)}${own}`));
    b.onclick = () => openSheet(song.id);
    songs.append(b);
  }
  box.append(songs);
  box.append(el("p", "picker-title", tr("练习舞（鼓点伴奏）", "Practice dances (with a beat)")));
  const list = el("div", "picker-list");
  for (const r of ROUTINES) {
    const b = el("button", r.id === pick ? "pick is-on" : "pick");
    b.setAttribute("aria-pressed", String(r.id === pick));
    b.append(el("span", "pick-name", routineName(r)));
    const show = buildShow(r.id, mode);
    b.append(el("span", "pick-meta", `${difficultyName(r.difficulty)} · ${styleName(r.style)}${show ? ` · ${showMinutes(show)}` : ""}`));
    b.onclick = () => openSheet(r.id);
    list.append(b);
  }
  box.append(list);
  return box;
}

/**
 * The host picked a song or a dance: what to do with it comes up over the page, so nobody scrolls to
 * the bottom for it (Steve, 12-04): learn it first, or just dance, either one starting it; or pick
 * another. It closes on the phone's back button too.
 */
let sheetOpen = false;
let sheetInHistory = false;
/** It slides up once, when it opens: not again each time the room's state redraws the page. */
let sheetFresh = false;
function openSheet(id: string) {
  pick = id;
  sheetOpen = true;
  sheetFresh = true;
  if (!sheetInHistory) {
    history.pushState({ sheet: true }, "");
    sheetInHistory = true;
  }
  render();
}
function closeSheet() {
  sheetOpen = false;
  // (the back button's entry goes too; its popstate finds the sheet closed)
  if (sheetInHistory) {
    sheetInHistory = false;
    history.back();
  }
  render();
}
addEventListener("popstate", () => {
  sheetInHistory = false;
  if (sheetOpen) {
    sheetOpen = false;
    render();
  }
});

function danceSheet(): HTMLElement {
  const wrap = el("div", "sheet-wrap");
  const backdrop = el("div", "sheet-backdrop");
  backdrop.onclick = () => closeSheet();
  const box = el("section", sheetFresh ? "sheet is-new" : "sheet");
  sheetFresh = false;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  const song = SONGS.find((s) => s.id === pick);
  const r = ROUTINES.find((x) => x.id === pick);
  const title = song ? `${songTitle(song)} · ${songArtist(song)}` : r ? routineName(r) : danceName(pick) ?? "";
  box.setAttribute("aria-label", title);
  box.append(el("p", "sheet-title", title));
  if (song) box.append(el("p", "sheet-meta", [difficultyName(song.difficulty), song.festive ? tr("新年舞", "a New Year dance") : song.aligned ? tr("原版舞", "its own dance") : ""].filter(Boolean).join(" · ")));
  else if (r) box.append(el("p", "sheet-meta", `${difficultyName(r.difficulty)} · ${styleName(r.style)}`));
  for (const [m, label] of [
    ["learn", tr("先学再跳", "Learn it first")],
    ["dance", tr("直接跳", "Just dance")],
  ] as const) {
    const show = buildShow(pick, m);
    const b = el("button", m === "learn" ? "btn primary sheet-go" : "btn sheet-go", show ? `${label} · ${showMinutes(show)}` : label);
    b.onclick = () => {
      mode = m;
      act({ type: "START_LEARNING", routineId: pick, mode: m });
      closeSheet();
    };
    box.append(b);
  }
  // 分两队比赛: on or off for the dances from here on (who is on which team is with the players, below the songs)
  const row = el("div", "sheet-teams");
  const tb = el("button", teams ? "chip is-on" : "chip", teams ? tr("分两队比赛：开", "Team battle: on") : tr("分两队比赛", "Team battle"));
  tb.setAttribute("aria-pressed", String(!!teams));
  tb.onclick = () => act({ type: "TEAMS", on: !teams });
  row.append(tb);
  if (teams) {
    const n = [0, 1].map((t) => Object.values(teams!).filter((x) => x === t).length);
    row.append(el("span", "sheet-teams-sizes", tr(`红 ${n[0]} 人 · 蓝 ${n[1]} 人`, `Red ${n[0]} · Blue ${n[1]}`)));
    const again = el("button", "chip", tr("重新分", "Shuffle"));
    again.onclick = () => act({ type: "TEAMS_SHUFFLE" });
    row.append(again);
  }
  box.append(row);
  if (teams && (state?.players.length ?? 0) < 2) box.append(el("p", "hint", tr("两个人以上才比得起来。", "It takes two or more to have a contest.")));
  const other = el("button", "btn quiet", tr("换一首", "Pick another"));
  other.onclick = () => closeSheet();
  box.append(other);
  wrap.append(backdrop, box);
  return wrap;
}

function playerList(): HTMLElement {
  const host = isHost();
  const between = state!.phase === "lobby" || state!.phase === "results";
  const row = (p: RoomState["players"][number]) => {
    const t = teams?.[p.id];
    const li = el("li", `${p.id === myId ? "player me" : "player"}${t !== undefined ? ` t${t}` : ""}`, p.name);
    if (p.isHost) li.append(el("span", "host", tr("主人", "host")));
    // 分两队比赛: the host moves someone across (between dances; not the only one on a team, with
    // two or more in the room: there'd be nobody to play against)
    const alone = t !== undefined && Object.values(teams!).filter((x) => x === t).length === 1 && state!.players.length >= 2;
    if (host && between && t !== undefined && !alone) {
      const to = t === 0 ? 1 : 0;
      const swap = el("button", "kick swap", "⇄");
      swap.setAttribute("aria-label", tr(`把 ${p.name} 换到${teamName(to)}`, `Move ${p.name} to ${teamName(to)}`));
      swap.onclick = () => act({ type: "TEAM_SWAP", playerId: p.id });
      li.append(swap);
    }
    if (host && p.id !== myId) {
      const kick = el("button", "kick", "×");
      kick.setAttribute("aria-label", tr(`请 ${p.name} 离开`, `Remove ${p.name}`));
      kick.onclick = () => act({ type: "KICK", playerId: p.id });
      li.append(kick);
    }
    return li;
  };
  if (!teams) {
    const ul = el("ul", "players");
    for (const p of state!.players) ul.append(row(p));
    // 分两队比赛, the host's to turn on (here, and in a song's sheet), once there are two to play
    if (!(host && between && state!.players.length >= 2)) return ul;
    const box = el("section", "players-box");
    const tools = el("div", "teams-tools");
    const on = el("button", "chip", tr("分两队比赛", "Team battle"));
    on.onclick = () => act({ type: "TEAMS", on: true });
    tools.append(on);
    box.append(ul, tools);
    return box;
  }
  // 分两队比赛: Red's dancers, then Blue's, and the dances each has won
  const box = el("section", "teams");
  box.append(el("p", "teams-title", `${tr("分两队比赛", "Team battle")} · ${teamWinsLine(teamWins)}`));
  for (const t of [0, 1] as const) {
    const col = el("div", `team t${t}`);
    col.append(el("p", "team-name", teamName(t)));
    const ul = el("ul", "players");
    for (const p of state!.players) if (teams[p.id] === t) ul.append(row(p));
    if (!ul.childElementCount) ul.append(el("li", "player is-none", tr("还没有人", "Nobody yet")));
    col.append(ul);
    box.append(col);
  }
  if (host && between) {
    const tools = el("div", "teams-tools");
    const again = el("button", "chip", tr("重新分队", "Shuffle the teams"));
    again.onclick = () => act({ type: "TEAMS_SHUFFLE" });
    const off = el("button", "chip", tr("不分队了", "No teams"));
    off.onclick = () => act({ type: "TEAMS", on: false });
    tools.append(again, off);
    box.append(tools);
  }
  return box;
}

function renderSync() {
  if (!parts.sync) return;
  parts.sync.textContent =
    clockSet()
      ? `${tr("已对时", "Clock set")} · ${tr("往返", "round trip")} ${Math.round(est.rttMs)} ms${est.confident ? "" : ` · ${tr("还不太准", "not settled yet")}`}`
      : waitingForSpeaker
        ? tr("等大屏开始后对时", "Setting the clock once the speaker page starts")
        : tr("对时中……", "Setting the clock…");
}

/** The verdict on the last beat (or, while nothing is scored, what to do) and this player's meter. */
function renderBeat() {
  if (parts.verdict) {
    const j = heardBeat.scored ? tracking.last : null;
    const v = j?.verdict ?? null;
    // a gold move got: gold for a moment, whatever comes next, and one buzz (phones that can; not iPhones)
    if (j?.beat.gold && goldOk(v, state?.difficulty ?? "easy") && j.i !== goldShown.i) {
      goldShown = { i: j.i, until: performance.now() + GOLD_SHOW_MS };
      navigator.vibrate?.([60, 40, 90]);
      setTimeout(renderBeat, GOLD_SHOW_MS + 20);
    }
    const gold = performance.now() < goldShown.until;
    parts.verdict.textContent = gold ? goldVerdictText() : heardBeat.scored || !heardBeat.stage ? verdictText(v) : restHint(heardBeat.stage);
    parts.pad?.classList.toggle("is-gold", gold);
    parts.pad?.classList.toggle("is-hit", v === "hit" && !gold);
    parts.pad?.classList.toggle("is-miss", v === "miss");
  }
  if (parts.meter) {
    const r = tracking.recent;
    parts.meter.textContent = r.length ? tr(`最近 ${r.length} 拍踩准 ${r.filter((v) => v === "hit").length} 拍`, `On the beat: ${r.filter((v) => v === "hit").length} of the last ${r.length}`) : "";
  }
}

// ---------- the beat

let lastBeat: number | null = null;
/** The gold move this phone last showed (its index in the run) and until when (page clock, ms). */
let goldShown = { i: -1, until: 0 };
const GOLD_SHOW_MS = 1200;

/** Every frame: on each beat the room hears, a flash; the move and the count; the judge. */
function frame() {
  const t = speakerNow();
  if (t !== null && !tracking.judge && tracking.heard.length) track();
  const run = tracking.heard;
  if (t !== null && running()) {
    // (half a frame early, so the flash lands on the beat on average rather than after it)
    const spot = spotAt(run, t + 8);
    const k = spot ? spot.i : -1;
    if (k !== lastBeat) {
      // (a phone that comes in mid-beat waits for the next one rather than flashing off the beat)
      const first = lastBeat === null;
      lastBeat = k;
      const b = spot ? run[spot.i]! : null;
      if (b && !first && spot!.frac < 0.5) {
        flash.className = b.stage === "countdown" ? "flash count" : (b.count - 1) % 4 === 0 ? "flash accent" : "flash beat";
        void flash.offsetWidth;
        flash.classList.add("on");
      }
    }
    // (with the camera on, a beat is settled once the camera has seen enough to judge it)
    judgeBeats(cam?.on && state?.difficulty && tracking.show ? t - cam.lagMs(state.difficulty, tracking.show.beatMs) : t);
    showBeat(t);
  } else if (lastBeat !== null) {
    lastBeat = null;
    if (parts.count) parts.count.textContent = "";
  }
  showCamera();
  if (parts.clock) {
    parts.clock.textContent = t === null ? tr("还没对时", "Clock not set yet") : `${clockText(t)}\n${tr("往返", "round trip")} ${Math.round(est.rttMs)} ms · ${est.samples} ${tr("次", "probes")}${state ? `\n${tr("电视延迟", "TV delay")} ${state.audioOffsetMs} ms` : ""}`;
  }
  requestAnimationFrame(frame);
}

/** The move, the count and what's next, as the room hears them (when they change). */
function showBeat(t: number) {
  if (!parts.count) return;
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
  if (parts.finish) parts.finish.hidden = !danceHeard;
  // a new stretch of scored beats starts with no verdict from the one before
  const scored = !!b?.score;
  if (scored && !heardBeat.scored) tracking.last = null;
  heardBeat = { scored, stage: b?.stage ?? null };
  if (!b) {
    const before = run.length > 0 && t < run[0]!.t;
    if (parts.stage) parts.stage.textContent = before ? tr("马上开始，看大屏", "Starting in a moment: watch the TV") : t >= runEnd(run) ? tr("跳完了", "That's the song") : "";
    for (const x of [parts.move, parts.body, parts.count, parts.next]) if (x) x.textContent = "";
    parts.count?.classList.remove("is-gold");
    parts.pad?.classList.add("is-rest");
    renderBeat();
    return;
  }
  if (parts.stage) parts.stage.textContent = stageName(b.stage);
  if (parts.move) parts.move.textContent = b.move ? moveName(b.move) : "";
  if (parts.body) parts.body.textContent = b.move && (b.stage === "watch" || b.stage === "warmup") ? bodyHint(b.move) : "";
  parts.count.textContent = String(b.count);
  parts.count.classList.toggle("is-gold", !!b.gold);
  if (parts.next) {
    const g = goldIn(run, spot!.i, 4);
    // (on the gold move itself, only that)
    parts.next.textContent = [g === null ? "" : goldAheadText(g), preview && g !== 0 ? `${tr("接下来：", "Next: ")}${preview.move ? moveName(preview.move) : stageName(preview.stage)}` : ""].filter(Boolean).join(" · ");
    parts.next.classList.toggle("is-gold", g !== null);
  }
  // the big button counts on the beats that are scored (your turn, the dance); it rests otherwise
  parts.pad?.classList.toggle("is-rest", !b.score);
  renderBeat();
}

// ---------- the pulse: how this player is moving, for their little dancer on the TV

/** How hard this player is moving now (0 to 1): the sensor's energy, or a tap's that fades. */
function energyNow(): number {
  const local = performance.now();
  const tap = Math.exp(-Math.max(0, local - tappedAt) / 350);
  return Math.max(motion.level(local), cam?.level(local) ?? 0, tap);
}

let pulse = { at: 0, e: -1, judged: -1 };
/** Eight times a second while a dance plays: the energy, and a beat's verdict once it's judged. */
setInterval(() => {
  if (!running() || !sock?.isOpen) return;
  const e = Math.round(energyNow() * 100) / 100;
  const j = tracking.last;
  // (a phone that isn't following its player has nothing to say about their beats)
  const fresh = j && j.i !== pulse.judged && following() !== "none" ? j : null;
  const now = performance.now();
  if (parts.level) {
    const fill = parts.level.firstElementChild as HTMLElement | null;
    if (fill) fill.style.width = `${Math.round(e * 100)}%`;
  }
  // (nothing new: one now and then, so the TV sees a player who stopped)
  if (!fresh && Math.abs(e - pulse.e) < 0.04 && now - pulse.at < 600) return;
  // (a beat judged: how well, for the TV's word over this player, and the parts a camera saw wrong)
  const how = fresh && camHow.run === tracking.heard ? camHow.beats.get(fresh.i) : undefined;
  const r = fresh && state?.difficulty ? ratingOf(fresh.verdict, fresh.off, state.difficulty, how ? how.alike : null) : null;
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
      padPop();
    },
    energy: energyNow,
    /** a pretend camera and player (camera.ts pretend): the coach's moves `lagMs` late, a `wrong` move all along, or `still` */
    camera: async (how?: { lagMs?: number; wrong?: string; still?: boolean }) => {
      const c = await loadCamera();
      c?.pretend(how);
      render();
      return !!c;
    },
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
  if (code && sessionStorage.getItem("party:room") === code) join();
} catch {
  // no session storage: the form
}
