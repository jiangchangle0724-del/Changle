// C77: a month's calendar of pay and bills. What has landed is what the lines say; what is expected comes from the pay
// and the bills that keep coming. For this month and the next, the balance of the account most pay lands in, from
// its last known balance, and the days it would go below zero, in C69's own words. Describes; never advises.
import { useMemo, useRef, useState } from "preact/hooks";
import { isLeft, leftData, leftToSpend, monthPlan, type Due, type Plan } from "../../../src/app/left";
import { addDays, addMonths, monthOf, type Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { monthText } from "./charts";
import { amountText, IconBack, todayHere, useLang } from "./common";
import { dayText } from "./meters";
import { MerchantName } from "./MerchantName";

const shift = (month: string, n: number): string => monthOf(addMonths(`${month}-01`, n));
/** Short day names, Monday first in Chinese and Sunday first in English, as calendars in each are usually laid out. */
function weekdays(): { names: string[]; sundayFirst: boolean } {
  const zh = getLang() === "zh";
  const format = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { weekday: "narrow", timeZone: "UTC" });
  // 2026-11-01 was a Sunday
  const start = zh ? 1 : 0;
  return { names: Array.from({ length: 7 }, (_, i) => format.format(new Date(Date.UTC(2026, 10, 1 + start + i)))), sundayFirst: !zh };
}

export function Coming({ store }: { store: Store }) {
  useLang();
  const today = todayHere(), now = monthOf(today);
  const [month, setMonth] = useState(now);
  const [picked, pick] = useState<Day>(today);
  const data = useMemo(() => leftData(store, today), [store, store.changes, today]);
  const lefts = useMemo(() => leftToSpend(store, today, data), [data]);
  const plans = useMemo(() => monthPlan(store, today, month, data), [data, month]);
  // as far back as the lines go (at most the home's 14 months), and two months ahead
  const earliest = useMemo(() => data.entries.reduce((first, e) => (e.posted < first ? e.posted : first), today), [data]);
  const lowest = shift(now, -13) > monthOf(earliest) ? shift(now, -13) : monthOf(earliest), highest = shift(now, 2);
  const go = (n: number) => {
    const next = shift(month, n);
    if (next < lowest || next > highest) return;
    setMonth(next);
    pick(next === now ? today : `${next}-01`);
  };
  // across the month, more across than down: the next or the previous month
  const down = useRef<{ x: number; y: number; id: number } | null>(null);
  const many = plans.length > 1;
  return <>
    {lefts.filter((l) => !isLeft(l)).map((l) => <p class="hint coming-missing" key={l.currency}>
      {t(!isLeft(l) && l.missing === "history" ? "comingMissingHistory" : "comingMissingPay")}{lefts.length > 1 ? ` (${l.currency})` : ""}
    </p>)}
    <div class="coming-head" role="group" aria-label={t("comingMonths")}>
      <button type="button" class="coming-step" aria-label={t("comingPrev")} disabled={shift(month, -1) < lowest} onClick={() => go(-1)}><IconBack /></button>
      <h2 class="sub" aria-live="polite">{monthText(month)}</h2>
      <button type="button" class="coming-step is-next" aria-label={t("comingNext")} disabled={shift(month, 1) > highest} onClick={() => go(1)}><IconBack /></button>
    </div>
    <p class="coming-key" aria-hidden="true"><span><i class="is-pay" />{t("comingPay")}</span><span><i class="is-bill" />{t("comingBill")}</span></p>
    <div class="coming-months"
      onPointerDown={(e) => { if (e.isPrimary) down.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; }}
      onPointerUp={(e) => {
        const d = down.current;
        down.current = null;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (Math.abs(dx) > 56 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
      }}
      onPointerCancel={() => { down.current = null; }}>
      {plans.length === 0 && <p class="hint">{t("comingNothing")}</p>}
      {plans.map((plan) => <Month key={plan.currency} plan={plan} today={today} picked={picked} pick={pick} many={many} />)}
    </div>
  </>;
}

function Month({ plan, today, picked, pick, many }: { plan: Plan; today: Day; picked: Day; pick: (day: Day) => void; many: boolean }) {
  const { names, sundayFirst } = weekdays();
  const first = `${plan.month}-01`;
  const dow = new Date(`${first}T00:00:00Z`).getUTCDay();
  const blanks = sundayFirst ? dow : (dow + 6) % 7;
  const low = new Set(plan.low);
  const money = (n: number): string => amountText(n, plan.currency);
  const shown = plan.days.find((d) => d.day === picked) ?? plan.days[0]!;
  const withBalance = plan.days.filter((d) => d.balance !== undefined);
  return <section class="coming-month" aria-label={many ? plan.currency : undefined}>
    {many && <h3 class="sub">{plan.currency}</h3>}
    <div class="coming-week" aria-hidden="true">{names.map((n, i) => <span key={i}>{n}</span>)}</div>
    <div class="coming-grid">
      {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} aria-hidden="true" />)}
      {plan.days.map((d) => {
        const pays = d.items.filter((i) => i.kind === "pay").length, bills = d.items.length - pays;
        const label = [dayText(d.day, today), pays ? t("comingPays", { n: pays }) : "", bills ? t("comingBills", { n: bills }) : "", low.has(d.day) ? t("comingLowDay") : ""].filter(Boolean).join(getLang() === "zh" ? "，" : ", ");
        return <button type="button" key={d.day} aria-label={label} aria-pressed={d.day === shown.day}
          class={`coming-day${d.day === today ? " is-today" : ""}${low.has(d.day) ? " is-low" : ""}${d.day > plan.through ? " is-ahead" : ""}`}
          onClick={() => pick(d.day)}>
          <span>{Number(d.day.slice(8))}</span>
          <span class="coming-dots" aria-hidden="true">{pays > 0 && <i class="is-pay" />}{bills > 0 && <i class="is-bill" />}</span>
        </button>;
      })}
    </div>
    {/* (a line needs a few days to say anything: with the month nearly over, the day's own balance says it) */}
    {withBalance.length >= 5 && plan.account && <Balance plan={plan} money={money} />}
    {plan.low.length > 0 && plan.account && <LowWords plan={plan} today={today} money={money} />}
    <div class="coming-picked" aria-live="polite">
      <h3 class="sub">{dayText(shown.day, today)}</h3>
      {shown.items.length === 0 ? <p class="hint">{t("comingNone")}</p> : <ul class="list">{shown.items.map((i, n) => <Item key={n} item={i} money={money} />)}</ul>}
      {shown.balance !== undefined && plan.account && <p class={`hint${shown.balance < 0 ? " coming-short" : ""}`}>{t("comingBalanceOn", { account: plan.account.name, amount: money(shown.balance) })}</p>}
    </div>
  </section>;
}

