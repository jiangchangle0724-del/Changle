// What the month still has in it (C77, one card since 2026-12-21): how much is left to spend, as one bar of what has
// gone out, what is still to be taken and what is left, and the pay and the bills of the next two weeks.
import type { ComponentChildren } from "preact";
import { useId } from "preact/hooks";
import type { Due, Left } from "../../../src/app/left";
import type { Day } from "../../../src/core/dates";
import { getLang, t } from "../first-words";
import { amountText, roundText } from "./common";
import { Chevron } from "./glyphs";
import { Info } from "./Info";
import { heldName, MerchantName } from "./MerchantName";
import { dayText } from "./meters";

/** The most that is listed here; the calendar has all of it. */
const MOST = 4;

/**
 * What the money of the month goes to, as one bar; over, all of it is what went out and what is to come. `cost`: one more
 * thing that is only being thought of (Answer.tsx), by its name.
 */
export function Track({ left, cost }: { left: Left; cost?: { name: string; amount: number } }) {
  const sum = (list: { amount: number }[]): number => list.reduce((n, x) => n + x.amount, 0);
  const parts = [["spent", left.spent], ["bills", sum(left.bills)], ["goals", sum(left.goals)], ["cost", cost?.amount ?? 0], ["left", left.left - (cost?.amount ?? 0)]] as const;
  const shown = parts.filter(([, amount]) => amount > 0), whole = shown.reduce((n, [, amount]) => n + amount, 0);
  let at = 0;
  return <>
    <svg class="left-track" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {shown.map(([name, amount], i) => {
        const size = amount / whole * 100, x = at;
        at += size;
        return <rect key={name} class={`left-${name}`} x={x} y={0} width={Math.max(0.6, size - (i === shown.length - 1 ? 0 : 0.6))} height={10} />;
      })}
    </svg>
    <p class="left-key">{shown.filter(([name]) => name !== "left").map(([name, amount]) => <span key={name}>
      <i class={`left-${name}`} aria-hidden="true" />{name === "cost" ? cost!.name : t(name === "spent" ? "leftKeySpent" : name === "bills" ? "leftKeyBills" : "leftKeyGoals")} {amountText(amount, left.currency)}
    </span>)}</p>
  </>;
}

/** Every part of the figure, to check. */
function Sum({ left, today }: { left: Left; today: Day }) {
  const money = (n: number): string => amountText(n, left.currency);
  const row = (key: string, term: ComponentChildren, amount: number, total = false) =>
    <div key={key} class={total ? "is-total" : undefined}><dt>{term}</dt><dd>{amount > 0 && !total ? "+" : ""}{amount < 0 ? "−" : ""}{money(Math.abs(amount))}</dd></div>;
  return <>
    <dl class="overview-totals left-sum">
      {row("earned", t("leftEarned"), left.earned)}
      {left.expected.map((d, i) => row(`in-${i}`, <>{t("leftIn")} · {dayText(d.day, today)} · <MerchantName name={d.name} /></>, d.amount))}
      {row("spent", t("leftSpent"), -left.spent)}
      {left.bills.map((d, i) => row(`bill-${i}`, <>{t("leftBill")} · {dayText(d.day, today)} · <MerchantName name={d.name} /></>, -d.amount))}
      {left.goals.map((g) => row(`goal-${g.id}`, <>{t("leftGoal")} · {heldName(g.name)}</>, -g.amount))}
      {row("left", t(left.left < 0 ? "leftOver" : "leftLabel"), left.left, true)}
    </dl>
    <p>{left.perDay === null || left.left < 0 ? t("leftHowThrough", { day: dayText(left.through, today) })
      : left.daysLeft === 1 ? t("leftLast") + (getLang() === "zh" ? "。" : ".") : t("leftDays", { amount: money(left.perDay), n: left.daysLeft })}</p>
    <p class="hint">{t("leftHowFound")}</p>
  </>;
}

/** A day as a small tile: its number, with the month when that is another one, and the day of the week under it. */
export function DayTile({ day, today }: { day: Day; today: Day }) {
  const weekday = new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { weekday: "short", timeZone: "UTC" }), date = Number(day.slice(8));
  const far = day.slice(0, 7) !== today.slice(0, 7);
  return <span class={far ? "ahead-day is-far" : "ahead-day"} aria-hidden="true"><strong>{far ? `${Number(day.slice(5, 7))}/${date}` : date}</strong>{weekday.format(new Date(`${day}T00:00:00Z`))}</span>;
}

/** What lands or leaves; of a bill that is never quite the same, about how much. */
export function DueAmount({ due: { kind, amount, about }, currency }: { due: { kind: string; amount: number; about?: true }; currency: string }) {
  return <span class={`ahead-amount is-${kind}`}>{about && <small>{t("aheadAbout")} </small>}{kind === "pay" ? "+" : "−"}{(about ? roundText : amountText)(amount, currency)}</span>;
}

/** Pay and bills by their days, soonest first. `open`: a bill's transactions, by its merchant. */
export function Dues({ items, currency, today, own, open }: { items: Due[]; currency: string; today: Day; own: ReadonlySet<string>; open?: (merchant: string) => void }) {
  const hint = useId();
  return <>
    <ul class="ahead-list">{items.map((d, i) => {
      // (the day is drawn once for all that lands on it)
      const words = <>
        {i > 0 && items[i - 1]!.day === d.day ? <span /> : <DayTile day={d.day} today={today} />}
        <span class="sr-only">{dayText(d.day, today)}</span>
        <span class="ahead-name"><MerchantName name={d.name} own={own} /></span>
        <DueAmount due={d} currency={currency} />
      </>;
      return <li key={`${d.kind}-${d.name}-${d.day}`}>{open && d.kind === "bill" ? <button type="button" class="ahead-row income-pick" aria-describedby={hint} onClick={() => open(d.name)}>{words}</button> : <span class="ahead-row">{words}</span>}</li>;
    })}</ul>
    {open && items.length > 0 && <span class="sr-only" id={hint}>{t("recurringOpenHint")}</span>}
  </>;
}

export function Ahead({ left, items, currency, today, own, open, calendar }: {
  left?: Left; items: Due[]; currency: string; today: Day; own: Set<string>;
  /** A bill's transactions, by its merchant. */
  open?: (merchant: string) => void; calendar?: () => void;
}) {
  const over = left !== undefined && left.left < 0;
  return <section class="panel dashboard-coming" aria-labelledby="dash-coming">
    <div class="panel-head">
      <h2 class="sub" id="dash-coming">{left ? t(over ? "leftOver" : "leftLabel") : t("aheadTitle")}</h2>
      {left && <Info topic={`left-${currency}`} title={t("leftHow")}><Sum left={left} today={today} /></Info>}
      {calendar && <button type="button" class="more-link" onClick={calendar}><span>{t("aheadCalendar")}</span><Chevron /></button>}
    </div>
    {left && <div class={`wallet-left${over ? " is-over" : ""}`}>
      <p class="wallet-left-words">
        <strong>{amountText(Math.abs(left.left), currency)}</strong>
        <small>{left.perDay === null ? t("leftThrough", { day: dayText(left.through, today) }) : over ? "" : left.daysLeft === 1 ? t("leftLast") : t("leftDaily", { amount: amountText(left.perDay, currency), n: left.daysLeft })}</small>
      </p>
      <Track left={left} />
    </div>}
    {items.length === 0 ? <p class="hint">{t("aheadNone")}</p> : <Dues items={items.slice(0, MOST)} currency={currency} today={today} own={own} open={open} />}
  </section>;
}
