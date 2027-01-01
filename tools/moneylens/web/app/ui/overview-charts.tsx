// Only Overview draws the interactive ring, the ribbons and the months' pairs of bars. Load them with that screen.
import type { CurrencyView, Flow, Share } from "../../../src/app/overview";
import type { SharePick } from "../../../src/app/transactions";
import type { Category } from "../../../src/core/classify";
import { total as sum } from "../../../src/core/money";
import { getLang, t } from "../i18n";
import { useState } from "preact/hooks";
import { amountText, moneyText } from "./common";
import { categoryClass } from "./category";
import { bar, monthText, shareText, shortMonth, Spend, wholeOf } from "./charts";

/**
 * The month's spending as a ring of its categories, and every category's figures in a list under it. Pointing at or
 * pressing a part of the ring, or a line of the list, brings that category forward and says its figures in the ring's
 * middle, where the whole month's total otherwise stands (the list says the same, so it is a picture with words).
 * `open`: pressing a line of the list opens that category's lines (the transactions screen, only them), where each can
 * be filed again.
 */
export function Ring({ rows, total, currency, categoryText, open, month }: { rows: Share[]; total: number; currency: string; categoryText: (id: string | null) => string; open?: (category: string | null) => void; month?: string }) {
  // the category brought forward ("" for what is not sorted), or none
  const [at, setAt] = useState<string | null>(null);
  // (a category that got back more than it spent is no part of a ring: it is said under it, and has its figure in the list)
  const parts = rows.filter((r) => r.amount > 0), back = rows.filter((r) => r.amount < 0), whole = wholeOf(rows, total), middle = total > 0 ? total : whole;
  const forward = at === null ? undefined : rows.find((r) => (r.category ?? "") === at);
  let offset = 0;
  return <div class="chart-block">
    {parts.length > 0 ? <div class={`chart-ring-shell${forward ? " is-at" : ""}`}>
      <svg class="chart-svg chart-ring" viewBox="0 0 240 240" role="img" aria-label={t("chartRing", { amount: amountText(middle, currency) })} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }}>
        <circle class="chart-track" cx={120} cy={120} r={94} fill="none" stroke-width={24} />
        {parts.map((r) => {
          const share = r.amount / whole * 100;
          const start = offset;
          offset += share;
          const key = r.category ?? "";
          // (a little paper between one category and the next, when there is more than one)
          const drawn = parts.length > 1 ? Math.max(0.25, share - 0.7) : share;
          return <circle key={key} class={`chart-segment ${categoryClass(r.category)}${at === null ? "" : at === key ? " is-at" : " is-dim"}`} cx={120} cy={120} r={94} fill="none" stroke-width={24} pathLength={100} stroke-dasharray={`${drawn} ${100 - drawn}`} stroke-dashoffset={-start} transform="rotate(-90 120 120)" onPointerEnter={(e) => { if (e.pointerType === "mouse") setAt(key); }} onPointerDown={() => setAt(at === key ? null : key)} />;
        })}
      </svg>
      {forward ? <div class="chart-ring-total"><span class="hint">{categoryText(forward.category)}</span><strong>{amountText(forward.amount, currency)}</strong>{forward.amount > 0 && <span class="hint">{shareText(forward.amount, whole)}</span>}</div>
        : <div class="chart-ring-total">{month && <span class="hint">{monthText(month)}</span>}<strong>{amountText(middle, currency)}</strong><span class="hint">{t("overviewOut")}</span></div>}
    </div> : <p class="hint">{t(back.length ? "spendBack" : "overviewNoShares")}</p>}
    {parts.length > 0 && back.length > 0 && <p class="hint">{t("chartRefunds", { list: back.map((r) => categoryText(r.category)).join(getLang() === "zh" ? "、" : ", ") })}</p>}
    {/* (every category, its own part of the ring lit as it is pointed at: a refund in another takes nothing from a line's
        way to its transactions, C47 finding 1) */}
    {rows.length > 0 && <div class="chart-list"><Spend rows={rows} total={total} currency={currency} categoryText={categoryText} most={Infinity} all open={open} at={at} onAt={setAt} /></div>}
  </div>;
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
 * Every band has its label beside the picture, with its colour, so each colour says what it is
 * (Steve, 2026-12-20: 「右边几个支出的颜色应该显示出来是什么分类」): the picture has a row per label, at least
 * five, each a full target tall; a label takes the row nearest its band's middle that keeps the order. */
export function flowLayout(sides: Record<Direction, FlowBand[]>) {
  const height = 280, gap = 4;
  const rows = Math.max(5, sides.in.length, sides.out.length);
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
      // (the pool in the middle takes 84% of the height, so the ribbons narrow less on the way in: C74)
      const middle = height * (0.08 + start * 0.84);
      const end = middle + height * 0.84 * band.amount / volume;
      const path = `M0 ${y} H6 C48 ${y} 52 ${middle} 100 ${middle} V${end} C52 ${end} 48 ${y + thick} 6 ${y + thick} H0 Z`;
      return { ...band, y, thick, path, slot: Math.min(rows - 1, Math.floor((y + thick / 2) / height * rows)) };
    });
  };
  // (down, each below the one above; then up from the last row, each above the one below: every label has a row)
  const rowed = (placed: ReturnType<typeof column>) => {
    for (let i = 1; i < placed.length; i++) placed[i]!.slot = Math.max(placed[i]!.slot, placed[i - 1]!.slot + 1);
    for (let i = placed.length - 1; i >= 0; i--) placed[i]!.slot = Math.min(placed[i]!.slot, i === placed.length - 1 ? rows - 1 : placed[i + 1]!.slot - 1);
    return placed;
  };
  return { in: rowed(column(sides.in)), out: rowed(column(sides.out)), volume, rows };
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
    return <button type="button" key={b.slot} class="flow-label" aria-label={`${directionText(side)} · ${text} · ${amount}`} onClick={() => open(b, side)}>
      <span><span class={`chart-key ${bandClass(b)}`} aria-hidden="true" />{text}</span><strong>{amount}</strong>
    </button>;
  };
  return <div class="chart-block">
    <div class="flow-head">{directions.map((side) => <span key={side}>{directionText(side)}</span>)}</div>
    <div class="flow-picture" data-rows={layout.rows}>
      {directions.map((side) => <div key={side} class={`flow-labels flow-${side}`}>
        {Array.from({ length: layout.rows }, (_, slot) => {
          const band = layout[side].find((b) => b.slot === slot);
          return band ? label(band, side) : <span key={slot} aria-hidden="true" />;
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
