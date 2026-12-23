// /party/moves: every move, danced by the coach on the TV's own stage, to learn at home before a party
// (and what the checks photograph): the songs' own dances, song by song, and the practice dances'.
// ?move=<id> picks one; ?still=<beat> stops the coach at that point of its 8-count (0 = count 1);
// ?gl=any draws it even in software.
import { render as paint, type JSX } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { MOVES, moveById, type Move } from "../shared/catalog";
import { STEP_SHELVES } from "../shared/songmoves";
import { SONGS, songById, songMoves } from "../shared/songs";
import { themeOf } from "../shared/themes";
import { songOfMove } from "./coach/style";
import { el, getLang, pageClock, setLang, tr } from "./common";
import { Hall } from "./hall";
import { cover } from "./phone/pictures";
import type { Show } from "./stage/show";
import { loadStage } from "./stage/load";
import { Synth } from "./synth";
import { bodyHint, litCount, moveHow, moveName, moveOther, songTitle, stepsList } from "./words";

const q = new URLSearchParams(location.search);
let still = q.has("still") ? Number(q.get("still")) : null;
let move: Move = moveById(q.get("move") ?? "") ?? moveById("horse-ride") ?? MOVES[0]!;
/** the song whose moves are listed, or null: the practice dances' */
let song: string | null = songOfMove(move.id);
let slow = q.get("speed") === "slow";
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const synth = new Synth();
let sound = false;
let stage: Show | null | undefined;
/** the beat grid: when beat 0 was (speaker time) and the tempo */
let zero = pageClock() + 400;
let nextClick = 0;
let steps = { of: "", el: null as HTMLElement | null };
const box = el("div", "room-stage");
const live = { dots: null as HTMLElement | null };

const bpm = () => Math.round(move.native_bpm * (slow ? 0.7 : 1));
const beatMs = () => 60000 / bpm();

function restart() {
  zero = pageClock() + 300;
  nextClick = 0;
}
function choose(m: Move) {
  move = m;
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
  const t = themeOf(song);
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
          <div class="run-dots" ref={(e) => void (live.dots = e)} aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</div>
          {stage === null && <p class="room-none">{tr("这台设备画不了 3D 老师，看下面的文字。", "This device can't draw the 3D coach: go by the words below.")}</p>}
        </section>
        <section class="room-side">
          <div class="row">
            <button type="button" class={`btn quiet${slow ? " is-on" : ""}`} aria-pressed={slow} onClick={() => ((slow = !slow), restart(), render())}>{tr("放慢", "Slow")}</button>
            <button
              type="button"
              class={`btn quiet${sound ? " is-on" : ""}`}
              aria-pressed={sound}
              onClick={() => {
                sound = !sound;
                if (sound) {
                  synth.resume();
                  restart();
                }
                render();
              }}
            >
              {tr("拍子声", "Beat")}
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
              <span>{id ? songTitle(songById(id)!) : tr("真舞步", "Real steps")}</span>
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
  const of = `${move.id}|${getLang()}`;
  if (steps.of !== of) steps = { of, el: stepsList(move, true) };
  paint(<Room />, document.getElementById("app")!);
}

/** The coach at a beat position of its 8-count (`beat` counts up for the stage), and the count. */
function drawAt(pos: number, beat: number, local: number) {
  const count = Math.floor(pos) + 1;
  const dots = live.dots?.children;
  if (dots && dots[count - 1]?.className !== "is-now") {
    for (let i = 0; i < dots.length; i++) dots[i]!.className = i === count - 1 ? "is-now" : i < count - 1 ? "is-on" : "";
    litCount(steps.el, count);
  }
  stage?.frame({ scene: "dance", song: songOfMove(move.id), doing: { kind: "move", id: move.id }, p: pos, beat, on: 0.8, hype: 0.3, gold: false, lit: 0, players: [], star: null, lesson: false, sides: [0, 0], local });
}

function frame() {
  const now = pageClock();
  const p = still ?? Math.max(0, (now - zero) / beatMs());
  drawAt(still ?? p % 8, p, performance.now());
  if (sound && still === null) {
    // the next beat's click goes to the audio clock a little ahead
    while (zero + nextClick * beatMs() < now + 150) {
      const t = zero + nextClick * beatMs();
      if (t >= now - 5) synth.click(t, nextClick % 8 === 0 ? "accent" : "beat");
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
