// 预约和开台 (T80; /tuan/my/s/<shop>/bookings): the shop's side of 在线预约, for whoever stands at the
// desk with a phone in one hand. Three ways to look at a day:
//   现在    every table as a tile: free, in use (its time running and what that comes to), or someone
//           due at it. A free one tapped is opened; one in use tapped is closed, with the bill.
//   时间表  every table's day across, a line where the clock is; an empty stretch tapped books it
//   名单    who's coming, by time
// Over them, whoever needs something now: a booking to confirm, someone due, someone late.
// Walk-ins go on the same board, so what the shop's page says is free is free.
//
// Everything's worked out here from the day's bookings (src/engine/booking.ts); the server has the last
// word. On an example shop the board is played with: nothing is sent, and what's done stays on this phone.
import "../i18n-book";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { BoardPage } from "../../api";
import { BASE } from "../../base";
import { billOf, bookingClock, bookingDays, bookingPrice, dayNow, freePlaces, heldBy, hoursOn, labelOf, markOf, momentOf, moveBooking as moveRule, openAt, priceAt, readOwnBooking, roomOf, spareNow, standing, startTimes, stretchOf, usualLength, withExtras, type Booking, type BookingKind, type BookingMove, type BookingPlan, type Extra, type Held, type Past } from "../../engine/booking";
import type { CustomerNote } from "../../engine/customers";
import { due, floorNow, spotsOf, stateOf, type Spot, type SpotState } from "../../engine/floor";
import { can } from "../../engine/helpers";
import { moveWaiter, noWait, readWaiter, turnsNow, waitingFor, type LineMove, type Waiter } from "../../engine/line";
import type { Color } from "../../engine/look";
import { plainDollars } from "../../engine/money";
import { phoneKey, phoneText } from "../../engine/phone";
import { clockOf } from "../../engine/slots";
import { moveWant, spotRef, stayAt, type MenuItem, type TableWant, type WantMove } from "../../engine/table";
import { vancouverDay } from "../../engine/time";
import { ApiFail, newKey } from "../api";
import { addBooking, addToLine, boardPath, findOnBoard, getBoard, moveBooking, moveInLine, seeToWant } from "../api-book";
import { cents, centsText } from "../cents";
import { said, slotDayWords, t, type Key } from "../i18n";
import { lookingAt } from "../look";
import { replaceAddress } from "../nav";
import { LinePart, NextUp, WaiterCard, WaiterForm } from "./BoardLine";
import { minutesPast, pastText, Person, placeOf, running, whoOf } from "./BoardParts";
import { Extras, extrasText, WantList, wantText } from "./BoardWants";
import { dayIn, Facts, longText, spanText, unitCount, useClock, whenIn, whenShort } from "./BookCard";
import { brandStyle, IconBell, IconDown, IconNext, IconPlus, Lines, money, Phrases, Sheet, Skeleton, Toast, useLang, useTitle } from "./common";
import { NameTags, NoteForm, SaveNote } from "./CustomerNote";
import { Columns, FloorBar, useWide } from "./Desk";
import { ding, DingRow } from "./ding";
import { tick as felt } from "./haptic";
import { BackLink, onReturn, TroublePanel, useMerchant } from "./My";
import { useSoundReady } from "./sound";
import { StubDay, TicketHead } from "./Ticket";
import { dayState, DayStrip, LongStepper, PeopleStepper, Times } from "./Times";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** How often the board is read again while it's in sight. */
const LOOK_AGAIN = 15_000;
/** 到了 is offered from this long before a booking's time. */
const EARLY = 2 * HOUR;

/** "中式八球 3 号台" */
const whereOf = (one: Booking, plan: BookingPlan): string => `${said(one.what)} ${placeOf(plan, one.kind, one.place)}`;

const heldIn = (bookings: readonly Booking[], now: number, but = ""): Held[] => bookings.filter((one) => one.code !== but).map((one) => heldBy(one, now)).filter((one): one is Held => one !== null);

/** 示例店: what's been done on its board, on this phone, until the page is loaded again. */
const played = new Map<string, Map<string, Booking>>();
const playedLine = new Map<string, Map<string, Waiter>>();
const playedWants = new Map<string, Map<string, TableWant>>();
let playedOnes = 0;

type Opened = { what: "spot"; kind: string | null; place: number } | { what: "booking"; code: string } | { what: "swap"; code: string; here: boolean } | { what: "add"; kind?: string; place?: number; at?: number } | { what: "retime" | "note"; code: string } | { what: "waiter" | "seat"; code: string } | { what: "join" };
type Say = { text: string; label?: string; run?: () => void } | null;
type View = "now" | "time" | "list";

export function Board({ slug, query }: { slug: string; query: URLSearchParams }) {
  useLang();
  useTitle(t("bdTitle"));
  useSoundReady();
  const [day, setDay] = useState(query.get("day") ?? "");
  const { page: read, setPage, trouble, load } = useMerchant(boardPath(slug, day), () => getBoard(slug, day));
  // (another day's board, or a new reading of this one, takes the place of the last one only once it's here)
  const last = useRef<BoardPage | null>(null);
  last.current = trouble ? null : (read ?? last.current);
  const page = last.current;
  const wanted = day || (read?.plan ? dayNow(read.plan, read.now) : "");
  const stale = !read || (read.plan !== null && read.day !== wanted);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [say, setSay] = useState<Say>(null);
  const open = (next: Opened | null) => {
    if (next) setSay(null);
    setOpened(next);
  };

  // a customer's code scanned at the desk (…?see=<code>): their booking, open
  useEffect(() => {
    const code = query.get("see");
    if (query.has("day") || code) replaceAddress(location.pathname);
    if (!code) return;
    void findOnBoard(slug, code).then(
      (found) => {
        const one = found.bookings.find((each) => each.code === code.toUpperCase());
        if (!one) return setSay({ text: t("bdNotFound") });
        setDay(found.day === dayNow(found.plan!, found.now) ? "" : found.day);
        setOpened({ what: "booking", code: one.code });
      },
      (e) => setSay({ text: t(e instanceof ApiFail && e.code === "network" ? "netDown" : "bdNotFound") }),
    );
  }, []);
  useEffect(() => onReturn(() => void load()), [load]);
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && void load(), LOOK_AGAIN);
    return () => clearInterval(timer);
  }, [load]);
  useEffect(() => {
    if (!say) return;
    const timer = setTimeout(() => setSay(null), say.run ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [say]);

  // a booking just made on the site: rung, said, and a tap away
  const newest = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!read || read.demo) return;
    const code = read.newest?.code ?? null;
    const was = newest.current;
    newest.current = code;
    if (was === undefined || !read.newest || code === was) return;
    const { day: theirs, at, name } = read.newest;
    ding(1);
    setSay({
      text: t("bdNewOne", { name: name || t("bdSomeone"), when: whenIn(at, read.now) }),
      label: t("bdSee"),
      run: () => {
        setDay(theirs === dayNow(read.plan!, read.now) ? "" : theirs);
        setOpened({ what: "booking", code: code! });
        setSay(null);
      },
    });
  }, [read]);

  // someone who took a number on their own phone: rung and said too (排队等位, T85)
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!read || read.demo) return;
    const was = known.current;
    known.current = new Set([...(was ?? []), ...read.line.map((one) => one.code)]);
    const came = was ? read.line.filter((one) => one.status === "waiting" && !was.has(one.code)) : [];
    if (!came.length) return;
    const last = came[came.length - 1];
    ding(came.length);
    setSay({ text: t("blNew", { n: last.no, name: last.name || t("bdSomeone") }), label: t("bdSee"), run: () => (setDay(""), setOpened({ what: "waiter", code: last.code }), setSay(null)) });
  }, [read]);

  // something a table asks for by its code: rung and said the same way (桌码, T91)
  const heard = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!read?.plan || read.demo) return;
    const was = heard.current;
    heard.current = new Set([...(was ?? []), ...read.wants.map((one) => one.id)]);
    const came = was ? read.wants.filter((one) => !was.has(one.id)) : [];
    if (!came.length) return;
    const last = came[came.length - 1];
    ding(came.length);
    setSay({ text: t("bwNew", { place: placeOf(read.plan, last.kind, last.place), what: wantText(last) }) });
  }, [read]);

  return (
    <div class="page page-grouped page-with-dock board" data-waiting={page || trouble ? undefined : ""}>
      <header class="bar">
        <BackLink or={`${BASE}/my`} />
        {page?.plan && can(page.rights, "page") && (
          <a class="link-btn" href={`${BASE}/my/s/${slug}/booking`}>
            {t("bdSettings")}
          </a>
        )}
      </header>
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page ? (
        <Skeleton />
      ) : !page.plan ? (
        <div class="empty">
          <h1 class="panel-title">{t("bdNone")}</h1>
          <p>{t("bdNoneLead")}</p>
          {can(page.rights, "page") && (
            <a class="btn btn-primary" href={`${BASE}/my/s/${slug}/booking`}>
              {t("bdSetUp")}
            </a>
          )}
        </div>
      ) : (
        <Floor slug={slug} page={page} plan={page.plan} stale={stale} wanted={wanted} opened={opened} onOpen={open} onDay={setDay} onPage={setPage} onLoad={load} say={setSay} known={known} />
      )}
      <Toast text={say?.text ?? null} action={say?.label} onAction={say?.run} />
    </div>
  );
}

