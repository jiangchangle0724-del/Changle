// What a budget or a savings goal has come to, drawn the same way wherever it is shown: the home, the budgets page, the
// goals page. Every figure is also said in words beside its picture, so the pictures themselves are hidden from screen
// readers.
import type { Progress } from "../../../src/app/budgets";
import type { GoalProgress } from "../../../src/app/goals";
import type { Day } from "../../../src/core/dates";
import { getLang, t } from "../i18n";
import { amountText } from "./common";
import { goalShare } from "./shares";

export { goalShare, percent } from "./shares";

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
    <span class="budget-meter" aria-hidden="true">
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
    <span class="budget-meter goal-meter" aria-hidden="true">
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
 * of what is filled (a budget's state, or a goal's). It fills from empty when it is first drawn, except with reduced
 * motion (styles.css).
 */
export function Ring({ share, tone, label }: { share: number; tone: string; label: string }) {
  const filled = Math.max(0, Math.min(100, share));
  return (
    <svg class={`ring ring-${tone}`} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle class="ring-track" cx={24} cy={24} r={R} />
      {filled > 0 && <circle class="ring-fill" cx={24} cy={24} r={R} pathLength={100} stroke-dasharray={`${filled} ${100 - filled}`} stroke-dashoffset={25} />}
      <text class="ring-text" x={24} y={24} text-anchor="middle" dominant-baseline="central">
        {label}
      </text>
    </svg>
  );
}
