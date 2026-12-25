// 一键搬家 (T120, src/engine/paste.ts): the lists merchants already have, read into goods. Every list here is made up, in
// the ways people write them: numbers with a $ or 刀 or nothing, a price on the line below, sizes, price before and now,
// headings, a spreadsheet's rows, and what isn't goods (how to pay, where to pick up, other people's orders).
import { describe, expect, it } from "vitest";
import { asItem, readList, type PastedGood } from "../src/engine/paste";
import { ITEMS_MAX, readOffer } from "../src/engine/offer";
import { offerDoc } from "./sample";

/** A good on one line: "[section] name <option> | $price (was …) /unit · pack {limits} «detail»". */
const said = (good: PastedGood): string =>
  [
    good.section && `[${good.section}] `, good.name, good.variant && ` <${good.variant}>`, ` | $${good.price / 100}`, good.compareAt && ` (was ${good.compareAt / 100})`,
    good.unit && ` /${good.unit}`, good.pack && ` · ${good.pack}`, good.stock !== null && ` {${good.stock}}`, good.perBuyer !== null && ` {≤${good.perBuyer}}`,
    good.multi && ` {${good.multi.n}:${good.multi.pct}}`, good.allergens && ` {${good.allergens}}`, good.out && " {out}", good.detail && ` «${good.detail.replace(/\n/g, "⏎")}»`,
  ].filter(Boolean).join("");
const goods = (text: string): string[] => readList(text).goods.map(said);

