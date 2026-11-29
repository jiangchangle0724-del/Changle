// The same read-only home for the open vault and the invented demo. Figures stay on this device.
import { useState } from "preact/hooks";
import { budgetsOf, progressOf } from "../../../src/app/budgets";
import { goalAccounts, goalsOf, progressOf as goalProgressOf, type GoalProgress } from "../../../src/app/goals";
import { accounts, bookOf, imports, txns } from "../../../src/app/ledger";
import { insightsOf, type Insight } from "../../../src/app/insights";
import { overviewData, paceOf, type Flow, type Share } from "../../../src/app/overview";
import { summarize } from "../../../src/core/analytics";
import { addDays, addMonths, monthOf, type Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { amountText, todayHere, useLang } from "./common";
import { isDemo } from "./room";
import { reminderOf } from "../../../src/app/exports";
import { Bars, categoryClass, Pace, Spend } from "./charts";
import { Wallet, type AccountCard, type Lifted, type MonthCard } from "./Wallet";
import { dayText } from "./Goals";

/** What a goal's line under its bar says: how far is left, by its day or not, in the person's own numbers. */
function goalWords(p: GoalProgress, today: Day): string {
  const amount = (n: number): string => amountText(n, p.currency);
  switch (p.state) {
    case "none": return t("goalsNoBalance");
    case "reached": return t("goalsReached");
    case "open": return t("goalsLeft", { left: amount(p.left) });
    case "past": return t("goalsPast", { day: dayText(p.by, today), left: amount(p.left) });
    case "plan": return t("goalsPlan", { day: dayText(p.by, today), left: amount(p.left), perMonth: amount(p.perMonth) });
  }
}

function insightText(i: Insight, categoryText: (id: string | null) => string): string {
  const amount = (n: number): string => amountText(n, i.currency);
  switch (i.kind) {
    case "over": case "under": return t(i.kind === "over" ? "dashOver" : "dashUnder", { amount: amount(i.by) });
    case "rise": case "fall": return t(i.kind === "rise" ? "dashRise" : "dashFall", {
      category: categoryText(i.category), now: amount(i.now), usual: amount(i.usual), n: i.usual === 0 ? 0 : Math.round(Math.abs(i.now - i.usual) / i.usual * 100),
    });
    case "kept": return t("dashKept", { n: Math.round(i.share), months: i.months });
    case "recurring": return t("dashRecurring", { amount: amount(i.yearly), n: i.count });
  }
}

export function Dashboard({ store, importing, ledger, overview, privacy, budgets, goals }: {
  store: Store | null; importing: () => void; ledger: (account: string | null, card?: Lifted) => void;
  overview: () => void; privacy: () => void; budgets: () => void; goals: () => void;
}) {
  useLang();
  // more than five budgets: the rest are shown here, under the first five (the second model's review, finding 4)
  const [allBudgets, setAllBudgets] = useState(false);
  // the wallet fanned out: the rest of the home is set aside (dimmed, and out of reach of the keyboard and the pointer)
  const [fanned, setFanned] = useState(false);
  // (a screen wide enough for the second column: the six months open there)
  const [wide] = useState(() => typeof matchMedia === "function" && matchMedia("(min-width: 1180px)").matches);
  const today = todayHere();
  const month = monthOf(today), first = `${month}-01`;
  const held = store ? accounts(store).filter((a) => !a.closed) : [];
  const kept = new Set(held.map((a) => a.id));
  const lines = store ? txns(store).filter((l) => kept.has(l.account) && l.posted <= today) : [];
  const book = store ? bookOf(store) : null;
  const categoryText = (id: string | null): string => {
    const c = book?.categories.find((c) => c.id === id);
    return c ? getLang() === "zh" ? c.zh : c.en : t("overviewUnsorted");
  };
  const data = store && lines.length ? overviewData(store, { from: addMonths(first, -14), to: today, asOf: today }) : null;
  const totals = data ? summarize(data.entries, data.kindOf, { from: first, to: today }) : {};
  const currencies = [...new Set(lines.map((l) => held.find((a) => a.id === l.account)!.currency))].sort();
  // the currency is named only when there is more than one (review)
  const many = currencies.length > 1;
  const found = store && lines.length ? insightsOf(store, today).slice(0, 4) : [];
  const progress = store ? progressOf(budgetsOf(store), totals, today) : [];
  const budgetMany = new Set([...currencies, ...progress.map((p) => p.currency)]).size > 1;
  const goalHeld = store ? goalAccounts(store) : [];
  const goalRows = store ? goalsOf(store).map((goal) => ({ goal, p: goalProgressOf(goal, store, today) })) : [];
  const history: Record<string, ReturnType<typeof summarize>> = {};
  if (data) for (let n = -5; n <= 0; n++) {
    const start = addMonths(first, n), end = n === 0 ? today : addDays(addMonths(start, 1), -1);
    history[monthOf(start)] = summarize(data.entries, data.kindOf, { from: start, to: end });
  }
  const shares = (currency: string): Share[] => {
    const total = totals[currency];
    if (!total) return [];
    return [...Object.entries(total.byCategory).filter(([id]) => data?.kindOf(id) === "expense").map(([category, amount]) => ({ category: category as string | null, amount })), { category: null, amount: total.unsortedOut }]
      .filter((r) => r.amount !== 0).sort((a, b) => b.amount - a.amount || (a.category ?? "").localeCompare(b.category ?? ""));
  };
  const pace = (currency: string, start: Day, end: Day): number[] => {
    return data ? paceOf(data.entries, data.kindOf, currency, start, end) : [];
  };
  const done = store ? imports(store) : [];
  // (VAULT-5) the person is reminded to keep an export: with lines in the vault, not in the demo
  const reminder = store && lines.length > 0 && !isDemo() ? reminderOf(store) : null;
  // this month in each currency, against the same day of last month (none when last month had nothing to set it against)
  const cards: MonthCard[] = currencies.map((currency) => {
    const now = pace(currency, first, today), then = pace(currency, addMonths(first, -1), addDays(first, -1));
    const before = history[monthOf(addMonths(first, -1))]?.[currency]?.spending ?? 0;
    const lastDay = then[Math.min(now.length, then.length) - 1];
    const ahead = before > 0 && now.length > 0 && lastDay !== undefined ? (now.at(-1) ?? 0) - lastDay : null;
    const count = lines.filter((l) => l.posted >= first && held.find((a) => a.id === l.account)?.currency === currency).length;
    return { currency, spending: totals[currency]?.spending ?? 0, income: totals[currency]?.income ?? 0, net: totals[currency]?.net ?? 0, ahead, shares: shares(currency), lines: count };
  });
  // this month's spending on one account, in its currency, counted as the month's card counts it (moves between accounts left out, refunds taken off)
  const spentOn = (a: (typeof held)[number]): number => {
    if (!store) return 0;
    const source = txns(store, a.id).filter((l) => l.posted >= first && l.posted <= today).map((txn) => ({ txn, currency: a.currency }));
    if (source.length === 0) return 0;
    const own = overviewData(store, { from: first, to: today, asOf: today }, source);
    return summarize(own.entries, own.kindOf, { from: first, to: today })[a.currency]?.spending ?? 0;
  };
  const cardsOf: AccountCard[] = held.map((a) => {
    const last = done.filter((i) => i.account === a.id).map((i) => i.at).sort().at(-1);
    return { id: a.id, name: a.name, kind: a.kind, currency: a.currency, lines: store ? txns(store, a.id).length : 0, ...(last ? { last } : {}), spent: spentOn(a) };
  });
  return <div class="dashboard">
    {store && lines.length === 0 && <div class="dashboard-empty">
      <p class="hint">{t("dashEmpty")}</p>
      <button type="button" class="btn btn-primary" onClick={importing}>{t("importFirst")}</button>
    </div>}
    <div class="dash-main">
      {(cards.length > 0 || cardsOf.length > 0) && <Wallet month={month} cards={cards} accounts={cardsOf} ledger={(id, card) => ledger(id, card)} categoryText={categoryText} fanned={fanned} fan={setFanned} />}
      {/* (VAULT-5, C26: the quiet reminder to keep an export sits right under the month's card) */}
      {reminder && <div class="export-reminder" inert={fanned}>
        <p class="hint">{reminder.kind === "none" ? t("exportNone") : t("exportLast", { n: reminder.days })}</p>
        <button type="button" class="btn btn-quiet" onClick={privacy}>{t("exportRemindButton")}</button>
      </div>}
      {currencies.map((currency) => <section class="panel dashboard-spend" key={currency} aria-labelledby={`spend-${currency}`} inert={fanned}>
        <h2 class="sub" id={`spend-${currency}`}>{t("dashWhere")}{many ? ` · ${currency}` : ""}</h2>
        <Spend rows={shares(currency)} total={totals[currency]?.spending ?? 0} currency={currency} categoryText={categoryText} />
        <button type="button" class="btn btn-quiet" onClick={overview}>{t("spendAll")}</button>
      </section>)}
      {currencies.map((currency) => <section class="panel dashboard-pace" key={currency} aria-labelledby={`pace-${currency}`} inert={fanned}>
        <h2 class="sub" id={`pace-${currency}`}>{t("paceTitle")}{many ? ` · ${currency}` : ""}</h2>
        <Pace currency={currency} current={pace(currency, first, today)} previous={pace(currency, addMonths(first, -1), addDays(first, -1))} />
      </section>)}
    </div>
    <div class="dash-side" inert={fanned}>
      {found.length > 0 && <section class="panel dashboard-insights" aria-labelledby="dashboard-insights">
        <h2 class="sub" id="dashboard-insights">{t("dashInsights")}</h2>
        {/* (the first in sight; the rest folded under a line that says how many, so the home stays short on a phone) */}
        <ul class="insight-list">{found.slice(0, 1).map((i, n) => <li key={`${i.currency}-${i.kind}-${n}`}><p>{insightText(i, categoryText)}</p>{many && <p class="hint">{i.currency}</p>}</li>)}</ul>
        {found.length > 1 && <details class="chart-details insight-more"><summary>{t("insightsMore", { n: found.length - 1 })}</summary>
          <ul class="insight-list">{found.slice(1).map((i, n) => <li key={`${i.currency}-${i.kind}-${n + 1}`}><p>{insightText(i, categoryText)}</p>{many && <p class="hint">{i.currency}</p>}</li>)}</ul>
        </details>}
      </section>}
      {lines.length > 0 && <section class="panel dashboard-budgets" aria-labelledby="dashboard-budgets">
        <h2 class="sub" id="dashboard-budgets">{t("budgetsTitle")}</h2>
        {progress.length === 0 ? <p class="hint">{t("budgetsEmpty")}</p> : <ul class="list budget-progress">{progress.slice(0, allBudgets ? progress.length : 5).map((p) => {
          const amount = (n: number): string => amountText(n, p.currency);
          const words = p.state === "over" ? t("budgetsOver", { amount: amount(-p.left) }) : p.state === "ahead" ? t("budgetsAhead", { left: amount(p.left), extra: amount(p.spent - p.expected) }) : t("budgetsWithin", { left: amount(p.left) });
          const marker = p.expected / p.amount * 100;
          return <li class={"budget-progress-row budget-" + p.state} key={p.category + p.currency}>
            <div class="overview-share-words"><span class="chart-category"><span class={"chart-key " + categoryClass(p.category)} aria-hidden="true" />{categoryText(p.category)}</span>{budgetMany && <span class="hint">{p.currency}</span>}</div>
            <p>{t("budgetsSpent", { spent: amount(p.spent), amount: amount(p.amount) })}</p>
            <svg class="budget-meter" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <rect class="budget-track" x={0} y={2} width={100} height={8} />
              <rect class="budget-used" x={0} y={2} width={Math.min(100, p.spent / p.amount * 100)} height={8} />
              <line class="budget-expected" x1={marker} x2={marker} y1={0} y2={12} />
            </svg>
            <p class="hint">{words}</p>
          </li>;
        })}</ul>}
        {progress.length > 5 && <button type="button" class="btn btn-quiet" aria-expanded={allBudgets} onClick={() => setAllBudgets((all) => !all)}>{t(allBudgets ? "budgetsFewer" : "budgetsAll", { n: progress.length })}</button>}
        <button type="button" class="btn btn-quiet" onClick={budgets}>{t(progress.length ? "budgetsChange" : "budgetsSet")}</button>
      </section>}
      {lines.length > 0 && goalHeld.length > 0 && <section class="panel dashboard-goals" aria-labelledby="dashboard-goals">
        <h2 class="sub" id="dashboard-goals">{t("goalsTitle")}</h2>
        {goalRows.length === 0 ? <p class="hint">{t("goalsEmpty")}</p> : <ul class="list goal-progress">{goalRows.map(({ goal, p }) => {
          const amount = (n: number): string => amountText(n, p.currency);
          const share = p.state === "none" ? 0 : Math.max(0, Math.min(100, p.saved / p.target * 100));
          return <li class={"goal-progress-row goal-" + p.state} key={goal.id}>
            <p class="goal-progress-name">{goal.name}</p>
            {p.state !== "none" && <p>{t("goalsSaved", { saved: amount(p.saved), target: amount(p.target) })}</p>}
            {p.state !== "none" && <svg class="budget-meter goal-meter" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <rect class="budget-track" x={0} y={2} width={100} height={8} />
              <rect class="goal-saved" x={0} y={2} width={share} height={8} />
            </svg>}
            {p.state !== "none" && <p class="hint">{t("goalsAsOf", { day: dayText(p.asOf, today) })}</p>}
            <p class="hint">{goalWords(p, today)}</p>
          </li>;
        })}</ul>}
        <button type="button" class="btn btn-quiet" onClick={goals}>{t(goalRows.length ? "goalsChange" : "goalsSet")}</button>
      </section>}
      {currencies.map((currency) => {
        const rows: Flow[] = Object.entries(history).map(([month, values]) => ({ month, income: values[currency]?.income ?? 0, spending: values[currency]?.spending ?? 0, net: values[currency]?.net ?? 0 }));
        // (open beside the rest on a wide screen; folded under its heading on a phone, where the home would run long)
        return <details class="panel dashboard-flow dash-fold" key={currency} open={wide}><summary><h2 class="sub">{t("dashFlow")}{many ? ` · ${currency}` : ""}</h2></summary><Bars rows={rows} currency={currency} folded /></details>;
      })}
    </div>
  </div>;
}