function Item({ item, money }: { item: Due; money: (n: number) => string }) {
  return <li class="coming-item">
    <i class={item.kind === "pay" ? "is-pay" : "is-bill"} aria-hidden="true" />
    <span class="coming-words">
      <span><MerchantName name={item.name} /></span>
      <span class="hint">{t(item.kind === "pay" ? "comingPay" : "comingBill")} · {t(item.landed ? (item.kind === "pay" ? "comingCameIn" : "comingPaid") : "comingExpected")}</span>
    </span>
    <span class="coming-amount">{item.kind === "pay" ? "+" : "−"}{money(item.amount)}</span>
  </li>;
}

/** The projected balance, a thin line under the month: below zero, under a dashed zero line. */
function Balance({ plan, money }: { plan: Plan; money: (n: number) => string }) {
  const points = plan.days.map((d, i) => ({ i, b: d.balance })).filter((p): p is { i: number; b: number } => p.b !== undefined);
  const top = Math.max(0, ...points.map((p) => p.b)), bottom = Math.min(0, ...points.map((p) => p.b));
  const span = top - bottom || 1, width = (plan.days.length - 1) * 10 || 10;
  const y = (b: number): number => 4 + ((top - b) / span) * 40;
  const lowest = points.reduce((a, p) => (p.b < a.b ? p : a), points[0]!);
  return <figure class="coming-balance">
    <svg viewBox={`0 0 ${width} 48`} preserveAspectRatio="none" role="img"
      aria-label={t("comingBalanceSay", { account: plan.account!.name, low: money(lowest.b), day: dayTextShort(plan.days[lowest.i]!.day) })}>
      {bottom < 0 && <line class="coming-zero" x1={0} x2={width} y1={y(0)} y2={y(0)} />}
      <polyline points={points.map((p) => `${p.i * 10},${y(p.b).toFixed(1)}`).join(" ")} />
    </svg>
    <figcaption class="hint">{t("comingBalance", { account: plan.account!.name })}</figcaption>
  </figure>;
}

const dayTextShort = (day: Day): string => dayText(day, day);

/** The first day below zero, told as C69 tells a bill that comes before the money (insightBill). */
function LowWords({ plan, today, money }: { plan: Plan; today: Day; money: (n: number) => string }) {
  const first = plan.low[0]!;
  const day = plan.days.find((d) => d.day === first)!;
  const bill = day.items.filter((i) => i.kind === "bill" && !i.landed && i.account === plan.account!.id).sort((a, b) => b.amount - a.amount)[0];
  if (!bill) return null;
  const before = addDays(first, -1);
  const was = plan.days.find((d) => d.day === before)?.balance ?? (day.balance ?? 0) + bill.amount;
  return <p class="coming-low" role="note">{t("insightBill", { merchant: bill.name, day: dayText(first, today), amount: money(bill.amount), account: plan.account!.name, asOf: dayText(before, today), balance: money(was) })}</p>;
}
