// 定制 (T83; Steve, 2026-12-21: 私厨蛋糕店会有定制蛋糕做客户想要的样子). A shop makes things the way someone wants
// them: a cake with a rabbit on it, a bouquet in her colors, a bracelet with a name. It says what it makes that
// way, what it needs to know (size, flavour, the words on it), from how much, how many days ahead and how many a
// day. Someone sends what they have in mind, with pictures; the shop answers with a price, or that it can't;
// they say yes, it's made, they come for it. Until then the two of them can write to each other on it.
//
// Money goes from one to the other as everywhere here: the site writes down the price, the deposit and whether
// the shop has them. Days are Vancouver's. Pure rules: the server keeps a shop's plan with the shop, and the
// requests and what's written on them in their own tables (migrations/0072_customs.sql, src/server/customs.ts).
import { PHOTO_RE } from "./ids";
import { phoneDigits, phoneKey } from "./phone";
import { weekdayOf } from "./slots";
import { cleanLine, cleanLines } from "./text";
import { dayAfter, vancouverDay } from "./time";

/** What a shop asks about it: one of a few, any of a few, or words. */
export const ASK_KINDS = ["one", "many", "text"] as const;
export type AskKind = (typeof ASK_KINDS)[number];
export interface CustomChoice {
  name: string;
  /** cents it adds to the least it costs, or 0 */
  add: number;
}
export interface CustomAsk {
  id: string;
  kind: AskKind;
  /** 尺寸, 口味, 蛋糕上写什么 */
  name: string;
  /** it can't be left out */
  must: boolean;
  /** (none, where it asks for words) */
  choices: CustomChoice[];
}
/** One of what it makes to order: 定制蛋糕, 花束, 刻字手链. */
export interface CustomKind {
  id: string;
  name: string;
  /** what it's like, how it goes, or "" */
  note: string;
  /** cents it starts from, or null: not said */
  from: number | null;
  /** some it made before (src/server/photos.ts), the first its face */
  photos: string[];
  asks: CustomAsk[];
}
export interface CustomPlan {
  on: boolean;
  kinds: CustomKind[];
  /** the least days ahead, and the furthest day that may be asked for */
  lead: number;
  ahead: number;
  /** the days of the week one can be had, Sunday first */
  week: boolean[];
  /** days none can, whatever the week says ("2026-12-25") */
  shut: string[];
  /** the most it makes for a day; 0: as many as come */
  most: number;
  /** what a price usually asks for ahead, in percent; 0: nothing */
  deposit: number;
  pickup: boolean;
  delivery: boolean;
  /** where to come for it, or "" */
  address: string;
  /** 门牌 (T111): where exactly is told on its ticket, once it's agreed */
  exact?: true;
  /** what people should know before they ask */
  note: string;
}