function Floor({ slug, page, plan, stale, wanted, opened, onOpen, onDay, onPage, onLoad, say, known }: { slug: string; page: BoardPage; plan: BookingPlan; stale: boolean; /** the day asked for: its board may still be on its way */ wanted: string; opened: Opened | null; onOpen: (next: Opened | null) => void; onDay: (day: string) => void; onPage: (next: (had: BoardPage | null) => BoardPage | null) => void; onLoad: () => unknown; say: (what: Say) => void; known: { current: Set<string> | null } }) {
  const now = useClock(page.now, 10_000);
  const today = dayNow(plan, now);
  const isToday = page.day === today;
  const [view, setView] = useState<View>(isToday ? "now" : "list");
  // (asked to look at another day, by a new booking's word or an address: its list)
  useEffect(() => {
    if (!isToday) setView((had) => (had === "now" ? "list" : had));
  }, [page.day]);
  const [busy, setBusy] = useState(false);
  const [turn, setTurn] = useState(0);

  const bookings = useMemo(() => {
    const mine = page.demo ? played.get(slug) : undefined;
    if (!mine?.size) return page.bookings;
    return [...page.bookings.filter((one) => !mine.has(one.code)), ...mine.values()].sort((a, b) => a.at - b.at || a.place - b.place);
  }, [page, turn]);
  const put = (one: Booking) => {
    if (page.demo) {
      played.set(slug, new Map(played.get(slug)).set(one.code, one));
      setTurn((n) => n + 1);
      return;
    }
    onPage((had) => had && { ...had, bookings: [...had.bookings.filter((other) => other.code !== one.code), one].sort((a, b) => a.at - b.at || a.place - b.place) });
  };
  const line = useMemo(() => {
    const mine = page.demo ? playedLine.get(slug) : undefined;
    return mine?.size ? [...page.line.filter((one) => !mine.has(one.code)), ...mine.values()] : page.line;
  }, [page, turn]);
  const putWaiter = (one: Waiter) => {
    known.current?.add(one.code);
    if (page.demo) {
      playedLine.set(slug, new Map(playedLine.get(slug)).set(one.code, one));
      setTurn((n) => n + 1);
      return;
    }
    onPage((had) => had && { ...had, line: [...had.line.filter((other) => other.code !== one.code), one] });
  };
  const wants = useMemo(() => {
    const mine = page.demo ? playedWants.get(slug) : undefined;
    return (mine?.size ? page.wants.map((one) => mine.get(one.id) ?? one) : page.wants).filter((one) => one.status === "new");
  }, [page, turn]);
  const wrong = (why: string) => {
    say({ text: t(why === "full" ? "bdErrFull" : why === "network" ? "netDown" : why === "time" ? "bookErrTime" : why === "state" || why === "busy" ? "bdErrStale" : why === "phone" ? "needPhone" : why === "name" ? "needName" : why === "many" ? "blErrMany" : why === "people" ? "blErrPeople" : "failed") });
    if (why !== "network") void onLoad();
  };

  async function act(one: Booking, move: BookingMove): Promise<Booking | null> {
    felt();
    if (page.demo) {
      const kind = plan.kinds.find((each) => each.id === one.kind);
      const change = moveRule(one, move, kind ? roomOf(plan, kind) : { kind: one.kind, count: one.place }, heldIn(bookings, now, one.code), now, plan);
      if (typeof change === "string") return wrong(change), null;
      const next = { ...one, ...change };
      put(next);
      dropWants(one, move);
      return next;
    }
    setBusy(true);
    try {
      const { booking } = await moveBooking(one.code, move);
      put(booking);
      dropWants(one, move);
      return booking;
    } catch (e) {
      wrong(e instanceof ApiFail ? e.code : "failed");
      return null;
    } finally {
      setBusy(false);
    }
  }
  async function add(input: Parameters<typeof addBooking>[1]): Promise<Booking | null> {
    felt();
    if (page.demo) {
      const read = readOwnBooking(input, plan, heldIn(bookings, now), now);
      if (typeof read === "string") return wrong(read), null;
      const { kind, at, end, people, name, phone, note, walkin, loose } = read;
      const made: Booking = {
        code: `T${++playedOnes}`, shopId: "", kind: kind.id, what: kind.name, price: kind.price, rates: kind.rates, whole: kind.minutes !== null, place: read.places[0], at, end, loose, people, name, phone, note,
        status: walkin ? "here" : "confirmed", source: walkin ? "walkin" : "shop", hereAt: walkin ? now : null, doneAt: null, byShop: false, rev: 0, createdAt: now, updatedAt: now,
      };
      put(made);
      return made;
    }
    setBusy(true);
    try {
      const { booking } = await addBooking(slug, input);
      put(booking);
      return booking;
    } catch (e) {
      wrong(e instanceof ApiFail ? e.code : "failed");
      return null;
    } finally {
      setBusy(false);
    }
  }
  /** 叫号, 过号, put back; or said to be at a table where the shop doesn't keep its walk-ins here. */
  async function lineAct(one: Waiter, move: LineMove): Promise<Waiter | null> {
    felt();
    if (page.demo) {
      const change = moveWaiter(one, move, "shop", now);
      if (change === "state") return wrong(change), null;
      const next = { ...one, ...change, updatedAt: now };
      putWaiter(next);
      return next;
    }
    setBusy(true);
    try {
      const { waiter } = await moveInLine(one.code, move);
      putWaiter(waiter);
      return waiter;
    } catch (e) {
      wrong(e instanceof ApiFail ? e.code : "failed");
      return null;
    } finally {
      setBusy(false);
    }
  }
  async function join(input: Omit<Parameters<typeof addToLine>[1], "key">): Promise<Waiter | null> {
    felt();
    if (page.demo) {
      const read = readWaiter(input, plan, [], line, now, true);
      if (typeof read === "string") return wrong(read), null;
      const { kind, day, people, name, phone } = read;
      const made: Waiter = { code: `W${++playedOnes}`, shopId: "", day, no: Math.max(0, ...line.map((one) => one.no)) + 1, kind: kind.id, what: kind.name, people, name, phone, status: "waiting", calledAt: null, rev: 0, createdAt: now, updatedAt: now };
      putWaiter(made);
      return made;
    }
    setBusy(true);
    try {
      const { waiter } = await addToLine(slug, { key: newKey(), ...input });
      putWaiter(waiter);
      return waiter;
    } catch (e) {
      wrong(e instanceof ApiFail ? e.code : "failed");
      return null;
    } finally {
      setBusy(false);
    }
  }
  /** 送到了, 去过了, 没有了, or taken back: what's brought goes on the bill of whoever is there (the booking it went to, or null). */
  async function wantAct(one: TableWant, move: WantMove): Promise<{ want: TableWant; booking: Booking | null } | null> {
    felt();
    if (page.demo) {
      const status = moveWant(one, move);
      if (status === "state") return wrong(status), null;
      const want = { ...one, status };
      playedWants.set(slug, new Map(playedWants.get(slug)).set(one.id, want));
      setTurn((n) => n + 1);
      const by = one.what !== "order" ? 0 : status === "done" ? 1 : one.status === "done" ? -1 : 0;
      const stay = by ? stayAt(one, bookings) : null;
      const booking = stay && { ...stay, extras: withExtras(stay.extras, one.lines, by as 1 | -1) };
      if (booking) put(booking);
      return { want, booking };
    }
    setBusy(true);
    try {
      const { want, booking } = await seeToWant(one.id, move);
      onPage((had) => had && { ...had, wants: [...had.wants.filter((other) => other.id !== want.id), want].sort((a, b) => a.createdAt - b.createdAt) });
      if (booking) put(booking);
      return { want, booking };
    } catch (e) {
      wrong(e instanceof ApiFail ? e.code : "failed");
      return null;
    } finally {
      setBusy(false);
    }
  }
  const seeTo = async (one: TableWant, move: WantMove) => {
    const got = await wantAct(one, move);
    if (!got) return;
    const place = placeOf(plan, one.kind, one.place);
    say({
      text: move === "no" ? t("bwNoneSaid", { place }) : one.what !== "order" ? t("bwWentSaid", { place }) : got.booking ? t("bwBroughtSaid", { what: extrasText(one.lines), place }) : t("bwBroughtOnly", { place }),
      label: t("bdUndo"),
      run: () => (say(null), void wantAct(got.want, "back").then((back) => back && say({ text: t("bdUndone") }))),
    });
  };
  /** A table's own sheet: whoever is there, or the free table. */
  const toTable = (one: TableWant) => {
    const stay = stayAt(one, bookings);
    onOpen(stay ? { what: "booking", code: stay.code } : { what: "spot", kind: one.kind, place: one.place });
  };
  const wantsAt = (one: { kind: string; place: number }) => wants.filter((each) => each.place === one.place && (each.kind === null || each.kind === one.kind));
  /** 结台: nobody there wants anything more; 加时: that's given. (The server does the same.) */
  const dropWants = (one: Booking, { do: move }: BookingMove) => {
    const gone = move === "done" ? wantsAt(one) : move === "until" ? wantsAt(one).filter((each) => each.what === "more") : [];
    if (!gone.length) return;
    if (!page.demo) return onPage((had) => had && { ...had, wants: had.wants.filter((each) => !gone.some((other) => other.id === each.id)) });
    playedWants.set(slug, new Map([...(playedWants.get(slug) ?? []), ...gone.map((each): [string, TableWant] => [each.id, { ...each, status: "done" }])]));
    setTurn((n) => n + 1);
  };

  /** Said, with a way to take it back. */
  const undoable = (text: string, one: Booking, back: BookingMove = { do: "back" }) =>
    say({
      text,
      label: t("bdUndo"),
      run: () => {
        say(null);
        void act(one, back).then((got) => got && say({ text: t("bdUndone") }));
      },
    });

  const groups = spotsOf(plan, bookings, now);
  const states = groups.map(({ spots }) => spots.map((spot) => stateOf(spot, plan, now)));
  const tally = floorNow(plan, bookings, now);
  const open = openAt(plan, now);
  const ready = turnsNow(plan, heldIn(bookings, now), line, now);
  const spare = spareNow(plan, heldIn(bookings, now), now);

  const stretch = stretchOf(plan, page.day);
  const mine = bookings.filter((one) => one.at >= stretch.from && one.at < stretch.until);
  // (open round the clock: one that began the day before runs on into this one, and its table's row says so)
  const opens = momentOf(page.day, hoursOn(plan, page.day)?.from ?? 24 * 60);
  const asks = bookings.filter((one) => one.status === "new" && one.end > now);
  const minding = isToday ? mine.filter((one) => one.status === "confirmed" && one.end > now && markOf(one, plan, now) !== null) : [];

  /** They came: theirs where it's free, else asked which of the free ones. */
  const came = async (one: Booking) => {
    const kind = plan.kinds.find((each) => each.id === one.kind);
    const room = kind ? roomOf(plan, kind) : { kind: one.kind, count: one.place };
    if (!freePlaces(room, now, now + MINUTE, heldIn(bookings, now, one.code)).includes(one.place)) return onOpen({ what: "swap", code: one.code, here: true });
    const got = await act(one, { do: "here" });
    if (!got) return;
    onOpen(null);
    undoable(t("bdCameSaid", { name: whoOf(one), place: placeOf(plan, got.kind, got.place) }), got);
  };
  const start = async (kind: BookingKind, place: number, minutes: number | null) => {
    const got = await add({ key: newKey(), kind: kind.id, place, walkin: true, minutes });
    if (!got) return;
    onOpen(null);
    undoable(t(plan.unit === "table" ? "bdOpenedTable" : "bdOpened", { place: placeOf(plan, got.kind, place) }), got, { do: "cancel" });
  };
  const drop = async (one: Booking, move: "noshow" | "cancel") => {
    const got = await act(one, { do: move });
    if (!got) return;
    onOpen(null);
    undoable(t(move === "noshow" ? "bdNoShowSaid" : "bdCancelSaid", { name: whoOf(one) }), got);
  };

  const back = (one: Waiter) => () => {
    say(null);
    void lineAct(one, "back").then((got) => got && say({ text: t("blBackSaid", { n: one.no }) }));
  };
  const lineMove = async (one: Waiter, move: LineMove) => {
    const got = await lineAct(one, move);
    if (!got) return;
    onOpen(null);
    if (move === "back") return say({ text: t("blBackSaid", { n: one.no }) });
    say({ text: t(move === "call" ? "blCalledSaid" : move === "gone" ? "blGoneSaid" : "blSatSaid", { n: one.no, name: one.name || t("bdSomeone") }), label: t("bdUndo"), run: back(got) });
  };
  /** 入座: which table; where the shop doesn't keep its walk-ins here, only that they're in. */
  const seat = (one: Waiter) => (plan.live ? onOpen({ what: "seat", code: one.code }) : void lineMove(one, "seat"));
  const seatAt = async (one: Waiter, place: number) => {
    const got = await add({ key: newKey(), kind: one.kind, place, walkin: true, minutes: null, line: one.code, ...(page.demo ? { name: one.name, phone: one.phone, people: one.people } : {}) });
    if (!got) return;
    const sat: Waiter = { ...one, status: "seated", calledAt: null };
    putWaiter(sat);
    onOpen(null);
    say({ text: t("blSeatedSaid", { n: one.no, place: placeOf(plan, got.kind, got.place) }), label: t("bdUndo"), run: () => (say(null), void act(got, { do: "cancel" }).then((gone) => gone && lineAct(sat, "back"))) });
  };

  /** What the sheet over the board holds: a free table, a booking (or the bill of one done), where to move one, or a new one to write down. */
  function sheetOf(what: Opened): { title: string; body: ComponentChildren; foot?: ComponentChildren } | null {
    if (what.what === "add") return { title: t("bdAdd"), body: <AddForm key="add" page={page} plan={plan} now={now} held={heldIn(bookings, now)} asked={what} busy={busy} stale={stale} wanted={wanted} onDay={onDay} onSave={async (input) => {
      const got = await add({ key: newKey(), ...input });
      if (!got) return;
      onOpen(null);
      say({ text: t("bdAdded", { name: got.name, when: whenIn(got.at, now) }) });
    }} /> };
    if (what.what === "spot") {
      const spot = groups.find((group) => (group.kind?.id ?? null) === what.kind)?.spots[what.place - 1];
      if (!spot || spot.here) return null;
      // (someone waiting for one like it: whoever's been called, else the first in line)
      const first = spot.kind && line.filter((one) => one.status === "called" && one.kind === spot.kind!.id).sort((a, b) => a.no - b.no).concat(waitingFor(plan, spot.kind.id, line))[0];
      // (whoever sits there asks for something before the clock is started)
      const asks = wants.filter((one) => one.kind === what.kind && one.place === spot.place);
      return { title: [spot.kind?.name, placeOf(plan, what.kind, spot.place)].filter(Boolean).join(" · "), body: <>{asks.length > 0 && <TableWants plan={plan} wants={asks} now={now} busy={busy} onWant={(want, move) => void seeTo(want, move)} />}{first && <NextUp one={first} act={t("blSeat")} busy={busy} onAct={() => void seatAt(first, spot.place)} />}<FreeSpot key={`${what.kind}/${what.place}`} spot={spot} plan={plan} now={now} busy={busy} onStart={start} onAdd={() => onOpen({ what: "add", kind: spot.kind?.id, place: spot.place })} /></> };
    }
    if (what.what === "join")
      return {
        title: t("blAdd"),
        body: <WaiterForm key="join" plan={plan} start={(plan.kinds.find((each) => !noWait(plan, each, heldIn(bookings, now), line, now)) ?? plan.kinds[0]).id} busy={busy} onSave={async (input) => {
          const got = await join(input);
          if (!got) return;
          onOpen(null);
          say({ text: t("blAdded", { n: got.no, name: got.name }) });
        }} />,
      };
    if (what.what === "waiter" || what.what === "seat") {
      const one = line.find((each) => each.code === what.code);
      if (!one || one.status === "seated") return null;
      const title = `${t("lineNo", { n: one.no })} · ${one.name || t("bdSomeone")}`;
      if (what.what === "waiter") return { title, body: <WaiterCard one={one} plan={plan} shop={page} now={now} busy={busy} onMove={(move) => void lineMove(one, move)} onSeat={() => seat(one)} /> };
      const theirs = plan.kinds.find((each) => each.id === one.kind);
      const room = theirs ? roomOf(plan, theirs) : { kind: one.kind, count: 0 };
      const free = freePlaces(room, now, now + MINUTE, heldIn(bookings, now));
      return {
        title: t("blSeatTitle", { n: one.no }),
        body: (
          <div class="stack">
            <p class="hint">{free.length ? t("blSeatHint", { what: one.what }) : t("bdNoneFree")}</p>
            <Places plan={plan} kind={one.kind} count={room.count} free={free} busy={busy} onPick={(place) => void seatAt(one, place)} />
          </div>
        ),
      };
    }
    const one = bookings.find((each) => each.code === what.code);
    if (!one) return null;
    const kind = plan.kinds.find((each) => each.id === one.kind) ?? null;
    const room = kind ? roomOf(plan, kind) : { kind: one.kind, count: one.place };
    const title = `${one.what} · ${placeOf(plan, one.kind, one.place)}`;
    if (what.what === "swap") {
      const from = what.here || one.status === "here" ? now : one.at;
      const until = what.here || one.status === "here" ? now + MINUTE : one.end;
      const free = freePlaces(room, from, until, heldIn(bookings, now, one.code)).filter((place) => place !== one.place);
      return {
        title: t("bdSwapTitle", { name: whoOf(one) }),
        body: (
          <div class="stack">
            {what.here && <p>{t("bdTaken", { place: placeOf(plan, one.kind, one.place) })}</p>}
            {free.length === 0 && <p class="hint">{t("bdNoneFree")}</p>}
            <Places
              plan={plan}
              kind={one.kind}
              count={room.count}
              free={free}
              on={one.place}
              busy={busy}
              onPick={async (place) => {
                const got = await act(one, what.here ? { do: "here", place } : { do: "place", place });
                if (!got) return;
                onOpen(null);
                say({ text: t(what.here ? "bdCameSaid" : "bdSwapped", { name: whoOf(one), place: placeOf(plan, got.kind, got.place) }) });
              }}
            />
          </div>
        ),
      };
    }
    if (what.what === "retime")
      return {
        title: t("bdRetimeTitle", { name: whoOf(one) }),
        body: kind && (
          <>
          {one.source === "online" && <p class="hint">{t("bdRetimeHint")}</p>}
          <AddForm key={`re-${one.code}`} page={page} plan={plan} now={now} held={heldIn(bookings, now, one.code)} asked={{ kind: kind.id, at: one.at, minutes: Math.round((one.end - one.at) / MINUTE) }} moving busy={busy} stale={stale} wanted={wanted} onDay={onDay} onSave={async ({ at, minutes }) => {
            const got = await act(one, { do: "time", at: at!, minutes: minutes! });
            if (!got) return;
            onOpen(null);
            say({ text: t("bdRetimed", { name: whoOf(one), when: whenIn(got.at, now) }) });
          }} />
          </>
        ),
      };
    // 顾客备注和标签 (T101): the shop's word about whoever this is, for the next time too
    if (what.what === "note")
      return {
        title: whoOf(one),
        body: (
          <NoteForm
            key={`note-${one.code}`}
            slug={slug}
            number={phoneKey(one.phone)}
            note={page.notes[phoneKey(one.phone)]}
            line={[phoneText(one.phone), pastText(page.past[one.code])].filter(Boolean).join(" · ")}
            visits
            onBusy={setBusy}
            onSaved={(note) => {
              onPage((had) => had && { ...had, notes: { ...had.notes, [phoneKey(one.phone)]: note } });
              onOpen({ what: "booking", code: one.code });
              say({ text: t("custSaved") });
            }}
          />
        ),
        foot: <SaveNote busy={busy} />,
      };
    const about = page.notes[phoneKey(one.phone)];
    const known = about && (about.note || about.tags.length) ? about : undefined;
    const onNote = can(page.rights, "customers") && !page.demo ? () => onOpen({ what: "note", code: one.code }) : undefined;
    if (one.status === "here") {
      const after = bookings.filter((each) => each.place === one.place && (room.kind === null || each.kind === one.kind) && due(each, now)).sort((a, b) => a.at - b.at)[0] ?? null;
      return {
        title,
        body: <InUse one={one} past={page.past[one.code]} about={known} onNote={onNote} plan={plan} now={now} after={after} busy={busy} wants={wantsAt(one)} menu={page.codes?.menu ?? []} seen={page.codes?.on ? `${BASE}/s/${slug}/${spotRef(page.codes.mark, { kind: plan.shared ? null : one.kind, place: one.place })}` : null} onWant={(want, move) => void seeTo(want, move)} onExtras={(extras) => void act(one, { do: "extras", extras })} onMore={(end) => void act(one, { do: "until", end })} onSwap={() => onOpen({ what: "swap", code: one.code, here: false })} onSwapNext={() => after && onOpen({ what: "swap", code: after.code, here: false })} onSlip={() => void act(one, { do: "cancel" }).then((got) => got && (onOpen(null), say({ text: t("bdUndone") })))} />,
        foot: (
          <button type="button" class="btn btn-primary btn-block" disabled={busy} onClick={() => void act(one, { do: "done" })}>
            {t(plan.unit === "table" ? "bdCloseTable" : "bdClose")}
          </button>
        ),
      };
    }
    // (a table just closed: whoever it could go to now)
    const turn = one.status === "done" ? waitingFor(plan, one.kind, line).find((each) => ready.has(each.code)) : undefined;
    if (one.status === "done")
      return {
        title,
        body: (
          <>
            <Bill
              key={one.code}
              one={one}
              plan={plan}
              now={now}
              busy={busy}
              menu={page.codes?.menu ?? []}
              onExtras={(extras) => void act(one, { do: "extras", extras })}
              onCharge={async (amount) => {
                const got = await act(one, { do: "charge", amount });
                if (got) say({ text: t("bdCharged", { m: money(amount) }) });
                return got !== null;
              }}
            />
            {turn && <NextUp one={turn} act={t("blCall")} busy={busy} onAct={() => void lineMove(turn, "call")} />}
          </>
        ),
        foot: (
          <div class="row">
            <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => void act(one, { do: "back" })}>
              {t("bdUndo")}
            </button>
            <button type="button" class="btn btn-primary grow" onClick={() => onOpen(null)}>
              {t("bdBillDone")}
            </button>
          </div>
        ),
      };
    return {
      title: whoOf(one),
      body: <Coming one={one} past={page.past[one.code]} about={known} onNote={onNote} plan={plan} color={page.look.color} now={now} busy={busy} onSwap={() => onOpen({ what: "swap", code: one.code, here: false })} onRetime={() => onOpen({ what: "retime", code: one.code })} onDrop={(how) => void drop(one, how)} onBack={() => void act(one, { do: "back" })} />,
      foot:
        one.status === "new" ? (
          <div class="row">
            <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => void drop(one, "cancel")}>
              {t("bdNo")}
            </button>
            <button type="button" class="btn btn-primary grow" disabled={busy} onClick={() => void act(one, { do: "confirm" })}>
              {t("bdYes")}
            </button>
          </div>
        ) : one.status === "confirmed" && one.at - now <= EARLY && one.end > now ? (
          <button type="button" class="btn btn-primary btn-block" disabled={busy} onClick={() => void came(one)}>
            {t(plan.unit === "table" ? "bdCameTable" : "bdCameIn")}
          </button>
        ) : undefined,
    };
  }

  // (排队等位: over the tables while someone waits, a quiet line under them while nobody does)
  const here = line.some((one) => one.status === "waiting" || one.status === "called");
  const linePart = plan.line && open.open && (
    <LinePart plan={plan} line={line} now={now} ready={ready} busy={busy} onMove={(one, move) => void lineMove(one, move)} onSeat={seat} onOpen={(one) => onOpen({ what: "waiter", code: one.code })} onAdd={() => onOpen({ what: "join" })} />
  );
  const sheet = opened && sheetOf(opened);
  // (what's open went away: another day's, or taken off the board)
  useEffect(() => {
    if (opened && !sheet && !stale) onOpen(null);
  }, [opened, sheet === null, stale]);

  // The parts of it, one under another on a phone. On a wide screen (a tablet or a computer on the desk) whoever
  // needs something, and whoever waits, stand beside the tables, and stay there as the tables scroll.
  const wide = useWide();
  const views = (
    <div class="seg" role="group" aria-label={t("bdViews")}>
      {VIEWS.map((one) => (
        <button
          key={one}
          type="button"
          class="seg-btn"
          aria-pressed={view === one}
          onClick={() => {
            setView(one);
            if (one === "now" && !isToday) onDay("");
          }}
        >
          {t(VIEW_WORDS[one])}
        </button>
      ))}
    </div>
  );
  const wantsPart = wants.length > 0 && (
    <section class="panel board-minding" aria-label={t("bwPart")}>
      <WantList plan={plan} wants={wants} now={now} busy={busy} onMove={(one, move) => void seeTo(one, move)} onTable={toTable} />
    </section>
  );
  const needs = (asks.length > 0 || minding.length > 0) && (
    <section class="panel board-minding" aria-label={t("bdMind")}>
      <ul>
        {[...asks, ...minding].map((one) => (
          <Minding key={one.code} one={one} past={page.past[one.code]} about={page.notes[phoneKey(one.phone)]} plan={plan} now={now} busy={busy} onOpen={() => onOpen({ what: "booking", code: one.code })} onCame={() => void came(one)} onDrop={(how) => void drop(one, how)} onYes={() => void act(one, { do: "confirm" }).then((got) => got && undoable(t("bdYesSaid", { name: whoOf(one) }), got, { do: "cancel" }))} />
        ))}
      </ul>
    </section>
  );
  // (nobody left to come today: the next day with somebody booked is a tap away, T106)
  const nextDay = view === "now" && !bookings.some((one) => due(one, now) && one.at < stretch.until) ? page.days.find((one) => one.day > today && one.n > 0) : undefined;
  const nextPart = nextDay && (
    <button type="button" class="how-chip board-next" onClick={() => (setView("list"), onDay(nextDay.day))}>
      <span>{t("bdNextDay", { when: dayIn(nextDay.day, today), n: nextDay.n })}</span>
      <IconNext size={16} />
    </button>
  );
  // (现在 is today's: another day is looked at as a list, or across its hours)
  const days = view !== "now" && <BoardDays days={page.days} day={wanted} today={today} onPick={(day) => onDay(day === today ? "" : day)} />;
  const shown = (
    <div class="board-view" data-stale={stale ? "" : undefined}>
      {view === "now" ? (
        groups.map(({ kind, spots }, at) => (
          <section class="board-room" key={kind?.id ?? "all"}>
            {kind && (
              <h2 class="board-kind">
                <strong>{kind.name}</strong>
                <span class="hint">{t("bdFreeOf", { n: states[at].filter((state) => state === "free").length, of: spots.length })}</span>
              </h2>
            )}
            <div class="board-tiles" data-unit={plan.unit}>
              {spots.map((spot, n) => (
                <Tile key={spot.place} spot={spot} state={states[at][n]} plan={plan} now={now} until={stretch.until} wants={wants.some((one) => one.place === spot.place && one.kind === (kind?.id ?? null))} onOpen={() => onOpen(spot.here ? { what: "booking", code: spot.here.code } : states[at][n] === "free" ? { what: "spot", kind: kind?.id ?? null, place: spot.place } : { what: "booking", code: spot.next!.code })} />
              ))}
            </div>
          </section>
        ))
      ) : view === "time" ? (
        <Timeline plan={plan} day={page.day} bookings={[...bookings.filter((one) => one.at < stretch.from && one.end > opens), ...mine]} now={now} groups={groups} onOpen={(code) => onOpen({ what: "booking", code })} onAdd={(kind, place, at) => onOpen({ what: "add", kind: kind ?? undefined, place, at })} />
      ) : (
        <DayList plan={plan} bookings={mine} notes={page.notes} now={now} money={can(page.rights, "numbers")} onOpen={(code) => onOpen({ what: "booking", code })} />
      )}
    </div>
  );
  const seatsPart = page.seats.length > 0 && <SeatsWaiting plan={plan} seats={page.seats} />;
  const bell = !page.demo && <DingRow books say={(text) => say({ text })} />;
  const adds = (
    <button type="button" class="btn btn-primary btn-block" onClick={() => onOpen({ what: "add" })}>
      <IconPlus size={18} />
      {t("bdAdd")}
    </button>
  );

  return (
    <>
      <section class="board-top" style={brandStyle(page.look.color)}>
        <h1 class="ticket-head">
          <TicketHead name={page.name} logo={page.look.logo} />
        </h1>
        <p class="board-free" data-full={open.open && spare.free === 0 ? "" : undefined} role="status">
          {open.open ? (spare.free > 0 ? t("bookFreeNow", { what: unitCount(plan.unit, spare.free) }) : t("bookFullNow")) : open.next !== null ? <Phrases text={t("bdClosedTill", { when: whenIn(open.next, now) })} /> : t("bdClosed")}
        </p>
        {/* (shut, with a table still running: nobody closed it) */}
        {(open.open || tally.busy > 0) && <FloorBar now={tally} />}
      </section>
      {page.demo && !lookingAt() && <p class="demo-note" role="note">{t("bdDemo")}</p>}
      {!plan.on && !page.demo && (
        <p class="demo-note" role="note">
          {t("bdOff")}{" "}
          {can(page.rights, "page") && (
            <a class="link-btn" href={`${BASE}/my/s/${slug}/booking`}>
              {t("bdTurnOn")}
            </a>
          )}
        </p>
      )}

      {wide ? (
        <Columns
          main={
            <>
              {views}
              {days}
              {seatsPart}
              {nextPart}
              {shown}
            </>
          }
          side={
            <>
              {adds}
              {wantsPart}
              {needs}
              {linePart}
              {bell}
            </>
          }
        />
      ) : (
        <>
          {views}
          {wantsPart}
          {needs}
          {days}
          {seatsPart}
          {nextPart}
          {view === "now" && here && linePart}
          {shown}
          {view === "now" && !here && linePart}
          {bell}
        </>
      )}

      {!wide && <div class="dock">{adds}</div>}
      {sheet && (
        <Sheet title={sheet.title} onClose={() => onOpen(null)} footer={sheet.foot}>
          {sheet.body}
        </Sheet>
      )}
    </>
  );
}

