import { describe, expect, it } from 'vitest';
import movesData from './moves.json';
import routinesData from './routines.json';
import {
  librarySchema, moveSchema, movesSchema, routineSchema, routinesSchema,
  type Difficulty, type Routine,
} from './schema';

const freshLibrary = () => librarySchema.parse({ moves: movesData, routines: routinesData });
const seconds = (routine: Routine) => routine.sections.reduce((sum, section) => sum + section.repeat * 8, 0) * 60 / routine.bpm;

function routineAtBpm(difficulty: Difficulty, bpm: number): Routine {
  return {
    ...freshLibrary().routines[0]!, difficulty, bpm,
    sections: Array.from({ length: Math.round(bpm / 4) }, () => ({ move: 'hand-jive-1', repeat: 1 })),
  };
}

describe('shipped dance library', () => {
  it('parses both JSON files with all cross-file checks', () => {
    expect(() => freshLibrary()).not.toThrow();
  });

  it('contains 35 unique moves split into 11 easy, 10 medium and 14 hard; those for the arms alone can be sat through', () => {
    const { moves } = freshLibrary();
    expect(moves).toHaveLength(35);
    expect(new Set(moves.map(move => move.id)).size).toBe(35);
    expect(['easy', 'medium', 'hard'].map(difficulty => moves.filter(move => move.difficulty === difficulty).length)).toEqual([11, 10, 14]);
    expect(moves.every(move => move.seated_ok === (move.body === 'arms'))).toBe(true);
  });

  it('includes familiar Plaza dance and Kemusan moves by their Chinese names', () => {
    const names = movesData.map(move => move.name_zh);
    for (const name of ['手绢花', '十字步', '扭秧歌', '八步摇', '科目三摇花手']) {
      expect(names).toContain(name);
    }
  });

  it('ships one square and one pop routine at each difficulty', () => {
    const { routines } = freshLibrary();
    expect(routines).toHaveLength(6);
    expect(new Set(routines.map(routine => routine.id)).size).toBe(6);
    for (const difficulty of ['easy', 'medium', 'hard']) {
      expect(routines.filter(routine => routine.difficulty === difficulty).map(routine => routine.style).sort()).toEqual(['pop', 'square']);
    }
  });

  it.each(routinesData.map(routine => [routine.id, routine] as const))('%s lasts about two minutes and follows the learning pattern', (_id, data) => {
    const routine = routineSchema.parse(data);
    expect(seconds(routine)).toBeGreaterThanOrEqual(110);
    expect(seconds(routine)).toBeLessThanOrEqual(130);
    // few enough to learn, and each comes round at least three times
    const eights = new Map<string, number>();
    for (const section of routine.sections) eights.set(section.move, (eights.get(section.move) ?? 0) + section.repeat);
    expect(eights.size).toBe({ easy: 4, medium: 6, hard: 8 }[routine.difficulty]);
    expect(Math.min(...eights.values())).toBeGreaterThanOrEqual(3);
    // danced in phrases: 4 or 8 eights to one, and the first time round slower to change
    expect(routine.sections.every(section => section.repeat <= 2)).toBe(true);
  });

  it('uses every move and selects gentle seated moves for warmup/cooldown', () => {
    const { moves, routines } = freshLibrary();
    const used = new Set(routines.flatMap(routine => [
      ...routine.sections.map(section => section.move), routine.warmup, routine.cooldown,
    ]));
    expect(moves.every(move => used.has(move.id))).toBe(true);
    for (const routine of routines) {
      for (const id of [routine.warmup, routine.cooldown]) {
        expect(moves.find(move => move.id === id)).toMatchObject({ difficulty: 'easy', seated_ok: true });
      }
    }
  });

  it('uses shoulder rolls only for warmup and gives pop-easy an active seated replacement', () => {
    const { moves, routines } = freshLibrary();
    const popEasy = routines.find(routine => routine.id === 'pop-easy')!;
    expect(popEasy.warmup).toBe('shoulder-roll');
    expect(popEasy.sections[0]!.move).toBe('hand-jive-1');
    expect(popEasy.sections.every(section => moves.find(move => move.id === section.move)?.seated_ok)).toBe(true);
    for (const routine of routines) {
      expect(routine.sections.some(section => section.move === 'shoulder-roll')).toBe(false);
      expect(routine.cooldown).not.toBe('shoulder-roll');
    }
  });
});

