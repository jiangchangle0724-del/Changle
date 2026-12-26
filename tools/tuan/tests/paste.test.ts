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
$12.5`)).toEqual(["北海道牛奶吐司 | $9 /each «口感柔软，不加防腐剂»", "巴斯克芝士蛋糕 <6寸> | $36", "巴斯克芝士蛋糕 <8寸> | $48", "提拉米苏 | $12.5 /box"]);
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
      ["Pork buns x6 $12, x12 $22", "Pork buns <6 pcs> | $12", "Pork buns <12 pcs> | $22"], ["Matcha latte $6.5 / Oat +$1", "Matcha latte | $6.5 «Oat +$1»"],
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

// 贴的单子读得更准 (T163): fifty more lists, made up as people write them, and what each should come to
describe("a list as people really write it", () => {
  it("a word that ends as a unit or a currency does stays whole", () => {
    expect(goods("Green tea $4\nPeach $2 ea\nBanana box $5\nSoda bottle $2\nPaper bag $1\nMatcha each $6\nGarlic $2\nHummus $6\nHalf dozen cupcakes $20\nA dozen eggs $7")).toEqual([
      "Green tea | $4", "Peach | $2 /each", "Banana box | $5", "Soda bottle | $2", "Paper bag | $1", "Matcha | $6 /each", "Garlic | $2", "Hummus | $6", "cupcakes | $20 /portion · 6 pcs", "eggs | $7 /portion · 12 pcs",
    ]);
  });

  it("one thing on several lines, a size or a kind on each, is one good with options, and none of them is lost", () => {
    expect(goods("泡菜 1kg $15\n萝卜泡菜 1kg $16\n泡菜 500g $8\n茶叶蛋 6个 $5\n茶叶蛋 12个 $9")).toEqual(["泡菜 <1 kg> | $15", "泡菜 <500 g> | $8", "萝卜泡菜 | $16 · 1 kg", "茶叶蛋 <6 个> | $5 /portion", "茶叶蛋 <12 个> | $9 /portion"]);
    expect(goods("酸辣汤大份 $12\n酸辣汤小份 $8\n水饺（猪肉）$12\n水饺（韭菜）$11\n馄饨（冷冻）$10")).toEqual(["酸辣汤 <大份> | $12", "酸辣汤 <小份> | $8", "水饺 <猪肉> | $12", "水饺 <韭菜> | $11", "馄饨（冷冻） | $10"]);
    expect(goods("Jollof rice (small tray) $40\nJollof rice (large tray) $110\nLatte small $4\nLatte large $5\nPho\nSm $13 Lg $15")).toEqual(["Jollof rice <small tray> | $40", "Jollof rice <large tray> | $110", "Latte <small> | $4", "Latte <large> | $5", "Pho <Sm> | $13", "Pho <Lg> | $15"]);
    // said twice, it's there once; at another price, the earlier is shown as left out
    const twice = readList("水饺 $22\n扣肉 $18\n水饺 50个 $22\n扣肉 $20");
    expect([twice.goods.map(said), twice.left]).toEqual([["水饺 | $22 /portion · 50 个", "扣肉 | $20"], ["扣肉 $18"]]);
  });

  it("sizes one after another, with money signs or without, or across the top", () => {
    expect(goods("巴斯克 6寸 45 8寸 65\n奶茶 中杯5 大杯6.5\n牛肉面大15小12\n水饺 50个 22 100个 40\n蛋挞 一盒6个 15")).toEqual([
      "巴斯克 <6寸> | $45", "巴斯克 <8寸> | $65", "奶茶 <中杯> | $5", "奶茶 <大杯> | $6.5", "牛肉面 <大> | $15", "牛肉面 <小> | $12", "水饺 <50 个> | $22 /portion", "水饺 <100 个> | $40", "蛋挞 | $15 /box · 6 个",
    ]);
    expect(goods("牛肉面 大$15 小$12\n麻辣小龙虾 3磅 $45 5磅 $70\n花胶 半斤 $75 一斤 $145")).toEqual(["牛肉面 <大> | $15", "牛肉面 <小> | $12", "麻辣小龙虾 <3 磅> | $45", "麻辣小龙虾 <5 磅> | $70", "花胶 <半斤> | $75", "花胶 <1 斤> | $145"]);
    expect(goods("生日蛋糕\n6寸 8寸\n草莓奶油 45 62\n芒果千层 $48 $66")).toEqual(["草莓奶油 <6寸> | $45", "草莓奶油 <8寸> | $62", "芒果千层 <6寸> | $48", "芒果千层 <8寸> | $66"]);
  });

  it("a money sign on some of them, and none on the rest", () => {
    expect(goods("红烧牛腩 26\n清蒸鲈鱼 28\n奶茶 5刀\n鲜肉粽 $4/个")).toEqual(["红烧牛腩 | $26", "清蒸鲈鱼 | $28", "奶茶 | $5", "鲜肉粽 | $4 /each"]);
    // (what's said under each of them isn't a price: how many there are, and how many each may have, is what it is)
    expect(goods("水饺 $22\n库存 20\n扣肉 $18\n限量15份\n每人限2份\n鸡汤 $14\n39码 40码")).toEqual(["水饺 | $22 {20}", "扣肉 | $18 {15} {≤2}", "鸡汤 | $14 «39码 40码»"]);
  });

  it("one good in several kinds, however they're listed", () => {
    expect(goods("奶茶：原味5刀，芋泥6刀，抹茶6.5刀\n柠檬茶5刀")).toEqual(["奶茶 <原味> | $5", "奶茶 <芋泥> | $6", "奶茶 <抹茶> | $6.5", "柠檬茶 | $5"]);
    expect(goods("双皮奶 红豆 $6 芋圆 $7 原味 $5\n豆花 甜 $4 / 咸 $4.5")).toEqual(["双皮奶 <红豆> | $6", "双皮奶 <芋圆> | $7", "双皮奶 <原味> | $5", "豆花 <甜> | $4", "豆花 <咸> | $4.5"]);
    for (const [list, ...kinds] of [
      ["手工皂 $8/块\n口味：薰衣草、玫瑰", "手工皂 <薰衣草> | $8 /each", "手工皂 <玫瑰> | $8 /each"], ["牛肉面 $15（可选宽面/细面）", "牛肉面 <宽面> | $15", "牛肉面 <细面> | $15"], ["凉皮 $9（微辣/特辣）", "凉皮 <微辣> | $9", "凉皮 <特辣> | $9"],
      ["口味虾：蒜蓉/麻辣 $45", "口味虾 <蒜蓉> | $45", "口味虾 <麻辣> | $45"], ["年糕 红糖/桂花 各$12", "年糕 <红糖> | $12", "年糕 <桂花> | $12"], ["Sauce: marinara / pesto $6 each", "Sauce <marinara> | $6 /each", "Sauce <pesto> | $6 /each"],
      ["Cookies $3 each\nFlavours: oatmeal and matcha", "Cookies <oatmeal> | $3 /each", "Cookies <matcha> | $3 /each"], ["Earrings $18 (gold or silver)", "Earrings <gold> | $18", "Earrings <silver> | $18"],
      // (what's in it, and so many in all, aren't kinds)
      ["套餐 $25（鸭脖、鸭翅、鸭胗各半斤）", "套餐 | $25 «鸭脖、鸭翅、鸭胗各半斤»"], ["凉皮 $9 限量10份（微辣/特辣）", "凉皮 | $9 {10} «微辣/特辣»"],
    ]) expect([list, ...goods(list)]).toEqual([list, ...kinds]);
  });

  it("goods in a row on one line are goods, and what stands before them is their heading", () => {
    expect(goods("热菜：红烧肉 $18，糖醋排骨 $20\n凉菜：拍黄瓜 $8，皮蛋豆腐 $9")).toEqual(["[热菜] 红烧肉 | $18", "[热菜] 糖醋排骨 | $20", "[凉菜] 拍黄瓜 | $8", "[凉菜] 皮蛋豆腐 | $9"]);
    expect(goods("豆浆 $2.5 | 油条 $1.5 | 茶叶蛋 $1")).toEqual(["豆浆 | $2.5", "油条 | $1.5", "茶叶蛋 | $1"]);
    expect(goods("Rice bowls\nChicken $12 / Beef $14 / Tofu $11")).toEqual(["Chicken | $12", "Beef | $14", "Tofu | $11"]);
    expect(goods("周一：红烧排骨+米饭 $15\n周二：宫保鸡丁+米饭 $14")).toEqual(["[周一] 红烧排骨+米饭 | $15", "[周二] 宫保鸡丁+米饭 | $14"]);
    expect(goods("Bouquets\nMini $20\nClassic $45\n火锅套餐\n双人套餐 $68\n四人套餐 $128")).toEqual(["Mini | $20", "Classic | $45", "双人套餐 | $68", "四人套餐 | $128"]);
  });

  it("numbered with nothing after the number", () => {
    expect(goods("今日菜单\n1 水煮鱼 26\n2 回锅肉 18\n3 干煸豆角 15\n米饭 2")).toEqual(["水煮鱼 | $26", "回锅肉 | $18", "干煸豆角 | $15", "米饭 | $2"]);
    expect(goods("1磅大虾 $15\n2磅大虾 $28\n3磅大虾 $40")).toEqual(["大虾 <1 磅> | $15", "大虾 <2 磅> | $28", "大虾 <3 磅> | $40"]);
  });

  it("the least there is to order, more of something, several for less and a price from so much aren't how much one is", () => {
    const read = readList(`鲜肉粽 $4/个 10个起订
