// A read-only view. Vault lifetime and sync follow Ledger; no figures or merchant words leave the device.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { bookOf } from "../../../src/app/ledger";
import { overviewOf, type Share } from "../../../src/app/overview";
import type { Rhythm } from "../../../src/core/recurring";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { HttpRemote } from "../../../src/web/remote";
import { getLang, t, type Key } from "../i18n";
import { amountText, moneyText, Note, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { openRoom, type Room } from "./room";

const RHYTHM: Record<Rhythm, Key> = { weekly: "overviewWeekly", fortnightly: "overviewFortnightly", monthly: "overviewMonthly", quarterly: "overviewQuarterly", yearly: "overviewYearly" };
const monthText = (month: string): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

export function Overview({ vault, back, locked, gone, signedOut }: { vault: OpenVault; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [version, setVersion] = useState(0);
  const [month, setMonth] = useState<string>();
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
      const remote = new HttpRemote();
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
  const categories = bookOf(room.store).categories;
  const categoryText = (id: string | null): string => {
    const c = categories.find((c) => c.id === id);
    return c ? (getLang() === "zh" ? c.zh : c.en) : t("overviewUnsorted");
  };
  return <Shell back={back} heading="overviewTitle">
    <SyncLine sync={sync} />
    {room.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {view.month === null ? <p class="lead">{t("overviewEmpty")}</p> : <>
      <div class="field">
        <label class="field-label" for="overview-month">{t("overviewMonth")}</label>
        <select id="overview-month" value={view.month} onChange={(e) => setMonth(e.currentTarget.value)}>{view.months.map((m) => <option key={m} value={m}>{monthText(m)}</option>)}</select>
      </div>
      {view.currencies.map((c) => <section class="overview-currency" key={c.currency} aria-label={c.currency}>
        {view.currencies.length > 1 && <h2 class="sub">{c.currency}</h2>}
        <dl class="overview-totals panel">
          <div><dt>{t("overviewIn")}</dt><dd>{amountText(c.totals.income, c.currency)}</dd></div>
          <div><dt>{t("overviewOut")}</dt><dd>{amountText(c.totals.spending, c.currency)}</dd></div>
          <div><dt>{t("overviewNet")}</dt><dd>{moneyText(c.totals.net, c.currency)}</dd></div>
        </dl>
        <Shares heading="overviewSpending" rows={c.spending} total={c.totals.spending} currency={c.currency} categoryText={categoryText} />
        <Shares heading="overviewIncome" rows={c.income} total={c.totals.income} currency={c.currency} categoryText={categoryText} />
        {(c.totals.movedOut !== 0 || c.totals.movedIn !== 0) && <p class="hint">{t("overviewMoved", { out: amountText(c.totals.movedOut, c.currency), in: amountText(c.totals.movedIn, c.currency) })}</p>}
        <table class="overview-flow">
          <caption class="sub">{t("overviewFlow")}</caption>
          <thead><tr><th scope="col">{t("overviewMonth")}</th><th scope="col">{t("overviewIn")}</th><th scope="col">{t("overviewOut")}</th><th scope="col">{t("overviewNet")}</th></tr></thead>
          <tbody>{c.flow.map((f) => <tr key={f.month}><th scope="row">{monthText(f.month)}</th><td>{amountText(f.income, c.currency)}</td><td>{amountText(f.spending, c.currency)}</td><td>{moneyText(f.net, c.currency)}</td></tr>)}</tbody>
        </table>
        <section class="panel">
          <h2 class="sub">{t("overviewRecurring")}</h2>
          <p class="hint">{t("overviewPattern")}</p>
          {c.recurring.length === 0 ? <p class="hint">{t("overviewNoRecurring")}</p> : <ul class="list">{c.recurring.map((r) => <li class="list-item" key={`${r.merchant}-${r.first}-${r.typical}`}>
            <span class="list-main">{r.merchant}</span>
            <span class="list-sub">{t(RHYTHM[r.rhythm])} · {r.varies ? t("overviewAbout", { amount: amountText(r.typical, c.currency) }) : amountText(r.typical, c.currency)}</span>
            <span class="list-sub">{t("overviewNext", { day: r.next })}</span>
            <span class="list-sub">{t("overviewPerYear", { amount: amountText(r.yearly, c.currency) })}</span>
          </li>)}</ul>}
          {c.recurring.length > 0 && <p>{t("overviewYearTotal", { amount: amountText(c.recurringYearly, c.currency) })}</p>}
        </section>
      </section>)}
    </>}
  </Shell>;
}

function Shares({ heading, rows, total, currency, categoryText }: { heading: Key; rows: Share[]; total: number; currency: string; categoryText: (id: string | null) => string }) {
  const largest = Math.max(0, ...rows.map((r) => r.amount));
  return <section class="panel">
    <h2 class="sub">{t(heading)}</h2>
    {rows.length === 0 ? <p class="hint">{t("overviewNoShares")}</p> : <ul class="list">{rows.map((r) => {
      const pct = total > 0 ? r.amount / total * 100 : null;
      const percent = pct === null ? t("overviewNoPercent") : pct > 0 && pct < 1 ? t("overviewTinyPercent") : t("overviewPercent", { n: Math.round(pct) });
      return <li class="overview-share" key={r.category ?? "unsorted"}>
        <div class="overview-share-words"><span>{categoryText(r.category)}</span><span>{amountText(r.amount, currency)} · {percent}</span></div>
        {r.amount > 0 && <svg class="overview-bar" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width={r.amount / largest * 100} height={1} /></svg>}
      </li>;
    })}</ul>}
  </section>;
}
