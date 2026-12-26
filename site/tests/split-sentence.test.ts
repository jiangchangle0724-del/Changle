/**
 * 一句话记账 (src/split/sentence.ts): an expense read out of one sentence, Chinese or English or
 * both. Run with `npx tsx tests/split-sentence.test.ts`.
 */
import { LINES_MAX, readLines, readSentence, type Said } from "../src/split/sentence";
import { isKnown } from "../src/split/currencies";
import { SENTENCE_SAYS } from "../src/split/words";
import { rng } from "./split/ledgers";
import { chinese, mixed, english } from "./split/sentences";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
/** The same parts, whatever order they were written in. */
const sorted = (s: Said) => JSON.stringify(Object.fromEntries(Object.entries(s).sort(([a], [b]) => a.localeCompare(b))));

const people = [
  { id: "s", name: "Steve" },
  { id: "w", name: "小王" },
  { id: "m", name: "阿美" },
  { id: "j", name: "Jason" },
];
/** Read with the four above, Steve typing, on a Wednesday. */
const reads = (text: string, want: Said, who = people, me: string | null = "s", weekday = 3) => {
  const got = readSentence(text, who, me ?? undefined, weekday);
  ok(sorted(got) === sorted(want), `${JSON.stringify(text)} → ${JSON.stringify(got)}${sorted(got) === sorted(want) ? "" : `, wanted ${JSON.stringify(want)}`}`);
};
const all = ["s", "w", "m", "j"];

// ---------- 1. the cases the plan was written with ----------
reads("晚饭 186 小王付的 大家平分", { amount: "186", payer: "w", among: all, note: "晚饭" });
reads("昨天打车 23.5 我付的 我和阿美平分", { amount: "23.5", payer: "s", among: ["s", "m"], daysAgo: 1, note: "打车" });
reads("Uber $23.50 Steve paid, split with 小王", { amount: "23.50", payer: "s", among: ["s", "w"], note: "Uber" });
reads("酒店 420 美元 小王垫的 除了Jason", { amount: "420", currency: "USD", payer: "w", among: ["s", "w", "m"], note: "酒店" });
reads("火锅一百八十六块 阿美请客", { amount: "186", payer: "m", note: "火锅" });
reads("咖啡 5块5", { amount: "5.5", note: "咖啡" });
reads("超市 45+23.5 我付", { amount: "45+23.5", payer: "s", note: "超市" });
reads("4个人吃饭 两百五 小王付了", { amount: "250", payer: "w", note: "4个人吃饭" });
reads("Dinner at Miku 186 yesterday, Jason paid, split between Steve, 小王 and Jason", { amount: "186", payer: "j", among: ["s", "w", "j"], daysAgo: 1, note: "Dinner at Miku" });
reads("门票 ¥300 上周五", { amount: "300", daysAgo: 5, note: "门票" });
reads("lunch 12.99 USD on me", { amount: "12.99", currency: "USD", payer: "s", note: "lunch" });
reads("我们吃饭 300", { amount: "300", note: "我们吃饭" });
reads("Alice 20", { amount: "20", note: "Alice" });
reads("3晚 酒店 1,200", { amount: "1200", note: "3晚 酒店" });
reads("停车 8块 小王和阿美AA", { amount: "8", among: ["w", "m"], note: "停车" });
reads("早饭 30 Jason没吃", { amount: "30", among: ["s", "w", "m"], note: "早饭" });
reads("两千日元 拉面 我付的", { amount: "2000", currency: "JPY", payer: "s", note: "拉面" });
reads("", {});
reads("Thanks", { note: "Thanks" });
const alBo = [{ id: "a", name: "Al" }, { id: "b", name: "Bo" }];
reads("all of us 50 Al paid", { amount: "50", payer: "a", among: ["a", "b"] }, alBo, "b");
reads("Alice paid 20", { amount: "20", note: "Alice paid" }, alBo, "b");
reads("I paid 9", { amount: "9", payer: "b" }, alBo, "b");
reads("Hal paid 20", { amount: "20", note: "Hal paid" }, alBo, "b");
reads("我付的 30", { amount: "30" }, people, null);

// ---------- 1a. one owes another, from something else (2026-12-25): between the two, and no expense ----------
{
  const owed = (from: string, to: string, more: Said = {}): Said => ({ payer: to, among: [from], owed: true, ...more });
  reads("我之前欠小王 20", owed("s", "w", { amount: "20" }));
  reads("之前欠小王 20", owed("s", "w", { amount: "20" }));
  reads("我之前在别的事情上欠了小王20刀", owed("s", "w", { amount: "20" }));
  reads("欠小王20，上次打车", owed("s", "w", { amount: "20", note: "上次打车" }));
  reads("上次打车我欠小王 20 块", owed("s", "w", { amount: "20", note: "上次打车" }));
  reads("小王还欠我 15.5", owed("w", "s", { amount: "15.5" }));
  reads("小王上次欠我二十", owed("w", "s", { amount: "20" }));
  reads("小王欠我的 20", owed("w", "s", { amount: "20" }));
  reads("小王欠 20", owed("w", "s", { amount: "20" }));
  reads("昨天奶茶 小王欠我 8", owed("w", "s", { amount: "8", daysAgo: 1, note: "奶茶" }));
  reads("小王欠阿美 30", owed("w", "m", { amount: "30" }));
  reads("I owe 小王 20 for the cab", owed("s", "w", { amount: "20", note: "cab" }));
  reads("小王 still owes me $20", owed("w", "s", { amount: "20" }));
  reads("Jason owes 阿美 20 USD", owed("j", "m", { amount: "20", currency: "USD" }));
  reads("抵消小王 20", owed("s", "w", { amount: "20" }));
  reads("小王抵掉 20 上次打车", owed("s", "w", { amount: "20", note: "上次打车" }));
  reads("抵掉欠小王的 20", owed("s", "w", { amount: "20" }));
  reads("我欠小王", owed("s", "w"));
  // not that: nobody named, not owed, the one who types unknown, or a word that only looks like it
  reads("欠 20", { amount: "20", note: "欠" });
  reads("我欠 20", { amount: "20", note: "我欠" });
  reads("不欠小王 20", { amount: "20", note: "不欠小王" });
  reads("我欠小王 20", { amount: "20", note: "我欠小王" }, people, null);
  reads("小王欠阿美 30", owed("w", "m", { amount: "30" }), people, null);
  reads("Bowen 20 小王付的", { amount: "20", payer: "w", note: "Bowen" });
  reads("我之前在别的事情上欠了小王20刀，那我可以在这边抵消", owed("s", "w", { amount: "20" }));
  // two sums, or several of them: a sentence by itself (on 记一笔) doesn't make them one debt
  ok(!readSentence("火鸡 180 我买的，之前欠小王 20", people, "s", 3).owed && !readSentence("小王和阿美都欠我 20", people, "s", 3).owed, "a sum of another thing in it, or several who owe: no debt of the two of them");
  // several at once: each debt is a line of its own, whatever else is said beside it
  const cut = (text: string, want: Said[]) => {
    const got = readLines(text, people, "s", 3, "2026-12-25").each.map((e) => sorted(e.said));
    ok(got.join() === want.map(sorted).join(), `${JSON.stringify(text)} → ${got.join(" | ")}`);
  };
  const turkey = { amount: "180", payer: "s", note: "火鸡" };
  cut("火鸡 180 我买的，之前欠小王 20", [turkey, owed("s", "w", { amount: "20" })]);
  cut("之前欠小王 20，火鸡 180 我买的", [owed("s", "w", { amount: "20" }), turkey]);
  cut("火鸡 180 我买的 我还欠阿美 12 上次打车", [turkey, owed("s", "m", { amount: "12", note: "上次打车" })]);
  cut("小王欠我 20\n阿美欠我 15", [owed("w", "s", { amount: "20" }), owed("m", "s", { amount: "15" })]);
  cut("我欠小王 20，欠阿美 30", [owed("s", "w", { amount: "20" }), owed("s", "m", { amount: "30" })]);
  cut("我欠小王 20，阿美 30", [owed("s", "w", { amount: "20" }), owed("s", "m", { amount: "30" })]);
  cut("小王欠我 20，阿美 15，Jason 8.5", [owed("w", "s", { amount: "20" }), owed("m", "s", { amount: "15" }), owed("j", "s", { amount: "8.5" })]);
  cut("小王和阿美都欠我 20 上次打车", [owed("w", "s", { amount: "20", note: "上次打车" }), owed("m", "s", { amount: "20", note: "上次打车" })]);
  cut("我欠小王和阿美各 20", [owed("s", "w", { amount: "20" }), owed("s", "m", { amount: "20" })]);
  cut("I owe 小王 20, and Jason owes me 15", [owed("s", "w", { amount: "20" }), owed("j", "s", { amount: "15" })]);
  cut("小王欠我20，上次打车的钱", [owed("w", "s", { amount: "20", note: "上次打车的钱" })]);
}

