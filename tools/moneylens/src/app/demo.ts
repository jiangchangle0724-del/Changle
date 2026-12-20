// Invented throughout (SEC-12). No clock, random values, browser storage or network here.
import { addDays, addMonths, type Day } from "../core/dates";
import { base64url } from "../core/ids";
import type { Txn } from "../core/model";
import type { Value } from "../vault/records";
import type { Store } from "../vault/sync";
import { usualOf } from "./budgets";
import { BOOK, groupOf } from "./ledger";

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
  for (const [account, kind, name] of [
    [chequing, "chequing", "演示支票 · Demo chequing"],
    [credit, "credit", "演示信用卡 · Demo credit card"],
    [savings, "savings", "演示储蓄 · Demo savings"],
  ]) put("account", BOOK, { id: account!, kind: kind!, name: name!, currency: "CAD" });
  put("rule", BOOK, { id: id(), text: "绒云 Rufflecloud", category: "subscriptions", made: `${today}T00:00:00.000Z` });
  put("alias", BOOK, { id: id(), phrase: "芽灯 Sproutlamp", name: "芽灯 · Sproutlamp", category: "groceries" });

  type Line = Txn & { pairKind?: "transfer" | "card-payment" };
  const line = (account: string, posted: Day, amount: number, description: string, extra: Partial<Line> = {}): Line =>
    ({ id: id(), account, posted, amount, description, ...extra });
  // Even after six months of payments, the sample card still has money owing.
  const balances = new Map([[chequing, 650000], [credit, -345000], [savings, 1200000]]);
  const statement = (account: string, from: Day, to: Day, lines: Line[], duplicate = false): void => {
    const importId = id();
    const opening = balances.get(account)!;
    const closing = opening + lines.reduce((sum, l) => sum + l.amount, 0);
    put("import", BOOK, { id: importId, account, parser: "demo-csv", at: `${to}T00:00:00.000Z`, from, to, lines: lines.length, duplicates: 0, reconciliation: "reconciled", opening, closing });
    for (const l of lines) put("txn", groupOf(account), { ...l, importId, parser: "demo-csv" });
    // A second copy of the very same statement retains its stated balances, rather than inventing a second debit.
    if (!duplicate) balances.set(account, closing);
  };

  const first = `${today.slice(0, 7)}-01`;
  // One older statement is necessary evidence for the yearly detector (two charges 355–375 days apart).
  const yearlyDay = addMonths(first, -12);
  statement(credit, yearlyDay, yearlyDay, [line(credit, yearlyDay, -7200, "苔盒年费 · Mossparcel annual", { category: "subscriptions" })]);
  // six months, so that the overview's months before the chosen one are all there (review)
  for (let offset = -5; offset <= 0; offset++) {
    const start = addMonths(first, offset);
    const end = offset === 0 ? today : addDays(addMonths(start, 1), -1);
    const day = (n: number): Day => `${start.slice(0, 7)}-${String(n).padStart(2, "0")}`;
    const bank: Line[] = [], card: Line[] = [], saved: Line[] = [];
    const add = (into: Line[], account: string, n: number, amount: number, text: string, extra: Partial<Line> = {}): void => {
      if (day(n) <= end) into.push(line(account, day(n), amount, text, extra));
    };
    add(bank, chequing, 1, 245000, "云砾工坊工资 · Cloudpebble pay", { category: "pay" });
    add(bank, chequing, 15, 245000, "云砾工坊工资 · Cloudpebble pay", { category: "pay" });
    add(bank, chequing, 1, -175000, "月窝房租 · Moonburrow rent", { category: "housing" });
    add(bank, chequing, 2, -5600, "纸轨通勤 · Paperrail transit", { category: "transport" });
    add(bank, chequing, 1, -(4800 + (offset + 5) * 500), "萤线电话 · Glowthread phone", { category: "utilities" });
    add(card, credit, 1, -1299, "绒云 Rufflecloud", {});
    add(card, credit, 1, -699, "铃蕨音乐 · Bellfern music", { category: "subscriptions" });
    if (offset === 0) add(card, credit, 1, -7200, "苔盒年费 · Mossparcel annual", { category: "subscriptions" });
    add(card, credit, 3, -8640 - offset * 317, "芽灯 Sproutlamp", {});
    add(card, credit, 8, -3650 - offset * 117, "绒勺小馆 · Velvetspoon meal", { category: "dining" });
    add(card, credit, 18, -6420 + offset * 213, "芽灯 Sproutlamp", {});
    // The split is on day one of the current month, so even a demo opened on the first has one to inspect.
    if (offset === 0) add(card, credit, 1, -5000, "风袋杂货 · Windpouch basket", { splits: [{ category: "groceries", amount: -3200 }, { category: "shopping", amount: -1800 }], note: "分开记下食物和家用品 · Food and household items kept apart" });
    add(card, credit, 12, 1800, "绒勺退款 · Velvetspoon refund", { category: "dining" });
    for (const [other, into, amount, pairKind, description] of [
      [credit, card, 60000, "card-payment", "演示还卡 · Demo card payment"],
      [savings, saved, 35000, "transfer", "演示存钱 · Demo savings move"],
    ] as const) {
      const a = line(chequing, day(1), -amount, description, { pairKind });
      const b = line(other, day(1), amount, description, { pairKind, pair: a.id });
      a.pair = b.id;
      bank.push(a); into.push(b);
    }
    add(saved, savings, 1, 235 + offset * 7, "演示利息 · Demo interest", { category: "interest" });
    for (const [account, lines] of [[chequing, bank], [credit, card], [savings, saved]] as const) {
      lines.sort((a, b) => a.posted.localeCompare(b.posted) || a.id.localeCompare(b.id));
      statement(account, start, end, lines);
    }
    // A complete small statement imported twice, with no paired line whose copy could break reciprocity.
    if (offset === 0) {
      const opening = balances.get(credit)!;
      const sample = [line(credit, today, -950, "穗袋杂物 · Tasselpouch sundries", { category: "shopping" })];
      statement(credit, today, today, sample);
      const closing = balances.get(credit)!;
      balances.set(credit, opening);
      statement(credit, today, today, sample.map((l) => ({ ...l, id: id() })), true);
      balances.set(credit, closing);
    }
  }
  // Chosen from this demo's own three complete months; whole dollars, never zero.
  const usual = usualOf(store, today);
  for (const [category, scale] of [["housing", 0.8], ["groceries", 1], ["utilities", 1.2]] as const) {
    const amount = usual.find((u) => u.category === category && u.currency === "CAD")?.amount;
    if (amount !== undefined) put("budget", BOOK, { id: id(), category, currency: "CAD", amount: Math.max(100, Math.round(amount * scale / 100) * 100), made: today + "T00:00:00.000Z" });
  }
  for (const account of [chequing, credit, savings]) put("txn", groupOf(account), { ...line(account, today, -425, "手记零用 · Entered sundry"), category: "other" });
  // One goal on the savings account (C28): $20,000.00, above its balance, by June 30 of next year.
  put("goal", BOOK, { id: id(), name: "应急备用金 · Emergency fund", target: 2000000, account: savings, by: `${Number(today.slice(0, 4)) + 1}-06-30`, made: today + "T00:00:00.000Z" });
}
