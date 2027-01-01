/** What somebody says they spent, in one breath (src/app/say.ts), and that it is kept as it was meant. Every purchase, name and sum is invented (SEC-12). */
import assert from "node:assert/strict";
import test from "node:test";
import { cardLast, enterAll, guessedFor, takeOut } from "../src/app/entry";
import { everyday } from "../src/app/everyday";
import { accounts, groupOf, txns } from "../src/app/ledger";
import { linesSaid, numberInHan, SAY_MAX, telling, type Said } from "../src/app/say";
import { newId } from "../src/core/ids";
import { emptyBook } from "./triphelp";

/** A Thursday. */
const TODAY = "2026-12-31";
/** "+" before what came in; the day, where it was said; what it was, what it came to, in which money, and paid how. */
const short = (s: Said): string => `${s.out ? "" : "+"}${[s.day?.slice(5), s.what, s.amount, s.currency ?? (s.dollars && "$"), s.how].filter((one) => one !== undefined).join("|")}`;
function check(table: string): void {
  const wrong = table.trim().split("\n").flatMap((row) => {
    const [said, want] = row.split(" => ") as [string, string], got = linesSaid(said.replace(/\\n/g, "\n"), TODAY).map(short).join(" ; ");
    return got === want ? [] : [`${said}\n  got  ${got}\n  want ${want}`];
  });
  assert.deepEqual(wrong, []);
}

