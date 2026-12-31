import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { audioRunning, burst, bus, onAudioState, soundBlocked, strike, tone } from "../lib/audio/core";
import { homeSfx, unlockAudio } from "../lib/homeAudio";
import { skin } from "../lib/skin";
import { homeSeason, nyeNow } from "../router";
import type { Skin } from "../shared/season";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { daysTo } from "./days";
import "./tune";

/*
 * The front page's top bar on a feast: the greeting of the one whose skin the site wears (styles/skin.css is what it
 * looks like, lib/feasts.ts what the radio plays), or the invitation to the page of the next (New Year's Eve, the Lunar
 * New Year).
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

/** A drum, twice, and the cymbals: 咚咚锵. */
function drum() {
  const b = bus();
  if (!b) return;
  for (const at of [0, 0.17]) tone(b, { f: 150, f2: 62, glide: 0.09, peak: 0.42, attack: 0.002, decay: 0.24, wet: 0.2, at });
  for (const f of [3400, 5100, 7600]) burst(b, { at: 0.36, dur: 0.05, decay: 0.42, f, q: 0.8, peak: 0.035, wet: 0.25 });
  strike(b, 415, [1, 1.52, 2.43, 3.17], [1, 0.6, 0.4, 0.25], [0.7, 0.5, 0.3, 0.2], { at: 0.36, peak: 0.09, wet: 0.3 });
}

/** (a phone has room for two of the three words) */
const happy = (
  <>
    <span className="season-more">Happy </span>New Year
  </>
);

type Words = { /** its toy (ui/Art.tsx) */ art: string; hello: [zh: string, en: ReactNode]; play: [zh: string, en: string]; ring: () => void };
const SAYS: Record<Skin, (year: number) => Words> = {
  xmas: () => ({ art: "xmas", hello: ["圣诞快乐", "Merry Xmas"], play: ["点我放圣诞歌", "Play carols"], ring: shake }),
  cny: () => ({ art: "cny", hello: ["新春快乐", happy], play: ["点我放新春歌", "Play music"], ring: drum }),
  newyear: (year) => ({ art: "nye", hello: ["新年快乐", `Happy ${year}`], play: ["点我放新年歌", "Play music"], ring: cork }),
};

export default function Greeting(): ReactNode {
  const now = nyeNow();
  const season = homeSeason(now);
  const worn = skin();
  // (Christmas is worn to the 29th, but its greeting is for the days themselves: after Boxing Day it's on to New Year's Eve)
  if (worn && (!season || (worn === "xmas" && daysTo("nye", now) > 5))) return <Hello worn={worn} />;
  return season ? <Invitation season={season} now={now} /> : null;
}

/** The way to the feast's own page, with the days until it. */
function Invitation({ season, now }: { season: "nye" | "cny"; now: Date }): ReactNode {
  const zh = useStore().lang === "zh";
  const cny = season === "cny";
  const left = daysTo(season, now);
  // (跨年夜 is the 31st and the New Year the day after it, as 世界时间 counts them; the evening before the day it's tonight, not a day away)
  const days = zh && !cny ? left - 1 : left;
  return (
    <a href={"/" + season} className="season-tag">
      <Art name={season} eager />
      <span>
        {/* (which one, its red and its lantern say; there is no room for the word on a phone) */}
        {cny && !zh && <span className="ui-visually-hidden">Lunar </span>}
        {zh ? (cny ? "春节" : "跨年夜") : "New Year"}
        <small>{left < 1 ? (zh ? (cny ? "新春快乐" : "新年快乐") : "Happy New Year") : left < 2 ? (zh ? "就在今晚" : "Tonight") : zh ? `还有 ${days} 天` : `${days} days to go`}</small>
      </span>
    </a>
  );
}

/** Whether this page can be heard: not before its first tap (a browser's rule), nor while the phone has taken its sound. */
let begun = false;
const heard = () => (begun ||= audioRunning()) && !soundBlocked();

/**
 * A tap plays the feast's music (the music switch beside it, with a name to it), another stops it.
 * Left on last time, it still waits for a tap: until one it says to tap, and that tap starts it. (It said it was
 * playing, to silence, and whoever tapped it to hear something switched it off.)
 */
function Hello({ worn }: { worn: Skin }): ReactNode {
  const { lang, sound, setSound, music, setMusic } = useStore();
  const i = lang === "zh" ? 0 : 1;
  const says = SAYS[worn](nyeNow().getFullYear());
  const playing = useSyncExternalStore(onAudioState, heard);
  const on = sound && music && playing;
  // (as it was when the finger came down: its lifting starts the page's sound, before the click is told)
  const was = useRef<boolean>(undefined);
  return (
    <button
      type="button"
      className="season-tag is-worn"
      aria-pressed={on}
      onPointerDown={() => (was.current = on)}
      onClick={() => {
        const off = was.current ?? on;
        was.current = undefined;
        if (off) return setMusic(false);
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
