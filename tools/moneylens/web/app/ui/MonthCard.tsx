// The home's month (2026-12-21): what it came to, how it stands against the month before and what did that, and the
// last months as bars of their categories. A tap on a bar, or a finger run along them, chooses the month, and the
// card and where the money went follow. SVG geometry is numbers; every colour and type size comes from the tokens.
import type { ComponentChildren } from "preact";
import { useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { monthBefore, namedOf, stackOf, type MonthSum, type Standing } from "../../../src/app/month";
import { getLang, t, type Key } from "../first-words";
import { categoryClass, inSentence } from "./category";
import { bar, monthName, monthText, shortMonth } from "./charts";
import { amountText, moneyText } from "./common";
import { Figure } from "./figure";
import { Chevron } from "./glyphs";
import { columnAt, useSize } from "./line";
import { gestures } from "./motion";
import { parted } from "./sentence";

/** A sentence with one part set apart: the words around it come from the translation, in its own order. */
function set(key: Key, values: Record<string, string>, part: string, as: ComponentChildren) {
  const [before, after] = t(key, { ...values, [part]: "\0" }).split("\0");
  return <>{parted(before!)}{as}{parted(after!)}</>;
}

/**
 * How the month stands against the one before, in a sentence: more or less, by how much, and the category that did most
 * of it. While some account's statements are still to come, it says that it goes by those already in. The overview and
 * the review say it too, so that a month reads the same wherever it is told.
 */
export function Story({ standing, month, currency, categoryText }: { standing: Standing; month: string; currency: string; categoryText: (id: string | null) => string }) {
  const { by, near, span, why } = standing;
  const before = monthName(monthBefore(month));
  const said = span === "today" ? t("storyThen") : span === "reach" ? t("storyThenSame", { month: before }) : t("storyThenWhole", { month: before });
  // ("11 月" is one word: no line ends in the middle of it)
  const then = getLang() === "zh" ? said.replace(/ /g, "\u00a0") : said;
  const way = by > 0 ? "is-up" : "is-down";
  return <p class="month-story">
    {span === "reach" && parted(t("storyReach"))}
    {near ? parted(t("storyNear", { then })) : <>
      {set(by > 0 ? "storyMore" : "storyLess", { then }, "amount", <strong class={way}>{amountText(Math.abs(by), currency)}</strong>)}
      {why && parted(t(why.by > 0 ? "storyWhyMore" : "storyWhyLess", { category: inSentence(why.category, categoryText(why.category)), amount: amountText(Math.abs(why.by), currency) }))}
    </>}
    {t("storyEnd")}
  </p>;
}

/** The space between two parts of a bar, and between a bar's top and the room above it. */
const GAP = 2, HEAD = 4, BAR = 24;
/** A part thinner than this is drawn with the rest. */
const THIN = 6;

/**
 * The last months, each a bar of its categories from the largest up, in one order and one colour for each, the smaller
 * ones as one part. Each bar's whole column is a button; a finger that runs across them chooses as it goes, and one
 * that moves up or down scrolls the page as ever.
 */
function Months({ months, month, choose, currency, running }: { months: MonthSum[]; month: string; choose: (month: string) => void; currency: string; running: (on: boolean) => void }) {
  const id = useId();
  const plot = useRef<SVGSVGElement>(null);
  const spot = useRef<HTMLSpanElement>(null);
  const [width, height] = useSize(plot, [310, 108]);
  const at = months.findIndex((m) => m.month === month);
  const named = namedOf(months);
  const sums = months.map((m) => m.shares.reduce((sum, s) => sum + Math.max(0, s.amount), 0));
  const top = Math.max(1, ...sums), stacks = months.map((m) => stackOf(m.shares, named, top * THIN / height));
  const slot = width / months.length, thick = Math.min(BAR, slot * 0.5);
  // (the light behind the month chosen slides to it: its place is set here, the rest is the stylesheet's)
  useLayoutEffect(() => {
    if (!spot.current) return;
    spot.current.style.inlineSize = `${100 / months.length}%`;
    spot.current.style.transform = `translateX(${at * 100}%)`;
  }, [at, months.length]);
  const run = useRef<{ id: number; x: number; y: number; on: boolean } | null>(null);
  const end = (event: PointerEvent): void => {
    if (run.current?.id !== event.pointerId) return;
    if (run.current.on) running(false);
    run.current = null;
  };
  return <div class="months" role="group" aria-label={t("monthsLabel", { currency })}
    onPointerDown={(event) => { if (event.isPrimary && event.button === 0) run.current = { id: event.pointerId, x: event.clientX, y: event.clientY, on: false }; }}
    onPointerMove={(event) => {
      const r = run.current;
      if (!r || r.id !== event.pointerId) return;
      if (!r.on) {
        const across = Math.abs(event.clientX - r.x);
        if (across < 8 || across <= Math.abs(event.clientY - r.y)) return;
        r.on = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        running(true);
      }
      const box = event.currentTarget.getBoundingClientRect();
      const next = months[columnAt(event.clientX - box.left, box.width, months.length)]!.month;
      if (next === month) return;
      gestures?.tick();
      choose(next);
    }}
    onPointerUp={end} onPointerCancel={end}>
    <span class="months-spot" ref={spot} aria-hidden="true" />
    <svg class="months-plot" ref={plot} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      {stacks.map((stack, i) => {
        const tall = sums[i]! / top * (height - HEAD), x = slot * (i + 0.5) - thick / 2;
        let y = height;
        return <g key={months[i]!.month} class={i === at ? "months-bar is-at" : "months-bar"}>
          <clipPath id={`${id}-${i}`}><path d={bar(x, thick, height, height - tall)} /></clipPath>
          <g clip-path={`url(#${id}-${i})`}>
            {stack.map((part, k) => {
              const size = part.amount / sums[i]! * tall, gap = k === stack.length - 1 ? 0 : GAP;
              y -= size;
              return <rect key={part.rest ? "rest" : part.category} class={part.rest ? "months-rest" : categoryClass(part.category)} x={x} y={y + gap} width={thick} height={Math.max(1, size - gap)} />;
            })}
          </g>
        </g>;
      })}
    </svg>
    {/* (the name read out begins with the word that is seen: "Nov 2026", 2026年11月) */}
    <div class="months-row">{months.map((m) => <button type="button" key={m.month} aria-pressed={m.month === month} onClick={() => choose(m.month)}
      aria-label={t("monthsOne", { month: getLang() === "zh" ? monthText(m.month) : `${shortMonth(m.month)} ${m.month.slice(0, 4)}`, amount: amountText(m.spending, currency) })}>
      <span aria-hidden="true">{shortMonth(m.month)}</span>
    </button>)}</div>
  </div>;
}

/** The card's own light (C74): its periwinkle glow, and the month's largest category, faint, beside it (styles.css). */
export function Light({ shares }: { shares: MonthSum["shares"] }) {
  const top = shares.find((s) => s.amount > 0 && s.category !== null);
  return <span class={top ? `wallet-light ${categoryClass(top.category)}` : "wallet-light"} aria-hidden="true" />;
}

export function MonthCard({ months, month, choose, currency, standing, categoryText, overview, pick, note }: {
  months: MonthSum[]; month: string; choose: (month: string) => void; currency: string; standing: Standing | null;
  categoryText: (id: string | null) => string; overview: (month: string) => void;
  /** More than one currency: which one is shown, beside the heading. */
  pick?: ComponentChildren;
  /** What of it was in other currencies, under how it stands. */
  note?: ComponentChildren;
}) {
  const heading = useId();
  const [run, setRun] = useState(false);
  const shown = months.find((m) => m.month === month) ?? months.at(-1)!;
  const parts = shown.shares.filter((s) => s.amount > 0), whole = parts.reduce((sum, s) => sum + s.amount, 0);
  let left = 0;
  return <section class={`wallet-front dashboard-month${run ? " is-running" : ""}`} aria-labelledby={heading}>
    <Light shares={shown.shares} />
    <div class="month-top">
      <h2 class="month-name" id={heading}>{t("monthSpent", { month: monthName(shown.month) })}</h2>
      {pick}
      <button type="button" class="more-link month-more" onClick={() => overview(shown.month)}><span>{t("overviewLink")}</span><Chevron /></button>
    </div>
    <p class="wallet-amount">
      <Figure text={amountText(shown.spending, currency)} value={shown.spending} read="dashboard-amount" minor />
    </p>
    {standing ? <Story standing={standing} month={shown.month} currency={currency} categoryText={categoryText} />
      : shown.lines === 0 && <p class="month-story">{t("monthNothing")}</p>}
    {note}
    {months.length > 1 ? <Months months={months} month={shown.month} choose={choose} currency={currency} running={setRun} />
      // (the first month in the records: there is nothing to choose between, so its categories are one strip)
      : whole > 0 && <svg class="wallet-strip" viewBox="0 0 100 6" preserveAspectRatio="none" role="img"
        aria-label={t("walletShares", { list: parts.map((s) => `${categoryText(s.category)} ${amountText(s.amount, currency)}`).join(getLang() === "zh" ? "、" : ", ") })}>
        {parts.map((s) => {
          const size = s.amount / whole * 100, x = left;
          left += size;
          return <rect key={s.category ?? "unsorted"} class={categoryClass(s.category)} x={x} y={0} width={Math.max(0, size - 0.6)} height={6} />;
        })}
      </svg>}
    <dl class="overview-totals wallet-totals">
      <div><dt>{t("overviewIn")}</dt><dd>{amountText(shown.income, currency)}</dd></div>
      <div><dt>{t("overviewNet")}</dt><dd>{moneyText(shown.net, currency)}</dd></div>
    </dl>
  </section>;
}
