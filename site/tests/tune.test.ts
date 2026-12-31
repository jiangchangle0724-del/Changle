/**
 * 猜歌名's records (Dec 21 2026): the hand-picked lists the crate plays, on a phone that has only that
 * record's few KB and on the rooms server that has every song; today's record; the shelf through the year.
 *
 *   npx tsx tests/tune.test.ts
 */
import { RECORD_IDS } from "../src/data/recordIds";
import { firstRec, CRATE, homeRecs, isList, LISTS, oneSided, poolOfRec, REC, recOf, shelf, twinOf, type ShelfOf } from "../src/data/records";
import { SONG_ROWS } from "../src/data/songs";
import { challengeCode, readChallenge } from "../src/party/tune/challenge";
import { dailyIds, dailySeed, DAILY_SONGS } from "../src/party/tune/daily";
import { looksOf, looksOfSeats } from "../src/party/tune/looks";
import { toCount } from "../src/lib/crowd";
import { SEAT_COLORS, type Hat } from "../src/shared/looks";
import type { SeatView } from "../src/shared/protocol";
import { decoysFor, fourTitles, fromRow, isPool, knowMates, knowRecord, matesOf, poolSize, samePool, singersOf, type Song, type SongRow } from "../src/shared/songs";

let failed = 0;
const ok = (cond: unknown, msg: string) => {
  console.log(`${cond ? "ok  " : "FAIL"} ${msg}`);
  if (!cond) failed++;
};

const ALL = SONG_ROWS.map(fromRow);
const AT = new Map(ALL.map((s, i) => [s.id, i]));
const known = new Set(Object.values(RECORD_IDS).flat());

