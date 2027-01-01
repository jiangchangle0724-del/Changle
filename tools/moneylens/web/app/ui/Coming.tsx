// C77, drawn again on 2026-12-22: a month of pay and bills, in three parts that say the same thing. What the account
// pay lands in has on each day, as a line to run a finger along: its statements and lines as far as they go, then,
// dotted, with the pay, the bills and the card payments still to come. The month's days, with a dot for what lands on
// each. And the list of it: what comes next, or the day that was pressed. It describes and never advises; what is spent
// straight from the account is not in the dotted part, and it says so.
import { useEffect, useId, useMemo, useRef, useState } from "preact/hooks";
import { monthPlan, type Plan, type PlanDay } from "../../../src/app/calendar";
import { isLeft, leftData, leftToSpend } from "../../../src/app/left";
import { addDays, addMonths, monthOf, type Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { DayTile, DueAmount } from "./Ahead";
import { monthName, monthText } from "./charts";
import { amountText, type CalendarAt, joined, todayHere, useLang } from "./common";
import { Figure } from "./figure";
import { Info } from "./Info";
import { dayName } from "./ledger-shared";
import { round, smoothPath, useSize } from "./line";
import { heldName, MerchantName } from "./MerchantName";
import { dayText } from "./meters";
import { PeriodPick } from "./pickers";
import { useRun } from "./run";

/** What comes next is listed to the month's end, and at least this many days on. */
const NEXT_DAYS = 21;

type Item = PlanDay["items"][number];
/** Pay, a bill, or money on its way to the person's own card or account: a dot of its own each. */
const dotOf = (item: Item): "pay" | "bill" | "move" => (item.kind === "card" ? "move" : item.kind);
const KIND = { pay: "comingPay", bill: "comingBill", card: "comingCard", move: "comingMove" } as const;

const shift = (month: string, n: number): string => monthOf(addMonths(`${month}-01`, n));
/** Short day names, Monday first in Chinese and Sunday first in English, as calendars in each are usually laid out. */
function weekdays(): { names: string[]; sundayFirst: boolean } {
  const zh = getLang() === "zh";
  const format = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { weekday: "narrow", timeZone: "UTC" });
  // 2026-11-01 was a Sunday
  const start = zh ? 1 : 0;
  return { names: Array.from({ length: 7 }, (_, i) => format.format(new Date(Date.UTC(2026, 10, 1 + start + i)))), sundayFirst: !zh };
}

/** The month and the day this step of the browser's history has: it was opened there (Ask), or left there for a bill's lines. */
function keptAt(months: readonly string[]): CalendarAt | null {
  const kept = (history.state as { coming?: Partial<CalendarAt> } | null)?.coming;
  return kept && typeof kept.month === "string" && months.includes(kept.month) ? { month: kept.month, picked: typeof kept.picked === "string" && monthOf(kept.picked) === kept.month ? kept.picked : null } : null;
}

