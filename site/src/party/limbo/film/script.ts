import { WIPE_MS, beatAt, type Beat, type Clip, type Highlight, type Take } from "../replay";

/**
 * 回放视频's script: what the film shows and when, all of it on the beat of the band playing under it.
 * Everybody first, for a bar of music; then the best turns of the game (replay.ts chose them), each one
 * going down and how it went; the champion to finish on. The bar's stripes wipe from one to the next, and
 * the picture changes behind them, on a beat. Only times and numbers here (tests/limbo-film.test.ts);
 * paint.ts and film.ts draw it, sound.ts plays it.
 */

/** Pictures a second. */
export const FPS = 30;

export type Shot = { /** when it begins and ends (seconds into the film) */ at: number; end: number } & (
  | { k: "all" }
  | {
      k: "turn";
      clip: Highlight;
      /** the part of the lean that is shown, from 0 ms */
      path: Beat[];
      /** how long it stands still before it moves (the stripes are still going by), and when it is over: how it went is from there on */
      hold: number;
      how: number;
      /** a pass: when they come up on the other side of the bar (nobody else does: when it's over) */
      through: number;
    }
  | { k: "top" }
);
export type Turn = Extract<Shot, { k: "turn" }>;
export type Script = { bpm: number; /** a beat, in seconds */ beat: number; shots: Shot[]; total: number };

/** How long everybody is there for, how it went, and the champion, more or less (seconds: they end on a beat). Under the bar is in slow motion: it takes the longest. */
const OPEN_S = 1.7;
const HOW_S = { pass: 2.7, fail: 1.7, fall: 2.15 };
const TOP_S = 3.7;
/** Under the bar and out takes about this long, in slow motion (seconds; to the nearest beat: film.ts winds the stage to it). */
const UNDER_S = 1.5;
/** The last of a lean that ended badly goes by slowly (as in the game's own replays). */
const SLOW_MS = 420;
const SLOW = 0.45;
/** The stripes are out of the way this long after a cut (seconds). */
const CLEAR_S = 0.3;

/**
 * What of a lean is worth ten seconds of everybody's time: the way down, a moment there, and the end.
 * Somebody who then held it for seconds is cut short in the middle of holding (they hardly moved: it
 * doesn't show).
 */
export function trim(clip: Clip): Beat[] {
  const { path } = clip;
  const end = path[path.length - 1][0];
  const span = (from: number, to: number): Beat[] => {
    const a = beatAt(path, from);
    const b = beatAt(path, to);
    return [[0, a[1], a[2]], ...path.filter((p) => p[0] > from && p[0] < to).map(([t, l, s]): Beat => [t - from, l, s]), [to - from, b[1], b[2]]];
  };
  // over backwards: it's the end that counts
  if (clip.how === "fall") return span(Math.max(0, end - 1200), end);
  const goal = clip.how === "pass" ? Math.min(clip.angle - 1, clip.top) : clip.top * 0.93;
  const there = path.find((b) => b[1] >= goal)?.[0] ?? end;
  // (there from the start: they were deep already when the tape began)
  if (there < 350) return span(Math.max(0, end - 1000), end);
  return span(Math.max(0, there - 950), Math.min(end, there + 290));
}

/** How long a lean takes in the film (seconds), and where in it (ms) the film is `s` seconds after it began to move. */
const slowed = (path: Beat[], how: Clip["how"]) => (how === "pass" ? 0 : Math.min(SLOW_MS, path[path.length - 1][0] * 0.4));
export function leanS(path: Beat[], how: Clip["how"]) {
  const end = path[path.length - 1][0];
  const slow = slowed(path, how);
  return (end - slow + slow / SLOW) / 1000;
}
export function leanMs(path: Beat[], how: Clip["how"], s: number) {
  const end = path[path.length - 1][0];
  const quick = end - slowed(path, how);
  const ms = Math.max(0, s * 1000);
  return ms <= quick ? ms : Math.min(end, quick + (ms - quick) * SLOW);
}

export function filmScript(clips: Highlight[], bpm: number): Script {
  const beat = 60 / bpm;
  const shots: Shot[] = [];
  let n = 0;
  const next = (beats: number) => {
    const at = n * beat;
    n += beats;
    return { at, end: n * beat };
  };
  shots.push({ k: "all", ...next(Math.round(OPEN_S / beat)) });
  for (const clip of clips) {
    const path = trim(clip);
    const lean = leanS(path, clip.how);
    const down = Math.ceil((CLEAR_S + lean) / beat - 0.05);
    const t = next(down + Math.round(HOW_S[clip.how] / beat));
    const how = t.at + down * beat;
    shots.push({ k: "turn", clip, path, hold: how - t.at - lean, how, through: clip.how === "pass" ? how + Math.round(UNDER_S / beat) * beat : t.end, ...t });
  }
  shots.push({ k: "top", ...next(Math.round(TOP_S / beat)) });
  return { bpm, beat, shots, total: n * beat };
}

export type Now = {
  /** which shot, and how long it has been on (seconds) */
  i: number;
  shot: Shot;
  since: number;
  /** a turn: as a replay has it (replay.ts), and how long how it went has been up (seconds) */
  take: Take | null;
  went: number;
  /** how far the stripes are over the picture (0 to 1; half way they cover it), or null */
  wipe: number | null;
};

const HALF = WIPE_MS / 2000;

/** What is on at `t` seconds. */
export function filmAt(s: Script, t: number): Now {
  let i = s.shots.findIndex((x) => t < x.end);
  if (i < 0) i = s.shots.length - 1;
  const shot = s.shots[i];
  const since = t - shot.at;
  const cut = i > 0 && since < HALF ? shot.at : i + 1 < s.shots.length && shot.end - t < HALF ? shot.end : null;
  const wipe = cut === null ? null : (t - cut + HALF) / (2 * HALF);
  if (shot.k !== "turn") return { i, shot, since, take: null, went: 0, wipe };
  const [, lean, side] = beatAt(shot.path, leanMs(shot.path, shot.clip.how, since - shot.hold));
  const went = t - shot.how;
  return { i, shot, since, take: { clip: shot.clip, stage: went >= 0 ? "how" : "lean", lean, side }, went, wipe };
}
