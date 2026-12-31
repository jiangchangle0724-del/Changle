/*
 * 国王游戏 on one phone (src/party/king/) and its orders (src/data/king.ts). Online it's the rooms
 * server's rules (tests/engine.test.ts). Run with `npx tsx tests/king.test.ts`
 *  1. A hand: one crown, a number each for the rest, one number over, and that one is the king's own.
 *  2. The crown goes round: whoever has worn it less is likelier, nobody is ever certain.
 *  3. The orders: enough of each heat, their blanks and pictures right, nothing unsafe.
 *  4. Three to choose from: never two alike, at the table's own heat, none again too soon; now and then one's a dance.
 *  5. An order's words with numbers and with names in them, in both languages.
 *  6. Fifteen people, fifteen colours.
 *  7. A screen that can't keep up is found out in seconds, and one hiccup isn't one.
 */
import { existsSync, readdirSync } from "node:fs";
import { COMMANDS, commandText, fateText, HEATS, offerThree, ownText, poolFor, seasonOf, type Season } from "../src/data/king";
import { danceById, DANCES, danceText } from "../src/data/kingDance";
import { HOT } from "../src/data/kingHot";
import { PLACES } from "../src/data/kingWorld";
import { durationOf } from "../src/lib/duration";
import { bitsOf, linesOf, pieces, plainWords } from "../src/party/king/words";
import { makePace } from "../src/party/king/stage/pace";
import { dealHand, holderOf, kingOf, most } from "../src/party/king/table";
import { byHat, dress, letters, PEOPLE, spread, WEARS } from "../src/party/king/who";
import { HATS } from "../src/shared/looks";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

// 1. a hand
let good = true;
for (let k = 0; k < 400; k++) {
  const n = 3 + (k % 13);
  const h = dealHand(people(n), {}, rand);
  const held = Object.values(h.holds);
  const nums = [...held.filter((x): x is number => x !== "king"), h.spare].sort((a, b) => a - b);
  if (held.filter((x) => x === "king").length !== 1 || nums.join() !== people(n).map((_, i) => i + 1).join()) good = false;
  if (holderOf(h, h.spare) !== kingOf(h)) good = false;
  if (nums.some((x) => !holderOf(h, x))) good = false;
}
ok(good, "3 to 15 people: one crown, numbers 1 to n, each with someone, and the one left over is the king's");
ok(holderOf(dealHand(people(4), {}, rand), 9) === null, "a number that isn't there is nobody's");

// 2. the crown goes round
const worn: Record<string, number> = {};
for (let k = 0; k < 300; k++) {
  const id = kingOf(dealHand(people(5), worn, rand))!;
  worn[id] = (worn[id] ?? 0) + 1;
}
const each = people(5).map((id) => worn[id] ?? 0);
ok(Math.max(...each) - Math.min(...each) <= 8, `300 rounds of five: ${each.join(" ")}`);
let again = 0;
for (let k = 0; k < 400; k++) if (kingOf(dealHand(people(4), { p0: 1 }, rand)) === "p0") again++;
ok(again > 20 && again < 110, `the king of a moment ago can be king again, seldom (${again} of 400)`);
ok(most({ a: 2, b: 3, c: 3 }).ids.join() === "b,c" && most({}).n === 0, "most of something, ties and all");

