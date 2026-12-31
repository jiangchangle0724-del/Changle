/**
 * The best part of a song on this phone, for 禁词接歌's hints (Steve on Dec 25: "点一下也可以听一下这首歌高潮的片段"): Apple's
 * half minute, streamed from the second its loudest part starts (data/relayHints.ts). One <audio> for the page, started
 * inside the tap: that's what an iPhone asks for, and it's heard with the phone on silent too.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { RelaySong } from "../../../shared/dj/relay";
import { previewUrl } from "../../../shared/songs";

/** long enough for the line with the word in it, most times (s) */
export const CLIP_S = 12;
let player: HTMLAudioElement | null = null;

/** `key` changes with the songs: whatever plays stops then, and when the page closes. */
export function useClip(key: string) {
  /** which of them plays (`wait`: nothing heard yet), and those that wouldn't */
  const [on, setOn] = useState<{ i: number; wait: boolean } | null>(null);
  const [bad, setBad] = useState<number[]>([]);
  const end = useRef<() => void>(() => {});

  const stop = useCallback(() => {
    end.current();
    end.current = () => {};
    setOn(null);
  }, []);
  useEffect(() => {
    setBad([]);
    return stop;
  }, [key, stop]);
  // (another app or a call in front: it doesn't go on by itself after)
  useEffect(() => {
    const away = () => document.hidden && stop();
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  }, [stop]);

  const play = (x: RelaySong, i: number) => {
    end.current();
    if (!x.p) return;
    const from = x.at ?? 0;
    const a = (player ??= new Audio());
    const no = () => {
      off();
      setOn((o) => (o?.i === i ? null : o));
      setBad((b) => (b.includes(i) ? b : [...b, i]));
    };
    const slow = window.setTimeout(no, 9000);
    const heard = () => {
      window.clearTimeout(slow);
      setOn((o) => (o?.i === i && o.wait ? { i, wait: false } : o));
    };
    // (a browser that doesn't know "#t=" starts at the beginning)
    const ready = () => {
      if (Math.abs(a.currentTime - from) > 1.5) a.currentTime = from;
    };
    const step = () => {
      if (a.currentTime >= from + CLIP_S) stop();
    };
    const off = () => {
      window.clearTimeout(slow);
      a.removeEventListener("playing", heard);
      a.removeEventListener("loadedmetadata", ready);
      a.removeEventListener("timeupdate", step);
      a.removeEventListener("ended", stop);
      a.removeEventListener("error", no);
      a.pause();
    };
    a.addEventListener("playing", heard);
    a.addEventListener("loadedmetadata", ready);
    a.addEventListener("timeupdate", step);
    a.addEventListener("ended", stop);
    a.addEventListener("error", no);
    end.current = off;
    setBad((b) => b.filter((n) => n !== i));
    setOn({ i, wait: true });
    a.src = `${previewUrl(x.p)}#t=${from}`;
    // (stopped before it began: not a song that wouldn't play)
    a.play().catch((e: unknown) => (e as DOMException)?.name !== "AbortError" && no());
  };
  return { on, bad, play, stop };
}
