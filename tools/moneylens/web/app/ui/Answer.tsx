// An answer (Ask.tsx): the question said back in a few words, the figure, a sentence on how it stands, and the picture
// that fits it: where it went, month by month, the lines themselves, what is due and when. It is the home's own month
// card, so that a figure reads the same wherever it is told. Every part leads on to the lines behind it.
import type { ComponentChildren } from "preact";
import { useId, useMemo, useRef, useState } from "preact/hooks";
import type { AskFigure, AskLine, AskResult, Bar, Told } from "../../../src/app/ask";
import type { Then } from "../../../src/app/calendar";
import type { Insight } from "../../../src/app/insights";
import { FRESH_DAYS, type Cover } from "../../../src/app/reach";
import type { HomeAccount } from "../../../src/app/home";
import { addDays, addMonths, daysBetween, monthOf, type Day } from "../../../src/core/dates";
import { getLang, t, type Key } from "../i18n";
import { accountColour } from "./Accounts";
import { DayTile, Dues, Track } from "./Ahead";
import { piecesOf, tidied, whenSaid, type Answered, type Pieces } from "./asked";
import { categoryClass, inSentence } from "./category";
import { bar, monthName, monthText, shortMonth, Spend } from "./charts";
import { amountText, roundText, type CalendarAt, joined, kindText, type WayTo } from "./common";
import { Figure } from "./figure";
import { Chevron, Sign, Swatch } from "./glyphs";
import { insightText, signFor } from "./Insights";
import type { LedgerPick } from "./ledger-shared";
import { smoothPath, useSize } from "./line";
import type { TripsTold } from "../../../src/app/asktrips";
import type { Trip } from "../../../src/app/trips";
import { heldName, MerchantName, merchantText } from "./MerchantName";
import { dayText, Dial, goalShare, useSpendBars } from "./meters";
import { BudgetMeter, budgetSpent, budgetWords, goalWords } from "./rings";
import { coverText, Light, Story } from "./MonthCard";
import { amounts, parted } from "./sentence";
import { TAX_COLOUR, TAX_NAME, taxSum } from "./tax-words";
import { spanText } from "./span";
import { TripMap } from "./TripMap";
import { comma, named, tripName, whole as fullName } from "./tripname";

type Lines = { ids: readonly string[]; parts?: Map<string, number> };
type Ways = { see: (lines: Lines) => void; to: (place: WayTo, at?: CalendarAt) => void; spent: (pick: LedgerPick) => void };
type Words = { today: Day; own: ReadonlySet<string>; categoryText: (id: string | null) => string };

const together = (...said: (string | false | null | undefined)[]): string => said.filter(Boolean).join(getLang() === "zh" ? "" : " ");
const percentOf = (part: number, whole: number): string => {
  const pct = whole > 0 ? (part / whole) * 100 : 0;
  return pct > 0 && pct < 1 ? "<1%" : `${Math.round(pct)}%`;
};
/** How long ago a day was, or how far off it is. */
function awayText(day: Day, today: Day): string {
  const n = daysBetween(today, day);
  return n === 0 ? t("askToday") : n === 1 ? t("askTomorrow") : n === -1 ? t("askYesterday") : n > 0 ? t("askInDays", { n }) : t("askAgo", { n: -n });
}

/**
 * The card: `said` over the figure, `figure` (an amount, with `value` for the way it moves; or a word: a shop, a month, a
 * day), `story` under it, then its picture. The card's light takes the first category there is.
 */
function Card({ said, figure, value, word = false, tone, story, light = null, children, go, more }: {
  said: string; figure?: string; value?: number; word?: boolean; tone?: "up" | "down"; story?: ComponentChildren; light?: string | null;
  children?: ComponentChildren; go?: () => void; more?: string;
}) {
  return <section class={`wallet-front ask-card${tone ? ` is-${tone}` : ""}`}>
    <Light shares={light === null ? [] : [{ category: light, amount: 1 }]} />
    <p class="month-name">{said}</p>
    {figure !== undefined && (word ? <p class="ask-word">{figure}</p> : <p class="wallet-amount"><Figure text={figure} value={value ?? 0} minor /></p>)}
    {story && <div class="month-story">{typeof story === "string" ? parted(story) : story}</div>}
    {children && <div class="ask-picture">{children}</div>}
    {go && <button type="button" class="btn btn-block btn-quiet ask-go" onClick={go}><span>{more ?? t("askLines")}</span><Chevron /></button>}
  </section>;
}

/** Months side by side, `at` the one that is told; a press on another tells that one. `mean`: a line across them. */
function Columns({ bars, currency, at, mean, count, category }: { bars: Bar[]; currency: string; at?: number; mean?: number; count?: boolean; category?: string | null }) {
  const [picked, pick] = useState<number | null>(null);
  const on = picked ?? at ?? bars.length - 1, W = 320, H = 96, slot = W / bars.length, thick = Math.min(26, slot * 0.56);
  const top = Math.max(1, mean ?? 0, ...bars.map((b) => b.value)), low = Math.min(0, ...bars.map((b) => b.value)), y = (v: number): number => 4 + ((top - v) / (top - low)) * (H - 8);
  const shown = bars[on]!, amount = (n: number): string => (count ? t("askTimes", { n }) : amountText(n, currency));
  return <div class={`ask-months ${category === undefined ? "ask-ink" : categoryClass(category)}`}>
    <p class="ask-read">{monthName(shown.label)} <strong>{amount(shown.value)}</strong></p>
    <div class="ask-plot">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {bars.map((b, i) => <path key={b.label} class={i === on ? "months-bar is-at" : "months-bar"} d={bar(slot * (i + 0.5) - thick / 2, thick, y(0), y(b.value))} />)}
        {mean !== undefined && <line class="ask-mean" x1={0} x2={W} y1={y(mean)} y2={y(mean)} />}
      </svg>
      <div class="months-row">{bars.map((b, i) => <button type="button" key={b.label} aria-pressed={i === on} onClick={() => pick(i)}
        aria-label={t("monthsOne", { month: getLang() === "zh" ? monthText(b.label) : `${shortMonth(b.label)} ${b.label.slice(0, 4)}`, amount: amount(b.value) })}>
        <span aria-hidden="true">{shortMonth(b.label)}</span>
      </button>)}</div>
    </div>
  </div>;
}

/** Shops by what went to each of them (or how often), the most first; a press opens the lines of one. */
function Shops({ bars, currency, count, own, see }: { bars: Bar[]; currency: string; count?: boolean; own: ReadonlySet<string>; see: Ways["see"] }) {
  const top = Math.max(1, ...bars.map((b) => b.value));
  return <ul class="spend-list">{bars.map((b) => {
    const words = <>
      <Swatch category={b.category ?? null} />
      <span class="spend-name"><MerchantName name={b.label} own={own} /></span>
      <span class="spend-amount">{count ? t("askVisits", { n: b.value }) : amountText(b.value, currency)}</span>
      {b.value > 0 && <svg class="spend-bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <rect class="spend-track" x={0} y={0} width={100} height={4} />
        <rect class={`spend-fill ${categoryClass(b.category ?? null)}`} x={0} y={0} width={Math.max(1.5, (b.value / top) * 100)} height={4} />
      </svg>}
    </>;
    return <li class="spend-item" key={b.label}>{b.ids?.length ? <button type="button" class="share-pick spend-row spend-pick" onClick={() => see({ ids: b.ids! })}>{words}<Chevron /></button> : <div class="spend-row">{words}</div>}</li>;
  })}</ul>;
}

/** Two or three amounts against one another, the one asked about in full ink. */
function Sides({ rows, currency }: { rows: { name: string; value: number; tone: "now" | "then" | "in" | "out" }[]; currency: string }) {
  const top = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return <ul class="ask-sides">{rows.map((r) => <li key={r.name} class={`ask-side ask-${r.tone}`}>
    <span>{r.name}</span><strong>{amountText(r.value, currency)}</strong>
    <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="spend-track" width={100} height={8} /><rect class="ask-fill" width={Math.max(1, (Math.abs(r.value) / top) * 100)} height={8} /></svg>
  </li>)}</ul>;
}

