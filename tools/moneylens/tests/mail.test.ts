/**
 * The letters about an erasing (mail.ts; docs/moneylens/accounts-requests.md, item 6), on their own, with SQLite. Through
 * the vault object and its alarm: tests/second-erase.test.ts ("item 6").
 */
import assert from "node:assert/strict";
import test from "node:test";
import { askErase, cancelErase, holdErase } from "../src/server/erase";
import { ASKED_A_DAY, KEPT, mailSent, mailToSend, mailWaiting, queueMail } from "../src/server/mail";
import { sqlite } from "./sqlremote";

const T0 = Date.UTC(2026, 11, 2, 20);
const DAY = 24 * 3_600_000;
const tables = (db: ReturnType<typeof sqlite>): number => Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'`).all()[0] as { n: number }).n);

test("reading the letters never makes their table: a database emptied stays empty", () => {
  const db = sqlite();
  assert.deepEqual(mailToSend(db, T0), []);
  assert.equal(mailWaiting(db), 0);
  mailSent(db, "asked", T0);
  assert.equal(tables(db), 0);
});

test("a letter about an erasing asked for goes with the due time as it stands, once for each time asked; called off, it goes no more", () => {
  const db = sqlite();
  const { erasing } = askErase(db, "vault1", "session1", T0);
  queueMail(db, "asked", T0, T0, "Chrome on Windows");
  queueMail(db, "asked", T0, T0 + 5, "Safari on iPhone");
  assert.deepEqual(mailToSend(db, T0), [{ what: "asked", facts: { asked: T0, due: erasing.due, device: "Chrome on Windows" } }]);
  // put off by a hold before it was taken: the later time is the one written
  assert.ok(holdErase(db, T0 + DAY));
  assert.equal(mailToSend(db, T0 + DAY)[0]!.facts.due, T0 + 8 * DAY);
  // called off: let go of, unsent
  assert.ok(cancelErase(db));
  assert.deepEqual(mailToSend(db, T0 + DAY), []);
  assert.equal(mailWaiting(db), 0);
  // asked again later: a letter about the old asking is not the new one's
  askErase(db, "vault1", "session2", T0 + 2 * DAY);
  queueMail(db, "asked", T0, T0, "Chrome on Windows");
  assert.deepEqual(mailToSend(db, T0 + 2 * DAY), []);
});

test("a letter that something was erased goes with when, is sent no more once taken, and is let go of after thirty days not taken", () => {
  const db = sqlite();
  queueMail(db, "erased", T0, T0 + 7 * DAY, "Firefox on Linux");
  assert.deepEqual(mailToSend(db, T0 + 7 * DAY), [{ what: "erased", facts: { asked: T0, due: T0 + 7 * DAY, device: "Firefox on Linux" } }]);
  assert.equal(mailToSend(db, T0 + 7 * DAY + KEPT - 1).length, 1);
  assert.deepEqual(mailToSend(db, T0 + 7 * DAY + KEPT), []);
  assert.equal(mailWaiting(db), 0);
  queueMail(db, "erased", T0 + DAY, T0 + 8 * DAY, "");
  assert.equal(mailWaiting(db), 1);
  mailSent(db, "erased", T0 + DAY);
  assert.equal(mailWaiting(db), 0);
  // (a time that is not one is refused before anything is written)
  assert.throws(() => queueMail(db, "erased", -1, T0, ""));
  assert.throws(() => queueMail(db, "asked", T0, Number.MAX_SAFE_INTEGER + 1, ""));
});

test("at most three letters that an erasing was asked for are queued in any twenty-four hours; sending them does not forget them; a letter that one was done is never held back", () => {
  const db = sqlite();
  for (let i = 0; i < ASKED_A_DAY; i++) assert.equal(queueMail(db, "asked", T0 + i, T0 + i, "Chrome on Windows"), true);
  for (let i = 0; i < ASKED_A_DAY; i++) mailSent(db, "asked", T0 + i);
  assert.equal(queueMail(db, "asked", T0 + 10, T0 + 10, "Chrome on Windows"), false);
  assert.equal(mailWaiting(db), 0);
  assert.equal(queueMail(db, "erased", T0 + 10, T0 + 11, "Chrome on Windows"), true);
  // a day after the first, one more, as the first leaves the twenty-four hours; and not two
  assert.equal(queueMail(db, "asked", T0 + DAY, T0 + DAY, "Chrome on Windows"), true);
  assert.equal(queueMail(db, "asked", T0 + DAY + 100, T0 + DAY, "Chrome on Windows"), false);
});

