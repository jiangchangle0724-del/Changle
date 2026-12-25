// 贴名单 (T147): the 接龙 in a shop's group chat, read into orders: whose each is, what they want and how many. Its goods are
// the shop's own list's, which people call by whatever is short (大米, 鸡蛋, the A one); so a row is read against that list.
// Rules only, on the phone, and the text goes nowhere: a roster is people's names and numbers. What can't be made out is
// asked about, never guessed at (`ask`), and the merchant sees each row as it was written beside what was read in it.
import { areaOf } from "./area-of";
import { otherNames, simplified } from "./alike";
import { numberOf } from "./numbers";
import { weighed, WEIGHTS, type Item, type Unit, type WeightUnit } from "./types";

export type ReadGood = Pick<Item, "id" | "name" | "variant" | "unit" | "step" | "least">;
/** A way to get it: a pickup point ("p:<id>") or a delivery area ("r:<id>"), by its name. */
export interface ReadPlace {
  id: string;
  name: string;
}
/** Something in a row that has to be asked: a word for several of the goods, or for none (`among` empty). */
export interface Asked {
  word: string;
  qty: number;
  among: string[];
  /** what's in the word besides the good's name (冬瓜, of 冬瓜排骨汤): said to the shop, if it's one of `among` */
  said?: string;
}
export interface ChainRow {
  /** as it was written */
  raw: string;
  /** its number in the list, or null */
  no: number | null;
  name: string;
  phone: string;
  lines: { itemId: string; qty: number }[];
  ask: Asked[];
  place: string | null;
  address: string;
  paid: boolean;
  /** what else they said: when they come, no onions */
  note: string;
  /** they took it back */
  off: boolean;
  /** only a name, in a list of one good: one of it */
  bare: boolean;
}

/** Rows in one paste, at the most: a group buy takes 500. */
export const CHAIN_ROWS = 200;
export const CHAIN_MAX = 30_000;

// ---------- the text, plain ----------

/** ①, ❷ and 3️⃣ keep what they are, a number in a ring: "⟦1⟧". */
const ringed = (ch: string): string => {
  const at = ch.codePointAt(0)!;
  return `⟦${at <= 0x2473 ? at - 0x245f : at <= 0x24fe ? at - 0x24f4 : ((at - 0x2776) % 10) + 1}⟧`;
};
const plainLine = (raw: string): string =>
  raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f⟦⟧]+/g, " ")
    .replace(/[\u2460-\u2473\u24f5-\u24fe\u2776-\u2793]/g, ringed)
    .replace(/(?:\d\ufe0f?\u20e3)+/g, (keys) => `⟦${keys.replace(/\D/g, "")}⟧`)
    .replace(/\u{1f51f}/gu, "⟦10⟧")
    .normalize("NFKC")
    .replace(/[\u200b-\u200f\u2060\ufe0e\ufe0f\ufeff]/g, "")
    .replace(/[\p{Extended_Pictographic}\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff}](?![©®])/gu, (ch) => (/[©®]/.test(ch) ? ch : " "))
    .replace(/\s+/g, " ")
    .trim();
/** Each character as it's compared, in its place. */
const compared = (text: string): string => simplified(Array.from(text, (ch) => (ch.toLowerCase().length === ch.length ? ch.toLowerCase() : ch)).join(""));

const HAN = /[\u3400-\u9fff]/;
const NUM = String.raw`(?:\d{1,3}(?:\.\d{1,2})?(?!\d)|半|[一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九](?![起会下样定直共些向律般路]))`;
/** What one of something is counted by. ("分" is 份 typed in a hurry.) */
const UNIT = String.raw`(?:公斤|千克|盎司|市斤|斤|磅|克|盒|箱|袋|包|份|分(?![开成装批])|例|个|只|条|块|件|瓶|罐|杯|碗|束|套|组|张|双|对|串|根|颗|粒|枚|朵|片|桶|锅|盘|打|支|板|篮|筐|提|扎|捆|卷|笼|屉|尾|头|副|单|kgs?|kilos?|lbs?|pounds?|oz|ounces?|g|pcs?|pieces?|box(?:es)?|bags?|packs?|orders?|portions?|bottles?|jars?|cups?|trays?|sets?|dozens?|loaf|loaves|ea|each)(?![a-z])`;
/** A number that's a time, a day, a floor or a price isn't how many. */
const NOT_MANY = String.raw`(?!\s*(?:点|號|号|月|日|时|楼|层|年|天|周|岁|人|位|折|次|元|刀|加币|块钱|%|:\d|\/\d|(?:st|nd|rd|th|am|pm|min)\b))`;
/** How many, of what, and a half more ("一磅半"): three groups in each of these. */
const MANY = String.raw`(${NUM})${NOT_MANY}\s*(${UNIT})?(半)?(?!个?人)`;
const AFTER = new RegExp(String.raw`^(?:的|\s|[:=\-–—(\[*×+·.]|x(?=\s*[\d一二两三四五六七八九十半])|要|来|订|定|买|共|数量){0,4}?${MANY}\s*[)\]]?`);
const BEFORE = new RegExp(String.raw`(?:^|[^\d.:\/$⟦]|(?<!\d):)(${NUM})\s*(${UNIT})?(半)?(?!个?人)\s*(?:的|[x×*]|\s)*$`);
const MANY_LAST = new RegExp(String.raw`${NUM}\s*(?:${UNIT})?半?\s*(?:的|[x×*]|\s)*$`);
const MANY_FIRST = new RegExp(String.raw`^${NUM}(?:\s*${UNIT})?半?`);
const ALONE = new RegExp(String.raw`^(?:那|就|先|请|帮|我|也|想|再|还|要|来|订|定|买|加|共|给|\s|[x×*+:(])*${MANY}\s*[)了哈]?$`);
const EACH = new RegExp(String.raw`(?:(?:每[样种个]|各|都|全部?)(?:自|来|要|种|样|给我|买|订|定|\s)*)+${MANY}`);
interface Many {
  n: number;
  unit: string;
}
const manyOf = (m: RegExpExecArray): Many => ({ n: numberOf(m[1])! + (m[3] ? 0.5 : 0), unit: m[2] ?? "" });
const ALL_OF_IT = /^(?:我|\s)*(?:全要|都要|全都要|每样都要|全部都?要?|全套|每样|来全套)(?:了|\s)*$/;
const SAME = /同上|同楼上|[和跟同]?(?:上面|楼上)的?一样|same as above/;
const OFF = /取消|不要了|不参加|退出|先不|撤回|cancel/;
/** Said of a good that they don't want it: before its name, or after it ("大米不要了"; 葱油饼不要葱 is still a pancake). */
const NOT_THIS = /(?:不要|不加|不含|不放|没有|少放|去掉|别放|除了|no)\s*$/;
const NOT_ANY_MORE = /^\s*(?:不要(?:了|$|[\s,，、])|不用了|先不|取消|换成|改成|改为|换)/;
/** Somebody asking, not ordering. */
const ASKING = /[?]|多少钱|怎么卖|(?:有|还有|是)[^\s]{0,6}吗|吗$/;

