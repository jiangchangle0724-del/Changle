/**
 * 打碟 · DJ Booth on a phone: 说歌名 (Dec 21), a song said instead of typed, where the browser can listen
 * (Safari and Chrome; not in WeChat: no button there). The browser's own speech recognition: it asks
 * for the microphone itself, and only the words it heard come here.
 */
import { useEffect, useRef, useState } from "react";
import { haptic } from "../../../lib/sfx";

type Heard = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Ear = { lang: string; interimResults: boolean; maxAlternatives: number; onresult: ((e: Heard) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start(): void; stop(): void; abort(): void };
const earOf = (): (new () => Ear) | null => {
  if (typeof window === "undefined" || /MicroMessenger/i.test(navigator.userAgent)) return null;
  const w = window as unknown as { SpeechRecognition?: new () => Ear; webkitSpeechRecognition?: new () => Ear };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** What was said, less how people ask for it: 我想听…, 来一首…, "play …" (a song that starts so, 听妈妈的话, stays whole). */
export function saidSong(words: string): string {
  return words
    .trim()
    .replace(/[。.!！?？,，]+$/g, "")
    .replace(/^(?:请|帮我|给我|麻烦)?(?:我想|我要|想|要)?(?:听|放|点|唱|播放|来)(?:一下|一首|首)\s*/u, "")
    .replace(/^(?:请|帮我|给我|麻烦)?(?:我想|我要)(?:听|放|点|唱|播放)\s*/u, "")
    .replace(/^(?:请|帮我|给我)(?:放|点|唱|播放)\s*/u, "")
    .replace(/^(?:please\s+)?(?:play|put on|can you play|i want to hear)\s+/i, "")
    .trim();
}

export function useSpeech(zh: boolean, done: (words: string) => void) {
  const [can] = useState(() => earOf() !== null);
  const [on, setOn] = useState(false);
  const [heard, setHeard] = useState("");
  const ear = useRef<Ear | null>(null);
  const last = useRef("");
  const tell = useRef(done);
  tell.current = done;
  useEffect(() => () => ear.current?.abort(), []);
  const toggle = () => {
    if (on) {
      ear.current?.stop();
      return;
    }
    const E = earOf();
    if (!E) return;
    haptic(12);
    const e = new E();
    ear.current = e;
    e.lang = zh ? "zh-CN" : "en-US";
    e.interimResults = true;
    e.maxAlternatives = 1;
    last.current = "";
    setHeard("");
    e.onresult = (r) => {
      last.current = Array.from({ length: r.results.length }, (_, i) => r.results[i][0]?.transcript ?? "").join("");
      setHeard(last.current);
    };
    e.onend = () => {
      setOn(false);
      ear.current = null;
      const song = saidSong(last.current);
      if (song) tell.current(song);
    };
    e.onerror = () => {};
    try {
      e.start();
      setOn(true);
    } catch {
      setOn(false);
    }
  };
  return { can, on, heard, toggle };
}
