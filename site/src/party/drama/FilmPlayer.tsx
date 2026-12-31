import { useEffect, useRef } from "react";
import { oops } from "../../lib/oops";
import { loadYt, tapFirst, type YtPlayer } from "../dj/tube";

/**
 * 看原片: one clip in its own site's player (never downloaded). A chunk of its own (film.tsx): nobody else needs
 * YouTube's API.
 *
 * YouTube's player does as it's told: paused, louder, ten seconds back, over. Bilibili's takes no orders from another
 * page, so pausing one takes it away, and it comes back where it was (or ten seconds from there: moved on or back, it
 * starts again at the new place); how loud it is stays between it and the television.
 *
 * Everybody else counts from where the scene starts. Only here is it known how far into the upload that is (`start`).
 */
export type FilmSay = "on" | "tap" | "over" | "bad";
type Props = {
  id: string;
  /** where in the upload the scene starts, seconds */
  start?: number;
  /** how long it runs from there, seconds (Bilibili's player never says when it's over) */
  secs?: number;
  /** how far into the scene it is now, seconds */
  at: () => number;
  paused?: boolean;
  /** of 100 */
  vol?: number;
  /** moved on or back so many times: at each, it goes to `at` */
  hops?: number;
  /** on the big screen: no buttons on it, the phones have them */
  bare?: boolean;
  /** the scene is over here, seconds: the upload goes on, or 不 NG 挑战 has settled on less of it (none: with the upload) */
  to?: number | null;
  /** how far in it is, for whoever wants to ask it */
  clock?: { current: (() => number) | null };
  /** it isn't where the table thinks it is (an advert first, a slow line): where it really is, seconds */
  onAt?: (secs: number) => void;
  say: (what: FilmSay) => void;
};
/** How far out it can be before it says so, seconds; and never oftener than this, ms. */
const ADRIFT = 2.5;
const ADRIFT_MS = 4000;
/** Further on than this since the last look, seconds: somebody has moved it on by hand, and wants to see what's there. */
const LEAP = 3;

/** Removed or private, or not allowed outside YouTube: it'll never play here. */
const FOR_GOOD = new Set([2, 100, 101, 150, 153]);
const ENDED = 0;
const PLAYING = 1;
/** Not a picture in this long: something's in its way. */
const STUCK_MS = 14_000;

const isBili = (id: string) => /^BV\w{10}$/.test(id);

export default function FilmPlayer(p: Props) {
  return isBili(p.id) ? <Bili key={p.id} {...p} /> : <Tube key={p.id} {...p} />;
}