// ---------- 2. the amount ----------
reads("Pizza 18", { amount: "18", note: "Pizza" });
reads("咖啡 .99", { amount: "0.99", note: "咖啡" });
reads("tickets 1,234.56", { amount: "1234.56", note: "tickets" });
reads("房租 007", { amount: "7", note: "房租" });
reads("gas 23.456", { amount: "23.45", note: "gas" });
reads("水 0", { note: "水" });
reads("十二块 奶茶", { amount: "12", note: "奶茶" });
reads("二十 停车", { amount: "20", note: "停车" });
reads("一百零五 晚饭", { amount: "105", note: "晚饭" });
reads("一千二 机票", { amount: "1200", note: "机票" });
reads("三万五 学费", { amount: "35000", note: "学费" });
reads("3千 手机", { amount: "3000", note: "手机" });
reads("1万2 车", { amount: "12000", note: "车" });
reads("3块2毛5 糖", { amount: "3.25", note: "糖" });
reads("5毛 塑料袋", { amount: "0.5", note: "塑料袋" });
reads("23块5毛 午饭", { amount: "23.5", note: "午饭" });
reads("五块钱 停车", { amount: "5", note: "停车" });
reads("snacks 20 bucks", { amount: "20", note: "snacks" });
reads("45 加 23 外卖", { amount: "45+23", note: "外卖" });
reads("10+20+30 groceries", { amount: "10+20+30", note: "groceries" });
reads("3个人 平分 60", { amount: "60", among: all, note: "3个人" });
reads("split 3 ways 90", { amount: "90", note: "split 3 ways" });
reads("7:30 dinner 88", { amount: "88", note: "7:30 dinner" });
reads("12/25 礼物 200", { amount: "200", note: "12/25 礼物" });
reads("12月25号 礼物 200", { amount: "200", note: "12月25号 礼物" });
reads("一起吃饭 186", { amount: "186", note: "一起吃饭" });
reads("三明治 12", { amount: "12", note: "三明治" });
reads("百货 50", { amount: "50", note: "百货" });
reads("七喜 5块", { amount: "5", note: "七喜" });
reads("2 coffees $9", { amount: "9", note: "2 coffees" });
reads("10% tip 15", { amount: "15", note: "10% tip" });
reads("咖啡5块5 3个人", { amount: "5.5", note: "咖啡 3个人" });

// ---------- 3. the currency ----------
reads("酒店 420美金", { amount: "420", currency: "USD", note: "酒店" });
reads("US$15 taxi", { amount: "15", currency: "USD", note: "taxi" });
reads("C$15 taxi", { amount: "15", currency: "CAD", note: "taxi" });
reads("HK$88 点心", { amount: "88", currency: "HKD", note: "点心" });
reads("€12 museum", { amount: "12", currency: "EUR", note: "museum" });
reads("£7 tea", { amount: "7", currency: "GBP", note: "tea" });
reads("₩12000 烤肉", { amount: "12000", currency: "KRW", note: "烤肉" });
reads("NT$300 夜市", { amount: "300", currency: "TWD", note: "夜市" });
reads("S$20 hawker", { amount: "20", currency: "SGD", note: "hawker" });
reads("A$30 brunch", { amount: "30", currency: "AUD", note: "brunch" });
reads("JP¥1500 ramen", { amount: "1500", currency: "JPY", note: "ramen" });
reads("usd 40 dinner", { amount: "40", currency: "USD", note: "dinner" });
// the money of the places people go; a word that is only a code as well is left a word
reads("按摩 600 泰铢 小王付的", { amount: "600", currency: "THB", payer: "w", note: "按摩" });
reads("tacos 250 mexican pesos", { amount: "250", currency: "MXN", note: "tacos" });
reads("河粉 八万越南盾", { amount: "80000", currency: "VND", note: "河粉" });
reads("MX$120 taxi", { amount: "120", currency: "MXN", note: "taxi" });
reads("雪山火车 85 瑞士法郎", { amount: "85", currency: "CHF", note: "雪山火车" });
reads("try the pen 12", { amount: "12", note: "try the pen" });
reads("mop 15", { amount: "15", note: "mop" });
reads("300 人民币 话费", { amount: "300", currency: "CNY", note: "话费" });
reads("人民币300 话费", { amount: "300", currency: "CNY", note: "话费" });
reads("2000 yen sushi", { amount: "2000", currency: "JPY", note: "sushi" });
reads("80 港币 奶茶", { amount: "80", currency: "HKD", note: "奶茶" });
reads("50 加元 礼物", { amount: "50", currency: "CAD", note: "礼物" });
reads("¥300 晚饭", { amount: "300", note: "晚饭" });
reads("$300 晚饭", { amount: "300", note: "晚饭" });
reads("300元 晚饭", { amount: "300", note: "晚饭" });
reads("20 dollars lunch", { amount: "20", note: "lunch" });
reads("100 USD 换成 欧元", { amount: "100", note: "换成" });

// ---------- 4. who paid ----------
reads("小王先垫的 机票 900", { amount: "900", payer: "w", note: "机票" });
reads("阿美已经付了 50 门票", { amount: "50", payer: "m", note: "门票" });
reads("Jason买单 120", { amount: "120", payer: "j" });
reads("小王请客 烧烤 300", { amount: "300", payer: "w", note: "烧烤" });
reads("我刷的卡 80", { amount: "80", payer: "s" });
reads("阿美出的 60 水果", { amount: "60", payer: "m", note: "水果" });
reads("小王出差 酒店 300", { amount: "300", note: "小王出差 酒店" });
reads("晚饭 186 小王请", { amount: "186", payer: "w", note: "晚饭" });
reads("小王请，晚饭 186", { amount: "186", payer: "w", note: "晚饭" });
reads("小王请假 40", { amount: "40", note: "小王请假" });
reads("paid by Jason 45 cab", { amount: "45", payer: "j", note: "cab" });
reads("Jason got it 30 drinks", { amount: "30", payer: "j", note: "drinks" });
reads("drinks 30, on Jason", { amount: "30", payer: "j", note: "drinks" });
reads("Uber on Main 20", { amount: "20", note: "Uber on Main" });
reads("dinner 50 my treat", { amount: "50", payer: "s", note: "dinner" });
reads("dinner 50 Jason's treat", { amount: "50", payer: "j", note: "dinner" });
reads("i paid 12 lunch", { amount: "12", payer: "s", note: "lunch" });
reads("steve paid 9", { amount: "9", payer: "s" });
reads("小王付的 阿美付的 40", { amount: "40", payer: "w", note: "阿美付" });
reads("186的晚饭", { amount: "186", note: "晚饭" });
reads("4 个人 186", { amount: "186", note: "4 个人" });
reads("3 天 酒店 600", { amount: "600", note: "3 天 酒店" });
reads("小费 20 晚饭 186", { amount: "186", note: "小费 20 晚饭" });
reads("Flight AC855 600", { amount: "600", note: "Flight AC855" });
reads("3pm lunch 20", { amount: "20", note: "3pm lunch" });
reads("usd20 lunch", { amount: "20", currency: "USD", note: "lunch" });
reads("5k run 40", { amount: "40", note: "5k run" });
reads("186 晚饭", { amount: "186", note: "晚饭" });
reads("自我介绍 0", { note: "自我介绍" });
reads("除了我们 300", { amount: "300", note: "除了我们" });

