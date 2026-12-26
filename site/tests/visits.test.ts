/**
 * How often somebody has come by themselves, and when the site asks whether they'd like an account (src/lib/visits.ts).
 *   npx tsx tests/visits.test.ts
 */
import assert from "node:assert/strict";
const kept = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } });
const { ASKS_ON, byThemselves, came, due, noteAsked, readCame } = await import("../src/lib/visits");
let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);
const H = 3600_000;
const T = Date.parse("2026-12-26T12:00:00-07:00");

{
  const by = (path: string, from = "direct") => byThemselves(`https://changle.ca${path}`, from);
  assert.deepEqual(["/", "/tools", "/g/truth-or-dare", "/en/", "/me", "/tools/price"].map((p) => by(p)), Array(6).fill(true));
  assert.deepEqual(["/t/KTV7", "/u/uabc123?from=friend", "/split/abc", "/when/xyz", "/tuan/t/shop", "/zh/t/KTV7", "/chat/uabc123"].map((p) => by(p)), Array(7).fill(false));
  assert.deepEqual(["search", "internal", "friend", "qr", "wx", "xhs", "other", "poster"].map((from) => by("/", from)), [true, true, false, false, false, false, false, false]);
  ok("a friend's table, page, ledger or link is not coming by themselves; the site's own pages are");
}
{
  assert.equal(due(came(true, T)), false);
  came(true, T + 5 * 60_000);
  came(true, T + 2 * H);
  assert.equal(readCame().n, 1);
  ok("opened again within hours, it is the same visit");
  came(false, T + 9 * H);
  assert.equal(readCame().n, 1);
  assert.equal(due(came(true, T + 24 * H)), false);
  assert.equal(due(came(true, T + 48 * H)), true);
  ok("a friend's link in between doesn't count; the third time by themselves, it asks");
  noteAsked();
  assert.equal(due(readCame()), false);
  for (let day = 3; day < 9; day++) assert.equal(due(came(true, T + day * 24 * H)), false, `visit ${readCame().n}`);
  assert.equal(due(came(true, T + 9 * 24 * H)), true);
  assert.equal(readCame().n, ASKS_ON[1]);
  noteAsked();
  for (let day = 10; day < 60; day++) assert.equal(due(came(true, T + day * 24 * H)), false);
  ok("not now: once more on the tenth, and never again");
}
{
  kept.set("changle.came", "{nonsense");
  assert.deepEqual(readCame(), { n: 0, at: 0, asked: 0 });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => { throw new Error("off"); } });
  for (let day = 0; day < 9; day++) assert.equal(due(came(true, T + day * 24 * H)), false);
  ok("a phone that keeps nothing is never asked");
}
console.log("\nall passed");
