/*
 * 真心话大冒险's dares played with a piece of another game (src/data/truthGuests.ts). Run with `npx tsx tests/guests.test.ts`
 *  1. The songs are the ones 一起跳 has a short turn of (games/party-server/src/shared/bits.ts), under its own names and colours.
 *  2. The cards: whole sentences in both languages, short enough for a card with a stage on it, and what each heat may ask.
 *  3. What another phone names is one of them, or nothing.
 *  4. The site's pages may have 一起跳's page in a frame, and only there.
 */
import { existsSync } from "node:fs";
import { BIT_SONGS } from "../../games/party-server/src/shared/bits";
import { songById } from "../../games/party-server/src/shared/songs";
import { themeOf } from "../../games/party-server/src/shared/themes";
import { csp } from "../scripts/csp";
import { DARES, limitsOf } from "../src/data/truthDare";
import { FESTIVE, GUEST, WORLD } from "../src/data/truthFestive";
import { DANCE_SONGS, forAll, GUEST_DARES, guestOf, GUESTS } from "../src/data/truthGuests";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

// 1. the songs
const songs = Object.keys(DANCE_SONGS);
ok([...songs].sort().join() === [...BIT_SONGS].sort().join(), `${songs.length} songs, the ones 一起跳 can lend (only here: ${songs.filter((s) => !BIT_SONGS.includes(s))}; only there: ${BIT_SONGS.filter((s) => !DANCE_SONGS[s])})`);
for (const id of songs) {
  const mine = DANCE_SONGS[id];
  const theirs = songById(id)!;
  const theme = themeOf(id);
  ok(mine.a === theme.a && mine.b === theme.b && mine.neon === theme.neon, `${mine.name.en}: lit as on 一起跳's stage`);
  ok(Math.abs(mine.bpm - theirs.bpm) < 0.6, `${mine.name.en}: at its own speed (${mine.bpm}, ${theirs.bpm})`);
  ok(existsSync(new URL(`../../games/party-server/assets/covers/${id}.webp`, import.meta.url)), `${mine.name.en}: its dancer has a picture`);
}

// 2. the cards
ok(GUEST.dare === GUEST_DARES && !GUEST.truth.length && !GUEST.secret.length, "they are dares, all of them");
ok(songs.every((id) => GUEST_DARES.some((c) => c.guest.game === "dance" && c.guest.song === id)), "every song has a card");
const others = [...DARES, ...FESTIVE.dare, ...WORLD.dare];
ok(new Set(GUEST_DARES.map((c) => c.zh)).size === GUEST_DARES.length && new Set(GUEST_DARES.map((c) => c.en)).size === GUEST_DARES.length && !GUEST_DARES.some((c) => others.some((o) => o.zh === c.zh || o.en === c.en)), "no two alike, and none the pile has already");
const wrong = GUEST_DARES.filter((c) => !/[。！？”]$/.test(c.zh) || !/[.!?”]$/.test(c.en) || c.zh.trim() !== c.zh || c.en.trim() !== c.en);
ok(!wrong.length, `whole sentences in both languages (${wrong.map((c) => c.en)})`);
const long = GUEST_DARES.filter((c) => c.zh.length > 55 || c.en.length > 168);
ok(!long.length, `short enough to read under the stage on the card (${long.map((c) => `${c.zh.length}/${c.en.length} ${c.zh}`)})`);
for (const c of GUEST_DARES) {
  if (c.guest.game !== "dance") continue;
  const song = DANCE_SONGS[c.guest.song];
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
  if (!plain(c.zh).includes(plain(song.name.zh)) && !/Y、M、C、A/.test(c.zh)) ok(false, `the card names the song it brings (${c.zh})`);
  if (!plain(c.en).includes(plain(song.name.en)) && !/Y, M, C, A/.test(c.en)) ok(false, `...in English too (${c.en})`);
  if (!!song.cny !== (c.season === "cny")) ok(false, `a New Year song on New Year's nights, and only then (${c.zh})`);
}
const drinks = /喝|酒|干杯|\b(drink|drinks|drinking|drank|wine|beer|sip)\b/i;
ok(!GUEST_DARES.some((c) => drinks.test(c.zh + c.en)), "none says to drink: 认罚 is whatever the table's penalty is");
ok(!GUEST_DARES.some((c) => /\d+\s*(秒|分钟|seconds?|minutes?)/.test(c.zh + c.en)), "none names a time: how long it takes is the other game's business");
ok(!GUEST_DARES.some((c) => c.heat === 1 && limitsOf(c.zh, "dare").includes("touch")), "the mild ones touch nobody");
for (const heat of [1, 2, 3] as const) {
  const kinds = new Set(GUEST_DARES.filter((c) => c.heat === heat).map((c) => c.guest.game));
  ok(kinds.has("dance") && kinds.has("freeze") && kinds.has("crack"), `heat ${heat}: from several games (${[...kinds].join(", ")})`);
}
ok(Object.values(GUESTS).every((g) => [g.name, g.brings, g.go, g.done].every((x) => x.zh && x.en)), "each game says its name, what it brings and what its button does, in both languages");

// 3. what a phone may name
ok(JSON.stringify(guestOf({ game: "dance", song: "song-gee", more: 1 })) === '{"game":"dance","song":"song-gee"}' && JSON.stringify(guestOf({ game: "crack", song: "x" })) === '{"game":"crack"}', "one of them, and nothing else that came with it");
ok([null, 7, "dance", {}, { game: "dance" }, { game: "dance", song: "toString" }, { game: "dance", song: 5 }, { game: "nope" }].every((x) => guestOf(x) === null), "anything else is none");
ok(forAll({ game: "dance", song: "song-gee" }) && forAll({ game: "freeze" }) && !forAll({ game: "crack" }) && !forAll({ game: "topoff" }), "dances and 木头人 are for everybody, the other two for one phone");

// 4. the frame it comes in
const frames = csp([]).match(/frame-src ([^;]+)/)?.[1].split(" ") ?? [];
ok(frames.includes("'self'"), `our own page may be framed in ours (${frames})`);

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
