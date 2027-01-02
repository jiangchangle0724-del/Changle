// A read-only view. Vault lifetime and sync follow Ledger; no figures or merchant words leave the device.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { bookOf } from "../../../src/app/ledger";
import { MerchantName } from "./MerchantName";
import { homeOf } from "../../../src/app/home";
import { lineTitle, overviewOf, type CurrencyView, type Share } from "../../../src/app/overview";
import { listed, type LinePick } from "../../../src/app/transactions";
import { receivedFrom, spentOn } from "../../../src/core/counted";
import { nextOf } from "../../../src/app/series";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { amountText, Note, roundText, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { Empty } from "./Empty";
import { PeriodPick } from "./pickers";
import { isDemo, openRoom, roomRemote, type Room } from "./room";
import { monthName, monthText, Spend } from "./charts";
import { Bars, moneyFlow, MoneyFlow, Ring, type FlowBand } from "./overview-charts";
import { dayText } from "./meters";
import { byThen, differenceText, MonthLine, Rhythm } from "./pace";
import { Figure } from "./figure";
import { Chevron } from "./glyphs";
import { Info } from "./Info";
import { CameIn, Light, spentWords, Story } from "./MonthCard";
import { Moved } from "./Moved";
import { addMonths, monthOf, type Day } from "../../../src/core/dates";

/** The month before `month` (YYYY-MM). */
const monthBefore = (month: string): string => addMonths(`${month}-01` as Day, -1).slice(0, 7);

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
  // (until one is picked, on the month the home opens on)
  const view = useMemo(() => room && typeof room === "object" ? overviewOf(room.store, { month: month ?? homeOf(room.store, today, 6).months[0]?.first, today }) : null, [room, version, month, today]);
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
    {view.month === null ? (isDemo() || sync !== "working") && <Empty like="dining" title={t("nothingYet")} why={t("overviewEmpty")} /> : <>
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
        {/* (on a wide screen the cards of one side stand together, however tall the other side is) */}
        <div class="overview-beside">
        <section class="panel" aria-labelledby={`days-${c.currency}`}>
          <h2 class="sub" id={`days-${c.currency}`}>{t("overviewDays")}</h2>
          <Rhythm current={c.current} previous={c.previous} month={view.month!} currency={c.currency} ended={view.month !== monthOf(today) || c.current.length < Number(today.slice(8))} />
        </section>
        {c.merchants.length > 0 && <section class="panel overview-merchants" aria-labelledby={`merchants-${c.currency}`}>
          <h2 class="sub" id={`merchants-${c.currency}`}>{t("overviewMerchants")}</h2>
          <ul class="spend-list">{c.merchants.map((m) => {
            const words = <>
              <span class="spend-name"><MerchantName name={m.merchant} own={own} /></span>
              <span class="spend-amount">{amountText(m.amount, c.currency)}<small> · {m.lines === 1 ? t("savedOneLine") : t("savedLines", { n: m.lines })}</small></span>
            </>;
            return <li class="spend-item" key={m.merchant}>
              {spent ? <button type="button" class="share-pick spend-row spend-pick merchant-pick" aria-describedby={`merchants-open-${c.currency}`} onClick={() => (pin(), spent({ merchant: m.merchant, currency: c.currency, month: view.month! }))}>{words}<Chevron /></button> : <div class="spend-row merchant-pick">{words}</div>}
            </li>;
          })}</ul>
          {spent && <span class="sr-only" id={`merchants-open-${c.currency}`}>{t("merchantsOpenHint")}</span>}
        </section>}
        </div>
        {c.known !== false && <FlowPanel key={view.month} month={view.month!} view={c} store={room.store} categoryText={categoryText}
          open={(pick) => { pin(); spent?.(pick); }} />}
        <div class="overview-beside">
        {(c.known !== false || c.income.length > 0) && <Shares heading="overviewIncome" rows={c.income} currency={c.currency} categoryText={categoryText} open={spent ? (category) => (pin(), spent({ month: view.month!, currency: c.currency, category, kind: "income" })) : undefined} />}
        <Moved out={c.totals.movedOut} into={c.totals.movedIn} currency={c.currency} />
        <section class="panel overview-flow-panel" aria-labelledby={`flow-${c.currency}`}>
          <h2 class="sub" id={`flow-${c.currency}`}>{t("overviewFlow")}</h2>
          <Bars rows={c.flow} currency={c.currency} folded />
        </section>
        </div>
        <section class="panel overview-again">
          <div class="info-head">
            <h2 class="sub">{t("overviewRecurring")}</h2>
            <Info topic={"recurring-" + c.currency} title={t("overviewRecurring")}>{t("overviewPattern")}</Info>
          </div>
          {/* (a charge on two lines: its name and what it takes; under them how often and when next, and what a year of it comes to;
              a next day that the account's records have gone past is due and not seen) */}
          {c.recurring.length === 0 ? <p class="hint">{t("overviewNoRecurring")}</p> : <ul class="list">{c.recurring.map((r) => {
            const words = <>
              <span class="recurring-line"><span class="list-main"><MerchantName name={r.merchant} own={own} /></span><span class="recurring-amount">{r.varies ? t("overviewAbout", { amount: roundText(r.typical, c.currency) }) : amountText(r.typical, c.currency)}</span></span>
              <span class="recurring-line list-sub"><span>{t(`rhythm_${r.rhythm}`)} · {t(r.next < r.through ? "overviewDueUnseen" : "overviewNext", { day: dayText(nextOf(r, view.asOf ?? today), today) })}</span><span class="recurring-year">{t("overviewPerYear", { amount: amountText(r.yearly, c.currency) })}</span></span>
            </>;
            return <li class="list-item recurring" key={`${r.merchant}-${r.first}-${r.typical}`}>
              {spent ? <button type="button" class="share-pick income-pick recurring-pick" aria-describedby={"recurring-open-" + c.currency} onClick={() => (pin(), spent({ merchant: r.merchant, currency: c.currency }))}>
                <span class="income-words">{words}</span>
                <Chevron />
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
  return <section class={`wallet-front overview-hero${at === null ? "" : " is-running"}`} aria-label={monthText(month)}>
    <Light shares={c.spending} />
    <p class="month-name">{at === null ? spentWords(month, spent) : t("walletThrough", { day: day(at) })}</p>
    <p class="wallet-amount"><Figure text={amountText(at === null ? Math.abs(spent) : spent, c.currency)} value={spent} read="overview-hero-amount" minor /></p>
    {at === null ? c.standing && <Story standing={c.standing} month={month} currency={c.currency} categoryText={categoryText} />
      : <p class="month-story">{diff !== null && differenceText(diff, c.currency)}</p>}
    {last > 0 && <MonthLine current={c.current} previous={before ? c.previous : []} month={month} currency={c.currency} at={at} onAt={setAt} />}
    {/* (which line is which month, and what the one before had come to by the same day) */}
    {last > 0 && then !== undefined && <p class="month-line-key">
      <span class="month-line-key-now">{monthName(month)}</span>
      <span class="month-line-key-then">{monthName(monthBefore(month))} {amountText(then, c.currency)}</span>
    </p>}
    <CameIn sum={{ ...c.totals, known: c.known }} currency={c.currency} />
  </section>;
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
  // (nothing to draw between, where one side has nothing)
  if (!sides) return null;
  return <section class="panel overview-money-flow" aria-labelledby={`money-flow-${view.currency}`}>
    <h2 class="sub" id={`money-flow-${view.currency}`} ref={heading} tabIndex={-1}>{t("moneyFlow")}</h2>
    <MoneyFlow sides={sides} month={month} currency={view.currency} categoryText={categoryText} open={(band, side) => {
      if (band.picks.length === 1) open(band.picks[0]!);
      else setGroup({ type: band.type, side });
    }} />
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
        <span>{dayText(txn.posted, todayHere())} · {lineTitle(txn)}</span>
        <span>{amountText(amount, pick.currency)}</span>
      </li>)}</ul>
    </div>)}
  </div>;
}

/** Where the month's money came from. A share is of what came in, so that the shares add up to a whole. */
function Shares({ heading, rows, currency, categoryText, open }: { heading: Key; rows: Share[]; currency: string; categoryText: (id: string | null) => string; open?: (category: string | null) => void }) {
  return <section class="panel overview-shares">
    <h2 class="sub">{t(heading)}</h2>
    {rows.length === 0 ? <p class="hint">{t("overviewNoShares")}</p>
      : <Spend rows={rows} total={rows.reduce((sum, r) => sum + Math.max(0, r.amount), 0)} currency={currency} categoryText={categoryText} most={Infinity} all open={open} />}
  </section>;
}