/** A number here; or one in China, eleven digits run together (138…), unless it's one of ours with its 1 before it. */
const PHONE = /(?<!\d)(?:\+?86[- ]?)?(1(?!(?:604|778|236|672|250|403|587|825|780|416|647|437|905|514|438)\d{7}(?!\d))[3-9]\d{9})(?!\d)|(?<!\d)(?:\+?1[-. ]?)?\(?([2-9]\d{2})\)?[-. ]?(\d{3})[-. ]?(\d{4})(?!\d)/;
const UNPAID = /(?:还没|没有?|未|待|先不|不)(?:付|转|给)(?:款|账|钱|了)?/;
// (入数, 过数: as Hong Kong says it)
const PAID = /已(?:经)?(?:付|转|交)(?:了|过|款|账|钱|好)*|已?(?:入|过)(?:咗|了)?数|(?:付|转|交)(?:款|账|钱)?(?:了|过|好了?)|(?<![a-z])paid(?![a-z])|(?<![a-z])e-?transfer(?:r?ed| sent)|(?:e-?)?transfer(?:已|了)/;
const MONEY = /(?:共|一共|总共|合计|=)?\s*(?:cad?\s*)?\$\s*\d+(?:\.\d+)?|(?:共|一共|总共|合计|=)?\s*\d+(?:\.\d+)?\s*(?:刀|加币|元|块钱)|(?:一共|总共|合计)\s*\d+(?:\.\d+)?/g;
const WHEN = /(?:这|下|本)?(?:周|星期|礼拜)[一二三四五六日天](?:[上中下]午|晚上?)?|(?:今|明|后)[天晚早]|[上中下]午|晚上|中午|\d{1,2}(?::\d{2}|点半?(?:\d{1,2}分?)?)(?:\s*(?:am|pm))?(?:\s*[-~到至]\s*\d{1,2}(?::\d{2}|点半?)?)?|\d{1,2}\s*(?:am|pm)|\d{1,2}月\d{1,2}[日号]?|\d{1,2}\/\d{1,2}|\d{1,2}号(?=\D|$)/g;
const STREET = /(?:(?:#|unit |apt )?\d{1,5}\s*[-,]?\s*)?\d{2,5}\s+(?:[a-z0-9.'#]+\s+){0,4}?(?:st|street|ave|avenue|rd|road|dr|drive|way|blvd|cres|crescent|pl|place|ct|court|ln|lane|hwy|kingsway|broadway)(?![a-z])\.?(?:[\s,]+(?:#|unit |apt )?\d{1,5}(?![\d-]))?(?:[\s,]+[a-z]\d[a-z]\s?\d[a-z]\d)?|(?<![a-z\d])[a-z]\d[a-z]\s?\d[a-z]\d(?![a-z\d])/;
const TO_DOOR = /送货|送到|送上门|配送|外送|邮寄|(?<!免)送|deliver(?:y|ed)?/;
const TO_FETCH = /自提|自取|来取|来拿|去拿|去取|pick ?-?up/;
/** Words that say nothing by themselves. */
const FILLER = /^(?:那|就|先|请|帮我|给我|我|要|来|订|定|买|加|和|跟|与|还有|再|也|的|了|共|一共|总共|份|个|谢谢你?|谢了|多谢|感谢|麻烦了?|辛苦了?|报名|接龙|打卡|参加|参团|跟团|老板娘?|群主|团长|亲|备注|电话|手机号?|地址|姓名|昵称|微信名?|商品|数量|规格|每?样|种|哈+|啊|哦|呀|吧|呢|嗯|好的?|ok|and|the|please|pls|thanks?|thank you|thx|i|want|need|order|x|自提|自取|来取|来拿|取货|送货|配送|delivery|pick ?-?up)+$/i;

// ---------- the goods, by whatever they may be called ----------

interface Known {
  good: ReadGood;
  /** its name's words with how much it is taken out, and its other names */
  bases: string[];
  /** the options and amounts in its name: "2升", "大份", "10kg" */
  extras: string[];
}
const SIZE_IN = /\d+(?:\.\d+)?\s*(?:公斤|千克|毫升|盎司|磅|斤|克|升|寸|人份?|个|只|枚|片|块|粒|颗|袋|盒|包|瓶|罐|kgs?|lbs?|oz|ml|cm|g|l|pcs?|pack|ct)(?![a-z])/g;
const stem = (word: string): string => word.replace(/(?<=[a-z]{2})(?:ies)$/, "y").replace(/(?<=(?:ch|sh|x|ss))es$/, "").replace(/(?<=[a-z]{2}[^s])s$/, "");
function known(good: ReadGood): Known {
  const name = compared(plainLine(good.name));
  // (what's in brackets says how it comes, "Cinnamon Rolls (box of 6)": nobody calls it that)
  const called = name.replace(/\([^)]*\)/g, " ").trim() || name;
  const variant = compared(plainLine(good.variant)).replace(/\s+/g, "");
  const extras = [...(name.match(SIZE_IN) ?? [])].map((one) => one.replace(/\s+/g, ""));
  if (variant) extras.push(variant, ...(/^[大中小]./.test(variant) ? [variant[0]] : []), ...(/^\d+(?:\.\d+)?/.exec(variant) ?? []));
  const base = called.replace(SIZE_IN, " ").replace(/[^\u3400-\u9fffa-z0-9]+/g, " ").trim();
  const others = HAN.test(base) ? base.split(" ").flatMap((word) => otherNames(word)) : [];
  return { good, bases: [base, ...others].filter(Boolean), extras: [...new Set(extras)].sort((a, b) => b.length - a.length) };
}

/** A stretch of a row that names one good, or one of several; or (`among` empty) something with a number at it that isn't on the list. */
interface Group {
  from: number;
  to: number;
  among: Set<Known>;
  /** characters of it that are a name's */
  hit: number;
  /** there's more to the word than the good's name, so it may be another thing: 冬瓜排骨汤 for 玉米排骨汤, 鸡蛋饼 for 鸡蛋 */
  doubt?: boolean;
  /** the part of it that isn't the name, and is said to the shop: 微辣, of 酸菜鱼微辣2份 */
  say?: [from: number, to: number];
}
const both = (a: ReadonlySet<Known>, b: ReadonlySet<Known>): Set<Known> => new Set([...a].filter((one) => b.has(one)));
/** A name's character said once more than it's in the name: 牛牛 is somebody, not 牛腱 twice over. */
const twice = (bit: string, said: string, among: ReadonlySet<Known>): boolean => HAN.test(bit) && ![...among].some(({ bases, extras }) => bases.some((base) => [...bit].every((ch) => (base + extras.join("")).split(ch).length >= (said + bit).split(ch).length)));

/** The longest bit of any good's name that starts at `at`, and whose names it's in. */
function chunkAt(text: string, at: number, goods: readonly Known[]): { to: number; among: Set<Known> } | null {
  if (at >= text.length) return null;
  if (HAN.test(text[at])) {
    let to = at, among = new Set<Known>();
    for (let end = at + 1; end <= text.length && HAN.test(text[end - 1]); end++) {
      const bit = text.slice(at, end);
      const has = goods.filter((one) => one.bases.some((base) => base.includes(bit)) || one.extras.some((extra) => extra === bit));
      if (!has.length) break;
      [to, among] = [end, new Set(has)];
    }
    return to > at ? { to, among } : null;
  }
  if (!/[a-z]/.test(text[at]) || /[a-z]/.test(text[at - 1] ?? "")) return null;
  const word = /^[a-z]+/.exec(text.slice(at))![0];
  const has = goods.filter((one) => one.bases.some((base) => base.split(/[^a-z]+/).some((said) => said === word || (word.length >= 3 && stem(said) === stem(word)) || (word.length >= 4 && said.startsWith(word)))));
  return has.length ? { to: at + word.length, among: new Set(has) } : null;
}
/** "A餐 宫保鸡丁饭": the letter its name begins with is what it's called. */
const coded = (among: ReadonlySet<Known>, word: string): boolean => /^[a-z]$/.test(word) && [...among].some(({ bases }) => bases[0]?.split(/[^a-z]/)[0] === word);

/** Every stretch of `text` that names a good. `open`: characters still to be read (the rest are a number's, a price's, a day's). */
function groupsIn(text: string, open: (at: number) => boolean, goods: readonly Known[], labels: ReadonlyMap<string, Known>): Group[] {
  const groups: Group[] = [];
  for (let at = 0; at < text.length; ) {
    if (!open(at)) {
      at++;
      continue;
    }
    // ("A2", "b款1", "⟦1⟧×2", "3号一份": as the list above them has it)
    const label = /^(?:⟦(\d{1,2})⟧|([a-z])(?![a-z])(?:款|号|组|套餐?|餐)?|(?:第)?(\d{1,2})(?:号|款|种)(?![来拿取到下上早晚中]))/.exec(text.slice(at));
    const marked = label && !/[a-z\d]/.test(text[at - 1] ?? "") ? labels.get(label[1] ?? label[2] ?? label[3]) : undefined;
    const last = groups[groups.length - 1];
    const chunk = marked ? { to: at + label![0].length, among: new Set([marked]) } : (optionAt(text, at, last, goods) ?? chunkAt(text, at, goods));
    if (!chunk) {
      at++;
      continue;
    }
    const between = last ? text.slice(last.to, at) : "";
    const same = last && !marked && /^(?:\s|的)?$/.test(between) ? both(last.among, chunk.among) : null;
    // (two goods side by side, 排骨 排骨汤: one that's a good's whole name is that one)
    if (last && same?.size && !(between && wholeName(text.slice(last.from, last.to), last.among)) && !twice(text.slice(at, chunk.to), text.slice(last.from, last.to), same)) {
      last.among = same;
      last.hit += chunk.to - at;
      last.to = chunk.to;
    } else groups.push({ from: at, to: chunk.to, among: chunk.among, hit: marked || /\d/.test(text[at]) || coded(chunk.among, text.slice(at, chunk.to)) ? 2 : HAN.test(text[at]) ? chunk.to - at : chunk.to - at >= 3 ? 2 : 1 });
    at = chunk.to;
  }
  return groups;
}
/** Another option of the good just named, said by itself: "排骨汤（1升）2份、（2升）1份". (The one right after its name: `narrow`.) */
function optionAt(text: string, at: number, last: Group | undefined, goods: readonly Known[]): { to: number; among: Set<Known> } | null {
  if (!last || /^(?:的|\s|[(\-·:])*$/.test(text.slice(last.to, at)) || /[\d.]/.test(text[at - 1])) return null;
  const names = new Set([...last.among].map(({ good }) => good.name));
  const found = goods.filter(({ good, extras }) => names.has(good.name) && good.variant && extras.some((extra) => extra.length > 1 && !/^\d+$/.test(extra) && text.startsWith(extra, at)));
  if (found.length !== 1) return null;
  const to = at + found[0].extras.find((extra) => extra.length > 1 && !/^\d+$/.test(extra) && text.startsWith(extra, at))!.length;
  return { to: /[)\]]/.test(text[to] ?? "") ? to + 1 : to, among: new Set(found) };
}
/** 北海道吐司 for 北海道牛奶吐司: each of its characters, in the name's order. */
const inOrder = (said: string, base: string): boolean => {
  let at = -1;
  return [...said].every((ch) => (at = base.indexOf(ch, at + 1)) >= 0);
};
/** The one a word is the whole name of. */
function wholeName(said: string, among: ReadonlySet<Known>): Known | null {
  const bare = said.replace(/[\s的]+/g, "");
  const exact = [...among].filter((one) => one.bases.some((base) => base.replace(/\s+/g, "") === bare));
  return exact.length === 1 ? exact[0] : null;
}
/** Which of several a word is: the only one, the one it's the whole name of, or the one whose name ends so (鸡蛋 is 土鸡蛋, not 鸡蛋饼: a Chinese name ends with what the thing is). */
function meant(said: string, among: ReadonlySet<Known>): Known | null {
  if (among.size === 1) return [...among][0];
  const whole = wholeName(said, among);
  if (whole) return whole;
  const bare = said.replace(/[\s的]+/g, "");
  const ends = [...among].filter((one) => one.bases.some((base) => base.endsWith(bare)));
  return HAN.test(bare) && ends.length === 1 ? ends[0] : null;
}

