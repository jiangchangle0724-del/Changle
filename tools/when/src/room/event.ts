// One gathering: its days, who answered what, what was set, and who may change which part of it.
// Plain logic over a small store, so the tests run it without Cloudflare; the Durable Object in
// src/server/worker.ts wraps it, keeps the store in SQLite and tells the phones when it changes.
//
// Who is who: every phone makes its own key (32 random bytes) and sends it with each request. The
// room never keeps a key, only its SHA-256 fingerprint. A row can be changed only with the key it
// was made with. The phone that made the gathering is its host; another phone becomes one by
// giving the 6-digit admin code.
import { awakeHours, cleanPlaces } from "../engine/call";
import { cleanInvited, everyoneIn, INVITED_MAX } from "../engine/invited";
import { cleanTimes, isWhole, MIN_SPAN } from "../engine/minutes";
import { everyonesTime, leadingTime, type Tally } from "../engine/rank";
import { cleanAnswers, cleanDays, parseSlot, partRange, slotKey, slotsOf } from "../engine/slots";
import { cleanSpot, isNamed, type Spot } from "../engine/spot";
import { cleanText } from "../engine/text";
import { cleanStarts, startFits, startWindow } from "../engine/start";
import { billedAt, putOff, putSpot, putWho, tidyOnce, turnOf } from "../engine/weekly";
import type { Day, EventState, Grain, Here, OnTicket, Person, SlotKey } from "../engine/types";

export const MAX_PEOPLE = 40;
/**
 * A phone with the page open pings every 30 seconds. One not heard from for this long has gone
 * (out of signal, its battery flat) without saying goodbye, and isn't counted as watching.
 */
export const QUIET_MS = 75_000;
export const NAME_MAX = 16;
export const TITLE_MAX = 40;
/** A gathering and everything in it is deleted this long after it was made; one that is every week, this long after somebody last opened it (`stay`). */
export const KEEP_MS = 60 * 86_400_000;
/** (written down once a day at most) */
const STAY_MS = 86_400_000;
/** Wrong admin codes in a row before the gathering stops taking any for a while. */
export const ADMIN_TRIES = 5;
export const ADMIN_LOCK_MS = 3_600_000;
/** Phones that can manage one gathering. */
export const MAX_HOSTS = 8;
/** How many weeks on from the next one something can be said of one of them (a phone shows four). */
const WEEKS_ON = 8;

/** Where a ledger is and what opens it (算账), as 两清's phones make them. */
const LEDGER_ID = /^[A-Za-z0-9_-]{6,64}$/;
const LEDGER_KEY = /^[A-Za-z0-9_-]{22,128}$/;

export type Meta = Omit<EventState, "people" | "starts" | "seats" | "auto" | "spot" | "ledger"> & {
  /** the start times asked about (几点开始); a gathering that never asked has none */
  starts?: number[];
  /** how many there will be; a gathering whose host never said has none */
  seats?: number;
  /** the time sets itself once everyone's in, or at the deadline; not in a gathering whose host never asked for that */
  auto?: boolean;
  /** the deadline that has had its say already: it has it once (settleIfDue) */
  passed?: number;
  /** where it is (去哪儿); a gathering whose host never said has none */
  spot?: Spot;
  /** what was spent (算账): the ledger, with the key that opens it, which only the people in it are told */
  ledger?: OnTicket & { key: string };
  /** fingerprints of the keys of the phones that manage this gathering */
  hosts: string[];
  admin: { hash: string; salt: string; fails: number; lockedUntil: number };
};
export type Row = Person & { keyHash: string; joinedAt: number };

export interface Store {
  load(): { meta: Meta | null; rows: Row[] };
  saveMeta(meta: Meta): void;
  saveRow(row: Row): void;
  deleteRow(id: string): void;
  wipe(): void;
}

export type ErrorCode = "gone" | "exists" | "bad" | "name" | "full" | "forbidden" | "locked" | "wrong";
export type Fail = { ok: false; error: ErrorCode };
export type Ok<T = object> = { ok: true } & T;
const fail = (error: ErrorCode): Fail => ({ ok: false, error });

