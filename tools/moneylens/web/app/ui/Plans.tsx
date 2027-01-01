// Budgets and goals at a glance: a ring for each, round its sign, with its name and where it stands in a word or two.
// The bars, the amounts and the days are a tap away, on their own pages.
import type { Progress } from "../../../src/app/budgets";
import type { Goal, GoalProgress } from "../../../src/app/goals";
import { t } from "../first-words";
import { amountText } from "./common";
import { signOf } from "./glyphs";
import { heldName } from "./MerchantName";
import { Dial, goalShare, percent } from "./meters";

/** Budgets shown before the rest are left to their page (the ones over come first: `progressOf`). */
const MOST = 6;
const TARGET = "M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 12h.01";

export function Plans({ budgets, goals, goalReady, categoryText, toBudgets, toGoals }: {
  budgets: Progress[]; goals: { goal: Goal; p: GoalProgress }[]; goalReady: boolean;
  categoryText: (id: string | null) => string; toBudgets: () => void; toGoals: () => void;
}) {
  const none = budgets.length === 0 && goals.length === 0;
  return <section class="panel dashboard-plans" aria-labelledby="dash-plans">
    <h2 class="sub" id="dash-plans">{t("plansTitle")}</h2>
    {none && <p class="hint">{t("budgetsEmptyWhy")}</p>}
    {!none && <ul class="plans">
      {budgets.slice(0, MOST).map((p) => <li key={p.category + p.currency}><button type="button" class={`plan budget-${p.state}`} onClick={toBudgets}>
        <Dial share={p.spent / p.amount * 100} tone={p.state} category={p.category} sign={signOf(p.category)} />
        <span class="plan-name">{categoryText(p.category)}</span>
        {/* (the bills still to come go past what is left: said before they do) */}
        <span class="plan-words">{t(p.state === "over" ? "planOver" : p.coming > p.left ? "planPasses" : "planLeft", { amount: amountText(p.coming > p.left && p.left >= 0 ? p.coming - p.left : Math.abs(p.left), p.currency) })}</span>
        <span class="sr-only">{t("budgetsSpent", { spent: amountText(p.spent, p.currency), amount: amountText(p.amount, p.currency) })}</span>
      </button></li>)}
      {goals.map(({ goal, p }) => <li key={goal.id}><button type="button" class={`plan goal-${p.state}`} onClick={toGoals}>
        <Dial share={goalShare(p)} tone="goal" sign={TARGET} />
        <span class="plan-name">{heldName(goal.name)}</span>
        <span class="plan-words">{p.state === "none" ? t("chartMissing") : p.state === "reached" ? t("goalsReached") : percent(p.saved, p.target)}</span>
        {p.state !== "none" && <span class="sr-only">{t("goalsSaved", { saved: amountText(p.saved, p.currency), target: amountText(p.target, p.currency) })}</span>}
      </button></li>)}
    </ul>}
    {(budgets.length === 0 || (goals.length === 0 && goalReady)) && <div class="row">
      {budgets.length === 0 && <button type="button" class="btn btn-quiet btn-small" onClick={toBudgets}>{t("budgetsSet")}</button>}
      {goals.length === 0 && goalReady && <button type="button" class="btn btn-quiet btn-small" onClick={toGoals}>{t("goalsSet")}</button>}
    </div>}
  </section>;
}