test("said in Chinese: a day, several things, what each came to, how it was paid and which way it went", () => check(`
昨天火锅 86.5，奶茶 6，打车 23 => 12-30|火锅|86.5 ; 12-30|奶茶|6 ; 12-30|打车|23
火锅86.5 => 火锅|86.5
午饭 25 => 午饭|25
午饭25块 => 午饭|25
午饭花了25块钱 => 午饭|25
昨天和小王吃火锅花了86块5 => 12-30|和小王吃火锅|86.5
昨天和小王吃火锅一共 86.5 => 12-30|和小王吃火锅|86.5
昨晚和老王他们喝酒 120 现金 => 12-30|和老王他们喝酒|120|cash
买菜八十六块五 => 买菜|86.5
房租一千八 => 房租|1800
房租两千三百五 => 房租|2350
早饭6.5咖啡4打车23 => 早饭|6.5 ; 咖啡|4 ; 打车|23
早饭 6.5、咖啡 4、打车 23 => 早饭|6.5 ; 咖啡|4 ; 打车|23
火锅86奶茶6 => 火锅|86 ; 奶茶|6
火锅 86.5 和奶茶 6 => 火锅|86.5 ; 奶茶|6
花了5块买咖啡 => 买咖啡|5
5块咖啡 12块午饭 => 咖啡|5 ; 午饭|12
刚才买咖啡 5.25 => 12-31|买咖啡|5.25
去超市花了 86.5，现金 => 超市|86.5|cash
昨天去了超市，花了 86.5 => 12-30|超市|86.5
火锅、奶茶一共 92 => 火锅、奶茶|92
前天加油 65 刷卡 => 12-29|加油|65|card
上周五理发 30，小费 5 => 12-25|理发|30 ; 12-25|小费|5
12月28号看牙 150 => 12-28|看牙|150
28号看牙 150 => 12-28|看牙|150
12/28 看牙 150 => 12-28|看牙|150
打车 23 刀 => 打车|23|$
午饭 30 人民币 => 午饭|30|CNY
在上海吃面 28 块人民币，地铁 4 => 在上海吃面|28|CNY ; 地铁|4|CNY
拉面 1200日元 => 拉面|1200|JPY
US$20 买书 => 买书|20|USD
买书 20 美元 => 买书|20|USD
微信 红包 50 => 红包|50|wechat
支付宝付了 88 买衣服 => 买衣服|88|alipay
卖旧桌子 50 => +卖旧桌子|50
收到小王还我的 30 => +小王还我|30
妈妈给我 500 => +妈妈给我|500
工资 3200 => +工资|3200
发工资了 3200 => +发工资|3200
给我妈买花 30 => 给我妈买花|30
外卖 32 => 外卖|32
发红包 50 => 发红包|50
收红包 88 => +收红包|88
5点吃饭 30 => 吃饭|30
晚上7点吃饭 30 => 吃饭|30
2杯奶茶 12 => 2杯奶茶|12
两杯奶茶 12 => 两杯奶茶|12
买了3个面包 8块 => 买3个面包|8
买了个面包 8块 => 买面包|8
iPhone 15 手机壳 20 => iPhone 15 手机壳|20
7-11 买水 3.5 => 7-11 买水|3.5
12月房租 1800 => 12月房租|1800
洗手液5毛 => 洗手液|0.5
停车 3块半 => 停车|3.5
一共花了 86.5 => |86.5
86.5 => |86.5
86.5，火锅 => 火锅|86.5
火锅 86.5，奶茶 6，都是昨天 => 12-30|火锅|86.5 ; 12-30|奶茶|6
火锅 86.5，奶茶 6，都是现金 => 火锅|86.5|cash ; 奶茶|6|cash
现金：火锅 86.5，奶茶 6 => 火锅|86.5|cash ; 奶茶|6|cash
昨天：火锅 86.5，奶茶 6。今天：打车 23 => 12-30|火锅|86.5 ; 12-30|奶茶|6 ; 12-31|打车|23
昨天火锅 86.5，今天奶茶 6 => 12-30|火锅|86.5 ; 12-31|奶茶|6
奶茶，打车 23 => 奶茶 ; 打车|23
买菜 1,286.50 => 买菜|1286.5
充值 1.5万 => 充值|15000
学费三千五 => 学费|3500
買菜 50，計程車 20 => 買菜|50 ; 計程車|20
尾号4417 买书 30 => 买书|30|card
昨天下午去大统华买菜花了 64.32，晚上和朋友吃烤肉 48 => 12-30|去大统华买菜|64.32 ; 12-30|晚上和朋友吃烤肉|48
今天中午吃拉面18.5，下午喝奶茶7.25，晚上打车回家24 => 12-31|吃拉面|18.5 ; 12-31|下午喝奶茶|7.25 ; 12-31|晚上打车回家|24
记一笔 午饭 15 => 午饭|15
帮我记一下昨天加油花了 70 => 12-30|加油|70
早上买了杯咖啡 5块2 => 早上买咖啡|5.2
剪头发三十五 => 剪头发|35
剪头发三十五块 => 剪头发|35
水电费 两百一十二块三毛五 => 水电费|212.35
打的 15 => 打的|15
交电费 86.20 支付宝 => 交电费|86.2|alipay
给小王 50 => 给小王|50
还小王 50 => 还小王|50
小王还我 50 => +小王还我|50
小王给我转了 50 => +小王给我转|50
微信收到 200 => +收到|200|wechat
卖了旧手机 180 => +卖旧手机|180
压岁钱 200 => 压岁钱|200
收压岁钱 200 => +收压岁钱|200
退货 36.99 => +退货|36.99
停车费 12，现金 => 停车费|12|cash
停车费 12 现金，午饭 20 刷卡 => 停车费|12|cash ; 午饭|20|card
都是昨天的，火锅 86，奶茶 6 => 12-30|火锅|86 ; 12-30|奶茶|6
周六看电影 32 爆米花 9 => 12-26|看电影|32 ; 12-26|爆米花|9
上周六 滑雪票 129 => 12-26|滑雪票|129
星期天 教会捐款 20 => 12-27|教会捐款|20
3天前 买鞋 129.99 => 12-28|买鞋|129.99
一周前 买鞋 129.99 => 12-24|买鞋|129.99
大前天 买鞋 129.99 => 12-28|买鞋|129.99
12月24日 圣诞礼物 88 => 12-24|圣诞礼物|88
2026-12-24 圣诞礼物 88 => 12-24|圣诞礼物|88
2026年12月24日 圣诞礼物 88 => 12-24|圣诞礼物|88
12.24 圣诞礼物 88 => 12-24|圣诞礼物|88
搬家 300 刀 现金 => 搬家|300|$|cash
搬家给了 300 刀现金 => 搬家|300|$|cash
房租 1,850 => 房租|1850
房租1850.00 => 房租|1850
菜 30 肉 45 水果 12.5 => 菜|30 ; 肉|45 ; 水果|12.5
买菜30、肉45、水果12.5 => 买菜|30 ; 肉|45 ; 水果|12.5
咖啡：5.25 => 咖啡|5.25
咖啡 - 5.25 => 咖啡|5.25
咖啡 -5.25 => 咖啡|5.25
咖啡=5.25 => 咖啡|5.25
咖啡（5.25） => 咖啡|5.25
咖啡(5.25)，蛋糕(6.5) => 咖啡|5.25 ; 蛋糕|6.5
咖啡\\n5.25 => 咖啡|5.25
咖啡 5.25\\n蛋糕 6.5\\n打车 23 => 咖啡|5.25 ; 蛋糕|6.5 ; 打车|23
昨天\\n咖啡 5.25\\n蛋糕 6.5 => 12-30|咖啡|5.25 ; 12-30|蛋糕|6.5
8.5 咖啡 => 咖啡|8.5
花 30 => 花|30
买花 30 => 买花|30
花生 3.5 => 花生|3.5
共享单车 3 => 共享单车|3
一元店 12 => 一元店|12
一点点奶茶 7.5 => 一点点奶茶|7.5
两元店买杯子 6 => 两元店买杯子|6
六福珠宝 320 => 六福珠宝|320
85度C 面包 12 => 85度C 面包|12
三文鱼 24 => 三文鱼|24
五花肉 18 => 五花肉|18
千层蛋糕 9 => 千层蛋糕|9
十三香 4 => 十三香|4
万圣节糖果 22 => 万圣节糖果|22
百货公司 45 => 百货公司|45
一家人吃饭 120 => 一家人吃饭|120
第一次滑雪 129 => 第一次滑雪|129
101 大厦吃饭 88 => 101 大厦吃饭|88
坐 99 路公交 3.15 => 坐 99 路公交|3.15
T恤 2件 40 => T恤 2件|40
牛奶 4L 6.5 => 牛奶 4L|6.5
米 8kg 22.99 => 米 8kg|22.99
三个人吃饭 90 => 三个人吃饭|90
请 3 个同事喝咖啡 18 => 请 3 个同事喝咖啡|18
鸡蛋 12 个 5 块 => 鸡蛋 12 个|5
半价寿司 15 => 半价寿司|15
八折买衣服 64 => 八折买衣服|64
充话费 50 => 充话费|50
抽奖中了 20 => +抽奖中了|20
银行利息 3.21 => +银行利息|3.21
捡到 5 块钱 => +捡到|5
代驾 45 => 代驾|45
12.50 => |12.5
昨天吃火鍋 86塊5，奶茶 6 塊，計程車 23 刷卡 => 12-30|吃火鍋|86.5 ; 12-30|奶茶|6 ; 12-30|計程車|23|card
琴日食飯 86蚊 現金 => 12-30|食飯|86|cash
昨天火锅86块5奶茶6块打车23块 => 12-30|火锅|86.5 ; 12-30|奶茶|6 ; 12-30|打车|23
昨天火锅八十六块五，奶茶六块，打车二十三块。 => 12-30|火锅|86.5 ; 12-30|奶茶|6 ; 12-30|打车|23
機票三百六 => 機票|360
支付寶 買衣服 88 => 買衣服|88|alipay
收到報銷 120 => +報銷|120
水果两块九毛九 => 水果|2.99
`));

