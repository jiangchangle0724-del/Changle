// 在线预约 on a shop's page (T80), first of all it offers: is it open, how many tables are free this
// minute (a mark each, lit while it's free), and the next few times someone could come, each a tap away
// from booking it. It keeps itself true: what's taken is read again while the page is looked at. And a
// booking still to come as a ticket one line high, for 我的 and home. The page to book on, and a
// booking's own, are ui/Book.tsx, which comes only when it's wanted.
// With every table taken, whoever is there takes a number (排队等位, T85): the way to it is on this card,
// with how many wait and about how long, and a number still waiting is on home and 我的 too (ui/Line.tsx
// has its pages).
import { useEffect, useRef, useState } from "preact/hooks";
import type { BookingCard, BookingNow } from "../../api";
import { BASE } from "../../base";
import { bookingClock, dayNow, dayOf, freeNow, openAt, soonest, spareNow, type BookingKind, type BookingPlan, type BookingUnit } from "../../engine/booking";
import { plainDollars } from "../../engine/money";
import { clockOf } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { getBook, keepBookings, leaveSeats, LINE_MOVED, lookBookings, lookSeats, myBookings, numbersNow, seatsHere } from "../api";
import { bookingAhead } from "../going";
import { getLang, said, t } from "../i18n";
import { aboutText, longText, useClock, whenIn, whenShort } from "./clock";
import { brandStyle, IconClock, IconNext } from "./common";
import { StubDay } from "./Ticket";

export { aboutText, dayIn, longText, spanText, useClock, whenIn, whenShort } from "./clock";

/** "3 张台", "1 table" */
export const unitCount = (unit: BookingUnit, n: number): string => t(unit === "desk" ? "unitDesk" : unit === "room" ? "unitRoom" : unit === "court" ? "unitCourt" : unit === "seat" ? "unitSeat" : "unitTable", { n });
/** Facts in a line, each kept whole when the line breaks: never "2 号" and then "台". */
export function Facts({ parts, class: more = "hint" }: { parts: readonly (string | false | null | undefined)[]; class?: string }) {
  const said = parts.filter((part): part is string => !!part);
  return (
    <span class={`facts ${more}`}>
      <span class="facts-in">
        {said.map((part, at) => (
          <span class="fact-part" key={at}>
            {at > 0 && <span class="fact-dot"> · </span>}
            {part}
          </span>
        ))}
      </span>
    </span>
  );
}

/** What it costs: "$18 / 小时", "$55 / 次"; where that goes by the time (分时段价格, T90), from the least to the most: "$12–$22 / 小时"; "" where the shop doesn't say. */
export function priceLine({ price, minutes, rates = [] }: Pick<BookingKind, "price" | "minutes" | "rates">): string {
  if (price === null) return "";
  const all = [price, ...rates.map((one) => one.price)];
  const [least, most] = [Math.min(...all), Math.max(...all)];
  return t(minutes === null ? "bookPerHour" : "bookPerTime", { m: least === most ? plainDollars(least) : `${plainDollars(least)}–${plainDollars(most)}` });
}

/** What can be booked and what it costs, for the shop's picture (flyers.ts). */
export const bookable = (plan: BookingPlan) => plan.kinds.map((kind) => ({ name: said(kind.name), price: priceLine(kind), photo: null }));

/** One kind's tables, a mark each: lit ones are free. */
function Spots({ free, count, label }: { free: number; count: number; label: string }) {
  return (
    <span class="spots" role="img" aria-label={label}>
      {Array.from({ length: Math.min(count, 16) }, (_, at) => (
        <span key={at} class={at < free ? "spot spot-free" : "spot"} />
      ))}
    </span>
  );
}

/** How often what's taken is read again while the page is in sight. */
const LOOK_AGAIN = 45_000;

