/*
 * 真心话大冒险's dares played with a piece of another game (src/data/truthGuests.ts). Run with `npx tsx tests/guests.test.ts`
 *  1. The songs are ones 一起跳 lends (games/party-server/src/shared/act.ts), in its stage's colours and at their own speed, and none takes long.
 *  2. The cards: whole sentences in both languages, short enough for a card with a stage on it, and what each heat may ask.
 *  3. The drawings and the scenes: each has its card and what it needs, and every line of a scene can be read, said and heard. The song races: each
 *     card says whom, how many and what it costs, and what comes out of one is said in a line.
 *  4. What another phone names is one of them, or nothing.
 *  5. The site's pages may have 一起跳's page in a frame, and only there.
 */
import { existsSync } from "node:fs";
import { actOf } from "../../games/party-server/src/shared/act";
import { themeOf } from "../../games/party-server/src/shared/themes";
import { csp } from "../scripts/csp";
import { DARES, limitsOf } from "../src/data/truthDare";
import { FESTIVE, GUEST, WORLD } from "../src/data/truthFestive";
import { FX, TUNES } from "../src/data/dramaFoley";
import { isDress } from "../src/data/dramaSets";
import { asKnown, DANCE_SONGS, DRAW_ASKS, followed, forAll, GUEST_DARES, guestOf, GUESTS, PLAYS, racedSays, saysOf } from "../src/data/truthGuests";
import { SCRIPT_IDS, scriptOf } from "../src/data/truthPlays";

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
for (const id of songs) {
  const mine = DANCE_SONGS[id];
  const theme = themeOf(id);
  const act = actOf(id);
  const all = act ? (act.lessonMs + act.danceMs) / 1000 : 0;
  ok(!!act && all > 35 && all < 85, `${mine.name.en}: 一起跳 lends it, ${all.toFixed(0)} s of it`);
  ok(mine.a === theme.a && mine.b === theme.b && mine.neon === theme.neon, `${mine.name.en}: lit as on 一起跳's stage`);
  ok(!!act && Math.abs(mine.bpm - act.bpm) < 0.6, `${mine.name.en}: at its own speed (${mine.bpm}, ${act?.bpm})`);
  ok(existsSync(new URL(`../../games/party-server/assets/covers/${id}.webp`, import.meta.url)), `${mine.name.en}: its dancer has a picture`);
}

ok(songs.every((id) => !/[\u3400-\u9fff]/.test(DANCE_SONGS[id].name.en + DANCE_SONGS[id].by.en)), "in English nothing about a song is in Chinese");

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
const drinks = /喝|酒(?!店)|干杯|\b(drink|drinks|drinking|drank|wine|beer|sip)\b/i;
ok(!GUEST_DARES.some((c) => drinks.test(c.zh + c.en)), "none says to drink: 认罚 is whatever the table's penalty is");
ok(!GUEST_DARES.some((c) => /\d+\s*(秒|分钟|seconds?|minutes?)/.test(c.zh + c.en)), "none names a time: how long it takes is the other game's business");
ok(!GUEST_DARES.some((c) => c.heat === 1 && limitsOf(c.zh, "dare").includes("touch")), "the mild ones touch nobody");
for (const heat of [1, 2, 3] as const) {
  const kinds = new Set(GUEST_DARES.filter((c) => c.heat === heat).map((c) => c.guest.game));
  ok(["dance", "draw", "act", "tune", "freeze", "crack"].every((k) => kinds.has(k as "dance")), `heat ${heat}: from several games (${[...kinds].join(", ")})`);
}
ok(Object.values(GUESTS).every((g) => [g.name, g.brings, g.go, g.done].every((x) => x.zh && x.en)), "each game says its name, what it brings and what its button does, in both languages");