test("and in English", () => check(`
lunch 24 => Lunch|24
lunch $24.50 => Lunch|24.5|$
$24.50 lunch => Lunch|24.5|$
lunch 24 and coffee 5.25 yesterday => 12-30|Lunch|24 ; 12-30|Coffee|5.25
lunch 12, coffee 5 yesterday => 12-30|Lunch|12 ; 12-30|Coffee|5
yesterday lunch 12, coffee 5 => 12-30|Lunch|12 ; 12-30|Coffee|5
spent 12.50 on lunch yesterday => 12-30|Lunch|12.5
I spent $12.50 on lunch with Sam yesterday => 12-30|Lunch with Sam|12.5|$
bought coffee for 5.25 => Coffee|5.25
paid $20 for parking => Parking|20|$
paid 20 cash for parking => Parking|20|cash
coffee 5.25 cash => Coffee|5.25|cash
birthday card 5.99 => Birthday card|5.99
gift card 50 => Gift card|50
groceries 86.20 with my visa => Groceries|86.2|card
dinner at Bamboolight 64.80 on my credit card => Dinner at Bamboolight|64.8|card
2 coffees 9.50 => 2 coffees|9.5
3 beers $24 => 3 beers|24|$
lunch for 3 24.50 => Lunch for 3|24.5
taxi 20 bucks => Taxi|20|$
gas 65 last Friday => 12-25|Gas|65
gas 65 on Monday => 12-28|Gas|65
haircut 30 tip 5 => Haircut|30 ; Tip|5
sold my old bike for 120 => +Sold my old bike|120
mom gave me 200 => +Mom gave me|200
got paid 3200 => +Got paid|3200
refund 24.99 => +Refund|24.99
$5 coffee $12 lunch => Coffee|5|$ ; Lunch|12|$
coffee was 5.25 => Coffee|5.25
dinner came to 64.80 => Dinner|64.8
rent 1.8k => Rent|1800
bus 99 ticket 3.15 => Bus 99 ticket|3.15
lunch at 12:30 24 => Lunch|24
7pm dinner 64 => Dinner|64
two days ago groceries 50 => 12-29|Groceries|50
Dec 28 dentist 150 => 12-28|Dentist|150
parking 50 cents => Parking|0.5
coffee 5.25 card ending 4417 => Coffee|5.25|card
Lunch 24, coffee 5.25, taxi 23 => Lunch|24 ; Coffee|5.25 ; Taxi|23
Lunch: 24 => Lunch|24
Lunch - 24 => Lunch|24
I had lunch for 24 dollars => Lunch|24|$
I paid 1,850 for rent => Rent|1850
we spent about $120 on groceries at Sproutlamp => Groceries at Sproutlamp|120|$
bought a t-shirt for $19.99 and socks for $6 => T-shirt|19.99|$ ; Socks|6|$
coffee 5, muffin 4, parking 3.50 cash => Coffee|5 ; Muffin|4 ; Parking|3.5|cash
coffee 5, muffin 4, all cash => Coffee|5|cash ; Muffin|4|cash
coffee and muffin 9.50 => Coffee and muffin|9.5
movie tickets 32 popcorn 9 => Movie tickets|32 ; Popcorn|9
tip 5 => Tip|5
twenty bucks => |20|$
lunch twenty five dollars => Lunch|25|$
a hundred and five dollars for shoes => Shoes|105|$
parking fifty cents => Parking|0.5
five coffees 20 => Five coffees|20
uber home last night 23.40 => 12-30|Uber home|23.4
last night uber home 23.40 => 12-30|Uber home|23.4
saturday brunch 42 => 12-26|Brunch|42
on saturday brunch 42 => 12-26|Brunch|42
brunch on sat 42 => 12-26|Brunch|42
3 days ago shoes 129.99 => 12-28|Shoes|129.99
Dec 24 gifts 88 => 12-24|Gifts|88
December 24th gifts 88 => 12-24|Gifts|88
24 Dec gifts 88 => 12-24|Gifts|88
12/24 gifts 88 => 12-24|Gifts|88
bike repair 45 dollars by card => Bike repair|45|$|card
bike repair 45 dollars with my debit card => Bike repair|45|$|card
alipay 88 yuan dress => Dress|88|CNY|alipay
ramen 1200 yen => Ramen|1200|JPY
US$20 book => Book|20|USD
20 usd book => Book|20|USD
hotel 300 euros => Hotel|300|EUR
gave Sam 50 => Gave Sam|50
Sam paid me back 50 => +Sam paid me back|50
from mom 200 => +From mom|200
salary 3200 => +Salary|3200
sold couch 250 cash => +Sold couch|250|cash
garage sale 45 => Garage sale|45
refunded shoes 129.99 => +Refunded shoes|129.99
$12 parking => Parking|12|$
12 parking => Parking|12
two beers 18 => Two beers|18
beer x2 18 => Beer x2|18
milk 4L 6.50 => Milk 4L|6.5
rice 8 kg 22.99 => Rice 8 kg|22.99
bus 3.15 => Bus|3.15
route 99 bus 3.15 => Route 99 bus|3.15
highway 1 toll 3.15 => Highway 1 toll|3.15
iphone 15 case 20 => Iphone 15 case|20
A4 paper 12.99 => A4 paper|12.99
7-eleven 3.50 => 7-eleven|3.5
7-11 water 3.50 => 7-11 water|3.5
H&M shirt 24.99 => H&M shirt|24.99
dinner with 4 friends 120 => Dinner with 4 friends|120
dinner for 4 120 => Dinner for 4|120
dinner for 120 => Dinner|120
pho 15.75 + tip 3 => Pho|15.75 ; Tip|3
pho 15.75 plus 3 tip => Pho|15.75 ; Tip|3
groceries 84.12, gas 61.50, and a haircut 30 => Groceries|84.12 ; Gas|61.5 ; Haircut|30
at 7:30pm dinner 64 => Dinner|64
netflix 20.99 monthly => Netflix monthly|20.99
donated 50 to the food bank => Donated to the food bank|50
lost 20 at poker => Lost at poker|20
won 20 at poker => +Won at poker|20
parking 2 hours 8 => Parking 2 hours|8
gym 3 month pass 150 => Gym 3 month pass|150
Yesterday dinner 86.50 bubble tea six dollars taxi 23 => 12-30|Dinner|86.5 ; 12-30|Bubble tea|6|$ ; 12-30|Taxi|23
`));

