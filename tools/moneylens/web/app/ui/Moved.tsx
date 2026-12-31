// Money moved between a person's own accounts, which is neither income nor spending: said once under a month's or a year's.
import { t } from "../i18n";
import { amountText } from "./common";

/** Where only one side of it is here (a card's statement knows nothing of the account that paid it off), only that side is said. */
export function Moved({ out, into, currency }: { out: number; into: number; currency: string }) {
  if (out === 0 && into === 0) return null;
  return <p class="hint">{t(out === 0 ? "overviewMovedIn" : into === 0 ? "overviewMovedOut" : "overviewMoved", { out: amountText(out, currency), in: amountText(into, currency) })}</p>;
}