ok(new Set(SONG_ROWS.map((r) => r[0])).size === SONG_ROWS.length, `the song list has every song once (${SONG_ROWS.length})`);
ok(CRATE.every((r) => r.zh && r.en && r.sub.zh && r.sub.en && /^#[0-9a-f]{6}$/.test(r.gel) && /^#[0-9a-f]{6}$/.test(r.deep)), "every record has both names, both lines and its two colours");
ok(CRATE.every((r) => r.kind || isPool(poolOfRec(r))), "every record plays something");
ok(LISTS.every((id) => samePool(`#${id}`) === `#${id}` && recOf("songs", `#${id}`).id === id), "a record's pool reads back as that record");
ok(samePool("#nothing") === null && samePool("#") === null, "a made-up record is no pool");
ok(recOf("songs", "@周杰伦").id === "singer" && recOf("songs", "zh:any:90s").id === "mix" && recOf("songs", "world:any").id === "classic" && recOf("melody", "").id === "box" && recOf("dj", "").id === "own", "every other pool has its record too");

/* what a phone gets, and what the server has: the same songs, the same four titles */
type Mates = { of: Record<string, number[]>; rows: SongRow[] };
for (const id of LISTS) {
  const phone = ((await import(`../src/data/records/${id}.ts`)) as { default: SongRow[] }).default;
  const mates = ((await import(`../src/data/mates/${id}.ts`)) as { default: Mates }).default;
  const songs = phone.map(fromRow);
  const same = phone.length === RECORD_IDS[id].length && phone.every((r, i) => r[0] === RECORD_IDS[id][i] && JSON.stringify(r) === JSON.stringify(SONG_ROWS[AT.get(r[0])!]));
  const inOrder = songs.every((s, i) => !i || AT.get(songs[i - 1].id)! < AT.get(s.id)!);
  knowRecord(id, RECORD_IDS[id]);
  const by = new Map([...songs, ...mates.rows.map(fromRow)].map((s) => [s.id, s]));
  const show = (four: Song[]) => four.map((s) => `${s.id}|${s.t}|${s.a}|${s.ae}`).join("\n");
  let agree = 0;
  let four = 0;
  let theirs = 0;
  const some = songs.filter((_, i) => i % Math.max(1, Math.floor(songs.length / 24)) === 0);
  for (const hard of [false, true])
    for (const s of some) {
      const seed = 1000 + s.id;
      knowMates((x) => matesOf(x, ALL, (k) => known.has(k)));
      const server = fourTitles(s, ALL, seed, hard, `#${id}`);
      knowMates((x) => (mates.of[x.id] ?? []).map((k) => by.get(k)!));
      const mine = fourTitles(s, songs, seed, hard, `#${id}`);
      if (show(server) === show(mine)) agree++;
      if (new Set(mine.map((x) => x.t.toLowerCase())).size === 4 && mine.some((x) => x.id === s.id)) four++;
      if (hard && mine.every((x) => singersOf(x.a).some((n) => singersOf(s.a).includes(n)))) theirs++;
    }
  ok(same && inOrder, `${id}: a phone's ${phone.length} songs are the server's, in its order`);
  ok(phone.length >= (id === "hits" ? 100 : 20), `${id}: enough songs for a night`);
  ok(agree === some.length * 2 && four === some.length * 2, `${id}: the same four titles on a phone and on the server, easy and hard`);
  // (a record of one-song singers, carols or nursery songs, fills up with the record's other titles)
  // (the English twins have more of those; an orchestra has none)
  const least = id === "classic-en" ? 0 : /^(xmas|cny|viral|screen|kids|throwback|nye)|-en$/.test(id) ? 0.3 : 0.7;
  ok(theirs >= some.length * least, `${id}: hard, the four are the singer's own (${theirs} of ${some.length})`);
  // (one song by two singers, or two songs of one name: a night deals the title once)
  ok(poolSize(songs, `#${id}`) >= songs.length * (id === "cny" ? 0.8 : 0.95), `${id}: hardly a title twice`);
}
{
  const s = ALL.find((x) => RECORD_IDS.hits.includes(x.id))!;
  knowRecord("hits", RECORD_IDS.hits);
  ok(decoysFor(s, ALL, Math.random, false, "#hits").every((d) => RECORD_IDS.hits.includes(d.id)), "easy, the wrong titles are from the same record: songs the table knows too");
}

/* today's record */
{
  const ids = RECORD_IDS.hits;
  const a = dailyIds(ids, "2026-12-21");
  ok(a.length === DAILY_SONGS && new Set(a).size === DAILY_SONGS && a.join() === dailyIds(ids, "2026-12-21").join(), "today's five: the same for everyone");
  const seen = new Set<number>();
  const days = Math.floor(ids.length / DAILY_SONGS);
  for (let d = 0; d < days; d++) {
    const key = new Date(Date.UTC(2026, 11, 1 + d)).toISOString().slice(0, 10);
    for (const id of dailyIds(ids, key)) seen.add(id);
  }
  ok(seen.size === days * DAILY_SONGS, `${days} days before a song comes round again`);
  ok(dailySeed("2026-12-21") !== dailySeed("2026-12-22"), "and a shuffle of its own each day");
}

/* a record sent on as a challenge */
{
  const c = { pool: "#ktv", quiz: true, hard: true, snap: false, seed: 77, name: "小美", pts: [3, 0, 2], ids: RECORD_IDS.ktv.slice(0, 3) };
  ok(JSON.stringify(readChallenge(challengeCode(c))) === JSON.stringify(c), "a record goes into a challenge link and comes back out");
}

/* the shelf through the year */
{
  const on = (d: string, zh = true, daily = true, group = false, more: ShelfOf = {}) => shelf(zh, new Date(`${d}T12:00:00`), { daily, group, ...more }).map((r) => r.id);
  const twins = CRATE.filter((r) => r.id.endsWith("-en")).length;
  ok(on("2026-12-21").slice(0, 3).join() === "daily,hits,xmas" && firstRec(true) === "hits" && !on("2026-12-21").includes("cny"), "December: it opens at 人人会唱, today's record on its left and 圣诞 on its right");
  ok(on("2027-02-06")[2] === "cny" && !on("2027-02-06").includes("xmas"), "New Year: 新年 there instead");
  ok(on("2026-12-21")[3] === "nye" && on("2026-12-31")[2] === "nye" && on("2027-01-03")[2] === "nye" && !on("2026-12-31").includes("xmas") && !on("2027-01-04").includes("nye") && !on("2026-12-19").includes("nye"), "跨年: from Dec 20, after 圣诞, then in its place, and over into January");
  ok(!on("2027-06-01").some((x) => x === "xmas" || x === "nye" || x === "cny") && on("2027-06-01").length === CRATE.length - twins - 4 && !on("2027-06-01").includes("ours") && !on("2027-06-01").some((x) => x.endsWith("-en")), "the rest of the year none of them, and everything else is there, once");
  ok(on("2027-06-01", false).slice(0, 3).join() === "daily,hits-en,en" && firstRec(false) === "hits-en" && new Set(on("2027-06-01", false)).size === on("2027-06-01", false).length, "an English phone starts at its own Everybody Knows, then Pop Hits");
  ok(on("2027-06-01", true, false)[1] === "hits" && !on("2027-06-01", true, false).includes("daily") && on("2027-06-01", true, false).length === CRATE.length - twins - 5, "without the record of the day there's still one on either side");
  ok(on("2026-12-24", true, true, true).slice(0, 3).join() === "ours,hits,xmas" && on("2026-12-24", true, true, true).includes("daily") && on("2026-12-24", false, false, true).slice(0, 2).join() === "ours,hits-en", "with enough of them to guess whose: a song from each on its left, in place of the day's, which is for one");
  ok(CRATE.filter((r) => isList(r.id)).length === LISTS.length, "every list is on the shelf");

  /* whose songs they are: what a phone that reads no Chinese is offered, it can sing along to */
  const L = new Map(ALL.map((s) => [s.id, s]));
  const chinese = (id: string) => (RECORD_IDS[id as keyof typeof RECORD_IDS] ?? []).filter((n) => [0, 2].includes(L.get(n)!.l) || /[\u3400-\u9fff]/.test(L.get(n)!.t.split(" · ").pop()!));
  for (const day of ["2026-12-24", "2026-12-30", "2027-02-06", "2027-06-01"]) {
    const en = shelf(false, new Date(`${day}T12:00:00`), { group: true, table: true });
    ok(
      en.filter((r) => isList(r.id) && r.of !== "zh" && r.id !== "jpop").every((r) => chinese(r.id).length === 0) && en.findIndex((r) => r.of === "zh") > 15,
      `an English shelf on ${day}: not one Chinese song but on the ones that say so, and those are at the back`,
    );
    ok(new Set(en.map((r) => r.en)).size === en.length, `and no two on it with the same name`);
    const zh = shelf(true, new Date(`${day}T12:00:00`), { group: true, table: true });
    ok(new Set(zh.map((r) => r.zh)).size === zh.length && zh[2 + zh.filter((r) => r.season).length].id === "both", `a Chinese table on ${day}: what a foreign friend knows too comes right after the season's`);
  }
  ok(LISTS.filter((id) => id.endsWith("-en") || id === "both").every((id) => chinese(id).length === 0 && RECORD_IDS[id].length >= 45), "the English lists have no Chinese song, and enough of their own");
  ok(CRATE.filter((r) => r.of === "zh" && isList(r.id)).every((r) => /C-Pop|Chin|Canto|Mando|Asia|Lunar/.test(r.en)), "and a Chinese one says so in its English name");
  ok(new Set(CRATE.map((r) => r.en)).size === CRATE.length && new Set(CRATE.map((r) => r.zh)).size === CRATE.length, "no two records of one name, in either language");
  ok(homeRecs(["ko-KR", "en-US"]).join() === "kpop" && homeRecs(["en-CA", "zh-Hans-CN", "ja"]).join() === "hits,jpop" && homeRecs(["zh-HK"]).join() === "canto" && homeRecs(["fr-CA"]).join() === "", "a second language the phone reads");
  ok(on("2027-06-01", false, true, false, { reads: ["ko-KR"] })[2] === "kpop" && on("2027-06-01", false, true, false, { reads: ["en-CA", "zh-CN"] })[2] === "hits" && on("2027-06-01", true, true, false, { reads: ["zh-CN"] })[2] === "ktv", "brings that record up front");
  ok(on("2027-06-01", true, false, true, { on: "hits-en" })[2] === "hits-en" && on("2027-06-01", false, false, true, { on: "love" })[2] === "love" && on("2027-06-01", false, false, true, { on: "kpop" }).filter((x) => x === "kpop").length === 1, "what somebody else's phone put on is there, once");
  ok(twinOf("hits", false) === "hits-en" && twinOf("hits-en", true) === "hits" && twinOf("kpop", false) === "kpop" && twinOf("both", true) === "both" && twinOf("en", true) === "en" && CRATE.every((r) => twinOf(twinOf(r.id, false), true) === r.id.replace(/-en$/, "")), "a page turned to the other language has the same record in it");
  ok(firstRec("both") === "both" && firstRec("zh") === "hits" && firstRec("en") === "hits-en", "and a table of both opens at what both know");
  ok(oneSided(REC.hits, true) && oneSided(REC["hits-en"], false) && !oneSided(REC.both, true) && !oneSided(REC.kpop, true) && !oneSided(REC.en, true), "a record only one side of the table knows");
}

/* how everyone looks */
{
  const bare = Array.from({ length: 15 }, (_, i) => ({ id: `p${i * 7}` }));
  const july = new Date("2027-07-01T12:00:00");
  const summer = looksOf(bare, july);
  const hats = [...summer.values()].map((l) => l.hat);
  ok(new Set([...summer.values()].map((l) => l.color)).size === 15, "fifteen on one phone: nobody the same colour");
  ok(new Set(hats.slice(0, 14)).size === 14 && !hats.includes("santa") && !hats.includes("ram"), "and something else on every head, nothing out of season");
  ok([...looksOf(bare, new Date("2026-12-24T12:00:00")).values()].filter((l) => l.hat === "santa").length === 7, "at Christmas every other one in the red hat");
  const crew = toCount([], 6, "zh");
  const same = looksOf(crew, july);
  ok(crew.every((p) => same.get(p.id)!.c === p.c && same.get(p.id)!.hat === p.h && same.get(p.id)!.color === SEAT_COLORS[p.c!]), "the colour and the hat they have on the home page");
  const mixed = looksOf([{ id: "a", c: 7, h: "chef" }, { id: "b" }, { id: "c" }], july);
  ok(mixed.get("a")!.hat === "chef" && mixed.get("b")!.hat !== "chef" && mixed.get("c")!.hat !== "chef" && mixed.get("b")!.hat !== mixed.get("c")!.hat, "and whoever has none is dealt one nobody there wears");
  const seat = (id: string, c: number, h?: Hat): SeatView => ({ id, name: id, on: true, c, h });
  const table = looksOfSeats([seat("a", 4), seat("b", 9, "chef"), seat("c", 2, "cat")], "a", new Date("2027-07-01T12:00:00"));
  ok(table.get("a")!.crown === true && table.get("a")!.prop === "crown" && table.get("a")!.c === 4 && !table.get("b")!.crown, "a table: the host has the crown, everyone their seat's colour");
  ok(table.get("b")!.hat === "chef" && table.get("c")!.hat === "cat" && table.get("c")!.prop === "cat", "and what they picked to wear");
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
