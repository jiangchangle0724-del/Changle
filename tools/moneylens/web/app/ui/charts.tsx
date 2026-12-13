// SVG geometry uses numbers; every colour and type size comes from the stylesheet's tokens.
// Tables and lists retain all the figures, including refunds and negative totals.
import type { Flow, Share } from "../../../src/app/overview";
import { getLang, t } from "../i18n";
import { useId, useState } from "preact/hooks";
import { amountText, moneyText } from "./common";
import { categoryClass } from "./category";
import { Swatch } from "./glyphs";

export const monthText = (month: string): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
/** A month's own name, without its year, as the days are named (meters.tsx `dayText`): "11 月", "November". */
export const monthName = (month: string): string => getLang() === "zh" ? `${Number(month.slice(5, 7))} 月` : new Intl.DateTimeFormat("en-CA", { month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
const shortMonth = (month: string): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { month: "short", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

export { categoryClass };

/**
 * The month's spending as a ring of its categories, and every category's figures in a list under it. Pointing at or
 * pressing a part of the ring, or a line of the list, brings that category forward and says its figures in the ring's
 * middle, where the whole month's total otherwise stands (the list says the same, so it is a picture with words).
 * `open`: pressing a line of the list that is already forward opens that category's lines (the transactions screen,
 * only them), where each can be filed again; a chevron shows on the line then, and a screen reader is told.
 */
export function Ring({ rows, total, currency, categoryText, open }: { rows: Share[]; total: number; currency: string; categoryText: (id: string | null) => string; open?: (category: string | null) => void }) {
  // the category brought forward ("" for what is not sorted), or none
  const [at, setAt] = useState<string | null>(null);
  const goHint = useId();
  // A signed part cannot be represented as an arc of a whole. Show its exact net in the list instead.
  const drawable = total > 0 && rows.every((r) => r.amount >= 0);
  const parts = rows.filter((r) => r.amount > 0);
  const percentOf = (amount: number): string => {
    const pct = total > 0 ? amount / total * 100 : null;
    return pct === null ? t("overviewNoPercent") : pct > 0 && pct < 1 ? t("overviewTinyPercent") : t("overviewPercent", { n: Math.round(pct) });
  };
  const forward = at === null ? undefined : rows.find((r) => (r.category ?? "") === at);
  let offset = 0;
  return <div class="chart-block">
    {drawable ? <div class={`chart-ring-shell${forward ? " is-at" : ""}`}>
      <svg class="chart-svg chart-ring" viewBox="0 0 240 240" role="img" aria-label={t("chartRing", { amount: amountText(total, currency) })} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }}>
        <circle class="chart-track" cx={120} cy={120} r={94} fill="none" stroke-width={24} />
        {parts.map((r) => {
          const share = r.amount / total * 100;
          const start = offset;
          offset += share;
          const key = r.category ?? "";
          // (a little paper between one category and the next, when there is more than one)
          const drawn = parts.length > 1 ? Math.max(0.25, share - 0.7) : share;
          return <circle key={key} class={`chart-segment ${categoryClass(r.category)}${at === null ? "" : at === key ? " is-at" : " is-dim"}`} cx={120} cy={120} r={94} fill="none" stroke-width={24} pathLength={100} stroke-dasharray={`${drawn} ${100 - drawn}`} stroke-dashoffset={-start} transform="rotate(-90 120 120)" onPointerEnter={(e) => { if (e.pointerType === "mouse") setAt(key); }} onPointerDown={() => setAt(at === key ? null : key)} />;
        })}
      </svg>
      {forward ? <div class="chart-ring-total"><span class="hint">{categoryText(forward.category)}</span><strong>{amountText(forward.amount, currency)}</strong><span class="hint">{percentOf(forward.amount)}</span></div>
        : <div class="chart-ring-total"><span class="hint">{t("overviewOut")}</span><strong>{amountText(total, currency)}</strong></div>}
    </div> : <p class="hint">{rows.some((r) => r.amount < 0) ? t("chartRefunds") : t("overviewNoShares")}</p>}
    {rows.length > 0 && <ul class="list chart-list">{rows.map((r) => {
      const key = r.category ?? "";
      // (a line opens its transactions whatever the ring can draw: a refund in another category, or more refunded than
      // spent in this one, takes nothing away from it: C47, finding 1)
      const pickable = open !== undefined || (drawable && r.amount > 0);
      const words = <div class="overview-share-words"><span class="chart-category"><Swatch category={r.category} />{categoryText(r.category)}</span><span>{amountText(r.amount, currency)} · {percentOf(r.amount)}</span></div>;
      // (a row with its own part of the ring brings that part forward when it is pressed, as the part itself does:
      // on a phone, where nothing hovers, this is the way to light the ring from the list. A tap or a key puts it back;
      // a mouse, whose hovering already brought it forward, keeps it there)
      return <li class={`overview-share${at === key ? " is-at" : ""}`} key={key} onPointerEnter={(e) => { if (e.pointerType === "mouse" && pickable) setAt(key); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }}>
        {pickable ? <button type="button" class={open ? "share-pick share-pick-go" : "share-pick"} aria-pressed={at === key} aria-describedby={open && at === key ? goHint : undefined}
          onClick={(e) => {
            // (pressed again while forward: its lines; a mouse brought it forward by pointing, so its first press opens them)
            if (open && at === key) return open(r.category);
            setAt((e as unknown as PointerEvent).pointerType === "mouse" || at !== key ? key : null);
          }}>
          {words}
          {open && <span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>}
        </button> : words}
      </li>;
    })}</ul>}
    {open && <span id={goHint} class="sr-only">{t("shareOpenHint")}</span>}
  </div>;
}

/**
 * Where this month's money went, most first: each category's key, its name, its amount and share, and a bar under
 * them as long as its part beside the largest: the home's short list, in one sheet (the overview has the ring and
 * every category). A category whose refunds outweigh what went out is left to it.
 */
export function Spend({ rows, total, currency, categoryText, most = 6, open }: { rows: Share[]; total: number; currency: string; categoryText: (id: string | null) => string; most?: number; open?: (category: string | null) => void }) {
  const goHint = useId();
  const shown = rows.filter((r) => r.amount > 0).slice(0, most);
  const top = shown[0]?.amount ?? 0;
  if (shown.length === 0) return <p class="hint">{rows.some((r) => r.amount < 0) ? t("chartRefunds") : t("overviewNoShares")}</p>;
  return <div>
    {open && <span id={goHint} class="sr-only">{t("spendOpenHint")}</span>}
    <ul class="spend-list">{shown.map((r) => {
    const pct = total > 0 ? r.amount / total * 100 : null;
    const percent = pct === null ? t("overviewNoPercent") : pct > 0 && pct < 1 ? t("overviewTinyPercent") : t("overviewPercent", { n: Math.round(pct) });
    const words = <>
      <Swatch category={r.category} />
      <span class="spend-name">{categoryText(r.category)}</span>
      <span class="spend-amount">{amountText(r.amount, currency)} · {percent}</span>
      <svg class="spend-bar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <rect class="spend-track" x={0} y={0} width={100} height={6} />
        <rect class={`spend-fill ${categoryClass(r.category)}`} x={0} y={0} width={top ? Math.max(1.5, r.amount / top * 100) : 0} height={6} />
      </svg>
      {open && <span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>}
    </>;
    return <li class="spend-item" key={r.category ?? "unsorted"}>
      {open ? <button type="button" class="share-pick spend-row spend-pick" aria-describedby={goHint} onClick={() => open(r.category)}>{words}</button> : <div class="spend-row">{words}</div>}
    </li>;
  })}</ul></div>;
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
 * table under it too.
 */
export function Bars({ rows, currency, folded = false }: { rows: Flow[]; currency: string; folded?: boolean }) {
  const [at, setAt] = useState<number | null>(null);
  const min = Math.min(0, ...rows.flatMap((r) => [r.income, r.spending]));
  const max = Math.max(0, ...rows.flatMap((r) => [r.income, r.spending]));
  const range = max - min || 1;
  const y = (amount: number): number => 14 + (max - amount) / range * 150;
  const zero = y(0);
  const slot = 336 / Math.max(1, rows.length);
  const said = rows[at ?? rows.length - 1];
  // (the numbers of every month, as a table: on the home, folded under its own line)
  const table = (
    <table class="overview-flow chart-table">
      <caption class="sub">{t("overviewFlow")}</caption>
      <thead><tr><th scope="col">{t("overviewMonth")}</th><th scope="col">{t("overviewIn")}</th><th scope="col">{t("overviewOut")}</th><th scope="col">{t("overviewNet")}</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.month}><th scope="row">{monthText(r.month)}</th><td>{amountText(r.income, currency)}</td><td>{amountText(r.spending, currency)}</td><td>{moneyText(r.net, currency)}</td></tr>)}</tbody>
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
          <path class="chart-income" d={bar(x - width - 2, width, zero, y(r.income))} />
          <path class="chart-spending" d={bar(x + 2, width, zero, y(r.spending))} />
          <text class="chart-month" x={x} y={188} text-anchor="middle">{shortMonth(r.month)}</text>
        </g>;
      })}
    </svg>
    {/* which bar is which, in words beside the colours (review); and the figures of the month pointed at, or this one */}
    <p class="chart-legend"><span class="chart-category"><span class="chart-key chart-income-key" aria-hidden="true" />{t("overviewIn")}</span><span class="chart-category"><span class="chart-key chart-spending-key" aria-hidden="true" />{t("overviewOut")}</span></p>
    {said && <p class="chart-readout">{t("chartMonthSaid", { month: monthText(said.month), in: amountText(said.income, currency), out: amountText(said.spending, currency) })}</p>}
    {folded ? <details class="chart-details"><summary>{t("chartMonths")}</summary>{table}</details> : table}
  </div>;
}
