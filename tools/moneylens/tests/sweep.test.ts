// The weekly sweep (ARCH-10, src/server/sweep.ts), on the registry's real tables (registry.ts) on Node's SQLite, with an
// accounts service and the accounts' own objects made here. Account ids are invented.
import assert from "node:assert/strict";
import { test } from "node:test";
import { accountsAfter, countAccounts, forgetAccount, foundAgain, missingSince, noteAccount, noteMissing, registryTables, setStamp, stampOf } from "../src/server/registry";
import { ASKED_AT_ONCE, CONFIRM_ALL, CONFIRM, MOST_AT_ONCE, sweep, type SweepDoors } from "../src/server/sweep";
import { newId } from "../src/core/ids";
import { sqlite } from "./sqlremote";

const DAY = 24 * 3_600_000;
const T0 = Date.UTC(2026, 11, 2);
/** Invented account ids, as the accounts service makes them ("u" and 6 to 24 lowercase letters or digits). */
const id = (n: number): string => `u${String(n).padStart(8, "0")}`;

/** A registry with `n` accounts, an accounts service that knows `alive` of them, and what each door was asked to do. */
function world(n: number, alive: (account: string) => boolean = () => true) {
  const db = sqlite();
  registryTables(db);
  for (let i = 0; i < n; i++) assert.ok(noteAccount(db, id(i), T0));
  const erased: string[] = [];
  const asked: string[][] = [];
  const stamps: string[] = [];
  let service: (ids: string[]) => Promise<unknown> = async (ids) => ids.filter((account) => alive(account));
  let failErase: (account: string) => boolean = () => false;
  const doors: SweepDoors = {
    ids: (after, k) => accountsAfter(db, after, k),
    exists: (ids) => (asked.push(ids), service(ids)),
    missingSince: (account) => missingSince(db, account),
    noteMissing: (account, now) => noteMissing(db, account, now),
    foundAgain: (account) => foundAgain(db, account),
    newStamp: () => {
      setStamp(db, newId());
      stamps.push(stampOf(db));
    },
    erase: async (account) => {
      if (failErase(account)) throw new Error("the object could not be reached");
      erased.push(account);
    },
    forget: (account) => forgetAccount(db, account),
  };
  return {
    db, doors, erased, asked, stamps,
    answer: (f: typeof service) => void (service = f),
    failing: (f: typeof failErase) => void (failErase = f),
  };
}

test("an account missing is noted at one sweep and erased at the next, a week on, as the notice erases it: a new stamp first, then its object, then the account forgotten", async () => {
  const gone = new Set([id(1), id(3)]);
  const w = world(6, (account) => !gone.has(account));
  const first = await sweep(w.doors, T0);
  assert.deepEqual(first, { asked: 6, missing: 2, noted: 2, erased: 0, left: 0, stopped: null, all: false });
  assert.deepEqual(w.erased, []);
  assert.equal(missingSince(w.db, id(1)), T0);
  // (a day later is too soon: still noted, not erased)
  assert.deepEqual(await sweep(w.doors, T0 + DAY), { asked: 6, missing: 2, noted: 0, erased: 0, left: 0, stopped: null, all: false });
  const later = await sweep(w.doors, T0 + 7 * DAY);
  assert.deepEqual(later, { asked: 6, missing: 2, noted: 0, erased: 2, left: 0, stopped: null, all: false });
  assert.deepEqual(w.erased, [id(1), id(3)]);
  assert.equal(w.stamps.length, 2, "a new stamp before each erasing");
  assert.equal(countAccounts(w.db), 4);
  assert.deepEqual(accountsAfter(w.db, "", 10), [id(0), id(2), id(4), id(5)]);
  assert.equal(missingSince(w.db, id(1)), null);
  // the next week: nothing missing any more, nothing done
  assert.deepEqual(await sweep(w.doors, T0 + 14 * DAY), { asked: 4, missing: 0, noted: 0, erased: 0, left: 0, stopped: null, all: false });
});

test("an account found again is unnoted, and its data stays; missing once more, it starts over", async () => {
  let away = true;
  const w = world(5, (account) => account !== id(2) || !away);
  await sweep(w.doors, T0);
  assert.equal(missingSince(w.db, id(2)), T0);
  away = false;
  await sweep(w.doors, T0 + 7 * DAY);
  assert.equal(missingSince(w.db, id(2)), null);
  assert.deepEqual(w.erased, []);
  away = true;
  assert.equal((await sweep(w.doors, T0 + 14 * DAY)).noted, 1);
  assert.equal((await sweep(w.doors, T0 + 15 * DAY)).erased, 0, "a day after it went missing again is too soon");
  assert.equal((await sweep(w.doors, T0 + 21 * DAY)).erased, 1);
});

