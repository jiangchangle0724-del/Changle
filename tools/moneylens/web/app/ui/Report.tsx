import { countUsage } from "./usage";
// A year on one page (C31): read-only, like the overview it is reached from. Only its export changes the vault: the
// record that an export was made (C26), which syncs like the rest. The page prints as its tables alone.
import type { FunctionComponent } from "preact";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { askOver } from "../../../src/app/door";
import { recordExport, recordTax } from "../../../src/app/exports";
import type { SharePick } from "../../../src/app/transactions";
import { accounts, bookOf, txns } from "../../../src/app/ledger";
import { monthOf } from "../../../src/core/dates";
import { reportCsv, reportName, reportOf, yearToOpen, type ReportCurrency, type Row } from "../../../src/app/report";
import { taxCsv, taxName, taxTimeOf } from "../../../src/app/taxtime";
import { tripsOf } from "../../../src/app/trips";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { giveFile } from "./aside";
import { amountText, moneyText, Note, Shell, spaced, SyncLine, todayHere, useLang, type Sync } from "./common";
import { Empty } from "./Empty";
import { Figure } from "./figure";
import { Chevron, MARK, Sign, signOf, Swatch } from "./glyphs";
import { columnAt, useSize } from "./line";
import { PeriodPick } from "./pickers";
import { isDemo, openRoom, roomRemote, type Room } from "./room";
import { bar, categoryClass, monthText, shareText } from "./charts";
import { coverText } from "./MonthCard";
import { Moved } from "./Moved";
import { Info } from "./Info";
import { parted } from "./sentence";
import { heldName } from "./MerchantName";
import { TAX_NAME } from "./tax-words";
import { TaxPanel } from "./TaxTime";
import { TripRows } from "./TripRows";

const MONTHS = Array.from({ length: 12 }, (_, i) => i);
const monthName = (i: number): string => spaced(new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2000, i, 1))));

/**
 * The year's months as bars, what came in behind what went out, for a finger, the pointer or the keys to pick one from:
 * the figures over them follow (`onAt`). Pressed again, or with Escape, it is the whole year's again.
 */
