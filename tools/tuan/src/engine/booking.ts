// 在线预约 (T80; Steve, 2026-12-21: 朋友的台球厅，人来了没位置). A shop lets people book a table, a room,
// a court or a turn with someone, for a time. The shop says what can be booked (kinds, how many there
// are of each, what an hour costs), when it's open each day of the week (past midnight too), how long
// a booking may be and how far ahead. People pick a day, how long and a time, and each booking holds
// one of that kind, so a time is full only once every one of them is taken. Those who just walk in are
// put on the same board by the shop (开台, 结台), so what the page says is free is free.
//
// Times are Vancouver's (src/engine/time.ts). A day's hours may run past midnight: they're counted in
// minutes from that day's start (11:00 to 02:00 is 660 to 1560), and a time after midnight belongs to
// the evening before. Pure rules: the server keeps the plan with its shop and the bookings in their own
// table (migrations/0070_bookings.sql, src/server/bookings.ts).
import { cleanLine, cleanLines } from "./text";
import { icsFold, icsText, icsTime } from "./opens";
import { phoneDigits, phoneKey } from "./phone";
import { clockOf, slotText, weekdayOf } from "./slots";
import { vancouverDay, vancouverTime } from "./time";

const MINUTE = 60_000;
const DAY = 24 * 60;

/** What one of them is called: 台, 桌, 房间, 场地, 位 (a chair, or someone's time). */
export const BOOKING_UNITS = ["table", "desk", "room", "court", "seat"] as const;
export type BookingUnit = (typeof BOOKING_UNITS)[number];

/** 分时段价格 (T90): what it costs on some days between two times, where that isn't its usual price. */
export interface BookingRate {
  /** the days of the week, Sunday 0 */
  days: number[];
  /** minutes from the day's start, as its hours are; from 0: since it opens; to BOOKING_CLOSE_MAX: till it closes */
  from: number;
  to: number;
  price: number;
}

/** One kind of what can be booked: 中式八球, 斯诺克; 小包, 大包; 美甲. */
export interface BookingKind {
  id: string;
  name: string;
  /** a line about it, or "" */
  note: string;
  /** how many of it there are: tables, rooms, or people who do it */
  count: number;
  /** cents: an hour of it, or, where it takes a set time, the whole of it; null: not said */
  price: number | null;
  /** its other prices, the first that fits counting; absent: always the same */
  rates?: BookingRate[];
  /** the most people one takes; 0: not asked */
  seats: number;
  /** how long it takes, in minutes (a manicure, a dinner); null: as long as they like, between the plan's least and most */
  minutes: number | null;
  /** 编号 (T88): what the shop calls each of them, in order, as it's painted on the table or the door ("7", "A3", "301"); absent: they're counted from 1 */
  labels?: string[];
}

/** A day's hours, in minutes from its start; `to` past 1440 is after midnight. */
export interface BookingHours {
  from: number;
  to: number;
}

export interface BookingPlan {
  on: boolean;
  unit: BookingUnit;
  kinds: BookingKind[];
  /** 0: each kind has its own tables; else every kind is done at the same so many (美甲: whoever is free does any of them), and a kind's own count says nothing */
  shared: number;
  /** the week, Sunday first; null: closed that day */
  week: (BookingHours | null)[];
  /** days it's closed whatever the week says ("2026-12-25") */
  shut: string[];
  /** a booking may start every so many minutes */
  step: number;
  /** how long one may be, where the kind doesn't say: minutes */
  least: number;
  most: number;
  /** the least minutes from now to a booking's start */
  lead: number;
  /** the days that can be booked, today the first */
  ahead: number;
  /** how long the place is kept for someone late, in minutes */
  hold: number;
  /** minutes kept free after each one (to clear up) */
  gap: number;
  /** true: a booking waits for the shop to confirm it; false: it's theirs at once */
  ask: boolean;
  /** 放过鸽子的先问我 (T92), where the rest are theirs at once: whoever booked lately and didn't come waits for the shop's word */
  wary?: true;
  /** true: its page says how many are free right now (true only where the shop also puts walk-ins on the board) */
  live: boolean;
  /** 排队等位 (T85, src/engine/line.ts): with every one of them taken, whoever is there may take a number and wait */
  line: boolean;
  /** 计费规则 (T89), where the price is an hour's: time is charged in whole steps of so many minutes, a step begun being a whole one, and at least so many; absent: by the minute, and no least */
  billStep?: number;
  billLeast?: number;
  /** where to come: a street address, or "" */
  address: string;
  /** what people should know before they come */
  note: string;
}