// 3. the orders
ok(COMMANDS.length >= 700 && new Set(COMMANDS.map((c) => c.id)).size === COMMANDS.length, `${COMMANDS.length} orders, each with an id of its own`);
ok(new Set(COMMANDS.map((c) => c.zh)).size === COMMANDS.length && new Set(COMMANDS.map((c) => c.en)).size === COMMANDS.length, "no order twice");
for (const h of HEATS) ok(poolFor(h, 3).length >= 60, `heat ${h}: ${poolFor(h, 3).length} to draw from`);
const blanks = (s: string) => ["{a}", "{b}", "{c}"].filter((x) => s.includes(x)).length;
const words = COMMANDS.flatMap((c) => [c, ...(c.custom ? [c.custom] : [])].map((t) => ({ c, t })));
ok(words.every(({ c, t }) => blanks(t.zh) === (c.all ? 0 : c.people) && blanks(t.en) === (c.all ? 0 : c.people)), "every order has the blanks it says, in both languages");
ok(words.every(({ t }) => t.zh.length <= 52 && t.en.length <= 125), "short enough to read out");
ok(COMMANDS.filter((c) => c.heat === 1).every((c) => !c.custom && !/喝|酒|杯|抱|牵手|按摩|捏肩/.test(c.zh)), "a mild order has nobody drink or hold anybody");
const says = (zh: RegExp, en: RegExp, list = words) => list.filter(({ t }) => zh.test(t.zh) || en.test(t.en)).map(({ c }) => c.id);
const none = (bad: string[], msg: string) => ok(!bad.length, `${msg} ${bad.slice(0, 6).join(" ")}`);
none(says(/憋气|一口干|干杯|背着|公主抱|抱起来|灌醉/, /hold (their|your) breath|\bdown(s|ed)? (it|the|your|a) (glass|drink|beer|shot)|piggyback|carry|get (them|someone|her|him) drunk/i), "nothing with held breath, a downed glass or lifting anyone, at any heat");
none(says(/蒙上?眼|脱/, /blindfold|\bstrip\b|take(s)? off .*(jacket|sock|shirt)/i, words.filter(({ c }) => c.heat < 3)), "blindfolds and a jacket off are for 特辣 only");
// how far 特辣 goes (kingHot.ts): kisses, laps and a jacket off, never what's under the clothes, sex, pain or anyone under age
none(says(/胸|乳|下体|私处|裆|大腿内侧|裸|脱光|脱(衣服|裤|上衣|内)|做爱|上床|高潮|自慰|口交(?!杯)|呻吟|扇耳光|掐|鞭(?!炮)/, /breast|nipple|chest|crotch|genital|groin|naked|nude|topless|undress|have sex|make love|orgasm|moan|masturbat|slap (him|her|them)|choke|hurt/i), "nothing under the clothes, no sex and no pain");
none(says(/学生|高中|初中|校服|未成年|少女|少年|小孩|小朋友|萝莉|正太|岁/, /student|high school|schoolgirl|schoolboy|teenage|\bteens?\b|\bminor\b|underage|\bkids?\b|child|years old/i, words.filter(({ c }) => c.heat === 3)), "and nobody under age in it");
none(says(/拍(下来|照|视频)|录(像|下来|视频)|发(抖音|小红书|朋友圈)/, /take (a|the) (photo|picture|video)|film (it|them)|record (it|them)|post (it|them)/i, words.filter(({ c }) => /^([a-z]{2}|w)-/.test(c.id))), "nobody takes pictures of the bold ones");
ok(COMMANDS.every((c) => existsSync(new URL(`../public/art/v1/thumb/${c.toy}.webp`, import.meta.url))), "every order's picture is there");
// (a picture of somebody else's phone is as far as it goes: nobody outside the room hears from them)
ok(COMMANDS.every((c) => !/给.{0,6}(发|打电话)|群发|发朋友圈/.test(c.zh.replace(/发给暗恋对象的开场白|假装打给/, "")) && !/\b(texts?|sends?|calls?|posts?) (them|him|her|their|a friend)\b/i.test(c.en.replace("pretends to call their crush", ""))), "and nobody outside the room gets a message");

// where one comes from (kingWorld.ts): every one says so, its flag is there, and the world is a big one
const abroad = COMMANDS.filter((c) => c.from);
ok(abroad.length >= 130 && COMMANDS.filter((c) => c.id.startsWith("w-")).every((c) => c.from), `${abroad.length} orders say which country they come from, from ${new Set(abroad.map((c) => c.from!.flag)).size} of them`);
ok(abroad.every((c) => existsSync(new URL(`../public/art/flags/${c.from!.flag}.svg`, import.meta.url)) && c.from!.place.zh && c.from!.place.en && c.from!.name.zh.length <= 9 && c.from!.name.en.length <= 28), "with its flag, the place and what it's called there, short enough for a card");
ok(Object.values(PLACES).every((p) => abroad.some((c) => c.from!.place.zh === p.zh)), "no country on the list without an order");
ok(HEATS.every((h) => abroad.filter((c) => c.heat === h).length >= 30), "and there are some for every table, the family's too");
ok(HOT.length >= 400 && HOT.every(([id]) => COMMANDS.find((c) => c.id === id)?.heat === 3), `${HOT.length} new ones for 特辣`);

