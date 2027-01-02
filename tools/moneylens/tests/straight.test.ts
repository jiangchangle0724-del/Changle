// Where a sign-in starts by itself (web/app/straight.ts): for somebody who came by a link on changle.ca just now; for nobody
// else, and not twice in two minutes.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { straight } from "../web/app/straight";

/** A page of a browser: where it is, where it came from and how, and what the browser keeps for its tab. */
function page({ from = "", how = "navigate", at = "https://money.changle.ca/", tab = {}, refuses = false }: { from?: string; how?: string; at?: string; tab?: Record<string, string>; refuses?: boolean } = {}) {
  const set = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  set("sessionStorage", {
    getItem: (k: string) => { if (refuses) throw new Error("refused"); return tab[k] ?? null; },
    setItem: (k: string, v: string) => { if (refuses) throw new Error("refused"); tab[k] = v; },
  });
  set("location", new URL(at));
  set("document", { referrer: from });
  set("performance", { now: () => 0, getEntriesByType: () => (how ? [{ type: how }] : []) });
  return tab;
}
const was = Object.fromEntries(["sessionStorage", "location", "document", "performance"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
const clock = Date.now;
afterEach(() => {
  Date.now = clock;
  for (const [name, had] of Object.entries(was)) had ? Object.defineProperty(globalThis, name, had) : delete (globalThis as Record<string, unknown>)[name];
});

test("come from nowhere, from elsewhere or from a page of its own: the page waits for a press", () => {
  for (const from of ["", "https://elsewhere.example/", "https://changle.ca.elsewhere.example/", "https://notchangle.ca/", "https://elsewhere.ca/", "https://money.changle.ca/demo", "about:blank", "not an address"]) {
    const tab = page({ from });
    assert.equal(straight(), false, from || "no referrer");
    assert.deepEqual(tab, {}, "and nothing is kept");
  }
});

test("by a link on changle.ca: straight on, once", () => {
  const tab = page({ from: "https://changle.ca/" });
  Date.now = () => 1_800_000_000_000;
  assert.equal(straight(), true);
  assert.deepEqual(tab, { "moneylens.went": "1800000000000" });
  Date.now = () => 1_800_000_119_999;
  assert.equal(straight(), false, "a sign-in that did not hold is not begun again and again");
  Date.now = () => 1_800_000_120_000;
  assert.equal(straight(), true);
});

test("loaded again, or come back to: the link that led here once says nothing any more, after signing out for one", () => {
  for (const how of ["reload", "back_forward", "prerender", ""]) {
    page({ from: "https://changle.ca/", how });
    assert.equal(straight(), false, how || "a browser that does not say");
  }
});

test("a browser that keeps nothing: it takes a press, and nothing breaks", () => {
  page({ from: "https://changle.ca/", refuses: true });
  assert.equal(straight(), false);
});