手工香皂 $8/块 3块$20
润唇膏 $6 两支 $10
烫发 $120起
满50减5
（周四中午12点前接龙）`);
    expect([read.goods.map(said), read.left]).toEqual([["鲜肉粽 | $4 /each «10个起订»", "手工香皂 | $8 /each «3 块 $20»", "润唇膏 | $6 «2 支 $10»", "烫发 | $120 «$120 起»"], ["满50减5", "（周四中午12点前接龙）"]]);
    const english = readList(`Garlic $2 each or 3 for $5
Raw honey $18/500g jar
Colour from $80
Perm $120+
Taro latte 6.25
Add boba +$1
3 for $60
Custom orders DM me`);
    expect([english.goods.map(said), english.left]).toEqual([
      ["Garlic | $2 /each «3 pcs $5»", "Raw honey | $18 /each · 500 g", "Colour | $80 «$80 and up»", "Perm | $120 «$120 and up»", "Taro latte | $6.25"], ["Add boba +$1", "3 for $60", "Custom orders DM me"],
    ]);
    expect(goods("月饼 4个/盒 $42 早鸟$36")).toEqual(["月饼 | $36 (was 42) /box · 4 个"]);
  });
});

// (T165: what tests/paste-many.test.ts, seven hundred made-up lists, found. Each of these lost a good, or gave its price to another)
describe("what made-up lists found", () => {
  it("as many prices as kinds; what they all are before a dash, a comma, dots; one after another with no sign", () => {
    const CAKE = ["巴斯克 <6寸> | $45", "巴斯克 <8寸> | $65"], TEA = ["奶茶 <原味> | $5", "奶茶 <芋泥> | $6"];
    for (const line of ["巴斯克 6寸/8寸 $45/$65", "巴斯克 6寸/8寸：45刀/65刀", "巴斯克：6寸 45块，8寸 65块", "巴斯克 —— 6寸 $45 8寸 $65", "巴斯克=6寸 $45; 8寸 $65", "巴斯克6寸 $45 8寸 $65"]) expect([line, goods(`${line}\n曲奇 $12`)]).toEqual([line, [...CAKE, "曲奇 | $12"]]);
    for (const line of ["奶茶 —— 原味 $5 芋泥 $6", "奶茶，原味 $5 / 芋泥 $6", "奶茶......原味 $5 芋泥 $6", "奶茶原味 $5 / 芋泥 $6"]) expect([line, goods(`${line}\n曲奇 $12\n蛋挞 $2`)]).toEqual([line, [...TEA, "曲奇 | $12", "蛋挞 | $2"]]);
    expect(goods("奶茶 原味 5 芋泥 6 抹茶 6.5\n巴斯克 6寸 45 8寸 65\n曲奇 12")).toEqual([...TEA, "奶茶 <抹茶> | $6.5", ...CAKE, "曲奇 | $12"]);
    expect(goods("Kimchi 500 g/1 kg $9/$16\nTamales, pork $3 / cheese $3.5\nScones $4\nPie $18\nJam $6")).toEqual(["Kimchi <500 g> | $9", "Kimchi <1 kg> | $16", "Tamales <pork> | $3", "Tamales <cheese> | $3.5", "Scones | $4", "Pie | $18", "Jam | $6"]);
  });

  it("a name with a mark, and its kinds or sizes under it with none; a name with none, and its sizes", () => {
    expect(goods("1. 蛋挞 $2.5\n2. 奶茶\n原味 $5\n芋泥 $6\n少糖也行\n3. 东北大米\n5kg $28\n10kg $52")).toEqual(["蛋挞 | $2.5", "奶茶 <原味> | $5", "奶茶 <芋泥> | $6 «少糖也行»", "东北大米 <5 kg> | $28", "东北大米 <10 kg> | $52"]);
    // (it used to be the beef that came in 5 and 10 kg)
    expect(goods("卤牛腱 $26\n东北大米\n5kg $28\n10kg $52\n蛋挞 $2")).toEqual(["卤牛腱 | $26", "东北大米 <5 kg> | $28", "东北大米 <10 kg> | $52", "蛋挞 | $2"]);
    expect(goods("凉皮（微辣/特辣）$9\n肉夹馍 $8")).toEqual(["凉皮 <微辣> | $9", "凉皮 <特辣> | $9", "肉夹馍 | $8"]);
  });

  it("numbers that begin at one again: a part of its own, or one number for all the sizes of a thing; the rest is who's in", () => {
    expect(goods("1. 巴斯克（6寸）$45\n1. 巴斯克（8寸）$65\n2. 蛋挞 $2")).toEqual(["巴斯克 <6寸> | $45", "巴斯克 <8寸> | $65", "蛋挞 | $2"]);
    expect(goods("【热菜】\n1. 红烧肉 $18\n2. 口水鸡 $16\n🍰 甜品 🍰\n1. 蛋挞 $2\n2. 双皮奶 $6")).toEqual(["[热菜] 红烧肉 | $18", "[热菜] 口水鸡 | $16", "[甜品] 蛋挞 | $2", "[甜品] 双皮奶 | $6"]);
    const read = readList("1. 红烧肉 $18\n2. 口水鸡 $16\n\n1. 小美 红烧肉2 $36\n2. 老李 口水鸡1");
    expect([read.goods.map(said), read.left]).toEqual([["红烧肉 | $18", "口水鸡 | $16"], ["1. 小美 红烧肉2 $36"]]);
  });

  it("the ways a price is written: CAD 5, 22蚊, the price of one first, a before and a now, so many in one, a word of its own for one", () => {
    expect(goods("Scones CAD 4\nPie CAD 18")).toEqual(["Scones | $4", "Pie | $18"]);
    expect(goods("水餃 22蚊\n蛋撻 每個2.5刀\n五花肉 一磅$7.99")).toEqual(["水餃 | $22", "蛋撻 | $2.5 /each", "五花肉 | $7.99 /lb"]);
    expect(goods("牛轧糖 原价22元，现价18元/包\n扣肉 原价$30 特价每份$25\n皂 $8")).toEqual(["牛轧糖 | $18 (was 22) /pack", "扣肉 | $25 (was 30) /portion", "皂 | $8"]);
    expect(goods("水饺 50/袋 $22\nCookies 12/pack $15\nSoap $8/bar")).toEqual(["水饺 | $22 /bag · 50 个", "Cookies | $15 /pack · 12 pcs", "Soap | $8 /each"]);
    expect(goods("糯米鸡 2/份 $12\nSticky rice in lotus leaf, 2/portion $12")).toEqual(["糯米鸡 | $12 /portion · 2 个", "Sticky rice in lotus leaf | $12 /portion · 2 pcs"]);
    // (one for 22 and two for 40; a limit said short; a price before what's left)
    expect(goods("水饺 22/袋 2袋40\n红烧肉 $18/份，2份35\n蛋挞 2.5/个 6个14")).toEqual(["水饺 | $22 /bag «2 袋 $40»", "红烧肉 | $18 /portion «2 份 $35»", "蛋挞 | $2.5 /each «6 个 $14»"]);
    expect(goods("水饺 $22/袋 限2袋\n红烧肉 18/份 限购3份\nPork belly 18/portion 2 left")).toEqual(["水饺 | $22 /bag {≤2}", "红烧肉 | $18 /portion {≤3}", "Pork belly | $18 /portion {2}"]);
    expect(goods("水饺：22/袋，50个\n蛋挞：2.5/个，6个起")).toEqual(["水饺 | $22 /bag · 50 个", "蛋挞 | $2.5 /each «6个起»"]);
    expect(goods("扣肉\n原价$30，现价$25\n蛋挞\n$2.5\n水饺（50个/袋）\n每袋22刀")).toEqual(["扣肉 | $25 (was 30)", "蛋挞 | $2.5", "水饺 | $22 /bag · 50 个"]);
    // (250ml 10，500ml 18: no ten thousand five hundred)
    expect(goods("辣椒油 250ml 10，500ml 18\n酱油 6")).toEqual(["辣椒油 <250 ml> | $10", "辣椒油 <500 ml> | $18", "酱油 | $6"]);
  });

  it("a line that forgot its sign, a sign only on what bringing it costs, and words behind a price", () => {
    expect(goods("Egg tart $2.75\nScones 4\nPie $8")).toEqual(["Egg tart | $2.75", "Scones | $4", "Pie | $8"]);
    expect(goods("水饺 $22\n净重 20\n蛋挞 $12")).toEqual(["水饺 | $22 «净重 20»", "蛋挞 | $12"]);
    expect(goods("Egg tart 2.75\nMilk tea: Small 5, Large 6.5\nGranola 13\nDelivery $5 in Richmond, free over $60\nAdd a card +$2")).toEqual(["Egg tart | $2.75", "Milk tea <Small> | $5", "Milk tea <Large> | $6.5", "Granola | $13"]);
    expect(goods("雪花酥 15块 需提前一天订\n桂花糕 10块\n扣肉 25块（限量20份）")).toEqual(["雪花酥 | $15 «需提前一天订»", "桂花糕 | $10", "扣肉 | $25 {20}"]);
    expect(goods("土鸡蛋 12 第二件半价\n手工皂 8（冷冻）\n肉夹馍 8")).toEqual(["土鸡蛋 | $12 {2:50}", "手工皂 | $8 «冷冻»", "肉夹馍 | $8"]);
  });

  it("what's said under a price is said of it, and what a chat says besides is no good and no good's name", () => {
    expect(goods("水饺\n$22\n皮薄馅大，每天现包\n蛋挞\n$2.5\n口感酥脆\n奶茶\n$5\n少糖更好喝")).toEqual(["水饺 | $22 «皮薄馅大，每天现包»", "蛋挞 | $2.5 «口感酥脆»", "奶茶 | $5 «少糖更好喝»"]);
    expect(goods("上周卖了120份\n感谢大家支持❤️\n本周团购清单\n🥟 水饺\n$22\n🥟 蛋挞\n$2.5\n🥟 扣肉\n$18")).toEqual(["水饺 | $22", "蛋挞 | $2.5", "扣肉 | $18"]);
    expect(goods("Only 20 spots left\nScones $4\nPie $18\n10% off over $100")).toEqual(["Scones | $4", "Pie | $18"]);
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
