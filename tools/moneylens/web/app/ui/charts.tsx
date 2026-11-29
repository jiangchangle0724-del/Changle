// SVG geometry uses numbers; every colour and type size comes from the stylesheet's tokens.
// Tables and lists retain all the figures, including refunds and negative totals.
import { CATEGORIES } from "../../../src/core/classify";
import type { Flow, Share } from "../../../src/app/overview";
import { getLang, t } from "../i18n";
import { amountText, moneyText } from "./common";

export const monthText = (month: string): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
const shortMonth = (month: string): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { month: "short", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

// A category keeps its colour as its amount and position in the list change.
export function categoryClass(category: string | null): string {
  if (category === null) return "category-unsorted";
  const builtIn = CATEGORIES.findIndex((c) => c.id === category);
  const index = builtIn < 0 ? [...category].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) : builtIn;
  return `category-${index % 17}`;
}

export function Ring({ rows, total, currency, categoryText }: { rows: Share[]; total: number; currency: string; categoryText: (id: string | null) => string }) {
  // A signed part cannot be represented as an arc of a whole. Show its exact net in the list instead.
  const drawable = total > 0 && rows.every((r) => r.amount >= 0);
  let offset = 0;
  return <div class="chart-block">
    {drawable ? <div class="chart-ring-shell">
      <svg class="chart-svg chart-ring" viewBox="0 0 240 240" role="img" aria-label={t("chartRing", { amount: amountText(total, currency) })}>
        <circle class="chart-track" cx={120} cy={120} r={94} fill="none" stroke-width={24} />
        {rows.filter((r) => r.amount > 0).map((r) => {
          const share = r.amount / total * 100;
          const start = offset;
          offset += share;
          return <circle key={r.category ?? "unsorted"} class={`chart-segment ${categoryClass(r.category)}`} cx={120} cy={120} r={94} fill="none" stroke-width={24} pathLength={100} stroke-dasharray={`${share} ${100 - share}`} stroke-dashoffset={-start} transform="rotate(-90 120 120)" />;
        })}
      </svg>
      <div class="chart-ring-total"><span class="hint">{t("overviewOut")}</span><strong>{amountText(total, currency)}</strong></div>
    </div> : <p class="hint">{rows.some((r) => r.amount < 0) ? t("chartRefunds") : t("overviewNoShares")}</p>}
    {rows.length > 0 && <ul class="list chart-list">{rows.map((r) => {
      const pct = total > 0 ? r.amount / total * 100 : null;
      const percent = pct === null ? t("overviewNoPercent") : pct > 0 && pct < 1 ? t("overviewTinyPercent") : t("overviewPercent", { n: Math.round(pct) });
      return <li class="overview-share" key={r.category ?? "unsorted"}>
        <div class="overview-share-words"><span class="chart-category"><span class={`chart-key ${categoryClass(r.category)}`} aria-hidden="true" />{categoryText(r.category)}</span><span>{amountText(r.amount, currency)} · {percent}</span></div>
      </li>;
    })}</ul>}
  </div>;
}

/**
 * Where this month's money went, most first, as bars under their names and amounts: the home's short list, in one
 * sheet (the overview has the ring and every category). A category whose refunds outweigh what went out is left to it.
 */
export function Spend({ rows, total, currency, categoryText, most = 6 }: { rows: Share[]; total: number; currency: string; categoryText: (id: string | null) => string; most?: number }) {
  const shown = rows.filter((r) => r.amount > 0).slice(0, most);
  const top = shown[0]?.amount ?? 0;
  if (shown.length === 0) return <p class="hint">{rows.some((r) => r.amount < 0) ? t("chartRefunds") : t("overviewNoShares")}</p>;
  return <ul class="spend-list">{shown.map((r) => {
    const pct = total > 0 ? r.amount / total * 100 : null;
    const percent = pct === null ? t("overviewNoPercent") : pct > 0 && pct < 1 ? t("overviewTinyPercent") : t("overviewPercent", { n: Math.round(pct) });
    return <li class="spend-row" key={r.category ?? "unsorted"}>
      <span class="chart-category"><span class={`chart-key ${categoryClass(r.category)}`} aria-hidden="true" />{categoryText(r.category)}</span>
      <span class="spend-amount">{amountText(r.amount, currency)} · {percent}</span>
      <svg class="spend-bar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <rect class="spend-track" x={0} y={0} width={100} height={6} />
        <rect class={`spend-fill ${categoryClass(r.category)}`} x={0} y={0} width={top ? r.amount / top * 100 : 0} height={6} />
      </svg>
    </li>;
  })}</ul>;
}

