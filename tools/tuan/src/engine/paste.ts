// 一键搬家 (T120): a merchant's goods as they already stand somewhere else, read into goods: the list in a WeChat group
// (a 接龙), a menu, rows copied from a spreadsheet. What each is called, its price and its price before, how it's sold, how
// much there is, its options, its section. Only rules, on the merchant's own phone, and nothing is sent anywhere: every
// one of them is looked over before it goes into the shop (src/client/ui/PasteSheet.tsx), and a line that can't be made
// out is shown as left out, not guessed at.
import { numberOf } from "./numbers";
import { ITEMS_MAX, MONEY_MAX, STOCK_MAX, VARIANT_MAX, WEIGHED_STEPS } from "./offer";
import { MILLI, QTY_MAX } from "./money";
import type { Multi } from "./multi";
import { weighed, type ShopKind, type Unit } from "./types";

/** The most of a paste that's read. */
export const PASTE_MAX = 20_000;
const NAME_MAX = 60;
const PACK_MAX = 20;
const DETAIL_MAX = 300;
const SECTION_MAX = 30;

export interface PastedGood {
  section: string;
  name: string;
  variant: string;
  pack: string;
  detail: string;
  /** cents */
  price: number;
  compareAt: number | null;
  /** how it's sold, or null where the list doesn't say */
  unit: Unit | null;
  /** whole ones, or null: not said */
  stock: number | null;
  perBuyer: number | null;
  /** 多件优惠, where the list says one of the usual ones ("第二件半价") */
  multi: Multi | null;
  allergens: string;
  /** 售罄: said to be sold out */
  out: boolean;
}
export interface Pasted {
  goods: PastedGood[];
  /** what the list calls itself, or "" */
  title: string;
  /** the lines that say something and became nothing: how to pay, where to pick up, what couldn't be made out */
  left: string[];
  /** A column of names beside a column of prices, and not as many of one as of the other: none of them was read. */
  uneven?: { names: number; prices: number };
}

// ---------- a line made plain ----------

const CJK = /[\u3400-\u9fff]/;
/** ①, ❷, ➌ and ⓵ as "1. ". */
const circled = (ch: string): string => {
  const at = ch.codePointAt(0)!;
  return `${at <= 0x2473 ? at - 0x245f : at <= 0x24fe ? at - 0x24f4 : ((at - 0x2776) % 10) + 1}. `;
};
/** Full-width characters as plain ones, numbers in circles and keys as "1. ", pictures out. */
function plain(raw: string): string {
  return raw
    .replace(/[\u2460-\u2473\u24f5-\u24fe\u2776-\u2793]/g, circled)
    .replace(/(?:\d\ufe0f?\u20e3)+/g, (keys) => `${keys.replace(/\D/g, "")}. `)
    .replace(/\u{1f51f}/gu, "10. ")
    .replace(/(\d)\s*½/g, "$1.5")
    .replace(/½/g, "0.5")
    .replace(/¼/g, "0.25")
    .replace(/[\u27a1\u2794\u279c\u27a4\u21d2]\ufe0f?/g, "→")
    .normalize("NFKC")
    .replace(/[\u200b-\u200f\u2060\ufe0e\ufe0f\ufeff]/g, "")
    .replace(/(?![©®→])[\p{Extended_Pictographic}\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff}]/gu, " ")
    .replace(/[^\S\t]+/g, " ")
    .trim();
}
/** Chinese again, with its own marks, for what's shown (plain() made them all half-width). */
const shown = (text: string): string =>
  !CJK.test(text)
    ? text
    : text
        .replace(/\(([^()]*)\)/g, "（$1）")
        .replace(/ *([（）]) */g, "$1")
        .replace(/(?<=[\u3400-\u9fff）])\s*,\s*|\s*,\s*(?=[\u3400-\u9fff（])/g, "，")
        .replace(/(?<=[\u3400-\u9fff）])\s*([:;!?])\s*/g, (_, mark: string) => ({ ":": "：", ";": "；", "!": "！", "?": "？" })[mark]!);
/** What's left of a name or a line once the rest has been taken out of it: no marks or joins at its ends. */
const trimmed = (text: string): string =>
  text
    .replace(/\(\s*\)|\[\s*\]|【\s*】/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—•·●○▪◆◇■□★☆※*#>+~=_|、,.:;/&→]+|[\s\-–—•·●○▪◆◇■□★☆※*#<>+~=_|、,.:;/&→…]+$/g, "")
    .trim();
/** Tags people put before a name, which say nothing a shop's page doesn't. */
const unTagged = (text: string): string =>
  text
    .replace(/[【[(]\s*(?:新品|新|热卖|热销|热门|爆款|招牌|推荐|必买|必点|现货|预定|预订|限量|限时|特价|今日特价|hot|new|best ?seller|popular)\s*[】\])]/gi, " ")
    .replace(/^\s*(?:新品|热卖|招牌|推荐|现货|预定|预订|特价|今日特价|new)\s*:\s*/i, "")
    .replace(/[【\]】[]/g, " ");
const cut = (text: string, max: number): string => Array.from(text).slice(0, max).join("").trim();

/** "3. ", "(3)", "3、", "a) " at the start: which number (null for a letter or none), and the rest. */
function unnumbered(text: string): { no: number | null; text: string } {
  const m = /^\s*(?:no\.?\s*)?(?:\(\s*(\d{1,2})\s*\)|(\d{1,2})\s*(?:[.)\]:](?!\d)|、)|[A-Za-z][.)](?=\s))\s*/i.exec(text);
  return m ? { no: m[1] || m[2] ? Number(m[1] ?? m[2]) : null, text: text.slice(m[0].length) } : { no: null, text };
}

// ---------- how a thing is sold ----------

const WORDS: [RegExp, Unit | "dozen" | "size"][] = [
  [/^(?:公斤|千克|kgs?|kilos?)$/i, "kg"],
  [/^(?:磅|lbs?|pounds?)$/i, "lb"],
  [/^(?:盎司|oz|ounces?)$/i, "oz"],
  [/^(?:克|g|grams?)$/i, "g"],
  [/^(?:斤|毫升|ml|l|人份|人)$/i, "size"],
  [/^(?:盒|箱|box(?:es)?|cartons?|cases?)$/i, "box"],
  [/^(?:袋|bags?)$/i, "bag"],
  [/^(?:包|packs?|pkgs?|pkts?|packets?)$/i, "pack"],
  [/^(?:份|例|盘|盤|客|portions?|servings?|orders?|plates?)$/i, "portion"],
  [/^(?:打|dozens?|doz|dz)$/i, "dozen"],
];
const soldAs = (word: string): Unit | "dozen" | "size" => WORDS.find(([is]) => is.test(word))?.[1] ?? "each";
const isWeight = (as: Unit | "dozen" | "size"): as is "lb" | "kg" | "g" | "oz" => as === "lb" || as === "kg" || as === "g" || as === "oz";