/** Grams in one of each. */
const GRAMS: [RegExp, number][] = [
  [/^(?:公斤|千克|kgs?|kilos?)$/, 1000],
  [/^(?:市?斤)$/, 500],
  [/^(?:磅|lbs?|pounds?)$/, 453.6],
  [/^(?:盎司|oz|ounces?)$/, 28.35],
  [/^(?:克|g)$/, 1],
];
const OWN_GRAMS: Record<WeightUnit, number> = { kg: 1000, lb: 453.6, oz: 28.35, g: 1 };

/**
 * So many of a good, in what an order keeps: thousandths, by its own unit. `sure`: it's sold so; if not (kilos of what's sold
 * by the pound, two bags of it, half a box), `qty` is the nearest there is, to be asked about.
 */
function amountOf({ good, extras }: Known, { n, unit }: Many): { qty: number; sure: boolean } {
  const own = weighed(good.unit) ? good.unit : null;
  const grams = GRAMS.find(([is]) => is.test(unit))?.[1];
  let many = n, sure = true;
  if (grams) {
    sure = own !== null && OWN_GRAMS[own] === grams;
    many = own ? (n * grams) / OWN_GRAMS[own] : 0;
  } else if (own && unit) sure = false;
  else if (/^(?:打|dozens?)$/.test(unit)) {
    if (good.unit === "each") many = n * 12;
    else sure = extras.some((extra) => /^12\D/.test(extra));
  } else if (!own && unit) {
    // (鸡蛋60枚, of the ones sold 30 to a box)
    const holds = Number(extras.map((extra) => /^(\d+)(.+)$/.exec(extra)).find((m) => m?.[2] === unit)?.[1] ?? 0);
    if (holds > 1 && n >= holds) many = n / holds;
  }
  const exact = Math.round(many * (own ? WEIGHTS[own].scale : 1000));
  const qty = Math.max(good.least, Math.round(exact / good.step) * good.step);
  return { qty, sure: sure && qty === exact };
}

// ---------- a row ----------

interface List {
  goods: Known[];
  labels: ReadonlyMap<string, Known>;
  /** the only good it can be, where nothing is named */
  sole: Known | null;
  places: ReadPlace[];
}