export function Bars({ rows, currency, folded = false }: { rows: Flow[]; currency: string; folded?: boolean }) {
  const min = Math.min(0, ...rows.flatMap((r) => [r.income, r.spending]));
  const max = Math.max(0, ...rows.flatMap((r) => [r.income, r.spending]));
  const range = max - min || 1;
  const y = (amount: number): number => 16 + (max - amount) / range * 144;
  const zero = y(0);
  const slot = 320 / Math.max(1, rows.length);
  // (the numbers of every month, as a table: on the home, folded under its own line)
  const table = (
    <table class="overview-flow chart-table">
      <caption class="sub">{t("overviewFlow")}</caption>
      <thead><tr><th scope="col">{t("overviewMonth")}</th><th scope="col">{t("overviewIn")}</th><th scope="col">{t("overviewOut")}</th><th scope="col">{t("overviewNet")}</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.month}><th scope="row">{monthText(r.month)}</th><td>{amountText(r.income, currency)}</td><td>{amountText(r.spending, currency)}</td><td>{moneyText(r.net, currency)}</td></tr>)}</tbody>
    </table>
  );
  return <div class="chart-block">
    <svg class="chart-svg chart-bars" viewBox="0 0 360 200" role="img" aria-label={t("chartBars", { currency })}>
      <line class="chart-axis" x1={20} x2={340} y1={zero} y2={zero} />
      {rows.map((r, i) => {
        const x = 20 + slot * (i + 0.5);
        const width = Math.min(16, slot / 3);
        return <g key={r.month}>
          <rect class="chart-income" x={x - width - 2} y={Math.min(zero, y(r.income))} width={width} height={Math.abs(zero - y(r.income))} />
          <rect class="chart-spending" x={x + 2} y={Math.min(zero, y(r.spending))} width={width} height={Math.abs(zero - y(r.spending))} />
          <text class="chart-month" x={x} y={188} text-anchor="middle">{shortMonth(r.month)}</text>
        </g>;
      })}
    </svg>
    {/* which bar is which, in words beside the colours (review) */}
    <p class="chart-legend"><span class="chart-category"><span class="chart-key chart-income-key" aria-hidden="true" />{t("overviewIn")}</span><span class="chart-category"><span class="chart-key chart-spending-key" aria-hidden="true" />{t("overviewOut")}</span></p>
    {folded ? <details class="chart-details"><summary>{t("chartMonths")}</summary>{table}</details> : table}
  </div>;
}

export function Pace({ current, previous, currency }: { current: number[]; previous: number[]; currency: string }) {
  const days = Math.max(1, current.length, previous.length);
  const min = Math.min(0, ...current, ...previous);
  const max = Math.max(0, ...current, ...previous);
  const range = max - min || 1;
  const x = (i: number): number => 16 + (i + 1) / days * 328;
  const y = (amount: number): number => 16 + (max - amount) / range * 144;
  const points = (values: number[]): string => [`16,${y(0)}`, ...values.map((amount, i) => `${x(i)},${y(amount)}`)].join(" ");
  return <div class="chart-block">
    <div class="chart-legend">
      <p class="chart-current-words">{t("chartThisMonth", { amount: amountText(current.at(-1) ?? 0, currency) })}</p>
      <p class="chart-previous-words">{t("chartLastMonth", { amount: amountText(previous.at(-1) ?? 0, currency) })}</p>
    </div>
    <svg class="chart-svg chart-pace" viewBox="0 0 360 188" role="img" aria-label={t("chartPace", { currency })}>
      <line class="chart-axis" x1={16} x2={344} y1={y(0)} y2={y(0)} />
      <polyline class="chart-previous" points={points(previous)} fill="none" />
      <polyline class="chart-current" points={points(current)} fill="none" />
      <text class="chart-month" x={x(0)} y={182} text-anchor="middle">{1}</text>
      <text class="chart-month" x={x(days - 1)} y={182} text-anchor="end">{days}</text>
    </svg>
    <details class="chart-details"><summary>{t("chartDaily")}</summary>
      <table class="overview-flow chart-table">
        <thead><tr><th scope="col">{t("chartDay")}</th><th scope="col">{t("chartCurrent")}</th><th scope="col">{t("chartPrevious")}</th></tr></thead>
        <tbody>{Array.from({ length: days }, (_, i) => <tr key={i}><th scope="row">{i + 1}</th><td>{current[i] === undefined ? t("chartMissing") : amountText(current[i]!, currency)}</td><td>{previous[i] === undefined ? t("chartMissing") : amountText(previous[i]!, currency)}</td></tr>)}</tbody>
      </table>
    </details>
  </div>;
}
