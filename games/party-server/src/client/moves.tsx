// /party/moves: every move, danced by the coach on the TV's own stage, to learn at home before a party
// (and what the checks photograph): the songs' own dances, song by song, and the practice dances'.
// ?move=<id> picks one; ?still=<beat> stops the coach at that point of its 8-count (0 = count 1);
// ?gl=any draws it even in software. A move is practised here as a lesson teaches it: whole, or only its
// feet (close up, its footprints on the floor) or only its hands, at half, seven tenths or all of its
// speed, the teacher calling the counts; from the front, a mirror, or from behind.
import { render as paint, type JSX } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { MOVES, moveById, type Move } from "../shared/catalog";
import { twoHalves } from "../shared/lesson";
import { STEP_SHELVES } from "../shared/songmoves";
import { SONGS, songById, songMoves } from "../shared/songs";
import { themeOf } from "../shared/themes";
import { footOn, sheetOf } from "./coach/moves";
import { songOfMove } from "./coach/style";
import { el, getLang, pageClock, setLang, tr } from "./common";
import { Hall } from "./hall";
import { cover } from "./phone/pictures";
import { callsOf, manTeaches } from "./speech";
import type { Show } from "./stage/show";
import { loadStage } from "./stage/load";
import { Synth } from "./synth";
import { TeacherVoice } from "./voice";
import { bodyHint, calls, litCount, moveHow, moveName, moveOther, songTitle, stepsList } from "./words";

const q = new URLSearchParams(location.search);
let still = q.has("still") ? Number(q.get("still")) : null;
let move: Move = moveById(q.get("move") ?? "") ?? moveById("horse-ride") ?? MOVES[0]!;
/** the song whose moves are listed, or null: the practice dances' (闪身步's too, though they have a dance's clothes) */
let song: string | null = songById(songOfMove(move.id) ?? "")?.id ?? null;
/** a man says it when a man teaches it */
const his = () => manTeaches(songOfMove(move.id) ?? song);
/** how fast, against the move's own speed */
const SPEEDS = [0.5, 0.7, 1] as const;
let speed: number = q.get("speed") === "slow" ? 0.7 : 1;
/** all of it, or only its feet or its hands */
type Half = "all" | "feet" | "hands";
let half: Half = q.get("half") === "feet" ? "feet" : q.get("half") === "hands" ? "hands" : "all";
let behind = q.has("behind");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const synth = new Synth();
const voice = new TeacherVoice(synth);
let sound = false;
/** the counts are called from this beat on (while the teacher says how it goes, she isn't counting) */
let callFrom = 0;
let stage: Show | null | undefined;
/** the beat grid: when beat 0 was (speaker time) and the tempo */
let zero = pageClock() + 400;
let nextClick = 0;
let steps = { of: "", el: null as HTMLElement | null };
const box = el("div", "room-stage");
const live = { calls: null as HTMLElement | null };

const bpm = () => Math.round(move.native_bpm * speed);
/** Which halves this move has to practise by themselves. */
const halves = (): Half[] => ["all", ...(sheetOf(move.id) ? (["feet"] as const) : []), ...(twoHalves(move.id) ? (["hands"] as const) : [])];
if (!halves().includes(half)) half = "all";
/** A move that ends somewhere else goes back with the one that comes the other way (the rest are walked again from the start). */
const BACK: Record<string, string> = { "cupid-right": "cupid-left", "cupid-left": "cupid-right", "cha-left": "cha-right", "cha-right": "cha-left" };
const AFRESH = new Set(["cha-back", "cha-turn", "gb-ready-1", "gb-ready-2"]);
const danced = (round: number) => (round % 2 ? (BACK[move.id] ?? move.id) : move.id);
const beatMs = () => 60000 / bpm();

function restart() {
  synth.hush();
  zero = pageClock() + 300;
  nextClick = 0;
  callFrom = 0;
  // (the first time through, how it goes in words, if she's recorded it)
  if (!sound || still !== null) return;
  const man = his();
  voice.ready(man, [move.id]);
  const long = half === "all" ? voice.tell({ move: move.id }, man, zero + 60) : 0;
  callFrom = long ? 8 * Math.ceil(long / beatMs() / 8) : 0;
}
/** One of this row's, or the one that's on already. */
function Pick<T extends string | number>({ of, now, name, on, label }: { of: readonly T[]; now: T; name: (x: T) => string; on: (x: T) => void; label: string }) {
  return (
    <div class="room-pick" role="group" aria-label={label}>
      {of.map((x) => (
        <button key={x} type="button" class={x === now ? "is-on" : ""} aria-pressed={x === now} onClick={() => (on(x), restart(), render())}>{name(x)}</button>
      ))}
    </div>
  );
}
function choose(m: Move) {
  move = m;
  if (!halves().includes(half)) half = "all";
  history.replaceState(null, "", `?move=${m.id}`);
  restart();
  render();
}