export type HostAction =
  /** `from` and `to`: part of it to the minute, in a gathering asked by the period (left out, or all of it: the slot itself) */
  | { do: "settle"; slot: SlotKey; from?: unknown; to?: unknown }
  | { do: "reopen" }
  /** every week at the time that was set, or no longer (engine/weekly.ts) */
  | { do: "weekly"; on: unknown }
  /** one of them, by how many weeks after the first it is: not on (这次不聚), or on after all */
  | { do: "off"; n: unknown; off: unknown }
  /** and somebody who said in the chat that they come to it, or don't */
  | { do: "who"; n: unknown; id: string; comes: unknown }
  /** ask everyone what time to start (几点开始): 2 to 5 times within the set time; [] stops asking */
  | { do: "starts"; times: unknown }
  /** set the start: one of those, or any time the set time allows */
  | { do: "start"; at: unknown }
  | { do: "edit"; title?: unknown; minPeople?: unknown; deadline?: unknown; invited?: unknown; /** how many there will be, the host too; 0 to say nothing of it again */ seats?: unknown; auto?: unknown; /** where it is, or the table in 随便 where that's being chosen (engine/spot.ts); null to say nothing of it again */ spot?: unknown; /** that place is where the next one is, and no other of those that are every week */ only?: unknown }
  | { do: "must"; id: string; must: boolean }
  /** fill in for someone (代填): a new row of that name without `id`; with it, one made this way before */
  | { do: "proxy"; id?: unknown; name: unknown; answers: unknown; times?: unknown }
  | { do: "remove"; id: string };

export class EventRoom {
  private meta: Meta | null;
  private rows: Map<string, Row>;

