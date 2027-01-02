// 在线预约 (T80; Steve, 2026-12-21: 朋友的台球厅，人来了没位置): the page someone books on
// (/tuan/s/<shop>/book), and a booking's own page (/tuan/b/<code>). Both come in a script of their own,
// with their words (i18n-book.ts), the first time they're wanted (main.tsx).
//
// Booking is one sheet of paper, like checkout (Offer.tsx): which kind, the day, how long, and every
// time it could start, each showing how many are left; then who comes, and the button, with the time
// over it. What's free is worked out here from the places taken, so a day, a length or a kind changed
// is answered at once; it's read again while the page is looked at, and the server has the last word.
// Booked, it's a ticket: the day on its stub, the hours, the place and how to get there, and the code
// to show at the desk. It can be moved or called off until it starts.
import "../i18n-book";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { BookingPage, BookPage } from "../../api";
import { BASE } from "../../base";
import { bookingDays, bookingPrice, BOOKINGS_PER_PHONE, dayNow, dayOf, lengthsOf, roomOf, startTimes, usualLength, type BookingPlan, type Held } from "../../engine/booking";
import { TAIL_RE, phoneDigits, phoneText, typedTail } from "../../engine/phone";
import { whereTo } from "../../engine/place";
import { vancouverDay } from "../../engine/time";
import { ApiFail, bookingTail, booted, failWord, getBook, getBooking, leaveSeats, newKey, savedMe, saveMe, seatsHere } from "../api";
import { bookingIcsUrl, changeBooking, placeBooking, rememberBooking, reviewBooking, sendBookingShot } from "../api-book";
import { came } from "../came";
import { useHalfway } from "../halfway";
import { clockSpan, clockText, getLang, type Key, t } from "../i18n";
import { paceText, waitText } from "./pace";
import { lookHref } from "../look";
import { go, replaceAddress } from "../nav";
import { longText, priceLine, unitCount, useClock, WaitHere, whenIn } from "./BookCard";
import { brandStyle, Ghosts, IconBack, IconCheck, IconPin, IconPlus, initial, LangSwitch, Lines, lost, money, Nothing, Reach, Rests, Sheet, Toast, TopBar, Translated, useLang, useTitle, useUnsaid, useWide } from "./common";
import { confetti } from "./confetti";
import { tick as felt } from "./haptic";
import { pushCan, PushToggle } from "./push";
import { ReviewForm } from "./ReviewForm";
import { FullTime, SeatButton } from "./SeatWait";
import { Door, QrCode, Stamp, StubDay, ThereAndThen, TicketHead } from "./Ticket";
import { billText, DayPrices, dayState, DayStrip, dayWord, LongStepper, PeopleStepper, Times } from "./Times";

const DAY_MINUTES = 24 * 60;

/** A step of the sheet: its number, or a tick once it's done (as checkout's). */
function Step({ id, done, children }: { id: string; done: boolean; children: string }) {
  return (
    <h2 class="panel-title step-title" id={id} data-done={done ? "" : undefined}>
      {done && <IconCheck size={14} />}
      {children}
    </h2>
  );
}

/** What's picked so far. `at` null: no time yet. */
interface Picked {
  kind: string;
  day: string;
  minutes: number;
  at: number | null;
  people: number;
}

/** What a link asked for: a time and a kind; from 有位告诉我 (T128) how long too, or any time of a day. */
interface Asked {
  at: number | null;
  kind: string | null;
  day?: string | null;
  minutes?: number | null;
}
/** Where to start: the time a link asked for, else the first kind on the first day with something free. */
function firstPick(plan: BookingPlan, held: readonly Held[], now: number, asked: Asked): Picked {
  const kind = plan.kinds.find((one) => one.id === asked.kind) ?? plan.kinds[0];
  const days = bookingDays(plan, now);
  const long = asked.minutes && lengthsOf(plan, kind).includes(asked.minutes) ? asked.minutes : null;
  const minutes = long ?? usualLength(plan, kind);
  const wanted = asked.at !== null && days.some((one) => one.day === dayOf(plan, asked.at!)) ? asked.at : null;
  if (long !== null) {
    const day = wanted !== null ? dayOf(plan, wanted) : days.find((one) => one.open && one.day === asked.day)?.day;
    if (day) return { kind: kind.id, day, minutes, at: wanted !== null && startTimes(plan, kind, day, minutes, held, now).some((time) => time.at === wanted && time.free > 0) ? wanted : null, people: 0 };
  }
  if (wanted !== null) {
    const day = dayOf(plan, wanted);
    // (as long as usual if that's free from then, else the longest that is)
    const fits = [minutes, ...lengthsOf(plan, kind).filter((one) => one < minutes).reverse()].find((long) => startTimes(plan, kind, day, long, held, now).some((time) => time.at === wanted && time.free > 0));
    return { kind: kind.id, day, minutes: fits ?? minutes, at: fits ? wanted : null, people: 0 };
  }
  const first = days.find((one) => one.open && startTimes(plan, kind, one.day, minutes, held, now).some((time) => time.free > 0));
  return { kind: kind.id, day: (first ?? days.find((one) => one.open) ?? days[0]).day, minutes, at: null, people: 0 };
}

