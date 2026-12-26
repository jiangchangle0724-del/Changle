/* 打碟 · DJ Booth, the pages made over on Dec 21: the party songs and their moods, what's heard and
   what's typed, a song's colours, the crowd's steps, the night's poster. Run with
   `npx tsx tests/dj-party.test.ts`; the rules themselves are in engine.test.ts. */
import { DJ_SONGS } from "../src/data/djSongs";
import { typedAs } from "../src/data/pinyin";
import { toSimplified } from "../src/data/t2s";
import { albumOf } from "../src/party/dj/album";
import { isXmas, JUMP_MS, jumpAt, moveAt, poseAt, propsOf, STEP_BEATS } from "../src/party/dj/crowd/moves";
import { isKaraoke, plainTitle, standIns } from "../src/shared/dj/youtube";
import { clockOf } from "../src/party/dj/now";
import { FACE_FROM } from "../src/party/dj/phone/faces";
import { folder, pickOf, saidSong, searchBook, singerTyped, tidy, tidySung, wordsFor, type Book, type Entry } from "../src/party/dj/phone/songs";
import { honorsOf, statsOf, type Poster } from "../src/party/dj/poster";
import { huesOf, lightOf } from "../src/party/dj/tint";
import { fitAlone, fitBeside } from "../src/party/dj/tv/fit";
import { BOIL, fillOf, meterAdd, meterAt, resting } from "../src/shared/dj/boil";
import { hereOffset } from "../src/lib/here";
import { ahead, firstName, leftText, MIDNIGHT, midnightNear, midnightOk, midnightSoon, mostSay, wants } from "../src/shared/dj/midnight";
import { pickKnown } from "../src/shared/dj/autonext";
import { onDay, PLAN, moodsIn, planName, planOf, planSay, singersIn } from "../src/shared/dj/plan";
import type { ReqView } from "../src/shared/protocol";
import { DJ_MOODS, hasSongs, inSeason, moodsOn, singersOf, songsOf } from "../src/shared/dj/moods";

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
  // (`slow`: for a dinner, plan.ts; no tile of its own)
  const keys = new Set<string>([...DJ_MOODS.map((m) => m.key), "slow"]);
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
  ok(DJ_SONGS.length >= 290, `enough of them (${DJ_SONGS.length})`);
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
  const zh = songsOf(DJ_SONGS, "hot", true).slice(0, 6);
  const enHot = songsOf(DJ_SONGS, "hot", false).slice(0, 6);
  ok(zh.every((s) => /\p{Script=Han}/u.test(s[1] + s[2])), "a Chinese page's 热门 starts in Chinese");
  ok(enHot.every((s) => !/\p{Script=Han}/u.test(s[1] + s[2])), "an English one's in English");
  const all = songsOf(DJ_SONGS, "hot", true).map((s) => s[0]);
  ok(new Set(all).size === all.length && all.length === DJ_SONGS.filter((s) => s[3].split(" ").includes("hot")).length, "all of a mood's songs, none twice: 再看 12 首 goes on through them");
});

test("歌手: a KTV's way in (Dec 22): faces, most songs first, the page's language ahead, nobody who isn't a singer", () => {
  const zh = singersOf(DJ_SONGS, true, FACE_FROM);
  const en = singersOf(DJ_SONGS, false);
  eq(zh.slice(0, 3).map((x) => x.a), ["周杰伦", "五月天", "陈奕迅"], "the most songs first");
  ok(zh.length > 80 && zh.every((x) => x.n > 1 && x.n === DJ_SONGS.filter((s) => s[2] === x.a).length), "everyone with more than one, counted right");
  ok(zh.slice(0, 16).some((x) => x.a === "BLACKPINK") && en.slice(0, 16).every((x) => !/\p{Script=Han}/u.test(x.a)), "both pages: who their guests ask for, on the first screen");
  ok(!zh.some((x) => ["儿歌", "新年歌", "Christmas", "群星"].includes(x.a)), "a kind of song isn't a singer");
  ok(zh.every((x) => DJ_SONGS.some((s) => s[0] === x.yt && s[2] === x.a)), "each face from a video of their own");
  const wrong = Object.entries(FACE_FROM).filter(([a, t]) => !DJ_SONGS.some((s) => s[2] === a && s[1] === t));
  eq(wrong, [], "the pictures picked by eye: their songs are still on the list");
});