/** The lines themselves, a few of them, with the day of each; how many more there are is on the button under them. */
function LineList({ lines, currency, today, own }: { lines: AskLine[]; currency: string } & Pick<Words, "today" | "own">) {
  return <ul class="ahead-list">{lines.map((l, i) => <li key={l.id}><span class="ahead-row">
    {i > 0 && lines[i - 1]!.posted === l.posted ? <span /> : <DayTile day={l.posted} today={today} />}
    <span class="sr-only">{dayText(l.posted, today)}</span>
    <span class="ahead-name"><MerchantName name={l.merchant} own={own} /></span>
    <span class={`ahead-amount${l.amount > 0 ? " is-pay" : ""}`}>{l.amount > 0 ? "+" : ""}{amountText(Math.abs(l.amount), currency)}</span>
  </span></li>)}</ul>;
}

/** Where they have been (asktrips.ts): one trip, with what it went on; or several, on the map, each a press away. */
function Trips({ told, words: { today, categoryText }, ways }: { told: TripsTold; words: Words; ways: Ways }) {
  const { trips, what, only, part } = told, time = told.when ? whenSaid(told.when, today) : "", place = told.place && fullName(named(told.place)), zh = getLang() === "zh";
  if (!trips.length) return <Card said={tidied(t(place ? "askTripsNoPlace" : "askTripsNone", { time, place: place ?? "" }))} light="travel" />;
  const [one] = trips, { currency } = one!.sums[0]!, sumOf = (x: Trip): number => x.sums.find((s) => s.currency === currency)?.spent ?? 0, sum = trips.reduce((n, x) => n + sumOf(x), 0), days = trips.reduce((n, x) => n + x.days, 0);
  const amount = (n: number): string => amountText(n, currency), span = (x: Trip): string => spanText(x), top = one!.sums[0]!.shares[0]?.category ?? null;
  const go = trips.length === 1 ? { go: () => ways.to({ trip: one!.id }), more: t("askTripGo") } : { go: () => ways.to({ trip: one!.id }), more: t("askTripsGo") };
  if (only) return <Card said={tidied(t("askTripsOnly", { time, place: place ?? trips.map(tripName).join(comma()), category: only.categories.map(categoryText).join(t("askAnd")) }))} figure={amount(only.amount)} value={only.amount} light={only.categories[0]!} {...(only.ids.length ? { go: () => ways.see({ ids: only.ids }) } : {})} />;
  if (part) return <Card said={tidied(t("askTripsIn", { place: place! }))} figure={amount(part.amount)} value={part.amount} light={top} story={amounts(t("askTripPart", { place: tripName(one!), span: span(one!), amount: amount(sumOf(one!)) }))} {...go} />;
  const rows = trips.length > 1 && <ul class="ask-rows">{trips.slice(0, 8).map((x) => <li key={x.id}><button type="button" class="ask-row" onClick={() => ways.to({ trip: x.id })}>
    <Swatch category={x.sums[0]!.shares[0]?.category ?? null} />
    <span class="ask-row-words"><strong>{tripName(x)}</strong><small>{span(x)}{x.days > 1 && ` · ${t("tripsDays", { n: x.days })}`}</small></span>
    <strong>{amountText(x.sums[0]!.spent, x.sums[0]!.currency)}</strong><Chevron />
  </button></li>)}</ul>;
  const map = <TripMap class="ask-map" trips={trips} label={t("tripsMap", { list: trips.map(tripName).join(comma()) })} />;
  if (trips.length === 1) {
    const x = one!, said = `${tripName(x)}${zh ? "，" : ", "}${span(x)}`, per = x.days > 1 ? t("askTripStory", { n: x.days, each: amount(Math.round(sumOf(x) / x.days)) }) : undefined;
    if (what === "when") return <Card said={tidied(t("askTripWhen", { place: tripName(x) }))} figure={dayText(x.from, today)} word light={top} story={together(x.days > 1 && t("askTripLasted", { n: x.days }), t("askTripAgo", { ago: awayText(x.to, today) }))} {...go}>{map}</Card>;
    if (what === "days") return <Card said={said} figure={t("tripsDays", { n: x.days })} word light={top} story={amounts(t("askTripSpent", { amount: amount(sumOf(x)) }))} {...go}>{map}</Card>;
    return <Card said={said} figure={amount(sumOf(x))} value={sumOf(x)} light={top} story={per} {...go}>
      {what === "cost" ? <ul class="ask-rows">{x.sums[0]!.shares.filter((s) => s.amount > 0).slice(0, 4).map((s) => <li class="ask-row" key={s.category ?? ""}><Swatch category={s.category} /><span class="ask-row-words"><strong>{categoryText(s.category)}</strong></span><strong>{amount(s.amount)}</strong></li>)}</ul> : map}
    </Card>;
  }
  const story = amounts(t("askTripsStory", { days, amount: amount(sum) }));
  return what === "where" ? <Card said={tidied(t(place ? "askTripsTo" : "askTripsWhere", { time, place: place ?? "" }))} story={story} light={top}>{map}{rows}</Card>
    : what === "count" || what === "days" ? <Card said={tidied(t(place ? "askTripsTo" : "askTripsCount", { time, place: place ?? "" }))} figure={what === "days" ? t("tripsDays", { n: days }) : t("askTripsTimes", { n: trips.length })} word light={top} story={story}>{map}{rows}</Card>
      : <Card said={tidied(t(place ? "askTripsTo" : "askTripsCount", { time, place: place ?? "" }))} figure={amount(sum)} value={sum} light={top} story={t("askTripsOf", { n: trips.length, days })}>{map}{rows}</Card>;
}

/** The accounts an amount is made of, each in its own colour (Accounts.tsx). */
function Held({ accounts, all, today }: { accounts: HomeAccount[]; all: readonly string[]; today: Day }) {
  return <ul class="ask-rows">{accounts.map((a) => <li class="ask-row" key={a.id}>
    <span class={`ask-account ${accountColour(Math.max(0, all.indexOf(a.id)))}`} aria-hidden="true" />
    <span class="ask-row-words"><strong>{heldName(a.name)}</strong><small>{a.asOf ? t("cardKnown", { day: dayText(a.asOf, today) }) : kindText(a.kind, a.wallet)}</small></span>
    <strong class={a.balance !== null && a.balance < 0 ? "ask-owed" : undefined}>{a.balance === null ? t("askNotKnown") : amountText(a.balance, a.currency)}</strong>
  </li>)}</ul>;
}

type Item = Then["items"][number];
/** The most that is listed under a figure; the calendar has all of it. */
const STEPS = 5;
/** What is to come in and go out by a day, soonest first. */
function Steps({ items, currency, today, own }: { items: readonly Item[]; currency: string } & Pick<Words, "today" | "own">) {
  return <>
    <ul class="ahead-list">{items.slice(0, STEPS).map((d, i) => <li key={`${d.kind}-${d.name}-${d.day}`}><span class="ahead-row">
      {i > 0 && items[i - 1]!.day === d.day ? <span /> : <DayTile day={d.day} today={today} />}
      <span class="sr-only">{dayText(d.day, today)}</span>
      {/* (an account's name alone would not say what is to happen with it) */}
      <span class="ahead-name">{d.kind === "card" || d.kind === "move" ? <>{heldName(d.name)}<small>{t(d.kind === "card" ? "comingCard" : "comingMove")}</small></> : <MerchantName name={d.name} own={own} />}</span>
      <span class={`ahead-amount${d.kind === "pay" ? " is-pay" : ""}`}>{d.kind === "pay" ? "+" : "−"}{amountText(d.amount, currency)}</span>
    </span></li>)}</ul>
    {items.length > STEPS && <p class="hint">{t("askMoreLines", { n: items.length - STEPS })}</p>}
  </>;
}

