import { useEffect, useRef } from "react";
import { ACTS, type ShowLine } from "../../data/dramaVoiceWords";
import { MOODS } from "../../data/dramaKit";
import { isHushed } from "../../lib/audio/core";
import type { DramaView } from "../../shared/protocol";
import { hushVoice, sceneLine, stepLine, tell, warmVoice, type Line } from "./voice";

/*
 * 旁白 (Steve on Dec 2: 开场旁白和舞台灯光): a voice from the wings, in the screen's language, on the
 * one screen that plays the show. It announces each act and what it's about while the actors read
 * their cards, breaks the twist as it lands (the actors hear it without looking at a screen), says a
 * call from the house, and tells everyone what happens next: your cards, action, make it up now, who
 * did it. Then the truth, and the awards at the curtain call.
 *
 * Recorded since Dec 22 (voice.ts). The browser's own voices (speechSynthesis) are what's left for a
 * line with no recording yet, for 先听一遍 on a card, and for a night the recordings never arrive.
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

/**
 * Say it now, cutting off whatever was being said (a line that comes late is no use), or after it (`queue`). `screen`: the
 * screen's language. `own`: asked for by the hand that holds this phone, and heard whatever the big screen plays.
 */
export function speak(text: string, screen: Lang, queue = false, own = false) {
  if (!canSpeak() || !text.trim() || (isHushed() && !own)) return;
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

/** The recorded narrator, or with no recordings to play, the browser's voice with the old words for it. */
export function narrate(lang: Lang, lines: Line[], otherwise = "", queue = false) {
  void tell(lang, lines, { queue }).then((said) => {
    if (!said && otherwise) speak(otherwise, lang, queue);
  });
}

/** How an act is announced, recorded: its number, what kind it is, then what it's about; and what the actors do now. */
function announced(v: DramaView, hands: boolean): Line[] {
  const show = (k: ShowLine): Line => ({ show: k });
  const scene = sceneLine(v, "open");
  return [
    ...(v.round <= ACTS ? [show(`act${v.round}`)] : []),
    ...(v.mode === "pk" ? [show("duel")] : v.mode === "read" ? [show("read")] : v.mode === "classic" ? [show("famous")] : v.credit && !v.credit.name ? [show("fresh")] : []),
    ...(scene ? [scene] : []),
    // (once is enough: from the second act on they know)
    ...(v.mode === "show" && v.round === 1 ? [show(hands ? "pass" : "cards")] : []),
  ];
}

/**
 * The narrator through the night, on the screen that plays the show (`on`). `wait`: ms before the act is
 * announced, while the lots for who's on are drawn (Casting.tsx). `hands`: one phone for everybody, so the
 * cards go round and the vote is by pointing; `quick`: this phone has just held the mask off, so the drum
 * has rolled already. (The curtain call's awards are read by its ceremony: ceremony.tsx.)
 */
export function useNarration(v: DramaView, on: boolean, zh: boolean, nameOf: (pid: string) => string, wait = 0, { hands = false, quick = false }: { hands?: boolean; quick?: boolean } = {}) {
  const lang: Lang = zh ? "zh" : "en";
  const said = useRef(new Set<string>());
  const timers = useRef<number[]>([]);
  const later = (ms: number, lines: Line[], otherwise = "", queue = false) => {
    timers.current.push(window.setTimeout(() => narrate(lang, lines, otherwise, queue), ms));
  };
  useEffect(() => {
    unlockSpeech();
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      hush();
      hushVoice();
    };
  }, []);
  // once per moment: an act's brief, its twist, a call, its reveal
  const once = (key: string) => {
    if (said.current.has(key)) return false;
    said.current.add(key);
    return true;
  };
  const act = `${v.round}|${v.scene?.id ?? v.classic?.id ?? v.read?.id ?? v.pk?.line.zh ?? ""}`;
  // what the night needs, ahead of saying it: every night's lines, this act's own, and the awards' before the last curtain
  const last = v.round >= v.total && (v.phase === "vote" || v.phase === "reveal" || v.phase === "end");
  const needs = [...(on ? ["show"] : []), ...(on && (v.phase === "brief" || v.phase === "act") ? [sceneLine(v, "open")?.scene ?? ""] : []), ...(last ? ["gala"] : [])].filter(Boolean).join(" ");
  useEffect(() => {
    if (needs) warmVoice(lang, needs.split(" "));
  }, [needs, lang]);
  // where the show has just come from: a screen that joins in the middle isn't told what's long begun
  const from = useRef(v.phase);
  const was = from.current;
  useEffect(() => {
    from.current = v.phase;
  });

  // the show has moved on: whatever was still to be said about the last thing isn't (this one runs
  // before the ones below, which have the next thing to say)
  useEffect(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    if (was !== v.phase) hushVoice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, act]);

  // who's on, then the premise, after the house bells
  useEffect(() => {
    // (不 NG 挑战 begins with the original, and has a director of its own: ngSound.ts)
    if (!on || v.ng || v.phase !== "brief" || !once(`brief|${act}`)) return;
    if (wait > 1500) later(350, [{ show: "lots" }]);
    later(1600 + wait, announced(v, hands), opening(v, zh));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, v.phase, act]);

  // the slate claps: action
  useEffect(() => {
    if (!on || v.ng || v.phase !== "act" || was !== "brief" || !once(`action|${act}`)) return;
    later(420, [{ show: "action" }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, v.phase, act]);

  // the twist, after its sting
  useEffect(() => {
    if (!on || v.phase !== "act" || !v.twist || !once(`twist|${act}`)) return;
    const own = sceneLine(v, "twist");
    later(1000, [{ show: "twist" }, ...(own ? [own] : [])], zh ? `剧情反转！${v.twist.zh}` : `Plot twist! ${v.twist.en}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, v.phase, !!v.twist, act]);

  // the script is done, and nobody has to say a set line any more
  const free = v.phase === "act" && !!v.cue && v.cue.n > 0 && v.cue.i >= v.cue.n && v.mode === "show";
  useEffect(() => {
    if (!on || !free || !once(`free|${act}`)) return;
    later(350, [{ show: v.round > 1 ? "freeAgain" : "free" }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, free, act]);

  // the curtain's down: what the house does now
  useEffect(() => {
    if (!on || v.phase !== "vote" || was !== "act" || !once(`vote|${act}`)) return;
    const again = v.round > 1;
    later(500, [{ show: v.mode !== "show" ? "stars" : v.options ? (again ? "secretAgain" : hands ? "shout" : "secret") : again ? "whoAgain" : hands ? "hands" : "who" }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, v.phase, act]);

  // a call from the house: the newest one
  const call = v.phase === "act" ? (v.calls ?? [])[(v.calls ?? []).length - 1] : undefined;
  useEffect(() => {
    if (!on || !call || !once(`call|${act}|${call.at}`)) return;
    const mood = call.kind === "mood" ? MOODS[call.mood] : null;
    const text = mood && call.to ? (zh ? `${nameOf(call.to)}，接下来${mood.zh}！` : `${nameOf(call.to)}, now ${mood.en.toLowerCase()}!`) : zh ? "换个说法！" : "New choice!";
    later(700, [{ show: (call.kind === "mood" ? `mood${call.mood}` : "again") as ShowLine }], text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, call?.at]);

  // the reveal: the truth is… as the drum rolls, whether they got away with it once the light is on
  // them, then the best of the act. (The names are the room's to shout.)
  useEffect(() => {
    const r = v.result;
    if (!on || v.phase !== "reveal" || !r || r.ng || !once(`reveal|${act}`)) return;
    const names = (pids: string[]) => pids.map(nameOf).join(zh ? "、" : " and ");
    const drum = quick ? 120 : 1600;
    const show = v.mode === "show" && !r.quiet;
    if (v.mode === "show" && !quick) later(250, [{ show: "truth" }]);
    if (show && v.options) later(drum + 650, [{ show: "out" }], "", true);
    else if (show && r.culprit) later(drum + 650, [{ show: r.caught ? "caught" : "fooled" }], r.caught ? (zh ? `坏人就是，${nameOf(r.culprit)}！` : `The culprit: ${nameOf(r.culprit)}!`) : zh ? `${nameOf(r.culprit)}，骗过了大家！` : `${nameOf(r.culprit)} fooled you all!`, true);
    if (r.best.length) later(drum + 2450, [{ show: "best" }], zh ? `本幕最佳：${names(r.best)}！` : `Best of the act: ${names(r.best)}!`, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, v.phase, act]);

  // the narrator stops when the show stops
  useEffect(() => {
    if (!on) {
      hush();
      hushVoice();
    }
  }, [on]);
}

/**
 * 名场面: each step is read out as the act gets to it (Steve on Dec 22: "影视名场面的这些剧情引导词会自动播放，但在开始前，
 * 和开始后都可以选择关闭"), on the screen that plays the show (`on`); 再念一遍 says it again. The first one waits
 * for the slate and 「开演！」.
 */
export function useStepsAloud(v: DramaView, on: boolean, zh: boolean) {
  const lang: Lang = zh ? "zh" : "en";
  const famous = v.mode === "classic" && !!v.classic && !v.ng;
  const say = on && famous && v.steps !== false;
  const file = say && (v.phase === "brief" || v.phase === "act") ? `classic-${v.classic!.id}` : "";
  useEffect(() => {
    if (file) warmVoice(lang, [file]);
  }, [file, lang]);
  const c = say && v.phase === "act" && v.cue && v.cue.i < v.cue.n ? v.cue : null;
  const key = c ? `${v.round}|${c.i}|${c.at}` : "";
  const first = useRef("");
  useEffect(() => {
    if (!c) return;
    const line = stepLine(v, c.i);
    if (!line) return;
    // (the act's very first step, and not when it's gone back to or asked for again)
    const opening = c.i === 0 && first.current !== `${v.round}`;
    first.current = `${v.round}`;
    const words = v.classic!.beats[c.i];
    const id = window.setTimeout(() => narrate(lang, [line], zh ? words.zh : words.en, opening), opening ? 2100 : 180);
    return () => {
      window.clearTimeout(id);
      // (switched off, or on to the next: not another word of this one)
      hushVoice();
      hush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, lang]);
}
