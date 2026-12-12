import { request } from "./accounthelp";
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { ASK_MS, askOver, codeIn, draftAccount, enter, keep, standing, type Ask } from "../src/app/door";
import { signIn } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { sqlite } from "./sqlremote";

const A = "uaaaaaa1";
const T0 = Date.UTC(2026, 10, 26, 21, 0, 0);
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A })!;

/** One person's database, and devices that ask it the way a browser does: through JSON. */
function server() {
  const db = sqlite();
  let now = T0;
  const device = async (): Promise<Ask> => {
    const hash = (await hashOf(newToken()))!;
    assert.equal(signIn(db, { account: A, session: newId(), hash, label: "Chrome on Windows", owner: false }, now++, cfg.gate), "ok");
    return async (action, body = {}) => {
      const bytes = new TextEncoder().encode(JSON.stringify(body));
      const answer = await request(db, { account: A, hash, action, body: bytes }, now++, cfg);
      return { status: answer.status, json: JSON.parse(JSON.stringify(answer.json ?? {})) as Record<string, unknown> };
    };
  };
  return { device };
}
const canned =
  (answers: Record<string, { status: number; json?: Record<string, unknown> } | null>): Ask =>
  async (action) => {
    const answer = answers[action];
    return answer === undefined ? { status: 404, json: { ok: false, why: "no-such-thing" } } : answer && { status: answer.status, json: answer.json ?? {} };
  };

test("the handoff code is read from the address's fragment, and only when that is all the fragment is", () => {
  const code = newToken();
  assert.equal(codeIn(`#h=${code}`), code);
  assert.equal(codeIn(`#h=${"a".repeat(20)}`), "a".repeat(20));
  assert.equal(codeIn(`#h=${"a".repeat(128)}`), "a".repeat(128));
  for (const fragment of ["", "#", "#h=", `#h=${"a".repeat(19)}`, `#h=${"a".repeat(129)}`, `#x=${code}`, `h=${code}`, `#h=${code}&next=/x`, `#h=${code} `, ` #h=${code}`, `#h=${code}\n`, `#h=${code.slice(0, 20)}/../x`, `#H=${code}`, `?h=${code}`, `#h=${code}#h=${code}`])
    assert.equal(codeIn(fragment), null, JSON.stringify(fragment));
});

test("a sign-in ends one of nine ways, and only one of them is in", async () => {
  const sent: unknown[] = [];
  const answers: [{ status: number; json?: Record<string, unknown> } | null, string][] = [
    [{ status: 200, json: { ok: true } }, "ok"],
    [{ status: 200, json: {} }, "server"],
    [{ status: 401, json: { ok: false, why: "code" } }, "code"],
    [{ status: 400, json: { ok: false, why: "no-nonce" } }, "code"],
    [{ status: 403, json: { ok: false, why: "not-admitted" } }, "not-admitted"],
    [{ status: 403, json: { ok: false, why: "closed" } }, "closed"],
    [{ status: 403, json: { ok: false, why: "origin" } }, "server"],
    [{ status: 429, json: { ok: false, why: "too-many" } }, "too-many"],
    // (too many requests from this address in a minute is not this account's dozen sign-ins an hour: the wait is a minute)
    [{ status: 429, json: { ok: false, why: "slow-down" } }, "slow-down"],
    [{ status: 429, json: {} }, "too-many"],
    [{ status: 503, json: { ok: false, why: "try-again" } }, "try-again"],
    [{ status: 503, json: { ok: false, why: "not-set-up" } }, "server"],
    [{ status: 500, json: { ok: false, why: "unavailable" } }, "server"],
    [null, "offline"],
  ];
  for (const [answer, ended] of answers) {
    const ask: Ask = async (action, body) => (sent.push([action, body]), answer && { status: answer.status, json: answer.json ?? {} });
    assert.equal(await enter(ask, "the-code-as-it-came-in"), ended, JSON.stringify(answer));
  }
  assert.deepEqual(sent[0], ["session", { code: "the-code-as-it-came-in" }]);
});