function Tube({ id, start = 0, at, paused = false, vol = 100, hops = 0, bare = false, to = null, clock, onAt, say }: Props) {
  const slot = useRef<HTMLDivElement>(null);
  const player = useRef<YtPlayer | null>(null);
  const live = useRef({ say, paused, vol, at, to, onAt });
  live.current = { say, paused, vol, at, to, onAt };
  // (when it last said where it is, or was sent somewhere: it needs a moment to get there)
  const told = useRef(0);
  useEffect(() => {
    const el = document.createElement("div");
    slot.current?.append(el);
    let gone = false;
    let seen = false;
    let muted = false;
    let again = false;
    const timers: number[] = [];
    const tell = (x: FilmSay) => !gone && live.current.say(x);
    // the browser wants a tap before it plays with sound: the picture goes on without, till somebody touches this page
    const blocked = () => {
      const p = player.current;
      if (gone || muted || !p) return;
      tell("tap");
      if (!bare) return;
      muted = true;
      p.mute();
      p.playVideo();
    };
    const touched = () => {
      const p = player.current;
      if (!p || (seen && !muted)) return;
      muted = false;
      p.unMute();
      p.setVolume(live.current.vol);
      if (!live.current.paused) p.playVideo();
      if (seen) tell("on");
    };
    window.addEventListener("pointerdown", touched);
    window.addEventListener("keydown", touched);
    const secs = () => {
      try {
        return Math.max(0, (player.current?.getCurrentTime?.() ?? 0) - start);
      } catch {
        return 0;
      }
    };
    let last = 0;
    if (clock) clock.current = secs;
    const watch = window.setInterval(() => {
      const x = live.current;
      if (gone || !seen || x.paused) return;
      const now = secs();
      const before = last;
      last = now;
      // (a phone has YouTube's own bar: whoever drags it past the end can see the rest)
      if (x.to && now >= x.to && (bare || (before < x.to && now - before < LEAP))) return tell("over");
      if (x.onAt && now > 0 && Math.abs(now - x.at()) > ADRIFT && performance.now() - told.current > ADRIFT_MS) {
        told.current = performance.now();
        x.onAt(now);
      }
    }, 250);
    loadYt().then(
      (YT) => {
        if (gone) return;
        const from = Math.floor(start + at());
        player.current = new YT.Player(el, {
          host: "https://www.youtube-nocookie.com",
          videoId: id,
          width: "100%",
          height: "100%",
          playerVars: { autoplay: live.current.paused ? 0 : 1, playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, ...(bare ? { controls: 0, disablekb: 1, fs: 0 } : {}), ...(from > 2 ? { start: from } : {}) },
          events: {
            onReady: ({ target }) => {
              if (gone) return;
              player.current = target;
              target.setVolume(live.current.vol);
              if (!live.current.paused) target.playVideo();
              // (Safari, and every browser on an iPhone: the first one starts from a tap on the video itself)
              if (!bare && tapFirst()) return;
              timers.push(window.setTimeout(() => !seen && !live.current.paused && blocked(), 5000));
            },
            onStateChange: ({ data }) => {
              if (data === PLAYING) {
                seen = true;
                if (!muted) tell("on");
              } else if (data === ENDED) tell("over");
            },
            onError: ({ data }) => {
              // (taken down, or not to be shown here any more: the back office hears which, to put another in dramaClips.ts)
              if (FOR_GOOD.has(data)) oops("error", new Error(`drama: the original ${id} won't play (${data})`));
              if (FOR_GOOD.has(data) || again) return tell("bad");
              // (a hiccup in the player: once more)
              again = true;
              timers.push(window.setTimeout(() => !gone && player.current?.loadVideoById({ videoId: id, startSeconds: Math.floor(start + live.current.at()) }), 1500));
            },
            onAutoplayBlocked: blocked,
          },
        });
        if (bare || !tapFirst()) timers.push(window.setTimeout(() => !seen && !muted && !live.current.paused && tell("bad"), STUCK_MS));
      },
      () => tell("bad"),
    );
    return () => {
      gone = true;
      window.clearInterval(watch);
      if (clock) clock.current = null;
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("pointerdown", touched);
      window.removeEventListener("keydown", touched);
      try {
        player.current?.destroy();
      } catch {
        /* already gone */
      }
      player.current = null;
      el.remove();
    };
    // one player a clip
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // (calls to a player that isn't there yet are lost: it reads both as it comes up)
  useEffect(() => {
    const p = player.current;
    try {
      if (paused) p?.pauseVideo?.();
      else p?.playVideo?.();
    } catch {
      /* not up yet */
    }
  }, [paused]);
  const been = useRef(hops);
  useEffect(() => {
    if (been.current === hops) return;
    been.current = hops;
    told.current = performance.now();
    try {
      player.current?.seekTo?.(start + live.current.at(), true);
    } catch {
      /* not up yet: it starts from there */
    }
  }, [hops]);
  useEffect(() => {
    try {
      player.current?.setVolume?.(vol);
    } catch {
      /* not up yet */
    }
  }, [vol]);
  return <div className="dm-film-slot" ref={slot} />;
}

function Bili({ id, start = 0, secs, at, paused = false, hops = 0, to = null, clock, say }: Props) {
  const live = useRef(say);
  live.current = say;
  const from = Math.max(0, Math.floor(at()));
  // (where it comes back to is fixed as it comes back: a new address would start it again)
  const back = useRef(from);
  const was = useRef({ paused, hops });
  if (was.current.paused !== paused || was.current.hops !== hops) {
    was.current = { paused, hops };
    back.current = from;
  }
  // (it never says how far in it is: since it came up, less the second or two it takes to begin)
  const up = useRef(performance.now());
  useEffect(() => {
    up.current = performance.now();
    if (clock) clock.current = () => back.current + Math.max(0, (performance.now() - up.current) / 1000 - 1.5);
    if (paused) return;
    const id = window.setTimeout(() => live.current("on"), 1500);
    const end = to ?? (secs ? secs + 3.5 : 0);
    const over = end ? window.setTimeout(() => live.current("over"), Math.max(4, end - back.current + 1.5) * 1000) : 0;
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(over);
      if (clock) clock.current = null;
    };
  }, [paused, hops, secs, to]); // eslint-disable-line react-hooks/exhaustive-deps
  if (paused) return <div className="dm-film-slot" />;
  return (
    <div className="dm-film-slot">
      <iframe
        src={`https://player.bilibili.com/player.html?isOutside=true&bvid=${id}&p=1&autoplay=1&danmaku=0&high_quality=1&t=${start + back.current}`}
        title="Bilibili"
        allow="autoplay; fullscreen; encrypted-media"
        allowFullScreen
      />
    </div>
  );
}
