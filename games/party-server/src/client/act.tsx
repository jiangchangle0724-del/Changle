// /party/act: one dance, borrowed by another of changle.ca's games for about a minute (shared/act.ts says
// what of it, and when). 国王游戏 shows this page in a frame over its court: on the TV, or on the phone
// the king holds up. The stage is the TV's own (stage/), the people on it are the ones called, each
// their own 团子 in the colour and hat they have at that table. The coach shows two moves, everybody
// does them once, slowly; then the song comes in where everybody knows it.
//
// There's no room and no server in it: this page plays it all, on its own clock. It talks to the page it's
// in directly (they're the same site): `parent.partyAct` says what to dance and hears how it's going,
// `window.partyActPage` is what that page may ask of it. The song is YouTube's player in sight, as
// everywhere here (tube.ts); where it can't be had, or nobody taps an iPhone's video, the coach's own
// band plays it instead, so a dance that was ordered always gets danced.
import { h, render as paint } from "preact";
import { actOf, cutOf, RUN_UP, timed, type Act } from "../shared/act";
import { routineById } from "../shared/catalog";
import { partStart, partsRound } from "../shared/lesson";
import { LOOKS, type Hat } from "../shared/looks";
import { SONG_SYNC_MS } from "../shared/protocol";
import { nextChange, runEnd, spotAt, type RunBeat } from "../shared/show";
import { songById, songDrift } from "../shared/songs";
import { themeOf } from "../shared/themes";
import { Crowd } from "./coach/crowd";
import { doingAt } from "./coach/index";
import { footOn, sheetOf, type Doing } from "./coach/moves";
import { ScreenAwake, el, getLang, pageClock, setLang, tr, type Lang } from "./common";
import { manTeaches } from "./speech";
import { loadStage } from "./stage/load";
import type { Moment, Show as Show3D } from "./stage/show";
import type { PlayerNow } from "./stage/troupe";
import { Synth, playBeat } from "./synth";
import { Tube } from "./tube";
import { bandFor, tuneFor } from "./tunes";
import { Hud, type HudView, type LessonView, type Mood } from "./tv/hud";
import { SOLO, coverWith, heightTaken } from "./tv/solo";
import { TeacherVoice } from "./voice";
import { calls, danceBy, litCount, moveName, moveOther, moveSteps, partHint, partTitle, praise, routineName, songTitle, stepsList } from "./words";
import type { ActAsk, ActHost, ActPage, ActStep } from "./act-link";

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const q = new URLSearchParams(location.search);
const TV = !SOLO;

// ---------- who asked

/** The page this one is in, when it's a game of ours that asked for a dance; else (opened by itself) what the address says. */
const host: ActHost | null = (() => {
  try {
    return parent !== window ? ((parent as Window & { partyAct?: ActHost }).partyAct ?? null) : null;
  } catch {
    return null;
  }
})();
const byAddress = (): ActAsk => ({
  dance: q.get("dance") ?? "song-gangnam-style",
  who: (q.get("who") ?? "").split(",").filter(Boolean).map((name, i) => ({ id: `${i}`, name, n: i + 2, color: LOOKS[i % LOOKS.length]!.color, hat: LOOKS[i % LOOKS.length]!.hat })),
  lang: q.get("lang") === "en" ? "en" : q.get("lang") === "zh" ? "zh" : getLang(),
  sound: true,
  quick: q.has("quick"),
});
let ask: ActAsk = host?.ask() ?? byAddress();
setLang(ask.lang, false);
const act: Act = actOf(ask.dance) ?? actOf("song-gangnam-style")!;
const song = songById(act.id);
const title = () => (song ? songTitle(song) : routineName(routineById(act.id)!));

// (what a table's hats are here: the same where both have it, else its nearest)
const HATS: Record<string, Hat> = { chef: "beanie", steamer: "leaf", egg: "frog", halo: "headband", horns: "bear", santa: "cap", ram: "bear" };
const hatOf = (hat: string | undefined): Hat => (hat && (LOOKS.some((l) => l.hat === hat) ? (hat as Hat) : HATS[hat])) || "party";

// ---------- where it is

