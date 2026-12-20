/**
 * Keyboard and dictation examples for 一句话记账. Wednesday, with Steve (s) typing,
 * then 小王 (w), 阿美 (m) and Jason (j) in ledger order. Expected totals are written
 * out independently of the reader. No currency implied by 元, 块, 刀, $ or ¥ alone.
 */
import type { Said } from "../../src/split/sentence";

type Example = [text: string, expected: Said];
const all = ["s", "w", "m", "j"];

export const chinese: Example[] = [
  // Casual place values, short currency units, and small change
  ["麻辣烫一百八十六块", { amount: "186", note: "麻辣烫" }],
  ["两百五，修车，小王垫了", { amount: "250", payer: "w", note: "修车" }],
  ["房租三千二 我付的", { amount: "3200", payer: "s", note: "房租" }],
  ["一万二的机票", { amount: "12000", note: "机票" }],
  ["豆浆和油条八块五", { amount: "8.5", note: "豆浆和油条" }],
  ["购物袋五毛", { amount: "0.5", note: "购物袋" }],
  ["燃气费 186 元", { amount: "186", note: "燃气费" }],
  ["地铁卡充值 30 刀", { amount: "30", note: "地铁卡充值" }],
  ["加币三十五 停车费", { amount: "35", currency: "CAD", note: "停车费" }],
  ["阿美买单 糖水九块八毛五分", { amount: "9.85", payer: "m", note: "糖水" }],

  // Currency names on either side and dictated decimals
  ["日元3000居酒屋", { amount: "3000", currency: "JPY", note: "居酒屋" }],
  ["茶叶 300 人民币 小王付的", { amount: "300", currency: "CNY", payer: "w", note: "茶叶" }],
  ["港币 88 早茶", { amount: "88", currency: "HKD", note: "早茶" }],
  ["电影票三十六加币", { amount: "36", currency: "CAD", note: "电影票" }],
  ["烧肉 68,000 韩元", { amount: "68000", currency: "KRW", note: "烧肉" }],
  ["欧元二十六 博物馆", { amount: "26", currency: "EUR", note: "博物馆" }],
  ["奶茶 18.50 元 阿美刷的卡", { amount: "18.50", payer: "m", note: "奶茶" }],
  ["网费六十九点九九加元", { amount: "69.99", currency: "CAD", note: "网费" }],
  ["打车二十三点五块", { amount: "23.5", note: "打车" }],
  ["过路费五块零三分", { amount: "5.03", note: "过路费" }],

  // A price per person, with no narrower group than the ledger
  ["滑雪 每人 50", { amount: "200", among: all, note: "滑雪" }],
  ["一人三十唱歌", { amount: "120", among: all, note: "唱歌" }],
  ["早午餐人均 45", { amount: "180", among: all, note: "早午餐" }],
  ["每人八块五 早餐", { amount: "34", among: all, note: "早餐" }],
  ["温泉每个人十二刀", { amount: "48", among: all, note: "温泉" }],
  ["昨天自助餐人均89.99 小王买单", { amount: "359.96", among: all, payer: "w", daysAgo: 1, note: "自助餐" }],
  ["阿美付的 每人 9.25 加币 租鞋", { amount: "37", currency: "CAD", payer: "m", among: all, note: "租鞋" }],
  ["一人五毛 塑料袋", { amount: "2", among: all, note: "塑料袋" }],
  ["每位 100 港币，船票", { amount: "400", currency: "HKD", among: all, note: "船票" }],
  ["门票每人日元1500", { amount: "6000", currency: "JPY", among: all, note: "门票" }],

  // Named shares and headcounts take precedence over roster size
  ["我和阿美每人 40 门票", { amount: "80", among: ["s", "m"], note: "门票" }],
  ["除了小王每人十块 车费", { amount: "30", among: ["s", "m", "j"], note: "车费" }],
  ["小王和阿美一人三十 电影票我付的", { amount: "60", payer: "s", among: ["w", "m"], note: "电影票" }],
  ["三个人每人50 看展", { amount: "150", note: "看展" }],
  ["阿美付的 我和小王每人八块五 午饭", { amount: "17", payer: "m", among: ["s", "w"], note: "午饭" }],
  ["烧烤人均 38 小王不算", { amount: "114", among: ["s", "m", "j"], note: "烧烤" }],
  ["包船 3 人 每人 25.50", { amount: "76.5", note: "包船" }],
  ["我跟阿美人均九十 晚饭小王先垫的", { amount: "180", payer: "w", among: ["s", "m"], note: "晚饭" }],
  ["租车 每人30元 两个人", { amount: "60", note: "租车" }],
  ["每人十二块五 除了我 打球", { amount: "37.5", among: ["w", "m", "j"], note: "打球" }],

  // The group
  ["买菜六十大家平分", { amount: "60", among: all, note: "买菜" }],
  ["烤鱼 128 均摊", { amount: "128", among: all, note: "烤鱼" }],
  ["一起分，包车三百六", { amount: "360", among: all, note: "包车" }],
  ["过桥费 8 大家一起分", { amount: "8", among: all, note: "过桥费" }],
  ["夜宵 65一起分", { amount: "65", among: all, note: "夜宵" }],
  ["全体平摊 机场停车 144", { amount: "144", among: all, note: "机场停车" }],
  ["饮用水十二块钱 所有人均分", { amount: "12", among: all, note: "饮用水" }],
  ["大家分摊 小王付了 389.60 电费", { amount: "389.60", payer: "w", among: all, note: "电费" }],
  ["四个人平分 260 露营地", { amount: "260", among: all, note: "露营地" }],
  ["阿美刷的卡 订房一千八 大家均摊", { amount: "1800", payer: "m", among: all, note: "订房" }],

  // Exclusions before and after a name
  ["除了我，大家平分午饭 60", { amount: "60", among: ["w", "m", "j"], note: "午饭" }],
  ["阿美不算，炸鸡 35", { amount: "35", among: ["s", "w", "j"], note: "炸鸡" }],
  ["没有小王 90 火锅", { amount: "90", among: ["s", "m", "j"], note: "火锅" }],
  ["酒钱一百二 小王没喝", { amount: "120", among: ["s", "m", "j"], note: "酒钱" }],
  ["我没去 包厢 268", { amount: "268", among: ["w", "m", "j"], note: "包厢" }],
  ["除了阿美和小王 车票 52 元", { amount: "52", among: ["s", "j"], note: "车票" }],
  ["我付了 午餐 76.5 我不算", { amount: "76.5", payer: "s", among: ["w", "m", "j"], note: "午餐" }],
  ["大家一起分 98 零食 除了阿美", { amount: "98", among: ["s", "w", "j"], note: "零食" }],
  ["晚饭小王没吃阿美付了两百五", { amount: "250", payer: "m", among: ["s", "m", "j"], note: "晚饭" }],
  ["不包括我和小王 门票六十", { amount: "60", among: ["m", "j"], note: "门票" }],

  // Smaller groups. A bare pair doesn't identify the other person. 小李 isn't on the ledger.
  ["我和阿美分 甜品十八块", { amount: "18", among: ["s", "m"], note: "甜品" }],
  ["小王阿美两个人分 66 车费", { amount: "66", among: ["w", "m"], note: "车费" }],
  ["宵夜 小王和我俩人平分 72", { amount: "72", among: ["s", "w"], note: "宵夜" }],
  ["就我和阿美 早茶 40", { amount: "40", among: ["s", "m"], note: "早茶" }],
  ["小王、阿美、我三个人分 话费 93", { amount: "93", among: ["s", "w", "m"], note: "话费" }],
  ["午饭 20 就我俩", { amount: "20", note: "午饭" }],
  ["小王小李两个人分", {}],
  ["打车54 我和小王均摊", { amount: "54", among: ["s", "w"], note: "打车" }],
  ["阿美和小王平分 我垫了 饮料 16", { amount: "16", payer: "s", among: ["w", "m"], note: "饮料" }],
  ["面包十二块 就我一个人", { amount: "12", among: ["s"], note: "面包" }],

  // Who paid. Only the speaker's explicit 我请客 also specifies their own sole share.
  ["买花九十小王付的", { amount: "90", payer: "w", note: "买花" }],
  ["小王买单 面馆 48 元", { amount: "48", payer: "w", note: "面馆" }],
  ["加油 80 小王掏的钱", { amount: "80", payer: "w", note: "加油" }],
  ["小王刷的卡 海鲜 220", { amount: "220", payer: "w", note: "海鲜" }],
  ["我请客，生日蛋糕 45", { amount: "45", payer: "s", among: ["s"], note: "生日蛋糕" }],
  ["今天午饭我请客一百二", { amount: "120", daysAgo: 0, payer: "s", among: ["s"], note: "午饭" }],
  ["阿美先付了团购 69.90", { amount: "69.90", payer: "m", note: "团购" }],
  ["小王结的账 火锅四百零二", { amount: "402", payer: "w", note: "火锅" }],
  ["是我掏的钱 停车 6 块", { amount: "6", payer: "s", note: "停车" }],
  ["阿美垫付了 房费两千", { amount: "2000", payer: "m", note: "房费" }],

  // Days relative to Wednesday
  ["昨天烤肉 210", { amount: "210", daysAgo: 1, note: "烤肉" }],
  ["前天的电影票 六十", { amount: "60", daysAgo: 2, note: "电影票" }],
  ["大前天晚饭一百一", { amount: "110", daysAgo: 3, note: "晚饭" }],
  ["上周五 88 阿美付的 鱼锅", { amount: "88", daysAgo: 5, payer: "m", note: "鱼锅" }],
  ["周六晚上唱歌三百", { amount: "300", daysAgo: 4, note: "唱歌" }],
  ["周一早上早餐 15.25", { amount: "15.25", daysAgo: 2, note: "早餐" }],
  ["上星期三中午 拉面 21", { amount: "21", daysAgo: 7, note: "拉面" }],
  ["昨天下午茶 39", { amount: "39", daysAgo: 1, note: "下午茶" }],
  ["周日逛街三百五", { amount: "350", daysAgo: 3, note: "逛街" }],
  ["周六88块的门票", { amount: "88", daysAgo: 4, note: "门票" }],

  // The keyboard heard hesitations, repeated words and punctuation
  ["嗯那个晚饭一百八十六块小王付的大家平分", { amount: "186", payer: "w", among: all, note: "晚饭" }],
  ["午餐逗号五十二逗号阿美买单", { amount: "52", payer: "m", note: "午餐" }],
  ["我我付的 奶茶十五块", { amount: "15", payer: "s", note: "奶茶" }],
  ["昨天昨天 打车 三十六", { amount: "36", daysAgo: 1, note: "打车" }],
  ["嗯 小王 那个 付了 90 油钱", { amount: "90", payer: "w", note: "油钱" }],
  ["那个，咖啡，咖啡，十六块五", { amount: "16.5", note: "咖啡" }],
  ["小王小王刷的卡二十块停车", { amount: "20", payer: "w", note: "停车" }],
  ["晚饭 嗯 逗号 120 均摊", { amount: "120", among: all, note: "晚饭" }],
  ["昨天晚上买菜花了八十六块我付的", { amount: "86", daysAgo: 1, payer: "s", note: "买菜" }],
  ["阿美掏的钱逗号面包十二块五句号", { amount: "12.5", payer: "m", note: "面包" }],

  // Numbers in the note, not the price
  ["两杯咖啡 11.50", { amount: "11.50", note: "两杯咖啡" }],
  ["３份炒饭２７元", { amount: "27", note: "3份炒饭" }],
  ["7:15 的渡轮 46", { amount: "46", note: "7:15 的渡轮" }],
  ["三明治加牛奶九块", { amount: "9", note: "三明治加牛奶" }],
  ["一共 23.5 加 6 元 外卖", { amount: "23.5+6", note: "外卖" }],
  ["四季酒店 980", { amount: "980", note: "四季酒店" }],
  ["五号线地铁 3 元", { amount: "3", note: "五号线地铁" }],
  ["洗衣服 2.75元", { amount: "2.75", note: "洗衣服" }],
  ["周二晚饭八十 我先垫的", { amount: "80", payer: "s", daysAgo: 1, note: "晚饭" }],
  ["停车场 2 小时 8 块", { amount: "8", note: "停车场 2 小时" }],

  // No useful expense
  ["嗯", {}],
  ["呃，那个", {}],
  ["逗号句号", {}],
  ["嗯嗯嗯", {}],
  ["那个……", {}],
  ["。！？", {}],
  ["嗯，嗯，那个，嗯", {}],
  ["总共零元", {}],
  ["呃呃", {}],
  ["那个逗号嗯句号", {}],
];

