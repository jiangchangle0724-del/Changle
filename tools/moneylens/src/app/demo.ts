// Invented throughout (SEC-12). No clock, random values, browser storage or network here.
import { addDays, addMonths, type Day } from "../core/dates";
import { base64url } from "../core/ids";
import type { Txn } from "../core/model";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { usualOf } from "./average";
import { BOOK, groupOf } from "./ledger";

/** Where the demo's person lives, as a card's slip says it: every shop is there that says nothing else. */
const HOME = "VANCOUVER BC";
/** Where they spend, every name invented. (The grocer has no category of its own: its name's does.) */
const SHOPS = {
  grocer: { text: "芽灯 SPROUTLAMP", category: undefined },
  market: { text: "麦垛市场 HAYBALE MARKET", category: "groceries" },
  supper: { text: "绒勺小馆 VELVETSPOON MEAL", category: "dining" },
  coffee: { text: "晚雾咖啡 DUSKFOG COFFEE", category: "dining" },
  noodles: { text: "竹灯汤面 BAMBOOLIGHT NOODLES", category: "dining" },
  ride: { text: "萤火车行 GLOWCAB RIDE", category: "transport" },
  sundries: { text: "穗袋杂物 TASSELPOUCH SUNDRIES", category: "shopping" },
  home: { text: "羽箱家居 QUILLCRATE HOME", category: "shopping" },
  cinema: { text: "月镜影院 MOONMIRROR CINEMA", category: "entertainment" },
  courts: { text: "石阶球馆 STONESTEP COURTS", category: "entertainment" },
  pharmacy: { text: "蕨瓣药房 FERNPETAL PHARMACY", category: "health" },
  dentist: { text: "月贝牙科 MOONCOWRIE DENTAL", category: "health", note: "洗牙，保险报了大部分 · A cleaning, most of it paid by insurance" },
  travel: { text: "灯舟旅行 DRIFTLANTERN TRAVEL", category: "travel" },
  gifts: { text: "丝结礼物 TULLEKNOT GIFTS", category: "gifts" },
  // (and where they have been: a night in the mountains, three days by the sea. ACC-13)
  lift: { text: "雪哨缆车 SNOWPIPE GONDOLA", category: "entertainment", at: "WHISTLER BC" },
  hearth: { text: "松炉小馆 PINEHEARTH KITCHEN", category: "dining", at: "WHISTLER BC" },
  inn: { text: "浪阁旅馆 WAVELOFT INN", category: "travel", at: "TOFINO BC" },
  fish: { text: "潮铃鱼屋 TIDEBELL FISH HOUSE", category: "dining", at: "TOFINO BC" },
  bakery: { text: "雾勺面包 FOGSPOON BAKERY", category: "dining", at: "TOFINO BC" },
  diner: { text: "溪口小馆 BROOKMOUTH DINER", category: "dining", at: "PORT ALBERNI BC" },
} as const;

/**
 * Six months of it, the oldest first: a day, a place, cents. An ordinary month, one with a trip, one spent carefully, one
 * with a chair in it, an ordinary one again, and this one, which goes as far as today.
 */
