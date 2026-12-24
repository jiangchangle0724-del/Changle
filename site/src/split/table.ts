/**
 * What another of changle.ca's tools hands to 两清. 约时间 does (tools/when, 算账), once a gathering has
 * begun: everyone who was there goes into a ledger without anybody typing a name, and the gathering's
 * ticket then says what was spent and who owes what, with a way in for each of them.
 *
 * The two are at one address, so what goes across stays on the phone, in the tab's own storage, until the
 * page that opens next is up. Names in a link would stay in the browser's history, and go along wherever
 * the link was sent.
 *
 *   Table   a ledger to start: these people in it, and 记一笔 open (FromTable.tsx)
 *   Seat    a ledger that is there already, to open as this one of its people (LedgerPage.tsx)
 *
 * What goes back, to 约时间's server, is tables.ts. Nothing here touches the screen or the network, and
 * 约时间's pages use this file as it is, so the two can't disagree on it. Tests: tests/split-table.test.ts.
 */
import type { Lang } from "../i18n";
import { MAX_MEMBERS, type Ledger } from "./core";
import { NAME_MAX, tidy } from "./ops";

export type Table = {
  /** the gathering's code: where its ticket is */
  code: string;
  /** this phone's key for the gathering: only someone who was there puts a ledger on its ticket */
  key: string;
  /** what it was called; the ledger is called that too */
  name: string;
  /** the day it was on ("2026-12-26"), which is the day of what is recorded first */
  day: string;
  /**
   * everyone who was there, by the gathering's own id for each. They keep it as their id in the
   * ledger, so the ticket knows which of its people is which of the ledger's.
   */
  people: { id: string; name: string }[];
  /** which of them this phone's owner is */
  me: string;
  /** the ledger on its ticket can't be opened any more (deleted, or under another key since): this one is to stand there instead */
  instead?: boolean;
  /** what the ticket was being read in: 两清 goes on in it */
  lang?: Lang;
};

/** `view`: 结清 first, for someone who comes to pay; or 记一笔, for one more expense of that day (`day`), and then back to the ticket. */
export type Seat = { ledger: string; me: string; view?: "settle" | "add"; day?: string; lang?: Lang };

const TABLE = "changle.split.table";
const SEAT = "changle.split.seat";
/** Where this phone keeps its ledgers. Written by store.ts, which says what is in it. */
export const HELD = "changle.split.v2";
/** Handed over and not taken for this long (the page never opened): let go of. */
const FRESH_MS = 5 * 60_000;

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const CODE = /^[a-z0-9]{8}$/;
const KEY = /^[A-Za-z0-9_-]{43}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isText = (x: unknown): x is string => typeof x === "string";
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

const spoken = (x: unknown): { lang?: Lang } => (x === "zh" || x === "en" ? { lang: x } : {});

/** Something for the next page; false where the browser keeps nothing. */
function hand(as: string, what: object, now: number): boolean {
  try {
    sessionStorage.setItem(as, JSON.stringify({ ...what, at: now }));
    return true;
  } catch {
    return false;
  }
}
/** What the page before left. It is only read: React may draw a page more than once before it is up. */
function read(as: string, now: number): Record<string, unknown> | null {
  try {
    const left: unknown = JSON.parse(sessionStorage.getItem(as) ?? "null");
    return isRecord(left) && typeof left.at === "number" && Math.abs(now - left.at) < FRESH_MS ? left : null;
  } catch {
    return null;
  }
}
/** The page is up: what was left for it is taken, and isn't there a second time. */
function taken(as: string): void {
  try {
    sessionStorage.removeItem(as);
  } catch {
    // nothing is kept, so nothing is left either
  }
}
export const tableTaken = () => taken(TABLE);
export const seatTaken = () => taken(SEAT);

/** The page to open next, once a table has been handed over. */
export const SPLIT = "/split";
export const handTable = (table: Table, now = Date.now()): boolean => hand(TABLE, table, now);

/**
 * Everyone's name as a ledger takes it: no longer than one there may be, and each their own (a
 * gathering can have two called 小王; the second is 小王 2 from here on).
 */
export function apart(people: readonly { id: string; name: string }[]): { id: string; name: string }[] {
  const taken = new Set<string>();
  const out: { id: string; name: string }[] = [];
  for (const p of people) {
    const name = tidy(p.name, NAME_MAX);
    if (!name || out.some((o) => o.id === p.id)) continue;
    let own = name;
    for (let n = 2; taken.has(own.toLowerCase()); n++) own = `${tidy(name, NAME_MAX - 1 - String(n).length)} ${n}`;
    taken.add(own.toLowerCase());
    out.push({ id: p.id, name: own });
  }
  return out;
}

/** The table handed over, for the page that opens; null when there is none, or it isn't one. You come first, and no more come than a ledger takes. */
export function tableHere(now = Date.now()): Table | null {
  const t = read(TABLE, now);
  if (!t || !isText(t.code) || !CODE.test(t.code) || !isText(t.key) || !KEY.test(t.key) || !isText(t.name) || !t.name.trim() || !isText(t.day) || !DAY.test(t.day) || !isText(t.me) || !Array.isArray(t.people)) return null;
  const people = (t.people as unknown[]).flatMap((p) => (isRecord(p) && isText(p.id) && ID.test(p.id) && isText(p.name) ? [{ id: p.id, name: p.name }] : []));
  const me = people.find((p) => p.id === t.me);
  if (!me) return null;
  return { code: t.code, key: t.key, name: t.name, day: t.day, me: me.id, people: apart([me, ...people.filter((p) => p !== me)]).slice(0, MAX_MEMBERS), ...(t.instead === true ? { instead: true } : {}), ...spoken(t.lang) };
}

export const handSeat = (seat: Seat, now = Date.now()): boolean => hand(SEAT, seat, now);
/** Whose seat to open this ledger at, and which of its views first; null when nobody said. */
export function seatHere(ledger: string, now = Date.now()): Seat | null {
  const s = read(SEAT, now);
  if (!s || s.ledger !== ledger || !isText(s.me) || !ID.test(s.me)) return null;
  return { ledger, me: s.me, ...(s.view === "settle" || s.view === "add" ? { view: s.view } : {}), ...(isText(s.day) && DAY.test(s.day) ? { day: s.day } : {}), ...spoken(s.lang) };
}

/**
 * A ledger as this phone holds it, for the ticket: the key it opens it with (its owner may have changed
 * it since), and the ledger as the server last said it was. Null when it isn't on this phone.
 */
export function heldHere(ledger: string): { key: string; ledger: Ledger } | null {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(HELD) ?? "null");
    const all = isRecord(kept) && Array.isArray(kept.held) ? (kept.held as unknown[]) : [];
    const it = all.find((h) => isRecord(h) && h.made === true && isText(h.key) && isRecord(h.server) && h.server.id === ledger) as { key: string; server: Ledger } | undefined;
    return it && Array.isArray(it.server.members) && Array.isArray(it.server.entries) ? { key: it.key, ledger: it.server } : null;
  } catch {
    return null;
  }
}
