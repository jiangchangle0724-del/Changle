import { useEffect, useRef } from "react";
import { MOODS } from "../../data/dramaKit";
import type { DramaView } from "../../shared/protocol";

/*
 * 旁白 (Steve on Dec 2: 开场旁白和舞台灯光): a voice from the wings, in the screen's language, on the
 * one screen that plays the show: each act's title and premise while the actors read their cards,
 * the plot twist as it lands (the actors hear it without looking at a screen), a call from the
 * house, the culprit at the reveal, each award at the curtain call. The browser's own voices
 * (speechSynthesis): nothing sent anywhere, nothing to download; a browser without them stays quiet.
 */

type Lang = "zh" | "en";

export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

// the voices load late in some browsers: ask early
if (canSpeak()) {
  try {
    window.speechSynthesis.getVoices();
  } catch {
    /* no voices here */
  }
}

let unlocked = false;
/** iPhones speak only once a tap has spoken: the first tap anywhere says nothing, out loud. */
export function unlockSpeech() {
  if (unlocked || !canSpeak()) return;
  const go = () => {
    if (unlocked) return;
    unlocked = true;
    try {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      window.speechSynthesis.speak(u);
    } catch {
      /* no voice tonight */
    }
    window.removeEventListener("pointerdown", go, true);
    window.removeEventListener("keydown", go, true);
  };
  window.addEventListener("pointerdown", go, true);
  window.addEventListener("keydown", go, true);
}

/** The best voice for a language: the natural-sounding ones first, mainland Mandarin for Chinese. */
function voiceFor(lang: Lang): SpeechSynthesisVoice | null {
  const all = window.speechSynthesis.getVoices();
  const mine = all.filter((v) => (lang === "zh" ? /^zh[-_](CN|Hans)/i.test(v.lang) || v.lang.toLowerCase() === "zh" : /^en[-_](CA|US|GB|AU)/i.test(v.lang)));
  const rank = (v: SpeechSynthesisVoice) =>
    /natural|neural|premium|enhanced|siri/i.test(v.name) ? 0 : /google/i.test(v.name) ? 1 : /xiaoxiao|yunxi|ting-?ting|mei-?jia|samantha|daniel|karen|aria|jenny/i.test(v.name) ? 2 : 3;
  return mine.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/** Whose words these are: a scene may be in one language only, whatever the screen's in (and a Chinese name in an English line is still an English line). */
export function tongueOf(text: string, screen: Lang): Lang {
  const han = text.match(/[㐀-鿿]/g)?.length ?? 0;
  const latin = text.match(/[a-z]+/gi)?.length ?? 0;
  return han > latin ? "zh" : latin > han ? "en" : screen;
}

/** Say it now, cutting off whatever was being said (a line that comes late is no use), or after it (`queue`). `screen`: the screen's language. */
export function speak(text: string, screen: Lang, queue = false) {
  if (!canSpeak() || !text.trim()) return;
  const lang = tongueOf(text, screen);
  try {
    const s = window.speechSynthesis;
    if (!queue) s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "zh" ? "zh-CN" : "en-US";
    const v = voiceFor(lang);
    if (v) u.voice = v;
    // a touch slower and lower than the voice's own: an announcer's
    u.rate = lang === "zh" ? 1 : 0.95;
    u.pitch = 0.9;
    s.speak(u);
  } catch {
    /* no voice tonight */
  }
}

export function hush() {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* nothing to stop */
  }
}

