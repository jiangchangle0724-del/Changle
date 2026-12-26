import { describe, expect, it } from "vitest";
import { readChain, type ReadGood } from "../src/engine/chain-read";

// Made-up orders, written the many ways people write them, read back (T164). Whatever the reader makes of a row, it may
// never put down something they didn't say: a row is right, or it's asked about.

type Good = [name: string, variant: string, counted?: "个" | "袋" | "磅"];
const LISTS: { zh: boolean; goods: Good[]; strangers: Good[] }[] = [
  { zh: true, goods: [["奶茶", "原味"], ["奶茶", "芋泥"], ["奶茶", "抹茶"], ["柠檬茶", ""], ["蛋挞", "", "个"]], strangers: [["玫瑰茶", ""], ["抹茶蛋糕", ""], ["牛奶", "1 L"]] },
  { zh: true, goods: [["巴斯克", "6寸"], ["巴斯克", "8寸"], ["提拉米苏", "6寸"], ["提拉米苏", "8寸"], ["可颂", "", "个"]], strangers: [["豆沙包", ""], ["芒果布丁", ""]] },
  { zh: true, goods: [["泡菜", "1 kg"], ["泡菜", "500 g"], ["萝卜泡菜", ""], ["辣牛肉酱", ""]], strangers: [["酱牛肉", ""], ["鸭脖", "麻辣"]] },
  { zh: true, goods: [["凉皮", "微辣"], ["凉皮", "特辣"], ["肉夹馍", ""], ["酸菜鱼", ""], ["米饭", ""]], strangers: [["酸辣粉", "微辣"], ["大米粥", ""]] },
  { zh: true, goods: [["T恤", "白色 M"], ["T恤", "白色 L"], ["T恤", "黑色 M"], ["帆布袋", ""]], strangers: [["红豆汤", ""]] },
  { zh: true, goods: [["饺子", "猪肉白菜", "袋"], ["饺子", "韭菜鸡蛋", "袋"], ["饺子", "三鲜", "袋"], ["馄饨", "", "袋"]], strangers: [["鸡蛋饼", ""], ["葱油饼", ""]] },
  { zh: true, goods: [["红烧肉", "大份"], ["红烧肉", "小份"], ["米饭", ""], ["水煮鱼", ""], ["冬瓜排骨汤", ""]], strangers: [["肉松面包", ""], ["豆腐脑", ""]] },
  { zh: true, goods: [["东北大米 10kg", ""], ["东北大米 5kg", ""], ["小米", "2lb"], ["羊肉", "", "磅"]], strangers: [["鸭脖", "麻辣"]] },
  { zh: false, goods: [["Focaccia", "rosemary"], ["Focaccia", "olive"], ["Sourdough", ""], ["Cinnamon rolls", ""]], strangers: [["Olive oil", ""], ["Muffins", ""]] },
  { zh: false, goods: [["Cookies", "chocolate chip"], ["Cookies", "oatmeal"], ["Brownies", ""], ["Banana bread", ""]], strangers: [["Chocolate cake", ""], ["Banana muffins", ""]] },
  { zh: false, goods: [["White tee", "S"], ["White tee", "M"], ["White tee", "L"], ["Tote bag", ""]], strangers: [["Grey hat", ""]] },
  { zh: false, goods: [["Tamales", "pork"], ["Tamales", "chicken"], ["Tamales", "cheese"], ["Horchata", ""]], strangers: [["Pork buns", ""], ["Iced tea", "large"]] },
  { zh: false, goods: [["Cookies", "box of 6"], ["Cookies", "box of 12"], ["Scones", ""]], strangers: [["Bagels", ""]] },
];
const HAN = ["", "一", "两", "三", "四", "五"], WORD = ["", "one", "two", "three", "four", "five"];
const WAYS: ((good: Good, n: number) => string)[] = [
  ([name, how, by = "份"], n) => `${how}${name}${n}${by}`,
  ([name, how, by = "份"], n) => (how ? `${name}（${how}）${n}${by}` : `${name}${n}${by}`),
  ([name, how], n) => `${name}${how && ` ${how}`} x${n}`,
  ([name, how], n) => `${name}${how && ` ${how}`}*${n}`,
  ([name, how, by = "份"], n) => `${name}${how && `-${how}`} ${n}${by}`,
  ([name, how, by = "份"], n) => `${HAN[n]}${by}${how}${/^[a-z]/i.test(name) && /[a-z]$/i.test(how) ? " " : ""}${name}`,
  ([name, how, by = "份"], n) => `${how && `${how}的`}${name}${HAN[n]}${by}`,
  ([name, how], n) => `${how && `${how} `}${name} ${n}`,
  ([name, how], n) => `${name}:${how && `${how}:`}${n}`,
  // (what one is, in brackets, then how many)
  ([name, how, by = "份"], n) => `${name}（${how || `一${by}`}）${HAN[n]}${by}`,
];
const WAYS_EN: typeof WAYS = [
  ([name, how], n) => `${n} ${how && `${how} `}${name}`,
  ([name, how], n) => `${name}${how && ` ${how}`} x${n}`,
  ([name, how], n) => `${name}${how && ` (${how})`} x ${n}`,
  ([name, how], n) => `${n}x ${name}${how && ` - ${how}`}`,
  ([name, how], n) => `${name}${how && `, ${how}`}: ${n}`,
  ([name, how], n) => `${WORD[n]} ${how && `${how.toLowerCase()} `}${name.toLowerCase()}`,
];

