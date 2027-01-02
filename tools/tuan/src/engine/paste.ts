// 一键搬家 (T120): a merchant's goods as they already stand somewhere else, read into goods: the list in a WeChat group
// (a 接龙), a menu, rows copied from a spreadsheet. What each is called, its price and its price before, how it's sold, how
// much there is, its options, its section. Only rules, on the merchant's own phone, and nothing is sent anywhere: every
// one of them is looked over before it goes into the shop (src/client/ui/PasteSheet.tsx), and a line that can't be made
// out is shown as left out, not guessed at.
import { MILLI, QTY_MAX } from "./money";
import type { Multi } from "./multi";
import { numberOf } from "./numbers";
import { ITEMS_MAX, MONEY_MAX, STOCK_MAX, VARIANT_MAX, WEIGHED_STEPS } from "./offer";
import { saysCloses, saysTerms } from "./terms";
import { weighed, type ShopKind, type Unit } from "./types";

/** The most of a paste that's read. */
export const PASTE_MAX = 20_000;
/** …and of a table's rows, which say the same in more columns. */
export const TABLE_MAX = 80_000;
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
  /** its picture in the file it was read from, by number from 1 (src/engine/table-pictures.ts) */
  picture?: number;
}
export interface Pasted {
  goods: PastedGood[];
  /** what the list calls itself, or "" */
  title: string;
  /** the lines that say something and became nothing: how to pay, where to pick up, what couldn't be made out */
  left: string[];
  /** A column of names beside a column of prices, and not as many of one as of the other: none of them was read. */
  uneven?: { names: number; prices: number };
  /** A table's columns that weren't taken, by their headings: what things cost the shop itself. */
  unused?: string[];
  /** a table whose columns say what they are: as sure as it gets */
  headed?: true;
}

// ---------- a line made plain ----------

const CJK = /[\u3400-\u9fff]/;
/** ①, ❷, ➌ and ⓵ as "1. ". */
const circled = (ch: string): string => {
  const at = ch.codePointAt(0)!;
  return `${at <= 0x2473 ? at - 0x245f : at <= 0x24fe ? at - 0x24f4 : ((at - 0x2776) % 10) + 1}. `;
};
/** WeChat's own pictures, which it copies as words ("[礼物]牛轧糖 $12"), and 小红书's ("[派对R]"): not where that's all a line says. */
const AS_WORDS = /\[(?:微笑|撇嘴|色|发呆|得意|流泪|害羞|闭嘴|睡|大哭|尴尬|发怒|调皮|呲牙|惊讶|难过|囧|抓狂|吐|偷笑|愉快|白眼|傲慢|困|惊恐|憨笑|悠闲|疑问|嘘|晕|衰|再见|擦汗|抠鼻|鼓掌|坏笑|亲亲|可怜|笑脸|脸红|破涕为笑|嘿哈|捂脸|奸笑|机智|皱眉|耶|吃瓜|加油|汗|天啊|社会社会|旺柴|好的|哇|翻白眼|666|让我看看|嘴唇|爱心|心碎|拥抱|强|弱|握手|胜利|抱拳|勾引|拳头|OK|合十|啤酒|咖啡|蛋糕|玫瑰|凋谢|月亮|太阳|庆祝|礼物|红包|發|福|烟花|爆竹|跳跳|转圈|Smile|Drool|Shy|Grin|Chuckle|Joyful|Clap|Heart|Hug|ThumbsUp|Shake|Victory|Salute|Worship|Beer|Coffee|Cake|Rose|Moon|Sun|Party|Gift|Packet|Rich|Blessing|Fireworks|Firecracker|Yeah!|Smart|[\u3400-\u9fff]{1,5}[RH]|doge)\]/g;
/** Full-width characters as plain ones, numbers in circles and keys as "1. ", pictures out. */
function plain(raw: string): string {
  const bare = raw.includes("[") ? raw.replace(AS_WORDS, " ") : raw;
  return (/[\p{L}\d]/u.test(bare) ? bare : raw)
    .replace(/[\u2460-\u2473\u24f5-\u24fe\u2776-\u2793]/g, circled)
    .replace(/(?:\d\ufe0f?\u20e3)+/g, (keys) => `${keys.replace(/\D/g, "")}. `)
    .replace(/\u{1f51f}/gu, "10. ")
    // ("250ml 10，500ml 18": no comma of a thousand's)
    .replace(/，/g, ", ")
    .replace(/(\d)\s*½/g, "$1.5")
    .replace(/½/g, "0.5")
    .replace(/¼/g, "0.25")
    .replace(/[\u27a1\u2794\u279c\u27a4\u21d2]\ufe0f?/g, "→")
    .normalize("NFKC")
    .replace(/[\u00ad\u034f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufe0e\ufe0f\ufeff]/g, "")
    .replace(/[\u{1f4b0}\u{1f4b2}\u{1f4b5}]\ufe0f? ?(?=\d)|(?<=\d) ?[\u{1f4b0}\u{1f4b2}\u{1f4b5}]/gu, "$")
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
  const m = /^\s*(?:no\.?\s*)?(?:\(\s*(\d{1,2})\s*\)|(\d{1,2})\s*(?:[.)\]:](?!\d)|、)|#\s?(\d{1,2})[.:)]?\s+(?=\p{L})|[A-Za-z][.)](?=\s))\s*/iu.exec(text);
  return m ? { no: m[1] || m[2] || m[3] ? Number(m[1] ?? m[2] ?? m[3]) : null, text: text.slice(m[0].length) } : { no: null, text };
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

const WORD = String.raw`公斤|千克|盎司|毫升|人份|磅|斤|克|盒|箱|袋|包|份|例|客|个|個|只|隻|条|條|块|塊|件|瓶|罐|杯|碗|束|套|张|張|双|雙|对|對|串|根|颗|顆|粒|枚|朵|片|桶|锅|鍋|盘|盤|打|支|枝|板|篮|籃|筐|把|扎|捆|棵|卷|尾|壶|壺|坛|罈|(?:kgs?|kilos?|lbs?|pounds?|oz|ounces?|grams?|g|ml|l|each|ea|pcs?|pieces?|boxe?s?|cartons?|cases?|bags?|packs?|pkgs?|pkts?|packets?|portions?|servings?|orders?|plates?|bottles?|jars?|cups?|bowls?|loaf|loaves|buns?|rolls?|slices?|trays?|cans?|bunch|bunches|sets?|skewers?|dozens?|doz|dz|ct|count)(?![a-z])`;
const COUNT = String.raw`(?:(?:约|大约|大概|about |approx\.? ?|~) ?)?(?:\d+(?:\.\d+)?(?: ?[-~–] ?\d+(?:\.\d+)?)?|[一二两兩三四五六七八九十半]{1,3}|(?<![a-z])(?:an?|one|two|three|four|six|half an?)(?= ))`;
/** "50个", "一袋", "约1磅", "6 pcs". */
const AMOUNT = String.raw`${COUNT} ?(?:${WORD})(?: ?装)?`;
/** "/袋", "每份", "per lb", "/100g", "each". */
const PER = String.raw`(?:\/ ?|每 ?|(?<![a-z])(?:per |an? ))(?:${COUNT} ?(?:${WORD})(?: ?(?:盒|袋|瓶|罐|包|箱|桶|(?:box|bag|pack|jar|bottle|can|tub|tray|carton|case|bunch)(?![a-z])))?|(?:${WORD}))|(?<![a-z])(?:each|ea)(?![a-z])\.?`;
/** "box of 6". */
const OF = String.raw`(?<![a-z])(?:boxe?s?|bags?|packs?|sets?|trays?|bunch|dozen|cartons?) of (?:\d+|six|twelve|four)`;
const ONE = String.raw`(?:${OF}|${AMOUNT}|${PER}|(?<![a-z])dozen(?![a-z]))`;
const PHRASE = String.raw`${ONE}(?: ?(?:x|×|\*)? ?(?:${AMOUNT}|${PER}))?`;
const PHRASE_ALL = new RegExp(`^\\s*(?:${PHRASE}|(?:${WORD}) ?装)\\s*$`, "i");
const PHRASE_LAST = new RegExp(`(?:(?<![\\d.])|(?<=[\\s(]))(?:${PHRASE})\\s*$`, "i");
const PHRASE_FIRST = new RegExp(`^\\s*(?:${PHRASE}|(?:${WORD})(?![\\u3400-\\u9fffa-z]))`, "i");
/** …before another price: "9刀/盒 3盒25刀" says two things. */
const ONE_FIRST = new RegExp(`^\\s*(?:${ONE}|(?:${WORD})(?![\\u3400-\\u9fffa-z]))`, "i");
const PACKED_LAST = new RegExp(`(?:^|[\\s(])((?:盒|袋|箱|包|瓶|罐|桶) ?装)\\s*$`);
/** All there is between one price and the next: a letter for its size, or so many. */
const LETTER = /^\s*[/|,]?\s*(?:xs|s|m|l|xl|xxl|sm|med|lg|reg)\s*(?:\(\d{1,3}\)\s*)?[:=]?\s*$/i;
const AMOUNT_ALONE = new RegExp(`^\\s*[/|,]?\\s*(?:${AMOUNT}(?: ?(?:瓶|罐|盒|袋|包|桶|箱|杯|(?:jar|bag|bottle|box|tub|tray|can|cup|bowl|case|pack|loaf)(?![a-z])))?|[x×*] ?\\d{1,3})\\s*[:=]?\\s*$`, "i");
/** "Kimchi 1L jar", where "2L jar" comes next: its own size. */
const HELD_LAST = /(?:^|[\s,(])(\d+(?:\.\d+)? ?(?:ml|l|g|kg|oz|lbs?|磅|斤|克|毫升) ?(?:瓶|罐|盒|袋|包|桶|箱|杯|jar|bag|bottle|box|tub|tray|can|cup|bowl|case|pack|loaf))\)?\s*$/i;
const BITS = new RegExp(`\\s*(${OF})|(\\/ ?|每 ?|per |)(${COUNT})? ?(${WORD})( ?装)?`, "gi");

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
    return [{ per: !!per.trim() || /^(?:each|ea)$/i.test(word), n: count ? (n ?? Number.NaN) : null, text: `${about}${bare === "半" ? "半" : many ? `${many} ` : ""}${word.toLowerCase().replace(/^l$/, "L")}`.trim(), word: word.toLowerCase(), as }];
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
/** "每份16刀", "一磅$7.99", with the price first, as the rest of this reads it: "16刀/份". */
const PER_FIRST = new RegExp(String.raw`(?<![第\d份袋盒包个只]|买|送)(?:每|一) ?(${WORD}) ?((?:(?:ca|cad|c)? ?\$ ?(?:${NUM}))|(?:${NUM}) ?(?:刀|加币|加元|元|块|\$))(?!\d)(?! ?[/一]| ?每 ?(?:${WORD})| ?(?:${WORD}))`, "gi");
/** "$4.99一磅": by the pound, as "$4.99/磅" is. */
const BY_WEIGHT = new RegExp(String.raw`(\$ ?(?:${NUM})|(?<![\d.])(?:${NUM}) ?(?:刀|元|块钱?)) ?(?:一|每) ?(磅|公斤|千克|斤|lb|kg)(?![\u3400-\u9fffa-z])`, "gi");
const WAS = String.raw`原价|原價|平时价?|平時價?|平常|市场价|市价|门市价|超市价?|定价|零售价?|reg(?:ular)?\.?(?: price)?|was|before|orig(?:inal)?\.?(?: price)?`;
const NOW = String.raw`现价|現價|现在|特价|特價|特惠|团购价?|團購價?|团价|團價|优惠价?|優惠價?|折后价?|活动价|拼团价?|接龙价?|会员价|群价|群友价|到手价?|早鸟价?|now|early ?bird(?: price)?|on sale|sale(?: price)?|special|deal|only|仅售|仅需|只要|只需`;
const WAS_OR_NOW = new RegExp(`(?:${WAS}|${NOW})`, "i");
const PRICE = String.raw`价格|價格|价钱|价錢|售价|售價|单价|單價|每份价|价|價|price|cost`;
const CASH = new RegExp(String.raw`(?:(?<![a-z])(?:ca|cad|c|us|usd) ?)?\$ ?(${NUM})(?!\d)|¥ ?(${NUM})(?!\d)|(?<![\d.])(${NUM}) ?(?:\$(?!\d)|刀|蚊|加币|加元|加幣|元|圆|圓|cad(?![a-z])|dollars?(?![a-z])|bucks?(?![a-z]))|(?:${WAS}|${NOW}|${PRICE})\s*[:=]?\s*(${NUM})(?![\d.]*\s*(?:折|%|个|份|只|盒|袋|包|磅|斤|(?!(?:each|per|for|cad|dollars?|bucks?|and|or)(?![a-z]))[a-z]{2,}))(?: ?(?:\$(?!\d)|刀|蚊|加币|加元|加幣|元|圆|圓|块钱?|cad(?![a-z])|dollars?(?![a-z])|bucks?(?![a-z])))?|(?<![a-z])(?:cad|usd) ?(${NUM})(?!\d)`, "gi");
/** "22块", "22块钱": money only where nothing else in the line is, and it isn't so many pieces of something. */
const KUAI = new RegExp(String.raw`(?<![\d.])(${NUM}) ?(?:块钱|块(?=\s*(?:$|[\/一每,，、;；|)（(])|\s+(?:(?:[\u3400-\u9fff]{1,6}|\d{1,3} ?(?:寸|吋|${WORD})) ?\d+(?:\.\d+)? ?块|[\u3400-\u9fff]{1,6} ?\+ ?\d)))|(?<=^[^\d]*)(${NUM}) ?块(?=\s[^\d]*$)`, "g");
/** No money sign in the whole list: the number a line ends with. */
const LOOSE = new RegExp(String.raw`(?<=[\u3400-\u9fffa-z)"'\s.:=\-–—_])(?<!\d\s*[-:/.]\s*)(${NUM})(?= ?(?:\/ ?(?:${WORD}))? ?$)`, "gi");