const MONTHS: readonly (readonly (readonly [day: number, shop: keyof typeof SHOPS, cents: number])[])[] = [
  [
    [3, "grocer", 9240], [4, "coffee", 545], [6, "supper", 5240], [7, "ride", 1840], [9, "courts", 2400], [10, "grocer", 11315], [11, "coffee", 680], [12, "sundries", 4690],
    [13, "market", 4385], [14, "noodles", 2875], [16, "dentist", 2245], [17, "grocer", 8890], [19, "home", 8900], [20, "hearth", 6115], [21, "lift", 3200], [21, "ride", 2215],
    [22, "noodles", 2140], [24, "grocer", 12460], [25, "coffee", 725], [27, "market", 3870],
  ],
  [
    [3, "grocer", 8640], [4, "coffee", 540], [5, "travel", 61200], [8, "supper", 6890], [11, "grocer", 9915], [12, "coffee", 685], [17, "sundries", 6240], [18, "inn", 48650],
    [18, "ride", 3480], [18, "fish", 7420], [19, "bakery", 5460], [20, "diner", 3315], [25, "grocer", 10380], [28, "market", 2960],
  ],
  [
    [4, "grocer", 8975], [6, "coffee", 560], [9, "sundries", 2875], [12, "grocer", 9460], [13, "ride", 1560], [15, "supper", 4830], [16, "courts", 2400], [19, "grocer", 10120],
    [20, "coffee", 665], [22, "market", 3120], [25, "noodles", 1980], [26, "grocer", 7890],
  ],
  [
    [2, "grocer", 9680], [3, "coffee", 615], [5, "pharmacy", 3185], [7, "supper", 5615], [9, "grocer", 11240], [10, "cinema", 3200], [12, "market", 3640], [13, "noodles", 2450],
    [14, "home", 28900], [16, "grocer", 9355], [17, "coffee", 570], [20, "sundries", 5460], [21, "supper", 6340], [21, "ride", 1975], [23, "grocer", 12890], [24, "courts", 2400],
    [24, "coffee", 765], [28, "noodles", 2190],
  ],
  [
    [2, "coffee", 570], [3, "grocer", 9215], [4, "supper", 5890], [8, "courts", 2400], [9, "coffee", 655], [10, "grocer", 10870], [11, "supper", 6475], [11, "ride", 2130],
    [13, "sundries", 5215], [14, "market", 4120], [16, "coffee", 620], [17, "grocer", 9940], [18, "noodles", 2610], [18, "cinema", 3200], [20, "pharmacy", 2760], [21, "home", 7600],
    [23, "coffee", 690], [24, "grocer", 11655], [25, "supper", 7120], [25, "ride", 2480], [27, "market", 3365],
  ],
  [
    [3, "grocer", 9480], [4, "coffee", 585], [6, "supper", 6230], [7, "courts", 2400], [8, "noodles", 2680], [9, "grocer", 10265], [10, "sundries", 4870], [11, "coffee", 745],
    [12, "market", 3980], [13, "pharmacy", 2240], [14, "supper", 7890], [14, "ride", 2260], [16, "grocer", 11890], [17, "home", 6450], [18, "coffee", 655], [19, "gifts", 8600],
    [20, "noodles", 2290], [21, "supper", 6845], [21, "ride", 2590], [22, "cinema", 3200], [23, "grocer", 9770], [25, "coffee", 690], [26, "market", 4215],
  ],
];