let step: ActStep = "wait";
/** when this step began (page clock) */
let since = pageClock();
let run: RunBeat[] = [];
/** the next beat whose sounds are to be sent off, and how many phrases have gone by (the band's bass) */
let next = 0;
let phrase = 0;
/** the band plays the dance (a practice dance's own tune, or there's no having the song) */
let band = !act.video;
/** the song's video stopped in the middle of it: the dance waits here (page clock) */
let heldAt: number | null = null;
let cued = false;
let stage: Show3D | null | undefined;
let suited = false;
let flat: { coach: Crowd; crowd: Crowd } | null = null;

function to(s: ActStep) {
  if (step === s) return;
  step = s;
  since = pageClock();
  host?.at(s);
  render();
}
function play(beats: RunBeat[]) {
  synth.hush();
  run = beats;
  phrase = 0;
  const now = pageClock();
  next = run.findIndex((b) => b.t >= now - 5);
  if (next < 0) next = run.length;
}

/** The name stays in lights this long, and the last cheer. */
const TITLE_MS = 2300;
const BRAVO_MS = 3400;
/** A song not here this long after the teaching: the band plays it (an iPhone's, waiting for its tap, is waited for). */
const PATIENCE_MS = 9000;
/** The song's suit not here after this long: the coach comes in a tracksuit, and changes when it is. */
const SUIT_MS = 4000;
/** The stage not here after this long: on with the words and the flat coach. */
const STAGE_MS = 12_000;
/** The song stopped for this long: the dance waits for it; and for this long: the band takes over. */
const STALL_MS = 1200;
const GIVE_UP_MS = 9000;

function lesson() {
  play(timed(act.lesson, pageClock() + 350));
  to("learn");
}
/** The teaching's over, or nobody needs it: the music. */
function cue() {
  play([]);
  voice.over();
  cued = false;
  if (band) dance(pageClock() + 350 + RUN_UP * act.beatMs);
  else to("cue");
}
function dance(zero: number) {
  play(timed(act.dance, zero));
  to("dance");
}
/** No song to be had here: its beat goes on with the band. */
function byBand() {
  if (band) return;
  band = true;
  tube.unload();
  document.body.classList.remove("has-tube", "is-tap");
  if (step === "cue") dance(pageClock() + 350 + RUN_UP * act.beatMs);
  else if (step === "dance" && heldAt !== null) {
    const gone = pageClock() - heldAt;
    heldAt = null;
    play(run.map((b) => ({ ...b, t: b.t + gone })));
  }
  render();
}
function over(how: "done" | "stopped") {
  if (step === "over" || step === "gone") return;
  tube.fadeOut();
  synth.hush();
  if (how === "stopped") return to("gone");
  to("over");
  if (synth.running) synth.fanfare();
  for (let k = 0; k < 3; k++) setTimeout(() => stage?.world.fireworks(1), 250 + k * 600);
}

// ---------- the sound: the site's own, which has had its tap, or this page's

const synth = new Synth();
const voice = new TeacherVoice(synth);
const awake = new ScreenAwake();
function soundOn() {
  if (!ask.sound || synth.running) return;
  const lent = host?.audio() ?? null;
  if (lent) synth.startOn(lent.ctx, lent.clock);
  else synth.resume();
}
document.addEventListener("pointerdown", () => {
  soundOn();
  void awake.on();
});
window.addEventListener("pagehide", () => synth.quit());
const man = manTeaches(act.id);
let heard = "";
/** The teacher's words for the two moves (again when the page changes its language). */
function getVoice() {
  if (!synth.running || heard === getLang()) return;
  heard = getLang();
  voice.ready(man, [...new Set([...act.lesson, ...(act.video ? [] : act.dance)].flatMap((b) => (b.move ? [b.move.id] : [])))]);
}

/** An iPhone in the hand gives its one tap before anything's taught, while they're still looking at it: the song then starts by itself. (Its video is waited for so long; later, it's asked for over the lesson.) */
const tapFirst = (now: number) => SOLO && !band && !tube.armed && (wantsTap() || now - since < 6500);

