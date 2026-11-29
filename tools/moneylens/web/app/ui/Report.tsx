// A year on one page (C31): read-only, like the overview it is reached from. Only its export changes the vault: the
// record that an export was made (C26), which syncs like the rest. The page prints as its tables alone.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { askOver } from "../../../src/app/door";
import { recordExport } from "../../../src/app/exports";
import { bookOf } from "../../../src/app/ledger";
import { reportCsv, reportName, reportOf, type Row } from "../../../src/app/report";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { amountText, downloadText, moneyText, Note, Shell, SyncLine, useLang, type Sync } from "./common";
import { isDemo, openRoom, roomRemote, type Room } from "./room";

const MONTHS = Array.from({ length: 12 }, (_, i) => i);
const monthName = (i: number): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2000, i, 1)));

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
  recordExport(store, "transactions");
  if (!isDemo()) void askOver()("vault/exported", { what: "transactions" });
  return true;
}

export function Report({ vault, back, locked, gone, signedOut }: { vault: OpenVault; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [version, setVersion] = useState(0);
  const [year, setYear] = useState<string>();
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
  if (room === "taken" || room === "broken") return <Shell back={back} heading="reportTitle"><Note tone={room === "taken" ? "warn" : "error"}>{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note></Shell>;
  if (room === null || view === null) return <Shell back={back} heading="reportTitle"><p class="hint" role="status">{t("working")}</p></Shell>;
  const store = room.store;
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
      <div class="field report-choice">
        <label class="field-label" for="report-year">{t("reportYear")}</label>
        <select id="report-year" value={view.year} onChange={(e) => setYear(e.currentTarget.value)}>{view.years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
      </div>
      <p class="hint report-about">{t("reportAbout")}</p>
      <button type="button" class="btn btn-quiet report-export" onClick={() => exportFile(view.year!)}>{t("reportExport")}</button>
      {view.currencies.map((c) => {
        const id = `report-${c.currency}`;
        const line = (label: string, row: Row, signed = false, kind = "") => <tr class={kind}>
          <th scope="row">{label}</th>
          {MONTHS.map((i) => <td key={i}>{signed ? moneyText(row.months[i]!, c.currency) : amountText(row.months[i]!, c.currency)}</td>)}
          <td class="report-total">{signed ? moneyText(row.total, c.currency) : amountText(row.total, c.currency)}</td>
        </tr>;
        const group = (heading: Key, rows: { label: string; row: Row }[]) => <tbody>
          <tr class="report-group"><th scope="rowgroup" colSpan={14}>{t(heading)}</th></tr>
          {rows.length === 0 ? <tr><td class="report-none" colSpan={14}>{t("reportNone")}</td></tr> : rows.map((r) => line(r.label, r.row))}
        </tbody>;
        const spent = c.spendingRows.map((r) => ({ label: categoryText(r.category), row: r as Row }));
        const earned = c.incomeRows.map((r) => ({ label: categoryText(r.category), row: r as Row }));
        if (c.unsortedIn.months.some((n) => n !== 0)) earned.push({ label: t("overviewUnsorted"), row: c.unsortedIn });
        if (c.unsortedOut.months.some((n) => n !== 0)) spent.push({ label: t("overviewUnsorted"), row: c.unsortedOut });
        return <section class="panel report-currency" key={c.currency}>
          {/* (the widest table scrolls inside its panel, and the keyboard can scroll it too) */}
          <div class="report-wrap" tabIndex={0} role="region" aria-labelledby={id}>
            <table class="report-table">
              <caption class="sub" id={id}>{t("reportCaption", { year: view.year!, currency: c.currency })}</caption>
              <thead><tr><th scope="col">{t("reportCategory")}</th>{MONTHS.map((i) => <th scope="col" key={i}>{monthName(i)}</th>)}<th scope="col">{t("reportTotal")}</th></tr></thead>
              <tbody class="report-sums">
                {line(t("overviewIn"), c.income)}
                {line(t("overviewOut"), c.spending)}
                {line(t("overviewNet"), c.net, true, "report-net")}
              </tbody>
              {group("reportIncome", earned)}
              {group("reportSpending", spent)}
            </table>
          </div>
          {(c.movedOut !== 0 || c.movedIn !== 0) && <p class="hint">{t("overviewMoved", { out: amountText(c.movedOut, c.currency), in: amountText(c.movedIn, c.currency) })}</p>}
        </section>;
      })}
    </>}
  </Shell>;
}