/** `open`: a bill's transactions, by its merchant and currency. */
export function Coming({ store, open }: { store: Store; open?: (merchant: string, currency: string) => void }) {
  useLang();
  const today = todayHere(), now = monthOf(today);
  const data = useMemo(() => leftData(store, today), [store, store.changes, today]);
  // as far back as the lines go (at most the home's 14 months), and two months ahead
  const months = useMemo(() => {
    const earliest = data.entries.reduce((first, e) => (e.posted < first ? e.posted : first), today);
    const first = shift(now, -13) > monthOf(earliest) ? shift(now, -13) : monthOf(earliest), list: string[] = [];
    for (let m = shift(now, 2); m >= first; m = shift(m, -1)) list.push(m);
    return list;
  }, [data]);
  const [{ month, picked }, show] = useState<CalendarAt>(() => keptAt(months) ?? { month: now, picked: null });
  /** Which way the last change of month went, so that the days come in from there. */
  const way = useRef<"" | "on" | "back">("");
  const lefts = useMemo(() => leftToSpend(store, today, data), [data]);
  const plans = useMemo(() => monthPlan(store, today, month, data), [data, month]);
  const next = useMemo(() => {
    const end = addDays(`${shift(now, 1)}-01`, -1), far = addDays(today, NEXT_DAYS - 1), to = end > far ? end : far;
    const found = new Map<string, Item[]>();
    for (const plan of [now, shift(now, 1)].flatMap((m) => monthPlan(store, today, m, data)))
      found.set(plan.currency, [...(found.get(plan.currency) ?? []), ...plan.days.flatMap((d) => d.items).filter((d) => !d.landed && d.day >= today && d.day <= to)]);
    return found;
  }, [data]);
  const go = (next: string | undefined) => {
    if (next === undefined || !months.includes(next) || next === month) return;
    way.current = next > month ? "on" : "back";
    show({ month: next, picked: null });
  };
  return <>
    {lefts.filter((l) => !isLeft(l)).map((l) => <p class="hint coming-missing" key={l.currency}>
      {isLeft(l) ? "" : l.missing === "recent" ? t("askLeftOld", { day: dayText(l.through, today) }) : t(l.missing === "history" ? "comingMissingHistory" : "comingMissingPay")}{lefts.length > 1 ? ` (${l.currency})` : ""}
    </p>)}
    <PeriodPick id="coming-month" label="overviewMonth" value={month} periods={months} text={monthText} choose={go} before="overviewMonthBefore" after="overviewMonthAfter" />
    {plans.length === 0 && <p class="hint">{t("comingNothing")}</p>}
    {plans.map((plan) => <Month key={`${plan.currency}-${month}`} plan={plan} today={today} picked={picked} many={plans.length > 1} way={way.current}
      next={month === now ? next.get(plan.currency) ?? [] : null}
      pick={(day) => show({ month, picked: day })} turn={(n) => go(shift(month, n))}
      open={open && ((merchant) => {
        try { history.replaceState({ ...(history.state as object), coming: { month, picked } }, ""); } catch { /* Safari may refuse too many: it opens at this month again */ }
        open(merchant, plan.currency);
      })} />)}
  </>;
}

/** `next`: what is still to come, when this is the month we are in. */
function Month({ plan, today, picked, pick, turn, open, many, way, next }: { plan: Plan; today: Day; picked: Day | null; pick: (day: Day | null) => void; turn: (n: 1 | -1) => void; open?: (merchant: string) => void; many: boolean; way: "" | "on" | "back"; next: readonly Item[] | null }) {
  /** The day the line is being run along to, as its place in the month. */
  const [at, setAt] = useState<number | null>(null);
  const { names, sundayFirst } = weekdays();
  const dow = new Date(`${plan.month}-01T00:00:00Z`).getUTCDay(), blanks = sundayFirst ? dow : (dow + 6) % 7;
  const low = new Set(plan.low);
  // across the days, more across than down: the next or the previous month
  const down = useRef<{ x: number; y: number; id: number } | null>(null);
  return <section class="coming" aria-label={many ? plan.currency : undefined}>
    {plan.account && <Balance plan={plan} today={today} at={at ?? (picked === null ? null : Number(picked.slice(8)) - 1)} onAt={setAt} running={at !== null} many={many} />}
    <div class="panel coming-sheet"
      onPointerDown={(e) => { if (e.isPrimary) down.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; }}
      onPointerUp={(e) => {
        const d = down.current;
        down.current = null;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (Math.abs(dx) > 56 && Math.abs(dx) > 2 * Math.abs(dy)) turn(dx < 0 ? 1 : -1);
      }}
      onPointerCancel={() => { down.current = null; }}>
      <div class="coming-week" aria-hidden="true">{names.map((n, i) => <span key={i}>{n}</span>)}</div>
      <div class={way ? `coming-grid coming-${way}` : "coming-grid"}>
        {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} aria-hidden="true" />)}
        {plan.days.map((d, i) => {
          const count = (dot: ReturnType<typeof dotOf>): number => d.items.filter((x) => dotOf(x) === dot).length;
          const label = [dayText(d.day, today), ...([["pay", "comingPays"], ["bill", "comingBills"], ["move", "comingMoves"]] as const).map(([dot, key]) => count(dot) > 0 && t(key, { n: count(dot) })), low.has(d.day) && t("comingLowDay")].filter(Boolean).join(getLang() === "zh" ? "，" : ", ");
          return <button type="button" key={d.day} aria-label={label} aria-pressed={d.day === picked} aria-current={d.day === today ? "date" : undefined}
            class={`coming-day${d.day === today ? " is-today" : ""}${low.has(d.day) ? " is-low" : ""}${at === i ? " is-at" : ""}`}
            onClick={() => pick(d.day === picked ? null : d.day)}>
            <span>{Number(d.day.slice(8))}</span>
            <span class="coming-dots" aria-hidden="true">{(["pay", "bill", "move"] as const).map((dot) => count(dot) > 0 && <i key={dot} class={`is-${dot}${d.items.some((x) => dotOf(x) === dot && x.landed) ? "" : " is-ahead"}`} />)}</span>
          </button>;
        })}
      </div>
      <p class="coming-key" aria-hidden="true">
        <span><i class="is-pay" />{t("comingPay")}</span><span><i class="is-bill" />{t("comingBill")}</span>
        {plan.days.some((d) => d.items.some((x) => dotOf(x) === "move")) && <span><i class="is-move" />{t("comingOut")}</span>}<span><i class="is-ahead" />{t("comingExpected")}</span>
      </p>
    </div>
    <List plan={plan} today={today} picked={picked} whole={() => pick(null)} open={open} next={next} />
  </section>;
}