function Room() {
  const slot = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    slot.current!.append(box);
  }, []);
  useLayoutEffect(() => {
    const b = words.current;
    if (b && b.firstElementChild !== steps.el) b.replaceChildren(...(steps.el ? [steps.el] : []));
  });
  useEffect(() => {
    const on = document.querySelector<HTMLElement>(".room-songs .is-on");
    if (on) on.parentElement!.scrollLeft = on.offsetLeft - on.parentElement!.clientWidth / 2 + on.offsetWidth / 2;
  }, []);
  const t = themeOf(songOfMove(move.id) ?? song);
  const has = halves();
  const words8 = calls(move, half === "all" ? undefined : half);
  const foot = footOn(move.id);
  const shelves = song ? [{ zh: "", en: "", moves: songMoves(songById(song)!) }] : STEP_SHELVES;
  return (
    <div class="room" style={{ "--a": t.a, "--b": t.b, "--n": t.neon, "--c": t.a } as JSX.CSSProperties}>
      <header class="top">
        <Hall />
        <h1 class="brand">{tr("练动作", "Practice")}</h1>
        <a class="chip" href="/party">{tr("一起跳", "Dance Along")}</a>
        <button type="button" class="chip" onClick={() => (setLang(getLang() === "zh" ? "en" : "zh"), render())}>{getLang() === "zh" ? "EN" : "中文"}</button>
      </header>
      <main class="room-main">
        <section class="room-view" ref={slot}>
          <div class="room-name">
            <h2>{moveName(move)}</h2>
            <p>{moveOther(move)}</p>
          </div>
          <ol class="room-calls" ref={(e) => void (live.calls = e)} aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i} class={half === "hands" ? "" : foot[i]! > 0 ? "is-r" : foot[i]! < 0 ? "is-l" : ""}><i>{i + 1}</i><b class={(words8[i] ?? "").length > 6 ? "is-long" : ""}>{words8[i] ?? ""}</b></li>
            ))}
          </ol>
          {stage === null && <p class="room-none">{tr("这台设备画不了 3D 老师，看下面的文字。", "This device can't draw the 3D coach: go by the words below.")}</p>}
        </section>
        <section class="room-side">
          {has.length > 1 && <Pick label={tr("练哪一半", "Which half")} of={has} now={half} name={(h) => (h === "all" ? tr("全身", "All of it") : h === "feet" ? tr("只练脚", "Just feet") : tr("只练手", "Just hands"))} on={(h) => (half = h)} />}
          <Pick label={tr("速度", "Speed")} of={SPEEDS} now={speed as (typeof SPEEDS)[number]} name={(s) => (s === 1 ? tr("原速", "Full speed") : s === 0.7 ? tr("慢一点", "Slower") : tr("很慢", "Very slow"))} on={(s) => (speed = s)} />
          <div class="row">
            <button type="button" class={`btn quiet${behind ? " is-on" : ""}`} aria-pressed={behind} onClick={() => ((behind = !behind), render())}>{tr("从背后看", "From behind")}</button>
            <button
              type="button"
              class={`btn quiet${sound ? " is-on" : ""}`}
              aria-pressed={sound}
              onClick={() => {
                sound = !sound;
                if (sound) synth.resume();
                else synth.hush();
                if (sound) {
                  voice.ready(his(), [move.id]);
                  // (a moment for it to come, so she starts from the top)
                  setTimeout(() => sound && restart(), 700);
                }
                render();
              }}
            >
              {tr("老师喊拍", "Call it out")}
            </button>
          </div>
          {steps.el ? <div ref={words} /> : <p class="room-how">{moveHow(move)}</p>}
          <p class="hint">{`${bodyHint(move)} · ${bpm()} BPM`}</p>
        </section>
      </main>
      <nav class="room-songs" aria-label={tr("歌", "Songs")}>
        {[null, ...SONGS.map((s) => s.id)].map((id) => {
          const c = themeOf(id);
          return (
            <button key={id ?? "library"} type="button" class={`room-song${id === song ? " is-on" : ""}`} aria-pressed={id === song} style={{ "--a": c.a, "--b": c.b, "--n": c.neon } as JSX.CSSProperties} onClick={() => ((song = id), choose(moveById(id ? songMoves(songById(id)!)[0]! : STEP_SHELVES[0]!.moves[0]!)!))}>
              <img src={cover(id ?? "square-easy")} alt="" width="480" height="600" loading="lazy" />
              <span><b>{id ? songTitle(songById(id)!) : tr("真舞步", "Real steps")}</b></span>
            </button>
          );
        })}
      </nav>
      {shelves.map((s) => (
        <section key={s.zh} class="room-shelf">
          {s.zh && <h3>{tr(s.zh, s.en)}</h3>}
          <ul class="room-moves">
            {s.moves.flatMap((id) => moveById(id) ?? []).map((m) => (
              <li key={m.id}><button type="button" class={m.id === move.id ? "is-on" : ""} aria-pressed={m.id === move.id} onClick={() => choose(m)}>{moveName(m)}</button></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function render() {
  const of = `${move.id}|${half}|${getLang()}`;
  if (steps.of !== of) steps = { of, el: stepsList(move, true, half === "all" ? undefined : half) };
  paint(<Room />, document.getElementById("app")!);
}

/** which time round the eight counts it is */
let turn = 0;
/** The coach at a beat position of its 8-count (`beat` counts up for the stage), and the count. */
function drawAt(pos: number, beat: number, local: number) {
  const count = Math.floor(pos) + 1;
  const cells = live.calls?.children;
  if (cells && !cells[count - 1]?.classList.contains("is-now")) {
    for (let i = 0; i < cells.length; i++) cells[i]!.classList.toggle("is-now", i === count - 1);
    litCount(steps.el, count);
  }
  const round = Math.floor(beat / 8);
  if (round !== turn) {
    turn = round;
    if (AFRESH.has(move.id) && still === null) stage?.snap();
  }
  const id = still === null ? danced(round) : move.id;
  // (a still picture is for the checks: only the coach; else clear of the words along the bottom)
  const taking = still !== null ? {} : { focus: half === "all" ? null : half, low: 0.13 };
  const prints = still === null && half !== "hands" && sheetOf(id) ? { id, p: pos, round: !BACK[move.id] } : null;
  stage?.frame({ scene: "dance", song: songOfMove(move.id), doing: { kind: "move", id, ...(half === "all" ? {} : { only: half }) }, ...taking, prints, behind, mouth: sound ? synth.speaking() : 0, p: pos, beat, on: 0.8, hype: 0.3, gold: false, lit: 0, players: [], star: null, lesson: false, sides: [0, 0], local });
}

function frame() {
  const now = pageClock();
  const p = still ?? Math.max(0, (now - zero) / beatMs());
  drawAt(still ?? p % 8, p, performance.now());
  if (sound && still === null) {
    // the next beat's click goes to the audio clock a little ahead
    while (zero + nextClick * beatMs() < now + 150) {
      const t = zero + nextClick * beatMs();
      if (t >= now - 5) {
        synth.block(t, nextClick % 8 === 0 ? 1320 : 990, 0.2);
        const cue = nextClick >= callFrom ? callsOf(danced(Math.floor(nextClick / 8)), half === "all" ? undefined : half) : [];
        const word = cue.length ? cue[nextClick % cue.length] : null;
        if (word) voice.tell({ line: word, most: beatMs() }, his(), t - 45);
      }
      nextClick++;
    }
  }
  if (still === null) requestAnimationFrame(frame);
  else if (stage !== undefined) (window as unknown as { coachReady?: boolean }).coachReady = true;
}

setLang(getLang());
render();
void loadStage(reduced).then((s) => {
  stage = s;
  s?.attach(box);
  render();
  if (still !== null) frame();
});
requestAnimationFrame(frame);

// for the checks' photographs: one move, stopped at a beat position, drawn once
Object.assign(window, {
  coachShow: (id: string, p: number) => {
    const m = moveById(id);
    if (!m) return false;
    if (m.id !== move.id) {
      move = m;
      render();
    }
    still = p;
    stage?.snap();
    frame();
    return true;
  },
});
