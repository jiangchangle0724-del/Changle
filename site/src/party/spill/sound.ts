/** 端稳了's own music and noises: a little tune in two gears, the cue before a change, and soup on the floor. */
import { burst, bus, ctxTimeAt, note, onAudioReset, tone, audioRunning, type Bus } from "../../lib/audio/engine";
import { midiHz } from "../../lib/audio/core";
import { line, playStep, chord, v, type Style } from "../../lib/music";
import { CUE_MS, type Gear } from "../../shared/spill/rules";

const N = null;
/** The same eight bars' worth of tune, tiptoeing and then at a run. */
const TUNE = [line("E5 . . G5 . . A5 . . . G5 . E5 . . ."), line("D5 . . E5 . . G5 . . . . . D5 . . ."), line("C5 . . D5 . . E5 . . . A5 . G5 . . ."), line("E5 . . D5 . . C5 . . . . . . . . .")];
const STYLES: Record<Gear, Style> = {
  slow: {
    bpm: 66,
    lead: { inst: "musicbox", bars: TUNE, len: 3, peak: 0.2 },
    bass: [
      [36, N, N, N, N, N, N, N, 43, N, N, N, N, N, N, N],
      [38, N, N, N, N, N, N, N, 43, N, N, N, N, N, N, N],
      [33, N, N, N, N, N, N, N, 40, N, N, N, N, N, N, N],
      [36, N, N, N, N, N, N, N, 43, N, N, N, N, N, N, N],
    ],
    bassLen: 5,
    rim: v("....-.......-..."),
    gain: 0.9,
  },
  fast: {
    bpm: 148,
    kick: v("x...x...x...x..."),
    clap: v("....x.......x..o"),
    hat: v("..x...x...x...x."),
    shaker: v("oxoxoxoxoxoxoxox"),
    bass: [line("C2 . C3 . C2 . C3 . G1 . G2 . G1 . B1 ."), line("D2 . D3 . D2 . D3 . G1 . G2 . G1 . B1 ."), line("A1 . A2 . A1 . A2 . E2 . E3 . E2 . G2 ."), line("C2 . C3 . G1 . G2 . C2 . E2 . G2 . B2 .")],
    lead: { inst: "marimba", bars: TUNE, len: 1.4, peak: 0.24 },
    chords: { inst: "brass", prog: [chord("C4", "E4", "G4"), chord("D4", "G4", "B4"), chord("A3", "C4", "E4"), chord("C4", "E4", "G4")], hits: [[4, 1], [12, 1]], peak: 0.035 },
    gain: 0.85,
  },
};

type Part = { from: number; to: number; gear: Gear };

/** Play these stretches (performance times, any of them long gone). Joins in the middle, and again on a new audio context. */
export function startTune(parts: Part[], volume = 1): () => void {
  let out: GainNode | null = null;
  let on: Bus | null = null;
  let done = -Infinity;
  const drop = () => {
    try {
      if (out && on) {
        out.gain.setTargetAtTime(0, on.c.currentTime, 0.05);
        const o = out;
        window.setTimeout(() => o.disconnect(), 700);
      }
    } catch {
      /* a context being replaced */
    }
    out = null;
    on = null;
  };
  const tick = () => {
    const b = bus();
    if (!b || !audioRunning()) return;
    if (b !== on || !out) {
      drop();
      on = b;
      out = b.c.createGain();
      out.gain.value = volume;
      out.connect(b.music);
      done = performance.now() + 20;
    }
    const until = performance.now() + 160;
    // (a page that slept picks the tune up where it is now)
    if (until - done > 600) done = performance.now() + 20;
    for (const p of parts) {
      if (p.to <= done || p.from >= until) continue;
      const s = STYLES[p.gear];
      const stepMs = 15000 / s.bpm;
      for (let i = Math.max(0, Math.ceil((done - p.from) / stepMs)); ; i++) {
        const at = p.from + i * stepMs;
        if (at >= Math.min(until, p.to)) break;
        if (at >= done) playStep(b, { ...s }, i, ctxTimeAt(b, at), stepMs / 1000, out);
      }
    }
    done = Math.max(done, until);
  };
  const id = window.setInterval(tick, 40);
  tick();
  const off = onAudioReset(drop);
  return () => {
    window.clearInterval(id);
    off();
    drop();
  };
}

/** Half a second's warning: up for quick, down for slow. */
export function cue(to: Gear) {
  const b = bus();
  if (!b) return;
  const notes = to === "fast" ? [72, 76, 79] : [79, 76, 67];
  notes.forEach((n, i) => tone(b, { f: midiHz(n), type: "triangle", peak: 0.22, attack: 0.004, decay: 0.16, at: (i * CUE_MS) / 3000, wet: 0.15 }));
}

/** 哗啦: the slap, the pour, and the bowl on the floor. */
export function splashSound(vol = 1) {
  const b = bus();
  if (!b) return;
  burst(b, { dur: 0.05, decay: 0.12, type: "lowpass", f: 900, peak: 0.6 * vol });
  burst(b, { dur: 0.45, decay: 0.5, type: "bandpass", f: 2600, f2: 700, q: 0.7, peak: 0.5 * vol, at: 0.03, wet: 0.2 });
  for (let i = 0; i < 9; i++) tone(b, { f: 500 + Math.random() * 1100, f2: 260 + Math.random() * 300, glide: 0.07, peak: 0.09 * vol, attack: 0.002, decay: 0.08, at: 0.18 + i * 0.07 + Math.random() * 0.04, wet: 0.2 });
  for (let i = 0; i < 4; i++) note(b, "bell", { f: 1500 - i * 60, peak: 0.07 * vol, at: 0.25 + i * (0.16 - i * 0.025), dur: 0.2 });
}

/** The soup sloshing for everyone: somebody shouted 上菜啦. */
export function sloshSound(vol = 1) {
  const b = bus();
  if (!b) return;
  note(b, "bell", { f: midiHz(88), peak: 0.16 * vol, dur: 0.4 });
  note(b, "bell", { f: midiHz(88), peak: 0.16 * vol, dur: 0.4, at: 0.13 });
  for (let i = 0; i < 3; i++) burst(b, { dur: 0.16, decay: 0.2, type: "bandpass", f: 500 + i * 250, f2: 1300, q: 1.4, peak: 0.2 * vol, at: 0.1 + i * 0.22 });
}