/** 有位告诉我 (T128): how many phones wait for a place that day, and when. Nobody's name, and nothing to do: they're told by themselves when one frees up. */
function SeatsWaiting({ plan, seats }: { plan: BookingPlan; seats: BoardPage["seats"] }) {
  const nameOf = (id: string) => (plan.kinds.length > 1 ? (plan.kinds.find((one) => one.id === id)?.name ?? "") : "");
  return (
    <p class="board-seats">
      <IconBell />
      <strong>{t("bdSeats", { n: seats.reduce((sum, one) => sum + one.n, 0) })}</strong>
      <Facts parts={seats.slice(0, SEATS_SAID).map((one) => [one.at === null ? t("bdSeatsAny") : clockOf(one.at), nameOf(one.kind), one.n > 1 && `×${one.n}`].filter(Boolean).join(" "))} />
    </p>
  );
}
const SEATS_SAID = 5;

/** Every place of a kind, the free ones to be picked. `on`: the one it's at already. */
function Places({ plan, kind, count, free, on, busy, onPick }: { plan: BookingPlan; kind: string; count: number; free: readonly number[]; on?: number; busy: boolean; onPick: (place: number) => void }) {
  return (
    <div class="board-places">
      {Array.from({ length: count }, (_, at) => at + 1).map((place) => (
        <button type="button" key={place} class="slot" aria-pressed={on === undefined ? undefined : place === on} disabled={busy || !free.includes(place)} onClick={() => onPick(place)}>
          {placeOf(plan, kind, place)}
        </button>
      ))}
    </div>
  );
}

