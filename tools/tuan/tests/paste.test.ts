// 一键搬家 (T120, src/engine/paste.ts): the lists merchants already have, read into goods. Every list here is made up, in
// the ways people write them: numbers with a $ or 刀 or nothing, a price on the line below, sizes, price before and now,
// headings, a spreadsheet's rows, and what isn't goods (how to pay, where to pick up, other people's orders).
import { describe, expect, it } from "vitest";
import { asItem, listName, readList, type PastedGood } from "../src/engine/paste";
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

  it("until when and where to pick up, right under a good: nothing that's said of it, and no good of its own", () => {
    const zh = readList(`1. 酱牛肉 $15/份
2. 牛轧糖礼盒 $28
⏰1月2日（周六）晚9点停止接单
📍列治文 Lansdowne 停车场
周日下午2-5点取货
两人份 $6 一份
可送列治文和本拿比，每单$6
截團：2号周五 23:59`);
    expect(zh.goods.map(said)).toEqual(["酱牛肉 | $15 /portion", "牛轧糖礼盒 | $28"]);
    const en = readList(`Pork dumplings 22
Banana bread 7.5
Keeps 3 months frozen
Taking orders until this Friday 10 a.m.
Get your orders in by 1/7 9pm; $4.99 flat rate delivery`);
    expect(en.goods.map(said)).toEqual(["Pork dumplings | $22", "Banana bread | $7.5 «Keeps 3 months frozen»"]);
    // what sounds like them and is the good's own
    expect(goods("生煎包 $12\n当天现做现取\n手抓饼 $8")).toEqual(["生煎包 | $12 «当天现做现取»", "手抓饼 | $8"]);
    expect(goods("Hand-pulled noodles $14\nMade to order by hand\nDumplings $12")).toEqual(["Hand-pulled noodles | $14 «Made to order by hand»", "Dumplings | $12"]);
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
describe("every way people write a price (T215)", () => {
  it("what several come to, beside what one does, is said of it: never what one costs, nor another good", () => {
    expect(goods(`鸡蛋 6/盒 12个装 10盒55
手工水饺 猪肉白菜 50个/袋 22 两袋40
牛腱 12.99/磅，5磅以上 11.99
车厘子 9.9/磅 买5磅送1磅
馄饨 18 2袋34
鸡腿 一磅2.49 10磅一袋22`)).toEqual([
      "鸡蛋 | $6 /box · 12 个 «10 盒 $55»", "手工水饺 猪肉白菜 | $22 /bag · 50 个 «2 袋 $40»", "牛腱 | $12.99 /lb «5 磅以上 $11.99»", "车厘子 | $9.9 /lb «买5磅送1磅»", "馄饨 | $18 «2 袋 $34»", "鸡腿 | $2.49 /lb «10 磅一袋 $22»",
    ]);
    expect(goods(`蜂蜜 $15/瓶（两瓶$28）
草莓 $6/盒 5盒以上$5/盒
大闸蟹 $25/只 10只以上9折
粽子 $4/个 $38/10个
桂花糕 $8/盒 任选3盒$21
韭菜盒子 $2.5/个 10个起订 10个$23
苹果 3.99/磅 5磅装$18
红糖糍粑 $8 买三份送一份`)).toEqual([
      "蜂蜜 | $15 /each «2 瓶 $28»", "草莓 | $6 /box «5 盒以上 $5/盒»", "大闸蟹 | $25 /each «10只以上9折»", "粽子 | $4 /each «10 个 $38»", "桂花糕 | $8 /box «任选 3 盒 $21»", "韭菜盒子 | $2.5 /each «10个起订，10 个 $23»", "苹果 | $3.99 /lb «5 磅装 $18»", "红糖糍粑 | $8 {4:100}",
    ]);
    expect(goods(`Sourdough loaf - $9 (2 for $16)
Pork dumplings 20pc $12, only $20 for two
Eggs $6/dozen, 10 dozen for $55
Egg rolls $2 ea (6/$10)
Beef jerky $15/bag or 2 bags for $28
Ground pork $13/lb, over 5 lb $11.5/lb`)).toEqual([
      "Sourdough loaf | $9 «2 for $16»", "Pork dumplings | $12 /portion · 20 pc «2 for $20»", "Eggs | $6 /portion · 1 dozen «10 dozen $55»", "Egg rolls | $2 /each «6/$10»", "Beef jerky | $15 /bag «2 bags $28»", "Ground pork | $13 /lb «over 5 lb $11.5/lb»",
    ]);
    // on a line of its own it's the good's above; of any of them it's nobody's; and so many at a price that isn't less is no such thing
    const own = readList("手工水饺 $22/袋\n5袋以上$20/袋\n馄饨 $18/袋\n（2袋$34）\n五仁月饼 $8/盒\n莲蓉月饼 $8/盒\n任选3盒$21");
    expect([own.goods.map(said), own.left]).toEqual([["手工水饺 | $22 /bag «5 袋以上 $20/袋»", "馄饨 | $18 /bag «2 袋 $34»", "五仁月饼 | $8 /box", "莲蓉月饼 | $8 /box"], ["任选3盒$21"]]);
    expect(goods("鸡腿 3个 $10 6个 $18\n可颂 $4.5 6个$25\n韭菜盒子 3个10块 7个20块\nDumplings 20pc for $12, 40pc for $22")).toEqual([
      "鸡腿 <3 个> | $10 /portion", "鸡腿 <6 个> | $18", "可颂 <标准> | $4.5", "可颂 <6 个> | $25", "韭菜盒子 <3 个> | $10 /portion", "韭菜盒子 <7 个> | $20", "Dumplings <20 pc> | $12 /portion", "Dumplings <40 pc> | $22",
    ]);
  });
  it("a price with no sign, and how it's sold right behind it: 22一袋, 2块5, 18/6个, 14 and what's in it", () => {
    expect(goods(`水饺 22一袋
馄饨 18 一袋，30个
羊肉串 1.8一串，20串起送
包子 2块5一个 两个4.5
牛肉丸 4/6个
生煎 12个/15
五花肉 一磅6.99`)).toEqual(["水饺 | $22 /bag", "馄饨 | $18 /bag · 30 个", "羊肉串 | $1.8 /each «20串起送»", "包子 | $2.5 /each «2 个 $4.50»", "牛肉丸 | $4 /portion · 6 个", "生煎 | $15 /portion · 12 个", "五花肉 | $6.99 /lb"]);
    expect(goods("烧饼 3块 现烤的\n冰粉 5块 加料+1\n豆腐 2块3元\n糖葫芦 2块5")).toEqual(["烧饼 | $3 «现烤的»", "冰粉 | $5 «加料+1»", "豆腐 | $3 /portion · 2 块", "糖葫芦 | $2.5"]);
    expect(goods("蛋挞 14 猪肉白菜馅\n馄饨 18，虾仁的\n包子 2.5")).toEqual(["蛋挞 | $14 «猪肉白菜馅»", "馄饨 | $18 «虾仁的»", "包子 | $2.5"]);
    // one line that forgot its sign, among the rest of them
    expect(goods("红烧肉 $18/份\n蛋挞 7一个\n馄饨 一袋15 2袋28\n排骨 $16")).toEqual(["红烧肉 | $18 /portion", "蛋挞 | $7 /each", "馄饨 | $15 /bag «2 袋 $28»", "排骨 | $16"]);
  });
  it("what it was before, with no sign: never what it costs", () => {
    expect(goods("排骨 12.5（原价17）\n牛腩 原价22 16.99\n羊腿 27→21\n五花肉 4.99/磅（原价6.99）\n鸡翅 8，原价10")).toEqual(["排骨 | $12.5 (was 17)", "牛腩 | $16.99 (was 22)", "羊腿 | $21 (was 27)", "五花肉 | $4.99 (was 6.99) /lb", "鸡翅 | $8 (was 10)"]);
  });
  it("sizes behind their prices, in brackets together, of a jar, or named in a heading: each with its own price", () => {
    expect(goods("奶茶 $5（中杯） $6（大杯）\n酸奶 $6/500g $11/1kg\n手撕鸡 $12/$22（半只/整只）\n酱牛肉（500g$18，1kg$34）")).toEqual(["奶茶 <中杯> | $5", "奶茶 <大杯> | $6", "酸奶 <500 g> | $6", "酸奶 <1 kg> | $11", "手撕鸡 <半只> | $12", "手撕鸡 <整只> | $22", "酱牛肉 <500 g> | $18", "酱牛肉 <1 kg> | $34"]);
    expect(goods("Kimchi $14 (1L jar), $25 (2L jar)\nHoney 500g jar $14 / 1kg jar $26\nGranola $9 small, $16 large\nLatte $5/$6 (12oz/16oz)")).toEqual(["Kimchi <1L jar> | $14", "Kimchi <2L jar> | $25", "Honey <500g jar> | $14", "Honey <1kg jar> | $26", "Granola <small> | $9", "Granola <large> | $16", "Latte <12oz> | $5", "Latte <16oz> | $6"]);
    expect(goods("饺子40个/80个\n猪肉大葱 $17/$32\n三鲜 $20/$38")).toEqual(["猪肉大葱 <40个> | $17", "猪肉大葱 <80个> | $32", "三鲜 <40个> | $20", "三鲜 <80个> | $38"]);
  });
  it("a name with its sizes under it, whatever good comes right after: half and whole, for two and for four", () => {
    expect(goods("蛋挞 $2\n白切鸡\n半只 $16\n整只 $30\n桂花糕 $8\n烤鸭\n皮脆肉嫩\n半只 $20\n一只 $38\n糯米鸡 $4")).toEqual(["蛋挞 | $2", "白切鸡 <半只> | $16 /portion", "白切鸡 <整只> | $30", "桂花糕 | $8", "烤鸭 <半只> | $20 /portion «皮脆肉嫩»", "烤鸭 <1 只> | $38 /each", "糯米鸡 | $4"]);
    expect(goods("【跨年夜套餐】两人 $68 四人 $128\n红烧肉\n小份 12\n大份 18\n牛肉干 15")).toEqual(["跨年夜套餐 <两人> | $68", "跨年夜套餐 <四人> | $128", "红烧肉 <小份> | $12", "红烧肉 <大份> | $18", "牛肉干 | $15"]);
    expect(goods("Roast duck\nHalf $20\nWhole $38\nEgg tarts $2.5")).toEqual(["Roast duck <Half> | $20", "Roast duck <Whole> | $38", "Egg tarts | $2.5"]);
  });
  it("the day a menu is for, a stall's number and a week's are no prices; a title right over the first good isn't its name", () => {
    for (const [top, title] of [["跨年菜单 12.31", "跨年菜单 12.31"], ["Menu for Saturday, Jan 3", "Menu for Saturday, Jan 3"], ["Week 2 menu", "Week 2 menu"], ["夜市 摊位12", "夜市 摊位12"]]) expect([readList(`${top}\n红烧肉 18\n狮子头 15`).title, goods(`${top}\n红烧肉 18\n狮子头 15`)], top).toEqual([title, ["红烧肉 | $18", "狮子头 | $15"]]);
    expect([readList("本周菜单\n糯米鸡\n价格：$12\n手撕鸡\n价格：$9").title, goods("本周菜单\n糯米鸡\n价格：$12\n手撕鸡\n价格：$9")]).toEqual(["本周菜单", ["糯米鸡 | $12", "手撕鸡 | $9"]]);
  });
  it("names in brackets with a line about each, notes with a pencil, pictures copied as words, parts in two languages, #1", () => {
    expect(goods("【鲜肉馄饨】\n每天现包\n价格14刀\n【蛋挞】\n外酥里嫩\n价格3刀")).toEqual(["鲜肉馄饨 | $14 «每天现包»", "蛋挞 | $3 «外酥里嫩»"]);
    expect(goods("🥟桂花糕\n💰23/盒\n📝冷冻保存一个月\n🥟泡菜\n💰15/罐\n📝微辣，可做不辣")).toEqual(["桂花糕 | $23 /box «冷冻保存一个月»", "泡菜 | $15 /each «微辣，可做不辣»"]);
    expect(goods("[礼物]牛轧糖 $12/包\n[礼物]雪花酥 $12/包 三包$33\n[派对R]曲奇礼盒 $28")).toEqual(["牛轧糖 | $12 /pack", "雪花酥 | $12 /pack «3 包 $33»", "曲奇礼盒 | $28"]);
    expect(goods("素食 / Vegetarian\n麻婆豆腐 Mapo Tofu $12\n荤菜 / Meat\n回锅肉 Twice-cooked Pork $16")).toEqual(["[素食 / Vegetarian] 麻婆豆腐 Mapo Tofu | $12", "[荤菜 / Meat] 回锅肉 Twice-cooked Pork | $16"]);
    expect(goods("#1 Beef noodle soup $14\n#2 Dan dan noodles $12\n#3 Wonton soup $11")).toEqual(["Beef noodle soup | $14", "Dan dan noodles | $12", "Wonton soup | $11"]);
  });
  it("so many spots left, and a phone number under a size and its price, are no goods; a number alone is a price beside 原价30 特价25", () => {
    const spots = readList("Scones 12\nOnly 20 spots left\nBanana bread 7\n还剩 5 位哦\nEgg tarts 14 fresh daily");
    expect([spots.goods.map(said), spots.left]).toEqual([["Scones | $12 «Only 20 spots left»", "Banana bread | $7 «还剩 5 位哦»", "Egg tarts | $14 «fresh daily»"], []]);
    expect(goods("巴斯克蛋糕\n6寸 | 45块\n8寸 | 65块\n桂花糕 | 10块\n电话 604-555-0123")).toEqual(["巴斯克蛋糕 <6寸> | $45", "巴斯克蛋糕 <8寸> | $65", "桂花糕 | $10"]);
    expect(goods("满$50免费送列治文，其他$5\n【热菜】\n- 巴斯克蛋糕 6寸\n45\n- 巴斯克蛋糕 8寸\n65\n【热菜】\n- 梅菜扣肉\n原价30 特价25/份\n- 手工牛轧糖\n原价22 特价18/包\n满3件9折")).toEqual([
      "巴斯克蛋糕 <6寸> | $45", "巴斯克蛋糕 <8寸> | $65", "梅菜扣肉 | $25 (was 30) /portion", "手工牛轧糖 | $18 (was 22) /pack «满3件9折»",
    ]);
  });
  it("a long say behind a name is said of it, and not where it's all that tells two apart", () => {
    expect(goods("桂花糕：真材实料，老少皆宜 $8\n招牌菜：外婆红烧肉配米饭 $18\nBanana bread - made fresh every morning $7\nBanh mi - grilled pork and pickles $9\nBanh mi - lemongrass chicken, chili $10")).toEqual([
      "桂花糕 | $8 «真材实料，老少皆宜»", "招牌菜：外婆红烧肉配米饭 | $18", "Banana bread | $7 «made fresh every morning»", "Banh mi - grilled pork and pickles | $9", "Banh mi - lemongrass chicken, chili | $10",
    ]);
  });
  it("a good with no price is said to be left out: it's no title, and nothing that's said of the good above it", () => {
    const left = (text: string) => { const read = readList(text); return [read.goods.map(said), read.left, read.title]; };
    expect(left("奶茶 原味/芋泥")).toEqual([[], ["奶茶 原味/芋泥"], ""]);
    expect(left("牛肉面 $12\n奶茶 原味/芋泥\n红烧肉 $15")).toEqual([["牛肉面 | $12", "红烧肉 | $15"], ["奶茶 原味/芋泥"], ""]);
    expect(left("Beef noodles $12\nMilk tea original/taro\nPork belly $15")).toEqual([["Beef noodles | $12", "Pork belly | $15"], ["Milk tea original/taro"], ""]);
    // (what it comes in, under its own name; and what another thing may be)
    expect(goods("奶茶 5\n奶茶 原味/芋泥\n红烧肉 15")).toEqual(["奶茶 <原味> | $5", "奶茶 <芋泥> | $5", "红烧肉 | $15"]);
    expect(goods("牛肉面 $12\n汤底 清汤/红汤\n辣度 微辣/中辣\n红烧肉 $15")).toEqual(["牛肉面 | $12 «汤底 清汤/红汤⏎辣度 微辣/中辣»", "红烧肉 | $15"]);
    // (a number far from what the rest cost: shown, and not put under somebody else's name)
    expect(left("牛肉面 $12\n卤蛋 1\n鸡腿 $9")).toEqual([["牛肉面 | $12", "鸡腿 | $9"], ["卤蛋 1"], ""]);
    expect(goods("水饺 $22\n库存 20\n鸡腿 $9")).toEqual(["水饺 | $22 {20}", "鸡腿 | $9"]);
  });
  it("two prices on a line and no word for which is which: both are kept, by number; the lower one behind is what it costs now", () => {
    expect(goods("牛肉 $12/$15\nMilk tea $5/$6\n寿司拼盘 $25 $35 $45")).toEqual(["牛肉 <规格 1> | $12", "牛肉 <规格 2> | $15", "Milk tea <Option 1> | $5", "Milk tea <Option 2> | $6", "寿司拼盘 <规格 1> | $25", "寿司拼盘 <规格 2> | $35", "寿司拼盘 <规格 3> | $45"]);
    expect(goods("Beef noodles $15.00 $12.00\n奶茶 $5/$6 中/大杯")).toEqual(["Beef noodles | $12 (was 15)", "奶茶 <中> | $5", "奶茶 <大杯> | $6"]);
    // with no sign, where they can't all be days
    expect(goods("牛肉面 12/15\n奶茶 5/6\n蛋挞 2")).toEqual(["牛肉面 <规格 1> | $12", "牛肉面 <规格 2> | $15", "奶茶 <规格 1> | $5", "奶茶 <规格 2> | $6", "蛋挞 | $2"]);
    expect(goods("烤鸭 20/38")).toEqual(["烤鸭 <规格 1> | $20", "烤鸭 <规格 2> | $38"]);
    for (const days of [["列治文 12/13", "本拿比 12/15"], ["列治文 12/31", "本拿比 1/2"], ["列治文 13/12", "本拿比 15/12"], ["截单 12/13", "取货 2/15"]]) expect([goods(`${days.join("\n")}\n牛肉面 12\n鸡腿 9`), readList(`牛肉面 12\n鸡腿 9\n${days.join("\n")}`).left]).toEqual([["牛肉面 | $12", "鸡腿 | $9"], days]);
  });
  it("one name on several lines, and what's said of each tells them apart", () => {
    expect(goods("粽子 $4 咸蛋黄\n粽子 $3 红枣\n粽子 $5 双黄")).toEqual(["粽子 <咸蛋黄> | $4", "粽子 <红枣> | $3", "粽子 <双黄> | $5"]);
    expect(goods("粽子 $4 咸蛋黄\n粽子 $4 红枣")).toEqual(["粽子 <咸蛋黄> | $4", "粽子 <红枣> | $4"]);
    expect(goods("Pho (rare beef and brisket slices) $12\nPho (chicken with a soft egg inside) $11")).toEqual(["Pho <rare beef and> | $12 «rare beef and brisket slices»", "Pho <chicken with a soft> | $11 «chicken with a soft egg inside»"]);
    // (said again further down: the same one)
    expect(goods("水饺 $22 手工\n红烧肉 $15\n水饺 $22 皮薄馅大")).toEqual(["红烧肉 | $15", "水饺 | $22 «手工⏎皮薄馅大»"]);
  });
  it("somebody's name and number under a good is nothing that's said of it, however the number's written", () => {
    for (const who of ["王小美 604-555-0123", "王小美 6045550123", "王小美 138-0013-8000", "王小美 138 0013 8000", "王小美 13800138000"]) expect([goods(`牛肉面 12\n鸡腿 9\n${who}`), readList(`牛肉面 12\n鸡腿 9\n${who}`).left], who).toEqual([["牛肉面 | $12", "鸡腿 | $9"], [who]]);
  });
  it("a price that forgot its sign, and begins otherwise than the rest", () => {
    expect(goods("Beef jerky $27 for a dozen\nKimchi $16 for a dozen\n* Egg tarts - 15\nLemon tart 26/box")).toEqual(["Beef jerky | $27 /portion · 12 pcs", "Kimchi | $16 /portion · 12 pcs", "Egg tarts | $15", "Lemon tart | $26 /box"]);
  });
  it("lists written from goods it knows, each way in turn, come back as they were", () => {
    const some = [["手工水饺", "袋", 22], ["散养鸡蛋", "盒", 7.5], ["蛋挞", "个", 2.99], ["红烧肉", "份", 18]] as const;
    // N its name, # what it costs, U what it's sold by
    const written = (way: string, [name, unit, price]: readonly [string, string, number]) => way.replace("#", String(price)).replace("U", unit).replace("N", name);
    const ways = ["N #刀", "N $#", "N$#", "N：#元", "N #块", "N #", "N——#", "N #/U", "N $#/U", "N #一U", "N#一U", "N # 一U", "N #块一U", "N 一U#", "N 一U#刀", "N 每U#元", "N #刀/U（30个）", "N #/U，30个", "N #一U，30个", "N 30个 $#", "N（30个）#", "N #/30个", "N 30个/#", "N #刀 限量10份", "N # 每人限2份", "N #💰", "N 💰#", "N CAD #", "N 单价：#", "N ...... #", "N #（需提前一天订）", "N #刀 现做", "✅N #", "N\n#/U", "N\n#一U", "N\n价格：#", "N #刀\n皮薄馅大", "N #一U\n皮薄馅大"];
    for (const way of ways)
      for (const top of ["", "本周菜单\n", "【本周六自提】\n\n"]) {
        const list = top + some.map((one) => written(way, one)).join("\n");
        expect(readList(list).goods.map((good) => [good.name, good.price / 100]), list).toEqual(some.map(([name, , price]) => [name, price]));
      }
    const english = [["Pork dumplings", "bag", 22], ["Banana bread", "loaf", 7.5], ["Egg tarts", "box", 12.99]] as const;
    for (const way of ["N $#", "N - $#", "N: $#", "N #", "N — #", "N $#/U", "N $# per U", "N #/U", "N $# each", "N $# ea", "N 12 pcs for $#", "N (12 pcs) $#", "N $# for 12", "N for $#", "N @ $#", "N $# CAD", "N # dollars", "N $# box of 12", "N $#, frozen", "N $# (2 for $99)", "N\n$#", "N\nPrice: $#", "N $#\nMade fresh daily"]) {
      const list = `Weekend menu\n${english.map((one) => written(way, one)).join("\n")}`;
      expect(readList(list).goods.map((good) => [good.name, good.price / 100]), list).toEqual(english.map(([name, , price]) => [name, price]));
    }
  });
  it("nothing in a list can keep it busy", () => {
    const worst = ["3块 ", "$12（大份） ", "2 for $5 ", "1/", "两袋40 ", "原价1 ", "小份$1 ", "半", "("].map((one) => Array.from({ length: 48 }, () => `${one.repeat(400 / one.length)}x`).join("\n"));
    const from = performance.now();
    for (const text of worst) readList(text);
    expect(performance.now() - from).toBeLessThan(20_000);
  });
});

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

/** Rows as a spreadsheet copies them, written here with bars for the tabs. */
const rows = (text: string): string => text.replace(/ ?\| ?/g, "\t");
describe("rows copied from a spreadsheet, or out of a file", () => {
  const read = (text: string) => {
    const { goods: list, title, left, unused } = readList(rows(text));
    return { goods: list.map(said), title, left, unused };
  };
  it("with headings and without", () => {
    expect(goods("品名\t规格\t价格\t库存\t说明\n水饺\t50个/袋\t22\t30\t冷冻\n扣肉\t1份\t$18.50\t12\t\n合计\t\t\t\t")).toEqual(["水饺 | $22 /bag · 50 个 {30} «冷冻»", "扣肉 | $18.5 /portion {12}"]);
    expect(goods("水饺\t22\n扣肉\t18\n鸡汤\t14")).toEqual(["水饺 | $22", "扣肉 | $18", "鸡汤 | $14"]);
    // (what the other columns say isn't lost for want of a heading; a column that counts 1, 2, 3 is no price)
    expect(goods(rows("1 | 水饺 | 50个/袋 | 22 | 冷冻\n2 | 扣肉 | 1份 | 18 | 需提前一天\n3 | 鸡汤 | 1L | 14 |"))).toEqual(["水饺 | $22 /bag · 50 个 «冷冻»", "扣肉 | $18 /portion «需提前一天»", "鸡汤 | $14 · 1 L"]);
    expect(goods(rows("品名 | 规格 |\n水饺 | 50个/袋 | 22\n扣肉 | 1份 | 18"))).toEqual(["水饺 | $22 /bag · 50 个", "扣肉 | $18 /portion"]);
  });

  it("titles over it, a number for each, and what it costs the shop: that's never a price, and it's said that it was left out", () => {
    expect(read("阿梅的家常菜 价目表\n更新日期 | 2026-12-20\n微信 amei-kitchen\n编号 | 品名 | 规格 | 进价 | 售价 | 库存 | 备注\n101 | 水饺 | 50个/袋 | 11.5 | $22 | 30 | 冷冻装\n102 | 五花肉 |  | 5.2 | $8.99/磅 |  | 去皮\n103 | 虾 |  | 9 | 时价 |  |")).toEqual({
      goods: ["水饺 | $22 /bag · 50 个 {30} «冷冻装»", "五花肉 | $8.99 /lb «去皮»"],
      title: "阿梅的家常菜 价目表",
      left: ["更新日期 2026-12-20", "微信 amei-kitchen", "虾 时价"],
      unused: ["进价"],
    });
    // (what the shop it would be is called: whose list it is)
    for (const [over, name] of [["阿梅的家常菜 价目表", "阿梅的家常菜"], ["阿婆私房菜 周末菜单", "阿婆私房菜"], ["老王海鲜报价单", "老王海鲜"], ["周末菜单", "周末菜单"], ["Granny's Kitchen menu", "Granny's Kitchen"], ["Weekend menu", "Weekend menu"]])
      expect(listName(rows(`${over}\n品名 | 价格\n水饺 | 22\n扣肉 | 18`))).toBe(name);
    expect(read("品名 | 批发价 | 零售价\n五花肉 | 6 | 8.99\n牛腩 | 9 | 12.99")).toMatchObject({ goods: ["五花肉 | $8.99", "牛腩 | $12.99"], unused: ["批发价"] });
    // (where it's all there is, it's the price)
    expect(goods(rows("Item | Cost\nSourdough | 9\nBagel | 2.5"))).toEqual(["Sourdough | $9", "Bagel | $2.5"]);
  });

  it("the parts of a list: a line across it, a kind said once for the rows under it, over the names, or on each", () => {
    expect(read("品名 | 价格 | 备注\n牛肉类\n牛腩 | 12.99 | 切块\n牛腱 | 13.99\n猪肉类\n五花肉 | 8.99\n满60免运费")).toMatchObject({ goods: ["[牛肉类] 牛腩 | $12.99 «切块»", "[牛肉类] 牛腱 | $13.99", "[猪肉类] 五花肉 | $8.99"], left: ["满60免运费"] });
    expect(goods(rows("分类 | 菜名 | 价格\n热菜 | 红烧肉 | 18\n | 糖醋排骨 | 16\n凉菜 | 拍黄瓜 | 8\n | 皮蛋豆腐 | 9"))).toEqual(["[热菜] 红烧肉 | $18", "[热菜] 糖醋排骨 | $16", "[凉菜] 拍黄瓜 | $8", "[凉菜] 皮蛋豆腐 | $9"]);
    expect(goods(rows("热菜 | 价格\n红烧肉 | 18\n糖醋排骨 | 16\n凉菜 | 价格\n拍黄瓜 | 8"))).toEqual(["[热菜] 红烧肉 | $18", "[热菜] 糖醋排骨 | $16", "[凉菜] 拍黄瓜 | $8"]);
    // (one said on its own rows, and blank where there's none: blank it stays)
    expect(goods(rows("Category | Item | Price\nBread | Rye | 9\nBread | Bagel | 2\n | Gift card | 25\nCakes | Tart | 7"))).toEqual(["[Bread] Rye | $9", "[Bread] Bagel | $2", "Gift card | $25", "[Cakes] Tart | $7"]);
    // two sheets, each under its name (src/engine/table-file.ts); one part alone is no part
    expect(read("== 猪肉 ==\n品名 | 价格\n五花肉 | 8.99\n== 牛肉 ==\n品名 | 价格\n牛腩 | 12.99")).toMatchObject({ goods: ["[猪肉] 五花肉 | $8.99", "[牛肉] 牛腩 | $12.99"], title: "" });
    expect(read("点心\n虾饺 | 9\n烧卖 | 8\n凤爪 | 7")).toMatchObject({ goods: ["虾饺 | $9", "烧卖 | $8", "凤爪 | $7"], title: "点心" });
  });

  it("sizes: a column of prices for each, over two rows of headings, or in the cells", () => {
    expect(goods(rows("饮品 | 中杯 | 大杯\n珍珠奶茶 | 5.5 | 6.5\n柠檬茶 | 4.5 | "))).toEqual(["珍珠奶茶 <中杯> | $5.5", "珍珠奶茶 <大杯> | $6.5", "柠檬茶 <中杯> | $4.5"]);
    expect(goods(rows("Item | Price (small) | Price (large)\nLatte | 4.5 | 5.5"))).toEqual(["Latte <small> | $4.5", "Latte <large> | $5.5"]);
    expect(goods(rows("菜名 | 价格 |  | 备注\n | 小 | 大 |\n酸辣汤 | 6 | 9 | 微辣"))).toEqual(["酸辣汤 <小> | $6 «微辣»", "酸辣汤 <大> | $9 «微辣»"]);
    expect(goods(rows("品名 | 规格 | 价格\n巴斯克 | 6寸/8寸 | 45/65\n曲奇 | 盒 | 18"))).toEqual(["巴斯克 <6寸> | $45", "巴斯克 <8寸> | $65", "曲奇 | $18 /box"]);
    // (the name once, and its other size under it)
    expect(goods(rows("品名 | 规格 | 价格\n泡菜 | 500g | 9\n | 1kg | 16\n萝卜 | 500g | 7"))).toEqual(["泡菜 <500 g> | $9", "泡菜 <1 kg> | $16", "萝卜 | $7 · 500 g"]);
    expect(goods(rows("品名 | 口味 | 价格\n雪媚娘 | 草莓、芒果 | 6\n蛋挞 | 原味 | 3"))).toEqual(["雪媚娘 <草莓> | $6", "雪媚娘 <芒果> | $6", "蛋挞 <原味> | $3"]);
  });

  it("two lists side by side, as menus are printed", () => {
    expect(goods(rows("菜名 | 价格 |  | 菜名 | 价格\n红烧肉 | 18 |  | 拍黄瓜 | 8\n糖醋排骨 | 16 |  | 皮蛋豆腐 | 9\n鱼香肉丝 | 15"))).toEqual(["红烧肉 | $18", "糖醋排骨 | $16", "鱼香肉丝 | $15", "拍黄瓜 | $8", "皮蛋豆腐 | $9"]);
    expect(goods(rows("Drinks | Price | Mains | Price\nLatte | 4.5 | Burger | 14\nTea | 3 | Pasta | 16"))).toEqual(["[Drinks] Latte | $4.5", "[Drinks] Tea | $3", "[Mains] Burger | $14", "[Mains] Pasta | $16"]);
    expect(goods(rows("红烧肉 | 18 | 拍黄瓜 | 8\n糖醋排骨 | 16 | 皮蛋豆腐 | 9"))).toEqual(["红烧肉 | $18", "糖醋排骨 | $16", "拍黄瓜 | $8", "皮蛋豆腐 | $9"]);
  });

  it("prices as people write them, and what they're for", () => {
    expect(read("品名 | 价格\n蛋糕 | 6寸$36 8寸$48\n水饺 | 每袋$22\n扣肉 | 原价20 现价16\n粽子 | 5/个\n三文鱼 | $12.99 lb\n包子 | 2个 $5\n定制蛋糕 | 68-120\n蟹 | 缺货")).toMatchObject({
      goods: ["蛋糕 <6寸> | $36", "蛋糕 <8寸> | $48", "水饺 | $22 /bag", "扣肉 | $16 (was 20)", "粽子 | $5 /each", "三文鱼 | $12.99 /lb", "包子 | $5 /portion · 2 个", "定制蛋糕 | $68 «$68–120»"],
      left: ["蟹 缺货"],
    });
    expect(goods(rows("品名 | 单价（元/磅） | 状态 | 过敏原 | 产地\n虾 | 18.99 | 有货 | 虾 | 越南\n牛腩 | 12.99 | 售罄 |  |"))).toEqual(["虾 | $18.99 /lb {虾} «产地：越南»", "牛腩 | $12.99 /lb {out}"]);
    expect(goods(rows("商品 | 原价 | 团购价 | 限购 | 备注\n车厘子 | 45 | 38 | 2 |\n榴莲 | 60 | 60 |  | 第二件半价"))).toEqual(["车厘子 | $38 (was 45) {≤2}", "榴莲 | $60 {2:50}"]);
    expect(goods(rows("品名 | 单位 | 单价\n大米 | 袋(15kg) | 28\n酱油 | 瓶 | 5.5\n鸡蛋 | 30个/盘 | 9"))).toEqual(["大米 | $28 /bag · 15 kg", "酱油 | $5.5 /each", "鸡蛋 | $9 /portion · 30 个"]);
    // (a total and what bringing it costs are no goods)
    expect(read("品名 | 数量 | 价格\n水饺 | 50个 | 22\n包子 | 6个 | 12\n合计 |  | 34\n送货费 |  | 5")).toMatchObject({ goods: ["水饺 | $22 /portion · 50 个", "包子 | $12 /portion · 6 个"], left: ["合计 34", "送货费 5"] });
  });

  it("a cell of prices with a number in it and no price is left out, and the rest is read", () => {
    expect(read("品名 | 价格\n水饺 | 22\n扣肉 | 见2楼\n鸡汤 | 14\n虾 | 3-5天到货")).toMatchObject({ goods: ["水饺 | $22", "鸡汤 | $14"], left: ["扣肉 见2楼", "虾 3-5天到货"] });
    expect(read("Item | Price\nBagel | 2.5\nRye | back Jan 5\nTart | 604-555-0100\nPie | small 4 large 7").goods).toEqual(["Bagel | $2.5", "Pie <small> | $4", "Pie <large> | $7"]);
  });

  it("names: in two languages, or behind a code", () => {
    expect(goods(rows("中文名 | 英文名 | 价格\n葱油饼 | Scallion pancake | 10\n水饺 | Pork dumplings | 22"))).toEqual(["葱油饼 Scallion pancake | $10", "水饺 Pork dumplings | $22"]);
    expect(goods(rows("Item | Description | Price\nA101 | Pork dumplings | 22\nA102 | Scallion pancake | 10"))).toEqual(["Pork dumplings | $22", "Scallion pancake | $10"]);
  });

  it("who ordered what is a list of people: nobody's name becomes a good", () => {
    expect(read("姓名 | 商品 | 数量 | 金额\n小美 | 水饺 | 2 | 44\nLinda | 扣肉 | 1 | 18").goods).toEqual([]);
    expect(read("Customer | Item | Price\nLinda | Dumplings | 22\nMay | Pork | 18").goods).toEqual([]);
    expect(read("姓名 | 电话\n小美 | 604-555-0100\nLinda | 604-555-0101").goods).toEqual([]);
  });

  it("the files Shopify, Square and WooCommerce write", () => {
    const shopify = `Handle | Title | Body (HTML) | Vendor | Product Category | Type | Tags | Published | Option1 Name | Option1 Value | Variant SKU | Variant Grams | Variant Inventory Qty | Variant Price | Variant Compare At Price | Image Src | Cost per item
hot-sauce | Hot sauce | Made in small batches | Amei | Food, Beverages & Tobacco > Food Items | Sauces | spicy | true | Size | Small | HS1 | 200 | 12 | 8.00 | 10.00 | https://shop.example/1.jpg | 3
hot-sauce |  |  |  |  |  |  |  |  | Large | HS2 | 400 | 5 | 14.00 |  |  | 5
hot-sauce |  |  |  |  |  |  |  |  |  |  |  |  |  |  | https://shop.example/2.jpg |
kimchi | Kimchi | Napa cabbage | Amei | Food, Beverages & Tobacco > Food Items > Pickled | | | true | Title | Default Title | K1 | 500 | 20 | 9.00 |  |  | 4`;
    expect(read(shopify)).toEqual({ goods: ["[Sauces] Hot sauce <Small> | $8 (was 10) {12} «Made in small batches»", "[Sauces] Hot sauce <Large> | $14 {5}", "[Pickled] Kimchi | $9 {20} «Napa cabbage»"], title: "", left: [], unused: ["Cost per item"] });
    const square = `Token | Item Name | Variation Name | SKU | Description | Category | Item Type | Weight (kg) | Price | Archived | Current Quantity Kitchen | Stock Alert Count Kitchen | Tax - GST (5%)
X1 | Red bean bun | Regular | 001 | Baked daily | Buns | Prepared food and beverage | 0.2 | 3.50 | N | 24 |  | Y
X2 | Milk tea | Medium | 002 |  | Drinks | Prepared food and beverage |  | 5.50 | N |  |  | Y
X3 | Milk tea | Large | 003 |  | Drinks | Prepared food and beverage |  | 6.50 | N |  |  | Y
X4 | Party tray | Regular | 004 |  |  | Prepared food and beverage |  | Variable | N |  |  | Y`;
    expect(read(square)).toMatchObject({ goods: ["[Buns] Red bean bun | $3.5 {24} «Baked daily»", "[Drinks] Milk tea <Medium> | $5.5", "[Drinks] Milk tea <Large> | $6.5"], left: ["Party tray Regular Variable"] });
    const woo = `ID | Type | SKU | Name | Published | Visibility in catalog | Short description | Date sale price starts | Tax status | In stock? | Stock | Weight (kg) | Sale price | Regular price | Categories | Attribute 1 name | Attribute 1 value(s)
1 | simple | A | Candle | 1 | visible | Soy wax |  | taxable | 1 | 8 | 0.3 | 15 | 20 | Home > Candles | |
2 | variable | H | Hoodie | 1 | visible |  |  | taxable | 1 |  |  |  |  | Clothing | Colour | Blue, Red
3 | variation | H1 | Hoodie - Blue | 1 | visible |  |  | taxable | 1 |  |  |  | 45 |  | Colour | Blue
4 | variation | H2 | Hoodie - Red | 1 | visible |  |  | taxable | 0 |  |  |  | 45 |  | Colour | Red`;
    expect(read(woo)).toMatchObject({ goods: ["[Candles] Candle | $15 (was 20) {8} «Soy wax»", "[Clothing] Hoodie <Blue> | $45", "[Clothing] Hoodie <Red> | $45 {out}"], left: [] });
  });

  it("more than a shop holds: the rest are named, not lost without a word", () => {
    const long = readList(rows(`品名 | 价格\n${Array.from({ length: ITEMS_MAX + 3 }, (_, n) => `好物${n + 1}号 | ${n + 5}`).join("\n")}`));
    expect(long.goods).toHaveLength(ITEMS_MAX);
    expect(long.left).toEqual([1, 2, 3].map((n) => `好物${ITEMS_MAX + n}号`));
  });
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
