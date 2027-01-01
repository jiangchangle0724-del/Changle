// A budget and a goal drawn and told in full, as their own pages and an answer have them. The home has only the small dials
// (meters.tsx, which these share their growing with).
import type { Progress } from "../../../src/app/budgets";
import type { GoalProgress } from "../../../src/app/goals";
import type { Day } from "../../../src/core/dates";
import { t } from "../i18n";
import { categoryClass } from "./category";
import { amountText } from "./common";
import { dayText, R, useMeter } from "./meters";

/** Where a budget stands, at its row's end: what is left, or how far over, in the person's own numbers. */
export function budgetWords(p: Progress): string {
  const amount = (n: number): string => amountText(n, p.currency);
  return p.state === "over" ? t("budgetsOver", { amount: amount(-p.left) }) : t("budgetsWithin", { left: amount(p.left) });
}

/**
 * What of it is spent, under its name, and the one thing more that is worth knowing: that the bills still to come go past
 * it, how far it is ahead of the days gone, or what bills are still to come.
 */
export function budgetSpent(p: Progress): string {
  const amount = (n: number): string => amountText(n, p.currency), past = p.coming - Math.max(0, p.left);
  const more = p.coming > 0 && p.left >= 0 && past > 0 ? t("budgetsWillPass", { amount: amount(p.coming), extra: amount(past) })
    : p.state === "ahead" ? t("budgetsAhead", { extra: amount(p.spent - p.expected) })
    : p.coming > 0 ? t("budgetsComing", { amount: amount(p.coming) }) : "";
  return t("budgetsSpent", { spent: amount(p.spent), amount: amount(p.amount) }) + (more && " · " + more);
}

/**
 * A budget's bar: spent so far, the bills still to come lighter after it, and a mark where the days gone would put it.
 * Past the budget, the bar runs to what was spent, or will be: the budget's own length in the state's ink, what went past
 * it lighter beyond a notch where the budget ended.
 */
export function BudgetMeter({ p }: { p: Progress }) {
  const scale = Math.max(p.amount, p.spent + p.coming, 1);
  const budget = (p.amount / scale) * 100;
  const used = (Math.min(p.spent, p.amount) / scale) * 100;
  const marker = Math.min(100, (p.expected / scale) * 100);
  const past = p.spent > p.amount, spent = (p.spent / scale) * 100;
  return (
    <span class={`budget-meter ${categoryClass(p.category)}`} ref={useMeter<HTMLSpanElement>()} aria-hidden="true">
      <svg class="budget-bar" viewBox="0 0 100 8" preserveAspectRatio="none" focusable="false">
        <rect class="budget-used" x={0} y={0} width={used} height={8} />
        {past && <rect class="budget-past" x={budget} y={0} width={spent - budget} height={8} />}
        {p.coming > 0 && <rect class="budget-coming" x={spent} y={0} width={(p.coming / scale) * 100} height={8} />}
      </svg>
      <svg class="budget-mark" viewBox="0 0 100 16" preserveAspectRatio="none" focusable="false">
        {p.spent + p.coming > p.amount && <line class="budget-edge" x1={budget} x2={budget} y1={4} y2={12} />}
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
      <text class={label.length > 3 ? "ring-text is-long" : "ring-text"} x={24} y={24} font-size={12} text-anchor="middle" dominant-baseline="central">
        {label}
      </text>
    </svg>
  );
}
