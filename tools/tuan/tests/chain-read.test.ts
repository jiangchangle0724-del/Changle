// 贴名单 (T147, src/engine/chain-read.ts): the rosters of group chats, read into who wants what. Every name, number and
// address here is made up; the ways of writing are people's. One read wrong goes in here first, then into the rules.
import { describe, expect, it } from "vitest";
import { chainText, type ChainWords } from "../src/engine/chain";
import { inAlready, readChain, readRoster, rowKeys, sameName, type ChainRow, type ReadGood, type ReadPlace } from "../src/engine/chain-read";
import type { Order } from "../src/engine/types";
import { sampleBook } from "./sample";

const RICE = sampleBook(0);
const PLACES: ReadPlace[] = [...RICE.points.map((one) => ({ id: `p:${one.id}`, name: one.name })), ...RICE.rules.map((one) => ({ id: `r:${one.id}`, name: one.label }))];
const good = (id: string, name: string, variant = "", unit: ReadGood["unit"] = "portion"): ReadGood => ({ id, name, variant, unit, step: 1000, least: 1000 });
const DUMPLINGS = [good("pork", "猪肉白菜水饺 50个", "", "bag"), good("chive", "韭菜鸡蛋水饺 50个", "", "bag"), good("shrimp", "鲜虾水饺 50个", "", "bag"), good("cake", "手抓葱油饼", "", "pack")];
const KITCHEN = [good("dump", "手工猪肉白菜水饺", "", "bag"), good("kourou", "梅菜扣肉"), good("shizi", "红烧狮子头", "", "box"), good("nuomi", "腊味糯米鸡"), good("soup1", "冬瓜薏米排骨汤", "1升"), good("soup2", "冬瓜薏米排骨汤", "2升"), good("set", "两人家宴套餐")];
const POMELO = [good("pomelo", "福建琯溪蜜柚", "", "box")];
const BAKERY_ZH = [good("crois", "法式可颂", "", "each"), good("bagel", "原味贝果", "", "each"), good("toast", "北海道牛奶吐司", "", "each"), good("bun", "肉松小贝 6个", "", "box")];
const BAKERY = [good("sour", "Sourdough Loaf", "", "each"), good("roll", "Cinnamon Rolls (box of 6)", "", "box"), good("crois", "Butter Croissant", "", "each"), good("tart", "Egg Tart", "", "each")];

/** A row on one line: "#1 王小美 | rice×1 eggs×2 | @p:west | paid | ☎… | «note» | ?饺子×2(pork,chive)". */
const said = (row: ChainRow): string =>
  [
    `${row.no === null ? "" : `#${row.no} `}${row.name}`, row.lines.map((line) => `${line.itemId}×${line.qty / 1000}`).join(" "), row.place && `@${row.place}`, row.address && `[${row.address}]`, row.paid && "paid",
    row.phone && `☎${row.phone}`, row.note && `«${row.note}»`, row.off && "off", row.bare && "bare", ...row.ask.map((one) => `?${one.word}×${one.qty / 1000}(${one.among.join(",")})`),
  ].filter(Boolean).join(" | ");
const read = (text: string, goods: readonly ReadGood[] = RICE.items, places: readonly ReadPlace[] = PLACES): string[] => readChain(text, goods, places).map(said);
const one = (text: string, goods?: readonly ReadGood[]): string => read(`1. ${text}`, goods)[0];

describe("a roster in a group chat", () => {
  it("WeChat's own 接龙: the goods over it, then who wants what", () => {
    expect(read(`#接龙
本周大米团 周五到货
五常大米 10kg $38
土鸡蛋 30枚 $13.5

1. 王小美 大米1 鸡蛋2
2. 李雷 大米x2
3. Linda Huang 鸡蛋 3盒，本拿比自提
4. 张姐（楼上）大米一袋，鸡蛋两盒 已转
5. 小陈🌸 604-555-0123 珍珠米2袋 小米1包
6. 大米姐姐 鸡蛋1`)).toEqual([
      "#1 王小美 | rice×1 eggs×2",
      "#2 李雷 | rice×2",
      "#3 Linda Huang | eggs×3 | @p:burnaby",
      "#4 张姐(楼上) | rice×1 eggs×2 | paid",
      "#5 小陈 | pearl×2 millet×1 | ☎6045550123",
      "#6 大米姐姐 | eggs×1",
    ]);
  });

  it("the goods numbered too: the people are the list that starts over, with what they said on the lines under them", () => {
    expect(read(`本周团购
1. 五常大米 $38
2. 土鸡蛋 $13.5
周五晚上截单

1、王小美
大米1袋
鸡蛋2盒
2、李雷 大米2
周五下午来拿

付款：e-transfer pay@example.com`)).toEqual(["#1 王小美 | rice×1 eggs×2", "#2 李雷 | rice×2 | «周五下午来拿»"]);
    // (somebody took their name off, and nobody numbered it again; pasted from the middle)
    expect(read("7. 王小美 大米1\n9. 李雷 大米2")).toEqual(["#7 王小美 | rice×1", "#9 李雷 | rice×2"]);
    // (the goods alone, nobody in yet)
    expect(read("1. 五常大米 10kg $38\n2. 土鸡蛋 30枚 $13.5")).toEqual([]);
  });

  it("messages copied out of the chat, or a line each with no numbers", () => {
    expect(read(`王小美:
要两袋大米 一盒鸡蛋

李雷:
鸡蛋2盒谢谢`)).toEqual(["王小美 | rice×2 eggs×1", "李雷 | eggs×2"]);
    expect(read("王小美 大米1\n李雷 鸡蛋2\n大家周五见")).toEqual(["王小美 | rice×1", "李雷 | eggs×2"]);
    // (not everything said in a chat is an order)
    expect(read(`李雷 12/24 10:31
大米多少钱一袋？
王小美 12/24 10:32
$38
李雷 12/24 10:35
那我要2袋，大米
韩梅 12/24 10:36
好的`)).toEqual(["李雷 | rice×2"]);
  });

  it("the text we write for the group ourselves comes back as it was", () => {
    const words: ChainWords = { closes: "截单：周五", askTime: "问店家", stops: (n) => `${n} 处自提`, joined: (n) => `接龙（${n} 单）`, least: (q) => `${q}起`, perBuyer: (q) => `每人限 ${q}`, caseSize: (q) => `整箱 ${q}`, caseShort: (q) => `还差 ${q}`, and: "、", unit: { each: "个", box: "盒", bag: "袋", pack: "包", portion: "份", lb: "磅" } };
    const order = (seq: number, name: string, lines: [string, number][]): Order => ({ seq, name, status: "confirmed", lines: lines.map(([id, qty]) => ({ itemId: id, name: RICE.items.find((item) => item.id === id)!.name, unit: RICE.items.find((item) => item.id === id)!.unit, qty, price: 1, actual: null })) }) as unknown as Order;
    const text = chainText(RICE, "大米团", [order(1, "王小美", [["rice", 1000], ["eggs", 2000]]), order(2, "Linda Huang", [["lamb", 2500], ["millet", 1000]])], "https://changle.ca/tuan/t/aaaa2222", words, 0);
    expect(read(`${text}\n3. 李雷 珍珠米1`)).toEqual(["#1 王小美 | rice×1 eggs×2", "#2 Linda Huang | lamb×2.5 millet×1", "#3 李雷 | pearl×1"]);
  });
});

