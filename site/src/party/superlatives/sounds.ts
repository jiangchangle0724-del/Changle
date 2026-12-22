/**
 * The awards night's own sounds, synthesized like the rest of the table's (lib/sfx): the sign coming down
 * and its bulbs lighting, three beats and a hit for 一起指, wax and paper, a drum roll that follows the
 * finger pulling the card, the landing on the podium, and what the house throws. `drawNight` puts one into
 * any bus (an OfflineAudioContext's too), to listen to one without a sound card.
 */
import { burst, bus, clap, crash, duck, kick, midiHz, note, snare, strike, tom, tone, voice, type Bus } from "../../lib/audio/engine";

export type Thrown = "rose" | "heart" | "clap" | "tomato" | "slipper";

const DRAWN = {
  /** ropes running, the board stopping short, the bulbs coming on round it */
  sign(b: Bus) {
    burst(b, { dur: 0.28, attack: 0.05, f: 900, f2: 300, q: 1.1, peak: 0.05, wet: 0.2 });
    tone(b, { at: 0.26, f: 150, f2: 78, glide: 0.09, peak: 0.26, attack: 0.002, decay: 0.16, wet: 0.2 });
    strike(b, 720, [1, 2.7, 4.1], [1, 0.5, 0.25], [0.22, 0.14, 0.08], { at: 0.26, peak: 0.05, wet: 0.3 });
    for (let i = 0; i < 7; i++) tone(b, { at: 0.36 + i * 0.034, f: 2300 + i * 140, peak: 0.022, attack: 0.001, decay: 0.022, wet: 0.15 });
  },
  /** the house curtain, one way or the other */
  curtain(b: Bus) {
    burst(b, { dur: 0.7, attack: 0.22, type: "lowpass", f: 700, f2: 1500, q: 0.6, peak: 0.13, wet: 0.35 });
    for (let i = 0; i < 9; i++) tone(b, { at: 0.06 + i * 0.055 + Math.random() * 0.012, f: 2600 + Math.random() * 900, peak: 0.012, attack: 0.001, decay: 0.03, wet: 0.2 });
  },
  /** three, two, one: a big drum, each a little higher, a rim over it */
  three: (b: Bus) => beat(b, 0),
  two: (b: Bus) => beat(b, 1),
  one: (b: Bus) => beat(b, 2),
  /** 指！ */
  point(b: Bus) {
    duck(b, 1.4);
    kick(b, { peak: 1, tone: 1.1 });
    snare(b, { peak: 0.5 });
    crash(b, { peak: 0.22, decay: 1.1 });
    for (let i = 0; i < 6; i++) burst(b, { at: i * 0.018, dur: 0.12, attack: 0.02, f: 900 + i * 260, f2: 3200, q: 1.4, peak: 0.05, wet: 0.25 });
    [72, 79, 84].forEach((m) => note(b, "brass", { f: midiHz(m), at: 0.02, dur: 0.34, peak: 0.06 }));
  },
  /** the wax seal giving */
  seal(b: Bus) {
    burst(b, { dur: 0.004, decay: 0.03, type: "highpass", f: 2400, q: 0.8, peak: 0.3, wet: 0.12 });
    burst(b, { at: 0.018, dur: 0.02, decay: 0.05, f: 1300, q: 1.4, peak: 0.16, wet: 0.12 });
    burst(b, { at: 0.05, dur: 0.16, attack: 0.03, f: 2600, f2: 4200, q: 0.8, peak: 0.07, wet: 0.15 });
  },
  /** a centimetre of card against paper */
  paper(b: Bus) {
    burst(b, { dur: 0.05, attack: 0.012, decay: 0.03, f: 3000 + Math.random() * 900, q: 0.9, hp: 1400, peak: 0.045, wet: 0.1 });
  },
  /** the card is out and the drums stop: a cymbal left ringing, two high bells */
  card(b: Bus) {
    burst(b, { dur: 0.01, attack: 0.002, decay: 0.8, type: "highpass", f: 5400, q: 0.6, peak: 0.1, wet: 0.5 });
    note(b, "bell", { f: midiHz(86), at: 0.03, peak: 0.05 });
    note(b, "bell", { f: midiHz(93), at: 0.12, peak: 0.045 });
  },
  /** the winner lands: a boom, a fanfare, poppers, the room on its feet */
  land(b: Bus) {
    duck(b, 2.6);
    kick(b, { peak: 1, tone: 0.85 });
    crash(b, { peak: 0.24, decay: 1.6 });
    [60, 67, 72, 76].forEach((m, i) => note(b, "brass", { f: midiHz(m), at: 0.03 + i * 0.07, dur: i === 3 ? 0.8 : 0.12, peak: 0.075 }));
    note(b, "brass", { f: midiHz(84), at: 0.3, dur: 0.7, peak: 0.05 });
    [96, 100, 103].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: 0.34 + i * 0.05, peak: 0.035 }));
    crowd(b, 0.12, 2.4, 1);
  },
  /** the table's photograph: the flash charging, then the shutter */
  flash(b: Bus) {
    tone(b, { f: 3200, f2: 7600, glide: 0.42, peak: 0.018, attack: 0.05, decay: 0.42, wet: 0.05 });
    burst(b, { at: 0.44, dur: 0.004, decay: 0.02, f: 3000, q: 3, peak: 0.34, wet: 0.15 });
    tone(b, { at: 0.44, f: 1100, f2: 380, glide: 0.012, peak: 0.1, attack: 0.001, decay: 0.014, wet: 0.08 });
    burst(b, { at: 0.51, dur: 0.004, decay: 0.026, f: 2300, q: 2.6, peak: 0.26, wet: 0.15 });
  },
  /** a throw leaving a hand */
  toss(b: Bus) {
    burst(b, { dur: 0.13, attack: 0.03, f: 700, f2: 2100, q: 1.3, peak: 0.055, wet: 0.12 });
  },
  rose(b: Bus) {
    note(b, "marimba", { f: midiHz(84 + [0, 2, 4, 7, 9][(Math.random() * 5) | 0]), peak: 0.13 });
    burst(b, { dur: 0.05, decay: 0.05, f: 4200, q: 0.8, peak: 0.03, wet: 0.2 });
  },
  heart(b: Bus) {
    note(b, "bell", { f: midiHz(88 + [0, 3, 5, 7][(Math.random() * 4) | 0]), peak: 0.05 });
  },
  clap(b: Bus) {
    clap(b, { peak: 0.24 });
    clap(b, { at: 0.13, peak: 0.24 });
  },
  tomato(b: Bus) {
    burst(b, { dur: 0.03, decay: 0.1, type: "lowpass", f: 1500, q: 1.6, peak: 0.42, wet: 0.12 });
    tone(b, { f: 320, f2: 90, glide: 0.09, peak: 0.2, attack: 0.002, decay: 0.1, wet: 0.1 });
    for (let i = 0; i < 4; i++) burst(b, { at: 0.05 + i * 0.045, dur: 0.006, decay: 0.03, type: "lowpass", f: 1000 + Math.random() * 700, q: 4, peak: 0.1, wet: 0.12 });
  },
  slipper(b: Bus) {
    burst(b, { dur: 0.003, decay: 0.035, type: "bandpass", f: 1500, q: 0.7, peak: 0.55, wet: 0.2 });
    tone(b, { f: 420, f2: 210, glide: 0.03, type: "triangle", peak: 0.2, attack: 0.001, decay: 0.05, wet: 0.12 });
    tone(b, { at: 0.12, f: 1250, f2: 620, glide: 0.16, type: "triangle", peak: 0.05, attack: 0.01, decay: 0.16, wet: 0.2 });
  },
};
export type NightSound = keyof typeof DRAWN;

