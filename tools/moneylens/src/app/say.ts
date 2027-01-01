/**
 * What somebody says they spent, in one breath (ACC-7; 1 January 2027): 「昨天火锅 86.5，奶茶 6，打车 23」, "lunch 24 and
 * coffee 5.25 yesterday, cash". Typed, or spoken into the phone's own keyboard. Each thing with what it came to, its day,
 * which way the money went and how it was paid, in the words it was said in. Nothing is looked up, and nothing is kept:
 * the person sees what was understood while they are still writing (web/app/ui/Say.tsx).
 *
 * The text is read in small letters and simplified characters, each character in its place (simplified.ts), so that what
 * is left of it is the person's own wording.
 */
import { addDays, makeDay, type Day } from "../core/dates";
import { plainly } from "./simplified";
import { numberOf, whenAt } from "./when";

export type Said = {
  /** What it was; empty where only an amount was said. */
  what: string;
  /** As a number is written ("86.5"); none where no amount was said, and then there is nothing to keep yet. */
  amount?: string;
  /** Where it was said; `dollars`: in dollars, and not whose. */
  currency?: string;
  dollars?: true;
  day?: Day;
  out: boolean;
  how?: "cash" | "card" | "alipay" | "wechat";
  last4?: string;
  /** One of the accounts whose names were given. */
  account?: string;
};
/** More than anybody says in one breath. */
export const SAY_MAX = 600;

// ---- numbers, in figures and in Chinese

const DIGIT = "零一二三四五六七八九", UNITS: Record<string, number> = { 十: 10, 百: 100, 千: 1000, 万: 10000 };
/** "八十六", "一百零五", "两千三" (2,300), "一万二" (12,000); NaN for anything else. */
export function numberInHan(text: string): number {
  const said = text.replace(/[两俩]/g, "二").replace(/〇/g, "零");
  if (!/^[零一二三四五六七八九十百千万]+$/.test(said)) return NaN;
  let whole = 0, part = 0, digit: number | undefined, last = 1, nought = false;
  for (const c of said) {
    const unit = UNITS[c];
    if (unit === undefined) {
      const n = DIGIT.indexOf(c);
      if (digit !== undefined && n !== 0) return NaN;
      if (n === 0) nought = true; else digit = n;
      continue;
    }
    if (digit === undefined && c !== "十" && !(c === "万" && part)) return NaN;
    if (c === "万") { whole = (part + (digit ?? 0)) * 10000; part = 0; } else part += (digit ?? 1) * unit;
    digit = undefined; last = unit; nought = false;
  }
  // (the last figure of "两千三" is in hundreds, unless a nought was said before it)
  return whole + part + (digit ?? 0) * (last > 10 && !nought ? last / 10 : 1);
}