export const BOOKING_STEPS = [15, 30, 60] as const;
/** How a shop may charge for time: by the minute, or by steps of these; and the least it charges for (0: none). */
export const BILL_STEPS = [1, 5, 15, 30, 60] as const;
export const BILL_LEASTS = [0, 30, 60, 90, 120, 180] as const;
/** What of a plan says how time is charged: its rule, and its hours (a time after midnight has the evening's prices). A shop with no plan any more: by the minute. */
export type BillRule = Partial<Pick<BookingPlan, "billStep" | "billLeast" | "week" | "shut">>;
export const RATES_MAX = 6;
export const BOOKING_KINDS_MAX = 12;
export const BOOKING_COUNT_MAX = 60;
export const BOOKING_SEATS_MAX = 60;
export const BOOKING_LENGTH_MAX = 12 * 60;
export const BOOKING_LEAD_MAX = 48 * 60;
export const BOOKING_AHEAD_MAX = 60;
export const BOOKING_HOLD_MAX = 60;
export const BOOKING_SHUT_MAX = 60;
export const BOOKING_NOTE_MAX = 300;
export const BOOKING_ADDRESS_MAX = 120;
export const BOOKING_PRICE_MAX = 1_000_000;
/** The latest a day may close: noon the day after. */
export const BOOKING_CLOSE_MAX = DAY + 12 * 60;
const KIND_ID_RE = /^[a-z0-9]{4,12}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const whole = (value: unknown, least: number, most: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= least && value <= most;

/** What's wrong with a plan as it was sent, for the shop's page to say. */
export type PlanError = "bad" | "kinds" | "kindname" | "count" | "hours" | "length";

/** A plan as the shop's page sends it, checked; what's wrong when it doesn't hold. */
export function readBookingPlan(input: unknown): BookingPlan | PlanError {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  if (typeof raw.on !== "boolean" || typeof raw.ask !== "boolean" || typeof raw.live !== "boolean") return "bad";
  if (!(BOOKING_UNITS as readonly unknown[]).includes(raw.unit)) return "bad";
  if (!(BOOKING_STEPS as readonly unknown[]).includes(raw.step)) return "bad";
  const step = raw.step as number;
  if (!Array.isArray(raw.kinds) || !raw.kinds.length || raw.kinds.length > BOOKING_KINDS_MAX) return "kinds";
  const kinds: BookingKind[] = [];
  for (const one of raw.kinds as unknown[]) {
    if (!one || typeof one !== "object") return "bad";
    const kind = one as Record<string, unknown>;
    if (typeof kind.id !== "string" || !KIND_ID_RE.test(kind.id) || kinds.some((other) => other.id === kind.id)) return "bad";
    const name = cleanLine(kind.name, 24);
    if (!name) return "kindname";
    if (!whole(kind.count, 1, BOOKING_COUNT_MAX)) return "count";
    if (!whole(kind.seats, 0, BOOKING_SEATS_MAX)) return "bad";
    if (kind.price !== null && !whole(kind.price, 0, BOOKING_PRICE_MAX)) return "bad";
    const rates = kind.rates === undefined ? [] : readRates(kind.rates);
    if (!rates) return "bad";
    if (kind.minutes !== null && (!whole(kind.minutes, 5, BOOKING_LENGTH_MAX) || kind.minutes % 5)) return "length";
    const typed = kind.labels === undefined ? [] : kind.labels;
    if (!Array.isArray(typed) || typed.length > BOOKING_COUNT_MAX) return "bad";
    const labels = fitLabels(typed.map((label) => cleanLine(label, LABEL_MAX) ?? ""), kind.count);
    if (labels.some((label) => !label) || new Set(labels).size < labels.length) return "bad";
    kinds.push({ id: kind.id, name, note: cleanLine(kind.note, 60) ?? "", count: kind.count, price: kind.price as number | null, ...(kind.price !== null && rates.length ? { rates } : {}), seats: kind.seats, minutes: kind.minutes as number | null, ...(labels.some((label, at) => label !== String(at + 1)) ? { labels } : {}) });
  }
  if (!Array.isArray(raw.week) || raw.week.length !== 7) return "hours";
  const week: (BookingHours | null)[] = [];
  for (const one of raw.week as unknown[]) {
    if (one === null) {
      week.push(null);
      continue;
    }
    const { from, to } = (one ?? {}) as { from?: unknown; to?: unknown };
    if (!whole(from, 0, DAY - 15) || !whole(to, 15, BOOKING_CLOSE_MAX) || from % 15 || to % 15 || to <= from || to - from > DAY) return "hours";
    week.push({ from, to });
  }
  if (!week.some(Boolean)) return "hours";
  // (a day still open when the next one opens would make one table two)
  if (week.some((one, at) => one && one.to > DAY && (week[(at + 1) % 7]?.from ?? DAY) < one.to - DAY)) return "hours";
  if (!whole(raw.least, step, BOOKING_LENGTH_MAX) || !whole(raw.most, raw.least, BOOKING_LENGTH_MAX) || raw.least % step || raw.most % step) return "length";
  if (!whole(raw.lead, 0, BOOKING_LEAD_MAX) || !whole(raw.ahead, 1, BOOKING_AHEAD_MAX) || !whole(raw.hold, 0, BOOKING_HOLD_MAX) || !whole(raw.gap, 0, 60)) return "bad";
  const shut = raw.shut === undefined ? [] : raw.shut;
  if (!Array.isArray(shut) || shut.length > BOOKING_SHUT_MAX || !shut.every((day): day is string => typeof day === "string" && DAY_RE.test(day))) return "bad";
  const shared = raw.shared === undefined ? 0 : raw.shared;
  if (!whole(shared, 0, BOOKING_COUNT_MAX)) return "count";
  // (a plan from before there were lines has none)
  if (raw.line !== undefined && typeof raw.line !== "boolean") return "bad";
  const [billStep, billLeast] = [raw.billStep ?? 1, raw.billLeast ?? 0];
  if (!(BILL_STEPS as readonly unknown[]).includes(billStep) || !(BILL_LEASTS as readonly unknown[]).includes(billLeast)) return "bad";
  return { on: raw.on, unit: raw.unit as BookingUnit, kinds, shared, week, shut: [...new Set(shut)].sort(), step, least: raw.least, most: raw.most, lead: raw.lead, ahead: raw.ahead, hold: raw.hold, gap: raw.gap, ask: raw.ask, ...(raw.wary === true && !raw.ask ? { wary: true as const } : {}), live: raw.live, line: raw.line === true, ...(billStep !== 1 ? { billStep: billStep as number } : {}), ...(billLeast !== 0 ? { billLeast: billLeast as number } : {}), address: cleanLine(raw.address, BOOKING_ADDRESS_MAX) ?? "", note: cleanLines(raw.note, BOOKING_NOTE_MAX) };
}

/** 分时段价格 (T90) as they're sent, or kept; null where they don't hold. */
function readRates(input: unknown): BookingRate[] | null {
  if (!Array.isArray(input) || input.length > RATES_MAX) return null;
  const out: BookingRate[] = [];
  for (const one of input as unknown[]) {
    const { days, from, to, price } = (one ?? {}) as Record<string, unknown>;
    if (!Array.isArray(days) || !days.length || !days.every((day): day is number => whole(day, 0, 6))) return null;
    if (!whole(from, 0, BOOKING_CLOSE_MAX) || !whole(to, 0, BOOKING_CLOSE_MAX) || to <= from || from % 15 || to % 15 || !whole(price, 0, BOOKING_PRICE_MAX)) return null;
    out.push({ days: [...new Set(days)].sort(), from, to, price });
  }
  return out;
}
/** …as a booking keeps the ones it was made with (JSON, "" for none). */
export function ratesIn(kept: unknown): BookingRate[] | undefined {
  if (typeof kept !== "string" || !kept) return undefined;
  try {
    return readRates(JSON.parse(kept)) ?? undefined;
  } catch {
    return undefined;
  }
}

/** A plan as the database keeps it (JSON, "" for none): the same rules, and none for one that doesn't hold. */
export function bookingPlanIn(kept: unknown): BookingPlan | null {
  if (typeof kept !== "string" || !kept) return null;
  try {
    const plan = readBookingPlan(JSON.parse(kept));
    return typeof plan === "string" ? null : plan;
  } catch {
    return null;
  }
}

// ---------- 编号 (T88): the shop's own numbers for its tables ----------

const LABEL_MAX = 6;
/** The numbers on the tables as somebody types them: "7 8 9", "7-12", "A1-A6", "301、302". Each once, in the order typed. */
export function readLabels(text: string): string[] {
  const out: string[] = [];
  const add = (label: string) => void (label && label.length <= LABEL_MAX && out.length < BOOKING_COUNT_MAX && !out.includes(label) && out.push(label));
  const words = text.normalize("NFKC").replace(/\s*[-~\u2013\u2014\u301c至到]\s*/g, "-").split(/[\s,;、。.]+/);
  for (const word of words) {
    // ("A1-A6", "A1-6"; "B-1" is a name like any other)
    const [, head, from, again, to] = /^(\D*)(\d{1,4})-(\D*)(\d{1,4})$/.exec(word) ?? [];
    if (from === undefined || (again && again !== head) || Number(to) < Number(from)) add(word);
    else for (let n = Number(from); n <= Number(to) && out.length < BOOKING_COUNT_MAX; n++) add(`${head}${String(n).padStart(from.length, "0")}`);
  }
  return out;
}
/** …made to go with as many as there are: past the last one it counts on from it (9: 10; A3: A4). */
export function fitLabels(labels: readonly string[], count: number): string[] {
  const out = labels.slice(0, count);
  while (out.length && out.length < count) {
    const [, head, last] = /^(.*?)(\d+)$/.exec(out[out.length - 1]) ?? ["", "", String(out.length)];
    let n = Number(last) + 1;
    const name = () => `${head}${String(n).padStart(last.length, "0")}`;
    while (out.includes(name())) n++;
    out.push(name());
  }
  return out;
}
/** What the shop calls one of its places. */
export const labelOf = (plan: Pick<BookingPlan, "shared" | "kinds">, kind: string | null, place: number): string =>
  (!plan.shared && plan.kinds.find((one) => one.id === kind)?.labels?.[place - 1]) || String(place);

// ---------- a plan to start from ----------

/** 台球厅, KTV, 桌游和剧本杀, 餐厅留位, 美甲美发, 球场, anything else: what a shop picks the first time, instead of an empty form. */
export const BOOKING_PRESETS = ["pool", "ktv", "games", "tables", "beauty", "court", "other"] as const;
export type BookingPreset = (typeof BOOKING_PRESETS)[number];
interface Preset extends Pick<BookingPlan, "unit" | "shared" | "step" | "least" | "most" | "lead" | "hold" | "gap" | "live" | "line"> {
  hours: BookingHours;
  /** (their names are the shop's language: BookSetup.tsx has them, in this order) */
  kinds: Pick<BookingKind, "count" | "seats" | "minutes">[];
}
const HOURS = (from: number, to: number): BookingHours => ({ from: from * 60, to: to * 60 });
const PRESETS: Record<BookingPreset, Preset> = {
  pool: { unit: "table", shared: 0, kinds: [{ count: 6, seats: 0, minutes: null }, { count: 2, seats: 0, minutes: null }], hours: HOURS(12, 26), step: 30, least: 60, most: 240, lead: 0, hold: 15, gap: 0, live: true, line: true },
  ktv: { unit: "room", shared: 0, kinds: [{ count: 4, seats: 6, minutes: null }, { count: 2, seats: 12, minutes: null }], hours: HOURS(14, 26), step: 30, least: 120, most: 360, lead: 0, hold: 15, gap: 0, live: true, line: true },
  games: { unit: "desk", shared: 0, kinds: [{ count: 4, seats: 8, minutes: null }, { count: 2, seats: 8, minutes: 240 }], hours: HOURS(12, 24), step: 30, least: 120, most: 480, lead: 0, hold: 15, gap: 0, live: true, line: true },
  tables: { unit: "desk", shared: 0, kinds: [{ count: 6, seats: 4, minutes: 90 }, { count: 2, seats: 8, minutes: 120 }], hours: HOURS(11, 22), step: 30, least: 60, most: 180, lead: 30, hold: 15, gap: 0, live: false, line: true },
  beauty: { unit: "seat", shared: 1, kinds: [{ count: 1, seats: 1, minutes: 90 }, { count: 1, seats: 1, minutes: 150 }], hours: HOURS(10, 19), step: 30, least: 60, most: 180, lead: 120, hold: 10, gap: 0, live: false, line: false },
  court: { unit: "court", shared: 0, kinds: [{ count: 4, seats: 0, minutes: null }], hours: HOURS(9, 23), step: 60, least: 60, most: 180, lead: 0, hold: 15, gap: 0, live: true, line: true },
  other: { unit: "room", shared: 0, kinds: [{ count: 1, seats: 0, minutes: null }], hours: HOURS(10, 20), step: 30, least: 60, most: 180, lead: 60, hold: 15, gap: 0, live: false, line: false },
};
/** The plan a kind of place starts from, its prices left for the shop to say. `names`: its kinds', in the order above. */
export function presetPlan(preset: BookingPreset, names: readonly string[], address = ""): BookingPlan {
  const { kinds, hours, ...rest } = PRESETS[preset];
  return { ...rest, on: true, kinds: kinds.map((kind, at) => ({ ...kind, id: `kind${at + 1}`, name: names[at] ?? "", note: "", price: null })), week: Array.from({ length: 7 }, () => ({ ...hours })), shut: [], ahead: 14, ask: false, address, note: "" };
}

// ---------- days and hours ----------

const dayAfter = (day: string, days: number): string => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
/** The moment so many minutes into a Vancouver day (past 1440: the next one). */
export const momentOf = (day: string, minutes: number): number => vancouverTime(day, 0, 0) + minutes * MINUTE;

/** A day's hours as that date has them: none on a day it's closed. */
export const hoursOn = (plan: Pick<BookingPlan, "week" | "shut">, day: string): BookingHours | null => (plan.shut.includes(day) ? null : (plan.week[weekdayOf(day)] ?? null));

/** When what's booked on a day has to be over, in minutes from its start: at its close, or, where the next day begins as it ends (open round the clock), at that one's. */
export function lastEnd(plan: Pick<BookingPlan, "week" | "shut">, day: string): number {
  const hours = hoursOn(plan, day);
  if (hours?.to !== 1440) return hours?.to ?? 0;
  const next = hoursOn(plan, dayAfter(day, 1));
  return next?.from === 0 ? 1440 + next.to : 1440;
}

/** The day whose hours `now` is in: yesterday, while it's still open past midnight; else today. */
export function dayNow(plan: Pick<BookingPlan, "week" | "shut">, now: number): string {
  const today = vancouverDay(now);
  const before = dayAfter(today, -1);
  const late = hoursOn(plan, before);
  return late && now < momentOf(before, late.to) ? before : today;
}

/** The day a moment belongs to: the one before while its hours run past midnight. */
export function dayOf(plan: Pick<BookingPlan, "week" | "shut">, at: number): string {
  return dayNow(plan, at);
}

/** Whether it's open at this moment, and until when; or when it opens next (within a week), or null. */
export function openAt(plan: Pick<BookingPlan, "week" | "shut">, now: number): { open: true; until: number } | { open: false; next: number | null } {
  const day = dayNow(plan, now);
  const hours = hoursOn(plan, day);
  if (hours && now >= momentOf(day, hours.from) && now < momentOf(day, hours.to)) {
    // (open round the clock: on into the days that begin as the last one ends, a week of them at most)
    let [last, close] = [day, hours.to];
    for (let n = 0; n < 7 && close === 1440; n++) {
      const next = hoursOn(plan, dayAfter(last, 1));
      if (next?.from !== 0) break;
      [last, close] = [dayAfter(last, 1), next.to];
    }
    return { open: true, until: momentOf(last, close) };
  }
  for (let n = 0; n <= 7; n++) {
    const next = dayAfter(day, n);
    const theirs = hoursOn(plan, next);
    if (theirs && momentOf(next, theirs.from) > now) return { open: false, next: momentOf(next, theirs.from) };
  }
  return { open: false, next: null };
}

/** The days that can be booked, the one going on first, each with whether it's open at all. */
export function bookingDays(plan: Pick<BookingPlan, "week" | "shut" | "ahead">, now: number): { day: string; open: boolean }[] {
  const first = dayNow(plan, now);
  return Array.from({ length: plan.ahead }, (_, n) => dayAfter(first, n)).map((day) => ({ day, open: hoursOn(plan, day) !== null }));
}

// ---------- what's taken, what's free ----------

/** One place held for a time: a kind, which one of it (from 1), and from when to when. It names nobody. */
export interface Held {
  kind: string;
  place: number;
  at: number;
  end: number;
}

/** new: waits for the shop; confirmed: theirs; here: they came, the table is theirs now; done: they left; noshow: they didn't come. */
export const BOOKING_STATES = ["new", "confirmed", "here", "done", "noshow", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATES)[number];
/** Who put it on the board: the one who came, on the site; the shop, for someone who called; the shop, for someone who walked in. */
export type BookingSource = "online" | "shop" | "walkin";

/** Something brought to a table and on its bill (桌码, T91): its name and price as they were. */
export interface Extra {
  name: string;
  price: number;
  n: number;
}

export interface Booking {
  code: string;
  shopId: string;
  kind: string;
  /** the kind's name and prices as it was booked */
  what: string;
  price: number | null;
  rates?: BookingRate[];
  /** its price is for the whole of it, not an hour */
  whole: boolean;
  /** which one of the kind, from 1 */
  place: number;
  at: number;
  end: number;
  /** opened with no set end (开台，不限时): `end` is only a guess */
  loose: boolean;
  /** how many people; 0: not said */
  people: number;
  name: string;
  phone: string;
  note: string;
  status: BookingStatus;
  source: BookingSource;
  hereAt: number | null;
  doneAt: number | null;
  /** 计费 (T89), settled when it's closed: the minutes charged for by the shop's rule then, and what it came to (or what the shop wrote there); null: not closed, or closed before there were rules */
  billed?: number | null;
  amount?: number | null;
  /** what else is on its bill */
  extras?: Extra[];
  /** a cancelled one: the shop did it, not the one who booked */
  byShop: boolean;
  rev: number;
  createdAt: number;
  updatedAt: number;
}

/** A walk-in opened with no set end is taken to need this long, until it's closed. */
export const LOOSE_MINUTES = 120;
/** One still going past its end is taken to need this much longer, each time it's looked at. */
const OVER = 30 * MINUTE;

/** Does it still hold its place? */
export const standing = (one: Pick<Booking, "status">): boolean => one.status === "new" || one.status === "confirmed" || one.status === "here";

/** The place a booking holds as of now, or none: a table still in use past its time is held a little longer each time it's looked at. */
export function heldBy(one: Pick<Booking, "status" | "kind" | "place" | "at" | "end">, now: number): Held | null {
  if (!standing(one)) return null;
  return { kind: one.kind, place: one.place, at: one.at, end: one.status === "here" ? Math.max(one.end, now + OVER) : one.end };
}

/** The places a kind is booked on: its own (`kind` its id), or the ones every kind shares (`kind` null). */
export interface Room {
  kind: string | null;
  count: number;
}
export const roomOf = (plan: Pick<BookingPlan, "shared">, kind: Pick<BookingKind, "id" | "count">): Room => (plan.shared ? { kind: null, count: plan.shared } : { kind: kind.id, count: kind.count });

const inRoom = (one: Pick<Held, "kind">, room: Room): boolean => room.kind === null || one.kind === room.kind;
const clash = (one: Held, room: Room, place: number, at: number, end: number, gap: number): boolean => inRoom(one, room) && one.place === place && one.at < end + gap && one.end + gap > at;

/** Which of a room's places are free for all of a time, the ones that fit it best first (the least time left empty before it). */
export function freePlaces(room: Room, at: number, end: number, held: readonly Held[], gapMinutes = 0): number[] {
  const gap = gapMinutes * MINUTE;
  const out: { place: number; empty: number }[] = [];
  for (let place = 1; place <= room.count; place++) {
    if (held.some((one) => clash(one, room, place, at, end, gap))) continue;
    const before = held.reduce((last, one) => (inRoom(one, room) && one.place === place && one.end <= at ? Math.max(last, one.end) : last), 0);
    out.push({ place, empty: at - before });
  }
  return out.sort((a, b) => a.empty - b.empty || a.place - b.place).map((one) => one.place);
}

/** A time a booking may start at, and how many of the kind are free for all of it. */
export interface StartTime {
  at: number;
  end: number;
  free: number;
}

/** How long a booking of this kind may be: its set time, or every step from the least to the most. */
export function lengthsOf(plan: Pick<BookingPlan, "least" | "most" | "step">, kind: Pick<BookingKind, "minutes">): number[] {
  if (kind.minutes !== null) return [kind.minutes];
  const out: number[] = [];
  for (let minutes = plan.least; minutes <= plan.most; minutes += plan.step) out.push(minutes);
  return out;
}

/** The times a booking of so many minutes may start on a day, from as soon as it may be booked, each with how many are free. */
export function startTimes(plan: BookingPlan, kind: BookingKind, day: string, minutes: number, held: readonly Held[], now: number): StartTime[] {
  const hours = hoursOn(plan, day);
  if (!hours) return [];
  const out: StartTime[] = [];
  const last = lastEnd(plan, day);
  for (let start = hours.from; start < hours.to && start + minutes <= last; start += plan.step) {
    const at = momentOf(day, start);
    if (at < now + plan.lead * MINUTE) continue;
    const end = at + minutes * MINUTE;
    out.push({ at, end, free: freePlaces(roomOf(plan, kind), at, end, held, plan.gap).length });
  }
  return out;
}

/** How many of each kind are free this moment and stay so for half an hour (0 while it's closed). */
export function freeNow(plan: BookingPlan, held: readonly Held[], now: number): { kind: string; free: number; count: number }[] {
  const open = openAt(plan, now).open;
  return plan.kinds.map((kind) => {
    const room = roomOf(plan, kind);
    return { kind: kind.id, count: room.count, free: open ? sparePlaces(room, held, now).length : 0 };
  });
}
/** The places free now for half an hour or more: which ones, from 1. */
export const sparePlaces = (room: Room, held: readonly Held[], now: number): number[] => freePlaces(room, now, now + OVER, held);
/** …and how many in all: a chair every kind shares is one chair. */
export function spareNow(plan: BookingPlan, held: readonly Held[], now: number): { free: number; count: number } {
  const each = freeNow(plan, held, now);
  return plan.shared ? { free: each[0].free, count: plan.shared } : { free: each.reduce((sum, one) => sum + one.free, 0), count: each.reduce((sum, one) => sum + one.count, 0) };
}

/** The next few times someone could come, from now, whatever the kind: for the shop's page. */
export function soonest(plan: BookingPlan, held: readonly Held[], now: number, most = 4): { at: number; kind: string; minutes: number }[] {
  const out = new Map<number, { at: number; kind: string; minutes: number }>();
  for (const { day } of bookingDays(plan, now).filter((one) => one.open).slice(0, 3)) {
    for (const kind of plan.kinds) {
      const minutes = usualLength(plan, kind);
      for (const time of startTimes(plan, kind, day, minutes, held, now)) if (time.free > 0 && !out.has(time.at)) out.set(time.at, { at: time.at, kind: kind.id, minutes });
    }
    if (out.size >= most) break;
  }
  return [...out.values()].sort((a, b) => a.at - b.at).slice(0, most);
}

/** The length to start from: two hours, or the nearest the plan allows; a set time is what it is. */
export function usualLength(plan: Pick<BookingPlan, "least" | "most" | "step">, kind: Pick<BookingKind, "minutes">): number {
  if (kind.minutes !== null) return kind.minutes;
  const steps = Math.round((Math.min(Math.max(120, plan.least), plan.most) - plan.least) / plan.step);
  return plan.least + steps * plan.step;
}

// ---------- what it costs ----------

/** 计费规则 (T89): the minutes charged for so many: a step begun is a whole one, and at least the least. Nobody there for a minute yet: nothing. */
export const charged = (minutes: number, { billStep = 1, billLeast = 0 }: BillRule): number => (minutes <= 0 ? 0 : Math.max(billLeast, Math.ceil(minutes / billStep) * billStep));

type Priced = Pick<BookingKind, "price" | "rates">;
/** So much of a stay at one price. */
export interface Piece {
  at: number;
  minutes: number;
  price: number;
}
/** A stay's minutes in pieces, a price each (分时段价格, T90): by the prices of the day it began, however late it goes on. */
export function piecesOf({ price: usual, rates = [] }: Priced, at: number, minutes: number, { week = [], shut = [] }: BillRule): Piece[] {
  if (usual === null || minutes <= 0) return [];
  if (!rates.length) return [{ at, minutes, price: usual }];
  const out: Piece[] = [];
  let left = minutes;
  // by the prices of the day it began on, past closing too; open round the clock, a day at a time, each by its own
  for (let day = dayOf({ week, shut }, at), from = Math.floor((at - momentOf(day, 0)) / MINUTE); left > 0; ) {
    const start = momentOf(day, 0);
    const over = lastEnd({ week, shut }, day) > (hoursOn({ week, shut }, day)?.to ?? Infinity) ? Math.max(1440, from + 1) : Infinity;
    const theirs = rates.filter((one) => one.days.includes(weekdayOf(day)));
    const edges = theirs.flatMap((one) => [one.from, one.to]);
    for (const end = Math.min(from + left, over); from < end; ) {
      const price = theirs.find((one) => one.from <= from && from < one.to)?.price ?? usual;
      const until = Math.min(end, ...edges.filter((edge) => edge > from));
      const last = out[out.length - 1];
      if (last?.price === price) last.minutes += until - from;
      else out.push({ at: out.length ? start + from * MINUTE : at, minutes: until - from, price });
      left -= until - from;
      from = until;
    }
    from -= 1440;
    day = dayAfter(day, 1);
  }
  return out;
}
const sumOf = (pieces: readonly Piece[]): number => Math.round(pieces.reduce((sum, one) => sum + one.price * one.minutes, 0) / 60);

/** What it costs at a moment: an hour of it, or the whole of one that starts then; null where no price is said. */
export const priceAt = (kind: Priced, at: number, rule: BillRule): number | null => piecesOf(kind, at, 1, rule)[0]?.price ?? null;

/** What a booking from a moment, for so many minutes, comes to, in cents, by the shop's prices and its rule for time; null where no price is said. */
export function bookingPrice(kind: Priced & { minutes?: number | null; whole?: boolean }, at: number, minutes: number, rule: BillRule): number | null {
  if (kind.price === null) return null;
  return kind.whole || (kind.minutes !== null && kind.minutes !== undefined) ? priceAt(kind, at, rule) : sumOf(piecesOf(kind, at, charged(minutes, rule), rule));
}

// ---------- what else is on the bill (桌码, T91) ----------

/** The most different things on one bill, and the most of each. */
const EXTRAS_MAX = 60;
export const EXTRA_MAX = 99;
export const extrasSum = (extras: readonly Extra[] = []): number => extras.reduce((sum, one) => sum + one.price * one.n, 0);
/** …as they're sent, or kept; null where they don't hold. */
export function readExtras(input: unknown): Extra[] | null {
  if (!Array.isArray(input) || input.length > EXTRAS_MAX) return null;
  const out: Extra[] = [];
  for (const one of input as unknown[]) {
    const { name, price, n } = (one ?? {}) as Record<string, unknown>;
    const said = cleanLine(name, MENU_NAME_MAX);
    if (!said || !whole(price, 0, BOOKING_PRICE_MAX) || !whole(n, 1, EXTRA_MAX)) return null;
    out.push({ name: said, price, n });
  }
  return out;
}
export const MENU_NAME_MAX = 30;
/** …with some more of them, or some taken off again: the same thing at the same price is one line. */
export function withExtras(had: readonly Extra[] = [], more: readonly Extra[], by: 1 | -1 = 1): Extra[] {
  const out = had.map((one) => ({ ...one }));
  for (const one of more) {
    const same = out.find((other) => other.name === one.name && other.price === one.price);
    if (same) same.n = Math.min(EXTRA_MAX, same.n + by * one.n);
    else if (by > 0 && out.length < EXTRAS_MAX) out.push({ ...one });
  }
  return out.filter((one) => one.n > 0);
}

/** What one's bill says. */
export interface Bill {
  /** how long they were there, in whole minutes, and how many of them are charged for, in what pieces (none where the price is for the whole of it) */
  minutes: number;
  billed: number;
  pieces: Piece[];
  /** what the time comes to; null: no price is said */
  time: number | null;
  extras: number;
  /** both together; null where there's nothing to add up */
  worked: number | null;
  /** …or what was really taken, as the shop wrote it when it was closed */
  amount: number | null;
}
/** 结台: as it was settled when it was closed, else by the rule and the clock now. */
export function billOf(one: Pick<Booking, "price" | "rates" | "whole" | "at" | "hereAt" | "doneAt" | "billed" | "amount" | "extras">, now: number, rule: BillRule): Bill {
  const from = one.hereAt ?? one.at;
  const minutes = Math.max(0, Math.round(((one.doneAt ?? now) - from) / MINUTE));
  // (closed before there were rules: to the minute)
  const billed = one.whole ? minutes : one.doneAt === null ? charged(minutes, rule) : (one.billed ?? minutes);
  const pieces = one.whole ? [] : piecesOf(one, from, billed, rule);
  const time = one.whole ? priceAt(one, one.at, rule) : one.price === null ? null : sumOf(pieces);
  const extras = extrasSum(one.extras);
  const worked = time === null && !one.extras?.length ? null : (time ?? 0) + extras;
  return { minutes, billed, pieces, time, extras, worked, amount: one.amount ?? worked };
}

// ---------- a booking as it's sent ----------

export const PEOPLE_MAX = 99;
/** Bookings still to come that one phone number may have at a shop. */
export const BOOKINGS_PER_PHONE = 3;

export type BookingError =
  | "bad"
  | "off" // it isn't taking bookings (any more)
  | "kind" // no such kind (any more)
  | "time" // not a time it can start, or not that long
  | "full" // all of them are taken then
  | "people" // more than one takes
  | "name"
  | "phone"
  | "many"; // this number has enough to come already

export interface NewBooking {
  kind: BookingKind;
  /** the ones free for all of it, the best first */
  places: number[];
  at: number;
  end: number;
  people: number;
  name: string;
  phone: string;
  phoneKey: string;
  note: string;
}

/** A booking someone sent from the shop's page, against the plan and what's taken as they stand now. */
export function readBooking(input: unknown, plan: BookingPlan, held: readonly Held[], now: number): NewBooking | BookingError {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  if (!plan.on) return "off";
  const kind = plan.kinds.find((one) => one.id === raw.kind);
  if (!kind) return "kind";
  const { at, minutes } = raw;
  if (typeof at !== "number" || !Number.isSafeInteger(at) || typeof minutes !== "number" || !lengthsOf(plan, kind).includes(minutes)) return "time";
  if (!bookingDays(plan, now).some((one) => one.day === dayOf(plan, at))) return "time";
  const time = startTimes(plan, kind, dayOf(plan, at), minutes, held, now).find((one) => one.at === at);
  if (!time) return "time";
  const people = raw.people === undefined || raw.people === null ? 0 : raw.people;
  if (!whole(people, 0, PEOPLE_MAX)) return "bad";
  if (kind.seats && people > kind.seats) return "people";
  const name = cleanLine(raw.name, 40);
  if (!name) return "name";
  const phone = phoneDigits(raw.phone);
  if (!phone) return "phone";
  const places = freePlaces(roomOf(plan, kind), at, time.end, held, plan.gap);
  if (!places.length) return "full";
  return { kind, places, at, end: time.end, people, name, phone, phoneKey: phoneKey(phone), note: cleanLines(raw.note, 200) };
}

/** One the shop puts on its own board: someone who called (a time and a name), or walked in (from now). It may be any place that's free, at any time. */
export function readOwnBooking(input: unknown, plan: BookingPlan, held: readonly Held[], now: number): (Omit<NewBooking, "phone"> & { phone: string; walkin: boolean; loose: boolean }) | BookingError {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  const kind = plan.kinds.find((one) => one.id === raw.kind);
  if (!kind) return "kind";
  const walkin = raw.walkin === true;
  const at = walkin ? now : raw.at;
  if (typeof at !== "number" || !Number.isSafeInteger(at) || at < now - 12 * 60 * MINUTE || at > now + (BOOKING_AHEAD_MAX + 1) * DAY * MINUTE) return "time";
  // (no length given: 不限时, taken to need the usual)
  const loose = raw.minutes === null || raw.minutes === undefined;
  const minutes = loose ? (kind.minutes ?? LOOSE_MINUTES) : raw.minutes;
  if (!whole(minutes, 5, BOOKING_LENGTH_MAX)) return "time";
  const end = at + minutes * MINUTE;
  const people = raw.people === undefined || raw.people === null ? 0 : raw.people;
  if (!whole(people, 0, PEOPLE_MAX)) return "bad";
  const phone = raw.phone === undefined || raw.phone === "" ? "" : phoneDigits(raw.phone);
  if (phone === null) return "phone";
  const name = cleanLine(raw.name, 40) ?? "";
  if (!walkin && !name) return "name";
  // (a walk-in only needs the table to be free now: one booked for later is the shop's to mind)
  const until = walkin ? now + MINUTE : end;
  const room = roomOf(plan, kind);
  const free = freePlaces(room, at, until, held);
  const place = raw.place;
  if (place !== undefined && place !== null && !whole(place, 1, room.count)) return "kind";
  const places = typeof place === "number" ? free.filter((one) => one === place) : free;
  if (!places.length) return "full";
  return { kind, places, at, end, people, name, phone, phoneKey: phone ? phoneKey(phone) : "", note: cleanLines(raw.note, 200), walkin, loose };
}

// ---------- what the shop does with one ----------

export type BookingMove =
  | { do: "confirm" }
  | { do: "here"; place?: number } // they came: the table is theirs from now (another one, where theirs is still in use)
  | { do: "done" } // 结台
  | { do: "noshow" }
  | { do: "cancel" }
  | { do: "back" } // the last of those, taken back
  | { do: "place"; place: number } // 换台
  | { do: "until"; end: number } // 加时
  | { do: "charge"; amount: number } // 改金额: what was taken for one that's closed, where that isn't what it comes to
  | { do: "extras"; extras: Extra[] } // 加东西: what else is on its bill, all of it
  | { do: "time"; at: number; minutes: number }; // 改时间, for someone who called

export type MoveError = "bad" | "state" | "full" | "time";
/** What a move changes. */
export type BookingChange = Partial<Pick<Booking, "status" | "place" | "at" | "end" | "loose" | "hereAt" | "doneAt" | "billed" | "amount" | "extras" | "byShop">>;

export function readMove(input: unknown): BookingMove | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  switch (raw.do) {
    case "confirm":
    case "done":
    case "noshow":
    case "cancel":
    case "back":
      return { do: raw.do };
    case "here":
      return raw.place === undefined || raw.place === null ? { do: "here" } : whole(raw.place, 1, BOOKING_COUNT_MAX) ? { do: "here", place: raw.place } : null;
    case "place":
      return whole(raw.place, 1, BOOKING_COUNT_MAX) ? { do: "place", place: raw.place } : null;
    case "until":
      return typeof raw.end === "number" && Number.isSafeInteger(raw.end) ? { do: "until", end: raw.end } : null;
    case "charge":
      return whole(raw.amount, 0, BOOKING_PRICE_MAX) ? { do: "charge", amount: raw.amount } : null;
    case "extras": {
      const extras = readExtras(raw.extras);
      return extras && { do: "extras", extras };
    }
    case "time":
      return typeof raw.at === "number" && Number.isSafeInteger(raw.at) && whole(raw.minutes, 5, BOOKING_LENGTH_MAX) ? { do: "time", at: raw.at, minutes: raw.minutes } : null;
    default:
      return null;
  }
}

