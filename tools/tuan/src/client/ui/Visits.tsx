// 我的: the times this phone's owner was somewhere and what they had made, once each is over (T100): those nobody has
// said how it was first, with the way to; the rest, the newest first, each the way back to its own page. Kept on the
// phone with the ones to come (BookCard.tsx, CustomCard.tsx), and asked about again while one may still be reviewed.
import { useEffect, useState } from "preact/hooks";
import { BASE } from "../../base";
import { vancouverTime } from "../../engine/time";
import { keepBookings, keepCustoms, lookBookings, lookCustoms, myBookings, myCustoms, photoUrl } from "../api";
import { dayText, t, type Key } from "../i18n";
import { nowish } from "../now";
import { brandStyle, IconNext, initial } from "./common";

/** How long after it one is still asked about, and still listed; and how many show. */
const SAY_WITHIN = 30 * 86_400_000;
const LISTED = 180 * 86_400_000;
const SHOWN = 4;

interface Visit {
  code: string;
  href: string;
  what: string;
  /** when it began, and when it was to end (a day, for something made) */
  from: number;
  at: number;
  made: boolean;
  /** over, as it was last known; may be reviewed (undefined: not known yet) */
  over: boolean;
  say: boolean | undefined;
  shop: { name: string; color: Parameters<typeof brandStyle>[0]; logo: string | null };
}
const OFF: readonly string[] = ["cancelled", "noshow", "declined"];
const booked = (): Visit[] => myBookings().filter(({ card }) => !OFF.includes(card.status)).map(({ code, card }) => ({ code, href: `/b/${code}`, what: card.what, from: card.at, at: card.end, made: false, over: card.status === "done", say: card.mayReview, shop: card.shop }));
const made = (): Visit[] => myCustoms().filter(({ card }) => !OFF.includes(card.status)).map(({ code, card }) => ({ code, href: `/c/${code}`, what: card.what, from: vancouverTime(card.day, 0), at: vancouverTime(card.day, 12), made: true, over: card.status === "done", say: card.mayReview, shop: card.shop }));
/** Its time has come (they may have left early), and whether somebody has said how it was isn't known, or nobody had. */
const toAsk = (one: Visit, now: number): boolean => one.from < now && one.at > now - SAY_WITHIN && one.say !== false;

export function Visits() {
  const [visits, setVisits] = useState(() => [...booked(), ...made()]);
  useEffect(() => {
    const now = nowish();
    const again = () => setVisits([...booked(), ...made()]);
    const ask = <Held extends { code: string; tail: string }>(held: Held[], some: Visit[]) => held.filter((one) => some.some((each) => each.code === one.code && toAsk(each, now))).map(({ code, tail }) => ({ code, tail }));
    const [bookings, customs] = [ask(myBookings(), booked()), ask(myCustoms(), made())];
    if (bookings.length) lookBookings(bookings).then((got) => (keepBookings(got.bookings), again()), () => undefined);
    if (customs.length) lookCustoms(customs).then((got) => (keepCustoms(got.customs), again()), () => undefined);
  }, []);
  const now = nowish();
  const past = visits.filter((one) => one.over && one.at > now - LISTED).sort((a, b) => Number(b.say === true) - Number(a.say === true) || b.at - a.at);
  if (!past.length) return null;
  const title: Key = past.every((one) => one.made) ? "meMade" : past.some((one) => one.made) ? "meVisitsMade" : "meVisits";
  return (
    <section class="home-block" aria-labelledby="me-visits">
      <h2 class="home-title" id="me-visits">
        {t(title)}
      </h2>
      <ul class="me-past">
        {past.slice(0, SHOWN).map((one) => (
          <li key={one.code} style={brandStyle(one.shop.color)}>
            <a class="me-order" href={BASE + one.href}>
              <span class="store-logo me-order-logo" aria-hidden="true">
                {one.shop.logo ? <img src={photoUrl(one.shop.logo, true)} alt="" decoding="async" /> : initial(one.shop.name)}
              </span>
              <span class="me-order-words">
                <strong>{one.shop.name}</strong>
                <span class="hint">
                  {one.what} · {dayText(one.at)}
                </span>
              </span>
              {!one.say && <IconNext size={16} />}
            </a>
            {one.say && (
              <a class="btn btn-primary btn-sm" href={`${BASE}${one.href}?review=1`}>
                {t("meReviewIt")}
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