/** Is there something to order, a number or a place in this word? */
function saysSomething(word: string, list: List): boolean {
  if (!word) return false;
  if (PHONE.test(word) || PAID.test(word) || ALONE.test(word) || EACH.test(word) || ALL_OF_IT.test(word) || SAME.test(word) || OFF.test(word)) return true;
  return groupsIn(word, () => true, list.goods, list.labels).some((group) => group.hit >= 2 || amountBy(word, group) !== null);
}
/** A number beside a good, and where it stands: `at`, its first figure. */
interface Beside extends Many {
  from: number;
  at: number;
  to: number;
}
/** The number right after a group, or right before it. */
const amountBy = (text: string, group: Group): Beside | null => manyAfter(text, group) ?? manyBefore(text, group);
function manyAfter(text: string, { to }: Group): Beside | null {
  const m = AFTER.exec(text.slice(to));
  return m && { ...manyOf(m), from: to, at: to + m[0].indexOf(m[1]), to: to + m[0].length };
}
function manyBefore(text: string, { from }: Group): Beside | null {
  const m = BEFORE.exec(text.slice(0, from));
  const at = m ? m.index + m[0].indexOf(m[1]) : 0;
  return m && { ...manyOf(m), from: at, at, to: from };
}
/** What's said before a thing, and after it, that's no part of what it's called. */
const LEAD = /^(?:麻烦|我们?|[你您]们?家?的?|帮|要|来|订|定|买|加|再|还有?|也|另外|外加|一?共|总共|和|跟|与|及|各|的|拿|先|请|给|留|想|就|那|这|个|带|吃|换成|改成|改为|换|x|(?:and|plus|i|want|need|please|pls|some|of)(?![a-z])| )+/;
const TRAIL = /(?:谢+|多谢|感谢|麻烦|哈+|啊|哦|吧|呢|了|的|和|跟|与|及|加|还有|要|来|各|一?共|总共|数量|(?<![a-z])(?:x|and|plus|please|pls|thanks?|thx)| )+$/;
/** What follows a thing or its number and isn't a thing itself: 不要辣, 谢谢, 送到门口. */
const SAID = /^(?:不|给|放|要|请|麻烦|谢|明[天早晚]|今|后天|周|星期|礼拜|下[午班次周楼]|上[午门楼次]|晚|早[上点]|到|送|拿|取|来|留|帮|都|还|再|也|就|我|各|约|大概|差不多|数量|可以|能|会|有|多少|怎么|什么|行|吗|哈|啊|哦|吧|呢|了|的|和|跟|与|及|一?共|总共|自提|自取|已|付|转|没|未|先|分|装|切|打包|好|(?:pick|paid|please|pls|thanks?|thx|and|for|on|at|to|is|by|from|after|before|no|not|with|will|can|in|leave|drop)(?![a-z]))/;
/** How they'd like it: 微辣, 不要葱, 切片. It may stand between a good and its number. */
const LIKED = /^(?:[微小中大特少多重加免走去无半全正][辣糖盐油冰葱蒜姜甜咸麻骨皮头]+|[不别](?!用|了|是|够)[\u3400-\u9fff]{1,5}|要[\u3400-\u9fff]{1,5}的|切[\u3400-\u9fff]{1,4}|去[\u3400-\u9fff]{1,3}|分开装?|真空包?装?)$/;
/** A number after one of these is a door's, not how many. */
const DOOR = /(?:密码|门禁|门牌|单元|房号?|室|栋|座|呼叫|(?<![a-z])(?:unit|apt|suite|buzz(?:er)?|code|room|gate|tower|building|entry|dial))$/;
const COUNTED_OFF = new RegExp(String.raw`(?<![\d./$⟦#]|\d:)(?:\d{1,3}(?:\.\d{1,2})?(?!\d)|${NUM}(?=\s*${UNIT}))\s*(?:${UNIT})?半?`, "g");
const WORDS = /[a-z]+(?:[ '-][a-z]+)*|[\u3400-\u9fff]+/g;

/** What each word is with nothing round it, or null if there's nothing to it: "我要订年糕" is 年糕, "谢谢" isn't anything. */
function thing(word: string): { from: number; to: number } | null {
  const from = LEAD.exec(word)?.[0].length ?? 0;
  const to = word.length - (TRAIL.exec(word.slice(from))?.[0].length ?? 0);
  const bare = word.slice(from, to);
  return bare && !SAID.test(bare) && !FILLER.test(bare) && !DOOR.test(bare) && bare.length <= (HAN.test(bare) ? 10 : 30) ? { from, to } : null;
}
/** The rest of the words each good's name stands in (新鲜鸡蛋, 鸡蛋饼), and what else has a number at it: things that aren't on the list. */
function others(now: string, groups: readonly Group[]): Group[] {
  const gap = (text: string, from: number, to: number) => text.slice(0, from) + "\u0001".repeat(to - from) + text.slice(to);
  let free = now.replace(COUNTED_OFF, (many) => "\u0001".repeat(many.length));
  for (const { from, to } of groups) free = gap(free, from, to);
  for (const group of groups) {
    if (!HAN.test(now[group.from])) continue;
    const said = now.slice(group.from, group.to);
    const front = /[\u3400-\u9fff]+$/.exec(free.slice(0, group.from))?.[0] ?? "", back = /^[\u3400-\u9fff]+/.exec(free.slice(group.to))?.[0] ?? "";
    const whole = wholeName(said, group.among) !== null;
    // ("2份微辣酸菜鱼", "酸菜鱼不要辣2份": the number's still the fish's; in "2份凉皮和酸菜鱼" it isn't)
    if (front && (LIKED.test(front) || (whole && thing(front)?.to === front.length)) && manyBefore(now, { ...group, from: group.from - front.length })) {
      group.say = [group.from - front.length, group.from];
      group.from -= front.length;
    } else if (front && !whole && !LIKED.test(front)) {
      const head = thing(front);
      if (head && head.to === front.length) {
        group.say = [group.from - (head.to - head.from), group.from];
        [group.from, group.doubt] = [group.say[0], true];
      }
    }
    if (LIKED.test(back) && manyAfter(now, { ...group, to: group.to + back.length })) {
      group.say = [group.to, group.to + back.length];
      group.to += back.length;
    } else if (back && !SAID.test(back) && !LIKED.test(back)) {
      const tail = thing(back);
      if (tail && tail.from === 0) {
        group.say = [group.to, group.to + tail.to];
        [group.to, group.doubt] = [group.say[1], true];
      }
    }
    free = gap(free, group.from, group.to);
  }
  const more: Group[] = [];
  for (const m of free.matchAll(WORDS)) {
    const word = thing(m[0]);
    if (!word) continue;
    const group: Group = { from: m.index + word.from, to: m.index + word.to, among: new Set(), hit: 0 };
    // (王小美 三份: a number in figures, or of something)
    if ([manyAfter(now, group), manyBefore(now, group)].some((one) => one && (one.unit || /\d/.test(now[one.at])))) more.push(group);
  }
  return [...groups, ...more].sort((a, b) => a.from - b.from);
}

/** The words a good is counted by, as it's sold. */
const COUNTED: Partial<Record<Unit, RegExp>> = { bag: /^[袋包]$|^bags?$/, pack: /^[包袋]$|^packs?$/, box: /^[盒箱]$|^box(?:es)?$/, portion: /^[份分例]$/, each: /^[个只条块件]$/, lb: /^(?:磅|lbs?)$/ };
const counts = (group: Group, unit: string): boolean => unit !== "" && [...group.among].some(({ good }) => COUNTED[good.unit]?.test(unit));

/**
 * Whose a number between two goods is, the one's before it or the one's after: "大米2 鸡蛋" and "大米 2鸡蛋", "鸡蛋+四包小米",
 * "2大米1鸡蛋". A sign binds it (x2, 2x); then whichever it stands closer to; then what it's counted by; then whichever
 * would have none without it.
 */
function isLast(text: string, last: Group, next: Group, one: Beside, lastHas: boolean, nextHas: boolean): boolean {
  const lead = text.slice(last.to, one.at), tail = text.slice(one.at, next.from).replace(MANY_FIRST, "");
  if (/[x×*:=(]\s*$/.test(lead)) return true;
  if (/^\s*[x×*]/.test(tail)) return false;
  if (lastHas) return false;
  if (lead.length !== tail.length) return lead.length < tail.length;
  return nextHas || counts(last, one.unit) || !counts(next, one.unit);
}

/** Whose a row is, and where what they said after it begins. */
interface Whose {
  name: string;
  rest: number;
  /** a word of theirs with a number at it that nothing on the list is */
  odd?: string;
}
/**
 * Whose it is. A nickname comes first in every 接龙; one in English may be two words. "老孙头小贝 四份" may be 老孙头's 小贝 or
 * 老孙头小贝's something: then it's both, and whichever leaves less over is right (`readRow`).
 */
function nameOff(text: string, list: List): Whose[] {
  const words = [...text.matchAll(/[^\s,、:;|]+/g)];
  // (a form somebody filled in: "姓名：王小美 商品：大米")
  if (words.length > 1 && /^(?:姓名|昵称|名字|收货人|微信名?|name)$/i.test(words[0][0])) words.shift();
  if (!words.length) return [{ name: "", rest: 0 }];
  const said = (at: number) => compared(words[at][0]);
  const first = said(0);
  // ("王小美大米1鸡蛋2", "小七一个牛奶吐司", with nothing between: her name is what's before the first good that has a number, or that ends it)
  const ahead = (from: number) => {
    const m = BEFORE.exec(first.slice(0, from));
    // (小七羊肉2: a 七 is a name's more often than a number, unless it counts something)
    return m && (m[2] || /\d/.test(m[1])) ? m.index + m[0].indexOf(m[1]) : null;
  };
  const cutAt = (glued: Group): Whose => {
    // (大宝贝肉松小贝1, 牛牛北海道吐司2: the good begins where its own name does, not with the character before it)
    const inOne = (from: number) => [...glued.among].some(({ bases }) => bases.some((base) => inOrder(first.slice(from, glued.to), base)));
    const doubled = glued.from > 0 && first[glued.from - 1] === first[glued.from] && ![...glued.among].some(({ bases }) => bases.some((base) => base.includes(first.slice(glued.from, glued.to))));
    const from = (doubled || !inOne(glued.from)) && glued.to - glued.from > 2 && inOne(glued.from + 1) ? glued.from + 1 : glued.from;
    const cut = ahead(from) ?? from;
    // (they began with what they want: whoever they are comes later, or isn't said)
    const name = words[0][0].slice(0, cut), rest = words[0].index + cut;
    // ("2B王酱油x3+虾饺x3", "二宝妈3份凉皮1份蜜柚": and something that isn't on the list between the two)
    const before = clean(name).replace(/(?:和|跟|与|及|加)$/, "");
    const [many, want] = [NAME_AND_MANY.exec(before), NAME_AND_THING.exec(before)];
    return many ? { name: before.slice(0, many[1].length), rest, odd: before } : want ? { name: before.slice(0, want[1].length), rest, odd: want[2] } : { name, rest };
  };
  const inIt = groupsIn(first, () => true, list.goods, list.labels).filter((group) => group.hit >= 2);
  const sure = inIt.find((group) => AFTER.test(first.slice(group.to)) || ahead(group.from) !== null || (group.to === first.length && words.length === 1));
  if (sure) return [cutAt(sure)];
  const ends = inIt.find((group) => group.to === first.length && AFTER.test(compared(text.slice(words[0].index + first.length))));
  return [wholeWord(), ...(ends ? [cutAt(ends)] : [])];

  function wholeWord(): Whose {
  // ("Amy+1", "王姐2箱": a number of the only thing there is)
  const many = NAME_AND_MANY.exec(first);
  if (many) {
    const name = words[0][0].slice(0, many[1].length);
    if (!words.slice(1).some((_, at) => saysSomething(said(at + 1), list))) return { name, rest: words[0].index + name.length };
    // ("8楼陈太凉皮+2 千层1", with no 凉皮 on the list: where her name ends isn't known, but the 2 is of something)
    return { name, rest: words[0].index + first.length, ...(!/\+1$/.test(first) && { odd: words[0][0] }) };
  }
  const want = NAME_AND_THING.exec(first);
  if (want) return { name: words[0][0].slice(0, want[1].length), rest: words[0].index + want[1].length };
  // ("二宝妈3 包 大米")
  const count = words.length > 2 && COUNTS.test(said(1)) ? /^(.*\D)\d{1,2}$/.exec(first) : null;
  if (count) return { name: words[0][0].slice(0, count[1].length), rest: words[0].index + count[1].length };
  let end = 1;
  while (end < words.length && end < 4 && /^[a-z.'-]+$/.test(first) && /^[a-z.'-]+$/.test(said(end)) && !saysSomething(said(end), list) && !FILLER.test(said(end))) end++;
  const last = words[end - 1];
  return { name: text.slice(words[0].index, last.index + last[0].length), rest: last.index + last[0].length };
  }
}

const COUNTS = new RegExp(String.raw`^${UNIT}$`);
const NAME_AND_MANY = new RegExp(String.raw`^(.*?[^\d+x×*(])(?:[+x×*(]\s*\d{1,2}(?:${UNIT})?\)?|(?:\d{1,2}|[一二两三四五六七八九十半])\s*${UNIT})$`);
/** "大宝贝三份豆腐": something she wants, right after her name, that isn't on the list. */
const NAME_AND_THING = new RegExp(String.raw`^(.*?[^\d+x×*])((?:\d{1,2}|[一二两三四五六七八九十半])\s*${UNIT}[\u3400-\u9fff]{1,6})$`);
const clean = (text: string): string => text.replace(/⟦(\d+)⟧/g, "$1").replace(/\s+/g, " ").replace(/^[\s,、:;.\-–—+*=|~!@]+|[\s,、:;.\-–—+*=|~!(]+$/g, "").trim();

/** A row's words, and which of them have been read: what's taken is a gap to whatever reads after it; what's `kept` is too, but it's still said to the shop. */
function strip(own: string) {
  const text = compared(own);
  const taken = new Uint8Array(text.length);
  const take = (from: number, to: number, kept = false) => void taken.fill(kept ? 2 : 1, from, to);
  const left = (withKept = false) => Array.from(text, (ch, at) => (taken[at] === 1 || (taken[at] === 2 && !withKept) ? "\u0001" : ch)).join("");
  return {
    own,
    text,
    take,
    left,
    free: (from: number, to: number) => !taken.subarray(from, to).some(Boolean),
    /** What the rule finds in what's left, taken out of it: as it was written, or "". */
    spot(rule: RegExp): string {
      const m = rule.exec(left());
      if (!m) return "";
      take(m.index, m.index + m[0].length);
      return own.slice(m.index, m.index + m[0].length);
    },
    each(rule: RegExp, use: (from: number, to: number) => void) {
      for (const m of left().matchAll(rule)) use(m.index, m.index + m[0].length);
    },
  };
}
type Strip = ReturnType<typeof strip>;

/** What they want, a good at a time, each with the number at it (null: none said). */
interface Wanted extends Many {
  group: Group;
  none: boolean;
  /** where it stands, its number too */
  from: number;
  to: number;
}
function wantedIn({ text, take, left, free }: Strip, list: List): Wanted[] {
  const now = left();
  const groups = groupsIn(now, (at) => free(at, at + 1), list.goods, list.labels).filter((group) => {
    if (NOT_THIS.test(text.slice(0, group.from))) return false;
    if (NOT_ANY_MORE.test(text.slice(group.to))) {
      take(group.from, group.to, true);
      return false;
    }
    if (group.hit >= 2) return true;
    // (one character by itself, 米2 蛋1: only with a number at it, and nothing else round it)
    const near = amountBy(now, group);
    if (!near || (near.from < group.from && /[\u3400-\u9fffa-z]/.test(text[group.to] ?? "") && !chunkAt(text, group.to, list.goods))) return false;
    // (酱油2, where there's a good with a 油 in its name)
    const front = /[\u3400-\u9fff]+$/.exec(now.slice(0, group.from).replace(COUNTED_OFF, (many) => " ".repeat(many.length)))?.[0];
    return !front || !thing(front);
  });
  // ("东北大米2", where another good is 东北珍珠米: a word run into the next, that ends no good's name, says which kind the next is)
  const named = groups.filter((group, at) => {
    const next = groups[at + 1];
    const said = text.slice(group.from, group.to);
    const kind = next?.from === group.to && !EACH.test(now) && !!amountBy(now, next) && ![...group.among].some(({ bases }) => bases.some((base) => base.endsWith(said)));
    if (kind) take(group.from, group.to);
    return !kind;
  });
  named.forEach((group, at) => narrow(text, group, named[at + 1]));
  const things = others(left().replace(EACH, (each) => "\u0001".repeat(each.length)), named);
  // whose each number is: the first one's before it, the last one's after it, and what stands between two of them
  const beside = (one: Beside | null) => (one && free(one.at, one.at + 1) ? one : null);
  const first = things.length ? beside(manyBefore(now, things[0])) : null;
  const last = things.length ? beside(manyAfter(now, things[things.length - 1])) : null;
  const gaps = things.slice(1).map((next, at) => {
    const after = beside(manyAfter(now, things[at])), before = beside(manyBefore(now, next));
    return { mine: after && after.at < next.from ? after : null, theirs: before && before.at >= things[at].to ? before : null };
  });
  // (one between each two of them, and one at one end only: they're all written the same way round; at both ends, there's no telling)
  const shared = gaps.every(({ mine, theirs }) => mine && theirs && mine.at === theirs.at);
  const even = shared && !first !== !last;
  if (gaps.length && shared && first && last) for (const group of things) group.doubt = true;
  const got: (Beside | null)[] = things.map(() => null);
  if (things.length) got[0] = first;
  if (things.length === 1 && first && last) {
    // (a number on either side of the only thing there is: the nearer one's, "2份 小米3"; or there's no telling)
    const [ahead, behind] = [things[0].from - first.at - (MANY_FIRST.exec(now.slice(first.at))?.[0].length ?? 1), last.at - things[0].to];
    if (behind <= ahead) got[0] = last;
    if (behind === ahead || (first.unit && last.unit)) things[0].doubt = true;
  }
  gaps.forEach(({ mine, theirs }, at) => {
    if (!mine || !theirs || mine.at !== theirs.at) {
      got[at] ??= mine;
      got[at + 1] = theirs;
    } else if (even ? !!last : isLast(now, things[at], things[at + 1], mine, !!got[at], !!(gaps[at + 1] ? gaps[at + 1].mine : last))) got[at] = mine;
    else got[at + 1] = theirs;
  });
  if (things.length) got[things.length - 1] ??= last;
  return things.flatMap((group, at): Wanted[] => {
    const one = got[at];
    // (a word that turned out to have no number is only a word)
    if (!one && !group.among.size) return [];
    take(group.from, group.to);
    if (one) take(one.from, one.to);
    if (group.say && !group.doubt) take(...group.say, true);
    return [{ group, n: one?.n ?? 1, unit: one?.unit ?? "", none: !one, from: Math.min(group.from, one?.from ?? group.from), to: Math.max(group.to, one?.to ?? group.to) }];
  });
}
const whole = (good: Known) => ({ group: { from: 0, to: 0, among: new Set([good]), hit: 2 }, none: false, from: 0, to: 0 });

function readRow(raw: string, no: number | null, body: string, list: List, before: ChainRow | null): ChainRow {
  const [first, ...others] = nameOff(body, list).map((whose) => readFrom(raw, no, body, whose, list, before));
  return others.reduce((best, one) => (one.loose < best.loose ? one : best), first).row;
}
/** The row, and how many loose ends it leaves: numbers of nothing, things to be asked, nothing wanted at all. */
function readFrom(raw: string, no: number | null, body: string, { name, rest, odd }: Whose, list: List, before: ChainRow | null): { row: ChainRow; loose: number } {
  const words = strip(body.slice(rest));
  const { own, text, take, left, spot } = words;
  const row: ChainRow = { raw, no, name: clean(name), phone: "", lines: [], ask: [], place: null, address: "", paid: false, note: "", off: false, bare: false };

  const phone = PHONE.exec(text);
  if (phone) {
    row.phone = phone[1] ?? phone[2] + phone[3] + phone[4];
    take(phone.index, phone.index + phone[0].length);
  }
  row.address = clean(spot(STREET));
  row.paid = !spot(UNPAID) && !!spot(PAID);
  words.each(MONEY, (from, to) => take(from, to));
  // (a day is said to the shop; but "1号" is the first good, where the list above numbers them so)
  words.each(WHEN, (from, to) => !list.labels.has(/^(\d{1,2})号$/.exec(text.slice(from, to))?.[1] ?? "") && take(from, to, true));

  const wanted = wantedIn(words, list);
  let loose = 0;
  const each = EACH.exec(left());
  if (each) {
    take(each.index, each.index + each[0].length);
    for (const one of wanted) if (one.none) Object.assign(one, manyOf(each), { none: false });
    if (!wanted.length) wanted.push(...list.goods.map((good) => ({ ...whole(good), ...manyOf(each) })));
  } else if (!wanted.length && ALL_OF_IT.test(clean(left().replace(/\u0001/g, " ")))) {
    take(0, text.length);
    wanted.push(...list.goods.map((good) => ({ ...whole(good), n: 1, unit: "" })));
  }
  const add = (one: Known, many: Many, word: string) => {
    const { qty, sure } = amountOf(one, many);
    const had = row.lines.find((line) => line.itemId === one.good.id);
    if (!sure) row.ask.push({ word, qty: qty / (weighed(one.good.unit) ? WEIGHTS[one.good.unit].scale / 1000 : 1), among: [one.good.id] });
    else if (had) had.qty += qty;
    else row.lines.push({ itemId: one.good.id, qty });
  };
  // ("大米有货吗？要2袋": a good with no number, and further on a number with no good)
  const lone = wanted.filter((one) => one.none);
  const spare = lone.length === 1 ? pieces(left(true)).find(([piece]) => ALONE.test(piece)) : undefined;
  if (spare) {
    Object.assign(lone[0], manyOf(ALONE.exec(spare[0])!), { none: false });
    take(spare[1], spare[1] + spare[0].length);
  }
  for (const { group, n, unit, none, from, to } of wanted) {
    const said = own.slice(group.from, group.to).trim();
    // (柚子两箱, where all there is is 蜜柚)
    const sole = list.sole && Array.from(said).some((ch) => HAN.test(ch) && list.sole!.bases.some((base) => base.includes(compared(ch)))) ? list.sole : null;
    const one = group.among.size ? (group.doubt ? null : meant(text.slice(group.from, group.to), group.among)) : sole;
    if (one) add(one, { n, unit }, none ? said : `${said}${n}${unit}`);
    else row.ask.push({ ...(group.doubt && group.say && { said: own.slice(...group.say) }), word: group.among.size > 1 && !group.doubt ? said : own.slice(from, to).replace(EDGES, "").trim(), qty: Math.round(n * 1000), among: [...(group.among.size ? group.among : list.sole ? [list.sole] : [])].map(({ good }) => good.id) });
  }

  if (odd) row.ask.unshift({ word: odd, qty: 1000, among: [] });

  // what's left: the same as the one above, a place, so many of the only good there is, something that isn't on the list, a word to the shop
  if (before && SAME.test(left())) {
    spot(SAME);
    row.lines.push(...before.lines.filter((line) => !row.lines.some((one) => one.itemId === line.itemId)).map((line) => ({ ...line })));
    row.ask.push(...before.ask);
  }
  row.off = !row.lines.length && OFF.test(left());
  readPlace(row, words, list.places);
  const sizes = new Set(list.goods.filter(({ good }) => row.lines.some((line) => line.itemId === good.id)).flatMap(({ extras }) => extras));
  const more: string[] = [];
  for (const [piece, at] of pieces(left(true))) {
    const word = piece.replace(EDGES, "");
    const shown = own.slice(at, at + piece.length).replace(EDGES, "");
    const bare = ALONE.exec(piece.replace(/(?:\+|和|跟|与|及|加|还有|要|来)+$/, ""));
    // ("+1+1": as many as they add up to)
    const sum = /^(?:\+\d{1,2}){2,}$/.test(piece) ? piece.split("+").reduce((total, one) => total + Number(one), 0) : 0;
    if ((bare || sum) && !row.lines.length && !row.ask.length) {
      const many = sum ? { n: sum, unit: "" } : manyOf(bare!);
      if (list.sole) add(list.sole, many, shown);
      else row.ask.push({ word: shown, qty: Math.round(many.n * 1000), among: list.goods.length <= 12 ? list.goods.map(({ good }) => good.id) : [] });
      continue;
    }
    // (how much one of them holds, as a rule; a sum, a count of kinds)
    if (sizes.has(word) && bare) loose += 0.5;
    if (sizes.has(word) || /^(?:一?共|总共|合计)\d/.test(word)) continue;
    const door = /^#?\d+$/.test(word) && more.length > 0 && DOOR.test(compared(more[more.length - 1]));
    if (bare && !door) loose++;
    // (so many of nothing is still said to the shop, and so is the number in "buzzer 205"; one by itself is a price's, as a rule)
    if (door || (/\p{L}/u.test(word) ? !FILLER.test(word) : bare && /^[+x×*]/.test(piece))) more.push(shown);
  }
  // (they began with what they want, and said who they are after it)
  if (!row.name && more.length && !/\d/.test(more[0])) row.name = clean(more.shift()!);
  row.note = clean(more.join(" ")).slice(0, 200);
  // (in a numbered list of one good, putting one's name down is having one)
  if (list.sole && no !== null && row.name && !row.lines.length && !row.ask.length && !row.off) {
    row.lines.push({ itemId: list.sole.good.id, qty: list.sole.good.least });
    row.bare = true;
  }
  return { row, loose: loose + row.ask.length + wanted.filter((one) => one.none).length / 2 + (row.lines.length || row.ask.length ? 0 : 2) + (row.name ? 0 : 1) };
}
/** The words still there, each with where it stands. A colon parts them too, but not in 10:30; a number and what it counts are one ("四 份"). */
const APART = new RegExp(String.raw`(?<![\d.])(${NUM})(\s+)(${UNIT})(?=[\s\u0001,、;]|$)`, "g");
const pieces = (left: string): [piece: string, at: number][] => [...left.replace(/:(?!\d)|(?<!\d):/g, " ").replace(APART, "$1$3$2").matchAll(/[^\s,、;|()?!。~\u0001]+/g)].map((m) => [m[0], m.index]);
const EDGES = /^[.:()\[\]!~\-–—+=*]+(?=\D)|[.:()\[\]!~\-–—+=*]+$/g;

/** "排骨汤2升", "大份红烧肉": which of a good's options it is, said beside its name. */
function narrow(text: string, group: Group, next?: Group): void {
  const wanted = [...group.among].flatMap((one) => one.extras.map((extra) => ({ one, extra }))).sort((a, b) => b.extra.length - a.extra.length);
  const skip = /^(?:的|\s|[(\-·:])*/.exec(text.slice(group.to))![0].length;
  const tail = text.slice(group.to + skip).replace(/\s+(?=\S)/, "");
  // (黄小米 2lb羊肉, where the 小米 comes in 2lb and the 羊肉 by the pound: that's how much 羊肉)
  const nexts = (extra: string) =>
    next !== undefined && /^\d/.test(extra) && text.slice(group.to + skip, next.from).replace(/\s+/g, "") === extra && (!/\s$/.test(text.slice(0, next.from)) || (counts(next, extra.replace(/^[\d.]+/, "")) && !manyAfter(text, next)));
  const after = wanted.find(({ extra }) => tail.startsWith(extra) && (extra.length > 1 || !/^\d/.test(extra)) && !nexts(extra));
  if (after) {
    group.among = new Set([...group.among].filter((one) => one.extras.includes(after.extra)));
    // (as many characters of the row as it takes, spaces in it too)
    let to = group.to + skip;
    for (let n = 0; n < after.extra.length; to++) if (text[to] !== " ") n++;
    if (after.extra.length === 1 && /^[份的]/.test(text[to] ?? "")) to++;
    if (/^[)\]]/.test(text[to] ?? "")) to++;
    group.to = to;
    return;
  }
  const head = text.slice(0, group.from).replace(/(?:的|\s)+$/, "");
  // (10kg的大米 as well as 大米10kg; but 羊肉2lb 黄小米 isn't 小米 in 2lb)
  const ownSize = (extra: string) => {
    const ahead = head.slice(0, -extra.length).trimEnd();
    return /^\d.*\D$/.test(extra) && (MANY_LAST.test(ahead) || !/[\u3400-\u9fffa-z:=(+×*]$/.test(ahead));
  };
  const before = wanted.find(({ extra }) => head.endsWith(extra) && (group.among.size > 1 || ownSize(extra)));
  if (!before) return;
  group.among = new Set([...group.among].filter((one) => one.extras.includes(before.extra)));
  group.from = head.length - before.extra.length;
}

/** Where they get it, if they say: a place of this list's, by its name or by the part of town it's in. */
function readPlace(row: ChainRow, { left, take }: Strip, places: readonly ReadPlace[]): void {
  const now = left();
  const door = TO_DOOR.exec(now), fetch = TO_FETCH.exec(now);
  const kinds = door && !fetch ? ["r:"] : fetch && !door ? ["p:"] : row.address ? ["r:", "p:"] : ["p:", "r:"];
  const town = row.address && areaOf(row.address);
  for (const kind of kinds) {
    const some = places.filter((place) => place.id.startsWith(kind));
    for (const piece of now.matchAll(/[^\s,、;:()|\u0001]+/g)) {
      const word = piece[0].replace(TO_DOOR, "").replace(TO_FETCH, "");
      if (word.length < 2) continue;
      const named = some.filter((place) => wordsOf(place.name).some((one) => word.includes(one) || (word.length >= 2 && one.includes(word))));
      const area = areaOf(word);
      const near = named.length ? named : area ? some.filter((place) => areaOf(place.name) === area) : [];
      if (near.length !== 1) continue;
      row.place = near[0].id;
      take(piece.index, piece.index + piece[0].length);
      return;
    }
    const there = town ? some.filter((place) => areaOf(place.name) === town) : [];
    if (there.length === 1 || ((kind === "r:" ? door || row.address : fetch) && some.length === 1)) {
      row.place = (there[0] ?? some[0]).id;
      return;
    }
  }
}
const PLACE_FILLER = /自提点?|自取|取货点?|附近|旁边?|门口|送货|配送|除外|地区|区域|站|pick ?-?up|delivery|near|station/g;
const wordsOf = (name: string): string[] =>
  compared(name)
    .replace(/\([^)]*\)|（[^）]*）/g, " ")
    .replace(PLACE_FILLER, " ")
    .split(/[^\u3400-\u9fffa-z0-9]+/)
    .filter((word) => (HAN.test(word) ? word.length >= 2 : word.length >= 4));

// ---------- the whole of it ----------

const ROW = /^(?:⟦(\d{1,3})⟧|(\d{1,3})\s*(?:[.、)\]:](?!\d)|\s(?=\S)))\s*/;
const EXAMPLE = /^(?:例|示例|格式|比如|example|e\.g\.)/i;

interface Block {
  no: number | null;
  /** its lines as they were written, and made plain */
  raw: string[];
  body: string[];
}

/** The numbered rows: the last list in the text that starts over (the goods may be numbered too), each with the lines under it. */
function numbered(raws: readonly string[], lines: readonly string[]): { head: string[]; blocks: Block[] } {
  let head: string[] = [], blocks: Block[] = [], last = 0, open = false;
  const above: string[] = [];
  lines.forEach((line, at) => {
    const m = ROW.exec(line);
    const no = m ? Number(m[1] ?? m[2]) : 0;
    const starts = !!m && (blocks.length ? no === 1 && last >= 1 : no >= 1);
    const next = !!m && blocks.length > 0 && no > last && no - last <= 3;
    if (starts || next) {
      if (starts) {
        // (what was numbered before was the goods')
        above.push(...blocks.flatMap((block) => block.body.map((body, n) => (n ? body : `${block.no}. ${body}`))));
        head = [...above];
        blocks = [];
      }
      blocks.push({ no, raw: [raws[at].trim()], body: [line.slice(m![0].length)] });
      last = no;
      open = true;
    } else if (!line) open = false;
    else if (open) {
      blocks[blocks.length - 1].raw.push(raws[at].trim());
      blocks[blocks.length - 1].body.push(line);
    } else {
      above.push(line);
      if (!blocks.length) head.push(line);
    }
  });
  return { head, blocks };
}
/** Messages copied out of a chat: "王小美:" and what she wrote under it. */
function messages(raws: readonly string[], lines: readonly string[]): Block[] {
  const blocks: Block[] = [];
  lines.forEach((line, at) => {
    const m = /^([^:]{1,24}):$|^(\S.{0,23}?)\s+\d{1,4}[-/.:月]\d{1,2}\S*(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?)?$/i.exec(line);
    if (m) blocks.push({ no: null, raw: [raws[at].trim()], body: [`${m[1] ?? m[2]}:`] });
    else if (line && blocks.length) {
      blocks[blocks.length - 1].raw.push(raws[at].trim());
      blocks[blocks.length - 1].body.push(line);
    }
  });
  return blocks.filter((block) => block.body.length > 1);
}

/** What the list above the names calls each good: "A. 五常大米 $38", "①土鸡蛋", "3号 羊肉片". */
function labelled(head: readonly string[], goods: readonly Known[]): { labels: Map<string, Known>; sole: Known | null } {
  const labels = new Map<string, Known>(), told = new Set<Known>();
  for (const line of head) {
    const text = compared(line);
    const m = /^(?:⟦(\d{1,2})⟧|([a-z])(?=[\s.、):：款组套\u3400-\u9fff])(?:款|组|套餐?)?|(\d{1,2})(?=[.、):号款]))[\s.、):号款]*/.exec(text);
    const body = m ? text.slice(m[0].length) : text;
    const [best, next] = goods.map((one) => ({ one, much: likeness(body, one) })).sort((a, b) => b.much - a.much);
    if (!best || best.much < 0.5 || (next && next.much === best.much)) continue;
    // (a line of the list, by its price or its number: "阿梅家的饺子 周六到货" is only a heading)
    if (m || MONEY_LINE.test(text)) told.add(best.one);
    if (m) labels.set(m[1] ?? m[2] ?? m[3], best.one);
  }
  return { labels, sole: goods.length === 1 ? goods[0] : told.size === 1 ? [...told][0] : null };
}
/** How much of a good's name a line has, from 0 to 1 (its options counted a little). */
function likeness(line: string, { bases, extras }: Known): number {
  const bare = line.replace(/\s+/g, "");
  const much = Math.max(...bases.map((base) => {
    const whole = base.replace(/\s+/g, "");
    let run = 0;
    for (let from = 0; from < whole.length; from++) for (let to = whole.length; to - from > run; to--) if (bare.includes(whole.slice(from, to))) run = to - from;
    return run >= 2 ? run / whole.length : 0;
  }));
  return much && much + (extras.some((extra) => bare.includes(extra)) ? 0.1 : 0);
}