/** A booking moved by its shop: what changes, or why it can't. `room`: the places it may be on; `held`: the others' places, without this one's; `rule`: how the shop charges for time. */
export function moveBooking(one: Booking, move: BookingMove, room: Room, held: readonly Held[], now: number, rule: BillRule): BookingChange | MoveError {
  const waiting = one.status === "new" || one.status === "confirmed";
  const walkin = one.source === "walkin";
  switch (move.do) {
    case "confirm":
      return one.status === "new" ? { status: "confirmed" } : "state";
    case "here": {
      if (!waiting) return "state";
      const place = move.place ?? one.place;
      if (place > room.count) return "bad";
      // (whoever had it before them may be there still)
      if (!freePlaces(room, now, now + MINUTE, held).includes(place)) return "full";
      return { status: "here", hereAt: now, ...(place === one.place ? {} : { place }) };
    }
    case "done": {
      if (one.status !== "here") return "state";
      // (what it comes to is settled as it's closed: a rule or a price changed tomorrow changes tomorrow's)
      const { billed, worked } = billOf(one, now, rule);
      return { status: "done", doneAt: now, billed, amount: worked };
    }
    case "charge":
      return one.status === "done" ? { amount: move.amount } : "state";
    case "extras":
      // (one closed already comes to something else with it)
      return one.status === "here" ? { extras: move.extras } : one.status === "done" ? { extras: move.extras, amount: billOf({ ...one, extras: move.extras, amount: null }, now, rule).worked } : "state";
    case "noshow":
      return waiting ? { status: "noshow" } : "state";
    case "cancel":
      // (a table opened by a slip of the finger never was)
      return waiting || (walkin && one.status === "here") ? { status: "cancelled", byShop: true } : "state";
    case "back": {
      // (closed, not come, or cancelled by mistake: theirs again, if the place is still free)
      if (one.status === "here") return walkin ? "state" : { status: "confirmed", hereAt: null };
      if (one.status !== "done" && one.status !== "noshow" && !(one.status === "cancelled" && one.byShop)) return "state";
      const status = one.status === "done" || walkin ? "here" : "confirmed";
      const at = status === "here" ? now : one.at;
      if (!freePlaces(room, at, status === "here" ? now + MINUTE : Math.max(one.end, at + MINUTE), held).includes(one.place)) return "full";
      return status === "here" ? { status, doneAt: null, billed: null, amount: null, byShop: false } : { status, byShop: false };
    }
    case "place": {
      if (!standing(one)) return "state";
      if (move.place > room.count) return "bad";
      const at = one.status === "here" ? now : one.at;
      // (one in use only needs the other table free this minute: what's booked there later is the shop's to mind)
      return freePlaces(room, at, one.status === "here" ? now + MINUTE : Math.max(one.end, at + MINUTE), held).includes(move.place) ? { place: move.place } : "full";
    }
    case "until":
      if (!standing(one)) return "state";
      if (move.end <= Math.max(one.at, one.status === "here" ? now - OVER : 0) || move.end > one.at + BOOKING_LENGTH_MAX * 2 * MINUTE) return "time";
      // (one in use stays as long as the shop lets it; one still to come keeps off whoever is after it)
      return one.status === "here" || freePlaces(room, one.at, move.end, held).includes(one.place) ? { end: move.end, loose: false } : "full";
    case "time": {
      if (!waiting) return "state";
      if (move.at < now - 12 * 60 * MINUTE || move.at > now + (BOOKING_AHEAD_MAX + 1) * DAY * MINUTE) return "time";
      const end = move.at + move.minutes * MINUTE;
      // (the same table where it's free then too, else the one that fits best)
      const free = freePlaces(room, move.at, end, held);
      return free.length ? { at: move.at, end, place: free.includes(one.place) ? one.place : free[0] } : "full";
    }
  }
}

