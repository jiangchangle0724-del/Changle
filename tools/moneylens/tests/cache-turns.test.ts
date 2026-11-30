/**
 * One screen after another on the same page (src/web/idbcache.ts, `holdCache`; web/app/ui/room.ts, `openRoom`): a
 * screen that goes while it is still taking this device's copy lets it go once it has it, and the next screen waits for
 * that instead of finding the copy held and calling it "another tab". Found as a step of the browser check that timed
 * out now and then (back from the erase screen to the home, through Privacy and data, quickly). The browser's locks and
 * storage are stand-ins, as in tests/review-ledger-codex.test.ts; the real ones are scripts/check-app.ts's.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MemoryCache } from "../src/vault/memory";
import { Store } from "../src/vault/sync";
import { openRoom } from "../web/app/ui/room";
import { testVault } from "./vaulthelp";

const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

test("a screen that goes while still taking the copy: the next one waits for it, and gets the copy", async (t) => {
  const vault = await testVault();
  const locks = new Set<string>();
  const opened: (() => void)[] = [];
  let open = 0;
  const before = [Object.getOwnPropertyDescriptor(globalThis, "navigator"), Object.getOwnPropertyDescriptor(globalThis, "indexedDB")];
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      locks: {
        async request(name: string, _options: { ifAvailable: boolean }, callback: (lock: object | null) => unknown) {
          if (locks.has(name)) return callback(null);
          locks.add(name);
          try {
            return await callback({ name });
          } finally {
            locks.delete(name);
          }
        },
      },
    },
  });
  // (opening the device's storage waits until the test lets it: the first screen is still taking the copy when it goes)
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: {
      open() {
        open++;
        const request = { result: { close() {} }, onsuccess: null as null | (() => void) };
        opened.push(() => request.onsuccess?.());
        return request;
      },
    },
  });
  const disk = new MemoryCache();
  const realOpen = Store.open.bind(Store);
  const opening = t.mock.method(Store, "open", (v: Parameters<typeof Store.open>[0]) => realOpen(v, disk));
  try {
    const first = openRoom(vault);
    await turn();
    // the first screen has the lock and is opening the storage; the next one asks now
    assert.deepEqual([locks.size, open], [1, 1]);
    const next = openRoom(vault);
    await turn();
    // it waits: it has not asked for the lock (which would have said "taken")
    assert.deepEqual([locks.size, open], [1, 1]);
    opened.shift()!();
    const had = await first;
    assert.notEqual(had, "taken");
    // the first screen has gone meanwhile, so it lets go as soon as it has the copy
    if (had !== "taken") had.release();
    await turn();
    await turn();
    opened.shift()?.();
    const room = await next;
    assert.notEqual(room, "taken", "the next screen got the copy, not 'another tab'");
    assert.deepEqual([locks.size, open], [1, 2]);
    if (room !== "taken") room.release();
    await turn();
    assert.equal(locks.size, 0);
  } finally {
    opening.mock.restore();
    for (const [index, name] of ["navigator", "indexedDB"].entries()) {
      const descriptor = before[index];
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});
