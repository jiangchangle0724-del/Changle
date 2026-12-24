import type { ReactNode } from "react";
import { bus, burst, strike, tone } from "../lib/audio/core";
import { homeSfx, unlockAudio } from "../lib/homeAudio";
import { skin } from "../lib/skin";
import { nyeNow } from "../router";
import type { Skin } from "../shared/season";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import "./tune";

/*
 * The greeting in the front page's top bar while the site wears a skin (styles/skin.css is what it looks like,
 * lib/feasts.ts what the radio plays).
 */

/** Sleigh bells, two shakes: the carols are coming. */
function shake() {
  const b = bus();
  if (!b) return;
  for (const at of [0, 0.16, 0.24, 0.42]) for (const f of [5200, 6100, 7300]) strike(b, f * (1 + Math.random() * 0.04), [1, 1.34], [1, 0.5], [0.09, 0.05], { at: at + Math.random() * 0.02, peak: 0.035, wet: 0.25 });
}
/** A cork, then the glasses. */
function cork() {
  const b = bus();
  if (!b) return;
  tone(b, { f: 210, f2: 760, glide: 0.03, peak: 0.2, attack: 0.001, decay: 0.07, wet: 0.25 });
  burst(b, { dur: 0.02, decay: 0.22, f: 6200, q: 0.6, peak: 0.05, wet: 0.2 });
  window.setTimeout(() => homeSfx.clink(), 380);
}

type Words = { /** its toy (ui/Art.tsx) */ art: string; hello: [zh: string, en: string]; play: [zh: string, en: string]; ring: () => void };
const SAYS: Record<Skin, (year: number) => Words> = {
  xmas: () => ({ art: "xmas", hello: ["圣诞快乐", "Merry Xmas"], play: ["点我放圣诞歌", "Play carols"], ring: shake }),
  newyear: (year) => ({ art: "nye", hello: ["新年快乐", `Happy ${year}`], play: ["点我放新年歌", "Play music"], ring: cork }),
};

/** A tap plays the feast's music (the music switch beside it, with a name to it), another stops it. */
export default function Greeting(): ReactNode {
  const { lang, sound, setSound, music, setMusic } = useStore();
  const worn = skin();
  if (!worn) return null;
  const i = lang === "zh" ? 0 : 1;
  const says = SAYS[worn](nyeNow().getFullYear());
  const on = sound && music;
  return (
    <button
      type="button"
      className="season-tag is-worn"
      aria-pressed={on}
      onClick={() => {
        if (on) return setMusic(false);
        if (!sound) setSound(true);
        setMusic(true);
        unlockAudio();
        says.ring();
      }}
    >
      <Art name={says.art} eager />
      <span>
        {says.hello[i]}
        <small>
          {on && (
            <span className="season-bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          )}
          {on ? ["正在放歌", "Playing"][i] : says.play[i]}
        </small>
      </span>
    </button>
  );
}