// ---------- how one stands ----------

/** As its shop sees it now: `late`: past its time and not here yet (`gone`: past what the place is held for); `over`: in use past its end; `soon`: within half an hour. */
export type BookingMark = "late" | "gone" | "over" | "soon" | null;
export function markOf(one: Pick<Booking, "status" | "at" | "end" | "loose">, plan: Pick<BookingPlan, "hold">, now: number): BookingMark {
  if (one.status === "here") return !one.loose && now > one.end ? "over" : null;
  if (one.status !== "confirmed" && one.status !== "new") return null;
  if (now > one.at + plan.hold * MINUTE) return "gone";
  if (now > one.at) return "late";
  return one.at - now <= OVER ? "soon" : null;
}

/** May the one who booked it still change or cancel it? Until it starts. */
export const mayChangeBooking = (one: Pick<Booking, "status" | "at">, now: number): boolean => (one.status === "new" || one.status === "confirmed") && now < one.at;

/** The phones told of a booking are kept with an order's (push_subs), under a name no order's code can be. */
export const bookingRef = (code: string): string => `b:${code}`;

/** The one who booked is told this long before... */
export const BOOKING_REMIND = 60 * MINUTE;
/** ...where they booked at least this long before. */
export const BOOKING_REMIND_BOOKED = 90 * MINUTE;

