/**
 * The weekly sweep (ARCH-10): MoneyLens data whose changle.ca account no longer exists is erased, as the account's own
 * notice erases it (flows.ts, `accountGone`), for the case where that notice never came. The registry (registry.ts)
 * knows every account with a database; the accounts service says which of them are still there (`exists`, a hundred
 * at a time; it throws when it cannot say: accounts-requests.md, item 2).
 *
 * Erasing cannot be undone, so the sweep believes the service's word slowly:
 * - an answer that is not one (it throws, it is not a list of ids, it names an account not asked about) stops the
 *   sweep, and nothing is erased; it is tried again a day later;
 * - an account found missing is noted, with when, and is erased only when it is still missing at a sweep at least
 *   `CONFIRM` later, so that a fault of a few days in the service erases nothing; found there again, or signing in
 *   meanwhile (registry.ts, `noteAccount`), it is unnoted;
 * - an answer that every account asked about is missing is what a fault most likely looks like (a service reading an
 *   empty store, a query gone wrong), and is also the true answer once the last of a few accounts is deleted: so it is
 *   believed, but at such a sweep only an account missing for `CONFIRM_ALL` is erased, and it is said, loudly, every
 *   time. (An empty answer could not simply be refused: a registry of one deleted account would then never be swept.)
 * - most of the accounts newly missing at once (of four or more asked) is taken for a fault in the answer, not for
 *   so many people leaving: nothing is noted or erased, and it is said, loudly. (Those noted at an earlier sweep are
 *   not counted: they were believed then, and a registry with many of them would otherwise never be swept again.);
 * - at most `MOST_AT_ONCE` are erased in one sweep; the rest wait for the next, a day later.
 * Asking a hundred at a time, a sweep makes one call to the service for each hundred accounts noted, and up to
 * `MOST_AT_ONCE` erasings, in one waking: well under a Worker's limit on calls until there are tens of thousands.
 *
 * Each erasing is the notice's: a new stamp first (a sign-in under way then starts over), then the account's object
 * emptied, then the account forgotten. One that fails is left for the next sweep, and the others go on.
 * Plain functions on the doors below, like flows.ts, so that they can be tested on their own.
 */

/** The most accounts asked about at once: the accounts service's own limit. */
export const ASKED_AT_ONCE = 100;
/** The most vaults one sweep erases. */
export const MOST_AT_ONCE = 25;
/** How long an account must have been missing, at the least, before a sweep erases its data: six days (a week's sweep finds it again a day later than that). */
export const CONFIRM = 6 * 24 * 3_600_000;
/** At a sweep that finds every account missing, how long one must have been missing before it is erased: four weeks less a day (the fifth weekly sweep from the first that found it). */
export const CONFIRM_ALL = 27 * 24 * 3_600_000;
/** From how many accounts asked about the share of them missing is looked at. */
const FEWEST_FOR_SHARE = 4;

export type SweepDoors = {
  /** Up to `n` noted accounts after `after` ("" for the first), in order. */
  ids(after: string, n: number): string[];
  /** The accounts service: which of `ids` are still there. It throws when it cannot say. */
  exists(ids: string[]): Promise<unknown>;
  /** When the account was first found missing, or null. */
  missingSince(id: string): number | null;
  noteMissing(id: string, now: number): void;
  foundAgain(id: string): void;
  /** As the notice does: a new stamp, the account's object emptied, the account forgotten. */
  newStamp(): void | Promise<void>;
  erase(id: string): Promise<void>;
  forget(id: string): void | Promise<void>;
};

export type Swept = {
  /** How many accounts were asked about. */
  asked: number;
  /** How many were missing; of those, how many were noted for the first time, and how many were erased. */
  missing: number;
  noted: number;
  erased: number;
  /** Missing long enough to be erased, but not erased this time (over the limit, or the erasing failed). */
  left: number;
  /** Why the sweep stopped before erasing anything: the service gave no answer, or one not believed. */
  stopped: null | "service" | "too-many";
  /** Every account asked about was missing: only those missing for `CONFIRM_ALL` were erased. */
  all: boolean;
};

