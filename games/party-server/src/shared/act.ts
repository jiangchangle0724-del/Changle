// One dance in about a minute, for another of changle.ca's games to borrow: in 国王游戏 the king says
// "2, 3 and 4, dance Gangnam Style together", the stage opens over the court, the coach shows the two
// moves the song is known for, everybody does each once, and then comes the half minute of the song that
// everybody knows. Then the game they were in goes on (/party/act: src/client/act.ts; what calls it:
// site/src/party/king/DanceAct.tsx). There's no room and nobody's scored: one page plays it all, by its
// own clock. Pure, so the tests can walk through every dance.
import { moveById, ROUTINES, routineById, type Move } from "./catalog";
import { partBpm, quick, type Part } from "./lesson";
import { buildShow, msAt, type RunBeat, type ShowBeat } from "./show";
import { songById, songDrift, SONGS } from "./songs";

export interface Cut {
  /** the dance's beat it starts from, and how many it goes on for */
  from: number;
  beats: number;
  /** what's shown first, in this order, as far as the time goes: what makes it that song's dance (moves the teacher has the words for) */
  teach: readonly string[];
}

/**
 * Where each song's best half minute is (its first chorus, mostly), in the beats of its dance (songs.ts):
 * 23 to 39 seconds, from the first beat of a move, to the last of one.
 */
const CUTS: Record<string, Cut> = {
  // 骑马、甩绳、骑马、甩绳、Sexy Lady……: the whole chorus
  "song-gangnam-style": { from: 148, beats: 64, teach: ["horse-ride", "horse-lasso"] },
  // from its very first words: 아파트, 아파트
  "song-apt": { from: 96, beats: 64, teach: ["apt-monkey", "apt-stack"] },
  "song-ai-ni": { from: 88, beats: 56, teach: ["aini-hands", "aini-arc"] },
  // twice round, from where it's sung: to the right, to the right
  "song-cupid-shuffle": { from: 128, beats: 64, teach: ["cupid-right", "cupid-kick"] },
  // the first time through its calls: he says each one as it comes
  "song-cha-cha-slide": { from: 50, beats: 54, teach: ["cha-cha", "cha-hop"] },
  "song-ymca": { from: 80, beats: 72, teach: ["ymca-letters", "ymca-kick"] },
  // whip, nae nae, whip, nae nae, watch me; and into the stanky leg
  "song-watch-me": { from: 32, beats: 80, teach: ["wm-whip", "wm-stanky"] },
  "song-ketchup": { from: 40, beats: 36, teach: ["ketchup-hands", "ketchup-head"] },
  "song-gee": { from: 80, beats: 44, teach: ["gee-sparkle", "gee-shiver"] },
  // 海草海草海草海草, 浪花里舞蹈
  "song-hai-cao-wu": { from: 16, beats: 64, teach: ["hc-seaweed", "hc-waves"] },
  "song-gokuraku-jodo": { from: 88, beats: 56, teach: ["gj-dance", "gj-flower"] },
  "song-dynamite": { from: 80, beats: 48, teach: ["dyn-stars", "dyn-light"] },
  "song-gentleman": { from: 120, beats: 48, teach: ["gm-arrogant", "gm-ball"] },
  "song-levitating": { from: 32, beats: 48, teach: ["lev-moon", "lev-float"] },
  // the first chorus, all of it: once to the right and once to the left
  "song-zui-xuan-min-zu-feng": { from: 104, beats: 64, teach: ["zx-reach", "zx-swallow"] },
  // from the bow it always starts with, and once through all of it
  "song-yi-xiao-jiang-hu": { from: 0, beats: 56, teach: ["kms-swing", "kms-open-up"] },
  // 伸展运动, then 扩胸运动: what every pair of hands from a Chinese school does by itself
  "song-qi-cai-yang-guang": { from: 64, beats: 64, teach: ["gb-stretch-1", "gb-chest-1"] },
  "song-wu-dong-qing-chun": { from: 64, beats: 64, teach: ["wd-stretch-1", "wd-chest-2"] },
  "song-fang-fei-li-xiang": { from: 64, beats: 64, teach: ["ff-stretch-1", "ff-chest-2"] },
  "song-macarena": { from: 32, beats: 48, teach: ["macarena-arms", "macarena-hips"] },
  "song-waka-waka": { from: 208, beats: 64, teach: ["waka-eh", "waka-hips"] },
  // don't believe me, just watch
  "song-uptown-funk": { from: 96, beats: 48, teach: ["uf-walk", "uf-watch"] },
  "song-cant-stop-the-feeling": { from: 80, beats: 56, teach: ["cs-tube", "raise-roof"] },
  "song-gong-xi-fa-cai": { from: 164, beats: 60, teach: ["ny-gongxi", "ny-thumbs"] },
  // 好运来，祝你好运来; 叠个千纸鹤，再系个红飘带
  "song-hao-yun-lai": { from: 0, beats: 56, teach: ["ny-scoop", "ny-crane"] },
  "song-bai-xin-nian": { from: 96, beats: 56, teach: ["ny-gongxi", "ny-circle"] },
  "song-huan-le-zhong-guo-nian": { from: 64, beats: 64, teach: ["ny-drum", "zx-wave-high"] },
  "song-celebration": { from: 16, beats: 56, teach: ["ny-firework", "disco-point"] },
  // (a practice dance, but the clip everybody knows: off, stopped dead, and the ball kicked)
  "flash-step": { from: 16, beats: 64, teach: ["hg-flash", "hg-kick"] },
};

