// The home as a picture, for the screens before there is anything to show (signed out, and an empty vault): the month's
// card as the home draws it (MonthCard.tsx), standing over the accounts' own cards. Its amount is dots and its months
// are nobody's, a year as it might go by category, so nothing on it is anyone's money. It is a picture only, hidden
// from screen readers; it arrives as the home does (styles.css, `.dash-arrive`): the cards fan out, the months grow.
import { t } from "../first-words";
import { categoryClass } from "./category";
import { bar } from "./charts";

/** The categories of a month, from the bottom of its bar up. */
const KINDS = ["housing", "groceries", "dining", "transport", "shopping"] as const;
const MONTHS: readonly (readonly number[])[] = [[34, 13, 9, 6, 4], [34, 16, 12, 5, 9], [34, 13, 8, 9, 3], [34, 18, 13, 6, 6], [34, 14, 10, 5, 12], [34, 17, 14, 8, 8]];
const WIDE = 300, HIGH = 88, GAP = 2, THICK = 24, SLOT = WIDE / MONTHS.length;

export function WalletArt() {
  return (
    <div class="door-art dash-arrive" aria-hidden="true">
      <span class="door-card door-card-3 acct-2" />
      <span class="door-card door-card-2 acct-1" />
      <span class="door-card door-card-1 acct-0" />
      <div class="wallet-front">
        <span class="wallet-light category-housing" />
        <p class="month-name">{t("brand")}</p>
        <p class="wallet-amount door-sum">$<i /><i /><i /><i /></p>
        <svg class="door-months" viewBox={`0 0 ${WIDE} ${HIGH + 8}`} focusable="false">
          <rect class="door-spot" x={WIDE - SLOT} y={0} width={SLOT} height={HIGH + 8} rx={10} />
          {MONTHS.map((parts, i) => {
            const x = SLOT * (i + 0.5) - THICK / 2;
            let y = HIGH;
            return <g key={i} class={i === MONTHS.length - 1 ? "months-bar is-at" : "months-bar"}>
              {parts.map((size, k) => {
                const from = y;
                y -= size;
                return k === parts.length - 1 ? <path key={k} class={categoryClass(KINDS[k]!)} d={bar(x, THICK, from, y)} />
                  : <rect key={k} class={categoryClass(KINDS[k]!)} x={x} y={y + GAP} width={THICK} height={size - GAP} />;
              })}
            </g>;
          })}
        </svg>
      </div>
    </div>
  );
}