export const CUSTOM_KINDS_MAX = 8;
export const CUSTOM_ASKS_MAX = 10;
export const CUSTOM_CHOICES_MAX = 16;
/** Pictures of its own work, for each kind. */
export const CUSTOM_PHOTOS_MAX = 9;
export const CUSTOM_PRICE_MAX = 5_000_000;
export const CUSTOM_LEAD_MAX = 60;
export const CUSTOM_AHEAD_MAX = 180;
export const CUSTOM_MOST_MAX = 99;
export const CUSTOM_SHUT_MAX = 60;
export const CUSTOM_NOTE_MAX = 300;
export const CUSTOM_ADDRESS_MAX = 120;
const ID_RE = /^[a-z0-9]{3,12}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const whole = (value: unknown, least: number, most: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= least && value <= most;

/** What's wrong with a plan as it was sent, for the shop's page to say. */
export type CustomPlanError = "bad" | "kinds" | "kindname" | "ask" | "choices" | "days" | "ways";

/** A plan as the shop's page sends it, checked; what's wrong when it doesn't hold. */
export function readCustomPlan(input: unknown): CustomPlan | CustomPlanError {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  if (typeof raw.on !== "boolean" || typeof raw.pickup !== "boolean" || typeof raw.delivery !== "boolean") return "bad";
  if (!raw.pickup && !raw.delivery) return "ways";
  if (!Array.isArray(raw.kinds) || !raw.kinds.length || raw.kinds.length > CUSTOM_KINDS_MAX) return "kinds";
  const kinds: CustomKind[] = [];
  for (const one of raw.kinds as unknown[]) {
    if (!one || typeof one !== "object") return "bad";
    const kind = one as Record<string, unknown>;
    if (typeof kind.id !== "string" || !ID_RE.test(kind.id) || kinds.some((other) => other.id === kind.id)) return "bad";
    const name = cleanLine(kind.name, 24);
    if (!name) return "kindname";
    if (kind.from !== null && !whole(kind.from, 0, CUSTOM_PRICE_MAX)) return "bad";
    const photos = kind.photos === undefined ? [] : kind.photos;
    if (!Array.isArray(photos) || photos.length > CUSTOM_PHOTOS_MAX || !photos.every((id): id is string => typeof id === "string" && PHOTO_RE.test(id))) return "bad";
    const asks = readAsks(kind.asks);
    if (typeof asks === "string") return asks;
    kinds.push({ id: kind.id, name, note: cleanLines(kind.note, CUSTOM_NOTE_MAX), from: (kind.from as number | null) || null, photos: [...new Set(photos)], asks });
  }
  if (!whole(raw.lead, 0, CUSTOM_LEAD_MAX) || !whole(raw.ahead, 1, CUSTOM_AHEAD_MAX) || raw.ahead < raw.lead) return "days";
  if (!Array.isArray(raw.week) || raw.week.length !== 7 || !raw.week.every((day) => typeof day === "boolean") || !raw.week.some(Boolean)) return "days";
  const shut = raw.shut === undefined ? [] : raw.shut;
  if (!Array.isArray(shut) || shut.length > CUSTOM_SHUT_MAX || !shut.every((day): day is string => typeof day === "string" && DAY_RE.test(day))) return "bad";
  if (!whole(raw.most, 0, CUSTOM_MOST_MAX) || !whole(raw.deposit, 0, 100)) return "bad";
  return {
    on: raw.on, kinds, lead: raw.lead, ahead: raw.ahead, week: raw.week as boolean[], shut: [...new Set(shut)].sort(), most: raw.most, deposit: raw.deposit,
    pickup: raw.pickup, delivery: raw.delivery, address: cleanLine(raw.address, CUSTOM_ADDRESS_MAX) ?? "", ...(raw.exact === true ? { exact: true as const } : {}), note: cleanLines(raw.note, CUSTOM_NOTE_MAX),
  };
}
function readAsks(input: unknown): CustomAsk[] | CustomPlanError {
  if (input === undefined) return [];
  if (!Array.isArray(input) || input.length > CUSTOM_ASKS_MAX) return "bad";
  const asks: CustomAsk[] = [];
  for (const one of input as unknown[]) {
    if (!one || typeof one !== "object") return "bad";
    const ask = one as Record<string, unknown>;
    if (typeof ask.id !== "string" || !ID_RE.test(ask.id) || asks.some((other) => other.id === ask.id)) return "bad";
    if (!(ASK_KINDS as readonly unknown[]).includes(ask.kind) || typeof ask.must !== "boolean") return "bad";
    const name = cleanLine(ask.name, 30);
    if (!name) return "ask";
    const choices: CustomChoice[] = [];
    if (ask.kind !== "text") {
      if (!Array.isArray(ask.choices) || !ask.choices.length || ask.choices.length > CUSTOM_CHOICES_MAX) return "choices";
      for (const raw of ask.choices as unknown[]) {
        const { name: said, add } = (raw ?? {}) as Record<string, unknown>;
        const choice = cleanLine(said, 30);
        // (told apart by their names: an answer names one)
        if (!choice || choices.some((other) => other.name === choice) || !whole(add, 0, CUSTOM_PRICE_MAX)) return "choices";
        choices.push({ name: choice, add });
      }
    }
    asks.push({ id: ask.id, kind: ask.kind as AskKind, name, must: ask.must, choices });
  }
  return asks;
}

/** A plan as the database keeps it (JSON, "" for none): the same rules, and none for one that doesn't hold. */
export function customPlanIn(kept: unknown): CustomPlan | null {
  if (typeof kept !== "string" || !kept) return null;
  try {
    const plan = readCustomPlan(JSON.parse(kept));
    return typeof plan === "string" ? null : plan;
  } catch {
    return null;
  }
}

/** Every picture a plan shows, for the server to see they're the shop's. */
export const customPhotos = (plan: Pick<CustomPlan, "kinds">): string[] => [...new Set(plan.kinds.flatMap((kind) => kind.photos))];

// ---------- a plan to start from ----------

/** 蛋糕, 花艺, 手作和饰品, 宴席和餐食, anything else: what a shop picks the first time, instead of an empty form (CustomSetup.tsx has the words, in the shop's language). */
export const CUSTOM_PRESETS = ["cake", "flowers", "craft", "feast", "other"] as const;
export type CustomPreset = (typeof CUSTOM_PRESETS)[number];
/** The numbers a trade starts from: how many days ahead, the deposit. */
export const PRESET_NUMBERS: Record<CustomPreset, { lead: number; deposit: number }> = { cake: { lead: 3, deposit: 50 }, flowers: { lead: 2, deposit: 50 }, craft: { lead: 7, deposit: 50 }, feast: { lead: 3, deposit: 30 }, other: { lead: 3, deposit: 0 } };

// ---------- days ----------


/** A day, and whether one can be had on it: open; "full", it makes no more for it; "shut", it makes none then; "soon", too close. */
export interface CustomDay {
  day: string;
  state: "open" | "full" | "shut" | "soon";
}
/** From today to as far ahead as it goes. `taken`: how many it has agreed to make for each day. */
export function customDays(plan: Pick<CustomPlan, "lead" | "ahead" | "week" | "shut" | "most">, taken: Readonly<Record<string, number>>, now: number): CustomDay[] {
  const today = vancouverDay(now);
  const shut = new Set(plan.shut);
  return Array.from({ length: plan.ahead + 1 }, (_, at): CustomDay => {
    const day = dayAfter(today, at);
    return { day, state: at < plan.lead ? "soon" : shut.has(day) || !plan.week[weekdayOf(day)] ? "shut" : plan.most && (taken[day] ?? 0) >= plan.most ? "full" : "open" };
  });
}
/** The days from today to that one (0: today, negative: behind). */
export const daysTo = (day: string, now: number): number => Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${vancouverDay(now)}T12:00:00Z`)) / 86_400_000);

// ---------- one asked for ----------

/** new: with the shop; quoted: it named a price; agreed: they said yes; making; ready; done: they have it; declined: the shop can't; cancelled: called off. */
export const CUSTOM_STATUSES = ["new", "quoted", "agreed", "making", "ready", "done", "declined", "cancelled"] as const;
export type CustomStatus = (typeof CUSTOM_STATUSES)[number];
/** Between yes and handed over: the ones a day has room for so many of. */
export const CUSTOM_TAKEN: readonly CustomStatus[] = ["agreed", "making", "ready", "done"];
export const customOver = (status: CustomStatus): boolean => status === "done" || status === "declined" || status === "cancelled";

/** A question as it was asked, and what they said. */
export interface CustomAnswer {
  name: string;
  value: string;
  add: number;
  /** said in their own words, not one of the shop's choices */
  own?: true;
}
export interface CustomQuote {
  /** cents, for all of it */
  price: number;
  /** cents of it ahead, or 0 */
  deposit: number;
  words: string;
  at: number;
  /** the last day it holds */
  until: string;
}
export interface CustomRequest {
  code: string;
  shopId: string;
  kind: string;
  /** the kind's name as it was then */
  what: string;
  answers: CustomAnswer[];
  /** what they have in mind */
  words: string;
  /** their pictures (kept apart from the shops': only the two of them see these), and any of the shop's own it should be like */
  photos: string[];
  like: string[];
  /** the day it's for, and the one they asked for (the shop may name another with its price) */
  day: string;
  askedDay: string;
  how: "pickup" | "delivery";
  address: string;
  name: string;
  phone: string;
  status: CustomStatus;
  quote: CustomQuote | null;
  /** when they said yes to it (ms), or null */
  agreedAt: number | null;
  /** the shop has the deposit, and all of it (ms), or null */
  depositAt: number | null;
  paidAt: number | null;
  /** 收过的钱 (T205): cents the shop had had when it priced it again, till its ticks say otherwise; none for most */
  got?: number | null;
  /** …and when it said that what was to go back to them has (ms), one that's called off */
  backAt?: number | null;
  /** a cancelled one: the shop called it off */
  byShop: boolean;
  /** why it was declined or called off, as the shop put it, or "" */
  why: string;
  rev: number;
  createdAt: number;
  updatedAt: number;
}
/** Something written on it by one of the two. */
export interface CustomNote {
  id: string;
  byShop: boolean;
  words: string;
  photos: string[];
  at: number;
}

export const CUSTOM_WORDS_MAX = 800;
export const CUSTOM_ANSWER_MAX = 120;
/** Their pictures, with it and with one note. */
export const CUSTOM_SENT_MAX = 6;
export const CUSTOM_NOTE_PHOTOS = 3;
export const CUSTOM_NOTES_MAX = 200;
export const CUSTOM_NOTE_WORDS = 500;
/** One number's at a shop that aren't over yet. */
export const CUSTOMS_PER_PHONE = 5;

/** What turns one away. */
export type CustomError = "bad" | "off" | "kind" | "answers" | "words" | "day" | "name" | "phone" | "address" | "many";

export interface NewCustom {
  kind: CustomKind;
  answers: CustomAnswer[];
  words: string;
  like: string[];
  day: string;
  how: "pickup" | "delivery";
  address: string;
  name: string;
  phone: string;
  phoneKey: string;
}

/** What someone asks for, against the shop's plan as it stands: `answers`, by each question's id, a choice's name, several, or words. `photos`: whether pictures come with it (then its words may be none). */
export function readCustom(input: unknown, plan: CustomPlan, taken: Readonly<Record<string, number>>, now: number): NewCustom | CustomError {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  if (!plan.on) return "off";
  const kind = plan.kinds.find((one) => one.id === raw.kind);
  if (!kind) return "kind";
  const sent = raw.answers && typeof raw.answers === "object" && !Array.isArray(raw.answers) ? (raw.answers as Record<string, unknown>) : {};
  const answers: CustomAnswer[] = [];
  for (const ask of kind.asks) {
    const value = sent[ask.id];
    if (ask.kind === "text") {
      const words = cleanLine(value, CUSTOM_ANSWER_MAX);
      if (words) answers.push({ name: ask.name, value: words, add: 0, own: true });
      else if (ask.must) return "answers";
      continue;
    }
    const picked = (Array.isArray(value) ? value : value === undefined || value === null || value === "" ? [] : [value]) as unknown[];
    if (ask.kind === "one" && picked.length > 1) return "answers";
    const chosen = ask.choices.filter((choice) => picked.includes(choice.name));
    // (one that isn't there any more: the shop changed its list meanwhile)
    if (chosen.length !== new Set(picked).size) return "answers";
    if (chosen.length) answers.push({ name: ask.name, value: chosen.map((choice) => choice.name).join("、"), add: chosen.reduce((sum, choice) => sum + choice.add, 0) });
    else if (ask.must) return "answers";
  }
  const words = cleanLines(raw.words, CUSTOM_WORDS_MAX);
  const like = Array.isArray(raw.like) ? kind.photos.filter((id) => (raw.like as unknown[]).includes(id)) : [];
  if (!words && !like.length && raw.photos !== true) return "words";
  const { day } = raw;
  if (typeof day !== "string" || customDays(plan, taken, now).find((one) => one.day === day)?.state !== "open") return "day";
  const how = raw.how === "delivery" ? "delivery" : "pickup";
  if (!plan[how]) return "bad";
  const address = how === "delivery" ? cleanLines(raw.address, 200) : "";
  if (how === "delivery" && !address) return "address";
  const name = cleanLine(raw.name, 40);
  if (!name) return "name";
  const phone = phoneDigits(raw.phone);
  if (!phone) return "phone";
  return { kind, answers, words, like, day, how, address, name, phone, phoneKey: phoneKey(phone) };
}

/** 记一单 (T84): one the shop writes down itself, agreed on WeChat, by phone or over the counter: it goes straight among the ones to be made. */
export interface WrittenCustom extends Omit<NewCustom, "answers" | "like"> {
  quote: CustomQuote;
  depositAt: number | null;
  paidAt: number | null;
}
/** …as its page sends it. The shop minds its own days, so any from today on will do; a number is only there for whoever left one. `got`: what the shop has of it already. */
export function readWritten(input: unknown, plan: CustomPlan, now: number): WrittenCustom | CustomError | "price" {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  const kind = plan.kinds.find((one) => one.id === raw.kind);
  if (!kind) return "kind";
  const name = cleanLine(raw.name, 40);
  if (!name) return "name";
  const { day } = raw;
  if (typeof day !== "string" || !DAY_RE.test(day) || !(daysTo(day, now) >= 0 && daysTo(day, now) <= CUSTOM_AHEAD_MAX)) return "day";
  if (!whole(raw.price, QUOTE_LEAST, CUSTOM_PRICE_MAX) || !whole(raw.deposit, 0, raw.price)) return "price";
  if (raw.got !== "none" && raw.got !== "deposit" && raw.got !== "all") return "bad";
  const phone = raw.phone === undefined || raw.phone === "" ? "" : phoneDigits(raw.phone);
  if (phone === null) return "phone";
  const how = raw.how === "delivery" ? "delivery" : "pickup";
  const { price, deposit, got } = raw;
  return {
    kind, words: cleanLines(raw.words, CUSTOM_WORDS_MAX), day, how, address: how === "delivery" ? cleanLines(raw.address, 200) : "", name, phone, phoneKey: phone && phoneKey(phone),
    quote: { price, deposit, words: "", at: now, until: day }, depositAt: got === "deposit" && deposit ? now : null, paidAt: got === "all" ? now : null,
  };
}

/** What it comes to at least: where it starts, and what the choices add; null where the shop says no price. */
export const customFrom = (kind: Pick<CustomKind, "from">, answers: readonly Pick<CustomAnswer, "add">[]): number | null => (kind.from === null ? null : kind.from + answers.reduce((sum, one) => sum + one.add, 0));

// ---------- what each of them does with it ----------

export type CustomMove =
  | { do: "quote"; price: number; deposit: number; words: string; days: number; /** another day, where the one they asked for won't do */ day?: string }
  | { do: "decline"; words: string }
  | { do: "agree"; price: number }
  | { do: "making" | "ready" | "done" | "back" }
  | { do: "deposit" | "paid"; on: boolean }
  | { do: "gaveback" } // what was to go back to them has: all of one that's called off, or what was too much
  | { do: "keep" } // …or nothing does, as the two of them said: a deposit for one they called off
  | { do: "cancel"; words: string };
export type CustomMoveError = "bad" | "state" | "price" | "day" | "gone";
export type CustomChange = Partial<Pick<CustomRequest, "status" | "quote" | "day" | "depositAt" | "paidAt" | "got" | "backAt" | "byShop" | "why">>;

/** The days a price may hold. */
export const QUOTE_DAYS = [1, 3, 7] as const;
export const QUOTE_LEAST = 100;

/** A move as it was sent: what each side may do, and what must come with it. null: nothing this knows. */
export function readCustomMove(input: unknown): CustomMove | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  switch (raw.do) {
    case "quote":
      if (!whole(raw.price, QUOTE_LEAST, CUSTOM_PRICE_MAX) || !whole(raw.deposit, 0, raw.price) || !(QUOTE_DAYS as readonly unknown[]).includes(raw.days)) return null;
      if (raw.day !== undefined && (typeof raw.day !== "string" || !DAY_RE.test(raw.day))) return null;
      return { do: "quote", price: raw.price, deposit: raw.deposit, words: cleanLines(raw.words, CUSTOM_NOTE_WORDS), days: raw.days as number, ...(raw.day ? { day: raw.day as string } : {}) };
    case "decline":
    case "cancel":
      return { do: raw.do, words: cleanLines(raw.words, 200) };
    case "agree":
      return whole(raw.price, QUOTE_LEAST, CUSTOM_PRICE_MAX) ? { do: "agree", price: raw.price } : null;
    case "making":
    case "ready":
    case "done":
    case "back":
    case "gaveback":
    case "keep":
      return { do: raw.do };
    case "deposit":
    case "paid":
      return typeof raw.on === "boolean" ? { do: raw.do, on: raw.on } : null;
    default:
      return null;
  }
}

const STEP_BACK: Partial<Record<CustomStatus, CustomStatus>> = { making: "agreed", ready: "making", done: "ready" };

/** What a move changes, or why it can't be done as things stand. `full`: that day has all it can take. */
export function moveCustom(one: CustomRequest, move: CustomMove, by: "shop" | "buyer", now: number, full = false): CustomChange | CustomMoveError {
  const { status } = one;
  if (move.do === "agree") {
    if (status !== "quoted" || !one.quote) return "state";
    // (the price they saw is the price they say yes to)
    if (move.price !== one.quote.price) return "price";
    // (said yes on WeChat: the shop writes it down for them, however late, and minds its own days)
    if (by === "shop") return { status: "agreed" };
    if (vancouverDay(now) > one.quote.until || daysTo(one.day, now) < 0) return "gone";
    return full ? "day" : { status: "agreed" };
  }
  if (by === "buyer") {
    // (once it's being made, calling it off is for the two of them to talk about)
    if (move.do === "cancel") return status === "new" || status === "quoted" || status === "agreed" ? { status: "cancelled", byShop: false, why: "" } : "state";
    return "bad";
  }
  switch (move.do) {
    case "quote": {
      if (status !== "new" && status !== "quoted" && status !== "agreed") return "state";
      const day = move.day ?? one.day;
      const ahead = daysTo(day, now);
      if (!(ahead >= 0 && ahead <= CUSTOM_AHEAD_MAX)) return "day";
      const last = dayAfter(vancouverDay(now), move.days);
      // (something was paid for it already: that's what they've paid, whatever its deposit is now)
      const got = customGot(one);
      const since = one.paidAt ?? one.depositAt ?? now;
      const paid = got ? { got, paidAt: got >= move.price ? since : null, depositAt: move.deposit && got >= move.deposit ? (one.depositAt ?? since) : null } : {};
      return { status: "quoted", day, quote: { price: move.price, deposit: move.deposit, words: move.words, at: now, until: last < day ? last : day }, ...paid };
    }
    case "decline":
      return status === "new" || status === "quoted" ? { status: "declined", why: move.words } : "state";
    case "cancel":
      return status === "agreed" || status === "making" || status === "ready" ? { status: "cancelled", byShop: true, why: move.words } : "state";
    case "making":
      return status === "agreed" ? { status: "making" } : "state";
    case "ready":
      return status === "agreed" || status === "making" ? { status: "ready" } : "state";
    case "done":
      return status === "agreed" || status === "making" || status === "ready" ? { status: "done" } : "state";
    case "back": {
      const before = STEP_BACK[status];
      return before ? { status: before } : "state";
    }
    case "deposit":
      return CUSTOM_TAKEN.includes(status) && one.quote?.deposit ? { depositAt: move.on ? now : null, got: null } : "state";
    case "paid":
      return CUSTOM_TAKEN.includes(status) ? { paidAt: move.on ? now : null, got: null } : "state";
    case "gaveback":
      return !customBack(one) ? "state" : GONE.includes(status) ? { backAt: now } : { got: null };
    case "keep":
      return GONE.includes(status) && customBack(one) ? { got: 0 } : "state";
    default:
      return "bad";
  }
}

/** A price still to be said yes to that doesn't hold any more. */
export const quoteOver = (one: Pick<CustomRequest, "status" | "quote">, now: number): boolean => one.status === "quoted" && !!one.quote && vancouverDay(now) > one.quote.until;
const GONE: readonly CustomStatus[] = ["declined", "cancelled"];
type Money = Pick<CustomRequest, "quote" | "depositAt" | "paidAt" | "got">;
/** What the shop has had of it, in cents: as its ticks say, or what was paid before it was priced again (T205). */
export const customGot = (one: Money): number => one.got ?? (!one.quote ? 0 : one.paidAt !== null ? one.quote.price : one.depositAt !== null ? one.quote.deposit : 0);
/** What's still to be paid. */
export const customOwed = (one: Money): number => (!one.quote || one.paidAt !== null ? 0 : Math.max(0, one.quote.price - customGot(one)));
/** What's to go back to them: all they paid for one that's called off, or what's too much where it's cheaper now; 0 once it has. */
export const customBack = (one: Money & Pick<CustomRequest, "status" | "backAt">): number =>
  one.backAt ? 0 : GONE.includes(one.status) ? customGot(one) : CUSTOM_TAKEN.includes(one.status) && one.quote ? Math.max(0, customGot(one) - one.quote.price) : 0;

/** Where one stands among the others at its shop: the ones waiting for its word first, then what's to be made, by the day it's for. */
export type CustomDesk = "answer" | "wait" | "make" | "over";
export const deskPart = (one: Pick<CustomRequest, "status">): CustomDesk => (one.status === "new" ? "answer" : one.status === "quoted" ? "wait" : customOver(one.status) ? "over" : "make");

/** A note as it's sent: words, or a picture, or both. */
export function readCustomNote(input: unknown): { words: string; photos: string[] } | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  const words = cleanLines(raw.words, CUSTOM_NOTE_WORDS);
  const photos = raw.photos === undefined ? [] : raw.photos;
  if (!Array.isArray(photos) || photos.length > CUSTOM_NOTE_PHOTOS || !photos.every((id): id is string => typeof id === "string" && PHOTO_RE.test(id))) return null;
  return words || photos.length ? { words, photos: [...new Set(photos)] } : null;
}

/** The phones told of one are kept with an order's (push_subs), under a name no order's code can be; so is a round of deliveries' stop at its door (T118). */
export const customRef = (code: string): string => `c:${code}`;
/** …and its code, from such a name; null for an order's. */
export const refCustom = (ref: string): string | null => (ref.startsWith("c:") ? ref.slice(2) : null);

/** 送货路线 (T118): to be brought to somebody's door: agreed to, not theirs yet. */
export const customToBring = (one: Pick<CustomRequest, "how" | "status">): boolean => one.how === "delivery" && (one.status === "agreed" || one.status === "making" || one.status === "ready");
/** …and by today: it's ready, or it was promised for today or before. (Next week's cake isn't in anybody's way yet.) */
export const customDue = (one: Pick<CustomRequest, "how" | "status" | "day">, today: string): boolean => customToBring(one) && (one.status === "ready" || one.day <= today);
/** What it is, for whoever hands it over: "生日蛋糕 · 8 寸 · 抹茶". What they wrote in their own words stays on its own page. */
export const customSaid = (one: Pick<CustomRequest, "what" | "answers">): string => [one.what, ...one.answers.filter((answer) => !answer.own).map((answer) => answer.value)].join(" · ");

// ---------- 示例店 ----------

/** An example shop answers a visitor's by itself, a few seconds after each step of theirs, so all of it can be seen in a minute: its price, then that it's being made, then that it's ready. null: nothing to do yet. */
export function exampleMove(one: Pick<CustomRequest, "status" | "createdAt" | "updatedAt">, price: number, percent: number, now: number, words: string): CustomMove | null {
  const since = now - (one.status === "new" ? one.createdAt : one.updatedAt);
  if (one.status === "new" && since > 6_000) return { do: "quote", price, deposit: Math.round((price * percent) / 100), words, days: 3 };
  if (one.status === "agreed" && since > 8_000) return { do: "making" };
  if (one.status === "making" && since > 12_000) return { do: "ready" };
  return null;
}

/** What someone in an example shop's list is called, and what they wrote: in the reader's language (CustomDesk.tsx has them), and left out where only the numbers count. */
export interface SampleWords {
  name: string;
  words: string;
  /** a note they left after it */
  note?: string;
}
const SAMPLES: { status: CustomStatus; /** the nth day one can be had */ at: number; hoursAgo: number; deposit?: true; paid?: true }[] = [
  { status: "new", at: 4, hoursAgo: 2 },
  { status: "new", at: 9, hoursAgo: 5 },
  { status: "making", at: 0, hoursAgo: 70, deposit: true },
  { status: "agreed", at: 2, hoursAgo: 30, deposit: true },
  { status: "quoted", at: 6, hoursAgo: 20 },
  { status: "ready", at: 0, hoursAgo: 96, deposit: true, paid: true },
];
export const SAMPLES_MADE = SAMPLES.length;
/** An example shop's requests, made up: one of each to see, its own pictures standing in for what people sent. Never kept: nobody's, and their codes are no order's. */
export function sampleCustoms(plan: CustomPlan, shopId: string, now: number, said: readonly SampleWords[] = []): { one: CustomRequest; notes: CustomNote[] }[] {
  const HOUR = 3_600_000;
  const open = customDays(plan, {}, now).filter((one) => one.state === "open");
  if (!open.length) return [];
  return SAMPLES.map(({ status, at, hoursAgo, deposit, paid }, n) => {
    const kind = plan.kinds[n % plan.kinds.length];
    const answers = kind.asks.flatMap((ask, i): CustomAnswer[] => {
      const choice = ask.choices[(n + i) % Math.max(1, ask.choices.length)];
      return choice ? [{ name: ask.name, value: choice.name, add: choice.add }] : [];
    });
    const price = (customFrom(kind, answers) ?? 6_800) + (n % 3) * 1_000;
    const createdAt = now - hoursAgo * HOUR;
    const { name = "", words = "", note } = said[n] ?? {};
    const shown = Math.max(1, kind.photos.length);
    return {
      one: {
        code: `S-${n + 1}`, shopId, kind: kind.id, what: kind.name, answers, words, photos: [], like: kind.photos.slice(n % shown, (n % shown) + 2),
        day: open[Math.min(at, open.length - 1)].day, askedDay: open[Math.min(at, open.length - 1)].day, how: plan.pickup ? "pickup" : "delivery", address: "", name, phone: `60455502${10 + n}`, status,
        quote: status === "new" ? null : { price, deposit: Math.round((price * plan.deposit) / 100), words: "", at: createdAt + 2 * HOUR, until: dayAfter(vancouverDay(now), 3) },
        agreedAt: status === "new" || status === "quoted" ? null : createdAt + 4 * HOUR, depositAt: deposit && plan.deposit ? createdAt + 5 * HOUR : null, paidAt: paid ? createdAt + 6 * HOUR : null, byShop: false, why: "", rev: 0, createdAt, updatedAt: createdAt,
      },
      notes: note ? [{ id: `S-${n + 1}`, byShop: false, words: note, photos: [], at: createdAt + HOUR }] : [],
    };
  });
}