/** What lands: on the day that was pressed; otherwise what comes next, over what has gone by, or all of another month's. */
function List({ plan, today, picked, whole, open, next }: { plan: Plan; today: Day; picked: Day | null; whole: () => void; open?: (merchant: string) => void; next: readonly Item[] | null }) {
  const all = plan.days.flatMap((d) => d.items), here = next !== null;
  // (one whose statement is not in yet has very likely gone by with the others: it is not told as missing)
  const gone = here ? all.filter((d) => d.landed || (d.day < today && !d.missing)) : [];
  const items = picked !== null ? plan.days.find((d) => d.day === picked)?.items ?? [] : here ? [...[...plan.before, ...all].filter((d) => d.missing), ...next] : all;
  const rows = (list: readonly Item[]) => <Items items={list} today={today} currency={plan.currency} day={picked} here={here} open={open} />;
  return <section class="panel coming-picked" aria-labelledby={`coming-list-${plan.currency}`}>
    <div class="panel-head">
      <h2 class="sub" id={`coming-list-${plan.currency}`} aria-live="polite">{picked !== null ? dayName(picked) : here ? t("comingNext") : monthText(plan.month)}</h2>
      {picked !== null && <button type="button" class="more-link" onClick={whole}>{t("comingWhole")}</button>}
    </div>
    {items.length > 0 ? rows(items) : <p class="hint">{t(picked !== null ? "comingNone" : here ? "comingNoMore" : "comingNothing")}</p>}
    {picked === null && gone.length > 0 && <details class="chart-details"><summary>{t("comingGone", { n: gone.length })}</summary>{rows(gone)}</details>}
  </section>;
}

/** `day`: they are all one day's, so that each says how it stands instead of which day it is on. `here`: among days of this month, another month's says so. */
function Items({ items, today, currency, day, here, open }: { items: readonly Item[]; today: Day; currency: string; day: Day | null; here: boolean; open?: (merchant: string) => void }) {
  const hint = useId();
  return <>
    <ul class={day === null ? "ahead-list" : "ahead-list coming-one"}>{items.map((d, i) => {
      const late = d.missing === true, unread = !d.landed && !late && d.day < today, own = d.kind === "card" || d.kind === "move";
      const words = <>
        {day !== null ? <span class="coming-kind" aria-hidden="true"><i class={`is-${dotOf(d)}${d.landed ? "" : " is-ahead"}`} /></span>
          : i > 0 && items[i - 1]!.day === d.day ? <span /> : <DayTile day={d.day} today={here ? today : d.day} />}
        {day === null && <span class="sr-only">{dayText(d.day, today)}</span>}
        <span class="ahead-name">
          {own ? heldName(d.name) : <MerchantName name={d.name} />}
          {/* (an account's name alone would not say what is to happen with it) */}
          {(day !== null || late || unread || own || d.like) && <span class={late ? "coming-state is-late" : "coming-state"}>
            {[(day !== null || own) && t(KIND[d.kind]), (day !== null || late || unread) && t(late ? "comingLate" : unread ? "comingUnread" : !d.landed ? "comingExpected" : d.kind === "pay" ? "comingCameIn" : "comingPaid"), d.like && t("comingLike"),
              "by" in d && d.by && (d.by === d.day ? t("comingLast") : t("comingBy", { day: dayText(d.by, today) }))].filter(Boolean).join(" · ")}
          </span>}
        </span>
        <DueAmount due={d} currency={currency} />
      </>;
      return <li key={`${d.kind}-${d.name}-${d.day}-${i}`}>
        {open && d.kind === "bill" ? <button type="button" class="ahead-row income-pick" aria-describedby={hint} onClick={() => open(d.name)}>{words}</button> : <span class="ahead-row">{words}</span>}
      </li>;
    })}</ul>
    {open && items.some((d) => d.kind === "bill") && <span class="sr-only" id={hint}>{t("recurringOpenHint")}</span>}
  </>;
}

