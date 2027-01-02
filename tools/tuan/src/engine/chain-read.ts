// 贴名单 (T147): the 接龙 in a shop's group chat, read into orders: whose each is, what they want and how many. Its goods are
// the shop's own list's, which people call by whatever is short (大米, 鸡蛋, the A one); so a row is read against that list.
// Rules only, on the phone, and the text goes nowhere: a roster is people's names and numbers. What can't be made out is
// asked about, never guessed at (`ask`), and the merchant sees each row as it was written beside what was read in it.
import { areaOf, NAMES } from "./area-of";
import { otherNames, simplified } from "./alike";
import { numberOf } from "./numbers";
import { HERE } from "./phone";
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
    .replace(/(?<!\d)\d{0,2}(?:\d\ufe0f?\u20e3)+/g, (keys) => `⟦${keys.replace(/\D/g, "")}⟧`)
    .replace(/\u{1f51f}/gu, "⟦10⟧")
    .normalize("NFKC")
    .replace(/[\u00ad\u034f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufe0e\ufe0f\ufeff]/g, "")
    .replace(/[\p{Extended_Pictographic}\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff}](?![©®])/gu, (ch) => (/[©®]/.test(ch) ? ch : " "))
    .replace(/\s+/g, " ")
    // ("dozen tamales" is one dozen)
    .replace(/(?<![a-z\d])(?<!(?:\d|(?<![a-z])(?:half|half an?|an?|one|two|three|four|five|six))[ -]?)dozen(?![a-z])/gi, "1 dozen")
    .trim();
/** Each character as it's compared, in its place. */
const compared = (text: string): string => simplified(Array.from(text, (ch) => (ch.toLowerCase().length === ch.length ? ch.toLowerCase() : ch)).join(""));

const HAN = /[\u3400-\u9fff]/;
// (五常大米, 五花肉, 三鲜, 三杯鸡, 八宝, 四喜: how a dish begins, and no number)
const NUM = String.raw`(?:\d{1,3}(?:\.\d{1,2})?(?!\d)|半|[一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九](?![起会下样定直共些向律般路常花香谷仁粮鲜文丝黄宝角品喜川神彩味]|杯鸡|口酥|面黄))`;
/** What one of something is counted by. ("分" is 份 typed in a hurry.) */
const UNIT = String.raw`(?:公斤|千克|盎司|市斤|斤|磅|克|盒|箱|袋|包|份|分(?![开成装批])|例|个|只|条|块|件|瓶|罐|杯|碗|束|套|组|张|双|对|串|根|颗|粒|枚|朵|片|桶|锅|盘|打|支|板|篮|筐|提|扎|捆|卷|笼|屉|尾|头|副|单|kgs?|kilos?|lbs?|pounds?|oz|ounces?|g|pcs?|pieces?|box(?:es)?|bags?|packs?|orders?|portions?|bottles?|jars?|cups?|trays?|sets?|dozens?|loaf|loaves|ea|each)(?![a-z])`;
/** A number that's a time, a day, a floor or a price isn't how many. ("大米3 周五来拿" is three of it, and no three weeks.) */
const NOT_MANY = String.raw`(?!\s*(?:点|號|号|月(?![底初末])|日|时|楼|层|年|天|周(?![一二三四五六日天末])|岁|人|位|折|次|元|刀|加币|块钱|%|:\d|\/\d|(?:st|nd|rd|th|am|pm|min)\b))`;
/** How many, of what, and a half more ("一磅半"): three groups in each of these. */
const MANY = String.raw`(${NUM})${NOT_MANY}\s*(${UNIT})?(半)?(?!个?人)`;
const AFTER = new RegExp(String.raw`^(?:的|\s|[:=\-–—(\[*×+·.]|x(?=\s*[\d一二两三四五六七八九十半])|要|来|订|定|买|共|数量){0,4}?${MANY}\s*[)\]]?`);
const BEFORE = new RegExp(String.raw`(?:^|[^\d.:\/$⟦]|(?<!\d):)(${NUM})\s*(${UNIT})?(半)?(?!个?人)\s*(?:的|[x×*]|\s)*$`);
const HAN_MANY = new RegExp(String.raw`^([一二两三四五六七八九十]{1,3})\s*${UNIT}`);
const MANY_LAST = new RegExp(String.raw`${NUM}\s*(?:${UNIT})?半?\s*(?:的|[x×*]|\s)*$`);
const MANY_FIRST = new RegExp(String.raw`^${NUM}(?:\s*${UNIT})?半?`);
const ALONE = new RegExp(String.raw`^(?:那|就|先|请|帮|我|也|想|再|还|要|来|订|定|买|加|共|给|\s|[x×*+:(])*${MANY}\s*[)了哈]?$`);
const EACH = new RegExp(String.raw`(?:(?:每[样种个]|各|都|全部?)(?:自|来|要|种|样|给我|买|订|定|\s)*)+${MANY}`);
interface Many {
  n: number;
  unit: string;
}
const manyOf = (m: RegExpExecArray): Many => ({ n: numberOf(m[1])! + (m[3] ? 0.5 : 0), unit: m[2] ?? "" });
/** "pork and cheese, 2 each", "one of each". */
const EACH_EN = /(?<![a-z\d])(\d{1,2}|an?|one|two|three|four|five|six) (?:of )?each(?![a-z])/;
const FEW: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const ALL_OF_IT = /^(?:我|\s)*(?:全要|都要|全都要|每样都要|全部都?要?|全套|每样|来全套)(?:了|\s)*$/;
const SAME = /同上|同楼上|[和跟同]?(?:上面|楼上)的?一样|same as above/;
const OFF = /取消|不要了|不参加|退出|先不|撤回|cancel/;
/** Said of a good that they don't want it: before its name, or after it ("大米不要了"; 葱油饼不要葱 is still a pancake). */
const NOT_THIS = /(?:不要|不加|不含|不放|没有|少放|去掉|别放|除了|no)\s*$/;
const NOT_ANY_MORE = /^\s*(?:不要(?:了|$|[\s,，、])|不用了|先不|取消|换成|改成|改为|换)/;
/** Somebody asking, not ordering. */
const ASKING = /[?]|多少钱|怎么卖|(?:有|还有|是)[^\s]{0,6}吗|吗$/;