/** "Menu for Saturday, Jan 3", "week 2"; "Night market, stall 12" */
const NO_SUM = /(?<![a-z])(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.? ?\d{1,2}(?:st|nd|rd|th)?(?![\d.a-z])|(?<![a-z])(?:week|day|vol\.?|no\.|unit|suite|apt\.?|level|floor|room|exit|gate|door|table|route|hwy|highway|bus|stall|booth|buzzer) ?#?\d{1,4}(?![\d.])|(?:摊位|档口|铺位|门牌|房间|单元|楼层) ?[:#]? ?\d/i;
/** What's said behind a price: "（冷冻）", "需提前一天订", "NEW", "- frozen". */
const BEHIND = /\s*(?:\([^()]*\)|[-*•~]\s*[a-z][a-z ]{1,20}|(?:需|要|须)[\u3400-\u9fff]{1,10}|推荐|新品|热卖|冷冻|现做|\b(?:new|hot|frozen|vegan|popular|fresh|gluten[- ]free|must try))\s*$/i;
/** All that may be said there: made the first time it's asked. */
let behinds: RegExp[] | undefined;
const ENDS_IN_ONE = new RegExp(String.raw`\d ?块?(?: ?\/ ?(?:${WORD}))?$`, "i");
/** Where the words behind a line's price begin, or its end. */
function behind(text: string): number {
  let rest = text.trimEnd();
  for (let n = 0; n < 4; n++) {
    const said = (behinds ??= [BEHIND, ...DEALS.map(([is]) => new RegExp(`\\s*(?:${is.source})\\s*$`, is.flags)), new RegExp(`\\s*(?:${EACH_AT_MOST.source}|${ONLY_SO_MANY.source}|${OUT.source})\\s*$`, "i")]).reduce<RegExpExecArray | null>((found, is) => found ?? is.exec(rest), null);
    if (!said || !said.index) break;
    rest = rest.slice(0, said.index);
  }
  return ENDS_IN_ONE.test(rest) ? rest.length : text.length;
}

/** …and where there are sizes, the number after each: "6寸 45 8寸 65", "中杯5 大杯6.5". */
const BY_SIZE = new RegExp(
  String.raw`(?:(?:特大|超大|加大|迷你|[大中小])(?:号|份|杯|盒|碗|只|桶|瓶)?|(?<![\p{L}\d.])(?:\d+(?:\.\d+)? ?(?:寸|吋|"|''|-?inch(?:es)?|cm|${WORD})|xs|s|m|l|xl|small|medium|large|regular|half|full|whole))\s*[:=]?\s*(${NUM})(?![\d.]| ?(?:寸|吋|"|(?!l\s*[:=]?\s*\d)(?:${WORD})))`,
  "giu",
);
/** …or kinds: "奶茶：原味 5 芋泥 6 抹茶 6.5", "Tamales: pork 3, cheese 3.5". */
const NOT_KIND = String.raw`(?:(?:${WORD})(?![\u3400-\u9fff])|[样种款位人天点号层寸月日年周]|约|第|共|满|送|买|限|剩)`;
const KIND_RUN = new RegExp(String.raw`^(?:[^\d:]{2,24}?(?:[:|…=~→]|\s[-–—]{1,3}\s|—{1,3}|(?<=[\u3400-\u9fff])\s|,)\s*)?(?:(?:(?!${NOT_KIND})[\u3400-\u9fff]{1,6} ?(?:${NUM})(?:[\s,、/;；|]+|$)){2,}|(?:[a-z][a-z' -]{1,20} (?:${NUM})(?:\s*[,/;|]\s*|$)){2,})$|^[^\d:]{2,24}?(?:[:|…=~→]|\s[-–—]{1,3}\s|—{1,3})\s*(?:[a-z][a-z'-]* (?:${NUM})(?:\s+|$)){2,}$`, "i");
const KIND_EACH = new RegExp(String.raw`(?<=[\u3400-\u9fffa-z] ?)(${NUM})(?=[\s,、/;；|]|$)`, "gi");
/** "22/袋，50个": so much for one, and more said after it. */
const EACH_LOOSE = new RegExp(String.raw`(?<=[\u3400-\u9fffa-z)"'\s:=\-–—_])(?<![\d./])(${NUM})(?= ?\/ ?(?:${WORD})(?: ?[,，(、;]|\s))`, "gi");
/** Where the rest of the list has money signs: a number that can only be money, at the end of its line. */
const CENTS = /(?<=[\p{L})"'\s.:=\-–—_])(?<![\d.])(\d{1,3}\.\d{2})\s*$/giu;

interface Said {
  cents: number;
  from: number;
  to: number;
}
/** `loose`: a number with no money sign may be one ("cents": where it says cents). */
function pricesIn(text: string, loose: boolean | "cents"): Said[] {
  const found = (re: RegExp, alone = false) =>
    [...text.matchAll(re)].flatMap((m): Said[] => {
      const number = m.slice(1).find((one) => one !== undefined)!;
      const cents = Math.round(Number(number.replace(/,/g, "")) * 100);
      // (a label before a bare number stays in the text: it says which price it is)
      const from = alone ? m.index + m[0].lastIndexOf(number) : m.index + (m[0].length - m[0].trimStart().length) + (/^[\u3400-\u9fffa-z]/i.test(m[0].trimStart()) && m[4] !== undefined ? m[0].trimStart().lastIndexOf(number) : 0);
      return cents > 0 && cents <= MONEY_MAX ? [{ cents, from, to: m.index + m[0].length }] : [];
    });
  const cash = found(CASH);
  if (cash.length) return cash;
  const kuai = found(KUAI);
  if (kuai.length) return kuai;
  // ("15块 需提前一天订")
  const upTo = behind(text);
  if (upTo < text.length && !/\d{3}[- .]?\d{3,4}[- .]?\d{4}/.test(text) && (loose === true || /\d ?块(?: ?\/ ?\S+)?$/.test(text.slice(0, upTo)))) {
    const some = pricesIn(text.slice(0, upTo), loose);
    if (some.length) return some;
  }
  if (!loose) return kuai;
  const sized = loose ? found(BY_SIZE, true) : [];
  if (sized.length > 1 && !text.slice(sized[sized.length - 1].to).trim()) return sized;
  if (loose === true && KIND_RUN.test(text.replace(/^[\s\-–—•·*]+/, "")) && !NOT_GOODS.test(text)) return found(KIND_EACH, true);
  // (a phone number, a date, a time or an address isn't a price)
  return NO_SUM.test(text) || /\d{3}[- .]?\d{3,4}[- .]?\d{4}|\d{1,2}[:/]\d{1,2}|\d月|\d日|@|\b20\d\d\b/.test(text) ? [] : found(loose === true ? LOOSE : CENTS).slice(-1).concat(loose === true && !found(LOOSE).length ? found(EACH_LOOSE).slice(0, 1) : []);
}

/** Two of it or more: "2", "三", "two", "half a dozen". */
const MANY = String.raw`(?:(?<![\d.])(?:[2-9]|\d{2,3})(?![\d.])|[二两兩三四五六七八九十]{1,3}|(?<![a-z])(?:two|three|four|five|six|eight|ten|twelve|(?:half (?:a )?)?dozen)(?![a-z]))`;
const SIGNED = /[$刀块元币]|dollar|buck/i;
/** So many for so much: "三盒25刀", "(2 for $16)", "10 dozen for $55", "5磅以上 11.99", "任选3盒$21"; "$20 for two", "$38/10个"; "10只以上9折", "买5磅送1磅". */
const SO_MANY = new RegExp(
  String.raw`[\s,;、|\-–—]*(?<open>\(\s*)?(?<lead>(?:(?:或者?|也可以|任[选選意挑搭](?:搭配)?|[买買]|(?<![a-z])(?:or|and|any|over|buy|only|just)(?![a-z])) ?)+)?(?:` +
    String.raw`(?<n>${MANY}) ?(?<of>${WORD})?(?<in> ?[一每\/]? ?(?:袋|盒|包|箱|桶|瓶|罐|(?:bag|box|case|pack|jar|tub)(?![a-z])))? ?(?<up>装|或?以上|起|\+|or more|and up)? ?(?<join>for|=|:|@|\/|只要|仅[需售]?|才|算|一?共)? ?(?:only |just )?(?<sum>\$? ?(?<![\d.])(?:${NUM})(?![\d.]) ?(?:刀|块钱?|元|加币|加元|\$|dollars?(?![a-z])|bucks?(?![a-z]))?)(?<per> ?(?:\/|每|一|per ) ?(?:${WORD})| ?(?:each|ea)(?![a-z]))?(?! ?(?:${WORD}|[寸吋点號号月日人层%折]|inch))` +
    String.raw`|(?<first>\$ ?(?:${NUM})|(?:${NUM}) ?(?:刀|块|元)) ?(?:for|\/) ?(?<many>${MANY}) ?(?<what>${WORD})?(?![\p{L}\d])` +
    String.raw`|(?<less>${MANY} ?(?:${WORD})? ?(?:或?以上|起|or more) ?\d(?:\.\d)? ?折|[买買] ?(?:\d+|[一二两兩三四五六七八九十]) ?(?:${WORD})? ?送 ?(?:\d+|[一二两兩三四五六七八九十半]) ?(?:${WORD})?)` +
    String.raw`)\s*\)?(?=\s*(?:$|[,;、|)(])|\s)`,
  "giu",
);
const HOW_SOLD = new RegExp(`${ONE}|${WORD}|\\([^()]*\\)|装`, "gi");
/** "3.99/磅" at a line's end: a price, where only the other one has its sign. */
const EACH_LAST = new RegExp(String.raw`(?<![\d./$])(${NUM})(?= ?\/ ?(?:${WORD})\s*$)`, "i");
/**
 * What several of a good come to, said beside what one does ("鸡蛋 6/盒 10盒55", "Loaf $9 (2 for $16)"): taken out of its
 * line before the prices are looked for, or it's read as another good, or as what one costs. Only where it's sure: behind the
 * line's one price with no name between them, more than one costs and no more than so many times it (or less each, "5磅以上
 * 11.99"), and not where the first is so many of the same as well ("6个$12 12个$22" are two sizes). null: it isn't that.
 */
function besides(text: string, loose: boolean): { main: string; prices: Said[]; notes: string[] } | null {
  if (!/\d\D+\d/.test(text) || DEALS.some(([is]) => is.test(text))) return null;
  const all = [...text.matchAll(SO_MANY)];
  for (const skip of [0, 1]) {
    // (the line's first price is what one costs, however it's said: "20pc $12, only $20 for two")
    const found = all.slice(skip);
    if (!found.length) return null;
    const main = found.reduce((rest, m) => rest.slice(0, m.index) + " ".repeat(m[0].length) + rest.slice(m.index + m[0].length), text).trimEnd();
    const prices = pricesIn(main, loose);
    const each = prices.length ? null : EACH_LAST.exec(main);
    if (each) prices.push({ cents: Math.round(Number(each[1].replace(/,/g, "")) * 100), from: each.index, to: each.index + each[1].length });
    if (!prices.length) continue;
    const [{ cents: one, to }] = prices;
    const sold = amountsIn(`${main.slice(0, prices[0].from)} ${main.slice(to)}`.replace(/\([^()]*起[^()]*\)/g, " "));
    const held = skip ? all[0].groups! : {};
    const notes = found.map((m): string => {
      const { open, n, of, in: inside = "", up = "", join, sum = "", per = "", first, many, what, less } = m.groups!;
      const lead = (m.groups!.lead ?? "").replace(/^(?:(?:or|and|或者?|也可以) ?)+/i, "");
      const between = main.slice(to, m.index);
      if (prices.length > 1 || m.index < to || /[\p{L}\d]/u.test(between.replace(HOW_SOLD, " "))) return "";
      if (less) return shown(trimmed(less));
      const said = (n ?? many).toLowerCase();
      const count = /dozen$/.test(said) ? (said === "dozen" ? 12 : 6) : (numberOf(said) ?? 0);
      const word = (of ?? what ?? "").toLowerCase();
      const as = word ? soldAs(word) : null;
      const total = Math.round(Number((sum || first).replace(/[^\d.]/g, "")) * 100);
      const alike = (one: Amount) => one.word === word || (one.as !== "each" && one.as === as);
      if (as && (isWeight(as) || as === "size") ? !sold.some((one) => one.per && alike(one)) : sold.some((one) => one.n !== null && one.n !== 1 && alike(one))) return "";
      if (!word && held.n && !held.of && count > (numberOf(held.n) ?? 0)) return "";
      if (!word && sold.some((one) => one.n !== null && one.n !== 1 && count > one.n)) return "";
      // (in brackets it's said of this good whatever it comes to)
      if (!open && !(total > one && total <= one * count) && !((up || per || /over/i.test(lead)) && total < one)) return "";
      // (what's said plainly, "$9/盒 3盒$25" or "可颂 $4.5 6个$25", is read as well further on)
      const plainly = !each && !open && !lead && !between.includes("(") && !first && !up && !per && !(join === "for" && word) && SIGNED.test(sum) && !(!word && sold.some((one) => one.n !== null && one.n > count));
      if (plainly && !(word && sold.some((one) => alike(one) && (one.n === null || one.n === 1)) && sold.some((one) => one.n !== null && one.n !== 1))) return "";
      if (CJK.test(m[0])) return `${/任[选選意挑搭](?:搭配)?/.exec(lead)?.[0] ?? ""} ${count} ${word}${of ? inside.replace(/^ ?[每\/]? ?(?=[\u3400-\u9fff])/, (by) => (by.trim() ? "一" : "")) : ""}${up} $${(total / 100).toFixed(2).replace(/\.00$/, "")}${per.trim()}`.trim();
      const bare = m[0].replace(/^[\s,;|(\-–—]+|[\s)]+$/g, "").replace(/^(?:(?:or|and|only|just) )+/i, "");
      return !sum || SIGNED.test(sum) ? bare : bare.replace(sum, ` $${sum.trim()}`).replace(/ +/g, " ");
    });
    return notes.every(Boolean) ? { main, prices, notes } : null;
  }
  return null;
}

/** A good's price with its sign or its currency: not only a word for it ("原价 22"), what bringing it costs, or one thing more ("add a card +$2"). */
const hasSign = (text: string): boolean => !NOT_GOODS.test(text) && !/^[^\d]*\+ ?\$?\d/.test(text) && pricesIn(text, false).some(({ from, to }) => /[$¥刀蚊元圆圓块币幣]|cad|usd|dollar|buck/i.test(text.slice(from, to)));

// ---------- one line ----------

/** What isn't goods, though it may have a price in it: bringing it, paying, how to take part. */
const NOT_GOODS = /^\W*(?:get |save |take |extra )*\$?\d+ ?%? ?off\b|% ?off (?:over|orders?|on|when|if)|满 ?\$?\d+ ?(?:刀|元|块|加币|\$)? ?[,，]?(?:立?减|送|免|打|享|包)|可送|每[单單]|运费|運費|邮费|郵費|包邮|免运|免運|免邮|起送|起订|送货|送貨|配送|外送|定金|订金|訂金|押金|小费|含税|加税|税率|转账|付款|付费|支付|收款|e-? ?transfer|paypal|venmo|deliver|shipping|deposit|minimum|min\.? ?order|\bspend\b|\btips?\b|\bgst\b|\bpst\b|\btax\b|自提|自取|取货|取貨|取餐|提货|交接|截单|截單|截止|截[团團]|报名|下单|订购|预订|预定时间|地址|地点|地點|时间|時間|电话|電話|微信|加我|私信|群里|pick ?-?up|address|contact|phone|wechat|(?<!\bto )\border(?:s|ing)? (?:by|until|till|before|close|due|accepted)|\blast day\b|\bcut ?-?off\b|deadline|接[龙龍](?![价價])|\d ?[点點](?:半|前|后|後|截|之前)|\bdms?\b|message me|text me|inbox me/i;
const NOT_NAMES = /^(?:满|滿|加|另加|每单|全场|合计|小计|总共|一共|共|total|subtotal|free over|over|orders? over|消费|立减|减|省|save)$/i;
const NOT_AFTER = /^\s*(?:起送|免|减|以上|以下|包邮|送|off\b|or more)/i;
/** A line that's a number to call, a link or an address to write to. */
const REACH = /https?:|www\.|@|\d{3}[)\-. ]{1,2}\d{3,4}[-. ]?\d{4}|(?<!\d)(?:1[3-9]\d{9}|1?[2-9]\d\d[2-9]\d{6})(?!\d)|^[\d\s\-+().]+$/;
/** One with no price to go by. */
const NO_PRICE = /[时時]价|[时時]價|询价|面议|另议|market price|\bm\.?p\.?$|ask for price/i;
/** "加珍珠 +$1": more of something, not a good. */
const MORE = /^(?:加|另加|\+|add (?!on))/i;
const TAX_SAID = /[+(]?\s*(?:(?:plus |\+ ?)?(?:tax|gst|pst|hst)|不含税|税前|税外|外加税|另加税)\s*\)?/gi;
/** "买三送一", "买3盒送1盒", "buy three get one free": not "买三盒送一包", which is another thing. */
function oneFree(zh: string, en: string): RegExp {
  return new RegExp(String.raw`[买買] ?(?:${zh}) ?(${WORD})? ?送 ?(?:一|1)(?![\d.])(?: ?\1)?(?! ?(?:${WORD}))|${en.includes("bogo") ? "bogo|" : ""}buy (?:${en.replace("|bogo", "")}),? get (?:one|1)(?: free)?`, "i");
}
const DEALS: [RegExp, Multi][] = [
  [/第(?:二|2) ?(?:件|份|个|袋|盒|包|杯|瓶|碗|张|只|块|条|串)半[价價]|(?:2nd|second)(?: one)? half (?:price|off)/i, { n: 2, pct: 50 }],
  [oneFree("一|1", "one|1|bogo"), { n: 2, pct: 100 }],
  [oneFree("二|两|兩|2", "two|2"), { n: 3, pct: 100 }],
  [oneFree("三|3", "three|3"), { n: 4, pct: 100 }],
];
const OUT = /售罄|卖完|賣完|卖光|已完|没有了|缺货|缺貨|断货|sold ?-?out|out of stock/i;
/** A size, not another thing: "大份", "8寸", "XL". */
const SIZE = /^(?:(?:特大|超大|加大|大|中|小|迷你|普通|标准|常规|双人|单人|家庭|整|半)(?:号|份|杯|盒|碗|个|只|条|袋|包|桶|瓶|装|套餐|块|锅)?|\d+(?:\.\d+)? ?(?:寸|吋|"|''|”|-?inch(?:es)?|in|cm|mm|ml|l|g|kg|lbs?|磅|斤|克|人份|人|个|只|片|粒|块|条|枚|颗|oz|pcs?|pieces?|pack|ct)(?: ?装)?|\d+(?:\.\d+)? ?(?:ml|l|g|kg|oz|lbs?|磅|斤|克|毫升) ?(?:瓶|罐|盒|袋|包|桶|箱|杯|jar|bag|bottle|box|tub|tray|can|cup|bowl|case|pack|loaf)|四分之[一三]只?|(?:[一二两三四五六七八九十]{1,2}|\d{1,2})人(?:份|餐|位)|[一二两三四五六七八九十]{1,2}人|xs|s|m|l|xl|xxl|sm|med|lg|reg|small|medium|large|regular|mini|quarter|half|whole|full|single|double)$/i;
const SIZE_LAST = /(?:^|[\s,(:|=~→\-–—])((?:特大|超大|加大|迷你|普通|双人|单人|家庭)(?:号|份|杯|盒|碗|装|套餐)?|[大中小](?:号|份|杯|盒|碗|只|桶|瓶)|整(?:只|个|条|份|盒|块|张)|四分之[一三]只?|(?:[一二两三四五六七八九十]{1,2}|\d{1,2})人(?:份|餐|位)?|\d+(?:\.\d+)? ?(?:寸|吋|"|''|”|-?inch(?:es)?|cm)|xs|s|m|l|xl|sm|med|lg|reg|small|medium|large|regular|mini|quarter|half|full|whole)\)?\s*$/i;

type Entry = Omit<PastedGood, "section">;

const EACH_AT_MOST = new RegExp(`(?:每人|一人|每户)(?:最多|限[购購]?|只能买?|限买) ?(\\d+) ?(?:${WORD})?|limit (\\d+)(?: per (?:person|customer|order))?|(?<![\\u3400-\\u9fff])限[购購]? ?(\\d{1,2}) ?(?:${WORD})`, "gi");
const ONLY_SO_MANY = new RegExp(`(?:限量|仅限|仅剩|只剩|还剩|剩下|剩|只有|共有|库存|存货) ?[:=]? ?(\\d+) ?(?:${WORD})?|(?:in stock|stock)[:=]? ?(\\d+)|(?:only )?(\\d+) left\\b|(?:only|limited to) (\\d+)(?! ?(?:\\$|\\/))\\b`, "gi");
/** Take what's said of how many there are, and how many each may have, out of a line. */
function limits(text: string): { text: string; stock: number | null; perBuyer: number | null; multi: Multi | null; out: boolean } {
  let stock: number | null = null;
  let perBuyer: number | null = null;
  const out = OUT.test(text);
  const deal = DEALS.find(([is]) => is.test(text));
  const rest = (deal ? text.replace(deal[0], " ") : text)
    .replace(new RegExp(OUT, "gi"), " ")
    .replace(TAX_SAID, " ")
    .replace(EACH_AT_MOST, (_, zh?: string, en?: string, bare?: string) => {
      perBuyer = Number(zh ?? en ?? bare);
      return " ";
    })
    .replace(ONLY_SO_MANY, (_, a?: string, b?: string, c?: string, d?: string) => {
      stock = Number(a ?? b ?? c ?? d);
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
    // "(冷冻)" is part of the name, and "(大, 中, 小)"; "(皮薄馅大，每天现包，冷冻装)" is said of it, and "(微辣，可做不辣)"
    const long = Array.from(inside.trim()).length;
    const words = inside.split(/\s*[,，]\s*/);
    if (long > (CJK.test(inside) ? 8 : 22) || (words.length > 1 && long > (CJK.test(inside) ? 5 : 11) && !words.every((word) => SIZE.test(word) || KINDISH.test(word)))) {
      aside.push(trimmed(inside));
      return " ";
    }
    return whole;
  });
  for (const last of [PHRASE_LAST, PACKED_LAST]) {
    const m = last.exec(rest.trimEnd().replace(/[\s\-–—:：.…=_,，、·|]+$/, ""));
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
/** "Colour from $80": from so much. */
const FROM_LAST = /(?:^|[\s,])(?:from|starting (?:at|from)|起价|最低)\s*[:=]?\s*$/i;
const unlabelled = (text: string): string => {
  let rest = text.trimEnd();
  rest = rest.replace(/[\s,]*(?:各款?|每款|均|一律|都是)$/, "");
  for (let i = 0; i < 3 && LABEL_LAST.test(rest); i++) rest = rest.replace(LABEL_LAST, "").trimEnd().replace(/[\s,(]+$/, "");
  return rest;
};

/** How a dish is, and no dish: 特辣, 原味, 少糖, 素. */
const KINDISH = /^(?:[\u3400-\u9fff]{0,3}[辣味糖冰温热冷]|[大中小荤素]|[整半单双][个只份条张人层球板打])$/;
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
  let from = FROM_LAST.test(head) || (used.length === 1 && /^ ?\+\s*$/.test(tail(0)));
  const first = parted(unlabelled(clean(unTagged(head.replace(FROM_LAST, " ")))), amounts);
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
    if (at + 1 < used.length && (LETTER.test(rest) || (AMOUNT_ALONE.test(rest) && (into.some((one) => one.n !== null && !one.per) || !tail(used.length - 1).trim())))) return rest;
    // ("$8/bar", "$5/skewer": one of whatever it's called)
    const one = /^(?:\/ ?|\s*per )([a-z]{2,12})(?=\s*(?:$|[,;(]))/i.exec(rest);
    if (one && !ONE_FIRST.test(rest)) {
      into.push({ per: true, n: null, text: one[1].toLowerCase(), word: one[1].toLowerCase(), as: "each" });
      rest = rest.slice(one[0].length);
    }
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
  // ("提拉米苏小份 $9 大份 $16": with nothing between them, where the next is a size)
  const joined = used.length > 1 && SIZE.test(trimmed(unlabelled(clean(tail(0))))) ? /(?<=[\u3400-\u9fff])(\d+(?:\.\d+)? ?(?:寸|吋|cm|kg|g|ml|l|lbs?|磅|斤)|(?:特大|超大|加大|[大中小])(?:号|份|杯|盒|碗|袋|桶|瓶|只))$/i.exec(name) : null;
  const sized = SIZE_LAST.exec(name) ?? (used.length > 1 ? HELD_LAST.exec(name) : null) ?? joined ?? (used.length > 1 && /^\s*[/|,]?\s*[大中小]\s*$/.test(tail(0)) ? /([大中小])\)?$/.exec(name) : null);
  if (sized && (used.length > 1 || sized.index === 0 || /["寸吋]|inch|cm$/i.test(sized[1]))) {
    variant = sized[1].trim();
    name = trimmed(name.slice(0, sized.index));
  }
  const put = (as: { name: string; variant: string; cents: number; amounts: Amount[]; detail: string[] }) => {
    const { unit, pack, more } = soldBy(as.amounts);
    // "$45 起": from so much, said as it was
    const last = as.detail.at(-1);
    if (last && /^(?:起|and up)$/i.test(last)) as.detail.pop();
    if (from || (last && /^(?:起|and up)$/i.test(last))) as.detail.push(`$${as.cents / 100} ${CJK.test(text) ? "起" : "and up"}`);
    from = false;
    if (ranged && !list.length) as.detail.push(ranged);
    const which = cut(shown(as.variant), VARIANT_MAX);
    list.push({ name: cut(shown(as.name), NAME_MAX), variant: which, pack: pack === which ? "" : pack, detail: cut([more, ...as.detail].map((one) => shown(one.replace(/^\(([^()]*)\)$/, "$1"))).filter(Boolean).join(CJK.test(as.name) ? "，" : ", "), DETAIL_MAX), price: as.cents, compareAt: compareAt !== null && compareAt > as.cents ? compareAt : null, unit, stock, perBuyer, multi, allergens: "", out });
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
    const words = trimmed(
      unlabelled(clean(rest))
        .replace(/^[\s,;/|]*(?:or|and|或者?|也可以?)(?![a-z])\s*/i, " ")
        .replace(/(?<=^[\s/|,]*)(?:[x×*] ?(\d{1,3})|(\d{1,3}) for)\s*$|\((\d{1,3})\)\s*$/i, (_, times?: string, fors?: string, many?: string) => {
          count = times ?? fors ?? many!;
          return times || fors ? (CJK.test(text) ? `${count} 个` : `${count} pcs`) : " ";
        }),
    );
    // "Oat +$1"
    const plus = /\p{L}[^+]*\+\s*$/u.test(rest);
    const next: Amount[] = [];
    const saidOf = parted(` ${words}`, own);
    const left = trimmed(saidOf.rest);
    rest = after(at, next);
    if (!left && own.length === 1 && own[0].n !== null && own[0].n > 1 && !isWeight(own[0].as) && current.amounts.every((one) => one.n === null || one.n === 1) && (!SIZE.test(words) || current.amounts.some((one) => one.per && one.as === "each" && own[0].as === "each" && (one.word === own[0].word || /^(?:each|ea|pcs?|pieces?|个)$/i.test(own[0].word))))) {
      // (so many of the same thing for less: said of it)
      current.detail.push(`${own[0].text} $${(used[at].cents / 100).toFixed(2).replace(/\.00$/, "")}`);
      continue;
    }
    if (MORE.test(words) || plus) {
      current.detail.push(`${words} ${plus ? "+" : ""}$${used[at].cents / 100}`);
      continue;
    }
    if (slash && left && kept.length === 1 && !current.variant && !SIZE.test(words) && !SIZE.test(left) && CJK.test(name)) {
      const two = /^(\S{2,}) (\S{1,8})$/.exec(name);
      if (two && !/\s/.test(left)) [current.name, current.variant, name] = [trimmed(two[1]), two[2], trimmed(two[1])];
    }
    if (!left || SIZE.test(words) || SIZE.test(left) || (slash && current.name === name && !!current.variant && !SIZE.test(current.variant))) {
      const size = !left && own.length === 1 && own[0].n !== null && own[0].text ? own[0].text : SIZE.test(words) || !left ? words : left;
      if (count && !words.startsWith(count)) so(count, next);
      current = { name, variant: size, cents: used[at].cents, amounts: next, detail: [] };
    } else {
      name = left;
      current = { name, variant: "", cents: used[at].cents, amounts: [...own, ...next], detail: [] };
    }
    kept.push(current);
  }
  if (trimmed(rest)) current.detail.push(trimmed(rest));
  // ("双皮奶 红豆 $6 芋圆 $7 原味 $5": one word more on the first, and one word for each of the rest)
  const over = (kept.length > 2 || kept.slice(1).every((one) => KINDISH.test(one.name)) || KINDISH.test(/ (\S+)$/.exec(kept[0].name)?.[1] ?? "")) && CJK.test(text) && kept.every((one) => !one.variant) ? /^(\S{2,8}) (\S{1,5})$/.exec(kept[0].name) : null;
  if (over && kept.slice(1).every((one) => /^\S{1,5}$/.test(one.name)))
    for (const one of kept) [one.name, one.variant] = [trimmed(over[1]), one === kept[0] ? over[2] : one.name];
  // ("牛肉面 $12/$15": two of them, and which is which the list doesn't say. "$15 $12" is what it was, and what it is)
  const unsaid = kept.filter((one) => one.name === kept[0].name && !one.variant && !one.amounts.some((amount) => amount.n !== null));
  if (unsaid.length === 2 && kept.length === 2 && compareAt === null && unsaid[1].cents < unsaid[0].cents && /^\s+$/.test(text.slice(used[0].to, used[1].from))) {
    compareAt = unsaid[0].cents;
    put({ ...unsaid[1], amounts: unsaid[0].amounts, detail: [...unsaid[0].detail, ...unsaid[1].detail] });
    return list;
  }
  for (const one of kept) {
    // options are told apart by what they're called: the first one's own size, or 标准; by number, where more than one of them says nothing
    const siblings = kept.filter((other) => other.name === one.name);
    if (siblings.length > 1 && !one.variant) one.variant = one.amounts.find((amount) => amount.n !== null)?.text ?? (unsaid.length > 1 ? `${CJK.test(text) ? "规格" : "Option"} ${unsaid.indexOf(one) + 1}` : CJK.test(text) ? "标准" : "Regular");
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

// ---------- rows and columns ----------

/**
 * What a column is, by what stands over it: the first of these that fits. `aside`: what it cost the shop, or costs
 * others, which is the price only where there's no other; `none`: nothing a buyer reads (numbers, pictures, links, and
 * the rest of what Shopify, Square and WooCommerce write into their files).
 */
type Column = "name" | "price" | "now" | "was" | "aside" | "section" | "variant" | "pack" | "unit" | "stock" | "each" | "state" | "allergens" | "fact" | "detail" | "none";
const COLUMNS: [Column, RegExp][] = [
  ["aside", /[进進][货貨]?[价價]|成本|供[货貨应應][价價]|拿[货貨][价價]|采[购購][价價]|批[发發]|[会會][员員][价價]|箱[价價]|\bcosts?\b|supply price|wholesale|member price|case price/],
  ["unit", /price unit|unit type|sold by/],
  ["pack", /[每一][箱盒包袋件份]|装箱|入[数數]|(?:per|\/) ?(?:case|box|pack|bag)\b(?!.*price)/],
  ["none", /编[号號码碼]|[货貨条條][号號码碼]|序[号號]|图片?$|圖片?$|照片|链接|供[应應货貨]商|[利毛][润潤率利]|[销銷]量|日期|\bskus?\b|bar ?codes?|\b(?:gtin|upc|plu|id|seo|url)\b|token|handle|\bcode\b|\b(?:item|product|style|model|part) ?(?:#|no\b|num)|^(?:no\.?|#|number|status|handle|parent|position|collection|vendor|brand|supplier|tags?|item type|price type|parent item|gift card|archived|sellable|stockable|hidden|标签|品牌)$|起[订訂定]|\bmoq\b|\bmin(?:imum)?\b|\bgrams\)?$|images?\b|photos?\b|pictures?\b|google|metafield|\btax|shipping|tracker|polic|fulfil|publish|visib|enabled|alert|low stock|backorder|dates?\b|(?:option|attribute) ?\d* ?(?:one|two|three)? ?(?:name|linkedto|linked to|visible|global|default)|option name \d|modifier|included|margin|profit|download|weight unit|(?:length|width|height)\b|customer reviews|purchase note/],
  ["was", /原[价價]|市[场場]?[价價]|[划劃][线線][价價]|平[时時][价價]|定[价價]|compare|\bwas\b|msrp|list price/],
  ["now", /[现現特团團群折][价價]|[团團][购購][价價]|[优優]惠[价價]?|[活拼接][^\s]{0,2}[价價]|sale price|special price|\bsale\b|promo/],
  ["price", /[价價][格钱錢]?\s*(?:[(/$].*|\S{0,3})$|\bprices?\b|^\$|\(\$\)|\bretail\b|^(?:cad|元|刀)$/],
  ["section", /分[类類组組区區]|[类類][别別目型]|品[类類]|系列|categor|section|department|^(?:product )?type$|^group$/],
  ["state", /状态|狀態|有[货貨]|availab|in stock\??$/],
  ["stock", /[库庫]存|存[货貨]|余量|剩余|stock|inventory|\bqty\b|quantity|on hand|[数數]量/],
  ["each", /限[购購]|每人|limit|max(?:imum)? per/],
  ["allergens", /过敏|過敏|致敏|allerg/],
  ["variant", /[选選][项項]|口味|味道|尺寸|[颜顏]色|款式|option|variant|variation|flavou?r|colou?r|attribute ?\d* ?value/],
  ["pack", /[规規]格|包[装裝]|份量|分量|重量|[净淨]重|容量|\bsizes?\b|\bpack|weight|portion|volume/],
  ["unit", /[单單]位|\bunits?\b|\buom\b/],
  ["fact", /[产產]地|保[质質鲜鮮存]|[储儲]存|做法|吃法|配料|成分|origin|shelf life|storage|ingredients/],
  ["detail", /[说說]明|介[绍紹]|描述|[备備]注|特[点點]|[简簡]介|\bnotes?\b|desc|details?|remarks?|comments?|^body/],
  ["name", /品名|名[称稱字]|商品|菜[名品式单單]|[产產]品|[货貨]品|品[项項]|名$|中文|英文|\bnames?\b|\bitems?\b|products?|dish|title|menu|english|chinese|goods/],
];
/** "价格/磅", "单价（元/磅）", "Price per lb": what one of the prices under it is for. */
const PER_HEAD = new RegExp(String.raw`(?:\/ ?|每 ?|\bper |\( ?|\b(?:by )?the )(${WORD})(?![a-z])`, "i");
/** A price's own words in its heading: what's left of it says which of several it is ("价格（小）", "Large price"). */
const PRICE_WORDS = /(?:[单單售零]?售?[价價][格钱錢]?|\bunit prices?\b|\bprices?\b|\bretail\b|\bregular\b(?= price)|\beach\b|\bcad\b|[$元刀()（）/:：\-–—])/gi;
/** A row that's no good, though it has an amount. */
const NOT_ROWS = /^(?:合[计計]|小[计計]|[总總][计計价價]|[总總]共|一共|共[计計]|total|subtotal|grand total|(?:送货|配送|运|邮|外送|運|郵)费?|小费|定金|押金|delivery(?: fee)?|shipping|deposit|tips?|tax|gst|pst)\s*[:：]?$/i;
/** The number a till or a shelf knows it by: "A101", "20-113". */
const CODED = /^[a-z]{0,4}[-. ]?\d[\d-]*[a-z]?$/i;

/** Only in a file some shop's system wrote: the weight in it is what the parcel weighs. */
const WRITTEN = /^(?:token|(?:url )?handle|variant sku|tax status|visibility in catalog|clover id)$/i;
/** A word for how it's sold, by itself: "盒", "bag". */
const WORD_ALONE = new RegExp(`^(?:${WORD})$`, "i");

const headOf = (cell: string): { as: Column | null; text: string } => {
  const text = cell.toLowerCase().replace(/_/g, " ").trim();
  // (a line of words isn't a heading, nor is a price that's asked for: "时价")
  return { as: text && Array.from(text).length <= (CJK.test(text) ? 16 : 40) && !NO_PRICE.test(text) ? (COLUMNS.find(([, is]) => is.test(text))?.[0] ?? null) : null, text };
};
/** A cell that's one price: "22", "$8.99/磅". */
const PRICE_CELL = new RegExp(`^(?:(?:ca|cad|c) ?)?[$¥]? ?(${NUM}) ?(?:[$刀元]|cad)?(?= ?(?:\\/ ?(?!\\d)|$))`, "i");
/** "68-120", "12起": from so much. */
const FROM_CELL = new RegExp(`^[$¥]? ?(?:${NUM}) ?(?:[-~–至到] ?[$¥]? ?(?:${NUM})$|起$|\\+$|(?:and )?up$)`, "i");
const inCell = (cell: string | undefined): number | null => {
  const m = PRICE_CELL.exec(cell ?? "");
  const cents = m ? Math.round(Number(m[1].replace(/,/g, "")) * 100) : 0;
  return cents > 0 && cents <= MONEY_MAX ? cents : null;
};
/** …or that says one, or several. */
const costs = (cell: string): boolean => inCell(cell) !== null || FROM_CELL.test(cell) || pricesIn(cell, true).length > 0;
const aSize = (text: string): boolean => SIZE.test(text) || PHRASE_ALL.test(text);
/** Over the names of who bought, not of what's sold. */
const PEOPLE = /^(?:姓名|电话|電話|手机号?|手機|客[户戶](?:名[称稱]?|姓名)?|[顾顧]客|[买買]家|收[货貨]人|下[单單]人|昵称|微信[号號名]?|地址|(?:customer|buyer|full|first|last)(?: name)?|phone(?: number)?|email|address|order (?:no\.?|number|id|#|date))$/i;
/** What a list calls itself that says nothing: no name for a group buy. */
const NO_TITLE = /^(?:[商产產][品]?(?:清单|目录|列表)|[价價]目表|[价價]格表|[报報][价價][单單表]|菜[单單牌]|清[单單]|price ?list|menu|product(?: list)?s?|catalog(?:ue)?|inventory)$/i;
/** A picture in the file: which (table-pictures.ts). */
const PICTURE = /〔(\d{1,3})〕/g;
/** A sheet's own name, as table-file.ts puts it over its rows. */
const SHEET = /^== (.{1,31}) ==$/;

/** Numbers, and nothing said with them but sizes and units: "6寸 36 8寸 48". */
const ONLY_SIZES = new RegExp(`^(?:[^\\p{L}]|${WORD}|每|一|寸|吋|装|特大|超大|加大|迷你|[大中小号]|small|medium|large|regular|half|full|whole|inch(?:es)?|per|each|(?<![a-z])(?:xs|s|m|l|xl)(?![a-z]))+$`, "iu");

/** Which column is which. */
interface Columns {
  /** its name, and its name in the other language beside it */
  name: number[];
  /** `kind`: which size it's the price of, where there's a column for each */
  prices: { at: number; kind: string }[];
  of: (what: Column) => number[];
  /** what every price in the column is for ("$/lb"), or "" */
  per: string;
  heads: readonly string[];
  /** the part of the list the heading over the names says it is ("热菜 | 价格") */
  part: string;
}
/** …by the row over them, or null where this row isn't one. */
function byHeads(row: readonly string[], under: readonly string[][]): Columns | null {
  if (row.filter(Boolean).length < 2 || row.some((cell) => inCell(cell) !== null || FROM_CELL.test(cell) || pricesIn(cell, false).length > 0)) return null;
  const heads = row.map(headOf);
  if (heads.some(({ text }) => WRITTEN.test(text))) for (const one of heads) if (/weight/.test(one.text)) one.as = "none";
  // ("In stock": how many there are; where it's 1 and 0, or yes and no, whether there are any)
  for (const [at, one] of heads.entries()) if (one.as === "state" && under.some((other) => /^(?:[2-9]|\d{2,6})$/.test(other[at] ?? ""))) one.as = "stock";
  const share = (at: number, is: (cell: string) => boolean): number => {
    const said = under.map((one) => one[at] ?? "").filter(Boolean);
    return said.length ? said.filter(is).length / said.length : 0;
  };
  const cash = (at: number) => share(at, costs) >= 0.5;
  const of = (what: Column): number[] => heads.flatMap(({ as }, at) => (as === what ? [at] : []));
  const priced = [of("price"), of("now"), of("aside"), of("was")].find((some) => some.some(cash))?.filter(cash) ?? [];
  // ("小", "大", "6寸": a column of prices by its size alone)
  const sizes = heads.flatMap(({ as, text }, at) => (as !== "price" && text && aSize(text) && cash(at) ? [at] : []));
  // ("品名 规格", and nothing over the prices)
  if (!priced.length && !sizes.length) {
    const wide = Math.max(row.length, ...under.map((one) => one.length));
    const bare = of("name").length ? Array.from({ length: wide }, (_, n) => wide - 1 - n).find((at) => !heads[at]?.as && share(at, (cell) => inCell(cell) !== null) >= 0.6) : undefined;
    if (bare === undefined) return null;
    priced.push(bare);
  }
  const kinds = [...priced, ...sizes].map((at) => ({ at, kind: trimmed((row[at] ?? "").replace(PRICE_WORDS, " ")) })).filter(({ kind }) => kind && aSize(kind));
  const wordy = (at: number) => share(at, (cell) => /\p{L}/u.test(cell) && !CODED.test(cell)) >= 0.5;
  let name = of("name").filter(wordy);
  // (an English list calls the name its description)
  if (!name.length) name = of("detail").filter(wordy).slice(0, 1);
  const own = name.length > 0;
  if (!own) name = heads.flatMap(({ as }, at) => (as === null && wordy(at) ? [at] : [])).slice(0, 1);
  if (!name.length) return null;
  // (one name in Chinese and one in English: both; a second of the same kind is something else)
  const zh = (at: number) => share(at, (cell) => CJK.test(cell)) >= 0.5;
  const other = name.find((at) => zh(at) !== zh(name[0]));
  const prices = kinds.length > 1 && new Set(kinds.map(({ kind }) => kind.toLowerCase())).size === kinds.length ? kinds.sort((a, b) => a.at - b.at) : [{ at: priced[0] ?? sizes[0], kind: kinds.find(({ at }) => at === (priced[0] ?? sizes[0]))?.kind ?? "" }];
  return { name: other === undefined ? [name[0]] : [name[0], other], prices, of, per: PER_HEAD.exec(row[prices[0].at] ?? "")?.[1] ?? (prices.length === 1 ? prices[0].kind : ""), heads: row, part: own ? "" : headIn(row[name[0]]) || trimmed(row[name[0]]) };
}
/** …or by what's in them, where nothing's said over them. */
function byContents(rows: readonly string[][]): Columns | null {
  const wide = Math.max(...rows.map((row) => row.length));
  const share = (at: number, is: (cell: string) => boolean) => rows.filter((row) => is(row[at] ?? "")).length / rows.length;
  const every = Array.from({ length: wide }, (_, at) => at);
  const cash = every.filter((at) => share(at, (cell) => inCell(cell) !== null) >= 0.6);
  // (one with money signs, then one with cents, then the last of them)
  const priceAt = cash.find((at) => share(at, (cell) => /[$¥刀元]/.test(cell)) >= 0.5) ?? cash.find((at) => share(at, (cell) => /\.\d/.test(cell)) >= 0.3) ?? cash[cash.length - 1];
  const nameAt = every.find((at) => at !== priceAt && share(at, (cell) => /\p{L}/u.test(cell) && !CODED.test(cell)) >= 0.6);
  if (priceAt === undefined || nameAt === undefined) return null;
  const said = (at: number, is: (cell: string) => boolean) => rows.filter((row) => row[at] && is(row[at])).length >= Math.max(1, rows.filter((row) => row[at]).length * 0.6);
  const rest = every.filter((at) => at !== priceAt && at !== nameAt);
  const pack = rest.filter((at) => said(at, (cell) => PHRASE_ALL.test(cell) || WORD_ALONE.test(cell))).slice(0, 1);
  const detail = rest.filter((at) => !pack.includes(at) && said(at, (cell) => /\p{L}/u.test(cell) && !CODED.test(cell)));
  return { name: [nameAt], prices: [{ at: priceAt, kind: "" }], of: (what) => (what === "pack" ? pack : what === "detail" ? detail : []), per: "", heads: [], part: "" };
}
/** "价格" over two columns, and "小" and "大" under it: one row of headings. */
function oneHeading(rows: string[][]): string[][] {
  for (const [at, row] of rows.slice(0, 15).entries()) {
    const under = rows[at + 1] ?? [];
    if ([...row, ...under].some((cell) => inCell(cell) !== null)) continue;
    const from = row.findIndex((cell, n) => headOf(cell).as === "price" && !row[n + 1] && under[n] && under[n + 1]);
    if (from < 0 || !aSize(under[from]) || !aSize(under[from + 1])) continue;
    const heads = Array.from({ length: Math.max(row.length, under.length) }, (_, n) => (n >= from && under[n] && aSize(under[n]) && !row.slice(from + 1, n + 1).some(Boolean) ? under[n] : row[n] || under[n] || ""));
    return [...rows.slice(0, at), heads, ...rows.slice(at + 2)];
  }
  return rows;
}

/** Whether rows say near their top what their columns are: a page that doesn't goes on with the table of the one before it (pdf-rows.ts). */
export const saysColumns = (rows: readonly string[][]): boolean => {
  const said = rows.map((row) => row.map((cell) => plain(cell)));
  return said.slice(0, 12).some((row, at) => byHeads(row, said.slice(at + 1)) !== null);
};

/** Goods as cards, three or four across, each one's price under its name (and its picture over it), as catalogues are laid out: a row for each. */
function uncarded(rows: string[][]): string[][] {
  const bare = rows.map((row) => row.map((cell) => cell.replace(PICTURE, "").trim()));
  const full = (row: readonly string[] | undefined): number[] => (row ?? []).flatMap((cell, at) => (cell ? [at] : []));
  const price = (cell: string): boolean => inCell(cell) !== null || FROM_CELL.test(cell);
  const out: string[][] = [];
  let made = 0;
  for (let n = 0; n < rows.length; n++) {
    const names = full(bare[n]);
    // (one line more may stand between the two: how it's sold)
    const down = [1, 2].find((more) => full(bare[n + more]).length > 1 && full(bare[n + more]).every((at) => names.includes(at) && price(bare[n + more][at])));
    if (!down || names.length < 2 || !names.every((at) => /\p{L}{2}|[\u3400-\u9fff]/u.test(bare[n][at]) && !price(bare[n][at])) || (down === 2 && full(bare[n + 1]).some((at) => !names.includes(at) || price(bare[n + 1][at])))) {
      out.push(rows[n]);
      continue;
    }
    const over = n > 0 && !full(bare[n - 1]).length ? rows[n - 1] : [];
    if (over.length) out.pop();
    for (const at of names) out.push([[over[at], rows[n][at], rows[n + down][at]].map((cell) => /〔\d+〕/.exec(cell ?? "")?.[0]).find(Boolean) ?? "", bare[n][at], down === 2 ? (bare[n + 1][at] ?? "") : "", bare[n + down][at] ?? ""]);
    n += down;
    made += down + 1;
  }
  return made >= rows.length * 0.5 ? out : rows;
}

/** Two lists side by side ("菜名 价格 菜名 价格"), as menus are printed: one under the other. */
function unfolded(rows: string[][]): string[][] {
  const wide = Math.max(...rows.map((row) => row.length));
  const split = (from: number, first: number, by: number): string[][] => [
    ...rows.slice(0, from),
    ...Array.from({ length: Math.ceil((wide - first) / by) }, (_, n) => rows.slice(from).map((row) => row.slice(first + n * by, first + (n + 1) * by))).flat().filter((row) => row.some(Boolean)),
  ];
  /** The columns of prices, all as far apart, with a column of names before each. */
  const apart = (prices: readonly number[], first: number): number => {
    const by = prices[1] - prices[0];
    return prices.length > 1 && by > 1 && prices[0] > first && prices[0] - first < by && prices.every((at, n) => at === prices[0] + n * by) ? by : 0;
  };
  for (const [from, row] of rows.slice(0, 15).entries()) {
    const first = row.findIndex(Boolean);
    const heads = row.map(headOf);
    const at = heads.findIndex(({ as }) => as === "price");
    if (at < 0 || row.some((cell) => inCell(cell) !== null)) continue;
    const by = apart(heads.flatMap(({ text }, n) => (text === heads[at].text ? [n] : [])), first);
    return by ? split(from, first, by) : rows;
  }
  const names = (at: number): string[] => rows.map((row) => row[at] ?? "").filter((cell) => /\p{L}/u.test(cell));
  const cash = Array.from({ length: wide }, (_, at) => at).filter((at) => at > 0 && names(at - 1).length > 1 && rows.every((row) => !row[at] || inCell(row[at]) !== null) && rows.filter((row) => row[at - 1] && inCell(row[at]) !== null).length >= names(at - 1).length * 0.6);
  const by = apart(cash, 0);
  return by && cash.every((at) => new Set(names(at - 1)).size >= names(at - 1).length * 0.8) ? split(0, 0, by) : rows;
}

/** Rows copied from a spreadsheet, or out of a file (table-file.ts): which column is which, by its heading or by what's in it. */
function readTable(lines: readonly string[]): Pasted | null {
  const given = lines.map((line) => line.split("\t").map((cell) => plain(cell))).filter((row) => row.some(Boolean));
  if (given.length < 2 || given.filter((row) => row.filter(Boolean).length > 1).length < given.length * 0.5) return null;
  const marked = unfolded(oneHeading(uncarded(given)));
  const pictures = marked.map((row) => Number(row.map((cell) => /〔(\d{1,3})〕/.exec(cell)?.[1]).find(Boolean) ?? 0));
  const rows = marked.map((row) => row.map((cell) => cell.replace(PICTURE, "").trim()));
  const heading = rows.map((row, at) => byHeads(row, rows.slice(at + 1)));
  // (who ordered what: their names are nobody's goods)
  if (rows.slice(0, 15).some((row) => row.filter(Boolean).length > 1 && !row.some((cell) => /\d/.test(cell)) && row.some((cell) => PEOPLE.test(cell)))) return { goods: [], title: "", left: given.map((row) => row.filter(Boolean).join(" ")) };
  let columns = heading.some(Boolean) ? null : byContents(rows.filter((row) => row.filter(Boolean).length > 1));
  if (!columns && !heading.some(Boolean)) return null;

  const goods: PastedGood[] = [];
  const left: string[] = [];
  let [title, section, above] = ["", "", ""];
  /** the parts said on rows of their own: one alone is what the whole list is called */
  const across = new Set<string>();
  /** (a kind said once for the rows under it, and not on each) */
  const once = (at: number): boolean => rows.every((row, n) => !row[at] || row[at] !== rows[n - 1]?.[at]);
  const unused = new Set<string>();
  for (const [n, row] of rows.entries()) {
    const head = heading[n];
    if (head) {
      columns = head;
      if (head.part) section = shown(head.part);
      above = "";
      for (const at of head.of("aside")) if (!head.prices.some((one) => one.at === at)) unused.add(shown(row[at]));
      continue;
    }
    const single = row.filter(Boolean).length === 1;
    const unsaid = columns ? [...columns.of("none"), ...columns.of("aside").filter((at) => !columns!.prices.some((one) => one.at === at))] : [];
    const said = row.filter((cell, at) => cell && (single || !unsaid.includes(at)));
    // (a picture's link, and nothing else)
    if (!said.length) continue;
    if (single && inCell(said[0]) === null && pricesIn(said[0], false).length === 0) {
      // a line across the whole table: what it's called, a part of it, or something said to buyers
      const ruled = SHEET.exec(said[0])?.[1] ?? headIn(said[0]);
      const part = ruled || trimmed(unTagged(said[0]));
      const plainly = part && Array.from(part).length <= SECTION_MAX && !NOT_GOODS.test(said[0]) && !REACH.test(said[0]);
      if (plainly && !title && !ruled && !goods.length && (!columns || TITLE.test(part) || LIST_NAME.test(part))) title = NO_TITLE.test(part) ? "" : shown(part);
      else if (plainly && (columns || ruled) && n + 1 < rows.length) across.add((section = shown(part)));
      else left.push(said[0]);
      continue;
    }
    const got = columns ? goodsIn(row, columns) : null;
    const cell = columns ? (columns.of("section").sort((a, b) => columns!.heads[a].length - columns!.heads[b].length).map((at) => row[at] ?? "").find((one) => one && !/^(?:simple|variable|variation|grouped|external)$/i.test(one)) ?? "") : "";
    // ("Women's > Hats", "Food Items > Bakery": the last of them says the most)
    const next = shown(trimmed(cell.split(">").pop()!.split(/, (?=[A-Z])/)[0]));
    // (a row with another size of the one before says neither its name nor its kind again)
    const same = got !== null && (!got.name || got.name === above);
    if (next) section = next;
    else if (columns?.of("section").length && !columns.of("section").every(once) && !same) section = "";
    const name = got?.name || (got?.sized ? above : "");
    if (!got || !name || !got.goods.length) {
      // (all the kinds of one, which the rows under it say one by one)
      const listed = got?.name && !got.goods.length && rows.slice(n + 1, n + 3).some((one) => one.some((other) => other.startsWith(`${got.name} - `)));
      if (!listed) left.push(said.join(" "));
      above = got?.name ?? "";
      continue;
    }
    above = name;
    goods.push(...got.goods.map((good) => ({ ...good, name: cut(shown(name), NAME_MAX), section: cut(section, SECTION_MAX), ...(pictures[n] > 0 && { picture: pictures[n] }) })));
  }
  if (!goods.length) return null;
  // (none of anything: nobody keeps count there)
  if (goods.length > 1 && goods.every((good) => good.stock === 0)) for (const good of goods) [good.stock, good.out] = [null, false];
  const parts = new Set(goods.map((good) => good.section));
  if (parts.size === 1) for (const good of goods) good.section = "";
  if (parts.size === 1 && !title && across.size === 1) [title] = across;
  const alone = goods.filter((good, at) => !goods.slice(0, at).some((one) => one.name === good.name && one.variant === good.variant && one.pack === good.pack && one.price === good.price));
  // (a till calls the only kind there is "Regular")
  for (const good of alone) if (/^(?:regular|default(?: title)?|standard)$/i.test(good.variant) && alone.filter((one) => one.name === good.name).length === 1) good.variant = "";
  const all = noTwoAlike(asOptions(alone).flatMap(inKinds));
  return { goods: all.slice(0, ITEMS_MAX), title, left: [...left, ...all.slice(ITEMS_MAX).map((good) => [good.name, good.variant].filter(Boolean).join(" "))], ...(unused.size > 0 && { unused: [...unused] }), ...(heading.some(Boolean) && { headed: true as const }) };
}

/**
 * One sheet's rows without what a buyer never reads: a shop system's own file has fifty columns, of which seven say
 * something ("SKU", "Image Src", "Tax"…). For table-file.ts, before the rows become text.
 */
export function bareRows(rows: readonly string[][]): string[][] {
  const words = rows.map((row) => row.map((cell) => plain(cell.replace(PICTURE, "").replace(/\s+/g, " "))));
  const found = words.slice(0, 15).map((row, at) => byHeads(row, words.slice(at + 1)));
  const from = found.findIndex(Boolean);
  const heads = found[from];
  if (!heads) return rows.map((row) => row.slice());
  // (…but a column of pictures)
  const none = new Set(heads.of("none").filter((at) => !rows.some((row) => /〔\d+〕/.test(row[at] ?? ""))));
  // (Shopify writes 0 for what it isn't counting)
  const counted = heads.heads.findIndex((head) => /inventory tracker/i.test(head));
  const stock = new Set(counted < 0 ? [] : heads.of("stock"));
  // (what stands over them, or is a line by itself, stays: it's in the first column, whatever that is)
  return rows.map((row, n) => (n < from || words[n].filter(Boolean).length < 2 ? row.slice() : row.map((cell, at) => (n > from && stock.has(at) && !words[n][counted] ? "" : cell)).filter((_, at) => !none.has(at))));
}

/** One row: what it's called ("" where only another size of the row before is said, `sized`), and its good, or one for each size; none where it has no price. */
function goodsIn(row: readonly string[], { name: names, prices, of, per, heads }: Columns): { name: string; sized: boolean; goods: PastedGood[] } | null {
  const cell = (what: Column): string => of(what).filter((at) => !names.includes(at)).map((at) => row[at] ?? "").find(Boolean) ?? "";
  const variant = [...new Set(of("variant").map((at) => row[at] ?? "").filter((one) => one && !/^default title$/i.test(one)))].join(" / ");
  const pack = cell("pack");
  const amounts: Amount[] = [];
  const own = unnumbered(row[names[0]] ?? "").text;
  const both = [own, names.length > 1 ? (row[names[1]] ?? "") : ""].filter(Boolean).join(" ");
  const { rest, aside } = parted(trimmed(unTagged(both)), amounts);
  let name = trimmed(rest) || trimmed(both);
  // ("Hoodie - Blue", whose kind is Blue)
  if (variant && name.toLowerCase().endsWith(` - ${variant.toLowerCase()}`)) name = trimmed(name.slice(0, -variant.length - 3));
  if ((name && !/[\p{L}\d]/u.test(name)) || NOT_ROWS.test(name)) return null;

  const [first] = prices;
  const now = prices.length === 1 ? inCell(cell("now")) : null;
  const asked = now ?? inCell(row[first.at]);
  const text = row[first.at] ?? "";
  let entries: { price: number; variant: string; entry?: Entry }[];
  /** the sizes of the pack went with the prices, one by one */
  let paired = false;
  if (prices.length > 1) entries = prices.flatMap(({ at, kind }) => (inCell(row[at]) === null ? [] : [{ price: inCell(row[at])!, variant: kind }]));
  else if (asked !== null) entries = [{ price: asked, variant: "" }];
  else {
    // ("6寸$36 8寸$48", "每磅 12.99", "原价20 现价16", or "6寸/8寸" beside "36/48": as a line would say it)
    const line = `${name} ${FROM_CELL.test(text) && /^\d/.test(text) ? "$" : ""}${text}`;
    const pairs = pack.includes("/") || variant.includes("/") ? byPairs(`${name} ${pack.includes("/") ? pack : variant} ${text}`, true) : [];
    // (with no money sign, only beside a size or how it's sold: "Jan 5" isn't five dollars)
    const signed = pricesIn(line, false);
    const found = pairs.length || NO_PRICE.test(text) ? [] : signed.length || !ONLY_SIZES.test(text) ? signed : pricesIn(line, true);
    const some = found.length ? entriesOf(line, found) : pairs;
    entries = some.map((entry) => ({ price: entry.price, variant: entry.variant, entry }));
    paired = pairs.length > 0;
  }
  // ("草莓、芒果、抹茶": any of them at that price; not where so many are left in all, for of which isn't said)
  const kinds = entries.length === 1 && !entries[0].variant && !cell("stock") ? kindsIn(`口味:${variant}`) : [];
  if (kinds.length) entries = kinds.map((kind) => ({ ...entries[0], variant: kind }));

  const by = /\/ ?(\D.*)$/.exec(asked !== null ? text : "")?.[1] ?? "";
  if (by) amounts.push(...amountsIn(`/${by}`));
  const unit = cell("unit");
  if (unit) amounts.push(...amountsIn(/\d/.test(unit) ? unit : `/${unit.replace(/^(?:\/|per |每)\s*/i, "")}`));
  if (per && !amounts.some((one) => one.per)) amounts.push(...amountsIn(/\d/.test(per) ? per : `/${per}`));
  const stocked = cell("stock");
  // ("规格（磅）" over "2"; "数量" over "10个": how much one is)
  const inHead = /^\d+(?:\.\d+)?$/.test(pack) ? (new RegExp(`[(/ ](${WORD})\\)?$`, "i").exec(heads[of("pack")[0]] ?? "")?.[1] ?? "") : "";
  const much = inHead ? `${pack} ${inHead}` : pack || (/\d ?\D/.test(stocked) && PHRASE_ALL.test(stocked) && !/[库庫]|stock|inventory/i.test(heads[of("stock")[0]] ?? "") ? stocked : "");
  const holder = WORD_ALONE.test(much);
  if (much && !paired && (holder || PHRASE_ALL.test(much))) amounts.push(...amountsIn(holder ? `/${much}` : much));
  const sold = soldBy(amounts);

  const count = /^-?\d+(?:\.0+)?/.exec(stocked)?.[0];
  const stock = count !== undefined && much !== stocked ? Math.max(0, Math.floor(Number(count))) : null;
  const note = limits(cell("detail"));
  const told = note.stock !== null || note.perBuyer !== null || note.multi || note.out ? trimmed(note.text) : cell("detail");
  const facts = of("fact").flatMap((at) => (row[at] ? [`${heads[at]}: ${row[at]}`] : []));
  const gone = /^(?:0|no|n|false|[无無否]|[没沒]有?[货貨]?|缺[货貨]|售罄|[卖賣]完了?|out|sold ?-?out|out of stock)$/i.test(cell("state")) || [text, own, stocked].some((one) => OUT.test(one));
  const was = inCell(cell("was")) ?? (now !== null ? inCell(row[first.at]) : null);
  const limit = /\d+/.exec(cell("each"))?.[0];
  const goods = entries.filter(({ price }) => price > 0).map(({ price, variant: kind, entry }): PastedGood => ({
    section: "",
    name,
    variant: cut(shown([(paired && variant.includes("/")) || kinds.length ? "" : variant, kind].filter(Boolean).join(" ")), VARIANT_MAX),
    pack: sold.pack || entry?.pack || (much && !paired && !holder && !PHRASE_ALL.test(much) ? cut(shown(much), PACK_MAX) : ""),
    detail: cut([...aside, told, entry?.detail ?? "", sold.more, ...facts].filter(Boolean).map(shown).join("\n"), DETAIL_MAX),
    price,
    compareAt: was !== null && was > price ? was : (entry?.compareAt ?? null),
    unit: sold.unit ?? entry?.unit ?? null,
    stock: stock ?? note.stock,
    perBuyer: limit ? Number(limit) : note.perBuyer,
    multi: note.multi ?? entry?.multi ?? null,
    allergens: cut(shown(cell("allergens")), 60),
    out: gone || note.out || stock === 0,
  }));
  return { name, sized: !!(variant || pack || prices.length > 1), goods };
}

/** "规格：50个/袋", "过敏原：小麦、大豆": a line that says what it is. */
const SPEC = /^(?:规格|包装|份量|重量|净重|数量|size|pack(?:age)?|weight)\s*[:=]\s*(.+)$/i;
const ALLERGENS = /^(?:过敏原?|致敏原?|含有?|contains?|allergens?)\s*[:=]\s*(.+)$/i;
/** A heading with no marks of its own ("米", "点心"): short and plain, and not what a list calls itself. */
/** "热菜 / Hot dishes", "甜品 Dessert": where one language ends and the other begins. */
const IN_TWO = /(?<=[\u3400-\u9fff])\s*[/|·&-]?\s*(?=[a-z])|(?<=[a-z])\s*[/|·&-]?\s*(?=[\u3400-\u9fff])/i;
/** "📝每天现做": said of the good above, whatever the lines of the others begin with. */
const NOTE_MARK = /^\s*[\u{1f4dd}\u{1f4d2}\u{1f4d6}\u{1f5d2}\u{1f4a1}\u270d\u270f\u2139\u26a0\u2757\u203c]/u;
const SHORT_HEAD = /^(?:[\u3400-\u9fff]{1,6}|[A-Za-z][A-Za-z &'-]{1,24})$/;
const NOT_HEAD = /菜单|菜牌|本周|今日|今天|明日|明天|周[一二三四五六日天]|价目|价格|预告|上新|开团|团购|清单|冷冻|现做|现货|微辣|不辣|menu|list|price|today|week/i;

/** "10个起订", "2盒起": the least there is to order, not how much one is. */
/** "3盒起送": said of a good, where "起送 $30" is said of all of them. */
const LEAST_OF = new RegExp(`${COUNT} ?(?:${WORD}) ?起(?:送|订|訂|售|卖)`, "gi");
const AT_LEAST = new RegExp(String.raw`(?<!\()(${COUNT} ?(?:${WORD}) ?起(?:订|定|卖|售|做|送|购|买|拿|发|批)?)(?![\u3400-\u9fff)])`, "gi");
/** "1 水煮鱼", "2 回锅肉": a number and nothing after it, which counts the goods where the lines go one, two, three. ("1磅虾", "2人餐" are what they are.) */
const NO_DOT = new RegExp(String.raw`^\s*(\d{1,2}) ?(?! ?(?:${WORD}|寸|吋|人|天|层|代|号|岁|月|日|点|折))(?=\p{L})`, "iu");
/** The parts of "奶茶：原味 $5，芋泥 $6": what they all are, and which. */
const LED = /^([^:：\d]{1,24}?)\s*[:：]\s*(.+)$/;
/** …with something else between them, where there are several: "奶茶 —— 原味 $5 芋泥 $6", "Tamales, pork $3 / cheese $3.5". */
const LED_ON = /^([^\d|…,，—–=~→-]{2,24}?)\s*(?:[|…,，=~→]|\s[-–—]{1,3}\s|—{1,3}|…)\s*(.+)$/;

const A_DAY = /^(?:每?(?:周|週|星期|礼拜|禮拜)[一二三四五六日天末]|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?s?)$/i;
/** …of which these come in kinds. */
const IN_KINDS = /^(?:奶茶|果茶|茶|咖啡|果汁|蛋糕|面包|饼干|西点|粥|汤圆|cakes?|breads?|cookies?|coffee|teas?|bubble tea|milk tea|juices?|smoothies)$/i;

/** A line that begins with what its goods are: options of that ("奶茶：原味 $5，芋泥 $6"), or its goods under that heading ("热菜：红烧肉 $18，排骨 $20"). */
function led(entries: Entry[]): { entries: Entry[]; part: string } {
  if (entries.length === 1) {
    const [, head = "", list = ""] = LED.exec(entries[0].name) ?? [];
    if (list && A_DAY.test(head)) return { entries: [{ ...entries[0], name: list }], part: head };
    const [, what = head, which = list] = /^(.{2,}?)\s+((?:\p{L}[^\s/\d]+)(?:\/\p{L}[^\s/\d]+)+)$/u.exec(entries[0].name) ?? [];
    const kinds = which.split(/\s*[/|]\s*|\s+(?:or|或)\s+/i).map(trimmed);
    const fits = what && kinds.length > 1 && !entries[0].variant && !PART.test(what) && !NOT_GOODS.test(what) && kinds.every((one) => one && Array.from(one).length <= (CJK.test(one) ? 10 : 24));
    return { entries: fits ? kinds.map((variant) => ({ ...entries[0], name: what, variant: cut(variant, VARIANT_MAX) })) : entries, part: "" };
  }
  const name = entries[0]?.name ?? "";
  const m = LED.exec(name) ?? (entries.slice(1).every((one) => one.name !== name && !LED_ON.test(one.name)) ? LED_ON.exec(name) : null);
  if (!m || NOT_GOODS.test(m[1]) || entries.slice(1).some((one) => !one.name || LED.test(one.name))) return { entries, part: "" };
  const [first, ...rest] = entries;
  const names = [m[2], ...rest.map((one) => one.name)];
  // (a day, "热菜", "套餐": over them, not what each of them is; "蛋糕：草莓蛋糕 $30" too, but in "蛋糕：草莓 $30" they're cakes)
  if (NOT_HEAD.test(m[1]) || (PART.test(m[1]) && !(IN_KINDS.test(m[1]) && names.every((name) => !name.toLowerCase().includes(m[1].toLowerCase().replace(/s$/, "")))))) return { entries: [{ ...first, name: m[2] }, ...rest], part: m[1] };
  return { entries: entries.map((one, at) => ({ ...one, name: m[1], variant: cut([names[at], one.variant].filter(Boolean).join(" "), VARIANT_MAX) })), part: "" };
}

/** A number at the end of a line that's no price: "净重 500", "保质期 3", "约 20". */
const NO_COST = /(?:净重|重量|数量|保质期|尺寸|直径|热量|规格|约|大约|共|一共|第|满|每\S{1,2}|买|weight|size|about|approx\.?|total|serves|makes|page|no\.?|#)\s*[:=]?\s*\d+(?:\.\d+)?$/i;
/** Several prices on the line of one good, the first of which has the good's name and its own kind: "Tamales pork", "cheese"; "凉皮微辣", "特辣". */
function asKinds(entries: Entry[]): Entry[] {
  const [first, ...rest] = entries;
  if (!first.name || entries.some((one) => one.variant) || rest.some((one) => !one.name || one.name === first.name)) return entries;
  const said = CJK.test(first.name) ? (rest.every((one) => KINDISH.test(one.name) || Array.from(one.name).length <= 3) ? /^(.{2,}?)[\s,，]*([\u3400-\u9fff]{0,2}[辣味糖冰温热冷]|[荤素])$/.exec(first.name) : null) : new Set(rest.map((one) => one.name.split(" ").length)).size === 1 ? new RegExp(`^(.+?),?((?: \\S+){${rest[0].name.split(" ").length}})$`).exec(first.name) : null;
  return said ? entries.map((one, at) => ({ ...one, name: trimmed(said[1]), variant: cut(at ? one.name : trimmed(said[2]), VARIANT_MAX) })) : entries;
}

/** A name, and what tells it from its sisters at its end: "水饺（猪肉）", "酸辣汤大份", "Latte large". */
const TOLD_APART = [/^(.{2,}?)\s*[（(]([^（()）]{1,20})[）)]$/u, /^(.{2,}?)\s*((?:特大|超大|加大|迷你|[大中小])(?:号|份|杯|盒|碗|桶|瓶))$/u, /^(.{2,}?)[\s,\-–—]+((?:extra )?(?:small|medium|large|regular|mini)|xs|s|m|l|xl|[大中小])$/iu];
const apartIn = (name: string): { base: string; kind: string } => {
  const m = TOLD_APART.map((is) => is.exec(name)).find(Boolean);
  return m ? { base: trimmed(m[1]), kind: m[2].trim() } : { base: name, kind: "" };
};
/** One thing on several lines, one after another, a size or a kind on each: options of one good. (Under one name they can't stay apart: a shop's list has each name once.) */
function asOptions(goods: readonly PastedGood[]): PastedGood[] {
  const out: PastedGood[] = [];
  for (let from = 0; from < goods.length; ) {
    const { base } = apartIn(goods[from].name);
    let to = from + 1;
    while (to < goods.length && goods[to].section === goods[from].section && apartIn(goods[to].name).base.toLowerCase() === base.toLowerCase()) to++;
    const run = goods.slice(from, to);
    from = to;
    const plainly = CJK.test(base) ? "标准" : "Regular";
    const which = run.map((one) => apartIn(one.name).kind || one.pack || plainly);
    if (run.length < 2 || run.some((one) => one.variant) || new Set(which.map((one) => one.toLowerCase())).size < run.length) out.push(...run);
    else out.push(...run.map((one, at) => ({ ...one, name: base, variant: cut(which[at], VARIANT_MAX), pack: one.pack === which[at] ? "" : one.pack })));
  }
  // (…and where something stood between them: together, where the first of them is)
  const sizes = new Map<string, PastedGood[]>();
  for (const one of out) if (!one.variant && one.pack) sizes.set(one.name, [...(sizes.get(one.name) ?? []), one]);
  return out.flatMap((one) => {
    const all = sizes.get(one.name) ?? [];
    if (all.length < 2 || !all.includes(one)) return [one];
    return one === all[0] ? all.map((each) => ({ ...each, section: one.section, variant: cut(each.pack, VARIANT_MAX), pack: "" })) : [];
  });
}

/** Two options of one good that would be called the same are told apart by how much there is, or by a number. */
function noTwoAlike(goods: readonly PastedGood[]): PastedGood[] {
  const seen = new Set<string>();
  return goods.map((good) => {
    const free = (variant: string) => !seen.has(`${good.name}\n${variant}`.toLowerCase());
    let { variant } = good;
    if (!free(variant) && good.pack) variant = cut(good.pack, VARIANT_MAX);
    for (let n = 2; !free(variant); n++) variant = `${cut(good.variant, VARIANT_MAX - 3)} ${n}`.trim();
    seen.add(`${good.name}\n${variant}`.toLowerCase());
    return variant === good.variant ? good : { ...good, variant, pack: good.pack === variant ? "" : good.pack };
  });
}

/** "口味：原味、抹茶", "可选宽面/细面", "Flavours: plain, cocoa": the same good at the same price, in any of these. */
const CHOICES = /^(?:可选|任选)?(?:口味|味道|颜色|款式|花色|选项|flavou?rs?|colou?rs?|options?|choices?)\s*(?:[:：]|有|可选)\s*(.+)$|^(?:可选择?|任选|choice of|choose(?: from| between)?|available in|comes in)\s*[:：]?\s*(.+)$/i;
const KINDS_MOST = 12;
function kindsIn(line: string): string[] {
  const said = trimmed(line);
  const m = CHOICES.exec(said);
  const bare = !m && !/\d/.test(said) && (/^[^\s/]{1,6}(?: ?\/ ?[^\s/]{1,6})+$/.test(said) || /^[a-z]{2,12}(?: ?\/ ?[a-z]{2,12}| or [a-z]{2,12})+$/i.test(said)) ? said : "";
  const kinds = (m?.[1] ?? m?.[2] ?? bare).split(/\s*(?:[、,，/|;；]|或者?|(?<![a-z])(?:or|and)(?![a-z]))\s*/i).map(trimmed).filter(Boolean);
  const fits = (one: string) => Array.from(one).length <= (CJK.test(one) ? 10 : 24) && !pricesIn(one, false).length && !/[。.!?！？:：]/.test(one);
  // ("荤菜 / Meat": one thing in two languages)
  if (kinds.length === 2 && CJK.test(kinds[0]) !== CJK.test(kinds[1])) return [];
  return kinds.length > 1 && kinds.length <= KINDS_MOST && new Set(kinds).size === kinds.length && kinds.every(fits) ? kinds.map((one) => cut(one, VARIANT_MAX)) : [];
}
function inKinds(good: PastedGood): PastedGood[] {
  // (so many in all, of any kind: how many of each isn't said)
  const lines = good.variant || good.stock !== null ? [] : good.detail.split("\n");
  const at = lines.findIndex((line) => kindsIn(line).length > 0);
  // ("凉皮（微辣/特辣）$9")
  const own = at < 0 && !good.variant && good.stock === null ? /^(.{2,}?)\s*[（(]([^（()）]+)[）)]$/u.exec(good.name) : null;
  const kinds = own ? kindsIn(own[2]) : [];
  if (own && kinds.length) return kinds.map((variant) => ({ ...good, name: trimmed(own[1]), variant }));
  return at < 0 ? [good] : kindsIn(lines[at]).map((variant) => ({ ...good, variant, detail: lines.filter((_, i) => i !== at).join("\n") }));
}

/** "6寸 8寸", "小 / 中 / 大" on a line of its own, or behind a heading ("饺子40个/80个"): what the prices under it are for, one after another. */
function columnsIn(text: string): string[] {
  // ("6寸 | 45块" is a size and what it costs)
  if (pricesIn(text, false).length) return [];
  const own = sizesIn(text);
  const [head, ...rest] = text.replace(/\(([^()]*)\)\s*$/, " $1").split(/\s*[/|、]\s*/).map((one) => one.trim());
  if (own.length || !rest.length || head.length > 20 || !rest.every((one) => SIZE.test(one))) return own;
  const from = Array.from({ length: head.length }, (_, at) => head.slice(at).trim()).find((one) => SIZE.test(one));
  return from ? sizesIn([from, ...rest].join("/")) : [];
}
function sizesIn(text: string): string[] {
  const parts = text.replace(/(\d) +(寸|吋|inch(?:es)?|in|cm)(?![a-z])/gi, "$1$2").split(/[\s/|,、]+/).filter(Boolean);
  return parts.length > 1 && parts.length < 7 && new Set(parts).size === parts.length && parts.every((one) => SIZE.test(one)) ? parts : [];
}
/** …and a line under it: a name, and as many prices. */
function byColumns(text: string, columns: readonly string[]): Entry[] {
  const m = columns.length ? new RegExp(String.raw`(?:[\s/|,:.…_\-–—]+\$? ?(?:${NUM}) ?(?:刀|加币|元|\$)?){${columns.length}}\s*$`).exec(text) : null;
  const name = m ? text.slice(0, m.index) : "";
  // ("电话 604-555-0123" has three numbers in it, and no prices)
  if (!m || !/\p{L}/u.test(name) || NOT_GOODS.test(name) || /\d{3}[)\-. ]{1,2}\d{3}[-. ]?\d{4}/.test(text) || saysCloses(text)) return [];
  const cents = [...m[0].matchAll(new RegExp(NUM, "g"))].map(([n]) => Math.round(Number(n.replace(/,/g, "")) * 100));
  if (cents.length !== columns.length || cents.some((one) => one <= 0 || one > MONEY_MAX)) return [];
  const [good] = entriesOf(`${name} $1`, [{ cents: 100, from: name.length + 1, to: name.length + 3 }]);
  return good?.name ? cents.map((price, at) => ({ ...good, variant: columns[at], price })) : [];
}

/** What a name with no price on its line says: how it's sold and how much one is, taken out of it. */
function asNamed(said: string): Entry | undefined {
  const text = plain(said);
  return entriesOf(`${text} $1`, [{ cents: 100, from: text.length + 1, to: text.length + 3 }])[0];
}

/** "巴斯克 6寸/8寸 $45/$65": as many prices as there are kinds, in the same order. */
const PRICES_LAST = new RegExp(String.raw`(?:(?:ca|cad|c)? ?\$ ?|cad ?)?(?:${NUM}) ?(?:刀|加币|加元|元|块|\$|dollars?)?(?: ?[/|] ?(?:(?:ca|cad|c)? ?\$ ?|cad ?)?(?:${NUM}) ?(?:刀|加币|加元|元|块|\$|dollars?)?)+\s*$`, "i");
function byPairs(text: string, loose: boolean): Entry[] {
  const m = PRICES_LAST.exec(text);
  const head = m ? trimmed(text.slice(0, m.index).replace(/[(（]([^()（）]*\/[^()（）]*)[)）]\s*$/, " $1")) : "";
  if (!m || !head.includes("/") || !(loose || /[$刀元币块]|dollar|cad/i.test(m[0]))) return [];
  const cents = [...m[0].matchAll(new RegExp(NUM, "g"))].map(([n]) => Math.round(Number(n.replace(/,/g, "")) * 100));
  const [first, ...others] = head.split(/\s*\/\s*/);
  if (others.length + 1 !== cents.length || cents.some((one) => one <= 0 || one > MONEY_MAX)) return [];
  // (the first of them stands after the name, in as many words as the others are: "Kimchi 500 g/1 kg")
  const words = first.split(/[\s:：]+/), many = others[0].split(/\s+/).length;
  const [name, kind] = [words.slice(0, -many).join(" "), words.slice(-many).join(" ")];
  if (!name || [kind, ...others].some((one) => !one || Array.from(one).length > VARIANT_MAX)) return [];
  const [good] = entriesOf(`${name} $1`, [{ cents: 100, from: name.length + 1, to: name.length + 3 }]);
  return good?.name ? cents.map((price, at) => ({ ...good, variant: cut(shown([kind, ...others][at]), VARIANT_MAX), price })) : [];
}

/** The one number of a line, with a name before it and words behind. */
const MIDDLE = new RegExp(String.raw`^([^\d$¥]*[\p{L})] ?)(\d{1,3}(?:\.\d{1,2})?)(?![\d.]| ?(?:${WORD}|[寸吋点點號号月日天人位层%折年岁后前分小周度次家种款样场站楼]|(?:min(?:ute)?s?|hours?|hrs?|days?|weeks?|months?|years?|[ap]\.?m|people|persons?|ppl|per|guests?|stars?|degrees?|inch|cm|mm)(?![a-z])))[ ,]+[^\d]{2,}$`, "iu");
/** …which these words are not: "Only 20 spots left", "还剩 5 …". */
const NO_NAME = new RegExp(`^(?:${WAS}|${NOW}|just|about|up to|at least|over|还有|还剩|剩下?|只有?|共|一共|约|前|第|满|每)$`, "i");
/** "一只 $38" under "半只 $20": "1 只", what this one is called among the sizes. */
const WHOLE = new RegExp(String.raw`(?:(?<!\d)[一1]|\/|每|(?<![a-z])(?:an?|one|per) ) ?(${WORD})(?! ?\d)`, "i");
const wholeOf = (text: string): string => {
  const [, word] = WHOLE.exec(text) ?? [];
  return word ? `1 ${word.toLowerCase()}` : "";
};
const SIZE_OF = SIZE.source.slice(1, -1);
/** A name, then what it comes in, one after another ("烤鸭 半只/整只", "水饺（猪肉/韭菜）", "Duck: half / whole"). */
const LISTED = /^(.*?[\p{L}\d)])\s*[:(\s]\s*([^\s/|、():]+(?:\s*[/|、]\s*[^\s/|、():]+)+)\s*\)?$/u;
/** …a thing by what it's called, and not what some other thing may be: "辣度 微辣/中辣", "配 米饭/面". */
const A_THING = /(?:茶|咖啡|拿铁|[果豆橙]汁|酸奶|豆浆|蛋糕|[米发月炒煎锅]?[饼糕酥]|面包|包子?|馒头|饺子?|馄饨|云吞|汤圆|粽子?|[^汤锅]面|米[粉线]|[炒拌卤肉鸡牛鸭鱼虾煲盖][饭粉]|粥|[鸡鸭鹅鱼虾蟹]|[牛羊猪]?[肉腩]|排骨|香肠|[肉鱼虾牛]丸|豆[腐花]|[肉鸡牛羊]串|寿司|披萨|沙拉|布丁|慕斯|冰淇淋|雪糕|蛋挞|派|泡芙|饼干|曲奇|[香手工]皂|蜡烛|花束|手链|耳环)$|(?<![a-z])(?:teas?|coffees?|lattes?|juices?|smoothies|cakes?|cupcakes|breads?|buns?|cookies|pies?|tarts?|muffins?|scones?|dumplings?|wontons?|noodles?|soups?|congee|duck|chicken|beef|pork|fish|shrimp|ribs?|sushi|rolls?|pizzas?|salads?|yogurt|puddings?|mousse|ice cream|sandwich(?:es)?|wraps?|tacos?|soaps?|candles?|bagels?|donuts?)$/i;
/** "奶茶 原味/芋泥", with no price anywhere: a good, and what it comes in. */
const comesIn = (text: string): { name: string; kinds: string } | null => {
  const m = pricesIn(text, false).length || TITLE.test(text) || LIST_NAME.test(text) ? null : LISTED.exec(text);
  return m && A_THING.test(m[1].trim()) ? { name: m[1].trim(), kinds: m[2] } : null;
};
/** "红烧肉 15", "Banana bread - 18": a name and a number, and nothing more. */
const PLAIN_ONE = /^[^\d$¥,，。.!！?？;；]{2,28}?[\s:：=…\-–—|]+\d{1,3}(?:\.\d{1,2})?$/;
/** "鲜肉馄饨 9.99一袋 现包冷冻", "Lemon tart 26/box", "手工水饺 每袋20": …and what of. */
const SOLD_ONE = new RegExp(String.raw`^[^\d$¥,，。.!！?？;；]{2,28}?[\s:：=…\-–—|]+(?:(?:${NUM}) ?(?:\/|一|每) ?(?:${WORD})(?![\u3400-\u9fffa-z])|每 ?(?:${WORD}) ?(?:${NUM})$)`, "i");
const PAID = String.raw`(?:(?:ca|cad|c)? ?\$ ?(?:${NUM})(?![\d.])|(?<![\d.])(?:${NUM}) ?(?:刀|元|块钱?|加币|加元|\$(?!\d)))`;
const PAID_LOOSE = String.raw`(?:${PAID}|(?<![\d.])(?:${NUM})(?![\d.]))`;
/** "$16（小份） $27（大份）", "$5/6个 $9/12个", "$17 small, $29 large": a price with its size behind it. */
const [SIZED, SIZED_LOOSE] = [PAID, PAID_LOOSE].map((money) => new RegExp(String.raw`(${money})\s*(?:\(\s*(${SIZE_OF})\s*\)|[\/:]?\s*(${SIZE_OF})(?![\p{L}\d]))[\s,;、/|]*`, "giu"));
/** "$4/$7（小份/大份）" */
const SIZES_BEHIND = new RegExp(String.raw`(${PAID_LOOSE}(?:\s*\/\s*${PAID_LOOSE})+)\s*\(([^()]+\/[^()]+)\)\s*$`, "i");
/** "$5/$6 中/大杯" */
const SIZES_AFTER = new RegExp(String.raw`(${PAID_LOOSE}(?:\s*\/\s*${PAID_LOOSE})+)\s+((?:${SIZE_OF})(?:\s*\/\s*(?:${SIZE_OF}))+)\s*$`, "i");
/** The ways a price is said that the rest of this doesn't know, said the way it does. */
const SAID_PLAINLY: [RegExp, (...m: string[]) => string][] = [
  // "2块5": $2.50
  [new RegExp(String.raw`(?<![\d.])(\d{1,4})块([1-9])(?![\d.]| ?(?:${WORD}|[刀元$寸吋点點号號月日天人位层%折]))`, "g"), (_, whole, tenth) => `${whole}.${tenth}块`],
  // "$27 for a dozen"
  [/(?<=(?<![a-z])for )(?:an? |one )?dozen(?![a-z])/gi, () => "12 pcs"],
  // "two for $18", "only $20 for two", "$12 for 20 pcs": so many for so much
  [/(?<![a-z])(two|three|four|six|twelve)(?= for (?:ca|c)?\$ ?\d)/gi, (word) => String(numberOf(word))],
  [new RegExp(String.raw`(?:(?<![a-z])(?:only|just) )?((?:ca|c)?\$ ?(?:${NUM})) for (${MANY}(?: ?(?:${WORD}))?)(?![\p{L}\d])`, "giu"), (_, money, many) => `${numberOf(many) ?? many} for ${money}`],
  // "12.5（原价17）", "原价22 16.99": the number with no word of its own is what it costs now
  [new RegExp(String.raw`(?<![\d.$¥])(${NUM})(?=(?: ?(?:\/|一|每) ?(?:${WORD}))?(?: ?[,;(])? ?(?:${WAS}) ?[:=]? ?\$? ?(?:${NUM}) ?(?:刀|元|块)?(?: ?\/ ?(?:${WORD}))? ?\)?\s*$)`, "i"), (_, now) => `$${now}`],
  [new RegExp(String.raw`((?:${WAS}) ?[:=]? ?)\$? ?(${NUM}) ?(?:刀|元|块)?[ ,;]+(${NUM})(?=\s*$)`, "i"), (_, label, was, now) => `${label}$${was} $${now}`],
  // "12个/$15": so many for it
  [new RegExp(String.raw`(?<![\d.$¥])(\d{1,3} ?(?:${WORD})) ?\/ ?(?=(?:ca|c)?\$ ?\d)`, "gi"), (_, many) => `${many} `],
  // "20 pcs for $12", "small for $13", "Honey @ $18"
  [/(?<!(?:^|[^\p{L}\d])\d{1,3}) (?:for|@) ?(?=(?:ca|c)?\$ ?\d)/giu, () => " "],
];
/** …and where the line has no money sign. */
const SAID_BARE: typeof SAID_PLAINLY = [
  // "一磅15": by the pound
  [new RegExp(String.raw`(?<![第\d])(?:一|每) ?(磅|公斤|千克|斤|lb|kg) ?(${NUM})(?=\s*(?:$|[,;(]|\d{1,3} ?(?:${WORD})))`, "i"), (_, word, money) => `$${money}/${word} `],
  // "每袋20"
  [new RegExp(String.raw`(?<![第\d])每 ?(${WORD}) ?(${NUM})(?=\s*$)`, "i"), (_, word, money) => `$${money}/${word} `],
  // "22一袋", "22 一袋": so much for one; "4/6个": for six
  [new RegExp(String.raw`(?<![\d.$¥]|第|买|送)(${NUM}) ?(?:一|每) ?(${WORD})(?! ?\d+(?:\.\d+)?(?! ?(?:${WORD}|[\d.]))|[\u3400-\u9fff]?装)`, "gi"), (_, money, word) => `$${money}/${word} `],
  [new RegExp(String.raw`(?<![\d./$¥])(?!1\/[2348]|[23]\/[348])(${NUM}) ?\/ ?(\d{1,3} ?(?:${WORD}))(?=\s*$)`, "i"), (_, money, many) => `$${money}/${many}`],
  [new RegExp(String.raw`(?<![\d.$¥])(\d{1,3} ?(?:${WORD})) ?\/ ?(${NUM})(?=\s*$)`, "i"), (_, many, money) => `${many} $${money}`],
  // "27→21", "45起", "6 两磅装"
  [new RegExp(String.raw`(?<![\d.$¥])(${NUM}) ?→ ?(${NUM})(?![\d.])`), (_, was, now) => `$${was}→$${now}`],
  [new RegExp(String.raw`(?<![\d.$¥])(${NUM}) ?起(?=\s*(?:$|[,;)(]))`), (_, money) => `$${money}起`],
  [new RegExp(String.raw`^((?:\W?\d{1,2}[.):、] ?)?[^\d$¥]*[^\d$¥\s]\s?)(${NUM})(?= ${AMOUNT}\s*$)`, "i"), (_, name, money) => `${name}$${money}`],
];
/** "牛肉面 12/15", "Beef $12/15": a name, and what two of its sizes cost or more, the later ones with no sign. "周六取货 12/15" is a day, and "$20/50" so many for it. */
const PAIRED = new RegExp(String.raw`^(.*[\p{L})"'][\s:=…\-–—]*)(\$ ?)?(${NUM})((?: ?\/ ?(?:${NUM})){1,3})\s*$`, "iu");
const A_TIME = /周|週|星期|礼拜|日期|时间|[取提送到]货|自提|截|号|開|开团|(?<![a-z])(?:pick ?-?ups?|deliver\w*|closes?|order by|due|dates?|until|before|on|by|(?:mon|tues|wednes|thurs|fri|satur|sun)day|mon|tue|wed|thu|fri|sat|sun)(?![a-z])/i;
/** `month`: it may as well be a day, and this is the day's month */
function paired(full: string): { said: string; month: number; signed: boolean } | null {
  const [, name = "", sign, first = "", others = ""] = PAIRED.exec(full) ?? [];
  const costs = [first, ...others.split("/").slice(1)].map((n) => Number(n.replace(/,/g, "")));
  const way = Math.sign(costs[1] - costs[0]);
  if (!name || TITLE.test(name) || LIST_NAME.test(name) || A_TIME.test(name) || NOT_GOODS.test(name) || REACH.test(full) || NO_SUM.test(full) || costs.some((n, at) => n < 2 || (at > 0 && Math.sign(n - costs[at - 1]) !== way)) || !way || Math.max(...costs) > Math.min(...costs) * 2) return null;
  // ("12/15", "15/12")
  const [month, day] = costs[0] <= 12 ? costs : costs.slice().reverse();
  return { said: `${name}${costs.map((n) => `$${n}`).join("/")}`, month: costs.length === 2 && costs.every(Number.isInteger) && month <= 12 && day <= 31 ? month : 0, signed: !!sign };
}
function saidPlainly(line: string, loose: boolean): string {
  if (!/\d/.test(line)) return line;
  let said = (loose ? [...SAID_PLAINLY, ...SAID_BARE] : SAID_PLAINLY).reduce((text, [is, as]) => text.replace(is, as), line);
  // (sizes and what each costs in brackets behind the name)
  const inside = /\(([^()]*)\)\s*$/.exec(said);
  if (inside && pricesIn(inside[1], loose).length > 1 && !pricesIn(said.slice(0, inside.index), loose).length) said = `${said.slice(0, inside.index)} ${inside[1]}`;
  for (const behind of [SIZES_BEHIND, SIZES_AFTER]) said = said.replace(behind, (all, prices: string, sizes: string) => (prices.split("/").length === sizes.split("/").length ? `(${sizes}) ${prices}` : all)).trimEnd();
  // (one after the other, to the line's end)
  const sized = [...said.matchAll(loose ? SIZED_LOOSE : SIZED)];
  let from = said.length;
  let of = sized.length;
  while (of && sized[of - 1].index + sized[of - 1][0].length === from) from = sized[--of].index;
  return sized.length - of > 1 ? `${said.slice(0, from)} ${sized.slice(of).map((m) => `${m[2] ?? m[3]} ${m[1].trim()}`).join(" / ")}` : said;
}

/** "桂花糕：真材实料，老少皆宜", "Banana bread - made fresh every morning": its name, and what's said of it. Not where another one would be called the same. */
function shortNames(goods: PastedGood[]): PastedGood[] {
  const parted = goods.map(({ name }) => /^([\u3400-\u9fffa-z0-9 ]{2,16})：(?=.*，|.{6})(.+)$/iu.exec(name) ?? /^([^:,\u3400-\u9fff]{3,32}?)(?::| [-–—]) (?=(?:\S+ ){2}|[^,]+, )([^\u3400-\u9fff]{10,})$/u.exec(name));
  // ("招牌菜：外婆红烧肉配米饭": what comes first is no good's name)
  for (const [at, one] of parted.entries()) if (one && (PART.test(one[1].trim()) || LIST_NAME.test(one[1]) || TITLE.test(one[1]) || /^(?:招牌|特色|推荐|新品|例汤|今日|本周|每日|today|our|new)/i.test(one[1]))) parted[at] = null;
  const names = goods.map((good, at) => (parted[at]?.[1] ?? good.name).trim().toLowerCase());
  return goods.map((good, at) => {
    const [, name, said] = parted[at] ?? [];
    return !name || good.variant || names.filter((other) => other === names[at]).length > 1 ? good : { ...good, name: name.trim(), detail: cut([said.trim(), good.detail].filter(Boolean).join("\n"), DETAIL_MAX) };
  });
}

/** "粽子 $4 咸蛋黄", "粽子 $3 红枣": one name, and what's said of each tells them apart. (The same one, said again further down with other words, stays one.) */
function byWhatsSaid(goods: readonly PastedGood[]): PastedGood[] {
  const kinds = new Map<PastedGood, string>();
  for (const name of new Set(goods.map((good) => good.name))) {
    // (5kg and 10kg of it are told apart as they are)
    const same = goods.filter((good) => good.name === name && !good.variant);
    if (new Set(same.map((good) => good.pack)).size > 1) continue;
    const words = same.map((good) => good.detail.split("\n")[0]);
    const costs = new Set(same.map((good) => good.price)).size;
    const said = words.filter(Boolean).length;
    const near = goods.indexOf(same[same.length - 1]) - goods.indexOf(same[0]) === same.length - 1;
    if (same.length > 1 && new Set(words).size === words.length && said >= words.length - 1 && (costs > 1 || (near && said === words.length))) for (const [at, good] of same.entries()) kinds.set(good, words[at] || (CJK.test(name) ? "标准" : "Regular"));
  }
  return goods.map((good) => {
    const words = kinds.get(good);
    if (words === undefined) return good;
    // (more of them than an option's name holds: as many as fit, and all of them under it)
    if (Array.from(words).length > VARIANT_MAX) return { ...good, variant: cut(words, VARIANT_MAX + 1).replace(/[\s,，、](?:[^\s,，、]*)$/, "").trim().slice(0, VARIANT_MAX) };
    return { ...good, variant: words, detail: good.detail.split("\n").slice(1).join("\n") };
  });
}

function pass(lines: readonly string[], loose: boolean): Pasted {
  const fulls = lines.map((raw) =>
    saidPlainly(plain(raw.slice(0, 400)).replace(/\t/g, " ").replace(/\.{2,}|…+|·{2,}|_{2,}/g, " … ").replace(/(?<=[\u3400-\u9fffa-z)])~(?=\S)/gi, " - "), loose)
      // ("水饺 22/袋 2袋40": one for 22, and two for 40)
      .replace(/(?<![\d.])[$¥]?(\d+(?:\.\d+)?) ?\/ ?(袋|盒|包|箱|份|盘|个|只|条|斤|磅)[ ,，;；]*([2-9]|\d\d) ?(袋|盒|包|箱|份|盘|个|只|条|斤|磅) ?[$¥]?(\d+(?:\.\d+)?)(?![\d.]| ?[\u3400-\u9fffa-z/])/gi, (all, one: string, by: string, n: string, of: string, price: string) => (of === by && Number(price) > Number(one) && Number(price) <= Number(one) * Number(n) ? `$${one}/${by} ${n}${by}$${price}` : all))
      // ("水饺 50/袋 $22": so many in one; "水饺 22/袋 2袋40" and "18/portion 2 left" say its price there)
      .replace(/(?<![\d.$¥])(\d{1,3}) ?\/ ?(袋|盒|包|箱|份|盘|bag|box|pack|tray|jar|portion|serving|plate)(?![a-z])(?=\s*(?:[-–—:=]\s*)?(?:[$¥] ?\d|\d+(?:\.\d+)? ?(?:$|[刀元块塊/,，;；(（])))/gim, (_, n: string, by: string) => (CJK.test(by) ? `${n}个/${by}` : `${n} pcs/${by}`)).replace(AT_LEAST, "($1)").replace(/(?<![a-z\d])(?:half|1\/2|0\.5)(?: an?|-)? ?(?:dozen|doz|dz)(?![a-z])/gi, "6 pcs").replace(/^(\W*)(?:an? |one )?dozen (?=[a-z]{3})/i, "$112 pcs "),
  );
  // (one price on the line, or a before and a now: "一斤$145 半斤$75" says two things)
  for (const [at, full] of fulls.entries()) if (pricesIn(full, false).length === 1 || WAS_OR_NOW.test(full)) fulls[at] = full.replace(PER_FIRST, " $2/$1").replace(BY_WEIGHT, "$1/$2");
  // ("牛肉面 12/15" and "奶茶 5/6", where the numbers can't all be days. "列治文 12/13" and "本拿比 12/15" are)
  const pairs = fulls.map(paired);
  for (const signed of [true, false]) {
    const months = pairs.flatMap((pair) => (pair?.signed === signed ? [pair.month] : []));
    const apart = Math.max(...months) - Math.min(...months);
    if (signed ? months.length > 1 : months.includes(0) || (apart > 1 && apart < 11)) for (const [at, pair] of pairs.entries()) if (pair?.signed === signed) fulls[at] = pair.said;
  }
  // ("5袋以上$20/袋", "（2袋$40）", on a line of its own: said of the good above; "任选3盒$21" is of all of them)
  let on = -1;
  for (const [at, full] of fulls.entries())
    if (on >= 0 && full && full.length < 40 && !/^\W*(?:任|any |mix )/i.test(full) && !full.replace(SO_MANY, "").trim() && besides(`${fulls[on]} ${full}`, loose)) [fulls[on], fulls[at]] = [`${fulls[on]} ${full}`, ""];
    else on = full ? at : -1;
  const signed = !loose && fulls.some(hasSign);
  const counted = new Set<number>();
  for (const [at, full] of fulls.entries()) if (Number(NO_DOT.exec(full)?.[1]) === counted.size + 1) counted.add(at);
  let columns: string[] = [];
  /** A line with no number before it, read as goods; `bare`: a number in it with no money sign may be one. */
  const reading = (line: string, bare: boolean) => {
    const several = besides(line, bare);
    const text = several?.main ?? line;
    const money = several?.prices ?? (text ? pricesIn(text, bare) : []);
    const all = !money.length && signed && !bare ? pricesIn(text, "cents") : money;
    // ("跨年菜单 12.31": the day it's for)
    const prices = all.length === 1 && MENU_LAST.test(trimmed(text.slice(0, all[0].from))) && /^(?:1[0-2]|0?[1-9])\.(?:[12]\d|3[01]|0?[1-9])$/.test(text.slice(all[0].from, all[0].to).trim()) ? [] : all;
    const name = prices.length ? trimmed(text.slice(0, prices[0].from)) : "";
    const not = prices.length > 0 && ((!several && !/^[\d二两三四五六七八九十]/.test(text) && !text.replace(SO_MANY, "").trim()) || NOT_GOODS.test(name) || NOT_NAMES.test(name) || MORE.test(name) || saysCloses(name) || /\+\s*$/.test(text.slice(0, prices[0].from)) || (!name && NOT_GOODS.test(text)) || NOT_AFTER.test(text.slice(prices[0].to)));
    const read = prices.length && !not ? led(entriesOf(text, prices)) : { entries: [], part: "" };
    const last = read.entries.at(-1);
    if (last && several) last.detail = cut([last.detail, ...several.notes].filter(Boolean).join(CJK.test(last.name) ? "，" : ", "), DETAIL_MAX);
    return { text, ...read, not };
  };
  const rows = lines.map((raw, at) => {
    const heads = columnsIn(fulls[at]);
    if (heads.length && fulls.slice(at + 1).some((full) => byColumns(full, heads).length)) {
      columns = heads;
      return { raw: raw.trim(), no: null, mark: "", text: "", entries: [], part: "", not: false };
    }
    const full = counted.size > 2 && counted.has(at) ? fulls[at].replace(NO_DOT, "$1. ") : fulls[at];
    const { no, text: line } = unnumbered(full);
    const across = [byColumns(line, columns), byPairs(line, loose)].find((some) => some.length) ?? [];
    if (across.length) return { raw: raw.trim(), no, mark: no !== null ? "no" : "", text: line, entries: across, part: "", not: false };
    // how its line begins: by number, with a dot, with a picture
    return { raw: raw.trim(), no, mark: no !== null ? "no" : markOf(raw), ...reading(line, loose) };
  });
  // (a line that forgot its sign, "Scones 12" between "Egg tart $2.75" and "Pie $18": written as they are, and about as much)
  const costs = rows.flatMap((row) => row.entries.map((one) => one.price));
  const [low, high] = [Math.min(...costs) / 3, Math.max(...costs) * 3];
  // ("蛋挞 14 猪肉白菜馅", where no line has a sign: the one number in it is its price, if more of them go so or the others' prices are like it)
  if (loose) {
    const some = rows.flatMap((row) => {
      const m = row.entries.length || row.not || NOT_GOODS.test(row.text) || REACH.test(row.text) || NO_SUM.test(row.text) ? null : MIDDLE.exec(row.text);
      return m && !NO_NAME.test(m[1].trim()) ? [{ row, cents: Number(m[2]) * 100, text: `${m[1]}$${row.text.slice(m[1].length)}` }] : [];
    });
    for (const { row, cents, text } of some) if (some.length > 1 || (costs.length > 1 && cents >= low && cents <= high)) Object.assign(row, reading(text, true));
  }
  const usual = rows.filter((row) => row.entries[0]?.name).map((row) => row.mark);
  if (signed && usual.length > 1)
    for (const row of rows) {
      if (row.entries.length || row.not || !row.text || !(PLAIN_ONE.test(row.text) || SOLD_ONE.test(row.text) || usual.every((mark) => mark === row.mark)) || NOT_GOODS.test(row.text.replace(LEAST_OF, "")) || REACH.test(row.text) || NO_COST.test(row.text)) continue;
      const so = limits(row.text);
      if ((so.stock !== null || so.perBuyer !== null) && !pricesIn(so.text, true).length) continue;
      const again = reading(saidPlainly(row.text, true), true);
      if (!again.not && again.entries.length && again.entries.every(({ price }) => price >= low && price <= high)) Object.assign(row, again);
    }
  // (one good a line, as the rest of them: "Tamales Pork $3 / Cheese $3.5" is one, and "凉皮微辣 9 / 特辣 9.5")
  const several = rows.filter((row) => new Set(row.entries.map((one) => one.name)).size > 1);
  if (rows.filter((row) => row.entries.length).length > several.length * 2) for (const row of several) row.entries = asKinds(row.entries);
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
      // (the first line of a list, before any good: what it calls itself, unless that's a good with no price, or one that couldn't be made out)
      if (!goods.length && !title && !comesIn(one.text) && !(/[\p{L})]\s*\d{1,3}(?:\s*[-~–/]\s*\d{1,3})+$/u.test(one.text) && !TITLE.test(one.text) && !LIST_NAME.test(one.text) && !A_TIME.test(one.text))) title = cut(one.text, 40);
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
    const so = limits(said);
    if (!trimmed(so.text) && (so.stock !== null || so.perBuyer !== null)) {
      good.stock ??= so.stock;
      good.perBuyer ??= so.perBuyer;
      return;
    }
    const spec = SPEC.exec(said)?.[1] ?? said;
    const allergens = ALLERGENS.exec(said);
    if (allergens) good.allergens = cut(shown(trimmed(allergens[1])), 120);
    else if (!good.pack && PHRASE_ALL.test(spec)) {
      const sold = soldBy(amountsIn(spec));
      good.unit ??= sold.unit;
      good.pack = sold.pack;
    } else good.detail = cut([good.detail, shown(said)].filter(Boolean).join("\n"), DETAIL_MAX);
  };
  /** A line under a good that's what the sizes under it are of ("Pho", then "Sm $13 Lg $15"), and says nothing of that good. */
  const namesNext = (at: number, good: PastedGood): boolean => {
    const [next, then] = [rows[at + 1]?.entries ?? [], rows[at + 2]?.entries ?? []];
    if (SIZE.test(good.variant) || /\d/.test(good.variant) || !next[0] || next[0].name) return false;
    // ("东北大米", then "5kg $28", "10kg $52")
    if (!next[0].variant) return !!next[0].pack && (next.length > 1 || (!!then[0] && !then[0].name && !!then[0].pack));
    if (good.variant) return false;
    return next.length > 1 || (!!then[0] && (then[0].name ? !/\d/.test(next[0].variant) : !!then[0].variant));
  };
  /**
   * Numbered from one again, and still goods: one number for all the sizes of a thing, a part under a heading of its own
   * ("【汤】", then "1. …"), or more of them with a price each and none of the goods before in them. Else it's who wants what.
   */
  const goesOn = (from: number): boolean => {
    const before = rows.slice(0, from).filter((row) => row.text);
    const over = before[before.length - 1]?.text ?? "";
    if (!priced(rows[from]) && !kindsUnder(from) && rows[from + 1]?.entries.length !== 1) return false;
    if (before.filter((row) => row.no !== null).pop()?.no === 1 || headIn(over) || PART.test(trimmed(over))) return true;
    const bits = goods.flatMap(({ name }) => (CJK.test(name) ? Array.from(name).slice(1).map((ch, at) => Array.from(name)[at] + ch) : name.toLowerCase().split(/[^a-z]+/).filter((word) => word.length > 3)));
    const rest = rows.slice(from).filter((row) => row.no !== null);
    return rest.every((row) => priced(row) && !bits.some((bit) => row.text.toLowerCase().includes(bit)));
  };
  const priced = (row: (typeof rows)[number] | undefined): boolean => !!row?.entries.length && row.entries.some((one) => one.name || one.variant || one.pack);
  const marks = new Map<string, number>();
  for (const [at, row] of rows.entries()) if (row.mark && (row.entries.length || (priced(rows[at + 1]) && !rows[at + 1].mark))) marks.set(row.mark, (marks.get(row.mark) ?? 0) + 1);
  /** What stands under this line is kinds or sizes of something, by what it's called: 原味, 6寸, Half; not 红烧肉 under a heading. */
  const kindsAt = (at: number): boolean => {
    let to = at + 1;
    while (priced(rows[to]) && !rows[to].mark) to++;
    const names = rows.slice(at + 1, to).flatMap((row) => row.entries.map((one) => one.name));
    return names.length > 1 && names.every((name) => !name || KINDISH.test(name) || SIZE.test(name) || (CJK.test(name) ? Array.from(name).length <= 2 : /^[a-z]{2,10}$/i.test(name)));
  };
  /** "2. 奶茶", and under it, with no mark of their own, "原味 $5", "芋泥 $6": how many lines are its. */
  const kindsUnder = (at: number): number => {
    const { mark, entries, text, not } = rows[at];
    // (…nor is "* Raw honey - 20" what the line under it is a kind of: it forgot its sign)
    if (TITLE.test(text) || LIST_NAME.test(text) || NOT_HEAD.test(text) || /\p{L}\s*[-–—:=.…]*\s*\d{1,3}(?:\.\d{1,2})?$/u.test(text)) return 0;
    if (!mark && !entries.length && !not && text && !headIn(text) && !NOT_GOODS.test(text) && !REACH.test(text) && Array.from(trimmed(text)).length <= 12) {
      let to = at + 1;
      while (priced(rows[to]) && !rows[to].mark && rows[to].entries.length === 1) to++;
      const names = rows.slice(at + 1, to).map((row) => row.entries[0].name);
      const kind = (name: string) => KINDISH.test(name);
      // ("奶茶", then "原味 $5", "芋泥 $6", and nothing longer before the next line with no price)
      if (names.length > 1 && names.some(kind) && names.every((name) => kind(name) || (name && Array.from(name).length <= 3))) return names.length;
      const only = names.findIndex((name) => !kind(name));
      return (only < 0 ? names.length : only) > 1 ? only : 0;
    }
    // (a picture may stand before a heading as well, and a part's name isn't what its goods are: but 奶茶 is, over 原味 and 芋泥)
    const what = trimmed(text);
    const part = PART.test(what) && !(IN_KINDS.test(what) && !rows[at + 1]?.entries.some((one) => one.name.toLowerCase().includes(what.toLowerCase().replace(/s$/, ""))));
    if (!mark || entries.length || not || part || (marks.get(mark) ?? 0) < 2 || (mark === "picture" && !rows.some((row) => row.mark === mark && row.entries.length) && !kindsAt(at)) || headIn(text) || NOT_GOODS.test(text) || REACH.test(text) || Array.from(trimmed(text)).length > 40) return 0;
    let to = at + 1;
    while (priced(rows[to]) && !rows[to].mark) to++;
    return to - at - 1;
  };
  // ("【鲜肉馄饨】", a line about it, "价格14刀", and so on for every one of them: those are the goods' names, and no sections)
  const inBrackets = rows.flatMap((row, at) => (row.no === null && !row.entries.length && headIn(row.text) ? [at] : []));
  const each = inBrackets.map((at, n) => ({ at, under: rows.slice(at + 1, inBrackets[n + 1] ?? rows.length).filter((row) => row.text && !row.not) })).filter(({ under }) => under.some((row) => row.entries.length));
  const bracketed = new Set(each.length > 1 && each.every(({ at, under }) => !PART.test(headIn(rows[at].text)) && !under[0].entries.length && under.filter((row) => row.entries.length).length === 1 && under.every((row) => row.entries.length < 2 && !row.entries[0]?.name)) ? each.map(({ at }) => at) : []);
  /** "红烧肉", and under it "小份 $12", "大份 $18": how many of them, whatever good comes right after. */
  const sizesUnder = (at: number): number => {
    const { mark, entries, text, not } = rows[at];
    if (mark || entries.length || not || !text || headIn(text) || TITLE.test(text) || LIST_NAME.test(text) || NOT_GOODS.test(text) || REACH.test(text) || PART.test(trimmed(text)) || Array.from(trimmed(text)).length > 40) return 0;
    let to = at + 1;
    while (rows[to]?.entries.length === 1 && !rows[to].mark && (rows[to].entries[0].name ? SIZE.test(rows[to].entries[0].name) : rows[to].entries[0].variant || rows[to].entries[0].pack)) to++;
    return to - at > 2 ? to - at - 1 : 0;
  };
  /** "烤鸭 半只/整只", "水饺（猪肉/韭菜）": a name with what it comes in, and a line for each under it: its name without them, and those lines' goods. */
  const listedUnder = (at: number): { name: string; kinds: Entry[] } | null => {
    const { entries, text, not } = rows[at];
    const m = entries.length || not ? null : LISTED.exec(text);
    if (!m || TITLE.test(m[1]) || LIST_NAME.test(m[1]) || NOT_GOODS.test(m[1]) || REACH.test(text)) return null;
    const own = (words: string) => words.replace(/\s+/g, "").toLowerCase();
    const comes = new Set(m[2].split(/[/|、]/).map(own));
    const kinds: Entry[] = [];
    for (let row = rows[at + 1]; row?.entries.length === 1 && !row.mark; row = rows[at + 1 + kinds.length]) {
      const [good] = row.entries;
      const said = good.name || good.variant || good.pack;
      // ("Original $5" is one of them too, whatever the word says of a price elsewhere)
      const kind = said || (/^[\p{L} ]+/u.exec(row.text)?.[0].trim() ?? "");
      if (!comes.delete(own(kind))) break;
      kinds.push(said ? good : { ...good, name: kind });
    }
    return kinds.length > 1 ? { name: m[1], kinds } : null;
  };
  let skip = 0;
  /** what stands above was a good and its kinds, whatever the rest of the list is like */
  let told = false;
  for (const [at, row] of rows.entries()) {
    if (at < skip) continue;
    // (a line between the name and its sizes is said of it: the name is the one above)
    const listed = listedUnder(at);
    const under = listed?.kinds.length ?? ((above.every((one) => one.head) && sizesUnder(at)) || kindsUnder(at));
    if (under && !(row.no === 1 && goods.length && (numbered || joining) && !goesOn(at))) {
      drop();
      const text = trimmed(unTagged(listed?.name ?? row.text));
      const own = asNamed(text);
      const name = own?.name || cut(shown(text), NAME_MAX);
      const kinds = listed?.kinds ?? rows.slice(at + 1, at + 1 + under).flatMap((one) => one.entries);
      for (const one of kinds)
        // (one line under it, in so many words, is what it is; more than one are what it comes in)
        put(kinds.length > 1 || one.variant ? { ...one, name, variant: cut([one.name, one.variant].filter(Boolean).join(" ") || one.pack, VARIANT_MAX), detail: [own?.detail, one.detail].filter(Boolean).join("\n"), unit: one.unit ?? own?.unit ?? null, pack: one.name || one.variant ? one.pack || (own?.pack ?? "") : (own?.pack ?? "") } : { ...one, name, detail: [one.name, one.detail].filter(Boolean).join("\n"), unit: one.unit ?? own?.unit ?? null, pack: one.pack || (own?.pack ?? "") });
      lastMark = row.mark;
      lastName = name;
      told = true;
      apart = false;
      if (row.no !== null) numbered = true;
      skip = at + 1 + under;
      continue;
    }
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
    if (row.no === 1 && goods.length && (numbered || joining) && !goesOn(at)) {
      // (nothing with a price on it goes without a word)
      left.push(...rows.slice(at).filter((one) => one.entries.length).map((one) => one.raw));
      break;
    }
    if (row.entries.length) {
      told = false;
      const [first] = row.entries;
      if (!first.name && first.variant && row.entries.length === 1 && above.length === 1 && !/\d|[份只杯盒碗瓶]$/.test(first.variant) && rows[at + 1]?.entries[0]?.name) [first.name, first.variant] = [first.variant, ""];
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
        const under = section;
        if (row.part) heads.add((section = cut(row.part, SECTION_MAX)));
        for (const entry of row.entries) put(entry);
        section = under;
      } else if (above.length) {
        // ("Drinks:", "Focaccia", "Half $9": the name is what stands under the heading)
        if (above[0].head && above.length > 1) above.shift();
        // ("本周菜单" on the first line, and the first good right under it)
        while (!goods.length && above.length > 1 && !above[0].head && (MENU_LAST.test(above[0].text) || TITLE.test(above[0].text))) {
          const [own] = above.splice(0, 1);
          if (title) left.push(own.raw);
          else title = cut(own.text, 40);
        }
        const [name, ...more] = above;
        lastName = cut(name.text, NAME_MAX);
        if (name.head) {
          // "【巴斯克蛋糕】" with only prices under it is the good's name
          heads.delete(section);
          section = goods.at(-1)?.section ?? "";
        }
        above = [];
        const own = asNamed(name.text);
        if (own?.name && !own.variant) lastName = own.name;
        for (const entry of row.entries) put({ ...entry, name: entry.name || lastName, ...(own?.name === lastName && { unit: entry.unit ?? own.unit, pack: entry.pack || own.pack, detail: [own.detail, entry.detail].filter(Boolean).join("\n") }) });
        for (const one of more) tell(goods[goods.length - row.entries.length], one.text);
      } else if (lastName && goods.length > 1 && goods.at(-1)!.name !== goods.at(-2)!.name && /^(?:any |mix(?: and match)? )?\d{1,2} for\b|^(?:任选|任意|混搭|随便)/i.test(row.text)) {
        left.push(row.raw);
      } else if (lastName) {
        const before: PastedGood | undefined = goods.at(-1);
        for (const entry of row.entries) put({ ...entry, name: entry.name || lastName, variant: entry.variant || entry.pack || wholeOf(row.text) || String(goods.filter((one) => one.name === lastName).length + 1), ...(entry.variant ? {} : { pack: "" }) });
        // (the one before it has a size too, or it couldn't be told from this one)
        if (before && !before.variant) {
          before.variant = before.pack || (CJK.test(before.name) ? "标准" : "Regular");
          before.pack = "";
        }
      } else left.push(row.raw);
      if (row.no !== null) numbered = true;
      continue;
    }
    if (row.not || NOT_GOODS.test(row.text) || REACH.test(row.text) || NO_PRICE.test(row.text) || saysTerms(row.raw)) {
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
    if (good && NOTE_MARK.test(row.raw)) {
      tell(good, said);
      continue;
    }
    const follows = rows[at + 1];
    // ("🍰 甜品 🍰", "点心": a part of the menu by its name, with goods after it)
    const head = row.no !== null ? "" : headIn(row.text) || ((PART.test(said) || said.split(IN_TWO).some((one) => PART.test(one))) && priced(follows) && !!follows.entries[0]?.name ? said : "") || (bareHeads && !row.mark && SHORT_HEAD.test(said) && !NOT_HEAD.test(said) && follows?.mark && follows.entries[0]?.name ? said : "");
    if (head && bracketed.has(at)) {
      drop();
      over();
      above = [{ text: head, raw: row.raw }];
      continue;
    }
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
    // ("奶茶 原味/芋泥" under "奶茶 $5" is what that comes in; under another good, it's a good with no price)
    const kinds = good && comesIn(said);
    if (good && kinds && kinds.name.toLowerCase() === good.name.toLowerCase() && !good.variant) {
      tell(good, kinds.kinds);
      continue;
    }
    // a line under a good is said of it; one that begins as the goods do is another, with no price, and so is a name with a number that's too much or too little to be one, or a day
    if (good && ((inline && row.mark && row.mark === lastMark) || (inline && (!!kinds || /^[^\d$¥]{2,20}\d{1,3}(?:\/\d{1,3})+$/.test(said) || (PLAIN_ONE.test(said) && !NO_COST.test(said) && !namesNext(at, good) && limits(said).stock === null && limits(said).perBuyer === null))))) {
      left.push(row.raw);
      over();
    } else if (good && (inline || told) && !namesNext(at, good)) tell(good, said);
    else above.push({ text: SPEC.test(said) || ALLERGENS.test(said) ? said : shown(said), raw: row.raw });
  }
  drop();
  // one heading alone is the shop's name or the list's, not a section of it
  const parts = new Set(goods.map((good) => good.section).filter(Boolean));
  if (parts.size < 2 && bare && !title) title = cut((bare as { text: string }).text, 40);
  const once: PastedGood[] = [];
  for (const good of byWhatsSaid(goods)) {
    // (said again: the later one stands. At another price it's another size, or the earlier is shown as left out)
    const again = once.findIndex((one) => one.name === good.name && one.variant === good.variant && (one.pack === good.pack || (one.price === good.price && (!one.pack || !good.pack))));
    const [before] = again < 0 ? [] : once.splice(again, 1);
    if (before && before.price !== good.price) left.push(`${[before.name, before.variant, before.pack].filter(Boolean).join(" ")} $${(before.price / 100).toFixed(2).replace(/\.00$/, "")}`);
    once.push({ ...good, section: heads.size > 1 && parts.size > 1 ? cut(good.section, SECTION_MAX) : "", pack: good.pack || (before?.pack ?? ""), detail: before && good.detail && before.detail && !good.detail.includes(before.detail) ? cut(`${before.detail}\n${good.detail}`, DETAIL_MAX) : good.detail || (before?.detail ?? "") });
  }
  return { goods: shortNames(noTwoAlike(asOptions(once).flatMap(inKinds))).slice(0, ITEMS_MAX), title, left: left.filter((line) => /[\p{L}\d]/u.test(line)) };
}

// ---------- words read off a picture ----------

/** A price with nothing else on its line: "$18", "18 刀", "$24/袋". */
const MONEY_SAID = String.raw`(?:(?:(?:ca|cad|c|us|usd) ?)?[$¥] ?(?:${NUM})|cad ?(?:${NUM})|(?:${NUM}) ?(?:\$|刀|蚊|加币|加元|加幣|元|圆|圓|块|cad|dollars?))`;
const PRICE_ALONE = new RegExp(String.raw`^[^\p{L}\d$¥]*(?:(?:每|一) ?(?:${WORD}) ?)?${MONEY_SAID}(?: ?(?:${PER}|\/ ?[a-z]{2,12}|per [a-z]{2,12}|一 ?(?:${WORD})))? ?起?[^\p{L}\d]*$`, "iu");
/** "原价$30，现价$25", "reg $15 → $12". */
const TWO_ALONE = new RegExp(String.raw`^[^\p{L}\d$¥]*(?:(?:${WAS})\s*[:=]?\s*(?:${NUM})(?: ?(?:\$|刀|元|块))?|(?:(?:${WAS})\s*[:=]?\s*)?${MONEY_SAID})[\s,;/]*(?:(?:${NOW})\s*[:=]?|→|->)\s*(?:(?:每|一) ?(?:${WORD}) ?)?(?:${MONEY_SAID}|(?:${NUM}))(?: ?(?:${PER}|一 ?(?:${WORD})))?[^\p{L}\d]*$`, "iu");
const NUMBER_ALONE = new RegExp(`^(?:${NUM})$`);
/** …or by what it's for, with no money sign: "18/份". */
const EACH_ALONE = new RegExp(`^(?:${NUM}) ?(?:${PER})$`, "iu");
/** What menus call their parts, where one stands on a line of its own over the first of its goods. */
const PART = new RegExp(
  `^(?:(?:招牌|特色|家常|私房|今日|精选)?(?:热菜|凉菜|冷菜|冷盘|前菜|头盘|开胃菜|主菜|大菜|小菜|小炒|炒菜|素菜|蔬菜|青菜|荤菜|肉类|海鲜|河鲜|鱼类|汤|汤类|汤羹|煲类|砂锅|火锅|烧烤|烤串|卤味|卤菜|烧腊|点心|小吃|早餐|早点|午餐|晚餐|套餐|主食|盖饭|饭类|面食|面类|粉面|粥类|甜品|甜点|糖水|蛋糕|面包|饼干|西点|烘焙|咖啡|茶|奶茶|果茶|饮料|饮品|酒水|果汁|冰品|水果|零食|酱料|冷冻|半成品|其他|其它)|招牌|招牌菜|特色菜|家常菜|推荐` +
    `|(?:house |chef'?s )?(?:appetizers?|starters?|small plates|mains?|main dishes|entr[eé]es?|soups?|salads?|noodles?|rice(?: dishes)?|congee|dim sum|hot pot|bbq|seafood|meats?|poultry|vegetables?|vegetarian|sides?|side dishes|desserts?|sweets|cakes|breads?|pastries|cookies|drinks?|beverages?|coffee|teas?|bubble tea|milk tea|juices?|smoothies|specials?|combos?|sets|set meals|breakfast|lunch|dinner|sandwiches|burgers|others?|extras?))$`,
  "i",
);
/** What a list of goods is called: "本周团购清单", "This week's menu". */
const MENU_LAST = /(?:菜单|菜單|菜牌|餐单|餐單|价目表?|價目表?|预告|預告|上新|开团|開團|团购|團購|清单|清單|接[龙龍]|跨年|元旦|menu|list)$/i;
const LIST_NAME = /本周|今日|周[一二三四五六日天]|预告|上新|开团|团购|清单|预订|接龙|this week|pre-?order|bake sale|\bmenu\b/i;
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
const markOf = (raw: string): "no" | "dot" | "picture" | "" => (unnumbered(plain(raw)).no !== null ? "no" : /^\s*[·•●○▪◆◇■□★☆※\-–—*]/.test(raw) ? "dot" : /^\s*(?!\d)\p{Extended_Pictographic}/u.test(raw) ? "picture" : "");
function fromPicture(lines: readonly string[]): { lines: string[]; lost: string[]; uneven?: Pasted["uneven"] } | null {
  const rows = lines.map((raw): Seen => ({ raw: raw.trim(), text: plain(raw.slice(0, 400)) }));
  const priced = rows.some(({ text }) => hasSign(text));
  const numbers = rows.flatMap(({ text }) => (NUMBER_ALONE.test(text) ? [Number(text.replace(/,/g, ""))] : []));
  // ("1", "2", "3" down the side count the goods: they're no prices)
  const counted = numbers.length > 1 && numbers.every((n, at) => at === 0 || n === numbers[at - 1] + 1);
  // ("15/盒" on some of them: "28" is a price as well)
  const each = rows.filter(({ text }) => EACH_ALONE.test(text)).length;
  // (nor is "原价30 特价25/份", under its name, a line that says they don't go so)
  const both = rows.filter(({ text }) => TWO_ALONE.test(text)).length;
  const bare = !priced && !counted && numbers.length > 1 - Math.min(each, 1) && (numbers.length + each + both) * 4 >= rows.filter(({ text }) => text).length;
  const kindOf = ({ raw, text }: Seen): "price" | "words" | "count" | "other" | "none" =>
    !raw ? "none"
    : !text ? "count"
    : PRICE_ALONE.test(text) || TWO_ALONE.test(text) || EACH_ALONE.test(text) || (bare && NUMBER_ALONE.test(text)) ? "price"
    : NUMBER_ALONE.test(text) ? "count"
    : NOTE_MARK.test(raw) ? "other"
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
  const cost = ({ text }: Seen): string => (NUMBER_ALONE.test(text) || EACH_ALONE.test(text) ? `$${text}` : text);
  const good = ([name, ...more]: readonly Seen[], price: Seen) => out.push(`${name.raw} ${cost(price)}`, ...more.map((one) => one.raw));
  /** What the list calls itself, over the first of its goods: a line of its own. */
  const titled = (list: readonly Seen[], n = 1): Seen[] => {
    out.push(...list.slice(0, n).map((one) => one.raw), "");
    return list.slice(n);
  };
  // ("🥟 蛋挞", "$2.5", "口感酥脆", "🥟 水饺": the line with the goods' mark is a name, and what stands before it is said of the one before)
  const paid = blocks.flatMap((block) => ("as" in block || !block.costs.length || !block.names.length ? [] : [block]));
  const mark = ["no", "dot", "picture"].find((one) => paid.length > 1 && paid.filter(({ names }) => names.some(({ raw }) => markOf(raw) === one)).length > paid.length * 0.6);
  const last = blocks[blocks.length - 1];
  // (…or with no marks: one line, a price, and two lines over each price after it, and one more at the end)
  const after = !mark && paid.length > 2 && paid[0].names.length <= 2 && paid.slice(1).every(({ names }) => names.length === 2) && !("as" in last) && !last.costs.length && last.names.length === 1;
  let first = true;
  for (const block of blocks) {
    if ("as" in block) {
      out.push(block.as.raw);
      continue;
    }
    const { costs: asked } = block;
    let said = block.names;
    const named = !asked.length ? 0 : mark ? said.findIndex(({ raw }) => markOf(raw) === mark) : after && !first ? 1 : 0;
    if (named > 0) {
      const over = said.slice(0, named);
      if (first || !over.some((one) => heading(one))) {
        out.push(...over.map(({ raw }) => raw), ...(first ? [""] : []));
        said = said.slice(named);
      }
    }
    if (!asked.length) out.push(...said.map((one) => one.raw), "");
    else if (!said.length) lost.push(...asked.map((one) => one.raw));
    else if (asked.length === 1) {
      let rest = said;
      if (first && rest.length > 1 && !heading(rest[0])) {
        // (it stands over a heading, reads as one, or is the one line more than the other goods have)
        const part = rest.slice(0, -1).findIndex((one) => heading(one));
        if (part > 0) rest = titled(rest, part);
        else if (TITLE.test(rest[0].text) || LIST_NAME.test(rest[0].text) || (rest.length === usual + 1 && singles.length > 2)) rest = titled(rest);
        if (rest.length > usual + 1 && singles.length > 2) rest = titled(rest, rest.length - usual);
      }
      // (奶茶, a line about it and its price, where every good has a line about it: no heading)
      while (rest.length > 1 && heading(rest[0]) && !(usual > 1 && singles.length > 2 && rest.length === usual && IN_KINDS.test(trimmed(rest[0].text)))) {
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
    if (asked.length) first = false;
  }
  return { lines: out, lost, uneven };
}

/** Read a pasted list into goods. */
export function readList(text: string): Pasted {
  // (as much as fits, and no row cut in two)
  const table = text.includes("\t") ? readTable(text.slice(0, text.length > TABLE_MAX ? text.lastIndexOf("\n", TABLE_MAX) : undefined).split(/\r?\n/)) : null;
  return table ?? withPictures(readLines(text), text);
}
/** A list that's no table, out of a file with pictures in it: each goes with the good on its line; one with a line to itself, with the good on the next line, or on the one before where they all come after their goods. */
function withPictures(got: Pasted, text: string): Pasted {
  const lines = text.slice(0, PASTE_MAX).split(/\r?\n/).map((line) => ({ picture: Number(/〔(\d{1,3})〕/.exec(line)?.[1] ?? 0), said: plain(unmarked(line)).replace(/\s+/g, " ").trim().toLowerCase() })).filter(({ picture, said }) => picture || said);
  if (!lines.some(({ picture }) => picture)) return got;
  const goodOn = (said: string): string => got.goods.map((good) => good.name).filter((name) => said.includes(name.toLowerCase())).sort((a, b) => b.length - a.length)[0] ?? "";
  const names = (by: 1 | -1) => new Map(lines.flatMap(({ picture, said }, at): [string, number][] => {
    const name = picture ? goodOn(said || (lines[at + by]?.picture ? "" : (lines[at + by]?.said ?? ""))) : "";
    return name ? [[name, picture]] : [];
  }).reverse());
  const [after, before] = [names(1), names(-1)];
  const of = before.size > after.size ? before : after;
  return { ...got, goods: got.goods.map((good) => (of.has(good.name) ? { ...good, picture: of.get(good.name) } : good)) };
}
/** …one that's no table. */
function readLines(text: string): Pasted {
  let lines = unmarked(text).slice(0, PASTE_MAX).split(/\r?\n|\u2028|\u2029/);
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
  // no money sign on most of them, or on some: the number a line ends with is its price, where that's how the list goes
  const bare = pass(lines, true);
  // (no sign anywhere but on what bringing it costs, "原价22 特价18" one of them or not)
  if (bare.goods.length && !lines.some((line) => hasSign(plain(line)))) return bare;
  const known = new Set(read.goods.map((good) => good.name));
  const more = new Set(bare.goods.map((good) => good.name).filter((name) => !known.has(name))).size;
  return !read.goods.length || (more > 1 && more * 4 >= full) ? bare : read;
}

/** A file's text without the marks of its pictures. */
export const unmarked = (text: string): string => text.replace(PICTURE, "");
/** Which of a file's pictures some good has; a shop's logo and the like are nobody's. */
export const picturesOf = (goods: readonly PastedGood[]): number[] => [...new Set(goods.flatMap((good) => good.picture ?? []))].sort((a, b) => a - b);
/** A file's text with the marks of these pictures alone, numbered from 1 again. */
export const remarked = (text: string, kept: readonly number[]): string =>
  text
    .replace(PICTURE, (_, n: string) => (kept.includes(Number(n)) ? `〔${kept.indexOf(Number(n)) + 1}〕` : ""))
    .split("\n")
    .filter((line) => line.trim())
    .join("\n");

/** What a list calls the shop it's from ("【阿婆私房菜】本周六自提"), or itself; "" for neither. */
export function listName(text: string): string {
  for (const raw of unmarked(text).slice(0, PASTE_MAX).split(/\r?\n/).slice(0, 4)) {
    const line = plain(raw);
    const m = /【([^】]{2,16})】|「([^」]{2,16})」/.exec(line);
    const said = m && trimmed(unTagged(`【${m[1] ?? m[2]}】`));
    if (said && !NOT_GOODS.test(said) && !pricesIn(line, false).length) return shown(said);
  }
  // ("阿梅的家常菜 价目表", "Granny's Kitchen menu": whose it is, not what it is; "周末菜单" is all it says)
  const { title } = readList(text);
  const [, whose = ""] = /^(.{2,}?)(?:\s+\S{0,6}?(?:[价價][目格]表|[报報][价價][单單表]|菜[单單牌])|[价價][目格]表|[报報][价價][单單表])$|^(\S+ .+?) (?:price ?list|menu)$/i.exec(title)?.filter(Boolean) ?? [];
  return cut(whose && !/^(?:[本下这今明每周节新春夏秋冬]|this|our|new|weekend|weekly|today)/i.test(whose) ? whose : title, 20);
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