/** "19:00–21:00" */
export const bookingClock = (at: number, end: number): string => `${clockOf(at)}–${clockOf(end)}`;
/** "12月26日 周六 19:00–21:00", "Sat Dec 26, 19:00–21:00": as an order's booked time is said. */
export const bookingWhen = (one: { at: number; end: number }, lang: "zh" | "en"): string => slotText(one, lang);

/** 加到日历: a booking as a calendar file (RFC 5545), an alert an hour before. It holds nobody's name: what, when, where. */
export function bookingIcs(event: { slug: string; shop: string; what: string; at: number; end: number; address: string; url: string }, lang: "zh" | "en", now: number): string {
  const title = `${event.shop} · ${event.what}`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//changle.ca//Van Finds//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:booking-${event.slug}-${event.at}-${event.end}@changle.ca`,
    `DTSTAMP:${icsTime(now)}`,
    `DTSTART:${icsTime(event.at)}`,
    `DTEND:${icsTime(event.end)}`,
    `SUMMARY:${icsText(title)}`,
    ...(event.address ? [`LOCATION:${icsText(event.address)}`] : []),
    `DESCRIPTION:${icsText(lang === "zh" ? `预约票在「我的」里：${event.url}` : `Your booking is under Me: ${event.url}`)}`,
    `URL:${event.url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(title)}`,
    "TRIGGER:-PT60M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(icsFold).join("\r\n")}\r\n`;
}

