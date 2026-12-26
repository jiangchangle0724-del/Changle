import { bell, bus, midiHz } from "../lib/audio/core";
import { extra } from "../lib/homeAudio";
import { skin } from "../lib/skin";
import type { Skin } from "../shared/season";

/** While the table turns, the feast's song: a note for every dish that goes by, from the top again after a rest. */
const TUNES: Record<Skin, string> = {
  // Jingle Bells (James Pierpont, 1857)
  xmas: "EEEEEEEGCDEFFFFFEEEEEDDEDGEEEEEEEGCDEFFFFFEEEEGGFDC",
  // Auld Lang Syne (Scottish, 1788): the verse, and "for auld lang syne"
  newyear: "gCCCEDCDECCEGAGEECDCDECaagCAGEECDCDAGEEGAAGEECDCDECaagC",
  // 新年好 (to the tune of Clementine, 1884)
  cny: "CCCgEEECCEGGFEDDEFFEDECCEDgbDC",
};
/** (small letters: the octave below) */
const NOTE: Record<string, number> = { g: 79, a: 81, b: 83, C: 84, D: 86, E: 88, F: 89, G: 91, A: 93 };
const REST_MS = 9000;
let sung = 0;
let last = 0;
const worn = skin();
if (worn)
  extra.tick = () => {
    const b = bus();
    if (!b) return;
    const now = performance.now();
    if (now - last > REST_MS) sung = 0;
    last = now;
    const tune = TUNES[worn];
    bell(b, { f: midiHz(NOTE[tune[sung++ % tune.length]]), peak: 0.11 });
  };
