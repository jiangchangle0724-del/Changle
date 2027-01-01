import { describe, expect, it } from "vitest";
import { readList } from "../src/engine/paste";

// Made-up shops' lists, written the many ways people write them, read back (T165). Every good has to come out by its name,
// its option and its price; a line that's lost, or put on the good before it, is how a new shop opens with a hole in it.

interface Good {
  name: string;
  price?: number;
  /** what it comes in, each at a price */
  kinds?: [string, number][];
  by?: string;
  was?: number;
  holds?: string;
}
const ZH: Good[] = [
  { name: "猪肉白菜水饺", price: 22, by: "袋", holds: "50个/袋" }, { name: "手抓葱油饼", price: 12, by: "包", holds: "5张/包" }, { name: "红烧狮子头", price: 18, by: "盒" }, { name: "梅菜扣肉", price: 25, by: "份", was: 30 },
  { name: "巴斯克蛋糕", kinds: [["6寸", 45], ["8寸", 65]] }, { name: "提拉米苏", kinds: [["小份", 9], ["大份", 16]] }, { name: "蛋挞", price: 2.5, by: "个" }, { name: "手工牛轧糖", price: 18, by: "包", was: 22 },
  { name: "奶茶", kinds: [["原味", 5], ["芋泥", 6], ["抹茶", 6.5]] }, { name: "东北大米", kinds: [["5kg", 28], ["10kg", 52]] }, { name: "五花肉", price: 7.99, by: "磅" }, { name: "凉皮", kinds: [["微辣", 9], ["特辣", 9.5]] },
  { name: "肉夹馍", price: 8, by: "个" }, { name: "手工皂", price: 8, by: "块" }, { name: "桂花糕", price: 10, by: "盒" }, { name: "口水鸡", price: 16, by: "份" },
];
const EN: Good[] = [
  { name: "Sourdough loaf", price: 9, by: "each" }, { name: "Cinnamon rolls", price: 24, by: "box", holds: "box of 6" }, { name: "Focaccia", kinds: [["Half", 9], ["Full", 16]] }, { name: "Egg tart", price: 2.75, by: "each" }, { name: "Green tea", price: 4, by: "cup" },
  { name: "Milk tea", kinds: [["Small", 5], ["Large", 6.5]] }, { name: "Garlic bread", price: 8, by: "each" }, { name: "Tamales", kinds: [["Pork", 3], ["Cheese", 3.5]] }, { name: "Beef pie", price: 12, by: "each", was: 15 }, { name: "Chocolate cake", kinds: [["6 inch", 38], ["8 inch", 52]] },
  { name: "Pork belly", price: 7.99, by: "lb" }, { name: "Dumplings", price: 20, by: "bag", holds: "50 pcs" }, { name: "Lavender soap", price: 8, by: "bar" }, { name: "Kimchi", kinds: [["500 g", 9], ["1 kg", 16]] },
];
type Money = (n: number, by?: string) => string;
const said = (n: number): string => (Number.isInteger(n) ? `${n}` : n.toFixed(2).replace(/0$/, ""));
/** With no sign, a price needs its name beside it. */
const BARE: Money = (n) => said(n);
const MONEY_ZH: Money[] = [
  (n) => `$${said(n)}`, (n, by) => `$${said(n)}${by ? `/${by}` : ""}`, (n) => `$${n.toFixed(2)}`, (n) => `${said(n)}刀`, (n, by) => `${said(n)}刀${by ? `一${by}` : ""}`, (n, by) => `${said(n)}元${by ? `/${by}` : ""}`, (n) => `${said(n)}加币`, (n) => `${said(n)}块`,
  (n) => `${said(n)}$`, (n, by) => `${by ? `每${by}` : ""}${said(n)}刀`, (n, by) => `${by ? `一${by}` : ""}$${said(n)}`, (n, by) => `${said(n)}${by ? `/${by}` : ""}`, BARE,
];
const MONEY_EN: Money[] = [(n) => `$${said(n)}`, (n) => `$${n.toFixed(2)}`, (n, by) => `$${said(n)}${by ? `/${by}` : ""}`, (n, by) => `$${said(n)}${by ? (by === "each" ? " each" : ` per ${by}`) : ""}`, (n) => `CAD ${said(n)}`, (n) => `${said(n)} dollars`, BARE];
const MARKS: ((n: number) => string)[] = [() => "", (n) => `${n}. `, (n) => `${n}、`, (n) => `${n}) `, () => "• ", () => "- ", () => "🥟 "];
const NOTES_ZH = ["皮薄馅大，每天现包", "冷冻，加热即食", "过敏原：小麦、大豆", "（少油少盐）"], NOTES_EN = ["Baked fresh every morning", "Contains: wheat, milk", "(vegan)", "My grandma's recipe"];
const ALSO_ZH = ["（限量20份）", " 🔥", " 每人限2份", " 第二件半价", "（冷冻）", " 需提前一天订"], ALSO_EN = [" (limit 2)", " 🔥", " - frozen", " (20 left)", " NEW", " *vegan"];
const CHAT_ZH = ["满3件9折", "微信：abc123", "电话 604-555-0123", "地址：1234 Example St, Burnaby", "上周卖了120份", "只收现金", "名额有限，先到先得", "共12款", "2026年1月3日取货", "满100减10", "营业时间 10:00-18:00", "周五晚8点截单，周六2-4点列治文取", "满$50免费送列治文，其他$5"];
const CHAT_EN = ["Text 604-555-0123 to order", "Pickup 2-5pm", "Only 20 spots left", "Order by Dec 28", "FoodSafe certified #12345", "Add a card +$2", "Min order $20", "10% off over $100", "Delivery $5 in Richmond, free over $60"];
const HEADS_ZH = ["【热菜】", "——甜品——", "饮品：", "🍰 甜品 🍰"], HEADS_EN = ["[Mains]", "== Bakery ==", "Drinks:"];