/** The same numbers every time. */
function dice(seed: number): <T>(all: readonly T[]) => T {
  let at = seed;
  return (all) => {
    at = (at + 0x6d2b79f5) | 0;
    let n = Math.imul(at ^ (at >>> 15), 1 | at);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return all[Math.floor((((n ^ (n >>> 14)) >>> 0) / 2 ** 32) * all.length)];
  };
}
const show = (lines: ReadonlyMap<string, number>, goods: readonly Good[]): string => [...lines].map(([id, qty]) => `${goods[Number(id)].join(" ").trim()}×${qty / 1000}`).sort().join(", ");

function tryOut(strangers: boolean): { all: number; right: number; wrong: string[]; lost: string[] } {
  const pick = dice(strangers ? 20 : 12);
  const out = { all: 0, right: 0, wrong: [] as string[], lost: [] as string[] };
  for (const list of LISTS) {
    const goods: ReadGood[] = list.goods.map(([name, variant, by], at) => ({ id: String(at), name, variant, unit: by === "个" ? "each" : by === "袋" ? "bag" : by === "磅" ? "lb" : "portion", step: 1000, least: 1000 }));
    for (let row = 0; row < 90; row++) {
      const wants = new Map<string, number>();
      for (const _ of pick([[1], [1, 2], [1, 2, 3]])) wants.set(pick(goods).id, pick([1, 2, 3, 4, 5]) * 1000);
      const way = pick(list.zh ? WAYS : WAYS_EN);
      const said = [...wants].map(([id, qty]) => way(list.goods[Number(id)], qty / 1000));
      if (strangers) said.splice(pick([0, said.length]), 0, way(pick(list.strangers), 2));
      const text = `1. ${pick(list.zh ? ["小美", "老李", "阿May", "大宝贝", "小芒果", "王太太", "一一"] : ["Amy", "Ben K", "Olive", "Rosemary T.", "Large Marge", "Mr. Brown", "Kim Lee"])}${pick(list.zh ? [" ", "：", "，"] : [" ", ": ", " - "])}${said.join(pick(list.zh ? ["，", " ", "+", "、"] : [", ", " + ", " and ", " & "]))}${pick(list.zh ? ["", " 已付", " 列治文取", " 不要香菜", "，麻烦了"] : ["", " paid", " Metrotown", " thanks!", " - no nuts please"])}`;
      const [got] = readChain(text, goods, [{ id: "p:1", name: "列治文" }, { id: "p:2", name: "Metrotown" }]);
      const read = new Map(got.lines.map((line) => [line.itemId, line.qty]));
      const heard = `${text} → ${show(read, list.goods)} ${got.ask.map((one) => `?${one.word}`).join(" ")}`;
      out.all++;
      if ([...read].some(([id, qty]) => wants.get(id) !== qty)) out.wrong.push(heard);
      else if (!got.ask.length && (strangers || read.size < wants.size)) out.lost.push(heard);
      else if (!got.ask.length) out.right++;
    }
  }
  return out;
}

describe("orders written every which way", () => {
  it("are read as they were said, or asked about", () => {
    const { all, right, wrong, lost } = tryOut(false);
    expect(wrong).toEqual([]);
    expect(lost).toEqual([]);
    expect(right / all).toBeGreaterThan(0.95);
  });
  it("and something that isn't on the list is asked about, not taken for what is, and not let go", () => {
    const { wrong, lost } = tryOut(true);
    expect(wrong).toEqual([]);
    expect(lost).toEqual([]);
  });
});
