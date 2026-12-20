/**
 * 一句话记账 (src/split/sentence.ts): an expense read out of one sentence, Chinese or English or
 * both. Run with `npx tsx tests/split-sentence.test.ts`.
 */
import { readSentence, type Said } from "../src/split/sentence";
import { CURRENCIES } from "../src/tools/money";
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
  const codes = new Set<string>(CURRENCIES.map((c) => c.code));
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
    else if (s.currency !== undefined && !codes.has(s.currency)) bad = `${JSON.stringify(text)}: currency ${s.currency}`;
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

console.log(failed ? `\n${failed} failure(s)` : "\nall passed");
if (failed) process.exit(1);
