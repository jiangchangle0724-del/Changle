/**
 * 一本正经's sound cues: a game-show night built from the site's own synthesised sounds (lib/sfx) and a
 * few of its own (paper, a gavel on its block, gold), so there are no sound files and nothing to
 * license. Every cue respects the sound setting; the timers tick and buzz on their own (TimerArc).
 */
import { burst, bus, crash, duck, kick, midiHz, note, snare, strike, tom, tone } from "../../lib/audio/engine";
import { sfx } from "../../lib/sfx";

const later = (ms: number, f: () => void) => window.setTimeout(f, ms);

export const cue = {
  /** the cover comes up: a creak in the spine, and the pages after it. Quiet: only its holder should hear */
  openBook() {
    const b = bus();
    if (!b) return;
    tone(b, { f: 118, f2: 164, glide: 0.18, type: "triangle", peak: 0.05, attack: 0.03, decay: 0.16, wet: 0.1 });
    burst(b, { dur: 0.3, attack: 0.09, f: 1100, f2: 3400, q: 0.7, hp: 700, peak: 0.085, wet: 0.12 });
    for (let i = 0; i < 4; i++) burst(b, { at: 0.12 + i * 0.045, dur: 0.01, decay: 0.022, f: 2600 + i * 420, q: 1.1, peak: 0.05 - i * 0.007, wet: 0.1 });
  },
  /** and falls shut */
  shutBook() {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.09, attack: 0.05, f: 2600, f2: 900, q: 0.8, peak: 0.06, wet: 0.08 });
    tone(b, { at: 0.1, f: 132, f2: 66, glide: 0.09, peak: 0.26, attack: 0.002, decay: 0.13, wet: 0.12 });
    burst(b, { at: 0.1, dur: 0.006, decay: 0.05, type: "lowpass", f: 900, q: 0.7, peak: 0.2, wet: 0.14 });
  },
  /** the gavel on its block: wood, hard, and the room after it */
  gavel(vol = 1) {
    const b = bus();
    if (!b) return;
    duck(b, 0.9);
    strike(b, 372, [1, 2.37, 3.86, 5.9], [1, 0.62, 0.34, 0.2], [0.17, 0.11, 0.08, 0.05], { peak: 0.5 * vol, wet: 0.5, glide: 0.92 });
    kick(b, { peak: 0.62 * vol, tone: 1.25 });
    burst(b, { dur: 0.004, decay: 0.03, type: "highpass", f: 2400, q: 0.7, peak: 0.24 * vol, wet: 0.4 });
  },
  /** a fat sticker slapped on somebody */
  slap(vol = 1) {
    const b = bus();
    if (!b) return;
    burst(b, { dur: 0.006, decay: 0.05, f: 1500, q: 0.7, peak: 0.42 * vol, wet: 0.2 });
    tone(b, { f: 240, f2: 96, glide: 0.06, peak: 0.24 * vol, attack: 0.001, decay: 0.09, wet: 0.12 });
    tone(b, { at: 0.07, f: 700, f2: 1180, glide: 0.05, peak: 0.05 * vol, attack: 0.002, decay: 0.05, wet: 0.2 });
  },
  /** one more book opens, and there is nothing in it: a page, and a small comic shrug (each a step lower) */
  blank(step = 0, vol = 1) {
    const b = bus();
    if (!b) return;
    const f = midiHz(67 - (step % 5) * 2);
    burst(b, { dur: 0.16, attack: 0.03, f: 1500, f2: 3600, q: 0.7, hp: 800, peak: 0.1 * vol, wet: 0.15 });
    tone(b, { at: 0.13, f: f * 1.02, f2: f * 0.74, glide: 0.2, type: "triangle", peak: 0.16 * vol, attack: 0.012, decay: 0.24, wet: 0.25 });
    tone(b, { at: 0.13, f: f * 2.04, f2: f * 1.48, glide: 0.2, peak: 0.04 * vol, attack: 0.012, decay: 0.2, wet: 0.25 });
  },
  /** the one with the meaning in it: gold */
  truth(vol = 1) {
    const b = bus();
    if (!b) return;
    duck(b, 1.8);
    burst(b, { dur: 0.3, attack: 0.2, f: 700, f2: 5200, q: 0.9, peak: 0.08 * vol, wet: 0.4 });
    kick(b, { at: 0.18, peak: 0.7 * vol });
    crash(b, { at: 0.18, peak: 0.15 * vol, decay: 1.6 });
    [60, 67, 72, 76].forEach((m) => note(b, "brass", { f: midiHz(m), at: 0.18, dur: 0.7, peak: 0.05 * vol }));
    [79, 84, 88, 91, 96].forEach((m, i) => note(b, "bell", { f: midiHz(m), at: 0.22 + i * 0.06, peak: 0.065 * vol }));
  },
  /** the black bars run off the page */
  wipe(vol = 1) {
    const b = bus();
    if (!b) return;
    for (let i = 0; i < 3; i++) burst(b, { at: i * 0.3, dur: 0.27, attack: 0.05, f: 1700 + i * 300, f2: 3800 + i * 500, q: 1.3, hp: 900, peak: 0.055 * vol, wet: 0.12 });
  },
  /** three, two, one: a drum each, higher every time; 0 is "point!" */
  countIn(n: number, vol = 1) {
    const b = bus();
    if (!b) return;
    if (n > 0) {
      tom(b, { pitch: 1.7 - n * 0.25, peak: 0.5 * vol });
      note(b, "marimba", { f: midiHz(84 - n * 4), peak: 0.13 * vol });
      return;
    }
    kick(b, { peak: 0.85 * vol });
    snare(b, { peak: 0.32 * vol });
    crash(b, { peak: 0.14 * vol, decay: 1.1 });
    [72, 79, 84].forEach((m) => note(b, "brass", { f: midiHz(m), dur: 0.22, peak: 0.07 * vol }));
  },
  /** somebody says it (SoloStraightFace.tsx): a voice each, a syllable at a time, and no word of it to be heard */
  mumble(who: number, i: number, vol = 1) {
    const b = bus();
    if (!b) return;
    const f = midiHz([52, 64, 57][who % 3] + [0, 3, -2, 2, 5, 0, -3, 1][(i * 5 + who * 3) % 8]);
    tone(b, { f: f * 1.06, f2: f, glide: 0.03, type: "triangle", peak: 0.13 * vol, attack: 0.006, decay: 0.05, wet: 0.08 });
    tone(b, { f: f * 3.1, f2: f * 2.7, glide: 0.03, peak: 0.022 * vol, attack: 0.004, decay: 0.03, wet: 0.08 });
  },
  /** another question off the judge's pile */
  ask() {
    sfx.cardSlide();
  },
  /** the deck is shuffled and a card slides out */
  deal() {
    sfx.shuffle();
    later(320, () => sfx.cardSlide());
  },
  /** the word goes up for the whole table */
  termUp() {
    later(380, () => sfx.showtime(0.6));
  },
  /** the phone changes hands */
  handOff() {
    sfx.whoosh();
  },
  /** the next person stands up to explain */
  speakerUp() {
    sfx.yourTurn();
  },
  /** the judge pins a suspect */
  tag() {
    sfx.stamp(0.9);
  },
  /** one more bet goes in; the pitch climbs with each */
  bet(step: number) {
    sfx.vote(step);
  },
  /** the judge names someone: a drumroll before the truth */
  accuse() {
    sfx.drumroll(1.2, 0.8);
  },
  /** the honest one is shown: the judge was right, or was fooled */
  verdict(judgeRight: boolean) {
    if (judgeRight) {
      sfx.correct();
      later(250, () => sfx.applause(1.4, 0.55));
    } else {
      sfx.sadTrombone(0.8);
    }
  },
  /** the points land */
  points() {
    sfx.count(0.7);
  },
  /** the bluffer who fooled the judge gets to pick */
  master() {
    sfx.crown();
  },
  /** the last round is done */
  finale() {
    sfx.win();
    later(400, () => sfx.cheer(2, 0.6));
  },
};