export function BookCard({ slug, booking, now }: { slug: string; booking: BookingNow; now: number }) {
  const [seen, setSeen] = useState({ booking, now });
  useEffect(() => setSeen({ booking, now }), [booking, now]);
  useEffect(() => {
    const again = () => {
      if (!document.hidden) void getBook(slug).then(({ plan, held, line, now: at }) => setSeen({ booking: { plan, held, line }, now: at }), () => undefined);
    };
    const timer = setInterval(again, LOOK_AGAIN);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [slug]);
  const clock = useClock(seen.now);
  const { plan, held } = seen.booking;
  const open = openAt(plan, clock);
  const free = freeNow(plan, held, clock);
  const spare = spareNow(plan, held, clock);
  const next = soonest(plan, held, clock, 4);
  const book = `${BASE}/s/${slug}/book`;
  const live = plan.live && open.open;
  const waits = open.open ? (seen.booking.line ?? []).filter((one) => !one.free) : [];
  const every = waits.length === plan.kinds.length;
  return (
    <section class="shop-part book-card" aria-labelledby="book-title">
      <div class="book-head">
        <h2 class="shop-part-title" id="book-title">
          {t("bookTitle")}
        </h2>
        <span class="book-hours">
          <IconClock size={16} />
          {open.open ? (open.until - clock > 24 * 3_600_000 ? t("bookRound") : t("bookTill", { time: clockOf(open.until) })) : open.next !== null ? t("bookOpens", { when: whenIn(open.next, clock) }) : ""}
        </span>
      </div>
      <div class="panel book-panel">
        {live && (
          <p class="book-now" data-full={spare.free === 0 ? "" : undefined}>
            <span class="live-dot" aria-hidden="true" />
            <strong>{spare.free > 0 ? t("bookFreeNow", { what: unitCount(plan.unit, spare.free) }) : t("bookFullNow")}</strong>
          </p>
        )}
        <ul class="book-has">
          {plan.kinds.map((kind, at) => (
            <li key={kind.id}>
              <span class="book-has-what">
                <strong>{kind.name}</strong>
                {kind.price !== null && <span class="hint">{priceLine(kind)}</span>}
              </span>
              {plan.shared ? (
                kind.minutes !== null && <span class="hint">{longText(kind.minutes)}</span>
              ) : live && kind.count > 1 ? (
                <Spots free={free[at].free} count={kind.count} label={t("bookFreeOf", { name: kind.name, n: free[at].free, of: kind.count })} />
              ) : (
                <span class="hint">{unitCount(plan.unit, kind.count)}</span>
              )}
            </li>
          ))}
        </ul>
        {waits.length > 0 && <WaitHere slug={slug} plan={plan} waits={waits} />}
        {next.length > 0 && (
          <div class="book-next">
            <span class="field-label">{t("bookSoonest")}</span>
            <div class="book-next-times" data-scroll-row="book">
              {next.map((one) => (
                <a key={one.at} class="slot book-time" href={`${book}?at=${one.at}&kind=${one.kind}`}>
                  {/* (00:30 tonight is still tonight there) */}
                  {dayOf(plan, one.at) === dayNow(plan, clock) ? clockOf(one.at) : whenShort(one.at, clock)}
                </a>
              ))}
            </div>
          </div>
        )}
        <a class={plan.live && every ? "btn btn-quiet btn-block" : "btn btn-primary btn-block"} href={book}>
          {t("bookTimes")}
        </a>
      </div>
    </section>
  );
}

/** 排队等位: what there's a wait for, how many wait and about how long, and the way to a number. */
export function WaitHere({ slug, plan, waits }: { slug: string; plan: BookingNow["plan"]; waits: NonNullable<BookingNow["line"]> }) {
  const every = waits.length === plan.kinds.length;
  const names = waits.map((one) => plan.kinds.find((kind) => kind.id === one.kind)?.name ?? "").filter(Boolean);
  // (chairs every kind shares have one line, not one for each)
  const n = plan.shared ? waits[0].n : waits.reduce((sum, one) => sum + one.n, 0);
  const abouts = waits.map((one) => one.about).filter((one): one is number => !!one);
  return (
    <div class="wait-here">
      <span class="wait-what">
        <strong>{!plan.live ? t("lineWalkIn") : every ? t("lineAll") : t("lineSome", { names: names.map(said).join(getLang() === "en" ? ", " : "、") })}</strong>
        <Facts parts={[n > 0 ? t("lineWaiting", { n }) : t("lineNobody"), abouts.length > 0 && t("lineAbout", { time: aboutText(Math.min(...abouts)) })]} />
      </span>
      <a class={plan.live && every ? "btn btn-primary" : "btn btn-quiet"} href={`${BASE}/s/${slug}/line${waits.length === 1 ? `?kind=${waits[0].kind}` : ""}`}>
        {t("lineTake")}
      </a>
    </div>
  );
}

// ---------- on 我的 and in the cart (a number in a line on home too: it's minutes from its turn) ----------

/** 排队中 (T85): this phone's numbers still waiting, or called, as they last stood; ui/LineWatch.tsx keeps them so. */
export function MyNumbers() {
  const [mine, setMine] = useState(numbersNow);
  useEffect(() => {
    const again = () => setMine(numbersNow());
    addEventListener(LINE_MOVED, again);
    return () => removeEventListener(LINE_MOVED, again);
  }, []);
  if (!mine.length) return null;
  return (
    <section class="home-block" aria-labelledby="my-numbers">
      <h2 class="home-title" id="my-numbers">
        {t("meLine")}
      </h2>
      <ul class="mine-tickets">
        {mine.map((one) => (
          <li key={one.code}>
            <a class="ticket mine-ticket" style={brandStyle(one.shop.color)} href={`${BASE}/q/${one.code}`}>
              <span class="ticket-day">
                <strong>{one.no}</strong>
                <span>{t("lineYours")}</span>
              </span>
              <span class="mine-ticket-words">
                <span class="mine-ticket-top">
                  <strong class="mine-ticket-shop">{one.shop.name}</strong>
                </span>
                <span class="mine-ticket-what">{one.what}</span>
                <span class="mine-ticket-end">
                  <span class={one.status === "called" ? "chip chip-good" : "chip chip-new"}>{one.status === "called" ? t("lineTurn") : one.ahead ? t("lineAhead", { n: one.ahead }) : t("lineNext")}</span>
                </span>
              </span>
              <IconNext size={16} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 在等空位 (有位告诉我, T128): the times this phone waits for, each with how it stands, a tap from booking it; what's past or not offered any more isn't there. */
export function MySeats() {
  const [mine, setMine] = useState(() => seatsHere());
  const [free, setFree] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    const tokens = mine.map((one) => one.token);
    if (!tokens.length) return;
    lookSeats(tokens).then(
      ({ seats }) => {
        leaveSeats((one) => seats[tokens.indexOf(one.token)] === null);
        setMine(seatsHere());
        setFree(new Set(tokens.filter((_, at) => seats[at] === "free")));
      },
      () => undefined,
    );
  }, []);
  if (!mine.length) return null;
  return (
    <section class="home-block" aria-labelledby="my-seats">
      <h2 class="home-title" id="my-seats">
        {t("meSeats")}
      </h2>
      <ul class="mine-tickets">
        {mine.map((one) => (
          <li key={one.token}>
            <a class="ticket mine-ticket" style={brandStyle(one.color)} href={`${BASE}/s/${one.slug}/book?kind=${one.kind}&day=${one.day}&long=${one.minutes}${one.at === null ? "" : `&at=${one.at}`}`}>
              <StubDay day={one.day} now={Date.now()} />
              <span class="mine-ticket-words">
                <span class="mine-ticket-top">
                  <strong class="mine-ticket-shop">{one.shop}</strong>
                </span>
                <span class="mine-ticket-what">
                  {one.at === null ? t("seatAnyTime") : bookingClock(one.at, one.at + one.minutes * 60_000)} · {one.what}
                </span>
                <span class="mine-ticket-end">
                  <span class={free.has(one.token) ? "chip chip-good" : "chip chip-new"}>{t(free.has(one.token) ? "seatFreeNow" : "seatStillFull")}</span>
                </span>
              </span>
              <IconNext size={16} />
            </a>
            <button
              type="button"
              class="link-btn"
              onClick={() => {
                leaveSeats((had) => had.token === one.token);
                setMine(seatsHere());
              }}
            >
              {t("seatStop")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A booking still to come (or on now), as the smaller tickets of orders are: the day on its stub, the way to its own page. */
function BookingTicket({ card, now }: { card: BookingCard; now: number }) {
  return (
    <a class="ticket mine-ticket" style={brandStyle(card.shop.color)} href={`${BASE}/b/${card.code}`}>
      <StubDay day={vancouverDay(card.at)} now={now} />
      <span class="mine-ticket-words">
        <span class="mine-ticket-top">
          <strong class="mine-ticket-shop">{card.shop.name}</strong>
        </span>
        <span class="mine-ticket-what">
          {bookingClock(card.at, card.end)} · {card.what}
        </span>
        <span class="mine-ticket-end">
          <span class={card.status === "new" ? "chip chip-new" : "chip chip-good"}>{t(card.status === "new" ? "bkChipWait" : card.status === "here" ? "bkChipHere" : "bkChipOk")}</span>
          <span class="code">{card.code}</span>
        </span>
      </span>
      <IconNext size={16} />
    </a>
  );
}

/** This phone's bookings still to come, drawn from what it remembers and then as they stand; nothing where it has none. */
export function MyBookings() {
  const [cards, setCards] = useState(() => myBookings().map((one) => one.card));
  useEffect(() => {
    const held = myBookings();
    if (!held.some((one) => bookingAhead(one.card, Date.now()))) return;
    lookBookings(held.map(({ code, tail }) => ({ code, tail }))).then(
      ({ bookings }) => {
        keepBookings(bookings);
        setCards(myBookings().map((one) => one.card));
      },
      () => undefined,
    );
  }, []);
  const now = Date.now();
  const coming = cards.filter((card) => bookingAhead(card, now)).sort((a, b) => a.at - b.at);
  if (!coming.length) return null;
  return (
    <section class="home-block" aria-labelledby="my-bookings">
      <h2 class="home-title" id="my-bookings">
        {t("meBookings")}
      </h2>
      <ul class="mine-tickets">
        {coming.map((card) => (
          <li key={card.code}>
            <BookingTicket card={card} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}