describe('move validation rejects malformed assets and motion templates', () => {
  it.each([
    ['id', 'Shoulder-roll'], ['id', 'shoulder_roll'], ['id', '-roll'], ['id', 'shoulder--roll'],
    ['name_zh', ' '], ['name_en', ''], ['difficulty', 'expert'], ['beats', 4],
    ['body', 'legs'], ['seated_ok', 'true'], ['seated_ok', false],
    ['icon', 'other.png'], ['icon', '../shoulder-roll.png'], ['clip', 'other.glb'], ['clip', 'shoulder-roll.GLB'],
    ['template', Array(7).fill(0)], ['template', Array(9).fill(0)],
    ['template', [-0.1, 0, 0, 0, 0, 0, 0, 0]], ['template', [1.1, 0, 0, 0, 0, 0, 0, 0]],
    ['template', [NaN, 0, 0, 0, 0, 0, 0, 0]], ['template', [Infinity, 0, 0, 0, 0, 0, 0, 0]],
    ['native_bpm', 0], ['native_bpm', -1], ['native_bpm', Infinity], ['native_bpm', NaN],
  ])('rejects invalid %s = %j', (field, value) => {
    expect(moveSchema.safeParse({ ...movesData[0], [field as string]: value }).success).toBe(false);
  });

  it('accepts normalized energy endpoints 0 and 1', () => {
    expect(moveSchema.safeParse({ ...movesData[0], template: [0, 1, 0, 1, 0, 1, 0, 1] }).success).toBe(true);
  });

  it('rejects missing and unknown fields', () => {
    expect(moveSchema.safeParse({ id: 'shoulder-roll' }).success).toBe(false);
    expect(moveSchema.safeParse({ ...movesData[0], extra: true }).success).toBe(false);
  });

  it('rejects duplicate move ids even when asset filenames match', () => {
    const { moves } = freshLibrary();
    moves[1] = { ...moves[0]! };
    const result = movesSchema.safeParse(moves);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues).toEqual(expect.arrayContaining([expect.objectContaining({ path: [1, 'id'] })]));
  });

  it('rejects missing moves and incorrect difficulty counts', () => {
    const { moves } = freshLibrary();
    expect(movesSchema.safeParse(moves.slice(1)).success).toBe(false);
    moves[0]!.difficulty = 'medium';
    expect(movesSchema.safeParse(moves).success).toBe(false);
  });
});

describe('routine validation', () => {
  it.each([
    ['easy', 90, 100], ['medium', 110, 120], ['hard', 125, 135],
  ] as const)('enforces inclusive BPM limits for %s', (difficulty, min, max) => {
    for (const bpm of [min, max]) expect(routineSchema.safeParse(routineAtBpm(difficulty, bpm)).success).toBe(true);
    for (const bpm of [min - 1, max + 1]) expect(routineSchema.safeParse(routineAtBpm(difficulty, bpm)).success).toBe(false);
  });

  it.each([[21, false], [22, true], [26, true], [27, false]] as const)('checks duration at %i eight-beat groups / 96 BPM', (groups, valid) => {
    const routine = routineAtBpm('easy', 96);
    routine.sections = Array.from({ length: groups }, () => ({ move: 'hand-jive-1', repeat: 1 }));
    expect(routineSchema.safeParse(routine).success).toBe(valid);
  });

  it.each([0, 5, 1.5, -1])('rejects repeat %s', repeat => {
    const routine = freshLibrary().routines[0]!;
    routine.sections[0]!.repeat = repeat;
    expect(routineSchema.safeParse(routine).success).toBe(false);
  });

  it.each([1, 4])('accepts repeat boundary %s when duration remains valid', repeat => {
    const routine = routineAtBpm('easy', 96);
    routine.sections = Array.from({ length: 24 / repeat }, () => ({ move: 'hand-jive-1', repeat }));
    expect(routineSchema.safeParse(routine).success).toBe(true);
  });

  it.each([
    ['id', 'Bad_id'], ['name_zh', ''], ['name_en', ' '], ['difficulty', 'expert'],
    ['style', 'jazz'], ['bpm', 0], ['bpm', Infinity], ['bpm', NaN],
    ['sections', []], ['warmup', 'Bad_id'], ['cooldown', ''],
  ])('rejects malformed %s', (field, value) => {
    expect(routineSchema.safeParse({ ...routinesData[0], [field as string]: value }).success).toBe(false);
  });

  it('rejects missing routines, duplicate routine ids and missing style/difficulty combinations', () => {
    const { routines } = freshLibrary();
    expect(routinesSchema.safeParse(routines.slice(1)).success).toBe(false);
    routines[1]!.id = routines[0]!.id;
    expect(routinesSchema.safeParse(routines).success).toBe(false);
    routines[1]!.id = 'another-easy-routine';
    routines[1]!.style = 'square';
    expect(routinesSchema.safeParse(routines).success).toBe(false);
  });
});