/** How an act is announced: its number and title, then what it's about. */
export function opening(v: DramaView, zh: boolean): string {
  const n = v.round;
  const t = (x: { zh: string; en: string } | null | undefined) => (x ? (zh ? x.zh : x.en) : "");
  if (v.mode === "pk" && v.pk) return zh ? `第${n}幕，演技 PK。同一句台词，两种演法：${t(v.pk.line)}` : `Act ${n}, an acting duel. One line, two ways: ${t(v.pk.line)}`;
  if (v.mode === "read" && v.read) return zh ? `第${n}幕，朗读：《${t(v.read.title)}》。${t(v.read.how)}` : `Act ${n}, a reading: ${t(v.read.title)}. ${t(v.read.how)}`;
  if (v.mode === "classic" && v.classic) return zh ? `第${n}幕，名场面：《${t(v.classic.title)}》。${t(v.classic.setup)}` : `Act ${n}, a famous scene: ${t(v.classic.title)}. ${t(v.classic.setup)}`;
  if (v.scene) return zh ? `第${n}幕：《${t(v.scene.title)}》。${t(v.scene.setup)}` : `Act ${n}: ${t(v.scene.title)}. ${t(v.scene.setup)}`;
  return "";
}

/**
 * The narrator through the night, on the screen that plays the show (`on`): the premise while the
 * cards are read, the twist, the calls from the house, and at the reveal the culprit and the best
 * of the act. `wait`: ms before the premise, while the lots for who's on are drawn (Casting.tsx).
 * (The curtain call's awards are read by its ceremony: ceremony.tsx.)
 */
export function useNarration(v: DramaView, on: boolean, zh: boolean, nameOf: (pid: string) => string, wait = 0) {
  const lang: Lang = zh ? "zh" : "en";
  const said = useRef(new Set<string>());
  const timers = useRef<number[]>([]);
  const later = (ms: number, text: string, queue = false) => {
    timers.current.push(window.setTimeout(() => speak(text, lang, queue), ms));
  };
  useEffect(() => {
    unlockSpeech();
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      hush();
    };
  }, []);
  // once per moment: an act's brief, its twist, a call, its reveal
  const once = (key: string) => {
    if (said.current.has(key)) return false;
    said.current.add(key);
    return true;
  };
  const act = `${v.round}|${v.scene?.id ?? v.classic?.id ?? v.read?.id ?? v.pk?.line.zh ?? ""}`;

  // the premise, after the house bells
  useEffect(() => {
    if (!on || v.phase !== "brief" || !once(`brief|${act}`)) return;
    const text = opening(v, zh);
    if (text) later(1600 + wait, text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, v.phase, act]);

  // the twist, after its sting
  useEffect(() => {
    if (!on || v.phase !== "act" || !v.twist || !once(`twist|${act}`)) return;
    later(1500, zh ? `剧情反转！${v.twist.zh}` : `Plot twist! ${v.twist.en}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, v.phase, !!v.twist, act]);

  // a call from the house: the newest one
  const call = v.phase === "act" ? (v.calls ?? [])[(v.calls ?? []).length - 1] : undefined;
  useEffect(() => {
    if (!on || !call || !once(`call|${act}|${call.at}`)) return;
    const mood = call.kind === "mood" ? MOODS[call.mood] : null;
    const text = mood && call.to ? (zh ? `${nameOf(call.to)}，接下来${mood.zh}！` : `${nameOf(call.to)}, now ${mood.en.toLowerCase()}!`) : zh ? "换个说法！" : "New choice!";
    later(700, text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, call?.at]);

  // the reveal: the culprit as the light comes down on them, then the best of the act
  useEffect(() => {
    const r = v.result;
    if (!on || v.phase !== "reveal" || !r || !once(`reveal|${act}`)) return;
    const names = (pids: string[]) => pids.map(nameOf).join(zh ? "、" : " and ");
    if (v.mode === "show" && !r.quiet && r.culprit && !v.options) {
      later(1700, r.caught ? (zh ? `坏人就是，${nameOf(r.culprit)}！` : `The culprit: ${nameOf(r.culprit)}!`) : zh ? `${nameOf(r.culprit)}，骗过了大家！` : `${nameOf(r.culprit)} fooled you all!`);
    }
    if (r.best.length) later(4000, zh ? `本幕最佳：${names(r.best)}！` : `Best of the act: ${names(r.best)}!`, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, v.phase, act]);

  // the narrator stops when the show stops
  useEffect(() => {
    if (!on) hush();
  }, [on]);
}
