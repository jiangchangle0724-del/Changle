import assert from "node:assert/strict";
import { OUR_THEMES, themeBy, themeOf, themesFor } from "../src/data/ourThemes";
import { RECORD_IDS } from "../src/data/recordIds";
import { LISTS } from "../src/data/records";
import { SONG_ROWS } from "../src/data/songs";
import { linesOf, prizes } from "../src/party/tune/ourWords";
import type { Result } from "../src/party/tune/result";
import { deckOf, differentOf, eachFor, ourFour } from "../src/shared/ours";
import { fromRow, seeded, titleKey, type Song } from "../src/shared/songs";

let n = 0;
const test = (name: string, f: () => void) => {
  f();
  n++;
  console.log("ok", name);
};
const ALL = SONG_ROWS.map(fromRow);
const byId = new Map(ALL.map((s) => [s.id, s]));
const song = (t: string, a: string) => ALL.find((s) => s.t === t && s.a.includes(a))!;
const put = (...xs: [string, Song][]) => xs.map(([pid, s]) => ({ pid, song: s }));

test("a deck has everyone's songs, and nobody's two in a row while that can be helped", () => {
  const pick = ALL.slice(100, 130);
  for (let k = 0; k < 60; k++) {
    const d = deckOf(put(...pick.slice(0, 9).map((s, i): [string, Song] => [`p${i % 3}`, s])), seeded(k, 1));
    assert.equal(d.length, 9);
    d.forEach((x, i) => assert.ok(!i || x.by[0] !== d[i - 1].by[0]));
    // (one of them brought more than all the others: only as many together as there have to be)
    const e = deckOf(put(["a", pick[0]], ["a", pick[1]], ["a", pick[2]], ["b", pick[3]]), seeded(k, 2));
    assert.equal(e.filter((x, i) => i && x.by[0] === e[i - 1].by[0]).length, 1);
  }
});
test("the same song from two of them is one song of both: another release of it too", () => {
  const a = song("晴天", "周杰伦");
  const d = deckOf(put(["x", a], ["y", { ...a, id: 1, t: "晴天 " }], ["z", ALL[5]], ["x", a]), () => 0.5);
  assert.equal(d.length, 2);
  assert.deepEqual(d.find((o) => o.song.id !== ALL[5].id)!.by, ["x", "y"]);
  assert.equal(differentOf([a, { ...a, id: 1, t: "晴天 " }, ALL[5]]), 2);
  assert.equal(differentOf([]), 0);
});
test("the four titles: the song once, three others people know, none of them on this record, no carol among love songs", () => {
  const known = new Set(Object.values(RECORD_IDS).flat());
  // (a few are on another record as well: those can pass for any song)
  const rest = new Set(LISTS.filter((l) => l !== "xmas" && l !== "cny" && l !== "kids").flatMap((l) => RECORD_IDS[l]));
  const xmas = new Set(RECORD_IDS.xmas);
  for (const [t, a] of [["晴天", "周杰伦"], ["孤勇者", "陈奕迅"], ["Shape of You", "Ed Sheeran"], ["海阔天空", "Beyond"], ["Dynamite", "BTS"]]) {
    const s = song(t, a);
    const others = ALL.filter((x) => known.has(x.id)).slice(0, 8);
    for (let seed = 0; seed < 25; seed++) {
      const four = ourFour(s, ALL, RECORD_IDS, seed, false, [s, ...others]);
      assert.equal(four.length, 4);
      assert.equal(new Set(four.map((x) => titleKey(x.t))).size, 4);
      assert.equal(four.filter((x) => x.id === s.id).length, 1);
      for (const x of four) if (x !== s) assert.ok(rest.has(x.id) && !others.some((o) => titleKey(o.t) === titleKey(x.t)), x.t);
      assert.deepEqual(four, ourFour(s, ALL, RECORD_IDS, seed, false, [s, ...others]), "the same seed, the same four");
    }
  }
  const carol = byId.get(RECORD_IDS.xmas.find((id) => !LISTS.some((l) => l !== "xmas" && RECORD_IDS[l].includes(id)))!)!;
  assert.ok(ourFour(carol, ALL, RECORD_IDS, 3, false, [carol]).every((x) => xmas.has(x.id)), "a carol's are carols");
});
test("a song straight from Apple gets four too, whatever language; the hard level's are its singer's", () => {
  const far: Song = { id: 9, t: "Mojito", a: "周杰伦", ae: "周杰伦", l: 1, y: 2020, p: "AudioPreview/x", art: "", s: "tw", c: 0, k: 0, g: 0 };
  assert.ok(ourFour(far, ALL, RECORD_IDS, 1, true, [far]).every((x) => x.a.includes("周杰伦")));
  for (const l of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const four = ourFour({ ...far, a: "Nobody We Know", ae: "Nobody We Know", l }, ALL, RECORD_IDS, l, false, []);
    assert.equal(four.length, 4, `language ${l}`);
    assert.equal(new Set(four.map((x) => titleKey(x.t))).size, 4);
  }
});
test("the questions: this season's first, one asked lately comes round last, some not with the family", () => {
  const on = (d: string, asked: string[] = [], family = false) => themesFor(new Date(`${d}T12:00:00`), asked, family).map((t) => t.id);
  assert.equal(on("2026-12-24")[0], "year");
  assert.ok(on("2026-12-24").includes("xmas") && !on("2026-12-27").includes("xmas"));
  assert.ok(on("2026-12-31").slice(0, 2).includes("midnight") && !on("2026-07-01").includes("midnight"));
  assert.equal(on("2027-07-01")[0], "year");
  const after = on("2026-12-24", ["ktv", "year"]);
  assert.deepEqual(after.slice(-2), ["ktv", "year"]);
  assert.ok(on("2026-12-24").includes("breakup") && !on("2026-12-24", [], true).includes("breakup"));
  assert.equal(new Set(OUR_THEMES.map((t) => t.id)).size, OUR_THEMES.length);
  assert.equal(themeBy("gone").id, OUR_THEMES[0].id);
  for (const t of OUR_THEMES) assert.ok(t.zh.endsWith("一首") || t.zh.endsWith("第一首"), t.zh);
});
test("said to whoever picks, and of someone: no missing or doubled space round Latin letters", () => {
  const ktv = themeBy("ktv");
  assert.equal(themeOf(ktv, null, true), "你去 KTV 一定会点的一首");
  assert.equal(themeOf(themeBy("year"), "小美", true), "小美今年单曲循环最多的一首");
  assert.equal(themeOf(themeBy("year"), "Kevin", true), "Kevin 今年单曲循环最多的一首");
  assert.equal(themeOf(themeBy("year"), "Mei", false), "Mei's most-played song of the year");
});
test("how many each, and the poster's title in two lines", () => {
  assert.deepEqual([3, 4, 8].map(eachFor), [2, 1, 1]);
  assert.deepEqual(linesOf(themeBy("year"), true), ["今年单曲循环", "最多的一首"]);
  assert.deepEqual(linesOf(themeBy("ktv"), true), ["去 KTV", "一定会点的一首"]);
  assert.deepEqual(linesOf(themeBy("year"), false), ["Most-played song", "of the year"]);
  assert.deepEqual(linesOf(themeBy("shower"), false), ["Shower song"]);
  for (const t of OUR_THEMES) assert.ok(linesOf(t, true).every((x) => x.length > 1) && linesOf(t, true).join("").replace(/\s/g, "") === t.zh.replace(/\s/g, ""), t.zh);
});
test("the two prizes: one person each, and only when there's something to give it for", () => {
  const p = (id: string) => ({ id, name: id, score: 0, look: {} as never });
  const s = (from: string, got: string | null, saw: string[]) => ({ key: from, t: "", by: "", art: "", link: "", from: [from], got: got ? [{ id: got, pts: 3 }] : [], saw });
  const r = (songs: Result["songs"]) => prizes({ people: ["a", "b", "c", "d"].map(p), songs } as unknown as Result).map((x) => `${x.kind}:${x.who.id}`);
  assert.deepEqual(r([s("a", "b", ["b"]), s("c", "b", ["b"]), s("d", "a", [])]), ["saw:b", "hid:d"]);
  assert.deepEqual(r([s("a", "b", ["b"]), s("b", "a", ["a"])]), [], "level: nobody's");
  assert.deepEqual(r([s("a", null, [])]), [], "nobody knew the song: that isn't hiding it");
});
console.log(`${n} tests passed`);
