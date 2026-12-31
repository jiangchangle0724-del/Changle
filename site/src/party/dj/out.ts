/**
 * 打碟 · DJ Booth: a song YouTube plays only on its own site or in its app (SongReq `out`; Steve on Dec 25: "我希望这个网站
 * 可以放所有的音乐，不需要自己上传的那种"). YouTube shows some videos to signed-in adults alone, and some owners keep theirs off
 * other sites, so the booth's player can't have them. When one's turn comes, the big screen has a button that opens it
 * on YouTube, with whatever account is signed in there (tv/OutScreen.tsx); the DJ is quiet meanwhile (TubePlayer.tsx).
 * Back on this page, the song's over, and the next one goes on.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { DjView } from "../../shared/protocol";

const KEY = "dj-out";
/** back sooner than this: it didn't open, or not the right thing, so the button's there again */
export const OUT_BACK_MS = 10_000;
/** nobody opens it: on to the next after this many seconds */
export const OUT_WAIT_S = 60;
/** the song's end said again while the room still has it on (the line comes back a moment after the page does) */
const AGAIN_MS = 2500;

/** the song opened on YouTube, and when; `was`: by this page before it loaded again (an iPhone drops a page it's away from) */
type Open = { id: string; at: number; was?: true };

function kept(): Open | null {
  try {
    const x = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<Open> | null;
    return x && typeof x.id === "string" && typeof x.at === "number" ? { id: x.id, at: x.at, was: true } : null;
  } catch {
    return null;
  }
}
function keep(x: Open | null) {
  try {
    if (x) sessionStorage.setItem(KEY, JSON.stringify({ id: x.id, at: x.at }));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* private browsing: a page that loads again asks again */
  }
}

/** videos this screen's player was refused that play on YouTube itself: find.ts takes one when no other video of the song comes up */
export const THERES = new Set<string>();
/** videos this screen's player was refused, there or anywhere: not looked at again (find.ts) */
export const REFUSED = new Set<string>();
/** how many in a row, none played since: this many, and it's YouTube that plays nothing here, so the DJ picks no more by itself (autonext.ts) */
export const REFUSALS = { row: 0, most: 4 };

export const watchUrl = (yt: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(yt)}`;

export type Out = {
  /** the song that waits for its tap, or plays on YouTube */
  id: string;
  yt: string;
  /** opened there from this screen */
  gone: boolean;
  /** seconds till the next song comes on if nobody opens it */
  left: number;
  open: () => void;
  next: () => void;
};

/** `on`: this screen plays the night. `done`: the song's over (the room puts the next one on). */
export function useOut(v: DjView, on: boolean, done: (id: string) => void): Out | null {
  const song = on && v.phase !== "wait" && v.phase !== "end" && v.deck?.song?.out && v.deck.song.yt ? v.deck.song : null;
  const id = song?.id ?? null;
  const still = !!v.deck?.still;
  const paused = !!v.deck?.paused;
  const [opened, setOpened] = useState<Open | null>(kept);
  const [over, setOver] = useState<string | null>(null);
  const [left, setLeft] = useState(OUT_WAIT_S);
  const gone = !!id && opened?.id === id;

  // back on this page: it's over there; at once, it never opened
  const back = useCallback((x: Open) => {
    if (Date.now() - x.at >= OUT_BACK_MS) return setOver(x.id);
    keep(null);
    setOpened(null);
  }, []);
  useEffect(() => {
    if (!gone || !opened) return;
    if (opened.was) return back(opened);
    const seen = () => {
      if (document.visibilityState === "visible") back(opened);
    };
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("pageshow", seen);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("pageshow", seen);
    };
  }, [gone, opened, back]);

  // nobody's there to open it: the night goes on without it (not while it's paused, or this page is out of sight)
  useEffect(() => setLeft(OUT_WAIT_S), [id, gone]);
  useEffect(() => {
    if (!id || gone || paused) return;
    const t = window.setInterval(() => document.visibilityState === "visible" && setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(t);
  }, [id, gone, paused]);
  useEffect(() => {
    if (id && !gone && left === 0) setOver(id);
  }, [id, gone, left]);

  // said till the room has the next one on
  const say = useRef(done);
  say.current = done;
  useEffect(() => {
    if (!id || over !== id || still) return;
    say.current(id);
    const t = window.setInterval(() => say.current(id), AGAIN_MS);
    return () => window.clearInterval(t);
  }, [id, over, still]);

  if (!id || !song?.yt) return null;
  return {
    id,
    yt: song.yt,
    gone,
    left,
    open: () => {
      const x = { id, at: Date.now() };
      keep(x);
      setOpened(x);
    },
    next: () => setOver(id),
  };
}
