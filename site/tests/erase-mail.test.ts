/**
 * MoneyLens's mail about a vault being emptied (worker/eraseMail.ts), on Node's own SQLite in place
 * of the hub's: what MoneyLens asked for (docs/moneylens/accounts-requests.md, request 6). Only
 * well-formed calls are taken; each mail goes once per account, kind and `asked`; 10 a day for one
 * account at most; a deleted account's rows go, and nothing is kept past 90 days. The mail's words
 * and who gets it are in tests/hub.test.ts.
 *
 *   npx tsx tests/erase-mail.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ERASE_PER_DAY, eraseArgs, eraseFull, eraseSent, eraseTables, forgetErase, noteErase } from "../worker/eraseMail";
import type { Sql } from "../worker/handoffCodes";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

/** Node's SQLite, shaped like a Durable Object's `ctx.storage.sql` */
function sqlite(): Sql {
  const db = new DatabaseSync(":memory:");
  return {
    exec: (q, ...args) => {
      const rows = db.prepare(q).all(...args) as Record<string, unknown>[];
      return { toArray: () => rows };
    },
  };
}

const T0 = 1_800_000_000_000;
const DAY = 86_400_000;
const ANN = "uaaaaaaaaaaaa";
const BEN = "ubbbbbbbbbbbb";
const facts = { asked: T0, due: T0 + 7 * DAY, device: "Chrome on Windows" };

{
  assert.deepEqual(eraseArgs(ANN, "asked", facts), { id: ANN, what: "asked", facts });
  assert.deepEqual(eraseArgs(ANN, "erased", { ...facts, device: " iPhone " }).facts.device, "iPhone");
  for (const device of ["<b>x</b>", "Chrome on Windows\nclick here", "设备", "x".repeat(61), "", 42, undefined])
    assert.equal(eraseArgs(ANN, "asked", { ...facts, device }).facts.device, "", `left out: ${JSON.stringify(device)}`);
  ok("well-formed calls are taken; a device name that isn't MoneyLens's own is left out, not refused");
}

{
  const bad: [unknown, unknown, unknown][] = [
    ["ann", "asked", facts],
    ["UAAAAAAAAAAAA", "asked", facts],
    [42, "asked", facts],
    [ANN, "cancelled", facts],
    [ANN, undefined, facts],
    [ANN, "asked", null],
    [ANN, "asked", { ...facts, asked: -1 }],
    [ANN, "asked", { ...facts, asked: 1.5 }],
    [ANN, "asked", { ...facts, due: "soon" }],
    [ANN, "asked", { device: "Chrome" }],
  ];
  for (const [a, w, f] of bad) assert.throws(() => eraseArgs(a, w, f), /mailErase/, JSON.stringify([a, w, f]));
  ok("anything else throws (a bug in MoneyLens, not a person): not an account id, an unknown kind, times that aren't whole ms");
}

{
  const sql = sqlite();
  eraseTables(sql);
  eraseTables(sql); // (twice: the hub's start runs it each time)
  assert.equal(eraseSent(sql, ANN, "asked", T0), false);
  noteErase(sql, ANN, "asked", T0, T0 + 10);
  assert.equal(eraseSent(sql, ANN, "asked", T0), true, "sent: MoneyLens calling again gets no second mail");
  assert.equal(eraseSent(sql, ANN, "erased", T0), false, "the other kind is its own mail");
  assert.equal(eraseSent(sql, ANN, "asked", T0 + 1), false, "so is another ask");
  assert.equal(eraseSent(sql, BEN, "asked", T0), false, "and another account's");
  noteErase(sql, ANN, "asked", T0, T0 + 20); // (noted twice: still one row)
  ok("each mail once per account, kind and ask");

  for (let i = 1; i < ERASE_PER_DAY; i++) {
    assert.equal(eraseFull(sql, ANN, T0 + 1000), false);
    noteErase(sql, ANN, "asked", T0 + i, T0 + 100 + i);
  }
  assert.equal(eraseFull(sql, ANN, T0 + 1000), true, `${ERASE_PER_DAY} in a day: full`);
  assert.equal(eraseFull(sql, BEN, T0 + 1000), false, "for that account only");
  assert.equal(eraseFull(sql, ANN, T0 + DAY + 200), false, "a day later, room again");
  ok(`${ERASE_PER_DAY} a day for one account, then full till the day has passed`);

  noteErase(sql, BEN, "asked", T0, T0);
  forgetErase(sql, ANN);
  assert.equal(eraseSent(sql, ANN, "asked", T0), false, "a deleted account's rows go");
  assert.equal(eraseSent(sql, BEN, "asked", T0), true, "nobody else's");
  noteErase(sql, ANN, "erased", T0, T0 + 91 * DAY);
  assert.equal(eraseSent(sql, BEN, "asked", T0), false, "nothing kept past 90 days");
  ok("a deleted account's rows go; nothing is kept past 90 days");
}

console.log(`\nall ${n} passed`);
