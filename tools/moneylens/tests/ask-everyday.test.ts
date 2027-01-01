// Questions as people ask them (asked.ts, ask.ts): how much is left, where it went, why, what is due, in Mandarin, in
// Cantonese, in traditional characters and in English. Every account, shop and amount here is invented (SEC-12); the
// shops' names are only names the app knows (dictionary.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { ask, ideasOf, inTurn, type AskResult } from "../src/app/ask";
import { fillDemo } from "../src/app/demo";
import { homeOf } from "../src/app/home";
import { accounts, bookOf, groupOf, txns } from "../src/app/ledger";
import { openLedger } from "../src/app/relationships";
import { addDays } from "../src/core/dates";
import { newId } from "../src/core/ids";
import { MemoryCache } from "../src/vault/memory";
import type { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

// (i18n marks the document's language as it is loaded)
Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: {} } });
const { nextOf, ideaText } = await import("../web/app/ui/asked");
const { WAYS } = await import("../web/app/ui/ask-ways");
const { setLang } = await import("../web/app/i18n");

// a Monday
const today = "2026-12-21";

/** The demo's half year, and five months of shops the app knows: how many times a month, how much each time. */
async function book(): Promise<Store> {
  const store = await openLedger(await testVault(), new MemoryCache());
  fillDemo(store, today);
  const card = accounts(store).find((a) => a.kind === "credit")!.id;
  const put = (posted: string, description: string, amount: number, category?: string): void => {
    assert.ok(store.add("txn", groupOf(card), { id: newId(), account: card, posted, description, amount, ...(category ? { category } : {}) }).ok);
  };
  for (const [m, n] of [["08", 1], ["09", 2], ["10", 3], ["11", 2], ["12", 3]] as const) {
    for (let i = 0; i < n; i++) {
      put(`2026-${m}-${String(3 + i * 6).padStart(2, "0")}`, "COSTCO WHOLESALE W55", -10000);
      put(`2026-${m}-${String(4 + i * 5).padStart(2, "0")}`, "STARBUCKS #04321", -600);
    }
    put(`2026-${m}-07`, "UBER *TRIP", -1800 - Number(m));
    put(`2026-${m}-09`, "SHELL C04512", -6000 - Number(m) * 70);
    put(`2026-${m}-12`, "NETFLIX.COM", -2100);
  }
  put("2026-12-20", "UNIQLO", -9000);
  put("2026-12-18", "QZX PAYPOINT 88", -1500);
  return store;
}

const kind = (r: AskResult): string => (r.status === "answer" ? r.intent : r.status === "told" ? r.told.about : r.status === "unknown" ? (r.help ? "help" : "unknown") : r.status);

