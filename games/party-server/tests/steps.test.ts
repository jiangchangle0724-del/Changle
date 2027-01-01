// The real steps (coach/basics.ts, coach/hits.ts) and how they're put in words: each starts with the right
// foot free and gives it back free, so any of them runs into any other; nobody's standing foot slides,
// within a move or from one into the next; the hands are there on count 1; and everything a beginner needs
// is said, for every one of them. Run: npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BASIC_ANIMS } from "../src/client/coach/basics";
import { EXERCISE_ANIMS } from "../src/client/coach/exercise";
import { Flow, type Then } from "../src/client/coach/flow";
import { DANCE_ANIMS } from "../src/client/coach/dances";
import { HIT_ANIMS } from "../src/client/coach/hits";
import { HOLDS } from "../src/client/coach/holds";
import { HUAGU_ANIMS } from "../src/client/coach/huagu";
import { animatedMoves, moveAnim, poseOf, type Doing } from "../src/client/coach/moves";
import { NY_ANIMS } from "../src/client/coach/newyearmoves";
import { PARTY_ANIMS } from "../src/client/coach/partymoves";
import type { Pose } from "../src/client/coach/pose";
import { SONG_ANIMS } from "../src/client/coach/songmoves";
import { ROUTINES, ROUTINE_MOVES, inLibrary, moveById } from "../src/shared/catalog";
import { CUES, REAL_STEPS } from "../src/shared/realsteps";
import { MORE_MOVES, STEP_SHELVES } from "../src/shared/songmoves";
import { SONGS } from "../src/shared/songs";
import { STEPS } from "../src/shared/steps";

const move = (id: string): Doing => ({ kind: "move", id });
const WALKED = [...Object.entries(BASIC_ANIMS), ...Object.entries(HIT_ANIMS)].filter(([, a]) => a.feet);
/** and everything danced as in a video (coach/dances/) */
const DANCED = Object.entries(DANCE_ANIMS).filter(([, a]) => a.feet);
/** hips and claps over feet that stay: the weight is on the right foot at the end, and stays there */
const STAYS = new Set(["sexy-lady", "gs-clap"]);

/** Every change there is in a dance: this move, then that one. */
const changes = (): [string, string][] => {
  const seen = new Set<string>();
  const add = (list: readonly string[]) => list.forEach((b, i) => i > 0 && list[i - 1] !== b && seen.add(`${list[i - 1]}>${b}`));
  for (const r of ROUTINES) add(r.sections.map((s) => s.move));
  for (const s of SONGS) add(s.dance.map(([m]) => m));
  for (const [id] of WALKED) for (const p of [`march>${id}`, `${id}>march`]) if (id !== "march") seen.add(p);
  return [...seen].map((k) => k.split(">") as [string, string]);
};

/** A foot's spot on the stage's floor. */
const spot = (o: Pose, x: number, z: number): [number, number] => {
  const c = Math.cos(o.turn), s = Math.sin(o.turn);
  return [o.rx + x * c + z * s, o.rz - x * s + z * c];
};