/** The balance at the end of each day from today on, dotted as the calendar has all that is still to come; `at`: the day the answer is about. */
function Course({ daily, at, first, last }: { daily: readonly number[]; at: number; first: string; last: string }) {
  const ref = useRef<HTMLDivElement>(null), id = useId(), [width, height] = useSize(ref, [320, 84]);
  const low = Math.min(...daily), high = Math.max(...daily), PAD = 10, end = daily.length - 1;
  const x = (i: number): number => PAD + (i / end) * (width - 2 * PAD), y = (n: number): number => PAD + ((high - n) / (high - low)) * (height - 3 * PAD);
  const line = smoothPath(daily.map((n, i) => [x(i), y(n)] as const));
  return <div class="ask-course">
    <div ref={ref}><svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      <defs><linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1"><stop class="ask-course-top" offset="0" /><stop class="ask-course-end" offset="1" /></linearGradient></defs>
      <path d={`${line}L${x(end)},${height}L${x(0)},${height}Z`} fill={`url(#${id}-fill)`} />
      {low < 0 && high > 0 && <line class="ask-course-zero" x1={PAD} x2={width - PAD} y1={y(0)} y2={y(0)} />}
      <path class="ask-course-line" d={line} />
      <circle class={daily[at]! < 0 ? "ask-course-dot is-short" : "ask-course-dot"} cx={x(at)} cy={y(daily[at]!)} r={5} />
    </svg></div>
    <p class="ask-course-days"><span>{first}</span><span>{last}</span></p>
  </div>;
}