// ---------- 5. who it is for ----------
reads("所有人 200", { amount: "200", among: all });
reads("everyone 200 lunch", { amount: "200", among: all, note: "lunch" });
reads("AA制 300 唱歌", { amount: "300", among: all, note: "唱歌" });
reads("平分 60", { amount: "60", among: all });
reads("小王跟阿美AA 40", { amount: "40", among: ["w", "m"] });
reads("我和阿美一起 30 电影", { amount: "30", among: ["s", "m"], note: "电影" });
reads("阿美和我一起 30 电影", { amount: "30", among: ["s", "m"], note: "电影" });
reads("小王、阿美还有Jason平分 90", { amount: "90", among: ["w", "m", "j"] });
reads("Steve, 小王 and Jason split 66", { amount: "66", among: ["s", "w", "j"] });
reads("split between me and 阿美 40", { amount: "40", among: ["s", "m"] });
reads("for 小王 and 阿美 20 gift", { amount: "20", among: ["w", "m"], note: "gift" });
reads("share with Jason 18", { amount: "18", among: ["s", "j"] });
reads("除了小王 和阿美 100", { amount: "100", among: ["s", "j"] });
reads("不算阿美 80 酒", { amount: "80", among: ["s", "w", "j"], note: "酒" });
reads("everyone but Jason 50", { amount: "50", among: ["s", "w", "m"] });
reads("except 小王 50", { amount: "50", among: ["s", "m", "j"] });
reads("小王 didn't eat 50", { amount: "50", among: ["s", "m", "j"] });
reads("大家平分 除了Jason 120", { amount: "120", among: ["s", "w", "m"] });
reads("小王 阿美 300", { amount: "300", note: "小王 阿美" });
reads("小王的晚饭 50", { amount: "50", note: "小王的晚饭" });
reads("all good 5", { amount: "5", note: "all good" });

// ---------- 6. the day ----------
reads("今天 午饭 25", { amount: "25", daysAgo: 0, note: "午饭" });
reads("今晚 唱歌 300", { amount: "300", daysAgo: 0, note: "唱歌" });
reads("前天 停车 10", { amount: "10", daysAgo: 2, note: "停车" });
reads("the day before yesterday taxi 18", { amount: "18", daysAgo: 2, note: "taxi" });
reads("last night drinks 60", { amount: "60", daysAgo: 1, note: "drinks" });
reads("周一 早饭 20", { amount: "20", daysAgo: 2, note: "早饭" });
reads("星期三 早饭 20", { amount: "20", daysAgo: 0, note: "早饭" });
reads("上星期三 早饭 20", { amount: "20", daysAgo: 7, note: "早饭" });
reads("礼拜天 早饭 20", { amount: "20", daysAgo: 3, note: "早饭" });
reads("Friday movie 30", { amount: "30", daysAgo: 5, note: "movie" });
reads("last Monday movie 30", { amount: "30", daysAgo: 2, note: "movie" });
reads("Sun Sui Wah 88", { amount: "88", note: "Sun Sui Wah" });
reads("早上 周五 咖啡 5", { amount: "5", daysAgo: 5, note: "早上 咖啡" });
reads("周五 咖啡 5", { amount: "5", daysAgo: 0, note: "咖啡" }, people, "s", 5);

// ---------- 7. the note ----------
reads("一共 88.8 阿美付的", { amount: "88.8", payer: "m" });
reads("晚饭花了186", { amount: "186", note: "晚饭" });
reads("fish and chips 20", { amount: "20", note: "fish and chips" });
reads("for lunch 12", { amount: "12", note: "lunch" });
reads("晚饭。186，小王付的！", { amount: "186", payer: "w", note: "晚饭" });
reads("Dinner. 186", { amount: "186", note: "Dinner" });
reads("１８６ 晚饭", { amount: "186", note: "晚饭" });

// ---------- 8. names ----------
const look = [{ id: "a", name: "王" }, { id: "b", name: "小王" }, { id: "c", name: "Mary Jane" }, { id: "d", name: "我" }];
reads("小王付的 10", { amount: "10", payer: "b" }, look, "a");
reads("王付的 10", { amount: "10", payer: "a" }, look, "b");
reads("Mary Jane paid 10", { amount: "10", payer: "c" }, look, "a");
reads("mary  jane paid 10", { amount: "10", payer: "c" }, look, "a");
reads("我付的 10", { amount: "10", payer: "d" }, look, "a");
reads("Bo(s) 10", { amount: "10", note: "Bo(s)" }, [{ id: "x", name: "Bo(s" }], "x");

// ---------- 9. anything at all ----------
{
  const r = rng(42);
  const words = [
    ...people.map((p) => p.name),
    ...Object.values(SENTENCE_SAYS).flatMap((v) => (Array.isArray(v) ? v.flat(2).flatMap((x) => (typeof x === "string" ? [x] : typeof x === "object" && x ? (x as { says?: string[] }).says ?? [] : [])) : typeof v === "string" ? [...v] : typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => [k, ...(Array.isArray(x) ? x : [])]) : [])),
    ..."0123456789.,+$¥€£ ,，。、!?:/%-()".split(""),
    "晚饭", "Uber", "lunch", "的", "了", "我们", "and", "with",
  ];
  const amountShape = /^(0|[1-9]\d*)(\.\d{1,2})?(\+(0|[1-9]\d*)(\.\d{1,2})?)*$/;
  let bad = "";
  let ms = 0;
  for (let n = 0; n < 2000 && !bad; n++) {
    const text = Array.from({ length: Math.floor(r() * 16) }, () => words[Math.floor(r() * words.length)]).join(r() < 0.5 ? " " : "");
    const t0 = performance.now();
    let s: Said;
    try {
      s = readSentence(text, people, r() < 0.8 ? "s" : undefined, Math.floor(r() * 7));
    } catch (e) {
      bad = `${JSON.stringify(text)} threw ${e}`;
      break;
    }
    ms += performance.now() - t0;
    if (s.amount !== undefined && (!amountShape.test(s.amount) || !/[1-9]/.test(s.amount))) bad = `${JSON.stringify(text)}: amount ${s.amount}`;
    else if (s.payer !== undefined && !all.includes(s.payer)) bad = `${JSON.stringify(text)}: payer ${s.payer}`;
    else if (s.among !== undefined && (!s.among.length || new Set(s.among).size !== s.among.length || s.among.some((id) => !all.includes(id)) || s.among.join() !== all.filter((id) => s.among!.includes(id)).join())) bad = `${JSON.stringify(text)}: among ${s.among}`;
    else if (s.currency !== undefined && !isKnown(s.currency)) bad = `${JSON.stringify(text)}: currency ${s.currency}`;
    else if (s.daysAgo !== undefined && !(Number.isInteger(s.daysAgo) && s.daysAgo >= 0 && s.daysAgo <= 7)) bad = `${JSON.stringify(text)}: daysAgo ${s.daysAgo}`;
    else if (s.note !== undefined && (s.note !== s.note.trim() || !s.note)) bad = `${JSON.stringify(text)}: note ${JSON.stringify(s.note)}`;
  }
  ok(!bad, `2,000 random sentences: never throws, and every part is one it can be${bad ? ` (${bad})` : ""}`);
  ok(ms / 2000 < 1, `each read in ${(ms / 2000).toFixed(3)} ms on average (under 1)`);
  const long = "晚饭 186 小王付的 大家平分 ".repeat(200);
  const t0 = performance.now();
  readSentence(long, people, "s", 3);
  ok(performance.now() - t0 < 20, `a paste of ${long.length} characters is read in ${(performance.now() - t0).toFixed(1)} ms (only its first 400)`);
  ok(sorted(readSentence(null as unknown as string, people, "s", 3)) === "{}", "nothing at all: nothing");
}

