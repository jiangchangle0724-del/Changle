// What 随便 may do with a ticket on a phone that has it (src/ticket.ts): the names it goes by are the
// ones this tool's own pages and server use.
import assert from "node:assert/strict";
import test from "node:test";
import { keyFor, recents, remember } from "../src/client/api";
import { tableOnTicket, ticketPath, ticketTitle } from "../src/ticket";

const kept = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (name: string) => kept.get(name) ?? null, setItem: (name: string, value: string) => void kept.set(name, value), removeItem: (name: string) => void kept.delete(name) },
});
const code = "abcdefgh";

test("a ticket's address, and its name on a phone that has opened it", () => {
  assert.equal(ticketPath(code), "/when/abcdefgh");
  for (const no of [null, "", "abc", "ABCDEFGH", "abcdefgh/x", "../../eat"]) assert.equal(ticketPath(no), null, String(no));
  assert.equal(ticketTitle(code), null);
  remember({ code, title: "周五火锅", mine: true, at: Date.now() });
  assert.equal(recents()[0].title, "周五火锅");
  assert.equal(ticketTitle(code), "周五火锅");
  kept.set("when.recent", "not a list");
  assert.equal(ticketTitle(code), null);
});

test("the table goes on the ticket with the phone's own key for it, and not without one", async () => {
  const sent: { url: string; init: RequestInit }[] = [];
  let ok = true;
  globalThis.fetch = (async (url: string, init: RequestInit) => (sent.push({ url, init }), new Response("{}", { status: ok ? 200 : 403 }))) as typeof fetch;
  const at = { table: "1234", born: 1766000000000 };
  assert.equal(await tableOnTicket(code, at), false, "a phone that never had the ticket");
  assert.equal(sent.length, 0);
  const key = keyFor(code);
  assert.equal(await tableOnTicket(code, at), true);
  assert.equal(sent[0].url, "/when/api/e/abcdefgh/host");
  assert.equal((sent[0].init.headers as Record<string, string>)["x-when-key"], key);
  assert.deepEqual(JSON.parse(String(sent[0].init.body)), { do: "edit", spot: at });
  ok = false;
  assert.equal(await tableOnTicket(code, at), false, "a guest's phone: only the host says where");
  globalThis.fetch = (async () => Promise.reject(new TypeError("offline"))) as typeof fetch;
  assert.equal(await tableOnTicket(code, at), false);
});