/** Every 25 ms: what's sounding next, the song's video, and whether it's time to go on. */
function tick() {
  const now = pageClock();
  getVoice();
  // (the coach walks on in the song's own suit, unless that takes too long)
  if (stage && !suited && (stage.dressed(act.id) || (step !== "wait" && now - since > SUIT_MS))) {
    suited = true;
    if (step === "title") since = now;
  }
  if (step === "title" && !tapFirst(now) && now - since > TITLE_MS && ((stage !== undefined && (suited || stage === null)) || now - since > STAGE_MS)) {
    if (ask.quick) cue();
    else lesson();
  }
  if (step === "learn" && now >= runEnd(run) - 60) cue();
  if (step === "dance" && heldAt === null && now >= runEnd(run)) over("done");
  if (step === "over" && now - since > BRAVO_MS) to("gone");
  if (!band && step !== "wait" && step !== "gone") songTick(now);

  // (over the song's own music the teacher only counts everybody in)
  const own = tuneFor(act.id);
  while (next < run.length && run[next]!.t <= now + 150 && heldAt === null) {
    const i = next++;
    const b = run[i]!;
    const prev = i ? run[i - 1]! : null;
    if (b.count === 1 && b.stage !== "countdown" && prev) phrase++;
    if (b.t < now - 5 || !synth.running) continue;
    const music = b.stage !== "intro" && b.stage !== "countdown" && b.stage !== "dance" ? true : band;
    // (the band has no run-up of its own: the intro's beats are the teaching's)
    if (music) playBeat(synth, b.stage === "intro" ? { ...b, stage: "follow", part: "full" } : b, prev, phrase, false, own ?? bandFor(act.id), !own);
    if (b.gold) setTimeout(() => synth.sparkle(), Math.max(0, b.t - now));
    voice.beat(run, i, man, !!own);
  }
}

// ---------- the song

const tube = new Tube();
const tubeBox = el("div", "tube-box");
const tubeCaption = el("p", "tube-caption");
tubeBox.append(tube.box, tubeCaption);
document.body.append(tubeBox);
tube.onChange = () => render();

/** An iPhone's (or Safari's) video wants one tap on itself before it plays with sound. */
const wantsTap = () => !band && ((tube.status === "ready" && !tube.armed) || tube.status === "tap");
/** When it last wanted that tap: how long a song takes to come is counted from there (someone who tapped after a while gets it too). */
let askedAt = 0;
/** Where the dance's first beat is, by where the video really is. */
function zeroNow(spanMs: number, now: number): number | null {
  const z = tube.zero(spanMs);
  if (z === null || !song) return null;
  const from = cutOf(act.id)!.from;
  // (a song played by hand slows down: its beat goes with it)
  const at = step === "dance" && run.length ? Math.max(0, (now - run[RUN_UP]!.t) / act.beatMs) : 0;
  return z + act.video!.dance + songDrift(song, from + at) - songDrift(song, from);
}
function songTick(now: number) {
  tube.tick();
  if (step === "over") return;
  tube.load(act.video!.id, act.video!.from);
  if (tube.failed) return byBand();
  // (a phone has its button for going on without; at a TV there may be nobody near enough to tap: a few seconds more, and the band plays)
  if (wantsTap() && (SOLO || !synth.running || now - since < 3000)) askedAt = now;
  if (step === "cue") {
    if (tube.ready && tube.armed && !cued) {
      cued = true;
      tube.playAt(now + 250 - act.video!.from);
    }
    if (cued && tube.playing) {
      const zero = zeroNow(500, now);
      if (zero !== null) dance(zero);
    }
    if (now - Math.max(since, askedAt) > PATIENCE_MS) byBand();
    return;
  }
  if (step !== "dance") return;
  if (heldAt !== null) {
    const zero = tube.playing ? zeroNow(500, now) : null;
    if (zero !== null) {
      heldAt = null;
      play(timed(act.dance, zero));
      render();
    } else if (now - Math.max(heldAt, askedAt) > GIVE_UP_MS) byBand();
    return;
  }
  if (tube.stuckMs() > STALL_MS) {
    heldAt = now;
    synth.hush();
    render();
    return;
  }
  // the beat follows the video
  const zero = zeroNow(1200, now);
  const was = run[RUN_UP]?.t;
  if (zero !== null && was !== undefined && Math.abs(zero - was) >= SONG_SYNC_MS) run = run.map((b) => ({ ...b, t: b.t + zero - was }));
}