// [what it is, the questions that ask it]
const ASKED: [string, string[]][] = [
  ["total", ["上个月花了多少", "这个月花了多少钱", "今年一共花了多少", "我这个月吃饭花了多少", "吃饭花了多少钱", "这个月在外面吃了多少钱", "上个月买菜多少钱", "最近花了多少", "最近一周花了多少", "过去30天花了多少", "最近 30 天花了多少", "从10月3号到11月5号花了多少", "2026花了多少", "最近三个月花了多少", "上周花了多少", "上上个月花了多少", "10月到12月花了多少", "从10月开始花了多少", "今年上半年花了多少", "去年花了多少", "周末花了多少", "昨天花了多少", "加油花了多少", "除了房租这个月花了多少", "不算房租和水电，上个月花了多少", "外食和买菜一共花了多少", "Costco 跟星巴克一共多少", "今年在 Costco 花了多少", "这个月赚了多少", "上个月收入多少",
    "今個月使咗幾多錢", "上個月食飯用咗幾多", "這個月花了多少錢",
    "我要看看上个月外食花了多少", "我需要知道这个月花了多少", "How much did I spend this month", "how much have I spent on food", "how much on groceries last week", "last 30 days spending", "past 3 months", "how much did I spend in 2026", "spending from November 3 to December 5", "subscription spending this year", "spending on weekends", "total income this year", "how much without rent last month", "groceries and dining this month", "how much did I spend at Costco this year", "what did I spend last weekend", "how much did I make this year", "how much on coffee",
    "感恩节花了多少", "黑五花了多少", "夏天花了多少", "中秋节花了多少", "去年同期花了多少", "总结一下这个月", "上个月总结", "年度总结", "谁给我转过钱", "现金花了多少", "宠物花了多少", "银行收了我多少钱", "Thanksgiving spending", "how much did I spend last summer", "how am I doing this month", "give me a summary", "who sent me money", "how much have I sent by e-transfer"]],
  ["where", ["钱都花到哪去了", "钱去哪了", "我的钱都去哪儿了", "这个月钱花哪了", "哪类花得最多", "哪个分类花最多", "花最多的是什么", "上个月花得最多的是什么", "这个月大头是什么", "周末都花在哪", "花钱最多的三家店", "前 5 家店", "最常去哪家店", "錢都花到哪裡去了", "where did my money go", "what did I spend the most on", "where am I spending the most", "which category is the highest", "top merchants this month", "top 5 merchants", "top 3 categories this month", "where do I shop most often"]],
  ["why", ["为什么这个月花这么多", "为什么上个月花了那么多", "怎么花了这么多", "这个月怎么花得比上个月多", "外食为什么多了", "點解今個月用咁多錢", "why did I spend so much this month", "why is dining so high"]],
  ["compare", ["上个月比前一个月多花了多少", "这个月比上个月多花了多少", "这个月比平时多花了多少", "上个月花的钱比平时多吗", "12月和11月比", "今年和去年比", "Costco 和星巴克哪个花得多", "吃饭是不是花多了", "compare this month with last month", "did I spend more than last month", "am I spending more than usual", "did I spend less on groceries this month",
    "周末花得多还是平时多", "周末和工作日哪个花得多", "上个月比去年同期多多少", "do I spend more on weekends", "am I spending too much"]],
  ["average", ["我每个月花多少钱", "平均每个月花多少", "每个月买菜平均多少", "每天平均花多少", "一天大概花多少钱", "每周花多少", "除了房租以外每个月花多少", "average monthly spending", "average grocery spend per month", "what's my average daily spending", "how much do I spend a week",
    "一个月喝几杯咖啡", "一周出去吃几次", "咖啡一年要花多少", "一顿饭平均多少钱", "average per visit at Costco"]],
  ["count", ["星巴克去了几次", "我去了几次星巴克", "超市去了几次", "how many coffees this month", "这个月记了几笔"]],
  ["every", ["how often do I go to Starbucks", "多久去一次星巴克", "我多久去一次 Costco", "多久买一次菜", "how often do I eat out"]],
  ["first", ["第一次去Costco是什么时候", "when was the first time I went to Costco", "从什么时候开始付 Netflix"]],
  ["share", ["外食占多少", "外食占比", "房租占收入多少", "收入的百分之多少花在房租上", "percent of spending on rent", "what share of my income goes to rent", "how much of my spending is dining"]],
  ["rise", ["房租涨了多少", "工资涨了吗", "Netflix 涨价了吗", "哪些订阅涨价了", "did my rent go up", "did my salary go up", "which subscriptions got more expensive", "加薪了吗", "did I get a raise"]],
  ["findings", ["有什么要注意的", "有什么我需要知道的", "最近有什么不正常的", "anything I should know", "anything unusual this month"]],
  ["save", ["怎么省钱", "帮我省钱", "哪里可以省", "哪些地方可以少花", "how can I save money", "where can I cut back", "how can I spend less"]],
  ["runway", ["存款够用几个月", "这些钱能撑多久", "how long will my savings last", "how many months can I live on my savings"]],
  ["tax", ["今年要交多少税", "how much tax will I owe next year"]],
  ["latest", ["上次去Costco是什么时候", "最近一次加油是哪天", "上次加油花了多少", "工资多少", "when did I last go to Costco", "when was my last gas purchase"]],
  ["extreme", ["最贵的一笔是什么", "最大的一笔支出", "最大的5笔支出", "最大的几笔支出", "这个月最贵的东西是什么", "今年哪个月花得最多", "哪个月花得最少", "biggest purchase this year", "biggest expense last month", "which month was the most expensive",
    "哪天花钱最多", "花最多的一天是哪天", "上个月哪天花得最多", "今年花得最多的一个月", "最贵的一顿饭", "最近有什么大额支出", "谁给我钱最多", "which day do I spend the most", "biggest spending day", "most expensive month", "cheapest month this year", "who pays me the most"]],
  ["list", ["昨天买了什么", "今天花了什么", "12月5号花了什么", "超过100块的有哪些", "大于 200 的支出", "哪些是没分类的", "没分类的支出有哪些", "我在Costco买了什么", "what did I buy yesterday", "show me transactions over $100", "uncategorized transactions", "show me everything from Costco"]],
  ["kept", ["我存了多少钱", "这个月存了多少", "今年存了多少钱", "每个月能存多少", "这个月收支怎么样", "我入不敷出了吗", "how much did I save last month", "what's my savings rate", "how much did I save this year", "did I save money this month", "我一年能存多少", "how much can I save a year"]],
  ["trend", ["这几个月买菜的趋势", "spending trend", "外食越来越多了吗", "买菜越来越贵了吗", "is my grocery spending going up"]],
  ["recurring", ["有哪些订阅", "订阅一个月多少钱", "固定支出有哪些", "每个月固定要付多少", "Netflix 还在扣吗", "房租多少钱", "what subscriptions do I have", "how much do my subscriptions cost per month", "how much rent do I pay"]],
  ["yearly", ["订阅一年多少钱", "Netflix 一年多少钱"]],
  ["forecast", ["这个月底会花多少", "How much will I spend by the end of the month?"]],
  ["have", ["我有多少钱", "有多少钱", "余额多少", "支票账户还有多少钱", "储蓄里有多少钱", "我的净资产是多少", "信用卡余额", "我有幾多錢", "how much money do I have", "what's my balance", "what's my net worth", "credit card balance", "how much is in my chequing account", "上个月底我有多少钱", "12月5号账户里有多少钱", "昨天我有多少钱", "今天我有多少钱", "what was my balance at the end of November"]],
  ["owe", ["我欠多少钱", "信用卡欠多少", "信用卡要还多少", "how much do I owe", "how much do I owe on my card"]],
  ["then", ["月底账户还剩多少", "月底还有多少钱", "下个月底我还有多少钱", "月底我還有幾多錢", "1月15号我有多少钱", "发工资前还有多少钱", "付完账单还剩多少", "付完房租还剩多少", "钱够付房租吗", "付得起房租吗", "够不够付下个月的账单", "钱够撑到发工资吗", "这个月会不会透支",
    "how much will I have at the end of the month", "what will my balance be at the end of the month", "how much will I have left after rent", "can I afford rent", "do I have enough for my next bills", "can I make it to payday", "will I run out of money before payday"]],
  ["card", ["信用卡什么时候还", "信用卡几号还", "什么时候还卡", "下个月要还多少信用卡", "信用卡賬單什麼時候付", "when is my credit card due", "next credit card payment"]],
  ["left", ["还剩多少可以花", "买得起衣服吗", "能不能买一台电脑", "这周末可以花多少", "明天能花多少", "how much disposable income do I have", "还能花多少", "这个月每天还能花多少", "能花500吗", "还能买一双200块的鞋吗", "买得起1000块的手机吗", "到月底还能花多少", "够花吗", "钱够付 500 吗", "還能花多少", "how much is left to spend", "how much can I spend per day", "can I afford a $300 jacket", "can I spend 200"]],
  ["budget", ["预算还剩多少", "买菜预算还剩多少", "预算超了吗", "外食预算超了没有", "还有多少预算", "am I over budget", "哪个预算超了"]],
  ["goals", ["目标存到哪了", "离目标还差多少", "how are my goals", "how close am I to my goal", "什么时候能存到目标", "还要多久能存够"]],
  ["bills", ["下个月要付哪些账单", "接下来有什么账单", "下周要扣哪些钱", "未来10天要付什么", "房租什么时候扣", "Netflix 什么时候扣款", "what bills are coming up", "what's due next week", "what do I have to pay next month", "when is rent due", "明天要付什么", "what bills are due tomorrow", "月底前还有哪些账单", "what bills before the end of the month", "biggest bill next month"]],
  ["payday", ["什么时候发工资", "下次发工资是哪天", "发工资还有几天", "when do I get paid"]],
  ["help", ["你能做什么", "你好", "hi", "what can you do"]],
  // what it cannot say, it does not make up
  ["unknown", ["天气怎么样", "股票赚了多少", "给妈妈转了多少钱", "为什么这个月还能花这么少", "明年能存多少", "what is the meaning of life", "should I buy a house", "cancel netflix", "how much did I not spend", "上个月底花了多少", "12月后花了多少", "how much did I spend after December"]],
];

