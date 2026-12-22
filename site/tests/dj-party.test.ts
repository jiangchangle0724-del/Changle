/* 打碟 · DJ Booth, the pages made over on Dec 21: the party songs and their moods, what's heard and
   what's typed, a song's colours, the crowd's steps, the night's poster. Run with
   `npx tsx tests/dj-party.test.ts`; the rules themselves are in engine.test.ts. */
import { DJ_SONGS } from "../src/data/djSongs";
import { isXmas, JUMP_MS, jumpAt, moveAt, poseAt, propsOf, STEP_BEATS } from "../src/party/dj/crowd/moves";
import { clockOf } from "../src/party/dj/now";
import { pickOf, saidSong, searchBook, tidy, type Book, type Entry } from "../src/party/dj/phone/songs";
import { honorsOf, statsOf, type Poster } from "../src/party/dj/poster";
import { huesOf, lightOf } from "../src/party/dj/tint";
import { BOIL, fillOf, meterAdd, meterAt, resting } from "../src/shared/dj/boil";
import { DJ_MOODS, hasSongs, inSeason, moodsOn, songsOf } from "../src/shared/dj/moods";

let failures = 0;
function ok(cond: unknown, msg: string) {
  if (!cond) {
    failures++;
    console.log("  FAIL:", msg);
  }
}
const eq = (a: unknown, b: unknown, msg: string) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);
function test(name: string, fn: () => void) {
  const before = failures;
  try {
    fn();
  } catch (e) {
    failures++;
    console.log("  THREW:", (e as Error).stack);
  }
  console.log(`${failures === before ? "ok  " : "FAIL"} ${name}`);
}

test("the party songs: each with a real video's id, a title, a singer and moods that exist, none twice", () => {
  const keys = new Set<string>(DJ_MOODS.map((m) => m.key));
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const [yt, t, a, moods] of DJ_SONGS) {
    ok(/^[\w-]{11}$/.test(yt), `${t}: a video's id (${yt})`);
    ok(t.trim() === t && t.length > 0 && a.trim() === a && a.length > 0, `${yt}: its title and singer`);
    ok(moods.split(" ").every((m) => keys.has(m)), `${t}: moods that exist (${moods})`);
    ok(!ids.has(yt), `${t}: its video once`);
    ok(!names.has(`${t}|${a}`), `${t} · ${a}: once`);
    ids.add(yt);
    names.add(`${t}|${a}`);
  }
  ok(DJ_SONGS.length >= 190, `enough of them (${DJ_SONGS.length})`);
  // (a season's own may still be filling up: not shown till it has a few)
  for (const m of DJ_MOODS) ok(m.from !== undefined || hasSongs(DJ_SONGS, m.key), `${m.zh}: a few at least`);
});

test("the moods by the day: 圣诞 in December, 跨年 over New Year, 过年 before spring; the page's language first", () => {
  const on = (m: number, d: number) => moodsOn(m, d, true).map((x) => x.key);
  ok(on(12, 24).includes("xmas") && !on(12, 27).includes("xmas") && !on(11, 30).includes("xmas"), "圣诞 is December's, to the 26th");
  ok(on(12, 31).includes("nye") && on(1, 1).includes("nye") && !on(1, 3).includes("nye"), "跨年 runs over the year's end");
  ok(on(2, 1).includes("cny") && !on(7, 1).includes("cny"), "过年 in January and February");
  ok(inSeason({}, 7, 1), "the rest all year");
  eq(on(7, 1)[0], "hot", "热门 first");
  const en = moodsOn(7, 1, false).map((x) => x.key);
  ok(en.indexOf("en") < en.indexOf("ktv"), "in English, English songs before 必唱");
  const zh = songsOf(DJ_SONGS, "hot", true, 0, 6);
  const enHot = songsOf(DJ_SONGS, "hot", false, 0, 6);
  ok(zh.every((s) => /\p{Script=Han}/u.test(s[1] + s[2])), "a Chinese page's 热门 starts in Chinese");
  ok(enHot.every((s) => !/\p{Script=Han}/u.test(s[1] + s[2])), "an English one's in English");
  const a = songsOf(DJ_SONGS, "hot", true, 0, 12).map((s) => s[0]);
  const b = songsOf(DJ_SONGS, "hot", true, 1, 12).map((s) => s[0]);
  ok(new Set(a).size === a.length && a.some((x) => !b.includes(x)), "换一批: others, none twice");
});