// ---------- the words over the stage

const app = document.getElementById("app")!;
const tagsRef = { current: null as HTMLDivElement | null };
let steps = { of: "", el: null as HTMLElement | null };
let shown = "";
const clockNow = () => heldAt ?? pageClock();

/** 小明、Ann 和 Ben: who's on. */
const names = () => ask.who.map((w) => w.name).join(tr("、", ", "));

function lessonView(i: number): LessonView {
  const b = run[i]!;
  const part = b.part!;
  const parts = partsRound(run, i);
  const feet = footOn(b.move!.id);
  const fresh = !!b.ready && b.count < 7 && part === "look" && b.n! > 1;
  // ("seven, eight": the next part's title is up already, so nobody's caught out)
  const from = partStart(run, i);
  return {
    key: `${b.n}${part}`,
    part,
    praise: fresh ? praise(b.n!) : null,
    title: fresh ? tr(`第 ${b.n} 个：${moveName(b.move!)}`, `Move ${b.n}: ${moveName(b.move!)}`) : part === "look" ? tr("先看老师", "Watch first") : from === i && b.ready ? tr("一起来！", "Your turn!") : tr("一起来！", "All together!"),
    hint: part === "look" ? tr("看清手和脚怎么动", "See what the hands and feet do") : partHint(part, !!sheetOf(b.move!.id)),
    n: b.n!,
    of: b.of!,
    parts,
    calls: calls(b.move!, part).map((word, k) => ({ word, foot: feet[k]! })),
    count: b.count,
    ready: !!b.ready,
  };
}

function view(): HudView {
  const now = clockNow();
  const spot = spotAt(run, now);
  const b = spot ? run[spot.i]! : null;
  const nx = spot ? nextChange(run, spot.i, spot.frac) : null;
  const move = b?.move ?? null;
  const mood: Mood = step === "learn" ? "learn" : step === "dance" ? (heldAt !== null ? "held" : "dance") : step === "over" ? "dance" : "title";
  const of = move ? `${move.id}|${b?.part ?? ""}|${getLang()}` : "";
  if (mood === "learn" && move && steps.of !== of) steps = { of, el: stepsList(move, false, b?.part) };
  litCount(steps.el, b && !b.ready ? b.count : 0);
  const lead = b && !b.move ? run.find((x) => x.danceBeat === 0) : null;
  const news = nx?.beat.move && !(mood === "learn" && nx.beat.move.id === move?.id) ? nx.beat : null;
  const goldIn = spot && b?.stage === "dance" && run.length - 1 - spot.i <= 3 ? run.length - 1 - spot.i : null;
  const start = run[RUN_UP]?.t ?? 0;
  const into = step === "dance" ? Math.min(act.danceMs, Math.max(0, now - start)) : null;
  return {
    mood,
    code: null,
    url: "",
    qr: "",
    // (a TV is asked for its taps as on its own page; a phone's are asked for over its buttons)
    setup: SOLO || step === "wait" ? "done" : ask.sound && !synth.running ? "sound" : wantsTap() ? "video" : "done",
    tapSays: tr("点一下左上角的视频，放原曲", "Tap the top-left video for the song"),
    players: ask.who.map((w) => ({ id: w.id, name: w.name, color: w.color, isHost: false, adrift: false })),
    teams: null,
    demo: null,
    note: step === "cue" ? (wantsTap() ? "" : tr("原曲马上来……", "The song's coming…")) : names(),
    song: { id: `${act.id}${step === "cue" ? "@" : ""}`, title: title(), artist: step === "cue" ? tr("准备，跳！", "Get ready to dance!") : danceBy(act.id), about: ask.by ?? tr("一起跳", "Dance Along") },
    through: into === null ? null : into / act.danceMs,
    clock: "",
    stage: mood === "learn" && b ? { name: "", hint: "", kind: b?.part === "look" ? "watch" : "follow" } : null,
    card: move ? { key: `${move.id}@${spot!.i - (b!.count - 1)}`, name: moveName(move), other: moveOther(move), move: move.id, count: b!.count, gold: !!b!.gold } : null,
    next: news?.move ? { key: `${news.move.id}@${news.t}`, name: moveName(news.move), move: news.move.id, beats: nx!.beats } : lead?.move ? { key: `${lead.move.id}@first`, name: moveName(lead.move), move: lead.move.id, beats: (lead.t - now) / act.beatMs } : null,
    steps: mood === "learn" ? steps.el : null,
    lesson: mood === "learn" && spot && b?.part ? lessonView(spot.i) : null,
    countdown: b?.stage === "countdown" ? b.count : b?.danceBeat === 0 ? 0 : null,
    goldIn: goldIn !== null && goldIn >= 0 ? goldIn : null,
    cheer: step === "over" ? tr("跳完了！", "Bravo!") : "",
    streak: 0,
    dancers: ask.who.length,
    pull: null,
    calibrate: null,
    held: mood === "held" ? { title: tr("等一下歌", "Waiting for the song"), text: wantsTap() ? tr("点一下视频，接着跳。", "Tap the video and carry on.") : tr("视频卡住了，马上接上。", "The video got stuck. It'll pick up in a moment.") } : null,
    results: null,
    star: null,
    remind: null,
    back: null,
    flat: stage === null,
    solo: SOLO,
  };
}