function YearBars({ c, year, at, onAt }: { c: ReportCurrency; year: string; at: number | null; onAt: (month: number | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const held = useRef<{ pointer: number; first: number; was: number | null; moved: boolean } | null>(null);
  const [width, height] = useSize(ref, [320, 132]);
  const came = cameIn(c), top = Math.max(1, ...came.months, ...c.spending.months), base = height - 20, slot = width / 12;
  const y = (amount: number): number => base - Math.max(0, amount) / top * (base - 8);
  const over = (clientX: number): number => { const box = ref.current!.getBoundingClientRect(); return columnAt(clientX - box.left, box.width, 12); };
  const key = (event: KeyboardEvent): void => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    if (event.key === "Escape" && at !== null) onAt(null);
    else if (event.key === "Home" || event.key === "End") onAt(event.key === "Home" ? 0 : 11);
    else if (event.key in step) onAt(Math.max(0, Math.min(11, (at ?? (step[event.key]! < 0 ? 12 : -1)) + step[event.key]!)));
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const amount = (n: number): string => amountText(n, c.currency);
  const said = at === null ? t("reportWhole", { year }) : monthText(`${year}-${String(at + 1).padStart(2, "0")}`);
  const row = (r: Row): number => at === null ? r.total : r.months[at]!;
  return <div class="glance-chart" ref={ref} role="slider" tabIndex={0} aria-label={t("reportMonths", { currency: c.currency })}
    aria-valuemin={0} aria-valuemax={12} aria-valuenow={at === null ? 0 : at + 1} aria-valuetext={t(tellsIn(c, at) ? "chartMonthSaid" : "chartMonthOut", { month: said, in: amount(row(came)), out: amount(row(c.spending)) })}
    onKeyDown={key}
    onPointerDown={(e) => {
      if (!e.isPrimary || e.button !== 0) return;
      const first = over(e.clientX);
      held.current = { pointer: e.pointerId, first, was: at, moved: false };
      e.currentTarget.setPointerCapture(e.pointerId);
      onAt(first);
    }}
    onPointerMove={(e) => {
      const h = held.current;
      if (h?.pointer !== e.pointerId) return;
      const now = over(e.clientX);
      if (now !== h.first) h.moved = true;
      onAt(now);
    }}
    onPointerUp={(e) => { const h = held.current; held.current = null; if (h?.pointer === e.pointerId && !h.moved && h.was === h.first) onAt(null); }}
    onPointerCancel={() => { const h = held.current; held.current = null; if (h) onAt(h.was); }}>
    <svg class="glance-bars" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      {MONTHS.map((i) => {
        const x = slot * (i + 0.5), wide = Math.min(26, slot * 0.72), thin = Math.min(12, slot * 0.34);
        return <g key={i} class={at === i ? "is-at" : at === null ? undefined : "is-dim"}>
          <rect class="glance-slot" x={slot * i + 1} y={0} width={slot - 2} height={height} rx={8} />
          <path class="glance-in" d={bar(x - wide / 2, wide, base, y(came.months[i]!))} />
          <path class="glance-out" d={bar(x - thin / 2, thin, base, y(c.spending.months[i]!))} />
          <text class="glance-day" x={x} y={height - 5} text-anchor="middle">{i + 1}</text>
        </g>;
      })}
    </svg>
  </div>;
}

const lived = (c: ReportCurrency): number[] => MONTHS.filter((i) => c.income.months[i] !== 0 || c.spending.months[i] !== 0);
/** What came in, over the months whose records say it: in the others a little interest is no answer, and is not added up as one. */
const cameIn = (c: ReportCurrency): Row => {
  const months = c.income.months.map((amount, i) => (c.known[i] ? amount : 0));
  return { months, total: months.reduce((sum, n) => sum + n, 0) };
};
/** Whether the records say what came in: in a month, or in every month of the year that has a line (report.ts, `known`). */
const tellsIn = (c: ReportCurrency, at: number | null): boolean => (at === null ? lived(c).every((i) => c.known[i]) : c.known[at]!);

/**
 * The year at a glance: what was kept of it, what came in and what went out, its months as bars, and in words the month
 * most and least was spent in (of the months with any line) and the biggest category. A month picked from the bars is
 * told in the year's place, with the way to its review. Where the records do not say what came in, it is what was spent.
 */
function Glance({ c, year, now, many, categoryText, review }: { c: ReportCurrency; year: string; now: string; many: boolean; categoryText: (id: string | null) => string; review?: (month: number) => (() => void) | undefined }) {
  const [at, setAt] = useState<number | null>(null);
  const months = lived(c), known = tellsIn(c, at), some = months.some((i) => c.known[i]);
  if (months.length === 0) return null;
  const amount = (n: number): string => amountText(n, c.currency);
  const peak = Math.max(...c.spending.months, 0);
  const most = months.reduce((best, i) => (c.spending.months[i]! > c.spending.months[best]! ? i : best), months[0]!);
  // (the least only of the months gone by: the one still going always looks small)
  const gone = months.filter((i) => `${year}-${String(i + 1).padStart(2, "0")}` < now);
  const least = gone.reduce((best, i) => (c.spending.months[i]! < c.spending.months[best]! ? i : best), gone[0]!);
  // (what has no category is no category: it is named after the biggest one, and only where it is more)
  const first = c.spendingRows[0], top = first && first.total > 0 ? first : null, unfiled = c.unsortedOut.total;
  const of = (r: Row): number => at === null ? r.total : r.months[at]!;
  const when = at === null ? t("reportWhole", { year }) : monthText(`${year}-${String(at + 1).padStart(2, "0")}`);
  const look = at === null ? undefined : review?.(at);
  return (
    <article class={at === null ? "wallet-front glance" : "wallet-front glance is-running"} aria-label={many ? `${year} · ${c.currency}` : year}>
      <span class="wallet-light" aria-hidden="true" />
      <p class="month-name">{known ? t(of(c.net) < 0 ? "reportOver" : "reportKept", { when }) : t("monthSpent", { month: when })}{many && ` · ${c.currency}`}</p>
      <p class="wallet-amount"><Figure text={amount(known ? Math.abs(of(c.net)) : of(c.spending))} value={known ? of(c.net) : of(c.spending)} read="glance-net" minor /></p>
      {some && <dl class="glance-totals">
        <div>
          <dt><span class="chart-key chart-income-key" aria-hidden="true" />{t("overviewIn")}</dt>
          <dd>{amount(of(cameIn(c)))}</dd>
        </div>
        <div>
          <dt><span class="chart-key chart-spending-key" aria-hidden="true" />{t("overviewOut")}</dt>
          <dd>{amount(of(c.spending))}</dd>
        </div>
      </dl>}
      <YearBars c={c} year={year} at={at} onAt={setAt} />
      {at === null ? <ul class="glance-facts">
        {peak > 0 && <li>{t("reportMost", { month: monthName(most), amount: amount(c.spending.months[most]!) })}</li>}
        {peak > 0 && gone.length > 1 && least !== most && <li>{t("reportLeast", { month: monthName(least), amount: amount(c.spending.months[least]!) })}</li>}
        {top && c.spending.total > 0 && <li>{t("reportTop", { category: categoryText(top.category), amount: amount(top.total), share: shareText(top.total, c.spending.total) })}</li>}
        {unfiled > (top?.total ?? 0) && c.spending.total > 0 && <li>{t("reportUnfiled", { amount: amount(unfiled), share: shareText(unfiled, c.spending.total) })}</li>}
        {c.since && <li class="month-blind">{parted(coverText({ since: c.since }))}</li>}
        {!known && <li class="month-blind">{parted(t(some ? "reportPart" : "monthBlind"))}</li>}
      </ul> : <div class="row glance-facts">
        {look && <button type="button" class="btn btn-primary" onClick={look}>{t("reviewOpen", { month: monthName(at) })}</button>}
        <button type="button" class="btn btn-quiet" onClick={() => setAt(null)}>{t("reportWholeAgain")}</button>
      </div>}
    </article>
  );
}

type YearRow = { key: string; label: string; category: string | null; row: Row; kind?: "income" };

/** A category's year: what it came to and its months as small bars; pressed, the months in figures, each the way to its lines. */
function YearLine({ line, share, currency, year, span, shown, toggle, open }: { line: YearRow; share: string | null; currency: string; year: string; span: number[]; shown: boolean; toggle: () => void; open?: (month: string) => void }) {
  const id = useId(), { row, label, category } = line;
  const top = Math.max(1, ...row.months);
  return <li class="spend-item">
    <button type="button" class="share-pick spend-row spend-pick year-line" aria-expanded={shown} aria-controls={shown ? id : undefined} onClick={toggle}>
      <Swatch category={category} />
      <span class="spend-name">{label}</span>
      <span class="spend-amount">{amountText(row.total, currency)}{share && <small> · {share}</small>}</span>
      <svg class={`year-bars ${categoryClass(category)}`} viewBox="0 0 120 24" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {MONTHS.map((i) => {
          const h = row.months[i]! > 0 ? Math.max(3, row.months[i]! / top * 24) : 1;
          return <rect key={i} class={row.months[i]! > 0 ? "year-bar" : "year-slot"} x={i * 10 + 1.5} y={24 - h} width={7} height={h} rx={1} ry={Math.min(3, h / 2)} />;
        })}
      </svg>
      <Chevron />
    </button>
    {shown && <ol class="year-months" id={id}>{span.map((i) => {
      const amount = row.months[i]!, month = `${year}-${String(i + 1).padStart(2, "0")}`;
      const words = <><span>{monthName(i)}</span><strong>{amount === 0 ? "–" : amountText(amount, currency)}</strong></>;
      return <li key={i}>{amount !== 0 && open
        ? <button type="button" aria-label={t("reportCellOpen", { category: label, month: monthText(month), amount: amountText(amount, currency) })} onClick={() => open(month)}>{words}</button>
        : <span class={amount === 0 ? "is-none" : undefined}>{words}</span>}</li>;
    })}</ol>}
  </li>;
}

/** So many categories are named; the rest are one line that shows them all. */
const NAMED = 8;

/** `span`: the months the year has lines in, first to last: those before the first statement say nothing here. */
function YearLines({ heading, lines, total, currency, year, span, open, at, onAt }: { heading: Key; lines: YearRow[]; total: number; currency: string; year: string; span: number[]; open?: (line: YearRow, month: string) => void; at: string | undefined; onAt: (key: string | undefined) => void }) {
  const [every, setEvery] = useState(false);
  const id = useId();
  if (!lines.length) return null;
  // (one more than there is room for is shown rather than counted; and the one left open is always among them)
  const all = every || lines.length <= NAMED + 1 || lines.findIndex((l) => l.key === at) >= NAMED;
  const shown = all ? lines : lines.slice(0, NAMED), rest = lines.slice(shown.length);
  const share = (amount: number): string | null => total <= 0 || amount <= 0 ? null : shareText(amount, total);
  return <section class="panel" aria-labelledby={id}>
    <h2 class="sub" id={id}>{t(heading)}</h2>
    <ul class="spend-list">
      {shown.map((line) => <YearLine key={line.key} line={line} currency={currency} year={year} span={span} share={share(line.row.total)}
        shown={at === line.key} toggle={() => onAt(at === line.key ? undefined : line.key)} open={open && ((month) => open(line, month))} />)}
      {rest.length > 0 && <li class="spend-item"><button type="button" class="share-pick spend-row spend-pick spend-flat spend-rest" onClick={() => setEvery(true)}>
        <Sign d={signOf("other")} />
        <span class="spend-name">{t("spendRest", { n: rest.length })}</span>
        <span class="spend-amount">{amountText(rest.reduce((sum, l) => sum + l.row.total, 0), currency)}</span>
        <Chevron />
      </button></li>}
    </ul>
  </section>;
}

/**
 * Makes a file of the year (`csv`: what is in it) and, once the person has it, notes that an export was made, and tells the
 * server, which keeps a line of it in the account's record (SEC-17, card C30; not waited for, as the Privacy page's).
 * "put-away", "failed": as there, and nothing noted or told.
 */
async function exportYear(csv: () => string, name: string, record: () => unknown): Promise<"kept" | "put-away" | "failed"> {
  try {
    if (!(await giveFile(csv(), name, "text/csv;charset=utf-8"))) return "put-away";
  } catch {
    return "failed";
  }
  countUsage("export-done");
  record();
  if (!isDemo()) void askOver()("vault/exported", { what: "transactions" });
  return "kept";
}

/** `open`: the category whose months are shown, `table`: whether the whole table is. */
/** The year told in petals (Year.tsx), which the home opens too: it is handed in, so that it is loaded once. */
type Tale = FunctionComponent<{ store: Store; year: string; back: () => void }> & { preload: () => Promise<void> };
/** `tax`: what is for the year's tax return is open; `asked`: it is what the report was opened for, from the home. */
export type ReportPosition = { year: string; top: number; left: Record<string, number>; open?: string; table?: boolean; tax?: boolean; asked?: true };

export function Report({ vault, Year, at, remember, spent, back, review, locked, gone, signedOut }: { vault: OpenVault; Year: Tale; at?: ReportPosition; remember?: (position: ReportPosition) => void; spent?: (share: SharePick) => void; back: () => void; review?: (month: string) => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [version, setVersion] = useState(0);
  const [year, setYear] = useState(() => at?.year ?? yearToOpen(todayHere()));
  const [open, setOpen] = useState<string | undefined>(at?.open);
  // (the table of every month at once: folded on a phone, where the lines above say the same)
  const [table, setTable] = useState(() => at?.table ?? matchMedia("(min-width: 900px)").matches);
  const [tax, setTax] = useState(at?.tax === true);
  const wraps = useRef<Record<string, HTMLDivElement>>({});
  const restored = useRef(false);
  const [problem, setProblem] = useState<Key | null>(null);
  const [told, tell] = useState(false);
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
  const view = useMemo(() => room && typeof room === "object" ? reportOf(room.store, year) : null, [room, version, year]);
  useLayoutEffect(() => {
    if (view?.year && !restored.current) {
      restored.current = true;
      if (at && !at.asked) requestAnimationFrame(() => window.scrollTo(0, at.top));
    }
  }, [view]);
  // (the table opens on its last months and the year's total, where a year that started late has its lines; once)
  useLayoutEffect(() => {
    if (!table || !view?.year) return;
    for (const [currency, el] of Object.entries(wraps.current)) {
      if (el.dataset.shown === "end" || !el.isConnected) continue;
      el.dataset.shown = "end";
      el.scrollLeft = at?.year === view.year ? at.left[currency] ?? el.scrollWidth : el.scrollWidth;
    }
  }, [table, view]);
  const pin = (): void => {
    if (view?.year) remember?.({ year: view.year, top: window.scrollY, table, tax, ...(open === undefined ? {} : { open }), left: table ? Object.fromEntries(Object.entries(wraps.current).map(([currency, el]) => [currency, el.scrollLeft])) : {} });
  };
  if (room === "taken" || room === "broken") return <Shell back={back} heading="reportTitle"><Note tone={room === "taken" ? "warn" : "error"}>{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note></Shell>;
  if (room === null || view === null) return <Shell back={back} heading="reportTitle"><p class="hint" role="status">{t("working")}</p></Shell>;
  const store = room.store;
  // Actual lines, rather than nonzero totals: refunds may cancel spending and transfers may be all a month has.
  const kept = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a.currency]));
  const monthsWithLines = new Set(txns(store).filter((txn) => kept.has(txn.account)).map((txn) => `${kept.get(txn.account)}:${monthOf(txn.posted)}`));
  const thisMonth = monthOf(todayHere()), taxes = view.year === null ? null : taxTimeOf(store, view.year, todayHere());
  const away = tripsOf(store).filter((x) => view.year !== null && (x.from.startsWith(view.year) || x.to.startsWith(view.year)));
  const categories = bookOf(store).categories;
  const categoryText = (id: string | null): string => {
    const c = categories.find((c) => c.id === id);
    return c ? (getLang() === "zh" ? c.zh : c.en) : t("overviewUnsorted");
  };
  const exportFile = async (csv: () => string, name: string, record: () => unknown): Promise<void> => {
    const came = await exportYear(csv, name, record);
    if (!alive.current) return;
    setProblem(came === "failed" ? "reportExportFailed" : null);
    if (came === "kept") keep(store); // (the record of this export goes to the server with the rest)
  };
  return <Shell back={back} heading="reportTitle" aside={view.year !== null && <Info topic="year" title={t("reportHow")}>{t("reportAbout")}</Info>}>
    {!isDemo() && <SyncLine sync={sync} />}
    {!isDemo() && room.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {problem && <Note tone="error">{t(problem)}</Note>}
    {view.year === null ? (isDemo() || sync !== "working") && <Empty like="entertainment" title={t("nothingYet")} why={t("reportEmpty")} /> : <>
      <div class="overview-head">
        <PeriodPick id="report-year" label="reportYear" value={view.year} periods={view.years} text={(y) => y} choose={setYear} before="reportYearBefore" after="reportYearAfter" />
        {view.currencies.some((c) => c.spending.months.filter((n) => n > 0).length > 1) && <button type="button" class="btn btn-primary report-story" aria-haspopup="dialog" onPointerDown={() => void Year.preload().catch(() => {})} onClick={() => void Year.preload().catch(() => {}).then(() => tell(true))}>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={MARK.year} /></svg>{t("yearOpen", { year: view.year })}
        </button>}
      </div>
      {view.currencies.map((c) => {
        const id = `report-${c.currency}`, many = view.currencies.length > 1, came = lived(c).some((i) => c.known[i]), blind = lived(c).filter((i) => !c.known[i]);
        const canReview = (i: number): boolean => { const month = `${view.year}-${String(i + 1).padStart(2, "0")}`; return month < thisMonth && monthsWithLines.has(`${c.currency}:${month}`); };
        // Size the whole column for the longest figure, including sign and currency. Keep the cents.
        const rows = [c.income, c.spending, c.net, c.unsortedIn, c.unsortedOut, ...c.incomeRows, ...c.spendingRows];
        const largest = rows.reduce((max, row) => Math.max(max, Math.abs(row.total), ...row.months.map(Math.abs)), 0);
        const longest = moneyText(largest, c.currency).length, wide = longest > 13 ? "report-currency report-wide report-wider" : longest > 10 ? "report-currency report-wide" : "report-currency";
        // (a running year goes as far as it has come: its months still ahead have nothing to say)
        const columns = MONTHS.slice(0, 1 + Math.max(0, ...MONTHS.filter((i) => `${view.year}-${String(i + 1).padStart(2, "0")}` <= thisMonth || rows.some((row) => row.months[i] !== 0))));
        // (`dark`: the months that do not say what came in; a dash there, and no sum of what is left over)
        const line = (label: string, row: Row, signed = false, kind = "", pick?: { category: string | null; kind?: "income" }, dark: readonly number[] = []) => <tr class={kind}>
          <th scope="row">{label}</th>
          {/* (a month with nothing is drawn as a dash, so the months with something stand out: styles.css) */}
          {columns.map((i) => dark.includes(i) ? <td key={i}>–</td> : <td key={i} class={row.months[i] === 0 ? "report-zero" : undefined}>{pick && spent && row.months[i] !== 0 ? <>
            <button type="button" class="report-month report-cell" aria-label={t("reportCellOpen", { category: label, month: monthText(`${view.year}-${String(i + 1).padStart(2, "0")}`), amount: amountText(row.months[i]!, c.currency) })} onClick={() => (pin(), spent({ month: `${view.year}-${String(i + 1).padStart(2, "0")}`, currency: c.currency, ...pick }))}>{amountText(row.months[i]!, c.currency)}</button>
            <span class="report-month-print">{amountText(row.months[i]!, c.currency)}</span>
          </> : signed ? moneyText(row.months[i]!, c.currency) : amountText(row.months[i]!, c.currency)}</td>)}
          <td class={row.total === 0 ? "report-total report-zero" : "report-total"}>{signed && dark.length ? "–" : signed ? moneyText(row.total, c.currency) : amountText(row.total, c.currency)}</td>
        </tr>;
        const group = (heading: Key, rows: { label: string; row: Row; category: string | null; kind?: "income" }[]) => <tbody>
          {/* (the group's name stays in sight as the months scroll by, as the categories do) */}
          <tr class="report-group"><th scope="rowgroup" colSpan={columns.length + 2}><span>{t(heading)}</span></th></tr>
          {rows.length === 0 ? <tr><td class="report-none" colSpan={columns.length + 2}><span>{t("reportNone")}</span></td></tr> : rows.map((r) => line(r.label, r.row, false, "", { category: r.category, ...(r.kind ? { kind: r.kind } : {}) }))}
        </tbody>;
        const spending: YearRow[] = c.spendingRows.map((r) => ({ key: `${c.currency}:out:${r.category}`, label: categoryText(r.category), row: r, category: r.category }));
        const earned: YearRow[] = c.incomeRows.map((r) => ({ key: `${c.currency}:in:${r.category}`, label: categoryText(r.category), row: r, category: r.category, kind: "income" }));
        if (c.unsortedIn.months.some((n) => n !== 0)) earned.push({ key: `${c.currency}:in:`, label: t("overviewUnsorted"), row: c.unsortedIn, category: null, kind: "income" });
        if (c.unsortedOut.months.some((n) => n !== 0)) spending.push({ key: `${c.currency}:out:`, label: t("overviewUnsorted"), row: c.unsortedOut, category: null });
        const active = MONTHS.filter((i) => [...spending, ...earned].some((l) => l.row.months[i] !== 0));
        const lines = { currency: c.currency, year: view.year!, span: MONTHS.slice(active[0], (active.at(-1) ?? 0) + 1), at: open, onAt: setOpen, ...(spent ? { open: (line: YearRow, month: string) => { pin(); spent({ month, currency: c.currency, category: line.category, ...(line.kind ? { kind: line.kind } : {}) }); } } : {}) };
        return <section class={wide} key={`${view.year}-${c.currency}`}>
          <Glance c={c} year={view.year!} now={thisMonth} many={many} categoryText={categoryText} review={review && ((i) => canReview(i) ? () => { pin(); review(`${view.year}-${String(i + 1).padStart(2, "0")}`); } : undefined)} />
          <YearLines heading="overviewSpending" lines={spending} total={c.spending.total} {...lines} />
          <YearLines heading="overviewIncome" lines={earned} total={c.income.total} {...lines} />
          <Moved out={c.movedOut} into={c.movedIn} currency={c.currency} />
          <TripRows trips={away.filter((x) => x.sums[0]!.currency === c.currency)} heading="reportTrips" near={`${view.year}-01-01`} leave={pin} />
          <section class="panel report-whole">
          <button type="button" class="report-fold" aria-expanded={table} aria-controls={id + "-table"} onClick={() => setTable(!table)}><span>{t("reportTable")}</span><Chevron /></button>
          {/* (the widest table scrolls inside its panel, and the keyboard can scroll it too) */}
          <div class={table ? "report-wrap" : "report-wrap is-folded"} id={id + "-table"} tabIndex={0} role="region" aria-labelledby={id} ref={(el) => {
            if (el) wraps.current[c.currency] = el;
          }}>
            <table class="report-table">
              <caption class="sub" id={id}>{t("reportCaption", { year: view.year!, currency: c.currency })}</caption>
              <thead><tr><th scope="col">{t("reportCategory")}</th>{columns.map((i) => {
                const month = `${view.year}-${String(i + 1).padStart(2, "0")}`;
                return <th scope="col" key={i}>{review && canReview(i) ? <>
                  <button type="button" class="report-month" aria-label={t("reviewOpen", { month: monthName(i) })} onClick={() => (pin(), review(month))}>{monthName(i)}</button>
                  <span class="report-month-print">{monthName(i)}</span>
                </> : monthName(i)}</th>;
              })}<th scope="col">{t("reportTotal")}</th></tr></thead>
              <tbody class="report-sums">
                {came && line(t("overviewIn"), cameIn(c), false, "", undefined, blind)}
                {line(t("overviewOut"), c.spending)}
                {came && line(t("overviewNet"), c.net, true, "report-net", undefined, blind)}
              </tbody>
              {(came || earned.length > 0) && group("reportIncome", earned)}
              {group("reportSpending", spending)}
            </table>
          </div>
          </section>
        </section>;
      })}
      <TaxPanel store={store} year={view.year} time={taxes} open={tax} asked={at?.asked === true && at.year === view.year} onOpen={setTax} changed={() => keep(store)}
        save={() => void exportFile(() => taxCsv(taxes!, getLang(), (kind) => t(TAX_NAME[kind]), (id) => heldName(String(store.get(id)?.name ?? ""))), taxName(view.year!), () => recordTax(store, view.year!))} />
      {told && <Year store={store} year={view.year} back={() => tell(false)} />}
      <button type="button" class="btn btn-quiet report-export" onClick={() => void exportFile(() => reportCsv(store, view.year!, getLang()), reportName(view.year!), () => recordExport(store, "transactions"))}>{t("reportExport")}</button>
    </>}
  </Shell>;
}
