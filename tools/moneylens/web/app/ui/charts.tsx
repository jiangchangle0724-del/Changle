// SVG geometry uses numbers; every colour and type size comes from the stylesheet's tokens.
// Tables and lists retain all the figures, including refunds and negative totals.
import type { CurrencyView, Flow, Share } from "../../../src/app/overview";
import type { SharePick } from "../../../src/app/transactions";
import type { Category } from "../../../src/core/classify";
import { total as sum } from "../../../src/core/money";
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

type Direction = "in" | "out";
export type FlowBand = {
  type: "category" | "other" | "kept" | "savings";
  amount: number;
  picks: SharePick[];
};

/** One currency of the selected month. Net refunds and returned income run backwards, but still open
 * their original category. The balance is separate from the six categories, even when it is tiny. */
export function moneyFlow(view: Pick<CurrencyView, "currency" | "totals" | "income" | "spending">, month: string, categories: readonly Category[]) {
  const { currency, totals, income, spending } = view;
  if (totals.income <= 0 || totals.spending <= 0) return null;
  const sides: Record<Direction, FlowBand[]> = { in: [], out: [] };
  const pick = (category: string | null, incoming: boolean): SharePick =>
    incoming ? { month, currency, category, kind: "income" } : { month, currency, category };
  for (const rows of [income, spending]) {
    const incoming = rows === income;
    for (const row of rows) {
      if (!row.amount) continue;
      const side = incoming === (row.amount > 0) ? "in" : "out";
      sides[side].push({ type: "category", amount: Math.abs(row.amount), picks: [pick(row.category, incoming)] });
    }
  }
  for (const bands of [sides.in, sides.out]) {
    bands.sort((a, b) => b.amount - a.amount);
    const rest = bands.splice(6);
    if (rest.length) bands.push({ type: "other", amount: sum(rest.map((b) => b.amount)), picks: rest.flatMap((b) => b.picks) });
  }
  if (totals.net) {
    const kept = totals.net > 0;
    // A month's lines include categories whose charges and reversals cancelled exactly (no visible share).
    const picks = (kept ? income : spending).map((r) => pick(r.category, kept));
    for (const c of categories) {
      if (c.kind === (kept ? "income" : "expense") && totals.byCategory[c.id] === 0) picks.push(pick(c.id, kept));
    }
    sides[kept ? "out" : "in"].push({ type: kept ? "kept" : "savings", amount: Math.abs(totals.net), picks });
  }
  return sides;
}

/** The two stacks meet in a common pool. No one source is assigned to a particular bill.
 * Leave the same space for gaps on both sides so a cent has the same thickness everywhere.
 * Five fixed label slots in the 280-unit picture. Centres of bands at least one slot tall
 * must fall in distinct slots. The other labels go below, in normal document flow. */
export function flowLayout(sides: Record<Direction, FlowBand[]>) {
  const height = 280, gap = 4;
  const volume = sum(sides.in.map((b) => b.amount));
  const space = height - gap * (Math.max(sides.in.length, sides.out.length) - 1);
  const column = (bands: FlowBand[]) => {
    const top = (height - space - gap * (bands.length - 1)) / 2;
    let used = 0;
    return bands.map((band, i) => {
      const start = used / volume;
      used += band.amount;
      const thick = band.amount / volume * space;
      const y = top + start * space + gap * i;
      const middle = height * (0.15 + start * 0.7);
      const end = middle + height * 0.7 * band.amount / volume;
      const slot = thick >= height / 5 ? Math.floor((y + thick / 2) / (height / 5)) : null;
      const path = `M0 ${y} H6 C48 ${y} 52 ${middle} 100 ${middle} V${end} C52 ${end} 48 ${y + thick} 6 ${y + thick} H0 Z`;
      return { ...band, y, thick, slot, path };
    });
  };
  return { in: column(sides.in), out: column(sides.out), volume };
}

type PlacedBand = ReturnType<typeof flowLayout>["in"][number];
const directions = ["in", "out"] as const;
const directionText = (side: Direction) => t(side === "in" ? "flowSource" : "flowUse");
const bandClass = (b: FlowBand) => b.type === "category" ? categoryClass(b.picks[0]!.category) : `flow-${b.type}`;

export function MoneyFlow({ sides, month, currency, categoryText, open }: {
  sides: Record<Direction, FlowBand[]>; month: string; currency: string;
  categoryText: (id: string | null) => string; open: (band: FlowBand, side: Direction) => void;
}) {
  const layout = flowLayout(sides);
  const title = t("flowTitle", { month: monthText(month), currency });
  const name = (b: FlowBand, side: Direction) => {
    if (b.type !== "category") return t(b.type === "other" ? "flowOther" : b.type === "kept" ? "flowKept" : "flowSavings");
    const pick = b.picks[0]!;
    const name = categoryText(pick.category);
    return (pick.kind === "income") === (side === "in") ? name : t(side === "in" ? "flowRefund" : "flowReversal", { name });
  };
  const label = (b: PlacedBand, side: Direction) => {
    const text = name(b, side);
    const amount = amountText(b.amount, currency);
    return <button type="button" class="flow-label" aria-label={`${directionText(side)} · ${text} · ${amount}`} onClick={() => open(b, side)}>
      {b.slot === null && <span class={`chart-key ${bandClass(b)}`} aria-hidden="true" />}
      <span>{text}</span><strong>{amount}</strong>
    </button>;
  };
  return <div class="chart-block">
    <div class="flow-head">{directions.map((side) => <span key={side}>{directionText(side)}</span>)}</div>
    <div class="flow-picture">
      {directions.map((side) => <div key={side} class={`flow-labels flow-${side}`}>
        {Array.from({ length: 5 }, (_, slot) => {
          const band = layout[side].find((b) => b.slot === slot);
          return band ? label(band, side) : <span aria-hidden="true" />;
        })}
      </div>)}
      {/* The buttons give every ribbon a keyboard and screen reader equivalent, including hairline amounts. */}
      <svg class="flow-svg" viewBox="0 0 200 280" preserveAspectRatio="none" role="img" aria-label={title}>
        <title>{title}</title>
        {directions.map((side) => <g key={side} class={`flow-${side}`} transform={side === "out" ? "translate(200 0) scale(-1 1)" : undefined}>
          {layout[side].map((b, i) => <g key={i} class={`flow-band ${bandClass(b)}`} onClick={() => open(b, side)}>
            <title>{name(b, side)} · {amountText(b.amount, currency)}</title>
            <path d={b.path} />
            <rect width={6} height={b.thick} y={b.y} />
          </g>)}
        </g>)}
      </svg>
    </div>
    {directions.map((side) => {
      const small = layout[side].filter((b) => b.slot === null);
      return small.length > 0 && <div class="flow-small" key={side}>
        <h3 class="hint">{directionText(side)}</h3>
        {small.map((b) => label(b, side))}
      </div>;
    })}
    <details class="chart-details flow-details">
      <summary>{t("flowNumbers")}</summary>
      <table class="overview-flow">
        <caption class="sr-only">{title}</caption>
        {directions.map((side) => <tbody key={side}>
          <tr><th scope="rowgroup" colSpan={2}>{directionText(side)}</th></tr>
          {layout[side].map((b) => <tr><th scope="row">{name(b, side)}</th><td>{amountText(b.amount, currency)}</td></tr>)}
          <tr><th scope="row">{t("flowTotal")}</th><td>{amountText(layout.volume, currency)}</td></tr>
        </tbody>)}
      </table>
    </details>
  </div>;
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