const key = (name: string, kind: string): string => `${name}[${kind}]`.toLowerCase().replace(/\s+/g, "");

/** The same numbers every time. */
function dice(seed: number): { pick: <T>(all: readonly T[]) => T; chance: (of: number) => boolean } {
  let at = seed;
  const next = () => {
    at = (at + 0x6d2b79f5) | 0;
    let n = Math.imul(at ^ (at >>> 15), 1 | at);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32;
  };
  return { pick: (all) => all[Math.floor(next() * all.length)], chance: (of) => next() < of };
}

function madeUp({ pick, chance }: ReturnType<typeof dice>): { text: string; truth: Map<string, number> } {
  const zh = chance(0.6), all = zh ? ZH : EN, some = new Set<Good>();
  for (const many = pick([3, 4, 5, 6, 7]); some.size < many; ) some.add(pick(all));
  const money = pick(zh ? MONEY_ZH : MONEY_EN), mark = pick(MARKS);
  const join = pick(zh ? [" ", "：", " - ", " —— ", "......", "，", " | ", "=", "~", " → "] : [" ", ": ", " - ", " ..... ", " | ", ", ", " = ", " — "]);
  const below = money !== BARE && chance(0.15), blank = chance(0.2), holds = chance(0.4), was = money !== BARE && chance(0.4), notes = !below && chance(0.3), also = !below && chance(0.3), parts = chance(0.2), again = chance(0.5);
  // (under a name with no mark there's no telling where its kinds end)
  const how = pick(["in a row", mark(1) ? "under" : "each", "each", "in brackets", "after a colon", "in pairs"]);
  const lines: string[] = [], truth = new Map<string, number>();
  if (chance(0.5)) lines.push(pick(zh ? ["阿珍私房菜 周六接龙", "【小满烘焙】本周菜单", "🎄圣诞预订开始啦🎄", "#接龙"] : ["Holiday menu", "Amy's kitchen — pre-order", "🎄 Christmas bake sale"]));
  let n = 0;
  for (const { name, price, kinds, by, was: old, holds: inIt } of some) {
    if (parts && (!n || chance(0.3))) {
      lines.push(pick(zh ? HEADS_ZH : HEADS_EN));
      if (again) n = 0;
    }
    const begin = () => mark(++n);
    if (kinds) {
      for (const [kind, cost] of kinds) truth.set(key(name, kind), Math.round(cost * 100));
      const gap = zh && !/^\d/.test(kinds[0][0]) ? pick(["", " "]) : " ";
      if (below) for (const [kind, cost] of kinds) lines.push(`${begin()}${name} ${kind}`, money(cost));
      else if (how === "in a row") lines.push(`${begin()}${name}${join}${kinds.map(([kind, cost]) => `${kind} ${money(cost)}`).join(pick([" / ", "; ", zh ? "，" : ", "]))}`);
      else if (how === "under") lines.push(`${begin()}${name}`, ...kinds.map(([kind, cost]) => `${kind}${join}${money(cost)}`));
      else if (how === "each") for (const [kind, cost] of kinds) lines.push(`${begin()}${name} ${kind}${join}${money(cost)}`);
      else if (how === "in brackets") for (const [kind, cost] of kinds) lines.push(`${begin()}${name}${zh ? `（${kind}）` : ` (${kind})`}${join}${money(cost)}`);
      else if (how === "after a colon") lines.push(`${begin()}${name}${zh ? "：" : ": "}${kinds.map(([kind, cost]) => `${kind}${gap}${money(cost)}`).join(zh ? pick(["，", "、", "；"]) : ", ")}`);
      else lines.push(`${begin()}${name} ${kinds.map(([kind]) => kind).join("/")}${join}${kinds.map(([, cost]) => money(cost)).join("/")}`);
    } else {
      truth.set(key(name, ""), Math.round(price! * 100));
      const before = was && old ? pick(zh ? [`原价${money(old)} 特价`, `原价${money(old)}，现价`] : [`was ${money(old)} now `, `reg ${money(old)}, sale `]) : "";
      const title = `${begin()}${name}${holds && inIt ? (zh ? `（${inIt}）` : ` (${inIt})`) : ""}`;
      if (below) lines.push(title, `${before}${money(price!, by)}`);
      else lines.push(`${title}${join}${before}${money(price!, by)}${also && chance(0.5) ? pick(zh ? ALSO_ZH : ALSO_EN) : ""}`);
    }
    if (notes && chance(0.5)) lines.push(pick(zh ? NOTES_ZH : NOTES_EN));
    if (blank) lines.push("");
  }
  for (const _ of pick([[], [1], [1, 2]])) lines.splice(chance(0.4) ? 0 : lines.length, 0, pick(zh ? CHAT_ZH : CHAT_EN));
  return { text: lines.join("\n"), truth };
}