export const mixed: Example[] = [
  // One person left out
  ["晚饭 90 除了 Jason", { amount: "90", among: ["s", "w", "m"], note: "晚饭" }],
  ["Jason 不算，烧烤一百八", { amount: "180", among: ["s", "w", "m"], note: "烧烤" }],
  ["没有 Jason，奶茶 22", { amount: "22", among: ["s", "w", "m"], note: "奶茶" }],
  ["Jason没去 昨天唱歌 120 我先垫的", { amount: "120", payer: "s", daysAgo: 1, among: ["s", "w", "m"], note: "唱歌" }],
  ["包车 300 everyone but Jason", { amount: "300", among: ["s", "w", "m"], note: "包车" }],
  ["Hotpot 99 小王没吃", { amount: "99", among: ["s", "m", "j"], note: "Hotpot" }],
  ["Uber $48 split evenly except 阿美", { amount: "48", among: ["s", "w", "j"], note: "Uber" }],
  ["除了 Jason 和阿美 brunch 52", { amount: "52", among: ["s", "w"], note: "brunch" }],
  ["阿美 paid 60 for dinner without Jason", { amount: "60", payer: "m", among: ["s", "w", "m"], note: "dinner" }],
  ["宵夜45 Jason didn't eat", { amount: "45", among: ["s", "w", "m"], note: "宵夜" }],

  // A pair or the whole group
  ["我和 Jason 分，咖啡 16", { amount: "16", among: ["s", "j"], note: "咖啡" }],
  ["地铁 18 me and Jason", { amount: "18", among: ["s", "j"], note: "地铁" }],
  ["小王跟Jason两个人分 24 奶茶", { amount: "24", among: ["w", "j"], note: "奶茶" }],
  ["Taxi 35 我和阿美分", { amount: "35", among: ["s", "m"], note: "Taxi" }],
  ["Jason 和阿美 AA 76 下午茶", { amount: "76", among: ["m", "j"], note: "下午茶" }],
  ["午饭 80 AA", { amount: "80", among: all, note: "午饭" }],
  ["包厢 200 split evenly", { amount: "200", among: all, note: "包厢" }],
  ["Gas 三十刀 大家平分", { amount: "30", among: all, note: "Gas" }],
  ["Pizza 28 小王付的 一起分", { amount: "28", payer: "w", among: all, note: "Pizza" }],
  ["Jason paid 68 火锅 均摊", { amount: "68", payer: "j", among: all, note: "火锅" }],

  // Amount per person in either language
  ["BBQ 人均 45", { amount: "180", among: all, note: "BBQ" }],
  ["唱歌 每人 US$20", { amount: "80", currency: "USD", among: all, note: "唱歌" }],
  ["Sushi 一人三十 Jason 付的", { amount: "120", payer: "j", among: all, note: "Sushi" }],
  ["缆车 $19.95 each 小王买单", { amount: "79.8", payer: "w", among: all, note: "缆车" }],
  ["除了 Jason 每人 12.34 加币 早饭", { amount: "37.02", currency: "CAD", among: ["s", "w", "m"], note: "早饭" }],
  ["Lunch 我和阿美每人十五块", { amount: "30", among: ["s", "m"], note: "Lunch" }],
  ["Jason 和我一人 20 CAD 停车", { amount: "40", currency: "CAD", among: ["s", "j"], note: "停车" }],
  ["滑冰三个人 $12 per person", { amount: "36", note: "滑冰" }],
  ["小王和阿美 split lunch $11.50 each", { amount: "23", among: ["w", "m"], note: "lunch" }],
  ["滑雪票 Jason 不算 人均一百五", { amount: "450", among: ["s", "w", "m"], note: "滑雪票" }],

  // Payment and currency
  ["咖啡 US$20 paid by 阿美", { amount: "20", currency: "USD", payer: "m", note: "咖啡" }],
  ["€15 纪念品 Jason paid", { amount: "15", currency: "EUR", payer: "j", note: "纪念品" }],
  ["Jason’s treat 糖水 港币 88", { amount: "88", currency: "HKD", payer: "j", note: "糖水" }],
  ["Shibuya 打车日元3000", { amount: "3000", currency: "JPY", note: "Shibuya 打车" }],
  ["Airbnb 300 人民币我付的", { amount: "300", currency: "CNY", payer: "s", note: "Airbnb" }],
  ["租车 120 CAD Steve paid", { amount: "120", currency: "CAD", payer: "s", note: "租车" }],
  ["Jason掏的钱 早饭 15刀", { amount: "15", payer: "j", note: "早饭" }],
  ["KTV 388 港币 阿美刷的卡", { amount: "388", currency: "HKD", payer: "m", note: "KTV" }],
  ["小王 covered lunch $36.80", { amount: "36.80", payer: "w", note: "lunch" }],
  ["我请客 brunch 55 加币", { amount: "55", currency: "CAD", payer: "s", among: ["s"], note: "brunch" }],

  // Dates, often right next to the amount or a name
  ["last night 小王买单 86 烤串", { amount: "86", payer: "w", daysAgo: 1, note: "烤串" }],
  ["yesterday 打车 26.50 on me", { amount: "26.50", payer: "s", daysAgo: 1, note: "打车" }],
  ["on Friday 晚饭 120，大家 AA", { amount: "120", daysAgo: 5, among: all, note: "晚饭" }],
  ["大前天 Uber 39 Jason垫的", { amount: "39", daysAgo: 3, payer: "j", note: "Uber" }],
  ["上周五Jason买单 甜品六十", { amount: "60", daysAgo: 5, payer: "j", note: "甜品" }],
  ["周六晚上 dinner 145.50", { amount: "145.50", daysAgo: 4, note: "dinner" }],
  ["周末市集 25 on Sunday 阿美付的", { amount: "25", daysAgo: 3, payer: "m", note: "周末市集" }],
  ["昨晚 ramen $18 split with 阿美", { amount: "18", daysAgo: 1, among: ["s", "m"], note: "ramen" }],
  ["前天 lunch 42 我和Jason平分", { amount: "42", daysAgo: 2, among: ["s", "j"], note: "lunch" }],
  ["昨天下午 coffee 八块五", { amount: "8.5", daysAgo: 1, note: "coffee" }],

  // Dictated and unpunctuated
  ["嗯 Jason 付的 电影票 48", { amount: "48", payer: "j", note: "电影票" }],
  ["Uber逗号二十三块五逗号小王买单", { amount: "23.5", payer: "w", note: "Uber" }],
  ["那个那个 sushi 55 我付", { amount: "55", payer: "s", note: "sushi" }],
  ["Jason Jason 买单 180 元 团餐", { amount: "180", payer: "j", note: "团餐" }],
  ["昨天晚饭小王付的88大家AA", { amount: "88", daysAgo: 1, payer: "w", among: all, note: "晚饭" }],
  ["嗯 ramen 1200 yen 阿美付了", { amount: "1200", currency: "JPY", payer: "m", note: "ramen" }],
  ["我付的停车费CA$12", { amount: "12", currency: "CAD", payer: "s", note: "停车费" }],
  ["那个 brunch 逗号 56 split evenly", { amount: "56", among: all, note: "brunch" }],
  ["嗯 um 那个", {}],
  ["uh 逗号 嗯", {}],
];