function beat(b: Bus, i: number) {
  duck(b, 0.7, 0.5);
  tom(b, { pitch: 0.62 + i * 0.12, peak: 0.85 });
  kick(b, { peak: 0.7, tone: 0.8 + i * 0.1 });
  burst(b, { dur: 0.004, decay: 0.03, f: 1900 + i * 300, q: 1.6, peak: 0.2, wet: 0.2 });
}

/** Applause with whistles, from any moment on. */
function crowd(b: Bus, at: number, seconds: number, vol: number) {
  const n = Math.round(seconds * 42);
  for (let i = 0; i < n; i++) {
    const u = Math.random();
    const swell = Math.sin(Math.PI * Math.min(1, u * 1.2 + 0.12)) * 0.85 + 0.15;
    burst(b, { at: at + u * seconds, dur: 0.002, decay: 0.012 + Math.random() * 0.02, f: 900 + Math.random() * 1900, q: 1.4, peak: (0.03 + Math.random() * 0.05) * swell * vol, wet: 0.35 });
  }
  burst(b, { at, dur: seconds, attack: seconds * 0.3, f: 1400, q: 0.5, peak: 0.026 * vol, wet: 0.4 });
  for (let i = 0; i < 3; i++) {
    const f = 1500 + Math.random() * 900;
    tone(b, { at: at + 0.25 + i * 0.42 + Math.random() * 0.2, f, f2: f * 1.6, glide: 0.18, peak: 0.032 * vol, attack: 0.03, decay: 0.28, wet: 0.35 });
  }
}

