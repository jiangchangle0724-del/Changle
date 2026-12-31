// Figures written once (figure.ts), turned into what the rest of the game asks of a move by its id: the move
// itself, its steps, what's called for the feet and for the hands alone, how to do it in a line, the counts to
// stand still on. A figure that has another way round is there twice: as it's written, and as `…-r` with its lefts
// and rights changed over. The school exercises (exercise.ts) and the songs' own dances (dances.ts) come through here.
import type { Move } from "./catalog";
import type { Figure } from "./figure";
import { otherWay, real, swapCue, swapped, type Cue } from "./realsteps";
import type { Steps } from "./steps";

/** A figure, and how fast its song goes there (BPM). */
export interface Written {
  id: string;
  f: Figure;
  bpm: number;
}

const cues = (line: string): (Cue | null)[] => line.split(" ").map((c) => (c === "_" ? null : (c as Cue)));

export function spread(list: readonly Written[]) {
  const all = list.flatMap(({ id, f, bpm }) => [{ id, f, bpm, right: false }, ...(f.once ? [] : [{ id: `${id}-r`, f, bpm, right: true }])]);
  const by = <T>(of: (f: Figure, right: boolean) => T): Readonly<Record<string, T>> => Object.fromEntries(all.map(({ id, f, right }) => [id, of(f, right)]));
  const moves: readonly Move[] = all.map(({ id, f, right, bpm }) => {
    const [name_zh, name_en] = right ? swapped(f.name) : f.name;
    return { id, name_zh, name_en, difficulty: "easy", beats: 8, body: f.body ?? "full", seated_ok: f.body === "arms", icon: "", clip: "", template: [0.8, 0.5, 0.8, 0.5, 0.8, 0.5, 0.8, 0.5], native_bpm: bpm };
  });
  return {
    moves,
    steps: by((f, right): Steps => (right ? otherWay : real)(f.cue, [...f.ready], f.lines, f.tip && [...f.tip], f.slip && [...f.slip])),
    /** (not one that's all arms, or all feet) */
    halves: Object.fromEntries(
      Object.entries(by((f, right) => (f.lines.some((l) => l[2]) && f.lines.some((l) => l[3]) ? { feet: cues(right ? swapCue(f.feet) : f.feet), hands: cues(right ? swapCue(f.hands) : f.hands) } : null))).flatMap(([id, h]) => (h ? [[id, h] as const] : [])),
    ),
    how: by((f, right): [string, string] => (right ? swapped(f.how) : [...f.how])),
    held: by((f) => f.held),
  };
}