// 3. the drawings and the scenes
const cardsOf = (f: (g: (typeof GUEST_DARES)[number]["guest"]) => boolean) => GUEST_DARES.filter((c) => f(c.guest));
for (const what of ["word", "who", "own", "look", "skin", "back"]) ok(cardsOf((g) => g.game === "draw" && g.what === what).length, `a card to draw: ${what}`);
for (const ask of Object.keys(DRAW_ASKS)) ok(cardsOf((g) => g.game === "draw" && g.ask === ask).length === 1 && DRAW_ASKS[ask].zh.endsWith("？") && DRAW_ASKS[ask].en.endsWith("?"), `...and what the table is asked meanwhile: ${DRAW_ASKS[ask].en}`);
ok(Object.keys(PLAYS).sort().join() === [...SCRIPT_IDS].sort().join(), "every scene has a script, and every script a scene");
/** (as many as go on a phone's screen in large letters, and in two rows on the TV) */
const MOST = { zh: 36, en: 120 };
for (const id of SCRIPT_IDS) {
  const play = PLAYS[id];
  const name = play.name.en;
  const cards = cardsOf((g) => g.game === "act" && g.play === id);
  ok(cards.length > 0 && cards.every((c) => id === "faces" || id === "duel" || (c.zh + c.en).includes(play.name.zh) || c.zh.length > 0), `${name}: has a card (${cards.length})`);
  ok(existsSync(new URL(`../public/drama/${play.set === "pk" ? "pk" : `scene-${play.set}`}.webp`, import.meta.url)), `${name}: its set is there`);
  for (const heat of new Set(cards.map((c) => c.heat)))
    for (const seed of [1, 99, 1798733830100]) {
      const s = scriptOf(id, heat, seed)!;
      const wrong: string[] = [];
      if (s.lines.length < 2 || s.lines.length > 9 || s.turn > s.lines.length) wrong.push("its length");
      if (!s.tune.every((t) => Object.hasOwn(TUNES, t))) wrong.push(`the music (${s.tune})`);
      if (!!play.two !== s.lines.some((l) => l.by === 1)) wrong.push("who has lines in it");
      if (s.lines.some((l) => l.by >= s.roles.length)) wrong.push("a line nobody has");
      for (const r of s.roles) if (!r.name.zh || !r.name.en || (r.dress && !isDress(r.dress))) wrong.push(`a part (${r.name.en})`);
      for (const { say, fx, how } of s.lines) {
        if (fx && !Object.hasOwn(FX, fx)) wrong.push(`a sound nobody recorded (${fx})`);
        if (say.zh.length > MOST.zh || say.en.length > MOST.en) wrong.push(`too long (${say.zh.length}/${say.en.length} ${say.zh})`);
        // (brackets are for what to do: open and shut, with something said besides)
        if ((say.zh.match(/（/g) ?? []).length !== (say.zh.match(/）/g) ?? []).length || !say.zh.replace(/（[^）]*）/g, "").trim()) wrong.push(`its brackets (${say.zh})`);
        if ((say.en.match(/\(/g) ?? []).length !== (say.en.match(/\)/g) ?? []).length || !say.en.replace(/\([^)]*\)/g, "").trim()) wrong.push(`its brackets (${say.en})`);
        if (/[(),?!]/.test(say.zh) || /[，。！？（）]/.test(say.en)) wrong.push(`the other language's marks (${say.zh} / ${say.en})`);
        // anybody may play anybody
        if (/[他她]/.test(say.zh.replace(/他们|其他/g, "")) || /\b(he|she|him|her|his|hers)\b/i.test(say.en)) wrong.push(`a he or a she (${say.zh} / ${say.en})`);
        if (how && !(how.name.zh && how.name.en && how.tip.zh && how.tip.en)) wrong.push("how to say it");
      }
      ok(!wrong.length, `${name}, heat ${heat}: a script anybody can play (${wrong.join("; ") || `${s.lines.length} lines`})`);
    }
}
for (const id of ["faces", "duel"]) {
  const of = (seed: number, heat: 1 | 3 = 1) => scriptOf(id, heat, seed)!;
  const seeds = Array.from({ length: 60 }, (_, i) => 1798733830100 + i * 977);
  ok(seeds.every((s) => JSON.stringify(of(s)) === JSON.stringify(of(s))), `${PLAYS[id].name.en}: the same on every screen`);
  ok(new Set(seeds.map((s) => of(s).lines[0].say.zh)).size >= 5 && new Set(seeds.map((s) => of(s).lines[0].how!.name.zh)).size >= 8, "...and another every time");
  ok(seeds.every((s) => new Set(of(s, 3).lines.map((l) => l.how!.name.zh)).size === of(s, 3).lines.length && new Set(of(s, 3).lines.map((l) => l.say.zh)).size === 1), "one line, never twice the same way");
}
const lent = GUEST_DARES.map((c) => c.guest);
ok(lent.every((g) => Object.values(saysOf(g)).every((x) => !x || (x.zh && x.en))) && saysOf({ game: "draw", what: "look" }).won!.zh !== saysOf({ game: "draw", what: "word" }).won!.zh && saysOf({ game: "act", play: "duel" }).done.zh === PLAYS.duel.done!.zh, "each says how it went in its own words");
ok(lent.every((g) => followed(g) === (g.game === "draw" || g.game === "act") && !(followed(g) && forAll(g))), "the other screens follow a drawing and a scene from the phone they're on");
// (猜歌名)
for (const how of ["solo", "duel", "all"] as const) {
  const cards = cardsOf((g) => g.game === "tune" && g.how === how);
  const says = how === "solo" ? /两首.*(认罚)/ : how === "duel" ? /^和(对面|左边|右边)的人抢答猜歌名，一共三首。/ : /^全桌抢答猜歌名，一共三首！/;
  const en = how === "solo" ? /^(Name that tune! )?Three songs play\. (Get|Name) at least two/ : how === "duel" ? /^Race the person (across from you|on your (left|right)) to name three songs\. / : /^The whole table races to name three songs\. /;
  ok(cards.length && cards.every((c) => says.test(c.zh) && en.test(c.en) && /penalty\.$/.test(c.en)), `songs, ${how}: whom, how many, and what it costs (${cards.length})`);
}
ok(cardsOf((g) => g.game === "tune" && g.how === "duel").filter((c) => c.heat === 3).every((c) => c.zh.includes("你输了，") && !/输的人/.test(c.zh) && c.en.includes("If you lose, ")), "at the extreme heat only whoever drew it pays");
{
  const out = (how: "solo" | "duel" | "all", win: string[], lose: string[]) => [racedSays(how, { win, lose }, "zh"), racedSays(how, { win, lose }, "en")].join(" | ");
  ok(out("solo", ["A"], []) === " | ", "one alone: the usual words, two of three or not");
  ok(out("duel", ["A"], ["B"]) === "A 赢了，B 输了！ | A won, B lost!" && out("duel", ["A", "B"], []) === "打平了！ | It's a tie!" && out("duel", [], ["A", "B"]) === "一首都没人猜出来！ | Nobody got a single one!", "two: who won and who lost, level, or neither knew any");
  ok(out("all", ["A"], ["B", "C"]) === "没抢到：B、C | Didn't get one: B and C" && out("all", ["A"], ["B", "C", "D", "E"]) === "4\u00a0个人没抢到！ | 4 of you didn't get one!" && out("all", ["A", "B"], []) === "人人都抢到了！ | Everybody got one!", "everybody: whoever got none, by name while there are few");
}