/** What the lines say, one currency of it. */
function Figured({ f, result, p, words, ways, accounts }: { f: AskFigure; result: Answered; p: Pieces; words: Words; ways: Ways; accounts: readonly string[] }) {
  const [all, setAll] = useState(false);
  const { currency } = f, { today, own, categoryText } = words, { intent, when } = result;
  const money = (n: number): string => amountText(n, currency);
  const time = p.time || (when ? whenSaid(when, today) : ""), said = time, pieces = { ...p, time, name: p.name || (p.where ? "" : t("askAll")) };
  const cap = (key: Key, more: Record<string, string | number> = {}): string => tidied(t(key, { ...pieces, ...more }));
  const see = f.ids.length ? () => ways.see(f) : undefined;
  const named = (label: string): string => merchantText(label, own);
  const only = result.chips.find((c) => c.kind === "category" && !c.not && c.ids?.length === 1)?.ids![0];
  const shares = f.shares && <Spend rows={f.shares} total={f.shares.reduce((n, s) => n + Math.max(0, s.amount), 0)} currency={currency} categoryText={categoryText} most={all ? 99 : 5}
    rest={() => setAll(true)} open={(category) => ways.see(f.shares!.find((s) => s.category === category)!)} />;
  const shops = <Shops bars={f.bars} currency={currency} count={f.often} own={own} see={ways.see} />;
  const months = (more: { at?: number; mean?: number; count?: boolean } = {}) => f.bars.length > 1 ? <Columns bars={f.bars} currency={currency} category={only} {...more} /> : null;
  const lines = f.lines && <LineList lines={f.lines} currency={currency} today={today} own={own} />;
  const rest = f.lines && f.count > f.lines.length ? `${t("askLines")} · ${t("askMoreLines", { n: f.count - f.lines.length })}` : undefined;
  const story = f.standing && f.month ? <Story standing={f.standing} month={f.month} currency={currency} categoryText={categoryText} /> : null, cover = result.cover && coverText(result.cover);
  const of = t("askOf", { n: f.count });

  switch (intent) {
    case "total":
      if (result.income) return <Card said={p.who ? cap("askPaidBy") : cap("askNamed", { name: p.name || t("askIncome") })} figure={money(f.value)} value={f.value} story={joined(together(of, cover))} light="pay" go={see}>{f.chart === "months" ? months() : shops}</Card>;
      // (more came back than went out: said so, as the home says it, not as a sum below nothing)
      return <Card said={cap(f.value < 0 ? "askBack" : time ? "askSpent" : "askSpentAll")} figure={money(Math.abs(f.value))} value={Math.abs(f.value)} story={<>{story ?? (cover && <p>{parted(cover)}</p>)}{!f.shares && <p>{of}</p>}</>} light={f.shares?.[0]?.category ?? only ?? f.bars[0]?.category ?? null} go={see}>
        {shares ?? (f.lines ? lines : f.chart === "months" ? months() : shops)}
      </Card>;
    case "where": {
      if (f.shares) {
        // (what nothing has filed yet is no answer to where it went: how much that is stands beside it)
        const up = f.shares.filter((s) => s.amount > 0), top = up.find((s) => s.category !== null) ?? up[0]!, unfiled = up.find((s) => s.category === null && s !== top && s.amount > top.amount);
        return <Card said={cap(f.least ? "askLeastOn" : "askMostOn", { name: inSentence(top.category, categoryText(top.category)) })} figure={money(top.amount)} value={top.amount} light={top.category}
          story={amounts(together(top.amount <= f.value && t("askShare", { percent: percentOf(top.amount, f.value), total: money(f.value) }), unfiled && t("askUnfiled", { amount: money(unfiled.amount) })))} go={see}>{shares}</Card>;
      }
      const best = f.bars[0]!, spent = { said: result.income ? cap(f.least ? "askPayerLeast" : "askPayerMost") : cap(f.often ? "askShopOften" : f.top ? "askShopTop" : f.least ? "askShopLeast" : "askShopMost", { n: f.top ?? 0 }), light: result.income ? "pay" : best.category ?? null, go: see };
      return f.top ? <Card {...spent} figure={money(f.value)} value={f.value} story={of}>{shops}</Card>
        : <Card {...spent} figure={named(f.label!)} word story={f.often ? t("askVisits", { n: f.value }) : amounts(t(result.income ? "askGaveSoMany" : "askSoMany", { amount: money(f.value), n: f.count }))}>{shops}</Card>;
    }
    case "count": return <Card said={cap("askNamed")} figure={t(p.where || result.chips.some((c) => c.thing) || only === "dining" ? "askVisits" : "askTimes", { n: f.value })} word light={only ?? f.lines?.[0]?.category ?? null} go={see} more={rest}>{lines}</Card>;
    case "average": {
      const from = f.per === "year" ? t("askRate", { n: f.months! }) : f.per ? t("askDays", { n: f.days! }) : f.months ? t("askMonths", { n: f.months }) : t("askMean", { n: f.times ?? f.count });
      if (f.often) return <Card said={cap(f.per === "day" ? "askOftenDay" : f.per === "week" ? "askOftenWeek" : "askOftenMonth", { name: p.name || (p.where || getLang() === "zh" ? "" : t("askAll")) })} figure={t("askVisits", { n: f.value / 10 })} word story={from} light={only ?? null} go={see} more={rest}>{lines}</Card>;
      return <Card said={cap(f.per === "year" ? "askYearRate" : f.per === "day" ? "askEachDay" : f.per === "week" ? "askEachWeek" : f.months ? "askEachMonth" : "askEachTime")} figure={money(f.value)} value={f.value} story={from} light={only ?? null} go={see} more={rest}>
        {f.lines ? lines : months(f.months && f.per !== "year" ? { mean: f.value } : {})}
      </Card>;
    }
    case "compare": {
      if (f.week) {
        const by = f.value - f.baseline!;
        return <Card said={cap(by < 0 ? "askWeekendLess" : "askWeekendMore")} figure={money(Math.abs(by))} value={Math.abs(by)} tone={by > 0 ? "up" : "down"} light={only ?? null} story={t("askWeekendHow", { n: f.months! })} go={see}>
          <Sides rows={[{ name: t("askWeekendDay"), value: f.value, tone: "now" }, { name: t("askWeekdayDay"), value: f.baseline!, tone: "then" }]} currency={currency} />
        </Card>;
      }
      const pair = result.chips.filter((c) => !c.not && c.kind === (["time", "category", "merchant", "account"] as const).find((k) => result.chips.filter((x) => !x.not && x.kind === k && !x.when?.days).length === 2));
      if (pair.length !== 2 && !f.now) pair.splice(0, pair.length, ...result.chips.filter((c) => !c.not && (c.kind === "category" || c.kind === "merchant")).slice(0, 2));
      const side = (c: (typeof pair)[number]) => piecesOf([c], categoryText, today), others = piecesOf(result.chips.filter((c) => !pair.includes(c) && c.kind !== "time"), categoryText, today);
      const inWords = (x: Pieces): string => x.time || (getLang() === "zh" ? x.name || x.where.replace(/^在\s*/, "").trim() : x.what || x.where);
      const now = pair.length === 2 ? inWords(side(pair[0]!)) : whenSaid(f.now!, today, true), then = f.usual ? t("askUsual") : pair.length === 2 ? inWords(side(pair[1]!)) : whenSaid(f.then!, today, true);
      // (the earlier of two times is set against the later one over the same days of it, as the home does: 「比上个月这时」)
      const cut = f.same === undefined || f.same === (f.sameOf === "now" ? f.value : f.baseline) ? null : f.sameOf!;
      const ours = cut === "now" ? f.same! : f.value, theirs = cut === "then" ? f.same! : f.baseline!, by = ours - theirs;
      const upTo = (side: string): string => t(f.partial ? "askOverSame" : "askAtPoint", { b: side.trim() });
      const both = (side: string, whole: number, tone: "now" | "then") => cut !== tone ? [{ name: tidied(side), value: whole, tone }]
        : [{ name: tidied(t("askWhole", { b: side.trim() })), value: whole, tone: "then" as const }, { name: tidied(t(f.partial ? "askSameDays" : "askSameDay", { b: side.trim() })), value: f.same!, tone }];
      const rows = f.usual ? [{ name: t(f.bars[1]!.label === monthOf(today) ? "askUsualBar" : "askUsualWhole"), value: f.baseline!, tone: "then" as const }, { name: tidied(now), value: f.value, tone: "now" as const }]
        : [...both(then, f.baseline!, "then"), ...both(now, f.value, "now")];
      return <Card said={tidied(t(by === 0 ? "askEqual" : by > 0 ? "askMore" : "askLess", { what: others.what, where: others.where, a: cut === "now" ? upTo(now) : now, b: cut === "then" ? upTo(then) : then }))} figure={money(by === 0 ? ours : Math.abs(by))} value={Math.abs(by)} tone={by > 0 ? "up" : by < 0 ? "down" : undefined}
        story={joined(together(f.partial && t("askSoFarIn"), !!f.apart && t("askApart", { n: f.apart }), result.cover?.since && !f.usual && coverText({ since: result.cover.since })))} go={see}>
        <Sides rows={rows} currency={currency} />
      </Card>;
    }
    case "extreme":
      if (f.extreme === "month") return <Card said={cap(result.income ? (f.least ? "askMonthInLeast" : "askMonthInMost") : f.least ? "askMonthLeast" : "askMonthMost")} figure={monthText(f.label!)} word story={amounts(t(result.income ? "askInSoMany" : "askSoMany", { amount: money(f.value), n: f.count }))} light={only ?? null} go={see}>{months({ at: f.bars.findIndex((b) => b.label === f.label) })}</Card>;
      if (f.extreme === "day") return <Card said={cap(result.income ? "askDayIn" : f.least ? "askDayLeast" : "askDayMost")} figure={dayText(f.label!, today)} word story={amounts(t(result.income ? "askInSoMany" : "askSoMany", { amount: money(f.value), n: f.count }))} light={f.lines?.[0]?.category ?? null} go={see} more={rest}>{lines}</Card>;
      if (f.extreme === "account") return <Card said={cap(f.least ? "askAccountLeast" : "askAccountMost")} figure={heldName(f.label!)} word story={amounts(t("askSoMany", { amount: money(f.value), n: f.count }))} go={see}>
        <ul class="ask-rows">{f.bars.map((b) => <li key={b.account}><button type="button" class="ask-row" onClick={() => ways.see({ ids: b.ids! })}>
          <span class={`ask-account ${accountColour(Math.max(0, accounts.indexOf(b.account!)))}`} aria-hidden="true" /><span class="ask-row-words"><strong>{heldName(b.label)}</strong></span><strong>{money(b.value)}</strong><Chevron />
        </button></li>)}</ul></Card>;
      if (f.extreme === "merchant") return <Card said={cap(result.income ? (f.least ? "askPayerLeast" : "askPayerMost") : f.least ? "askShopLeast" : "askShopMost")} figure={named(f.label!)} word story={amounts(t(result.income ? "askGaveSoMany" : "askSoMany", { amount: money(f.value), n: f.count }))} light={f.bars[0]?.category ?? null} go={see}>{shops}</Card>;
      if (f.top) return <Card said={cap("askLargestFew", { n: f.count })} figure={money(f.value)} value={f.value} light={f.lines?.[0]?.category ?? null} go={see}>{lines}</Card>;
      return <Card said={cap(f.least ? "askSmallest" : "askLargest")} figure={money(f.value)} value={f.value} story={t("askAtShop", { name: named(f.label!), day: dayText(f.on!, today) })} light={f.lines?.[0]?.category ?? null} go={see}>{f.lines!.length > 1 && lines}</Card>;
    case "every": {
      const days = f.every === undefined ? 0 : Math.round(f.every);
      return <Card said={cap("askHowOften")} figure={f.every === undefined ? t("askVisits", { n: f.value }) : days < 2 ? t("askEveryDay") : t("askEvery", { n: days })} word light={only ?? f.lines?.[0]?.category ?? null} go={see} more={rest}
        story={t("askEveryOf", { n: f.value, day: dayText(f.on!, today) })}>{lines}</Card>;
    }
    case "share": {
      const part = piecesOf(result.chips.filter((c) => !c.whole), categoryText, today), name = part.name || part.who || part.where.replace(/^用\s*| from /, "").trim(), all = t(f.ofIncome ? "askAllIn" : "askAllSpent");
      return <Card said={tidied(t(f.ofIncome ? "askShareIncome" : "askShareSpent", { time, name }))} figure={percentOf(f.value, f.whole!)} word light={only ?? null} go={see} story={amounts(t("askShareOf", { amount: money(f.value), total: money(f.whole!) }))}>
        <Sides rows={[{ name: tidied(name), value: f.value, tone: "now" }, { name: all, value: f.whole!, tone: "then" }]} currency={currency} />
      </Card>;
    }
    case "rise": {
      const moved = f.rises!, ups = moved.filter((r) => r.to > r.from), one = moved.length === 1 ? moved[0]! : null, still = f.steady!, by = (r: { from: number; to: number }): string => money(Math.abs(r.to - r.from));
      if (one) return <Card said={tidied(t(one.to > one.from ? "askRose" : "askFell", { name: named(one.merchant) }))} figure={by(one)} value={Math.abs(one.to - one.from)} tone={(one.to > one.from) !== result.income ? "up" : "down"} light={result.income ? "pay" : one.category} go={see}
        story={amounts(t("askRoseFrom", { day: dayText(one.on, today), from: money(one.from), to: money(one.to) }))} />;
      if (!moved.length) return still.length === 1 ? <Card said={tidied(t("askRoseNone", { name: named(still[0]!.merchant) }))} figure={money(still[0]!.amount)} value={still[0]!.amount} light={result.income ? "pay" : only ?? null} story={t("askRoseStill")} go={see} />
        : <Card said={t("askRoseNoneOf", { n: still.length })} light={still[0]!.category} go={see}><ul class="ask-rows">{still.slice(0, 8).map((s) => <li key={s.merchant + s.amount}><button type="button" class="ask-row" onClick={() => ways.see(s)}>
          <Swatch category={s.category} /><span class="ask-row-words"><strong><MerchantName name={s.merchant} own={own} /></strong></span><strong>{money(s.amount)}</strong><Chevron />
        </button></li>)}</ul></Card>;
      return <Card said={ups.length ? t("askRoseMany", { n: ups.length }) : t("askRoseNoneOf", { n: still.length })} light={moved[0]!.category} go={see}><ul class="ask-rows">{moved.slice(0, 8).map((r) => <li key={r.merchant + r.on}><button type="button" class="ask-row" onClick={() => ways.see(r)}>
        <Swatch category={r.category} />
        <span class="ask-row-words"><strong><MerchantName name={r.merchant} own={own} /></strong><small>{amounts(t("askRoseFrom", { day: dayText(r.on, today), from: money(r.from), to: money(r.to) }))}</small></span>
        <strong class={r.to > r.from ? "ask-up" : "ask-down"}>{r.to > r.from ? "+" : "−"}{by(r)}</strong><Chevron />
      </button></li>)}</ul></Card>;
    }
    case "fresh": return <Card said={t("askFresh", { day: dayText(f.since!, today) })} figure={t("askSaveSubscriptions", { n: f.count })} word light="subscriptions" go={see}>{lines}</Card>;
    case "newShops": return <Card said={tidied(t("askNewShops", { time: time || ` ${t("askLately")}` }))} figure={t("askShops", { n: f.count })} word light={f.lines![0]!.category} go={see} more={rest}>{lines}</Card>;
    case "first": return <Card said={cap("askFirstTime")} figure={dayText(f.on!, today)} word light={only ?? f.lines?.[0]?.category ?? null} go={see} more={rest}
      story={amounts(together(`${tidied(awayText(f.on!, today))}${getLang() === "zh" ? "，" : ", "}${money(f.value)}${getLang() === "zh" ? "。" : "."}`))}>{lines}</Card>;
    case "latest": {
      const after = t("askOnThat", { day: dayText(f.on!, today), ago: awayText(f.on!, today) });
      return result.income ? <Card said={tidied(t("askLatest", { what: p.name || (p.who ? named(f.label!) : t("askIncome")) }))} figure={money(f.value)} value={f.value} story={after} light="pay" go={see} more={rest}>{lines}</Card>
        : <Card said={only === "card-payment" && getLang() === "en" ? tidied(t("askLatest", { what: p.name })) : cap("askLastTime")} figure={dayText(f.on!, today)} word story={amounts(together(`${tidied(awayText(f.on!, today))}${getLang() === "zh" ? "，" : ", "}${f.value < 0 ? t("askCameBack", { amount: money(-f.value) }) : money(f.value)}${getLang() === "zh" ? "。" : "."}`))} light={f.lines?.[0]?.category ?? null} go={see} more={rest}>{lines}</Card>;
    }
    case "list": return <Card said={f.few && !p.name && !p.where ? t("askLastFew", { n: f.count }) : cap(time || p.where || p.name ? "askNamed" : "askTotalOf")} figure={money(f.value)} value={f.value} story={of} light={f.lines?.[0]?.category ?? null} go={see} more={rest}>{lines}</Card>;
    case "trend": {
      const last = f.bars.at(-1)!, sorted = [...f.bars].sort((a, b) => b.value - a.value), [high, low] = [sorted[0]!, sorted.at(-1)!];
      return <Card said={tidied(t("askSpent", { ...pieces, time: t("askIn", { time: monthName(last.label) }) }))} figure={money(last.value)} value={last.value} light={only ?? null} go={see}
        story={f.bars.length > 2 ? amounts(t("askHighLow", { high: monthName(high.label), highest: money(high.value), low: monthName(low.label), lowest: money(low.value) })) : undefined}>{months()}</Card>;
    }
    case "forecast": return <Card said={t("askMonthEnd")} figure={money(f.value)} value={f.value} go={see}
      story={amounts(together(t("askSoFar", { amount: money(f.spending ?? 0) }), f.last !== undefined && t("askLastMonth", { amount: money(f.last) })))}>
      <Sides currency={currency} rows={[...(f.last === undefined ? [] : [{ name: tidied(t("askMonthLast")), value: f.last, tone: "then" as const }]), { name: tidied(t("askMonthNow")), value: f.spending ?? 0, tone: "now" as const }]} />
    </Card>;
    case "recurring": case "yearly": {
      const single = f.series!.length === 1 ? f.series![0]! : null, name = single ? named(single.merchant) : p.name || t("askRegular"), yearly = f.series!.reduce((n, s) => n + s.yearly, 0);
      return <Card said={tidied(t(intent === "yearly" ? "askAYear" : "askAMonth", { name }))} figure={money(f.value)} value={f.value} light={f.series![0]!.category} go={see}
        story={amounts(together(!single && t("askSeries", { n: f.series!.length }), intent !== "yearly" && t("askYearly", { amount: money(yearly) })))}>
        <ul class="ask-rows">{f.series!.slice(0, all ? 99 : 6).map((s) => <li key={s.merchant + s.next + s.amount}>
          <button type="button" class="ask-row" onClick={() => ways.see(s)}>
            <Swatch category={s.category} />
            <span class="ask-row-words"><strong><MerchantName name={s.merchant} own={own} /></strong><small>{t("askRhythmNext", { rhythm: t(`askRhythm_${s.rhythm}`), day: dayText(s.next, today) })}</small></span>
            <strong>{money(s.amount)}</strong><Chevron />
          </button></li>)}
          {!all && f.series!.length > 6 && <li><button type="button" class="ask-row ask-row-more" onClick={() => setAll(true)}>{t("askMoreLines", { n: f.series!.length - 6 })}</button></li>}
        </ul>
      </Card>;
    }
    case "kept": {
      // (of two months that are set side by side, the later one is told)
      const time = result.chips.filter((c) => c.kind === "time").length > 1 ? whenSaid(when!, today, true) : said;
      if (f.on) return <Card said={t(f.value < 0 ? "askShortBy" : "askKeptBy", { day: dayText(f.on, today) })} figure={money(Math.abs(f.value))} value={f.value} tone={f.value < 0 ? "up" : "down"} go={see}
        story={amounts(together(f.baseline! > 0 && t("askKeptSoFar", { amount: money(f.baseline!) }), t("askRate", { n: f.months! })))} />;
      if (f.extreme === "month") return <Card said={tidied(t(f.least ? "askKeptLeast" : "askKeptMost", { time }))} figure={monthText(f.label!)} word story={amounts(t(f.value < 0 ? "askShortThen" : "askKeptThen", { b: "", amount: money(Math.abs(f.value)) }))} go={see}>{months({ at: f.bars.findIndex((b) => b.label === f.label) })}</Card>;
      const kept = f.value >= 0, each = f.months !== undefined, year = f.per === "year";
      return <Card said={tidied(t(year ? (kept ? "askKeptYear" : "askShortYear") : each ? (kept ? "askKeptEach" : "askShortEach") : kept ? "askKept" : "askShort", { time }))} figure={money(Math.abs(f.value))} value={f.value} tone={kept ? "down" : "up"} go={see}
        story={amounts(together(kept && f.value <= f.income! && f.income! > 0 && t("askKeptShare", { percent: percentOf(f.value, f.income!) }), f.then && t(f.baseline! < 0 ? "askShortThen" : "askKeptThen", { b: whenSaid(f.then, today, true), amount: money(Math.abs(f.baseline!)) }), each && t(year ? "askRate" : "askMonths", { n: f.months! }), cover))}>
        <Sides currency={currency} rows={[{ name: t("overviewIn"), value: f.income!, tone: "in" }, { name: t("overviewOut"), value: f.spending!, tone: "out" }]} />
        {f.chart === "months" && months(each && !year ? { mean: f.value } : {})}
      </Card>;
    }
    case "why": {
      const s = f.standing!, first = f.moved![0], told = first && (s.by < 0 ? -1 : 1) * first.by * 5 >= Math.abs(s.by) * 2 ? first : null, times = result.chips.filter((c) => c.kind === "time" && !c.not).sort((a, b) => (a.when!.from < b.when!.from ? 1 : -1)),
        then = monthName(f.then ? monthOf(f.then.from) : monthOf(addMonths(`${f.month}-01`, -1))), before = s.span !== "today" ? t("askInMonth", { month: then }) : f.then ? t("askAtPoint", { b: t("askInMonth", { month: then }) }) : t("askWhyThen"), top = Math.max(1, ...f.moved!.map((m) => Math.abs(m.by)));
      // (of two months, the later is what is told, and the earlier what it is set against)
      return <Card said={tidied(t(s.by > 0 ? "askWhyMore" : "askWhyLess", { time: times.length > 1 ? whenSaid(times[0]!.when!, today, true) : time, what: p.what + p.where, before }))} figure={money(Math.abs(s.by))} value={s.by} tone={s.by > 0 ? "up" : "down"} light={f.extreme ? only ?? null : f.moved?.[0]?.name ?? null} go={see}
        story={told && amounts(!f.extreme && told.name === null ? t("askBecauseUnfiled", { amount: money(Math.abs(told.by)) }) : t(told.by > 0 ? "askBecauseMore" : "askBecauseLess", { name: f.extreme ? named(told.name ?? "") : inSentence(told.name, categoryText(told.name)), amount: money(Math.abs(told.by)) }))}>
        <ul class="ask-rows">{f.moved!.slice(0, 6).map((m) => <li class="ask-row ask-moved" key={m.name ?? ""}>
          {f.extreme ? <Swatch category={only ?? null} /> : <Swatch category={m.name} />}
          <span class="ask-row-words"><strong>{f.extreme ? <MerchantName name={m.name ?? ""} own={own} /> : categoryText(m.name)}</strong>
            <svg class={m.by > 0 ? "ask-up" : "ask-down"} viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width={Math.max(1.5, (Math.abs(m.by) / top) * 100)} height={6} /></svg></span>
          <strong class={m.by > 0 ? "ask-up" : "ask-down"}>{m.by > 0 ? "+" : "−"}{money(Math.abs(m.by))}</strong>
        </li>)}</ul>
      </Card>;
    }
  }
}

