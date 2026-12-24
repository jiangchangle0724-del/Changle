// The ticket in 约时间 a meal is for (src/client/ticket.ts): which one, for how long, and which tables go on it.
import assert from "node:assert/strict";
import test from "node:test";
import { along, ticketFor, ticketHere } from "../src/client/ticket";

const stored = () => {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
};
const g = globalThis as unknown as { localStorage: unknown; sessionStorage: unknown; location: { search: string } };
g.localStorage = stored();
g.sessionStorage = stored();
const at = (search: string) => void (g.location = { search });

/** Seven in the evening of a day in Vancouver, which is seven hours behind UTC. */
const evening = (day: number) => Date.UTC(2027, 0, day, 19 + 7);

test("a page knows its ticket by its address, and by nothing that isn't a ticket's code", () => {
  at("?from=when&ticket=abcdefgh");
  assert.deepEqual(ticketHere(), { code: "abcdefgh", path: "/when/abcdefgh", title: null });
  for (const search of ["", "?ticket=", "?ticket=../admin", "?ticket=ABCDEFGH", "?ticket=abcdefgh%2Fx"]) {
    at(search);
    assert.equal(ticketHere(), null, search);
  }
});

test("a table goes on it when the meal is that day, also back from a look at the places; never without one", () => {
  const link = (at: number | null) => ({ at, occasion: "friends" as const });
  at("");
  assert.equal(ticketFor(link(null)), null);
  assert.equal(along(null, evening(8)), "");
  at("?from=when&ticket=abcdefgh");
  const mine = ticketFor(link(evening(8)));
  assert.equal(along(mine, evening(8)), "?ticket=abcdefgh");
  assert.equal(along(mine, evening(8) + 4 * 3600_000), "?ticket=abcdefgh", "later the same evening");
  assert.equal(along(mine, evening(8) + 6 * 3600_000), "", "past midnight is another day");
  assert.equal(along(mine, evening(9)), "");
  assert.equal(along(mine, null), "", "a meal now isn't that one");
  at("");
  assert.deepEqual(ticketFor({ at: null, occasion: "casual" }), mine, "still that meal, at its time and for what it's for");
  // the time in the link has gone by: it's about today
  at("?from=when&ticket=abcdefgh");
  assert.equal(along(ticketFor(link(null)), null), "?ticket=abcdefgh");
});
