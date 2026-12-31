/*
 * 团子's voice (画给团子猜): the phone's own speech, made small and high, so whoever is drawing hears each
 * guess without looking up from their finger, and someone who can't read yet can play. Nothing is sent
 * anywhere. A phone with no voice for the language gets squeaks instead (sound.ts: babble).
 */

import { isHushed } from "../../lib/audio/core";

const can = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

// (some browsers load their voices late: asked for early, they are there when 团子 opens its mouth)
if (can()) {
  try {
    window.speechSynthesis.getVoices();
  } catch {
    /* no voices here */
  }
}

/** The best voice there is for the language: the natural ones first, mainland Mandarin for Chinese. */
function voiceFor(zh: boolean): SpeechSynthesisVoice | null {
  const mine = window.speechSynthesis.getVoices().filter((v) => (zh ? /^zh([-_](CN|Hans.*))?$/i.test(v.lang) : /^en([-_](CA|US|GB|AU))?$/i.test(v.lang)));
  const rank = (v: SpeechSynthesisVoice) => (/natural|neural|premium|enhanced|siri/i.test(v.name) ? 0 : /google/i.test(v.name) ? 1 : /xiaoxiao|ting-?ting|samantha|jenny|aria/i.test(v.name) ? 2 : 3);
  return mine.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/** In a tap: an iPhone speaks only once a tap has spoken. */
export function wakeVoice() {
  if (!can()) return;
  try {
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    window.speechSynthesis.speak(u);
  } catch {
    /* no voice tonight */
  }
}

/** Say it now, over whatever was being said. False: this phone can't. `low`: 团子 is sorry. */
export function say(text: string, zh: boolean, low = false): boolean {
  if (!can() || isHushed()) return false;
  try {
    const voice = voiceFor(zh);
    if (!voice) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice.lang;
    u.voice = voice;
    u.pitch = low ? 1.25 : 1.7;
    u.rate = low ? 1 : 1.18;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

export function hushVoice() {
  if (!can()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* nothing to stop */
  }
}
