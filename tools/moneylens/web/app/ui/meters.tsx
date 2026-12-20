// What a budget or a savings goal has come to, drawn the same way wherever it is shown: the home, the budgets page, the
// goals page. Every figure is also said in words beside its picture, so the pictures themselves are hidden from screen
// readers.
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Progress } from "../../../src/app/budgets";
import type { GoalProgress } from "../../../src/app/goals";
import type { Day } from "../../../src/core/dates";
import { getLang, t } from "../first-words";
import { amountText } from "./common";
import { categoryClass } from "./category";
import { goalShare } from "./shares";

export { goalShare, percent } from "./shares";

// The production stylesheet can shorten 200ms to .2s. Both animation APIs take milliseconds.
export function milliseconds(css: CSSStyleDeclaration, token: "--dur-enter" | "--dur-emphasis" | "--dur-exit"): number {
  const value = css.getPropertyValue(token).trim();
  return parseFloat(value) * (value.endsWith("ms") ? 1 : 1000);
}

/** Animate only the ink. The budget's overrun starts at its own notch, just as the colour settles. */
function reveal(target: Element, order: number) {
  target.setAttribute("data-grow", "done");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !target.animate) return;
  const css = getComputedStyle(target);
  const delay = Math.min(order, 6) * milliseconds(css, "--dur-enter") / 5;
  const settle = delay + milliseconds(css, "--dur-exit");
  const timing: KeyframeAnimationOptions = { id: "meter-growth", duration: milliseconds(css, "--dur-emphasis"), easing: css.getPropertyValue("--ease-out").trim(), fill: "backwards" };
  const warning = target.closest(".budget-over, .ring-over");
  for (const ink of target.querySelectorAll(".spend-fill, .budget-bar rect, .ring-fill")) {
    const dash = ink.getAttribute("stroke-dasharray");
    if (dash) ink.animate({ strokeDasharray: ["0 100", dash] }, { ...timing, delay });
    else ink.animate({ transform: ["scaleX(0)", "scaleX(1)"] }, { ...timing, delay: ink.matches(".budget-past") ? settle : delay });
    if (warning && !ink.matches(".budget-past")) {
      const colour = [dash ? css.getPropertyValue("--cobalt").trim() : css.color, css.getPropertyValue("--color-danger").trim()];
      ink.animate(dash ? { stroke: colour } : { fill: colour }, { ...timing, delay: settle, duration: milliseconds(css, "--dur-enter") });
    }
  }
}

// One observer so that a group that comes into view together fills from the top down. Start each new batch
// immediately, even if the person has skipped a long way down the list. Keep the track and its tick marks still.
let observer: IntersectionObserver | undefined;
function grow(items: Element[]) {
  if (!items.length || typeof IntersectionObserver !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!observer) {
    // CSS follows changes to reduced motion automatically. A running or
    // staggered Web Animation needs cancelling to uncover its final value.
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", ({ matches }) => {
      if (matches) for (const animation of document.getAnimations()) {
        if (animation.id === "meter-growth") animation.cancel();
      }
    });
    // The phone's fixed tabs can cover a whole row. Wait until the bar clears them.
    const bottom = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0;
    observer = new IntersectionObserver((entries, watch) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      visible.forEach(({ target }, i) => {
        watch.unobserve(target);
        reveal(target, i);
      });
    }, { rootMargin: `0px 0px ${-bottom}px` });
  }
  for (const item of items) {
    if (item.getAttribute("data-grow") === "done") continue;
    item.setAttribute("data-grow", "waiting");
    observer.observe(item);
  }
  return () => {
    for (const item of items) {
      observer?.unobserve(item);
      if (item.getAttribute("data-grow") === "waiting") item.removeAttribute("data-grow");
    }
  };
}

function useMeter<T extends Element>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    if (ref.current) return grow([ref.current]);
  }, []);
  return ref;
}

/** Spend owns the category bars. Include new rows when the home receives a changed ledger. */
export function useSpendBars(home: { current: Element | null }) {
  useLayoutEffect(() => {
    if (home.current) return grow([...home.current.querySelectorAll(".spend-bar")]);
  });
}