// 4. what a phone may name
ok(JSON.stringify(guestOf({ game: "dance", song: "song-gee", more: 1 })) === '{"game":"dance","song":"song-gee"}' && JSON.stringify(guestOf({ game: "crack", song: "x" })) === '{"game":"crack"}', "one of them, and nothing else that came with it");
ok(lent.every((g) => JSON.stringify(guestOf({ ...g, more: 1 })) === JSON.stringify(g)), "every card's own is one");
ok(
  [
    null,
    7,
    "dance",
    {},
    { game: "dance" },
    { game: "dance", song: "toString" },
    { game: "dance", song: 5 },
    { game: "nope" },
    { game: "draw" },
    { game: "draw", what: "it" },
    { game: "draw", what: "own" },
    { game: "draw", what: "own", ask: "toString" },
    { game: "act" },
    { game: "act", play: "valueOf" },
    { game: "act", play: 3 },
    { game: "tune" },
    { game: "tune", how: "toString" },
  ].every((x) => guestOf(x) === null),
  "anything else is none",
);
ok(forAll({ game: "dance", song: "song-gee" }) && forAll({ game: "freeze" }) && !forAll({ game: "crack" }) && !forAll({ game: "topoff" }), "dances and 木头人 are for everybody, the other two for one phone");

// (a page opened before new pieces went up: what it can't play is a plain card for it)
{
  type V = Parameters<typeof asKnown>[0];
  const psy = { guest: { game: "dance", song: "song-gee" }, show: { guest: { game: "crack" } } } as V;
  const later = { guest: { game: "karaoke" }, show: { guest: { game: "act", play: "opera" } }, phase: "card" } as unknown as V & { phase: string };
  ok(asKnown(psy) === psy && asKnown({ show: null }).show === null, "what the page knows is left as it is");
  ok(!asKnown(later).guest && !asKnown(later).show && asKnown(later).phase === "card", "a piece from a newer version: the card is there, and nothing to play");
}

// 5. the frame it comes in
const frames = csp([]).match(/frame-src ([^;]+)/)?.[1].split(" ") ?? [];
ok(frames.includes("'self'"), `our own page may be framed in ours (${frames})`);

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
