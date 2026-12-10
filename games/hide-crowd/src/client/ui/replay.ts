// The big screen's replay (精彩回放; Steve, 2026-12-02: "大胆一点"): once a round is over and its last
// blow has landed, the round's best moment plays again in slow motion, before the penalty and the
// results. The big screen keeps the last few seconds of the crowd as they came (every update, twenty a
// second); a called tag (first blood, a double kill and up, a shutdown), a punch a trickster drew, or a
// tag in overtime keeps the seconds round it as the round's clip, if it beats the one kept so far. Played
// back, the frames come at half speed (the arena slows its own animation to match), the camera comes
// down to the blow (cinema.ts), the blow lands again and the call is said again. Phones go straight to
// their results; with reduced motion there is no replay.
import { useEffect, useRef, useState } from "preact/hooks";
import type { TagCall } from "../../engine";
import type { AvatarView, GameView } from "../../room/protocol";
import { reducedNow } from "../prefs";
import { freshEvents } from "../fresh";

/** how much of the crowd a clip keeps before the blow lands, and after */
export const REPLAY_BEFORE_MS = 2_600;
export const REPLAY_AFTER_MS = 1_400;
/** how fast a replay plays, of real time */
export const REPLAY_PACE = 0.5;
/** a beat on the last frame before the replay gives way to the results */
export const REPLAY_HOLD_MS = 700;

/** what makes the best moment: the bigger the call, the better (a punch a trickster drew is a laugh) */
const RANK: Record<TagCall | "fooled", number> = {
  kill: 1,
  first: 2,
  fooled: 2.5,
  double: 3,
  spree: 5,
  triple: 6,
  rampage: 7,
  quadra: 8,
  unstoppable: 8.5,
  penta: 9,
  godlike: 9.5,
  legendary: 10
};
/** ending someone's run (a shutdown) is worth more than its own call */
const SHUTDOWN_RANK = 3;
/** a tag in overtime decides a stage: worth more than its call */
const OVERTIME_RANK = 4;

export interface Frame {
  /** when it came (this screen's clock) */
  at: number;
  avatars: AvatarView[];
}

export interface Clip {
  frames: Frame[];
  /** when the blow landed, on the frames' clock */
  hitAt: number;
  /** where the camera comes down to: between the one who threw it and the one it hit, as it landed */
  focus: { x: number; y: number };
  call: TagCall | null;
  /** whoever made the call, or the trickster who drew the punch */
  who: string | null;
  /** a tag: whom they got */
  whom: string | null;
  fooled: boolean;
  rank: number;
}

interface Pending {
  hitAt: number;
  call: TagCall | null;
  who: string | null;
  whom: string | null;
  fooled: boolean;
  rank: number;
}

/**
 * The round's best moment so far, kept as it plays (the big screen only). `round` starts it over.
 * Returns the clip once the round is over (or null: nothing worth a replay).
 */
export function useHighlight(game: GameView, receivedAt: number, round: number): Clip | null {
  const frames = useRef<Frame[]>([]);
  const pending = useRef<Pending | null>(null);
  const best = useRef<Clip | null>(null);
  const seen = useRef(game.events.length ? game.events[game.events.length - 1].id : 0);
  const [clip, setClip] = useState<Clip | null>(null);

  useEffect(() => {
    frames.current = [];
    pending.current = null;
    best.current = null;
    setClip(null);
  }, [round]);

  // the blows worth keeping, as they come
  const latest = game.events.length ? game.events[game.events.length - 1].id : 0;
  useEffect(() => {
    const fresh = freshEvents(game.events, seen);
    if (!fresh.length) return;
    for (const event of fresh) {
      if (event.t !== "tag" && event.t !== "fooled") continue;
      const rank = (event.t === "fooled" ? RANK.fooled : RANK[event.call ?? "kill"]) + (event.ended ? SHUTDOWN_RANK : 0) + (game.overtime ? OVERTIME_RANK : 0);
      // (the same or better than the best so far: the later one wins a tie, it's fresher)
      const top = Math.max(best.current?.rank ?? 0, pending.current?.rank ?? 0);
      if (rank < top) continue;
      if (pending.current) settle();
      pending.current = { hitAt: receivedAt, call: event.call ?? null, who: event.who ?? null, whom: (event.t === "tag" && event.whom) || null, fooled: event.t === "fooled", rank };
    }
  }, [latest]);

  /** keep the pending blow's seconds as the round's clip */
  const settle = () => {
    const blow = pending.current;
    pending.current = null;
    if (!blow) return;
    const kept = frames.current.filter((frame) => frame.at >= blow.hitAt - REPLAY_BEFORE_MS && frame.at <= blow.hitAt + REPLAY_AFTER_MS);
    if (kept.length < 4) return;
    best.current = { frames: kept, hitAt: blow.hitAt, focus: focusOf(kept, blow.hitAt), call: blow.call, who: blow.who, whom: blow.whom, fooled: blow.fooled, rank: blow.rank };
  };

  // the crowd as it comes; the round over: the clip
  useEffect(() => {
    if (game.phase === "playing") {
      const list = frames.current;
      if (!list.length || list[list.length - 1].avatars !== game.avatars) list.push({ at: receivedAt, avatars: game.avatars });
      while (list.length && list[0].at < receivedAt - REPLAY_BEFORE_MS - REPLAY_AFTER_MS - 1_000) list.shift();
      if (pending.current && receivedAt >= pending.current.hitAt + REPLAY_AFTER_MS) settle();
      return;
    }
    settle();
    setClip(best.current);
  }, [game.avatars, game.phase]);

  return clip;
}