test("some two hundred everyday questions, each understood for what it asks", async () => {
  const store = await book(), before = structuredClone(store.everything());
  assert.ok(ASKED.flatMap(([, list]) => list).length >= 200);
  const wrong = ASKED.flatMap(([want, list]) => list.map((q) => [q, want, kind(ask(q, store, today))] as const)).filter(([, want, got]) => want !== got);
  assert.deepEqual(wrong, []);
  assert.deepEqual(store.everything(), before, "asking changes nothing");
});

test("what a person has, owes and may still spend is what the home says, never a sum of spending", async () => {
  const store = await book(), home = homeOf(store, today, 6);
  const told = (q: string) => {
    const r = ask(q, store, today);
    assert.equal(r.status, "told", q);
    return (r as Extract<AskResult, { status: "told" }>).told;
  };
  for (const q of ["我有多少钱", "how much money do I have"]) {
    const x = told(q);
    assert.ok(x.about === "have" && x.all);
    assert.equal(x.totals[0]!.amount, home.worth[0]!.today);
    assert.deepEqual(x.accounts.map((a) => a.balance), home.accounts.map((a) => a.balance));
  }
  const chequing = told("支票账户还有多少钱");
  assert.ok(chequing.about === "have" && !chequing.all && chequing.accounts.length === 1);
  assert.equal(chequing.totals[0]!.amount, home.accounts.find((a) => a.kind === "chequing")!.balance);
  const owed = told("我欠多少钱");
  assert.ok(owed.about === "owe" && owed.accounts.every((a) => a.kind === "credit"));
  assert.equal(owed.totals[0]!.owed, -home.accounts.find((a) => a.kind === "credit")!.balance!);
  const left = told("还能花多少"), cost = told("能花 $200.50 吗"), plain = told("can I spend 200");
  assert.ok(left.about === "left" && cost.about === "left" && plain.about === "left");
  assert.deepEqual(left.lefts, home.lefts);
  assert.deepEqual(cost.cost, { amount: 20050, currency: "CAD" });
  assert.deepEqual(plain.cost, { amount: 20000, currency: "CAD" });
  const budgets = told("预算还剩多少"), one = told("买菜预算还剩多少"), none = told("水电预算还剩多少");
  assert.ok(budgets.about === "budget" && one.about === "budget" && none.about === "budget");
  assert.deepEqual(budgets.budgets, home.budgets);
  assert.deepEqual(one.budgets.map((b) => b.category), ["groceries"]);
  assert.deepEqual([none.budgets, none.missing], [[], ["utilities"]]);
});

