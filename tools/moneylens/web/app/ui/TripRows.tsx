// The trips of a month or of a year, each a way to its own page: in the month told (Review.tsx) and on the year's page (Report.tsx).
import { useContext, useId, useState } from "preact/hooks";
import type { Trip } from "../../../src/app/trips";
import type { Day } from "../../../src/core/dates";
import { t, type Key } from "../i18n";
import { DayTile } from "./Ahead";
import { amountText, WaysTo } from "./common";
import { Chevron } from "./glyphs";
import { spanText } from "./span";
import { placeOf } from "./tripname";

/** The most told at once; the rest are one row, which shows them. */
const MOST = 4;

/** `near`: a day of the month or the year it is about, which goes without saying. `leave`: it goes to one of them now. */
export function TripRows({ trips, heading, near, leave, class: name = "" }: { trips: readonly Trip[]; heading: Key; near: Day; leave?: () => void; class?: string }) {
  const id = useId(), to = useContext(WaysTo), [every, setEvery] = useState(false);
  if (!trips.length) return null;
  // (one more than there is room for is shown rather than counted)
  const shown = every || trips.length <= MOST + 1 ? trips : trips.slice(0, MOST);
  return <section class={`panel ${name}`} aria-labelledby={id}>
    <h2 class="sub" id={id}>{t(heading)}</h2>
    <ul class="ahead-list">
      {shown.map((x) => { const { main, english } = placeOf(x); return <li key={x.id}>
        <button type="button" class="ahead-row income-pick" onClick={() => { leave?.(); to({ trip: x.id }); }}>
          <DayTile day={x.from} today={near} />
          <span class="ahead-name">{main}{english && <> <span class="name-english" lang="en">{english}</span></>}<span class="list-sub">{spanText(x, near)}{x.days > 1 && ` · ${t("tripsDays", { n: x.days })}`}</span></span>
          <span class="ahead-amount">{amountText(x.sums[0]!.spent, x.sums[0]!.currency)}</span>
        </button>
      </li>; })}
      {shown.length < trips.length && <li><button type="button" class="ahead-row income-pick" onClick={() => setEvery(true)}>
        <span />
        <span class="ahead-name">{t("reportTripsRest", { n: trips.length - shown.length })}</span>
        <Chevron />
      </button></li>}
    </ul>
  </section>;
}