describe("lists written every which way", () => {
  it("give every good by its name, its option and its price, and nothing that isn't one", () => {
    const roll = dice(9);
    const wrong: string[] = [];
    for (let list = 0; list < 2000; list++) {
      const { text, truth } = madeUp(roll);
      const goods = readList(text).goods;
      const read = new Map(goods.map((good) => [key(good.name, good.variant), good.price]));
      // ("凉皮 微辣" as a good of its own is what it is, too)
      for (const [name, price] of truth) if (read.get(name) === price || read.get(`${name.replace("[", "").slice(0, -1)}[]`) === price) read.delete(read.has(name) ? name : `${name.replace("[", "").slice(0, -1)}[]`);
        else wrong.push(`${text}\n→ no ${name} at ${price / 100}`);
      for (const [name, price] of read) wrong.push(`${text}\n→ what's ${name} at ${price / 100}?`);
    }
    expect(wrong.slice(0, 3)).toEqual([]);
  });
});

describe("a name with what it comes in, and a line for each under it", () => {
  const read = (text: string) => readList(text).goods.map(({ name, variant, price }) => [name, variant, price]);
  it.each([
    ["烤鸭 半只/整只\n半只 20\n整只 38", [["烤鸭", "半只", 2000], ["烤鸭", "整只", 3800]]],
    ["烤鸭（半只/整只）\n半只 $20\n整只 $38\n米饭 $2", [["烤鸭", "半只", 2000], ["烤鸭", "整只", 3800], ["米饭", "", 200]]],
    ["水饺 猪肉/韭菜\n猪肉 22\n韭菜 20", [["水饺", "猪肉", 2200], ["水饺", "韭菜", 2000]]],
    ["米饭 2\n水饺：猪肉、韭菜、三鲜\n三鲜 24\n猪肉 22\n韭菜 20", [["米饭", "", 200], ["水饺", "三鲜", 2400], ["水饺", "猪肉", 2200], ["水饺", "韭菜", 2000]]],
    ["Duck: half / whole\nhalf $20\nwhole $38", [["Duck", "half", 2000], ["Duck", "whole", 3800]]],
    ["Bubble tea (original/taro)\nOriginal $5\nTaro $6", [["Bubble tea", "Original", 500], ["Bubble tea", "Taro", 600]]],
  ] as [string, [string, string, number][]][])("%s", (text, goods) => expect(read(text)).toEqual(goods));

  it("…and not what only has a slash in it, or other goods under it", () => {
    expect(read("自取/送货\n红烧肉 18\n排骨 20")).toEqual([["红烧肉", "", 1800], ["排骨", "", 2000]]);
    expect(read("水饺 猪肉/韭菜\n红烧肉 18\n排骨 20")).toEqual([["红烧肉", "", 1800], ["排骨", "", 2000]]);
  });
});
