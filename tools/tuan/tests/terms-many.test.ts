import { describe, expect, it } from "vitest";
import { readList } from "../src/engine/paste";
import { dayAfter, vancouverClock, vancouverDay, vancouverTime } from "../src/engine/time";
import { termsOf } from "../src/engine/terms";

// Until when, where and for how much, made up and written the many ways people write them, read back (T217; the goods' own lists:
// paste-many.test.ts). An hour that's off closes a group buy on the people who would still have ordered, so each has to come back as it was,
// and nothing may be read in what says none of them. When a way of writing is missing, CLOSES, PICKS and COSTS are the place, then the rules.

/** The same numbers every time. */
function dice(seed: number): { pick: <T>(all: readonly T[]) => T; chance: (of: number) => boolean; under: (n: number) => number } {
  let at = seed;
  const next = () => {
    at = (at + 0x6d2b79f5) | 0;
    let n = Math.imul(at ^ (at >>> 15), 1 | at);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32;
  };
  return { pick: (all) => all[Math.floor(next() * all.length)], chance: (of) => next() < of, under: (n) => Math.floor(next() * n) };
}
type Dice = ReturnType<typeof dice>;

const NOWS = ["2026-12-23 18:00", "2026-12-31 14:10", "2027-01-03 23:20", "2026-11-28 09:05", "2027-02-26 12:30", "2027-06-29 20:15", "2026-10-09 07:45"].map((one) => vancouverTime(one.slice(0, 10), Number(one.slice(11, 13)), Number(one.slice(14))));
const [WEEK_ZH, WEEK_EN] = [["日", "一", "二", "三", "四", "五", "六"], ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const nth = (d: number): string => `${d}${d > 10 && d < 14 ? "th" : (["th", "st", "nd", "rd"][d % 10] ?? "th")}`;

/** A day `n` days from now, said one of the ways it's said. */
function dayOf({ pick }: Dice, today: string, n: number, zh: boolean): { day: string; say: string } {
  const day = dayAfter(today, n);
  const [y, m, d] = day.split("-").map(Number);
  const [week, now] = [day, today].map((one) => new Date(`${one}T12:00:00Z`).getUTCDay());
  const soon = n > 0 && n < 7;
  if (zh) {
    const z = WEEK_ZH[week];
    return {
      day,
      say: pick([
        `${m}月${d}日`, `${m}月${d}号（周${z}）`, `${m}月${d}日（${z}）`, `${m}月${d}日 星期${z}`, `${m}/${d}`, `${m}/${d} 周${z}`, `周${z}（${m}/${d}）`, `周${z} ${m}/${d}`, `${m}.${d}周${z}`, `${m}.${d}（周${z}）`, `${d}号`, `${d}号周${z}`, `${y}年${m}月${d}日`, `${y}/${m}/${d}`, day,
        ...(soon ? [`周${z}`, `星期${z}`, `週${z}`, `礼拜${z}`] : []), ...(soon && ((now + 6) % 7) + n < 7 ? [`本周${z}`, `这周${z}`] : []), ...(((now + 6) % 7) + n > 6 && ((now + 6) % 7) + n < 14 ? [`下周${z}`] : []), ...(n === 1 ? ["明天", `明天（周${z}）`] : n === 2 ? ["后天"] : []),
      ]),
    };
  }
  const [w, month] = [WEEK_EN[week], MONTHS[m - 1]];
  return {
    day,
    say: pick([
      `${month} ${d}`, `${month.slice(0, 3)}. ${d}`, `${w}, ${month} ${nth(d)}`, `${w.slice(0, 3)} ${month.slice(0, 3)} ${d}`, `${m}/${d}`, `${w} ${m}/${d}`, `${w} (${month.slice(0, 3)} ${d})`, `${d} ${month.slice(0, 3)}`, `${nth(d)} of ${month}`, `${month} ${d}, ${y}`, `${w} the ${nth(d)}`, day,
      ...(soon ? [w, w.slice(0, 3), `this ${w}`] : []), ...(n === 1 ? ["tomorrow"] : []),
    ]),
  };
}
const HOURS: [number, number][] = [[20, 0], [21, 0], [22, 0], [23, 59], [18, 0], [12, 0], [15, 0], [10, 0], [20, 30], [17, 30]];
const DIGITS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
function hourOf({ pick }: Dice, [h, m]: [number, number], zh: boolean): string {
  const [half, h12] = [m === 30, h % 12 || 12];
  const plain = `${h}:${String(m).padStart(2, "0")}`;
  if (zh) {
    if (m === 59) return pick(["23:59", "晚上12点", "晚12点", "24:00", "午夜12点", "晚上十二点", "夜里12点"]);
    const part = h < 12 ? ["上午", "早上"] : h < 13 ? ["中午"] : h < 18 ? ["下午"] : ["晚上", "晚"];
    return pick([`${pick(part)}${h12}点${half ? "半" : ""}`, `${pick(part)} ${h12}:${half ? "30" : "00"}`, `${pick(part)}${DIGITS[h12]}点${half ? "半" : "整"}`, plain, `${h12}${half ? ":30" : ""}${h < 12 ? "am" : "pm"}`, ...(h > 12 ? [`${h}点${half ? "30" : ""}`] : []), ...(h === 12 ? ["中午"] : [])]);
  }
  if (m === 59) return pick(["11:59pm", "midnight", "23:59", "11:59 p.m."]);
  const half12 = h < 12 ? "am" : "pm";
  return pick([`${h12}${half ? ":30" : ""}${half12}`, `${h12}${half ? ":30" : ""} ${half12}`, `${h12}:${half ? "30" : "00"} ${half12.toUpperCase()}`, `${h12}${half ? ":30" : ""} ${half12[0]}.m.`, plain, ...(h === 12 ? ["noon"] : [])]);
}
const CLOSES_ZH = ["{D}{T}截单", "{D} {T} 截单", "截单：{D}{T}", "截单时间：{D} {T}", "⏰ {D}{T}截单", "【{D}{T}截单】", "截止时间：{D}{T}", "{D}{T}前下单", "请于{D}{T}前接龙", "最晚{D}{T}前下单", "接龙到{D}{T}结束", "接龙截止{D}{T}", "最后下单时间：{D}{T}", "{D}{T}停止接单", "{D}{T}关团", "{D}{T}结单", "{D}{T}封单", "接单到{D}{T}", "下单截止到{D}{T}", "{D}{T}截止接龙", "{D}{T}之前报名", "{D}{T}截单，过时不候", "截團：{D}{T}"];
const CLOSES_EN = ["Order by {D} {T}", "Order by {D} at {T}", "Please order by {T} on {D}", "Orders close {D} at {T}", "Order deadline: {D} {T}", "Cutoff: {D} {T}", "Order cutoff is {T} on {D}", "Pre-orders close {D}, {T}", "Get your orders in by {D} {T}", "Orders must be in by {D} {T}", "Last day to order: {D} {T}", "Taking orders until {D} {T}", "Orders due {D} at {T}", "⏰ Order by {D} @ {T}", "Deadline to order is {D} at {T}"];

type Spot = readonly [name: string, area: string];
const SPOTS_ZH: Spot[] = [["列治文", "richmond"], ["本拿比", "burnaby"], ["素里", "surrey-delta"], ["温西 Oakridge", "vancouver-west"], ["Metrotown 正门", "burnaby"], ["列治文公众市场", "richmond"], ["UBC 校内", "vancouver-west"], ["高贵林中心", "tri-cities"], ["新西敏", "new-westminster"]];
const SPOTS_EN: Spot[] = [["Richmond", "richmond"], ["Metrotown", "burnaby"], ["Guildford Mall", "surrey-delta"], ["Oakridge Park", "vancouver-west"], ["Richmond Public Market", "richmond"], ["UBC bus loop", "vancouver-west"], ["Coquitlam Centre", "tri-cities"], ["North Van", "north-shore"]];
const AREAS_ZH: Spot[] = [["列治文", "richmond"], ["本拿比", "burnaby"], ["素里", "surrey-delta"], ["温西", "vancouver-west"], ["高贵林", "tri-cities"], ["新西敏", "new-westminster"], ["北温", "north-shore"]];
const AREAS_EN: Spot[] = [["Richmond", "richmond"], ["Burnaby", "burnaby"], ["Surrey", "surrey-delta"], ["East Van", "vancouver-east"], ["North Van", "north-shore"], ["New West", "new-westminster"], ["Langley", "langley"]];
const SPANS_ZH = ["14:00-17:00", "下午2点到5点", "上午10-12点", "2-5pm", "晚上6点至8点", "下午2:00-5:00"];
const SPANS_EN = ["2-5pm", "2–5 pm", "10am to 12pm", "between 2 and 5pm", "14:00-17:00", "6:00-8:00pm"];
const ONE_ZH = ["{D} {S} {P}自提", "{D}{S}{P}自取", "自提：{P}，{D} {S}", "取货：{D} {S} {P}", "{D} {S}在{P}取货", "取货时间：{D} {S}\n取货地点：{P}", "自提地点：{P}\n自提时间：{D} {S}", "📍{P}自取 {D} {S}", "自提点：{P}（{D} {S}）", "{P}取货，时间{D} {S}", "{D} {S} {P} 取"];
const ONE_EN = ["Pickup {D} {S} at {P}", "Pick up: {D} {S}, {P}", "Pickup at {P}, {D} {S}", "Pickup: {P} {D} {S}", "📍 {P}\nPickup {D} {S}", "Pickup location: {P}\nPickup time: {D} {S}", "{D} {S} pickup at {P}", "Pick-up {D} {S} @ {P}"];
const TWO_ZH = ["自提点：{P} / {Q}", "自提点：{P}、{Q}", "取货点：1. {P} 2. {Q}", "取货地点：\n{P}\n{Q}", "自提地点：{P}或{Q}", "自提：{P}（{D} {S}）；{Q}（{E} {U}）", "📍取货地点\n1、{P} {D} {S}\n2、{Q} {E} {U}", "{D} {S} {P}自取，{E} {U} {Q}自取"];
const TWO_EN = ["Pickup: {P} or {Q}", "Pickup locations:\n{P}\n{Q}", "Pickup locations:\n- {P}: {D} {S}\n- {Q}: {E} {U}", "Pickup at {P} ({D} {S}) or {Q} ({E} {U})"];

/** {F} a fee, {G} another, {M} from how much it's free, {L} the least; {a} and {b} the areas: what it says, each as area, fee, least, free from. */
const COSTS_ZH: [way: string, says: string][] = [
  ["送货${F}", " F"], ["每单运费${F}", " F"], ["配送费{F}刀", " F"], ["运费${F}，满${M}免运", " FM"], ["满${M}免费送货，不满${M}收${F}", " FM"], ["满{M}刀免运费，不足收{F}刀", " FM"], ["满${M}包邮", " 0M"], ["${M}以上免费送货", " 0M"], ["买满${M}免费送到家", " 0M"], ["${L}起送，运费${F}", " FL"], ["起送价${L}，配送费${F}", " FL"],
  ["{a}免费送货", "a0"], ["{a}、{b}送货${F}", "abF"], ["送货：{a}${F}，{b}${G}", "aF bG"], ["运费 {a} ${F} / {b} ${G}", "aF bG"], ["运费：{a}免费，{b}${F}", "a0 bF"], ["可送{a}和{b}，每单${F}", "abF"], ["{a}、{b}满${M}包邮", "ab0M"], ["运费：${F}（{a}）、${G}（{b}）", "aF bG"],
];
const COSTS_EN: [way: string, says: string][] = [
  ["Delivery ${F}", " F"], ["${F} flat rate delivery", " F"], ["+${F} for delivery", " F"], ["Delivery ${F}, free over ${M}", " FM"], ["Free delivery over ${M}, otherwise ${F}", " FM"], ["Delivery ${F}; orders over ${M} ship free", " FM"], ["Free delivery on orders over ${M}", " 0M"], ["Free local delivery with ${M} minimum", " 0M"], ["Delivery ${F} (min. order ${L})", " FL"],
  ["Free delivery in {a}", "a0"], ["Delivery: {a} ${F}, {b} ${G}", "aF bG"], ["Free delivery in {a}, ${F} to {b}", "a0 bF"], ["${F} delivery to {a}, ${G} to {b}", "aF bG"], ["Delivery to {a} and {b}: ${F}", "abF"],
];
/** What else a chat says around a list. */
const TALK_ZH = ["冷冻保存3个月", "每人限2份", "营业时间：周一至周五 10:00-18:00", "本周五上新", "满3件9折", "电话 604-555-0123", "1月5日新店开业", "可代写贺卡 +$2", "支持 e-transfer 和现金", "保质期到3月1日", "上周5号卖光了", "4.5星好评", "两人份 1.5磅"];
const TALK_EN = ["Keeps 3 months frozen", "Limit 2 per person", "Store hours: Mon-Fri 10am-6pm", "New flavours this Friday", "10% off for 3 or more", "Call or text 604-555-0123", "Grand opening January 5", "Gluten free and sugar free", "Free range eggs", "Serves 2-3", "Ready in 30 minutes"];

const squeezed = (text: string): string => text.normalize("NFKC").replace(/[\s,()]/g, "");

interface Notice {
  text: string;
  now: number;
  closes: string;
  places: string[];
  costs: string[];
}
function madeUp(roll: Dice): Notice {
  const { pick, chance, under } = roll;
  const now = pick(NOWS), today = vancouverDay(now), zh = chance(0.6);
  const parts: string[] = [];
  const out: Notice = { text: "", now, closes: "", places: [], costs: [] };
  if (chance(0.75)) {
    const hour = pick(HOURS);
    let day = dayOf(roll, today, under(11), zh);
    // (not one that's over)
    while (vancouverTime(day.day, ...hour) <= now) day = dayOf(roll, today, 1 + under(10), zh);
    parts.push(pick(zh ? CLOSES_ZH : CLOSES_EN).replace("{D}", day.say).replace("{T}", ` ${hourOf(roll, hour, zh)}`).replace(/ {2,}/g, " "));
    out.closes = `${day.day} ${hour.map((one) => String(one).padStart(2, "0")).join(":")}`;
  }
  if (chance(0.6)) {
    const spots = zh ? SPOTS_ZH : SPOTS_EN, one = pick(spots), two = pick(spots.filter(([, area]) => area !== one[1]));
    const [d, e] = [1, 1].map((from) => dayOf(roll, today, from + under(9), zh).say), [s, u] = [1, 2].map(() => pick(zh ? SPANS_ZH : SPANS_EN));
    const way = chance(0.7) ? pick(zh ? ONE_ZH : ONE_EN) : pick(zh ? TWO_ZH : TWO_EN);
    const said: Record<string, string> = { P: one[0], Q: two[0], D: d, E: e, S: s, U: u };
    // ("12/5" and "14:00-17:00" aren't written in one)
    const both = (day: string, hours: string): string => (/\d$/.test(day) && /^\d/.test(hours) ? `${day} ${hours}` : day + hours);
    parts.push(way.replace("{D}{S}", both(d, s)).replace("{E}{U}", both(e, u)).replace(/\{(\w)\}/g, (_, letter: string) => said[letter]));
    out.places.push(squeezed(`${one[0]}|${one[1]}|${way.includes("{S}") ? d + s : ""}`));
    if (way.includes("{Q}")) out.places.push(squeezed(`${two[0]}|${two[1]}|${way.includes("{U}") ? e + u : ""}`));
  }
  if (chance(0.6)) {
    const [way, says] = pick(zh ? COSTS_ZH : COSTS_EN), areas = zh ? AREAS_ZH : AREAS_EN, a = pick(areas), b = pick(areas.filter((one) => one !== a));
    const sums: Record<string, number> = { F: pick([5, 6, 8, 4.99]), G: pick([12, 9, 15]), M: pick([60, 80, 100]), L: pick([30, 50]) };
    parts.push(way.replace(/\{(\w)\}/g, (_, letter: string) => (letter === "a" ? a[0] : letter === "b" ? b[0] : String(sums[letter]))));
    for (const one of says.split(/(?<=\S) /)) {
      const cents = (letter: string) => (one.includes(letter) ? Math.round(sums[letter] * 100) : 0);
      out.costs.push([[...one].flatMap((letter) => (letter === "a" ? [a[1]] : letter === "b" ? [b[1]] : [])).sort().join(" "), cents("F") || cents("G"), cents("L"), cents("M") || null].join("|"));
    }
  }
  parts.sort(() => (chance(0.5) ? 1 : -1));
  // in any order, each on a line of its own, or with a mark or a space between
  const lines = parts.some((one) => one.includes("\n")) || chance(0.6) ? parts : [parts.join(pick(zh ? ["，", "；", "。", " "] : [". ", "; ", " | ", ", "]))];
  for (let n = pick([0, 0, 1, 2]); n > 0; n--) lines.splice(under(lines.length + 1), 0, pick(zh ? TALK_ZH : TALK_EN));
  out.text = (chance(0.5) ? (zh ? "手工水饺 $22/袋\n红烧肉 $18\n" : "Pork dumplings $22/bag\nBanana bread $7\n") : "") + lines.join("\n");
  return out;
}

describe("until when, where and for how much, written every which way", () => {
  it("each comes back as it was, and what says none of them gives none", () => {
    const roll = dice(217);
    const wrong: string[] = [];
    for (let n = 0; n < 4000; n++) {
      const { text, now, closes, places, costs } = madeUp(roll);
      const got = termsOf(text, now);
      const read = {
        closes: got.closesAt === null ? "" : vancouverClock(got.closesAt),
        places: got.points.map(({ name, area, hours }) => squeezed(`${name}|${area}|${hours}`)).sort(),
        costs: got.delivery.map(({ areas, fee, min, freeFrom }) => [[...areas].sort().join(" "), fee, min, freeFrom].join("|")).sort(),
      };
      const said = { closes, places: [...places].sort(), costs: [...costs].sort() };
      if (JSON.stringify(read) !== JSON.stringify(said)) wrong.push(`${vancouverClock(now)}\n${text}\n→ ${JSON.stringify(read)}\n  ${JSON.stringify(said)}`);
    }
    expect(wrong.slice(0, 3)).toEqual([]);
  });

  it("with goods above it or below, in one list: no good of its own, and nothing that's said of theirs", () => {
    const roll = dice(218);
    const wrong: string[] = [];
    const [zhWays, enWays] = [["N $#", "N $#/份", "N #", "N #一份", "N：#元", "N——#", "N #刀"], ["N $#", "N - $#/bag", "N #", "N - #", "N: $#", "N $# each"]];
    for (let n = 0; n < 2000; n++) {
      const notice = madeUp(roll).text.split("\n").filter((line) => !/手工水饺|红烧肉|Pork dumplings|Banana bread/.test(line));
      const zh = /[\u3400-\u9fff]/.test(notice.join(""));
      const goods = (zh ? [["桂花糕", 8.5], ["卤牛腱", 15], ["红烧狮子头", 18]] : [["Egg tarts", 14], ["Kimchi", 9], ["Dumplings", 7.5]]).slice(0, roll.pick([2, 3]));
      const [way, mark] = [roll.pick(zh ? zhWays : enWays), roll.pick(["", "", "1. ", "· "])];
      const own = goods.map(([name, price], at) => (mark === "1. " ? `${at + 1}. ` : mark) + way.replace("N", String(name)).replace("#", String(price)));
      const text = (roll.chance(0.25) ? [...notice, ...own] : [...own, ...(roll.chance(0.3) ? [""] : []), ...notice]).join("\n");
      const read = readList(text).goods;
      const said = read.flatMap((good) => (good.detail ?? "").split("\n")).filter((line) => /截|取货|自提|接龙|下单|运费|免运|order|pick|deliver|deadline|cutoff|📍/i.test(line));
      if (read.map(({ name, price }) => `${name} ${(price ?? 0) / 100}`).join("|") !== goods.map((one) => one.join(" ")).join("|") || said.length) wrong.push(`${text}\n→ ${read.map(({ name, price, detail }) => `${name} ${price} ${detail ?? ""}`).join("|")}`);
    }
    expect(wrong.slice(0, 3)).toEqual([]);
  });
});
