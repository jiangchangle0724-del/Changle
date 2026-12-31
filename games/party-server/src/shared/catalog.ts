// What a room can play: the dance library in games/dance (35 moves of 8 beats, 6 routines; its own
// tests check the data), 闪身步·浪子踢球 (here: its steps are 花鼓灯's, drawn by the coach), the 120 BPM
// metronome (A1's timing test) and a short routine for the browser check. The room and both pages import the same data, so they agree on every beat with
// nothing but the routine's id sent.
import movesData from "../../../dance/data/moves.json";
import routinesData from "../../../dance/data/routines.json";
import type { Move, Routine } from "../../../dance/data/types";
import { HUAGU_MOVES, MORE_MOVES, SONG_MOVES } from "./songmoves";

export type { Move, Routine } from "../../../dance/data/types";

export const MOVES = movesData as unknown as readonly Move[];

/**
 * 闪身步·浪子踢球, what everybody's been filming since September 2026, as a dance: 28 eights, to our own drums and
 * suona (client/tunes.ts; the clips' own music is nobody's official video, so there's none to play). The
 * order the clips have them in, 车水 into 闪身 into 踢球, with the steps the same teacher goes on to between.
 */
const FLASH_STEP: Routine = {
  id: "flash-step",
  name_zh: "闪身步·浪子踢球",
  name_en: "Flash Step",
  difficulty: "medium",
  bpm: 126,
  style: "square",
  // (four eights a line, as the tune goes)
  sections: (
    [
      ["hg-cart", 2], ["hg-flash", 2],
      ["hg-kick", 1], ["hg-kick-l", 1], ["hg-flash", 2],
      ["hg-bear", 2], ["hg-sway", 2],
      ["hg-tiger", 1], ["hg-cart", 1], ["hg-flash", 2],
      ["hg-kick", 1], ["hg-kick-l", 1], ["hg-bear", 1], ["hg-sway", 1],
      ["hg-tiger", 1], ["hg-cart", 1], ["hg-flash", 2],
      ["hg-kick", 1], ["hg-kick-l", 1], ["hg-bear", 1], ["hg-tiger", 1],
    ] as const
  ).map(([move, repeat]) => ({ move, repeat })),
  warmup: "march",
  cooldown: "open-arms",
};

/** The practice dances, in the order the host's phone lists them: easy first. */
export const ROUTINES: readonly Routine[] = [...(routinesData as unknown as readonly Routine[]), FLASH_STEP];
/** Every move a practice dance can have (what buildTimeline looks its moves up in). */
export const ROUTINE_MOVES: readonly Move[] = [...MOVES, ...HUAGU_MOVES];

/** A1's click track: two minutes at 120 BPM, no moves. */
export const METRONOME_ID = "metronome-120";

/**
 * Two moves once each (8 seconds of dance), for scripts/song-check.cjs. The room only starts it
 * when the Worker runs with ALLOW_TEST_SETTINGS=1 (local checks), and no page lists it.
 */
export const TEST_ROUTINE: Routine = {
  id: "test-short",
  name_zh: "测试用短舞",
  name_en: "Short test routine",
  difficulty: "easy",
  bpm: 120,
  style: "pop",
  sections: [
    { move: "march", repeat: 1 },
    { move: "side-wave", repeat: 1 },
  ],
  warmup: "shoulder-roll",
  cooldown: "open-arms",
};

// (the songs' own dances' moves too: src/shared/songmoves.ts)
const byId = new Map([...ROUTINE_MOVES, ...SONG_MOVES, ...MORE_MOVES].map((m) => [m.id, m]));
/** Whether it's one of the library's (or a real step beside it), not a song's own. */
export const inLibrary = (id: string): boolean => library.has(id);
const library = new Set([...ROUTINE_MOVES, ...MORE_MOVES].map((m) => m.id));
export const moveById = (id: string): Move | null => byId.get(id) ?? null;

export function routineById(id: string): Routine | null {
  if (id === TEST_ROUTINE.id) return TEST_ROUTINE;
  return ROUTINES.find((r) => r.id === id) ?? null;
}
