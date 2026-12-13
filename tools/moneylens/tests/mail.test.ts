/**
 * The letters about an erasing (mail.ts; docs/moneylens/accounts-requests.md, item 6), on their own, with SQLite. Through
 * the vault object and its alarm: tests/second-erase.test.ts ("item 6").
 */
import assert from "node:assert/strict";
import test from "node:test";
import { KEPT, mailSent, mailToSend, mailWaiting, queueMail } from "../src/server/mail";
import { sqlite } from "./sqlremote";

const T0 = Date.UTC(2026, 11, 2, 20);
const DAY = 24 * 3_600_000;
const tables = (db: ReturnType<typeof sqlite>): number => Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'`).all()[0] as { n: number }).n);

test("reading the letters never makes their table: a database emptied stays empty", () => {
  const db = sqlite();
  assert.deepEqual(mailToSend(db, T0), []);
  assert.equal(mailWaiting(db), 0);
  mailSent(db, "erased", T0);
  assert.equal(tables(db), 0);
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
  assert.throws(() => queueMail(db, "erased", T0, Number.MAX_SAFE_INTEGER + 1, ""));
});



// Invented legacy queue: do not deliver retired requests, but keep erasure confirmations.
test("legacy asked letters are discarded without consulting the retired table", () => {
  const db = sqlite();
  db.sql.exec(`CREATE TABLE mail (what TEXT NOT NULL CHECK (what IN ('asked', 'erased')), asked INTEGER NOT NULL, at INTEGER NOT NULL, device TEXT NOT NULL, PRIMARY KEY (what, asked))`);
  db.sql.exec(`INSERT INTO mail VALUES ('asked', ?, ?, 'Firefox on Linux')`, T0, T0);
  queueMail(db, "erased", T0 + 1, T0 + 1, "Firefox on Linux");
  assert.deepEqual(mailToSend(db, T0 + 1), [{ what: "erased", facts: { asked: T0 + 1, due: T0 + 1, device: "Firefox on Linux" } }]);
  assert.equal(mailWaiting(db), 1);
  assert.equal(tables(db), 2);
});

// Invented times and devices; sent letters still spend the account's rolling allowance.
test("three erased letters in rolling 24 hours, including delivered ones; a slot returns exactly after 24 hours", () => {
  const db = sqlite(), other = sqlite();
  for (let i = 0; i < 3; i++) {
    const at = T0 + i * 3_600_000;
    assert.equal(queueMail(db, "erased", at, at, "Firefox on Linux"), true);
    assert.equal(queueMail(db, "erased", at, at, "Firefox on Linux"), true, "duplicate spends no second slot");
    mailSent(db, "erased", at);
  }
  assert.equal(queueMail(db, "erased", T0 + DAY - 1, T0 + DAY - 1, "Chrome on Windows"), false);
  assert.deepEqual(mailToSend(db, T0 + DAY - 1), []);
  assert.equal(queueMail(other, "erased", T0 + DAY - 1, T0 + DAY - 1, "Chrome on Windows"), true, "another account has its own allowance");
  assert.equal(queueMail(db, "erased", T0 + DAY, T0 + DAY, "Firefox on Linux"), true);
  assert.equal(mailWaiting(db), 1);
  assert.equal(queueMail(db, "erased", T0 + DAY + 1, T0 + DAY + 1, "Firefox on Linux"), false);
});