test("what is due and when: the next month, the next so many days, one bill by its name", async () => {
  const store = await book();
  const due = (q: string) => {
    const r = ask(q, store, today);
    assert.ok(r.status === "told" && (r.told.about === "bills" || r.told.about === "payday"), q);
    return { from: r.told.from, to: r.told.to, items: r.told.ahead.flatMap((a) => a.items) };
  };
  const january = due("下个月要付哪些账单");
  assert.deepEqual([january.from, january.to], ["2027-01-01", "2027-01-31"]);
  assert.ok(january.items.length > 3 && january.items.every((d) => d.kind === "bill" && d.day >= "2027-01-01" && d.day <= "2027-01-31"));
  assert.deepEqual([due("未来10天要付什么").to, due("what's due next week").from, due("what's due next week").to], [addDays(today, 10), "2026-12-28", "2027-01-03"]);
  const rent = due("房租什么时候扣");
  assert.ok(rent.items.length > 0 && new Set(rent.items.map((d) => d.name)).size === 1);
  assert.equal(rent.items[0]!.day, "2027-01-01");
  assert.equal(due("Netflix 什么时候扣款").items[0]!.day, "2027-01-12");
  const pay = due("什么时候发工资");
  assert.ok(pay.items.every((d) => d.kind === "pay") && pay.items[0]!.day === "2027-01-01");
});

