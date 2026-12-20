// The same read-only home for the open vault and the invented demo. Figures stay on this device.
import { useEffect, useId, useLayoutEffect, useState } from "preact/hooks";
import { budgetsOf, progressOf } from "../../../src/app/budgets";
import { goalAccounts, goalsOf, progressOf as goalProgressOf, type GoalProgress } from "../../../src/app/goals";
import { accounts, bookOf, imports, txns } from "../../../src/app/ledger";
import { insightsOf, type Insight } from "../../../src/app/insights";
import { overviewData, paceOf, type Flow, type Share } from "../../../src/app/overview";
import type { LinePick } from "../../../src/app/transactions";
import { findRecurring } from "../../../src/core/recurring";
import { shownName } from "../../../src/app/names";
import { summarize } from "../../../src/core/analytics";
import { addDays, addMonths, monthOf, type Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { amountText, moneyText, todayHere, useLang } from "./common";
import { isDemo } from "./room";
import { reminderOf } from "../../../src/app/exports";
import { unsorted } from "../../../src/app/unsorted";
import { reviewDue } from "../../../src/app/review";
import { Bars, Spend, monthName } from "./charts";
import { Wallet, type AccountCard, type Lifted, type MonthCard } from "./Wallet";
import { BudgetMeter, budgetBrief, GoalMeter, goalWords, dayText, percent } from "./meters";
import { Rhythm } from "./pace";
import { WorthCard } from "./Worth";
import { WalletArt } from "./art";
import { MARK, Sign, SIGN, Swatch } from "./glyphs";

/**
 * Whether the home has been drawn since the page was opened: the first time, the wallet comes together (its cards
 * rise into place, the line draws itself, the figure's digits turn up), and after that the home is simply there.
 */
let arrived = false;
/** The home comes in by the wallet's own move from the opening screen (App.tsx): it does not come together again. */
export function arriveQuietly(): void {
  arrived = true;
}
/** Told when the home has drawn what is in the vault (its wallet, or the picture of an empty one). */
let drawnNow: (() => void) | null = null;
/**
 * For the opening move: settled once the home has drawn what is in the vault, or after `ms` whatever it has drawn, so
 * that the move goes from the locked card to the month's card rather than to a page still opening the vault.
 */
export function walletDrawn(ms: number): Promise<void> {
  return new Promise((done) => {
    const end = (): void => {
      clearTimeout(timer);
      drawnNow = null;
      done();
    };
    const timer = setTimeout(end, ms);
    drawnNow = end;
  });
}
/** How long the coming together takes, all of it (styles.css: `.dash-arrive`), after which it is taken away. */
const ARRIVAL = 1600;


/**
 * How many lines nothing has filed yet, and a way into the quick sort: the tray's swatch, the count, why it matters,
 * and a sign that it leads on. Why it matters is the button's description, kept out of its name.
 */
export function SortPrompt({ n, sort, inert = false }: { n: number; sort: () => void; inert?: boolean }) {
  return <WayIn said={t("sortPrompt", { n })} why={t("sortPromptWhy")} go={sort} inert={inert} />;
}

/**
 * A row that leads somewhere from the home: a sign on a quiet swatch (the tray's, by default), what is there, why it
 * matters, and a chevron. Why it matters is the button's description, kept out of its name.
 */
function WayIn({ sign, said, why, go, inert = false }: { sign?: string; said: string; why: string; go: () => void; inert?: boolean }) {
  const id = useId();
  return (
    <button type="button" class="sort-prompt" onClick={go} inert={inert} aria-describedby={id}>
      {sign ? <Sign d={sign} /> : <Swatch category={null} />}
      <span class="sort-prompt-text">
        <span>{said}</span>
        <span id={id} aria-hidden="true">
          {why}
        </span>
      </span>
      <span class="sort-prompt-on" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M9.5 6 15.5 12l-6 6" />
        </svg>
      </span>
    </button>
  );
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

/** Two amounts side by side as bars, each named: what an insight sets against what. */
export function Pair({ a, b, aName, bName, tone }: { a: number; b: number; aName: string; bName: string; tone: string }) {
  const top = Math.max(a, b, 1);
  return (
    <div class="insight-pair" aria-hidden="true">
      {[[aName, a, "is-a"], [bName, b, "is-b"]].map(([name, amount, which]) => (
        <span key={which as string} class={`insight-pair-row ${which} ${tone}`}>
          <span>{name}</span>
          <svg viewBox="0 0 100 6" preserveAspectRatio="none" focusable="false">
            <rect class="insight-pair-track" x={0} y={0} width={100} height={6} />
            <rect class="insight-pair-fill" x={0} y={0} width={Math.max(2, ((amount as number) / top) * 100)} height={6} />
          </svg>
        </span>
      ))}
    </div>
  );
}

/**
 * What one insight looks like at a glance, above the words that say it: its sign, its figure large, and for the ones
 * that set two amounts against each other, the two as bars. All of it is the words again, so it is hidden from screen
 * readers.
 */
function InsightLook({ i, card }: { i: Insight; card: MonthCard | undefined }) {
  const amount = (n: number): string => amountText(n, i.currency);
  switch (i.kind) {
    case "over": case "under": return <>
      <div class="insight-top"><Sign d={SIGN.balance} /><strong class={`insight-figure ${i.kind === "over" ? "is-up" : "is-down"}`} aria-hidden="true">{moneyText(i.kind === "over" ? -i.by : i.by, i.currency)}</strong></div>
      {card && <Pair a={card.income} b={card.spending} aName={t("overviewIn")} bName={t("overviewOut")} tone="is-balance" />}
    </>;
    case "rise": case "fall": {
      const n = i.usual === 0 ? 0 : Math.round(Math.abs(i.now - i.usual) / i.usual * 100);
      return <>
        <div class="insight-top"><Swatch category={i.category} /><strong class={`insight-figure ${i.kind === "rise" ? "is-up" : "is-down"}`} aria-hidden="true">{i.kind === "rise" ? "+" : "−"}{t("overviewPercent", { n })}</strong></div>
        <Pair a={i.now} b={i.usual} aName={t("chartCurrent")} bName={t("insightUsual")} tone={`is-${i.kind}`} />
      </>;
    }
    case "kept": return <div class="insight-top"><Sign d={SIGN.kept} /><strong class="insight-figure is-down" aria-hidden="true">{t("overviewPercent", { n: Math.round(i.share) })}</strong></div>;
    case "recurring": return <div class="insight-top"><Sign d={SIGN.recurring} /><strong class="insight-figure" aria-hidden="true">{amount(i.yearly)}</strong></div>;
  }
}

export function Dashboard({ store, worth, importing, ledger, overview, privacy, budgets, goals, sort, review, spent }: {
  store: Store | null; worth: () => void; importing: () => void; ledger: (account: string | null, card?: Lifted) => void;
  overview: () => void; privacy: () => void; budgets: () => void; goals: () => void; sort?: () => void; review?: (month: string) => void; spent?: (share: LinePick) => void;
}) {
  useLang();
  // the first time the home is drawn since the page was opened, the wallet comes together; then that is taken away
  const [arriving, setArriving] = useState(() => !arrived);
  useEffect(() => {
    arrived = true;
    if (!arriving) return;
    const done = setTimeout(() => setArriving(false), ARRIVAL);
    return () => clearTimeout(done);
  }, []);
  // (drawn with what is in the vault: the opening move may go on)
  useLayoutEffect(() => {
    if (store) drawnNow?.();
  }, [store]);
  // more than five budgets: the rest are shown here, under the first five (the second model's review, finding 4)
  const [allBudgets, setAllBudgets] = useState(false);
  // the wallet fanned out: the rest of the home is set aside (dimmed, and out of reach of the keyboard and the pointer)
  const [fanned, setFanned] = useState(false);
  // (a screen wide enough for the second column: the six months open there)
  const [wide] = useState(() => typeof matchMedia === "function" && matchMedia("(min-width: 1180px)").matches);
  const insightHint = useId();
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
  // The category list opens the whole month's ledger, including any future-dated lines in an imported statement.
  // The wallet and pace above still describe spending through today.
  const monthEnd = addDays(addMonths(first, 1), -1);
  const monthData = store ? overviewData(store, { from: first, to: monthEnd, asOf: today }) : null;
  const monthTotals = monthData ? summarize(monthData.entries, monthData.kindOf) : {};
  const shares = (currency: string, values = totals): Share[] => {
    const total = values[currency];
    if (!total) return [];
    return [...Object.entries(total.byCategory).filter(([id]) => monthData?.kindOf(id) === "expense").map(([category, amount]) => ({ category: category as string | null, amount })), { category: null, amount: total.unsortedOut }]
      .filter((r) => r.amount !== 0).sort((a, b) => b.amount - a.amount || (a.category ?? "").localeCompare(b.category ?? ""));
  };
  const pace = (currency: string, start: Day, end: Day): number[] => {
    return data ? paceOf(data.entries, data.kindOf, currency, start, end) : [];
  };
  const done = store ? imports(store) : [];
  // (C55: what the recurring charges point to in the next 7 days, today included: describing, never advising)
  const coming = data ? findRecurring(data.charges, today).filter((r) => r.active && r.next >= today && r.next <= addDays(today, 7))
    .sort((a, b) => (a.next < b.next ? -1 : a.next > b.next ? 1 : b.typical - a.typical)) : [];
  const own = new Set(store ? bookOf(store).aliases.map((a) => a.name) : []);
  // the lines nothing has filed yet: a way into the quick sort (Sort.tsx)
  const unfiled = store && sort ? unsorted(store).length : 0;
  // last month told, offered in this month's first week (Review.tsx)
  const due = store && review ? reviewDue(store, today) : null;
  // (VAULT-5) the person is reminded to keep an export: with lines in the vault, not in the demo
  const reminder = store && lines.length > 0 && !isDemo() ? reminderOf(store) : null;
  // this month in each currency, day by day against last month (set against it only when last month had spending)
  const cards: MonthCard[] = currencies.map((currency) => {
    const before = history[monthOf(addMonths(first, -1))]?.[currency]?.spending ?? 0;
    const count = lines.filter((l) => l.posted >= first && held.find((a) => a.id === l.account)?.currency === currency).length;
    return {
      currency, spending: totals[currency]?.spending ?? 0, income: totals[currency]?.income ?? 0, net: totals[currency]?.net ?? 0, compare: before > 0,
      current: pace(currency, first, today), previous: pace(currency, addMonths(first, -1), addDays(first, -1)), shares: shares(currency), lines: count,
    };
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
  return <div class={`dashboard${arriving ? " dash-arrive" : ""}`}>
    {store && lines.length === 0 && <div class="dashboard-empty">
      {/* (an empty vault: the wallet as a picture, waiting for its first statement) */}
      <WalletArt />
      <p class="hint">{t("dashEmpty")}</p>
      <button type="button" class="btn btn-primary" onClick={importing}>{t("importFirst")}</button>
      {/* (what it looks like with a statement in it, before bringing one: the demo, made-up figures, in this tab) */}
      {!isDemo() && <a class="link-btn dashboard-demo" href="/demo">{t("dashSeeDemo")}</a>}
    </div>}
    <div class="dash-main">
      {(cards.length > 0 || cardsOf.length > 0) && <Wallet month={month} cards={cards} accounts={cardsOf} ledger={(id, card) => ledger(id, card)} categoryText={categoryText} fanned={fanned} fan={setFanned} />}
      {store && <WorthCard store={store} today={today} open={worth} inert={fanned} />}
      {coming.length > 0 && <section class="panel dashboard-coming" aria-labelledby="dash-coming" inert={fanned}>
        <h2 class="sub" id="dash-coming">{t("dashComing")}</h2>
        <ul class="list">{coming.map((r) => {
          const words = <span class="overview-share-words merchant-words"><span>{shownName(r.merchant, getLang(), own)}</span><span>{r.varies ? t("overviewAbout", { amount: amountText(r.typical, r.currency) }) : amountText(r.typical, r.currency)} · {dayText(r.next, today)}</span></span>;
          return <li class="overview-share" key={`${r.currency}-${r.merchant}-${r.next}`}>
            {spent ? <button type="button" class="share-pick income-pick" aria-describedby="dash-coming-open" onClick={() => spent({ merchant: r.merchant, currency: r.currency })}>
              <span class="income-words">{words}</span>
              <span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>
            </button> : words}
          </li>;
        })}</ul>
        {spent && <span class="sr-only" id="dash-coming-open">{t("recurringOpenHint")}</span>}
      </section>}
      {due && review && <WayIn sign={MARK.month} said={t("reviewPrompt", { month: monthName(due) })} why={t("reviewPromptWhy")} go={() => review(due)} inert={fanned} />}
      {unfiled > 0 && sort && <SortPrompt n={unfiled} sort={sort} inert={fanned} />}
      {currencies.map((currency) => <section class="panel dashboard-spend" key={currency} aria-labelledby={`spend-${currency}`} inert={fanned}>
        <h2 class="sub" id={`spend-${currency}`}>{t("dashWhere")}{many ? ` · ${currency}` : ""}</h2>
        <Spend rows={shares(currency, monthTotals)} total={monthTotals[currency]?.spending ?? 0} currency={currency} categoryText={categoryText} open={spent ? (category) => spent({ month, currency, category }) : undefined} />
        <button type="button" class="btn btn-quiet" onClick={overview}>{t("spendAll")}</button>
      </section>)}
      {cards.map((card) => <section class="panel dashboard-pace" key={card.currency} aria-labelledby={`pace-${card.currency}`} inert={fanned}>
        <h2 class="sub" id={`pace-${card.currency}`}>{t("paceTitle")}{many ? ` · ${card.currency}` : ""}</h2>
        <Rhythm current={card.current} previous={card.previous} month={month} currency={card.currency} />
      </section>)}
      {/* (VAULT-5, C26: the quiet reminder to keep an export, one line under what the month says, C54: not before it) */}
      {reminder && <div class="export-reminder" inert={fanned}>
        <p class="hint">{reminder.kind === "none" ? t("exportNone") : t("exportLast", { n: reminder.days })}</p>
        <button type="button" class="btn btn-quiet" onClick={privacy}>{t("exportRemindButton")}</button>
      </div>}
    </div>
    <div class="dash-side" inert={fanned}>
      {found.length > 0 && <section class="dashboard-insights" aria-labelledby="dashboard-insights">
        <h2 class="sub" id="dashboard-insights">{t("dashInsights")}</h2>
        {/* (each a card of its own: side by side under the finger on a phone, one under another beside the wallet) */}
        {/* (and so the row of cards can be scrolled from the keyboard too: it takes the focus, named by its heading) */}
        <span id={insightHint} class="sr-only">{t("spendOpenHint")}</span>
        <ul class="insight-list insight-cards" tabIndex={0} aria-labelledby="dashboard-insights">{found.map((i, n) => {
          const opens = spent && (i.kind === "rise" || i.kind === "fall");
          const words = <>
            <InsightLook i={i} card={cards.find((c) => c.currency === i.currency)} />
            <p>{insightText(i, categoryText)}</p>
            {many && <p class="hint">{i.currency}</p>}
          </>;
          return <li class={`insight insight-${i.kind}`} key={`${i.currency}-${i.kind}-${n}`}>
            {opens ? <button type="button" class="share-pick insight-pick" aria-describedby={insightHint} onClick={() => spent({ month, currency: i.currency, category: i.category })}>
              {words}<span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>
            </button> : words}
          </li>;
        })}</ul>
      </section>}
      {lines.length > 0 && <section class="panel dashboard-budgets" aria-labelledby="dashboard-budgets">
        <h2 class="sub" id="dashboard-budgets">{t("budgetsTitle")}</h2>
        {progress.length === 0 ? <p class="hint">{t("budgetsEmpty")}</p> : <ul class="list budget-progress">{progress.slice(0, allBudgets ? progress.length : 5).map((p) => {
          const amount = (n: number): string => amountText(n, p.currency);
          return <li class={"budget-progress-row budget-" + p.state} key={p.category + p.currency}>
            <Swatch category={p.category} />
            <div class="overview-share-words"><span class="chart-category">{categoryText(p.category)}</span>{budgetMany && <span class="hint">{p.currency}</span>}</div>
            <p class="budget-spent">{t("budgetsSpent", { spent: amount(p.spent), amount: amount(p.amount) })}</p>
            <BudgetMeter p={p} />
            <p class="budget-words">{budgetBrief(p)}</p>
          </li>;
        })}</ul>}
        {progress.length > 0 && <p class="hint budget-tick-hint">{t("budgetsTick")}</p>}
        {progress.length > 5 && <button type="button" class="btn btn-quiet" aria-expanded={allBudgets} onClick={() => setAllBudgets((all) => !all)}>{t(allBudgets ? "budgetsFewer" : "budgetsAll", { n: progress.length })}</button>}
        <button type="button" class="btn btn-quiet" onClick={budgets}>{t(progress.length ? "budgetsChange" : "budgetsSet")}</button>
      </section>}
      {lines.length > 0 && goalHeld.length > 0 && <section class="panel dashboard-goals" aria-labelledby="dashboard-goals">
        <h2 class="sub" id="dashboard-goals">{t("goalsTitle")}</h2>
        {goalRows.length === 0 ? <p class="hint">{t("goalsEmpty")}</p> : <ul class="list goal-progress">{goalRows.map(({ goal, p }) => {
          const amount = (n: number): string => amountText(n, p.currency);
          return <li class={"goal-progress-row goal-" + p.state} key={goal.id}>
            <p class="goal-progress-name">{goal.name}</p>
            {p.state !== "none" && <strong class="goal-progress-share" aria-hidden="true">{percent(p.saved, p.target)}</strong>}
            {p.state !== "none" && <p class="goal-progress-saved">{t("goalsSaved", { saved: amount(p.saved), target: amount(p.target) })}</p>}
            {p.state !== "none" && <GoalMeter p={p} />}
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