/** What the home noticed, in its own words; each leads to its lines. */
const foundRows = (items: readonly Insight[], { today, own, categoryText }: Words, ways: Ways) => items.slice(0, 8).map((i) => <li key={i.id}><button type="button" class="ask-row" onClick={() => ways.spent(i.pick)}>
  {"category" in i ? <Swatch category={i.category} /> : <Sign d={signFor(i)} />}
  <span class="ask-row-words"><span>{amounts(insightText(i, categoryText, today, own))}</span></span><Chevron />
</button></li>);

/** Where things stand. */
function Stands({ told, cover, p, words, ways, accounts }: { told: Told; cover?: Cover; p: Pieces; words: Words; ways: Ways; accounts: readonly string[] }) {
  const { today, own, categoryText } = words, goTo = (place: WayTo, name: Key, at?: CalendarAt) => ({ go: () => ways.to(place, at), more: t(name) });
  /** The calendar, on the day the answer is about, or on its whole month. */
  const calendar = (day: Day, whole = false) => goTo("coming", "comingTitle", { month: monthOf(day), picked: whole ? null : day });
  switch (told.about) {
    case "have": case "owe": {
      const go = goTo("worth", "worthTitle"), owe = told.about === "owe";
      if (!told.accounts.length) return <Card said={t(owe ? "askOweNone" : "askNoBalance")} {...go} />;
      return <>{told.totals.map((x) => {
        const mine = told.accounts.filter((a) => a.currency === x.currency), one = !told.all && mine.length === 1 ? heldName(mine[0]!.name) : null, figure = owe ? x.owed : x.amount;
        if (told.on) {
          const day = dayText(told.on, today), by = x.now === undefined || figure === null ? 0 : x.now - figure;
          return <Card key={x.currency} said={told.all ? t("askHadAll", { day }) : t("askHadIn", { day, name: one ?? mine.map((a) => heldName(a.name)).join(t("askAnd")) })} figure={figure === null ? undefined : amountText(figure, x.currency)} value={figure ?? 0} {...go}
            story={figure === null ? t("askHadSome") : by !== 0 && amounts(t(by > 0 ? "askHadMore" : "askHadLess", { amount: amountText(Math.abs(by), x.currency) }))}>
            {mine.length > 1 || !one ? <Held accounts={mine} all={accounts} today={today} /> : null}
          </Card>;
        }
        return <Card key={x.currency} said={owe ? t("askOweAll") : one || !told.all ? t("askHaveIn", { name: one ?? mine.map((a) => heldName(a.name)).join(t("askAnd")) }) : t("askHaveAll")}
          figure={figure === null ? undefined : amountText(figure, x.currency)} value={figure ?? 0} tone={owe && x.owed > 0 ? "up" : undefined} {...go}
          story={amounts(together(figure === null && t("askNoBalance"), !owe && told.all && x.owed > 0 && figure !== null && t("askOwedOff", { amount: amountText(x.owed, x.currency) }), x.asOf && `${t("worthAsOf", { day: dayText(x.asOf, today) })}${getLang() === "zh" ? "。" : "."}`))}>
          {mine.length > 1 || !one ? <Held accounts={mine} all={accounts} today={today} /> : null}
        </Card>;
      })}</>;
    }
    case "waiting": {
      if (!told.totals.length) return <Card said={t("askWaitNone")} />;
      return <>{told.totals.map(({ currency, left, lines }) => <Card key={currency} said={t("waitList")} figure={amountText(left, currency)} value={left} more={t("askLines")} go={() => ways.see({ ids: lines.map((l) => l.id) })}
        story={t("askWaits", { n: lines.length, day: dayText(lines[0]!.posted, today) })}>
        <LineList lines={lines.slice(0, 6)} currency={currency} today={today} own={own} />
      </Card>)}</>;
    }
    case "tax": {
      const all = told.time?.groups.filter((g) => g.n + g.offered > 0) ?? [], groups = told.only ? all.filter((g) => g.kind === told.only) : all, kind = told.only && t(TAX_NAME[told.only]);
      return <Card said={t("askTaxBy", { year: told.year })} figure={dayText(told.by, today)} word go={() => ways.to({ tax: told.year })} more={t("askTaxGo")}
        story={together(t("askTaxPay"), told.owed && t("askTaxHow"), told.back && t("askTaxNoBack"), groups.length ? t("askTaxFound") : kind ? t("askTaxNoKind", { year: told.year, kind }) : t("askTaxNone", { year: told.year }))}>
        {groups.length > 0 && <ul class="ask-rows">{groups.slice(0, 7).map((g) => <li class="ask-row" key={g.kind}>
          <Swatch category={TAX_COLOUR[g.kind]} />
          <span class="ask-row-words"><strong>{t(TAX_NAME[g.kind])}</strong><small>{[g.n > 0 && t("taxCounted", { n: g.n }), g.offered > 0 && t("taxOffered", { n: g.offered })].filter(Boolean).join(" · ")}</small></span>
          <strong>{taxSum(g)}</strong>
        </li>)}</ul>}
      </Card>;
    }
    case "findings": return <Card said={t(told.items.length ? "askFindings" : "askFindingsNone")}>{told.items.length > 0 && <ul class="ask-rows">{foundRows(told.items, words, ways)}</ul>}</Card>;
    case "save": {
      if (!told.sums.length && !told.items.length) return <Card said={t("askSaveNone")} />;
      return <Card said={t("askSave")} light={told.sums[0]?.what ?? null}>
        <ul class="ask-rows">{told.sums.map((s) => <li key={s.what + s.currency}><button type="button" class="ask-row" onClick={() => ways.see({ ids: s.ids })}>
          <Swatch category={s.what} />
          <span class="ask-row-words"><strong>{t(s.what === "fees" ? "askSaveFees" : "askSaveSubscriptions", { n: s.n })}</strong><small>{t(s.what === "fees" ? "askSavePast" : "askSaveYear")}</small></span>
          <strong>{amountText(s.yearly, s.currency)}</strong><Chevron />
        </button></li>)}{foundRows(told.items, words, ways)}</ul>
      </Card>;
    }
    case "statements": {
      const go = goTo("import", "askImport"), missing = told.items.reduce((n, i) => n + i.missing, 0);
      if (!told.items.length) return <Card said={t("askStatementsNone")} {...go} />;
      return <Card said={t(missing ? "askStatementsMissing" : "askStatements", { n: missing })} {...go}><ul class="ask-rows">{told.items.map((i) => <li class="ask-row" key={i.account}>
        <span class={`ask-account ${accountColour(Math.max(0, accounts.indexOf(i.account)))}`} aria-hidden="true" />
        <span class="ask-row-words"><strong>{heldName(i.name)}</strong><small>{t("askStatementLast", { day: dayText(i.last, today) })}</small></span>
        <strong class={i.missing ? "ask-up" : undefined}>{i.missing ? t("askStatementMissing", { n: i.missing }) : i.next ? t("askStatementNext", { day: dayText(i.next.ready, today) }) : ""}</strong>
      </li>)}</ul></Card>;
    }
    case "trips": return <Trips told={told} words={words} ways={ways} />;
    case "inside": return <Card said={t(told.hours ? "askHours" : "askInside")} />;
    case "stopped": return told.items.length === 0 ? <Card said={t("askStoppedNone")} /> : <>{told.items.map(({ currency, lines }) => <Card key={currency} said={t("askStopped")} light="subscriptions" story={t("askStoppedHow")} go={() => ways.see({ ids: lines.map((l) => l.id) })}>
      <LineList lines={lines} currency={currency} today={today} own={own} />
    </Card>)}</>;
    case "quiet": {
      const quiet = new Set(told.days), first = told.when.from, blank = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7, weeks = Math.ceil((blank + told.of) / 7);
      return <Card said={tidied(t("askQuiet", { time: whenSaid(told.when, today) }))} figure={t("askDaysCount", { n: told.days.length })} word story={t("askQuietOf", { n: told.of })}>
        {told.days.length > 0 && told.of <= 31 && <p class="sr-only">{told.days.map((d) => dayText(d, today)).join(getLang() === "zh" ? "、" : ", ")}</p>}
        {told.of <= 31 && <svg class="ask-days" viewBox={`0 0 224 ${weeks * 26}`} aria-hidden="true" focusable="false">{Array.from({ length: told.of }, (_, i) => {
          const day = addDays(first, i), at = blank + i, x = (at % 7) * 32 + 16, y = Math.floor(at / 7) * 26 + 13;
          return <g key={day} class={quiet.has(day) ? "is-quiet" : undefined}><circle cx={x} cy={y} r={11} /><text x={x} y={y + 4}>{Number(day.slice(8))}</text></g>;
        })}</svg>}
      </Card>;
    }
    case "saveup": {
      if (told.each <= 0) return <Card said={t("askSaveUpNone", { n: told.months })} />;
      const months = Math.ceil(told.amount / told.each), years = Math.round(months / 6) / 2;
      return <Card said={tidied(t("askSaveUp", { amount: amountText(told.amount, told.currency) }))} figure={months < 24 ? t("askLastsMonths", { n: months }) : t("askLastsYears", { n: years })} word {...goTo("goals", "askSetGoal")}
        story={amounts(together(t("askSaveUpHow", { each: amountText(told.each, told.currency) }), t("askMonths", { n: told.months })))} />;
    }
    case "runway": {
      const months = Math.floor(told.have / told.each), years = Math.floor(months / 6) / 2;
      return <Card said={t("askLasts")} figure={months < 24 ? t("askLastsMonths", { n: months }) : t("askLastsYears", { n: years })} word {...goTo("worth", "worthTitle")}
        story={amounts(together(t("askLastsHow", { have: amountText(told.have, told.currency), each: amountText(told.each, told.currency) }), t("askMonths", { n: told.months })))} />;
    }
    case "blind": return <Card said={told.part ? t("reportPart") + (getLang() === "zh" ? "。" : ".") : t("monthBlind")} />;
    case "left": {
      const go = goTo("coming", "comingTitle"), l = told.lefts[0];
      if (!l) return <Card said={told.none?.missing === "recent" ? t(told.none.some ? "askLeftSome" : "askLeftOld", { day: dayText(told.none.through, today) }) : t(told.none?.missing === "history" ? "comingMissingHistory" : "comingMissingPay")} {...go} />;
      const cost = told.cost?.amount ?? 0, left = l.left - cost, over = left < 0, money = (n: number): string => amountText(n, l.currency), perDay = Math.max(0, Math.floor(left / l.daysLeft));
      const end = getLang() === "zh" ? "。" : ".";
      const day = l.perDay === null ? t("leftThrough", { day: dayText(l.through, today) }) + end : over ? "" : l.daysLeft === 1 ? t("leftLast") + end : t("askPerDay", { amount: money(perDay), n: l.daysLeft });
      return <Card said={told.cost ? t(over ? "askAfterOver" : "askAfter", { cost: money(cost) }) : t(over ? "askOverCap" : "askLeftCap")} figure={money(Math.abs(left))} value={left} tone={over ? "up" : "down"} {...go}
        story={amounts(together(day, told.cost && l.left >= 0 && t("askNowIs", { amount: money(l.left) })))}>
        <Track left={l} cost={told.cost && { name: t("askKeyCost"), amount: cost }} />
      </Card>;
    }
    case "budget": {
      const go = goTo("budgets", "budgetsTitle"), over = told.budgets.filter((b) => b.state === "over").length, [one] = told.budgets;
      if (!one) return <Card said={told.missing.length ? tidied(t("askNoBudgetFor", { name: told.missing.map((id) => inSentence(id, categoryText(id))).join(t("askAnd")) })) : t("askNoBudgets")} go={go.go} more={t("budgetsSet")} />;
      const single = told.budgets.length === 1;
      return <Card said={single ? t(one.state === "over" ? "askBudgetOver" : "askBudgetLeft", { name: inSentence(one.category, categoryText(one.category)) }) : t(over ? "askBudgetsOver" : "askBudgetsFine", { n: told.budgets.length, over })}
        figure={single ? amountText(Math.abs(one.left), one.currency) : undefined} value={one.left} tone={single && one.state === "over" ? "up" : undefined} light={one.category} story={told.month && tidied(t("askBudgetThen", { month: monthName(monthOf(told.month.from)) }))} {...go}>
        <ul class="ask-rows">{told.budgets.map((b) => <li class={`ask-row budget-${b.state}`} key={b.category + b.currency}>
          <Swatch category={b.category} />
          <span class="ask-row-words"><span class="ask-row-top"><strong>{categoryText(b.category)}</strong><span class="plan-words">{budgetWords(b)}</span></span><BudgetMeter p={b} /><small>{budgetSpent(b)}</small></span>
        </li>)}</ul>
      </Card>;
    }
    case "overMonths": {
      const go = goTo("budgets", "budgetsTitle");
      if (!told.months.length) return <Card said={t(told.of ? "askOverMonthsNone" : "askOverMonthsYet", { n: told.of })} {...go} />;
      return <Card said={t("askOverMonths", { of: told.of })} figure={t("askMonthsCount", { n: told.months.length })} word story={t("askOverMonthsHow")} {...go}><ul class="ask-rows">{told.months.map((m) => <li class="ask-row" key={m.month}>
        <Swatch category={m.categories[0]!} />
        <span class="ask-row-words"><strong>{monthText(m.month)}</strong><small>{m.categories.map(categoryText).join(t("askAnd"))}</small></span>
        <strong class="ask-up">{t("askOverBy", { amount: amountText(m.by, m.currency) })}</strong>
      </li>)}</ul></Card>;
    }
    case "goals": {
      const go = goTo("goals", "goalsTitle");
      if (!told.goals.length) return <Card said={t("goalsEmpty")} go={go.go} more={t("goalsSet")} />;
      const [{ goal: g, p: at }] = told.goals as [Extract<Told, { about: "goals" }>["goals"][number]], single = told.goals.length === 1 && "left" in at && at.state !== "reached";
      return <Card said={single ? tidied(t("askGoalLeft", { name: heldName(g.name) })) : t("askGoals", { n: told.goals.length })} figure={single ? amountText(at.left, at.currency) : undefined} value={single ? at.left : 0} {...go}><ul class="ask-rows">{told.goals.map(({ goal, p }) => <li class="ask-row" key={goal.id}>
        <Dial share={goalShare(p)} tone="goal" sign="M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 12h.01" />
        <span class="ask-row-words"><strong>{heldName(goal.name)}</strong><small>{p.state === "none" ? "" : t("goalsSaved", { saved: amountText(p.saved, p.currency), target: amountText(p.target, p.currency) })}</small><small>{goalWords(p, today)}</small></span>
      </li>)}</ul></Card>;
    }
    case "then": {
      const go = goTo("coming", "comingTitle"), { bill, other, on, why } = told, about = p.name || p.where.replace(/^在\s*| at /, "").trim();
      if (bill && other) return <Card said={tidied(t("askBillNext", { name: about }))} figure={dayText(bill.day, today)} word {...calendar(bill.day)}
        story={amounts(tidied(t(other.kind === "credit" ? "askFromCard" : "askFromOther", { amount: amountText(bill.amount, other.currency), name: heldName(other.name) })))} />;
      if (other) return <Card said={tidied(t("askThenOther", { name: heldName(other.name) }))} figure={other.balance === null ? t("askNotKnown") : amountText(other.balance, other.currency)} value={other.balance ?? 0} word={other.balance === null} {...goTo("worth", "worthTitle")} />;
      if (on > told.last) return <Card said={t("askThenFar", { day: dayText(told.last, today) })} {...go} />;
      if (!told.thens.length) return <Card said={cover ? t("askThenOld", { day: dayText(cover.to!, today) }) : t("askThenNone")} {...go} />;
      return <>{told.thens.map((x) => {
        const { currency, items, daily, balance } = x, money = (n: number): string => amountText(n, currency), sum = (list: readonly Item[]): number => list.reduce((n, d) => n + d.amount, 0);
        const came = sum(items.filter((d) => d.kind === "pay")), gone = sum(items.filter((d) => d.kind !== "pay")), least = Math.min(...daily);
        // (a balance from some while ago is not told as what there is now)
        const old = daysBetween(x.asOf, today) > FRESH_DAYS, basis = t(old ? "askThenWas" : "askThenNow", { name: heldName(x.account.name), amount: money(x.now), day: dayText(x.asOf, today) });
        const now = together(basis, t(came && gone ? "askThenBoth" : came ? "askThenIn" : gone ? "askThenOut" : "askThenSame", { came: money(came), gone: money(gone) }));
        const counted = items.length > 0 && t("askNotCounted"), dip = daily.findIndex((n) => n < 0), whole = on === addDays(addMonths(`${monthOf(on)}-01`, 1), -1);
        /** The day the answer is about: the last one; the first with too little; the lowest. */
        const at = why !== "enough" ? daily.length - 1 : least < 0 ? daily.findIndex((n) => n < 0) : daily.indexOf(least), day = addDays(today, at), short = daily[at]! < 0;
        const picture = items.length > 0 && <>
          {items.length > 1 && daily.length > 4 && <Course daily={daily} at={at} first={dayText(today, today)} last={dayText(on, today)} />}
          <Steps items={items} currency={currency} today={today} own={own} />
        </>;
        if (why === "enough") {
          const due = items.filter((d) => d.day === day && d.kind !== "pay").sort((a, b) => b.amount - a.amount)[0];
          return <Card key={currency} said={tidied(t(short ? "askMayShort" : "askEnough", { day: dayText(short ? day : on, today) }))} figure={money(Math.abs(daily[at]!))} value={daily[at]!} tone={short ? "up" : "down"} {...calendar(day)}
            story={amounts(joined(together(short ? due && t(due.kind === "card" ? "askShortCard" : "askShortFor", { name: due.kind === "bill" ? merchantText(due.name, own) : heldName(due.name), amount: money(due.amount) }) : t("askLowOn", { day: dayText(day, today) }), old && basis, counted)))}>{picture}</Card>;
        }
        const card = bill && bill.kind !== "bill" ? heldName(bill.name) : null, figured = { figure: money(bill && short ? -balance : balance), value: balance, tone: bill ? (short ? "up" as const : "down" as const) : short ? "up" as const : undefined };
        return <Card key={currency} {...figured} {...calendar(on, !bill && whole)} story={amounts(joined(together(now, balance >= 0 && dip >= 0 && t("askDips", { day: dayText(addDays(today, dip), today), amount: money(-daily[dip]!) }), counted)))}
          said={bill ? tidied(together(told.enough && !short && t("askYes"), t(short ? "askShortBill" : card ? "askAfterCard" : "askAfterBill", { day: dayText(on, today), name: card ?? about })))
            : whole ? t(x.known ? "comingEndKnown" : "comingEnd", { month: monthName(monthOf(on)) }) : t(x.known ? "comingOnKnown" : "comingOn", { day: dayText(on, today) })}>{picture}</Card>;
      })}</>;
    }
    case "card": {
      const go = goTo("coming", "comingTitle"), owes = (of: readonly HomeAccount[]) => of.filter((a) => (a.balance ?? 0) < 0);
      if (!told.ahead.length) return <Card said={t("askCardNone")} {...go} story={owes(told.owed).length === 1 && amounts(t("askCardOwes", { amount: amountText(-owes(told.owed)[0]!.balance!, owes(told.owed)[0]!.currency) }))} />;
      return <>{told.ahead.map(({ currency, items }) => {
        const next = items[0]!, owed = owes(told.owed.filter((a) => a.id === next.to))[0], least = told.least?.find((l) => l.card === next.to);
        // (the day its statement gives is the one to know; when it is usually paid comes after)
        const day = next.by ?? next.day;
        return <Card key={currency} said={tidied(t(next.by ? "askCardBy" : "askCardNext", { name: heldName(next.name) }))} figure={dayText(day, today)} word light="card-payment" {...calendar(day)}
          story={amounts(together(t(next.stated ? "askStated" : "askAbout", { amount: (next.about ? roundText : amountText)(next.amount, currency), when: awayText(day, today) }), next.day < day && t("askCardUsual", { day: dayText(next.day, today) }), told.least && (least ? t("askCardLeast", { amount: amountText(least.amount, currency) }) : t("askCardLeastNone")), owed && -owed.balance! !== next.amount && t("askCardOwes", { amount: amountText(-owed.balance!, currency) })))}>
          {items.length > 1 && <Steps items={items} currency={currency} today={today} own={own} />}
        </Card>;
      })}</>;
    }
    case "bills": case "payday": {
      const go = goTo("coming", "comingTitle"), pay = told.about === "payday", about = p.name || p.where.replace(/^在\s*| at /, "").trim();
      const open = (currency: string) => pay ? undefined : (merchant: string): void => ways.spent({ merchant, currency });
      if (!told.ahead.length) return <Card said={told.named ? tidied(t("askComesNone", { name: about })) : pay ? t("askPayNone") : about ? tidied(t("askBillNone", { name: about })) : t("askBillsNone", { day: dayText(told.to, today) })} story={cover && coverText(cover)} {...go} />;
      return <>{told.ahead.map(({ currency, items }) => {
        const next = items[0]!, sum = items.reduce((n, d) => n + d.amount, 0);
        if (pay || about) return <Card key={currency} said={told.named ? tidied(t("askComesNext", { name: about })) : pay ? t("askPayNext") : tidied(t("askBillNext", { name: about }))} figure={dayText(next.day, today)} word light={pay ? "pay" : null} {...calendar(next.day)}
          story={amounts(t("askAbout", { amount: (next.about ? roundText : amountText)(next.amount, currency), when: awayText(next.day, today) }))}><Dues items={items.slice(0, 3)} currency={currency} today={today} own={own} open={open(currency)} /></Card>;
        const whole = told.from.slice(8) === "01" && monthOf(told.from) === monthOf(told.to) && told.from > today;
        return <Card key={currency} said={tidied(whole ? t("askBillsIn", { month: monthName(monthOf(told.from)) }) : told.from > today ? t("askBillsSpan", { from: dayText(told.from, today), to: dayText(told.to, today) }) : t("askBillsBy", { day: dayText(told.to, today) }))}
          figure={amountText(sum, currency)} value={sum} story={t("askBillsOf", { n: items.length })} light={null} {...calendar(next.day, true)}><Dues items={items} currency={currency} today={today} own={own} open={open(currency)} /></Card>;
      })}</>;
    }
  }
}