test("said, not typed: what's left is the song", () => {
  for (const [said, song] of [
    ["我想听周杰伦的晴天。", "周杰伦的晴天"],
    ["来一首告白气球", "告白气球"],
    ["帮我点一首江南", "江南"],
    ["给我放一首 Shape of You", "Shape of You"],
    ["听妈妈的话", "听妈妈的话"],
    ["晴天", "晴天"],
    ["play blinding lights", "blinding lights"],
    ["Please play Flowers.", "Flowers"],
    ["Play That Song", "That Song"],
  ])
    eq(saidSong(said), song, said);
});

test("typed: the song itself first, its singer said first or last, traditional or simplified", () => {
  const simple = (x: string) => x.replace(/倫/g, "伦").replace(/傑/g, "杰");
  const fold = (x: string) => simple(x.toLowerCase()).replace(/[\s'"’.,!?·・\-_/()（）《》「」【】]+/g, "");
  const row = (id: number, t: string, a: string, c = 1, yt?: string): Entry => ({ id, t, a, c, tk: fold(t), key: fold(`${t} ${a}`), ...(yt ? { yt } : {}) });
  const b: Book = { fold, list: [row(1, "晴天娃娃", "别人"), row(2, "晴天", "周杰伦", 2, "DYptgVvkVLQ"), row(3, "稻香", "周杰伦"), row(4, "Sunny", "Boney M.")] };
  eq(searchBook(b, "晴天").map((e) => e.id), [2, 1], "晴天: the song called just that first");
  eq(searchBook(b, "周杰伦 晴天").map((e) => e.id), [2], "周杰伦 晴天");
  eq(searchBook(b, "周傑倫的晴天").map((e) => e.id), [2], "周傑倫的晴天, in traditional");
  eq(searchBook(b, "周杰伦").map((e) => e.id).sort(), [2, 3], "a singer: their songs");
  eq(searchBook(b, " "), [], "nothing typed");
  eq(pickOf(b.list[1]), { t: "晴天", a: "周杰伦", yt: "DYptgVvkVLQ" }, "one with its video known goes with it");
  eq(pickOf(b.list[2]), { t: "稻香", a: "周杰伦", song: 3 }, "one without, by its number");
});

test("a video's title as people say the song", () => {
  for (const [t, a, want] of [
    ["Luis Fonsi - Despacito ft. Daddy Yankee (Official Video)", "LuisFonsiVEVO", ["Despacito ft. Daddy Yankee", "Luis Fonsi"]],
    ["周杰倫 Jay Chou【晴天 Sunny Day】Official MV", "周杰倫 Jay Chou", ["晴天 Sunny Day", "周杰倫 Jay Chou"]],
    ["Taylor Swift - Cruel Summer (Official Audio)", "TaylorSwiftVEVO", ["Cruel Summer", "Taylor Swift"]],
    ["Flowers", "Miley Cyrus - Topic", ["Flowers", "Miley Cyrus"]],
  ] as const)
    eq(Object.values(tidy({ id: "x", t, a })), want, t);
});

test("a song's colours: the liveliest in its picture, light enough for night words; none in a grey one", () => {
  const px = (n: number, r: number, g: number, b: number) => Array.from({ length: n }, () => [r, g, b, 255]).flat();
  const h = huesOf([...px(600, 220, 30, 40), ...px(200, 30, 60, 220), ...px(400, 20, 20, 20)]);
  ok(h && (h[0] < 20 || h[0] > 340) && Math.abs(h[1] - 230) < 25, `red with blue beside it (${h})`);
  eq(huesOf(px(500, 128, 130, 129)), null, "grey: none");
  eq(huesOf([]), null, "nothing: none");
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (let hue = 0; hue < 360; hue += 15) ok((lum(lightOf(hue, 0.92)) + 0.05) / (lum("#0e0c22") + 0.05) >= 6.5, `hue ${hue}: night words read on it (${lightOf(hue, 0.92)})`);
  eq([0, 5, 65, 3605].map(clockOf), ["0:00", "0:05", "1:05", "60:05"], "a place in a song");
});

test("the crowd's steps: on the beat whatever the step, mirrored, none of them flying off", () => {
  for (const level of [0.2, 0.6, 0.9])
    for (const slow of [false, true])
      for (let b = 0; b < STEP_BEATS * 8; b += 0.13)
        for (const k of [0, 1, 7, 14]) {
          const q = poseAt(b, level, slow, k);
          ok(Object.values(q).every(Number.isFinite), `a number each (${b})`);
          ok(q.y >= -0.001 && q.y < 0.7 && Math.abs(q.x) < 0.3 && Math.abs(q.squash) < 0.3 && Math.abs(q.lean) < 0.4 && q.left >= 0 && q.left <= 1.05 && q.right >= 0 && q.right <= 1.05, `beat ${b.toFixed(2)} at ${level}: within reach`);
        }
  for (let beat = 0; beat < 64; beat++) ok(poseAt(beat, 0.6, false, 0).y < 0.02, `on beat ${beat}, on the floor`);
  ok(Math.sign(poseAt(8.5, 0.6, false, 0).x) === -Math.sign(poseAt(8.5, 0.6, false, 1).x), "side to side, the next one mirrored");
  eq(moveAt(3, 0.6, true), "sway", "a slow song: they sway");
  ok(new Set(Array.from({ length: 8 }, (_, i) => moveAt(i * STEP_BEATS, 0.6, false))).size >= 7, "a routine, not one step");
  eq(poseAt(NaN, 1, false, 0).y, 0, "no beat: standing");
  ok(jumpAt(-1) === null && jumpAt(JUMP_MS) === null && (jumpAt(JUMP_MS / 2)?.y ?? 0) > 0.5, "a throw: up and down again");
});

test("what they wear: the host's crown, everyone's own thing, red hats at Christmas", () => {
  const ids = Array.from({ length: 10 }, (_, i) => `p${i * 7}x`);
  const a = propsOf(ids, ids[3], false);
  eq(a.get(ids[3]), "crown", "the host");
  eq([...a.entries()], [...propsOf(ids, ids[3], false).entries()], "the same every time");
  ok(new Set([...a.values()]).size === 10, "ten people, ten different heads");
  const x = propsOf(ids, ids[0], true);
  eq([...x.values()].filter((p) => p === "santa").length, 5, "every other one a red hat");
  ok(isXmas(new Date(2026, 11, 21)) && !isXmas(new Date(2026, 11, 28)) && !isXmas(new Date(2026, 5, 1)), "till the 26th");
});

test("the meter: more people, more throws to fill it; it cools by itself, and rests after", () => {
  ok(fillOf(2) < fillOf(6) && fillOf(6) < fillOf(12), "by how many there are");
  let m = { m: 0, at: 0 };
  for (let t = 0; t < 2000; t += 200) m = meterAdd(m, 4, t);
  const full = meterAt(m, 2000);
  ok(full > 25 && meterAt(m, 2000 + BOIL.tauMs * 3) < full * 0.06, `ten throws of four, and gone in a while (${full.toFixed(1)})`);
  ok(resting(1000, 1000 + BOIL.restMs - 1) && !resting(1000, 1000 + BOIL.restMs + 1) && !resting(0, 5000), "forty seconds off after one");
});

test("the night in numbers, and who was what", () => {
  const p: Poster = { date: "12月21日", songs: 8, minutes: 1, fires: 140, cheers: 20, photos: 0, star: { pid: "b", n: 20 }, asker: { pid: "a", n: 3 }, spark: { pid: "c", n: 60 }, bdays: ["小雨"] };
  eq(statsOf(p, true), [[8, "首歌"], [1, "分钟"], [140, "个表情"]], "what there was none of isn't said");
  eq(statsOf(p, false), [[8, "songs"], [1, "minute"], [140, "faces thrown"]], "one is one");
  const h = honorsOf(p, true, (x) => x.toUpperCase());
  eq(h.map((x) => x.what), ["今晚麦霸", "生日快乐", "点歌王"], "three at most, the singer first");
  eq(honorsOf({ ...p, star: null, bdays: [], asker: null, spark: null }, true, String), [], "a quiet night: none");
});

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
