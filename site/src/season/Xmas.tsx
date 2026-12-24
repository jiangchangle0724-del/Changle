import type { ReactNode } from "react";
import { bell, bus, midiHz, strike } from "../lib/audio/core";
import { extra, unlockAudio } from "../lib/homeAudio";
import { useStore } from "../store";
import { Art } from "../ui/Art";

/*
 * Christmas on the front page (styles/xmas.css is what it looks like, lib/carols.ts what the radio plays):
 * the tag in the top bar, and Jingle Bells while the table turns.
 */

// Jingle Bells (James Pierpont, 1857), a note for every dish that goes by; from the top again after a rest
const TUNE = "EEEEEEEGCDEFFFFFEEEEEDDEDGEEEEEEEGCDEFFFFFEEEEGGFDC";
const NOTE: Record<string, number> = { C: 84, D: 86, E: 88, F: 89, G: 91 };
const REST_MS = 9000;
let sung = 0;
let last = 0;
extra.tick = () => {
  const b = bus();
  if (!b) return;
  const now = performance.now();
  if (now - last > REST_MS) sung = 0;
  last = now;
  bell(b, { f: midiHz(NOTE[TUNE[sung++ % TUNE.length]]), peak: 0.11 });
};

/** Sleigh bells, two shakes: the carols are coming. */
function shake() {
  const b = bus();
  if (!b) return;
  for (const at of [0, 0.16, 0.24, 0.42]) for (const f of [5200, 6100, 7300]) strike(b, f * (1 + Math.random() * 0.04), [1, 1.34], [1, 0.5], [0.09, 0.05], { at: at + Math.random() * 0.02, peak: 0.035, wet: 0.25 });
}

/** Merry Christmas: a tap plays the carols (the music switch beside it, with a name to it), another stops them. */
export default function Carols(): ReactNode {
  const { lang, sound, setSound, music, setMusic } = useStore();
  const zh = lang === "zh";
  const on = sound && music;
  return (
    <button
      type="button"
      className="season-tag is-xmas"
      aria-pressed={on}
      onClick={() => {
        if (on) return setMusic(false);
        if (!sound) setSound(true);
        setMusic(true);
        unlockAudio();
        shake();
      }}
    >
      <Art name="xmas" eager />
      <span>
        {zh ? "圣诞快乐" : "Merry Xmas"}
        <small>
          {on && (
            <span className="season-bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          )}
          {on ? (zh ? "正在放歌" : "Playing") : zh ? "点我放圣诞歌" : "Play carols"}
        </small>
      </span>
    </button>
  );
}
