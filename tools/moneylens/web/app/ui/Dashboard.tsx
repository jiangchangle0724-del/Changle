// The same home for the open vault and the invented demo (2026-12-21: one glance, then what to do about it). The month
// leads: its figure, how it stands and the months before it. Then what there is to do, the accounts, what is left and
// what lands next, where the month went, the budgets and goals, and what the records show. Everything is worked out
// once (src/app/home.ts); choosing another month only draws again.
import type { ComponentChildren } from "preact";
import { useContext, useEffect, useId, useMemo, useRef, useState } from "preact/hooks";
import { reminderOf, taxSaved } from "../../../src/app/exports";
import { homeOf } from "../../../src/app/home";
import { BOOK, txns } from "../../../src/app/ledger";
import { tellingOf } from "../../../src/app/onemoney";
import { storyYear } from "../../../src/app/storyyear";
import { taxSeason } from "../../../src/app/taxseason";
import { reviewDue } from "../../../src/app/reviewDue";
import type { StatementDue } from "../../../src/app/statements";
import { unsorted } from "../../../src/app/unsorted";
import { CARD_PAYMENT } from "../../../src/core/classify";
import { daysBetween } from "../../../src/core/dates";
import { newId } from "../../../src/core/ids";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../first-words";
import { Accounts, cardOf, type Lifted } from "./Accounts";
import { Ahead } from "./Ahead";
import { Spend, monthName, monthSaid } from "./charts";
import { amountText, todayHere, useLang, WaysTo } from "./common";
import { DoorArt } from "./art";
import { Chevron, MARK, Sign, signOf, Swatch } from "./glyphs";
import { askedLast, type LedgerPick } from "./ledger-shared";
import { heldName } from "./MerchantName";
import { dayText, useSpendBars } from "./meters";
import { MonthCard } from "./MonthCard";
import { Plans } from "./Plans";
import { standalone } from "./install";
import { isDemo, useRates } from "./room";
import { screen } from "./screen";
import { parted } from "./sentence";

/**
 * Whether the home has been drawn since the page was opened: the first time, it comes together (its first card rises
 * into place, the bars grow, the figure's digits turn up), and after that the home is simply there.
 */
let arrived = false;
/** How long the coming together takes, all of it (styles.css: `.dash-arrive`), after which it is taken away. */
const ARRIVAL = 1600;

const PLUS = "M12 5v14M5 12h14";

/** How to begin, with nothing in the vault yet. */
/** A row that leads somewhere: a sign (the tray's, by default), what is there, why it matters, and a chevron. Why it
 * matters is the button's description, kept out of its name. */
export function WayIn({ sign, said, why, go }: { sign?: string; said: string; why: string; go: () => void }) {
  const id = useId();
  return (
    <button type="button" class="sort-prompt" onClick={go} aria-describedby={id}>
      {sign ? <Sign d={sign} /> : <Swatch category={null} />}
      <span class="sort-prompt-text">
        <span>{parted(said)}</span>
        <span id={id} aria-hidden="true">{parted(why)}</span>
      </span>
      <Chevron />
    </button>
  );
}

/** How many lines nothing has filed yet, and a way into the quick sort (the transactions show it too). */
export function SortPrompt({ n, sort }: { n: number; sort: () => void }) {
  return <WayIn said={t("sortPrompt", { n })} why={t("sortPromptWhy")} go={sort} />;
}

// The findings' own rows and type, with nothing in them yet, so that what is under them does not move when they come.
export function InsightSkeleton() {
  return <section class="panel dashboard-insights" aria-busy="true" aria-hidden="true">
    <div class="panel-head"><h2 class="sub">{t("dashInsights")}</h2></div>
    <ul class="insight-lines">{[0, 1, 2].map((i) => <li key={i}><span class="insight-pick"><span class="swatch swatch-plain" /><span class="insight-words"><span class="skeleton" /></span></span></li>)}</ul>
  </section>;
}

