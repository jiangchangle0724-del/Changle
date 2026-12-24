/** Everything the price tool says, in both languages, and how it writes money, sizes and amounts. No browser in here. */
import { CURRENCY_BY_CODE, type Code } from "../money";
import { figureDigits, sizeOf, type Kind, type Pack, type Unit } from "../units";
import { readAmount, tagUnit, type Look } from "./compare";

export type Lang = "zh" | "en";
type Say = { zh: string; en: string };

const formats = new Map<string, Intl.NumberFormat>();
function digits(lang: Lang, v: number, least: number, most: number) {
  const key = `${lang} ${least} ${most}`;
  let nf = formats.get(key);
  if (!nf) formats.set(key, (nf = new Intl.NumberFormat(lang === "zh" ? "zh-CN" : "en-CA", { minimumFractionDigits: least, maximumFractionDigits: most })));
  return nf.format(Number.isFinite(v) ? v : 0);
}

/** Money without its sign: the currency's own decimals, more below a tenth of a dollar ($0.0137). */
export const figure = (lang: Lang, v: number, cur: Code) => {
  const d = CURRENCY_BY_CODE[cur].decimals;
  return digits(lang, v, d, Math.max(d, figureDigits(v, d)));
};
export const money = (lang: Lang, v: number, cur: Code) => CURRENCY_BY_CODE[cur].symbol + figure(lang, v, cur);
/** A round sum: "$5", not "$5.00". */
export const roundSum = (lang: Lang, v: number, cur: Code) => CURRENCY_BY_CODE[cur].symbol + digits(lang, v, 0, 0);

/** A unit's name; "1 item" and "12 items" in English. */
export const unitName = (lang: Lang, u: Unit, n = 2) => (lang === "zh" ? u.zh : u.id === "each" ? (n === 1 ? "item" : "items") : u.en);
/** "750" → "750", "12×355" → "12 × 355" */
export const sizeFigure = (qty: string) => qty.replace("×", " × ");
/** About how wide a text is, in its own font size: what decides how big it can be on a narrow tag. */
export const ems = (text: string) => [...text].reduce((w, c) => w + (c === " " ? 0.27 : c.charCodeAt(0) > 0x2e7f ? 1 : c === "." ? 0.3 : 0.64), 0);
export const sizeText = (lang: Lang, p: Pack) => {
  const u = tagUnit(p.unit);
  return `${sizeFigure(p.qty)} ${unitName(lang, u, sizeOf(p.qty))}`;
};
/** An amount in kilograms, litres or items, in a unit it reads well in: "626 毫升". */
export function amountParts(lang: Lang, v: number, kind: Kind, shared: Unit | null) {
  const { n, digits: d, unit } = readAmount(v, kind, shared);
  const text = digits(lang, n, 0, d);
  return { n: text, unit: unitName(lang, unit, text === "1" ? 1 : 2) };
}
export const amountText = (...a: Parameters<typeof amountParts>) => {
  const { n, unit } = amountParts(...a);
  return `${n} ${unit}`;
};