test("where things stand: signed out, no vault yet, a vault and whether this session has opened it", async () => {
  const s = server();
  const phone = await s.device();
  assert.deepEqual(await standing(phone), { at: "no-vault", consent: [], closing: null });
  for (const [answer, stands] of [
    [{ status: 401, json: { ok: false, why: "signed-out" } }, { at: "signed-out", why: "no-session" }],
    [{ status: 403, json: { ok: false, why: "not-admitted" } }, { at: "signed-out", why: "not-admitted" }],
    [{ status: 403, json: { ok: false, why: "closed" } }, { at: "signed-out", why: "closed" }],
    [{ status: 403, json: { ok: false, why: "origin" } }, { at: "trouble", why: "server" }],
    // (told to slow down: nothing is wrong with the server, and it is not said to be)
    [{ status: 429, json: { ok: false, why: "slow-down" } }, { at: "trouble", why: "busy" }],
    [{ status: 500, json: {} }, { at: "trouble", why: "server" }],
    [{ status: 200, json: { ok: false } }, { at: "trouble", why: "server" }],
    [{ status: 200, json: { ok: true, vault: 5, ways: [] } }, { at: "trouble", why: "server" }],
    [{ status: 200, json: { ok: true, vault: "v", ways: "none" } }, { at: "trouble", why: "server" }],
    [{ status: 200, json: { ok: true, vault: null } }, { at: "no-vault", consent: [], closing: null }],
    [{ status: 200, json: { ok: true, vault: "v", ways: [{ id: "i", kind: "account" }, { kind: 7 }, null], unlocked: "yes" } }, { at: "vault", vault: "v", kinds: ["account"], unlocked: false, consent: [], closing: null }],
    [null, { at: "trouble", why: "offline" }],
  ] as const)
    assert.deepEqual(await standing(canned({ vault: answer })), stands, JSON.stringify(answer));
});

test("keeping a vault: what each answer means", async () => {
  for (const [answer, said] of [
    [{ status: 200, json: { ok: true, vault: newId() } }, "server"],
    [{ status: 200, json: { ok: false, vault: newId() } }, "server"],
    [{ status: 409, json: { ok: false, why: "another-vault" } }, "another"],
    [{ status: 401, json: {} }, "signed-out"],
    [{ status: 403, json: {} }, "signed-out"],
    [{ status: 429, json: { ok: false, why: "slow-down" } }, "busy"],
    [{ status: 400, json: {} }, "server"],
    [{ status: 500, json: {} }, "server"],
    [null, "offline"],
  ] as const) {
    const ask: Ask = async () => answer;
    assert.equal(await keep(ask, await draftAccount()), said);
  }
});

test("asking over the network: a POST of JSON to this origin, and no answer is null", async () => {
  const seen: { url: string; init: RequestInit }[] = [];
  const ask = askOver(async (input, init) => {
    seen.push({ url: String(input), init: init! });
    return new Response(JSON.stringify({ ok: true, vault: null }), { status: 200 });
  });
  assert.deepEqual(await ask("vault"), { status: 200, json: { ok: true, vault: null } });
  assert.deepEqual(await ask("vault/open", { kind: "account" }), { status: 200, json: { ok: true, vault: null } });
  const { url, init } = seen[1]!;
  assert.equal(url, "/api/vault/open");
  assert.deepEqual([init.method, init.credentials, init.cache, init.redirect, init.body], ["POST", "same-origin", "no-store", "error", `{"kind":"account"}`]);
  assert.deepEqual(init.headers, { "Content-Type": "application/json" });
  assert.equal(seen[0]!.init.body, "{}");
  // a request made as the page goes away is one the browser is asked to send even so; no other is
  assert.deepEqual(seen.map((one) => one.init.keepalive), [false, false]);
  await ask("vault/lock", {}, true);
  await ask("vault/lock", {}, false);
  assert.deepEqual(seen.slice(2).map((one) => [one.url, one.init.body, one.init.keepalive]), [["/api/vault/lock", "{}", true], ["/api/vault/lock", "{}", false]]);
  // an answer that is not JSON, or is JSON and no object, is an answer with nothing in it
  for (const body of ["<html>", "[1,2]", "5", "null", ""]) assert.deepEqual(await askOver(async () => new Response(body, { status: 502 }))("vault"), { status: 502, json: {} });
  // a request that fails, and one that takes too long, are no answer
  assert.equal(await askOver(async () => Promise.reject(new TypeError("network")))("vault"), null);
  const slow = askOver((_input, init) => new Promise((_resolve, reject) => init!.signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))), "/api", 30);
  const began = Date.now();
  assert.equal(await slow("vault"), null);
  assert.ok(Date.now() - began < 2000);
  assert.equal(ASK_MS, 20_000);
});