const TROUBLES: Partial<Record<string, Key>> = { full: "bookErrFull", time: "bookErrTime", kind: "bookErrTime", off: "bookOff", limit: "limit", network: "netDown", busy: "bookErrTime", state: "bookErrTime" };

/** `change`: the booking being moved to another time (its code), or none. */
export function BookView({ slug, query }: { slug: string; query: URLSearchParams }) {
  useLang();
  const change = query.get("change");
  const tail = change ? bookingTail(change) : null;
  const [page, setPage] = useState<BookPage | null>(() => {
    // (opened by its address: what's free came inside the page)
    const sent = getBook.kept(slug) ? null : booted<BookPage>(`/shops/${slug}/booking`);
    return sent ? getBook.seed(sent, slug) : getBook.kept(slug);
  });
  const [was, setWas] = useState<BookingPage | null>(() => (change && tail ? getBooking.kept(change, tail) : null));
  const [trouble, setTrouble] = useState<Key | null>(null);
  useTitle(page ? `${t(change ? "bookMoveTitle" : "bookPageTitle")} · ${page.shop.name}` : t("bookPageTitle"));
  const load = () =>
    getBook(slug).then(setPage, (e) => {
      const why = e instanceof ApiFail ? e.code : "failed";
      if (why === "off" || why === "notfound") setPage(null);
      setTrouble(why === "off" || why === "notfound" ? "bookOff" : why === "network" ? "netDown" : "failed");
    });
  /** What's free, and the booking being moved: both again, where the network let either down. (One that isn't there any more: its own page says so.) */
  const begin = () =>
    Promise.all([
      load(),
      change && tail && getBooking(change, tail).then(setWas, (e) => {
        const why = e instanceof ApiFail ? e.code : "failed";
        if (why === "network" || why === "failed") setTrouble(why === "network" ? "netDown" : why);
        else go(`${BASE}/b/${change}`, { replace: true });
      }),
    ]);
  useEffect(() => {
    void begin();
    // (what's taken moves while someone makes up their mind)
    const again = () => void (document.hidden || load());
    const timer = setInterval(again, 40_000);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [slug]);
  if (!page || (change && tail && !was))
    return (
      <div class="page page-grouped page-room page-mid" data-waiting={trouble ? undefined : ""}>
        <TopBar />
        {trouble ? (
          <Nothing say={t(trouble)} onAgain={lost(trouble) && begin}>
            <a class="btn btn-quiet" href={`${BASE}/s/${slug}`}>
              {t("toShop")}
            </a>
          </Nothing>
        ) : (
          <Ghosts kind="list" />
        )}
      </div>
    );
  return <Sheetful key={was?.booking.code ?? "new"} page={page} was={was} tail={tail} asked={{ at: Number(query.get("at")) || null, kind: query.get("kind"), day: query.get("day"), minutes: Number(query.get("long")) || null }} onAgain={load} />;
}

function Sheetful({ page, was, tail, asked, onAgain }: { page: BookPage; was: BookingPage | null; tail: string | null; asked: Asked; onAgain: () => Promise<void> }) {
  const { plan, shop } = page;
  const now = useClock(page.now);
  // (its own time isn't in its own way: one table of its kind is free where it sits)
  const held = useMemo(() => {
    if (!was) return page.held;
    const mine = page.held.findIndex((one) => one.kind === was.booking.kind && one.at === was.booking.at && one.end === was.booking.end);
    return mine < 0 ? page.held : page.held.filter((_, at) => at !== mine);
  }, [page, was]);
  const [picked, setPicked] = useState<Picked>(() => ({ ...firstPick(plan, held, page.now, asked.at || !was ? asked : { at: was.booking.at, kind: was.booking.kind }), people: was?.booking.people ?? 0 }));
  const kind = plan.kinds.find((one) => one.id === picked.kind) ?? plan.kinds[0];
  const me = useMemo(savedMe, []);
  const [{ name, phone, note }, setTyped, sent] = useHalfway(`book.${was ? was.booking.code : shop.slug}`, { name: was?.booking.name ?? me.name, phone: me.phone, note: "" });
  const [noteOpen, setNoteOpen] = useState(!!note);
  const [whoOpen, setWhoOpen] = useState(() => !was && (!me.name.trim() || !phoneDigits(me.phone) || name !== me.name || phone !== me.phone));
  const [problems, setProblems] = useState<{ time?: string; name?: string; phone?: string; form?: string }>({});
  useUnsaid(() => setProblems({}));
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  // 有位告诉我 (T128): the full time looked at (one this phone was told of, and somebody was faster, straight away), and a word about it
  const [full, setFull] = useState<number | null>(() => (asked.minutes && asked.at !== null && picked.at === null ? asked.at : null));
  const [toast, setToast] = useState<string | null>(() => (full !== null && seatsHere().some((one) => one.slug === shop.slug && one.at === full) ? t("seatGone", { time: clockText(full) }) : null));
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  const wide = useWide();
  const form = useRef<HTMLFormElement>(null);

  const days = useMemo(() => bookingDays(plan, now), [plan, dayNow(plan, now)]);
  // (left open into the next day: what was picked was yesterday's)
  useEffect(() => {
    if (!days.some((one) => one.day === picked.day)) setPicked((had) => ({ ...firstPick(plan, held, now, { at: null, kind: had.kind, minutes: had.minutes }), people: had.people }));
  }, [days]);
  const lengths = lengthsOf(plan, kind);
  const times = useMemo(() => startTimes(plan, kind, picked.day, picked.minutes, held, now), [plan, kind, picked.day, picked.minutes, held, now]);
  const time = times.find((one) => one.at === picked.at && one.free > 0) ?? null;
  // a time picked, then a longer stay than is free from it: say how long it could be, and offer that
  const atMost = picked.at !== null && !time ? ([...lengths].reverse().find((minutes) => minutes < picked.minutes && startTimes(plan, kind, picked.day, minutes, held, now).some((one) => one.at === picked.at && one.free > 0)) ?? null) : null;
  const free = times.some((one) => one.free > 0);
  /** With nothing left that day: the first time after it. */
  const nearest = useMemo(() => {
    if (free) return null;
    for (const { day } of days.filter((one) => one.open && one.day > picked.day)) {
      const first = startTimes(plan, kind, day, picked.minutes, held, now).find((one) => one.free > 0);
      if (first) return { day, at: first.at };
    }
    return null;
  }, [free, picked.day, picked.minutes, kind, held]);
  const states = useMemo(() => new Map(days.map((one) => [one.day, dayState(plan, kind, one.day, picked.minutes, held, now)])), [days, kind, picked.minutes, held, now]);
  // (分时段价格, T90: what it comes to is known once there's a time)
  const priceOf = (at: number) => bookingPrice(kind, at, picked.minutes, plan);
  const price = time ? priceOf(time.at) : kind.rates ? null : priceOf(now);
  /** (有位告诉我) this day's times for this kind that this phone waits for. */
  const waited = seatsHere(now).filter((one) => one.slug === shop.slug && one.kind === kind.id && one.day === picked.day && one.at !== null).map((one) => one.at!);
  /** 排队等位 (T85): how the line for this kind stands, where there's one to join. */
  const waits = page.line?.find((one) => one.kind === kind.id && !one.free);

  // (the full time looked at is free now, or for a shorter stay: it's what they wanted)
  const lately = useRef(held);
  useEffect(() => {
    const freed = lately.current !== held;
    lately.current = held;
    if (full === null || !times.some((one) => one.at === full && one.free > 0)) return;
    setPicked((had) => ({ ...had, at: full }));
    setFull(null);
    if (freed) setToast(t("seatFreed", { time: clockText(full) }));
  }, [times, full]);

  const set = (next: Partial<Picked>) => {
    felt();
    if ("kind" in next || "day" in next || "at" in next) setFull(null);
    setPicked((had) => ({ ...had, ...next }));
    if (problems.time || problems.form) setProblems(({ time: _t, form: _f, ...rest }) => rest);
  };
  const turnBack = (found: typeof problems) => {
    if (found.name || found.phone) setWhoOpen(true);
    setProblems(found);
    setTries((n) => n + 1);
  };
  useEffect(() => {
    if (!tries) return;
    const field = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    field?.focus({ preventScroll: true });
    (field ?? form.current?.querySelector('[role="alert"]'))?.scrollIntoView({ block: "center" });
  }, [tries]);

  async function submit(event: Event) {
    event.preventDefault();
    if (busy) return;
    const digits = phoneDigits(phone);
    const found: typeof problems = {};
    if (!time) found.time = t("bookPick");
    if (!was && !name.trim()) found.name = t("needName");
    if (!was && !digits) found.phone = t("needPhone");
    if (Object.keys(found).length || !time) return turnBack(found);
    setBusy(true);
    setProblems({});
    const wanted = { kind: kind.id, at: time.at, minutes: picked.minutes, people: picked.people };
    if (!was) saveMe({ ...me, name: name.trim(), phone });
    try {
      const got = was && tail ? await changeBooking(was.booking.code, tail, { do: "move", ...wanted }) : await placeBooking(shop.slug, { key: newKey(), ...wanted, name: name.trim(), phone, note: note.trim() });
      sent();
      rememberBooking(got);
      // (they have their time: what they still waited for there that day is somebody else's to have)
      leaveSeats((one) => one.slug === shop.slug && one.day === picked.day);
      getBooking.seed(got, got.booking.code, got.booking.tail);
      go(`${BASE}/b/${got.booking.code}?${was ? "moved" : "new"}=1`, { replace: true });
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setBusy(false);
      if (why === "full" || why === "time" || why === "kind") {
        await onAgain();
        setPicked((had) => ({ ...had, at: null }));
        return turnBack({ time: t(TROUBLES[why]!) });
      }
      if (why === "name") return turnBack({ name: t("needName") });
      if (why === "phone") return turnBack({ phone: t("needPhone") });
      if (why === "people") return turnBack({ form: t("bookErrPeople", { unit: unitCount(plan.unit, 1).replace("1", "").trim() }) });
      turnBack({ form: why === "many" ? t("bookErrMany", { n: BOOKINGS_PER_PHONE }) : t(TROUBLES[why] ?? "failed") });
    }
  }

  const today = vancouverDay(now);
  const when = time ? `${dayWord(picked.day, vancouverDay(time.at), today)} ${clockSpan(time.at, time.end)}` : "";
  // (on a computer it's under what the booking comes to, beside the rest: T99)
  const foot = (
    <>
      {problems.form && (
        <p class="problem center" role="alert">
          {problems.form}
        </p>
      )}

      <div class="dock">
        {time && (
          <p class="dock-when">
            <strong>{when}</strong>
            <span>{kind.name}</span>
          </p>
        )}
        <button type="submit" class="btn btn-primary btn-block" disabled={busy} aria-busy={busy}>
          {busy ? t("placing") : !time ? t("bookPick") : was ? t("bookMoveSubmit") : price !== null ? t("bookSubmitPay", { m: money(price) }) : t("bookSubmit")}
        </button>
      </div>
    </>
  );
  return (
    <form class="page page-with-dock page-grouped page-room page-form" onSubmit={submit} noValidate ref={form}>
      <header class="bar">
        <a class="bar-back" href={was ? `${BASE}/b/${was.booking.code}` : `${BASE}/s/${shop.slug}`} data-back="">
          <IconBack />
          {t("back")}
        </a>
        <h1 class="bar-brand">{t(was ? "bookMoveTitle" : "bookPageTitle")}</h1>
        <LangSwitch />
      </header>

      <Rests away={shop.away} now={page.now} />
      <div class="checkout-ticket" style={brandStyle(shop.look.color)}>
        <div class="ticket-head">
          <TicketHead name={shop.name} logo={shop.look.logo} />
        </div>

        {plan.kinds.length > 1 && (
          <section class="checkout-part" aria-labelledby="book-kind">
            <Step id="book-kind" done>
              {t("bookKind")}
            </Step>
            <div class="book-kinds" role="group" aria-labelledby="book-kind">
              {plan.kinds.map((one) => (
                <button
                  type="button"
                  key={one.id}
                  class="book-kind"
                  aria-pressed={one.id === kind.id}
                  onClick={() => set({ kind: one.id, minutes: lengthsOf(plan, one).includes(picked.minutes) ? picked.minutes : usualLength(plan, one), people: one.seats && picked.people > one.seats ? one.seats : picked.people })}
                >
                  <span class="book-kind-what">
                    <strong>{one.name}</strong>
                    {(one.note || one.minutes !== null) && <span class="hint">{[one.minutes !== null ? longText(one.minutes) : "", one.note].filter(Boolean).join(" · ")}</span>}
                  </span>
                  <span class="book-kind-end">
                    {one.price !== null && <strong>{priceLine(one)}</strong>}
                    {!plan.shared && one.count > 1 && <span class="hint">{unitCount(plan.unit, one.count)}</span>}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section class="checkout-part" aria-labelledby="book-when">
          <Step id="book-when" done={time !== null}>
            {t("bookWhen")}
          </Step>
          <DayStrip days={days.map((one) => one.day)} day={picked.day} today={today} stateOf={(day) => states.get(day) ?? null} onPick={(day) => set({ day, at: null })} />
          <DayPrices plan={plan} kind={kind} day={picked.day} />
          <LongStepper plan={plan} kind={kind} minutes={picked.minutes} onPick={(minutes) => set({ minutes })} />
          {states.get(picked.day) === "shut" ? (
            <p class="hint">{t("bookDayShut")}</p>
          ) : !free ? (
            <div class="book-none" role="status">
              <p>{t(states.get(picked.day) === "over" ? "bookDayOver" : "bookDayNone")}</p>
              {nearest ? (
                <button type="button" class="btn btn-quiet" onClick={() => set({ day: nearest.day, at: nearest.at })}>
                  {t("bookNearest", { when: whenIn(nearest.at, now) })}
                </button>
              ) : (
                <p class="hint">{t("bookNever")}</p>
              )}
              {states.get(picked.day) === "full" && <SeatButton page={page} wanted={{ kind: kind.id, day: picked.day, at: null, minutes: picked.minutes }} say={setToast} onFree={() => void onAgain()} />}
            </div>
          ) : (
            <Times
              times={times}
              day={picked.day}
              count={roomOf(plan, kind).count}
              at={full === null ? picked.at : null}
              priceOf={kind.rates && priceOf}
              onPick={(at) => set({ at })}
              full={{
                at: full,
                waits: waited,
                onPick: (at) => (felt(), setPicked((had) => ({ ...had, at: null })), setFull(full === at ? null : at)),
                card: full !== null && <FullTime page={page} kind={kind} day={picked.day} at={full} minutes={picked.minutes} times={times} held={held} now={now} onPick={set} say={setToast} onFree={() => void onAgain()} />,
              }}
            />
          )}
          {/* (at the door, or on the way: they needn't pick a time at all) */}
          {!was && waits && picked.day === dayNow(plan, now) && <WaitHere slug={shop.slug} plan={plan} waits={[waits]} />}
          {atMost !== null && picked.at !== null && (
            <div class="book-atmost" role="status">
              <p>{t("bookAtMost", { time: clockText(picked.at), long: longText(atMost) })}</p>
              <button type="button" class="btn btn-quiet btn-sm" onClick={() => set({ minutes: atMost })}>
                {t("bookUseThat", { long: longText(atMost) })}
              </button>
            </div>
          )}
          {problems.time && (
            <p class="problem" role="alert">
              {problems.time}
            </p>
          )}
        </section>

        <section class="checkout-part" aria-labelledby="book-who">
          <Step id="book-who" done={!!was || (!!name.trim() && !!phoneDigits(phone))}>
            {t("bookWho")}
          </Step>
          {shop.demo && !was && (
            <p class="demo-note" role="note">
              {t("demoCheckout")}{" "}
              {whoOpen && (
                <button
                  type="button"
                  class="link-btn"
                  onClick={() => {
                    setTyped({ name: t("demoName"), phone: `604555${String(100 + Math.floor(Math.random() * 100)).padStart(4, "0")}`, note });
                    setProblems({});
                  }}
                >
                  {t("demoFill")}
                </button>
              )}
            </p>
          )}
          <PeopleStepper kind={kind} people={picked.people} onPick={(people) => set({ people })} />
          {was ? (
            <p class="hint">
              {was.booking.name} · ···· {was.booking.tail}
            </p>
          ) : whoOpen ? (
            <>
              <label class="field">
                <span class="field-label">{t("name")}</span>
                <input type="text" name="name" maxLength={30} autocomplete="name" placeholder={t("namePlaceholder")} value={name} aria-invalid={problems.name ? "true" : undefined} onInput={(event) => (setTyped({ name: event.currentTarget.value, phone, note }), setProblems(({ name: _n, ...rest }) => rest))} />
                {problems.name && <span class="problem">{problems.name}</span>}
              </label>
              <label class="field">
                <span class="field-label">{t("phone")}</span>
                <input type="tel" name="phone" inputMode="tel" maxLength={24} autocomplete="tel" placeholder={t("phonePlaceholder")} value={phone} aria-invalid={problems.phone ? "true" : undefined} onInput={(event) => (setTyped({ name, phone: event.currentTarget.value, note }), setProblems(({ phone: _p, ...rest }) => rest))} />
                {problems.phone && <span class="problem">{problems.phone}</span>}
              </label>
            </>
          ) : (
            <div class="who-card">
              <span class="who-mark" aria-hidden="true">
                {initial(name)}
              </span>
              <span class="who-what">
                <strong>{name.trim()}</strong>
                <span class="hint">{phoneText(phoneDigits(phone) ?? "")}</span>
              </span>
              <button type="button" class="link-btn" aria-label={t("whoChangeLabel")} onClick={() => setWhoOpen(true)}>
                {t("whoChange")}
              </button>
            </div>
          )}
          {!was &&
            (noteOpen ? (
              <label class="field">
                <span class="field-label">{t("note")}</span>
                <textarea name="note" rows={2} maxLength={200} placeholder={t("notePlaceholder")} value={note} onInput={(event) => setTyped({ name, phone, note: event.currentTarget.value })} />
              </label>
            ) : (
              <button type="button" class="link-btn more-btn" onClick={() => setNoteOpen(true)}>
                <IconPlus size={16} />
                {t("addNote")}
              </button>
            ))}
        </section>

        <section class="checkout-part book-terms">
          {plan.address && (
            <p class="book-address">
              <IconPin size={18} />
              <span>{plan.address}</span>
            </p>
          )}
          {plan.exact && <p class="hint">{t(plan.ask ? "doorLater" : "doorAtOnce")}</p>}
          <p class="hint">{price !== null ? t("bookPay", { m: money(price) }) : t("bookPayThere")}</p>
          {kind.price !== null && kind.minutes === null && billText(plan) && <p class="hint">{t("bookBilled", { rule: billText(plan) })}</p>}
          {plan.hold > 0 && <p class="hint">{t("bookHold", { n: plan.hold })}</p>}
          {plan.ask && <p class="hint">{page.shop.pace ? `${t("bookAsks")} ${paceText(page.shop.pace)}` : t("bookAsks")}</p>}
          {plan.note && <Lines class="hint" text={plan.note} />}
          <Translated of={[page.shop.name, page.shop.away?.say, plan.address, plan.note, ...plan.kinds.flatMap((one) => [one.name, one.note])]} />
          {wide && foot}
        </section>
      </div>

      {!wide && foot}
      <Toast text={toast} />
    </form>
  );
}

// ---------- a booking's own page ----------

const LIVE_MS = 20_000;

/** How long there is still to go, as somebody would say it: "25 分钟", "2 小时 10 分", "9 小时", and from a day on by the calendar, "2 天". */
function untilText(now: number, at: number): string {
  const minutes = Math.ceil((at - now) / 60_000);
  if (minutes < 60) return t("longMinutes", { n: Math.max(1, minutes) });
  if (minutes >= DAY_MINUTES) return t("bkDays", { n: Math.max(1, Math.round((Date.parse(vancouverDay(at)) - Date.parse(vancouverDay(now))) / 86_400_000)) });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest && hours < 6 ? `${t("longHours", { n: hours })} ${t("longMinutes", { n: rest })}` : t("longHours", { n: hours });
}

export function BookingView({ code, fresh, moved, asked = false }: { code: string; fresh: boolean; moved: boolean; /** from 评价提醒 */ asked?: boolean }) {
  useLang();
  const [tail, setTail] = useState(bookingTail(code) ?? "");
  const [typed, setTyped] = useState("");
  const [page, setPage] = useState<BookingPage | null>(() => (tail ? getBooking.kept(code, tail) : null));
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  useTitle(t("bkTitle", { code }));

  async function open(withTail: string) {
    setBusy(true);
    setProblem(null);
    try {
      const got = await getBooking(code, withTail);
      setPage(got);
      setTail(withTail);
      rememberBooking(got);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "notfound" ? "bkTailWrong" : why === "locked" ? "tailLocked" : why === "limit" ? "limit" : why === "network" ? "netDown" : "failed"));
      if (why === "notfound") setTail("");
    }
    setBusy(false);
  }
  useLayoutEffect(() => {
    if (fresh || moved || asked) replaceAddress(location.pathname);
    if (tail) void open(tail);
    if (moved) setToast(t("bkMoved"));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  const mark = useRef<SVGSVGElement>(null);
  const cheered = useRef(false);
  useEffect(() => {
    if (!fresh || cheered.current || !mark.current) return;
    cheered.current = true;
    confetti(mark.current);
  });

  // live, until it's over: what the shop does with it is said, and shows
  const shown = useRef(page);
  shown.current = page;
  const status = page?.booking.status;
  const live = !!page && !!tail && (status === "new" || status === "confirmed" || status === "here");
  useEffect(() => {
    if (!live) return;
    const again = () => {
      if (document.hidden) return;
      getBooking(code, tail).then(
        (got) => {
          const before = shown.current?.booking.status;
          setPage(got);
          rememberBooking(got);
          if (before === "new" && got.booking.status === "confirmed") setToast(t("bkLiveOk"));
          if (before !== "cancelled" && got.booking.status === "cancelled" && got.booking.byShop) setToast(t("bkLiveGone"));
        },
        () => undefined,
      );
    };
    const timer = setInterval(again, LIVE_MS);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [live, tail]);
  const now = useClock(page?.now ?? Date.now(), 15_000);

  if (!page)
    return (
      <div class="page page-grouped page-room page-mid" data-waiting={tail && !problem ? "" : undefined}>
        <TopBar />
        {tail && !problem ? (
          <Ghosts kind="list" />
        ) : (
          <form
            class="panel"
            onSubmit={(event) => {
              event.preventDefault();
              if (TAIL_RE.test(typed)) void open(typed);
              else setProblem(t("bkTailWrong"));
            }}
          >
            <h1 class="panel-title">{t("bkTailTitle", { code })}</h1>
            <label class="field">
              <span class="field-label">{t("bkTailLabel")}</span>
              <input type="text" name="tail" inputMode="numeric" pattern="[0-9]*" maxLength={24} autocomplete="off" class="code-input" value={typed} aria-invalid={problem ? "true" : undefined} onInput={(event) => setTyped((event.currentTarget.value = typedTail(event.currentTarget.value)))} />
            </label>
            {problem && (
              <p class="problem" role="alert">
                {problem}
              </p>
            )}
            <button type="submit" class="btn btn-primary" disabled={busy || typed.length !== 4}>
              {t("open")}
            </button>
          </form>
        )}
      </div>
    );

  const { booking, shop, mayChange } = page;
  const gone = booking.status === "cancelled";
  const over = gone || booking.status === "done" || booking.status === "noshow";
  const coming = booking.status === "new" || booking.status === "confirmed";
  const title: Key = gone ? "bkStageGone" : booking.status === "new" ? "bkStageWait" : booking.status === "here" ? "bkStageHere" : booking.status === "done" ? "bkStageDone" : booking.status === "noshow" ? "bkStageMissed" : "bkStageOk";
  const line = gone ? (booking.byShop ? t("bkByShop") : "") : booking.status === "new" ? waitText(shop, booking.createdAt, now, t("bkWaitLine")) : booking.status === "confirmed" ? (now < booking.at ? t("bkIn", { time: untilText(now, booking.at) }) : t("bkNow")) : "";
  const people = booking.people > 1 ? t("bookPeopleN", { n: booking.people }) : booking.people === 1 ? t("bookPeopleOne") : "";
  const again = `${BASE}/s/${shop.slug}/book?kind=${booking.kind}`;
  return (
    <>
      {shop.demo && (
        <div class="demo-banner" role="note">
          <p>{t("bkDemo")}</p>
          <a class="demo-link" href={lookHref(shop.slug, `/s/${shop.slug}/bookings?day=${vancouverDay(booking.at)}`)}>
            {t("bkDemoLook")}
          </a>
        </div>
      )}
      <div class="page page-grouped page-room page-mid">
        <TopBar />
        <section class="hero receipt-head">
          {fresh && !over && (
            <p class="placed">
              <svg class="placed-tick" ref={mark} viewBox="0 0 48 48" aria-hidden="true">
                <circle class="placed-ring" cx="24" cy="24" r="22" />
                <path class="placed-mark" d="M14 24.5l7 7 13-14" pathLength={1} />
              </svg>
              {t(booking.status === "new" ? "bkSent" : "bkPlaced")}
            </p>
          )}
          <div class="stage" data-state={gone || booking.status === "noshow" ? "gone" : over ? "done" : undefined} aria-live="polite">
            <h1 class="stage-title" key={title}>
              {t(title)}
            </h1>
            {line && <p class="stage-line">{line}</p>}
          </div>
        </section>

        <div class="ticket-out" data-new={fresh && !over && !navigator.webdriver ? "" : undefined}>
          <section class={over ? "ticket ticket-over" : "ticket"} style={brandStyle(shop.color)} aria-label={t("bkTicket", { code: booking.code })}>
            <div class="ticket-top">
              <a class="ticket-head" href={`${BASE}/s/${shop.slug}`}>
                <TicketHead name={shop.name} logo={shop.logo} />
              </a>
              <div class="ticket-when">
                <StubDay day={vancouverDay(booking.at)} now={now} />
                <div class="ticket-facts fact">
                  <strong class="ticket-time">{clockSpan(booking.at, booking.end)}</strong>
                  {/* (after midnight: the night it belongs to, so nobody comes a day late) */}
                  {booking.day !== vancouverDay(booking.at) && <span class="chip">{dayWord(booking.day, vancouverDay(booking.at), vancouverDay(now))}</span>}
                  <h2 class="ticket-place">{[booking.what, people].filter(Boolean).join(" · ")}</h2>
                  {page.address && <p class="ticket-address">{page.address}</p>}
                </div>
              </div>
              <Door door={page.door} place={whereTo(page.door, page.address) || page.address} soon="doorSoon" />
            </div>
            <div class="ticket-foot">
              {coming && (
                <>
                  <h2 class="ticket-show">{t("bkShow")}</h2>
                  <QrCode text={`${location.origin}${BASE}/my/s/${shop.slug}/bookings?see=${booking.code}`} label={t("bkCode")} />
                </>
              )}
              <strong class="code ticket-code">{booking.code}</strong>
              <p class="ticket-who">
                {booking.name} · ···· {booking.tail}
              </p>
              {booking.note && <Lines text={booking.note} class="ticket-who" />}
              {booking.status === "done" && <Stamp word={t("stampCame")} at={booking.at} />}
              {booking.status === "noshow" && <Stamp word={t("stampMissed")} at={booking.at} bad />}
              {gone && <Stamp word={t("statusCancelled")} bad />}
            </div>
          </section>
        </div>

        {/* (T100) it's over: how it was */}
        <ReviewForm
          of={code}
          mine={page.review ?? null}
          may={page.mayReview === true}
          ask="reviewAskVisit"
          asked={asked}
          send={async (review) => {
            const got = await reviewBooking(code, tail, review);
            setPage(got);
            rememberBooking(got);
          }}
          photo={(large, small, medium) => sendBookingShot(code, tail, large, small, medium)}
        />

        {/* (桌码, T91: they're there, and their table has a page of its own) */}
        {page.table && (
          <a class="btn btn-primary btn-block" href={`${BASE}/s/${shop.slug}/${page.table}`}>
            {t("bkTable")}
          </a>
        )}
        <ThereAndThen
          place={coming && !page.door ? whereTo(page.address) || page.address : ""}
          ics={coming ? bookingIcsUrl(shop.slug, booking, getLang()) : null}
          bell={live && !shop.demo && pushCan() !== "no" && <PushToggle where={{ kind: "booking", code: booking.code, tail }} label={t("pushMe")} say={setToast} />}
        />

        {!over && (
          <section class="panel">
            <h2 class="panel-title">{t("bkNotes")}</h2>
            <p>{booking.price !== null ? t("bookPay", { m: money(booking.price) }) : t("bookPayThere")}</p>
            {page.hold > 0 && <p class="hint">{t("bookHold", { n: page.hold })}</p>}
            {page.words && <Lines class="hint" text={page.words} />}
          </section>
        )}
        {(shop.contact || shop.look.wechat || shop.look.phone) && (
          <section class="panel">
            <Reach look={shop.look} contact={shop.contact} heading="h2" />
          </section>
        )}

        {mayChange && (
          <div class="row">
            <a class="btn btn-quiet grow" href={`${BASE}/s/${shop.slug}/book?change=${booking.code}`}>
              {t("bkMove")}
            </a>
            <button type="button" class="btn btn-quiet" onClick={() => setAsking(true)}>
              {t("bkCancel")}
            </button>
          </div>
        )}
        {over && (
          <a class="btn btn-primary btn-block" href={again}>
            {t("bkAgain")}
          </a>
        )}
        <a class="link-btn center" href={`${BASE}/s/${shop.slug}`}>
          {t("toShop")}
        </a>

        {asking && (
          <Sheet
            title={t("bkCancelAsk")}
            onClose={() => setAsking(false)}
            footer={
              <div class="row">
                <button type="button" class="btn btn-quiet grow" onClick={() => setAsking(false)}>
                  {t("bkCancelNo")}
                </button>
                <button
                  type="button"
                  class="btn btn-danger"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const got = await changeBooking(code, tail, { do: "cancel" });
                      setPage(got);
                      rememberBooking(got);
                      setToast(t("bkCancelled"));
                    } catch (e) {
                      setToast(t(failWord(e)));
                    }
                    setBusy(false);
                    setAsking(false);
                  }}
                >
                  {t("bkCancel")}
                </button>
              </div>
            }
          >
            <p>{t("bkCancelBody")}</p>
          </Sheet>
        )}
        <Toast text={toast} />
      </div>
    </>
  );
}

came("book", { BookView, BookingView });
