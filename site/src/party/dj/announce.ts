/**
 * 打碟 · DJ Booth: 报幕, the plan's "偶尔用语音报幕「下面这首来自 Jackie」". As the countdown into a
 * song asked for starts (one straight after another: as it comes on), the big screen says who it's from,
 * with the music dipping under its voice, and shows it across the floor. The browser's own voice, in the screen's
 * language; with no voice for that language the screen only shows it (another language's voice
 * would read it wrong). Once a song; the host can turn it off from their phone (`voice`).
 *
 * An iPhone or iPad never speaks it, only shows it (Steve on Nov 14: on the shared phone the music
 * stopped by itself and a tap didn't bring it back). There the page's voice stops the page's other
 * sound (WebKit bug 218815), and the sound can stay stopped whatever the page does after (bug
 * 273511).
 */
import { useEffect, useRef, useState } from "react";
import { isHushed } from "../../lib/audio/core";
import { onAir } from "../../shared/dj/deck";
import type { DjView } from "../../shared/protocol";
import type { Speaker } from "./speaker/speaker";

/**
 * What the screen says; a song dedicated (点给谁, Dec 2) says who it's for, a birthday song says so,
 * one its player sings (唱歌模式, Dec 2) calls them up, as a KTV host would, and the speaker's own
 * pick when the 歌单 ran out (Dec 2) says so.
 */
export function announceText(name: string, zh: boolean, gift: { to?: string; bday?: true; sing?: true; auto?: true; plan?: true } = {}): string {
  const { to, bday, sing, auto, plan } = gift;
  // (DJ 配歌: one of the DJ's list for tonight)
  if (plan) return zh ? "下面这首，DJ 给今晚配的" : "Next up, from the DJ's list for tonight";
  // (歌单空了自动续歌: the speaker's own pick)
  if (auto) return zh ? "下面这首，DJ 猜你们会喜欢" : "Next up, one the DJ thinks you'll like";
  if (zh) return `${sing ? `下面有请 ${name} 演唱` : `下面这首来自 ${name}`}${bday ? (to ? `，祝 ${to} 生日快乐` : "，一首生日歌") : to ? `，点给 ${to}` : ""}`;
  const who = sing ? `Next up, ${name} sings` : `Next up, a request from ${name}`;
  if (bday) return `${who}: ${to ? `happy birthday, ${to}!` : "a birthday song!"}`;
  return `${who}${to ? `, for ${to}` : ""}${sing ? "!" : ""}`;
}
/** A song on longer than this has been heard already: nothing said over it. */
const LATE_MS = 3000;
/** How long the words stay on the floor. */
const SHOWN_MS = 3200;

/** The browser's voice for the language: Mandarin first (a Cantonese voice reads it differently), any English. */
export function voiceFor(zh: boolean): SpeechSynthesisVoice | null {
  const all = typeof speechSynthesis === "undefined" ? [] : speechSynthesis.getVoices();
  const tag = (x: SpeechSynthesisVoice) => x.lang.replace("_", "-").toLowerCase();
  if (!zh) return all.find((x) => tag(x).startsWith("en")) ?? null;
  return all.find((x) => tag(x) === "zh-cn") ?? all.find((x) => tag(x) === "zh-tw") ?? all.find((x) => tag(x).startsWith("zh") && !/hk|yue/.test(tag(x))) ?? null;
}

/** Whether this device's voice can speak over the music: not on an iPhone or iPad (above). */
export function voiceSafe(): boolean {
  if (typeof navigator === "undefined" || typeof speechSynthesis === "undefined") return false;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return !apple;
}