/** A 接龙, or messages copied out of a chat, read against a list's goods and places: a row for each of them, in their order. */
export function readChain(given: string, goods: readonly ReadGood[], places: readonly ReadPlace[]): ChainRow[] {
  const raws = given.slice(0, CHAIN_MAX).split(/\r?\n/);
  const lines = raws.map(plainLine);
  const own = goods.map(known);
  const { head, blocks: rows } = numbered(raws, lines);
  let blocks = rows;
  let above = head;
  if (!blocks.length) {
    blocks = messages(raws, lines);
    above = [];
  }
  const { labels, sole } = labelled(above, own);
  const list: List = { goods: own, labels, sole, places: [...places] };
  if (!blocks.length) {
    // (no numbers and no chat: a line each, for those that name something)
    blocks = lines.flatMap((line, at) => (line && !MONEY_LINE.test(line) && line.split(/[\s,、:;]+/).slice(1).some((word) => saysSomething(compared(word), list)) ? [{ no: null, raw: [raws[at].trim()], body: [line] }] : []));
  }
  const out: ChainRow[] = [];
  for (const block of blocks.slice(0, CHAIN_ROWS)) {
    const body = block.body.join(" ").trim();
    if (!body || EXAMPLE.test(body)) continue;
    const row = readRow(block.raw.join("\n"), block.no, body, list, out[out.length - 1] ?? null);
    // (in a chat, not everything that's said is an order: 好的, 大米多少钱？)
    if (block.no === null && ((!row.lines.length && !row.ask.length) || (ASKING.test(compared(body)) && !/要|来|订|\+\d/.test(body)))) continue;
    out.push(row);
  }
  // (one list, numbered, with a price in most of its lines and no names: the goods themselves, and nobody in yet)
  const priced = blocks.filter((block) => MONEY_LINE.test(block.body[0])).length;
  return blocks.length && priced * 2 > blocks.length && out.every((row) => !row.phone && (!row.name || own.some((one) => likeness(compared(row.name), one) >= 0.5))) ? [] : out;
}
const MONEY_LINE = /\$\s*\d|\d\s*(?:刀|元)/;

