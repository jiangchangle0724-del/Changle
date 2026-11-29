// The same read-only home for the open vault and the invented demo. Figures stay on this device.
import { accounts, bookOf, imports, txns } from "../../../src/app/ledger";
import { insightsOf, type Insight } from "../../../src/app/insights";
import { overviewData, type Flow, type Share } from "../../../src/app/overview";
import { summarize } from "../../../src/core/analytics";
import { addDays, addMonths, monthOf, type Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { amountText, dateText, moneyText, todayHere, useLang } from "./common";
import { kindText } from "./Import";
import { Bars, monthText, Pace, Ring } from "./charts";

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

export function Dashboard({ store, importing, ledger, overview, privacy, accountsId = "accounts-title" }: {
  store: Store | null; importing: () => void; ledger: (account: string | null) => void;
  overview: () => void; privacy: () => void; accountsId?: string;
}) {
  useLang();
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
    const values: number[] = [];
    if (data) for (let day = start; day <= end; day = addDays(day, 1)) values.push(summarize(data.entries, data.kindOf, { from: start, to: day })[currency]?.spending ?? 0);
    return values;
  };
  const done = store ? imports(store) : [];
  return <div class="dashboard">
    {store && lines.length === 0 && <p class="hint">{t("dashEmpty")}</p>}
    {currencies.map((currency) => {
      const c = totals[currency];
      return <section class="panel dashboard-month" key={currency} aria-label={`${t("dashMonth")} · ${currency}`}>
        <h2 class="sub">{t("dashMonth")} · {monthText(month)}{many ? ` · ${currency}` : ""}</h2>
        <p class="hint">{t("overviewOut")}</p>
        <p class="dashboard-amount">{amountText(c?.spending ?? 0, currency)}</p>
        <dl class="overview-totals">
          <div><dt>{t("overviewIn")}</dt><dd>{amountText(c?.income ?? 0, currency)}</dd></div>
          <div><dt>{t("overviewNet")}</dt><dd>{moneyText(c?.net ?? 0, currency)}</dd></div>
        </dl>
        <Pace currency={currency} current={pace(currency, first, today)} previous={pace(currency, addMonths(first, -1), addDays(first, -1))} />
      </section>;
    })}
    {found.length > 0 && <section class="dashboard-insights" aria-labelledby="dashboard-insights">
      <h2 class="sub" id="dashboard-insights">{t("dashInsights")}</h2>
      <ul class="list">{found.map((i, n) => <li class="panel" key={`${i.currency}-${i.kind}-${n}`}><p>{insightText(i, categoryText)}</p>{many && <p class="hint">{i.currency}</p>}</li>)}</ul>
    </section>}
    {currencies.map((currency) => <section class="panel" key={currency}>
      <h2 class="sub">{t("dashWhere")}{many ? ` · ${currency}` : ""}</h2>
      <Ring rows={shares(currency)} total={totals[currency]?.spending ?? 0} currency={currency} categoryText={categoryText} />
    </section>)}
    {currencies.map((currency) => {
      const rows: Flow[] = Object.entries(history).map(([month, values]) => ({ month, income: values[currency]?.income ?? 0, spending: values[currency]?.spending ?? 0, net: values[currency]?.net ?? 0 }));
      return <section class="panel" key={currency}><h2 class="sub">{t("dashFlow")}{many ? ` · ${currency}` : ""}</h2><Bars rows={rows} currency={currency} /></section>;
    })}
    {held.length > 0 && <section class="panel" aria-labelledby={accountsId}>
      <h2 class="sub" id={accountsId}>{t("homeAccounts")}</h2>
      <ul class="list">{held.map((a) => {
        const last = done.filter((i) => i.account === a.id).map((i) => i.at).sort().at(-1);
        return <li key={a.id}><button type="button" class="list-item pick" onClick={() => ledger(a.id)}>
          <span class="list-main">{a.name}</span>
          <span class="list-sub facts"><span>{kindText(a.kind)} · {a.currency}</span><span>{t("homeAccountLines", { n: txns(store!, a.id).length })}</span>{last && <span>{t("homeAccountLast", { at: dateText(Date.parse(last)) })}</span>}</span>
        </button></li>;
      })}</ul>
    </section>}
    <button type="button" class="btn btn-primary btn-block" onClick={importing} disabled={!store}>{t("importLink")}</button>
    {store && <>
      <div class="row overview-links">
        {held.length > 0 && <button type="button" class="btn btn-quiet" onClick={() => ledger(null)}>{t("ledgerLink")}</button>}
        <button type="button" class="btn btn-quiet" onClick={overview}>{t("overviewLink")}</button>
      </div>
      <button type="button" class="btn btn-quiet btn-block" onClick={privacy}>{t("privacyLink")}</button>
    </>}
  </div>;
}
