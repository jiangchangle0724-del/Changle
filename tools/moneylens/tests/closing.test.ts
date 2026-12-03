/**
 * MoneyLens closing (ADM-5) on its own: the setting read (gate.ts, `closingOf`), the registry's note of when it first
 * saw it (registry.ts, `closingSeen`), and everyone's data erased (sweep.ts, `windDown`). Through the Worker, the
 * registry's alarm and every signed-in device: tests/second-shell.test.ts ("ADM-5").
 */
import assert from "node:assert/strict";
import test from "node:test";
import { closingOf, configOf, NOTICE } from "../src/server/gate";
import { closingSeen, countAccounts, forgetAccount, forgetClosing, noteAccount, registryTables } from "../src/server/registry";
import { MOST_AT_ONCE, windDown } from "../src/server/sweep";
import { sqlite } from "./sqlremote";

const T0 = Date.UTC(2026, 11, 3, 5);
const DAY = 24 * 3_600_000;
const id = (n: number): string => `u${String(n).padStart(8, "0")}`;

test("the closing day is a real day from 2026 on, written YYYY-MM-DD, from midnight in Vancouver; anything else is no closing at all", () => {
  assert.equal(closingOf("2027-03-01"), Date.UTC(2027, 2, 1, 8));
  assert.equal(closingOf(" 2027-03-01 "), Date.UTC(2027, 2, 1, 8));
  assert.equal(closingOf("2026-01-01"), Date.UTC(2026, 0, 1, 8));
  for (const value of ["2027-02-30", "2027-13-01", "2025-12-31", "2027-3-1", "1 March 2027", "2027-03-01T00:00", "", "0", undefined, null, 20270301, true, ["2027-03-01"]]) {
    assert.equal(closingOf(value), null, String(value));
  }
  assert.equal(configOf({ ORIGIN: "https://money.changle.test" })!.closing, null);
  assert.equal(configOf({ ORIGIN: "https://money.changle.test", CLOSING: "2027-03-01" })!.closing, Date.UTC(2027, 2, 1, 8));
  assert.equal(NOTICE, 60 * DAY);
});

test("the registry notes when it first saw a closing day, keeps it while the day stays, and starts again when the day changes, is called off, or what it noted cannot be right", () => {
  const db = sqlite();
  registryTables(db);
  const day = Date.UTC(2027, 2, 1, 8);
  assert.equal(closingSeen(db, day, T0), T0);
  assert.equal(closingSeen(db, day, T0 + 5 * DAY), T0);
  // another day: told afresh
  assert.equal(closingSeen(db, day + DAY, T0 + 6 * DAY), T0 + 6 * DAY);
  // a time noted later than now (a clock put back): taken as first seen now, so that nothing goes sooner
  assert.equal(closingSeen(db, day + DAY, T0 + 2 * DAY), T0 + 2 * DAY);
  forgetClosing(db);
  assert.equal(closingSeen(db, day + DAY, T0 + 9 * DAY), T0 + 9 * DAY);
});

test("closing erases every account's data as its deletion's notice does, so many at a waking, and one that fails is left for the next", async () => {
  const db = sqlite();
  registryTables(db);
  const n = MOST_AT_ONCE + 3;
  for (let i = 0; i < n; i++) assert.ok(noteAccount(db, id(i), T0));
  const order: string[] = [];
  const failing = new Set([id(1)]);
  const doors = {
    ids: (after: string, most: number) => (db.sql.exec(`SELECT id FROM accounts WHERE id > ? ORDER BY id LIMIT ?`, after, most).toArray() as { id: string }[]).map((row) => row.id),
    newStamp: () => void order.push("stamp"),
    erase: async (account: string) => {
      if (failing.has(account)) throw new Error("erase failed");
      order.push(`erase ${account}`);
    },
    forget: (account: string) => (order.push(`forget ${account}`), forgetAccount(db, account)),
  };
  const first = () => 0;
  assert.deepEqual(await windDown(doors, first), { erased: MOST_AT_ONCE - 1, left: true });
  assert.deepEqual(order.slice(0, 3), ["stamp", `erase ${id(0)}`, `forget ${id(0)}`]);
  assert.equal(countAccounts(db), 4);
  failing.clear();
  assert.deepEqual(await windDown(doors, first), { erased: 4, left: false });
  assert.equal(countAccounts(db), 0);
  assert.deepEqual(await windDown(doors, first), { erased: 0, left: false });
});

test("closing begins at a different account each waking, so that accounts whose erasing keeps failing never keep the others waiting", async () => {
  const db = sqlite();
  registryTables(db);
  const n = MOST_AT_ONCE + 5;
  for (let i = 0; i < n; i++) assert.ok(noteAccount(db, id(i), T0));
  const failing = new Set(Array.from({ length: MOST_AT_ONCE }, (_, i) => id(i)));
  const doors = {
    ids: (after: string, most: number) => (db.sql.exec(`SELECT id FROM accounts WHERE id > ? ORDER BY id LIMIT ?`, after, most).toArray() as { id: string }[]).map((row) => row.id),
    newStamp: () => undefined,
    erase: async (account: string) => {
      if (failing.has(account)) throw new Error("erase failed");
    },
    forget: (account: string) => forgetAccount(db, account),
  };
  // begun at the first: the twenty-five that fail are all it reaches
  assert.deepEqual(await windDown(doors, () => 0), { erased: 0, left: true });
  // begun past them: the other five go
  assert.deepEqual(await windDown(doors, () => MOST_AT_ONCE), { erased: 5, left: true });
  assert.equal(countAccounts(db), MOST_AT_ONCE);
  // (a start out of range is brought within it)
  assert.deepEqual(await windDown(doors, () => 10 * n), { erased: 0, left: true });
});