/** Room round the line: for its dot at the sides and above, and for the days under it. */
const PAD = 14, TOP = 14, BOTTOM = 22;

/**
 * What the account has on each day: a line as far as its statements and lines go, dashes after them, a dot where pay or
 * a bill lands, and a dashed line at zero when it goes below. A finger, the pointer or the keys run along it, and the
 * figure over it follows; let go, it is the month's end again. `at`: the day run to, or pressed in the calendar.
 */
function Balance({ plan, today, at, onAt, running, many }: { plan: Plan; today: Day; at: number | null; onAt: (index: number | null) => void; running: boolean; many: boolean }) {
  const ref = useRef<HTMLDivElement>(null), id = useId();
  const [width, height] = useSize(ref, [320, 120]);
  // (running along it owns the whole line at once: the reveal ends where it is)
  useEffect(() => { if (running) ref.current?.querySelector("svg")?.getAnimations?.().forEach((a) => a.finish()); }, [running]);
  const account = plan.account!, days = plan.days, end = days.length - 1;
  const had = days.flatMap((d, i) => d.balance === undefined ? [] : [i]);
  const nearest = (i: number): number => had.reduce((best, k) => Math.abs(k - i) < Math.abs(best - i) ? k : best, had[0]!);
  const shown = nearest(at ?? end), day = days[shown]!, balance = day.balance!, expected = day.day > account.known;
  const amounts = had.map((i) => days[i]!.balance!), low = Math.min(...amounts), high = Math.max(...amounts);
  const x = (i: number): number => PAD + (i / end) * (width - 2 * PAD);
  const y = (b: number): number => high === low ? (height - BOTTOM) * 0.55 : TOP + ((high - b) / (high - low)) * (height - TOP - BOTTOM - 10);
  // each stretch of days with a balance, cut where what is known ends
  const stretches: { ahead: boolean; points: [number, number][] }[] = [];
  for (const i of had) {
    const ahead = days[i]!.day > account.known, before = days[i - 1], last = stretches.at(-1);
    const point: [number, number] = [x(i), y(days[i]!.balance!)];
    if (before?.balance !== undefined && last && last.ahead === ahead) last.points.push(point);
    else stretches.push({ ahead, points: before?.balance !== undefined ? [[x(i - 1), y(before.balance)], point] : [point] });
  }
  const base = height - BOTTOM;
  const pick = (clientX: number): void => {
    const box = ref.current!.getBoundingClientRect();
    onAt(nearest(Math.max(0, Math.min(end, Math.round(((clientX - box.left - PAD) / Math.max(1, box.width - 2 * PAD)) * end)))));
  };
  const run = useRun(pick, () => onAt(null));
  const key = (event: KeyboardEvent): void => {
    const place = had.indexOf(shown), step: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -7, PageUp: 7 };
    if (event.key === "Home" || event.key === "End") onAt(had[event.key === "Home" ? 0 : had.length - 1]!);
    else if (event.key === "Escape") onAt(null);
    else if (event.key in step) onAt(had[Math.max(0, Math.min(had.length - 1, place + step[event.key]!))]!);
    else return;
    event.preventDefault();
  };
  const money = (n: number): string => amountText(n, plan.currency);
  const said = at === null && shown === end ? t(expected ? "comingEnd" : "comingEndKnown", { month: monthName(plan.month) }) : t(expected ? "comingOn" : "comingOnKnown", { day: dayText(day.day, today) });
  // what came into this account and left it: on the day run to, or over the month (a bill on a card is the card's)
  const items = (at === null ? days.flatMap((d) => d.items) : day.items).filter((d) => d.account === account.id);
  const sum = (dot: ReturnType<typeof dotOf>): number => items.reduce((n, d) => n + (dotOf(d) === dot ? d.amount : 0), 0);
  const now = days.findIndex((d) => d.day === today), sides = x(now) > 64 && x(now) < width - 64;
  return <section class="wallet-front coming-balance" aria-label={many ? `${heldName(account.name)} · ${plan.currency}` : heldName(account.name)}>
    <span class="wallet-light" aria-hidden="true" />
    <div class="month-top">
      <p class="month-name">{said}</p>
      <Info topic={`coming-${plan.currency}`} title={t("comingHow")}>{t("comingHowWords")}</Info>
    </div>
    <p class={balance < 0 ? "wallet-amount is-short" : "wallet-amount"}><Figure text={money(balance)} value={balance} minor /></p>
    <p class="month-story coming-moves">
      <span>{heldName(account.name)}</span>
      {([["pay", "comingPay"], ["bill", "comingBill"], ["move", "comingOut"]] as const).map(([dot, key]) => sum(dot) > 0 && <span key={dot}>{t(key)} <b class={dot === "pay" ? "is-pay" : undefined}>{dot === "pay" ? "+" : "−"}{money(sum(dot))}</b></span>)}
    </p>
    {had.length > 2 && <div class="month-line" ref={ref} role="slider" tabIndex={0} aria-label={t("comingLine", { account: heldName(account.name) })}
      aria-valuemin={had[0]! + 1} aria-valuemax={had.at(-1)! + 1} aria-valuenow={shown + 1} aria-valuetext={`${said} ${money(balance)}`}
      onKeyDown={key} onBlur={() => onAt(null)} {...run}>
      <svg class="month-line-svg" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
        <defs><linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1"><stop class="month-line-stop-top" offset="0" /><stop class="month-line-stop-end" offset="1" /></linearGradient></defs>
        {low < 0 && high > 0 && <line class="coming-zero" x1={PAD} x2={width - PAD} y1={y(0)} y2={y(0)} />}
        {stretches.map((s, i) => s.points.length > 1 && <g key={i}>
          <path class={s.ahead ? "coming-area-ahead" : undefined} d={`${smoothPath(s.points)}L${round(s.points.at(-1)![0])},${base}L${round(s.points[0]![0])},${base}Z`} fill={`url(#${id}-fill)`} />
          <path class={s.ahead ? "month-line-now is-ahead" : "month-line-now"} d={smoothPath(s.points)} />
        </g>)}
        {had.map((i) => {
          // (what moves this line: a bill on a card does not)
          const d = days[i]!, own = d.items.filter((x) => x.account === account.id);
          return own[0] && <circle key={i} class={`coming-point is-${dotOf(own[0])}${own.some((x) => x.landed) ? "" : " is-ahead"}`} cx={round(x(i))} cy={round(y(d.balance!))} r={3.5} />;
        })}
        {at !== null && <line class="month-line-rule" x1={x(shown)} x2={x(shown)} y1={TOP / 2} y2={base} />}
        <circle class="month-line-halo" cx={x(shown)} cy={y(balance)} r={11} />
        <circle class="month-line-dot" cx={x(shown)} cy={y(balance)} r={4.5} />
        <text class="month-line-day" x={PAD} y={height - 4} text-anchor="start">{1}</text>
        {now >= 0 && sides && <text class="month-line-day" x={x(now)} y={height - 4} text-anchor="middle">{t("worthToday")}</text>}
        <text class="month-line-day" x={width - PAD} y={height - 4} text-anchor="end">{end + 1}</text>
      </svg>
    </div>}
    {plan.low.length > 0 && <LowWords plan={plan} today={today} money={money} />}
  </section>;
}

/** The first day below zero: what is due on it, and what there is the day before. */
function LowWords({ plan, today, money }: { plan: Plan; today: Day; money: (n: number) => string }) {
  const first = plan.low[0]!;
  const day = plan.days.find((d) => d.day === first)!;
  const bill = day.items.filter((i) => i.kind !== "pay" && !i.landed && i.account === plan.account!.id).sort((a, b) => b.amount - a.amount)[0];
  if (!bill) return null;
  const before = addDays(first, -1);
  const was = plan.days.find((d) => d.day === before)?.balance ?? (day.balance ?? 0) + bill.amount;
  return <p class="coming-low" role="note">{joined(t("comingShort", { name: heldName(bill.name), day: dayText(first, today), amount: money(bill.amount), account: heldName(plan.account!.name), balance: money(was) }))}</p>;
}