/** The stretch of time a day's bookings start in: from its start, or the evening before's close, to its own close (or midnight). */
export function stretchOf(plan: Pick<BookingPlan, "week" | "shut">, day: string): { from: number; until: number } {
  const before = hoursOn(plan, dayAfter(day, -1));
  const hours = hoursOn(plan, day);
  return { from: momentOf(day, Math.max(0, (before?.to ?? 0) - DAY)), until: momentOf(day, Math.max(DAY, hours?.to ?? 0)) };
}

/** The days the shop's board can turn to: a week back, the day going on, and as far ahead as people may book. */
export function boardDays(plan: Pick<BookingPlan, "week" | "shut" | "ahead">, now: number): string[] {
  const today = dayNow(plan, now);
  return Array.from({ length: 7 + plan.ahead }, (_, n) => dayAfter(today, n - 7));
}

// ---------- who has been before (T92) ----------

/** Someone's past at a shop, by the number they book with: how often they came in the last year and when they were last there, and how often they booked in the last half year and didn't come (放鸽子). */
export interface Past {
  came: number;
  last: number | null;
  missed: number;
}
export const PAST_MS = 365 * DAY * MINUTE;
export const MISSED_MS = 183 * DAY * MINUTE;
/** A booking that waits for the shop's word: every one, or theirs who didn't come before. */
export const waitsFor = (plan: Pick<BookingPlan, "ask" | "wary">, past: Pick<Past, "missed"> | undefined): boolean => plan.ask || (plan.wary === true && (past?.missed ?? 0) > 0);

