// This month day by day: on the front card, the line of what has gone out so far against last month's, which a finger,
// the pointer or the arrow keys can run along (the card's figure follows it); in its own sheet, the month as a calendar
// whose days are as deep as what they cost, and every day's figures in a table. SVG geometry is numbers; every colour
// and type size comes from the stylesheet's tokens.
import { useEffect, useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { addMonths, daysBetween } from "../../../src/core/dates";
import { getLang, t } from "../first-words";
import { amountText } from "./common";
import { dayText } from "./meters";

/** The horizontal room kept at each end of the line, for the dot at the month's end. */
const PAD = 14;
/** Room above the line and below it (the day numbers sit in the room below). */
const TOP = 12;
const BOTTOM = 20;

/**
 * A smooth line through the points that never overshoots them (monotone cubic interpolation, as Fritsch and Carlson
 * gave it): a month's running total rises in steps, and the line must not dip below a day or rise above it.
 */
export function smoothPath(points: readonly (readonly [number, number])[]): string {
  const n = points.length;
  if (n === 0) return "";
  const at = (i: number): string => `${round(points[i]![0])},${round(points[i]![1])}`;
  if (n === 1) return `M${at(0)}`;
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1]![0] - points[i]![0];
    slope.push(dx === 0 ? 0 : (points[i + 1]![1] - points[i]![1]) / dx);
  }
  const tangent: number[] = [slope[0]!];
  for (let i = 1; i < n - 1; i++) tangent.push(slope[i - 1]! * slope[i]! <= 0 ? 0 : (slope[i - 1]! + slope[i]!) / 2);
  tangent.push(slope[n - 2]!);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = tangent[i]! / slope[i]!, b = tangent[i + 1]! / slope[i]!;
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      tangent[i] = k * a * slope[i]!;
      tangent[i + 1] = k * b * slope[i]!;
    }
  }
  let d = `M${at(0)}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i]!, [x1, y1] = points[i + 1]!;
    const h = (x1 - x0) / 3;
    d += `C${round(x0 + h)},${round(y0 + tangent[i]! * h)} ${round(x1 - h)},${round(y1 - tangent[i + 1]! * h)} ${round(x1)},${round(y1)}`;
  }
  return d;
}
const round = (n: number): number => Math.round(n * 10) / 10;

/** The size an element is drawn at, kept up to date: a chart is drawn at its own size, so that its dots stay round. */
function useSize(ref: { current: Element | null }, fallback: [number, number]): [number, number] {
  const [size, setSize] = useState<[number, number]>(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = (): void => {
      const box = element.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) setSize((was) => (was[0] === Math.round(box.width) && was[1] === Math.round(box.height) ? was : [Math.round(box.width), Math.round(box.height)]));
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  return size;
}

/** How many days `month` ("2026-11") has. */
export const daysIn = (month: string): number => daysBetween(`${month}-01`, addMonths(`${month}-01`, 1));

/** The day of `month` that is `index` days after its first. */
const dayOf = (month: string, index: number): string => `${month}-${String(index + 1).padStart(2, "0")}`;

/** What had gone out by the same day of last month, or by its end when it was shorter. */
export const byThen = (previous: readonly number[], index: number): number | undefined => previous[Math.min(index, previous.length - 1)];

/** The axis spans the full calendar month. Never scrub past the last day we actually have. */
export function scrubDay(x: number, width: number, days: number, available: number): number {
  const share = (x - PAD) / Math.max(1, width - 2 * PAD);
  return Math.max(0, Math.min(available - 1, Math.round(share * days) - 1));
}

export function differenceText(difference: number, currency: string): string {
  return difference === 0 ? t("walletEven") : t(difference > 0 ? "walletAhead" : "walletBehind", { amount: amountText(Math.abs(difference), currency) });
}

/**
 * The front card's line. `current`: what has gone out by the end of each day so far this month; `previous`: the same
 * for each day of last month; `at`: the day run to (an index into `current`), or `null` for today; `onAt` is told
 * where the finger, the pointer or the keys have run to, and `null` when they let go. Read aloud it is a slider over
 * the days, and its value says both months' figures.
 */
export function MonthLine({ current, previous, month, currency, at, onAt }: { current: readonly number[]; previous: readonly number[]; month: string; currency: string; at: number | null; onAt: (index: number | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, height] = useSize(ref, [320, 104]);
  // Scrubbing owns the whole line immediately. Finishing the reveal keeps it finished on release.
  useLayoutEffect(() => {
    if (at !== null) ref.current?.querySelector("svg")?.getAnimations?.().forEach((a) => a.finish());
  }, [at !== null]);
  const id = useId();
  const days = daysIn(month);
  const last = current.length - 1;
  const shown = at ?? last;
  const before = previous.slice(0, days);
  const values = [0, ...current, ...before];
  const min = Math.min(...values), max = Math.max(...values);
  const range = max - min || 1;
  const x = (end: number): number => PAD + (end / days) * (width - 2 * PAD);
  const y = (amount: number): number => TOP + ((max - amount) / range) * (height - TOP - BOTTOM);
  const line = (list: readonly number[]): [number, number][] => [[x(0), y(0)], ...list.map((amount, i): [number, number] => [x(i + 1), y(amount)])];
  const now = line(current), then = line(before);
  const nowPath = smoothPath(now);
  const base = y(Math.max(0, min));
  const area = now.length > 1 ? `${nowPath}L${round(now.at(-1)![0])},${round(base)}L${round(now[0]![0])},${round(base)}Z` : "";
  const dot = now[shown + 1];
  const ghost = then[Math.min(shown, before.length - 1) + 1];
  // where on the line a point of the page is: the nearest day that has come
  const pick = (clientX: number): void => {
    const box = ref.current?.getBoundingClientRect();
    if (!box || last < 0) return;
    onAt(scrubDay(clientX - box.left, box.width, days, current.length));
  };
  const held = useRef<number | null>(null);
  const release = (event: PointerEvent): void => {
    if (held.current !== event.pointerId) return;
    held.current = null;
    onAt(null);
  };
  const key = (event: KeyboardEvent): void => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -7, PageUp: 7 };
    if (event.key === "Home" || event.key === "End") onAt(event.key === "Home" ? 0 : last);
    else if (event.key === "Escape") onAt(null);
    else if (event.key in step) onAt(Math.max(0, Math.min(last, shown + step[event.key]!)));
    else return;
    event.preventDefault();
  };
  const thenAt = byThen(previous, shown);
  const valueText = last < 0 ? "" : t("paceValue", {
    day: dayText(dayOf(month, shown), dayOf(month, last)),
    now: amountText(current[shown] ?? 0, currency),
    then: thenAt === undefined ? t("chartMissing") : amountText(thenAt, currency),
  });
  return (
    <div
      class={`month-line${at === null ? "" : " is-running"}`}
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={t("chartPace", { currency })}
      aria-valuemin={1}
      aria-valuemax={Math.max(1, current.length)}
      aria-valuenow={shown + 1}
      aria-valuetext={at === null || thenAt === undefined ? valueText : `${valueText}. ${differenceText(current[shown]! - thenAt, currency)}`}
      onKeyDown={key}
      onBlur={() => onAt(null)}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        held.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event.clientX);
      }}
      onPointerMove={(event) => {
        if (held.current === event.pointerId || event.pointerType === "mouse") pick(event.clientX);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onPointerLeave={(event) => {
        if (held.current === null && event.pointerType === "mouse") onAt(null);
      }}
    >
      <svg class="month-line-svg" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
            <stop class="month-line-stop-top" offset="0" />
            <stop class="month-line-stop-end" offset="1" />
          </linearGradient>
        </defs>
        {area && <path class="month-line-area" d={area} fill={`url(#${id}-fill)`} />}
        {then.length > 1 && <path class="month-line-then" d={smoothPath(then)} />}
        {now.length > 1 && <path class="month-line-now" d={nowPath} pathLength={1} />}
        {at !== null && dot && <line class="month-line-rule" x1={dot[0]} x2={dot[0]} y1={TOP / 2} y2={height - BOTTOM + 4} />}
        {at !== null && ghost && <circle class="month-line-ghost" cx={ghost[0]} cy={ghost[1]} r={3.5} />}
        {dot && <circle class="month-line-halo" cx={dot[0]} cy={dot[1]} r={11} />}
        {dot && <circle class="month-line-dot" cx={dot[0]} cy={dot[1]} r={4.5} />}
        <text class="month-line-day" x={x(0)} y={height - 4} text-anchor="start">{1}</text>
        <text class="month-line-day" x={x(days)} y={height - 4} text-anchor="end">{days}</text>
      </svg>
    </div>
  );
}