/** What a phone has under the stage: the way out, and the way to the music. (A TV is told by the phones.) */
function Bar() {
  if (TV || step === "wait" || step === "gone" || step === "over") return <div class="act-bar is-away" />;
  const tap = wantsTap();
  return (
    <div class="act-bar">
      {tap && <p class="act-ask" role="status">{tr("点一下上面的视频，放原曲", "Tap the video up there for the real song")}</p>}
      <button type="button" class="act-btn" onClick={() => over("stopped")}>{tr("不跳了", "Stop")}</button>
      {(step === "learn" || (step === "title" && !tap)) && <button type="button" class="act-btn is-main" onClick={cue}>{tr("会了，直接跳", "Got it. Music!")}</button>}
      {step === "title" && tap && <button type="button" class="act-btn is-main" onClick={byBand}>{tr("不用原曲", "Skip the song")}</button>}
      {step === "cue" && tap && <button type="button" class="act-btn is-main" onClick={byBand}>{tr("不放原曲，直接跳", "Dance without it")}</button>}
      {step === "dance" && <button type="button" class="act-btn is-main" onClick={() => over("done")}>{tr("跳完了", "That's it")}</button>}
    </div>
  );
}
/** (a phone) The names over the ones dancing: the TV's own page has its own. */
function Tags({ v }: { v: HudView }) {
  return (
    <div class={`tags act-tags${v.mood === "title" ? " is-hidden" : ""}`} ref={tagsRef}>
      {v.players.map((p) => (
        <div key={p.id} class="tag" data-id={p.id} style={{ "--c": p.color }}>
          <span class="tag-name">{ask.who.length > 2 ? (ask.who.find((w) => w.id === p.id)?.n ?? p.name) : p.name}</span>
        </div>
      ))}
    </div>
  );
}

const keyOf = (v: HudView) => [step, v.mood, v.setup, v.card?.key, v.card?.count, v.lesson?.key, v.lesson?.title, v.lesson?.ready, v.lesson?.count, v.next?.key, v.next && v.next.beats <= 4 ? Math.ceil(v.next.beats) : "", v.countdown, v.goldIn, v.note, v.cheer, v.players.length, getLang(), v.through === null ? "" : Math.round(v.through * 60), tube.status, wantsTap()].join("|");

