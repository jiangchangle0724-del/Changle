// SVG geometry uses numbers; every colour and type size comes from the stylesheet's tokens.
// Tables and lists retain all the figures, including refunds and negative totals.
import type { Flow, Share } from "../../../src/app/overview";
import { getLang, t } from "../first-words";
import { useId, useRef, useState } from "preact/hooks";
import { addMonths, monthOf, type Day } from "../../../src/core/dates";
import { amountText, moneyText, spaced, todayHere } from "./common";
import { categoryClass } from "./category";
import { useFlip } from "./flip";
import { Chevron, Sign, signOf, Swatch } from "./glyphs";

export const monthText = (month: string): string => spaced(new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`)));
/** A month's own name, without its year, as the days are named (meters.tsx `dayText`): "11 月", "November". */
export const monthName = (month: string): string => getLang() === "zh" ? spaced(`${Number(month.slice(5, 7))}月`) : new Intl.DateTimeFormat("en-CA", { month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
/** The same where it stands by itself: with its year, for one that is neither this year's nor near. */
export const monthSaid = (month: string, today: Day = todayHere()): string => (month.slice(0, 4) !== today.slice(0, 4) && month < monthOf(addMonths(`${monthOf(today)}-01`, -4)) ? monthText : monthName)(month);
export const shortMonth = (month: string): string => spaced(new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { month: "short", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`)));

export { categoryClass };

/** A part of a whole as it is said beside an amount: "55%", "<1%". */
export const shareText = (amount: number, total: number): string => {
  const pct = amount / total * 100;
  return pct > 0 && pct < 1 ? t("overviewTinyPercent") : t("overviewPercent", { n: Math.round(pct) });
};
/** What the shares of a month are of: all that went out. Where one category got back more than it spent, that is more than the month's total, of which the others could be 300%. */
export const wholeOf = (rows: readonly Share[], total: number): number => Math.max(total, rows.reduce((sum, r) => sum + Math.max(0, r.amount), 0));

/**
 * Where a month's money went, most first: each category's key, its name, its amount and share, and a thin bar under
 * them as long as its part beside the largest. Past `most` of them the rest are one row that leads to all of them
 * (`rest`), or are left out. A category whose refunds outweigh what went out is left to the overview, which shows `all`
 * of them: its amount, with no share and no bar. `at`: the one brought forward in the picture over the list (the
 * overview's ring), which pointing at a line, or reaching it with the keys, changes.
 */
export function Spend({ rows, total, currency, categoryText, most = 6, open, rest, all, at, onAt }: { rows: Share[]; total: number; currency: string; categoryText: (id: string | null) => string; most?: number; open?: (category: string | null) => void; rest?: () => void; all?: boolean; at?: string | null; onAt?: (key: string | null) => void }) {
  const goHint = useId();
  const list = useRef<HTMLUListElement>(null);
  const out = all ? rows : rows.filter((r) => r.amount > 0);
  // (one more than there is room for is shown rather than counted)
  const shown = out.slice(0, rest && out.length === most + 1 ? out.length : most), others = rest ? out.slice(shown.length) : [];
  const top = Math.max(0, ...shown.map((r) => r.amount));
  useFlip(list, shown.map((r) => r.category).join());
  if (shown.length === 0) return <p class="hint">{t(rows.some((r) => r.amount < 0) ? "spendBack" : "overviewNoShares")}</p>;
  const whole = wholeOf(rows, total);
  return <div>
    {open && <span id={goHint} class="sr-only">{t("spendOpenHint")}</span>}
    <ul class="spend-list" ref={list}>{shown.map((r) => {
      const words = <>
        <Swatch category={r.category} />
        <span class="spend-name">{categoryText(r.category)}</span>
        <span class="spend-amount">{amountText(r.amount, currency)}{r.amount > 0 && <small> · {shareText(r.amount, whole)}</small>}</span>
        {r.amount > 0 && <svg class="spend-bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <rect class="spend-track" x={0} y={0} width={100} height={4} />
          <rect class={`spend-fill ${categoryClass(r.category)}`} x={0} y={0} width={Math.max(1.5, r.amount / top * 100)} height={4} />
        </svg>}
        {open && <Chevron />}
      </>;
      const key = r.category ?? "", flat = r.amount > 0 ? "" : " spend-flat";
      return <li class={at === key ? "spend-item is-at" : "spend-item"} key={r.category ?? "unsorted"} data-key={r.category ?? "unsorted"}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") onAt?.(key); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") onAt?.(null); }}>
        {open ? <button type="button" class={`share-pick spend-row spend-pick${flat}`} aria-describedby={goHint} onClick={() => open(r.category)}
          onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) onAt?.(key); }} onBlur={() => onAt?.(null)}>{words}</button> : <div class={`spend-row${flat}`}>{words}</div>}
      </li>;
    })}
    {others.length > 0 && <li class="spend-item" key="rest" data-key="rest">
      <button type="button" class="share-pick spend-row spend-pick spend-flat spend-rest" onClick={rest}>
        <Sign d={signOf("other")} />
        <span class="spend-name">{t("spendRest", { n: others.length })}</span>
        <span class="spend-amount">{amountText(others.reduce((sum, r) => sum + r.amount, 0), currency)}</span>
        <Chevron />
      </button>
    </li>}</ul></div>;
}

