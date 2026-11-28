// What the import screen says once a statement is saved and sent (src/app/saving.ts), case by case. The cases that
// come from a real store and a copy that refuses are in tests/review-fixes.test.ts; the screen in the browser check.
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterSaving } from "../src/app/saving";
import type { Synced } from "../src/vault/sync";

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