test("no answer, or one not believed, stops the sweep before anything is noted or erased", async () => {
  const w = world(150, (account) => account !== id(7));
  await sweep(w.doors, T0); // (id 7 noted)
  for (const [answer, why] of [
    [async () => { throw new Error("the accounts service is down"); }, "it threw"],
    [async () => ({ ok: true }), "not a list"],
    [async (ids: string[]) => [...ids, "u99999999"], "an account not asked about"],
    [async (ids: string[]) => [...ids.slice(1), 7], "not an id"],
  ] as const) {
    w.answer(answer as (ids: string[]) => Promise<unknown>);
    const swept = await sweep(w.doors, T0 + 7 * DAY);
    assert.equal(swept.stopped, "service", why);
    assert.deepEqual([swept.missing, swept.noted, swept.erased], [0, 0, 0], why);
  }
  // (the second page's answer failing stops it too: the first page's missing are neither noted nor erased)
  w.answer(async (ids) => (ids.includes(id(120)) ? Promise.reject(new Error("down")) : ids.filter((account) => account !== id(7))));
  assert.equal((await sweep(w.doors, T0 + 7 * DAY)).stopped, "service");
  assert.deepEqual(w.erased, []);
  assert.equal(missingSince(w.db, id(7)), T0, "nothing was unnoted either");
  // the service answering again, the sweep goes on as before
  w.answer(async (ids) => ids.filter((account) => account !== id(7)));
  assert.equal((await sweep(w.doors, T0 + 7 * DAY)).erased, 1);
  assert.deepEqual(w.erased, [id(7)]);
});

test("most accounts missing at once is taken for a fault in the answer: nothing noted, nothing erased, the reason said", async () => {
  const w = world(10, (account) => account === id(0) || account === id(1) || account === id(2) || account === id(3));
  const swept = await sweep(w.doors, T0);
  assert.deepEqual(swept, { asked: 10, missing: 6, noted: 0, erased: 0, left: 0, stopped: "too-many", all: false });
  assert.equal(missingSince(w.db, id(5)), null);
  // (an empty answer for everyone, the likeliest fault, the same)
  w.answer(async () => []);
  assert.equal((await sweep(w.doors, T0 + 7 * DAY)).stopped, "too-many");
  assert.deepEqual(w.erased, []);
  // half missing is believed (not more than half)
  const half = world(10, (account) => Number(account.slice(1)) % 2 === 0);
  assert.equal((await sweep(half.doors, T0)).noted, 5);
});

test("the accounts are asked about a hundred at a time, in order, every one of them once", async () => {
  const w = world(ASKED_AT_ONCE * 2 + 30);
  const swept = await sweep(w.doors, T0);
  assert.equal(swept.asked, ASKED_AT_ONCE * 2 + 30);
  assert.deepEqual(w.asked.map((page) => page.length), [ASKED_AT_ONCE, ASKED_AT_ONCE, 30]);
  assert.deepEqual(w.asked.flat(), accountsAfter(w.db, "", 1000));
  // exactly a hundred: one page, then an empty one
  const even = world(ASKED_AT_ONCE);
  await sweep(even.doors, T0);
  assert.deepEqual(even.asked.map((page) => page.length), [ASKED_AT_ONCE]);
  // none at all: nothing asked
  const empty = world(0);
  assert.deepEqual(await sweep(empty.doors, T0), { asked: 0, missing: 0, noted: 0, erased: 0, left: 0, stopped: null, all: false });
  assert.deepEqual(empty.asked, []);
});

test("at most so many are erased in one sweep, and an erasing that fails is left for the next while the others go on", async () => {
  const many = MOST_AT_ONCE + 5;
  const w = world(many * 3, (account) => Number(account.slice(1)) >= many);
  await sweep(w.doors, T0);
  w.failing((account) => account === id(0));
  const swept = await sweep(w.doors, T0 + CONFIRM);
  assert.deepEqual([swept.missing, swept.erased, swept.left], [many, MOST_AT_ONCE - 1, 6]);
  assert.ok(!w.erased.includes(id(0)));
  assert.equal(missingSince(w.db, id(0)), T0, "the one that failed is still noted, since when");
  w.failing(() => false);
  const next = await sweep(w.doors, T0 + CONFIRM + DAY);
  assert.deepEqual([next.erased, next.left], [6, 0]);
  assert.equal(countAccounts(w.db), many * 2);
});

test("signing in unnotes an account the sweep found missing: an older absence never outweighs fresh proof of it", async () => {
  const w = world(5, (account) => account !== id(4));
  await sweep(w.doors, T0);
  assert.equal(missingSince(w.db, id(4)), T0);
  // (a sign-in is noted only once its code was traded, which the accounts service does for an account that is there)
  assert.ok(noteAccount(w.db, id(4), T0 + 3 * DAY));
  assert.equal(missingSince(w.db, id(4)), null);
  // wrongly missing again a week on: noted afresh, not erased
  assert.deepEqual(await sweep(w.doors, T0 + 7 * DAY), { asked: 5, missing: 1, noted: 1, erased: 0, left: 0, stopped: null, all: false });
  assert.deepEqual(w.erased, []);
});