/** A bar from `from` (the line of nothing) to `to`, its far end rounded: up for an amount, down for one below zero. */
export function bar(x: number, width: number, from: number, to: number): string {
  const height = Math.abs(to - from);
  if (height < 0.5) return "";
  const r = Math.min(5, width / 2, height);
  const end = to < from ? 1 : -1;
  // (up: the top corners are round; down: the bottom ones)
  return `M${x},${from}V${to + end * r}Q${x},${to} ${x + r},${to}H${x + width - r}Q${x + width},${to} ${x + width},${to + end * r}V${from}Z`;
}

/**
 * Money in and out for each of a few months, as pairs of bars, this month's strongest. Pointing at or pressing a month
 * says its figures on the line under the chart, which otherwise says this month's; every month's figures are in the
 * table under it too. Where no month's records say what came in, what went out stands by itself.
 */
export function Bars({ rows, currency, folded = false }: { rows: Flow[]; currency: string; folded?: boolean }) {
  const [at, setAt] = useState<number | null>(null);
  const min = Math.min(0, ...rows.flatMap((r) => [r.income, r.spending]));
  const max = Math.max(0, ...rows.flatMap((r) => [r.income, r.spending]));
  const range = max - min || 1;
  const y = (amount: number): number => 14 + (max - amount) / range * 150;
  const zero = y(0);
  const slot = 336 / Math.max(1, rows.length);
  const said = rows[at ?? rows.length - 1], both = rows.some((r) => r.known !== false);
  // (the numbers of every month, as a table: on the home, folded under its own line)
  const table = (
    <table class="overview-flow chart-table">
      <caption class="sub">{t("overviewFlow")}</caption>
      <thead><tr><th scope="col">{t("overviewMonth")}</th>{both && <th scope="col">{t("overviewIn")}</th>}<th scope="col">{t("overviewOut")}</th>{both && <th scope="col">{t("overviewNet")}</th>}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.month}><th scope="row">{monthText(r.month)}</th>{both && <td>{r.known === false ? "–" : amountText(r.income, currency)}</td>}<td>{amountText(r.spending, currency)}</td>{both && <td>{r.known === false ? "–" : moneyText(r.net, currency)}</td>}</tr>)}</tbody>
    </table>
  );
  return <div class="chart-block">
    <svg class="chart-svg chart-bars" viewBox="0 0 360 200" role="img" aria-label={t("chartBars", { currency })} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }}>
      <line class="chart-axis" x1={12} x2={348} y1={zero} y2={zero} />
      {rows.map((r, i) => {
        const x = 12 + slot * (i + 0.5);
        const width = Math.min(18, slot / 3.2);
        return <g key={r.month} class={`chart-bar-month${i === rows.length - 1 ? " is-now" : ""}${at === i ? " is-at" : ""}`}>
          <rect class="chart-bar-slot" x={12 + slot * i + 2} y={4} width={slot - 4} height={192} rx={12} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)} />
          {both && <path class="chart-income" d={bar(x - width - 2, width, zero, y(r.income))} />}
          <path class="chart-spending" d={bar(both ? x + 2 : x - width / 2, width, zero, y(r.spending))} />
          <text class="chart-month" x={x} y={188} text-anchor="middle">{shortMonth(r.month)}</text>
        </g>;
      })}
    </svg>
    {/* which bar is which, in words beside the colours (review); and the figures of the month pointed at, or this one */}
    <p class="chart-legend">{both && <span class="chart-category"><span class="chart-key chart-income-key" aria-hidden="true" />{t("overviewIn")}</span>}<span class="chart-category"><span class="chart-key chart-spending-key" aria-hidden="true" />{t("overviewOut")}</span></p>
    {said && <p class="chart-readout">{t(said.known === false ? "chartMonthOut" : "chartMonthSaid", { month: monthText(said.month), in: amountText(said.income, currency), out: amountText(said.spending, currency) })}</p>}
    {folded ? <details class="chart-details"><summary>{t("chartMonths")}</summary>{table}</details> : table}
  </div>;
}