/** Every dance there is to borrow: the songs, then the practice dances, which bring their own tune. */
export const ACTS: readonly string[] = [...SONGS.map((s) => s.id), ...ROUTINES.map((r) => r.id)];

/** How long the teaching may take (two moves are shown whatever it takes). */
const LESSON_MS = 34_000;
/** A practice dance goes from its start, a whole phrase at a time, about this long. */
const TUNE_MS = 33_000;

export function cutOf(id: string): Cut | null {
  const own = CUTS[id];
  if (own) return own;
  const r = routineById(id);
  const show = r && buildShow(id, "dance");
  if (!r || !show) return null;
  const beats = Math.min(show.dance.length, 16 * Math.max(2, Math.round(TUNE_MS / show.beatMs / 16)));
  const n = new Map<string, number>();
  for (const b of show.dance.slice(0, beats)) if (b.move) n.set(b.move.id, (n.get(b.move.id) ?? 0) + 1);
  return { from: 0, beats, teach: [...n.keys()] };
}

/** Beats of the song before the dance starts: the first four to hear it, the last four counted in. */
export const RUN_UP = 8;
export const COUNT_IN = 4;

export interface Act {
  id: string;
  /** the dance's tempo */
  bpm: number;
  beatMs: number;
  /** the teaching, `at` from its first beat */
  lesson: ShowBeat[];
  lessonMs: number;
  /** the run-up and the dance, `at` from the dance's first beat (the run-up's are before 0) */
  dance: ShowBeat[];
  danceMs: number;
  /** the song: which video, where in it the run-up starts and the dance does (ms). null: a practice dance, to its own tune */
  video: { id: string; from: number; dance: number } | null;
}

/** The teaching: each move watched for eight counts, then on "seven, eight" everybody does it with the coach. */
function teach(ids: readonly string[], bpm: number): ShowBeat[] {
  const lay = (moves: readonly Move[]) => {
    const out: ShowBeat[] = [];
    let at = 0;
    moves.forEach((move, k) => {
      const slow: Part = quick(move.id) || partBpm("slow", bpm) > bpm * 0.93 ? "full" : "slow";
      const add = (part: Part, counts: readonly number[], ready: boolean) => {
        const ms = 60000 / partBpm(part, bpm);
        for (const count of counts) {
          out.push({ stage: part === "look" ? "watch" : "follow", move, count, at, ms, score: false, danceBeat: null, part, ...(ready ? { ready: true as const } : {}), n: k + 1, of: moves.length });
          at += ms;
        }
      };
      add("look", [5, 6, 7, 8], true);
      add("look", [1, 2, 3, 4, 5, 6, 7, 8], false);
      add(slow, [7, 8], true);
      add(slow, [1, 2, 3, 4, 5, 6, 7, 8], false);
    });
    return out;
  };
  const moves = ids.flatMap((id) => moveById(id) ?? []);
  let n = Math.min(2, moves.length);
  while (n < moves.length && endOf(lay(moves.slice(0, n + 1))) <= LESSON_MS) n++;
  return lay(moves.slice(0, n));
}
const endOf = (l: readonly ShowBeat[]) => (l.length ? l[l.length - 1]!.at + l[l.length - 1]!.ms : 0);

/** A dance, cut to what another game has time for. null: no such dance. */
export function actOf(id: string): Act | null {
  const cut = cutOf(id);
  const show = cut && buildShow(id, "dance");
  if (!cut || !show) return null;
  const song = songById(id);
  // (a song whose parts go at tempos of their own: its own there)
  const from = msAt(show, cut.from), beatMs = show.dance[cut.from]!.ms, bpm = 60000 / beatMs;
  const lesson = teach(cut.teach, bpm);
  const last = cut.beats - 1;
  const runUp = Array.from({ length: RUN_UP }, (_, k): ShowBeat => {
    const left = RUN_UP - k;
    return { stage: left > COUNT_IN ? "intro" : "countdown", move: null, count: left > COUNT_IN ? k + 1 : left, at: -left * beatMs, ms: beatMs, score: false, danceBeat: null };
  });
  const dance = show.dance.slice(cut.from, cut.from + cut.beats).map((b, k): ShowBeat => {
    // (one gold move, the very last: everybody ends on it)
    const { gold: _, ...rest } = b;
    return { ...rest, at: b.at - from, danceBeat: k, ...(k === last ? { gold: true as const } : {}) };
  });
  const zero = song ? song.firstBeatMs + from + songDrift(song, cut.from) : 0;
  return {
    id,
    bpm,
    beatMs,
    lesson,
    lessonMs: endOf(lesson),
    dance: [...runUp, ...dance],
    danceMs: msAt(show, cut.from + cut.beats) - from,
    // (a song that starts sooner than that is played from its top)
    video: song ? { id: song.videoId, from: Math.max(0, zero - RUN_UP * beatMs), dance: zero } : null,
  };
}

/** Beats at their times: `start` is when the lesson's first beat, or the dance's, is (page clock). */
export const timed = (beats: readonly ShowBeat[], start: number): RunBeat[] => beats.map((b) => ({ ...b, t: start + b.at }));