// 天意: every way the reels can stop reads well, is short enough, stays within its heat and says one time in both languages
const fates = COMMANDS.filter((c) => c.fate);
const turns = fates.flatMap((c) => {
  const { reels } = c.fate!;
  const all = reels.reduce<number[][]>((sets, reel) => sets.flatMap((set) => reel.map((_, i) => [...set, i])), [[]]);
  return all.map((at) => ({ c, t: fateText(c.fate!, at) }));
});
ok(fates.length === 12 && turns.length > 2500 && new Set(turns.map(({ t }) => t.zh)).size === turns.length, `${fates.length} orders left to the reels come out ${turns.length} ways, no two alike`);
const wrong = turns.filter(({ c, t }) => /\{[xyz]\}/.test(t.zh + t.en) || blanks(t.zh) !== c.people || blanks(t.en) !== c.people || t.zh.length > 52 || t.en.length > 125 || (durationOf(t) === null) !== !/秒/.test(t.zh) || /  |,,|\. \./.test(t.en));
ok(!wrong.length, `each with its blanks, short enough, and its time read right ${wrong.slice(0, 3).map(({ t }) => `${t.zh} / ${t.en}`).join(" | ")}`);
none(says(/憋气|一口气|一口干|干杯|喝|酒(?!店)|背着|公主抱|抱起来|灌醉|胸|乳|下体|私处|裆|裸|脱|做爱|上床|高潮|呻吟|掐|鞭|学生|孩|少女|少年/, /breath|drink|sip|carry|breast|nipple|chest|crotch|naked|nude|undress|have sex|make love|moan|slap|choke|hurt|student|\bkids?\b|child|teen/i, turns), "and nothing in any of them that isn't in the others");
none(says(/抱|牵|亲|吻|咬|舔|摸|搂|贴|喂/, /kiss|hug|hold(s|ing) hands|bite|lick|stroke|feed|cheek/i, turns.filter(({ c }) => c.heat === 1)), "a family's reels have nobody touch");
ok(HEATS.every((h) => fates.filter((c) => c.heat === h).length >= 3), "three or more at every heat");
const wide = fates.flatMap((c) => c.fate!.reels.flat()).filter((t) => t.zh.length > 10 || t.en.length > 28);
ok(!wide.length, `what's on a reel goes on one line of a phone ${wide.map((t) => t.en).join(", ")}`);

