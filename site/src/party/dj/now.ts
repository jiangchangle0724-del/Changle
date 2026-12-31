/**
 * 打碟 · DJ Booth: what plays now, said the same way on every phone and on the TV (Dec 21): a song
 * whole, one coming on in a moment, or the DJ between songs; its place in the song, for the bar.
 */
import { useEffect, useState, type RefObject } from "react";
import { onAir } from "../../shared/dj/deck";
import type { StyleId } from "../../shared/dj/types";
import type { DjView, ReqView } from "../../shared/protocol";
import { STYLE_NAMES } from "./parts";

export type Now = {
  kind: "wait" | "end" | "song" | "coming" | "dj";
  /** the song on the 歌单 it was (its names, who asked, who for); null when there's none */
  r: ReqView | null;
  title: string;
  artist: string;
  yt: string | null;
  by: string | null;
};

export function nowOf(v: DjView, zh: boolean): Now {
  const d = v.deck;
  if (v.phase === "wait") return { kind: "wait", r: null, title: zh ? "等电视开始" : "Waiting for the TV", artist: "", yt: null, by: null };
  if (v.phase === "end") return { kind: "end", r: null, title: zh ? "今晚到这儿" : "That's the night", artist: "", yt: null, by: null };
  const named = (r: ReqView | null, yt: string | null | undefined) => r?.text ?? (yt ? (zh ? "一首 YouTube 上的歌" : "A song from YouTube") : zh ? "一首手机里的歌" : "A song from a phone");
  if (d.song) {
    const id = d.song.id;
    const r = [...d.heard].reverse().find((x) => x.id === id) ?? null;
    return { kind: "song", r, title: named(r, d.song.yt), artist: r?.artist ?? "", yt: d.song.yt ?? null, by: d.song.by };
  }
  if (d.drop && d.up) return { kind: "coming", r: d.up, title: named(d.up, d.up.yt), artist: d.up.artist ?? "", yt: d.up.yt ?? null, by: d.up.by };
  // the DJ: the host's own song on the decks, or its style (no tempo or key: Dec 21, words anyone knows)
  const own = d.local ? v.onDecks?.[onAir(d)] : null;
  if (own) return { kind: "dj", r: null, title: own.t, artist: own.a, yt: null, by: null };
  const style = (Object.entries(v.mix.weights) as [StyleId, number][]).sort((a, b) => b[1] - a[1])[0]?.[0];
  const name = style ? STYLE_NAMES[style] : null;
  return { kind: "dj", r: d.now, title: zh ? "DJ 现场" : "The DJ, live", artist: name ? (zh ? name.zh : name.en) : "", yt: null, by: null };
}

/** A place in a song as people read it: 3:07. */
export const clockOf = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;

/** How far the song playing whole is, in seconds, and how long it is once known; ticking a few times a second. */
export function usePlace(v: DjView, now: () => number, every = 500): { at: number; len: number | null } | null {
  const song = v.deck.song;
  const [, tick] = useState(0);
  // (the TV waits for a tap before it plays: nothing moves yet, and the clock ran on under a black screen, Dec 26)
  const waits = v.deck.tap && !v.deck.paused;
  const on = !!song && !song.out && !v.deck.paused && !waits;
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => tick((n) => n + 1), every);
    return () => window.clearInterval(id);
  }, [on, every]);
  // (one on YouTube itself, out.ts: it doesn't say)
  if (!song || song.out || waits) return null;
  const at = Math.max(0, ((v.deck.paused || now()) - song.at) / 1000);
  return { at: song.len ? Math.min(at, song.len) : at, len: song.len ?? null };
}

/** The bar's fill, moved by itself between ticks: written on the element, no render. */
export function useBar(el: RefObject<HTMLElement | null>, v: DjView, now: () => number) {
  const song = v.deck.song;
  const held = v.deck.paused;
  const waits = v.deck.tap && !held;
  useEffect(() => {
    const x = el.current;
    if (!x) return;
    if (!song?.len || waits) {
      x.style.transform = "scaleX(0)";
      return;
    }
    const len = song.len * 1000;
    const step = () => {
      x.style.transform = `scaleX(${Math.min(1, Math.max(0, ((held || now()) - song.at) / len)).toFixed(4)})`;
    };
    step();
    if (held) return;
    const id = window.setInterval(step, 500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song?.id, song?.at, song?.len, held, waits]);
}