describe("a list in a group chat", () => {
  it("numbered, with how to pay, where to pick up and who's in around it", () => {
    const read = readList(`【阿婆私房菜】本周六自提🥟
1️⃣ 手工猪肉白菜水饺（50个/袋）$22
2️⃣ 梅菜扣肉 $18/份
3️⃣ 红烧狮子头 4个 原价$20 特价$16
4️⃣ 腊味糯米鸡 2个一份 $12
🚗满$60免费送货 列治文/温哥华
💰e-transfer: pay@example.com
⏰周五晚8点截单
接龙：
1. 小美 水饺x2 $44
2. Linda 扣肉1`);
    expect(read.goods.map(said)).toEqual(["手工猪肉白菜水饺 | $22 /bag · 50 个", "梅菜扣肉 | $18 /portion", "红烧狮子头 | $16 (was 20) /portion · 4 个", "腊味糯米鸡 | $12 /portion · 2 个"]);
    expect(read.left).toEqual(["【阿婆私房菜】本周六自提🥟", "🚗满$60免费送货 列治文/温哥华", "💰e-transfer: pay@example.com", "⏰周五晚8点截单"]);
  });

  it("WeChat's own 接龙: the orders after it aren't goods, whatever they come to", () => {
    const read = readList(`#接龙
本周六海鲜团
波士顿龙虾 $16.99/磅
温哥华螃蟹 $13.5/磅
斑点虾 限量20份 $35 每人限2份

1. 张三 2只龙虾
2. 李四 螃蟹1
3. 王五 龙虾1只 $30`);
    expect(read.title).toBe("本周六海鲜团");
    expect(read.goods.map(said)).toEqual(["波士顿龙虾 | $16.99 /lb", "温哥华螃蟹 | $13.5 /lb", "斑点虾 | $35 {20} {≤2}"]);
  });

  it("a name, a line about it and the price, one block each; sizes of one thing are its options", () => {
    expect(goods(`北海道牛奶吐司
口感柔软，不加防腐剂
🍞 $9/个

巴斯克芝士蛋糕
6寸 $36
8寸 $48

提拉米苏（盒装）
$12.5`)).toEqual(["北海道牛奶吐司 | $9 /each «口感柔软，不加防腐剂»", "巴斯克芝士蛋糕 <6寸> | $36", "巴斯克芝士蛋糕 <8寸> | $48", "提拉米苏（盒装） | $12.5"]);
    expect(goods(`1. 手工水饺
规格：50个/袋
含：小麦、大豆
价格：$22
2. 梅菜扣肉
$18`)).toEqual(["手工水饺 | $22 /bag · 50 个 {小麦、大豆}", "梅菜扣肉 | $18"]);
    expect(goods(`【巴斯克蛋糕】
6寸 $36
8寸 $48
【提拉米苏】
$12.5/盒`)).toEqual(["巴斯克蛋糕 <6寸> | $36", "巴斯克蛋糕 <8寸> | $48", "提拉米苏 | $12.5 /box"]);
  });

  it("the ways people write a price", () => {
    expect(goods(`水饺50个22刀
扣肉一份18加币
牛腱 $18.99/磅
散养土鸡蛋 9刀/盒 3盒25刀
虾饺 15元/盒
肠粉 8块一份
酱牛肉..........$25
炸酱面 $12-18
钩针小包 $45起
【新品】芋泥麻薯包：$15（6个一盒）
$9 面包`)).toEqual([
      "水饺 | $22 /portion · 50 个", "扣肉 | $18 /portion", "牛腱 | $18.99 /lb", "散养土鸡蛋 | $9 /box «3 盒 $25»", "虾饺 | $15 /box", "肠粉 | $8 /portion", "酱牛肉 | $25", "炸酱面 | $12 «$12–18»", "钩针小包 | $45 «$45 起»",
      "芋泥麻薯包 | $15 /box · 6 个", "面包 | $9",
    ]);
  });

  it("a price before and a price now", () => {
    expect(goods(`水饺 $22→$18
扣肉 ~~$20~~ $16
鸡汤 $14（原价$18）
虾仁 原价20现价15
奶黄包 第二件半价 $9
烧卖 $7（买二送一）`)).toEqual(["水饺 | $18 (was 22)", "扣肉 | $16 (was 20)", "鸡汤 | $14 (was 18)", "虾仁 | $15 (was 20)", "奶黄包 | $9 {2:50}", "烧卖 | $7 {3:100}"]);
  });

  it("no money sign anywhere: the number a line ends with, and nothing that's a phone number, a date or an address", () => {
    expect(readList(`水饺 50个 22
扣肉 一份 18
牛腱 1磅 19.99
送货 5
12月26日 周六取货
604-555-0123
列治文 8181 Cambie Rd`)).toMatchObject({ goods: [{ name: "水饺", price: 2200, pack: "50 个" }, { name: "扣肉", price: 1800, unit: "portion" }, { name: "牛腱", price: 1999, pack: "1 磅", unit: null }], left: ["送货 5", "12月26日 周六取货", "604-555-0123", "列治文 8181 Cambie Rd"] });
    expect(goods("水饺：22\n扣肉：18元\n鸡汤：14")).toEqual(["水饺 | $22", "扣肉 | $18", "鸡汤 | $14"]);
    expect(goods("大家好，今天天气不错\n明天见")).toEqual([]);
  });

  it("a name that ends as a unit does stays whole", () => {
    expect(goods("全麦面包 $6\n薯条 $5\n炸鸡块 $9\n水煮鱼片 $19\n烤肉串 $3\n三杯鸡 $15\n2磅装龙虾 $40")).toEqual(["全麦面包 | $6", "薯条 | $5", "炸鸡块 | $9", "水煮鱼片 | $19", "烤肉串 | $3", "三杯鸡 | $15", "2磅装龙虾 | $40"]);
  });

  it("sections under their headings; a heading alone is the list's own name", () => {
    expect(goods(`【点心】
虾饺 $8
【汤】
冬瓜薏米排骨汤 $14
老火靓汤 小份$10 大份$16`)).toEqual(["[点心] 虾饺 | $8", "[汤] 冬瓜薏米排骨汤 | $14", "[汤] 老火靓汤 <小份> | $10", "[汤] 老火靓汤 <大份> | $16"]);
    expect(goods("【圣诞菜单】\n1. 水饺 $22\n2. 扣肉 $18")).toEqual(["水饺 | $22", "扣肉 | $18"]);
    // (as this site's own 接龙 text writes them, src/engine/chain.ts: its first line says the first good again)
    expect(goods(`东北珍珠米 15lb · $22.50/袋
截单：11月21日 周五 20:00
https://changle.ca/tuan/t/example

【米店】周末米面团

米
· 东北珍珠米 15lb $22.50/袋
· 五常大米 10kg $45.00/袋（1 袋起）
面
· 高筋面粉 5kg $15.00/袋

接龙（3 单）
1. 小美 五常大米 10kg×1`)).toEqual(["[米] 东北珍珠米 | $22.5 /bag · 15 lb", "[米] 五常大米 | $45 /bag · 10 kg «1 袋起»", "[面] 高筋面粉 | $15 /bag · 5 kg"]);
  });

  it("what's said under a good is said of it; one with no price is left out, and one sold out is marked", () => {
    const read = readList(`🦆北京烤鸭 $58/只（配饼+酱）限量10只
皮脆肉嫩
🐟清蒸石斑 时价
🍖蜜汁叉烧 $22/磅
🍚腊味饭（售罄）$16
奶茶 中杯$5 大杯$6.5 加珍珠+$1`);
    expect(read.goods.map(said)).toEqual(["北京烤鸭 | $58 /each {10} «配饼+酱⏎皮脆肉嫩»", "蜜汁叉烧 | $22 /lb", "腊味饭 | $16 {out}", "奶茶 <中杯> | $5", "奶茶 <大杯> | $6.5 «加珍珠 +$1»"]);
    expect(read.left).toEqual(["🐟清蒸石斑 时价"]);
  });

  it("how many, however it's written, is never the price", () => {
    for (const [line, ...as] of [
      ["1. Pork buns x6 $12", "Pork buns | $12 · 6 pcs"], ["6x Samosas $9", "Samosas | $9 · 6 pcs"], ["Spring rolls (10) $14", "Spring rolls | $14 · 10 pcs"], ["Tart shells 12ct $6", "Tart shells | $6 · 12 ct"],
      ["Pork buns $12 x6", "Pork buns | $12 · 6 pcs"], ["鲜肉包 x6个 $12", "鲜肉包 | $12 · 6 个"], ["鲜肉包*6 12刀", "鲜肉包 | $12 · 6 个"], ["水饺 50 $22", "水饺 50 | $22"], ["Size 8 slippers $120", "Size 8 slippers | $120"], ["水饺 22$ 50个", "水饺 | $22 · 50 个"],
      ["可乐 330ml*6 $8", "可乐 | $8 · 330 ml × 6"], ["Beer 6x330ml $18", "Beer | $18 · 6 × 330 ml"], ["饺子（50个）x2 $40", "饺子 | $40 · 50 个 × 2"], ["五花肉 $6/斤", "五花肉 | $6 · 1 斤"], ["Box 4x6 $9", "Box 4x6 | $9"],
      // sizes by a letter are no litres; what's more of the same is said of it
      ["Latte S $4 / L $5", "Latte <S> | $4", "Latte <L> | $5"], ["蛋糕 S$30 M$40 L$50", "蛋糕 <S> | $30", "蛋糕 <M> | $40", "蛋糕 <L> | $50"], ["Brownies S (4) $12 / L (9) $24", "Brownies <S> | $12 · 4 pcs", "Brownies <L> | $24 · 9 pcs"],
      ["Pork buns x6 $12, x12 $22", "Pork buns <6 pcs> | $12 · 6 pcs", "Pork buns <12 pcs> | $22"], ["Matcha latte $6.5 / Oat +$1", "Matcha latte | $6.5 «Oat +$1»"],
    ]) expect([line, ...goods(line).map((one) => one.replace(" /portion", ""))]).toEqual([line, ...as]);
  });

  it("in English, and in traditional characters", () => {
    expect(goods(`APPETIZERS
Spring rolls (4 pcs) $8.50
Crispy, with sweet chili sauce

MAINS
Sourdough loaf - $9
Cinnamon rolls (box of 6) - $18
Basque cheesecake 6" - $36 / 8" - $48
Eggs, free run, dozen $9
Beef brisket $12.99/lb
Free delivery over $60`)).toEqual([
      "[APPETIZERS] Spring rolls | $8.5 /portion · 4 pcs «Crispy, with sweet chili sauce»", "[MAINS] Sourdough loaf | $9", "[MAINS] Cinnamon rolls | $18 /box · 6 pcs", '[MAINS] Basque cheesecake <6"> | $36', '[MAINS] Basque cheesecake <8"> | $48',
      "[MAINS] Eggs, free run | $9 /portion · 1 dozen", "[MAINS] Beef brisket | $12.99 /lb",
    ]);
    expect(goods(`1. 手工餃子 50隻/包 $22
2. 梅菜扣肉 原價$20 特價$16
3. 花膠雞湯 每鍋$48 (賣完)
4. 蘿蔔糕 兩條 $18
運費$5，滿$60免運`)).toEqual(["手工餃子 | $22 /pack · 50 隻", "梅菜扣肉 | $16 (was 20)", "花膠雞湯 | $48 /each {out}", "蘿蔔糕 | $18 /portion · 2 條"]);
  });
});

