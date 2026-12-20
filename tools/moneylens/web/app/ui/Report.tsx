import { countUsage } from "./usage";
// A year on one page (C31): read-only, like the overview it is reached from. Only its export changes the vault: the
// record that an export was made (C26), which syncs like the rest. The page prints as its tables alone.
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { askOver } from "../../../src/app/door";
import { recordExport } from "../../../src/app/exports";
import type { SharePick } from "../../../src/app/transactions";
import { accounts, bookOf, txns } from "../../../src/app/ledger";
import { monthOf } from "../../../src/core/dates";
import { reportCsv, reportName, reportOf, type ReportCurrency, type Row } from "../../../src/app/report";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { amountText, downloadText, moneyText, Note, PeriodPick, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { isDemo, openRoom, roomRemote, type Room } from "./room";
import { percent } from "./shares";
import { bar, monthText } from "./charts";

const MONTHS = Array.from({ length: 12 }, (_, i) => i);
const monthName = (i: number): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2000, i, 1)));

/**
 * The year at a glance, above its table: money in, out and left over; each month's spending as a bar, the biggest one
 * marked; and in words the month most and least was spent in (of the months with any line) and the biggest category.
 * The bars only repeat the table under them, so they are hidden from screen readers; the words are not.
 */
function Glance({ c, categoryText }: { c: ReportCurrency; categoryText: (id: string | null) => string }) {
  const months = MONTHS.filter((i) => c.income.months[i] !== 0 || c.spending.months[i] !== 0);
  if (months.length === 0) return null;
  const amount = (n: number): string => amountText(n, c.currency);
  const peak = Math.max(...c.spending.months, 0);
  const most = months.reduce((best, i) => (c.spending.months[i]! > c.spending.months[best]! ? i : best), months[0]!);
  const least = months.reduce((best, i) => (c.spending.months[i]! < c.spending.months[best]! ? i : best), months[0]!);
  // (the biggest category, or what has none when that is more)
  const first = c.spendingRows[0];
  const top = first && first.total >= c.unsortedOut.total ? { name: categoryText(first.category), total: first.total } : c.unsortedOut.total > 0 ? { name: categoryText(null), total: c.unsortedOut.total } : null;
  return (
    <div class="glance">
      <dl class="glance-totals">
        <div>
          <dt>{t("overviewIn")}</dt>
          <dd>{amount(c.income.total)}</dd>
        </div>
        <div>
          <dt>{t("overviewOut")}</dt>
          <dd>{amount(c.spending.total)}</dd>
        </div>
        <div class="glance-net">
          <dt>{t("overviewNet")}</dt>
          <dd>{moneyText(c.net.total, c.currency)}</dd>
        </div>
      </dl>
      {peak > 0 && (
        <div class="glance-chart" aria-hidden="true">
          <svg class="glance-bars" viewBox="0 0 240 88" focusable="false">
            {MONTHS.map((i) => {
              // (each month's slot, faint, so that a month with nothing is seen to be one; its bar rounded at the top)
              const h = Math.max((c.spending.months[i]! / peak) * 84, c.spending.months[i]! > 0 ? 3 : 0);
              return (
                <g key={i}>
                  <rect class="glance-slot" x={i * 20 + 3} y={2} width={14} height={86} rx={7} />
                  {h > 0 && <path class={i === most ? "glance-bar is-most" : "glance-bar"} d={bar(i * 20 + 3, 14, 88, 88 - h)} />}
                </g>
              );
            })}
          </svg>
          <ol class="glance-months">
            {MONTHS.map((i) => (
              <li key={i}>{i + 1}</li>
            ))}
          </ol>
        </div>
      )}
      <ul class="glance-facts">
        {peak > 0 && <li>{t("reportMost", { month: monthName(most), amount: amount(c.spending.months[most]!) })}</li>}
        {peak > 0 && months.length > 1 && least !== most && <li>{t("reportLeast", { month: monthName(least), amount: amount(c.spending.months[least]!) })}</li>}
        {top && c.spending.total > 0 && <li>{t("reportTop", { category: top.name, amount: amount(top.total), share: percent(top.total, c.spending.total) })}</li>}
      </ul>
    </div>
  );
}

/**
 * Makes the year's file, notes that an export was made, and tells the server, which keeps a line of it in the account's
 * record (SEC-17, card C30; not waited for, as the Privacy page's). False when the file could not be made (nothing noted
 * or told then).
 */