test("the share is of the newly missing, from four asked: two of four is believed, three is not; those noted before do not count", async () => {
  const four = (away: number[]) => world(4, (account) => !away.includes(Number(account.slice(1))));
  assert.equal((await sweep(four([0, 1]).doors, T0)).stopped, null);
  assert.equal((await sweep(four([0, 1, 2]).doors, T0)).stopped, "too-many");
  // (three asked: the share is not looked at)
  assert.equal((await sweep(world(3, (account) => account === id(0)).doors, T0)).noted, 2);
  // three of six gone and noted; three days on, a fourth: four of six missing, but only one of them newly, so it is believed
  const away = new Set([0, 1, 2]);
  const w = world(6, (account) => !away.has(Number(account.slice(1))));
  assert.equal((await sweep(w.doors, T0)).noted, 3);
  away.add(3);
  assert.deepEqual(await sweep(w.doors, T0 + 3 * DAY), { asked: 6, missing: 4, noted: 1, erased: 0, left: 0, stopped: null, all: false });
  // a week after the first three were found missing, they go; the fourth waits its own week
  assert.deepEqual(await sweep(w.doors, T0 + 7 * DAY), { asked: 6, missing: 4, noted: 0, erased: 3, left: 0, stopped: null, all: false });
  assert.deepEqual(w.erased, [id(0), id(1), id(2)]);
  assert.equal(missingSince(w.db, id(3)), T0 + 3 * DAY);
});

test("an answer with an account twice is believed as once; a page of a hundred and one asks twice", async () => {
  const w = world(6, (account) => account !== id(5));
  w.answer(async (ids) => [...ids.filter((account) => account !== id(5)), id(0), id(0)]);
  assert.deepEqual(await sweep(w.doors, T0), { asked: 6, missing: 1, noted: 1, erased: 0, left: 0, stopped: null, all: false });
  const odd = world(ASKED_AT_ONCE + 1);
  await sweep(odd.doors, T0);
  assert.deepEqual(odd.asked.map((page) => page.length), [ASKED_AT_ONCE, 1]);
});

test("every account missing, the shape a fault takes, is believed but erases nothing missing less than four weeks: a lone account whose notice was lost still goes", async () => {
  const lone = world(1, () => false);
  assert.deepEqual(await sweep(lone.doors, T0), { asked: 1, missing: 1, noted: 1, erased: 0, left: 0, stopped: null, all: true });
  for (const day of [7, 14, 21]) assert.equal((await sweep(lone.doors, T0 + day * DAY)).erased, 0, `day ${day}`);
  assert.deepEqual(await sweep(lone.doors, T0 + CONFIRM_ALL), { asked: 1, missing: 1, noted: 0, erased: 1, left: 0, stopped: null, all: true });
  assert.deepEqual(lone.erased, [id(0)]);
  // a page that is all gone, when others are not, is an answer like any other: the hundred and first account goes a week on
  const odd = world(ASKED_AT_ONCE + 1, (account) => account !== id(ASKED_AT_ONCE));
  await sweep(odd.doors, T0);
  assert.deepEqual(await sweep(odd.doors, T0 + 7 * DAY), { asked: ASKED_AT_ONCE + 1, missing: 1, noted: 0, erased: 1, left: 0, stopped: null, all: false });
});

test("a fault that answers everyone missing just after half the registry went is not taken at its word for four weeks; mended, only those gone go", async () => {
  const away = new Set([0, 1, 2]);
  let broken = false;
  const w = world(6, (account) => !broken && !away.has(Number(account.slice(1))));
  await sweep(w.doors, T0);
  broken = true;
  // three newly missing of six is not more than half: noted, but nothing erased while everyone is missing
  assert.deepEqual(await sweep(w.doors, T0 + 7 * DAY), { asked: 6, missing: 6, noted: 3, erased: 0, left: 0, stopped: null, all: true });
  assert.deepEqual(await sweep(w.doors, T0 + 14 * DAY), { asked: 6, missing: 6, noted: 0, erased: 0, left: 0, stopped: null, all: true });
  broken = false;
  assert.deepEqual(await sweep(w.doors, T0 + 15 * DAY), { asked: 6, missing: 3, noted: 0, erased: 3, left: 0, stopped: null, all: false });
  assert.deepEqual(w.erased, [id(0), id(1), id(2)]);
  for (const n of [3, 4, 5]) assert.equal(missingSince(w.db, id(n)), null);
});
