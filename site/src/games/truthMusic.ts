/**
 * The table's own soundtrack on one phone (with the site's music on): a low groove under the game
 * that follows the heat, candlelight for mild, something slinkier for spicy and a slow heartbeat for
 * 特辣; while only 走心 is dealt, a music box. It holds the site's music while it plays (as the Punchline show does), sits back while the
 * bottle spins, as if the room held its breath, and opens up again when the bottle stops.
 */
import { bus, type Bus } from "../lib/audio/engine";
import { chord, holdBackground, line, playStep, v, type Style } from "../lib/music";
import type { Look } from "../data/truthDare";

const N = null;
/** under the table's talk: a little below the site's own music */
const QUIET = 0.8;
const rest = () => [N, N, N, N, N, N, N, N, N, N, N, N, N, N, N, N];

export const BEDS: Record<Look, Style> = {
  // candlelight: brushed rim clicks, a soft kick, warm major sevenths
  1: {
    bpm: 76,
    swing: 0.14,
    kick: v("x.........o....."),
    rim: v("....o.......o..o"),
    hat: v("-.-.-.-.-.-.-.-."),
    bass: [
      line("F2 . . . . . . . C3 . . . . . . ."),
      line("E2 . . . . . . . A2 . . . . . . ."),
      line("D2 . . . . . . . A2 . . . . . . ."),
      line("G2 . . . . . . . D3 . . . . . . ."),
    ],
    bassLen: 7,
    chords: {
      inst: "ep",
      prog: [chord("A3", "C4", "E4", "G4"), chord("G3", "B3", "E4", "G4"), chord("F3", "A3", "C4", "E4"), chord("F3", "G3", "B3", "D4")],
      hits: [[0, 15]],
      peak: 0.04,
    },
    gain: 0.34,
  },
  // spicy: a slow, slinky minor groove with finger snaps
  2: {
    bpm: 90,
    swing: 0.1,
    kick: v("x.....o...x....."),
    clap: v("....o.......o..."),
    hat: v("..-...-...-...-o"),
    shaker: v("-.-.-.-.-.-.-.-."),
    bass: [
      line("A1 . . A2 . . G2 . A1 . . . E2 . G2 ."),
      line("D2 . . D3 . . C3 . D2 . . . A2 . C3 ."),
      line("F1 . . F2 . . E2 . F1 . . . C2 . E2 ."),
      line("E1 . . E2 . . D2 . E1 . . . B1 . D2 ."),
    ],
    bassLen: 1.6,
    chords: {
      inst: "ep",
      prog: [chord("C4", "E4", "G4", "B4"), chord("F3", "A3", "C4", "E4"), chord("A3", "C4", "E4", "G4"), chord("G#3", "B3", "D4", "E4")],
      hits: [
        [0, 6],
        [10, 5],
      ],
      peak: 0.035,
    },
    gain: 0.36,
  },
  // 特辣: a heartbeat (lub-dub) under a dark held chord, and the embers crackling
  3: {
    bpm: 64,
    kick: v("x..o............"),
    tom: v("........-......."),
    bass: [line("D1 . . . . . . . . . . . . . . ."), line("D1 . . . . . . . . . . . . . . ."), line("C1 . . . . . . . . . . . . . . ."), line("A#0 . . . . . . . . . . . . . . .")],
    bassLen: 15,
    chords: {
      inst: "pad",
      prog: [chord("D3", "F3", "A3", "C4"), chord("D3", "F3", "A#3", "D4"), chord("C3", "E3", "G3", "A#3"), chord("A#2", "D3", "F3", "A3")],
      hits: [[0, 16]],
      peak: 0.045,
    },
    lead: { inst: "bell", bars: [rest(), line(". . . . . . . . . . A4 . . . . ."), rest(), line(". . . . . . . . . . F4 . . . . .")], peak: 0.03 },
    crackle: true,
    gain: 0.4,
  },
  // 只玩走心: a music box over an electric piano, no drums but a soft heartbeat at the top of each bar
  heart: {
    bpm: 66,
    swing: 0.06,
    kick: v("-..-............"),
    bass: [
      line("G2 . . . . . . . D3 . . . . . . ."),
      line("F#2 . . . . . . . D3 . . . . . . ."),
      line("E2 . . . . . . . B2 . . . . . . ."),
      line("C2 . . . . . . . G2 . . . . . . ."),
    ],
    bassLen: 7,
    chords: {
      inst: "ep",
      prog: [chord("B3", "D4", "F#4", "A4"), chord("A3", "D4", "F#4"), chord("G3", "B3", "D4", "F#4"), chord("G3", "B3", "C4", "E4")],
      hits: [[0, 16]],
      peak: 0.036,
    },
    lead: {
      inst: "musicbox",
      bars: [
        line(". . . . D5 . . . B4 . . . A4 . . ."),
        line(". . . . D5 . . . F#4 . . . . . . ."),
        line(". . . . B4 . . . G4 . . . F#4 . . ."),
        line(". . . . E5 . D5 . B4 . . . . . . ."),
      ],
      peak: 0.045,
    },
    gain: 0.34,
  },
};

export type Bed = {
  /** Change the groove at the next bar. */
  heat: (h: Look) => void;
  /** Sit back (the bottle is spinning) or come forward again. */
  hush: (on: boolean) => void;
  stop: () => void;
};

/** Start the soundtrack, or null when sound is off. */
export function startBed(first: Look): Bed | null {
  const b: Bus | null = bus();
  if (!b) return null;
  const release = holdBackground();
  const { c } = b;
  const out = c.createGain();
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.setTargetAtTime(1, c.currentTime + 0.05, 0.6);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 16000;
  lp.Q.value = 0.6;
  const level = c.createGain();
  out.connect(lp).connect(level).connect(b.music);

  let style = BEDS[first];
  let wanted = style;
  level.gain.value = style.gain * QUIET;
  let step = 0;
  let next = c.currentTime + 0.1;
  let dead = false;
  // Notes are booked half a second ahead: a phone busy drawing for a moment must not leave the
  // groove with gaps (Steve heard the sound stutter after a while, 12-04).
  const timer = window.setInterval(() => {
    if (dead) return;
    const horizon = c.currentTime + 0.5;
    // back from a hidden tab: skip what was missed rather than play it all at once
    if (next < c.currentTime - 0.05) next = c.currentTime + 0.05;
    while (next < horizon) {
      // a new heat waits for the top of a bar, and its own tempo starts there
      if (step % 16 === 0 && wanted !== style) {
        style = wanted;
        level.gain.setTargetAtTime(style.gain * QUIET, next, 0.4);
      }
      const stepS = 60 / style.bpm / 4;
      const swing = step % 2 === 1 ? (style.swing ?? 0) * stepS : 0;
      playStep(b, style, step, next + swing, stepS, out);
      step++;
      next += stepS;
    }
  }, 60);

  return {
    heat(h) {
      wanted = BEDS[h];
    },
    hush(on) {
      const t = c.currentTime;
      lp.frequency.cancelScheduledValues(t);
      lp.frequency.setTargetAtTime(on ? 520 : 16000, t, on ? 0.25 : 0.12);
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(on ? 0.7 : 1, t, 0.2);
    },
    stop() {
      if (dead) return;
      dead = true;
      window.clearInterval(timer);
      const t = c.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0, t, 0.25);
      window.setTimeout(() => {
        out.disconnect();
        release();
      }, 1400);
    },
  };
}