// ---------- an example shop's board ----------

/** Small steady numbers from words: the same words, the same numbers. */
function dice(seed: string): () => number {
  let state = 2166136261;
  for (const letter of seed) state = Math.imul(state ^ letter.codePointAt(0)!, 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507);
    state = Math.imul(state ^ (state >>> 13), 3266489909);
    return ((state ^= state >>> 16) >>> 0) / 4294967296;
  };
}

const SAMPLE_NAMES = ["王小明", "李阿姨", "Kevin", "陈太", "阿杰", "Sam", "小林", "Amy", "张先生", "Jason", "周老师", "Lucy"];

/** Made-up ones that don't sit on a real one's place and time (a visitor may book at an example shop too). */
export const besides = (samples: readonly Booking[], real: readonly Pick<Booking, "status" | "kind" | "place" | "at" | "end">[], shared = false): Booking[] =>
  samples.filter((one) => !real.some((other) => (standing(other) || other.status === "done") && (shared || other.kind === one.kind) && other.place === one.place && other.at < one.end && other.end > one.at));

/** …and how often the made-up ones have been there, the same for a number every time: most come back, one in eight once didn't. */
export function samplePast(shopId: string, phone: string, now: number): Past {
  const roll = dice(`${shopId}/${phone}`);
  const came = Math.floor(roll() * 9);
  return { came, last: came ? now - Math.floor(3 + roll() * 40) * DAY * MINUTE : null, missed: roll() < 0.125 ? 1 : 0 };
}