describe('cross-file reference validation', () => {
  const referenceCases = ['section', 'warmup', 'cooldown'] as const;
  function setReference(routine: Routine, field: typeof referenceCases[number], id: string) {
    if (field === 'section') routine.sections[0]!.move = id;
    else routine[field] = id;
  }

  it.each(referenceCases)('rejects unknown %s references and reports their path', field => {
    const library = freshLibrary();
    setReference(library.routines[0]!, field, 'missing-move');
    const result = librarySchema.safeParse(library);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(expect.objectContaining({
        path: ['routines', 0, ...(field === 'section' ? ['sections', 0, 'move'] : [field])],
        message: 'Unknown move: missing-move',
      }));
    }
  });

  it.each(referenceCases)('rejects harder moves in easy and medium %s references', field => {
    for (const [index, id] of [[0, 'grapevine'], [2, 'kemusan-hand-twirl']] as const) {
      const library = freshLibrary();
      setReference(library.routines[index]!, field, id);
      expect(librarySchema.safeParse(library).success).toBe(false);
    }
  });

  it.each(referenceCases)('rejects moves with steps in the chair dance %s references', field => {
    const library = freshLibrary();
    const chair = library.routines.find(routine => routine.id === 'pop-easy')!;
    setReference(chair, field, 'side-step-touch');
    expect(librarySchema.safeParse(library).success).toBe(false);
  });

  it('accepts same-level and lower-level scored section references', () => {
    const library = freshLibrary();
    setReference(library.routines[0]!, 'section', 'hand-jive-1');
    setReference(library.routines[2]!, 'section', 'side-step-touch');
    setReference(library.routines[4]!, 'section', 'kemusan-hand-twirl');
    expect(librarySchema.safeParse(library).success).toBe(true);
  });

  it.each(['warmup', 'cooldown'] as const)('rejects non-easy %s even within the routine difficulty and with seated support', field => {
    for (const [index, id] of [[2, 'grapevine'], [4, 'grapevine'], [4, 'kemusan-hand-twirl']] as const) {
      const library = freshLibrary();
      library.moves.find(move => move.id === id)!.seated_ok = true;
      setReference(library.routines[index]!, field, id);
      const result = librarySchema.safeParse(library);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues).toContainEqual(expect.objectContaining({
          path: ['routines', index, field],
          message: 'Warmup and cooldown require easy seated moves',
        }));
      }
    }
  });

  it.each(['warmup', 'cooldown'] as const)('rejects non-seated %s at every routine difficulty', field => {
    for (const index of [0, 2, 4]) {
      const library = freshLibrary();
      const move = library.moves.find(move => move.id === library.routines[index]![field])!;
      move.seated_ok = false;
      expect(librarySchema.safeParse(library).success).toBe(false);
    }
  });

  it.each(['warmup', 'cooldown'] as const)('accepts easy seated %s with updated recording BPMs at every routine difficulty', field => {
    const library = freshLibrary();
    library.moves.find(move => move.id === 'shoulder-roll')!.native_bpm = 84.5;
    library.moves.find(move => move.id === 'open-arms')!.native_bpm = 92;
    for (const routine of library.routines) {
      expect(library.moves.find(move => move.id === routine[field])).toMatchObject({ difficulty: 'easy', seated_ok: true });
    }
    expect(librarySchema.safeParse(library).success).toBe(true);
  });
});