  constructor(private store: Store) {
    const { meta, rows } = store.load();
    this.meta = meta;
    this.rows = new Map([...rows].sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id)).map((r) => [r.id, r]));
  }

  get exists(): boolean {
    return this.meta !== null;
  }
  get expiresAt(): number | null {
    return this.meta?.expiresAt ?? null;
  }
  get title(): string | null {
    return this.meta?.title ?? null;
  }

  /** Make the gathering. `today` is the Vancouver day at `now`; `places`: a call between these (engine/call.ts). */
  create(input: { code: string; title: unknown; days: unknown; grain: unknown; places?: unknown; hostHash: string; adminHash: string; adminSalt: string; now: number; today: Day }): Ok | Fail {
    if (this.meta) return fail("exists");
    const title = cleanText(input.title, TITLE_MAX);
    const days = cleanDays(input.days, input.today);
    // "half" is still taken from a page opened before the periods came in (2026-11-14)
    const grain: Grain | null = input.grain === "periods" || input.grain === "day" || input.grain === "half" ? input.grain : null;
    if (!title || !days || !grain) return fail("bad");
    // the hours when everyone in those places is awake are worked out once, here, so every phone asks about the same ones
    const places = grain === "periods" ? cleanPlaces(input.places) : [];
    this.meta = {
      code: input.code,
      title,
      days,
      grain,
      createdAt: input.now,
      expiresAt: input.now + KEEP_MS,
      deadline: null,
      invited: [],
      minPeople: 1,
      settled: null,
      ...(places.length > 0 ? { places, hours: awakeHours(places, days) } : {}),
      v: 1,
      hosts: [input.hostHash],
      admin: { hash: input.adminHash, salt: input.adminSalt, fails: 0, lockedUntil: 0 },
    };
    this.store.saveMeta(this.meta);
    return { ok: true };
  }

  /** What every phone is shown; null when there is no such gathering (never made, or deleted). */
  state(): EventState | null {
    if (!this.meta) return null;
    const { hosts: _hosts, admin: _admin, passed: _passed, ledger, ...shown } = this.meta;
    // a gathering made before the list came in (2026-11-14) has none
    return { ...shown, invited: shown.invited ?? [], seats: shown.seats ?? 0, auto: shown.auto ?? false, starts: shown.starts ?? [], spot: shown.spot ?? null, ledger: ledger ? (({ key: _key, ...told }) => told)(ledger) : null, people: [...this.rows.values()].map(({ keyHash: _key, joinedAt: _joined, ...person }) => person) };
  }

  isHost(keyHash: string | null): boolean {
    return !!keyHash && !!this.meta?.hosts.includes(keyHash);
  }

  /** The id of the row this key made, if it made one. */
  rowOf(keyHash: string | null): string | null {
    if (!keyHash) return null;
    for (const row of this.rows.values()) if (row.keyHash === keyHash) return row.id;
    return null;
  }

  /** The key a phone goes by here: the one it comes with; or, where nobody has that one, the one it had (`was`) before its browser cleared it, and doesn't have back yet (src/server/phone.ts). */
  private known(keyHash: string | null, was: string | null): string | null {
    return this.rowOf(keyHash) || this.isHost(keyHash) ? keyHash : (was ?? keyHash);
  }

  /**
   * Who has the page open, as the phone with key `you` is told it: everyone else whose phone was
   * heard from in the last QUIET_MS. A phone with the page open twice counts once. A phone with a
   * row is shown by that row; one without is counted, and said to be a host's when it is one.
   */
  here(watching: readonly { key: string; seen: number }[], you: string | null, now: number): Here {
    const keys = new Set(watching.filter((w) => w.key !== you && now - w.seen <= QUIET_MS).map((w) => w.key));
    const rows = new Set<string>();
    let others = 0;
    let host = false;
    for (const key of keys) {
      const id = this.rowOf(key);
      if (id) rows.add(id);
      else if (!host && this.isHost(key)) host = true;
      else others += 1;
    }
    // in the order people joined, as everywhere on the page
    return { at: now, ids: [...this.rows.keys()].filter((id) => rows.has(id)), others, host };
  }

  /**
   * Save someone's own row: their name and their answers. The first save makes the row. A row is
   * changed only with the key that made it; a key has one row.
   */
  saveMine(input: { id?: unknown; keyHash: string; newId: () => string; name: unknown; answers: unknown; times?: unknown; now: number }): Ok<{ id: string; fresh: boolean }> | Fail {
    const meta = this.meta;
    if (!meta) return fail("gone");
    const name = cleanText(input.name, NAME_MAX);
    if (!name) return fail("name");
    const answers = cleanAnswers(input.answers, new Set(slotsOf(meta.days, meta.grain, meta.hours)));
    const times = cleanTimes(input.times, answers, meta.grain, meta.hours);
    const mine = this.rowOf(input.keyHash);
    if (typeof input.id === "string" && this.rows.has(input.id) && input.id !== mine) return fail("forbidden");
    let row = mine ? this.rows.get(mine)! : null;
    const fresh = !row;
    if (!row) {
      if (this.rows.size >= MAX_PEOPLE) return fail("full");
      let id = input.newId();
      while (this.rows.has(id)) id = input.newId();
      row = { id, name, must: false, proxy: false, answers, at: input.now, keyHash: input.keyHash, joinedAt: input.now };
      this.rows.set(id, row);
    } else {
      row.name = name;
      row.answers = answers;
      row.at = input.now;
    }
    // only the slots someone is free for part of carry a time
    if (Object.keys(times).length) row.times = times;
    else delete row.times;
    this.store.saveRow(row);
    this.settleIfFull(input.now);
    this.bump();
    return { ok: true, id: row.id, fresh };
  }

  /** Something only a host's phone may do. `newId` names a row filled in for someone; its id comes back. */
  hostAct(keyHash: string | null, action: HostAction, now: number, newId: () => string = () => Math.random().toString(36).slice(2, 12)): Ok<{ id?: string }> | Fail {
    const meta = this.meta;
    if (!meta) return fail("gone");
    if (!this.isHost(keyHash)) return fail("forbidden");
    let made: string | undefined;
    switch (action?.do) {
      case "settle": {
        const at = slotsOf(meta.days, meta.grain, meta.hours).indexOf(action.slot);
        if (at < 0) return fail("bad");
        const { day, part } = parseSlot(action.slot)!;
        const range = partRange(meta.grain, part, meta.hours);
        // (another day than one that was every week began on, or had stopped at)
        const other = meta.settled && slotKey(meta.settled.day, meta.settled.part) !== action.slot;
        if (!range || (action.from === undefined && action.to === undefined)) {
          meta.settled = { day, part, at: now };
          if (other) this.afresh();
          this.stopAsking();
          break;
        }
        const { from, to } = action;
        if (!Number.isInteger(from) || !Number.isInteger(to)) return fail("bad");
        const [f, t] = [from as number, to as number];
        if (f < range[0] || t > range[1] || t - f < MIN_SPAN) return fail("bad");
        // the whole period is the slot itself: no minutes, as with an answer
        meta.settled = isWhole([f, t], range) ? { day, part, at: now } : { day, part, at: now, from: f, to: t };
        if (other) this.afresh();
        this.stopAsking();
        break;
      }
      case "weekly": {
        const next = turnOf(meta, now);
        if (!next || typeof action.on !== "boolean") return fail("bad");
        delete meta.weekly;
        delete meta.weeks;
        if (action.on) {
          meta.weekly = true;
          meta.expiresAt = now + KEEP_MS;
          // (a table in 随便 is where the one that was set eats, not every one of them)
          if (meta.spot && !isNamed(meta.spot)) this.put(putSpot({ spot: null, once: meta.once }, next.n, meta.spot), now);
        } else if (next.n > 0) meta.weeks = next.n; // the one that is next is the last
        break;
      }
      case "off": {
        const n = this.oneOf(action.n, now);
        if (n === null || typeof action.off !== "boolean" || !meta.weekly) return fail("bad");
        this.put({ once: putOff(meta.once, n, action.off) }, now);
        break;
      }
      case "who": {
        const n = this.oneOf(action.n, now);
        if (n === null || typeof action.comes !== "boolean" || !this.rows.has(action.id)) return fail("bad");
        this.put({ once: putWho(meta.once, n, action.id, action.comes) }, now);
        break;
      }
      case "reopen":
        meta.settled = null;
        delete meta.weekly;
        delete meta.weeks;
        delete meta.once;
        // chosen again by hand: it doesn't set itself at the next answer
        meta.auto = false;
        this.stopAsking();
        break;
      case "starts": {
        const times = cleanStarts(action.times, startWindow(meta.grain, meta.settled, meta.hours));
        if (!times) return fail("bad");
        meta.starts = times;
        // a vote for a time still asked about stands
        this.keepVotes(times);
        break;
      }
      case "start": {
        if (!meta.settled || !startFits(action.at, startWindow(meta.grain, meta.settled, meta.hours))) return fail("bad");
        // within a time set to the minute it moves the start; on a whole period it says when it starts
        meta.settled = { ...meta.settled, from: action.at };
        this.stopAsking();
        break;
      }
      case "edit": {
        if (action.title !== undefined) {
          const title = cleanText(action.title, TITLE_MAX);
          if (!title) return fail("bad");
          meta.title = title;
        }
        if (action.minPeople !== undefined) {
          const n = action.minPeople;
          if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > MAX_PEOPLE) return fail("bad");
          meta.minPeople = n;
        }
        if (action.deadline !== undefined) {
          const d = action.deadline;
          if (d !== null && (typeof d !== "number" || !Number.isFinite(d) || d <= now || d > meta.expiresAt)) return fail("bad");
          meta.deadline = d === null ? null : Math.floor(d as number);
        }
        if (action.invited !== undefined) {
          const invited = cleanInvited(action.invited, NAME_MAX, INVITED_MAX);
          if (!invited) return fail("bad");
          meta.invited = invited;
        }
        if (action.seats !== undefined) {
          const n = action.seats;
          // one person needs no date
          if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n === 1 || n > MAX_PEOPLE) return fail("bad");
          meta.seats = n;
        }
        if (action.auto !== undefined) {
          meta.auto = action.auto === true;
          // turned on when the deadline has gone by: that one is over, and it waits for everyone only
          if (meta.auto && meta.deadline !== null && meta.deadline <= now) meta.passed = meta.deadline;
        }
        if (action.spot !== undefined) {
          const spot = action.spot === null ? null : cleanSpot(action.spot);
          if (!spot && action.spot !== null) return fail("bad");
          const had = { spot: meta.spot ?? null, once: meta.once };
          const next = turnOf(meta, now)?.n ?? 0;
          // (what isn't every week, or no longer, has the one place)
          this.put(meta.weekly ? putSpot(had, next, spot, action.only === true) : { spot, once: putSpot(had, next, null).once }, now);
        }
        break;
      }
      case "must": {
        const row = this.rows.get(action.id);
        if (!row) return fail("bad");
        row.must = action.must === true;
        this.store.saveRow(row);
        break;
      }
      case "proxy": {
        // a row no phone holds the key to: only a host changes it, and a host changes no other row
        const name = cleanText(action.name, NAME_MAX);
        if (!name) return fail("name");
        const answers = cleanAnswers(action.answers, new Set(slotsOf(meta.days, meta.grain, meta.hours)));
        const times = cleanTimes(action.times, answers, meta.grain, meta.hours);
        let row: Row;
        if (action.id === undefined) {
          if (this.rows.size >= MAX_PEOPLE) return fail("full");
          let id = newId();
          while (this.rows.has(id)) id = newId();
          row = { id, name, must: false, proxy: true, answers, at: now, keyHash: "", joinedAt: now };
          this.rows.set(id, row);
        } else {
          const had = typeof action.id === "string" ? this.rows.get(action.id) : undefined;
          if (!had) return fail("bad");
          if (!had.proxy) return fail("forbidden");
          row = had;
          row.name = name;
          row.answers = answers;
          row.at = now;
        }
        if (Object.keys(times).length) row.times = times;
        else delete row.times;
        this.store.saveRow(row);
        made = row.id;
        break;
      }
      case "remove": {
        if (!this.rows.delete(action.id)) return fail("bad");
        this.store.deleteRow(action.id);
        this.put({ once: meta.once }, now, action.id);
        break;
      }
      default:
        return fail("bad");
    }
    this.settleIfFull(now);
    this.bump();
    return made ? { ok: true, id: made } : { ok: true };
  }

  /**
   * Of the start times the host is asking about (几点开始), the ones that suit this phone's person.
   * Times not asked about are left out; it takes a row (a name) to say.
   */
  vote(keyHash: string, starts: unknown): Ok | Fail {
    const meta = this.meta;
    if (!meta) return fail("gone");
    const asked = meta.starts ?? [];
    if (!meta.settled || asked.length === 0 || !Array.isArray(starts)) return fail("bad");
    const id = this.rowOf(keyHash);
    if (!id) return fail("name");
    const row = this.rows.get(id)!;
    const chosen = asked.filter((at) => starts.includes(at));
    if (chosen.length) row.starts = chosen;
    else delete row.starts;
    this.store.saveRow(row);
    this.bump();
    return { ok: true };
  }

  /**
   * Whoever holds this phone comes to one of those that are every week, or doesn't, whatever they do
   * otherwise. It takes a row (a name) to say.
   */
  come(keyHash: string, input: { n?: unknown; comes?: unknown }, now: number): Ok | Fail {
    const meta = this.meta;
    if (!meta) return fail("gone");
    const n = this.oneOf(input.n, now);
    if (n === null || typeof input.comes !== "boolean") return fail("bad");
    const id = this.rowOf(keyHash);
    if (!id) return fail("name");
    this.put({ once: putWho(meta.once, n, id, input.comes) }, now);
    this.bump();
    return { ok: true };
  }

  /** One of those that are every week about which something can be said now: from the last there was (its bill goes by who was there) to a while from now. In one that no longer is, the last of them. */
  private oneOf(n: unknown, now: number): number | null {
    const meta = this.meta!;
    const next = turnOf(meta, now)?.n;
    if (next === undefined || !Number.isInteger(n)) return null;
    const at = n as number;
    if (!meta.weekly) return at === next ? at : null;
    // (those before the next one that are off are among them: they can be put back on)
    const last = turnOf({ ...meta, once: undefined }, now)!.n - 1;
    return at >= Math.max(0, last) && at <= next + WEEKS_ON ? at : null;
  }

  /** What changes about the place, or about one of them (`gone`: somebody isn't in any of them now). What was one's own two weeks ago and more is let go of with it. */
  private put({ spot, once }: Partial<Pick<EventState, "spot" | "once">>, now: number, gone?: string): void {
    const meta = this.meta!;
    if (spot) meta.spot = spot;
    else if (spot === null) delete meta.spot;
    const kept = tidyOnce(once, (turnOf({ ...meta, once: undefined }, now)?.n ?? 0) - 2, gone);
    if (kept) meta.once = kept;
    else delete meta.once;
  }
  /** Another day is a first one: nothing said of the weeks after the one before holds any more. */
  private afresh(): void {
    delete this.meta!.weeks;
    delete this.meta!.once;
  }

  /**
   * 算账: someone who was there has started a ledger for it in 两清, and everyone's ticket says so. Where
   * it is and what opens it is for the people in it only (`ledgerFor`): the gathering's own link may have
   * gone further than the table. One is enough, so another is refused; unless this one can't be opened any
   * more (deleted, or its owner changed the key), which someone in it says with `instead`. Where it is every
   * week each of them has its own: the one on now, or the one that has just been.
   */
  putLedger(keyHash: string, input: { id?: unknown; key?: unknown; people?: unknown; instead?: unknown }, now: number, was: string | null = null): Ok | Fail {
    const meta = this.meta;
    if (!meta) return fail("gone");
    const from = this.known(keyHash, was);
    const by = this.rowOf(from);
    if (!by && !this.isHost(from)) return fail("forbidden");
    const { id, key } = input;
    if (!meta.settled || typeof id !== "string" || !LEDGER_ID.test(id) || typeof key !== "string" || !LEDGER_KEY.test(key) || !Array.isArray(input.people)) return fail("bad");
    // the same one again: the answer to the first time was lost on the way
    if (meta.ledger?.id === id && meta.ledger.key === key) return { ok: true };
    const n = billedAt(meta, now);
    if (meta.ledger && (meta.ledger.n ?? 0) === n && !(input.instead === true && by && meta.ledger.people.includes(by))) return fail("exists");
    // whoever isn't one of the gathering's own (added in 两清) comes in by the ledger's own invitation
    const people = [...new Set([...(by ? [by] : []), ...(input.people as unknown[])])].filter((p): p is string => typeof p === "string" && this.rows.has(p));
    meta.ledger = { id, key, by, people, at: now, ...(n > 0 ? { n } : {}) };
    this.bump();
    return { ok: true };
  }

  /** What opens the ledger on the ticket, for someone who is in it. */
  ledgerFor(keyHash: string | null, was: string | null = null): Ok<{ id: string; key: string }> | Fail {
    if (!this.meta) return fail("gone");
    const { ledger } = this.meta;
    const row = this.rowOf(this.known(keyHash, was));
    return ledger && row && ledger.people.includes(row) ? { ok: true, id: ledger.id, key: ledger.key } : fail("forbidden");
  }

  /** Each vote keeps only the times still asked about. */
  private keepVotes(asked: readonly number[]): void {
    for (const row of this.rows.values()) {
      if (!row.starts) continue;
      const kept = row.starts.filter((at) => asked.includes(at));
      if (kept.length === row.starts.length) continue;
      if (kept.length) row.starts = kept;
      else delete row.starts;
      this.store.saveRow(row);
    }
  }

  /** 坐满就自动定: everyone the host means to ask is in, and there's a time all of them are free. */
  private settleIfFull(now: number): void {
    const meta = this.meta!;
    if (!meta.auto || meta.settled) return;
    const state = this.state()!;
    const time = everyoneIn(state, state.people) ? everyonesTime(state, now) : null;
    if (time) this.settleAt(time, now);
  }

  /** When the time sets itself by the clock (到点就自动定): the deadline, where the host asked for that, until it has come once. */
  get dueAt(): number | null {
    const m = this.meta;
    return m?.auto && !m.settled && m.deadline !== null && m.passed !== m.deadline ? m.deadline : null;
  }

  /**
   * The deadline has come and someone never answered: the best time as things stand is set, the one
   * the page shows over the table. Where there's nothing to go by (one answer, or no time that will
   * do) it stays open, for the host. True when a time was set.
   */
  settleIfDue(now: number): boolean {
    const due = this.dueAt;
    if (due === null || now < due) return false;
    this.meta!.passed = due;
    const state = this.state()!;
    const time = state.people.length >= 2 ? leadingTime(state, now) : null;
    if (time) this.settleAt(time, now);
    this.bump();
    return time !== null;
  }

  private settleAt({ day, part, meet }: Tally, now: number): void {
    this.meta!.settled = { day, part, at: now, ...(meet ? { from: meet.from, to: meet.to } : {}) };
  }

  /** The time set again, or not set: what time to start is asked afresh, if at all. */
  private stopAsking(): void {
    if (this.meta) this.meta.starts = [];
    this.keepVotes([]);
  }

  /** The salt to fingerprint a typed admin code with, or why no code is being taken right now. */
  adminSalt(now: number): Ok<{ salt: string }> | Fail {
    if (!this.meta) return fail("gone");
    if (this.meta.admin.lockedUntil > now) return fail("locked");
    return { ok: true, salt: this.meta.admin.salt };
  }

  /**
   * A phone gives the admin code (already fingerprinted with the salt) to become a host. Five wrong
   * codes in a row and the gathering takes none for an hour.
   */
  claim(input: { adminHash: string; keyHash: string; now: number }): Ok | Fail {
    const meta = this.meta;
    if (!meta) return fail("gone");
    const admin = meta.admin;
    if (admin.lockedUntil > input.now) return fail("locked");
    if (input.adminHash !== admin.hash) {
      admin.fails += 1;
      if (admin.fails >= ADMIN_TRIES) {
        admin.fails = 0;
        admin.lockedUntil = input.now + ADMIN_LOCK_MS;
      }
      this.store.saveMeta(meta);
      return fail(admin.lockedUntil > input.now ? "locked" : "wrong");
    }
    admin.fails = 0;
    if (!meta.hosts.includes(input.keyHash)) {
      // the newest phones stay; the phone that made the gathering always does
      if (meta.hosts.length >= MAX_HOSTS) meta.hosts.splice(1, 1);
      meta.hosts.push(input.keyHash);
    }
    this.store.saveMeta(meta);
    return { ok: true };
  }

  /** Somebody has opened it: the 60 days of one that is every week start again. */
  stay(now: number): void {
    const meta = this.meta;
    if (!meta?.weekly || meta.expiresAt > now + KEEP_MS - STAY_MS) return;
    meta.expiresAt = now + KEEP_MS;
    this.store.saveMeta(meta);
  }

  /** Delete everything (the 60 days are up). */
  wipe(): void {
    this.store.wipe();
    this.meta = null;
    this.rows.clear();
  }

  private bump(): void {
    if (!this.meta) return;
    this.meta.v += 1;
    this.store.saveMeta(this.meta);
  }
}

/** A store in memory, for the tests and for running the rules anywhere. */
export function memoryStore(): Store & { meta: Meta | null; rows: Map<string, Row> } {
  const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
  const self = {
    meta: null as Meta | null,
    rows: new Map<string, Row>(),
    load: () => ({ meta: self.meta ? copy(self.meta) : null, rows: [...self.rows.values()].map(copy) }),
    saveMeta(meta: Meta) {
      self.meta = copy(meta);
    },
    saveRow(row: Row) {
      self.rows.set(row.id, copy(row));
    },
    deleteRow(id: string) {
      self.rows.delete(id);
    },
    wipe() {
      self.meta = null;
      self.rows.clear();
    },
  };
  return self;
}