/** A tap on the screen lets it speak later (Safari and Chrome only let a page talk after one). */
export function primeVoice() {
  if (!voiceSafe()) return;
  try {
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch {
    /* no voice here: nothing to say later either */
  }
}

/** Said over the music, which dips under it (`low`: a song playing whole too, as it comes on). */
function speakOver(text: string, voice: SpeechSynthesisVoice, speaker: Speaker | null, low?: (on: boolean) => void) {
  if (isHushed()) return;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  let back = 0;
  const done = () => {
    window.clearTimeout(back);
    speaker?.duck(false);
    low?.(false);
  };
  u.onstart = () => {
    speaker?.duck(true);
    low?.(true);
  };
  u.onend = done;
  u.onerror = done;
  // (a voice that never says it's done: the music comes back anyway)
  back = window.setTimeout(done, 8000);
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/** A line of a game's (禁词接歌), said out loud where this screen's voice can and has the language. */
export function sayLine(text: string, zh: boolean, speaker: Speaker | null) {
  const voice = voiceSafe() ? voiceFor(zh) : null;
  if (import.meta.env.DEV) ((window as unknown as { __said?: unknown[] }).__said ??= []).push({ text, voice: voice?.name ?? null, at: Date.now() });
  if (voice) speakOver(text, voice, speaker);
}

/** How long after the DJ's line for a list (below) its first song comes in with no words of its own. */
const LINE_MS = 12_000;
/** A list this old had its line on another screen, or before this one opened. */
const LINE_LATE_MS = 4000;

/** DJ 配歌: what the DJ says as someone's list for tonight starts (Dec 22), out loud, once; PlanCard.tsx shows it. `at`: the server's clock now. */
export function usePlanLine(v: DjView, speaker: Speaker | null, zh: boolean, on: boolean, at: () => number): { current: number } {
  const said = useRef(-Infinity);
  const p = v.plan;
  useEffect(() => {
    const line = p?.say && (zh ? p.say.zh : p.say.en);
    if (!on || !p || !line || at() - p.at > LINE_LATE_MS) return;
    said.current = performance.now();
    const voice = voiceSafe() ? voiceFor(zh) : null;
    if (import.meta.env.DEV) ((window as unknown as { __said?: unknown[] }).__said ??= []).push({ text: line, voice: voice?.name ?? null, at: Date.now() });
    if (voice) speakOver(line, voice, speaker);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, p?.at]);
  return said;
}

/**
 * The screen says who the song coming in is from, as the countdown into it starts (where its voice
 * can: above), and shows it: what to show now, numbered so the same words again show again. `line`:
 * when the DJ last said something about a list (usePlanLine). One song straight after another (Dec 24)
 * has no countdown: it's said over the new one's first moments, that one's sound down under it (`low`).
 */
export function useAnnounce(v: DjView, speaker: Speaker | null, nameOf: (pid: string) => string, zh: boolean, on: boolean, line?: { current: number }, at?: () => number, low?: (on: boolean) => void): { text: string; n: number } | null {
  const said = useRef(new Set<string>());
  const [shown, setShown] = useState<{ text: string; n: number } | null>(null);
  const d = v.deck;
  // the drop lands on the deck the song is on (one still loading: the drop stays where it is)
  const coming = d?.drop && d.up && d.drop.to !== onAir(d) ? d.up : null;
  // (this page opened, or its speaker started, in the middle of a song: too late for it)
  const just = !coming && d?.song && d.now?.id === d.song.id && at && at() - d.song.at < LATE_MS ? d.now : null;
  const up = coming ?? just;
  const into = !!up;
  const id = up?.id ?? "";
  useEffect(() => {
    if (!on || !into || !up || said.current.has(up.id)) return;
    said.current.add(up.id);
    // (a list's first song: the DJ is talking about it already)
    if (up.plan && line && performance.now() - line.current < LINE_MS) return;
    const text = announceText(nameOf(up.by), zh, up);
    setShown((x) => ({ text, n: (x?.n ?? 0) + 1 }));
    const voice = voiceSafe() ? voiceFor(zh) : null;
    if (import.meta.env.DEV) ((window as unknown as { __said?: unknown[] }).__said ??= []).push({ text, voice: voice?.name ?? null, at: Date.now() });
    if (voice) speakOver(text, voice, speaker, coming ? undefined : low);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, into, id]);
  // shown for a few seconds
  useEffect(() => {
    if (!shown) return;
    const t = window.setTimeout(() => setShown(null), SHOWN_MS);
    return () => window.clearTimeout(t);
  }, [shown]);
  return shown;
}