test("numbers as they are said in Chinese", () => {
  const said = ["八十六", "十五", "一百零五", "一百二", "两百五", "一千八", "三千零五十", "两千三百五", "一万二", "十二万", "二十", "两", "三千三百三十三"];
  assert.deepEqual(said.map(numberInHan), [86, 15, 105, 120, 250, 1800, 3050, 2350, 12000, 120000, 20, 2, 3333]);
  assert.ok([..."百千万", "五五", "三个", ""].every((one) => Number.isNaN(numberInHan(one))));
});

test("the accounts by their own names and last four digits; and no more is read than anybody says", () => {
  const names = [{ id: "a", name: "Maple Chequing" }, { id: "b", name: "旅行卡" }];
  assert.deepEqual(linesSaid("买书 20 旅行卡，gas 60 Maple Chequing，停车 5", TODAY, names).map((s) => [s.what, s.account]), [["买书", "b"], ["Gas", "a"], ["停车", undefined]]);
  assert.deepEqual(linesSaid("尾号 4417 买书 30", TODAY).map((s) => [s.what, s.last4]), [["买书", "4417"]]);
  assert.ok(linesSaid("咖啡 5，".repeat(500), TODAY).length <= SAY_MAX / 5);
  assert.deepEqual([linesSaid("", TODAY), linesSaid("   ", TODAY), linesSaid("，。", TODAY)], [[], [], []]);
});