// ---------- a roster pasted again ----------

/** Somebody who's in the list already. */
export interface InAlready {
  seq: number;
  name: string;
  lines: readonly (readonly [itemId: string, qty: number])[];
}
const nameKey = (name: string): string => compared(plainLine(name)).replace(/[\s\-_.·~]+/g, "");
/** The order of theirs a row's person has here already, the very same goods before any other; or null. */
export function inAlready(row: Pick<ChainRow, "name" | "lines">, there: readonly InAlready[]): { seq: number; same: boolean } | null {
  const name = nameKey(row.name);
  if (!name) return null;
  const theirs = there.filter((one) => nameKey(one.name) === name);
  const goods = (lines: readonly (readonly [string, number])[]) => [...lines].map(([id, qty]) => `${id}:${qty}`).sort().join();
  const mine = goods(row.lines.map((line) => [line.itemId, line.qty]));
  const same = theirs.find((one) => goods(one.lines) === mine);
  return same ? { seq: same.seq, same: true } : theirs.length ? { seq: theirs[0].seq, same: false } : null;
}
export const sameName = (one: string, other: string): boolean => nameKey(one) !== "" && nameKey(one) === nameKey(other);

/**
 * What each row is sent under, so that a line of a roster is written down once however often it's pasted, from whichever of
 * the shop's phones. Its number in the roster isn't part of it (one who leaves moves everybody up); two lines that are the
 * very same are told apart by which of them it is. `day`: for a shop's own goods, which are sold for ever, the day it's
 * pasted: next week's 王小美 大米1 is another order.
 */
export async function rowKeys(listId: string, rows: readonly Pick<ChainRow, "raw">[], day: string): Promise<string[]> {
  const seen = new Map<string, number>();
  return Promise.all(
    rows.map(async ({ raw }) => {
      const said = compared(plainLine(raw.replace(/\n/g, " "))).replace(ROW, "").replace(/\s+/g, "");
      const nth = (seen.get(said) ?? 0) + 1;
      seen.set(said, nth);
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode([listId, day, said, nth].join("\n"))));
      return `cr-${Array.from(hash.slice(0, 20), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
    }),
  );
}