/**
 * Where the blow was: the body knocked down as it landed (stunned now, not just before), and the one
 * that threw it (a fist out, nearest); halfway between them.
 */
export function focusOf(frames: Frame[], hitAt: number): { x: number; y: number } {
  const after = frames.find((frame) => frame.at >= hitAt) ?? frames[frames.length - 1];
  const before = [...frames].reverse().find((frame) => frame.at <= hitAt - 300) ?? frames[0];
  const down = after.avatars.findIndex((avatar, index) => avatar.p === "stunned" && before.avatars[index]?.p !== "stunned");
  if (down < 0) return { x: after.avatars[0]?.x ?? 50, y: after.avatars[0]?.y ?? 29 };
  const hit = after.avatars[down];
  let thrower: AvatarView | undefined;
  let nearest = Infinity;
  for (const frame of frames.filter((item) => item.at >= hitAt - 600 && item.at <= hitAt + 100)) {
    frame.avatars.forEach((avatar, index) => {
      if (index === down || (avatar.p !== "windup" && avatar.p !== "punch")) return;
      const distance = Math.hypot(avatar.x - hit.x, avatar.y - hit.y);
      if (distance < nearest) {
        nearest = distance;
        thrower = avatar;
      }
    });
  }
  return thrower && nearest < 12 ? { x: (thrower.x + hit.x) / 2, y: (thrower.y + hit.y) / 2 } : { x: hit.x, y: hit.y };
}

/** A clip as it plays: the frame to draw now, and whether the blow has landed yet. */
export interface Playing {
  avatars: AvatarView[];
  /** when this frame was handed over (the arena eases toward it) */
  receivedAt: number;
  /** the blow has landed (0 before, 1 after: the arena's hit-stop, kick and confetti, once) */
  hit: number;
  clip: Clip;
}

/**
 * Plays `clip` once `go` (the round over and its last blow landed). Null before and after; `done` once
 * it has played (or at once when there's nothing to play, or with reduced motion).
 */
export function useReplay(clip: Clip | null, go: boolean, round: number, onHit: (clip: Clip) => void): { playing: Playing | null; done: boolean } {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    setPlaying(null);
    setDone(false);
  }, [round]);
  useEffect(() => {
    if (!go) return;
    if (!clip || reducedNow()) {
      setDone(true);
      return;
    }
    const first = clip.frames[0].at;
    const last = clip.frames[clip.frames.length - 1].at;
    const length = (last - first) / REPLAY_PACE;
    const started = Date.now();
    let hit = 0;
    let index = 0;
    const step = () => {
      const elapsed = Date.now() - started;
      if (elapsed >= length + REPLAY_HOLD_MS) {
        setPlaying(null);
        setDone(true);
        return;
      }
      const now = first + Math.min(elapsed, length) * REPLAY_PACE;
      while (index + 1 < clip.frames.length && clip.frames[index + 1].at <= now) index++;
      if (!hit && now >= clip.hitAt) {
        hit = 1;
        onHit(clip);
      }
      // (the frames' speeds slowed to the replay's, so the legs go at its pace)
      const avatars = clip.frames[index].avatars.map((avatar) => ({ ...avatar, vx: avatar.vx * REPLAY_PACE, vy: avatar.vy * REPLAY_PACE }));
      setPlaying({ avatars, receivedAt: Date.now(), hit, clip });
    };
    step();
    const timer = window.setInterval(step, 50);
    return () => window.clearInterval(timer);
  }, [go, clip]);
  return { playing, done };
}