const none = (asked: number, stopped: Swept["stopped"]): Swept => ({ asked, missing: 0, noted: 0, erased: 0, left: 0, stopped, all: false });

export async function sweep(doors: SweepDoors, now: number): Promise<Swept> {
  // first every page asked about, and nothing written: an answer that is not believed stops it all
  const missing: string[] = [];
  const there: string[] = [];
  let asked = 0;
  for (let after = ""; ; ) {
    const page = doors.ids(after, ASKED_AT_ONCE);
    if (page.length === 0) break;
    let answer: unknown;
    try {
      answer = await doors.exists(page);
    } catch {
      return none(asked, "service");
    }
    const asking = new Set(page);
    if (!Array.isArray(answer) || answer.some((id) => typeof id !== "string" || !asking.has(id))) return none(asked, "service");
    const alive = new Set(answer as string[]);
    for (const id of page) (alive.has(id) ? there : missing).push(id);
    asked += page.length;
    after = page[page.length - 1]!;
    if (page.length < ASKED_AT_ONCE) break;
  }
  const since = new Map(missing.map((id) => [id, doors.missingSince(id)] as const));
  const newly = missing.filter((id) => since.get(id) === null);
  if (asked >= FEWEST_FOR_SHARE && newly.length * 2 > asked) return { ...none(asked, "too-many"), missing: missing.length };
  for (const id of there) doors.foundAgain(id);
  // then: noted the first time; erased once missing long enough (longer when every account is), at most so many at once
  for (const id of newly) doors.noteMissing(id, now);
  const all = asked > 0 && missing.length === asked;
  const wait = all ? CONFIRM_ALL : CONFIRM;
  const due = missing.filter((id) => {
    const first = since.get(id);
    return first !== null && first !== undefined && now - first >= wait;
  });
  let erased = 0;
  for (const id of due.slice(0, MOST_AT_ONCE)) {
    try {
      await doors.newStamp();
      await doors.erase(id);
      await doors.forget(id);
      erased++;
    } catch {
      // (left for the next sweep: it is still noted as missing, since when)
    }
  }
  return { asked, missing: missing.length, noted: newly.length, erased, left: due.length - erased, stopped: null, all };
}

/**
 * MoneyLens closing (ADM-5): every account's data erased, as the notice of an account's deletion erases it, at most
 * `MOST_AT_ONCE` in one waking, the rest at the next. Called only once the closing is due (worker.ts, `Registry`):
 * the day set has come, and everyone has been told for sixty days. One that fails is tried again at the next waking.
 */
export async function windDown(doors: Pick<SweepDoors, "ids" | "newStamp" | "erase" | "forget">, start: (n: number) => number = (n) => Math.floor(Math.random() * n)): Promise<{ erased: number; left: boolean }> {
  // every account (a few hundred at most), begun at a different one each waking, so that one whose erasing keeps
  // failing never keeps the others waiting (the review of the closing, finding 3)
  const ids: string[] = [];
  for (let after = ""; ; ) {
    const page = doors.ids(after, ASKED_AT_ONCE);
    ids.push(...page);
    if (page.length < ASKED_AT_ONCE) break;
    after = page[page.length - 1]!;
  }
  if (ids.length === 0) return { erased: 0, left: false };
  const from = Math.min(ids.length - 1, Math.max(0, start(ids.length)));
  let erased = 0;
  for (const id of [...ids.slice(from), ...ids.slice(0, from)].slice(0, MOST_AT_ONCE)) {
    try {
      await doors.newStamp();
      await doors.erase(id);
      await doors.forget(id);
      erased++;
    } catch {
      // (left: still in the registry, and tried again at the next waking)
    }
  }
  return { erased, left: ids.length > erased };
}

