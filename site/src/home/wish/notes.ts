import { bell, bus, marimba, midiHz, tone } from "../../lib/audio/core";
import { audioRunning } from "../../lib/homeAudio";

/** Each paper has a note of its own, five of them to the octave, so a shaken jar plays a tune and never a wrong one. */
const SCALE = [79, 81, 84, 86, 88, 91, 93];
const recent: number[] = [];
const lately = new Map<number, number>();

/** two stars touch, or a star and the glass */
export function starNote(paper: number, hard: number) {
  // (nothing is saved up for the first tap: a page that rained before anyone touched it was silent)
  if (!audioRunning()) return;
  const b = bus();
  if (!b) return;
  const now = performance.now();
  while (recent.length && now - recent[0] > 260) recent.shift();
  if (recent.length > 6 || (recent.length && now - recent[recent.length - 1] < 28) || now - (lately.get(paper) ?? 0) < 90) return;
  recent.push(now);
  lately.set(paper, now);
  const f = midiHz(SCALE[paper % SCALE.length]);
  const peak = 0.018 + 0.06 * hard;
  tone(b, { f, peak, attack: 0.001, decay: 0.34, wet: 0.5 });
  tone(b, { f: f * 3.01, peak: peak * 0.28, attack: 0.001, decay: 0.07, wet: 0.3 });
}

export const wishSfx = {
  /** a star jumps out of the jar */
  up(paper: number) {
    const b = bus();
    if (!b) return;
    const n = SCALE[paper % SCALE.length] - 12;
    // (heard again and again: softer than what happens once)
    [0, 4, 7].forEach((d, i) => marimba(b, { f: midiHz(n + d), at: i * 0.055, peak: 0.062 }));
  },
  /** the paper opens */
  paper() {
    const b = bus();
    if (!b) return;
    for (let i = 0; i < 4; i++) tone(b, { f: 2600 + i * 420, f2: 1900 + i * 420, glide: 0.02, at: i * 0.034, peak: 0.022, attack: 0.001, decay: 0.022, wet: 0.12 });
  },
  /** a new wish lands: the whole chord */
  landed(paper: number) {
    const b = bus();
    if (!b) return;
    const n = SCALE[paper % SCALE.length] - 12;
    [0, 4, 7, 12].forEach((d, i) => bell(b, { f: midiHz(n + d), at: i * 0.07, peak: 0.07 }));
  },
  /** I want it too */
  lit(paper: number) {
    const b = bus();
    if (!b) return;
    const n = SCALE[paper % SCALE.length];
    marimba(b, { f: midiHz(n), peak: 0.13 });
    bell(b, { f: midiHz(n + 7), at: 0.06, peak: 0.06 });
  },
};