/** Which one is meant: left and right for two, by place for three, by number after that. */
export function which(lang: Lang, i: number, n: number): string {
  if (n === 2) return lang === "zh" ? ["左边", "右边"][i] : ["left", "right"][i];
  if (n === 3) return lang === "zh" ? ["左边", "中间", "右边"][i] : ["left", "middle", "right"][i];
  return lang === "zh" ? `第 ${i + 1} 个` : `number ${i + 1}`;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (lang: Lang, names: string[]) => (lang === "zh" ? (names.length === 2 ? names.join("和") : names.join("、")) : names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** The headline, and the line under it. `per` is a price per unit as it is shown on the tags; `snap`: photos of them can be read. */
export function headline(lang: Lang, look: Look, packs: Pack[], per: (i: number) => { price: string; unit: string }, snap = true): { title: string; line: string } {
  const zh = lang === "zh";
  const n = packs.length;
  const first = look.per.findIndex((v) => v !== null);
  switch (look.verdict) {
    case "none":
      return zh
        ? { title: "哪个更划算？", line: snap ? "照着价签打数字，或者直接拍一张。" : "照着价签，把价格和分量打进来。" }
        : { title: "Which one wins?", line: snap ? "Type what's on the tags, or snap a photo." : "Type the prices and sizes off the tags." };
    case "one": {
      const p = per(first);
      return zh ? { title: `${perWord(lang, p.unit)} ${p.price}`, line: "再填另一个，马上知道买哪个。" } : { title: `${p.price} ${perWord(lang, p.unit)}`, line: "Now the other one, to see which wins." };
    }
    case "kinds": {
      // which kinds they are: by weight and by the piece reads otherwise than by weight and by volume
      const full = look.kinds.filter((_, i) => look.total[i] > 0);
      const by = [...new Set(full)].map((k) => W[k === "mass" ? "weight" : k === "volume" ? "volume" : "count"][lang]);
      const each = full.length === 2 ? "一个按" : "有的按";
      return zh
        ? { title: n === 2 ? "这两样没法比" : "这几样没法比", line: `${by.map((x) => each + x).join("，")}。换成同一种单位再试。` }
        : { title: "Can't compare these", line: `${cap(by.join(" and ").toLowerCase())} don't mix. Use one kind of unit.` };
    }
    case "rates":
      return zh ? { title: "等一下汇率", line: "两种钱要按汇率换，汇率还没连上。" } : { title: "Waiting for the rate", line: "Two currencies need an exchange rate, and it hasn't loaded yet." };
    case "same": {
      const p = per(look.best[0]);
      const at = zh ? `${perWord(lang, p.unit)}都是 ${p.price}` : `${p.price} ${perWord(lang, p.unit)}`;
      return zh ? { title: "一样划算", line: `${at}，挑喜欢的拿。` } : { title: "Same price", line: `${look.best.length === 2 ? "Both are" : "They're all"} ${at}. Take your pick.` };
    }
    case "win": {
      const two = look.per.filter((v) => v !== null).length === 2;
      const names = look.best.map((i) => which(lang, i, n));
      const b = look.best[0];
      const amount = amountText(lang, look.total[b], look.kind, tagUnit(packs[b].unit).tiny ? null : tagUnit(packs[b].unit));
      const save = money(lang, look.save, look.cur);
      if (zh) {
        const title = look.best.length > 1 ? `${list(lang, names)}一样划算` : `${names[0]}${two ? "更" : "最"}划算`;
        const vs = two ? "" : "比第二便宜的";
        return { title, line: look.small && two ? `小的反而便宜。同样买 ${amount}，省 ${save}。` : `同样买 ${amount}，${vs}省 ${save}。` };
      }
      const title = look.best.length > 1 ? `${cap(list(lang, names))} tie` : n > 3 ? `${cap(names[0])} wins` : `The ${names[0]} one wins`;
      return { title, line: look.small && two ? `The small one's cheaper: same ${amount}, ${save} less.` : `Same ${amount} for ${save} less${two ? "" : " than the next cheapest"}.` };
    }
  }
}

/** A day someone saw a price: "今天", "3月5日", "2025年3月"; `short`, for a small tag, "3/5". */
export function dayText(lang: Lang, at: number, short = false, now = Date.now()): string {
  const [d, t] = [new Date(at), new Date(now)];
  if (d.toDateString() === t.toDateString()) return say(lang, "today");
  if (short && lang === "zh") return d.getFullYear() === t.getFullYear() ? `${d.getMonth() + 1}/${d.getDate()}` : `${d.getFullYear()}/${d.getMonth() + 1}`;
  return new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-CA", d.getFullYear() === t.getFullYear() ? { month: "short", day: "numeric" } : { year: "numeric", month: "short" }).format(d);
}

/** A name in a headline: a long one is cut (between its words, if it has any), so the headline stays on its line. */
const brief = (name: string) => {
  let out = "";
  for (const c of name) {
    if (ems(out + c) > 8.5) return `${(c === " " ? out : out.replace(/ [^ ]*$/, "")).trim()}…`;
    out += c;
  }
  return out;
};

/**
 * The headline while the shelf is about one thing out of the price book: is today's price a good one? `packs` has
 * what is remembered of it in front (`memo`), if anything is, and today's after it.
 */
export function aboutLine(lang: Lang, name: string, look: Look, packs: Pack[], per: (i: number) => { price: string; unit: string }, noted: boolean): { title: string; line: string } {
  const zh = lang === "zh";
  const memo = packs.findIndex((p) => p.memo);
  const now = look.per.map((v, i) => ({ v, i })).filter((x) => x.v !== null && x.i !== memo).sort((a, b) => a.v! - b.v!)[0];
  const each = (i: number) => (zh ? `${perWord(lang, per(i).unit)} ${per(i).price}` : `${per(i).price} ${perWord(lang, per(i).unit)}`);
  const ask = zh ? `${brief(name)}今天多少钱？` : `${brief(name)} today?`;
  if (memo < 0) {
    if (look.verdict !== "one" || !now) return look.verdict === "none" ? { title: ask, line: say(lang, "firstLine") } : headline(lang, look, packs, per);
    return noted ? { title: say(lang, "noted"), line: zh ? `${name}${each(now.i)}。下次点一下，就能比。` : `${name}, ${each(now.i)}. Next time, one tap compares it.` } : { title: each(now.i), line: say(lang, "firstLine") };
  }
  if (!now && look.verdict === "one") return { title: ask, line: zh ? `记过的最低价是${each(memo)}。` : `Your best so far is ${each(memo)}.` };
  if (look.verdict === "kinds" && packs.length === 2) {
    const by = (i: number) => W[look.kinds[i] === "mass" ? "weight" : look.kinds[i] === "volume" ? "volume" : "count"][lang];
    return zh ? { title: "这回没法比", line: `上次按${by(memo)}记的，今天按${by(1 - memo)}。换成同一种单位再试。` } : { title: "Can't compare these", line: `Last time it went by ${by(memo).toLowerCase()}, today by ${by(1 - memo).toLowerCase()}. Try the same kind of unit.` };
  }
  if (!now || (look.verdict !== "win" && look.verdict !== "same")) return headline(lang, look, packs, per);
  // what today's would cost at the lowest price: one number to hold against the tag in front of you
  const then = money(lang, look.per[memo]! * look.total[now.i], look.cur);
  if (look.verdict === "same" || (look.best.includes(memo) && look.best.includes(now.i))) return zh ? { title: "和最低价一样", line: `${each(now.i)}，和${dayText(lang, packs[memo].memo!)}那次一样便宜。` } : { title: "Same low price", line: `${each(now.i)}, the same as on ${dayText(lang, packs[memo].memo!)}.` };
  if (look.best.includes(memo)) return zh ? { title: "不算便宜", line: `照记过的最低价，这份只要 ${then}。` } : { title: "Not a deal", line: `At your best price this one would be ${then}.` };
  return zh ? { title: "真便宜", line: `照记过的最低价，这份要 ${then}，省 ${money(lang, (look.per[memo]! - now.v!) * look.total[now.i], look.cur)}。` } : { title: "A real deal", line: `At your best price it would be ${then}. You save ${money(lang, (look.per[memo]! - now.v!) * look.total[now.i], look.cur)}.` };
}

/** A name in the middle of a Chinese sentence: letters have a space on their side of it. */
const spaced = (name: string) => name.replace(/^([\w&$])/, " $1").replace(/([\w&$])$/, "$1 ");

/** The same on a picture for somebody else, who doesn't know what it is of: "三文鱼真便宜", and what it costs, where. */
export function aboutPoster(lang: Lang, name: string, shop: string | undefined, look: Look, packs: Pack[], per: (i: number) => { price: string; unit: string }): { title: string; line: string } {
  const zh = lang === "zh";
  const { title } = aboutLine(lang, name, look, packs, per, true);
  const memo = packs.findIndex((p) => p.memo);
  const now = packs.findIndex((p, i) => !p.memo && look.per[i] !== null);
  const [a, b] = [per(now), per(memo)];
  return zh
    ? { title: `${brief(name)}${title}`, line: `今天${spaced(shop ?? "")}${perWord(lang, a.unit)} ${a.price}，以前最低 ${b.price}。` }
    : { title: `${brief(name)}: ${title.charAt(0).toLowerCase()}${title.slice(1)}`, line: `${a.price} ${perWord(lang, a.unit)} today${shop ? ` at ${shop}` : ""}. Best before: ${b.price}.` };
}

/** What a price written down from a comparison comes to, next to the lowest one before it. */
export function notedLine(lang: Lang, now: string, before: string | null, pct: number): string {
  if (!before) return lang === "zh" ? `${now}，这是头一回记它。` : `${now}, its first price in the book.`;
  if (!pct) return lang === "zh" ? `${now}，和以前的最低价一样。` : `${now}, the same as its best before.`;
  return lang === "zh" ? (pct > 0 ? `${now}，比以前的最低价低 ${pct}%。` : `${now}，以前最低是${before}。`) : pct > 0 ? `${now}, ${pct}% under its best before.` : `${now}. Its best before was ${before}.`;
}

/** 每 100 毫升, per 100 mL; 每公斤, per kg */
export const perWord = (lang: Lang, unit: string) => (lang === "zh" ? `每${/^\d/.test(unit) ? " " : ""}${unit}` : `per ${unit}`);

/** Only worth saying of a big pack that costs more: it has to be used up to be the bargain. */
export function useUpText(lang: Lang, look: Look, n: number): string | null {
  if (!look.useUp || look.next === null) return null;
  return lang === "zh" ? `${which(lang, look.best[0], n)}量大，用掉 ${look.useUp}% 以上才真的省。` : `Only cheaper if you use up ${look.useUp}% of it.`;
}

export const W = {
  name: { zh: "哪个更划算", en: "Better Buy" },
  compare: { zh: "比一比", en: "Compare" },
  convert: { zh: "换单位", en: "Convert" },
  back: { zh: "返回", en: "Back" },
  price: { zh: "价格", en: "price" },
  size: { zh: "分量", en: "size" },
  currency: { zh: "货币", en: "Currency" },
  unit: { zh: "单位", en: "Unit" },
  next: { zh: "下一步", en: "Next" },
  see: { zh: "看谁\n划算", en: "Who\nwins?" },
  done: { zh: "好了", en: "Done" },
  erase: { zh: "删一位", en: "Delete" },
  times: { zh: "乘，多件装用", en: "times, for a multipack" },
  point: { zh: "小数点", en: "Point" },
  cents: { zh: "改成 .99", en: "Ends in .99" },
  snap: { zh: "拍价签", en: "Snap tags" },
  buys: { zh: "{sum} 买到", en: "{sum} buys" },
  less: { zh: "少 {pct}%", en: "{pct}% less" },
  cheaper: { zh: "便宜 {pct}%", en: "{pct}% cheaper" },
  sample: { zh: "例子：两瓶洗发水", en: "Example: two shampoos" },
  start: { zh: "比我自己的", en: "Compare mine" },
  type: { zh: "打数字", en: "Type them in" },
  carryOn: { zh: "接着填", en: "Carry on" },
  again: { zh: "再比一次", en: "New comparison" },
  add: { zh: "再放一个", en: "Add one" },
  clear: { zh: "清空", en: "Clear" },
  remove: { zh: "拿走这个", en: "Take away" },
  share: { zh: "分享", en: "Share" },
  past: { zh: "最近比过的", en: "Recent comparisons" },
  recent: { zh: "最近", en: "Recent" },
  pastNone: { zh: "比过的会留在这里，只存在这台手机上。", en: "What you compare is kept here, on this phone only." },
  pastClear: { zh: "清除记录", en: "Clear the list" },
  putBack: { zh: "放回来", en: "Put it back" },
  keypad: { zh: "数字键盘", en: "Keypad" },
  hidePad: { zh: "收起键盘", en: "Hide the keypad" },
  reading: { zh: "正在看价签", en: "Reading the tags" },
  readingNote: { zh: "照片只用来读价格，读完就丢。", en: "The photo is only read for prices, then thrown away." },
  readDone: { zh: "数字是照片里读的，看一眼对不对。", en: "Read off your photo. Check the numbers." },
  readOne: { zh: "读到一个，再拍另一个，或者直接打。", en: "Got one. Snap the other, or type it." },
  readNone: { zh: "没看清价签。凑近一点再拍，或者直接打数字。", en: "Couldn't read a tag. Get closer, or type the numbers." },
  readLimit: { zh: "拍价签是会员专用，打数字也快。", en: "Snapping tags is for members." },
  readOff: { zh: "现在读不了照片，先打数字吧。", en: "Photos can't be read right now. Type the numbers instead." },
  readSlow: { zh: "网有点慢，没读成。再拍一次，或者直接打。", en: "Slow connection, it didn't go through. Try again, or type them." },
  weight: { zh: "重量", en: "Weight" },
  volume: { zh: "容量", en: "Volume" },
  count: { zh: "个数", en: "Count" },
  pack: { zh: "整包", en: "Whole pack" },
  packHint: { zh: "填分量", en: "add its size" },
  also: { zh: "同时看", en: "Also in" },
  noRates: { zh: "汇率没连上，重试", en: "No rate. Retry" },
  posterAsk: { zh: "扫一扫，比你手上的", en: "Scan to compare yours" },
  shareTitle: { zh: "发给朋友", en: "Send it to a friend" },
  shareWait: { zh: "正在画…", en: "Drawing it…" },
  shareFailed: { zh: "这台手机画不出来。截个屏也行。", en: "This phone couldn't draw it. A screenshot works too." },
  shareHold: { zh: "长按图片，发给朋友或者存到相册。", en: "Press and hold the picture to send it or save it." },
  shareHoldToo: { zh: "也可以长按图片存下来。", en: "You can also press and hold it to save it." },
  /* ---------- 记价本 ---------- */
  book: { zh: "记价本", en: "Prices" },
  bookName: { zh: "记价本", en: "Price book" },
  bookLine: { zh: "看到特价，点一下，就知道是不是真便宜。", en: "Spot a sale? Tap it to see if it's a real one." },
  bookEmpty: { zh: "常买的东西，点一下，记个价。下次看到特价，就知道是不是真便宜。", en: "Tap something you buy and note its price. Next sale, you'll know if it's real." },
  firstLine: { zh: "填好价格和分量，就记下来了。", en: "Fill in the price and the size, and it's saved." },
  note: { zh: "记一样", en: "Add something" },
  noteThis: { zh: "记下来", en: "Save it" },
  noted: { zh: "记下了", en: "Saved" },
  notedAs: { zh: "{name}记下了", en: "{name}: saved" },
  notNoted: { zh: "这次没记", en: "Not saved" },
  unnote: { zh: "不记", en: "Undo" },
  noteIt: { zh: "还是记下来", en: "Save it after all" },
  whichShop: { zh: "哪家店的价？", en: "Which shop?" },
  otherShop: { zh: "别家…", en: "Other…" },
  shopName: { zh: "店名", en: "Shop's name" },
  today: { zh: "今天", en: "Today" },
  before: { zh: "记过的最低价", en: "Your best price" },
  goodDeal: { zh: "便宜\n吗？", en: "Good\ndeal?" },
  toBook: { zh: "回记价本", en: "Back to the book" },
  whatIsIt: { zh: "记哪一样？", en: "What is it?" },
  ownName: { zh: "或者自己写，比如 三文鱼柳", en: "Or type its name" },
  ownNameLabel: { zh: "名字", en: "Name" },
  go: { zh: "好", en: "OK" },
  ghost: { zh: "点一下，记个价", en: "Tap to add" },
  seenAll: { zh: "记录", en: "Prices" },
  edit: { zh: "整理", en: "Edit" },
  editLine: { zh: "点一样，改名字、看记录，或者拿掉。", en: "Tap one to rename it, see its prices or take it out." },
  lowest: { zh: "最低", en: "Best" },
  crossOut: { zh: "划掉这次", en: "Cross this one out" },
  takeOut: { zh: "从记价本拿掉", en: "Take it out of the book" },
  tookOut: { zh: "拿掉了{name}。", en: "Took out {name}." },
  onPhone: { zh: "只存在这台手机上，久了不来可能会没。", en: "Only on this phone for now." },
  signIn: { zh: "登录存好", en: "Sign in to keep it" },
  unsaved: { zh: "还没存进账号，网好了会再试。", en: "Not on your account yet. It'll try again once you're online." },
  taken: { zh: "已经有一样叫这个名字了。", en: "Something else has that name." },
  shareSend: { zh: "发出去", en: "Send it" },
  shareSave: { zh: "存图片", en: "Save the picture" },
} satisfies Record<string, Say>;

export const say = (lang: Lang, key: keyof typeof W, with_: Record<string, string | number> = {}) => W[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(with_[k] ?? ""));