describe("rosters of other shops", () => {
  it("fish by the pound, the goods numbered in keys, a name with what it does for a living", () => {
    const sea = [good("prawn", "BC斑点虾", "", "lb"), good("scallop", "北海道带子", "", "lb"), good("salmon", "野生三文鱼", "", "lb")];
    const places = [{ id: "p:rmd", name: "列治文 · Aberdeen 附近" }, { id: "p:bby", name: "本拿比 · Metrotown" }, { id: "r:all", name: "大温送货" }];
    expect(read(`#接龙
周三海鲜团🦐
1️⃣斑点虾 $28/磅
2️⃣带子 $32/磅
3️⃣三文鱼 $15/磅
取货：列治文/本拿比
截止：周二晚8点

1. Cindy 斑点虾2磅，带子1磅 列治文
2. 🌸小雨妈妈🌸 1️⃣2磅 3️⃣1磅 本拿比
3. Kevin Z. 三文鱼 2 磅
4. 阿May 虾3磅
5. 小雨妈妈 加一磅带子
6. 静静 2磅虾+1磅三文鱼，本拿比取
7. A0-地产Jason 带子两磅
8. 吴先生 778-555-0134 三文鱼3磅送货
9. 8楼陈太 三文魚兩磅 已入數
10. @Tina 虾2磅 带子2磅 共4磅`, sea, places)).toEqual([
      "#1 Cindy | prawn×2 scallop×1 | @p:rmd",
      "#2 小雨妈妈 | prawn×2 salmon×1 | @p:bby",
      "#3 Kevin Z | salmon×2",
      "#4 阿May | prawn×3",
      "#5 小雨妈妈 | scallop×1",
      "#6 静静 | prawn×2 salmon×1 | @p:bby",
      "#7 A0-地产Jason | scallop×2",
      "#8 吴先生 | salmon×3 | @r:all | ☎7785550134",
      "#9 8楼陈太 | salmon×2 | paid",
      "#10 Tina | prawn×2 scallop×2",
    ]);
  });

  it("bread by the piece and the dozen, box lunches by their letter", () => {
    const bread = [good("crois", "法式可颂", "", "each"), good("bagel", "原味贝果", "", "each"), good("toast", "北海道牛奶吐司", "", "each")];
    expect(read(`1. Sophie 可颂*4 贝果*2
2. 大宝贝 贝果6个
3. 王姐 吐司1条 可颂2个（要烤焦一点）
4. 李小姐 各来一个
5. 牛奶妹 吐司2
6. 果果 1个贝果1个吐司
7. 小麦 每种都来2个
8. 张三 可颂半打
9. 李四 贝果一打`, bread)).toEqual([
      "#1 Sophie | crois×4 bagel×2", "#2 大宝贝 | bagel×6", "#3 王姐 | toast×1 crois×2 | «要烤焦一点»", "#4 李小姐 | crois×1 bagel×1 toast×1", "#5 牛奶妹 | toast×2",
      "#6 果果 | bagel×1 toast×1", "#7 小麦 | crois×2 bagel×2 toast×2", "#8 张三 | crois×6", "#9 李四 | bagel×12",
    ]);
    const lunch = [good("a", "A餐 宫保鸡丁饭"), good("b", "B餐 鱼香肉丝饭"), good("c", "C餐 红烧牛肉饭"), good("d", "D餐 素菜饭")];
    expect(read(`1. 张工 A餐2 C餐1 12:00送到
2. 前台Lily B×3
3. 财务部 A5 B5 C2 D1
4. 老李 A餐不要辣
5. 小周 a+b
6. 吴姐 牛肉饭1 肉丝饭2
7. 小A A1
8. 阿B 一份a一份c`, lunch)).toEqual([
      "#1 张工 | a×2 c×1 | «12:00送到»", "#2 前台Lily | b×3", "#3 财务部 | a×5 b×5 c×2 d×1", "#4 老李 | a×1 | «不要辣»", "#5 小周 | a×1 b×1", "#6 吴姐 | c×1 b×2", "#7 小A | a×1", "#8 阿B | a×1 c×1",
    ]);
  });

  it("one thing for everybody: a name by itself is one of it, and is said to be only a name", () => {
    expect(read(`#接龙 柚子团 $25一箱
1. 王小美
2. 李雷 2
3. 韩梅：1箱（周六拿）
4. Amy+1
5. 王姐2箱
6. 大李 +1 已付
7. 阿珍 我也要一箱
8. 小赵 +1+1
9. 老孙 取消`, POMELO)).toEqual([
      "#1 王小美 | pomelo×1 | bare", "#2 李雷 | pomelo×2", "#3 韩梅 | pomelo×1 | «周六拿»", "#4 Amy | pomelo×1", "#5 王姐 | pomelo×2", "#6 大李 | pomelo×1 | paid", "#7 阿珍 | pomelo×1", "#8 小赵 | pomelo×2", "#9 老孙 | «取消» | off",
    ]);
  });

  it("goods whose names are alike, a form somebody filled in, rows out of a spreadsheet", () => {
    const like = [good("rice", "五常大米 10kg", "", "bag"), good("rice5", "五常大米 5kg", "", "bag"), good("eggs", "土鸡蛋 30 枚", "", "box"), good("pancake", "鸡蛋饼"), good("ribs", "红烧排骨"), good("soup", "冬瓜排骨汤")];
    expect(read(`1. 王小美 大米10kg 2袋 鸡蛋1
2. 李雷 大米2
3. 韩梅 排骨1 排骨汤1
4. 张三 5kg大米1袋
5. 姓名：王五 商品：排骨 数量：2 备注：要新鲜的；电话：604-555-0100
6. 赵六 大米有货吗？要2袋
7. 孙七 跟楼上一样
8. 周八 大米（10kg）1袋 鸡蛋（30枚）2盒 共3样
9. 吴九 鸡蛋没有就算了`, like)).toEqual([
      "#1 王小美 | rice×2 eggs×1", "#2 李雷 | ?大米×2(rice,rice5)", "#3 韩梅 | ribs×1 soup×1", "#4 张三 | rice5×1", "#5 王五 | ribs×2 | ☎6045550100 | «要新鲜的»",
      "#6 赵六 | «有货吗» | ?大米×2(rice,rice5)", "#7 孙七 | ?大米×2(rice,rice5)", "#8 周八 | rice×1 eggs×2", "#9 吴九 | eggs×1 | «没有就算了»",
    ]);
    expect(read("序号\t昵称\t商品\t数量\t金额\n1\t王小美\t五常大米\t2\t76\n2\t李雷\t土鸡蛋\t1\t13.5")).toEqual(["#1 王小美 | rice×2", "#2 李雷 | eggs×1"]);
  });
});