const VIEWS: readonly View[] = ["now", "time", "list"];
const VIEW_WORDS: Record<View, Key> = { now: "bdViewNow", time: "bdViewTime", list: "bdViewList" };

/** The days in a row, each with how many are booked: a week back, today, and all that can be booked. */
function BoardDays({ days, day, today, onPick }: { days: BoardPage["days"]; day: string; today: string; onPick: (day: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const settled = useRef(false);
  useLayoutEffect(() => {
    const box = row.current;
    const picked = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!box || !picked) return;
    // (first drawn: the day at the row's start, the days gone by behind it)
    if (!settled.current || picked.offsetLeft < box.scrollLeft || picked.offsetLeft + picked.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = picked.offsetLeft - parseFloat(getComputedStyle(box).paddingLeft);
    settled.current = true;
  }, [day]);
  return (
    <div class="slot-days" role="group" aria-label={t("slotDays")} data-scroll-row="board-days" ref={row}>
      {days.map(({ day: one, n }) => {
        const { top, date } = slotDayWords(one, today);
        return (
          <button type="button" key={one} class="slot-day" aria-pressed={one === day} data-shut={one < today ? "" : undefined} onClick={() => onPick(one)}>
            <strong>{top}</strong>
            {n > 0 && <span class="hidden-words">{date}</span>}
            <span>{n > 0 ? t("bdBooked", { n }) : date}</span>
          </button>
        );
      })}
    </div>
  );
}

/** A table, seen from above: its number, and what it's doing. */
function Tile({ spot, state, plan, now, until, wants, onOpen }: { spot: Spot; state: SpotState; plan: BookingPlan; now: number; /** the day's end: who's next after it isn't said */ until: number; /** it asks for something (桌码) */ wants: boolean; onOpen: () => void }) {
  const { here, next } = spot;
  const bill = here && billOf(here, now, plan);
  const main = here ? running(now - (here.hereAt ?? here.at)) : state === "free" ? t("bdTileFree") : clockOf(next!.at);
  const more = here ? (state === "over" ? t("bdTileOver", { n: minutesPast(here.end, now) }) : bill!.amount !== null && !here.whole ? plainDollars(bill!.amount) : whoOf(here)) : state === "late" ? t("bdLate", { n: minutesPast(next!.at, now) }) : state === "soon" ? whoOf(next!) : next && next.at < until ? t("bdTileNext", { time: clockOf(next.at) }) : "";
  return (
    <button type="button" class="board-tile" data-state={state} onClick={onOpen}>
      <span class="tile-n" aria-hidden="true">
        {labelOf(plan, spot.kind?.id ?? null, spot.place)}
      </span>
      <span class="hidden-words">
        {placeOf(plan, spot.kind?.id ?? null, spot.place)} {here && t("bdInUse")} {wants && t("bwTile")}{" "}
      </span>
      {wants && (
        <span class="tile-want" aria-hidden="true">
          <IconBell />
        </span>
      )}
      <strong class="tile-main">{main}</strong>
      <span class="tile-more">{more}</span>
      {here && !here.loose && <span class="tile-bar" style={{ "--done": Math.min(1, Math.max(0, (now - here.at) / Math.max(1, here.end - here.at))) }} />}
    </button>
  );
}

/** Someone who needs something of the shop now: a booking to say yes to, someone due, or late. */
function Minding({ one, past, about, plan, now, busy, onOpen, onCame, onDrop, onYes }: { one: Booking; past: Past | undefined; about: CustomerNote | undefined; plan: BookingPlan; now: number; busy: boolean; onOpen: () => void; onCame: () => void; onDrop: (how: "noshow" | "cancel") => void; onYes: () => void }) {
  const mark = markOf(one, plan, now);
  const asks = one.status === "new";
  const late = mark === "late" || mark === "gone";
  return (
    <li>
      <button type="button" class="minding-what" onClick={onOpen}>
        <strong class="minding-time">{asks ? whenShort(one.at, now) : clockOf(one.at)}</strong>
        <span>
          <NameTags name={whoOf(one)} note={about} />
          <Facts class={late ? "problem" : "hint"} parts={[late ? t("bdLate", { n: minutesPast(one.at, now) }) : !asks && t("bdIn", { n: Math.max(1, Math.round((one.at - now) / MINUTE)) }), asks ? one.what : whereOf(one, plan), asks && one.people > 0 && t("bookPeopleN", { n: one.people }), !past?.missed && pastText(past)]} />
          {past && past.missed > 0 && <span class="problem">{pastText(past)}</span>}
        </span>
      </button>
      <div class="minding-acts">
        {/* (late, but still kept for them: only that they've come. 没来 is offered once it's past that, and in the sheet) */}
        {(asks || mark === "gone") && (
          <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => onDrop(asks ? "cancel" : "noshow")}>
            {t(asks ? "bdNo" : "bdNoShow")}
          </button>
        )}
        <button type="button" class="btn btn-primary btn-sm" disabled={busy} onClick={asks ? onYes : onCame}>
          {t(asks ? "bdYes" : "bdCame")}
        </button>
      </div>
    </li>
  );
}

const STATUS_WORDS: Record<Booking["status"], Key> = { new: "bkChipWait", confirmed: "bkChipOk", here: "bdInUse", done: "bdDone", noshow: "bdNoShow", cancelled: "statusCancelled" };
const statusChip = (one: Booking): string => (one.status === "new" ? "chip chip-new" : one.status === "confirmed" || one.status === "here" ? "chip chip-good" : one.status === "noshow" ? "chip chip-bad" : "chip");

/** A day's bookings by time; walk-ins and what's over folded under them, with what the day came to. */
function DayList({ plan, bookings, notes, now, money: sums, onOpen }: { plan: BookingPlan; bookings: readonly Booking[]; /** what the shop knows about them, by the number they booked with */ notes: BoardPage["notes"]; now: number; money: boolean; onOpen: (code: string) => void }) {
  const row = (one: Booking) => {
    const bill = one.status === "done" ? billOf(one, now, plan) : null;
    return (
      <li key={one.code}>
        <button type="button" class="board-row" onClick={() => onOpen(one.code)}>
          <strong class="minding-time">{clockOf(one.at)}</strong>
          <span>
            <NameTags name={whoOf(one)} note={notes[phoneKey(one.phone)]} />
            <Facts parts={[whereOf(one, plan), one.people > 0 && t("bookPeopleN", { n: one.people }), bill ? spanText(bill.minutes) : !one.loose && longText(Math.round((one.end - one.at) / MINUTE))]} />
          </span>
          {/* (booked and still to come is how most of them are: only the others say how they stand) */}
          {one.status !== "confirmed" && <span class={statusChip(one)}>{bill?.amount != null ? plainDollars(bill.amount) : t(STATUS_WORDS[one.status])}</span>}
          <IconNext size={16} />
        </button>
      </li>
    );
  };
  const coming = bookings.filter((one) => (one.status === "new" || one.status === "confirmed" || one.status === "here") && one.source !== "walkin");
  const rest = bookings.filter((one) => !coming.includes(one));
  const sat = bookings.filter((one) => one.status === "done" || one.status === "here").map((one) => billOf(one, now, plan));
  return (
    <section class="panel">
      {coming.length === 0 ? <p class="hint">{t("bdDayEmpty")}</p> : <ul class="board-list">{coming.map(row)}</ul>}
      {rest.length > 0 && (
        <details class="board-rest">
          <summary>
            {t("bdRest", { n: rest.length })}
            <IconDown />
          </summary>
          <ul class="board-list">{rest.map(row)}</ul>
        </details>
      )}
      {sums && sat.length > 0 && <p class="hint">{t("bdSum", { n: sat.length, h: Math.round(sat.reduce((sum, one) => sum + one.minutes, 0) / 6) / 10, m: plainDollars(sat.reduce((sum, one) => sum + (one.amount ?? 0), 0)) })}</p>}
    </section>
  );
}

// ---------- the day across ----------

/** Every table's day, left to right: a block for each booking, a line where the clock is, and an empty stretch to tap and book. */
function Timeline({ plan, day, bookings, now, groups, onOpen, onAdd }: { plan: BookingPlan; day: string; bookings: readonly Booking[]; now: number; groups: ReturnType<typeof spotsOf>; onOpen: (code: string) => void; onAdd: (kind: string | null, place: number, at: number) => void }) {
  const shown = bookings.filter((one) => standing(one) || one.status === "done");
  const hours = hoursOn(plan, day);
  const start = momentOf(day, 0);
  const opens = start + (hours?.from ?? 0) * MINUTE;
  /** Where its block begins: one from the day before, as this day does. */
  const began = (one: Booking) => (one.at < start ? opens : (one.hereAt ?? one.at));
  const ends = shown.map((one) => (one.status === "done" ? (one.doneAt ?? one.end) : one.status === "here" ? Math.max(one.end, now) : one.end));
  const first = Math.floor(Math.min(hours ? hours.from / 60 : 24, ...shown.filter((one) => one.at >= start).map((one) => (one.at - start) / HOUR)));
  const last = Math.ceil(Math.max(hours ? hours.to / 60 : 0, ...ends.map((end) => (end - start) / HOUR)));
  const box = useRef<HTMLDivElement>(null);
  const place = (at: number) => (at - start) / HOUR - first;
  const live = now >= start + first * HOUR && now <= start + last * HOUR;
  useLayoutEffect(() => {
    // (opened where the clock is, an hour of what went before in sight)
    const hour = box.current?.querySelector<HTMLElement>(".time-hour");
    if (box.current && hour) box.current.scrollLeft = live ? Math.max(0, (place(now) - 1) * hour.offsetWidth) : 0;
  }, [day]);
  if (last <= first) return <p class="hint">{t("bookDayShut")}</p>;
  return (
    <div class="timeline" ref={box} data-scroll-row="timeline" style={{ "--hours": last - first }}>
      <div class="time-head" aria-hidden="true">
        <span class="time-place" />
        {Array.from({ length: last - first }, (_, n) => (
          <span class="time-hour" key={n}>
            {String((first + n) % 24).padStart(2, "0")}
          </span>
        ))}
      </div>
      {groups.map(({ kind, spots }) => (
        <section key={kind?.id ?? "all"} class="time-room">
          {kind && <h2 class="time-kind">{kind.name}</h2>}
          {spots.map(({ place: n, room }) => (
            <div class="time-row" key={n}>
              <span class="time-place">{labelOf(plan, kind?.id ?? null, n)}</span>
              <div class="time-lane">
                <button
                  type="button"
                  class="time-empty"
                  aria-label={t("bdAddAt", { place: [kind && said(kind.name), placeOf(plan, kind?.id ?? null, n)].filter(Boolean).join(" ") })}
                  onClick={(event) => {
                    const lane = event.currentTarget.getBoundingClientRect();
                    // (tapped with a finger: the half hour under it; with a key: the next one from now)
                    const tapped = event.detail ? start + (first + ((event.clientX - lane.left) / lane.width) * (last - first)) * HOUR : Math.max(now, start + first * HOUR);
                    const step = plan.step * MINUTE;
                    onAdd(kind?.id ?? null, n, Math.max(start, Math[event.detail ? "floor" : "ceil"]((tapped - start) / step) * step + start));
                  }}
                />
                {shown
                  .filter((one) => one.place === n && (room.kind === null || one.kind === room.kind))
                  .map((one) => {
                    const end = ends[shown.indexOf(one)];
                    const from = began(one);
                    return (
                      <button type="button" key={one.code} class="time-block" data-state={one.status === "done" ? "done" : one.status === "here" ? "busy" : markOf(one, plan, now) === "late" || markOf(one, plan, now) === "gone" ? "late" : "soon"} style={{ "--from": place(from), "--long": Math.max(0.25, (end - from) / HOUR) }} onClick={() => onOpen(one.code)}>
                        <strong>{whoOf(one)}</strong>
                        <span>{one.loose ? clockOf(one.at) : bookingClock(one.at, end)}</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </section>
      ))}
      {live && <span class="time-now" style={{ "--from": place(now) }} aria-hidden="true" />}
    </div>
  );
}

// ---------- in the sheet ----------

/** A free table: opened with no set end, or for one, two or three hours; or booked for later. */
function FreeSpot({ spot, plan, now, busy, onStart, onAdd }: { spot: Spot; plan: BookingPlan; now: number; busy: boolean; onStart: (kind: BookingKind, place: number, minutes: number | null) => void; onAdd: () => void }) {
  const kinds = spot.kind ? [spot.kind] : plan.kinds;
  const [chosen, setChosen] = useState(kinds[0].id);
  const kind = kinds.find((one) => one.id === chosen) ?? kinds[0];
  const { next } = spot;
  const hits = (minutes: number) => next !== null && now + minutes * MINUTE > next.at;
  const rate = priceAt(kind, now, plan);
  return (
    <div class="stack">
      <p class="hint">{next ? t("bdIdleNext", { when: whenIn(next.at, now), name: whoOf(next) }) : t("bdIdle")}</p>
      {kinds.length > 1 && (
        <div class="row" role="group" aria-label={t("bookKind")}>
          {kinds.map((one) => (
            <button type="button" key={one.id} class="tab" aria-pressed={one.id === kind.id} onClick={() => setChosen(one.id)}>
              {one.name}
            </button>
          ))}
        </div>
      )}
      <button type="button" class="btn btn-primary btn-block btn-lg" data-autofocus disabled={busy} onClick={() => onStart(kind, spot.place, null)}>
        {t(kind.minutes !== null ? "bdStart" : plan.unit === "table" ? "bdOpenTable" : "bdOpen")}
      </button>
      {kind.minutes === null && (
        <>
          <p class="hint">{rate !== null ? t(kind.rates ? "bdOpenRates" : "bdOpenHint", { m: plainDollars(rate) }) : t("bdOpenPlain")}</p>
          <div class="board-lengths" role="group" aria-label={t("bdOpenFor")}>
            {[60, 120, 180].map((minutes) => (
              <button type="button" key={minutes} class="slot" disabled={busy} onClick={() => onStart(kind, spot.place, minutes)}>
                <strong>{longText(minutes)}</strong>
                <span class={hits(minutes) ? "hint board-hits" : "hint"}>{hits(minutes) ? t("bdHits", { time: clockOf(next!.at) }) : rate !== null ? plainDollars(bookingPrice(kind, now, minutes, plan)!) : t("bdTo", { time: clockOf(now + minutes * MINUTE) })}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <button type="button" class="link-btn center" onClick={onAdd}>
        {t("bdAddHere")}
      </button>
    </div>
  );
}

/** One in use: its time running and what that comes to, who it is, more time, another table; and who has it next. */
/** What a table wants, in its own sheet (桌码). */
const TableWants = ({ plan, wants, now, busy, onWant }: { plan: BookingPlan; wants: readonly TableWant[]; now: number; busy: boolean; onWant: (one: TableWant, move: WantMove) => void }) => (
  <div class="board-minding sheet-wants">
    <WantList plan={plan} wants={wants} now={now} busy={busy} onMove={onWant} />
  </div>
);

function InUse({ one, past, about, onNote, plan, now, after, busy, wants, menu, seen, onWant, onExtras, onMore, onSwap, onSwapNext, onSlip }: { one: Booking; past: Past | undefined; about: CustomerNote | undefined; onNote: (() => void) | undefined; plan: BookingPlan; now: number; after: Booking | null; busy: boolean; wants: readonly TableWant[]; menu: readonly MenuItem[]; /** its own page, by the code on it (桌码) */ seen: string | null; onWant: (one: TableWant, move: WantMove) => void; onExtras: (extras: Extra[]) => void; onMore: (end: number) => void; onSwap: () => void; onSwapNext: () => void; onSlip: () => void }) {
  const since = one.hereAt ?? one.at;
  const { minutes, billed, amount } = billOf(one, now, plan);
  const over = !one.loose && now > one.end;
  const from = one.loose ? now : one.end;
  return (
    <div class="stack">
      <div class="board-meter" data-over={over ? "" : undefined}>
        <strong>{running(now - since)}</strong>
        {amount !== null && <span>{money(amount)}</span>}
      </div>
      <p class="hint center">
        {[t("bdSince", { time: clockOf(since) }), one.loose ? t("bdLoose") : over ? t("bdOverBy", { n: minutesPast(one.end, now) }) : t("bdUntil", { time: clockOf(one.end) }), amount !== null && billed !== minutes && t("bdBilled", { time: spanText(billed) })].filter(Boolean).join(" · ")}
      </p>
      {wants.length > 0 && <TableWants plan={plan} wants={wants} now={now} busy={busy} onWant={onWant} />}
      {(one.name || one.phone) && <Person one={one} past={past} now={now} about={about} onNote={onNote} />}
      {after && (
        <div class="board-next">
          <p>{t("bdNextHere", { when: whenIn(after.at, now), name: whoOf(after) })}</p>
          <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={onSwapNext}>
            {t("bdSwapNext")}
          </button>
        </div>
      )}
      <div class="board-lengths">
        {[30, 60].map((more) => (
          <button type="button" key={more} class="slot" disabled={busy} onClick={() => onMore(from + more * MINUTE)}>
            <strong>{one.loose ? t("bdTo", { time: clockOf(from + more * MINUTE) }) : `+ ${longText(more)}`}</strong>
          </button>
        ))}
        <button type="button" class="slot" disabled={busy} onClick={onSwap}>
          <strong>{t("bdSwap")}</strong>
        </button>
      </div>
      <Extras extras={one.extras ?? []} menu={menu} busy={busy} onChange={onExtras} />
      {seen && (
        <a class="link-btn center" href={seen}>
          {t("bwSee")}
        </a>
      )}
      {one.source === "walkin" && minutes < 10 && (
        <button type="button" class="link-btn center" disabled={busy} onClick={onSlip}>
          {t("bdSlip")}
        </button>
      )}
    </div>
  );
}

/** 结台: what to charge, and how it comes to that: how long, how much of it is charged for, at what price, or prices (分时段价格), and what else they had (桌码). What was really taken may be written in its place. */
function Bill({ one, plan, now, busy, menu, onExtras, onCharge }: { one: Booking; plan: BookingPlan; now: number; busy: boolean; menu: readonly MenuItem[]; onExtras: (extras: Extra[]) => void; onCharge: (amount: number) => Promise<boolean> }) {
  const { minutes, billed, pieces, time, extras, worked, amount } = billOf(one, now, plan);
  const [typed, setTyped] = useState<string | null>(null);
  const read = typed === null ? null : cents(typed);
  const perHour = (price: number) => t("bookPerHour", { m: plainDollars(price) });
  return (
    <div class="stack">
      <p class="board-total">{amount !== null ? money(amount) : spanText(minutes)}</p>
      <p class="center">{[bookingClock(one.hereAt ?? one.at, one.doneAt ?? now), spanText(minutes), amount !== null && billed !== minutes && t("bdBilled", { time: spanText(billed) }), pieces.length === 1 && perHour(pieces[0].price)].filter(Boolean).join(" · ")}</p>
      {(pieces.length > 1 || extras > 0) && (
        <ul class="bill-pieces">
          {pieces.length > 1 &&
            pieces.map((piece) => (
              <li key={piece.at}>
                <span>{t("bdPiece", { time: clockOf(piece.at), long: spanText(piece.minutes) })}</span>
                <span>{perHour(piece.price)}</span>
              </li>
            ))}
          {extras > 0 && time !== null && (
            <li key="time">
              <span>{t("bwTime")}</span>
              <span>{money(time)}</span>
            </li>
          )}
          {one.extras?.map((each) => (
            <li key={`${each.name}/${each.price}`}>
              <span>{extrasText([each])}</span>
              <span>{money(each.price * each.n)}</span>
            </li>
          ))}
        </ul>
      )}
      <p class="hint center">{worked !== null && amount !== worked ? t("bdWorked", { m: money(worked) }) : t(amount === null ? "bdBillPlain" : menu.length || extras ? "bdBillNoteAll" : "bdBillNote")}</p>
      {typed === null ? (
        <button type="button" class="link-btn center" onClick={() => setTyped(amount === null ? "" : centsText(amount))}>
          {t(amount !== null ? "bdCharge" : "bdChargeNone")}
        </button>
      ) : (
        <form
          class="bill-change"
          onSubmit={(event) => {
            event.preventDefault();
            if (read !== null && !busy) void onCharge(read).then((ok) => ok && setTyped(null));
          }}
        >
          <label class="field">
            <span class="field-label">{t("bdChargeLabel")}</span>
            <input type="text" name="charged" inputMode="decimal" maxLength={8} autocomplete="off" enterkeyhint="done" data-autofocus value={typed} onFocus={(event) => event.currentTarget.select()} onInput={(event) => setTyped(event.currentTarget.value)} />
          </label>
          <button type="submit" class="btn btn-quiet" disabled={busy || read === null}>
            {t("bdChargeSave")}
          </button>
        </form>
      )}
      <Extras extras={one.extras ?? []} menu={menu} busy={busy} onChange={onExtras} />
      {(one.name || one.phone) && <Person one={one} />}
    </div>
  );
}

/** One still to come (or that didn't, or was called off): when, who, and what can be done about it. */
function Coming({ one, past, about, onNote, plan, color, now, busy, onSwap, onRetime, onDrop, onBack }: { one: Booking; past: Past | undefined; about: CustomerNote | undefined; onNote: (() => void) | undefined; plan: BookingPlan; color: Color; now: number; busy: boolean; onSwap: () => void; onRetime: () => void; onDrop: (how: "noshow" | "cancel") => void; onBack: () => void }) {
  const [sure, setSure] = useState(false);
  const mark = markOf(one, plan, now);
  const waits = one.status === "new" || one.status === "confirmed";
  const price = bookingPrice(one, one.at, Math.round((one.end - one.at) / MINUTE), plan);
  return (
    <div class="stack">
      <div class="board-when" style={brandStyle(color)}>
        <StubDay day={vancouverDay(one.at)} now={now} />
        <div class="fact">
          <strong class="ticket-time">{bookingClock(one.at, one.end)}</strong>
          <p>{whereOf(one, plan)}</p>
          <Facts parts={[t(one.source === "online" ? "bdOnline" : "bdByShop"), price !== null && t("bdAbout", { m: plainDollars(price) }), one.code.length === 6 && one.code]} />
        </div>
      </div>
      {(mark === "late" || mark === "gone" || !waits) && <p class="chip chip-bad board-state">{waits ? t("bdLate", { n: minutesPast(one.at, now) }) : t(STATUS_WORDS[one.status])}</p>}
      {(one.phone || one.people > 0) && <Person one={one} named past={past} now={now} about={about} onNote={onNote} />}
      {one.note && <Lines class="hint" text={one.note} />}
      {waits ? (
        <>
          <div class="board-lengths">
            <button type="button" class="slot" disabled={busy} onClick={onSwap}>
              <strong>{t("bdSwap")}</strong>
            </button>
            <button type="button" class="slot" disabled={busy} onClick={onRetime}>
              <strong>{t("bdRetime")}</strong>
            </button>
            {one.at <= now && (
              <button type="button" class="slot" disabled={busy} onClick={() => onDrop("noshow")}>
                <strong>{t("bdNoShow")}</strong>
              </button>
            )}
          </div>
          {one.status === "confirmed" && (
            <button type="button" class="link-btn danger center" disabled={busy} onClick={() => (sure ? onDrop("cancel") : setSure(true))}>
              {t(sure ? "bdCancelSure" : "bdCancel")}
            </button>
          )}
        </>
      ) : (
        (one.status === "noshow" || one.byShop) && (
          <button type="button" class="btn btn-quiet btn-block" disabled={busy} onClick={onBack}>
            {t("bdPutBack")}
          </button>
        )
      )}
    </div>
  );
}

/** 记一笔预约: someone called, or sent a message: what, when, how long, and a name. `moving`: only its time is picked again. */
function AddForm({ page, plan, now, held, asked, moving = false, busy, stale, wanted, onDay, onSave }: { page: BoardPage; plan: BookingPlan; now: number; held: readonly Held[]; asked: { kind?: string; place?: number; at?: number; minutes?: number }; moving?: boolean; busy: boolean; stale: boolean; wanted: string; onDay: (day: string) => void; onSave: (input: { kind: string; place?: number; at?: number; minutes?: number; people?: number; name?: string; phone?: string; note?: string }) => void }) {
  const [kindId, setKind] = useState(asked.kind ?? plan.kinds[0].id);
  const kind = plan.kinds.find((one) => one.id === kindId) ?? plan.kinds[0];
  const [minutes, setMinutes] = useState(asked.minutes ?? usualLength(plan, kind));
  const [at, setAt] = useState<number | null>(asked.at ?? null);
  const [place, setPlace] = useState<number | null>(asked.place ?? null);
  const [people, setPeople] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState<{ time?: boolean; name?: boolean }>({});
  const today = dayNow(plan, now);
  // (the shop may put someone in any time still ahead, as long ahead as people may book)
  const mine = useMemo(() => ({ ...plan, lead: 0, gap: 0 }), [plan]);
  const days = bookingDays(plan, now).map((one) => one.day);
  const day = days.includes(page.day) ? page.day : today;
  useEffect(() => {
    if (day !== page.day) onDay("");
  }, []);
  const room = roomOf(plan, kind);
  // (at one table: only what's taken at it counts)
  const theirs = place === null ? held : [...held.filter((one) => one.place === place), ...Array.from({ length: room.count }, (_, n) => n + 1).filter((n) => n !== place).map((n) => ({ kind: kind.id, place: n, at: 0, end: Number.MAX_SAFE_INTEGER }))];
  const times = startTimes(mine, kind, day, minutes, theirs, now);
  const time = times.find((one) => one.at === at && one.free > 0) ?? null;
  return (
    <form
      class="stack"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const found = { time: !time, name: !moving && !name.trim() };
        setMissing(found);
        if (found.time || found.name || !time) return;
        onSave({ kind: kind.id, ...(place !== null ? { place } : {}), at: time.at, minutes, people, name: name.trim(), phone, note: note.trim() });
      }}
    >
      {!moving && <p class="hint">{t("bdAddHint")}</p>}
      {!moving && plan.kinds.length > 1 && (
        <div class="row" role="group" aria-label={t("bookKind")}>
          {plan.kinds.map((one) => (
            <button
              type="button"
              key={one.id}
              class="tab"
              aria-pressed={one.id === kind.id}
              onClick={() => {
                setKind(one.id);
                setMinutes(usualLength(plan, one));
                setPlace(null);
              }}
            >
              {one.name}
            </button>
          ))}
        </div>
      )}
      <DayStrip days={days} day={days.includes(wanted) ? wanted : day} today={today} stateOf={(one) => (one === day && !stale ? dayState(mine, kind, one, minutes, held, now) : hoursOn(plan, one) ? null : "shut")} onPick={(one) => (setAt(null), onDay(one === today ? "" : one))} />
      <LongStepper plan={plan} kind={kind} minutes={minutes} onPick={setMinutes} />
      {/* (until the day picked is here, the times are still the last one's: seen, not to be taken) */}
      <div class="board-view" data-stale={stale ? "" : undefined} inert={stale}>
        {times.length ? <Times times={times} day={day} count={place === null ? room.count : 1} at={at} onPick={(one) => (setAt(one), setMissing((had) => ({ ...had, time: false })))} /> : <p class="hint">{t(hoursOn(plan, day) ? "bookDayOver" : "bookDayShut")}</p>}
      </div>
      {missing.time && (
        <p class="problem" role="alert">
          {t("bookPick")}
        </p>
      )}
      {!moving && (
        <>
          <label class="field">
            <span class="field-label">{t("bdAddPlace")}</span>
            <select value={place ?? ""} onChange={(event) => setPlace(Number(event.currentTarget.value) || null)}>
              <option value="">{t("bdAuto")}</option>
              {Array.from({ length: room.count }, (_, n) => (
                <option key={n} value={n + 1}>
                  {placeOf(plan, kind.id, n + 1)}
                </option>
              ))}
            </select>
          </label>
          <label class="field">
            <span class="field-label">{t("name")}</span>
            <input type="text" name="name" maxLength={30} autocomplete="off" placeholder={t("bdAddName")} value={name} aria-invalid={missing.name ? "true" : undefined} onInput={(event) => (setName(event.currentTarget.value), setMissing((had) => ({ ...had, name: false })))} />
            {missing.name && <span class="problem">{t("needName")}</span>}
          </label>
          <label class="field">
            <span class="field-label">{t("bdAddPhone")}</span>
            <input type="tel" name="phone" inputMode="tel" maxLength={24} autocomplete="off" placeholder={t("phonePlaceholder")} value={phone} onInput={(event) => setPhone(event.currentTarget.value)} />
          </label>
          <PeopleStepper kind={kind} people={people} onPick={setPeople} />
          <label class="field">
            <span class="field-label">{t("bdAddNote")}</span>
            <input type="text" name="note" maxLength={200} autocomplete="off" value={note} onInput={(event) => setNote(event.currentTarget.value)} />
          </label>
        </>
      )}
      <button type="submit" class="btn btn-primary btn-block" disabled={busy || stale}>
        {t(moving ? "bookMoveSubmit" : "bdAddSave")}
      </button>
    </form>
  );
}