/** A day as the person's language writes it, with its year only when it is not this year's. */
export function dayText(day: Day, today: Day): string {
  const [y, m, d] = [Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10))];
  const year = day.slice(0, 4) !== today.slice(0, 4);
  if (getLang() === "zh") return `${year ? `${y} 年 ` : ""}${m} 月 ${d} 日`;
  return new Intl.DateTimeFormat("en-CA", { ...(year ? { year: "numeric" } : {}), month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** A budget at a glance (the home's rows): what is left, or how far over. How the days stand, its bar's mark says. */
export function budgetBrief(p: Progress): string {
  return p.state === "over" ? t("budgetsOver", { amount: amountText(-p.left, p.currency) }) : t("budgetsWithin", { left: amountText(p.left, p.currency) });
}

/** What a budget's line under its bar says: what is left, or how far over, in the person's own numbers. */
export function budgetWords(p: Progress): string {
  const amount = (n: number): string => amountText(n, p.currency);
  return p.state === "over" ? t("budgetsOver", { amount: amount(-p.left) })
    : p.state === "ahead" ? t("budgetsAhead", { left: amount(p.left), extra: amount(p.spent - p.expected) })
    : t("budgetsWithin", { left: amount(p.left) });
}

/**
 * A budget's bar: spent so far, and a mark where the days gone would put it. Over budget, the bar runs to what was
 * spent: the budget's own length in the state's ink, what went past it lighter beyond a notch where the budget ended.
 */
export function BudgetMeter({ p }: { p: Progress }) {
  const scale = Math.max(p.amount, p.spent, 1);
  const budget = (p.amount / scale) * 100;
  const used = (Math.min(p.spent, p.amount) / scale) * 100;
  const marker = Math.min(100, (p.expected / scale) * 100);
  const past = p.spent > p.amount;
  return (
    <span class={`budget-meter ${categoryClass(p.category)}`} ref={useMeter<HTMLSpanElement>()} aria-hidden="true">
      <svg class="budget-bar" viewBox="0 0 100 8" preserveAspectRatio="none" focusable="false">
        <rect class="budget-used" x={0} y={0} width={used} height={8} />
        {past && <rect class="budget-past" x={budget} y={0} width={100 - budget} height={8} />}
      </svg>
      <svg class="budget-mark" viewBox="0 0 100 16" preserveAspectRatio="none" focusable="false">
        {past && <line class="budget-edge" x1={budget} x2={budget} y1={4} y2={12} />}
        <line class="budget-expected" x1={marker} x2={marker} y1={1} y2={15} />
      </svg>
    </span>
  );
}

/** What a goal's line under its bar says: how far is left, by its day or not, in the person's own numbers. */
export function goalWords(p: GoalProgress, today: Day): string {
  const amount = (n: number): string => amountText(n, p.currency);
  switch (p.state) {
    case "none": return t("goalsNoBalance");
    case "reached": return t("goalsReached");
    case "open": return t("goalsLeft", { left: amount(p.left) });
    case "past": return t("goalsPast", { day: dayText(p.by, today), left: amount(p.left) });
    case "plan": return t("goalsPlan", { day: dayText(p.by, today), left: amount(p.left), perMonth: amount(p.perMonth) });
  }
}

/** A goal's bar, for the home's list: how much is saved, with a quiet notch at each quarter of the way. */
export function GoalMeter({ p }: { p: GoalProgress }) {
  return (
    <span class="budget-meter goal-meter" ref={useMeter<HTMLSpanElement>()} aria-hidden="true">
      <svg class="budget-bar" viewBox="0 0 100 8" preserveAspectRatio="none" focusable="false">
        <rect class="goal-saved" x={0} y={0} width={goalShare(p)} height={8} />
        {[25, 50, 75].map((at) => <line key={at} class="goal-step" x1={at} x2={at} y1={0} y2={8} />)}
      </svg>
    </span>
  );
}

/**
 * The ring's radius in a box of 48: wide enough inside for its share in figures ("123%") at the type's least size,
 * however large the ring is drawn. The filled circle is measured as 100 long (`pathLength`), so a share is its own dash.
 */
const R = 19;

/**
 * A ring that fills as far as `share` (0 to 100) goes round, with the share in figures at its centre. `tone`: the colour
 * of what is filled (a budget's state, or a goal's). It fills from empty when it first comes into view, except with reduced
 * motion (styles.css).
 */
export function Ring({ share, tone, label }: { share: number; tone: string; label: string }) {
  const filled = Math.max(0, Math.min(100, share));
  return (
    <svg class={`ring ring-${tone}`} ref={useMeter<SVGSVGElement>()} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle class="ring-track" cx={24} cy={24} r={R} />
      {filled > 0 && <circle class="ring-fill" cx={24} cy={24} r={R} pathLength={100} stroke-dasharray={`${filled} ${100 - filled}`} stroke-dashoffset={25} />}
      <text class="ring-text" x={24} y={24} text-anchor="middle" dominant-baseline="central">
        {label}
      </text>
    </svg>
  );
}

/** C74: a small picture for an empty budgets or goals card, drawn with the meters' own bars and ring. */
export function EmptyArt({ kind }: { kind: "budgets" | "goals" }) {
  return kind === "budgets"
    ? <svg class="empty-art" viewBox="0 0 120 44" aria-hidden="true" focusable="false">
      {[[0, 74], [16, 46], [32, 92]].map(([y, w]) => <g key={y}>
        <rect class="empty-track" x={0} y={y! + 2} width={120} height={8} rx={4} />
        <rect class="empty-fill" x={0} y={y! + 2} width={w} height={8} rx={4} />
      </g>)}
    </svg>
    : <svg class="empty-art" viewBox="0 0 120 44" aria-hidden="true" focusable="false">
      <circle class="empty-ring" cx={22} cy={22} r={17} />
      <circle class="empty-ring is-done" cx={22} cy={22} r={17} pathLength={100} stroke-dasharray="64 36" transform="rotate(-90 22 22)" />
      <rect class="empty-track" x={52} y={12} width={68} height={7} rx={3.5} />
      <rect class="empty-track" x={52} y={26} width={44} height={7} rx={3.5} />
    </svg>;
}