export const english: Example[] = [
  // Per person
  ["Bowling $12 each", { amount: "48", among: all, note: "Bowling" }],
  ["Museum 8.50 per person", { amount: "34", among: all, note: "Museum" }],
  ["Ferry $4.25 a head", { amount: "17", among: all, note: "Ferry" }],
  ["Jason paid for brunch, $15 per head", { amount: "60", payer: "j", among: all, note: "brunch" }],
  ["Lift passes CAD 79 each", { amount: "316", currency: "CAD", among: all, note: "Lift passes" }],
  ["Train tickets for me and Jason, $13.75 each", { amount: "27.5", among: ["s", "j"], note: "Train tickets" }],
  ["Lunch yesterday, 9.99 each", { amount: "39.96", daysAgo: 1, among: all, note: "Lunch" }],
  ["Everyone but Jason, pizza $6 each", { amount: "18", among: ["s", "w", "m"], note: "pizza" }],
  ["I paid for the tour, €25 per person", { amount: "100", currency: "EUR", payer: "s", among: all, note: "the tour" }],
  ["Ramen 1200 yen each", { amount: "4800", currency: "JPY", among: all, note: "Ramen" }],

  // Dates and currencies
  ["Last night, US$20 for drinks", { amount: "20", currency: "USD", daysAgo: 1, note: "drinks" }],
  ["On Friday €15 for the gallery", { amount: "15", currency: "EUR", daysAgo: 5, note: "the gallery" }],
  ["Taxi HK$88 yesterday", { amount: "88", currency: "HKD", daysAgo: 1, note: "Taxi" }],
  ["Saturday night karaoke 3000 yen", { amount: "3000", currency: "JPY", daysAgo: 4, note: "karaoke" }],
  ["Last Wednesday, parking C$14.25", { amount: "14.25", currency: "CAD", daysAgo: 7, note: "parking" }],
  ["Monday coffee £3.80", { amount: "3.80", currency: "GBP", daysAgo: 2, note: "coffee" }],
  ["The day before yesterday, groceries 300 yuan", { amount: "300", currency: "CNY", daysAgo: 2, note: "groceries" }],
  ["Breakfast this morning 12 Canadian dollars", { amount: "12", currency: "CAD", daysAgo: 0, note: "Breakfast" }],
  ["Sunday cab 18.50 USD", { amount: "18.50", currency: "USD", daysAgo: 3, note: "cab" }],
  ["A$65 for dinner on Thursday", { amount: "65", currency: "AUD", daysAgo: 6, note: "dinner" }],

  // Subgroups and exclusions
  ["Groceries $64, everyone but Jason", { amount: "64", among: ["s", "w", "m"], note: "Groceries" }],
  ["All but me, escape room 90", { amount: "90", among: ["w", "m", "j"], note: "escape room" }],
  ["Tolls 12 split between Jason and me", { amount: "12", among: ["s", "j"], note: "Tolls" }],
  ["Jason and I split lunch 35", { amount: "35", among: ["s", "j"], note: "lunch" }],
  ["Movie tickets $42 for me and Jason", { amount: "42", among: ["s", "j"], note: "Movie tickets" }],
  ["Bus passes 18, just me and Jason", { amount: "18", among: ["s", "j"], note: "Bus passes" }],
  ["Ski rental 120, Jason wasn't there", { amount: "120", among: ["s", "w", "m"], note: "Ski rental" }],
  ["I paid 72 for sushi, everyone except Jason", { amount: "72", payer: "s", among: ["s", "w", "m"], note: "sushi" }],
  ["Split with Jason, laundry $7", { amount: "7", among: ["s", "j"], note: "laundry" }],
  ["Cab 28, split evenly except me", { amount: "28", among: ["w", "m", "j"], note: "Cab" }],

  // Payers
  ["Jason's treat, dim sum $82", { amount: "82", payer: "j", note: "dim sum" }],
  ["Jason paid for gas 71.20", { amount: "71.20", payer: "j", note: "gas" }],
  ["Bike rentals 55 paid by Steve", { amount: "55", payer: "s", note: "Bike rentals" }],
  ["I covered the Airbnb $640", { amount: "640", payer: "s", note: "the Airbnb" }],
  ["Parking meter 3.25 on me", { amount: "3.25", payer: "s", note: "Parking meter" }],
  ["Ice cream $17, Jason got it", { amount: "17", payer: "j", note: "Ice cream" }],
  ["Steve already paid 46 for groceries", { amount: "46", payer: "s", note: "groceries" }],
  ["Dessert 21, my treat", { amount: "21", payer: "s", note: "Dessert" }],
  ["Brunch $68 on Jason", { amount: "68", payer: "j", note: "Brunch" }],
  ["Paid by me, car wash 16", { amount: "16", payer: "s", note: "car wash" }],

  // Dictation and overlapping clues
  ["Um last night Jason paid 40 for pizza", { amount: "40", payer: "j", daysAgo: 1, note: "pizza" }],
  ["Coffee coffee $11.50 split evenly", { amount: "11.50", among: all, note: "Coffee" }],
  ["Uh groceries 54 bucks I paid", { amount: "54", payer: "s", note: "groceries" }],
  ["Dinner comma 96 comma split evenly", { amount: "96", among: all, note: "Dinner" }],
  ["Jason Jason paid $22 for parking", { amount: "22", payer: "j", note: "parking" }],
  ["Yesterday yesterday cab 18 on me", { amount: "18", payer: "s", daysAgo: 1, note: "cab" }],
  ["Lunch 42 um paid by Jason", { amount: "42", payer: "j", note: "Lunch" }],
  ["Last Friday Steve paid US$32 for snacks split evenly", { amount: "32", currency: "USD", payer: "s", daysAgo: 5, among: all, note: "snacks" }],
  ["I paid for dinner yesterday 86 everyone but Jason", { amount: "86", payer: "s", daysAgo: 1, among: ["s", "w", "m"], note: "dinner" }],
  ["Jason paid for the taxi 24 split between me and Jason", { amount: "24", payer: "j", among: ["s", "j"], note: "the taxi" }],

  // Note and number boundaries
  ["Dinner at 8:30 $45", { amount: "45", note: "Dinner at 8:30" }],
  ["Hotel 2 nights 340", { amount: "340", note: "Hotel 2 nights" }],
  ["Sun Palace lunch 63", { amount: "63", note: "Sun Palace lunch" }],
  ["Coffee on Main $6.25", { amount: "6.25", note: "Coffee on Main" }],
  ["Route 99 toll $4", { amount: "4", note: "Route 99 toll" }],

  // Empty dictation
  ["Um", {}],
  ["uh, um...", {}],
  ["comma", {}],
  ["...?!", {}],
  ["   ", {}],
];
