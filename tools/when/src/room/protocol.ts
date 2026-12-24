// What the phone pages and the server say to each other. Every request carries the phone's own
// key for this gathering in the `x-when-key` header (src/room/event.ts says what a key is for).
import type { Answers, Day, EventState, Grain, Here, Times } from "../engine/types";
import type { ErrorCode, HostAction } from "./event";

export const KEY_HEADER = "x-when-key";

/** Where a gathering's page has the gathering itself (a Given, as JSON) when a browser opens it: the id of that element. */
export const GIVEN = "given";
/** `me` and `host`: what this phone is to it, where the server knows the phone by its cookie (src/server/phone.ts). */
export type Given = { state: EventState } & Partial<Pick<Snapshot, "me" | "host">>;

/**
 * The first thing a phone says over the WebSocket, once it is open: which key is its own, so the
 * others can be told who has the page open. (A browser can't send a header with a WebSocket, and
 * a key never goes in an address, where it would be logged.)
 */
export type Hello = { t: "hi"; key: string };

/** POST /when/api/events. `places`: a call between these cities (engine/call.ts), by the world clock's ids. */
export type CreateBody = { title: string; days: Day[]; grain: Grain; places?: string[] };
/** The admin code is shown once, here, and never again. */
export type Created = { code: string; adminCode: string; state: EventState };

/** GET /when/api/e/<code> */
export type Snapshot = {
  state: EventState;
  /** this phone manages the gathering */
  host: boolean;
  /** this phone's own row, if it has made one */
  me: string | null;
  /** who else has the page open right now */
  here: Here;
  /** the key this phone had here before it lost what it kept (src/server/phone.ts): its own again from now on */
  key?: string;
};

/** POST /when/api/e/<code>/me */
export type SaveBody = { id?: string; name: string; answers: Answers; times?: Times };
export type Saved = { id: string; state: EventState };

/** POST /when/api/e/<code>/host */
export type HostBody = HostAction;
/** `id`: the row just filled in for someone (代填) */
export type Hosted = { state: EventState; id?: string };

/** POST /when/api/e/<code>/start: the start times asked about that suit this phone's person (几点开始) */
export type VoteBody = { starts: number[] };
export type Voted = { state: EventState };

/** POST /when/api/e/<code>/come: whether this phone's person comes to one of those that are every week, by how many weeks after the first it is */
export type ComeBody = { n: number; comes: boolean };
export type Came = { state: EventState };

/**
 * 算账. GET /when/api/e/<code>/ledger: where the ledger on the ticket is, and what opens it, for the people
 * in it. POST puts one there (site/src/split/tables.ts does, from 两清's page, once something is recorded
 * in it): who is in it, by their row here; `instead` of one that can't be opened any more.
 */
export type LedgerWay = { id: string; key: string };
export type LedgerBody = LedgerWay & { people: string[]; instead?: boolean };
export type LedgerPut = { state: EventState };

/** POST /when/api/e/<code>/claim */
export type ClaimBody = { adminCode: string };
export type Claimed = { host: true };

/** An answer that isn't the thing asked for: `limit` is today's allowance used up, `notfound` no such gathering. */
export type ApiError = { error: ErrorCode | "limit" | "notfound" | "key" };

/**
 * What the server pushes over the WebSocket at /when/api/e/<code>/ws: the gathering whenever it
 * changes; who else has the page open whenever that changes (each phone is told it without
 * itself); and that the gathering is gone.
 */
export type Push = { t: "state"; state: EventState } | { t: "here"; here: Here } | { t: "gone" };
