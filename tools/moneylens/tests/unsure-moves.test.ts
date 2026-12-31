// Two lines that could be one move but only one reads like one: asked, never paired by a guess (C40's open part).
// Everything here is invented (SEC-12).
import assert from "node:assert/strict";
import { test } from "node:test";
import { txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { unsureMoves } from "../src/app/moves";
import { overviewOf } from "../src/app/overview";
import { answerMove, choose } from "../src/app/transactions";
import type { AccountKind, ParsedLine } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const empty = async () => Store.open(await testVault(), new MemoryCache());
const line = (amount: number, description: string, posted = "2026-08-10", type?: string): ParsedLine => ({ amount, posted, description, ...(type ? { type } : {}) });
/** A statement of invented lines, saved into a new account of its kind. */
function statement(store: Store, kind: AccountKind, ...lines: ParsedLine[]) {
  const saved = save(store, preview(store, { parser: "invented", account: { kind, currency: "CAD" }, lines, unread: 0, warnings: [] }), { account: { name: `Invented ${kind} ${lines[0]!.description}`, kind } });
  assert.ok(saved.ok);
  return txns(store, saved.account);
}
const totals = (store: Store) => overviewOf(store, { today: "2026-08-31" }).currencies[0]!.totals;

test("one side worded like a move: not paired at the import, asked; same money pairs both", async () => {
  const store = await empty();
  const [out] = statement(store, "chequing", line(-50000, "TFR-TO 1234"));
  const [into] = statement(store, "savings", line(50000, "DEPOSIT", "2026-08-11"));
  assert.equal(store.get(out!.id)?.pair, undefined, "never paired by a guess");
  assert.deepEqual(unsureMoves(store).map((p) => [p.out, p.in, p.sure]), [[out!.id, into!.id, false]]);
  // (the first says by itself that it went to an account of the person's own: own-moves.test.ts)
  assert.deepEqual([totals(store).spending, totals(store).income], [0, 50000], "the deposit is counted until answered");
  assert.deepEqual(answerMove(store, out!.id, into!.id, true), { ok: true });
  assert.equal(store.get(out!.id)?.pair, into!.id);
  assert.equal(store.get(into!.id)?.pair, out!.id);
  assert.deepEqual([totals(store).spending, totals(store).income, totals(store).movedOut, totals(store).movedIn], [0, 0, 50000, 50000]);
  assert.deepEqual(unsureMoves(store), []);
  assert.deepEqual(answerMove(store, out!.id, into!.id, true), { ok: false, why: "invalid" }, "answered already");
});

test("not the same: those two are never asked again or paired, and a later true other half still pairs (C46)", async () => {
  const store = await empty();
  const [out] = statement(store, "chequing", line(-50000, "TFR-TO 1234"));
  const [into] = statement(store, "savings", line(50000, "DEPOSIT", "2026-08-11"));
  assert.deepEqual(answerMove(store, out!.id, into!.id, false), { ok: true });
  assert.deepEqual(unsureMoves(store), []);
  assert.deepEqual([store.get(out!.id)?.notWith, store.get(into!.id)?.notWith], [[into!.id], [out!.id]]);
  assert.equal(store.get(out!.id)?.unpaired, undefined);
  // a later statement's line worded like a move, of the same amount, is the move's other half; the deposit stays apart
  const [later] = statement(store, "savings", line(50000, "TRANSFER FROM CHEQUING", "2026-08-11"));
  assert.equal(store.get(out!.id)?.pair, later!.id);
  assert.equal(store.get(into!.id)?.pair, undefined);
  assert.deepEqual(unsureMoves(store), []);
});

test("only pairs with one worded side are asked; both worded are paired at the import; neither, nothing", async () => {
  const store = await empty();
  statement(store, "chequing", line(-12000, "TRANSFER TO SAVINGS"), line(-7000, "GROCER"), line(-3300, "TFR-TO 5678"));
  statement(store, "savings", line(12000, "TRANSFER FROM CHEQUING"), line(7000, "DEPOSIT"), line(3300, "DEPOSIT", "2026-08-20"));
  // the first pair was sure: paired when the second statement was saved
  assert.ok(txns(store).filter((t) => Math.abs(t.amount) === 12000).every((t) => t.pair !== undefined));
  // GROCER and DEPOSIT: neither reads like a move. TFR-TO and a deposit ten days later: too far apart
  assert.deepEqual(unsureMoves(store), []);
});

test("a line the person filed is never offered (CLS-1), and an offer is only for open accounts", async () => {
  const store = await empty();
  const [out] = statement(store, "chequing", line(-50000, "TFR-TO 1234"));
  const [into] = statement(store, "savings", line(50000, "DEPOSIT", "2026-08-11"));
  assert.ok(choose(store, into!.id, "other-income").ok);
  assert.deepEqual(unsureMoves(store), []);
  assert.deepEqual(answerMove(store, out!.id, into!.id, true), { ok: false, why: "invalid" });
  assert.ok(choose(store, into!.id, null).ok);
  assert.equal(unsureMoves(store).length, 1);
  assert.ok(store.change(txns(store).find((t) => t.id === into!.id)!.account, { closed: true }).ok);
  assert.deepEqual(unsureMoves(store), []);
});