/** The look around: it lies over whichever screen there is (App.tsx, Demo.tsx). */
export const Tour = screen(() => import("./Tour"), "Tour", (m) => m.Tour, null, () => null, true);
const First = screen(() => import("./First"), "First", (m) => m.First, null, () => <div class="skeleton" aria-hidden="true" />);
const Noticed = screen(() => import("./Insights"), "Insights", (m) => m.Noticed, null, InsightSkeleton);
const MoneyNote = screen(() => import("./Money"), "Money", (m) => m.MoneyNote, null, () => <p class="hint" aria-hidden="true">{"\u00a0"}</p>);
const PullSync = screen(() => import("./PullSync"), "PullSync", (m) => m.PullSync, null, () => null, true);
const Ask = screen(() => import("./Ask"), "Ask", (m) => m.Ask, "askTitle");
export const Enter = screen(() => import("./Enter"), "Enter", (m) => m.Enter, "ledgerEnter");
/** A receipt's picture, in that sheet. (Named here, where what it needs is loaded already: there, it would part the first download in two.) */
export const Receipt = screen(() => import("./Receipt"), "Receipt", (m) => m.Receipt, null, () => <p class="hint" role="status">{t("working")}</p>);
export const Year = screen(() => import("./Year"), "Year", (m) => m.Year, "reportTitle");

/**
 * What a button that opens a sheet needs. The sheet's code comes the first time it is asked for, from the moment the
 * finger is down (it isn't warmed with the tabs); the screen stays as it is until then, with no page's outline drawn
 * into the middle of it.
 */
function useSheetButton(sheet: { preload: () => Promise<void> }, open: () => void) {
  const [coming, setComing] = useState(false);
  const fetched = () => sheet.preload().catch(() => {});
  return {
    type: "button", "aria-haspopup": "dialog", "aria-busy": coming, onPointerDown: fetched,
    onClick: () => { setComing(true); void fetched().then(() => { setComing(false); open(); }); },
  } as const;
}

/** A way to write a line down by hand: a pill on the home and over the transactions, or a row that says why (the import page). */
export function EnterEntry({ store, initial, saved, changed, row }: Omit<Parameters<typeof Enter>[0], "back"> & { row?: { said: string; why: string } }) {
  // (counted: while it still says what was written down last, a press is for the next one)
  const [open, setOpen] = useState(0), button = useSheetButton(Enter, () => setOpen((n) => n + 1));
  return <>
    {row ? <WayIn sign={PLUS} {...row} go={button.onClick} />
      : <button {...button} class="ask-entry is-small" aria-label={t("ledgerEnter")}><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={PLUS} /></svg><span class="ask-name">{t("enterShort")}</span></button>}
    {open > 0 && <Enter key={open} store={store} initial={initial} saved={saved} changed={changed} back={() => setOpen(0)} />}
  </>;
}

/** Shared by the home (`small`, beside its heading) and Transactions. */
export function AskEntry({ store, vault, spent, changed, small = false }: { store: Store; vault: OpenVault; spent: (pick: LedgerPick) => void; changed: () => void; small?: boolean }) {
  // (the question it opens with: none, or the one whose lines the person has just come back from)
  const [open, setOpen] = useState<string | null>(() => askedLast.take(vault) ?? null);
  return <>
    <button {...useSheetButton(Ask, () => setOpen(""))} class={small ? "ask-entry is-small" : "ask-entry"}>
      <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 19 3.5 21l1-5A9 9 0 1 1 8 19ZM9.5 8.5a2.6 2.6 0 1 1 4 2.2Q12 11.6 12 13M12 16h.01" />
      </svg>
      <span class="ask-name">{t("askTitle")}</span>
      {!small && <span aria-hidden="true">{t("askPrompt")}</span>}
    </button>
    {open !== null && <Ask store={store} vault={vault} first={open} spent={spent} changed={changed} back={() => setOpen(null)} />}
  </>;
}