export function Answer({ result, accounts, words, ways }: { result: Extract<AskResult, { status: "answer" | "told" }>; accounts: readonly string[]; words: Words; ways: Ways }) {
  const root = useRef<HTMLDivElement>(null);
  useSpendBars(root);
  const p = useMemo(() => piecesOf(result.chips, words.categoryText, words.today), [result, words.categoryText, words.today]);
  const none = (): string => {
    if (result.status !== "answer") return "";
    if (result.intent === "forecast") return t("askNoForecast");
    if (result.intent === "fresh") return t("askFreshNone");
    if (result.intent === "newShops") return t("askNewShopsNone");
    if (result.intent === "recurring" || result.intent === "yearly") return t("askNoRecurring");
    if (result.intent === "compare" || result.intent === "why") return t("askNoCompare");
    return tidied(t(result.chips.some((c) => c.of === "refunds" || c.of === "interest") ? "askNoRefunds" : "askNothing", { ...p, time: p.time || (result.when ? whenSaid(result.when, words.today) : "") }));
  };
  return <div class="ask-answer dash-arrive" ref={root}>
    {result.status === "told" ? <Stands told={result.told} cover={result.cover} p={p} words={words} ways={ways} accounts={accounts} />
      : result.results.length === 0 ? <Card said={none()} story={result.cover && coverText(result.cover)} />
        : result.results.map((f) => <Figured key={f.currency} f={f} result={result} p={p} words={words} ways={ways} accounts={accounts} />)}
  </div>;
}