// a menu that's a picture (T160): the phone takes its words off it, and the prices come on lines of their own
describe("words read off a picture", () => {
  it("each price under its name, over it, or all of them after all the names", () => {
    const four = ["招牌红烧肉 | $18", "糖醋排骨 | $16", "清蒸鲈鱼 | $28", "蒜蓉西兰花 | $10"];
    const [a, b, c, d] = ["招牌红烧肉", "糖醋排骨", "清蒸鲈鱼", "蒜蓉西兰花"];
    expect(goods(`${a}\n$18\n${b}\n$16\n${c}\n$28\n${d}\n$10`)).toEqual(four);
    expect(goods(`$18\n${a}\n$16\n${b}\n$28\n${c}\n$10\n${d}`)).toEqual(four);
    expect(goods(`${a}\n${b}\n${c}\n${d}\n$18\n$16\n$28\n$10`)).toEqual(four);
    // (no money sign: the numbers on their own are the prices)
    expect(goods(`${a}\n18\n${b}\n16\n${c}\n28\n${d}\n10`)).toEqual(four);
    expect(goods(`${a}\n${b}\n${c}\n${d}\n18\n16\n28\n10`)).toEqual(four);
    // (…but 1, 2, 3 down the side count them)
    expect(goods(`1\n${a}\n$18\n2\n${b}\n$16\n3\n${c}\n$28\n4\n${d}\n$10`)).toEqual(four);
  });

  it("what the menu calls itself isn't the first of its goods, and its parts are their sections", () => {
    const own = readList("阿珍私房菜\n红烧肉\n$18\n糖醋排骨\n$16\n微信：azhen_kitchen\n电话 604-555-0142");
    expect(own.goods.map(said)).toEqual(["红烧肉 | $18", "糖醋排骨 | $16"]);
    expect(own).toMatchObject({ title: "阿珍私房菜", left: ["微信：azhen_kitchen", "电话 604-555-0142"] });
    const parts = ["[热菜] 红烧肉 | $18", "[热菜] 糖醋排骨 | $16", "[汤类] 冬瓜排骨汤 | $12", "[汤类] 罗宋汤 | $10"];
    const under = readList("私房菜单\n热菜\n红烧肉\n$18\n糖醋排骨\n$16\n汤类\n冬瓜排骨汤\n$12\n罗宋汤\n$10");
    expect(under.goods.map(said)).toEqual(parts);
    expect(under.title).toBe("私房菜单");
    expect(goods("热菜\n红烧肉\n糖醋排骨\n汤类\n冬瓜排骨汤\n罗宋汤\n$18\n$16\n$12\n$10")).toEqual(parts);
    const english = readList("Granny's Kitchen\nMains\nBraised Pork Belly\nSweet and Sour Ribs\n$18.00\n$16.00\nSoups\nWinter Melon Soup\nWonton Soup\n$8.00\n$9.50");
    expect(english.goods.map(said)).toEqual(["[Mains] Braised Pork Belly | $18", "[Mains] Sweet and Sour Ribs | $16", "[Soups] Winter Melon Soup | $8", "[Soups] Wonton Soup | $9.5"]);
    expect(english.title).toBe("Granny's Kitchen");
  });

  it("a line about it, or its name in another language, goes with it", () => {
    expect(goods("红烧肉\n五花肉慢炖\n18\n糖醋排骨\n酸甜口\n16\n清蒸鲈鱼\n当天现杀\n28")).toEqual(["红烧肉 | $18 «五花肉慢炖»", "糖醋排骨 | $16 «酸甜口»", "清蒸鲈鱼 | $28 «当天现杀»"]);
    expect(goods("红烧肉\nBraised Pork\n糖醋排骨\nSweet Sour Ribs\n$18\n$16")).toEqual(["红烧肉 | $18 «Braised Pork»", "糖醋排骨 | $16 «Sweet Sour Ribs»"]);
    expect(goods("手工水饺\n$24/袋\n牛腱\n$18.99/磅")).toEqual(["手工水饺 | $24 /bag", "牛腱 | $18.99 /lb"]);
    expect(goods("珍珠奶茶\n$5\n$6\n芋泥波波\n$6\n$7")).toEqual(["珍珠奶茶 <标准> | $5", "珍珠奶茶 <2> | $6", "芋泥波波 <标准> | $6", "芋泥波波 <2> | $7"]);
  });

  it("a price too few: none of them is put on the wrong name, and it's said", () => {
    const read = readList("红烧肉\n糖醋排骨\n清蒸鲈鱼\n蒜蓉西兰花\n$18\n$16\n$28");
    expect(read.goods).toEqual([]);
    expect(read.uneven).toEqual({ names: 4, prices: 3 });
    expect(read.left).toEqual(["红烧肉", "糖醋排骨", "清蒸鲈鱼", "蒜蓉西兰花", "$18", "$16", "$28"]);
    // (one name more than prices is fine where it's plainly the menu's own)
    const titled = readList("周末菜单\n红烧肉\n糖醋排骨\n清蒸鲈鱼\n$18\n$16\n$28");
    expect([titled.title, titled.uneven, titled.goods.map(said)]).toEqual(["周末菜单", undefined, ["红烧肉 | $18", "糖醋排骨 | $16", "清蒸鲈鱼 | $28"]]);
  });
});