/** A number here; or one in China, eleven digits run together (138…), unless it's one of ours with its 1 before it, or in threes and fours as it's written there (138 0013 8000). What's pressed once somebody answers isn't part of it. */
const PHONE = new RegExp(String.raw`(?<!\d)(?:\+?86[- ]?)?(1(?!(?:${HERE})\d{7}(?!\d))[3-9]\d{9})(?!\d)|(?<!\d)(?:\+?86[- ]?)?(1[3-9]\d)[-. ](\d{4})[-. ](\d{4})(?!\d)|(?<!\d)(?:\+1[-. ]?|1[-.]?)?\(?([2-9]\d{2})\)?[-. ]?(\d{3})[-. ]?(\d{4})(?!\d)(?:\s*(?:ext\.?|分机号?)\s*\d{1,6}(?!\d))?`, "i");
const UNPAID = /(?:还没|没有?|未|待|先不|不)(?:付|转|给)(?:款|账|钱|了)?/;
// (入数, 过数: as Hong Kong says it)
const PAID = /已(?:经)?(?:付|转|交)(?:了|过|款|账|钱|好)*|已?(?:入|过)(?:咗|了)?数|(?:付|转|交)(?:款|账|钱)?(?:了|过|好了?)|(?<![a-z])paid(?![a-z])|(?<![a-z])e-?transfer(?:r?ed| sent)|(?:e-?)?transfer(?:已|了)/;
const MONEY = /(?:共|一共|总共|合计|=)?\s*(?:cad?\s*)?\$\s*\d+(?:\.\d+)?|(?:共|一共|总共|合计|=)?\s*\d+(?:\.\d+)?\s*(?:刀|加币|元|块钱)|(?:一共|总共|合计)\s*\d+(?:\.\d+)?/g;
const WHEN = /(?:这|下|本)?(?:周|星期|礼拜)[一二三四五六日天](?:[上中下]午|晚上?)?|(?:今|明|后)[天晚早]|[上中下]午|晚上|中午|\d{1,2}(?::\d{2}|点半?(?:\d{1,2}分?)?)(?:\s*(?:am|pm))?(?:\s*[-~到至]\s*\d{1,2}(?::\d{2}|点半?)?)?|\d{1,2}\s*(?:am|pm)|\d{1,2}月\d{1,2}[日号]?|\d{1,2}\/\d{1,2}|\d{1,2}号(?=\D|$)/g;
const STREET = /(?:(?:#|unit |apt )?\d{1,5}\s*[-,]?\s*)?\d{2,5}\s+(?:[a-z0-9.'#]+\s+){0,4}?(?:st|street|ave|avenue|rd|road|dr|drive|way|blvd|cres|crescent|pl|place|ct|court|ln|lane|hwy|kingsway|broadway)(?![a-z])\.?(?:[\s,]+(?:#|unit |apt )?\d{1,5}(?![\d-]))?(?:[\s,]+[a-z]\d[a-z]\s?\d[a-z]\d)?|(?<![a-z\d])[a-z]\d[a-z]\s?\d[a-z]\d(?![a-z\d])/;
const TO_DOOR = /送货|送到|送上门|配送|外送|邮寄|(?<!免)送|deliver(?:y|ed)?/;
const TO_FETCH = /自提|自取|来取|来拿|去拿|去取|pick ?-?up/;
/** Words that say nothing by themselves. */
const FILLER = /^(?:那|就|先|请|帮我|给我|我|要|来|订|定|买|加|和|跟|与|还有|再|也|的|了|共|一共|总共|份|个|谢谢你?|谢了|多谢|感谢|麻烦了?|辛苦了?|报名|接龙|打卡|参加|参团|跟团|老板娘?|群主|团长|亲|备注|电话|手机号?|地址|姓名|昵称|微信名?|商品|数量|规格|每?样|种|哈+|啊|哦|呀|吧|呢|嗯|好的?|ok|and|the|please|pls|plz|thanks?|thank you|thx|ty|tysm|cheers|i|me|want|need|order|x|自提|自取|来取|来拿|取货|送货|配送|delivery|pick ?-?up)+$/i;

// ---------- the goods, by whatever they may be called ----------

interface Known {
  good: ReadGood;
  /** its name's words with how much it is taken out, and its other names */
  bases: string[];
  /** the options and amounts in its name: "2升", "大份", "10kg" */
  extras: string[];
  /** the option it is, where that's a kind of it and no size: people order it by that alone (芋泥, of 奶茶: 原味, 芋泥, 抹茶; 白M for 白色 M) */
  kinds: string[];
  /** the words of an option that has more than one, 白色 and M: said one here and one there (白色T恤 L) */
  parts: string[];
}
const A_COUNT = new RegExp(String.raw`^${NUM}\s*${UNIT}$`);
const A_SIZE = /\d|^(?:特大|超大|加大|迷你|[大中小])[号份杯盒碗桶瓶个只]?$|^(?:标准|常规|普通|单人|双人|家庭|一人|两人|整|半).{0,2}$|^(?:extra )?(?:xs|s|m|l|xl|sm|med|lg|small|medium|large|regular|mini|half|whole|full|single|double)(?: .*)?$/i;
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
  const kind = compared(plainLine(good.variant));
  const words = kind.split(/[^\u3400-\u9fffa-z0-9]+/).filter((word) => word && !/\d/.test(word) && !COUNTS.test(word) && !/^(?:of|the|and|with|in|x)$/.test(word));
  // (白 for 白色, where there's more to be said)
  const short = words.length > 1 ? words.map((word) => word.replace(/(?<=^[\u3400-\u9fff])色$/, "")) : [];
  return {
    good,
    bases: [base, ...others].filter(Boolean),
    extras: [...new Set(extras)].sort((a, b) => b.length - a.length),
    // (6寸 and "box of 12" by themselves too; 3个 is how many)
    kinds: !A_SIZE.test(kind) && kind.length >= (HAN.test(kind) ? 2 : 3) ? [...new Set([kind, ...(short.length ? [short.join(" ")] : [])])] : /\d/.test(kind) && /[\u3400-\u9fffa-z]/.test(kind) && !A_COUNT.test(kind) ? [kind] : [],
    parts: words.length > 1 ? [...new Set([...words, ...short])] : [],
  };
}

/** A stretch of a row that names one good, or one of several; or (`among` empty) something with a number at it that isn't on the list. */
interface Group {
  from: number;
  to: number;
  among: Set<Known>;
  /** characters of it that are a name's */
  hit: number;
  /** named by its option alone */
  kind?: boolean;
  /** the bit of a name last read into it */
  bit?: string;
  /** there's more to the word than the good's name, so it may be another thing: 冬瓜排骨汤 for 玉米排骨汤, 鸡蛋饼 for 鸡蛋 */
  doubt?: boolean;
  /** the part of it that isn't the name, and is said to the shop: 微辣, of 酸菜鱼微辣2份 */
  say?: [from: number, to: number];
}
const both = (a: ReadonlySet<Known>, b: ReadonlySet<Known>): Set<Known> => new Set([...a].filter((one) => b.has(one)));
/** A name's character or word said once more than it's in the name: 牛牛 is somebody, not 牛腱 twice over; the second "T恤" is another one. */
function twice(bit: string, said: string, among: ReadonlySet<Known>): boolean {
  if (!HAN.test(bit)) {
    const times = (text: string) => text.split(/[^a-z]+/).filter((word) => word === bit).length;
    return times(said) > 0 && ![...among].some(({ bases }) => bases.some((base) => times(base) > times(said)));
  }
  return ![...among].some(({ bases, extras }) => bases.some((base) => [...bit.replace(/[\s()]+/g, "")].every((ch) => (base + extras.join("")).split(ch).length >= (said + bit).split(ch).length)));
}

/** Where `kind` ends if the text says it at `at`, whatever spaces either has in it (白色M, 白色 M); 0 if it doesn't. */
function saysAt(text: string, at: number, kind: string): number {
  let to = at;
  for (const ch of kind) {
    if (ch === " ") continue;
    while (to > at && text[to] === " ") to++;
    if (text[to] !== ch) return 0;
    to++;
  }
  // (10kgx3)
  if (/[a-z]$/.test(kind)) return /^(?!x\s*\d)[a-z]/.test(text.slice(to).replace(/^e?s(?![a-z])/, "")) ? 0 : to + /^(?:e?s(?![a-z]))?/.exec(text.slice(to))![0].length;
  return /\d$/.test(kind) && /\d/.test(text[to] ?? "") ? 0 : to;
}
/** And where it begins, if the text ends with it; -1 if it doesn't. */
function saysBefore(text: string, kind: string): number {
  let from = text.length;
  for (const ch of [...kind].reverse()) {
    if (ch === " ") continue;
    while (from < text.length && text[from - 1] === " ") from--;
    if (text[from - 1] !== ch) return -1;
    from--;
  }
  return /^[a-z]/.test(kind) && /[a-z]/.test(text[from - 1] ?? "") ? -1 : /^\d/.test(kind) && /[\d.]/.test(text[from - 1] ?? "") ? -1 : from;
}

/** An option by its own name, 芋泥 for 奶茶 芋泥, or by how that begins, 猪肉 for 饺子 猪肉白菜, that starts at `at`: the longest there is. */
function kindAt(text: string, at: number, goods: readonly Known[]): { to: number; among: Set<Known> } | null {
  if (/[a-z\d]/.test(text[at]) && /[a-z\d.]/.test(text[at - 1] ?? "")) return null;
  const long = (kind: string): number => {
    const whole = saysAt(text, at, kind);
    if (whole || /\d/.test(kind)) return whole;
    if (/^[a-z]/.test(kind)) {
      const words = kind.split(" ");
      for (let n = words.length - 1; n; n--) if (words.slice(0, n).join(" ").length > 3 && saysAt(text, at, words.slice(0, n).join(" "))) return saysAt(text, at, words.slice(0, n).join(" "));
      return 0;
    }
    let to = at;
    for (const ch of kind) {
      if (text[to] !== ch) break;
      to++;
    }
    return to > at + 1 && HAN.test(text[to - 1]) ? to : 0;
  };
  const has = goods.map((one) => ({ one, to: Math.max(0, ...one.kinds.map(long)) })).filter(({ to }) => to);
  const most = Math.max(0, ...has.map(({ to }) => to));
  return most ? { to: most, among: new Set(has.filter(({ to }) => to === most).map(({ one }) => one)) } : null;
}
/** The longest bit of any good's name that starts at `at`, or an option's own (`kind`), and whose names it's in. */
function chunkAt(text: string, at: number, goods: readonly Known[]): { to: number; among: Set<Known>; kind?: boolean } | null {
  if (at >= text.length) return null;
  const [name, kind] = [nameAt(text, at, goods), kindAt(text, at, goods)];
  if (!kind || (name && name.to > kind.to)) return name;
  // (原味, where there's 奶茶 原味 and 原味贝果: either)
  return name && name.to === kind.to ? { to: name.to, among: new Set([...name.among, ...kind.among]), kind: name.kind } : { ...kind, kind: true };
}
function nameAt(text: string, at: number, goods: readonly Known[]): { to: number; among: Set<Known>; kind?: boolean } | null {
  if (HAN.test(text[at])) {
    let to = at, among = new Set<Known>(), kind = false;
    for (let end = at + 1; end <= text.length && HAN.test(text[end - 1]); end++) {
      const bit = text.slice(at, end);
      const has = goods.filter((one) => one.bases.some((base) => base.includes(bit)) || one.extras.some((extra) => extra === bit));
      if (!has.length) break;
      // (大份: how one of them comes, and in nobody's name)
      [to, among, kind] = [end, new Set(has), !has.some((one) => one.bases.some((base) => base.includes(bit)))];
    }
    return to > at ? { to, among, kind } : null;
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
    // ("A2", "Ax2", "b款1", "⟦1⟧×2", "3号一份": as the list above them has it)
    const label = /^(?:⟦(\d{1,2})⟧|([a-z])(?!(?!x\s*\d)[a-z])(?:款|号|组|套餐?|餐)?|(?:第)?(\d{1,2})(?:号|款|种)(?![来拿取到下上早晚中]))/.exec(text.slice(at));
    const marked = label && !/[a-z\d]/.test(text[at - 1] ?? "") ? labels.get(label[1] ?? label[2] ?? label[3]) : undefined;
    const last = groups[groups.length - 1];
    const [option, name] = marked ? [null, null] : [optionAt(text, at, last, goods), chunkAt(text, at, goods)];
    // (原味贝果 after 奶茶, which comes 原味: the longer of the two)
    const chunk = marked ? { to: at + label![0].length, among: new Set([marked]) } : option && !(name && name.to > option.to) ? option : name;
    // ("大米五袋", where it's 五常大米, and "奶茶三杯", where there's 三杯鸡: how many of it, and no bit of a name)
    const many = HAN_MANY.exec(text.slice(at));
    // (nor is the 杯 of 芋泥奶茶4杯 one of 三杯鸡's)
    const counter = chunk?.to === at + 1 && COUNTS.test(text[at]) && /(?:\d|[一二两三四五六七八九十半])\s*$/.test(text.slice(0, at));
    if (!chunk || counter || (many && chunk.to <= at + many[0].length)) {
      at++;
      continue;
    }
    const between = last ? text.slice(last.to, at) : "";
    const kind = !marked && "kind" in chunk && !!chunk.kind;
    // ("cookies (box of 6)": brackets and all, where it's one of the good's own options)
    const same = last && !marked && (kind ? /^(?:\s|的|[(\-·:\/])*$/ : /^(?:\s|的)?$/).test(between) ? both(last.among, chunk.among) : null;
    if (kind && same?.size && between.includes("(") && text[chunk.to] === ")") chunk.to++;
    // ("酸菜鱼微辣2份", "微辣酸菜鱼", where it's 凉皮 that comes 微辣: how they'd like the fish)
    const sisters = last && [...chunk.among].some((one) => [...last.among].some((other) => other.good.name === one.good.name));
    if (last && !same?.size && !sisters && /^(?:\s|的|[(（])*$/.test(between)) {
      if (kind) {
        at = chunk.to;
        continue;
      }
      if (last.kind) groups.pop();
    }
    // (two goods side by side, 排骨 排骨汤: one that's a good's whole name is that one)
    if (last && same?.size && !(between && wholeName(text.slice(last.from, last.to), last.among)) && !twice(text.slice(at, chunk.to), text.slice(last.from, last.to), same)) {
      const bit = text.slice(at, chunk.to);
      // (酱牛肉 isn't 牛肉酱)
      const its = [...same].flatMap(({ bases }) => bases).filter((base) => last.bit && base.includes(last.bit));
      if (!kind && HAN.test(bit) && its.length && !its.some((base) => inOrder(last.bit + bit, base))) last.doubt = true;
      last.bit = kind ? last.bit : bit;
      last.among = same;
      last.hit += chunk.to - at;
      last.to = chunk.to;
      last.kind &&= kind;
    } else groups.push({ from: at, to: chunk.to, among: chunk.among, hit: marked || /\d/.test(text[at]) || coded(chunk.among, text.slice(at, chunk.to)) ? 2 : HAN.test(text[at]) ? chunk.to - at : chunk.to - at >= 3 ? 2 : 1, ...(kind ? { kind } : { bit: text.slice(at, chunk.to) }) });
    at = chunk.to;
  }
  return groups;
}
/** Another option of the good just named, said by itself: "排骨汤（1升）2份、（2升）1份". (The one right after its name: `narrow`.) */
function optionAt(text: string, at: number, last: Group | undefined, goods: readonly Known[]): { to: number; among: Set<Known>; kind: boolean } | null {
  if (!last || /^(?:的|\s|[(\-·:])*$/.test(text.slice(last.to, at)) || /[\d.]/.test(text[at - 1])) return null;
  const names = new Set([...last.among].map(({ good }) => good.name));
  // ("white tee, L: 3": a letter by itself, if there's a number at it)
  const ends = (extra: string): number => {
    const to = /^\d+$/.test(extra) || (/[a-z]/.test(text[at - 1] ?? "") && /^[a-z]/.test(extra)) ? 0 : saysAt(text, at, extra);
    return extra.length > 1 || (/^[a-z]$/.test(extra) && to && AFTER.test(text.slice(to))) ? to : 0;
  };
  const found = goods.filter(({ good, extras }) => names.has(good.name) && good.variant && extras.some(ends));
  if (found.length !== 1) return null;
  const to = Math.max(...found[0].extras.map(ends));
  return { to: /[)\]]/.test(text[to] ?? "") ? to + 1 : to, among: new Set(found), kind: true };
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
const A_DOZEN = /^(?:打|dozens?)$/;
/** An option that is a dozen: 一打, "1 dozen", 12个装. */
const OF_TWELVE = /^(?:(?:1|一)(?:打|dozen)|12\D.*|(?:box|pack|bag)of12)$/;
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
  else if (A_DOZEN.test(unit)) {
    if (extras.some((extra) => OF_TWELVE.test(extra))) many = n;
    else if (good.unit === "each") many = n * 12;
    else sure = false;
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
  // ("狮子头（一盒）3盒": what's in brackets is how it's sold, and the number after them how many)
  const sold = /^\s*\([^()]{1,8}\)/.exec(text.slice(to))?.[0] ?? "";
  const from = sold && AFTER.test(sold) && AFTER.test(text.slice(to + sold.length)) ? to + sold.length : to;
  const m = AFTER.exec(text.slice(from));
  return m && { ...manyOf(m), from: to, at: from + m[0].indexOf(m[1]), to: from + m[0].length };
}
function manyBefore(text: string, { from }: Group): Beside | null {
  const m = BEFORE.exec(text.slice(0, from));
  const at = m ? m.index + m[0].indexOf(m[1]) : 0;
  // ("牛奶x2 帆布袋": the milk's)
  if (m && /[\u3400-\u9fffa-z)\]\u0001]\s*[x×*]\s*$/.test(text.slice(0, at))) return null;
  return m && { ...manyOf(m), from: at, at, to: from };
}
/** What's said before a thing, and after it, that's no part of what it's called. */
const LEAD = /^(?:麻烦|我们?|[你您]们?家?的?|帮|要|来|订|定|买|加|再|还有?|也|另外|外加|一?共|总共|和|跟|与|及|各|的|拿|先|请|给|留|想|就|那|这|个|带|吃|换成|改成|改为|换|x|(?:and|plus|i|want|need|please|pls|some|of)(?![a-z])| )+/;
const TRAIL = /(?:谢+|多谢|感谢|麻烦|哈+|啊|哦|吧|呢|了|的|和|跟|与|及|加|还有|要|来|各|一?共|总共|数量|(?<![a-z])(?:x|and|plus|please|pls|thanks?|thx)| )+$/;
/** What follows a thing or its number and isn't a thing itself: 不要辣, 谢谢, 送到门口. */
const SAID = /^(?:不|给|放|要|请|麻烦|谢|明[天早晚]|今|后天|周|星期|礼拜|下[午班次周楼]|上[午门楼次]|晚|早[上点]|到|送|拿|取|来|留|帮|都|还|再|也|就|我|各|约|大概|差不多|数量|可以|能|会|有|多少|怎么|什么|行|吗|哈|啊|哦|吧|呢|了|的|和|跟|与|及|一?共|总共|自提|自取|已|付|转|没|未|先|分|装|切|打包|好|(?:pick|paid|please|pls|thanks?|thx|and|for|on|at|to|is|by|from|after|before|no|not|with|will|can|in|leave|drop)(?![a-z]))/;
/** How they'd like it: 微辣, 不要葱, 切片. It may stand between a good and its number. */
const LIKED = /^(?:[微小中大特少多重加免走去无半全正][辣糖盐油冰葱蒜姜甜咸麻骨皮头]+|[不别](?!用|了|是|够)[\u3400-\u9fff]{1,5}|要[\u3400-\u9fff]{1,5}的|切[\u3400-\u9fff]{1,4}|去[\u3400-\u9fff]{1,3}|分开装?|真空包?装?)$/;
const LIKED_EN = /^(?:(?:un)?sliced|fresh|frozen|hot|cold|warm|plain|extra|cut|cooked|baked|spicy|mild|crispy|more|big|whole)$/;
/** A number after one of these is a door's, not how many. */
const DOOR = /(?:密码|门禁|门牌|单元|房号?|室|栋|座|呼叫|(?<![a-z])(?:unit|apt|suite|buzz(?:er)?|code|room|gate|tower|building|entry|dial))$/;
const COUNTED_OFF = new RegExp(String.raw`(?<![\d./$⟦#]|\d:)(?:\d{1,3}(?:\.\d{1,2})?(?!\d)|${NUM}(?=\s*${UNIT}))\s*(?:${UNIT})?半?`, "g");
const WORDS = /[a-z]+(?:[ '-][a-z]+)*|[\u3400-\u9fff]+/g;

/** What each word is with nothing round it, or null if there's nothing to it: "我要订年糕" is 年糕, "谢谢" isn't anything. */
function thing(word: string): { from: number; to: number } | null {
  const from = LEAD.exec(word)?.[0].length ?? 0;
  const to = word.length - (TRAIL.exec(word.slice(from))?.[0].length ?? 0);
  const bare = word.slice(from, to);
  // ("羊肉3 列治文取": a place, and no three of anything)
  if (/(?:[自来去]?取|自提|[来去]拿)$/.test(bare) || NAMES.some(([, is]) => is.exec(bare)?.[0] === bare)) return null;
  return bare && !SAID.test(bare) && !FILLER.test(bare) && !DOOR.test(bare) && bare.length <= (HAN.test(bare) ? 10 : 30) ? { from, to } : null;
}
/** The rest of the words each good's name stands in (新鲜鸡蛋, 鸡蛋饼), and what else has a number at it: things that aren't on the list. */
function others(now: string, groups: readonly Group[]): Group[] {
  const gap = (text: string, from: number, to: number) => text.slice(0, from) + "\u0001".repeat(to - from) + text.slice(to);
  let free = now.replace(COUNTED_OFF, (many) => "\u0001".repeat(many.length));
  for (const { from, to } of groups) free = gap(free, from, to);
  for (const group of groups) {
    // ("酸辣粉 微辣2份", where it's 凉皮 that comes 微辣: another thing, and how it comes)
    const owner = group.kind ? /([\u3400-\u9fff]{2,}|[a-z][a-z'-]{2,})\s*[:(\-–·\s]\s*$/.exec(free.slice(0, group.from)) : null;
    const its = owner && thing(owner[1]);
    if (owner && its && its.to === owner[1].length && its.to - its.from > 1 && !LIKED.test(owner[1])) {
      group.say = [owner.index + its.from, group.from];
      [group.from, group.doubt] = [group.say[0], true];
      if (/^\s*\)/.test(now.slice(group.to))) group.to += /^\s*\)/.exec(now.slice(group.to))![0].length;
    }
    if (!HAN.test(now[group.from])) {
      inEnglish(group);
      free = gap(free, group.from, group.to);
      continue;
    }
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
  // (王小美 三份: a number in figures, or of something)
  const counted = (group: Group) => [manyAfter(now, group), manyBefore(now, group)].some((one) => one && (one.unit || /\d/.test(now[one.at])));
  const words = [...free.matchAll(WORDS)].flatMap((m) => {
    const word = thing(m[0]);
    return word ? [{ from: m.index + word.from, to: m.index + word.to, among: new Set<Known>(), hit: 0 }] : [];
  });
  words.forEach((word, at) => {
    if (more.length && word.from < more[more.length - 1].to) return;
    // ("鸭脖（麻辣）2份", "牛奶(1 L)x2", "牛奶 1 L 2份")
    const how = /^\s*(?:\([^()]{1,12}\)|\d+(?:\.\d+)?\s*(?:ml|l|升|毫升|寸|cm|kgs?|g|克|公斤|lbs?|oz)(?![a-z])(?=\s*[x×*:,]?\s*[\d一二两三四五六七八九十半]))/.exec(now.slice(word.to))?.[0].length ?? 0;
    const group: Group = { ...word, to: word.to + how };
    if (!counted(group)) return;
    // ("鸭脖 麻辣 2份": one thing, and how it comes)
    const last = words[at - 1];
    if (last && last.to > (more[more.length - 1]?.to ?? 0) && !counted(last) && /^\s*[:\-–·]?\s*$/.test(free.slice(last.to, word.from))) group.from = last.from;
    more.push(group);
  });
  return [...groups, ...more].sort((a, b) => a.from - b.from);

  /** The same of words in English, a space between them: "olive oil" isn't the olive focaccia, "2 fresh sourdough" is two sourdough. */
  function inEnglish(group: Group): void {
    const words = now.slice(group.from, group.to).split(/[^a-z]+/).filter(Boolean).map(stem);
    const whole = !group.kind && [...group.among].some(({ bases }) => bases.some((base) => base.split(/[^a-z]+/).every((word) => words.includes(stem(word)))));
    const front = /([a-z][a-z'-]*)\s+$/.exec(free.slice(0, group.from)), back = /^\s+([a-z][a-z'-]*)/.exec(free.slice(group.to));
    const other = (word: string) => !COUNTS.test(word) && word.length > 1 && thing(word) !== null;
    if (front && other(front[1])) {
      if (whole || LIKED_EN.test(front[1])) {
        if (manyBefore(now, { ...group, from: front.index })) [group.say, group.from] = [[front.index, group.from], front.index];
      } else [group.say, group.from, group.doubt] = [[front.index, group.from], front.index, true];
    }
    if (back && other(back[1])) {
      const to = group.to + back[0].length;
      if (!LIKED_EN.test(back[1])) [group.say, group.to, group.doubt] = [[group.to, to], to, true];
      else if (manyAfter(now, { ...group, to })) [group.say, group.to] = [[group.to, to], to];
    }
  }
}

/** The words a good is counted by, as it's sold. */
const COUNTED: Partial<Record<Unit, RegExp>> = { bag: /^[袋包]$|^bags?$/, pack: /^[包袋]$|^packs?$/, box: /^[盒箱]$|^box(?:es)?$/, portion: /^[份分例]$/, each: /^[个只条块件]$/, lb: /^(?:磅|lbs?)$/ };
const counts = (group: Group, unit: string): boolean => unit !== "" && [...group.among].some(({ good }) => COUNTED[good.unit]?.test(unit));

/**
 * Whose a number between two goods is, the one's before it or the one's after: "大米2 鸡蛋" and "大米 2鸡蛋", "鸡蛋+四包小米",
 * "2大米1鸡蛋". A sign binds it (x2, 2x); then whichever it stands closer to; then the `side` this row's others stand on;
 * then what it's counted by; then the one before, where the row begins with a thing and no number.
 */
function isLast(text: string, last: Group, next: Group, one: Beside, lastHas: boolean, nextHas: boolean, side: "after" | "before" | null, begins: boolean): boolean {
  const lead = text.slice(last.to, one.at), tail = text.slice(one.at, next.from).replace(MANY_FIRST, "");
  if (/[x×*:=(]\s*$/.test(lead)) return true;
  if (/^\s*[x×*]/.test(tail)) return false;
  if (lastHas) return false;
  if (lead.length !== tail.length) return lead.length < tail.length;
  if (side) return side === "after";
  // (how what isn't on the list is counted, nobody knows)
  const sold = [last, next].every((group) => group.among.size && !group.doubt);
  if (sold && counts(last, one.unit) !== counts(next, one.unit)) return counts(last, one.unit);
  // ("豆腐脑 2份 可颂 5个 八宝饭": a row that begins with a thing has its number after it, and so have the rest)
  return begins || nextHas || !counts(next, one.unit);
}

/** Whose a row is, and where what they said after it begins. */
interface Whose {
  name: string;
  rest: number;
  /** a word of theirs with a number at it that nothing on the list is */
  odd?: string;
}
/** One thing's done with, and another begins. */
const OVER = /^\s*(?:[,、;&+\/]|and(?![a-z]))/;
/** "Mr. Brown: 3 cookies", "Sam Olive - 2 sourdough": two words before a colon or a dash are somebody, unless a good's among them and what follows is about it ("Amy sourdough: 2", "小美 奶茶：芋泥2"). */
function isWho(before: string, after: string, list: List): boolean {
  const named = groupsIn(before, () => true, list.goods, list.labels).filter((group) => {
    if (!group.from || group.hit < 2) return false;
    const word = before.slice(group.from, group.to);
    // (Brown, for the brownies, is only how a word of theirs begins)
    const words = word.split(/[^a-z]+/).filter(Boolean).map(stem);
    return HAN.test(word) || [...group.among].some(({ bases, kinds }) => [...bases, ...kinds].some((base) => base.split(/[^a-z]+/).some((one) => words.includes(stem(one)))));
  });
  const first = groupsIn(after, () => true, list.goods, list.labels)[0];
  // ("王太太 泡菜:3 牛肉酱:1", "小美 红豆汤:2，米饭:1": the number is what went before it's)
  const next = first && !after.slice(0, first.from).replace(MANY_FIRST, "").replace(/[\sx×*]+/g, "");
  if (MANY_FIRST.test(after)) {
    const rest = after.replace(MANY_FIRST, "").replace(/^\s*[x×*](?![a-z])/, "");
    if (!rest.trim() || OVER.test(rest) || (next && manyAfter(after, first)) || /^\s*(?:[\u3400-\u9fff]+|[a-z]+(?: (?!and(?![a-z]))[a-z]+){0,3})\s*[:x×*]?\s*\d/.test(rest)) return false;
  }
  // ("静静子 酸辣粉:微辣:2": an option and no good of ours, so what it's an option of stands before the colon)
  if (next && first.kind && HAN.test(before)) return false;
  if (!named.length) return true;
  const names = new Set([...(first?.among ?? [])].map(({ good }) => good.name));
  return !!next && !named.some((group) => [...group.among].some(({ good }) => names.has(good.name)));
}
/**
 * Whose it is. A nickname comes first in every 接龙; one in English may be two words. "老孙头小贝 四份" may be 老孙头's 小贝 or
 * 老孙头小贝's something: then it's both, and whichever leaves less over is right (`readRow`).
 */
function nameOff(text: string, list: List): Whose[] {
  const words = [...text.matchAll(/[^\s,、:;|]+/g)];
  // (a form somebody filled in: "姓名：王小美 商品：大米")
  const form = words.length > 1 && /^(?:姓名|昵称|名字|收货人|微信名?|name)$/i.test(words[0][0]);
  if (form) words.shift();
  if (!words.length) return [{ name: "", rest: 0 }];
  const colon = form ? null : /^([^\d:,、;|()]{1,24}?)(?::|\s+[-–—]\s)\s*(?=\S)/.exec(text);
  if (colon && /\S\s+\S/.test(colon[1]) && isWho(compared(colon[1]), compared(text.slice(colon[0].length)), list)) return [{ name: colon[1], rest: colon[0].length }];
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
  // ("Olive: 2 muffins", where there's an olive focaccia: the 2 is the muffins')
  const who = colon && colon[1].trim() === words[0][0] && isWho(first, compared(text.slice(colon[0].length)), list);
  // ("Olive 2 lemon tarts & 5 scones": in English a number stands before what it counts, unless that has one of its own)
  const behind = compared(text.slice(words[0].index + first.length)), number = AFTER.exec(behind);
  const theirs = !!number && /^[a-z]/.test(first) && /^\s*(?!(?:x|and|pls|please|paid|thanks?|thx)(?![a-z]))[a-z]/.test(behind.slice(number[0].length)) && !/^\s*[a-z]+(?: (?!and(?![a-z]))[a-z]+){0,3}\s*[:x×*]?\s*\d/.test(behind.slice(number[0].length));
  const ends = who || theirs ? undefined : inIt.find((group) => group.to === first.length && AFTER.test(compared(text.slice(words[0].index + first.length))));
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
  const least = /^(?:mrs?|ms|miss|mx|dr|uncle|aunt(?:ie|y)?)\.?$/.test(first) && /^[a-z.'-]+$/.test(words[1]?.[0].toLowerCase() ?? "") ? 2 : 1;
  let end = least;
  const all = compared(text);
  // ("Jose half dozen tamales", "Lee two sourdough": where what he wants begins)
  const begins = (at: number) => /^[.'-]+$/.test(said(at)) || /\d/.test(inFigures(all, list.goods).slice(words[at].index, words[at].index + said(at).length)) || kindAt(all, words[at].index, list.goods) !== null || list.goods.some(({ extras }) => extras.some((extra) => extra.length > 3 && saysAt(all, words[at].index, extra))) || EACH_EN.exec(all.slice(words[at].index))?.index === 0;
  const past = (at: number) => all.slice(words[at - 1].index + words[at - 1][0].length);
  while (end < words.length && end < 4 && !/^\s*:/.test(past(end)) && /^[a-z.'-]+$/.test(first) && /^[a-z.'-]+$/.test(said(end)) && !begins(end) && !saysSomething(said(end), list) && !FILLER.test(said(end))) end++;
  // ("Ben K muffins x2, scones x1": the muffins are something she wants, though they aren't on the list; "Jose lemon tart x2",
  // where there's an egg tart: maybe that, and to be asked)
  const rest = past(end).replace(/^\s*\([^()]*\)/, "");
  const after = end > 1 && !list.sole ? AFTER.exec(rest) : null;
  const next = end > 1 && !list.sole ? groupsIn(past(end), () => true, list.goods, list.labels)[0] : undefined;
  const its = next ? past(end).slice(next.from, next.to) : "";
  const half = next && !next.kind && /^[a-z]/.test(its) && !past(end).slice(0, next.from).trim() && ![...next.among].some(({ bases }) => bases.some((base) => stem(base.split(" ")[0]) === stem(its.split(" ")[0])));
  // ("Grace Liu cookies x2": whose surname that is, and no sort of cookies)
  if (next && !SURNAME.test(said(end - 1)) && (after ? OVER.test(rest.slice(after[0].length)) : half)) for (end = least; /^[a-z]\.?$/.test(said(end)); ) end++;
  // ("Amy Chen+3", "Grace Liu x2": with no space before how many)
  const glued = /^[a-z.'-]+$/.test(first) && end < words.length && end < 4 ? /^([a-z][a-z.'-]*?)(?=(?:[+×*(]|x)\s*\d)/.exec(said(end)) : null;
  if (glued && !saysSomething(glued[1], list) && (list.sole || SURNAME.test(glued[1]))) return { name: text.slice(words[0].index, words[end].index + glued[1].length), rest: words[end].index + glued[1].length };
  const last = words[end - 1];
  return { name: text.slice(words[0].index, last.index + last[0].length), rest: last.index + last[0].length };
  }
}

/** Surnames people write in letters, and nothing anybody eats. */
const SURNAME = /^(?:lee|li|liu|wang|zhang|chen|chan|wong|huang|hwang|zhao|chiu|wu|zhou|chow|xu|hsu|hui|zhu|hu|guo|kwok|kuo|lin|lam|lim|gao|luo|lo|lau|law|zheng|cheng|cheung|chang|liang|leung|xie|tse|deng|feng|fung|cao|peng|zeng|tsang|xiao|siu|tian|dong|yuan|yuen|cai|choi|tsai|jiang|yip|yeung|yang|wei|ding|ren|shen|sham|yao|yiu|fang|fong|liao|zou|xiong|qiu|yau|yan|ng|ho|kwan|kwong|lai|mak|chu|poon|ko|tong|mok|pang|szeto|ong|goh|teo|koh|kim|jung|jeong|kang|cho|yoon|jang|shin|nguyen|tran|pham|singh|gill|sidhu|dhaliwal|grewal|kaur|sharma|patel|smith|jones|johnson|wilson|taylor|anderson|martin|thompson|campbell|scott|miller|clark|walker|adams|nelson|roberts)$/;
const COUNTS = new RegExp(String.raw`^${UNIT}$`);
const NAME_AND_MANY = new RegExp(String.raw`^(.*?[^\d+x×*(])(?:[+x×*(]\s*\d{1,2}(?:${UNIT})?\)?|(?:\d{1,2}|[一二两三四五六七八九十半])\s*${UNIT})$`);
/** "大宝贝三份豆腐": something she wants, right after her name, that isn't on the list. */
const NAME_AND_THING = new RegExp(String.raw`^(.*?[^\d+x×*])((?:\d{1,2}|[一二两三四五六七八九十半])\s*${UNIT}[\u3400-\u9fff]{1,6})$`);
const clean = (text: string): string => text.replace(/⟦(\d+)⟧/g, "$1").replace(/\s+/g, " ").replace(/^[\s,、:;.\-–—+*=|~!@]+|[\s,、:;.\-–—+*=|~!(]+$/g, "").trim();

/** "two sourdough and one olive focaccia", "half a dozen scones", "2 boxes of 6": as figures say it, in as many characters. */
const inFigures = (text: string, goods: readonly Known[]): string =>
  text
    .replace(/(?<![a-z])(box|pack|bag|tray|set)(?:es|s)(?= of \d)/g, (said, one: string) => one.padStart(said.length))
    .replace(/(?<![a-z\d])half[ -](?:an? )?dozen(?![a-z])/g, (said, at: number, all: string) => {
      // (unless it's how the thing beside it comes)
      const word = /[a-z]+(?=\s+$)/.exec(all.slice(0, at));
      const near = chunkAt(all, at + said.length + 1, goods) ?? (word && nameAt(all, word.index, goods));
      return (near ? [...near.among] : goods).some(({ extras }) => extras.includes("halfdozen")) ? said : "6".padEnd(said.length);
    })
    .replace(/(?<![a-z\d])(?:one|two|three|four|five|six|a)(?= [a-z\u3400-\u9fff])/g, (word, at: number, all: string) => {
      const next = at + word.length + 1;
      const thing = chunkAt(all, next, goods) !== null || goods.some(({ extras, parts }) => [...extras, ...parts].some((said) => saysAt(all, next, said)));
      const after = /^[a-z]+/.exec(all.slice(next))?.[0] ?? "";
      return COUNTS.test(after) || (word !== "a" && thing) || (!/^(?:a|one)$/.test(word) && after.length > 2 && !SAID.test(after) && !FILLER.test(after)) ? String(FEW[word]).padStart(word.length) : word;
    });

/** A row's words, and which of them have been read: what's taken is a gap to whatever reads after it; what's `kept` is too, but it's still said to the shop. */
function strip(own: string, goods: readonly Known[]) {
  const text = inFigures(compared(own), goods);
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
  const groups = groupsIn(now, (at) => free(at, at + 1), list.goods, list.labels).filter((group, at) => {
    if (NOT_THIS.test(text.slice(0, group.from))) return false;
    if (NOT_ANY_MORE.test(text.slice(group.to))) {
      take(group.from, group.to, true);
      return false;
    }
    // ("酸菜鱼1 微辣": said of the fish, unless there's a number at it)
    if (group.kind && LIKED.test(text.slice(group.from, group.to)) && !manyAfter(now, group) && !EACH.test(now)) return false;
    // ("牛肉酱2，要麻辣的")
    if (group.kind && at && /要\s*$/.test(text.slice(0, group.from)) && /^的/.test(text.slice(group.to)) && !amountBy(now, group)) return false;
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
  named.forEach((group, at) => narrow(text, group, named[at + 1], named[at - 1]?.to));
  const things = others(left().replace(EACH, (each) => "\u0001".repeat(each.length)), named).filter((group, at, all) => {
    // ("iced tea, large: 2", where it's milk tea that comes large: the size of what isn't known, too)
    const last = all[at - 1];
    if (!last?.doubt || !group.kind || !/^[\s,:(\-–]*$/.test(now.slice(last.to, group.from)) || ![...group.among].every((one) => [...last.among].some(({ good }) => good.name === one.good.name))) return true;
    last.to = group.to;
    return false;
  });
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
  const side = !first && last ? "after" : first && !last ? "before" : null;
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
    } else if (even ? !!last : isLast(now, things[at], things[at + 1], mine, !!got[at], !!(gaps[at + 1] ? gaps[at + 1].mine : last), side, !first)) got[at] = mine;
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
  const words = strip(body.slice(rest), list.goods);
  const { own, text, take, left, spot } = words;
  const row: ChainRow = { raw, no, name: clean(name), phone: "", lines: [], ask: [], place: null, address: "", paid: false, note: "", off: false, bare: false };

  const phone = PHONE.exec(text);
  if (phone) {
    row.phone = (phone[2] ? "86" : "") + phone.slice(1).filter(Boolean).join("");
    take(phone.index, phone.index + phone[0].length);
  }
  row.address = clean(spot(STREET));
  row.paid = !spot(UNPAID) && !!spot(PAID);
  words.each(MONEY, (from, to) => take(from, to));
  // (a day is said to the shop; but "1号" is the first good, where the list above numbers them so)
  words.each(WHEN, (from, to) => !list.labels.has(/^(\d{1,2})号$/.exec(text.slice(from, to))?.[1] ?? "") && take(from, to, true));

  const wanted = wantedIn(words, list);
  let loose = 0;
  const each = EACH.exec(left()) ?? EACH_EN.exec(left());
  if (each) {
    const many: Many = each[1] in FEW ? { n: FEW[each[1]], unit: "" } : manyOf(each);
    take(each.index, each.index + each[0].length);
    for (const one of wanted) if (one.none) Object.assign(one, many, { none: false });
    // ("红枣、枸杞各一包", "猪肉白菜、虾仁各一袋": what isn't on the list is asked about, and there's no order for one of everything)
    const named = left().slice(0, each.index).replace(/^.*\d\S*/, (said) => " ".repeat(said.length));
    const unknown = [...named.matchAll(wanted.length ? /[\u3400-\u9fff]{2,10}(?=\s*(?:[、,和跟与及+&]|$))/g : /[^\s,、\u0001]+/g)].filter(([word]) => thing(word) !== null && !LIKED.test(word));
    for (const { 0: word, index } of unknown) {
      row.ask.push({ word: own.slice(index, index + word.length), qty: Math.round(many.n * 1000), among: [] });
      take(index, index + word.length);
    }
    if (unknown.length) loose++;
    else if (!wanted.length) wanted.push(...list.goods.map((good) => ({ ...whole(good), ...many })));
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
  // (肉粽, where there's 粽子 鲜肉 and 粽子 蛋黄肉: one of those, to be asked)
  const like = (word: string): string[] => {
    const bare = compared(word).replace(/[^\u3400-\u9fff]/g, "");
    return bare.length < 2 ? [] : list.goods.filter(({ bases, kinds }) => bases.some((base) => kinds.some((kind) => inOrder(bare, kind + base) || inOrder(bare, base + kind)))).map(({ good }) => good.id);
  };
  for (const [at, { group, n, unit, none, from, to }] of wanted.entries()) {
    // (鸡蛋两打, 2 dozen tamales: of the option that is a dozen)
    const dozens = A_DOZEN.test(unit) && group.among.size > 1 ? [...group.among].filter(({ extras }) => extras.some((extra) => OF_TWELVE.test(extra))) : [];
    if (dozens.length === 1) {
      add(dozens[0], { n, unit: "" }, own.slice(from, to));
      continue;
    }
    const said = own.slice(group.from, group.to).trim();
    // ("凉皮2，微辣特辣各一", "奶茶：芋泥2、抹茶1", "饺子3 白菜2韭菜1": so many of them, or some, and then which)
    const names = !group.kind && !group.doubt && group.among.size > 1 ? new Set([...group.among].map(({ good }) => good.name)).size : 0;
    const which = names ? wanted.slice(at + 1) : [];
    const end = which.findIndex(({ group: next }) => next.doubt || next.among.size !== 1 || !group.among.has([...next.among][0]) || (names === 1 ? !next.kind : text.slice(next.from, next.to).includes(compared(said))));
    const kinds = end < 0 ? which : which.slice(0, end);
    if (names && kinds.length >= Math.min(names, 2) && ((none && names === 1) || kinds.reduce((sum, next) => sum + next.n, 0) === n)) continue;
    // (柚子两箱, where all there is is 蜜柚)
    const sole = list.sole && Array.from(said).some((ch) => HAN.test(ch) && list.sole!.bases.some((base) => base.includes(compared(ch)))) ? list.sole : null;
    const one = group.among.size ? (group.doubt ? null : meant(text.slice(group.from, group.to), group.among)) : sole;
    if (one) add(one, { n, unit }, none ? said : `${said}${n}${unit}`);
    else row.ask.push({ ...(group.doubt && group.say && { said: own.slice(...group.say) }), word: group.among.size > 1 && !group.doubt ? said : own.slice(from, to).replace(EDGES, "").trim(), qty: Math.round(n * 1000), among: group.among.size ? [...group.among].map(({ good }) => good.id) : list.sole ? [list.sole.good.id] : like(said) });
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
  return { row, loose: loose + row.ask.length + wanted.filter((one) => one.none).length / 2 + (row.lines.length || row.ask.length ? 0 : 2) + (row.name.length > 1 ? 0 : row.name ? 2 : 1) };
}
/** The words still there, each with where it stands. A colon parts them too, but not in 10:30; a number and what it counts are one ("四 份"). */
const APART = new RegExp(String.raw`(?<![\d.])(${NUM})(\s+)(${UNIT})(?=[\s\u0001,、;]|$)`, "g");
const pieces = (left: string): [piece: string, at: number][] => [...left.replace(/:(?!\d)|(?<!\d):/g, " ").replace(APART, "$1$3$2").matchAll(/[^\s,、;|()?!。~\u0001]+/g)].map((m) => [m[0], m.index]);
const EDGES = /^[.:()\[\]!~\-–—+=*]+(?=\D)|[.:()\[\]!~\-–—+=*]+$/g;

/** "排骨汤2升", "大份红烧肉": which of a good's options it is, said beside its name. */
function narrow(text: string, group: Group, next?: Group, past = 0): void {
  const wanted = [...group.among].flatMap((one) => one.extras.map((extra) => ({ one, extra }))).sort((a, b) => b.extra.length - a.extra.length);
  const from = group.to + /^(?:的|\s|[(\-·:])*/.exec(text.slice(group.to))![0].length;
  // (黄小米 2lb羊肉, where the 小米 comes in 2lb and the 羊肉 by the pound: that's how much 羊肉)
  const nexts = (extra: string) =>
    next !== undefined && /^\d/.test(extra) && text.slice(from, next.from).replace(/\s+/g, "") === extra && (!/\s$/.test(text.slice(0, next.from)) || (counts(next, extra.replace(/^[\d.]+/, "")) && !manyAfter(text, next)));
  const after = wanted.find(({ extra }) => (extra.length > 1 || !/^\d/.test(extra)) && saysAt(text, from, extra) && !nexts(extra));
  if (after) {
    group.among = new Set([...group.among].filter((one) => one.extras.includes(after.extra)));
    let to = saysAt(text, from, after.extra);
    if (after.extra.length === 1 && /^[份的]/.test(text[to] ?? "")) to++;
    if (/^[)\]]/.test(text[to] ?? "")) to++;
    group.to = to;
    return;
  }
  const head = text.slice(0, group.from).replace(/(?:的|\s)+$/, "");
  // (10kg的大米 as well as 大米10kg; but 羊肉2lb 黄小米 isn't 小米 in 2lb)
  const ownSize = (extra: string) => {
    const ahead = head.slice(0, saysBefore(head, extra)).trimEnd();
    return /^\d.*\D$/.test(extra) && (MANY_LAST.test(ahead.replace(/\+$/, "")) || !/[\u3400-\u9fffa-z:=(+×*]$/.test(ahead) || !/[\u3400-\u9fffa-z\d]/.test(ahead));
  };
  // (nothing that's been said of the one before it)
  const before = wanted.find(({ extra }) => saysBefore(head, extra) >= past && (group.among.size > 1 || ownSize(extra)));
  if (!before) return byParts(text, group);
  group.among = new Set([...group.among].filter((one) => one.extras.includes(before.extra)));
  group.from = saysBefore(head, before.extra);
}
/** "白色T恤 L", "M码黑T": an option of more than one word, 白色 L, said a word at a time on either side of its good. */
function byParts(text: string, group: Group): void {
  while (group.among.size > 1) {
    const parts = [...new Set([...group.among].flatMap((one) => one.parts))].sort((a, b) => b.length - a.length);
    const from = group.to + /^(?:的|\s|[(\-·:\/])*/.exec(text.slice(group.to))![0].length;
    const head = text.slice(0, group.from).replace(/(?:的|\s|[\-·\/])+$/, "");
    const after = parts.find((part) => text.startsWith(part, from) && !(/[a-z]$/.test(part) && /[a-z]/.test(text[from + part.length] ?? "")));
    const size = head.replace(/(?<=[a-z])[码号]$/, "");
    const before = after ? undefined : parts.find((part) => (/[a-z]$/.test(part) ? size.endsWith(part) && !/[a-z\d]/.test(size[size.length - part.length - 1] ?? "") : head.endsWith(part)));
    const part = after ?? before;
    const some = part ? [...group.among].filter((one) => one.parts.includes(part)) : [];
    if (!part || some.length === group.among.size) return;
    group.among = new Set(some);
    if (after) group.to = from + after.length + /^[码号]?[)\]]?/.exec(text.slice(from + after.length))![0].length;
    else group.from = (/[a-z]$/.test(part) ? size : head).length - part.length;
  }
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

/** No number goes on here ("1.5袋"), but a name may begin with a floor ("3.2楼张太"). */
const NAME_NEXT = String.raw`(?!\d(?!\d{0,3}(?:楼|栋|座|室|房|单元|号楼)))`;
const ROW = new RegExp(String.raw`^(?:⟦(\d{1,3})⟧|(?:[#№]|no\.?)?\s*[([【]?\s*(\d{1,3})\s*(?:[.、)\]】:。,]${NAME_NEXT}|-(?=\s*[\u3400-\u9fffa-z])|\s(?=\S)))\s*`, "i");
/** …with more than a space behind the number: "2. 张姐", and not "2 大米". */
const ROW_MARKED = /^(?:⟦\d{1,3}⟧|(?:[#№]|no\.?)\s*\d{1,3}|[([【]?\s*\d{1,3}\s*[.、)\]】:。,-])/i;
const EXAMPLE = /^(?:例|示例|格式|比如|example|e\.g\.)/i;

interface Block {
  no: number | null;
  /** its lines as they were written, and made plain */
  raw: string[];
  body: string[];
}

/** They go on ("还要 鸡蛋1"), or it's the shop speaking, or the roster's own sum ("合计 大米5"): nobody's name. */
const NOT_WHO = /^(?:[微中特重不免]辣|不[要加放]|少[糖冰油盐辣]|多[糖冰加放]|[去走][冰葱]|还[要加有]?|再[加来要]?|另外?|外加|加[上个]?|以及|和|跟|也要|顺便|补充|帮|给|合计|总计|总共|共计|一共|共|统计|汇总|小计|还剩|剩余|剩下|剩|库存|余|付款|转账|自提|取货|送货|配送|地址|地点|时间|截单|截止|价格|单价|运费|说明|备注|注意?|提示|温馨提示|通知|公告|团购|本周|今日|今天|明天|后天|周[一二三四五六日天末]|下周|格式|例|(?:plus|also|and|add|total|sum|left|stock|note|pick-?up|delivery|payment|address|time|price|an?|one|two|three|four|five|six|seven|eight|nine|ten|half|another|more|extra|some|both|each|all|with|no)(?![a-z]))/i;
/** Goods in these words, and how many of them. */
const wants = (text: string, list: List): boolean => groupsIn(text, () => true, list.goods, list.labels).some((group) => group.hit >= 2 && amountBy(text, group) !== null) || /(?:⟦\d+⟧|(?<![a-z\d])[a-h](?:款|号|餐)?)\s*[x×*]?\s*(?:\d|[一两三四五六])/.test(text);
/** A line that begins with who and goes on with what, "张姐 鸡蛋1", "张姐鸡蛋1": somebody's own, with a number before it or not. */
function isSomebodys(line: string, list: List): boolean {
  const text = compared(line);
  const first = /^[^\s,、:;]+/.exec(text)?.[0] ?? "";
  if (!/\p{L}/u.test(first) || NOT_WHO.test(first) || ALONE.test(first) || FILLER.test(first) || PHONE.test(text.slice(0, 14)) || WHEN.exec(first)?.index === 0) return false;
  WHEN.lastIndex = 0;
  const said = groupsIn(first, () => true, list.goods, list.labels).filter((group) => group.hit >= 2);
  // (with nothing between: her name is what's before the good, and a good that only begins with other words, 山东大馒头2, isn't somebody's)
  if (said.length) return said[0].from > 1 && said[0].from < 5 && !/\d/.test(first.slice(0, said[0].from)) && wants(text, list) && AFTER.test(first.slice(said[0].to));
  // ("2楼张太 大米1")
  return (!/^\D?\d/.test(first) || /^\d{1,4}(?:楼|栋|座|室|房|单元|号楼)[\u3400-\u9fff]{1,5}$/.test(first)) && wants(text.slice(first.length), list);
}

/** A line of the list itself: "五常大米 10kg $38", with a number before it or not. */
const isGoods = (line: string, list: List): boolean => list.goods.some((one) => likeness(compared(line), one) >= 0.5) && !isSomebodys(line, list);

/** The numbered rows: the last list in the text that starts over (the goods may be numbered too), each with the lines under it. */
function numbered(raws: readonly string[], lines: readonly string[], list: List): { head: string[]; blocks: Block[] } {
  let head: string[] = [], blocks: Block[] = [], last = 0, open = false;
  const above: string[] = [];
  lines.forEach((line, at) => {
    const m = ROW.exec(line);
    const no = m ? Number(m[1] ?? m[2]) : 0;
    // (two who both wrote a 2, somebody who wrote a 9 after it: people number themselves, and theirs is nobody else's order)
    // (…her name here, and what she wants on the lines under it)
    const under = lines[at + 1] && !ROW.test(lines[at + 1]) ? ` ${lines[at + 1]}` : "";
    const theirs = !!m && blocks.length > 0 && ROW_MARKED.test(line) && [line, line.length < 16 ? line + under : line].some((one) => isSomebodys(one.slice(m[0].length), list));
    const starts = !!m && (blocks.length ? no === 1 && last >= 1 && !(theirs && last === 1 && isSomebodys(blocks[0].body.join(" "), list)) : no >= 1);
    const next = !!m && blocks.length > 0 && ((no > last && no - last <= 3) || theirs);
    // ("张姐 鸡蛋1" under 李雷's, who has said what he wants; or after an empty line)
    const alone = !m && blocks.length > 0 && !!line && (!open || wants(compared(blocks[blocks.length - 1].body.join(" ")), list) || isGoods(blocks[blocks.length - 1].body[0], list)) && !(MONEY_LINE.test(line.replace(ALL_TOLD, " ")) && !COMES_TO.test(line)) && isSomebodys(line, list);
    if (starts || next) {
      if (starts) {
        // (what was numbered before was the goods')
        above.push(...blocks.flatMap((block) => block.body.map((body, n) => (n ? body : `${block.no}. ${body}`))));
        head = [...above];
        blocks = [];
      }
      blocks.push({ no, raw: [raws[at].trim()], body: [line.slice(m![0].length)] });
      last = Math.max(starts ? 0 : last, no);
      open = true;
    } else if (alone) blocks.push({ no: null, raw: [raws[at].trim()], body: [line] });
    else if (!line) open = false;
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
/** "王小美 12/31 10:32", "王小美 2026-12-31 10:32:08", "王小美 10:32": who, and when they said it. */
const WHO_WHEN = /^(\S.{0,23}?)\s+(?:(?:\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?|\d{1,2}(?:\/|月)\d{1,2}日?|\d{1,2}[-.]\d{1,2}(?=\s+\d{1,2}:\d{2}))(?:\s+(?:[上下]午)?\s*\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?)?|(?:[上下]午)?\s*\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?)$/i;
/** Messages copied out of a chat: "王小美:" and what she wrote under it. */
function messages(raws: readonly string[], lines: readonly string[], list: List): Block[] {
  const blocks: Block[] = [];
  lines.forEach((line, at) => {
    const said = WHO_WHEN.exec(line);
    // ("老王 大米2 18:30": what he wants and when he comes, and no message's first line)
    const who = /^([^:]{1,24}):$/.exec(line)?.[1] ?? (said && !(/[\d,、:]/.test(said[1]) && said[1].split(/[\s,、:;]+/).some((word) => saysSomething(compared(word), list))) ? said[1] : undefined);
    if (who !== undefined) blocks.push({ no: null, raw: [raws[at].trim()], body: [`${who}:`] });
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

const ROW_INSIDE = new RegExp(String.raw`(?<=[\s，,；;。])(\d{1,3})\s*[.、)）:：]${NAME_NEXT}`, "g");
/** "1.王小美 大米1 2.李雷 大米2", "王小美 大米1；李雷 大米2": a roster whose line ends were lost on the way, a line each again. */
function lineEach(raw: string, list: List): string[] {
  const cuts: number[] = [];
  let next = Number(/^\s*(\d{1,3})\s*[.、)）:：]/.exec(raw)?.[1] ?? Number.NaN) + 1;
  for (const m of raw.matchAll(ROW_INSIDE)) if (Number(m[1]) === next++) cuts.push(m.index);
  else next--;
  const each = cuts.length ? [0, ...cuts].map((from, n) => raw.slice(from, cuts[n])) : raw.split(/[；;]/);
  return each.length > 1 && each.every((one) => isSomebodys(plainLine(one).replace(ROW, ""), list)) ? each.map((one) => one.replace(/[，,；;\s]+$/, "")) : [raw];
}

/** A 接龙, or messages copied out of a chat, read against a list's goods and places: a row for each of them, in their order. */
export const readChain = (given: string, goods: readonly ReadGood[], places: readonly ReadPlace[]): ChainRow[] => readRoster(given, goods, places).rows;
/** …and the lines that say how many of something, and came into nobody's row (`left`): shown, and never lost without a word. */
export function readRoster(given: string, goods: readonly ReadGood[], places: readonly ReadPlace[]): { rows: ChainRow[]; left: string[] } {
  const own = goods.map(known);
  const plainly: List = { goods: own, labels: new Map(), sole: null, places: [...places] };
  const raws = given.slice(0, CHAIN_MAX).split(/\r?\n/).flatMap((raw) => lineEach(raw, plainly));
  const lines = raws.map(plainLine);
  const taken = new Set<string>();
  const { head, blocks: rows } = numbered(raws, lines, plainly);
  let blocks = rows;
  let above = head;
  // ("1. 五常大米 $38", "2. 土鸡蛋 $13.5", and under them people with no numbers: only the goods were numbered)
  const people = rows.filter((row) => row.no === null || !isGoods(row.body[0], plainly));
  if (people.length && people.length < rows.length && people.every((row) => row.no === null)) {
    const listed = rows.filter((row) => !people.includes(row));
    above = [...head, ...listed.map((row) => `${row.no}. ${row.body[0]}`)];
    blocks = people;
    for (const raw of listed.flatMap((row) => row.raw)) taken.add(raw);
  }
  if (!blocks.length) {
    blocks = messages(raws, lines, plainly);
    above = lines.filter((line) => line && isGoods(line, plainly));
  }
  const { labels, sole } = labelled(above, own);
  const list: List = { goods: own, labels, sole, places: [...places] };
  if (!blocks.length) {
    // (no numbers and no chat: a line each, for those that name something; "五常大米 $38" is the good, and "老王 大米2袋 共$76" an order)
    const first = (line: string) => compared(line.split(/[\s,、:;]+/)[0]);
    const sold = (line: string) => MONEY_LINE.test(line.replace(ALL_TOLD, " ")) && !(COMES_TO.test(line) && !saysSomething(first(line), list));
    blocks = lines.flatMap((line, at) => (line && !sold(line) && line.split(/[\s,、:;]+/).slice(1).some((word) => saysSomething(compared(word), list)) ? [{ no: null, raw: [raws[at].trim()], body: [line] }] : []));
  }
  const out: ChainRow[] = [];
  for (const block of blocks.slice(0, CHAIN_ROWS)) {
    const body = block.body.join(" ").trim();
    for (const raw of block.raw) taken.add(raw);
    if (!body || EXAMPLE.test(body)) continue;
    const row = readRow(block.raw.join("\n"), block.no, body, list, out[out.length - 1] ?? null);
    // (in a chat, not everything that's said is an order: 好的, 大米多少钱？)
    if (block.no === null && ((!row.lines.length && !row.ask.length) || (ASKING.test(compared(body)) && !/要|来|订|\+\d/.test(body)))) continue;
    out.push(row);
  }
  // (one list, numbered, with a price in most of its lines and no names: the goods themselves, and nobody in yet)
  const priced = blocks.filter((block) => MONEY_LINE.test(block.body[0])).length;
  if (blocks.length && priced * 2 > blocks.length && out.every((row) => !row.phone && (!row.name || own.some((one) => likeness(compared(row.name), one) >= 0.5)))) return { rows: [], left: [] };
  // ("五常大米 10kg $38" is the list itself, and nobody's)
  const left = raws.map((raw) => raw.trim()).filter((raw) => raw && !taken.has(raw) && !EXAMPLE.test(raw) && !(MONEY_LINE.test(raw.replace(ALL_TOLD, " ")) && !COMES_TO.test(plainLine(raw))) && wants(compared(plainLine(raw).replace(ROW, "")), plainly));
  return { rows: out, left };
}
const MONEY_LINE = /\$\s*\d|\d\s*(?:刀|元)/;
/** What somebody's order comes to, said so. */
const ALL_TOLD = /(?:一共|总共|合计|总计|共|(?<![a-z])total:?|=)\s*(?:cad?\s*)?\$?\s*\d+(?:\.\d{1,2})?\s*(?:刀|元|加币|\$)?/gi;
/** …or only written behind how many: "大米2袋 $76", "大米x2（$76）". */
const COMES_TO = /(?:[x×*]\s*\d{1,2}|\d{1,2}\s*(?:份|袋|盒|包|个|只|箱|瓶|罐|条)|[一二两三四五六七八九十](?:份|袋|盒|包|个|只|箱|瓶|罐|条)|[\u3400-\u9fff]\d{1,2})\s*[,(]?\s*(?:\$\s*\d+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?\s*(?:刀|元))\s*\)?(?:\s*[^\d$]*)$/;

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
