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
/** 左边, or 第 2 个 (with "the" in English where it needs one). */
const the = (lang: Lang, i: number, n: number) => (lang === "zh" || n > 3 ? which(lang, i, n) : `the ${which(lang, i, n)} one`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (lang: Lang, names: string[]) => (lang === "zh" ? (names.length === 2 ? names.join("和") : names.join("、")) : names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** The headline, and the line under it. `per` is a price per unit as it is shown on the tags. */
export function headline(lang: Lang, look: Look, packs: Pack[], per: (i: number) => { price: string; unit: string }): { title: string; line: string } {
  const zh = lang === "zh";
  const n = packs.length;
  const first = look.per.findIndex((v) => v !== null);
  switch (look.verdict) {
    case "none":
      return zh ? { title: "哪个更划算？", line: "照着价签打数字，或者直接拍一张。" } : { title: "Which one wins?", line: "Type what's on the tags, or snap a photo." };
    case "one": {
      const p = per(first);
      return zh ? { title: `${perWord(lang, p.unit)} ${p.price}`, line: "再填另一个，马上知道买哪个。" } : { title: `${p.price} ${perWord(lang, p.unit)}`, line: "Now the other one, to see which wins." };
    }
    case "kinds":
      return zh ? { title: "这两样没法比", line: "一个按重量，一个按容量。换成同一种单位再试。" } : { title: "Can't compare these", line: "Weight, volume and count don't mix. Use one kind of unit." };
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

/** 每 100 毫升, per 100 mL; 每公斤, per kg */
export const perWord = (lang: Lang, unit: string) => (lang === "zh" ? `每${/^\d/.test(unit) ? " " : ""}${unit}` : `per ${unit}`);

/** Only worth saying of a big pack that costs more: it has to be used up to be the bargain. */
export function useUpText(lang: Lang, look: Look, n: number): string | null {
  if (!look.useUp || look.next === null) return null;
  const b = the(lang, look.best[0], n);
  return lang === "zh" ? `${b}量大，用掉 ${look.useUp}% 以上才真的省。` : `${cap(b)} is bigger: you save only if you use up ${look.useUp}% of it.`;
}

/** What the picture says, for someone who can't see it: each thing, its price, size and price per unit. */
export function readOut(lang: Lang, i: number, n: number, p: Pack, cur: Code, per: { price: string; unit: string } | null) {
  const name = cap(which(lang, i, n));
  const price = p.price ? money(lang, Number(p.price), cur) : "";
  if (!per) return lang === "zh" ? `${name}还没填完` : `${name}: not filled in yet`;
  return lang === "zh" ? `${name}：${price}，${sizeText(lang, p)}，${perWord(lang, per.unit)} ${per.price}` : `${name}: ${price} for ${sizeText(lang, p)}, ${per.price} ${perWord(lang, per.unit)}`;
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
  remove: { zh: "拿走这个", en: "Take away" },
  share: { zh: "分享", en: "Share" },
  past: { zh: "最近比过的", en: "Recent" },
  pastNone: { zh: "比过的会留在这里，只存在这台手机上。", en: "What you compare is kept here, on this phone only." },
  pastClear: { zh: "清除记录", en: "Clear the list" },
  putBack: { zh: "放回来", en: "Put it back" },
  keypad: { zh: "数字键盘", en: "Keypad" },
  reading: { zh: "正在看价签", en: "Reading the tags" },
  readingNote: { zh: "照片只用来读价格，读完就丢。", en: "The photo is only read for prices, then thrown away." },
  readDone: { zh: "数字是照片里读的，看一眼对不对。", en: "Read off your photo. Check the numbers." },
  readOne: { zh: "读到一个，再拍另一个，或者直接打。", en: "Got one. Snap the other, or type it." },
  readNone: { zh: "没看清价签。凑近一点再拍，或者直接打数字。", en: "Couldn't read a tag. Get closer, or type the numbers." },
  readLimit: { zh: "今天拍照读价签的次数用完了，打数字也很快。", en: "That's today's photo reads used up. Typing works just as well." },
  readOff: { zh: "现在读不了照片，先打数字吧。", en: "Photos can't be read right now. Type the numbers instead." },
  readSlow: { zh: "网有点慢，没读成。再拍一次，或者直接打。", en: "Slow connection, it didn't go through. Try again, or type them." },
  weight: { zh: "重量", en: "Weight" },
  volume: { zh: "容量", en: "Volume" },
  count: { zh: "个数", en: "Count" },
  pack: { zh: "整包", en: "Whole pack" },
  packHint: { zh: "填分量", en: "add its size" },
  also: { zh: "同时看", en: "Also in" },
  noRates: { zh: "汇率没连上，再试一次", en: "No rate. Try again" },
  posterAsk: { zh: "扫一扫，比你手上的", en: "Scan to compare yours" },
  shareTitle: { zh: "发给朋友", en: "Send it to a friend" },
  shareWait: { zh: "正在画…", en: "Drawing it…" },
  shareFailed: { zh: "这台手机画不出来。截个屏也行。", en: "This phone couldn't draw it. A screenshot works too." },
  shareHold: { zh: "长按图片，发给朋友或者存到相册。", en: "Press and hold the picture to send it or save it." },
  shareHoldToo: { zh: "也可以长按图片存下来。", en: "You can also press and hold it to save it." },
  shareSend: { zh: "发出去", en: "Send it" },
  shareSave: { zh: "存图片", en: "Save the picture" },
} satisfies Record<string, Say>;

export const say = (lang: Lang, key: keyof typeof W, with_: Record<string, string | number> = {}) => W[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(with_[k] ?? ""));