// ---------- 10. Boundaries beyond the fixed roster and corpus ----------
reads("就我俩 电影 40", { amount: "40", among: ["a", "b"], note: "电影" }, alBo, "a");
reads("小王小李两个人分 36", { amount: "36", among: ["w", "l"] }, [...people, { id: "l", name: "小李" }]);
reads("我请客 15", { amount: "15", payer: "b", among: ["b"] }, alBo, "b");
reads("我请客 15", { amount: "15" }, people, null);
reads("小王和阿美20块一人", { amount: "40", among: ["w", "m"] });
reads("Jason paid for me and 阿美 $12.25 each", { amount: "24.5", payer: "j", among: ["s", "m"] });
reads("周六三个人每人50", { amount: "150", daysAgo: 4 });
reads("十一人每人三十", { amount: "330" });
reads("咖啡一点五元", { amount: "1.5", note: "咖啡" });
reads("水一块五分", { amount: "1.05", note: "水" });
reads("一万一千块", { amount: "11000" });
reads("周五晚饭小王买单AA80", { daysAgo: 5, amount: "80", payer: "w", among: all, note: "晚饭" });
reads("0.29 each", { amount: "1.16", among: all });
reads("每人 15.5 日元", { currency: "JPY", among: all });
reads("每人 25000000.00 加币", { currency: "CAD", among: all });
reads("每人 24999999.99 加币", { amount: "99999999.96", currency: "CAD", among: all });
reads("合计 40 每人10", { amount: "40", among: all });
reads("一人三十，共九十", { among: all });
reads("我和阿美每人11.75 3人", {});
for (const text of ["我和小李每人50", "lunch $20 each for me and Alice", "Dinner $12 each everyone but Alice"]) {
  const got = readSentence(text, people, "s", 3);
  ok(!got.amount && !got.among, `${text}: no guessed group or total when a name is missing`);
}