test("a song by its pinyin, or its first letters, as at a KTV: gbqq (Dec 22)", () => {
  eq([typedAs("gbqq", "告白气球"), typedAs("gaobaiqiqiu", "告白气球"), typedAs("gaobaiqq", "告白气球"), typedAs("gb", "告白气球"), typedAs("gaob", "告白气球"), typedAs("gaobaiqiqi", "告白气球")], [2, 2, 2, 1, 1, 2], "letters, syllables, both; its start; the last still being typed");
  eq([typedAs("gbqx", "告白气球"), typedAs("gbqqq", "告白气球"), typedAs("g", "告白气球"), typedAs("bqq", "告白气球"), typedAs("love", "爱"), typedAs("ab", "ABBA")], [0, 0, 0, 0, 0, 0], "a letter off, one too many, one alone, not from the start; not for a name with no Chinese in it");
  eq([typedAs("kuaile", "快乐"), typedAs("yinyue", "音乐"), typedAs("rad", "热爱105度的你"), typedAs("ra105dudeni", "热爱105度的你")], [2, 2, 0, 2], "one written the same and said two ways; numbers as they are");
  const fold = folder(toSimplified);
  const entry = ([yt, t, a]: (typeof DJ_SONGS)[number], i: number): Entry => ({ id: -1 - i, t, a, c: 2, tk: fold(t), key: fold(`${t} ${a}`), yt });
  const b: Book = { list: DJ_SONGS.map(entry), fold, typedAs };
  const first = (q: string) => searchBook(b, q)[0]?.t;
  eq(["gbqq", "hai kuo", "hktk", "qingtian", "tmm", "yequ", "happy", "bad guy"].map(first), ["告白气球", "海阔天空", "海阔天空", "晴天", "甜蜜蜜", "夜曲", "Happy", "bad guy"], "found, and an English name is still an English name");
  eq(["周杰伦", "周杰倫", "周董", "Jay Chou", "zjl", "zhou jie lun", "ldh", "beyond", "TAYLOR SWIFT", "wangfei"].map((q) => singerTyped(DJ_SONGS, q, b)), ["周杰伦", "周杰伦", "周杰伦", "周杰伦", "周杰伦", "周杰伦", "刘德华", "Beyond", "Taylor Swift", "王菲"], "a singer's name, a name people call them, their letters");
  eq(["晴天", "周杰伦 晴天", "z", "zj", "wo", "love"].map((q) => singerTyped(DJ_SONGS, q, b)), [null, null, null, null, null, null], "a song's name, or both, or too little: a search");
  const words = (q: string) => wordsFor(q, searchBook(b, q)[0], singerTyped(DJ_SONGS, q, b), b);
  eq(["gbqq", "zjl", "Jay Chou", "happy", "晴天", "wonderful tonight"].map(words), ["告白气球 周杰伦", "周杰伦", "周杰伦", "happy", "晴天", "wonderful tonight"], "asked of YouTube by name, never by the letters");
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

test("a video YouTube keeps to signed-in adults (Steve on Dec 26): its song's own name, and which of its other videos plays in its place", () => {
  for (const [t, want] of [
    ["Robin Thicke - Blurred Lines (Unrated Version) ft. T.I., Pharrell", "Robin Thicke - Blurred Lines"],
    ["Miley Cyrus - Wrecking Ball (Director's Cut)", "Miley Cyrus - Wrecking Ball"],
    ["Eminem ft. Rihanna - Love The Way You Lie (Explicit)", "Eminem - Love The Way You Lie"],
    ["Cardi B - WAP feat. Megan Thee Stallion [Official Music Video]", "Cardi B - WAP [Official Music Video]"],
    ["Eminem - Superman Uncensored", "Eminem - Superman"],
    ["某某《某首歌》（未删减版）MV", "某某《某首歌》 MV"],
    ["Michael Jackson - Dirty Diana (Official Video)", "Michael Jackson - Dirty Diana (Official Video)"],
    ["Explicit", "Explicit"],
    ["周杰伦 - 晴天", "周杰伦 - 晴天"],
  ] as const)
    eq(plainTitle(t), want, t);
  const h = (id: string, t: string, a = "", s?: number) => ({ id, t, a, ...(s ? { s } : {}) });
  const hits = [
    h("cover", "Wrecking Ball (Miley Cyrus cover)", "Somebody", 200),
    h("react", "Miley Cyrus - Wrecking Ball REACTION", "Two Guys", 500),
    h("teaser", "Miley Cyrus - Wrecking Ball", "MileyCyrusVEVO", 30),
    h("hours", "Miley Cyrus - Wrecking Ball (1 hour)", "Loops", 3600),
    h("words", "Miley Cyrus - Wrecking Ball (Lyrics)", "Lyrics", 222),
    h("audio", "Miley Cyrus - Wrecking Ball (Audio)", "MileyCyrusVEVO", 222),
  ];
  const by = (x: { t: string; a: string }) => /miley/i.test(x.t + x.a);
  eq(standIns(hits, "Miley Cyrus - Wrecking Ball (Director's Cut)", by).map((x) => x.id).slice(0, 2), ["words", "audio"], "the song itself, in the search's order, before anyone's take on it");
  eq(standIns(hits, "Miley Cyrus - Wrecking Ball (Director's Cut)", by).length, 6, "none of them lost");
  eq(standIns([h("live", "Band - Song (Live)", "Band", 300), h("studio", "Band - Song", "Band", 200)], "Band - Song (Live, Uncensored)", () => true)[0].id, "live", "a live one's stand-in may be live");
  eq(standIns([], "x", () => true), [], "none");
});

test("KTV 模式 (Steve on Dec 25): which videos are made to be sung to, and what song one is", () => {
  const h = (t: string, a = "", s?: number) => ({ id: "x", t, a, ...(s ? { s } : {}) });
  for (const [t, a] of [["周杰倫【晴天】KTV 導唱"], ["Adele - Someone Like You (Karaoke Version)"], ["后来 刘若英 伴奏 高音质"], ["Yellow - Coldplay", "Sing King"], ["告白氣球 卡拉OK"], ["小幸運 (Instrumental)"], ["우리의 밤 노래방"], ["Lemon カラオケ"]] as [string, string?][]) ok(isKaraoke(h(t, a)), `${t} is`);
  for (const [t, a, s] of [["周杰倫 Jay Chou【晴天 Sunny Day】Official MV", "周杰倫 Jay Chou"], ["Yellow (Official Video)", "Coldplay"], ["2026 KTV 必點歌曲串燒", "Hits", 5400]] as [string, string, number?][]) ok(!isKaraoke(h(t, a, s)), `${t} isn't`);
  for (const [t, a, want] of [
    ["周杰倫 Jay Chou - 晴天 Sunny Day【KTV導唱】", "KTV 歡唱", ["晴天 Sunny Day", "周杰倫 Jay Chou"]],
    ["Adele - Someone Like You (Karaoke Version)", "Sing King", ["Someone Like You", "Adele"]],
    ["陈奕迅《十年》KTV伴奏版", "伴奏网", ["十年", "陈奕迅"]],
    ["KTV", "KTV", ["KTV", "KTV"]],
  ] as const)
    eq(Object.values(tidySung(h(t, a))), want, t);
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

test("跨年 and 春节: which midnight is near, by the clock of where the table is; how long is left", () => {
  const near = (y: number, m: number, d: number, h = 0, min = 0, sec = 0, off = -420) => midnightNear(Date.UTC(y, m - 1, d, h, min, sec) - off * 60_000, off);
  eq(near(2026, 12, 31, 16, 59), null, "ten to five on New Year's Eve: not yet");
  const eve = near(2026, 12, 31, 20)!;
  eq([eve.on.key, eve.left], ["nye2027", 4 * 3600], "eight in the evening: four hours to 2027");
  eq([near(2026, 12, 31, 23, 59, 50)!.left, near(2027, 1, 1, 0, 0, 5)!.left], [10, -5], "ten seconds; five seconds in");
  eq(near(2027, 1, 1, 1, 0, 1), null, "over an hour in: over");
  eq([near(2027, 2, 5, 22)!.on.key, near(2027, 2, 5, 22)!.on.word.zh, near(2028, 1, 25, 23)!.on.key], ["cny2027", "羊年", "cny2028"], "春节, on its own day each year");
  eq([near(2026, 12, 21, 20), near(2027, 2, 14, 23), near(2027, 7, 1, 23)], [null, null, null], "any other night: none");
  eq([near(2026, 12, 31, 23, 59, 50, 480)!.left, near(2026, 12, 31, 20, 0, 0, 0)!.left], [10, 4 * 3600], "in Beijing, in London: their own midnight");
  const van = Date.UTC(2027, 0, 1, 7); // midnight in Vancouver
  eq([midnightOk("nye2027", van), midnightOk("nye2027", van - 24 * 3600_000), midnightOk("nye2027", van + 24 * 3600_000), midnightOk("cny2027", van), midnightOk("cny2027", Date.UTC(2027, 1, 6, 8))], [true, false, false, false, true], "the room takes a midnight about when it is");
  eq(["nye", "nyeNaN", "cny2031", "x", 5, null, undefined].map((k) => midnightOk(k, van)), Array(7).fill(false), "nonsense: no");
  eq([firstName("nye2027", true), firstName("cny2027", true), firstName("nye2027", false), firstName("cny2027", false)], ["2027 第一首", "羊年第一首", "First of 2027", "New year's first"], "what its first song is called");
  eq([leftText(11229), leftText(429.2), leftText(42), leftText(0), leftText(-3)], ["3:07:09", "7:10", "0:42", "0:00", "0:00"], "how long is left");
});

test("跨年: whose clock it is (Dec 22): B.C. and Alberta kept summer time, and an old phone doesn't know; a TV goes by the phones", () => {
  const eve = Date.UTC(2027, 0, 1, 6, 59, 50);
  eq([hereOffset(eve, "America/Vancouver", -480), hereOffset(eve, "America/Vancouver", -420), hereOffset(eve, "America/Edmonton", -420), hereOffset(eve, "America/Los_Angeles", -480), hereOffset(eve, "Asia/Shanghai", 480)], [-420, -420, -360, -480, 480], "Vancouver on old tables is put right; the rest are believed");
  eq(hereOffset(Date.UTC(2026, 0, 15), "America/Vancouver", -480), -480, "the winter before was the old time");
  eq(midnightNear(eve, hereOffset(eve, "America/Vancouver", -480))!.left, 10, "ten seconds to midnight in Vancouver, whatever the phone's tables are");
  eq([mostSay({ a: -420, b: -420, c: 480 }, ["a", "b", "c"], "c"), mostSay({ a: -420, c: 480 }, ["a", "c"], "a"), mostSay({ a: -420, c: 480 }, ["a", "c"], "c"), mostSay({ a: -420, c: 480 }, ["c"], null), mostSay({}, ["a"], "a")], [-420, -420, 480, 480, null], "what most phones say; the host's of two; only who's still here; nobody yet");
  eq([midnightSoon(eve), midnightSoon(Date.UTC(2026, 11, 31, 3)), midnightSoon(Date.UTC(2027, 1, 5, 20)), midnightSoon(Date.UTC(2026, 11, 28)), midnightSoon(Date.UTC(2027, 5, 1))], [true, true, true, false, false], "the phones say it only about then");
});

test("the new year's first song: one vote each, the most wanted, the first put forward of two the same", () => {
  const one = (yt: string, at: number) => ({ yt, text: yt, at });
  let l = wants([], "a", one("x", 1));
  l = wants(l, "b", one("y", 2));
  eq(ahead(l)?.yt, "x", "one each: the first put forward");
  l = wants(l, "c", "y");
  eq([ahead(l)?.yt, l.length], ["y", 2], "a vote more");
  l = wants(l, "a", "y");
  eq(l.map((x) => [x.yt, x.by, x.votes.length]), [["y", "b", 3]], "their vote moved: nobody left on the other, it goes; still whose it was");
  eq(wants(l, "d", "nope"), l, "one that isn't there: nothing");
  eq(wants(l, "c", one("y", 9))[0].votes.length, 3, "the same song put forward again: their vote, once");
  let full = l;
  for (let i = 0; i < 20; i++) full = wants(full, `p${i}`, one(`s${i}`, i));
  eq(full.length, MIDNIGHT.most, "so many at most");
  eq(ahead([]), null, "none: none");
});

test("the night's record: each song once, a new year's first still that when it played earlier too", () => {
  const r = (id: string, yt: string, first?: string) => ({ id, yt, text: yt, by: "a", style: "house", track: 0, at: 0, ...(first ? { first } : {}) }) as ReqView;
  const album = albumOf({ deck: { heard: [r("1", "x"), r("2", "y"), r("3", "x", "nye2027")] } } as Parameters<typeof albumOf>[0]);
  eq(album.map((x) => [x.id, x.first ?? null]), [["1", "nye2027"], ["2", null]], "once, and marked");
});

/** the same numbers each time */
const seq = (n = 7) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const kindsOf = (s: readonly string[]) => s[3].split(" ");

test("DJ 配歌 by the rules (when the AI can't): the kinds of songs in what people say, in the order they say it", () => {
  const says: [string, string][] = [
    ["爸妈也在，先吃饭再唱 K", "old slow ktv"],
    ["有几个老外", "en ktv"],
    ["女朋友生日，浪漫一点", "bday slow"],
    ["跳起来！", "party hot"],
    ["跨年夜，嗨一点", "nye party"],
    ["除夕年夜饭，一家老小，有小朋友", "cny kids"],
    ["粤语老歌", "yue old"],
    ["K-POP dance night", "kpop party"],
    ["dinner with my parents, then karaoke", "slow old ktv"],
    ["随便", "hot ktv"],
    ["", "hot ktv"],
    ["30 个人的摇滚生日", "rock bday"],
    ["失恋了，想哭", "sad slow"],
    ["两个人在家，安静一点", "slow"],
    ["结婚纪念日", "duet slow"],
    ["来点对唱", "duet ktv"],
    ["old English songs", "old en"],
    ["old friends coming over", "hot ktv"],
    ["打麻将", "hot ktv"],
    ["公司年会", "hot ktv"],
    ["一半老外一半中国人", "en zh"],
    ["old friends, 90s", "old ktv"],
    ["Chinese New Year with grandparents", "cny old"],
    ["my husband's birthday", "bday ktv"],
  ];
  for (const [words, want] of says) eq(moodsIn(words).join(" "), want, words);
  eq([planName("爸妈也在").zh, planName("a birthday").en], ["爸妈也会唱", "Birthday night"], "its name, after the first thing said");
  eq([planName("怀旧").zh, planName("爸妈爱听的老歌").zh, planName("摇滚生日").zh], ["老歌局", "爸妈也会唱", "寿星最大局"], "old songs without the parents aren't theirs; a birthday's a birthday");
  eq([onDay("新年派对", 12, 31), onDay("新年派对", 1, 28), onDay("中国新年", 12, 31)], ["跨年派对", "过年派对", "中国新年"], "which new year, by the day");
  for (const words of ["摇滚", "失恋", "中文歌", "爸妈也在", "有小朋友", "跨年", "生日", "圣诞", "过年", "老外朋友", "粤语", "k-pop", "对唱", "跳起来", "唱 K", "边吃边聊", "随便"])
    ok(planSay(words).zh.length <= 20 && planSay(words).en.length <= PLAN.say * 2 && !/[。.]$/.test(planSay(words).zh), `what the DJ says of it: one short line (${planSay(words).zh})`);
});

test("DJ 配歌 by the rules: always a whole list, no song twice, no more than two by one singer, none heard, a holiday's songs only on it", () => {
  for (let k = 1; k <= 40; k++)
    for (const words of ["爸妈也在，先吃饭再唱 K", "圣诞", "生日", "过年", "粤语", "kpop", "全家", "随便", "对唱"])
      for (const zh of [true, false]) {
        const avoid = new Set(DJ_SONGS.filter((_, i) => i % 7 === k % 7).map((s) => s[0]));
        const l = planOf(DJ_SONGS, words, zh, avoid, seq(k * 31));
        const by = new Map<string, number>();
        for (const s of l) by.set(s[2], (by.get(s[2]) ?? 0) + 1);
        const why = l.length !== PLAN.songs ? "short" : new Set(l).size !== l.length ? "twice" : Math.max(...by.values()) > 2 ? "one singer's" : l.some((s) => avoid.has(s[0])) ? "heard" : !words.includes("圣诞") && l.some((s) => kindsOf(s).includes("xmas")) ? "Christmas" : l.filter((s) => kindsOf(s).includes("bday")).length > 1 ? "birthdays" : "";
        if (why) return ok(false, `${words} (${k}): ${why}: ${l.map((s) => s[1]).join()}`);
      }
  const l = planOf(DJ_SONGS, "爸妈也在，先吃饭再唱 K", true, new Set(), seq());
  ok(l.slice(0, 3).every((s) => kindsOf(s).includes("old")) && l.slice(3, 6).every((s) => kindsOf(s).includes("slow")) && l.slice(6).every((s) => kindsOf(s).includes("ktv")), `each kind its share, in order: ${l.map((s) => s[1]).join()}`);
  ok(planOf(DJ_SONGS, "跳舞", false, new Set(), seq()).every((s) => !/\p{Script=Han}/u.test(s[1])), "on an English page, English songs first");
  ok(planOf(DJ_SONGS.slice(0, 3), "随便", true).length <= 3, "a short catalogue: what there is");
});

test("DJ 配歌 by the rules, for everyone who isn't a member: a singer by name, half and half, a quiet night, and no break-up song at a birthday", () => {
  const list = (words: string, zh = true, k = 1) => planOf(DJ_SONGS, words, zh, new Set(), seq(k * 17));
  const who = (words: string) => singersIn(DJ_SONGS, words).map((x) => x.a).join();
  eq([who("周杰伦和林俊杰"), who("放点周董"), who("some Jay Chou please"), who("霉霉专场"), who("BTS and BLACKPINK")], ["周杰伦,林俊杰", "周杰伦", "周杰伦", "Taylor Swift", "BTS,BLACKPINK"], "singers, by the names people use");
  eq([who("Lisa's birthday"), who("Taylor's birthday"), who("she's the dancing queen"), who("JJ's house"), who("Christmas in the journey")], ["", "", "", "", ""], "a guest's name, or a word that's a band's too: nobody");
  for (let k = 1; k <= 20; k++) {
    ok(list("周杰伦专场", true, k).every((s) => s[2] === "周杰伦"), "nothing but them");
    const some = list("来点五月天", true, k);
    ok(some.length === PLAN.songs && some.slice(0, 5).every((s) => s[2] === "五月天") && some.slice(5).every((s) => s[2] !== "五月天"), `most of it, first: ${some.map((s) => s[2]).join()}`);
    const both = list("爸妈也在，放点邓丽君", true, k);
    ok(both.slice(0, 4).every((s) => s[2] === "邓丽君") && both.slice(4).every((s) => kindsOf(s).includes("old")), "half theirs, half what else was said");
    const half = list("一半老外一半中国人", true, k);
    ok(half.length === PLAN.songs && half.every((s, i) => /\p{Script=Han}/u.test(s[1] + s[2]) === (i % 2 === 1)), `turn about: ${half.map((s) => s[1]).join()}`);
    ok(list("rainy day, coffee", false, k).every((s) => kindsOf(s).includes("slow") && kindsOf(s).includes("en")), "a quiet day in English");
    for (const words of ["女朋友生日", "结婚纪念日", "小朋友生日"]) ok(!list(words, true, k).some((s) => /分手|散|后来|体面|泡沫|离歌|演员|过火|冰雨/.test(s[1])), `${words}: ${list(words, true, k).map((s) => s[1]).join()}`);
    ok(list("失恋了", true, k).length === PLAN.songs && list("just broke up", false, k).length === PLAN.songs, "a whole list for a broken heart");
  }
  // what holds for the whole night holds for every song
  const every = (words: string, zh: boolean, ...kinds: string[]) => {
    for (let k = 1; k <= 20; k++) {
      const l = list(words, zh, k);
      if (l.length !== PLAN.songs || !l.every((s) => kinds.every((m) => kindsOf(s).includes(m)))) return ok(false, `${words}: all of it ${kinds.join(" and ")}: ${l.map((s) => `${s[1]} [${s[3]}]`).join(", ")}`);
    }
    ok(true, `${words}: all of it ${kinds.join(" and ")}`);
  };
  every("八十年代的老歌", true, "old");
  every("爸妈也在，先吃饭再唱 K", true, "old");
  every("英文老歌", true, "en", "old");
  every("粤语慢歌", true, "yue", "slow");
  every("来点对唱", true, "duet");
  every("跳起来", true, "party");
  every("K-pop 之夜", true, "kpop");
  every("old English songs", false, "en", "old");
  for (let k = 1; k <= 20; k++) {
    const both = list("爸妈喜欢老歌，年轻人喜欢韩流", true, k);
    ok(both.filter((s) => kindsOf(s).includes("old")).length === 4 && both.filter((s) => kindsOf(s).includes("kpop")).length === 4, "no song is both: half and half");
    const guests = list("老外朋友来家里", true, k).filter((s) => /\p{Script=Han}/u.test(s[1] + s[2])).length;
    ok(guests === 4, "guests who speak English have half of it, not all");
    ok(list("some Jay Chou please", false, k).every((s) => /\p{Script=Han}/u.test(s[1] + s[2])), "a Chinese singer on an English page: what goes with him is Chinese too");
    ok(list("30 个人的生日", true, k).filter((s) => kindsOf(s).includes("bday")).every((s) => !kindsOf(s).includes("kids")) && list("小朋友生日", true, k).some((s) => kindsOf(s).includes("bday") && kindsOf(s).includes("kids")), "the children's birthday song is for children");
    ok(!list("两个人在家，安静一点", true, k).some((s) => /分手|散|后来|体面|泡沫|离歌|演员|过火|冰雨|搁浅|认错/.test(s[1])), "two at home: nothing about breaking up");
  }
  const n = (words: string) => planName(words, DJ_SONGS);
  eq([n("周董专场").zh, n("some Jay Chou").en, n("喜欢 Taylor Swift").zh, n("周杰伦和 BTS").zh, n("BTS and BLACKPINK").en], ["周杰伦专场", "Jay Chou night", "Taylor Swift 专场", "周杰伦和 BTS", "BTS & BLACKPINK"], "named after them, as they were called");
  for (const words of ["周杰伦专场", "Taylor Swift and Lady Gaga", "付笛声"]) ok(Array.from(planSay(words, DJ_SONGS).zh).length <= PLAN.say && planSay(words, DJ_SONGS).en.length <= PLAN.say * 2, `short enough to say: ${planSay(words, DJ_SONGS).zh}`);
});
test("a song's name on the TV: whole, a little smaller, then its row to itself; cut only when it's a sentence", () => {
  eq(fitBeside(500, 200, 100, 20), { two: false, k: 1 }, "room for both: as big as they come");
  eq(fitBeside(300, 200, 100, 20), { two: false, k: 300 / 320 }, "a little too long: both a little smaller");
  eq(fitBeside(388, 368, 161, 20), { two: true, k: 0.8 }, "Uptown Funk, Mark Ronson: two rows, the name no bigger than its row's own size");
  eq(fitBeside(388, 600, 161, 20), { two: true, k: 388 / 600 }, "BIRDS OF A FEATHER: as big as the row takes");
  eq(fitBeside(388, 2000, 161, 20), { two: true, k: 0.5 }, "a sentence: half its size, then cut");
  eq(fitBeside(451, 200, 100, 20, true).two, true, "on two rows it stays there, more room or not (no jump while it's on)");
  eq(fitBeside(388, 600, 0, 20), { two: false, k: 388 / 600 }, "no singer known: one row");
  eq([fitBeside(0, 200, 100, 20), fitBeside(300, 0, 0, 20)], [{ two: false, k: 1 }, { two: false, k: 1 }], "not laid out yet: left alone");
  eq(fitAlone(170, 150, true), { two: false, k: 1 }, "up next, a short one");
  eq(fitAlone(170, 180, true), { two: false, k: 170 / 180 }, "seven characters: a little smaller");
  eq(fitAlone(170, 300, true), { two: true, k: 0.88 }, "longer: a second row");
  eq(fitAlone(560, 700), { two: false, k: 0.8 }, "a card over the video: one row");
});

test("自动续歌 from our own songs, no search spent: like the last few, not the singer just heard, nothing heard tonight, a holiday's only on it", () => {
  const heard = (...names: string[]) => names.map((t) => DJ_SONGS.find((s) => s[1] === t)!).map(([yt, text, artist]) => ({ yt, text, artist }));
  const share = (h: ReturnType<typeof heard>, zh: boolean, is: (s: (typeof DJ_SONGS)[number]) => boolean, m = 7, d = 1) => {
    const r = seq(99);
    let n = 0;
    for (let i = 0; i < 200; i++) if (is(pickKnown(DJ_SONGS, h, zh, m, d, r)!)) n++;
    return n / 200;
  };
  const kpop = heard("How You Like That", "Butter", "FANCY");
  ok(share(kpop, true, (s) => kindsOf(s).includes("kpop")) > 0.8, "after K-pop, K-pop");
  const old = heard("心太软", "甜蜜蜜", "爱拼才会赢");
  ok(share(old, false, (s) => kindsOf(s).includes("old")) > 0.6 && share(old, false, (s) => /\p{Script=Han}/u.test(s[1])) > 0.95, "after 怀旧, more of it, in Chinese, whatever the screen's language");
  ok(share([], false, (s) => !/\p{Script=Han}/u.test(s[1])) > 0.95, "nothing yet: the screen's language");
  ok(share(heard("晴天"), true, (s) => s[2] === "周杰伦") === 0, "not the singer just heard again");
  ok(share(old, true, (s) => old.some((h) => h.yt === s[0])) === 0, "none heard tonight");
  const day = (s: (typeof DJ_SONGS)[number]) => kindsOf(s).some((k) => ["xmas", "nye", "cny", "bday"].includes(k));
  ok(share(kpop, false, day) === 0 && share(heard("Last Christmas"), false, (s) => kindsOf(s).includes("xmas"), 1, 20) === 0, "a holiday's or a birthday's songs: not by itself out of season");
  eq(pickKnown(DJ_SONGS, DJ_SONGS.map(([yt, text, artist]) => ({ yt, text, artist })), true, 7, 1), null, "all of them heard: none (the song list, and a search)");
});

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