it("rows copied from a spreadsheet, with headings and without", () => {
  expect(goods("品名\t规格\t价格\t库存\t说明\n水饺\t50个/袋\t22\t30\t冷冻\n扣肉\t1份\t$18.50\t12\t\n合计\t\t\t\t")).toEqual(["水饺 | $22 /bag · 50 个 {30} «冷冻»", "扣肉 | $18.5 /portion {12}"]);
  expect(goods("水饺\t22\n扣肉\t18\n鸡汤\t14")).toEqual(["水饺 | $22", "扣肉 | $18", "鸡汤 | $14"]);
});

it("every good it reads can be saved", () => {
  const list = `车厘子 $45/箱（5kg），限量30箱，每人限2箱
榴莲 $12.99/lb 只剩5个
${"很长的名字".repeat(20)} $9（${"很长的说明，".repeat(80)}）
玉米 $1.5/根 5根$6
牛肉 $2/100g`;
  const read = readList(list);
  expect(read.goods.map((good) => [good.unit, good.stock, good.perBuyer])).toEqual([["box", 30, 2], ["lb", 5, null], [null, null, null], ["each", null, null], ["g", null, null]]);
  for (const kind of ["kitchen", "farm", "handmade"] as const) {
    const doc = readOffer({ ...offerDoc(Date.now() + 86_400_000), items: read.goods.map((good) => asItem(good, kind)) }, Date.now());
    expect(doc.ok).toBe(true);
  }
  // how it's sold, where the list doesn't say: a kitchen's by the portion, others by the piece
  expect(asItem(read.goods[2], "kitchen").unit).toBe("portion");
  expect(asItem(read.goods[2], "handmade").unit).toBe("each");
  // no more of them than a shop may have
  expect(readList(Array.from({ length: 400 }, (_, i) => `手工水饺${i}号 $${i + 1}`).join("\n")).goods).toHaveLength(ITEMS_MAX);
});