describe("the real steps", () => {
  it("start with the right foot free, and give it back free after 8 counts", () => {
    assert.ok(WALKED.length >= 45 && DANCED.length >= 190, `${WALKED.length} and ${DANCED.length} of them`);
    for (const [id, a] of [...WALKED, ...DANCED.filter(([id]) => !STAYS.has(id))]) {
      assert.equal(8 % a.len, 0, `${id}: whole times into 8`);
      const F = a.feet!;
      assert.ok(F.share(7.6) < 0.62, `${id}: on the left foot (or both) just before 1 (${F.share(7.6).toFixed(2)})`);
      assert.equal(F.nextOf(1, 7.6).in <= 0.41, true, `${id}: the right foot goes on 1`);
    }
  });

  it("hands never jump, and the end of a move runs into its start", () => {
    const bad: string[] = [];
    const ids = [...new Set([...animatedMoves(), ...Object.keys(SONG_ANIMS), ...Object.keys(PARTY_ANIMS), ...Object.keys(NY_ANIMS), ...Object.keys(EXERCISE_ANIMS), ...Object.keys(HUAGU_ANIMS)])];
    // (the exercise's first eights lead into one another, from the arms down to the arms up: never danced twice over;
    // nor is a figure that goes on from the one before it, the feet still apart)
    const once = new Set(["gb-ready-1", "gb-ready-2", ...ids.filter((id) => moveAnim(id)?.joins)]);
    for (const id of ids) {
      let was = poseOf(move(id), 0, 0);
      let worst = 0;
      for (let i = 1; i < 8 * 64 + (once.has(id) ? 0 : 1); i++) {
        const o = poseOf(move(id), i / 64, 0);
        for (const k of ["hR", "hL"] as const) worst = Math.max(worst, Math.hypot(...o[k].map((v, j) => v - was[k][j]!)));
        was = o;
      }
      // (metres in a 64th of a beat: a whip or a stamp is the fastest there is)
      if (worst > 0.085) bad.push(`${id}: ${(worst * 100).toFixed(0)} cm`);
    }
    assert.deepEqual(bad, []);
  });

  it("from one into the next: the foot that stands stays where it stands, and the hands are there on 1", () => {
    const slid: string[] = [], late: string[] = [];
    for (const [a, b] of changes()) {
      const f = new Flow();
      let last: { R: [number, number]; L: [number, number]; o: Pose } | null = null;
      let slide = 0;
      for (let k = 0; k <= 12 * 32; k++) {
        const beat = k / 32;
        const then: Then | null = beat < 8 ? { doing: move(b), p: 0, in: 8 - beat } : null;
        const o = f.pose({ doing: move(beat < 8 ? a : b), p: beat % 8, beat, then }, 0, 1);
        const now = { R: spot(o, o.fR.x, o.fR.z), L: spot(o, o.fL.x, o.fL.z), o };
        const F = moveAnim(beat < 8 - 0.62 ? a : b)!.feet;
        if (last && F && beat > 7.3) {
          for (const s of ["R", "L"] as const) {
            const low = Math.max(s === "R" ? o.fR.lift : o.fL.lift, s === "R" ? last.o.fR.lift : last.o.fL.lift) < 0.004;
            const mine = s === "R" ? F.share(beat % 8) : 1 - F.share(beat % 8);
            if (low && mine > 0.6 && F.swing(s === "R" ? 1 : -1, beat % 8).u === null) slide = Math.max(slide, Math.hypot(now[s][0] - last[s][0], now[s][1] - last[s][1]) * 32);
          }
        }
        if (beat === 8) {
          const to = poseOf(move(b), 0, 0);
          const off = Math.max(...(["hR", "hL"] as const).map((h) => Math.hypot(...o[h].map((v, j) => v - to[h][j]!))));
          if (off > 0.05) late.push(`${a} > ${b}: ${(off * 100).toFixed(0)} cm`);
        }
        last = now;
      }
      if (slide > 0.1) slid.push(`${a} > ${b}: ${slide.toFixed(2)} m a beat`);
    }
    assert.deepEqual(slid, []);
    assert.deepEqual(late, []);
  });

  it("each is said in full, in both languages: the feet and the hands apart, what a teacher calls", () => {
    for (const [id, s] of Object.entries(REAL_STEPS)) {
      assert.ok(moveById(id) && moveAnim(id), `${id}: a move there is`);
      assert.ok([1, 2, 4, 8].includes(s.cue!.length), `${id}: ${s.cue!.length} calls`);
      // (null: nothing new on that count; never on the first)
      assert.ok(s.cue![0], id);
      for (const c of s.cue!) assert.ok(c === null || CUES[c], `${id}: ${c}`);
      // (its feet, unless it's for the arms alone)
      assert.equal(s.feet!.length > 0, moveById(id)!.body !== "arms", `${id}: its feet`);
      assert.ok(s.hands!.length > 0 || id === "gm-turn", `${id}: its hands`);
      let next = 1;
      for (const [from, to, zh, en] of s.counts) {
        assert.equal(from, next, `${id}: count ${next} next`);
        assert.ok(to >= from && zh && en, `${id}: ${from}-${to}`);
        next = to + 1;
      }
      assert.equal(next, 9, `${id}: up to 8`);
      for (const [zh, en] of [s.ready, s.tip ?? ["-", "-"], s.slip ?? ["-", "-"]]) assert.ok(zh && en, id);
      assert.equal(STEPS[id], s, `${id}: said once`);
    }
    for (const m of [...ROUTINE_MOVES, ...MORE_MOVES]) assert.ok(REAL_STEPS[m.id], m.id);
  });

  it("are all up on /party/moves, once each", () => {
    const up = STEP_SHELVES.flatMap((s) => s.moves);
    assert.equal(new Set(up).size, up.length);
    for (const id of up) assert.ok(REAL_STEPS[id], id);
    for (const m of [...ROUTINE_MOVES, ...MORE_MOVES]) assert.ok(up.includes(m.id), m.id);
    // and what isn't there belongs to a song
    for (const id of Object.keys(REAL_STEPS)) if (!up.includes(id)) assert.ok(!inLibrary(id) && SONGS.some((s) => s.anthem && s.dance.some(([m]) => m === id)), id);
  });

  it("what the teachers hold is held in moves there are", () => {
    for (const id of Object.keys(HOLDS)) assert.ok(moveAnim(id), id);
  });
});
