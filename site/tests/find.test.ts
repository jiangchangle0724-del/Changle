import assert from "node:assert/strict";
import { FIND } from "../src/data/find";
import { OUR_THEMES } from "../src/data/ourThemes";
import { isSyllable, typedAs } from "../src/data/pinyin";
import { RECORD_IDS } from "../src/data/recordIds";
import { SONG_ROWS } from "../src/data/songs";
import { toSimplified } from "../src/data/t2s";
import { makeFinder, rowFromSearch, shopsFor, startersFor } from "../src/party/tune/find";
import { checkRow } from "../src/shared/songs";

let n = 0;
const test = (name: string, f: () => void) => {
  f();
  n++;
  console.log("ok", name);
};
const f = makeFinder(FIND, { typedAs, isSyllable }, toSimplified);
const top = (q: string, k = 1) => f.find(q, k).map((x) => `${x.t} ${x.a}`);
const has = (q: string, t: string, a: string, k: number) => assert.ok(f.find(q, k).some((x) => x.t === t && x.a.includes(a)), `${q}: ${top(q, k).join(" / ")}`);

test("the index has every song of the list, and only those (scripts/find_index.py was run after songs.ts changed)", () => {
  const ids = new Set(FIND.split("\n").filter((l) => l[0] !== ">").map((l) => parseInt(l.slice(0, l.indexOf(" ")), 36)));
  assert.equal(ids.size, SONG_ROWS.length);
  for (const r of SONG_ROWS) assert.ok(ids.has(r[0]), String(r[0]));
  const s = f.byId(SONG_ROWS[100][0])!;
  assert.equal(s.t, SONG_ROWS[100][1]);
  assert.equal(s.a, SONG_ROWS[100][2]);
  assert.equal(s.l, SONG_ROWS[100][4]);
});
test("a title, a singer, both, either way round", () => {
  has("晴天", "晴天", "周杰伦", 1);
  has("周杰伦晴天", "晴天", "周杰伦", 1);
  has("晴天 周杰伦", "晴天", "周杰伦", 1);
  has("周杰伦", "晴天", "周杰伦", 40);
  assert.ok(f.find("周杰伦", 12).every((x) => x.a.includes("周杰伦")));
  has("shape of you", "Shape of You", "Ed Sheeran", 1);
  has("taylor", "Love Story", "Taylor Swift", 40);
  has("jay chou", "晴天", "周杰伦", 40);
});
test("the way an iPhone's own Chinese keyboard writes it while a word is being spelled: apart", () => {
  // (its spaces are narrow ones: U+2006, and U+2004 since iOS 18)
  for (const q of ["q t", "q\u2006t", "q\u2004t", "Q T", "qing tian", "qing\u2006tian", "qing t", "q tian", "qing'tian", "q t "]) has(q, "晴天", "周杰伦", 1);
  for (const q of ["g b q q", "gao bai qi qiu", "gao b q q", "gao bai qi", "g b q qiu"]) has(q, "告白气球", "周杰伦", 1);
  has("z j l", "晴天", "周杰伦", 40);
  assert.ok(f.find("z j l", 12).every((x) => x.a.includes("周杰伦")), top("z j l", 12).join(" / "));
  has("g y z", "孤勇者", "陈奕迅", 1);
  has("s n", "十年", "陈奕迅", 3);
  // (on the way there: nothing by strangers with those letters somewhere in their names)
  assert.ok(f.find("g b q", 3).every((x) => /[\u3400-\u9fff]/.test(x.t)), top("g b q", 3).join(" / "));
});
test("whose and which run together, and a word half chosen", () => {
  for (const q of ["zjlqt", "z j l q t", "zjl qt", "周杰伦qt", "周杰伦 qt", "晴t", "晴tian", "晴 tian"]) has(q, "晴天", "周杰伦", 1);
  has("告白q", "告白气球", "周杰伦", 1);
});
test("one letter that is a word in English stays one", () => {
  has("a thousand years christina", "A Thousand Years", "Christina Perri", 1);
  has("i want it that way", "I Want It That Way", "Backstreet Boys", 1);
  has("all i want for christmas", "All I Want for Christmas Is You", "Mariah Carey", 1);
  has("what a wonderful world", "多么美好的世界 · What a Wonderful World", "Louis Armstrong", 1);
  has("i will always love you", "I Will Always Love You", "Whitney Houston", 1);
  has("ed sheeran perfect", "Perfect", "Ed Sheeran", 1);
});
test("a song we have twice, once with its title in two languages, is found once", () => {
  assert.equal(f.find("bohemian rhapsody", 20).filter((x) => x.a === "Queen").length, 1);
  has("bohemian rhapsody", "Bohemian Rhapsody", "Queen", 1);
  has("昨日重现", "昨日重现 · Yesterday Once More", "Carpenters", 1);
});
test("the way a KTV finds it: first letters, whole syllables, or some of each", () => {
  has("qt", "晴天", "周杰伦", 4);
  has("qingtian", "晴天", "周杰伦", 1);
  has("qingt", "晴天", "周杰伦", 3);
  has("zjl", "晴天", "周杰伦", 40);
  has("zjl qt", "晴天", "周杰伦", 1);
});
test("written the other way: traditional characters, capitals, accents, full stops", () => {
  assert.deepEqual(top("愛"), top("爱"));
  has("APT", "APT.", "ROSÉ", 3);
  has("beyonce", "Halo", "Beyoncé", 40);
});
test("nothing typed, or nothing like it, finds nothing", () => {
  assert.deepEqual(f.find("  "), []);
  assert.deepEqual(f.find("!!!"), []);
  assert.deepEqual(f.find("zzqqxxkkvv"), []);
});
test("something to start from: this year's, or a record's, in the page's language", () => {
  assert.ok(f.some("new", true).length > 20);
  assert.ok(f.some("new", false).every((x) => x.l === 1));
  const apart = new Set<number>([...RECORD_IDS.kids, ...RECORD_IDS.xmas, ...RECORD_IDS.cny]);
  for (const zh of [true, false]) {
    for (const t of OUR_THEMES) {
      const s = startersFor(f, RECORD_IDS, t.from, zh, (x) => [...x]);
      assert.ok(s.length >= 24, `${t.id} ${zh} ${s.length}`);
      assert.equal(new Set(s.map((x) => x.id)).size, s.length, t.id);
      const home = s.map((x) => (zh ? x.l === 0 || x.l === 2 : x.l === 1));
      assert.ok(!home.slice(0, 12).includes(false) || !home.slice(home.indexOf(false)).includes(true), `${t.id}: the page's own language first`);
      if (t.from !== "new") continue;
      assert.ok(s.slice(0, 12).every((x) => x.y >= 2025 && !apart.has(x.id)), "this year's, and no nursery rhyme put out again");
      const by = s.filter((x) => x.y >= 2025).map((x) => x.a);
      assert.ok(by.every((a) => by.filter((b) => b === a).length <= 4), "nor everything by one singer");
    }
  }
});
test("a song from Apple's search becomes one of ours, and nothing else does", () => {
  const hit = { trackId: 535824738, trackName: "晴天", artistName: "周杰倫", collectionName: "葉惠美", previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/20/d0/e7/20d0e7db-9c12/mzaf_1.plus.aac.p.m4a", artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/Music/v4/aa/bb/cc/x.jpg/100x100bb.jpg", releaseDate: "2003-07-31T12:00:00Z" };
  const row = rowFromSearch(hit, "tw", toSimplified)!;
  const s = checkRow(row)!;
  assert.equal(s.t, "晴天");
  assert.equal(s.a, "周杰伦");
  assert.equal(s.l, 0);
  assert.equal(s.y, 2003);
  assert.ok(!s.p.startsWith("https"));
  assert.equal(rowFromSearch({ ...hit, trackName: "晴天 (伴奏)" }, "tw", toSimplified), null);
  assert.equal(rowFromSearch({ ...hit, previewUrl: "https://example.com/a.m4a" }, "tw", toSimplified), null);
  assert.equal(rowFromSearch({ ...hit, previewUrl: undefined }, "tw", toSimplified), null);
  assert.deepEqual(shopsFor("晴天", false)[0], "tw");
  assert.deepEqual(shopsFor("golden", false)[0], "ca");
});
console.log(`${n} tests passed`);