const gone = () => step === "gone";
function render() {
  // (once it's gone, the game takes it off the screen: as it was, not with its title up again)
  if (gone()) return;
  const v = view();
  shown = keyOf(v);
  document.body.dataset.mood = v.mood;
  document.body.dataset.step = step;
  document.body.classList.toggle("is-run", v.mood === "dance" || v.mood === "learn");
  document.body.classList.toggle("is-flat", stage === null);
  document.body.classList.toggle("has-tube", !band && step !== "wait" && step !== "over" && step !== "gone");
  document.body.classList.toggle("is-tap", wantsTap() && step !== "wait");
  // (a phone: while they learn, the song's screen waits out of sight, held at its moment, and the coach has the room;
  // it comes back down with the music)
  document.body.classList.toggle("is-parked", SOLO && !band && step === "learn" && tube.ready && tube.armed);
  document.body.classList.toggle("is-lesson", step === "learn");
  const t = themeOf(act.id);
  for (const [k, c] of [["--a", t.a], ["--b", t.b], ["--n", t.neon]] as const) document.documentElement.style.setProperty(k, c);
  tubeCaption.textContent = "";
  paint(
    <>
      <Hud v={v} from={stage?.stickers ?? null} fresh={false} tagsRef={SOLO ? { current: null } : tagsRef} />
      {SOLO && <Tags v={v} />}
      <Bar />
    </>,
    app,
  );
  if (SOLO) coverWith("bar", document.querySelector<HTMLElement>(".act-bar")?.offsetHeight ?? 0);
}

// ---------- each frame

/** Everybody called, dancing for all they're worth. */
const playersNow = (): PlayerNow[] => ask.who.map((w) => ({ id: w.id, name: w.name, look: 0, own: { color: w.color, hat: hatOf(w.hat) }, e: step === "dance" || step === "over" ? 1 : 0.7, quiet: false, fan: false, hitAt: 0, goldAt: 0, rating: null }));

/** How much of the width the words and the video take each side: the coach stands clear of them (as in screen.ts). */
function sides(v: HudView): [number, number] {
  const w = innerWidth;
  if (SOLO && innerHeight > w) return [0, 0];
  const u = Math.min(w / 1920, innerHeight / 1080);
  // (a phone on its side while they learn: the words have the left, the song's screen waits above)
  if (SOLO && document.body.classList.contains("is-parked")) return [0.36, (568 * u) / w];
  const video = document.body.classList.contains("has-tube");
  const words = v.mood === "learn" && !!steps.el;
  return [video || words || SOLO ? (48 * u + Math.max(470 * u, video || SOLO ? 356 : 0)) / w : 0, v.mood === "title" ? 0 : (568 * u) / w];
}
const lowNow = () => (TV ? 0.15 : innerHeight > innerWidth ? 0 : (innerHeight <= 480 ? 112 : 74) / innerHeight);

function moment(v: HudView, now: number, local: number): Moment {
  const spot = spotAt(run, now);
  const worded = v.mood === "learn" && !!run.length && run.some((b) => b.move && !!moveSteps(b.move)) && !(SOLO && innerHeight > innerWidth);
  // (the last cheer: as near as the dance was, though the video and the bar have gone)
  const heights = !SOLO ? null : step === "over" ? (innerHeight > innerWidth ? { top: 0.3, bottom: 0.13 } : null) : heightTaken("run", v.mood === "learn" || v.mood === "dance");
  const base = { song: act.id, lesson: worded, players: playersNow(), star: null, mouth: synth.running ? synth.speaking() : 0, sides: sides(v), heights, local, hype: step === "dance" ? 0.7 : 0.2, lit: 0, gold: false };
  const beat = local / 520;
  if (step === "over") return { ...base, scene: "dance", doing: { kind: "cheer" }, p: beat % 2, beat, on: 0.9, hype: 1 };
  if (step === "cue") return { ...base, scene: "title", doing: { kind: "clap" }, p: beat % 1, beat, on: 0.6 };
  if (!spot) return { ...base, scene: step === "learn" ? "learn" : "title", doing: { kind: "idle" }, p: 0, beat, on: 0.4 };
  const b = run[spot.i]!;
  const { doing, p } = doingAt(b, spot.frac);
  const nx = nextChange(run, spot.i, spot.frac);
  const taught = b.part && b.move ? { focus: null, low: lowNow(), ...(SOLO && innerHeight <= 480 ? { high: 0.19 } : {}), prints: b.part === "look" ? null : { id: b.move.id, p: b.count - (b.ready ? 9 : 1) + spot.frac } } : {};
  return { ...base, ...taught, scene: heldAt !== null ? "still" : step === "learn" ? "learn" : "dance", doing: doing as Doing, p, then: nx ? { ...doingAt(nx.beat, 0), in: nx.beats } : null, beat: spot.i + spot.frac, on: step === "dance" ? 1 : 0.55, gold: !!b.gold };
}