test("where a question is asked, what asks nothing can be written down; a question never is", () => {
  const all = (said: string): string => telling(said, TODAY).map(short).join(" ; ");
  assert.deepEqual(["昨天火锅 86.5，奶茶 6", "lunch 24 and coffee 5.25", "打车 23 刀"].map(all), ["12-30|火锅|86.5 ; 12-30|奶茶|6", "Lunch|24 ; Coffee|5.25", "打车|23|$"]);
  assert.deepEqual(["昨天花了多少", "超过 50 的外食", "上个月外食花了 300 吗", "how much on coffee over 5", "did I spend 50 on lunch", "86.5", "2026", "12 月", "最近 30 天", "咖啡", "每月房租 1800", "last 30 days"].map(all), Array(12).fill(""));
});

test("everyday words are filed, where no shop's name says it; what people file apart is left to them", async () => {
  const words: [string, boolean][] = [["lunch", true], ["Two beers", true], ["bus", true], ["phone bill", true], ["喝酒", true], ["花", true], ["salary", false], ["卖旧书", false], ["haircut", true], ["理发", true], ["business lunch", true], ["Columbus", true]];
  assert.deepEqual(words.map(([word, out]) => everyday(word, out)), ["dining", "dining", "transport", "utilities", "dining", "gifts", "pay", "other-income", undefined, undefined, "dining", undefined]);
  const { store } = await emptyBook();
  assert.deepEqual([guessedFor(store, "lunch", -2400, TODAY), guessedFor(store, "haircut", -3000, TODAY)], [{ category: "dining", sure: false }, null]);
});

test("what was said is kept all together or not at all, and taken back whole; a card that isn't named is the one used last", async () => {
  const { store, card, put } = await emptyBook(), line = (description: string, amount: number, posted = TODAY) => ({ line: { by: { cash: "CAD" }, posted, amount, description, category: null, note: "" }, cash: "Cash" });
  const both = enterAll(store, [line("Lunch", -2400), line("Coffee", -525)], TODAY);
  assert.ok(both.ok && both.saved.length === 2 && both.saved[0]!.made && !both.saved[1]!.made);
  assert.deepEqual(txns(store).map((t) => t.amount).sort(), [-2400, -525]);
  for (const one of [...both.saved].reverse()) takeOut(store, one);
  assert.deepEqual([txns(store).length, accounts(store).length], [0, 1], "and the account for cash that was made for them");
  // (a day that is still to come is refused, and the one before it isn't left behind)
  assert.equal(enterAll(store, [line("Lunch", -2400), line("Coffee", -525, "2027-02-01")], TODAY).ok, false);
  assert.deepEqual([txns(store).length, accounts(store).length], [0, 1]);
  const other = newId();
  store.add("account", "profile", { id: other, kind: "credit", name: "Other", currency: "CAD" });
  put("2026-12-20", 1000, "DUSKFOG COFFEE");
  assert.equal(cardLast(store)?.id, card);
  store.add("txn", groupOf(other), { id: newId(), account: other, posted: "2026-12-21", amount: -500, description: "BAMBOOLIGHT NOODLES" });
  assert.equal(cardLast(store)?.id, other);
});
