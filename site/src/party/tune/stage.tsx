import { useEffect, useRef, type ReactNode } from "react";
import { gsap, reduced } from "../../lib/anim";
import { beatIndexAt, curveAt, type BeatMap } from "../../lib/beats";
import "./old-stage.css";
import { Crew, type Mate } from "./crew";
import { Choreo, resolveMood, seedOf, type Cue, type Role } from "./moves";
import { Performer } from "./performer";

/**
 * The stage for Name That Tune: two little performers either side of the record. Whoever sings
 * the song sings (a man's song, he sings; a woman's, she does; a mixed group, both), and the
 * other one dances to the beat, in the song's mood: big moves for a party song, a headbang for
 * rock, a sway and tears for a sad one, blushes and hearts for a love song. The beats and the
 * voice come from the preview itself (lib/beats.ts) and every choice from the song and the beat
 * number, so every phone moves the same way at the same moment.
 */

export type StageTiming = { startPerf: number; offset: number };
/** A reaction to the answer; `at` makes each one new. */
export type StageCue = { kind: Cue; at: number };

/** The drawing's box: the body fills it, arms and hair may reach outside (overflow is visible). */
export const AVATAR_VIEWBOX = "44 10 112 286";

/**
 * The lights follow the music through two CSS variables: --beat (1 on a beat, fading to 0 before the
 * next) and --voice (how much singing there is). They are written in steps of 1/20, only when the step
 * changes, and only on the few elements that light up (the spots, the floor, the record, the crowd).
 * Written every frame with every decimal on the whole stage, they had the browser re-style the two
 * performers' hundreds of shapes 60 times a second, and a phone's page memory grew by about 150 MB a
 * song (Chrome, 2026-11-05) until the page fell over.
 */
export const LIGHT_STEPS = 20;
export const lightStep = (x: number) => String(Math.round(Math.max(0, Math.min(1, x)) * LIGHT_STEPS) / LIGHT_STEPS);

type Live = { singer: number; playing: boolean; beats: BeatMap | null; timing: StageTiming | null; fallbackBpm: number; mood: string; songKey: string | number };

