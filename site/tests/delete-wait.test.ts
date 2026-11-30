/**
 * 删号等 7 天 (worker/deleteWait.ts), on Node's own SQLite in place of the hub's: what MoneyLens
 * asked for (docs/moneylens/accounts-requests.md, request 4, Steve 2026-11-28). A deletion asked
 * for an account that has used MoneyLens waits 7 days; asking again changes nothing; it's
 * cancelled from the account, by the mailed link (only its hash is kept), or when the phone that
 * asked is signed out; a phone signed out while it asks asks nothing; on the day the hub deletes
 * each account (one that fails is tried again in an hour); while the site is paused nothing is
 * made, and once open again it waits at least a day more. Also the addresses an account moved off
 * lately, which hear of it too (emailChange.ts's `recentOld`).
 *
 *   npx tsx tests/delete-wait.test.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import {
  askDelete,
  cancelDelete,
  cancelDeleteByLink,
  cancelDeleteOfGoneSession,
  DELETE_WAIT,
  deletePendingOf,
  deletesAfterPause,
  deleteTables,
  dueDeletes,
  nextDelete,
  postponeDeletes,
  putOffDelete,
} from "../worker/deleteWait";
import { emailTables, recentOld } from "../worker/emailChange";
import type { Sql } from "../worker/handoffCodes";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

/** Node's SQLite, shaped like a Durable Object's `ctx.storage.sql` */
function sqlite(): Sql & { db: DatabaseSync } {
  const db = new DatabaseSync(":memory:");
  return {
    db,
    exec: (q, ...args) => {
      const rows = db.prepare(q).all(...args) as Record<string, unknown>[];
      return { toArray: () => rows };
    },
  };
}

const T0 = 1_800_000_000_000;
const DAY = 24 * 3600_000;
const ANN = "uaaaaaaaaaaaa";
const BEN = "ubbbbbbbbbbbb";
const from = (session: string, now = T0) => ({ session, now });

function fresh() {
  const sql = sqlite();
  sql.exec(`CREATE TABLE sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL)`);
  for (const [hash, id] of [
    ["s-ann-old", ANN],
    ["s-ann-new", ANN],
    ["s-ben", BEN],
  ])
    sql.exec(`INSERT INTO sessions (hash, user_id) VALUES (?, ?)`, hash, id);
  deleteTables(sql);
  deleteTables(sql); // (twice: the hub's start runs it each time)
  return sql;
}
const sha = (t: string) => createHash("sha256").update(t).digest("base64url");