/** Where an example shop has a line (排队等位, T85), what people wait for there: the kind it has the fewest of, its tables always taken while it's open. */
export function fullKind(plan: Pick<BookingPlan, "kinds" | "shared" | "line">): BookingKind | null {
  return plan.line && !plan.shared ? plan.kinds.reduce((least, one) => (one.count <= least.count ? one : least)) : null;
}
/** Each of those tables is somebody's for this long, then somebody else's. */
const FULL_TURN = 100 * MINUTE;

/**
 * 示例店: a day on an example shop's board, made up: the same for everyone who looks, busiest in the
 * evening, and always as the hour has it (some tables in use, some booked, some done). Nothing of it
 * is kept: it's worked out from the date.
 */
export function sampleBookings(plan: BookingPlan, shopId: string, day: string, now: number): Booking[] {
  const made = sampleDay(plan, shopId, day, now);
  const kind = fullKind(plan);
  const open = openAt(plan, now);
  if (!kind || !open.open || dayNow(plan, now) !== day) return made;
  const opened = momentOf(day, hoursOn(plan, day)!.from);
  return Array.from({ length: kind.count }, (_, n) => n + 1).reduce((all, place) => {
    // (the tables change hands at different times, so one is never far from free)
    const shift = Math.round((FULL_TURN / kind.count) * (place - 1));
    const turn = Math.floor((now - opened + shift) / FULL_TURN);
    const at = Math.max(opened, opened + turn * FULL_TURN - shift);
    const end = Math.min(open.until, opened + (turn + 1) * FULL_TURN - shift);
    const sat: Booking = {
      code: `F${day.slice(8)}${place}`, shopId, kind: kind.id, what: kind.name, price: kind.price, rates: kind.rates, whole: kind.minutes !== null, place, at, end, loose: false, people: 2, name: "", phone: "", note: "",
      status: "here", source: "walkin", hereAt: at, doneAt: null, byShop: false, rev: 0, createdAt: at, updatedAt: at,
    };
    return [...all.filter((one) => one.kind !== kind.id || one.place !== place || one.end <= at || one.at >= end), sat];
  }, made);
}
function sampleDay(plan: BookingPlan, shopId: string, day: string, now: number): Booking[] {
  const hours = hoursOn(plan, day);
  if (!hours) return [];
  const out: Booking[] = [];
  const rooms = plan.shared ? [{ id: "", count: plan.shared, kinds: plan.kinds }] : plan.kinds.map((kind) => ({ id: kind.id, count: kind.count, kinds: [kind] }));
  for (const room of rooms) {
    for (let place = 1; place <= room.count; place++) {
      const roll = dice(`${shopId}/${day}/${room.id}/${place}`);
      let start = hours.from + Math.floor(roll() * 6) * plan.step;
      while (start < hours.to) {
        const kind = room.kinds[Math.floor(roll() * room.kinds.length)];
        const lengths = lengthsOf(plan, kind);
        const minutes = lengths[Math.min(lengths.length - 1, Math.floor(roll() * Math.min(lengths.length, 7)))];
        if (start + minutes > hours.to) break;
        const hour = Math.floor(start / 60);
        const busy = hour >= 18 && hour < 25 ? 0.62 : hour >= 14 ? 0.4 : 0.22;
        if (roll() < busy) {
          const at = momentOf(day, start);
          const end = at + minutes * MINUTE;
          const walkin = roll() < 0.4;
          // (someone who walked in is only there once they have)
          if (!walkin || at <= now) {
            // (one just begun may be a few minutes late)
            const late = !walkin && roll() < 0.5 && now - at < 9 * MINUTE;
            const status: BookingStatus = end <= now ? "done" : at <= now && !late ? "here" : "confirmed";
            const name = SAMPLE_NAMES[Math.floor(roll() * SAMPLE_NAMES.length)];
            out.push({
              code: `S${day.slice(8)}${out.length + 1}`,
              shopId,
              kind: kind.id,
              what: kind.name,
              price: kind.price,
              rates: kind.rates,
              whole: kind.minutes !== null,
              place,
              at,
              end,
              loose: walkin && status === "here" && roll() < 0.5,
              people: 1 + Math.floor(roll() * Math.max(1, Math.min(kind.seats || 4, 6))),
              name: walkin ? "" : name,
              phone: walkin ? "" : `60455501${String(Math.floor(roll() * 100)).padStart(2, "0")}`,
              note: "",
              status,
              source: walkin ? "walkin" : roll() < 0.8 ? "online" : "shop",
              hereAt: status === "confirmed" ? null : at,
              doneAt: status === "done" ? end : null,
              billed: status === "done" ? (kind.minutes === null ? charged(minutes, plan) : minutes) : null,
              amount: status === "done" ? bookingPrice(kind, at, minutes, plan) : null,
              byShop: false,
              rev: 0,
              createdAt: at - 86_400_000,
              updatedAt: at,
            });
          }
          start += minutes + plan.gap;
        }
        start += plan.step * (1 + Math.floor(roll() * 3));
        start = Math.ceil(start / plan.step) * plan.step;
      }
    }
  }
  return out;
}