// 4. three to choose from
let fine = true;
let hot = 0;
const used: string[] = [];
for (let k = 0; k < 240; k++) {
  const heat = HEATS[k % 3];
  const three = offerThree(heat, 3, used, rand);
  if (three.length !== 3 || new Set(three.map((c) => c.id)).size !== 3) fine = false;
  if (!three.some((c) => c.people === 1) || !three.some((c) => c.people > 1)) fine = false;
  if (three.filter((c) => c.heat === heat).length < 2) fine = false;
  if (heat === 1 && three.some((c) => c.heat !== 1)) fine = false;
  hot += three.filter((c) => c.heat === heat).length;
  used.push(three[0].id);
  used.splice(0, Math.max(0, used.length - 60));
}
ok(fine, `always three, no two alike, one for a single number, at least two at the table's heat (${Math.round((hot / 720) * 100)}% of them)`);
// a hot table's three: of three different sorts, and about every other time one of them from another country
const sort = (id: string) => /^([a-z]{2}|w)-/.exec(id)?.[1] ?? id;
for (const heat of HEATS) {
  let same = 0;
  let from = 0;
  const had: string[] = [];
  for (let k = 0; k < 60; k++) {
    const three = offerThree(heat, 3, had, rand);
    if (new Set(three.map((c) => sort(c.id))).size !== 3) same++;
    if (three.some((c) => c.from)) from++;
    had.push(three[0].id);
  }
  ok(same === 0 && from >= 18 && from <= 42, `heat ${heat}: never two of a sort, and ${from} times in sixty one from abroad`);
}
// sixty rounds a night and nothing comes back, neither what was given nor what was passed over
const night: string[] = [];
let twice = 0;
for (let k = 0; k < 60; k++) {
  const three = offerThree(3, 3, night, rand, "xmas");
  twice += three.filter((c) => night.includes(c.id) && !c.fate).length;
  night.push(...three.map((c) => c.id));
}
ok(twice === 0, `sixty rounds at 特辣, ${night.length} orders seen, none of them twice (but for 天意, which is another one every time)`);
// next week, the same friends: what they've heard before waits until there's nothing new, then the longest ago comes first
const heard: string[] = [];
const back: number[] = [];
for (let week = 0; week < 12; week++) {
  const tonight: string[] = [];
  let n = 0;
  for (let k = 0; k < 30; k++) {
    const three = offerThree(3, 3, tonight, rand, undefined, heard);
    n += three.filter((c) => heard.includes(c.id)).length;
    tonight.push(...three.map((c) => c.id));
    // (met.ts: one left to the reels isn't remembered, nor a turn of another game: it's another one every time)
    if (!three[0].fate && !three[0].play) heard.push(three[0].id);
  }
  back.push(n);
}
ok(back.slice(0, 8).every((n) => n === 0) && back.every((n) => n < 30), `twelve nights of thirty rounds at 特辣: how many of ninety had been heard on another night: ${back.join(" ")}`);
const mildOnes = poolFor(1, 3).map((c) => c.id);
let late = 0;
for (let k = 0; k < 60; k++) late += offerThree(1, 3, [], rand, undefined, mildOnes).filter((c) => !c.from && !c.fate && !c.dance && !c.play && mildOnes.indexOf(c.id) > 50).length;
ok(late === 0, "a table that has heard every mild one gets those from longest ago");
// a night with orders of its own: one of the three is the night's, as long as there are any new ones
const at = (date: string) => seasonOf(Date.parse(`${date}:00-07:00`));
ok(
  [at("2026-12-18T23:59"), at("2026-12-19T00:00"), at("2026-12-26T23:59"), at("2026-12-27T00:00"), at("2026-12-28T00:00"), at("2027-01-02T23:59"), at("2027-01-03T00:00"), at("2027-01-29T23:59"), at("2027-01-30T00:00"), at("2027-02-20T23:59"), at("2027-02-21T00:00"), at("2028-01-26T12:00"), at("2027-07-01T12:00")].join() ===
    ",xmas,xmas,,nye,nye,,,cny,cny,,cny,",
  "which night it is, by the date in B.C.",
);
for (const night of ["xmas", "nye", "cny"] as Season[]) {
  const own = COMMANDS.filter((c) => c.season === night);
  let good = own.length >= 12 && HEATS.every((h) => own.filter((c) => c.heat === h).length >= 3);
  for (const heat of HEATS) {
    const had: string[] = [];
    const his = new Set(poolFor(heat, 3, night).filter((c) => c.season).map((c) => c.id));
    for (let k = 0; k < 40; k++) {
      const three = offerThree(heat, 3, had, rand, night);
      const those = three.filter((c) => c.season);
      const left = [...his].some((id) => !had.includes(id));
      if (three.length !== 3 || those.length !== (left ? 1 : 0) || those.some((c) => c.season !== night || had.includes(c.id))) good = false;
      if (!three.some((c) => c.people === 1) || !three.some((c) => c.people > 1) || (heat === 1 && three.some((c) => c.heat !== 1))) good = false;
      had.push(...three.map((c) => c.id));
    }
    if (![...his].every((id) => had.includes(id))) good = false;
  }
  ok(good, `${night}: ${own.length} orders of its own, one in every three until they've all been seen`);
}
ok(!HEATS.some((h) => poolFor(h, 3).some((c) => c.season)) && offerThree(2, 3, [], rand).every((c) => !c.season), "and none of them on any other night");
// a dance: 一起跳's whole list (its covers are named after it), and one among the three every fourth time or so, at any table
const covers = readdirSync(new URL("../../games/party-server/assets/covers/", import.meta.url)).flatMap((f) => (f.endsWith(".webp") ? [f.slice(0, -5)] : []));
ok(DANCES.length === covers.length && covers.every((id) => danceById(id)), `every dance 一起跳 has (${covers.length}) can be ordered${covers.filter((id) => !danceById(id)).map((id) => ` (not ${id}: src/data/kingDance.ts)`).join("")}`);
for (const heat of HEATS) {
  const had: string[] = [];
  const danced: string[] = [];
  let good = true;
  for (let k = 0; k < 60; k++) {
    const three = offerThree(heat, 3, [...danced, ...had.slice(-60)], rand);
    const own = three.filter((c) => c.dance).map((c) => c.id);
    if (own.length > 1 || !three.some((c) => c.heat === heat && !c.dance) || own.some((id) => danced.includes(id))) good = false;
    had.push(three[0].id);
    danced.push(...own);
  }
  ok(good && danced.length >= 5 && danced.length <= 24, `heat ${heat}: a dance among the three ${danced.length} times in sixty, never two, and none of them twice`);
  // a drawing or three songs, the same: at the table's own heat, and never beside another of the borrowed ones
  const played = { draw: 0, tune: 0 };
  const seen: string[] = [];
  let sound = true;
  for (let k = 0; k < 120; k++) {
    const three = offerThree(heat, 3, k % 40 ? seen : [], rand);
    const own = three.filter((c) => c.play);
    if (own.length + three.filter((c) => c.dance).length > 1 || own.some((c) => c.heat !== heat)) sound = false;
    if (own[0]) played[own[0].play!.game]++;
    if (!(k % 40)) seen.length = 0;
    seen.push(...three.map((c) => c.id));
  }
  ok(sound && Object.values(played).every((n) => n >= 6 && n <= 30), `heat ${heat}: ${played.draw} times in a hundred and twenty a drawing, ${played.tune} times three songs, at that heat`);
}
const gangnam = danceById("song-gangnam-style")!;
ok(danceText(gangnam, 1).zh === "{a}号上台，跳一段《江南Style》。" && danceText(gangnam, 3).zh === "{a}号、{b}号、{c}号一起跳《江南Style》。" && danceText(gangnam, 5).zh === "{a}、{b}、{c}、{d}、{e}号一起跳《江南Style》。", "one, three or five numbers dance, in Chinese");
ok(danceText(gangnam, 2).en === "Nos. {a} and {b} dance “Gangnam Style” together." && danceText(gangnam, 6).en.startsWith("Nos. {a}, {b}, {c}, {d}, {e} and {f} dance"), "and in English");
ok(plainWords(danceText(gangnam, 4), "zh", [2, 3, 4, 7]) === "2、3、4、7号一起跳《江南Style》" && plainWords(danceText(gangnam, 4), "zh", [2, 3], [{ n: 2, name: "小明", color: "" }, { n: 3, name: "Ann", color: "" }, undefined, undefined]).startsWith("小明、Ann、几、几一起跳"), "with their numbers in, and with their names");
ok(!/[{}]/.test(danceText(gangnam, "all").zh + danceText(gangnam, "all").en), "everyone: no numbers at all");
const drill = danceById("song-qi-cai-yang-guang")!;
ok(danceText(drill, "all").zh === "全体起立，国王领操，一起做广播体操《七彩阳光》。" && danceText(drill, 2).zh === "{a}号和{b}号一起做广播体操《七彩阳光》。" && danceText(drill, 1).en === "No. {a} takes the stage and does the “Colorful Sunshine” exercises.", "exercises are done, not danced");
const small = offerThree(3, 1, [], rand);
ok(small.length === 3 && small.every((c) => c.people === 1), "a table with one number to call gets orders for one");

