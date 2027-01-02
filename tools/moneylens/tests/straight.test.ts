// Where a sign-in starts by itself (web/app/straight.ts): for somebody who was let in on this browser and did not sign out,
// or who came by a link on changle.ca just now; for nobody else, and not twice in two minutes.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { letIn, straight } from "../web/app/straight";

/** A page of a browser: where it is, where it came from and how, and what the browser keeps for it. */
function page({ from = "", how = "navigate", at = "https://money.changle.ca/", kept = {}, tab = {}, refuses = false }: { from?: string; how?: string; at?: string; kept?: Record<string, string>; tab?: Record<string, string>; refuses?: boolean } = {}) {
  const store = (held: Record<string, string>) => ({
    getItem: (k: string) => { if (refuses) throw new Error("refused"); return held[k] ?? null; },
    setItem: (k: string, v: string) => { if (refuses) throw new Error("refused"); held[k] = v; },
    removeItem: (k: string) => { if (refuses) throw new Error("refused"); delete held[k]; },
  });
  const set = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  set("localStorage", store(kept));
  set("sessionStorage", store(tab));
  set("location", new URL(at));
  set("document", { referrer: from });
  set("performance", { now: () => 0, getEntriesByType: () => (how ? [{ type: how }] : []) });
  return { kept, tab };
}
const was = Object.fromEntries(["localStorage", "sessionStorage", "location", "document", "performance"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
const clock = Date.now;
afterEach(() => {
  Date.now = clock;
  for (const [name, had] of Object.entries(was)) had ? Object.defineProperty(globalThis, name, had) : delete (globalThis as Record<string, unknown>)[name];
});

test("nobody this browser knows, come from nowhere or from elsewhere: the page waits for a press", () => {
  for (const from of ["", "https://elsewhere.example/", "https://changle.ca.elsewhere.example/", "https://notchangle.ca/", "https://elsewhere.ca/", "https://money.changle.ca/demo"]) {
    const { kept, tab } = page({ from });
    assert.equal(straight(), false, from || "no referrer");
    assert.deepEqual([kept, tab], [{}, {}], "and nothing is kept");
  }
});

test("by a link on changle.ca: straight on, once", () => {
  const { tab } = page({ from: "https://changle.ca/" });
  Date.now = () => 1_800_000_000_000;
  assert.equal(straight(), true);
  assert.deepEqual(tab, { "moneylens.went": "1800000000000" });
  Date.now = () => 1_800_000_119_999;
  assert.equal(straight(), false, "a sign-in that did not hold is not begun again and again");
  Date.now = () => 1_800_000_120_000;
  assert.equal(straight(), true);
});

test("loaded again, or come back to: the link that led here once says nothing any more", () => {
  for (const how of ["reload", "back_forward", "prerender", ""]) {
    page({ from: "https://changle.ca/", how });
    assert.equal(straight(), false, how || "a browser that does not say");
  }
});

test("let in before on this browser: straight on, wherever they come from; signed out, not", () => {
  const { kept } = page();
  letIn(true);
  assert.deepEqual(kept, { "moneylens.in": "1" }, "one letter, of nobody");
  assert.equal(straight(), true);
  page({ kept, how: "reload" });
  assert.equal(straight(), true, "in another tab");
  letIn(false);
  assert.deepEqual(kept, {});
  page({ kept });
  assert.equal(straight(), false);
});

test("a browser that keeps nothing: it takes a press, and nothing breaks", () => {
  page({ from: "https://changle.ca/", refuses: true });
  assert.doesNotThrow(() => { letIn(true); letIn(false); });
  assert.equal(straight(), false);
});