/** What there is to do at once, beside the home's hello: write a line down, and ask (once there is something to ask about). */
export function HomeWays({ store, vault, spent, changed }: { store: Store; vault: OpenVault; spent: (pick: LedgerPick) => void; changed: () => void }) {
  return <div class="home-ways">
    <EnterEntry store={store} changed={changed} />
    {txns(store).length > 0 && <AskEntry store={store} vault={vault} spent={spent} changed={changed} small />}
  </div>;
}

/** A card is among what there is to do from a week before its last day on. */
const SOON = 8;

/** The month the person last chose on the home, for coming back to it from a screen laid over it. No amounts. */
let chosen: { vault: string; currency?: string; month?: string } | null = null;

export function Dashboard({ store, coming, vault, worth, importing, ledger, overview, privacy, budgets, goals, sort, review, spent, calendar, taxes, invite, toured }: {
  store: Store | null; vault: OpenVault; worth: () => void; importing: () => void; ledger: (account: string | null, card?: Lifted) => void;
  overview: (month?: string) => void; privacy: () => void; budgets: () => void; goals: () => void; sort?: () => void; review?: (month: string) => void; spent?: (share: LedgerPick) => void;
  /** A new device is still fetching the vault: nothing in it yet says nothing about it. */
  coming?: boolean;
  /** C77: the month's calendar of pay and bills */
  calendar?: () => void;
  /** What is for a year's tax return, on its report (TaxTime.tsx). */
  taxes?: (year: string) => void;
  /** That somebody was shown round was noted: to be kept and sent. */
  toured?: () => void;
  /** What we would like to ask the person, now and then: under all there is of their own money. It comes late, too: last, it moves nothing. */
  invite?: ComponentChildren;
}) {
  useLang();
  const [arriving, setArriving] = useState(() => !arrived);
  useEffect(() => {
    arrived = true;
    if (!arriving) return;
    const done = setTimeout(() => setArriving(false), ARRIVAL);
    return () => clearTimeout(done);
  }, []);
  const to = useContext(WaysTo), something = !!store && !coming && txns(store).length > 0;
  // The first time there is something to see, somebody is shown round (Tour.tsx), and that is kept: once, on whichever device.
  // The demo does so where a link asks for it.
  useEffect(() => {
    if (!something || (isDemo() ? location.hash !== "#tour" : store!.list("notice").some((n) => n.toured))) return;
    let soon = 0;
    // (not over something they opened meanwhile)
    const start = (): void => {
      if (document.querySelector("dialog[open]")) return wait(1000);
      if (isDemo()) history.replaceState(history.state, "", location.pathname);
      else if (store!.add("notice", BOOK, { id: newId(), toured: true }).ok) toured?.();
      to("tour");
    };
    const wait = (ms: number): void => void (soon = window.setTimeout(() => void Tour.preload().then(() => soon && start(), () => undefined), ms));
    wait(ARRIVAL + 600);
    return () => { clearTimeout(soon); soon = 0; };
  }, [something]);
  // (a screen wide enough for the second column has room for a year of months)
  const [wide] = useState(() => typeof matchMedia === "function" && matchMedia("(min-width: 1180px)").matches);
  const today = todayHere();
  const [kept, keep] = useState(() => chosen?.vault === vault.id ? chosen : { vault: vault.id });
  const choose = (next: { currency?: string; month?: string }): void => keep(chosen = { vault: vault.id, ...next });
  // `changes`: the records changed (an import, a category, a sync), so everything is worked out again
  // (and `telling`: exchange rates came, or are gone by another way: onemoney.ts)
  const telling = store && tellingOf(store);
  const home = useMemo(() => store && homeOf(store, today, wide ? 12 : 6), [store, store?.changes, telling, today, wide]);
  const unfiled = useMemo(() => store && sort ? unsorted(store).length : 0, [store, store?.changes]);
  const root = useRef<HTMLDivElement>(null);
  useSpendBars(root);
  const [told, tell] = useState(false), yearly = useSheetButton(Year, () => tell(true));
  const [, redraw] = useState(0);
  // (a line of where the money went, under the mouse: its petals come forward)
  const [pointed, point] = useState<string | null>(null);
  useRates(store);
  if (!store || !home) return <div class="dashboard" />;

  const zh = getLang() === "zh";
  const categoryText = (id: string | null): string => {
    const c = home.categories.find((c) => c.id === id);
    return c ? zh ? c.zh : c.en : t("overviewUnsorted");
  };
  const many = home.months.length > 1;
  const of = home.months.find((m) => m.currency === kept.currency) ?? home.months[0];
  const currency = of?.currency ?? "";
  const month = of && (of.months.some((m) => m.month === kept.month) ? kept.month! : of.first);
  const shown = of?.months.find((m) => m.month === month);
  const shares = shown?.shares ?? [], total = shown ? shares.reduce((sum, s) => sum + s.amount, 0) : 0;
  const left = home.lefts.find((l) => l.currency === currency), items = home.ahead.find((a) => a.currency === currency)?.items ?? [];
  // what there is to do, the most pressing first
  const ready = home.statements.filter((s) => s.missing.length > 0 || s.behind);
  const readyOf = (s: StatementDue): string => {
    const name = heldName(home.accounts.find((a) => a.id === s.account)?.name ?? ""), day = dayText(s.missing[0] ?? s.last, today);
    return s.missing.length > 1 ? t("todoSince", { name, day, n: s.missing.length }) : t("todoOne", { name, day });
  };
  const due = review ? reviewDue(store, today) : null;
  // (around the turn of the year, once there is enough of it to tell)
  const year = storyYear(today), tale = year && of && of.months.filter((m) => m.month.startsWith(year) && m.lines > 9).length > 1 ? year : null;
  // (from February to the end of April, until its table has been saved)
  const filing = taxes ? taxSeason(today) : null, filed = filing && of?.months.some((m) => m.month.startsWith(filing) && m.lines > 9) && !taxSaved(store, filing) ? filing : null;
  // (a card that has to be paid within days: its last one is no day to find out)
  const paying = home.accounts.flatMap((a, i) => (a.pay && daysBetween(today, a.pay.by) < SOON ? [{ a, i, pay: a.pay }] : [])).sort((x, y) => x.pay.by.localeCompare(y.pay.by)), first = paying[0];
  const payment = ({ pay, a }: (typeof paying)[number], key: "todoPay" | "cardPay"): string => t(key, { name: heldName(a.name), day: dayText(pay.by, today), amount: amountText(pay.left, pay.currency) });
  // (VAULT-5) the person is reminded to keep an export: with lines in the vault, not in the demo
  const reminder = home.lines > 0 && !isDemo() ? reminderOf(store) : null;
  const todo = [
    first && { key: "pay", sign: signOf(CARD_PAYMENT), said: paying.length > 1 ? t("todoPayMany", { n: paying.length }) : payment(first, "todoPay"),
      why: paying.length > 1 ? paying.map((x) => `${heldName(x.a.name)} ${payment(x, "cardPay")}`).join(zh ? "、" : "; ") : t("todoPayWhy") + (first.pay.least === undefined || first.pay.paid >= first.pay.least ? "" : t("todoPayLeast", { amount: amountText(first.pay.least - first.pay.paid, first.pay.currency) })),
      go: paying.length > 1 && calendar ? calendar : () => ledger(first.a.id, cardOf(first.a, first.i, today)) },
    ready.length > 0 && { key: "statements", sign: MARK.export, said: t("todoStatements", { n: ready.reduce((n, s) => n + Math.max(1, s.missing.length), 0) }), why: ready.map(readyOf).join(zh ? "、" : "; "), go: importing },
    unfiled > 0 && sort && { key: "sort", said: t("sortPrompt", { n: unfiled }), why: t("sortPromptWhy"), go: sort },
    due && review && { key: "review", sign: MARK.month, said: t("reviewPrompt", { month: monthName(due) }), why: t("reviewPromptWhy"), go: () => review(due) },
    filed && taxes && { key: "tax", sign: MARK.agreed, said: t("taxReady", { year: filed }), why: t("taxReadyWhy"), go: () => taxes(filed) },
    reminder && { key: "export", sign: MARK.lock, said: t("todoExport"), why: reminder.kind === "none" ? t("exportNone") : t("exportLast", { n: reminder.days }), go: privacy },
    tale && { key: "year", sign: MARK.year, said: t("yearReady", { year: tale }), why: t("yearReadyWhy"), go: yearly.onClick },
  ].filter((x) => !!x);
  return <div ref={root} class={`dashboard${arriving ? " dash-arrive" : ""}`}>
    {standalone() && <PullSync store={store} refresh={() => redraw((n) => n + 1)} />}
    {/* (an empty vault: how to begin, and what it comes to) */}
    {home.lines === 0 && (coming ? <div class="skeleton" aria-hidden="true" /> : <section class="start" aria-labelledby="start-title"><First importing={importing} demo={isDemo()} /><DoorArt /></section>)}
    <div class="dash-main">
      {of && month && <MonthCard of={vault.id} months={of.months} month={month} choose={(month) => choose({ currency, month })} currency={currency} standing={of.standing(month)} categoryText={categoryText} overview={overview} open={spent && ((category) => spent({ month, currency, category }))} asked={pointed === null ? undefined : pointed || null}
        note={home.mixed && <MoneyNote store={store} month={month} today={today} changed={() => redraw((n) => n + 1)} />}
        pick={many && <div class="currency-pick" role="group" aria-label={t("currencyPick")}>
          {home.months.map((m) => <button type="button" key={m.currency} aria-pressed={m.currency === currency} onClick={() => choose({ currency: m.currency })}>{m.currency}</button>)}
        </div>} />}
      {todo.length > 0 && <section class="panel todo" aria-label={t("todoTitle")}>
        {todo.map((x) => <WayIn key={x.key} sign={"sign" in x ? x.sign : undefined} said={x.said} why={x.why} go={x.go} />)}
      </section>}
      {home.accounts.length > 0 && <Accounts accounts={home.accounts} worth={home.worth} today={today} open={ledger} go={worth} />}
      {of && (left || items.length > 0) && <Ahead left={left} items={items} currency={currency} today={today} own={home.own} calendar={calendar}
        open={spent && ((merchant) => spent({ merchant, currency }))} />}
    </div>
    <div class="dash-side">
      {of && month && <section class="panel dashboard-spend" aria-labelledby="dash-where">
        <h2 class="panel-head"><button type="button" class="panel-go" onClick={() => overview(month)}>
          <span class="sub" id="dash-where">{t("whereTitle", { month: monthSaid(month) })}{many ? ` · ${currency}` : ""}</span>
          <span class="panel-more">{t("whereAll")}</span><Chevron />
        </button></h2>
        <Spend rows={shares} total={total} currency={currency} categoryText={categoryText} most={5} onAt={point} rest={() => overview(month)} open={spent ? (category) => spent({ month, currency, category }) : undefined} />
      </section>}
      {home.lines > 0 && <Plans budgets={home.budgets} goals={home.goals} goalReady={home.goalReady} categoryText={categoryText} toBudgets={budgets} toGoals={goals} />}
      {/* (last of what is theirs: they come once the home has painted, and grow when all of them are asked for) */}
      {(home.active || store.list("notice").some((n) => n.muted ?? n.cancelled)) &&
        <Noticed vault={vault} store={store} today={today} own={home.own} categoryText={categoryText} many={many}
          open={(i) => i.kind === "copies" || !spent ? ledger(null) : spent(i.pick)} />}
      {invite}
    </div>
    {told && tale && <Year store={store} year={tale} back={() => tell(false)} />}
  </div>;
}