test("where it went adds up to what went out, and each part's lines to the part", async () => {
  const store = await book(), r = ask("上个月钱都花到哪了", store, today), whole = ask("上个月花了多少", store, today);
  assert.ok(r.status === "answer" && whole.status === "answer");
  const f = r.results[0]!, lines = new Map(txns(store).map((l) => [l.id, l.amount]));
  assert.equal(f.value, whole.results[0]!.value);
  assert.equal(f.shares!.reduce((n, s) => n + s.amount, 0), f.value);
  for (const s of f.shares!) assert.equal(-s.ids.reduce((n, id) => n + (s.parts?.get(id) ?? lines.get(id)!), 0), s.amount, String(s.category));
  assert.equal(f.shares![0]!.category, "housing");
  // with no time said, the month the home opens on
  const now = ask("钱都花到哪去了", store, today);
  assert.ok(now.status === "answer" && now.when);
  assert.equal(now.when.from.slice(0, 7), homeOf(store, today, 6).months[0]!.first);
});

test("what is left out is left out, and two kinds are taken together", async () => {
  const store = await book();
  const value = (q: string): number => {
    const r = ask(q, store, today);
    assert.equal(r.status, "answer", q);
    return (r as Extract<AskResult, { status: "answer" }>).results[0]!.value;
  };
  const all = value("上个月花了多少"), rent = value("上个月房租花了多少"), power = value("上个月水电花了多少"), food = value("上个月买菜花了多少"), out = value("上个月外食花了多少");
  for (const q of ["除了房租上个月花了多少", "除了房租以外，上个月花了多少", "不算房租上个月花了多少", "how much did I spend last month without rent", "How much did I spend last month, not counting rent?"]) assert.equal(value(q), all - rent, q);
  assert.equal(value("不算房租和水电，上个月花了多少"), all - rent - power);
  for (const q of ["上个月外食和买菜花了多少", "上个月吃的花了多少", "How much did I spend on dining and groceries last month?", "how much on food last month"]) assert.equal(value(q), food + out, q);
  assert.equal(value("上个月 Costco 和星巴克花了多少"), 2 * 10000 + 2 * 600);
  // (Starbucks, and the four cups of the demo's own coffee shop)
  assert.equal(value("上个月咖啡花了多少"), 2 * 600 + 570 + 655 + 620 + 690);
  assert.equal(value("星巴克去了几次"), 11);
  assert.equal(value("今年 Costco 花了多少"), 11 * 10000);
});

test("a chip says what each answer was narrowed to, and a name nobody was paid is said to have nothing", async () => {
  const store = await book();
  const chips = (q: string) => {
    const r = ask(q, store, today);
    assert.ok(r.status === "answer" || r.status === "told", q);
    return { chips: r.chips.map((c) => `${c.not ? "-" : ""}${c.kind}:${c.text}`), results: r.status === "answer" ? r.results.length : NaN };
  };
  assert.deepEqual(chips("除了房租，上个月吃饭花了多少").chips, ["-category:除了房租", "time:上个月", "category:吃饭"]);
  assert.deepEqual(chips("QZX 花了多少"), { chips: ["merchant:QZX"], results: 1 });
  for (const q of ["大统华花了多少", "How much did I spend at Safeway last month?", "奶茶花了多少", "H&M 花了多少", "霸王茶姬花了多少"]) assert.equal(chips(q).results, 0, q);
  // a short word is not looked for inside a longer one of the statement's
  assert.equal(ask("star 花了多少", store, today).status, "unknown");
  const lost = ask("上个月外星花了多少", store, today);
  assert.deepEqual(lost, { status: "unknown", word: "外星" });
});

test("why: the parts of the difference are the difference", async () => {
  const store = await book(), r = ask("为什么这个月花这么多", store, today);
  assert.ok(r.status === "answer");
  const f = r.results[0]!, home = homeOf(store, today, 6).months[0]!;
  assert.deepEqual(f.standing, home.standing("2026-12"));
  assert.equal(f.moved!.reduce((n, m) => n + m.by, 0), f.standing!.by);
  const dining = ask("外食为什么多了", store, today);
  assert.ok(dining.status === "answer" && dining.results[0]!.extreme === "merchant");
  assert.equal(dining.results[0]!.moved!.reduce((n, m) => n + m.by, 0), dining.results[0]!.standing!.by);
});

