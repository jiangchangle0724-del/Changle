import { useEffect, useRef } from "react";
import type { PunchView } from "../../../shared/protocol";
import { reduced } from "../../../lib/anim";
import { isHushed } from "../../../lib/audio/core";
import { canSpeak, hush } from "../../drama/narrator";

/*
 * The host reads the prompt and the answers out loud, so nobody has to and everybody hears them at the
 * same moment: the browser's own voice, on one device in the room (the TV, the host's phone, or the one
 * phone). It keeps up with the picture (readMs in shared/punchline.ts), so it speaks a little quicker
 * than the voice would on its own.
 */
export { canSpeak, hush } from "../../drama/narrator";

let unlocked = false;
let tries = 0;
/**
 * An iPhone speaks only once a tap has spoken, and what counts as a tap there is the finger coming up:
 * the first ones say nothing, out loud, until the phone says it heard one.
 */
export function unlockSpeech() {
  if (unlocked || !canSpeak()) return;
  const taps = ["pointerup", "touchend", "click", "keydown"] as const;
  const stop = () => taps.forEach((e) => window.removeEventListener(e, go, true));
  const heard = () => {
    unlocked = true;
    stop();
  };
  const go = () => {
    if (unlocked || ++tries > 6) return stop();
    try {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      u.onstart = heard;
      u.onend = heard;
      window.speechSynthesis.speak(u);
    } catch {
      stop();
    }
  };
  taps.forEach((e) => window.addEventListener(e, go, true));
  return stop;
}

type Lang = "zh" | "en";

/** The best voice for a language: the natural-sounding ones first, mainland Mandarin for Chinese. */
function voiceFor(lang: Lang): SpeechSynthesisVoice | null {
  const mine = window.speechSynthesis.getVoices().filter((v) => (lang === "zh" ? /^zh[-_](CN|Hans)/i.test(v.lang) || v.lang.toLowerCase() === "zh" : /^en[-_](CA|US|GB|AU)/i.test(v.lang)));
  const rank = (v: SpeechSynthesisVoice) => (/natural|neural|premium|enhanced|siri/i.test(v.name) ? 0 : /google/i.test(v.name) ? 1 : /xiaoxiao|yunxi|ting-?ting|mei-?jia|samantha|daniel|karen|aria|jenny/i.test(v.name) ? 2 : 3);
  return mine.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/** What the pictures are for: a voice reads a smiley as "smiling face with open mouth". */
const spoken = (text: string) => text.replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, " ").trim();

/** Say it after whatever is being said. Chinese in an answer is read by a Chinese voice whatever the screen's language. */
export function say(text: string, lang: Lang) {
  const line = spoken(text);
  if (!line || !canSpeak() || isHushed()) return;
  const by: Lang = /[\u4e00-\u9fff]/.test(line) ? "zh" : /[a-z]{2}/i.test(line) ? "en" : lang;
  try {
    const u = new SpeechSynthesisUtterance(line);
    u.lang = by === "zh" ? "zh-CN" : "en-US";
    const v = voiceFor(by);
    if (v) u.voice = v;
    u.rate = by === "zh" ? 1.15 : 1.08;
    u.pitch = 1.02;
    window.speechSynthesis.speak(u);
  } catch {
    /* no voice tonight */
  }
}

/**
 * The voice goes with the show: a presentation cut short (the host skipped to the vote) stops talking,
 * and nothing left over is said on top of the next prompt. With reduced motion there are no beats to
 * read on: everything is up at once, and is read in order.
 */
export function useVoice(v: PunchView, on: boolean, lang: Lang) {
  const last = useRef<{ phase: string; ends: number } | null>(null);
  useEffect(() => {
    const was = last.current;
    last.current = { phase: v.phase, ends: v.endsAt };
    if (!on) return;
    const skipped = was?.phase === "present" && v.phase === "vote" && was.ends > 0 && v.phaseAt < was.ends - 500;
    if (skipped || v.phase === "present" || v.phase === "write" || v.phase === "scores" || v.phase === "end") hush();
    if (v.phase === "present" && v.match && reduced()) {
      const { turn, prompt, answers } = v.match;
      if (!turn) say(lang === "zh" ? prompt.zh : prompt.en, lang);
      for (const a of turn === undefined ? answers : [answers[turn]]) say(a.text, lang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phaseAt, v.phase, on]);
  useEffect(() => () => hush(), []);
}