const WORD = String.raw`公斤|千克|盎司|毫升|人份|磅|斤|克|盒|箱|袋|包|份|例|客|个|個|只|隻|条|條|块|塊|件|瓶|罐|杯|碗|束|套|张|張|双|雙|对|對|串|根|颗|顆|粒|枚|朵|片|桶|锅|鍋|盘|盤|打|支|板|篮|籃|(?:kgs?|kilos?|lbs?|pounds?|oz|ounces?|grams?|g|ml|l|each|ea|pcs?|pieces?|boxe?s?|cartons?|cases?|bags?|packs?|pkgs?|pkts?|packets?|portions?|servings?|orders?|plates?|bottles?|jars?|cups?|bowls?|loaf|loaves|buns?|rolls?|slices?|trays?|cans?|bunch|bunches|sets?|skewers?|dozens?|doz|dz|ct|count)(?![a-z])`;
const COUNT = String.raw`(?:(?:约|大约|大概|about |approx\.? ?|~) ?)?(?:\d+(?:\.\d+)?(?: ?[-~–] ?\d+(?:\.\d+)?)?|[一二两兩三四五六七八九十半]{1,3}|(?:an?|one|two|three|four|six|half an?)(?= ))`;
/** "50个", "一袋", "约1磅", "6 pcs". */
const AMOUNT = String.raw`${COUNT} ?(?:${WORD})(?: ?装)?`;
/** "/袋", "每份", "per lb", "/100g", "each". */
const PER = String.raw`(?:\/ ?|每 ?|per |an? )(?:${COUNT} ?)?(?:${WORD})|(?:each|ea)(?![a-z])\.?`;
/** "box of 6". */
const OF = String.raw`(?:boxe?s?|bags?|packs?|sets?|trays?|bunch|dozen|cartons?) of (?:\d+|six|twelve|four)`;
const ONE = String.raw`(?:${OF}|${AMOUNT}|${PER}|(?<![a-z])dozen(?![a-z]))`;
const PHRASE = String.raw`${ONE}(?: ?(?:x|×|\*)? ?(?:${AMOUNT}|${PER}))?`;
const PHRASE_ALL = new RegExp(`^\\s*(?:${PHRASE}|(?:${WORD}) ?装)\\s*$`, "i");
const PHRASE_LAST = new RegExp(`(?:(?<![\\d.])|(?<=[\\s(]))(?:${PHRASE})\\s*$`, "i");
const PHRASE_FIRST = new RegExp(`^\\s*(?:${PHRASE}|(?:${WORD})(?![\\u3400-\\u9fffa-z]))`, "i");
/** …before another price: "9刀/盒 3盒25刀" says two things. */
const ONE_FIRST = new RegExp(`^\\s*(?:${ONE}|(?:${WORD})(?![\\u3400-\\u9fffa-z]))`, "i");
const PACKED_LAST = new RegExp(`(?:^|[\\s(])((?:盒|袋|箱|包|瓶|罐|桶) ?装)\\s*$`);
/** All there is between one price and the next: a letter for its size, or so many. */
const LETTER = /^\s*[/|,]?\s*(?:xs|s|m|l|xl|xxl)\s*(?:\(\d{1,3}\)\s*)?[:=]?\s*$/i;
const AMOUNT_ALONE = new RegExp(`^\\s*[/|,]?\\s*(?:${AMOUNT}|[x×*] ?\\d{1,3})\\s*[:=]?\\s*$`, "i");
const BITS = new RegExp(`(${OF})|(\\/ ?|每 ?|per |)(${COUNT})? ?(${WORD})( ?装)?`, "gi");

/** One amount said of a thing: how many (null: none said), of what; `per`: what the price is for. */
interface Amount {
  per: boolean;
  n: number | null;
  /** as it's written: "约 1 磅", "50 个" */
  text: string;
  /** "块", "bag" */
  word: string;
  as: Unit | "dozen" | "size";
}
function amountsIn(phrase: string): Amount[] {
  return [...phrase.matchAll(BITS)].flatMap((m): Amount[] => {
    if (m[1]) {
      const [, holder, many] = /^(\S+) of (\S+)$/i.exec(m[1])!;
      return [{ per: false, n: 1, text: "", word: holder, as: soldAs(holder) }, { per: false, n: numberOf(many), text: `${numberOf(many)} pcs`, word: "pcs", as: "each" }];
    }
    const [, , per, count = "", word] = m;
    const bare = count.replace(/^(?:约|大约|大概|about|approx\.?|~)\s*/i, "");
    const about = bare === count ? "" : CJK.test(count + word) ? "约 " : "about ";
    const as = soldAs(word);
    const n = count ? numberOf(bare) : null;
    const many = n !== null && !/^\d/.test(bare) ? String(n) : bare || (as === "dozen" ? "1" : "");
    return [{ per: !!per.trim() || /^(?:each|ea)$/i.test(word), n: count ? (n ?? Number.NaN) : null, text: `${about}${many ? `${many} ` : ""}${word.toLowerCase().replace(/^l$/, "L")}`.trim(), word: word.toLowerCase(), as }];
  });
}
/** What all that's said of how it's sold comes to: the unit it's sold by, and how much one is. */
function soldBy(amounts: readonly Amount[]): { unit: Unit | null; pack: string; more: string } {
  if (!amounts.length) return { unit: null, pack: "", more: "" };
  const weigh = amounts.find((one) => one.per && isWeight(one.as) && (one.n === null || one.n === 1 || (one.as === "g" && one.n === 100)));
  const single = (one: Amount) => (one.n === null || one.n === 1) && !isWeight(one.as) && one.as !== "size" && one.as !== "dozen";
  if (weigh) {
    // ("五花肉 3.5lb/块 $7.99/lb": sold by the pound, and a piece is about so much)
    const one = amounts.find((other) => other !== weigh && other.n !== null && !single(other));
    const of = one && amounts.find((other) => other !== weigh && other !== one && single(other));
    return { unit: weigh.as as Unit, pack: "", more: one ? `${one.text}${of ? ` / ${of.word}` : ""}` : "" };
  }
  // the holder ("一袋", "/盒") is what it's sold by; what's in it is how much one is
  const holder = amounts.find((one) => one.per && single(one)) ?? amounts.find((one) => single(one) && one.as !== "each") ?? (amounts.length > 1 ? amounts.find(single) : undefined);
  const inside = amounts.find((one) => one !== holder && (one.n !== null || one.as === "dozen"));
  if (!inside) {
    // ("$6/斤", "$4/L": no unit of ours, so it's a portion of that much)
    const [one] = holder ? [holder] : amounts;
    return one.as === "size" || one.as === "dozen" ? { unit: null, pack: cut(`1 ${one.text}`, PACK_MAX), more: "" } : { unit: one.as, pack: "", more: "" };
  }
  // ("330ml x6", "(50个) x2": what each one is, and how many)
  const each = !inside.word && amounts.find((one) => one !== holder && one !== inside && one.n !== null && !one.per);
  if (each) inside.text = `${each.text} × ${inside.n}`;
  if (!holder && single(inside)) return { unit: inside.as as Unit, pack: "", more: "" };
  // (so much of it, and no word of how it's sold: as this kind of shop usually sells; "一套 4 个" is a portion of four)
  const unit = !holder ? (isWeight(inside.as) || inside.as === "size" ? null : "portion") : holder.as === "each" && inside.as === "each" ? "portion" : (holder.as as Unit);
  return { unit, pack: cut(inside.text, PACK_MAX), more: "" };
}

// ---------- the prices in a line ----------