/** The days of a week in the person's order, as one letter each: Monday first in Chinese, Sunday first in English. */
function weekdays(): string[] {
  const zh = getLang() === "zh";
  const first = Date.UTC(2024, 0, zh ? 1 : 7); // a Monday, and a Sunday
  const name = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { weekday: "narrow", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, i) => name.format(new Date(first + i * 86_400_000)));
}

/** How deep a day is drawn, 0 to 4: nothing spent, or in which quarter of this month's spending days it falls. */
export function depths(daily: readonly number[]): number[] {
  const spent = daily.filter((amount) => amount > 0).sort((a, b) => a - b);
  return daily.map((amount) => (amount <= 0 ? 0 : 1 + Math.min(3, Math.floor((spent.indexOf(amount) / spent.length) * 4))));
}

const CELL = 40;
const GAP = 4;
const HEAD = 24;

/**
 * The month as a calendar: each day that has come as deep as what went out on it, today ringed, the days to come
 * empty; and under it, every day's running totals in a table. `current` and `previous` as for `MonthLine`.
 `ended`: a month gone by, told whole (Review.tsx): no day of it is today.
 */
export function Rhythm({ current, previous, month, currency, ended = false }: { current: readonly number[]; previous: readonly number[]; month: string; currency: string; ended?: boolean }) {
  const days = daysIn(month);
  const daily = current.map((amount, i) => amount - (current[i - 1] ?? 0));
  const deep = depths(daily);
  const zh = getLang() === "zh";
  const weekday = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  const offset = zh ? (weekday + 6) % 7 : weekday;
  const rows = Math.ceil((offset + days) / 7);
  const width = 7 * CELL + 6 * GAP, height = HEAD + rows * CELL + (rows - 1) * GAP;
  const most = daily.reduce((top, amount, i) => (amount > (daily[top] ?? 0) ? i : top), 0);
  const spentDays = daily.filter((amount) => amount > 0).length;
  const today = dayOf(month, Math.max(0, current.length - 1));
  const label = spentDays === 0 ? t("rhythmNone") : t("rhythmLabel", { n: spentDays, day: dayText(dayOf(month, most), today), amount: amountText(daily[most] ?? 0, currency) });
  const length = Math.max(current.length, Math.min(previous.length, days));
  return (
    <div class="chart-block rhythm">
      <svg class="chart-svg rhythm-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        {weekdays().map((name, i) => (
          <text key={i} class="rhythm-weekday" x={i * (CELL + GAP) + CELL / 2} y={HEAD - 9} text-anchor="middle">
            {name}
          </text>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const place = offset + i;
          const left = (place % 7) * (CELL + GAP), top = HEAD + Math.floor(place / 7) * (CELL + GAP);
          const later = i >= current.length;
          const depth = later ? 0 : deep[i]!;
          return (
            <g key={i} class={`rhythm-cell rhythm-${depth}${later ? " is-later" : ""}${!ended && i === current.length - 1 ? " is-today" : ""}`}>
              <rect x={left + 0.5} y={top + 0.5} width={CELL - 1} height={CELL - 1} rx={10} />
              <text x={left + CELL / 2} y={top + CELL / 2} text-anchor="middle" dominant-baseline="central">
                {i + 1}
              </text>
            </g>
          );
        })}
      </svg>
      <p class="rhythm-key">
        <span>{t("rhythmLess")}</span>
        {[0, 1, 2, 3, 4].map((depth) => <span key={depth} class={`rhythm-swatch rhythm-${depth}`} aria-hidden="true" />)}
        <span>{t("rhythmMore")}</span>
      </p>
      <details class="chart-details">
        <summary>{t("chartDaily")}</summary>
        <table class="overview-flow chart-table">
          <thead>
            <tr>
              <th scope="col">{t("chartDay")}</th>
              <th scope="col">{t("chartCurrent")}</th>
              <th scope="col">{t("chartPrevious")}</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length }, (_, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                <td>{current[i] === undefined ? t("chartMissing") : amountText(current[i]!, currency)}</td>
                <td>{previous[i] === undefined ? t("chartMissing") : amountText(previous[i]!, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