{
  const sql = fresh();
  assert.equal(deletePendingOf(sql, ANN), null);
  assert.equal(nextDelete(sql), null);
  const r = await askDelete(sql, ANN, from("s-ann-old"));
  assert.equal(r!.due, T0 + DELETE_WAIT);
  assert.equal(DELETE_WAIT, 7 * DAY);
  assert.match(r!.token!, /^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(deletePendingOf(sql, ANN), { at: T0 + 7 * DAY });
  assert.equal(deletePendingOf(sql, BEN), null);
  assert.equal(nextDelete(sql), T0 + 7 * DAY);
  // only the link's hash is kept, and the asking phone's session (no IP, no phone name)
  const row = { ...sql.exec(`SELECT * FROM delete_pending`).toArray()[0] };
  assert.equal(row.cancel_hash, sha(r!.token!));
  assert.ok(!JSON.stringify(row).includes(r!.token!));
  assert.deepEqual(row, { user_id: ANN, due_at: T0 + 7 * DAY, cancel_hash: sha(r!.token!), session: "s-ann-old", made_at: T0 });
  ok("a deletion waits 7 days: when, the asking phone, and only the link's hash are kept");
}

{
  const sql = fresh();
  // a phone signed out (a kick, 退出其他手机) or an account deleted while it asks: nothing is asked
  sql.exec(`DELETE FROM sessions WHERE hash = 's-ann-old'`);
  assert.equal(await askDelete(sql, ANN, from("s-ann-old")), null);
  assert.equal(await askDelete(sql, BEN, from("s-ann-new")), null, "another account's session asks nothing for this one");
  assert.equal(nextDelete(sql), null);
  ok("a phone no longer signed in to the account asks nothing");
}

{
  const sql = fresh();
  const r = (await askDelete(sql, ANN, from("s-ann-old")))!;
  const again = await askDelete(sql, ANN, from("s-ann-new", T0 + 3 * DAY));
  assert.deepEqual(again, { due: r.due, token: null });
  assert.equal(sql.exec(`SELECT COUNT(*) AS n FROM delete_pending`).toArray()[0].n, 1);
  assert.equal(String(sql.exec(`SELECT session FROM delete_pending`).toArray()[0].session), "s-ann-old");
  assert.equal(await cancelDeleteByLink(sql, r.token), ANN, "the first link still works");
  ok("asking again while one waits changes nothing: same day, no new link (so no new mail)");
}

{
  const sql = fresh();
  await askDelete(sql, ANN, from("s-ann-old"));
  await askDelete(sql, BEN, from("s-ben"));
  assert.equal(cancelDelete(sql, ANN), true);
  assert.equal(cancelDelete(sql, ANN), false, "nothing left to cancel");
  assert.equal(deletePendingOf(sql, ANN), null);
  assert.deepEqual(deletePendingOf(sql, BEN), { at: T0 + 7 * DAY }, "someone else's stays");
  // asked again after a cancel: a new 7 days, a new link
  const r = (await askDelete(sql, ANN, from("s-ann-new", T0 + DAY)))!;
  assert.equal(r.due, T0 + 8 * DAY);
  assert.ok(r.token);
  ok("cancelled from the account; asked again later, it's a new 7 days and a new link");
}

{
  const sql = fresh();
  const r = (await askDelete(sql, ANN, from("s-ann-old")))!;
  const b = (await askDelete(sql, BEN, from("s-ben")))!;
  for (const bad of [undefined, null, 42, "", "short", r.token + "x", r.token!.slice(1) + "!", "A".repeat(43)]) assert.equal(await cancelDeleteByLink(sql, bad), null);
  assert.deepEqual(deletePendingOf(sql, ANN), { at: T0 + 7 * DAY });
  assert.equal(await cancelDeleteByLink(sql, r.token), ANN);
  assert.equal(deletePendingOf(sql, ANN), null);
  assert.equal(await cancelDeleteByLink(sql, r.token), null, "a link works once");
  assert.deepEqual(deletePendingOf(sql, BEN), { at: T0 + 7 * DAY });
  assert.equal(await cancelDeleteByLink(sql, b.token), BEN);
  ok("cancelled by the mailed link, once, and only that account's; a wrong or cut link does nothing");
}

{
  const sql = fresh();
  await askDelete(sql, ANN, from("s-ann-old"));
  // signing out other phones from the asking phone itself: it stays signed in, so nothing changes
  sql.exec(`DELETE FROM sessions WHERE hash = 's-ann-new'`);
  assert.equal(cancelDeleteOfGoneSession(sql, ANN), false);
  assert.deepEqual(deletePendingOf(sql, ANN), { at: T0 + 7 * DAY });
  // from another phone: the one that asked is signed out, and the deletion goes with it
  sql.exec(`INSERT INTO sessions (hash, user_id) VALUES ('s-ann-new', ?)`, ANN);
  sql.exec(`DELETE FROM sessions WHERE hash = 's-ann-old'`);
  assert.equal(cancelDeleteOfGoneSession(sql, ANN), true);
  assert.equal(deletePendingOf(sql, ANN), null);
  assert.equal(cancelDeleteOfGoneSession(sql, ANN), false, "nothing waited the second time");
  ok("signing out the phone that asked (退出其他手机 from another) cancels it; from that phone itself it doesn't");
}

{
  const sql = fresh();
  await askDelete(sql, ANN, from("s-ann-old"));
  await askDelete(sql, BEN, from("s-ben", T0 + DAY));
  assert.deepEqual(dueDeletes(sql, T0 + 7 * DAY - 1), [], "not a moment early");
  assert.deepEqual(dueDeletes(sql, T0 + 7 * DAY), [ANN]);
  assert.deepEqual(dueDeletes(sql, T0 + 30 * DAY), [ANN, BEN], "in order");
  // the hub deletes Ann (her row goes with her: cancelDelete); Ben's deletion fails, and waits an hour
  cancelDelete(sql, ANN);
  putOffDelete(sql, BEN, T0 + 30 * DAY);
  assert.deepEqual(dueDeletes(sql, T0 + 30 * DAY), [], "nothing due again at once");
  assert.equal(nextDelete(sql), T0 + 30 * DAY + 3600_000);
  assert.deepEqual(dueDeletes(sql, T0 + 30 * DAY + 3600_000), [BEN], "tried again in an hour");
  ok("on the day, the due ones in order, still listed until the hub deletes each; one that fails waits an hour");
}

{
  const sql = fresh();
  await askDelete(sql, ANN, from("s-ann-old"));
  await askDelete(sql, BEN, from("s-ben", T0 + 5 * DAY));
  // paused when Ann's is due: it waits another hour, Ben's isn't touched
  const due = T0 + 7 * DAY;
  postponeDeletes(sql, due + 10);
  assert.deepEqual(deletePendingOf(sql, ANN), { at: due + 10 + 3600_000 });
  assert.deepEqual(deletePendingOf(sql, BEN), { at: T0 + 12 * DAY });
  assert.deepEqual(dueDeletes(sql, due + 10), [], "nothing due while paused");
  // open again: each waits at least a day more (a later one keeps its day)
  const back = due + 2 * DAY;
  deletesAfterPause(sql, back);
  assert.deepEqual(deletePendingOf(sql, ANN), { at: back + DAY });
  assert.deepEqual(deletePendingOf(sql, BEN), { at: T0 + 12 * DAY });
  assert.deepEqual(dueDeletes(sql, back + DAY - 1), []);
  assert.deepEqual(dueDeletes(sql, back + DAY), [ANN]);
  ok("paused, nothing is made; open again, a waiting deletion gets at least a day more for cancelling");
}

{
  const sql = fresh();
  emailTables(sql);
  const moved = (old: string, now: string, at: number) =>
    sql.exec(`INSERT INTO email_history (user_id, old, new, at, ip, device) VALUES (?, ?, ?, ?, '203.0.113.7', 'Phone')`, ANN, old, now, at);
  moved("ann@example.com", "ann2@example.com", T0 - 40 * DAY);
  moved("ann2@example.com", "thief@example.com", T0 - 2 * DAY);
  moved("thief@example.com", "ann2@example.com", T0 - DAY);
  moved("ann2@example.com", "thief@example.com", T0 - 3600_000);
  sql.exec(`INSERT INTO email_history (user_id, old, new, at, ip, device) VALUES (?, 'ben-old@example.com', 'ben@example.com', ?, '', '')`, BEN, T0);
  assert.deepEqual(recentOld(sql, ANN, "thief@example.com", T0 - 30 * DAY), ["ann2@example.com"], "within 30 days, each once, not the one it has now");
  assert.deepEqual(recentOld(sql, ANN, "thief@example.com", T0 - 50 * DAY), ["ann2@example.com", "ann@example.com"], "newest first");
  assert.deepEqual(recentOld(sql, BEN, "ben@example.com", T0 - 30 * DAY), ["ben-old@example.com"]);
  ok("the addresses an account moved off lately: each once, newest first, not the one it has now");
}

console.log(`\nall ${n} passed`);