const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d{1,5}(?:\.\d{1,2})?`;
const WAS = String.raw`原价|原價|平时价?|平時價?|平常|市场价|市价|门市价|超市价?|定价|零售价?|reg(?:ular)?\.?(?: price)?|was|before|orig(?:inal)?\.?(?: price)?`;
const NOW = String.raw`现价|現價|现在|特价|特價|特惠|团购价?|團購價?|团价|團價|优惠价?|優惠價?|折后价?|活动价|拼团价?|接龙价?|会员价|群价|群友价|到手价?|now|on sale|sale(?: price)?|special|deal|only|仅售|仅需|只要|只需`;
const PRICE = String.raw`价格|價格|价钱|价錢|售价|售價|单价|單價|每份价|价|價|price|cost`;
const CASH = new RegExp(String.raw`(?:(?:ca|cad|c|us|usd) ?)?\$ ?(${NUM})(?!\d)|¥ ?(${NUM})(?!\d)|(?<![\d.])(${NUM}) ?(?:\$(?!\d)|刀|加币|加元|加幣|元|圆|cad(?![a-z])|dollars?(?![a-z])|bucks?(?![a-z]))|(?:${WAS}|${NOW}|${PRICE})\s*[:=]?\s*(${NUM})(?![\d.]*\s*(?:折|%|个|份|只|盒|袋|包|磅|斤))`, "gi");
/** "22块", "22块钱": money only where nothing else in the line is, and it isn't so many pieces of something. */
const KUAI = new RegExp(String.raw`(?<![\d.])(${NUM}) ?(?:块钱|块(?=\s*(?:$|[\/一每,，)（(])))`, "g");
/** No money sign in the whole list: the number a line ends with. */
const LOOSE = new RegExp(String.raw`(?<=[\u3400-\u9fffa-z)"'\s.:=\-–—_])(?<!\d\s*[-:/.]\s*)(${NUM})(?= ?(?:\/ ?(?:${WORD}))? ?$)`, "gi");

interface Said {
  cents: number;
  from: number;
  to: number;
}
function pricesIn(text: string, loose: boolean): Said[] {
  const found = (re: RegExp) =>
    [...text.matchAll(re)].flatMap((m): Said[] => {
      const number = m.slice(1).find((one) => one !== undefined)!;
      const cents = Math.round(Number(number.replace(/,/g, "")) * 100);
      // (a label before a bare number stays in the text: it says which price it is)
      const from = m.index + (m[0].length - m[0].trimStart().length) + (/^[\u3400-\u9fffa-z]/i.test(m[0].trimStart()) && m[4] !== undefined ? m[0].trimStart().lastIndexOf(number) : 0);
      return cents > 0 && cents <= MONEY_MAX ? [{ cents, from, to: m.index + m[0].length }] : [];
    });
  const cash = found(CASH);
  if (cash.length) return cash;
  const kuai = found(KUAI);
  if (kuai.length || !loose) return kuai;
  // (a phone number, a date, a time or an address isn't a price)
  return /\d{3}[- .]?\d{3,4}[- .]?\d{4}|\d{1,2}[:/]\d{1,2}|\d月|\d日|@|\b20\d\d\b/.test(text) ? [] : found(LOOSE).slice(-1);
}

// ---------- one line ----------

/** What isn't goods, though it may have a price in it: bringing it, paying, how to take part. */
const NOT_GOODS = /运费|運費|邮费|郵費|包邮|免运|免運|免邮|起送|起订|送货|送貨|配送|外送|定金|订金|訂金|押金|小费|含税|加税|税率|转账|付款|付费|支付|收款|e-? ?transfer|paypal|venmo|deliver|shipping|deposit|minimum|min\.? ?order|\bspend\b|\btips?\b|\bgst\b|\bpst\b|\btax\b|自提|自取|取货|取貨|取餐|提货|交接|截单|截單|截止|截团|报名|下单|订购|预订|预定时间|地址|地点|地點|时间|時間|电话|電話|微信|加我|私信|群里|pick ?-?up|address|contact|phone|wechat|order by|deadline/i;
const NOT_NAMES = /^(?:满|滿|加|另加|每单|全场|合计|小计|总共|一共|共|total|subtotal|free over|over|orders? over|消费|立减|减|省|save)$/i;
const NOT_AFTER = /^\s*(?:起送|免|减|以上|以下|包邮|送|off\b|or more)/i;
/** A line that's a number to call, a link or an address to write to. */
const REACH = /https?:|www\.|@|\d{3}[)\-. ]{1,2}\d{3}[-. ]?\d{4}|^[\d\s\-+().]+$/;
/** One with no price to go by. */
const NO_PRICE = /[时時]价|[时時]價|询价|面议|另议|market price|\bm\.?p\.?$|ask for price/i;
/** "加珍珠 +$1": more of something, not a good. */
const MORE = /^(?:加|另加|\+)/;
const TAX_SAID = /[+(]?\s*(?:(?:plus |\+ ?)?(?:tax|gst|pst|hst)|不含税|税前|税外|外加税|另加税)\s*\)?/gi;
const DEALS: [RegExp, Multi][] = [
  [/第(?:二|2) ?(?:件|份|个|袋|盒|包)半[价價]|(?:2nd|second)(?: one)? half (?:price|off)/i, { n: 2, pct: 50 }],
  [/[买買](?:一|1)送(?:一|1)|bogo|buy (?:one|1),? get (?:one|1)(?: free)?/i, { n: 2, pct: 100 }],
  [/[买買](?:二|两|兩|2)送(?:一|1)|buy (?:two|2),? get (?:one|1)(?: free)?/i, { n: 3, pct: 100 }],
  [/[买買](?:三|3)送(?:一|1)|buy (?:three|3),? get (?:one|1)(?: free)?/i, { n: 4, pct: 100 }],
];
const OUT = /售罄|卖完|賣完|卖光|已完|没有了|缺货|缺貨|断货|sold ?-?out|out of stock/i;
/** A size, not another thing: "大份", "8寸", "XL". */
const SIZE = /^(?:(?:特大|超大|加大|大|中|小|迷你|普通|标准|常规|双人|单人|家庭|整|半)(?:号|份|杯|盒|碗|个|只|条|袋|包|桶|瓶|装|套餐|块|锅)?|\d+(?:\.\d+)? ?(?:寸|吋|"|''|”|-?inch(?:es)?|in|cm|mm|ml|l|g|kg|lbs?|磅|斤|克|人份|人|个|只|片|粒|块|条|枚|颗|pcs?|pieces?|pack|ct)(?: ?装)?|xs|s|m|l|xl|xxl|small|medium|large|regular|mini|half|whole|full|single|double)$/i;
const SIZE_LAST = /(?:^|[\s,(])((?:特大|超大|加大|迷你|普通|双人|单人|家庭)(?:号|份|杯|盒|碗|装|套餐)?|[大中小](?:号|份|杯|盒|碗|只|桶|瓶)|\d+(?:\.\d+)? ?(?:寸|吋|"|''|”|-?inch(?:es)?|cm)|xs|s|m|l|xl|small|medium|large|regular|mini)\)?\s*$/i;

type Entry = Omit<PastedGood, "section">;

const EACH_AT_MOST = new RegExp(`(?:每人|一人|每户)(?:最多|限[购購]?|只能买?|限买) ?(\\d+) ?(?:${WORD})?|limit (\\d+)(?: per (?:person|customer|order))?`, "gi");
const ONLY_SO_MANY = new RegExp(`(?:限量|仅限|仅剩|只剩|还剩|剩下|剩|只有|共有) ?(\\d+) ?(?:${WORD})?|(?:only )?(\\d+) left\\b|(?:only|limited to) (\\d+)(?! ?(?:\\$|\\/))\\b`, "gi");
/** Take what's said of how many there are, and how many each may have, out of a line. */
function limits(text: string): { text: string; stock: number | null; perBuyer: number | null; multi: Multi | null; out: boolean } {
  let stock: number | null = null;
  let perBuyer: number | null = null;
  const out = OUT.test(text);
  const deal = DEALS.find(([is]) => is.test(text));
  const rest = (deal ? text.replace(deal[0], " ") : text)
    .replace(new RegExp(OUT, "gi"), " ")
    .replace(TAX_SAID, " ")
    .replace(EACH_AT_MOST, (_, zh?: string, en?: string) => {
      perBuyer = Number(zh ?? en);
      return " ";
    })
    .replace(ONLY_SO_MANY, (_, a?: string, b?: string, c?: string) => {
      stock = Number(a ?? b ?? c);
      return " ";
    });
  return { text: rest, stock, perBuyer, multi: deal?.[1] ?? null, out };
}

/** What a stretch of words says: how it's sold taken out of it (at its end, and in brackets), and what's left. */
function parted(text: string, amounts: Amount[]): { rest: string; aside: string[] } {
  const aside: string[] = [];
  let rest = text.replace(/\(([^()]*)\)/g, (whole, inside: string) => {
    if (PHRASE_ALL.test(inside)) {
      amounts.push(...amountsIn(inside));
      return " ";
    }
    // "(冷冻)" is part of the name; "(皮薄馅大，每天现包，冷冻装)" is said of it
    if (Array.from(inside.trim()).length > (CJK.test(inside) ? 8 : 22)) {
      aside.push(trimmed(inside));
      return " ";
    }
    return whole;
  });
  for (const last of [PHRASE_LAST, PACKED_LAST]) {
    const m = last.exec(rest.trimEnd().replace(/[\s\-–—:：.…=_,，、·]+$/, ""));
    // (nothing before it: it's all there is, a size or a line of its own)
    if (!m) continue;
    const found = amountsIn(m[0]);
    rest = rest.slice(0, m.index);
    // "x6个"; "6x330ml"
    const times = /(?:(?<![\d.])(\d{1,3}) ?|(?<=[\s\p{L})]))[x×*] ?$/u.exec(rest);
    if (times && found[0].n !== null) {
      rest = rest.slice(0, times.index);
      if (times[1]) found[0].text = `${times[1]} × ${found[0].text}`;
    }
    amounts.push(...found);
    break;
  }
  return { rest, aside };
}

const LABEL_LAST = new RegExp(`(?:${WAS}|${NOW}|${PRICE})\\s*[:=]?\\s*$`, "i");
const WAS_LAST = new RegExp(`(?:${WAS})\\s*[:=]?\\s*$`, "i");
const NOW_LAST = new RegExp(`(?:${NOW})\\s*[:=]?\\s*$`, "i");
const unlabelled = (text: string): string => {
  let rest = text.trimEnd();
  for (let i = 0; i < 3 && LABEL_LAST.test(rest); i++) rest = rest.replace(LABEL_LAST, "").trimEnd().replace(/[\s,(]+$/, "");
  return rest;
};

/** A line with prices in it: the goods it names (more than one: options of one, or several in a row). A name may be "": the line above has it. */
function entriesOf(given: string, prices: readonly Said[]): Entry[] {
  const { stock, perBuyer, multi, out } = limits(given);
  // (the prices stay where they were found: what's said besides is taken out of each piece)
  let text = given;
  const clean = (piece: string) => limits(piece).text;
  let used = prices.slice();
  const before = (at: number) => text.slice(at ? used[at - 1].to : 0, used[at].from);
  let compareAt: number | null = null;
  // a price before and a price now: "原价 $20 特价 $16", "$20 → $16", "$16（原价 $20）"
  const was = used.findIndex((_, at) => WAS_LAST.test(before(at)));
  const now = used.findIndex((_, at) => NOW_LAST.test(before(at)));
  const turned = used.findIndex((_, at) => at > 0 && /^\s*(?:→|->|=>|>|~~)\s*$/.test(before(at)));
  const old = was >= 0 ? was : turned > 0 ? turned - 1 : now > 0 && used.length === 2 && !trimmed(unlabelled(before(now))) ? 0 : -1;
  let head = before(0);
  if (old >= 0 && used.length > 1) {
    compareAt = used[old].cents;
    if (old > 0) {
      // (the old price goes with its label and its brackets: "（原价 $18）")
      const label = WAS_LAST.exec(before(old));
      const from = used[old].from - (label?.[0].length ?? 0);
      const open = /\(\s*$/.exec(text.slice(0, from))?.[0].length ?? 0;
      const to = used[old].to + (open ? (/^[^)]*\)/.exec(text.slice(used[old].to))?.[0].length ?? 0) : 0);
      text = text.slice(0, from - open) + " ".repeat(to - from + open) + text.slice(to);
      used = used.filter((_, at) => at !== old);
    } else {
      // (the words before the old price are the name's; it's the new one that goes on)
      const [, next] = used;
      head = `${unlabelled(head)} ${unlabelled(text.slice(used[0].to, next.from))}`;
      used = used.slice(1);
    }
  }
  const amounts: Amount[] = [];
  const tail = (at: number) => text.slice(used[at].to, at + 1 < used.length ? used[at + 1].from : text.length);
  const so = (n: string, into = amounts) => into.push({ per: false, n: Number(n), text: CJK.test(text) ? `${n} 个` : `${n} pcs`, word: "", as: "each" });
  // "3 for $25", "2/$5"; "buns x6 $12", "buns (6) $12", "6x buns $12"
  const many = /(?:^|\s)(\d+)\s*(?:for|\/)\s*$/i.exec(head) ?? /(?<=[\p{L})\s]) ?(?:[x×*] ?(\d{1,3})|\((\d{1,3})\))[\s\-–—:.…=_,]*$/iu.exec(head);
  const times = many ? null : /^\s*(\d{1,3}) ?[x×] ?(?=\p{L}{2})/iu.exec(head);
  if (many) {
    head = head.slice(0, many.index);
    so(many[1] ?? many[2]);
  } else if (times) {
    head = head.slice(times[0].length);
    so(times[1]);
  }
  const first = parted(unlabelled(clean(unTagged(head))), amounts);
  let name = trimmed(first.rest);
  let variant = "";
  let ranged = "";
  // "/份", "一份", "per lb" right after the price
  const after = (at: number, into: Amount[]): string => {
    let rest = clean(tail(at));
    // "$12–18": from so much
    const range = new RegExp(`^\\s*[-~–至到]\\s*\\$?\\s*(${NUM})`).exec(rest);
    if (range) {
      ranged = `$${(used[at].cents / 100).toFixed(2).replace(/\.00$/, "")}–${range[1]}`;
      rest = rest.slice(range[0].length);
    }
    const by = /^\s*[x×*] ?(\d{1,3})(?![\d.]| ?[\p{L}"])/u.exec(rest);
    if (by && !into.some((one) => one.n !== null && !one.per)) {
      so(by[1], into);
      rest = rest.slice(by[0].length);
    }
    // ("S $4 / L $5": the next one's size, and no litre; "6个$12 12个$22": the next one's too)
    if (at + 1 < used.length && (LETTER.test(rest) || (AMOUNT_ALONE.test(rest) && into.some((one) => one.n !== null && !one.per)))) return rest;
    const m = (at + 1 < used.length ? ONE_FIRST : PHRASE_FIRST).exec(rest);
    if (m && (name || at > 0 || /^\s*(?:\/|每|per |each|\d|一)/i.test(rest))) {
      into.push(...amountsIn(m[0]).map((one, i) => (i === 0 && one.n === null ? { ...one, per: true } : one)));
      rest = rest.slice(m[0].length);
    }
    if (at + 1 < used.length) return rest;
    const said = parted(rest, into);
    first.aside.push(...said.aside);
    return said.rest;
  };
  const list: Entry[] = [];
  let rest = after(0, amounts);
  // "$22 水饺": the price comes first
  if (!name && used.length === 1 && trimmed(rest) && !SIZE.test(trimmed(rest))) {
    const amountsAfter: Amount[] = [];
    name = trimmed(parted(unTagged(rest), amountsAfter).rest);
    amounts.push(...amountsAfter);
    rest = "";
  }
  // "1 lb shrimp"
  const led = /^(\d+(?:\.\d+)? ?(?:lbs?|磅|kg|公斤|g|克|oz|pcs?)) ?(?!装)(?=\p{L}{2})/iu.exec(name);
  if (led && !amounts.length) {
    amounts.push(...amountsIn(led[1]));
    name = trimmed(name.slice(led[0].length));
  }
  const sized = SIZE_LAST.exec(name);
  if (sized && (used.length > 1 || sized.index === 0 || /["寸吋]|inch|cm$/i.test(sized[1]))) {
    variant = sized[1].trim();
    name = trimmed(name.slice(0, sized.index));
  }
  const put = (as: { name: string; variant: string; cents: number; amounts: Amount[]; detail: string[] }) => {
    const { unit, pack, more } = soldBy(as.amounts);
    // "$45 起": from so much, said as it was
    const from = as.detail.at(-1);
    if (from && /^(?:起|and up|\+)$/i.test(from)) as.detail.splice(-1, 1, `$${as.cents / 100} ${CJK.test(from) ? "起" : "and up"}`);
    if (ranged && !list.length) as.detail.push(ranged);
    list.push({ name: cut(shown(as.name), NAME_MAX), variant: cut(shown(as.variant), VARIANT_MAX), pack, detail: cut([more, ...as.detail].map((one) => shown(one.replace(/^\(([^()]*)\)$/, "$1"))).filter(Boolean).join(CJK.test(as.name) ? "，" : ", "), DETAIL_MAX), price: as.cents, compareAt: compareAt !== null && compareAt > as.cents ? compareAt : null, unit, stock, perBuyer, multi, allergens: "", out });
  };
  if (used.length === 1) {
    put({ name, variant, cents: used[0].cents, amounts, detail: [...first.aside, trimmed(rest)] });
    return list;
  }
  // more prices than one: "小份 $12 大份 $18" are its options; "3盒 $25" what several come to; "扣肉 $18" the next good
  const detail = [...first.aside];
  let current = { name, variant, cents: used[0].cents, amounts, detail };
  const kept = [current];
  for (let at = 1; at < used.length; at++) {
    const own: Amount[] = [];
    const slash = /^\s*[/|]/.test(rest);
    // "$12-$18": a range
    if (/^\s*[-~–至到]\s*$/.test(rest)) {
      ranged = `$${used[at - 1].cents / 100}–${used[at].cents / 100}`;
      rest = after(at, current.amounts);
      continue;
    }
    // ("x12", "L (9)": how many, said without a word for it)
    let count = "";
    const words = trimmed(unlabelled(clean(rest)).replace(/(?<=^[\s/|,]*)[x×*] ?(\d{1,3})\s*$|\((\d{1,3})\)\s*$/i, (_, times?: string, many?: string) => {
      count = times ?? many!;
      return times ? (CJK.test(text) ? `${times} 个` : `${times} pcs`) : " ";
    }));
    // "Oat +$1"
    const plus = /\p{L}[^+]*\+\s*$/u.test(rest);
    const next: Amount[] = [];
    const saidOf = parted(` ${words}`, own);
    const left = trimmed(saidOf.rest);
    rest = after(at, next);
    if (!left && own.length === 1 && own[0].n !== null && own[0].n > 1 && !isWeight(own[0].as) && current.amounts.every((one) => one.n === null || one.n === 1) && !SIZE.test(words)) {
      // (so many of the same thing for less: said of it)
      current.detail.push(`${own[0].text} $${(used[at].cents / 100).toFixed(2).replace(/\.00$/, "")}`);
      continue;
    }
    if (MORE.test(words) || plus) {
      current.detail.push(`${words} ${plus ? "+" : ""}$${used[at].cents / 100}`);
      continue;
    }
    if (!left || SIZE.test(words) || SIZE.test(left) || slash) {
      const size = SIZE.test(words) || !left ? words : left;
      if (count && !words.startsWith(count)) so(count, next);
      current = { name, variant: size, cents: used[at].cents, amounts: next, detail: [] };
    } else {
      name = left;
      current = { name, variant: "", cents: used[at].cents, amounts: [...own, ...next], detail: [] };
    }
    kept.push(current);
  }
  if (trimmed(rest)) current.detail.push(trimmed(rest));
  for (const one of kept) {
    // options are told apart by what they're called: the first one's own size, or 标准
    const siblings = kept.filter((other) => other.name === one.name);
    if (siblings.length > 1 && !one.variant) one.variant = one.amounts.find((amount) => amount.n !== null)?.text ?? (CJK.test(text) ? "标准" : "Regular");
    put(one);
  }
  return list;
}

// ---------- a whole list ----------

const MARKS = String.raw`[\s=~*#\-–—_|·•★☆◆◇■□●○▶>◀<+]*`;
const HEAD = new RegExp(`^${MARKS}(?:【([^】]{1,16})】|「([^」]{1,16})」|《([^》]{1,16})》|\\[([^\\]]{1,16})\\]|([^:]{1,16}):|(.{1,10}(?:类|系列|专区|区)))${MARKS}$`);
const RULED = /^[=~*#\-–—_]{2,}\s*(.{1,16}?)\s*[=~*#\-–—_]{2,}$/;
const headIn = (text: string): string => {
  const m = HEAD.exec(text) ?? RULED.exec(text);
  const said = m ? trimmed(m.slice(1).find((one) => one !== undefined) ?? "") : "";
  return said && !NOT_GOODS.test(said) && !/\d/.test(said) ? shown(said) : "";
};
const JOINING = /^#?\s*接龙(?!价)|^例[\s:：]|以下接龙|开始接龙/;

/** Rows copied from a spreadsheet: which column is which, by its heading or by what's in it. */
function readTable(lines: readonly string[]): Pasted | null {
  const rows = lines.filter((line) => line.trim()).map((line) => line.split("\t").map((cell) => plain(cell)));
  if (rows.length < 2 || rows.filter((row) => row.length > 1).length < rows.length * 0.7) return null;
  const heads: [keyof PastedGood | "was", RegExp][] = [
    ["was", /原价|市价|reg|was|compare/i],
    ["price", /价|price|cost/i],
    ["section", /分类|类别|类目|categor|section|type/i],
    ["variant", /选项|口味|尺寸|颜色|option|variant|flavou?r|colou?r/i],
    ["pack", /规格|包装|份量|重量|size|pack|weight/i],
    ["unit", /单位|unit/i],
    ["stock", /库存|数量|stock|qty|quantity|inventory/i],
    ["detail", /说明|介绍|描述|备注|note|desc|detail/i],
    ["name", /品名|名称|商品|菜名|产品|货品|名字|name|item|product|dish|title/i],
  ];
  const named = rows[0].map((cell) => heads.find(([, is]) => is.test(cell))?.[0] ?? null);
  const headed = named.includes("price") && !pricesIn(rows[0].join(" "), false).length;
  const cash = (cell: string | undefined): number | null => {
    const m = new RegExp(`^(?:(?:ca|cad|c) ?)?[$¥]? ?(${NUM}) ?(?:[$刀元]|cad)?(?= ?(?:\\/|$))`, "i").exec(cell ?? "");
    const cents = m ? Math.round(Number(m[1].replace(/,/g, "")) * 100) : 0;
    return cents > 0 && cents <= MONEY_MAX ? cents : null;
  };
  const body = headed ? rows.slice(1) : rows;
  const wide = Math.max(...body.map((row) => row.length));
  const at = (what: keyof PastedGood | "was"): number => (headed ? named.indexOf(what) : -1);
  const priceAt = headed ? at("price") : Array.from({ length: wide }, (_, i) => wide - 1 - i).find((i) => body.filter((row) => cash(row[i]) !== null).length >= body.length * 0.6) ?? -1;
  if (priceAt < 0) return null;
  const nameAt = headed && at("name") >= 0 ? at("name") : Array.from({ length: wide }, (_, i) => i).find((i) => i !== priceAt && body.filter((row) => row[i] && !/^[\d.$ ]+$/.test(row[i])).length >= body.length * 0.6) ?? -1;
  if (nameAt < 0) return null;
  const goods: PastedGood[] = [];
  const left: string[] = [];
  for (const row of body) {
    const price = cash(row[priceAt]);
    const name = trimmed(unTagged(unnumbered(row[nameAt] ?? "").text));
    if (price === null || !name) {
      left.push(row.filter(Boolean).join(" "));
      continue;
    }
    const amounts: Amount[] = [];
    const cell = (what: keyof PastedGood | "was") => (at(what) >= 0 ? (row[at(what)] ?? "") : "");
    const rest = parted(name, amounts);
    const per = /\/.*$/.exec(row[priceAt])?.[0] ?? "";
    if (per) amounts.push(...amountsIn(per));
    if (cell("unit")) amounts.push(...amountsIn(`/${cell("unit").replace(/^\//, "")}`));
    const pack = cell("pack");
    if (pack && PHRASE_ALL.test(pack)) amounts.push(...amountsIn(pack));
    const sold = soldBy(amounts);
    const was = cash(cell("was"));
    const stock = /^\d+$/.test(cell("stock")) ? Number(cell("stock")) : null;
    goods.push({
      section: cut(shown(cell("section")), SECTION_MAX),
      name: cut(shown(trimmed(rest.rest) || name), NAME_MAX),
      variant: cut(shown(cell("variant")), VARIANT_MAX),
      pack: sold.pack || (pack && !PHRASE_ALL.test(pack) ? cut(shown(pack), PACK_MAX) : ""),
      detail: cut([...rest.aside, cell("detail")].filter(Boolean).map(shown).join("\n"), DETAIL_MAX),
      price,
      compareAt: was !== null && was > price ? was : null,
      unit: sold.unit,
      stock,
      perBuyer: null,
      multi: null,
      allergens: "",
      out: stock === 0,
    });
  }
  return goods.length ? { goods: goods.slice(0, ITEMS_MAX), title: "", left } : null;
}

/** "规格：50个/袋", "过敏原：小麦、大豆": a line that says what it is. */
const SPEC = /^(?:规格|包装|份量|重量|净重|数量|size|pack(?:age)?|weight)\s*[:=]\s*(.+)$/i;
const ALLERGENS = /^(?:过敏原?|致敏原?|含有?|contains?|allergens?)\s*[:=]\s*(.+)$/i;
/** A heading with no marks of its own ("米", "点心"): short and plain, and not what a list calls itself. */
const SHORT_HEAD = /^(?:[\u3400-\u9fff]{1,6}|[A-Za-z][A-Za-z &'-]{1,24})$/;
const NOT_HEAD = /菜单|菜牌|本周|今日|今天|明日|明天|周[一二三四五六日天]|价目|价格|预告|上新|开团|团购|清单|冷冻|现做|现货|微辣|不辣|menu|list|price|today|week/i;

function pass(lines: readonly string[], loose: boolean): Pasted {
  const rows = lines.map((raw) => {
    const full = plain(raw.slice(0, 400)).replace(/\t/g, " ");
    const { no, text } = unnumbered(full);
    const prices = text ? pricesIn(text, loose) : [];
    const name = prices.length ? trimmed(text.slice(0, prices[0].from)) : "";
    const not = prices.length > 0 && (NOT_GOODS.test(name) || NOT_NAMES.test(name) || MORE.test(name) || (!name && NOT_GOODS.test(text)) || NOT_AFTER.test(text.slice(prices[0].to)));
    // how its line begins: by number, with a dot, with a picture
    const mark = no !== null ? "no" : /^\s*[·•●○▪◆◇■□★☆※\-–—*]/.test(full) ? "dot" : /^\s*(?!\d)\p{Extended_Pictographic}/u.test(raw) ? "picture" : "";
    return { raw: raw.trim(), no, mark, text, entries: prices.length && !not ? entriesOf(text, prices) : [], not };
  });
  const named = rows.filter((row) => row.entries[0]?.name).length;
  const inline = named >= rows.filter((row) => row.entries.length && !row.entries[0].name).length;
  const goods: PastedGood[] = [];
  const left: string[] = [];
  const heads = new Set<string>();
  let section = "";
  let title = "";
  let numbered = false;
  let joining = false;
  let bareHeads = false;
  /** the first heading that has no marks: what the list calls itself, if it's the only one */
  let bare: { text: string; raw: string } | null = null;
  /** the lines above with no price of their own: a good's name and what's said of it, when its price follows */
  let above: { text: string; raw: string; head?: boolean }[] = [];
  /** an empty line, or the start, came just before what's above */
  let apart = true;
  let lastMark = "";
  /** the good just before, while nothing has come between */
  let last: PastedGood | null = null;
  let lastName = "";
  const drop = () => {
    for (const one of above) {
      if (one.head) continue;
      // (the first line of a list, before any good: what it calls itself)
      if (!goods.length && !title) title = cut(one.text, 40);
      else left.push(one.raw);
    }
    above = [];
  };
  const over = () => {
    last = null;
    lastName = "";
  };
  const put = (entry: Entry) => {
    last = { section, ...entry };
    goods.push(last);
  };
  /** A line said of a good: how much one is, what it holds, or a note. */
  const tell = (good: PastedGood, said: string) => {
    const spec = SPEC.exec(said)?.[1] ?? said;
    const allergens = ALLERGENS.exec(said);
    if (allergens) good.allergens = cut(shown(trimmed(allergens[1])), 120);
    else if (!good.pack && PHRASE_ALL.test(spec)) {
      const sold = soldBy(amountsIn(spec));
      good.unit ??= sold.unit;
      good.pack = sold.pack;
    } else good.detail = cut([good.detail, shown(said)].filter(Boolean).join("\n"), DETAIL_MAX);
  };
  for (const [at, row] of rows.entries()) {
    if (!row.text) {
      if (!row.raw) {
        drop();
        over();
        apart = true;
      }
      continue;
    }
    if (JOINING.test(row.text)) {
      // (who's in follows the goods: other people's orders, not the shop's list)
      if (goods.length) break;
      joining = true;
      continue;
    }
    if (row.no === 1 && goods.length && (numbered || joining)) break;
    if (row.entries.length) {
      const [first] = row.entries;
      lastMark = row.mark;
      if (first.name) {
        // "米", then "· 五常大米 $45"; "MAINS" after an empty line: the line above is a heading
        const [only, more] = above;
        if (only && !only.head && !more && (row.mark || apart) && SHORT_HEAD.test(only.text) && !NOT_HEAD.test(only.text)) {
          section = only.text;
          if (!heads.size) bare = only;
          heads.add(section);
          bareHeads = true;
          above = [];
        }
        apart = false;
        drop();
        lastName = first.name;
        for (const entry of row.entries) put(entry);
      } else if (above.length) {
        const [name, ...more] = above;
        lastName = cut(name.text, NAME_MAX);
        if (name.head) {
          // "【巴斯克蛋糕】" with only prices under it is the good's name
          heads.delete(section);
          section = goods.at(-1)?.section ?? "";
        }
        above = [];
        for (const entry of row.entries) put({ ...entry, name: entry.name || lastName });
        for (const one of more) tell(goods[goods.length - row.entries.length], one.text);
      } else if (lastName) {
        const before: PastedGood | undefined = goods.at(-1);
        for (const entry of row.entries) put({ ...entry, name: entry.name || lastName, variant: entry.variant || entry.pack || String(goods.filter((one) => one.name === lastName).length + 1), ...(entry.variant ? {} : { pack: "" }) });
        // (the one before it has a size too, or it couldn't be told from this one)
        if (before && !before.variant) {
          before.variant = before.pack || (CJK.test(before.name) ? "标准" : "Regular");
          before.pack = "";
        }
      } else left.push(row.raw);
      if (row.no !== null) numbered = true;
      continue;
    }
    if (row.not || NOT_GOODS.test(row.text) || REACH.test(row.text) || NO_PRICE.test(row.text)) {
      drop();
      left.push(row.raw);
      over();
      continue;
    }
    const good = last as PastedGood | null;
    if (good && (SPEC.test(row.text) || ALLERGENS.test(row.text))) {
      tell(good, row.text);
      continue;
    }
    const said = trimmed(unTagged(row.text));
    if (!said) continue;
    const follows = rows[at + 1];
    const head = row.no !== null ? "" : headIn(row.text) || (bareHeads && !row.mark && SHORT_HEAD.test(said) && !NOT_HEAD.test(said) && follows?.mark && follows.entries[0]?.name ? said : "");
    if (head) {
      drop();
      section = head;
      heads.add(head);
      above = [{ text: head, raw: row.raw, head: true }];
      over();
      continue;
    }
    if (row.no !== null && inline) {
      drop();
      left.push(row.raw);
      over();
      continue;
    }
    // a line under a good is said of it; one that begins as the goods do is another, with no price
    if (good && inline && row.mark && row.mark === lastMark) {
      left.push(row.raw);
      over();
    } else if (good && inline) tell(good, said);
    else above.push({ text: SPEC.test(said) || ALLERGENS.test(said) ? said : shown(said), raw: row.raw });
  }
  drop();
  // one heading alone is the shop's name or the list's, not a section of it
  const parts = new Set(goods.map((good) => good.section).filter(Boolean));
  if (parts.size < 2 && bare && !title) title = cut((bare as { text: string }).text, 40);
  const once = new Map<string, PastedGood>();
  for (const good of goods) {
    const key = `${good.name}\n${good.variant}`;
    const before = once.get(key);
    once.delete(key);
    once.set(key, { ...good, section: heads.size > 1 && parts.size > 1 ? cut(good.section, SECTION_MAX) : "", pack: good.pack || (before?.pack ?? ""), detail: good.detail || (before?.detail ?? "") });
  }
  return { goods: [...once.values()].slice(0, ITEMS_MAX), title, left: left.filter((line) => /[\p{L}\d]/u.test(line)) };
}

// ---------- words read off a picture ----------

/** A price with nothing else on its line: "$18", "18 刀", "$24/袋". */
const PRICE_ALONE = new RegExp(String.raw`^[^\p{L}\d$¥]*(?:(?:(?:ca|cad|c|us|usd) ?)?[$¥] ?(?:${NUM})|(?:${NUM}) ?(?:\$|刀|加币|加元|加幣|元|圆|cad|dollars?))(?: ?(?:${PER}))? ?起?[^\p{L}\d]*$`, "iu");
const NUMBER_ALONE = new RegExp(`^(?:${NUM})$`);
/** What menus call their parts, where one stands on a line of its own over the first of its goods. */
const PART = new RegExp(
  `^(?:(?:招牌|特色|家常|私房|今日|精选)?(?:热菜|凉菜|冷菜|冷盘|前菜|头盘|开胃菜|主菜|大菜|小菜|小炒|炒菜|素菜|蔬菜|青菜|荤菜|肉类|海鲜|河鲜|鱼类|汤|汤类|汤羹|煲类|砂锅|火锅|烧烤|烤串|卤味|卤菜|烧腊|点心|小吃|早餐|早点|午餐|晚餐|套餐|主食|盖饭|饭类|面食|面类|粉面|粥类|甜品|甜点|糖水|蛋糕|面包|饼干|西点|烘焙|咖啡|茶|奶茶|果茶|饮料|饮品|酒水|果汁|冰品|水果|零食|酱料|冷冻|半成品|其他|其它)|招牌|招牌菜|特色菜|家常菜|推荐` +
    `|(?:house |chef'?s )?(?:appetizers?|starters?|small plates|mains?|main dishes|entr[eé]es?|soups?|salads?|noodles?|rice(?: dishes)?|congee|dim sum|hot pot|bbq|seafood|meats?|poultry|vegetables?|vegetarian|sides?|side dishes|desserts?|sweets|cakes|breads?|pastries|cookies|drinks?|beverages?|coffee|teas?|bubble tea|milk tea|juices?|smoothies|specials?|combos?|sets|set meals|breakfast|lunch|dinner|sandwiches|burgers|others?|extras?))$`,
  "i",
);
/** What a menu is called, or whose it is: "周末菜单", "阿珍私房菜", "Granny's Kitchen". */
const TITLE = /菜单|菜單|菜牌|餐单|餐單|价目|價目|价格表|价单|私房菜?$|厨房|廚房|小厨|餐厅|餐廳|饭店|飯店|酒楼|酒樓|食堂|工作室|(?:坊|铺|鋪|店|屋|馆|館|家|记|記|居|阁|园|堂)$|\bmenus?\b|price ?list|\b(?:kitchen|bakery|caf[eé]|restaurant|bistro|eatery|deli|studio|farms?)\b/i;
interface Seen {
  raw: string;
  text: string;
}
/**
 * A menu that's a picture, once the phone has taken the words off it (WeChat's 提取文字, the iPhone's own): prices are on
 * lines of their own, under each name, over it, or all of them after all the names, as its columns were read. Here they're
 * put together again, a good a line, as somebody would have typed it. What doesn't come out even is left out (`lost`), not
 * guessed at: a wrong price is worse than none. Null: it isn't one of these.
 */
function fromPicture(lines: readonly string[]): { lines: string[]; lost: string[]; uneven?: Pasted["uneven"] } | null {
  const rows = lines.map((raw): Seen => ({ raw: raw.trim(), text: plain(raw.slice(0, 400)) }));
  const priced = rows.some(({ text }) => pricesIn(text, false).length > 0);
  const numbers = rows.flatMap(({ text }) => (NUMBER_ALONE.test(text) ? [Number(text.replace(/,/g, ""))] : []));
  // ("1", "2", "3" down the side count the goods: they're no prices)
  const counted = numbers.length > 1 && numbers.every((n, at) => at === 0 || n === numbers[at - 1] + 1);
  const bare = !priced && !counted && numbers.length > 1 && numbers.length * 4 >= rows.filter(({ text }) => text).length;
  const kindOf = ({ raw, text }: Seen): "price" | "words" | "count" | "other" | "none" =>
    !raw ? "none"
    : !text ? "count"
    : PRICE_ALONE.test(text) || (bare && NUMBER_ALONE.test(text)) ? "price"
    : NUMBER_ALONE.test(text) ? "count"
    : pricesIn(text, false).length || NOT_GOODS.test(text) || REACH.test(text) || NO_PRICE.test(text) || JOINING.test(text) ? "other"
    : "words";
  const seen = rows.map((row) => ({ row, kind: kindOf(row) }));
  const order = seen.filter(({ kind }) => kind === "price" || kind === "words").map(({ kind }) => kind);
  const prices = order.filter((kind) => kind === "price").length;
  const whole = seen.filter(({ row, kind }) => kind === "other" && pricesIn(row.text, false).length > 0).length;
  if (prices < 2 || whole >= prices) return null;

  // the names and the prices that go together, as they come: names then prices, or, where it begins with one, a price then its name
  const led = order[0] === "price" && order.at(-1) === "words";
  type Block = { names: Seen[]; costs: Seen[] } | { as: Seen };
  const blocks: Block[] = [];
  let names: Seen[] = [];
  let costs: Seen[] = [];
  const settle = () => {
    if (names.length || costs.length) blocks.push({ names, costs });
    [names, costs] = [[], []];
  };
  let gap = false;
  for (const { row, kind } of seen) {
    if (kind === "count") continue;
    if (kind === "none") {
      gap = true;
      continue;
    }
    if (kind === "other") {
      settle();
      blocks.push({ as: row });
    } else if (kind === "price") {
      if (led && names.length) settle();
      costs.push(row);
    } else {
      // (words, an empty line, words: what stands first is a heading or a note, not half of a name)
      if ((!led && costs.length) || (gap && names.length && !costs.length)) settle();
      names.push(row);
    }
    gap = false;
  }
  settle();

  const singles = blocks.flatMap((one) => ("names" in one && one.costs.length === 1 && one.names.length ? [one.names.length] : []));
  /** How many lines a good has over its price, most of the time. */
  const usual = [1, 2, 3].reduce((best, n) => (singles.filter((one) => one === n).length > singles.filter((one) => one === best).length ? n : best), 1);
  const heading = ({ text }: Seen): string => {
    const said = trimmed(text);
    return PART.test(said) ? said : headIn(text);
  };
  const out: string[] = [];
  const lost: string[] = [];
  let uneven: Pasted["uneven"];
  const cost = ({ text }: Seen): string => (NUMBER_ALONE.test(text) ? `$${text}` : text);
  const good = ([name, ...more]: readonly Seen[], price: Seen) => out.push(`${name.raw} ${cost(price)}`, ...more.map((one) => one.raw));
  /** What the list calls itself, over the first of its goods: a line of its own. */
  const titled = (list: readonly Seen[], n = 1): Seen[] => {
    out.push(...list.slice(0, n).map((one) => one.raw), "");
    return list.slice(n);
  };
  let first = true;
  for (const block of blocks) {
    if ("as" in block) {
      out.push(block.as.raw);
      continue;
    }
    const { names: said, costs: asked } = block;
    if (!asked.length) out.push(...said.map((one) => one.raw), "");
    else if (!said.length) lost.push(...asked.map((one) => one.raw));
    else if (asked.length === 1) {
      let rest = said;
      if (first && rest.length > 1 && !heading(rest[0])) {
        // (it stands over a heading, reads as one, or is the one line more than the other goods have)
        const part = rest.slice(0, -1).findIndex((one) => heading(one));
        if (part > 0) rest = titled(rest, part);
        else if (TITLE.test(rest[0].text) || (rest.length === usual + 1 && singles.length > 2)) rest = titled(rest);
      }
      while (rest.length > 1 && heading(rest[0])) {
        out.push(`【${heading(rest[0])}】`);
        rest = rest.slice(1);
      }
      good(rest, asked[0]);
    } else if (said.length === 1) out.push(said[0].raw, ...asked.map(cost));
    else {
      // columns: as many names as prices, once the headings and the list's own name are out of them; or two lines to each, one in another language
      const pairs = (list: readonly Seen[]): Seen[][] | null => {
        if (list.length === asked.length) return list.map((one) => [one]);
        const two = Array.from({ length: list.length / 2 }, (_, at) => [list[at * 2], list[at * 2 + 1]]);
        return list.length === asked.length * 2 && two.every(([a, b]) => CJK.test(a.text) && !CJK.test(b.text)) ? two : null;
      };
      const goods = said.filter((one) => !heading(one));
      const whole = pairs(said) ?? pairs(goods);
      // (one name more than there are prices: only where the first of them is plainly no good. A price that went missing would put every other on the wrong one)
      const under = !whole && first && goods.length && TITLE.test(goods[0].text) ? pairs(goods.slice(1)) : null;
      const found = whole ?? under;
      if (!found) {
        lost.push(...said.map((one) => one.raw), ...asked.map((one) => one.raw));
        uneven ??= { names: goods.length, prices: asked.length };
      } else {
        if (under) titled(goods);
        for (const one of said) {
          const at = found.findIndex(([name]) => name === one);
          if (at >= 0) good(found[at], asked[at]);
          else if (heading(one) && !found.some((pair) => pair.includes(one))) out.push(`【${heading(one)}】`);
        }
      }
    }
    first = false;
  }
  return { lines: out, lost, uneven };
}

/** Read a pasted list into goods. */
export function readList(text: string): Pasted {
  let lines = text.slice(0, PASTE_MAX).split(/\r?\n|\u2028|\u2029/);
  const table = lines.some((line) => line.includes("\t")) ? readTable(lines) : null;
  if (table) return table;
  // copied with an empty line after every line: they say nothing
  const full = lines.filter((line) => line.trim()).length;
  const alone = lines.filter((line, at) => line.trim() && !lines[at + 1]?.trim()).length;
  if (full > 3 && alone >= full * 0.9) lines = lines.filter((line) => line.trim());
  const picture = fromPicture(lines);
  if (picture) {
    const put = pass(picture.lines, false);
    return { ...put, left: [...put.left, ...picture.lost], ...(picture.uneven && { uneven: picture.uneven }) };
  }
  const read = pass(lines, false);
  if (read.goods.length * 2 >= full) return read;
  // no money sign on most of them: the number a line ends with is its price, where that's how the list goes
  const bare = pass(lines, true);
  return !read.goods.length || (bare.goods.length >= read.goods.length + 2 && bare.goods.length * 2 >= full) ? bare : read;
}

/** What a list calls the shop it's from ("【阿婆私房菜】本周六自提"), or itself; "" for neither. */
export function listName(text: string): string {
  for (const raw of text.slice(0, PASTE_MAX).split(/\r?\n/).slice(0, 4)) {
    const line = plain(raw);
    const m = /【([^】]{2,16})】|「([^」]{2,16})」/.exec(line);
    const said = m && trimmed(unTagged(`【${m[1] ?? m[2]}】`));
    if (said && !NOT_GOODS.test(said) && !pricesIn(line, false).length) return shown(said);
  }
  return cut(readList(text).title, 20);
}

/** A good read from a list, as one the shop's page is saved with: what the list doesn't say is as this kind of shop usually sells. */
export function asItem(good: PastedGood, kind: ShopKind) {
  const unit: Unit = good.unit ?? (kind === "kitchen" || kind === "leader" ? "portion" : "each");
  const step = weighed(unit) ? WEIGHED_STEPS[unit][0] : MILLI;
  const units = (n: number | null, max: number): number | null => (n === null || n * MILLI > max || weighed(unit) ? null : n * MILLI);
  const perBuyer = good.perBuyer ? units(good.perBuyer, QTY_MAX) : null;
  return {
    section: good.section,
    name: good.name,
    variant: good.variant,
    pack: good.pack,
    detail: good.detail,
    photo: null as string | null,
    price: good.price,
    compareAt: good.compareAt,
    unit,
    step,
    least: step,
    stock: good.out ? 0 : units(good.stock, STOCK_MAX),
    perBuyer,
    case: null,
    multi: weighed(unit) ? null : good.multi,
    allergens: good.allergens,
  };
}