describe("how many of what", () => {
  it("the number after it or before it, with a unit or without, in either numerals", () => {
    const same = ["大米2 鸡蛋1", "大米x2 鸡蛋x1", "大米*2，鸡蛋*1", "大米×2、鸡蛋×1", "大米2袋+鸡蛋1盒", "2袋大米 1盒鸡蛋", "2大米1鸡蛋", "两袋大米一盒鸡蛋", "大米两袋鸡蛋一盒", "大米 2 袋 鸡蛋 1 盒", "大米：2；鸡蛋：1", "大米(2) 鸡蛋(1)", "要2袋大米和1盒鸡蛋", "大米+2 鸡蛋+1", "大米2分，鸡蛋1分", "五常大米10kg 2袋、土鸡蛋30枚 1盒", "大米 10kg x2 / 鸡蛋"];
    for (const text of same) expect(one(`王小美 ${text}`), text).toBe("#1 王小美 | rice×2 eggs×1");
    expect(one("王小美 大米十二袋")).toBe("#1 王小美 | rice×12");
    expect(one("王小美 鸡蛋60枚")).toBe("#1 王小美 | eggs×2");
  });

  it("a number from China, in threes and fours or with its 86; what's pressed once somebody answers is no part of one", () => {
    for (const number of ["138 0013 8000", "138-0013-8000", "+86 138 0013 8000", "86-138-0013-8000"]) expect(one(`王小美 ${number} 大米2 鸡蛋1`), number).toBe("#1 王小美 | rice×2 eggs×1 | ☎8613800138000");
    expect(one("王小美 大米2 鸡蛋1 177 8555 0199")).toBe("#1 王小美 | rice×2 eggs×1 | ☎8617785550199");
    expect(one("王小美 1 778 555 0199 大米2 鸡蛋1")).toBe("#1 王小美 | rice×2 eggs×1 | ☎7785550199");
    expect(one("王小美 604-555-0123 ext 12 大米2 鸡蛋1")).toBe("#1 王小美 | rice×2 eggs×1 | ☎6045550123");
  });

  it("with nothing between the name and it; a colon after the name; none said is one", () => {
    expect(one("王小美大米1鸡蛋2")).toBe("#1 王小美 | rice×1 eggs×2");
    expect(one("王小美2袋大米")).toBe("#1 王小美 | rice×2");
    expect(one("王小美：大米2")).toBe("#1 王小美 | rice×2");
    expect(one("王小美 大米")).toBe("#1 王小美 | rice×1");
    expect(one("王小美大米")).toBe("#1 王小美 | rice×1");
    expect(one("大米2 鸡蛋1 王小美")).toBe("#1 王小美 | rice×2 eggs×1");
  });

  it("a nickname that's made of a good's characters, or runs into one with its number after a space", () => {
    expect(one("牛牛 牛腱1", [good("beef", "卤牛腱", "", "box"), good("fish", "酸菜鱼")])).toBe("#1 牛牛 | beef×1");
    expect(one("果果 贝果两个 牛角包1", BAKERY_ZH)).toBe("#1 果果 | bagel×2 crois×1");
    expect(one("牛牛北海道吐司2，可颂3", BAKERY_ZH)).toBe("#1 牛牛 | toast×2 crois×3");
    // …read whichever way leaves no number over
    expect(one("老孙头小贝 四份；可颂 三只", BAKERY_ZH)).toBe("#1 老孙头 | bun×4 crois×3");
    expect(one("米米妈吐司：4个 可颂：1个", BAKERY_ZH)).toBe("#1 米米妈 | toast×4 crois×1");
    expect(one("小米 2袋大米")).toBe("#1 小米 | rice×2");
  });

  it("what isn't on the list keeps its own number, and is asked about", () => {
    expect(one("王小美 豆腐2 鸡蛋1")).toBe("#1 王小美 | eggs×1 | ?豆腐2×2()");
    expect(one("王小美 鸡蛋1和两份豆腐")).toBe("#1 王小美 | eggs×1 | ?两份豆腐×2()");
    expect(one("王小美 我要订3豆腐 + 大米2袋")).toBe("#1 王小美 | rice×2 | ?3豆腐×3()");
    expect(one("王小美 大米2和可乐*3和鸡蛋1")).toBe("#1 王小美 | rice×2 eggs×1 | ?可乐*3×3()");
    // (what's said to the shop isn't a thing)
    for (const text of ["不要辣", "送到楼下", "麻烦分开装", "谢谢老板"]) expect(one(`王小美 大米2${text}`), text).toMatch(/^#1 王小美 \| rice×2(?: \| «[^»]+»)?$/);
    expect(one("王小美 大米2 门禁205")).toBe("#1 王小美 | rice×2 | «门禁205»");
  });

  it("a longer word isn't the good whose name is in it; how they'd like it may stand before the number", () => {
    const KITCHEN_ZH = [good("ribs", "玉米排骨汤"), good("fish", "酸菜鱼"), good("egg", "土鸡蛋", "", "box")];
    expect(one("李雷 冬瓜排骨汤1", KITCHEN_ZH)).toBe("#1 李雷 | ?冬瓜排骨汤1×1(ribs)");
    expect(one("李雷 鸡蛋饼2 酸菜鱼1", KITCHEN_ZH)).toBe("#1 李雷 | fish×1 | ?鸡蛋饼2×2(egg)");
    expect(one("李雷 两盒新鲜鸡蛋", KITCHEN_ZH)).toBe("#1 李雷 | ?两盒新鲜鸡蛋×2(egg)");
    expect(one("李雷 酱油2 鸡蛋1", [good("cake", "葱油饼"), ...KITCHEN_ZH])).toBe("#1 李雷 | egg×1 | ?酱油2×2()");
    // (what's in the word besides the name goes to the shop, if it's that one)
    expect(readChain("1. 李雷 冬瓜排骨汤1", KITCHEN_ZH, [])[0].ask[0].said).toBe("冬瓜");
    for (const text of ["酸菜鱼微辣2份", "2份微辣酸菜鱼", "酸菜鱼2份微辣"]) expect(one(`李雷 ${text}`, KITCHEN_ZH), text).toBe("#1 李雷 | fish×2 | «微辣»");
    expect(one("李雷 酸菜鱼不要香菜2份 排骨汤1", KITCHEN_ZH)).toBe("#1 李雷 | fish×2 ribs×1 | «不要香菜»");
  });

  it("one number for all of them", () => {
    for (const text of ["大米 鸡蛋各1", "大米、鸡蛋各一份", "大米和鸡蛋各来1份", "大米鸡蛋各1"]) expect(one(`李雷 ${text}`), text).toBe("#1 李雷 | rice×1 eggs×1");
    expect(one("李雷 大米鸡蛋各两份，小米1")).toBe("#1 李雷 | rice×2 eggs×2 millet×1");
    expect(one("李雷 每样1份", DUMPLINGS)).toBe("#1 李雷 | pork×1 chive×1 shrimp×1 cake×1");
    expect(one("李雷 全要", DUMPLINGS)).toBe("#1 李雷 | pork×1 chive×1 shrimp×1 cake×1");
  });

  it("where there's only one good, a number is enough", () => {
    for (const [text, n] of [["+1", 1], ["2", 2], ["2箱", 2], ["一箱", 1], ["来3箱 谢谢", 3], ["1箱，周五拿", 1], ["柚子两箱", 2], ["蜜柚+2", 2]] as const) expect(one(`韩梅 ${text}`, POMELO).split(" | ")[1], text).toBe(`pomelo×${n}`);
    // …or only one in the list above the names
    expect(read("#接龙\n五常大米 10kg 今天特价 $35\n\n1. 韩梅 +2\n2. 李雷 1袋")).toEqual(["#1 韩梅 | rice×2", "#2 李雷 | rice×1"]);
    // (a heading that has a good's name in it isn't the list)
    expect(read("鲜虾水饺团 周六到货\n\n1. 韩梅 豆腐2", DUMPLINGS)).toEqual(["#1 韩梅 | ?豆腐2×2()"]);
    // with several, it's asked which
    expect(one("韩梅 +2", DUMPLINGS)).toBe("#1 韩梅 | ?+2×2(pork,chive,shrimp,cake)");
  });

  it("by the letter or number the list above gave each", () => {
    const head = "#接龙\nA. 红烧狮子头 $16\nB. 梅菜扣肉 $18\nC、腊味糯米鸡 $12\n\n";
    expect(read(`${head}1. 王小美 A2 B1\n2. 李雷 a*1,c*2\n3. 韩梅 A、B各一\n4. Amy B款2份`, KITCHEN)).toEqual(["#1 王小美 | shizi×2 kourou×1", "#2 李雷 | shizi×1 nuomi×2", "#3 韩梅 | shizi×1 kourou×1", "#4 Amy | kourou×2"]);
    expect(read("①红烧狮子头 $16\n②梅菜扣肉 $18\n\n1. 王小美 ①2 ②1\n2. 李雷 ②×3", KITCHEN)).toEqual(["#1 王小美 | shizi×2 kourou×1", "#2 李雷 | kourou×3"]);
    expect(read("1号：红烧狮子头\n2号：梅菜扣肉\n\n1. 王小美 1号2份 2号1份\n2. 李雷 1号 2份\n3. 2号楼老张 1号1份", KITCHEN)).toEqual(["#1 王小美 | shizi×2 kourou×1", "#2 李雷 | shizi×2", "#3 2号楼老张 | shizi×1"]);
  });

  it("by weight, what's sold by weight", () => {
    for (const text of ["羊肉片3磅", "羊肉 3lb", "3磅羊肉", "羊肉3"]) expect(one(`李雷 ${text}`), text).toBe("#1 李雷 | lamb×3");
    expect(one("李雷 羊肉2.5磅 大米1")).toBe("#1 李雷 | lamb×2.5 rice×1");
    expect(one("李雷 羊肉一磅半")).toBe("#1 李雷 | lamb×1.5");
    expect(one("李雷 一磅半羊肉")).toBe("#1 李雷 | lamb×1.5");
    // (what's sold by the pound, asked for in something else: the nearest there is, to be asked about)
    expect(one("李雷 羊肉2公斤")).toBe("#1 李雷 | ?羊肉2公斤×4.5(lamb)");
    expect(one("李雷 羊肉3斤")).toBe("#1 李雷 | ?羊肉3斤×3.5(lamb)");
    expect(one("李雷 大米2公斤")).toBe("#1 李雷 | ?大米2公斤×1(rice)");
    expect(one("李雷 大米半袋")).toBe("#1 李雷 | ?大米0.5袋×1(rice)");
  });
});

describe("whose a number is", () => {
  it("whichever it stands closer to, a sign, what it's counted by, or the way the whole row is written", () => {
    const read = (text: string) => one(`李雷 ${text}`).split(" | ")[1];
    expect(read("大米2 鸡蛋")).toBe("rice×2 eggs×1");
    expect(read("大米 2鸡蛋")).toBe("rice×1 eggs×2");
    expect(read("大米+2盒鸡蛋")).toBe("rice×1 eggs×2");
    expect(read("大米 2袋 鸡蛋")).toBe("rice×2 eggs×1");
    expect(read("大米 2盒 鸡蛋")).toBe("rice×1 eggs×2");
    expect(read("2袋大米 鸡蛋1盒")).toBe("rice×2 eggs×1");
    expect(read("大米 x2 鸡蛋")).toBe("rice×2 eggs×1");
    expect(read("三袋大米+两盒鸡蛋+四包小米")).toBe("rice×3 eggs×2 millet×4");
    expect(read("大米 三袋 鸡蛋 两盒 小米 四包")).toBe("rice×3 eggs×2 millet×4");
    // (stuck to the next one by a slip, every time the same way round)
    expect(read("大米 3袋鸡蛋 2盒小米 4包")).toBe("rice×3 eggs×2 millet×4");
  });

  it("a name run into the goods", () => {
    for (const [text, name, goods] of [["小七一袋大米 鸡蛋2", "小七", "rice×1 eggs×2"], ["小七大米2", "小七", "rice×2"], ["李雷2袋大米1盒鸡蛋", "李雷", "rice×2 eggs×1"], ["老孙头鸡蛋 两盒", "老孙头", "eggs×2"], ["二宝妈3 袋 大米", "二宝妈", "rice×3"], ["李雷一袋大米+鸡蛋x2", "李雷", "rice×1 eggs×2"]]) expect(one(text), text).toBe(`#1 ${name} | ${goods}`);
    expect(one("大宝贝肉松小贝一份 贝果2", [good("bei", "肉松小贝"), good("bagel", "原味贝果")])).toBe("#1 大宝贝 | bei×1 bagel×2");
  });
});

describe("what people call things", () => {
  it("part of its name, another name for it, traditional characters, one character with a number", () => {
    expect(one("李雷 白菜2 韭菜1", DUMPLINGS)).toBe("#1 李雷 | pork×2 chive×1");
    expect(one("李雷 白菜饺子两袋、虾饺1", DUMPLINGS)).toBe("#1 李雷 | pork×2 shrimp×1");
    expect(one("李雷 豬肉白菜餃子2包 蔥油餅1", DUMPLINGS)).toBe("#1 李雷 | pork×2 cake×1");
    expect(one("李雷 虾2 饼1", DUMPLINGS)).toBe("#1 李雷 | shrimp×2 cake×1");
    expect(one("李雷 狮子头一份 扣肉2份 糯米鸡1", KITCHEN)).toBe("#1 李雷 | shizi×1 kourou×2 nuomi×1");
    expect(one("李雷 東北大米2")).toMatch(/^#1 李雷 \| rice×2/);
  });

  it("asks where it could be several, or isn't on the list", () => {
    expect(one("李雷 饺子2", DUMPLINGS)).toBe("#1 李雷 | ?饺子×2(pork,chive,shrimp)");
    expect(one("李雷 白菜1 豆腐2", DUMPLINGS)).toBe("#1 李雷 | pork×1 | ?豆腐2×2()");
    expect(one("李雷 排骨汤1", KITCHEN)).toBe("#1 李雷 | ?排骨汤×1(soup1,soup2)");
  });

  it("which of a good's options", () => {
    expect(one("李雷 排骨汤2升1份 扣肉1", KITCHEN)).toBe("#1 李雷 | soup2×1 kourou×1");
    expect(one("李雷 2升排骨汤1份", KITCHEN)).toBe("#1 李雷 | soup2×1");
    expect(one("李雷 排骨汤1升x2", KITCHEN)).toBe("#1 李雷 | soup1×2");
    expect(one("李雷 排骨汤（1升）2份、（2升）1份", KITCHEN)).toMatch(/soup1×2/);
    const sizes = [good("big", "红烧肉", "大份"), good("small", "红烧肉", "小份"), good("rice", "米饭")];
    expect(one("李雷 红烧肉大份2 米饭2", sizes)).toBe("#1 李雷 | big×2 rice×2");
    expect(one("李雷 大份红烧肉1个 小份红烧肉1个", sizes)).toBe("#1 李雷 | big×1 small×1");
    expect(one("李雷 红烧肉小的一份", sizes)).toBe("#1 李雷 | small×1");
  });

  // (T164: a pasted list makes kinds of one thing its options, and people order those by their own names)
  it("a good's option by its own name, or by how that begins, and no order for one of everything", () => {
    const TEA = [good("plain", "奶茶", "原味"), good("taro", "奶茶", "芋泥"), good("matcha", "奶茶", "抹茶"), good("bagel", "原味贝果"), good("fish", "酸菜鱼"), good("mild", "凉皮", "微辣"), good("hot", "凉皮", "特辣")];
    expect(read(`1. 小美 芋泥奶茶2 抹茶1
2. Tom 抹茶 1杯
3. 陈姐 芋泥、抹茶各一杯
4. 抹茶妹妹 芋泥2 原味贝果1
5. 小王 酸菜鱼微辣2份
6. 小钱 酸菜鱼1 微辣
7. 小孙 微辣特辣各一
8. 小周 红枣、枸杞各一包
9. 小吴 原味1`, TEA)).toEqual([
      "#1 小美 | taro×2 matcha×1", "#2 Tom | matcha×1", "#3 陈姐 | taro×1 matcha×1", "#4 抹茶妹妹 | taro×2 bagel×1", "#5 小王 | fish×2 | «微辣»", "#6 小钱 | fish×1 | «微辣»", "#7 小孙 | mild×1 hot×1",
      "#8 小周 | ?红枣×1() | ?枸杞×1()", "#9 小吴 | ?原味×1(plain,bagel)",
    ]);
    const FILLED = [good("pork", "饺子", "猪肉白菜", "bag"), good("chive", "饺子", "韭菜鸡蛋", "bag"), good("three", "饺子", "三鲜", "bag"), good("wonton", "馄饨", "", "bag")];
    expect(read("1. 小美 猪肉2 韭菜1\n2. 老李 三鲜饺子2袋 馄饨1\n3. 小张 饺子3份", FILLED)).toEqual(["#1 小美 | pork×2 chive×1", "#2 老李 | three×2 wonton×1", "#3 小张 | ?饺子×3(pork,chive,three)"]);
    const COOKIES = [good("chip", "Cookies", "chocolate chip", "each"), good("oat", "Cookies", "oatmeal", "each"), good("gold", "Earrings", "gold", "each"), good("silver", "Earrings", "silver", "each")];
    expect(read("1. Cara 6 chocolate chip, 6 oatmeal\n2. Dan - chocolate chip cookies x12 please\n3. Ben 2 silver\n4. Goldie gold earrings\n5. Eva one of each", COOKIES)).toEqual([
      "#1 Cara | chip×6 oat×6", "#2 Dan | chip×12", "#3 Ben | silver×2", "#4 Goldie | gold×1", "#5 Eva | chip×1 oat×1 gold×1 silver×1",
    ]);
  });
  it("an option of two words, a size, a box of so many, a dozen; two of them and then which", () => {
    const SHIRTS = [good("wm", "T恤", "白色 M"), good("wl", "T恤", "白色 L"), good("bm", "T恤", "黑色 M"), good("bag", "帆布袋")];
    expect(read("1. 小美 T恤 白色 L 一件\n2. 老李 白L 1 黑M 2\n3. 小周 M码白色T恤2件\n4. 阿May 白色T恤 L 1件\n5. 陈姐 白色一件\n6. 小吴 T恤白色 M T恤白色 L", SHIRTS)).toEqual([
      "#1 小美 | wl×1", "#2 老李 | wl×1 bm×2", "#3 小周 | wm×2", "#4 阿May | wl×1", "#5 陈姐 | ?白色×1(wm,wl)", "#6 小吴 | wm×1 wl×1",
    ]);
    const BOXES = [good("six", "Cookies", "box of 6", "each"), good("twelve", "Cookies", "box of 12", "each"), good("doz", "Tamales", "dozen", "each"), good("half", "Tamales", "half dozen", "each"), good("scone", "Scones", "", "each")];
    expect(read("1. Amy cookies box of 12 x1\n2. Ben 2 boxes of 6 cookies\n3. Fay cookies (box of 6) 3\n4. Maria 2 dozen tamales\n5. Jose half dozen tamales\n6. Ana half dozen scones and two box of 12", BOXES)).toEqual([
      "#1 Amy | twelve×1", "#2 Ben | six×2", "#3 Fay | six×3", "#4 Maria | doz×2", "#5 Jose | half×1", "#6 Ana | scone×6 twelve×2",
    ]);
    const DISHES = [good("big", "红烧肉", "大份"), good("small", "红烧肉", "小份"), good("mild", "凉皮", "微辣"), good("hot", "凉皮", "特辣"), good("beef", "牛肉酱"), good("egg12", "鸡蛋", "一打"), good("egg30", "鸡蛋", "30枚")];
    expect(read("1. 小美 红烧肉（大份）4份\n2. 老李 红烧肉-小份 2份\n3. 小周 凉皮2 微辣特辣各一\n4. 陈姐 凉皮5 微辣2特辣2\n5. 小吴 酱牛肉2份\n6. 阿芳 牛肉酱2，要微辣的\n7. 大刘 鸡蛋两打", DISHES)).toEqual([
      "#1 小美 | big×4", "#2 老李 | small×2", "#3 小周 | mild×1 hot×1", "#4 陈姐 | mild×2 hot×2 | ?凉皮×5(mild,hot)", "#5 小吴 | ?酱牛肉2份×2(beef)", "#6 阿芳 | beef×2 | «要微辣的»", "#7 大刘 | egg12×2",
    ]);
  });

  it("each of these, one of them not on the list; so many dumplings, and then which", () => {
    const FOUR = [good("pork", "猪肉白菜水饺", "", "bag"), good("chive", "韭菜鸡蛋水饺", "", "bag"), good("shrimp", "鲜虾水饺", "", "bag"), good("plain", "奶茶", "原味"), good("taro", "奶茶", "芋泥")];
    expect(read("1. 李雷 猪肉白菜、虾仁各一袋\n2. 小雨妈妈 豆腐、白菜饺各2\n3. 小芒果 饺子3 白菜2韭菜1\n4. 张姐 饺子3 白菜2\n5. 小周 奶茶：芋泥2、原味1\n6. 小吴 少糖 芋泥、红豆各1", FOUR)).toEqual([
      "#1 李雷 | pork×1 | ?虾仁×1()", "#2 小雨妈妈 | pork×2 | ?豆腐×2()", "#3 小芒果 | pork×2 chive×1", "#4 张姐 | pork×2 | ?饺子×3(pork,chive,shrimp)", "#5 小周 | taro×2 plain×1", "#6 小吴 | taro×1 | «少糖» | ?红豆×1()",
    ]);
  });

  // (tried on the live example shop, 2026-12-25)
  it("in brackets what one is, and after them how many", () => {
    const THREE = [good("ball", "红烧狮子头", "", "box"), good("pork", "梅菜扣肉"), good("dump", "水饺", "", "bag")];
    expect(read("1. 陈伯 红烧狮子头（一盒）3盒\n2. 王姐 水饺（50只）2袋、扣肉（1份）x2\n3. 小李 水饺（2袋）\n4. 老张 狮子头（两盒）、扣肉1\n5. 小周 狮子头（3盒）水饺2袋\n6. 小吴 水饺（2袋）3点来取", THREE)).toEqual([
      "#1 陈伯 | ball×3", "#2 王姐 | dump×2 pork×2", "#3 小李 | dump×2", "#4 老张 | ball×2 pork×1", "#5 小周 | ball×3 dump×2", "#6 小吴 | dump×2 | «3点来取»",
    ]);
  });

  // (T165)
  it("a number between what's on the list and what isn't is the one's before it, where the row begins with a thing", () => {
    const SOME = [good("sauce", "辣牛肉酱"), good("rice10", "东北大米 10kg"), good("rice5", "东北大米 5kg"), good("egg", "土鸡蛋", "", "box"), good("millet", "小米", "2lb"), good("lamb", "羊肉", "", "lb"), good("olive", "Focaccia", "olive"), good("large", "Milk tea", "large"), good("small", "Milk tea", "small")];
    expect(read("1. 老李，豆腐脑 2份 辣牛肉酱，麻烦了\n2. 豆豆，鸡蛋饼 2份 东北大米 10kg 5份 东北大米 5kg\n3. 花花：2lb 小米 2 羊肉 3 列治文取\n4. 阿芳 羊肉2lb 小米1\n5. Olive: 2 lemon tarts & 3 olive focaccia\n6. Dana W: Milk tea, small: 4 + Iced tea, large: 2", SOME)).toEqual([
      "#1 老李 | sauce×1 | ?豆腐脑 2份×2()", "#2 豆豆 | rice10×5 rice5×1 | ?鸡蛋饼 2份×2(egg)", "#3 花花 | millet×2 lamb×3 | @r:rmd", "#4 阿芳 | lamb×2 millet×1", "#5 Olive | olive×3 | ?2 lemon tarts×2()", "#6 Dana W | small×4 | ?Iced tea, large: 2×2(large,small)",
    ]);
  });

  it("in English", () => {
    expect(one("Amy 2 sourdough, 1 croissant", BAKERY)).toBe("#1 Amy | sour×2 crois×1");
    expect(one("Ben - Cinnamon rolls x1, egg tarts x6", BAKERY)).toBe("#1 Ben | roll×1 tart×6");
    expect(one("Chloe: Sourdough", BAKERY)).toBe("#1 Chloe | sour×1");
    expect(one("Mary Ann sourdough (2) paid", BAKERY)).toBe("#1 Mary Ann | sour×2 | paid");
    expect(read("1. Amy – 2 x Sourdough, 1 x Egg tart\n2. Bob: sourdough x 2; cinnamon rolls 1 box\n3. Carol 1 dozen egg tarts\n4. Dave Lee 604.555.0177 egg tart ×12 pick up 6pm\n5. Eve sourdough + egg tart\n6. Frank 3 loaves sourdough, e-transferred", BAKERY)).toEqual([
      "#1 Amy | sour×2 tart×1", "#2 Bob | sour×2 roll×1", "#3 Carol | tart×12", "#4 Dave Lee | tart×12 | ☎6045550177 | «pick up 6pm»", "#5 Eve | sour×1 tart×1", "#6 Frank | sour×3 | paid",
    ]);
  });
});

describe("what else they say", () => {
  it("where they get it, by a place's name or its part of town, and an address to bring it to", () => {
    expect(one("李雷 大米1 本拿比拿")).toBe("#1 李雷 | rice×1 | @p:burnaby");
    expect(one("李雷 大米1，Metrotown 自提")).toBe("#1 李雷 | rice×1 | @p:burnaby");
    expect(one("李雷 大米1 送列治文")).toBe("#1 李雷 | rice×1 | @r:rmd");
    expect(one("李雷 大米1 送货 1234 No. 3 Rd, Richmond")).toBe("#1 李雷 | rice×1 | @r:rmd | [1234 No. 3 Rd]");
    expect(one("李雷 大米1 列治文")).toBe("#1 李雷 | rice×1 | @r:rmd");
    expect(one("李雷 大米1 大学区")).toBe("#1 李雷 | rice×1 | @p:campus");
  });

  it("paid or not; a price isn't how many, nor is a time, a day or a floor", () => {
    for (const text of ["已付", "已转账", "转了", "付过了", "已付款", "paid", "已轉"]) expect(one(`李雷 大米1 ${text}`), text).toBe("#1 李雷 | rice×1 | paid");
    for (const text of ["还没付", "未付款", "没转"]) expect(one(`李雷 大米1 ${text}`), text).toBe("#1 李雷 | rice×1");
    for (const text of ["大米1 $38", "大米1 38刀", "大米1 共$38", "大米1袋 38元"]) expect(one(`李雷 ${text}`), text).toBe("#1 李雷 | rice×1");
    expect(one("李雷 大米 3点来拿")).toBe("#1 李雷 | rice×1 | «3点来拿»");
    expect(one("李雷 大米1 12/26下午拿")).toMatch(/^#1 李雷 \| rice×1 \| «12\/26/);
    expect(one("李雷 鸡蛋1 2号来")).toBe("#1 李雷 | eggs×1 | «2号来»");
  });

  it("a word to the shop, what they don't want, the same as the one above, and taking it back", () => {
    expect(one("李雷 葱油饼2 不要葱", DUMPLINGS)).toBe("#1 李雷 | cake×2 | «不要葱»");
    expect(one("李雷 大米1 不要鸡蛋了")).toMatch(/^#1 李雷 \| rice×1 \| «不要鸡蛋/);
    expect(one("李雷 我要大米1袋，谢谢")).toBe("#1 李雷 | rice×1");
    expect(one("李雷 大米不要了，鸡蛋2")).toMatch(/^#1 李雷 \| eggs×2 \| «大米/);
    expect(one("李雷 大米换成珍珠米2袋")).toMatch(/^#1 李雷 \| pearl×2 \| «大米/);
    expect(one("李雷 鸡蛋 30枚 1盒")).toBe("#1 李雷 | eggs×1");
    expect(one("李雷 1盒鸡蛋（30枚）")).toBe("#1 李雷 | eggs×1");
    expect(one("李雷 大米1 1-604-555-0123")).toBe("#1 李雷 | rice×1 | ☎6045550123");
    expect(one("李雷 大米1 13800138000")).toBe("#1 李雷 | rice×1 | ☎13800138000");
    expect(read("1. 王小美 大米1 鸡蛋2\n2. 李雷 同上\n3. 韩梅 取消")).toEqual(["#1 王小美 | rice×1 eggs×2", "#2 李雷 | rice×1 eggs×2", "#3 韩梅 | «取消» | off"]);
    expect(read("例 张三 大米1\n1. 王小美 大米1")).toEqual(["#1 王小美 | rice×1"]);
  });

  it("each row keeps what was written, and nothing is made of nothing", () => {
    expect(readChain("1. 小陈🌸 大米1\n   鸡蛋2", RICE.items, PLACES).map((row) => row.raw)).toEqual(["1. 小陈🌸 大米1\n鸡蛋2"]);
    expect(read("")).toEqual([]);
    expect(read("大家好，周五开团")).toEqual([]);
    expect(one("李雷")).toBe("#1 李雷");
  });
});

describe("written from orders it knows, and read back (T216)", () => {
  const SHOP = [good("rice", "五常大米 10kg", "", "bag"), good("eggs", "散养土鸡蛋 30枚", "", "box"), good("kourou", "梅菜扣肉"), good("chicken", "三杯鸡"), good("belly", "五花肉"), good("bing", "手抓葱油饼", "", "pack"), good("tea", "奶茶", "原味", "each"), good("taro", "奶茶", "芋泥", "each")];

  it("a line each with no numbers: one with a phone number, or with what it all comes to, is an order like the rest, and takes nobody else's", () => {
    expect(read("糖糖妈：扣肉3\n老王：葱油饼5 604-555-0123\n李雷：葱油饼2", SHOP)).toEqual(["糖糖妈 | kourou×3", "老王 | bing×5 | ☎6045550123", "李雷 | bing×2"]);
    expect(read("糖糖妈 扣肉 3盒\n老王 葱油饼5份 共$56\n李雷 鸡蛋x2（$27）\n小陈 大米1 鸡蛋1 一共51.5刀", SHOP)).toEqual(["糖糖妈 | kourou×3", "老王 | bing×5", "李雷 | eggs×2", "小陈 | rice×1 eggs×1"]);
    // (what the list itself costs is still nobody's order)
    expect(read("五常大米 $38\n土鸡蛋 $13.5\n老王 大米2袋 $76", SHOP)).toEqual(["老王 | rice×2"]);
    expect(read("老王 大米2 18:30\n李雷 扣肉1 19:00", SHOP).map((row) => row.split(" | ").slice(0, 2).join(" | "))).toEqual(["老王 | rice×2", "李雷 | kourou×1"]);
  });
  it("messages with the day and the time they were said", () => {
    for (const when of ["12/31 10:32", "2026-12-31 10:32:08", "2026年12月31日 上午10:32", "10:32", "12月31日 10:32"]) expect(read(`王小美 ${when}\n大米2 鸡蛋1\n李雷 ${when}\n扣肉3`, SHOP), when).toEqual(["王小美 | rice×2 eggs×1", "李雷 | kourou×3"]);
  });
  it("a number that a name begins with, a name that a number's word is in: 大米五袋, 奶茶三杯, 三杯鸡, 五花肉", () => {
    for (const [text, want] of [["大米五袋", "rice×5"], ["五包葱油饼 大米1", "bing×5 rice×1"], ["鸡蛋(1盒)+五常大米(4袋)+两份扣肉", "eggs×1 rice×4 kourou×2"], ["芋泥奶茶三杯", "taro×3"], ["奶茶芋泥4杯", "taro×4"], ["2杯原味奶茶 三杯鸡1", "tea×2 chicken×1"], ["三杯鸡三份 五花肉五份", "chicken×3 belly×5"]] as const) expect(one(`王小美 ${text}`, SHOP), text).toBe(`#1 王小美 | ${want}`);
  });
  it("three of it, and a Friday; one of it, and then their number", () => {
    expect([one("李雷 大米：2 扣肉-3 周五来拿", SHOP), one("李雷 大米3 月底来拿", SHOP), one("李雷 大米2 3周后拿", SHOP), one("李雷 大米2 3月5号来拿", SHOP)]).toEqual(["#1 李雷 | rice×2 kourou×3 | «周五来拿»", "#1 李雷 | rice×3 | «月底来拿»", "#1 李雷 | rice×2 | «3周后拿»", "#1 李雷 | rice×2 | «3月5号来拿»"]);
    expect([one("老王 葱油饼(2包)+大米*1 604-555-0123", SHOP), one("老王 大米2 +1 604-555-0123", SHOP), one("老王 大米2 1-604-555-0123", SHOP)]).toEqual(["#1 老王 | bing×2 rice×1 | ☎6045550123", "#1 老王 | rice×2 | ☎6045550123", "#1 老王 | rice×2 | ☎6045550123"]);
  });
  it("by the letter with an x behind it; two words and a surname", () => {
    expect(read("A、五常大米 $38\nB、梅菜扣肉 $18\n\n1. 王小美 Ax2 Bx1\n2. 李雷 Bx3", SHOP)).toEqual(["#1 王小美 | rice×2 kourou×1", "#2 李雷 | kourou×3"]);
    expect(read("1. Grace Liu croissant x2, sourdough x1\n2. Bob Lee egg tart 3", BAKERY)).toEqual(["#1 Grace Liu | crois×2 sour×1", "#2 Bob Lee | tart×3"]);
    expect(read("1. Amy Chen+3\n2. 王小美+2", POMELO)).toEqual(["#1 Amy Chen | pomelo×3", "#2 王小美 | pomelo×2"]);
  });
  it("numbers people wrote themselves, twice, skipped, out of order or not at all: each has their own order, and nobody has another's", () => {
    const four = (numbers: string[], end = "\n") => read(numbers.map((no, at) => `${no}${["王小美 大米1", "李雷 大米2", "张姐 鸡蛋1", "小陈 扣肉3"][at]}`).join(end), SHOP).map((row) => row.replace(/^#\d+ /, ""));
    const want = ["王小美 | rice×1", "李雷 | rice×2", "张姐 | eggs×1", "小陈 | kourou×3"];
    for (const numbers of [["1. ", "2. ", "2. ", "3. "], ["1. ", "1. ", "1. ", "1. "], ["1. ", "2. ", "9. ", "10. "], ["1. ", "2. ", "4. ", "3. "], ["1. ", "2. ", "", "3. "], ["1. ", "", "", ""], ["1。", "2。", "3。", "4。"], ["1，", "2，", "3，", "4，"], ["#1 ", "#2 ", "#3 ", "#4 "], ["No.1 ", "No.2 ", "No.3 ", "No.4 "], ["9️⃣", "🔟", "11️⃣", "1️⃣2️⃣"]]) expect(four(numbers), numbers.join("|")).toEqual(want);
    expect([four(["1. ", "2. ", "", ""], "\n\n"), four(["1.", "2.", "3.", "4."], "  "), four(["", "", "", ""], "；")]).toEqual([want, want, want]);
    // what somebody goes on with is still theirs, and a floor is part of a name
    expect(read("1. 王小美 大米1\n还要 鸡蛋1\n2. 李雷\n大米2\n2. 张姐\n鸡蛋1\n3.2楼张太 扣肉1\n周五下午来拿", SHOP)).toEqual(["#1 王小美 | rice×1 eggs×1 | «还要»", "#2 李雷 | rice×2", "#2 张姐 | eggs×1", "#3 2楼张太 | kourou×1 | «周五下午来拿»"]);
    expect(read("1. 王小美：1.大米2 2.鸡蛋1\n2. 李雷 大米1；鸡蛋3", SHOP)).toEqual(["#1 王小美 | rice×2 eggs×1", "#2 李雷 | rice×1 eggs×3"]);
  });
  it("only the goods were numbered, or lettered, and the people under them not", () => {
    for (const [list, orders] of [["1. 五常大米 $38\n2. 土鸡蛋 $13.5", "王小美 大米1\n李雷 鸡蛋2 大米1"], ["①五常大米 $38\n②土鸡蛋 $13.5", "王小美 ①x1\n李雷 ②x2 ①x1"], ["A. 五常大米 $38\nB. 土鸡蛋 $13.5", "王小美 A1\n李雷 B2 A1"]] as const)
      for (const between of ["\n", "\n\n"]) expect(read(list + between + orders, SHOP), list).toEqual(["王小美 | rice×1", "李雷 | eggs×2 rice×1"]);
  });
  it("a line that says how many of something and is in nobody's row is said, and the list itself and how to pay aren't", () => {
    const got = readRoster("本周大米团\n五常大米 10kg $38\n王小美 大米1\n\n1. 李雷 大米2\n2. 张姐 鸡蛋1\n\n合计：大米3 鸡蛋1\n付款：e-transfer pay@example.com\n谢谢大家", SHOP, PLACES);
    expect([got.rows.map((row) => row.name), got.left]).toEqual([["李雷", "张姐"], ["王小美 大米1", "合计：大米3 鸡蛋1"]]);
    expect(readRoster("1. 五常大米 10kg\n2. 土鸡蛋 30枚\n\n王小美 大米1", SHOP, PLACES).left).toEqual([]);
  });
  it("every way of writing how many, under every way of beginning a row", () => {
    const wants = [[["rice", "大米", "袋", 2], ["kourou", "扣肉", "份", 1]], [["eggs", "土鸡蛋", "盒", 3]], [["bing", "葱油饼", "包", 1], ["belly", "五花肉", "份", 4], ["rice", "五常大米", "袋", 1]]] as const;
    const names = ["王小美", "Linda", "糖糖妈"];
    const ways = ["S#", "S #", "Sx#", "S x#", "S×#", "S*#", "S#U", "S #U", "S一U", "#US", "一US", "#S", "S：#", "S-#", "S（#）", "S(#U)", "S=#"];
    const inHan = ["", "一", "两", "三", "四"];
    for (const way of ways)
      for (const [head, join, tail] of [["1. N ", " ", ""], ["1、N：", "，", " 谢谢"], ["N：", "、", " 共$56"], ["N ", "+", " 604-555-0123"], ["1️⃣N ", "；", "（已付）"]] as const) {
        const text = wants.map((some, at) => head.replace("1", String(at + 1)).replace("N", names[at]) + some.map(([, short, unit, many]) => way.replace("一", inHan[many]).replace("#", String(many)).replace("U", unit).replace("S", short)).join(join) + tail).join("\n");
        expect(readChain(text, SHOP, PLACES).map((row) => [row.name, row.lines.map((line) => `${line.itemId}×${line.qty / 1000}`).join(" "), row.ask.length]), text).toEqual(wants.map((some, at) => [names[at], some.map(([id, , , many]) => `${id}×${many}`).join(" "), 0]));
      }
  });
});

describe("a roster pasted again", () => {
  const there = [{ seq: 4, name: "王小美", lines: [["rice", 1000]] as [string, number][] }, { seq: 2, name: "Linda Huang", lines: [["eggs", 2000], ["rice", 1000]] as [string, number][] }];

  it("knows who's in already, by their name however it's written, and whether it's the very same", () => {
    const row = (name: string, lines: [string, number][]) => ({ name, lines: lines.map(([itemId, qty]) => ({ itemId, qty })) });
    expect(inAlready(row("🌸 王小美", [["rice", 1000]]), there)).toEqual({ seq: 4, same: true });
    expect(inAlready(row("linda  huang", [["rice", 1000], ["eggs", 2000]]), there)).toEqual({ seq: 2, same: true });
    expect(inAlready(row("王小美", [["rice", 2000]]), there)).toEqual({ seq: 4, same: false });
    expect(inAlready(row("李雷", [["rice", 1000]]), there)).toBeNull();
    expect(inAlready(row("", [["rice", 1000]]), [{ seq: 1, name: "", lines: [["rice", 1000]] }])).toBeNull();
    expect([sameName("陳太", "陈太"), sameName("Amy ", "amy"), sameName("", "")]).toEqual([true, true, false]);
  });

  it("each line has a key of its own: its words, not its number; two of the very same are two; in a shop's own goods, the day too", async () => {
    const keys = (rows: string[], list = "list1", day = "") => rowKeys(list, rows.map((raw) => ({ raw })), day);
    const [a, b, c] = await keys(["1. 王小美 大米1", "2. 李雷 大米1", "3. 王小美 大米1"]);
    expect(new Set([a, b, c]).size).toBe(3);
    // (李雷 left, and everybody moved up; written a little differently, and with one more)
    expect(await keys(["1、王小美  大米１", "2. 王小美 大米1", "3. 韩梅 大米1"])).toEqual([a, c, expect.stringMatching(/^cr-[0-9a-f]{40}$/)]);
    expect((await keys(["1. 王小美 大米1"], "list2"))[0]).not.toBe(a);
    expect((await keys(["1. 王小美 大米1"], "list1", "2026-12-25"))[0]).not.toBe((await keys(["1. 王小美 大米1"], "list1", "2027-01-01"))[0]);
  });
});