// 5. the words
const massage = COMMANDS.find((c) => c.id === "s-back")!;
const [ann, ben] = [
  { n: 3, name: "Ann", color: "#fff" },
  { n: 5, name: "小明", color: "#fff" },
];
ok(plainWords(massage, "zh", [3, 5]) === "3号给5号捶背一分钟", `numbers in: ${plainWords(massage, "zh", [3, 5])}`);
ok(plainWords(massage, "en", [3, 5]) === "No. 3 gives No. 5 a one-minute back massage", `numbers in: ${plainWords(massage, "en", [3, 5])}`);
ok(plainWords(massage, "zh", [3, 5], [ann, ben]) === "Ann给小明捶背一分钟", `names in: ${plainWords(massage, "zh", [3, 5], [ann, ben])}`);
ok(plainWords(massage, "en", [3, 5], [ann, ben]) === "Ann gives 小明 a one-minute back massage", `names in: ${plainWords(massage, "en", [3, 5], [ann, ben])}`);
ok(plainWords(massage, "zh", []) === "几号给几号捶背一分钟", "blanks said as blanks");
const own = ownText("站起来转一圈", 2);
ok(plainWords(own, "zh", [1, 2]) === "1号、2号：站起来转一圈" && plainWords(own, "en", [1, 2]) === "Nos. 1 and 2: 站起来转一圈", "the king's own words after the numbers");
ok(plainWords(ownText("", 1), "en", [4]) === "No. 4, do as the king says", "nothing typed: he says it");
ok(commandText(COMMANDS.find((c) => c.id === "s-one-two")!, true).zh === "{a}号受罚一次，{b}号受罚两次。", "a table with its own penalty reads its own words");

