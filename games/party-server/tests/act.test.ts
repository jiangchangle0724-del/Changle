// A dance borrowed by another game (src/shared/act.ts, /party/act): every one of them, walked through
// from its first count to its last. Run: npm test
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { manTeaches, sayOn, type Said } from "../src/client/speech";
import { VOICE_TIMES } from "../src/client/voice-times";
import { ACTS, actOf, COUNT_IN, cutOf, RUN_UP, timed } from "../src/shared/act";
import { moveById, ROUTINES } from "../src/shared/catalog";
import { songBeat, songById, SONGS } from "../src/shared/songs";

describe("a dance another game borrows", () => {
  it("every song and every practice dance can be, with a cover of its own", () => {
    assert.equal(ACTS.length, SONGS.length + ROUTINES.length);
    for (const id of ACTS) {
      assert.ok(actOf(id), id);
      assert.ok(existsSync(new URL(`../assets/covers/${id}.webp`, import.meta.url)), `${id}: no cover`);
    }
    assert.equal(actOf("song-nobody-knows"), null);
  });

  it("starts on count 1 of a move and ends with one, inside the song", () => {
    for (const s of SONGS) {
      const c = cutOf(s.id)!;
      assert.ok(c.from >= 0 && c.from + c.beats <= s.beats, s.id);
      assert.equal(songBeat(s, c.from).count, 1, `${s.id} starts mid-move`);
      // (or where a part of the song does: some have half a phrase in them)
      const parts = new Set(s.dance.map(((at) => ([, n]) => (at += n))(0)));
      if (!parts.has(c.from + c.beats)) assert.equal(songBeat(s, c.from + c.beats).count, 1, `${s.id} stops mid-move`);
      const a = actOf(s.id)!;
      assert.ok(a.video!.from >= 0 && a.video!.from < a.video!.dance, s.id);
      // (the run-up fits before it: the song's own first beats are that long)
      assert.ok(a.video!.dance - a.video!.from > COUNT_IN * a.beatMs, `${s.id}: no room to count in`);
    }
  });

  it("takes about a minute: two moves or three taught, then 22 to 40 seconds of dancing", () => {
    for (const id of ACTS) {
      const a = actOf(id)!;
      const s = a.danceMs / 1000;
      assert.ok(s >= 22 && s <= 40, `${id}: ${s.toFixed(1)} s of dancing`);
      const n = a.lesson.at(-1)!.of!;
      assert.ok(n >= 2 && n <= 3, `${id}: ${n} moves taught`);
      assert.ok(a.lessonMs < 40_000, `${id}: ${Math.round(a.lessonMs / 1000)} s of teaching`);
    }
  });

  it("what's taught is danced in it", () => {
    for (const id of ACTS) {
      const a = actOf(id)!;
      const danced = new Set(a.dance.map((b) => b.move?.id));
      for (const m of new Set(a.lesson.map((b) => b.move!.id))) assert.ok(danced.has(m), `${id}: ${m} is taught and never danced`);
      for (const m of cutOf(id)!.teach) assert.ok(moveById(m), `${id}: ${m}`);
    }
  });

  it("beat after beat with no gap, counted in 4, 3, 2, 1, its last one gold", () => {
    for (const id of ACTS) {
      const a = actOf(id)!;
      for (const list of [a.lesson, a.dance]) list.forEach((b, i) => i && assert.ok(Math.abs(list[i - 1]!.at + list[i - 1]!.ms - b.at) < 1e-6, `${id} beat ${i}`));
      assert.equal(a.lesson[0]!.at, 0);
      assert.deepEqual(a.dance.slice(RUN_UP - COUNT_IN, RUN_UP).map((b) => [b.stage, b.count]), [["countdown", 4], ["countdown", 3], ["countdown", 2], ["countdown", 1]]);
      assert.ok(Math.abs(a.dance[RUN_UP]!.at) < 1e-6 && a.dance[RUN_UP]!.count === 1, id);
      assert.deepEqual(a.dance.flatMap((b, i) => (b.gold ? [i] : [])), [a.dance.length - 1], id);
    }
  });

  it("the teacher says each move's name, and never two lines at once", () => {
    for (const id of ACTS) {
      const man = manTeaches(id);
      for (const lang of ["zh", "en"]) {
        const times = VOICE_TIMES[`${lang}-${man ? "m" : "f"}`]!;
        const a = actOf(id)!;
        const run = timed(a.lesson, 0);
        const said: Said[] = run.flatMap((_, i) => sayOn(run, i, times));
        for (const m of new Set(a.lesson.map((b) => b.move!.id))) assert.ok(said.some((x) => x.move === m), `${id} ${lang}: ${m} isn't named`);
        const long = (x: Said) => Math.min(x.most ?? Infinity, 1000 * (x.move ? times.moves[x.move]![x.name ? 0 : 1]! : times.words[x.line!]![1]!));
        said.sort((x, y) => x.t - y.t).forEach((x, i) => i && assert.ok(said[i - 1]!.t + long(said[i - 1]!) <= x.t + 200, `${id} ${lang}: ${JSON.stringify(said[i - 1])} runs into ${JSON.stringify(x)}`));
      }
    }
  });

  it("the songs play from their own videos, the practice dances to their own tunes", () => {
    for (const id of ACTS) assert.equal(!!actOf(id)!.video, !!songById(id), id);
  });
});
