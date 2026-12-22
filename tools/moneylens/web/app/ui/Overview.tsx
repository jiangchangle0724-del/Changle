// A read-only view. Vault lifetime and sync follow Ledger; no figures or merchant words leave the device.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { bookOf } from "../../../src/app/ledger";
import { MerchantName } from "./MerchantName";
import { overviewOf, type CurrencyView, type Share } from "../../../src/app/overview";
import { listed, type LinePick } from "../../../src/app/transactions";
import { receivedFrom, spentOn } from "../../../src/core/analytics";
import { tidyName } from "../../../src/core/tidyname";
import type { Rhythm as Repeat } from "../../../src/core/recurring";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { amountText, moneyText, Note, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { PeriodPick } from "./pickers";
import { isDemo, openRoom, roomRemote, type Room } from "./room";
import { Bars, categoryClass, monthName, monthText } from "./charts";
import { moneyFlow, MoneyFlow, Ring, type FlowBand } from "./overview-charts";
import { dayText } from "./meters";
import { byThen, differenceText, MonthLine, Rhythm } from "./pace";
import { Info } from "./Info";
import { Story } from "./MonthCard";
import { addMonths, monthOf, type Day } from "../../../src/core/dates";

/** The month before `month` (YYYY-MM). */
const monthBefore = (month: string): string => addMonths(`${month}-01` as Day, -1).slice(0, 7);

const RHYTHM: Record<Repeat, Key> = { weekly: "overviewWeekly", fortnightly: "overviewFortnightly", monthly: "overviewMonthly", quarterly: "overviewQuarterly", yearly: "overviewYearly" };

/**
 * `review`: the review of a month gone by (Review.tsx), offered when the month shown is one. `spent`: a category's lines
 * of the month shown, opened from either category list (the transactions screen, Ledger.tsx). `at`: the
 * month shown first (none: the latest), and `chosen`, told each month the person picks: so that coming back from a
 * screen laid over this one (those lines, a review) finds the month they left.
 */
export function Overview({ vault, at, chosen, back, report, review, spent, locked, gone, signedOut }: { vault: OpenVault; at?: string; chosen?: (month: string) => void; back: () => void; report: () => void; review?: (month: string) => void; spent?: (share: LinePick) => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [version, setVersion] = useState(0);
  const [month, setMonth] = useState<string | undefined>(at);
  const [sync, setSync] = useState<Sync>("working");
  const alive = useRef(true);
  const round = useRef(0);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };
  const keep = (store: Store): void => {
    setVersion((v) => v + 1);
    setSync("working");
    const n = ++round.current;
    void (async () => {
      const remote = roomRemote();
      let synced: Synced | null;
      try {
        await store.flush();
        synced = await store.sync(remote);
      } catch {
        synced = null;
      }
      if (!alive.current) return;
      if (remote.signedOut !== null) return ends.current.signedOut();
      if (remote.locked) return ends.current.locked();
      if (synced && !synced.ok && synced.why === "wrong-vault") return ends.current.gone();
      setVersion((v) => v + 1);
      if (n !== round.current) return;
      const pending = store.status().pending;
      setSync(synced === null ? { why: "device" } : pending === 0 ? "done" : synced.ok ? { pending } : synced.why === "offline" ? "offline" : { why: synced.why });
    })();
  };
  useEffect(() => {
    alive.current = true;
    let held: Room | null = null;
    void (async () => {
      try {
        const opened = await openRoom(vault);
        if (!alive.current) return void (opened !== "taken" && opened.release());
        if (opened === "taken") return setRoom("taken");
        held = opened;
        setRoom(opened);
        keep(opened.store);
      } catch {
        if (alive.current) setRoom("broken");
      }
    })();
    return () => { alive.current = false; held?.release(); };
  }, [vault]);
  const today = todayHere();
  const view = useMemo(() => room && typeof room === "object" ? overviewOf(room.store, { month, today }) : null, [room, version, month, today]);
  if (room === "taken" || room === "broken") return <Shell back={back} heading="overviewTitle"><Note tone={room === "taken" ? "warn" : "error"}>{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note></Shell>;
  if (room === null || view === null) return <Shell back={back} heading="overviewTitle"><p class="hint" role="status">{t("working")}</p></Shell>;
  const book = bookOf(room.store);
  const categories = book.categories;
  const own = new Set(book.aliases.map((a) => a.name));
  const categoryText = (id: string | null): string => {
    const c = categories.find((c) => c.id === id);
    return c ? (getLang() === "zh" ? c.zh : c.en) : t("overviewUnsorted");
  };
  // (a screen laid over this one comes back to the month shown now, even one not picked, the latest, when a later
  // month arrives meanwhile: C47, finding 4)
  const pin = (): void => { if (view.month !== null) chosen?.(view.month); };
  return <Shell back={back} heading="overviewTitle">
    {!isDemo() && <SyncLine sync={sync} />}
    {!isDemo() && room.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {view.month === null ? <p class="lead">{t("overviewEmpty")}</p> : <>
      {/* (the month, chosen from the list or stepped through one at a time, in the order of time whatever the list's) */}
      <div class="overview-head">
      <PeriodPick id="overview-month" label="overviewMonth" value={view.month} periods={view.months} text={monthText} choose={(m) => (setMonth(m), chosen?.(m))} before="overviewMonthBefore" after="overviewMonthAfter" />
      <div class="row overview-ways">
        <button type="button" class="btn btn-quiet overview-report" onClick={() => (pin(), report())}>{t("overviewReport")}</button>
        {review && view.month < monthOf(todayHere()) && <button type="button" class="btn btn-quiet" onClick={() => (pin(), review(view.month!))}>{t("reviewOpen", { month: monthName(view.month) })}</button>}
      </div>
      </div>
      {view.currencies.map((c) => <section class="overview-currency" key={c.currency} aria-label={c.currency}>
        {view.currencies.length > 1 && <h2 class="sub">{c.currency}</h2>}
        <MonthHero key={view.month} c={c} month={view.month!} categoryText={categoryText} />
        <section class="panel overview-where">
          <h2 class="sub">{t("overviewSpending")}</h2>
          <Ring rows={c.spending} total={c.totals.spending} currency={c.currency} categoryText={categoryText} month={view.month ?? undefined} open={spent ? (category) => (pin(), spent({ month: view.month!, currency: c.currency, category })) : undefined} />
        </section>
        <section class="panel overview-days" aria-labelledby={`days-${c.currency}`}>
          <h2 class="sub" id={`days-${c.currency}`}>{t("overviewDays")}</h2>
          <Rhythm current={c.current} previous={c.previous} month={view.month!} currency={c.currency} ended={view.month !== monthOf(today)} />
        </section>
        <FlowPanel key={view.month} month={view.month!} view={c} store={room.store} categoryText={categoryText}
          open={(pick) => { pin(); spent?.(pick); }} />
        {c.merchants.length > 0 && <section class="panel overview-merchants" aria-labelledby={`merchants-${c.currency}`}>
          <h2 class="sub" id={`merchants-${c.currency}`}>{t("overviewMerchants")}</h2>
          <ul class="list">{c.merchants.map((m) => {
            const words = <span class="overview-share-words merchant-words"><span><MerchantName name={m.merchant} own={own} /></span><span>{amountText(m.amount, c.currency)} · {m.lines === 1 ? t("savedOneLine") : t("savedLines", { n: m.lines })}</span></span>;
            return <li class="overview-share" key={m.merchant}>
              {spent ? <button type="button" class="share-pick income-pick" aria-describedby={`merchants-open-${c.currency}`} onClick={() => (pin(), spent({ merchant: m.merchant, currency: c.currency, month: view.month! }))}>
                <span class="income-words">{words}</span>
                <span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>
              </button> : words}
            </li>;
          })}</ul>
          {spent && <span class="sr-only" id={`merchants-open-${c.currency}`}>{t("merchantsOpenHint")}</span>}
        </section>}
        <Shares heading="overviewIncome" rows={c.income} total={c.totals.income} currency={c.currency} categoryText={categoryText} open={spent ? (category) => (pin(), spent({ month: view.month!, currency: c.currency, category, kind: "income" })) : undefined} />
        {(c.totals.movedOut !== 0 || c.totals.movedIn !== 0) && <p class="hint">{t("overviewMoved", { out: amountText(c.totals.movedOut, c.currency), in: amountText(c.totals.movedIn, c.currency) })}</p>}
        <section class="panel overview-flow-panel" aria-labelledby={`flow-${c.currency}`}>
          <h2 class="sub" id={`flow-${c.currency}`}>{t("overviewFlow")}</h2>
          <Bars rows={c.flow} currency={c.currency} folded />
        </section>
        <section class="panel">
          <div class="info-head">
            <h2 class="sub">{t("overviewRecurring")}</h2>
            <Info topic={"recurring-" + c.currency} title={t("overviewRecurring")}>{t("overviewPattern")}</Info>
          </div>
          {/* (a charge on two lines: its name and what it takes; under them how often and when next, and what a year of it comes to;
              a next day already behind the day the month is seen from is due and not seen, often a statement not yet imported) */}
          {c.recurring.length === 0 ? <p class="hint">{t("overviewNoRecurring")}</p> : <ul class="list">{c.recurring.map((r) => {
            const words = <>
              <span class="recurring-line"><span class="list-main"><MerchantName name={r.merchant} own={own} /></span><span class="recurring-amount">{r.varies ? t("overviewAbout", { amount: amountText(r.typical, c.currency) }) : amountText(r.typical, c.currency)}</span></span>
              <span class="recurring-line list-sub"><span>{t(RHYTHM[r.rhythm])} · {t(r.next < (view.asOf ?? today) ? "overviewDueUnseen" : "overviewNext", { day: dayText(r.next, today) })}</span><span class="recurring-year">{t("overviewPerYear", { amount: amountText(r.yearly, c.currency) })}</span></span>
            </>;
            return <li class="list-item recurring" key={`${r.merchant}-${r.first}-${r.typical}`}>
              {spent ? <button type="button" class="share-pick income-pick recurring-pick" aria-describedby={"recurring-open-" + c.currency} onClick={() => (pin(), spent({ merchant: r.merchant, currency: c.currency }))}>
                <span class="income-words">{words}</span>
                <span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>
              </button> : words}
            </li>;
          })}</ul>}
          {spent && <span class="sr-only" id={"recurring-open-" + c.currency}>{t("recurringOpenHint")}</span>}
          {c.recurring.length > 0 && <p>{t("overviewYearTotal", { amount: amountText(c.recurringYearly, c.currency) })}</p>}
        </section>
      </section>)}
    </>}
  </Shell>;
}

/**
 * The month's spending first, day by day against the month before: a finger, the pointer or the keys run along the line,
 * and the figure over it follows. Then money in and what was left over.
 */
function MonthHero({ c, month, categoryText }: { c: CurrencyView; month: string; categoryText: (id: string | null) => string }) {
  // the day the line has been run to (an index into the month's days), or none: as far as the month has gone
  const [at, setAt] = useState<number | null>(null);
  const last = c.current.length - 1, index = at ?? last;
  const spent = at === null ? c.totals.spending : c.current[at] ?? 0;
  const before = c.flow.some((f) => f.month === monthBefore(month) && f.spending > 0);
  const then = before ? byThen(c.previous, index) : undefined;
  const diff = then === undefined ? null : spent - then;
  const day = (i: number): string => dayText(`${month}-${String(i + 1).padStart(2, "0")}`, todayHere());
  return <div class={`panel overview-hero${at === null ? "" : " is-running"}`}>
    <p class="wallet-label">{at === null ? t("overviewOut") : t("walletThrough", { day: day(at) })}</p>
    <p class="overview-hero-amount">{amountText(spent, c.currency)}</p>
    {at === null ? c.standing && <Story standing={c.standing} month={month} currency={c.currency} categoryText={categoryText} />
      : <p class="month-story">{diff !== null && differenceText(diff, c.currency)}</p>}
    {last > 0 && <MonthLine current={c.current} previous={before ? c.previous : []} month={month} currency={c.currency} at={at} onAt={setAt} />}
    {/* (which line is which month, and what the one before had come to by the same day) */}
    {last > 0 && then !== undefined && <p class="month-line-key">
      <span class="month-line-key-now">{monthName(month)}</span>
      <span class="month-line-key-then">{monthName(monthBefore(month))} {amountText(then, c.currency)}</span>
    </p>}
    <dl class="overview-totals">
      <div><dt>{t("overviewIn")}</dt><dd>{amountText(c.totals.income, c.currency)}</dd></div>
      <div><dt>{t("overviewNet")}</dt><dd>{moneyText(c.totals.net, c.currency)}</dd></div>
    </dl>
  </div>;
}

type FlowProps = {
  month: string; view: CurrencyView; store: Store;
  categoryText: (id: string | null) => string; open: (pick: LinePick) => void;
};

function FlowPanel({ month, view, store, categoryText, open }: FlowProps) {
  const [group, setGroup] = useState<{ side: "in" | "out"; type: FlowBand["type"] }>();
  const heading = useRef<HTMLHeadingElement>(null);
  const sides = useMemo(() => moneyFlow(view, month, bookOf(store).categories), [view, month, store]);
  const selected = group && sides?.[group.side].find((b) => b.type === group.type);
  return <section class="panel overview-money-flow" aria-labelledby={`money-flow-${view.currency}`}>
    <h2 class="sub" id={`money-flow-${view.currency}`} ref={heading} tabIndex={-1}>{t("moneyFlow")}</h2>
    {sides ? <MoneyFlow sides={sides} month={month} currency={view.currency} categoryText={categoryText} open={(band, side) => {
      if (band.picks.length === 1) open(band.picks[0]!);
      else setGroup({ type: band.type, side });
    }} /> : <p class="hint">{t("flowEmpty")}</p>}
    {selected && <FlowLines band={selected} store={store} categoryText={categoryText} open={open}
      close={() => { setGroup(undefined); heading.current?.focus(); }} />}
  </section>;
}

/** Ledger accepts one LinePick at a time. For a group, open all its picks here, using Ledger's own
 * filter for each. Show only the part of a split that went into that category. Each heading opens
 * that same pick in Ledger for editing, with the month pinned just like a press on the ring. */
function FlowLines({ band, store, categoryText, open, close }: Pick<FlowProps, "store" | "categoryText" | "open"> & { band: FlowBand; close: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [band]);
  const groups = useMemo(() => {
    const kinds = new Map(bookOf(store).categories.map((c) => [c.id, c.kind]));
    return band.picks.map((pick) => {
      const { rows, spent } = listed(store, { share: pick, most: Infinity });
      const count = pick.kind === "income" ? receivedFrom : spentOn;
      return { pick, spent, lines: rows.map(({ txn, classified }) => ({
        txn, amount: count({ ...txn, currency: pick.currency, category: classified.category }, pick.category, (id) => kinds.get(id))!,
      })) };
    });
  }, [band, store]);
  return <div class="flow-lines">
    <div class="flow-head">
      <h3 ref={heading} tabIndex={-1}>{t(band.type === "kept" ? "flowIncomeLines" : band.type === "savings" ? "flowSpendingLines" : "flowOther")}</h3>
      <button type="button" class="btn btn-quiet" onClick={close}>{t("accountToolsClose")}</button>
    </div>
    {groups.map(({ pick, spent, lines }) => <div key={pick.category ?? ""}>
      <button type="button" class="share-pick flow-open" onClick={() => open(pick)}>
        <span>{t("flowLines", { category: categoryText(pick.category) })}</span>
        <strong>{amountText(spent!, pick.currency)}</strong>
      </button>
      <ul class="list">{lines.map(({ txn, amount }) => <li class="flow-line" key={txn.id}>
        <span>{dayText(txn.posted, todayHere())} · {tidyName(txn.description)}</span>
        <span>{amountText(amount, pick.currency)}</span>
      </li>)}</ul>
    </div>)}
  </div>;
}

function Shares({ heading, rows, currency, categoryText, open }: { heading: Key; rows: Share[]; total: number; currency: string; categoryText: (id: string | null) => string; open?: (category: string | null) => void }) {
  // (a share is of what went the usual way, so that the shares add up to a whole; a category where more went back than
  // came, a refund of income say, is shown with its amount only: no share and no bar. It still opens its lines, as
  // every line of the ring does: C47, finding 1)
  const largest = Math.max(0, ...rows.map((r) => r.amount));
  const total = rows.reduce((sum, r) => sum + Math.max(0, r.amount), 0);
  return <section class="panel overview-shares">
    <h2 class="sub">{t(heading)}</h2>
    {rows.length === 0 ? <p class="hint">{t("overviewNoShares")}</p> : <ul class="list">{rows.map((r) => {
      const pct = total > 0 && r.amount > 0 ? r.amount / total * 100 : null;
      const percent = pct === null ? t("overviewNoPercent") : pct > 0 && pct < 1 ? t("overviewTinyPercent") : t("overviewPercent", { n: Math.round(pct) });
      const words = <>
        <div class="overview-share-words"><span>{categoryText(r.category)}</span><span>{r.amount > 0 ? `${amountText(r.amount, currency)} · ${percent}` : moneyText(r.amount, currency)}</span></div>
        {r.amount > 0 && <svg class={`overview-bar ${categoryClass(r.category)}`} viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width={r.amount / largest * 100} height={1} /></svg>}
      </>;
      return <li class="overview-share" key={r.category ?? "unsorted"}>
        {open ? <button type="button" class="share-pick income-pick" aria-describedby={"income-open-" + currency} onClick={() => open(r.category)}>
          <div class="income-words">{words}</div>
          <span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>
        </button> : words}
      </li>;
    })}</ul>}
    {open && <span class="sr-only" id={"income-open-" + currency}>{t("spendOpenHint")}</span>}
  </section>;
}
