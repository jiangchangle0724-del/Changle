// What the import screen says once a statement is saved and sent (src/app/saving.ts), case by case. The cases that
// come from a real store and a copy that refuses are in tests/review-fixes.test.ts; the screen in the browser check.
import assert from "node:assert/strict";
import { test } from "node:test";
import { accounts, txns } from "../src/app/ledger";
import { preview, save } from "../src/app/incoming";
import { afterSaving, cameIn } from "../src/app/saving";
import type { ParsedLine } from "../src/core/model";
import { MemoryCache } from "../src/vault/memory";
import { Store, type Synced } from "../src/vault/sync";
import { testVault } from "./vaulthelp";

const ok: Synced = { ok: true, received: 0, sent: 1, clashes: [] };
const no = (why: string): Synced => ({ ok: false, why: why as never, received: 0, sent: 0, clashes: [] });
const say = (o: Partial<Parameters<typeof afterSaving>[0]>) => afterSaving({ kept: true, synced: ok, pending: 0, locked: false, keeps: true, ...o });

test("what is said after saving, in every case: sent, gone, kept nowhere, may not be saved, locked, today's writes, full, waiting", () => {
  // all on the server: said so, whether or not this device kept it, and whether or not the sync threw after the server took it
  assert.deepEqual(say({}), { sent: "savedSent" });
  assert.deepEqual(say({ kept: false }), { sent: "savedSent" });
  assert.deepEqual(say({ synced: null }), { sent: "savedSent" });
  assert.deepEqual(say({ keeps: false }), { sent: "savedSent" });
  // nothing left to send while the server is out of reach (every line was held already): sent, not waiting
  assert.deepEqual(say({ synced: no("offline") }), { sent: "savedSent" });
  assert.deepEqual(say({ synced: no("offline"), keeps: false }), { sent: "savedSent" });
  // the vault is no longer on the server: not saved, wherever it was kept
  assert.deepEqual(say({ synced: no("wrong-vault"), pending: 3 }), { sent: "savedGone" });
  assert.deepEqual(say({ synced: no("wrong-vault"), pending: 3, keeps: false }), { sent: "savedGone" });
  // not all sent, and this device keeps nothing: kept nowhere, whatever the reason it was not sent
  for (const synced of [no("offline"), no("quota-writes"), no("quota-bytes"), null, ok]) assert.deepEqual(say({ synced, pending: 2, keeps: false, locked: synced === ok }), { sent: "savedNowhere" });
  // not all sent, and this device's copy refused it, or the sync threw before the server took it all
  assert.deepEqual(say({ kept: false, synced: no("offline"), pending: 2 }), { sent: "savedUnsure" });
  assert.deepEqual(say({ synced: null, pending: 2 }), { sent: "savedUnsure" });
  // kept on this device, and why it is not on the server yet
  assert.deepEqual(say({ synced: no("locked"), pending: 2, locked: true }), { sent: "savedLocked" });
  assert.deepEqual(say({ synced: no("quota-writes"), pending: 2 }), { sent: "savedQuota" });
  assert.deepEqual(say({ synced: no("quota-bytes"), pending: 2 }), { sent: "savedFull" });
  assert.deepEqual(say({ synced: no("offline"), pending: 2 }), { sent: "savedPending", why: "offline" });
  assert.deepEqual(say({ synced: ok, pending: 2 }), { sent: "savedPending", why: "pending" });
});

test("what came in is told as the vault has it: a card's payment on both its statements is one move, and none of it spent", async () => {
  const store = await Store.open(await testVault(), new MemoryCache());
  /** One invented statement, saved into an account of its own; the id of its import. */
  const bring = (name: string, kind: "chequing" | "credit", lines: [string, number, string][]): string => {
    const parsed = lines.map(([posted, amount, description]): ParsedLine => ({ posted, amount, description }));
    const known = accounts(store).find((a) => a.name === name)?.id;
    const shown = preview(store, { parser: "csv", account: { kind, currency: "CAD" }, lines: parsed, unread: 0, warnings: [] }, known ?? "");
    const saved = save(store, shown, { account: known ?? { name, kind } });
    assert.ok(saved.ok && saved.importId);
    return saved.importId;
  };
  const before = bring("Invented chequing", "chequing", [["2026-11-03", -8_240, "SAFEWAY 0012"]]);
  const bank = bring("Invented chequing", "chequing", [["2026-12-01", 245_000, "INVENTED FOUNDRY PAYROLL"], ["2026-12-20", -60_000, "ONLINE PAYMENT 4417"], ["2026-12-21", -2_750, "QUILLMOSS 88"]]);
  // (by itself nobody knows what that line was)
  assert.deepEqual(cameIn(store, new Set([bank])), [{ currency: "CAD", category: "pay", amount: 245_000, lines: 1 }, { currency: "CAD", category: null, amount: -62_750, lines: 2 }]);
  const card = bring("Invented card", "credit", [["2026-12-05", -8_390, "SAFEWAY 0012"], ["2026-12-20", 60_000, "PAYMENT THANK YOU"]]);
  assert.equal(txns(store).filter((t) => t.pair !== undefined).length, 2);
  assert.deepEqual(cameIn(store, new Set([bank, card])), [
    { currency: "CAD", category: "pay", amount: 245_000, lines: 1 }, { currency: "CAD", category: "groceries", amount: -8_390, lines: 1 }, { currency: "CAD", category: null, amount: -2_750, lines: 1 },
  ]);
  // the card's alone still says that it was paid; and an earlier import is no part of any of it
  assert.deepEqual(cameIn(store, new Set([card])).map((p) => [p.category, p.amount]), [["card-payment", 60_000], ["groceries", -8_390]]);
  assert.deepEqual(cameIn(store, new Set([before])).map((p) => [p.category, p.amount]), [["groceries", -8_240]]);
  assert.deepEqual(cameIn(store, new Set()), []);
});
