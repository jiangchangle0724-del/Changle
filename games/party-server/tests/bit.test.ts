// A song's short turn for another of changle.ca's games (src/shared/bits.ts, /party/bit): every song that has one
// is short enough for a dare, teaches two moves its part is made of, and plays its video from that part on; the
// room that lives in the page (client/bitroom.ts: server/session.ts with nobody on the line) goes from the lesson to
// the dance to its end by itself, and skips the lesson when asked. Run: npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Session, type From } from "../src/server/session";
import { BIT_SONGS, bitOf } from "../src/shared/bits";
import { moveById } from "../src/shared/catalog";
import { lookFor } from "../src/client/bitlook";
import { LOOKS } from "../src/shared/looks";
import type { ServerMsg } from "../src/shared/protocol";
import { buildShow } from "../src/shared/show";
import { SONGS, songById } from "../src/shared/songs";
import { themeOf } from "../src/shared/themes";

describe("the short turns", () => {
  for (const id of BIT_SONGS)
    it(`${id}: two moves, then its best part, in a minute and a half at most`, () => {
      const bit = bitOf(id)!;
      const song = songById(id)!;
      const show = buildShow(id, "bit")!;
      const full = buildShow(id, "dance")!;
      assert.equal(bit.teach.length, 2);
      const danced = show.dance.map((b) => b.move?.id);
      for (const m of bit.teach) {
        assert.ok(moveById(m), `${m} is a move`);
        assert.ok(danced.includes(m), `${m} is taught, so it is danced`);
      }
      assert.ok(bit.from + bit.beats <= full.dance.length, "its part is in the song");
      // the same beats as in the whole dance, and the first of them is the first count of a move
      assert.deepEqual(danced, full.dance.slice(bit.from, bit.from + bit.beats).map((b) => b.move?.id));
      assert.equal(show.dance[0]!.count, 1);
      // before it: each move watched, and danced once more slowly (or at speed, when the song is slow)
      const taught = [...new Set(show.lead.map((b) => b.move?.id).filter(Boolean))];
      assert.deepEqual(taught.slice(0, 2), [...bit.teach]);
      const all = (show.leadMs + show.introMs + show.danceMs) / 1000;
      assert.ok(all > 45 && all < 92, `${all.toFixed(0)}s in all`);
      assert.ok(show.danceMs > 18_000, "enough of the song to dance to");
      // its video starts the count before that part, and the part is over before the whole dance (and so the video) is
      assert.ok(show.videoFrom >= 0, "from somewhere in its video");
      assert.ok(show.videoFrom + show.introMs + show.danceMs <= song.firstBeatMs + full.danceMs + 1, "and over before the song is");
    });
  it("a song without one, or no song, has none", () => {
    const without = SONGS.find((s) => !bitOf(s.id))!;
    assert.equal(buildShow(without.id, "bit"), null);
    assert.equal(bitOf("toString"), null);
    assert.equal(bitOf(""), null);
  });
});

describe("its room, in the page", () => {
  const SPEAKER: From = { role: "speaker", playerId: null };
  const one: From = { role: "player", playerId: "bit-dancer-0" };
  /** The room as the page keeps it, at a clock that is moved by hand. */
  function room() {
    let now = 1_000_000;
    const s = new Session(Session.create("BITS", now, now), () => now);
    s.connect(SPEAKER);
    s.connect(one, "小雨", { look: 0, lang: "zh" });
    s.handle(one, { t: "how", how: "hand" });
    s.flush();
    const heard: ServerMsg[] = [];
    const deliver = () => {
      for (const o of s.flush().out) if ("msg" in o && (o.to === "all" || o.to === "speaker")) heard.push(o.msg);
    };
    return {
      s,
      heard,
      act: (action: Parameters<typeof s.handle>[1] extends infer M ? (M extends { t: "act"; action: infer A } ? A : never) : never) => (s.handle(one, { t: "act", action }), deliver()),
      say: (m: Parameters<typeof s.handle>[1]) => (s.handle(SPEAKER, m), deliver()),
      /** on to the next thing the room does by itself */
      wake() {
        const at = s.nextWake();
        if (at === null) return false;
        now = Math.max(now + 1, at);
        s.tick();
        deliver();
        return true;
      },
      later: (ms: number) => (now += ms),
      get now() {
        return now;
      },
    };
  }

  it("teaches, dances and ends with nobody pressing anything", () => {
    const r = room();
    r.act({ type: "START_LEARNING", routineId: "song-gangnam-style", mode: "bit" });
    assert.equal(r.s.d.state.phase, "learning");
    r.later(400);
    r.say({ t: "songReady" });
    const phases = [r.s.d.state.phase];
    for (let i = 0; i < 40 && r.wake(); i++) if (phases.at(-1) !== r.s.d.state.phase) phases.push(r.s.d.state.phase);
    assert.deepEqual(phases.slice(0, 3), ["learning", "dancing", "results"], phases.join(" > "));
  });

  it("goes straight to the dance when they know the moves", () => {
    const r = room();
    r.act({ type: "START_LEARNING", routineId: "song-macarena", mode: "bit" });
    r.say({ t: "songReady" });
    r.later(3000);
    // (what its skip presses: tv/bit.ts PartyBit.skip)
    r.act({ type: "START_DANCING" });
    assert.equal(r.s.d.state.phase, "dancing");
  });

  it("only a song that has one can be asked for", () => {
    const r = room();
    const without = SONGS.find((s) => !bitOf(s.id))!;
    r.act({ type: "START_LEARNING", routineId: without.id, mode: "bit" });
    assert.notEqual(r.s.d.state.phase, "learning");
  });
});

describe("the table's people on its stage", () => {
  it("each gets the 团子 nearest to their colour at the table", () => {
    LOOKS.forEach((l, i) => assert.equal(LOOKS[lookFor(l.color)]!.color, l.color, `${i}`));
    assert.equal(lookFor("not a colour"), lookFor(LOOKS[0]!.color));
    assert.equal(lookFor(""), lookFor(LOOKS[0]!.color));
  });
});

describe("真心话大冒险's cards for them (site/src/data/truthGuests.ts)", () => {
  it("are for these very songs, in their stage's colours and at their own speed", async () => {
    // (the site's file, read as it is: its types lean on packages that aren't installed here)
    const { DANCE_SONGS } = (await import(new URL("../../../site/src/data/truthGuests.ts", import.meta.url).href)) as { DANCE_SONGS: Record<string, { a: string; b: string; neon: string; bpm: number }> };
    assert.deepEqual(Object.keys(DANCE_SONGS).sort(), [...BIT_SONGS].sort());
    for (const [id, card] of Object.entries(DANCE_SONGS)) {
      const { a, b, neon } = themeOf(id);
      assert.deepEqual([card.a, card.b, card.neon], [a, b, neon], `${id}: its colours`);
      assert.ok(Math.abs(card.bpm - songById(id)!.bpm) < 0.6, `${id}: its speed`);
    }
  });
});
