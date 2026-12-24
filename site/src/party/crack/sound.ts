/** 憋住别笑's own noises: a tune that tiptoes, and the moment they do (噗). */
import { audioRunning, burst, bus, ctxTimeAt, note, onAudioReset, tone, type Bus } from "../../lib/audio/engine";
import { midiHz } from "../../lib/audio/core";
import { line, playStep, v, type Style } from "../../lib/music";

/** Eight bars on tiptoe, with the odd wrong step. */
const SNEAK: Style = {
  bpm: 104,
  swing: 0.18,
  lead: { inst: "marimba", bars: [line("E4 . . . G4 . . . A#4 . A4 . . . . ."), line("E4 . . . G4 . . . B4 . . . . . A#4 ."), line("A4 . . . C5 . . . D#5 . D5 . . . . ."), line("B3 . D#4 . F#4 . A4 . G4 . . . . . . .")], len: 1.2, peak: 0.2 },
  bass: [line("E2 . . . B2 . . . E2 . . . B2 . . ."), line("E2 . . . B2 . . . E2 . . . D#2 . . ."), line("A2 . . . E2 . . . A2 . . . E2 . . ."), line("B1 . . . F#2 . . . E2 . . . B1 . . .")],
  bassLen: 1.4,
  rim: v("....x.......x..-"),
  shaker: v("-.-.-.-.-.-.-.-."),
  gain: 0.8,
};

export type Sneak = { /** 0: gone, 1: as it was */ level: (x: number) => void; stop: () => void };

/** The tune, from now until it is stopped. Comes back by itself on a new audio context. */
export function startSneak(volume = 0.8): Sneak {
  let out: GainNode | null = null;
  let on: Bus | null = null;
  let want = 1;
  const from = performance.now() + 60;
  const stepMs = 15000 / SNEAK.bpm;
  let done = from;
  const drop = () => {
    try {
      if (out && on) {
        out.gain.setTargetAtTime(0, on.c.currentTime, 0.06);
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
      out.gain.value = volume * want;
      out.connect(b.music);
    }
    const until = performance.now() + 160;
    if (until - done > 600) done = performance.now() + 20;
    for (let i = Math.max(0, Math.ceil((done - from) / stepMs)); from + i * stepMs < until; i++) playStep(b, SNEAK, i, ctxTimeAt(b, from + i * stepMs), stepMs / 1000, out);
    done = Math.max(done, until);
  };
  const id = window.setInterval(tick, 40);
  tick();
  const off = onAudioReset(drop);
  return {
    level(x) {
      if (Math.abs(x - want) < 0.03) return;
      want = x;
      if (out && on) out.gain.setTargetAtTime(volume * x, on.c.currentTime, 0.12);
    },
    stop() {
      window.clearInterval(id);
      off();
      drop();
    },
  };
}

/** 噗: air through tight lips, then the lights. */
export function pfft(vol = 1) {
  const b = bus();
  if (!b) return;
  burst(b, { dur: 0.34, decay: 0.3, type: "bandpass", f: 900, f2: 260, q: 1.1, peak: 0.55 * vol });
  for (let i = 0; i < 11; i++) tone(b, { f: 128 - i * 5, f2: 82 - i * 2, glide: 0.022, type: "sawtooth", peak: 0.13 * vol, attack: 0.002, decay: 0.026, at: i * 0.027 });
  [60, 64, 67, 72, 76].forEach((n, i) => note(b, "marimba", { f: midiHz(n), peak: 0.2 * vol, at: 0.36 + i * 0.05, dur: 0.5 }));
  note(b, "bell", { f: midiHz(84), peak: 0.1 * vol, at: 0.62, dur: 0.8 });
}
