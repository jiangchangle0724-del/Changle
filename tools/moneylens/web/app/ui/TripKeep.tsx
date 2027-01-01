// A trip to take along (Trips.tsx): a picture of the way there on the map, its flower under it, the place and the days.
// Made like a month's (Keep.tsx), on this device: without amounts unless the box is ticked, and never a merchant's name.
import { useMemo } from "preact/hooks";
import { mapOf, routeOf } from "../../../src/app/map";
import type { Trip } from "../../../src/app/trips";
import { meaningOf } from "../../../src/app/yearstory";
import { getLang, t } from "../i18n";
import { Keep, KeepSheet, meaningText, type Kept } from "./Keep";
import { spanText } from "./span";
import { petalsOf } from "./TripMap";
import { placeOf, tripName } from "./tripname";

/** The map's size, as on a phone; the picture draws it three times as large. */
const WIDE = 360, HIGH = 216;

/** When it was, with its year: a picture is looked at for longer than that year. */
export function whenText({ from, to, days }: Pick<Trip, "from" | "to" | "days">): string {
  const [year, until] = [from.slice(0, 4), to.slice(0, 4)], span = spanText({ from, to }, from);
  const said = getLang() === "zh" ? `${year} 年 ${span}` : year === until ? `${span}, ${year}` : `${spanText({ from, to: from }, from)}, ${year} – ${spanText({ from: to, to }, to)}, ${until}`;
  return days > 1 ? `${said} · ${t("tripsDays", { n: days })}` : said;
}

export function TripKeep({ stage, trip, back }: { stage: Kept["stage"]; trip: Trip; back: () => void }) {
  const sum = trip.sums[0]!, { main, english } = placeOf(trip), meaning = meaningText(meaningOf({ shares: sum.shares, income: 0, net: 0, known: false }));
  const card = useMemo((): Kept["trip"] => {
    const map = mapOf(trip.home, [routeOf(trip.home, trip.stops)], WIDE, HIGH, 0);
    return map ? { map, wide: WIDE, main: map.trips[0]!.at.find((p) => p.id === trip.places[0]!.id), petals: petalsOf(trip) } : undefined;
  }, [trip]);
  return <KeepSheet heading={t("keepTrip")} back={back}>
    <Keep stage={stage} whose={whenText(trip)} large={main} {...(english ? { beside: english } : {})} {...(card ? { trip: card } : {})} meaning={meaning} spending={sum.spent} net={0} currency={sum.currency}
      file={`moneylens-${trip.from}`} said={t("keepTripSaid", { place: tripName(trip), meaning })} />
  </KeepSheet>;
}
