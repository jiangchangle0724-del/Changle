import assert from "node:assert/strict";
import test from "node:test";
import type { Ask } from "../src/app/door";
import { beginUsage, countUsage, flushUsage, rememberSource } from "../web/app/ui/usage";

test("browser usage: memory only, minute flush, hidden keepalive, source only with signup, signed-in only", async () => {
  const requests: { action: string; body: unknown; parting?: boolean }[] = [];
  const ask: Ask = async (action, body, parting) => { requests.push({ action, body, parting }); return { status: 200, json: { ok: true } }; };
  const storage = new Map<string, string>();
  let interval: (() => void) | undefined;
  let visibility: (() => void) | undefined;
  const doc = { visibilityState: "visible", addEventListener: (_name: string, callback: () => void) => { visibility = callback; }, removeEventListener: () => { visibility = undefined; } };
  const previous = Object.fromEntries(["document", "location", "sessionStorage", "setInterval", "clearInterval"].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries({ document: doc, location: { search: "?from=qr" }, sessionStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) }, setInterval: (callback: () => void, ms: number) => { assert.equal(ms, 60_000); interval = callback; return 1; }, clearInterval: () => { interval = undefined; } })) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  let stop: (() => void) | undefined;
  try {
    countUsage("vault-opened"); flushUsage();
    assert.equal(requests.length, 0);
    rememberSource();
    stop = beginUsage(ask);
    countUsage("signup"); countUsage("signup"); countUsage("import-saved"); countUsage("import-saved");
    assert.equal(requests.length, 0, "events do not make requests one by one");
    interval!();
    assert.deepEqual(requests, [{ action: "usage", body: { signup: 1, "import-saved": 2, from: "qr" }, parting: false }]);
    interval!(); assert.equal(requests.length, 1, "empty timer does not request");
    countUsage("signup"); countUsage("lines-opened");
    visibility!(); assert.equal(requests.length, 1, "visible page does not flush");
    doc.visibilityState = "hidden"; visibility!();
    assert.deepEqual(requests[1], { action: "usage", body: { "lines-opened": 1 }, parting: true });
    assert.deepEqual([...storage], [["moneylens.from", "qr"]], "no counters or identifiers persisted");
    countUsage("goal-set"); stop(); stop = undefined;
    countUsage("vault-opened"); flushUsage();
    assert.equal(requests.length, 2, "signing out drops pending and later events");
    assert.equal(interval, undefined); assert.equal(visibility, undefined);
  } finally {
    stop?.();
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