const worldBox = document.querySelector<HTMLElement>(".world")!;
function frameFlat(m: Moment) {
  if (!flat) return;
  const secs = m.local / 1000;
  for (const [k, x] of [["--left", m.sides[0]], ["--right", m.sides[1]], ["--top", m.heights?.top], ["--bottom", m.heights?.bottom]] as const) if (x !== undefined) worldBox.style.setProperty(k, `${(100 * x).toFixed(1)}%`);
  flat.coach.frame(m.doing, m.p, secs, m.local, [{ id: "coach", name: "", color: "#f5f4fd", e: 1, at: m.local, hitAt: 0 }]);
  flat.crowd.frame(m.doing, m.p, secs, m.local, m.players.map((p) => ({ id: p.id, name: p.name, color: p.own!.color, e: p.e, at: m.local, hitAt: 0 })));
}
function goFlat() {
  stage = null;
  flat = { coach: new Crowd(reduced), crowd: new Crowd(reduced) };
  const a = el("div", "flat-coach");
  const b = el("div", "flat-crowd");
  worldBox.replaceChildren(a, b);
  flat.coach.attach(a);
  flat.crowd.attach(b);
}
/** Everyone's name over their 团子. */
function placeTags() {
  const box = tagsRef.current;
  if (!box || !stage) return;
  const at = new Map(stage.tags(ask.who.map((w) => w.id)).map((t) => [t.id, t]));
  for (const k of Array.from(box.children) as HTMLElement[]) {
    const t = at.get(k.dataset.id!);
    k.style.visibility = t ? "" : "hidden";
    if (t) k.style.transform = `translate3d(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px, 0)`;
  }
}

function frame() {
  if (step === "gone") return;
  requestAnimationFrame(frame);
  // (nobody sees it yet: the game it's in has the screen)
  if (step === "wait" || stage === undefined || (stage && !suited)) return;
  const now = clockNow();
  const v = view();
  const m = moment(v, now, performance.now());
  if (stage) {
    stage.frame(m);
    if (!worldBox.classList.contains("is-in")) worldBox.classList.add("is-in");
    placeTags();
    if (stage.tooSlow) {
      stage.dispose();
      goFlat();
      render();
    }
  } else frameFlat(m);
  if (keyOf(v) !== shown) render();
}

void loadStage(reduced).then((s) => {
  if (s) {
    stage = s;
    s.attach(worldBox);
    s.stickers.onReady = () => render();
    s.troupe.onLand = () => synth.running && synth.pop(2);
    s.stickers.want(act.id, [...new Set([...act.lesson, ...act.dance].flatMap((b) => (b.move ? [b.move.id] : [])))]);
  } else goFlat();
  render();
});

// ---------- what the game it's in may ask

const page: ActPage = {
  go() {
    if (step !== "wait") return;
    ask = host?.ask() ?? ask;
    tube.quiet = !ask.sound;
    soundOn();
    void awake.on();
    to("title");
  },
  skip() {
    if (step === "title" || step === "learn") cue();
  },
  stop() {
    over("stopped");
  },
  speak(l: Lang) {
    ask = { ...ask, lang: l };
    setLang(l, false);
    render();
  },
};
Object.assign(window, { partyActPage: page, partyDebug: { step: () => step, run: () => run.map((b) => ({ t: b.t, stage: b.stage, move: b.move?.id ?? null, count: b.count, part: b.part ?? null })), now: pageClock, tube: () => ({ status: tube.status, armed: tube.armed, zero: tube.zero() }), stage: () => (stage ? "3d" : stage), band: () => band, held: () => heldAt, said: () => voice.said, sound: () => synth.running, act: () => ({ lessonMs: act.lessonMs, danceMs: act.danceMs, video: act.video, beatMs: act.beatMs }) } });

render();
setInterval(tick, 25);
requestAnimationFrame(frame);
host?.at("wait");
if (!host || host.on()) page.go();
void h;