export function TuneStage({
  singer,
  playing,
  beats,
  timing,
  fallbackBpm = 100,
  mood = "",
  songKey = "",
  cue = null,
  crew,
  children,
}: {
  /** 1 a man sings, 2 a woman, 3 both, 0 nobody knows (both dance) */
  singer: number;
  playing: boolean;
  beats: BeatMap | null;
  timing: StageTiming | null;
  fallbackBpm?: number;
  /** what the title and categories say about the song (shared/songs.ts moodOf) */
  mood?: string;
  /** anything that names the song: the dance is picked from it */
  songKey?: string | number;
  cue?: StageCue | null;
  /** the players, on the stage's front edge (online: their drawn figures) */
  crew?: Mate[];
  children?: ReactNode;
}) {
  const left = useRef<SVGSVGElement>(null);
  const right = useRef<SVGSVGElement>(null);
  const notes = useRef<SVGGElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const lights = useRef<HTMLDivElement>(null);
  const floor = useRef<HTMLDivElement>(null);
  const mid = useRef<HTMLDivElement>(null);
  const cast = useRef<{ m: Choreo; f: Choreo } | null>(null);
  const live = useRef<Live>({ singer, playing, beats, timing, fallbackBpm, mood, songKey });
  live.current = { singer, playing, beats, timing, fallbackBpm, mood, songKey };

  // the performers, and one loop that moves them both
  useEffect(() => {
    if (!left.current || !right.current) return;
    const m = new Choreo(new Performer(left.current, "m", 1));
    const f = new Choreo(new Performer(right.current, "f", -1));
    m.pairWith(() => f);
    f.pairWith(() => m);
    cast.current = { m, f };
    let lastBeat = -1;
    let lastNote = 0;
    let lastT = performance.now();
    // the lights: where the beat's flash has faded to, and the steps last written
    let flash = 0;
    let shownBeat = "";
    let shownVoice = "";
    const tick = () => {
      const L = live.current;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
      lastT = now;
      const period = 60 / (L.beats?.bpm || L.fallbackBpm || 100);
      let pos = -1, idx = -1, drum = 0, voice = 0;
      if (L.playing && L.timing) {
        pos = (now - L.timing.startPerf) / 1000 + L.timing.offset;
        if (pos >= 0) {
          idx = L.beats ? beatIndexAt(L.beats.beats, pos) : Math.floor(pos / period);
          drum = L.beats ? curveAt(L.beats.drum, L.beats.frame, pos) : 0.6;
          voice = L.beats ? curveAt(L.beats.voice, L.beats.frame, pos) : 0.35 + 0.35 * Math.max(0, Math.sin(pos * 2.2));
        } else pos = -1;
      }
      m.frame(dt, now, pos, idx, period, drum, voice);
      f.frame(dt, now, pos, idx, period, drum, voice);
      flash = idx !== lastBeat && idx > 0 ? 1 : Math.max(0, flash - dt / Math.min(0.5, period * 0.8));
      const beatNow = lightStep(flash);
      if (beatNow !== shownBeat) {
        shownBeat = beatNow;
        lights.current?.style.setProperty("--beat", beatNow);
        floor.current?.style.setProperty("--beat", beatNow);
        root.current?.querySelector<HTMLElement>(".tn-crew")?.style.setProperty("--beat", beatNow);
      }
      const voiceNow = lightStep(voice);
      if (voiceNow !== shownVoice) {
        shownVoice = voiceNow;
        mid.current?.style.setProperty("--voice", voiceNow);
      }
      lastBeat = idx;
      // notes float up from whoever is singing out
      const g = notes.current;
      if (g && !reduced() && now - lastNote > 420) {
        for (const [c, x] of [[m, 60], [f, 340]] as const) {
          if (c.voice < 0.45) continue;
          lastNote = now;
          const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
          t.textContent = Math.random() < 0.5 ? "♪" : "♫";
          t.setAttribute("fill", c === m ? "#8ad8ff" : "#ff9cc5");
          t.setAttribute("font-size", String(14 + Math.random() * 8));
          t.setAttribute("x", String(x + (Math.random() - 0.5) * 20));
          t.setAttribute("y", "40");
          g.appendChild(t);
          gsap.to(t, { y: -50 - Math.random() * 30, x: `+=${(Math.random() - 0.5) * 30}`, opacity: 0, rotation: (Math.random() - 0.5) * 40, duration: 1.4, ease: "power1.out", onComplete: () => t.remove() });
        }
      }
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      m.destroy();
      f.destroy();
      m.p.destroy();
      f.p.destroy();
      cast.current = null;
    };
  }, []);

  // roles follow the singer; the dance follows the song
  useEffect(() => {
    const c = cast.current;
    if (!c) return;
    const on = playing && !!timing;
    const md = resolveMood(mood, beats);
    const seed = seedOf(songKey || "song");
    const bpm = beats?.bpm ?? fallbackBpm;
    const role = (sings: boolean): Role => (!on ? "idle" : sings ? "sing" : "dance");
    c.m.set(role(singer === 1 || singer === 3), md, seed, bpm);
    c.f.set(role(singer === 2 || singer === 3), md, seed, bpm);
  }, [singer, playing, timing, beats, mood, songKey, fallbackBpm]);

  // a cheer or a shrug when the answer is out
  const cueAt = cue?.at ?? 0;
  useEffect(() => {
    const c = cast.current;
    if (!c || !cue) return;
    c.m.cue(cue.kind);
    c.f.cue(cue.kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cueAt]);

  return (
    <div className={`tn-stage ${playing ? "is-live" : ""} ${crew?.length ? "has-crew" : ""}`} ref={root} data-singer={singer} aria-hidden="true">
      <div className="tn-stage-lights" ref={lights} />
      <div className="tn-stage-floor" ref={floor} />
      <svg className="tn-avatar tn-avatar-m" viewBox={AVATAR_VIEWBOX} ref={left} />
      <div className="tn-stage-mid" ref={mid}>
        {children}
      </div>
      <svg className="tn-avatar tn-avatar-f" viewBox={AVATAR_VIEWBOX} ref={right} />
      <svg className="tn-stage-notes" viewBox="0 0 400 60">
        <g ref={notes} />
      </svg>
      {crew?.length ? <Crew mates={crew} /> : null}
    </div>
  );
}

/** The record between them, that spins while the music plays (only proto/stage-lab.tsx shows it now). */
export function Vinyl({ spinning, label }: { spinning: boolean; label?: ReactNode }) {
  return (
    <div className={`vinyl ${spinning ? "is-spinning" : ""}`} aria-hidden="true">
      <span className="vinyl-disc">
        <span className="vinyl-label">{label}</span>
      </span>
      <span className="eq">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} style={{ animationDelay: `${-i * 0.17}s` }} />
        ))}
      </span>
    </div>
  );
}