// ---------- 11. Spoken and typed expenses, including things that say nothing ----------
{
  const cases = [...chinese, ...mixed, ...english];
  ok(cases.length >= 240 && new Set(cases.map(([t]) => t)).size === cases.length &&
    chinese.length === 2 * mixed.length && mixed.length === english.length,
    `${cases.length} distinct sentences (${chinese.length} Chinese, ${mixed.length} mixed, ${english.length} English)`);

  let exact = 0, wrong = 0, missing = 0;
  for (const [text, want] of cases) {
    const got = readSentence(text, people, "s", 3);
    if (sorted(got) === sorted(want)) {
      exact++;
      continue;
    }
    // Count unexpected fields too, including guesses on an empty example.
    for (const key of Object.keys({ ...want, ...got }) as (keyof Said)[]) {
      if (got[key] === undefined) missing++;
      else if (JSON.stringify(got[key]) !== JSON.stringify(want[key])) wrong++;
    }
    console.log(`miss ${JSON.stringify(text)} → ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
  }
  const score = 1 - (wrong + missing / 2) / cases.length;
  ok(exact >= 0.95 * cases.length && score >= 0.95,
    `${exact}/${cases.length} exact, ${wrong} wrong parts, ${missing} missing, weighted score ${(score * 100).toFixed(2)}%`);

  const start = performance.now();
  for (let i = 0; i < 1000; i++) readSentence(cases[i % cases.length][0], people, "s", 3);
  const average = (performance.now() - start) / 1000;
  ok(average < 2, `1,000 corpus reads: ${average.toFixed(3)} ms each on average (under 2)`);
}

// ---------- 12. dates ----------
{
  const today = "2026-12-22"; // (a Tuesday)
  const on = (text: string, want: Said, now = today) => {
    const got = readSentence(text, people, "s", 2, now);
    ok(sorted(got) === sorted(want), `${JSON.stringify(text)} on ${now} → ${JSON.stringify(got)}${sorted(got) === sorted(want) ? "" : `, wanted ${JSON.stringify(want)}`}`);
  };
  on("12月20日 晚饭 186 小王付", { date: "2026-12-20", amount: "186", payer: "w", note: "晚饭" });
  on("12月20号晚饭186小王付的", { date: "2026-12-20", amount: "186", payer: "w", note: "晚饭" });
  on("2026年12月3日 酒店 420", { date: "2026-12-03", amount: "420", note: "酒店" });
  on("2026-12-20 晚饭 186", { date: "2026-12-20", amount: "186", note: "晚饭" });
  on("12/20 19:30 晚饭 186", { date: "2026-12-20", amount: "186", note: "晚饭" });
  on("Dec 20 dinner 186 小王 paid", { date: "2026-12-20", amount: "186", payer: "w", note: "dinner" });
  on("dinner on December 20th, 186", { date: "2026-12-20", amount: "186", note: "dinner" });
  on("20 Dec: lift tickets $258", { date: "2026-12-20", amount: "258", note: "lift tickets" });
  on("Sept 5 gas 72", { date: "2026-09-05", amount: "72", note: "gas" });
  // (with no year it is the latest one that isn't to come; one with its year that is to come is no day of ours)
  on("12月31日 跨年 300", { date: "2025-12-31", amount: "300", note: "跨年" });
  on("12月22日 早饭 24", { date: "2026-12-22", amount: "24", note: "早饭" });
  on("1月2日 早饭 24", { date: "2026-01-02", amount: "24", note: "早饭" }, "2026-01-02");
  // no day there is, or no date at all
  on("停车 1/2 的钱 12", { amount: "12", note: "停车 1/2 的钱" });
  on("Janice 20", { amount: "20", note: "Janice" });
  on("Marcy lunch 18", { amount: "18", note: "Marcy lunch" });
  on("昨天 晚饭 186", { daysAgo: 1, amount: "186", note: "晚饭" });
  // someone called May isn't a month
  const may = readSentence("May 20 lunch", [...people, { id: "y", name: "May" }], "s", 2, today);
  ok(may.date === undefined && may.amount === "20", `with a May on the ledger, "May 20 lunch" → ${JSON.stringify(may)}`);
  // and knowing what day it is changes nothing else that was read before
  const differ = [...chinese, ...mixed, ...english].filter(([text]) => sorted(readSentence(text, people, "s", 3)) !== sorted(readSentence(text, people, "s", 3, today)));
  ok(!differ.length, `the ${chinese.length + mixed.length + english.length} sentences read the same with today's date known${differ.length ? `: ${differ.map(([t]) => t).join(" | ")}` : ""}`);
}

// ---------- 13. several at once ----------
{
  const today = "2026-12-22";
  const lines = (text: string, want: Said[], more: { total?: string; unread?: string[] } = {}) => {
    const got = readLines(text, people, "s", 2, today);
    const right = got.each.map((e) => sorted(e.said)).join() === want.map(sorted).join() && got.total === more.total && got.unread.join("|") === (more.unread ?? []).join("|");
    ok(right, `${JSON.stringify(text)} → ${got.each.map((e) => JSON.stringify(e.said)).join(" ")}${got.total ? ` total ${got.total}` : ""}${got.unread.length ? ` unread ${got.unread.join(" | ")}` : ""}${right ? "" : `, wanted ${JSON.stringify(want)} ${JSON.stringify(more)}`}`);
  };
  const dinner = { amount: "186", payer: "w", note: "晚饭" };
  const taxi = { amount: "24", payer: "s", note: "打车" };
  // one alone is one, whatever it says so far
  lines("晚饭", [{ note: "晚饭" }]);
  lines("", []);
  lines("晚饭 186 小王付的", [dinner]);
  lines("晚饭 186。小王付的。", [dinner]);
  lines("合计 186", [{ amount: "186" }]);
  // a line each; blank ones, a list's marks and numbers, ； and full stops between them
  lines("晚饭 186 小王付的\n\n打车 24 我付的\n", [dinner, taxi]);
  lines("- 晚饭 186 小王付\r\n• 打车 24 我付", [dinner, taxi]);
  lines("1. 晚饭 186 小王付\n2、打车 24 我付\n（3）咖啡 12.5", [dinner, taxi, { amount: "12.5", note: "咖啡" }]);
  lines("晚饭 186 小王付；打车 24 我付", [dinner, taxi]);
  lines("晚饭186，小王付的。打车24，我付的。", [dinner, taxi]);
  lines("Dinner 186 小王 paid. Uber 24 I paid.", [{ ...dinner, note: "Dinner" }, { ...taxi, note: "Uber" }]);
  lines("12.5 咖啡\n3.5 停车", [{ amount: "12.5", note: "咖啡" }, { amount: "3.5", note: "停车" }]);
  // a name alone in a line of a list is who paid; two names, or a name inside a word, aren't
  lines("晚饭 186 小王\n打车 24 我", [dinner, taxi]);
  lines("小王 晚饭 186\n阿美 打车 24", [dinner, { ...taxi, payer: "m" }]);
  lines("晚饭（小王）186\n打车（我）24", [dinner, taxi]);
  lines("晚饭\t186\t小王\n打车\t24\t我", [dinner, taxi]);
  lines("小王生日蛋糕 58\n晚饭 186 小王 阿美", [{ amount: "58", note: "小王生日蛋糕" }, { amount: "186", note: "晚饭 小王 阿美" }]);
  // in a line by itself too: 我 anywhere, anyone else right beside the sum
  for (const t of ["晚饭 186 小王", "晚饭186小王", "晚饭 186，小王。", "晚饭 186块 小王", "晚饭 $186 小王", "小王 186 晚饭", "小王 $186 晚饭", "晚饭 小王 186", "晚饭（小王）186", "晚饭 一百八十六 小王"]) lines(t, [dinner]);
  for (const t of ["打车 24 我", "打车 我 24", "我 打车 24", "打车 24 我的", "打车24我"]) lines(t, [taxi]);
  lines("dinner 60 Jason", [{ amount: "60", payer: "j", note: "dinner" }]);
  lines("dinner 60 by Jason", [{ amount: "60", payer: "j", note: "dinner" }]);
  lines("dinner 60 me", [{ amount: "60", payer: "s", note: "dinner" }]);
  lines("昨天 晚饭 186 小王", [{ ...dinner, daysAgo: 1 }]);
  // …but not somebody's cake, a present for him, two people, or a name in a word
  for (const t of ["小王 生日蛋糕 58", "生日蛋糕 给 小王 58", "小王生日蛋糕 58", "call me a cab 58", "gift to Jason 58", "drinks with Jason 58", "晚饭 58 小王 阿美"]) {
    const got = readLines(t, people, "s", 2, today).each[0].said;
    ok(got.payer === undefined && got.amount === "58", `${t}: nobody is said to have paid, ${JSON.stringify(got)}`);
  }
  // someone and a colon: theirs, in a list or alone
  lines("小王：晚饭 186", [dinner]);
  lines("小王: 晚饭 186\nJason：门票 90 我和阿美", [dinner, { amount: "90", payer: "j", among: ["s", "m"], note: "门票" }]);
  // a line with only a day, who paid or who it is for is a heading, until another says otherwise
  lines("周六\n晚饭 186 小王付\n打车 24 我付\n周日：\n早饭 60", [{ ...dinner, daysAgo: 3 }, { ...taxi, daysAgo: 3 }, { daysAgo: 2, amount: "60", note: "早饭" }]);
  lines("12月20日\n晚饭 186 小王付\n12/21 打车 24 我付", [{ ...dinner, date: "2026-12-20" }, { ...taxi, date: "2026-12-21" }]);
  lines("小王付的：\n超市 138.6\n打车 24 我付", [{ payer: "w", amount: "138.6", note: "超市" }, taxi]);
  // what they come to isn't one of them; a line with no amount is said back
  lines("晚饭 186 小王付\n打车 24 我付\n合计 210", [dinner, taxi], { total: "210" });
  lines("dinner 186 小王 paid\nTotal: 186.00", [{ ...dinner, note: "dinner" }], { total: "186.00" });
  lines("惠斯勒周末账单\n晚饭 186 小王付\n停车费忘了多少", [dinner], { unread: ["惠斯勒周末账单", "停车费忘了多少"] });
  // no more than one go takes, and what is left over is said back too
  const many = readLines(Array.from({ length: LINES_MAX + 3 }, (_, i) => `咖啡 ${i + 1}`).join("\n"), people, "s", 2, today);
  ok(many.each.length === LINES_MAX && many.unread.length === 3, `${LINES_MAX + 3} lines: ${many.each.length} read, ${many.unread.length} said back`);
  // anything at all, in any order: every line is an expense, a heading, the total or said back, and nothing throws
  const r = rng(77);
  const bits = ["晚饭 186 小王付", "周六", "合计 9", "小王付的", "？？？", "12/20", "a: b", "；", "。。。", "1.", "$", "阿美", "🍜 52", "Dec", "2026-13-45", "  ", "3、", "没有"];
  let lost = 0;
  for (let i = 0; i < 4000; i++) {
    const all = Array.from({ length: 1 + Math.floor(r() * 6) }, () => bits[Math.floor(r() * bits.length)]);
    const got = readLines(all.join("\n"), people, r() < 0.8 ? "s" : undefined, Math.floor(r() * 7), today);
    if (got.each.length > all.length + 1 || got.each.some((e) => got.each.length > 1 && !e.said.amount)) lost++;
  }
  ok(!lost, "4,000 lists of anything: nothing throws, and of several every expense has an amount");
}

// ---------- 14. nobody is said to have paid, but someone went and got it (2026-12-24, before Christmas dinner) ----------
{
  const w = { amount: "60", payer: "w" };
  for (const t of ["红酒 60 小王买的", "小王买的红酒 60", "小王买了红酒 60", "红酒是小王带的 60", "红酒 60 小王带来的", "小王昨天买的红酒 60".replace("昨天", ""), "小王刚买的红酒 60", "小王顺便买的红酒 60", "小王先买了红酒 60", "红酒 60，小王买的。", "小王给的红酒 60"]) reads(t, { ...w, note: "红酒" });
  reads("小王昨天买的红酒 60", { ...w, daysAgo: 1, note: "红酒" });
  reads("小王上周五付的 60", { ...w, daysAgo: 5 });
  reads("小王 60 付的", w);
  // what it was says what they did: it stays
  reads("小王买菜 60", { ...w, note: "买菜" });
  reads("小王打车 60", { ...w, note: "打车" });
  reads("小王叫的外卖 60", { ...w, note: "叫的外卖" });
  reads("小王去超市 60", { ...w, note: "去超市" });
  reads("外卖 60 小王叫的", { ...w, note: "外卖" });
  reads("油 60 小王加的", { ...w, note: "油" });
  reads("酒店 600 小王订", { amount: "600", payer: "w", note: "酒店" });
  reads("机票 1200 Jason 抢的", { amount: "1200", payer: "j", note: "机票" });
  reads("押金 200 小王交的", { amount: "200", payer: "w", note: "押金" });
  // where they got it stays with it
  reads("小王在超市买的 60", { ...w, note: "超市" });
  reads("小王去 Costco 买菜 60", { ...w, note: "Costco 买菜" });
  // more ways to have paid
  for (const t of ["小王花了 60", "小王刷了 60", "小王先给了 60", "小王付完了 60", "小王已付 60", "小王代付 60", "小王出 60", "小王请 60", "小王买了单 60", "刷小王的卡 60", "用的小王的卡 60", "60 小王的卡"]) reads(t, w);
  reads("小王花了 60 买菜", { ...w, note: "买菜" });
  reads("小王请大家喝奶茶 60", { ...w, among: all, note: "喝奶茶" });
  reads("小王请我们吃饭 60", { ...w, note: "吃饭" });
  reads("晚饭 60 都是小王付的", { ...w, note: "晚饭" });
  reads("机票 成都 60 小王付的", { ...w, note: "机票 成都" });
  // in English
  const j = { amount: "60", payer: "j" };
  for (const t of ["Jason bought wine 60", "wine 60 Jason bought it", "wine Jason brought 60", "Jason got wine 60", "Jason picked up wine 60", "Jason spent 60 on wine", "wine 60 bought by Jason", "wine 60 on Jason's card", "Jason fronted 60 for wine", "Jason just ordered wine 60"]) reads(t, { ...j, note: "wine" });
  reads("Jason picked up the tab 60", j);
  reads("I paid 60 for dinner", { amount: "60", payer: "s", note: "dinner" });
  reads("I got lunch 60", { amount: "60", payer: "s", note: "lunch" });
  // whoever is said to have paid has, whoever went for it
  reads("小王买的红酒 60 我付的", { amount: "60", payer: "s", note: "小王买的红酒" });
  // and nobody is, when it isn't said, or it is two of them
  for (const t of ["小王点的啤酒 60", "小王要的面 60", "小王吃的面 60", "小王的生日蛋糕 60", "小王的卡片 60", "小王交通费 60", "小王订婚礼物 60", "小王出差酒店 60", "小王请假 60", "小王带了两个朋友 60", "Jason brought his friends dinner 60", "送小王去机场打车 60", "还小王买菜钱 60", "和小王买菜 60", "小王和阿美买的酒 60", "小王叫了两瓶啤酒 60"]) {
    const got = readSentence(t, people, "s", 3);
    ok(got.payer === undefined && got.amount === "60" && !!got.note, `${t}: nobody is said to have paid, ${JSON.stringify(got)}`);
  }
}

// ---------- 15. one person for another ----------
{
  // (小王 after 帮 was taken for the one who paid)
  reads("帮小王付的 45", { amount: "45", among: ["w"] });
  reads("我帮小王付的 45", { amount: "45", payer: "s", among: ["w"] });
  reads("小王帮我付的 45", { amount: "45", payer: "w", among: ["s"] });
  reads("小王先帮我垫了 45", { amount: "45", payer: "w", among: ["s"] });
  reads("小王帮我买的票 45", { amount: "45", payer: "w", among: ["s"], note: "票" });
  reads("给小王买的票 45", { amount: "45", among: ["w"], note: "票" });
  reads("小王给阿美带的饭 45", { amount: "45", payer: "w", among: ["m"], note: "饭" });
  reads("小王帮阿美和Jason买的票 90", { amount: "90", payer: "w", among: ["m", "j"], note: "票" });
  reads("帮小王买的票 45 阿美付的", { amount: "45", payer: "m", among: ["w"], note: "票" });
  reads("小王帮我付的 45 大家平分", { amount: "45", payer: "w", among: all });
  reads("Jason bought me a coffee 5", { amount: "5", payer: "j", among: ["s"], note: "coffee" });
  // for everyone it is everyone's; a present is nobody's to pay back
  reads("小王给大家买了水果 32", { amount: "32", payer: "w", among: all, note: "水果" });
  reads("小王帮我们大家订的酒店 600", { amount: "600", payer: "w", note: "酒店" });
  reads("给小王买的生日蛋糕 58", { amount: "58", note: "给小王买的生日蛋糕" });
  reads("我给小王买的蛋糕 58", { amount: "58", payer: "s", note: "给小王买的蛋糕" });
  // somebody's part of it
  reads("小王那份 45 我付的", { amount: "45", payer: "s", among: ["w"] });
  reads("小王那份我先垫了 45", { amount: "45", payer: "s", among: ["w"] });
  reads("小王和阿美那份 90 我付的", { amount: "90", payer: "s", among: ["w", "m"] });
  // for whoever types, and nobody says by whom: only the sum, and what was said
  reads("帮我付的 45", { amount: "45", note: "帮我付" });
  reads("小王帮我付的 45", { amount: "45", payer: "w", note: undefined } as Said, people, null);
}

// ---------- 16. several of them in one breath ----------
{
  const today = "2026-12-24";
  const several = (text: string, want: Said[]) => {
    const got = readLines(text, people, "s", 4, today).each.map((e) => e.said);
    const right = got.map(sorted).join() === want.map(sorted).join();
    ok(right, `${JSON.stringify(text)} → ${got.map((s) => JSON.stringify(s)).join(" ")}${right ? "" : `, wanted ${JSON.stringify(want)}`}`);
  };
  const [turkey, wine, cake]: Said[] = [{ amount: "180", payer: "w", note: "火鸡" }, { amount: "60", payer: "j", note: "红酒" }, { amount: "50", payer: "m", note: "蛋糕" }];
  for (const t of ["火鸡 180 小王买的，红酒 60 Jason 带的，蛋糕 50 阿美买的", "火鸡 180 小王买的 红酒 60 Jason 带的 蛋糕 50 阿美买的", "火鸡180小王买的红酒60 Jason带的蛋糕50阿美买的", "小王买的火鸡 180 Jason 带的红酒 60 阿美买的蛋糕 50", "火鸡一百八小王买的，红酒六十 Jason 带的，蛋糕五十阿美买的。", "火鸡 180，小王买的，红酒 60，Jason 带的，蛋糕 50，阿美买的", "小王买了火鸡 180，Jason 带了红酒 60，阿美买了蛋糕 50", "火鸡 180 小王买的、红酒 60 Jason 带的、蛋糕 50 阿美买的"]) several(t, [turkey, wine, cake]);
  // what is said once, before or after, holds for each of them
  several("火鸡 180 小王买的，红酒 60 Jason 带的，大家平分", [{ ...turkey, among: all }, { ...wine, among: all }]);
  several("昨天火鸡 180 小王买的，红酒 60 Jason 带的", [{ ...turkey, daysAgo: 1 }, { ...wine, daysAgo: 1 }]);
  several("昨天，火鸡 180 小王买的，红酒 60 Jason 带的", [{ ...turkey, daysAgo: 1 }, { ...wine, daysAgo: 1 }]);
  several("12月20日火鸡 180 小王买的，红酒 60 Jason 带的", [{ ...turkey, date: "2026-12-20" }, { ...wine, date: "2026-12-20" }]);
  several("火鸡 180，蛋糕 50，小王买的", [turkey, { ...cake, payer: "w" }]);
  several("火鸡 180 蛋糕 50 都是小王买的", [turkey, { ...cake, payer: "w" }]);
  several("小王买的：火鸡 180，蛋糕 50", [turkey, { ...cake, payer: "w" }]);
  several("小王：火鸡 180，蛋糕 50", [turkey, { ...cake, payer: "w" }]);
  several("dinner 186, Uber 24, all paid by Jason", [{ amount: "186", payer: "j", note: "dinner" }, { amount: "24", payer: "j", note: "Uber" }]);
  several("Jason bought wine 60, I got the cake 45", [{ amount: "60", payer: "j", note: "wine" }, { amount: "45", payer: "s", note: "cake" }]);
  // one with somebody's name keeps it; the one before a name by itself is theirs
  several("火鸡 180 小王买的，蛋糕 50，阿美买的", [turkey, cake]);
  several("火鸡 180 小王买的，蛋糕 50", [turkey, { amount: "50", note: "蛋糕" }]);
  several("火鸡 180 小王买的，特别好吃，红酒 60 Jason 带的", [{ ...turkey, note: "火鸡 特别好吃" }, wine]);
  several("周六火鸡 180 小王买的，周日红酒 60 Jason 带的", [{ ...turkey, daysAgo: 5 }, { ...wine, daysAgo: 4 }]);
  several("火鸡 180 小王买的，红酒 60 Jason 带的。\n蛋糕 50 阿美买的", [turkey, wine, cake]);
  // one expense is one, commas and all
  several("火鸡 180，小王买的，大家平分", [{ ...turkey, among: all }]);
  several("两个人吃饭，180，小王付的", [{ amount: "180", payer: "w", note: "两个人吃饭" }]);
  several("超市 1,234，小王付的", [{ amount: "1234", payer: "w", note: "超市" }]);
  for (const t of ["超市 138，其中酒 40", "原价 200，打完折 150 小王付的", "酒店 3 晚，每晚 200，小王付的", "晚饭 小王 45，阿美 30，Jason 20", "超市 45，23.5，12"]) {
    const got = readLines(t, people, "s", 4, today).each;
    ok(got.length === 1 && got[0].text === t, `${t}: one, as it was written`);
  }
}

// ---------- 17. whatever is said around it, the sum is there, and who paid is one of them ----------
{
  const whos = ["小王", "阿美", "我", "Jason"];
  const verbs = [...SENTENCE_SAYS.paidAfter, ...SENTENCE_SAYS.gotAfter, ...SENTENCE_SAYS.gotWhat, ...SENTENCE_SAYS.gotAtEnd, ...SENTENCE_SAYS.paidAtEnd];
  const things = ["火鸡", "生日蛋糕", "wine"];
  let lost = "", wrong = "", n = 0;
  for (const v of verbs) for (const [i, a] of whos.entries()) for (const f of ["", ...SENTENCE_SAYS.forSomeone]) for (const x of things) {
    const b = whos[(i + 1) % whos.length];
    const does = f ? `${f}${b} ${v}` : v;
    for (const t of [`${a} ${does} ${x} 58`, `${x} 58 ${a} ${does}`, `${a}${does}${x} 58`, ...(f ? [`${f}${b} ${v} ${x} 58`] : [])]) {
      n++;
      const got = readSentence(t, people, "s", 3);
      if (got.amount !== "58") lost ||= `${t} → ${JSON.stringify(got)}`;
      if (got.payer !== undefined && !people.some((p) => p.id === got.payer)) wrong ||= t;
    }
  }
  ok(!lost && n > 5000, `${n.toLocaleString("en")} ways to say who got it, for whom: the sum is never lost${lost && `: ${lost}`}`);
  ok(!wrong, `and whoever paid is one of them${wrong && `: ${wrong}`}`);
}

// ---------- 18. what it was, without the little word between it and getting it (老王买了个蛋糕) ----------
for (const [t, note, amount, payer] of [
  ["小王买了个蛋糕 50", "蛋糕", "50", "w"],
  ["小王买了点水果 30", "水果", "30", "w"],
  ["小王买了些零食 20", "零食", "20", "w"],
  ["阿美带了瓶酒 40", "酒", "40", "m"],
  ["我订了个房间 300", "房间", "300", "s"],
  ["Jason 付了个停车费 12", "停车费", "12", "j"],
  ["小王买了张票 30", "票", "30", "w"],
  ["Jason bought the turkey 180", "turkey", "180", "j"],
  ["I got a cab 24", "cab", "24", "s"],
  ["Jason got us an Uber 24", "Uber", "24", "j"],
  ["Jason bought some wine 60", "wine", "60", "j"],
  ["Jason paid for the tickets 60", "tickets", "60", "j"],
  // a word that begins the same, a shop, a number: as they were said
  ["小王买了点心 30", "点心", "30", "w"],
  ["小王买了瓶装水 6", "瓶装水", "6", "w"],
  ["小王买了杯子 20", "杯子", "20", "w"],
  ["小王买了盒饭 15", "盒饭", "15", "w"],
  ["小王买了一只火鸡 180", "一只火鸡", "180", "w"],
  ["小王买了两瓶红酒 60", "两瓶红酒", "60", "w"],
  ["Jason bought The Bay gift card 50", "The Bay gift card", "50", "j"],
  ["Jason bought A&W 23", "A&W", "23", "j"],
  ["个人保险 90 小王付的", "个人保险", "90", "w"],
  ["dinner at the Keg 180 Jason paid", "dinner at the Keg", "180", "j"],
  // a cab, a delivery: whoever called it
  ["小王打了个车 24", "打了个车", "24", "w"],
  ["阿美叫了个外卖 45", "叫了个外卖", "45", "m"],
  ["阿美点了外卖 45", "点了外卖", "45", "m"],
] as const) reads(t, { amount, payer, note });
reads("阿美点了个披萨 40", { amount: "40", note: "阿美点了个披萨" });
reads("Jason bought me a coffee 5", { amount: "5", payer: "j", among: ["s"], note: "coffee" });

// ---------- 19. one person's several, said in a row; and a few with nothing between them ----------
{
  const today = "2026-12-24";
  const several = (text: string, want: Said[]) => {
    const got = readLines(text, people, "s", 4, today).each.map((e) => e.said);
    const same = got.length === want.length && got.every((g, i) => sorted(g) === sorted(want[i]));
    ok(same, `${JSON.stringify(text)} → ${got.map((g) => JSON.stringify(g)).join(" ")}${same ? "" : `, wanted ${JSON.stringify(want)}`}`);
  };
  const turkey = { amount: "180", payer: "w", note: "火鸡" }, wine = { amount: "60", payer: "w", note: "红酒" }, cake = { amount: "50", payer: "m", note: "蛋糕" };
  several("小王买了火鸡 180 和红酒 60", [turkey, wine]);
  several("小王买的火鸡 180 和红酒 60", [turkey, wine]);
  several("小王买了火鸡 180 还有红酒 60，阿美买了蛋糕 50", [turkey, wine, cake]);
  several("小王买了火鸡 180 和红酒 60 阿美买了蛋糕 50", [turkey, wine, cake]);
  several("小王买了火鸡 180 又买了红酒 60", [turkey, wine]);
  several("小王买了火鸡 180，红酒 60，打车 24", [turkey, wine, { amount: "24", payer: "w", note: "打车" }]);
  several("小王买了火鸡 180 和 阿美 买了蛋糕 50", [turkey, cake]);
  several("火鸡 180 和红酒 60 小王买的，蛋糕 50 阿美买的", [turkey, wine, cake]);
  several("火鸡 180 和红酒 60 小王买的 我和小王平分", [{ ...turkey, among: ["s", "w"] }, { ...wine, among: ["s", "w"] }]);
  several("小王花了 180 买火鸡，60 买红酒", [{ ...turkey, note: "买火鸡" }, { ...wine, note: "买红酒" }]);
  several("昨天小王买了火鸡 180 和红酒 60", [{ ...turkey, daysAgo: 1 }, { ...wine, daysAgo: 1 }]);
  several("我付了停车费12和打车费24", [{ amount: "12", payer: "s", note: "停车费" }, { amount: "24", payer: "s", note: "打车费" }]);
  several("Jason got the turkey for 180 and the wine for 60", [{ amount: "180", payer: "j", note: "turkey" }, { amount: "60", payer: "j", note: "wine" }]);
  several("Jason paid 180 for the turkey and 60 for wine, split with me", [{ amount: "180", payer: "j", among: ["s"], note: "turkey" }, { amount: "60", payer: "j", among: ["s"], note: "wine" }]);
  several("wine for 15 and cake for 12", [{ amount: "15", note: "wine" }, { amount: "12", note: "cake" }]);
  // with nothing between them, when the words say what each was
  several("停车 12 打车 24 奶茶 32", [{ amount: "12", note: "停车" }, { amount: "24", note: "打车" }, { amount: "32", note: "奶茶" }]);
  several("停车12打车24奶茶32我付的大家平分", [["12", "停车"], ["24", "打车"], ["32", "奶茶"]].map(([amount, note]) => ({ amount, payer: "s", among: all, note })));
  several("机票 900 酒店 600 一共 1500", [{ amount: "900", note: "机票" }, { amount: "600", note: "酒店" }]);
  ok(readLines("机票 900，酒店 600，一共 1500", people, "s", 4, today).total === "1500", "and what they come to is kept to check them by");
  // the payer doesn't go on past somebody we don't know, nor from 小王买的火鸡 to the next
  several("小王买了火鸡 180，小李买了蛋糕 50", [turkey, { amount: "50", note: "小李买了蛋糕" }]);
  several("小王买的火鸡 180，蛋糕 50", [turkey, { amount: "50", note: "蛋糕" }]);
  // one is one
  for (const [t, amount] of [
    ["小王买了火鸡和红酒 240", "240"], ["房间 302 押金 500", "500"], ["dinner for 2 and a cab 45", "45"], ["lunch for 2 and dinner for 3 120", "120"], ["Dinner at 7 and drinks 45", "45"],
    ["酒店 420 3 晚", "420"], ["晚饭 186 和 4 个人平分", "186"], ["小王买了 3 瓶酒 60", "60"], ["两箱啤酒 60 小王买的", "60"], ["停车 12 和 24", "12+24"], ["火锅186四个人", "186"], ["7-11 咖啡 5", "5"], ["买菜 60 包子", "60"],
  ] as const) {
    const got = readLines(t, people, "s", 4, today).each;
    ok(got.length === 1 && got[0].said.amount === amount, `${t}: one, of ${amount} (${JSON.stringify(got.map((g) => g.said))})`);
  }
  ok(!readLines("3 瓶酒", people, "s", 4, today).each[0].said.amount, "3 瓶酒: how many, not yet how much");
}

// ---------- 20. a name is never a unit, nor a word glued to the number (晚饭186张伟付的, 186毛毛付的) ----------
{
  let wrong = "", n = 0;
  for (const who of ["张伟", "毛毛", "点点", "月月", "天天", "元元", "圆圆", "包包", "双双", "角角", "分分", "晚晚", "条条", "万里", "十一", "三三", "K", "Al", "Kevin", "Mei Ling"]) {
    const table = [{ id: "s", name: "Steve" }, { id: "x", name: who }, { id: "m", name: "阿美" }];
    for (const t of [`晚饭186${who}付的`, `晚饭 186 ${who}付的`, `${who}付的晚饭186`, `${who}付了186`, `晚饭186${who}`, `晚饭186块${who}付的`, `晚饭一百八十六${who}带的`, `${who} 186`]) {
      n++;
      const [got] = readLines(t, table, "s", 4, "2026-12-24").each;
      if (got?.said.amount !== "186" || got.said.payer !== "x") wrong ||= `${t} → ${JSON.stringify(got?.said)}`;
    }
  }
  ok(!wrong, `${n} ways with names that begin like a unit: the sum and who paid, each time${wrong && `: ${wrong}`}`);
}

// ---------- 21. lists made up of things, sums, people and the words between them: each comes back whole ----------
{
  const rnd = rng(21);
  const pick = <T,>(from: readonly T[]) => from[Math.floor(rnd() * from.length)];
  const table = ["Steve", "小王", "阿美", "Jason", "张伟", "Mei Ling"].map((name, i) => ({ id: `p${i}`, name }));
  const things = ["火鸡", "红酒", "蛋糕", "停车", "打车", "奶茶", "晚饭", "火锅", "wine", "the turkey", "coffee", "gas", "买菜", "酒店", "机票"];
  const theirs = ["买的", "付的", "带的", "垫的"], did = ["买了", "付了", "垫了"], en = ["bought", "got", "paid for", "covered"];
  const said = (x: string) => x.replace(/^the /, "").replace(/^买(?!菜)/, "");
  let wrong = "";
  const lists = 4000;
  for (let k = 0; k < lists; k++) {
    const items = Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => ({ thing: pick(things), sum: String(13 + Math.floor(rnd() * 400)), who: pick(table) }));
    const sp = pick(["", " "]);
    const and = pick(["和", " 和 ", "还有", " and "]);
    const [first] = items;
    const each = (one: (x: (typeof items)[number]) => string, between: string[]) => ({ t: items.map(one).join(pick(between)), one: false });
    const { t, one } = pick([
      () => each((x) => `${x.thing}${sp}${x.sum}${sp}${x.who.name}${pick(theirs)}`, ["，", ",", "、", "， ", " "]),
      () => each((x) => `${x.who.name}${pick(did)}${x.thing}${sp}${x.sum}`, ["，", " ", "，然后", "，还有"]),
      () => each((x) => `${x.who.name} ${pick(en)} ${x.thing} ${pick(["", "for "])}${x.sum}`, [", ", " and ", ", and "]),
      () => ({ t: `${first.who.name}${pick(did)}${items.map((x) => `${x.thing}${sp}${x.sum}`).join(pick([and, "，"]))}`, one: true }),
      () => ({ t: `${items.map((x) => `${x.thing}${sp}${x.sum}`).join(and)} ${first.who.name}付的`, one: true }),
    ])();
    const got = readLines(t, table, "p0", 4, "2026-12-24").each.map((e) => e.said);
    const same = got.length === items.length && got.every((g, i) => g.amount === items[i].sum && g.payer === (one ? first : items[i]).who.id && said(g.note ?? "") === said(items[i].thing));
    if (!same) wrong ||= `${t} → ${JSON.stringify(got)}`;
  }
  ok(!wrong, `${lists.toLocaleString("en")} lists: every thing, its sum and who paid${wrong && `: ${wrong}`}`);
}

console.log(failed ? `\n${failed} failure(s)` : "\nall passed");
if (failed) process.exit(1);