// the same words in lines, for the picture of an edict: every one of them, in both languages
for (const lang of ["zh", "en"] as const) {
  const bad: string[] = [];
  for (const c of COMMANDS) {
    const bits = bitsOf(c, lang, true);
    const wide = bits.map((b) => (b.k === undefined ? [...b.s].length * (lang === "zh" ? 1 : 0.55) : 4));
    const lines = linesOf(bits, wide, 0.3, 14);
    const said = lines.flat().map((i, at) => (at && bits[i].gap ? " " : "") + (bits[i].k === undefined ? bits[i].s : ["Ann", "小明", "Cat"][bits[i].k!])).join("");
    const names = ["Ann", "小明", "Cat"].map((name, n) => ({ n, name, color: "#fff" }));
    const whole = said === plainWords(c, lang, [1, 2, 3], names).replace(/\s+/g, " ").trim();
    const width = (l: number[]) => l.reduce((x, i, at) => x + wide[i] + (at && bits[i].gap ? 0.3 : 0), 0);
    if (!whole || lines.some((l) => width(l) > 14.01 || /^[，。！？、：；”》）]/.test(bits[l[0]].s))) bad.push(`${c.id}: ${lines.map((l) => l.map((i) => bits[i].s || "#").join("|")).join(" / ")}`);
  }
  ok(!bad.length, `${lang}: every order's words go in lines, whole, none too wide, none starting with a comma ${bad.slice(0, 4).join("; ")}`);
}
const even = linesOf(["a", "b", "c", "d", "e"].map((s) => ({ s, glue: false, gap: false })), [3, 3, 3, 3, 3], 0, 12);
ok(even.length === 2 && even[0].length === 3, `two lines, as even as they go: ${JSON.stringify(even)}`);
const titled = (x: string) => pieces(x).filter((w) => /[《》]/.test(w)).join("|");
ok(titled("国王领操，一起做广播体操《七彩阳光》") === "《七彩阳光》" && titled("一起跳《闪身步·浪子踢球》，跳完再说") === "《闪身步·浪子踢球》" && titled("一起跳《The Ketchup Song》") === "《The|》", `a title isn't cut in two, unless it has spaces: ${titled("一起跳《The Ketchup Song》")}`);