function exportYear(store: Store, year: string): boolean {
  try {
    downloadText(reportCsv(store, year, getLang()), reportName(year), "text/csv;charset=utf-8");
  } catch {
    return false;
  }
  countUsage("export-done");
  recordExport(store, "transactions");
  if (!isDemo()) void askOver()("vault/exported", { what: "transactions" });
  return true;
}

export type ReportPosition = { year: string; top: number; left: Record<string, number> };

export function Report({ vault, at, remember, spent, back, review, locked, gone, signedOut }: { vault: OpenVault; at?: ReportPosition; remember?: (position: ReportPosition) => void; spent?: (share: SharePick) => void; back: () => void; review?: (month: string) => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [version, setVersion] = useState(0);
  const [year, setYear] = useState<string | undefined>(at?.year);
  const wraps = useRef<Record<string, HTMLDivElement>>({});
  const restored = useRef(false);
  const [problem, setProblem] = useState<Key | null>(null);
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
      if (at) requestAnimationFrame(() => window.scrollTo(0, at.top));
    }
  }, [view]);
  const pin = (): void => {
    if (view?.year) remember?.({ year: view.year, top: window.scrollY, left: Object.fromEntries(Object.entries(wraps.current).map(([currency, el]) => [currency, el.scrollLeft])) });
  };
  if (room === "taken" || room === "broken") return <Shell back={back} heading="reportTitle"><Note tone={room === "taken" ? "warn" : "error"}>{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note></Shell>;
  if (room === null || view === null) return <Shell back={back} heading="reportTitle"><p class="hint" role="status">{t("working")}</p></Shell>;
  const store = room.store;
  // Actual lines, rather than nonzero totals: refunds may cancel spending and transfers may be all a month has.
  const kept = new Map(accounts(store).filter((a) => !a.closed).map((a) => [a.id, a.currency]));
  const monthsWithLines = new Set(txns(store).filter((txn) => kept.has(txn.account)).map((txn) => `${kept.get(txn.account)}:${monthOf(txn.posted)}`));
  const thisMonth = monthOf(todayHere());
  const categories = bookOf(store).categories;
  const categoryText = (id: string | null): string => {
    const c = categories.find((c) => c.id === id);
    return c ? (getLang() === "zh" ? c.zh : c.en) : t("overviewUnsorted");
  };
  const exportFile = (chosen: string): void => {
    if (!exportYear(store, chosen)) return setProblem("reportExportFailed");
    setProblem(null);
    keep(store); // (the record of this export goes to the server with the rest)
  };
  return <Shell back={back} heading="reportTitle">
    {!isDemo() && <SyncLine sync={sync} />}
    {!isDemo() && room.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {problem && <Note tone="error">{t(problem)}</Note>}
    {view.year === null ? <p class="lead">{t("reportEmpty")}</p> : <>
      {/* (the year and what to do with it on one line; how the table is counted waits under the tables) */}
      <div class="overview-head">
        <PeriodPick id="report-year" label="reportYear" value={view.year} periods={view.years} text={(y) => y} choose={setYear} before="reportYearBefore" after="reportYearAfter" />
        <div class="row overview-ways"><button type="button" class="btn btn-quiet report-export" onClick={() => exportFile(view.year!)}>{t("reportExport")}</button></div>
      </div>
      {view.currencies.map((c) => {
        const id = `report-${c.currency}`;
        // Size the whole column for the longest figure, including sign and currency. Keep the cents.
        const rows = [c.income, c.spending, c.net, c.unsortedIn, c.unsortedOut, ...c.incomeRows, ...c.spendingRows];
        const largest = rows.reduce((max, row) => Math.max(max, Math.abs(row.total), ...row.months.map(Math.abs)), 0);
        const wide = moneyText(largest, c.currency).length > 10;
        const line = (label: string, row: Row, signed = false, kind = "", pick?: { category: string | null; kind?: "income" }) => <tr class={kind}>
          <th scope="row">{label}</th>
          {/* (a month with nothing is drawn as a dash, so the months with something stand out: styles.css) */}
          {MONTHS.map((i) => <td key={i} class={row.months[i] === 0 ? "report-zero" : undefined}>{pick && spent && row.months[i] !== 0 ? <>
            <button type="button" class="report-month report-cell" aria-label={t("reportCellOpen", { category: label, month: monthText(`${view.year}-${String(i + 1).padStart(2, "0")}`), amount: amountText(row.months[i]!, c.currency) })} onClick={() => (pin(), spent({ month: `${view.year}-${String(i + 1).padStart(2, "0")}`, currency: c.currency, ...pick }))}>{amountText(row.months[i]!, c.currency)}</button>
            <span class="report-month-print">{amountText(row.months[i]!, c.currency)}</span>
          </> : signed ? moneyText(row.months[i]!, c.currency) : amountText(row.months[i]!, c.currency)}</td>)}
          <td class={row.total === 0 ? "report-total report-zero" : "report-total"}>{signed ? moneyText(row.total, c.currency) : amountText(row.total, c.currency)}</td>
        </tr>;
        const group = (heading: Key, rows: { label: string; row: Row; category: string | null; kind?: "income" }[]) => <tbody>
          {/* (the group's name stays in sight as the months scroll by, as the categories do) */}
          <tr class="report-group"><th scope="rowgroup" colSpan={14}><span>{t(heading)}</span></th></tr>
          {rows.length === 0 ? <tr><td class="report-none" colSpan={14}><span>{t("reportNone")}</span></td></tr> : rows.map((r) => line(r.label, r.row, false, "", { category: r.category, ...(r.kind ? { kind: r.kind } : {}) }))}
        </tbody>;
        const spending = c.spendingRows.map((r) => ({ label: categoryText(r.category), row: r as Row, category: r.category as string | null }));
        const earned = c.incomeRows.map((r) => ({ label: categoryText(r.category), row: r as Row, category: r.category as string | null, kind: "income" as const }));
        if (c.unsortedIn.months.some((n) => n !== 0)) earned.push({ label: t("overviewUnsorted"), row: c.unsortedIn, category: null, kind: "income" });
        if (c.unsortedOut.months.some((n) => n !== 0)) spending.push({ label: t("overviewUnsorted"), row: c.unsortedOut, category: null });
        return <section class={wide ? "panel report-currency report-wide" : "panel report-currency"} key={`${view.year}-${c.currency}`}>
          <Glance c={c} categoryText={categoryText} />
          {/* (the widest table scrolls inside its panel, and the keyboard can scroll it too) */}
          <div class="report-wrap" tabIndex={0} role="region" aria-labelledby={id} ref={(el) => {
            // (opened on its last months and the year's total, where a year that started late has its lines; once)
            if (el) wraps.current[c.currency] = el;
            if (el && el.dataset.shown !== "end") { el.scrollLeft = at?.year === view.year ? at.left[c.currency] ?? el.scrollWidth : el.scrollWidth; el.dataset.shown = "end"; }
          }}>
            <table class="report-table">
              <caption class="sub" id={id}>{t("reportCaption", { year: view.year!, currency: c.currency })}</caption>
              <thead><tr><th scope="col">{t("reportCategory")}</th>{MONTHS.map((i) => {
                const month = `${view.year}-${String(i + 1).padStart(2, "0")}`;
                return <th scope="col" key={i}>{review && month < thisMonth && monthsWithLines.has(`${c.currency}:${month}`) ? <>
                  <button type="button" class="report-month" aria-label={t("reviewOpen", { month: monthName(i) })} onClick={() => (pin(), review(month))}>{monthName(i)}</button>
                  <span class="report-month-print">{monthName(i)}</span>
                </> : monthName(i)}</th>;
              })}<th scope="col">{t("reportTotal")}</th></tr></thead>
              <tbody class="report-sums">
                {line(t("overviewIn"), c.income)}
                {line(t("overviewOut"), c.spending)}
                {line(t("overviewNet"), c.net, true, "report-net")}
              </tbody>
              {group("reportIncome", earned)}
              {group("reportSpending", spending)}
            </table>
          </div>
          {(c.movedOut !== 0 || c.movedIn !== 0) && <p class="hint">{t("overviewMoved", { out: amountText(c.movedOut, c.currency), in: amountText(c.movedIn, c.currency) })}</p>}
        </section>;
      })}
      <details class="chart-details report-about"><summary>{t("reportHow")}</summary><p class="hint">{t("reportAbout")}</p></details>
    </>}
  </Shell>;
}