export function drawNight(b: Bus, name: NightSound) {
  DRAWN[name](b);
}

/** Play one, unless the phone has its sound off. */
export function play(name: NightSound) {
  const b = bus();
  if (b) DRAWN[name](b);
}

/** One second of a snare roll, to loop: twenty-four soft hits with the hand's unevenness in them. */
const rolls = new WeakMap<BaseAudioContext, AudioBuffer>();
function rollBuffer(c: BaseAudioContext) {
  let buf = rolls.get(c);
  if (buf) return buf;
  const sr = c.sampleRate;
  buf = c.createBuffer(1, sr, sr);
  const d = buf.getChannelData(0);
  const hits = 24;
  for (let h = 0; h < hits; h++) {
    const from = Math.floor(((h + (h % 2 ? 0.06 : 0)) / hits) * sr);
    const loud = (h % 2 ? 0.72 : 1) * (0.86 + Math.random() * 0.14);
    let low = 0;
    for (let i = 0; i < sr * 0.075; i++) {
      const at = (from + i) % sr;
      const t = i / sr;
      const white = Math.random() * 2 - 1;
      low += (white - low) * 0.42;
      d[at] += ((white - low) * 0.8 * Math.exp(-t * 46) + Math.sin(2 * Math.PI * 188 * t) * 0.34 * Math.exp(-t * 60)) * loud;
    }
  }
  rolls.set(c, buf);
  return buf;
}

/**
 * The roll under the card being pulled: `set(p)` as far as the card is out (0 to 1), louder, faster and
 * brighter the further it comes; `stop()` lets it die away.
 */
export function roll(): { set: (p: number) => void; stop: (fade?: number) => void } {
  const b = bus();
  if (!b) return { set: () => {}, stop: () => {} };
  const { c } = b;
  const src = c.createBufferSource();
  src.buffer = rollBuffer(c);
  src.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1400;
  const g = c.createGain();
  g.gain.value = 0;
  src.connect(lp).connect(g).connect(voice(b, 0.25));
  src.start();
  let over = false;
  return {
    set(p) {
      if (over) return;
      const k = Math.max(0, Math.min(1, p));
      const t = c.currentTime;
      g.gain.setTargetAtTime(k <= 0.001 ? 0 : 0.05 + 0.23 * k * k, t, 0.06);
      lp.frequency.setTargetAtTime(1300 + 6200 * k, t, 0.06);
      src.playbackRate.setTargetAtTime(0.9 + 0.32 * k, t, 0.08);
    },
    stop(fade = 0.12) {
      if (over) return;
      over = true;
      g.gain.setTargetAtTime(0, c.currentTime, fade / 3);
      src.stop(c.currentTime + fade + 0.2);
    },
  };
}