/** A vault's worth of invented money for the demo: the same every time for the same `today`. */
export function fillDemo(store: Store, today: Day): void {
  let sequence = 0;
  const id = (): string => {
    const bytes = new Uint8Array(16);
    new DataView(bytes.buffer).setUint32(12, ++sequence);
    return base64url(bytes);
  };
  const put = (kind: string, group: string, value: Value): void => {
    if (!store.add(kind, group, value).ok) throw new Error("demo record refused");
  };
  const chequing = id(), credit = id(), savings = id();
  // (each with a number, as from a statement that names one: a file of the visitor's own is then not asked whether it is of these)
  for (const [account, kind, name, last4] of [
    [chequing, "chequing", "演示支票 · Demo chequing", "0011"],
    [credit, "credit", "演示信用卡 · Demo credit card", "0022"],
    [savings, "savings", "演示储蓄 · Demo savings", "0033"],
  ]) put("account", BOOK, { id: account!, kind: kind!, name: name!, currency: "CAD", last4: last4! });
  put("rule", BOOK, { id: id(), text: "绒云 Rufflecloud", category: "subscriptions", made: `${today}T00:00:00.000Z` });
  put("alias", BOOK, { id: id(), phrase: "芽灯 SPROUTLAMP", name: "芽灯 Sproutlamp", category: "groceries" });

  type Line = Txn & { pairKind?: "transfer" | "card-payment" };
  const line = (account: string, posted: Day, amount: number, description: string, extra: Partial<Line> = {}): Line =>
    ({ id: id(), account, posted, amount, description, ...extra });
  const first = `${today.slice(0, 7)}-01`;
  /** What was put on the card the month before: each month pays that off, so the card owes no more than a month. */
  let owed = 98650;
  const balances = new Map([[chequing, 480000], [credit, -owed], [savings, 1200000]]);
  // (a month that is over is the bank's own statement of it, so that the next one's day can be told; this month's lines are a download)
  const statement = (account: string, from: Day, to: Day, lines: Line[], duplicate = false, asks: { due?: Day; least?: number } = {}): void => {
    const importId = id();
    const opening = balances.get(account)!;
    const closing = opening + lines.reduce((sum, l) => sum + l.amount, 0);
    put("import", BOOK, { id: importId, account, parser: from < to && to < first ? "pdf" : "demo-csv", at: `${to}T00:00:00.000Z`, from, to, lines: lines.length, duplicates: 0, reconciliation: "reconciled", opening, closing, ...asks });
    for (const l of lines) put("txn", groupOf(account), { ...l, importId, parser: "demo-csv" });
    // A second copy of the very same statement retains its stated balances, rather than inventing a second debit.
    if (!duplicate) balances.set(account, closing);
  };

  // One older statement is necessary evidence for the yearly detector (two charges 355–375 days apart).
  const yearlyDay = addMonths(first, -12);
  balances.set(credit, -owed + 7200);
  statement(credit, yearlyDay, yearlyDay, [line(credit, yearlyDay, -7200, "苔盒年费 MOSSPARCEL ANNUAL", { category: "subscriptions" })]);
  // six months, so that the overview's months before the chosen one are all there (review)
  for (let offset = -5; offset <= 0; offset++) {
    const start = addMonths(first, offset);
    const end = offset === 0 ? today : addDays(addMonths(start, 1), -1);
    const day = (n: number): Day => `${start.slice(0, 7)}-${String(n).padStart(2, "0")}`;
    const bank: Line[] = [], card: Line[] = [], saved: Line[] = [];
    const add = (into: Line[], account: string, n: number, amount: number, text: string, extra: Partial<Line> = {}): void => {
      if (day(n) <= end) into.push(line(account, day(n), amount, text, extra));
    };
    // what comes round, each on a day of its own, as it does
    add(bank, chequing, 1, 245000, "云砾工坊工资 CLOUDPEBBLE PAY", { category: "pay" });
    add(bank, chequing, 15, 245000, "云砾工坊工资 CLOUDPEBBLE PAY", { category: "pay" });
    add(bank, chequing, 1, -175000, "月窝房租 MOONBURROW RENT", { category: "housing" });
    add(bank, chequing, 2, -5600, "纸轨通勤 PAPERRAIL TRANSIT", { category: "transport" });
    add(bank, chequing, 5, -6500, "溪网宽带 BROOKNET INTERNET", { category: "utilities" });
    add(bank, chequing, 12, -(4800 + (offset + 5) * 500), "萤线电话 GLOWTHREAD PHONE", { category: "utilities" });
    add(card, credit, 9, -1299, "绒云 RUFFLECLOUD", {});
    add(card, credit, 18, -699, "铃蕨音乐 BELLFERN MUSIC", { category: "subscriptions" });
    if (offset === 0) add(card, credit, 1, -7200, "苔盒年费 MOSSPARCEL ANNUAL", { category: "subscriptions" });
    // and what a month is made of besides, never twice the same
    for (const [n, shop, cents] of MONTHS[offset + 5]!) {
      const { text, category, note, at }: { text: string; category?: string; note?: string; at?: string } = SHOPS[shop];
      // (last month's cinema was for two, and the other half has not come yet: ACC-11)
      // (a ride's slip names no town: it is called for from wherever somebody is)
      add(card, credit, n, -cents, text, { ...(shop === "ride" ? {} : { memo: at ?? HOME }), ...(category ? { category } : {}), ...(note ? { note } : {}), ...(offset === -1 && shop === "cinema" ? { owed: cents / 2 } : {}) });
    }
    if (offset === -1) add(card, credit, 26, 1800, "绒勺退款 VELVETSPOON REFUND", { category: "dining" });
    // Half of the supper on the twenty-fifth, from who was there: not filed yet, for the quick sort to ask about (ACC-10).
    if (offset === -1) add(bank, chequing, 27, 3560, "INTERAC E-TRANSFER FROM JUNIPER FALLOW");
    // The split is on day one of the current month, so even a demo opened on the first has one to inspect.
    if (offset === 0) {
      // Market stalls and one mixed basket: even on day one the demo has lines to look through.
      let food = 3200;
      for (const [stall, cents] of [["面包 HEARTHBUN", 425], ["梨 PEARBELL", 360], ["鸡蛋 NESTGLOW", 525], ["香草 MINTWISH", 130], ["蔬菜 GREENLOOM", 395], ["蜂蜜 GOLDENJAR", 415], ["豆腐 BEANLANE", 250]] as const) {
        food -= cents;
        add(card, credit, 1, -cents, stall, { category: "groceries" });
      }
      add(card, credit, 1, -food - 1800, "风袋杂货 WINDPOUCH BASKET", { splits: [{ category: "groceries", amount: -food }, { category: "shopping", amount: -1800 }], note: "分开记下食物和家用品 · Food and household items kept apart" });
    }
    const spent = -card.reduce((sum, l) => sum + l.amount, 0);
    for (const [n, other, into, amount, pairKind, description] of [
      [24, credit, card, owed, "card-payment", "演示还卡 DEMO CARD PAYMENT"],
      [16, savings, saved, 35000, "transfer", "演示存钱 DEMO SAVINGS MOVE"],
    ] as const) {
      if (day(n) > end) continue;
      const a = line(chequing, day(n), -amount, description, { pairKind });
      const b = line(other, day(n), amount, description, { pairKind, pair: a.id });
      a.pair = b.id;
      bank.push(a); into.push(b);
    }
    owed = spent;
    add(saved, savings, 1, 235 + offset * 7, "演示利息 DEMO INTEREST", { category: "interest" });
    for (const [account, lines] of [[chequing, bank], [credit, card], [savings, saved]] as const) {
      lines.sort((a, b) => a.posted.localeCompare(b.posted) || a.id.localeCompare(b.id));
      // (a month of the card's, once it is over, is to be paid by the twenty-fifth of the next)
      statement(account, start, end, lines, false, account === credit && offset < 0 ? { due: addDays(end, 25), least: 1000 } : {});
    }
    // A complete small statement imported twice, with no paired line whose copy could break reciprocity.
    if (offset === 0) {
      const opening = balances.get(credit)!;
      const sample = [line(credit, today, -950, "穗袋杂物 TASSELPOUCH SUNDRIES", { category: "shopping" })];
      statement(credit, today, today, sample);
      const closing = balances.get(credit)!;
      balances.set(credit, opening);
      statement(credit, today, today, sample.map((l) => ({ ...l, id: id() })), true);
      balances.set(credit, closing);
    }
  }
  // Chosen from this demo's own three complete months; whole dollars, never zero.
  const usual = usualOf(store, today);
  for (const [category, scale] of [["groceries", 1.2], ["dining", 1.5], ["shopping", 1]] as const) {
    const amount = usual.find((u) => u.category === category && u.currency === "CAD")?.amount;
    if (amount !== undefined) put("budget", BOOK, { id: id(), category, currency: "CAD", amount: Math.max(100, Math.round(amount * scale / 100) * 100), made: today + "T00:00:00.000Z" });
  }
  for (const account of [chequing, credit, savings]) put("txn", groupOf(account), { ...line(account, today, -425, "手记零用 ENTERED SUNDRY"), category: "other" });
  // One goal on the savings account (C28): $20,000.00, above its balance, by June 30 of next year.
  put("goal", BOOK, { id: id(), name: "应急备用金 · Emergency fund", target: 2000000, account: savings, by: `${Number(today.slice(0, 4)) + 1}-06-30`, made: today + "T00:00:00.000Z" });
}