test("a month that is not over is told beside the other as far as the same day", async () => {
  const store = await book(), lines = txns(store);
  const r = ask("这个月 Costco 比上个月多花了多少", store, today);
  assert.ok(r.status === "answer");
  assert.deepEqual([r.results[0]!.value, r.results[0]!.baseline, r.results[0]!.same], [30000, 20000, 20000]);
  const usual = ask("这个月 Costco 比平时多吗", store, today);
  assert.ok(usual.status === "answer");
  // (September to November: 2, 3 and 2 times, all of them by the 21st)
  assert.deepEqual([usual.results[0]!.value, usual.results[0]!.baseline], [30000, Math.round(70000 / 3)]);
  assert.ok(lines.length > 0);
});

test("one question follows another", async () => {
  const store = await book();
  for (const [last, next, whole] of [
    ["上个月外食花了多少？", "那买菜呢", "上个月买菜花了多少"], ["上个月外食花了多少", "这个月呢？", "这个月外食花了多少"], ["钱都花到哪去了", "上个月呢", "上个月钱都花到哪去了"],
    ["上个月花了多少", "除了房租呢", "除了房租上个月花了多少"], ["How much did I spend on dining last month?", "what about groceries?", "How much did I spend on groceries last month"],
    ["How much did I spend on dining last month?", "and this month", "How much did I spend on dining this month"], ["where did my money go", "how about last month", "where did my money go last month"],
    // (these are questions of their own)
    ["上个月花了多少", "天气呢", "天气呢"], ["上个月花了多少", "预算还剩多少", "预算还剩多少"], ["这个月比上个月多花了多少", "10月呢", "10月呢"],
  ] as const) assert.equal(inTurn(next, last, store, today), whole, `${last} + ${next}`);
  assert.equal(inTurn("上个月呢", undefined, store, today), "上个月呢");
});

test("nothing yet in a month or a year that has only begun: the same of the one before it is offered first", async () => {
  const store = await openLedger(await testVault(), new MemoryCache());
  fillDemo(store, "2026-12-20");
  for (const [q, next, lang] of [["这个月外食花了多少", "上个月外食花了多少", "zh"], ["今年花了多少", "去年花了多少", "zh"], ["how much did I spend on dining this month", "How much did I spend on dining last month", "en"]] as const) {
    setLang(lang);
    const r = ask(q, store, "2027-01-02");
    assert.ok(r.status === "answer" && !r.results.length, q);
    assert.equal(nextOf(r, q, () => "", "2027-01-02")[0]!.toLowerCase(), next.toLowerCase());
  }
});

test("everything Ask offers to be asked, it understands, and what follows that too", async () => {
  const store = await book();
  for (const lang of ["zh", "en"] as const) {
    setLang(lang);
    const names = new Map(bookOf(store).categories.map((c) => [c.id, c[lang]])), categoryText = (id: string | null): string => (id === null ? "" : names.get(id) ?? "");
    const seen = new Set<string>();
    const follow = (q: string, deep: number): void => {
      const r = ask(q, store, today);
      assert.ok(r.status === "answer" || r.status === "told", `${lang}: ${q}`);
      if (seen.has(q) || deep === 0) return;
      seen.add(q);
      const next = nextOf(r, q, categoryText, today);
      assert.ok(next.length <= 3 && new Set(next).size === next.length);
      for (const n of next) follow(n, deep - 1);
    };
    const ideas = ideasOf(store, today);
    assert.equal(ideas.length, 6);
    for (const { idea } of ideas) follow(ideaText(idea), 4);
    // and what is offered when a question is not understood
    for (const way of WAYS) follow(way[lang === "zh" ? 0 : 1], 2);
    for (const q of ["转账有哪些", "我的 TFSA 存了多少", "how much did I move to savings", "水果花了多少", "缺哪些账单", "多久能存到一万", "哪张卡花得最多", "我取消了哪些订阅", "household expenses per month", "喝的花了多少", "上个月超预算了吗", "有哪些退款", "any refunds this month", "晚上花得多吗", "交了多少利息"]) follow(q, 2);
    for (const [want, list] of ASKED) if (want !== "unknown" && want !== "help") for (const q of list) follow(q, 2);
    assert.ok(seen.size > 100, `${seen.size}`);
  }
});