const FIGURES = "(?:\\d{1,3}(?:,\\d{3})+|\\d{1,7})(?:\\.\\d{1,2})?(?!\\d)|\\.\\d{1,2}(?!\\d)", HAN = "[零〇一二两三四五六七八九十百千万]{1,9}";
/** What stands before an amount and says its money; "$" is a dollar, and not whose. */
const SIGN: readonly (readonly [string, string])[] = [
  ["us ?\\$|usd ?|美[元金] ?", "USD"], ["ca?\\$|cad ?|加[币元] ?", "CAD"], ["hk ?\\$|hkd ?|港[币元] ?", "HKD"], ["nt ?\\$|twd ?|ntd ?|台币 ?", "TWD"], ["au?\\$|aud ?|澳[币元] ?", "AUD"], ["s\\$|sgd ?|新币 ?", "SGD"],
  ["\\$ ?", "$"], ["rmb ?|cny ?|人民币 ?|[¥￥] ?", "CNY"], ["jpy ?|日[元币] ?", "JPY"], ["€ ?|eur ?|欧元 ?", "EUR"], ["£ ?|gbp ?|英镑 ?", "GBP"], ["₩ ?|krw ?|韩[元币] ?", "KRW"],
];
/** And after it, in Chinese and in English. 「块」, 「元」, 「蚊」: of whatever money is in use. */
const UNIT: readonly (readonly [string, string])[] = ([
  ["美[元金刀]", "usd|us dollars?|american dollars?", "USD"], ["加拿大元|加拿大币|加[币元刀]", "cad|canadian(?: dollars?)?", "CAD"], ["港[币元纸]", "hkd|hong kong dollars?", "HKD"], ["新?台币", "twd|ntd", "TWD"], ["澳[币元]", "aud", "AUD"],
  ["新加?坡?币", "sgd", "SGD"], ["(?:块|元)?人民币", "rmb|cny|yuan|kuai", "CNY"], ["日[元币]|円", "yen|jpy", "JPY"], ["欧元?", "euros?|eur", "EUR"], ["英?镑", "quid|gbp|pounds sterling", "GBP"], ["韩[元币]", "won|krw", "KRW"],
  ["刀", "dollars?|bucks?", "$"], ["块钱|块|元钱|元|圆|蚊", "", ""],
] as const).map(([han, latin, money]) => [latin ? `${han}|(?:${latin})(?![a-z])` : han, money] as const);
const anyOf = (list: readonly (readonly [string, string])[]): string => list.map(([said]) => said).join("|");
const signOf = (said: string): string | undefined => SIGN.find(([one]) => new RegExp(`^(?:${one})$`).test(said))?.[1];
const unitOf = (said: string): string | undefined => UNIT.find(([one]) => new RegExp(`^(?:${one})$`).test(said))?.[1];
const ONE = "一二两三四五六七八九", digitOf = (said: string): number => (/\d/.test(said) ? Number(said) : numberInHan(said));
/** What comes straight after the few cents of 「86 块 5」 where they are none: a count, a day, and a few things whose name begins with a number. */
const NO_CENTS = "[\\d.]| ?[个杯份张天点号日月年十百千/]|文鱼|花肉";
/** "86.5", "$86.50", "86块5", "1.2k", 「三千」 written "3千"; with what comes after 「块」 (not 「块钱」): "5", "5毛", "半". */
const IN_FIGURES = new RegExp(`^([+-])?(${anyOf(SIGN)})?(${FIGURES})(?: ?([千万]|k(?![a-z])))?(?: ?(${anyOf(UNIT)})(?!店)(?:([\\d${ONE}])[毛角](?:([\\d${ONE}])分?(?!${NO_CENTS}))?|(\\d{1,2}|[${ONE}])(?!${NO_CENTS})|(半))?钱?)?`);
const IN_HAN = new RegExp(`^(${HAN})(?:(${anyOf(UNIT)})(?!店)(?:([\\d${ONE}])[毛角]?(?:([\\d${ONE}])分?)?(?!${NO_CENTS})|(半))?|([毛角]))钱?`);
const SMALL = /^(?:(\d{1,2})|([一二两三四五六七八九]))(?: ?(?:[毛角]|(cents?|¢)))(?:([一二三四五六七八九\d])分?)?钱?(?![a-z])/;
/** Chinese figures with nothing after them are an amount only where they are large enough to be no count: 「房租一千八」. */
const LARGE = new RegExp(`^(${HAN})(?=$|[\\s，,；;。、!！\\n]|[a-z])`);
/** "twenty bucks", "a hundred and five dollars": spoken, and written down as it was said. */
const ONES = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const IN_WORDS = new RegExp(`^(?:(a|${ONES.slice(0, 9).join("|")}) hundred(?: and)?)?(?: ?(${TENS.join("|")}))?(?:[ -]?(${[...ONES].reverse().join("|")}))? (dollars?|bucks?|cents?|euros?|yen|yuan)(?![a-z])`);
/** After a number with no sign of money: how many there were, or a time. */
const COUNTED = /^ ?(?:[个只杯瓶份碗次张人位斤克磅件双盒袋箱罐枝台号日岁楼路街升寸折度顿针颗块粒把根桶扎套期]|支(?!付)|晚(?![饭餐上])|本(?!子)|包(?![子裹邮])|条(?!形)|点(?![心菜餐外单])|天(?![然猫])|月(?![饼票卡费租])|年(?![费货糕卡夜])|打(?![车球印扫游包的电针牌赏折火])|场(?!地)|节(?![日目])|串(?!串)|堂(?!食)|公[斤里]|千克|小时|分钟|星期|礼拜|(?:%|x|am|pm|a\.m|p\.m|k?g|lbs?|oz|m?l|k?m|cm|hrs?|hours?|min(?:ute)?s?|days?|nights?|weeks?|months?|years?|people|persons?|ppl|pcs?|pieces?|packs?|cups?|st|nd|rd|th)(?![a-z]))/;
/** So many of something, by its plural ("3 coffees"), up to two dozen. */
const SEVERAL = /^ [a-z]+[^aius\W\d]s(?![a-z])/;
/** After one with a point in it: a weight, a length, a time. */
const MEASURED = /^ ?(?:[斤克升寸折米度]|公[斤里]|千克|小时|%|(?:k?g|lbs?|oz|m?l|k?m|cm|hrs?|hours?|x)(?![a-z]))/;
/** Before one: a thing that has a number for a name ("iPhone 15", "A4", 「坐 99 路」). */
const NUMBERED = /(?:\b(?:iphone|ipad|galaxy|pixel|ps|xbox|windows|route|highway|hwy|bus|gate|room|unit|suite|table|no\.?|size|level|floor|vol|part|season|catch|line|party of|x) ?|[坐乘搭住在] ?)$/, STUCK = /[a-z第#*×]$|[\da-z][-:/.]$/;
const HEADS = /\b(?:for|of) ?$/;

type Mark = { from: number; to: number } & (
  | { is: "amount"; amount: string; money?: string; strong: number; back?: boolean }
  | { is: "day"; day: Day }
  | { is: "how"; how?: Said["how"]; last4?: string; account?: string }
  /** A time of the day, or a month: no amount; `gone`: and no word of what it was. */
  | { is: "time"; gone: boolean });

const trimmed = (n: number): string => String(Math.round(n * 100) / 100);
/** An amount that begins here. */
function amountAt(text: string, i: number): (Mark & { is: "amount" }) | undefined {
  const rest = text.slice(i), before = text.slice(0, i);
  const m = IN_FIGURES.exec(rest);
  if (m) {
    const [all, plus, sign, figures, times, unit, tenth, hundredth, cents, half] = m;
    let n = Number(figures!.replace(/,/g, "")) * (times === "千" || times === "k" ? 1000 : times === "万" ? 10000 : 1);
    n += tenth ? digitOf(tenth) / 10 + (hundredth ? digitOf(hundredth) / 100 : 0) : cents ? digitOf(cents) / (cents.length === 1 ? 10 : 100) : half ? 0.5 : 0;
    const money = sign !== undefined ? signOf(sign) : unit !== undefined ? unitOf(unit) : undefined, said = money !== undefined;
    const after = text.slice(i + all.length), strong = said || times ? 3 : figures!.includes(".") || plus ? 2 : 1;
    // (「5毛」, "50 cents" are below; 「5块肉」 is a count of pieces where another amount follows, which `choose` sees to)
    // (a dash between two numbers, or after a word, is no minus; "lunch for 3, 24.50": three people)
    const named = STUCK.test(before) || (!!plus && /[\da-z]$/.test(before)) || /^[-:/：]\d/.test(after);
    const counted = figures!.includes(".") ? MEASURED.test(after) : COUNTED.test(after) || (n <= 24 && SEVERAL.test(after)) || NUMBERED.test(before) || (HEADS.test(before) && /^ ?(?:[-–—:：=]|was|is|cost|came to)? ?[^\d\s]?\d/.test(after));
    if (!SMALL.test(rest) && !(strong < 3 ? named || counted : !sign && /[#\d]-?$/.test(before)))
      return { is: "amount", from: i, to: i + all.length, amount: trimmed(n), strong, ...(money ? { money } : {}), ...(plus === "+" ? { back: true } : {}) };
  }
  const s = SMALL.exec(rest);
  if (s) {
    const n = digitOf(s[1] ?? s[2]!), more = s[4] ? digitOf(s[4]) : 0;
    return { is: "amount", from: i, to: i + s[0].length, amount: trimmed(s[3] ? n / 100 : n / 10 + more / 100), strong: 3 };
  }
  const h = IN_HAN.exec(rest);
  if (h) {
    const n = numberInHan(h[1]!), money = h[2] === undefined ? undefined : unitOf(h[2]);
    if (!Number.isNaN(n)) return { is: "amount", from: i, to: i + h[0].length, amount: trimmed(h[6] ? n / 10 : n + (h[3] ? digitOf(h[3]) / 10 : 0) + (h[4] ? digitOf(h[4]) / 100 : 0) + (h[5] ? 0.5 : 0)), strong: 3, ...(money ? { money } : {}) };
  }
  const w = IN_WORDS.exec(rest);
  if (w && (w[1] || w[2] || w[3])) {
    const n = (w[1] ? (w[1] === "a" ? 1 : ONES.indexOf(w[1]) + 1) * 100 : 0) + (w[2] ? (TENS.indexOf(w[2]) + 2) * 10 : 0) + (w[3] ? ONES.indexOf(w[3]) + 1 : 0), cents = w[4]!.startsWith("cent"), money = cents ? undefined : unitOf(w[4]!);
    return { is: "amount", from: i, to: i + w[0].length, amount: trimmed(cents ? n / 100 : n), strong: 3, ...(money ? { money } : {}) };
  }
  const l = LARGE.exec(rest), n = l ? numberInHan(l[1]!) : NaN;
  if (l && n >= 10 && !/[第星周期拜月]$/.test(before)) return { is: "amount", from: i, to: i + l[0].length, amount: trimmed(n), strong: 1 };
  return undefined;
}

// ---- days and times

const PART = /^ ?的?(?:一?大?早上|一?大?早(?![饭餐点茶市])|早晨|上午|中午|下午|傍晚|晚上|夜里|半夜|凌晨|(?:in the )?(?:morning|afternoon|evening)|night|at noon)(?![a-z])/;
const SHORT = "mon tue wed thu fri sat sun".split(" "), LONG = "monday tuesday wednesday thursday friday saturday sunday".split(" ");
/** A day that begins here, the ways people say one of the last few days that a question does not (when.ts has those). */
function dayAt(rest: string, today: Day): { length: number; day: Day } | undefined {
  const back = (length: number, n: number): { length: number; day: Day } => ({ length, day: addDays(today, -n) });
  let m = /^(?:大前天|大前日)/.exec(rest);
  if (m) return back(m[0].length, 3);
  if ((m = /^(?:今早|今儿|今夜|刚才|刚刚|刚|(?:just now|this (?:morning|afternoon|evening))(?![a-z]))/.exec(rest))) return back(m[0].length, 0);
  if ((m = /^(?:昨儿|昨夜|昨早)/.exec(rest))) return back(m[0].length, 1);
  if ((m = /^(?:前晚|前夜)/.exec(rest))) return back(m[0].length, 2);
  if ((m = /^(\d{1,2}|[一二两三四五六七八九十]{1,3}) ?(天|日|个?星期|周)(?:之|以)?前/.exec(rest))) return back(m[0].length, numberOf(m[1]!) * (/[天日]/.test(m[2]!) ? 1 : 7));
  if ((m = /^(\d{1,2}|a|one|two|three|four|five|six|seven|a couple(?: of)?|couple(?: of)?) (day|week)s? ago(?![a-z])/.exec(rest))) return back(m[0].length, (/couple/.test(m[1]!) ? 2 : numberOf(m[1]!)) * (m[2] === "day" ? 1 : 7));
  if ((m = /^(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(rest))) { const day = makeDay(Number(m[1]), Number(m[2]), Number(m[3])); return day && day <= today ? { length: m[0].length, day } : undefined; }
  if ((m = /^(\d{1,2})[/](\d{1,2})(?![\d/])/.exec(rest)) ?? (m = /^(\d{1,2}) ?月 ?(\d{1,2})(?![\d.]| ?[块元刀日号])/.exec(rest))) {
    const now = Number(today.slice(0, 4)), at = makeDay(now, Number(m[1]), Number(m[2])), day = at && at <= today ? at : makeDay(now - 1, Number(m[1]), Number(m[2]));
    return day ? { length: m[0].length, day } : undefined;
  }
  if ((m = new RegExp(`^(on |last |this |上个?)(${SHORT.join("|")})(?:s|rs|urs|nes)?(?![a-z])`).exec(rest))) return dayAt(`${m[1]!.replace(/on |this /, "")}${LONG[SHORT.indexOf(m[2]!)]!}`, today) && { length: m[0].length, day: whenAt(`${m[1] === "last " ? m[1] : ""}${LONG[SHORT.indexOf(m[2]!)]!}`, today)!.when.from };
  const hit = whenAt(rest, today), when = hit?.when;
  // (「3 号线」, 「88 号店」 are no days)
  return hit && when && when.from === when.to && when.unit === "day" && !(/[号日]$/.test(rest.slice(0, hit.length)) && /^ ?(?:[线店楼馆桌台门铺]|房(?!租)|机(?![场票]))/.test(rest.slice(hit.length))) ? { length: hit.length, day: when.from } : undefined;
}
/** 「12.24 圣诞礼物 88」: a day, where a line begins with it and has its amount still to come. */
function dotted(rest: string, today: Day): { length: number; day: Day } | undefined {
  const m = /^(\d{1,2})\.(\d{1,2})(?= ?[a-z\u4e00-\u9fff][^\n，,；;。]*\d)/.exec(rest), day = m && dayAt(`${m[1]}/${m[2]}`, today)?.day;
  return m && day ? { length: m[0].length, day } : undefined;
}
const CLOCK = /^(?:早上?|上午|中午|下午|晚上?)?(?:\d{1,2}[:：]\d{2}(?: ?[ap]\.?m\.?)?|(?:\d{1,2}|[一二两三四五六七八九十]{1,3})点(?![点心菜餐外单])(?:钟|半|多|左右|\d{1,2}分?)?(?!\d)|(?:at )?\d{1,2} ?[ap]\.?m\.?(?![a-z]))/;

// ---- how it was paid

const HOW: readonly (readonly [RegExp, NonNullable<Said["how"]>])[] = [
  [/^(?:用|付|拿|走|是|都是|全是|全部)?的?(?:现金|现钱)(?:付款?|支付|给|结账?|买单)?了?的?/, "cash"], [/^(?:(?:paid|all) )?(?:(?:in|with|by|via|using) )?cash(?![a-z]| ?back)/, "cash"],
  [/^(?:用|走|是|都是|全是|全部)?的?微信(?:支付|付款?|钱包|转账?|扫码?)?了?的?/, "wechat"], [/^(?:用|走|是|都是|全是|全部)?的?支付宝(?:支付|付款?|转账?|扫码?)?了?的?/, "alipay"],
  [/^(?:(?:paid|all) )?(?:(?:by|with|via|using|on) )?(?:my )?we ?chat(?: pay)?(?![a-z])/, "wechat"], [/^(?:(?:paid|all) )?(?:(?:by|with|via|using|on) )?(?:my )?alipay(?![a-z])/, "alipay"],
  [/^(?:用|走|是|都是|全是|全部)?的?(?:刷的?(?:信用卡|银行卡|卡)|信用卡|银行卡|借记卡|储蓄卡|(?:visa|amex|master ?card) ?卡|万事达卡?|运通卡?)(?:付款?|支付|刷|买单|结账?)?了?的?/, "card"],
  [/^(?:(?:paid|all) )?(?:(?:by|with|via|using|on) )?(?:(?:my|the|a) )?(?:(?:credit|debit|visa|master ?card|amex)(?: card)?|(?:visa|amex) debit)(?![a-z])/, "card"], [/^(?:(?:paid|all) )?(?:by|with|via|using|on) (?:(?:my|the|a) )?card(?![a-z])/, "card"],
];
const TAIL4 = /^(?:(?:用|刷)?(?:尾号|尾数|卡号)(?:是|为)? ?|(?:(?:on|with|by|using) )?(?:(?:my|the) )?(?:card )?(?:ending(?: in| with)?|ends in) |[*·•x]{2,4} ?)(\d{4})(?!\d)的?(?:那?张)?(?:卡|card)?(?![a-z])/;

// ---- which way the money went

const CAME = /收到|收了|收入|进账|入账|工资|薪水|薪资|奖金|工钱|(?:^|[^外])卖(?!部|场|家|店)|退款|退了|退回|退货|还了?给?我|(?:给|转|发|补)了?(?:给了?)?我(?![爸妈爹娘爷奶姥外公婆哥姐弟妹老媳太先女男儿孩们家的自儿朋同室])|报销|赢了|中奖|中了|利息|收(?:了?个)?(?:红包|压岁钱)|捡到/;
const CAME_EN = /\b(?:got paid|received|salary|pay ?che(?:ck|que)|payday|sold|refund(?:ed|s)?|earned|won|interest|reimburse(?:d|ment)?|(?:paid|gave|sent|owed) me|paid me back|from (?:mom|mum|dad|my (?:mom|mum|dad|parents|boss|sister|brother|friend)|parents)|cash ?back|tips from)\b/;
/** 「给小王报销」: it was given. */
const WENT = /^(?:给(?!了?我)|还(?!了?给?我))/;

// ---- what it was: the words that are left

const ZH_LEAD = /^(?:我们?|咱们?|就|又|再|还有|然后|接着|后来|另外|以及|和(?=.{0,1}$)|有|是|的|了|把|收到了?(?=.{2})|一共|总共|合计|总计|大概|大约|差不多|花(?:费了?|掉了?|去了?|了)|用了|付了?|交了(?=[^了])|给了(?=[^我])|买单|结账|记一笔|记下?|帮我记(?:一下|一笔|下)?|[:：,，。.\-–—~、+=]|\s)+/;
/** 「在超市」, 「去看电影」; but 「在上海吃面」, 「去上海玩」 as they are: where, and what was done there. */
const PLACED = /^(?:在|去了?)(?!.+[吃喝买看打坐住加修玩逛剪洗付])(?=.{2})|^去了?(?=[吃喝买看打坐住加修玩逛剪洗付])/;
const ZH_TAIL = /(?:一共|总共|共计?|合计|总计|加起来|大概|大约|差不多|左右|花了|花费了?|花掉了?|花去|用了|用掉|付了|给了|收了?|是|要|才|就|的(?!士)|了|价格|费用是|刚好|正好|和|跟|还有|然后|[:：,，。.\-–—~、+=]|\s)+$/, KEEPS = /(?:打的|[中赢输丢捡]了)$/;
const EN_LEAD = /^(?:(?:i|we|i've|spent|paid(?! me)|pay|paying|bought|buy|got(?! paid)|get(?! paid)|had|cost|costs|was|it was|for|on|at|of|a|an|the|some|my|and|then|plus|also|about|around|approximately|total|just|record|add|log|note|another|to)(?![a-z0-9'])|[:,.\-–—~+&=]|\s)+/;
/** The person's own words for it, without those that were only there to say the amount. `on`: it goes on from what was said already, and begins as it does. */
function named(text: string, on = false): string {
  let said = text.replace(/\s+/g, " ").trim();
  for (let last = ""; last !== said;) {
    last = said;
    const low = plainly(said), han = /[\u4e00-\u9fff]/.test(said);
    const lead = on ? 0 : (/^[\u4e00-\u9fff]/.test(said) || !/^[a-z]/i.test(said) ? ZH_LEAD.exec(low)?.[0].length || PLACED.exec(low)?.[0].length : 0) || EN_LEAD.exec(low)?.[0].length || 0;
    if (lead) { said = said.slice(lead); continue; }
    const tail = (han && !KEEPS.test(low) ? ZH_TAIL.exec(low)?.[0].length : 0) || /[\s:,.\-–—~+&=]+$/.exec(low)?.[0].length || (/[a-z]$/.test(low) ? tailOf(low) : 0);
    if (tail) said = said.slice(0, said.length - tail).trimEnd();
  }
  // (「买了个面包」 is 「买面包」)
  return said.replace(/(买|卖|吃|喝|看|加|交|充|打|剪|理|洗|修|租|订|寄|送|逛|点|取|办)了(?:[一两]?(?:[个些杯份碗次顿件张瓶]|点(?![点心])|本(?!子))|一下)?(?=.)/g, "$1");
}
/** "coffee" as a name is written: "Coffee"; "iPhone case" is one already. */
const capital = (said: string): string => (/^[a-z]+$/.test(/^[a-z]+/i.exec(said)?.[0] ?? "") ? said[0]!.toUpperCase() + said.slice(1) : said);
const TAIL_WORDS = new Set("for on at was is cost costs costing about around total totalling and then plus of with by in using paid spent from my the a an i we each".split(" "));
/** An English word at the end that only led up to the amount ("coffee for", "lunch was"); how long it is. */
function tailOf(low: string): number {
  const pair = /(?:^|[^a-z])((?:it cost|came to|comes to|added up to))$/.exec(low)?.[1];
  if (pair) return pair.length;
  const word = /(?:^|[^a-z])([a-z]+)$/.exec(low)?.[1];
  if (/\bg[eo]t paid$/.test(low)) return 0;
  return word && TAIL_WORDS.has(word) ? word.length : 0;
}

/** What there is in the text, each where it stands. */
function marksIn(low: string, today: Day, names: readonly { id: string; name: string }[]): Mark[] {
  const marks: Mark[] = [];
  const ours = names.map(({ id, name }) => ({ id, name: plainly(name).trim() })).filter(({ name }) => name.length > 1 && !/^(?:现金|cash)$/.test(name)).sort((a, b) => b.name.length - a.name.length);
  for (let i = 0; i < low.length;) {
    const rest = low.slice(i), c = low[i]!, prior = low[i - 1] ?? " ", inWord = /[a-z]/.test(c) && /[a-z']/.test(prior), inNumber = /[\d.]/.test(c) && /[\d]/.test(prior);
    let mark: Mark | undefined;
    if (!inWord && !inNumber && /\S/.test(c)) {
      const mine = ours.find(({ name }) => rest.startsWith(name) && !(/[a-z0-9]$/.test(name) && /^[a-z0-9]/.test(rest.slice(name.length))));
      const tail = TAIL4.exec(rest), clock = CLOCK.exec(rest), day = dayAt(rest, today) ?? (/(?:^|[\n，,；;。])\s*$/.test(low.slice(0, i)) ? dotted(rest, today) : undefined), how = HOW.find(([said]) => said.test(rest));
      if (mine) mark = { is: "how", from: i, to: i + mine.name.length, account: mine.id };
      else if (tail) mark = { is: "how", from: i, to: i + tail[0].length, how: "card", last4: tail[1]! };
      else if (day) { const part = PART.exec(rest.slice(day.length)); mark = { is: "day", from: i, to: i + day.length + (part?.[0].length ?? 0), day: day.day }; }
      else if (clock) mark = { is: "time", from: i, to: i + clock[0].length, gone: true };
      else if (how) mark = { is: "how", from: i, to: i + how[0].exec(rest)![0].length, how: how[1] };
      else {
        // (「12 月房租」: a month's name has a number in it, and is part of what it was)
        const when = /^[\d零一二三四五六七八九十]|^[a-z]/.test(c) ? whenAt(rest, today) : undefined;
        if (when && /\d|[月年]/.test(rest.slice(0, when.length)) && when.when.unit !== "day") mark = { is: "time", from: i, to: i + when.length, gone: false };
        else mark = amountAt(low, i);
      }
    }
    if (mark && mark.to > mark.from) { marks.push(mark); i = mark.to; } else i++;
  }
  return marks;
}

type Part = { from: number; to: number; /** The stop before it. */ by: string };
/** One run of words between two stops: 「，」, a new line. A comma inside a number is no stop. */
function partsOf(low: string, marks: readonly Mark[]): Part[] {
  const parts: Part[] = [];
  let from = 0, by = "";
  for (let i = 0; i <= low.length; i++) {
    const c = low[i];
    if (c !== undefined && (!/[，,；;。、!！?？\n|]/.test(c) && !(c === "." && /\s|^$/.test(low[i + 1] ?? ""))) || marks.some((m) => m.from < i && i < m.to)) continue;
    if (low.slice(from, i).trim()) parts.push({ from, to: i, by });
    from = i + 1; by = c ?? "";
  }
  return parts;
}
const JOINS = /(?:^|\s)(?:and then|and also|and|&|plus|then|also)(?=\s)|还有|然后|接着|另外|以及|(?:^|\s)[再又](?=\S)|\s?\+\s?/g;
/** The same where two amounts are told apart by a word for it: "lunch 24 and coffee 5". Of several, the one that leaves each with its own. */
function runsOf(part: Part, amounts: readonly Amount[], marks: readonly Mark[], low: string): Part[] {
  const runs: Part[] = [];
  let { from, by } = part;
  // ("…, cash and coffee 5": the first word is of what was before it)
  const head = marks.find((m) => m.from >= from && !low.slice(from, m.from).trim()), join = head && head.is === "how" ? [...low.slice(head.to, amounts[0]?.from ?? head.to).matchAll(JOINS)][0] : undefined;
  if (head && join && !low.slice(head.to, head.to + join.index).trim()) { runs.push({ from, to: head.to, by }); from = head.to + join.index + join[0].length; by = "+"; }
  amounts.slice(1).forEach((next, k) => {
    const last = amounts[k]!, found = [...low.slice(last.to, next.from).matchAll(JOINS)], led = /[a-z\u4e00-\u9fff]/.test(low.slice(from, last.from)), at = found[led ? 0 : found.length - 1];
    if (!at) return;
    runs.push({ from, to: last.to + at.index, by });
    from = last.to + at.index + at[0].length; by = "+";
  });
  return [...runs, { from, to: part.to, by }];
}

type Amount = Mark & { is: "amount" };
type Paid = Mark & { is: "how" };
type Item = { words: string[]; amount?: Amount; day?: Day; how?: Paid; raw: string; /** Its day was said before it, and goes for what comes after it too. */ led: boolean };
const ALL = /^(?:都|全部?|一起|all(?: of (?:it|them|these))?|everything|这些|以上)$/i;

/** What was said, thing by thing, in the order it was said in. `names`: the person's own accounts. */
export function linesSaid(input: string, today: Day, names: readonly { id: string; name: string }[] = []): Said[] {
  // (figures and signs as wide as Chinese characters, as some keyboards write them)
  const text = input.slice(0, SAY_MAX).replace(/[\uff01-\uff5e]/g, (c) => (/[，；！？：￥]/.test(c) ? c : String.fromCharCode(c.charCodeAt(0) - 0xfee0))).replace(/[\u3000\u00a0\t]/g, " "), low = plainly(text);
  const marks = marksIn(low, today, names), items: Item[] = [];
  /** Said of all that comes after it: a day, or how it was paid. */
  let day: Day | undefined, how: Paid | undefined;
  /** What was named with no amount yet. */
  let waiting: Item | undefined;
  const put = (item: Item, its: Day | undefined, paid: Paid | undefined): Item => { if (its) item.day = its; if (paid) item.how = paid; return item; };

  for (const part of partsOf(low, marks)) {
    const chosen = choose(marks.filter((m) => m.from >= part.from && m.to <= part.to), low, part.from, part.to);
    for (const run of runsOf(part, chosen, marks, low)) {
      const here = marks.filter((m) => m.from >= run.from && m.to <= run.to), amounts = chosen.filter((m) => m.from >= run.from && m.to <= run.to);
      /** The words between two places, without what has been read out of them. */
      const wordsIn = (from: number, to: number): string => {
        let out = "", at = from;
        for (const m of here) if (m.from >= from && m.to <= to && ((amounts as readonly Mark[]).includes(m) || m.is === "day" || m.is === "how" || (m.is === "time" && m.gone))) { out += `${text.slice(at, m.from)} `; at = m.to; }
        return joined(out + text.slice(at, to));
      };
      const dayIn = (from: number, to: number): (Mark & { is: "day" }) | undefined => here.find((m): m is Mark & { is: "day" } => m.is === "day" && m.from >= from && m.to <= to);
      const paidIn = (from: number, to: number): Paid | undefined => here.find((m): m is Paid => m.is === "how" && m.from >= from && m.to <= to);

      if (!amounts.length) {
        const words = named(wordsIn(run.from, run.to)), its = dayIn(run.from, run.to)?.day, paid = paidIn(run.from, run.to), last = items[items.length - 1];
        if (!words || ALL.test(words)) {
          // nothing but when, or how: of all there was, where it says so; of what was said just before it, where that has none; or else of what comes after
          const every = /都|全|all|everything/.test(low.slice(run.from, run.to)), just = last && run.by !== "\n" ? last : undefined;
          if (every) for (const item of items) { if (its && !item.day) item.day = its; if (paid && !item.how) item.how = paid; }
          if (paid && !(items.length && every)) { if (just && !just.how) just.how = paid; else how = paid; }
          if (its && !(items.length && every)) { if (just && !just.day) spread(items, its); else day = its; }
          if (every && !items.length) { day = its ?? day; how = paid ?? how; }
          continue;
        }
        if (its) day = its;
        // (「86.5，火锅」: what it was, after it)
        if (last?.amount && !last.words.length) { last.words.push(words); last.raw += low.slice(run.from, run.to); put(last, its, paid); continue; }
        if (waiting && run.by === "、") { waiting.words.push("、", words); waiting.raw += low.slice(run.from, run.to); continue; }
        waiting = put({ words: [words], raw: low.slice(run.from, run.to), led: true }, day, paid ?? how);
        items.push(waiting);
        continue;
      }

      // (「5 块咖啡 12 块午饭」: what each was stands after it; else before it, and what comes after the last one is of the last)
      const after = amounts.length > 1 && !named(wordsIn(run.from, amounts[0]!.from));
      // (how it was paid, straight after an amount, is how that one was)
      const cut = (k: number): number => { const { to } = amounts[k]!, paid = here.find((m) => m.is === "how" && m.from >= to && !low.slice(to, m.from).trim()); return paid ? paid.to : to; };
      amounts.forEach((amount, k) => {
        const from = after ? (k ? amount.from : run.from) : k ? cut(k - 1) : run.from, to = after ? amounts[k + 1]?.from ?? run.to : k === amounts.length - 1 ? run.to : cut(k);
        const a = named(k ? named(wordsIn(from, amount.from)).replace(/^(?:和|跟|与|加上|及)(?!.{1,6}[吃喝看打去玩逛唱])(?=.)/, "") : wordsIn(from, amount.from)), b = named(wordsIn(amount.to, to), !!a && a !== "花");
        const own = dayIn(from, to), paid = paidIn(from, to), leads = !!own && own.from < amount.from;
        // a day said before something goes for what comes after that too; so does how it was paid, with a colon after it
        if (own && (leads || k < amounts.length - 1)) day = own.day;
        if (paid && !k && !low.slice(run.from, paid.from).trim() && /^ ?[:：]/.test(low.slice(paid.to))) how = paid;
        const item = put({ words: [a === "花" && b ? "" : a, b].filter(Boolean), amount, raw: low.slice(from, to), led: leads || (!own && !!day) }, own?.day ?? day, paid ?? how);
        if (waiting && !k && (!item.words.length || run.by === "、")) {
          // what it was, said before the stop: 「去了超市，花了 86.5」; or one more of the same sum: 「火锅、奶茶一共 92」
          item.words = item.words.length ? [...waiting.words, "、", ...item.words] : waiting.words;
          item.raw = waiting.raw + item.raw;
          put(item, item.day ?? waiting.day, item.how ?? waiting.how);
          items.splice(items.indexOf(waiting), 1);
        }
        waiting = undefined;
        items.push(item);
        if (own && !leads && k === amounts.length - 1) spread(items, own.day);
      });
    }
  }

  let money: string | undefined;
  return items.map(({ words, amount, day, how, raw }): Said => {
    const what = capital(joined(words.join(" ").replace(/ ?、 ?/g, "、")).slice(0, 200).trim());
    // (someone who says what one thing was in, abroad, says it once)
    if (amount?.money && amount.money !== "$") money = amount.money;
    const its = amount?.money ?? money;
    return {
      what, out: !(amount?.back || ((CAME.test(raw) || CAME_EN.test(raw)) && !WENT.test(what))), ...(amount ? { amount: amount.amount } : {}), ...(its === "$" ? { dollars: true as const } : its ? { currency: its } : {}), ...(day ? { day } : {}),
      ...(how?.how ? { how: how.how } : {}), ...(how?.last4 ? { last4: how.last4 } : {}), ...(how?.account ? { account: how.account } : {}),
    };
  }).filter((said) => said.what || said.amount);
}

/** Chinese runs on: no space is left where something was read out from between two of its characters, nor the brackets it stood in. */
const joined = (text: string): string => text.replace(/[(（[【]\s*[)）\]】]/g, " ").replace(/\s+/g, " ").replace(/([\u4e00-\u9fff]) (?=[\u4e00-\u9fff])/g, "$1").trim();
/** A day said after the last thing is that one's; and everything's where nothing before it has one: "lunch 12, coffee 5 yesterday". */
function spread(items: readonly Item[], day: Day): void {
  const last = items[items.length - 1]!, before = items.slice(0, -1);
  last.day = day;
  if (before.every((i) => !i.day)) for (const item of before) item.day = day;
}
/** Which of the numbers are amounts: those that say they are, or have cents; and the others where they stand as those do. */
function choose(marks: readonly Mark[], low: string, from: number, to: number): Amount[] {
  /** The text from one place to another, but for the days and the ways of paying in it. */
  const bare = (a: number, b: number): string => marks.reduce((said, m) => ((m.is === "day" || m.is === "how" || m.is === "time") && m.from >= a && m.to <= b ? said.slice(0, m.from - a) + " ".repeat(m.to - m.from) + said.slice(m.to - a) : said), low.slice(a, b));
  const numbers = marks.filter((m): m is Amount => m.is === "amount"), most = Math.max(0, ...numbers.map((m) => m.strong));
  // ("lunch for 3 was 24.50": three people, where another number says it is the amount)
  const amounts = numbers.filter((m) => !(m.strong === 1 && most > 1 && HEADS.test(low.slice(0, m.from))));
  // (「5块肉 30」: five pieces, where what comes next is a number with nothing said of it)
  const [one] = amounts, rest = amounts.slice(1);
  if (one && rest.length && one.strong === 3 && !one.money && /^\d\d?块$/.test(low.slice(one.from, one.to)) && Number(one.amount) <= 24 && /^[\u4e00-\u9fff]/.test(low.slice(one.to)) && rest.every((m) => m.strong < 3)) return rest;
  // (「101 大厦吃饭 88」: a number that nothing leads up to, where nothing comes after the last one, is part of a name)
  if (one && rest.length && one.strong < 3 && !/[a-z\u4e00-\u9fff]/.test(bare(from, one.from)) && !/[a-z\u4e00-\u9fff]/.test(bare(rest[rest.length - 1]!.to, to))) return choose(marks.filter((m) => m !== one), low, one.to, to);
  // (one with no sign of it is one where words lead up to it, as they do to the others: 「早饭 6.5 咖啡 4」, not "2 coffee 9.50")
  return amounts.filter((m, i) => m.strong === most || /[a-z\u4e00-\u9fff]/.test(low.slice(i ? amounts[i - 1]!.to : from, m.from)));
}

const ASKS = /[?？]|多少|几[个次天笔家点]|吗|呢$|什么|哪|谁|怎么|为何|是否|有没有|够不够|超过|以上|以下|大于|小于|不到|高于|低于|平均|每[月天周年次个]|[找查看]一?下|列出|显示|预算|还剩|\b(?:how|what|when|which|where|who|why|did|do|does|is|are|can|could|should|show|list|find|search|over|under|above|below|more than|less than|between|average|most|least|biggest|largest|per|each|every|compare|budget|left)\b/i;
/** What was written where a question is asked, when it asks nothing and says what something came to: 「昨天火锅 86.5」. */
export function telling(text: string, today: Day): Said[] {
  if (ASKS.test(plainly(text))) return [];
  const said = linesSaid(text, today).filter((one) => one.amount !== undefined && one.what);
  return said.length && said.every((one) => /[a-z\u4e00-\u9fff]/i.test(one.what)) ? said : [];
}