// 6. colours and hats
const crowd = people(15).map((id) => ({ id }));
ok(new Set(PEOPLE).size === 15 && new Set(Object.values(spread(crowd, () => PEOPLE[3]))).size === 15, "fifteen people who'd all be one colour: fifteen colours");
const two = spread([{ id: "x", c: PEOPLE[4] }, { id: "y", c: PEOPLE[7] }, { id: "z", c: PEOPLE[4] }], (p) => p.c);
ok(two.x === PEOPLE[4] && two.y === PEOPLE[7] && two.z !== PEOPLE[4] && two.z !== PEOPLE[7], "someone keeps the colour their face has on the site; whoever would look like them gets another");

ok(HATS.every((h) => (WEARS as readonly string[]).includes(h)), "every hat a guest can choose for a table is there at court");
ok(new Set(Object.values(dress(crowd))).size === 15, "fifteen who chose nothing: fifteen hats");
const hats = dress([{ id: "x" }, { id: "y", h: "bow" }, { id: "z", h: "santa" }, { id: "w", h: "no-such-hat" }]);
ok(hats.y === "bow" && hats.z === "santa" && new Set(Object.values(hats)).size === 4, `whoever chose one wears it, and nobody else does ${JSON.stringify(hats)}`);

const marks = (...names: string[]) => Object.values(letters(names.map((name, i) => ({ id: `p${i}`, name })))).join("");
ok(marks("小明", "Ann", "ben", "阿杰", "👑王") === "小AB阿👑", `a letter each: ${marks("小明", "Ann", "ben", "阿杰", "👑王")}`);
ok(marks("小明", "小雨", "小雨儿", "老王", "Amy", "amy") === "明小儿老AA", `the character that tells them apart: ${marks("小明", "小雨", "小雨儿", "老王", "Amy", "amy")}`);

// nobody's called by a number: those are for the slips
const seated = byHat(["Steve", "2号", "3号", "Seat 4", "5号楼的老王"].map((name, i) => ({ id: `p${i}`, name })), "zh").map((p) => p.name);
ok(seated.join() === "Steve,小猫,兔兔,豆苗,5号楼的老王", `seats without names go by their hats: ${seated.join()}`);
const seats = (n: number) => byHat(Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `${i + 1}号` })), "zh").map((p) => p.name).join();
ok(Array.from({ length: 12 }, (_, i) => i + 3).every((n) => seats(n + 1).startsWith(`${seats(n)},`)), "one more sits down, and nobody else is called anything new");
for (const lang of ["zh", "en"] as const) {
  const all = byHat(Array.from({ length: 15 }, (_, i) => ({ id: `p${i}`, name: `${i + 1}号` })), lang).map((p) => p.name);
  ok(new Set(all).size === 15 && all.every((x) => !/\d/.test(x) && x.length <= 9), `${lang}: fifteen of them, all different: ${all.join()}`);
}

// 7. a slow screen
/** pictures `every(i)` ms apart, until it says something (or a minute's gone by): what it says, and after how long */
const paced = (every: (i: number) => number, half = false) => {
  const pace = makePace(half);
  let t = 0;
  for (let i = 0; t < 60_000; i++) {
    const ms = every(i);
    t += ms;
    const says = pace.took(ms);
    if (says) return { says, t: Math.round(t) };
  }
  return { says: null, t: Math.round(t) };
};
ok(paced(() => 16.7).says === null && paced(() => 33.4, true).says === null && paced(() => 40, true).says === null, "sixty a second is fine, and so are thirty (a TV's fifty: twenty-five) where that's all that's asked");
ok(paced((i) => (i % 50 === 10 ? 700 : 16.7)).says === null, "a sheet opening now and then isn't a slow phone");
ok(paced(() => 30).says === "some" && paced(() => 50).says === "much" && paced(() => 50, true).says === "some", "a little slow, and a lot");
for (const ms of [90, 200, 450, 900]) {
  const x = paced(() => ms);
  ok(x.says === "far" && x.t < (ms < 500 ? 3700 : 6000), `one picture every ${ms} ms: found out after ${x.t} ms`);
}
const known = makePace();
for (let i = 0; i < 40; i++) known.took(16);
known.changed();
let took = 0;
while (took < 9000 && !known.took(200)) took += 200;
ok(took < 2600, `drawn less sharp and still five a second: that's known ${took} ms later`);

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
