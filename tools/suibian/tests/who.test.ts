// A changle.ca account at 随便's table: its session is asked about at the rooms server, never trusted by itself.
import assert from "node:assert/strict";
import { test } from "node:test";
import { doorShut, sessionOf, whoIs, type Kept } from "../src/server/who";

const TOKEN = "made-up-session-for-tests-0123456789";
const ask = (auth?: string) => new Request("https://changle.ca/eat/api/me", { headers: auth ? { authorization: auth } : {} });
const cache = () => {
  const kept = new Map<string, Response>();
  const c: Kept & { kept: Map<string, Response> } = {
    kept,
    match: async (key) => kept.get(key.url)?.clone(),
    put: async (key, res) => void kept.set(key.url, res),
  };
  return c;
};
const site = (answer: () => Response | Promise<Response>) => {
  const asked: Request[] = [];
  return { asked, fetch: (async (url: string, init?: RequestInit) => (asked.push(new Request(url, init)), answer())) as unknown as Fetcher["fetch"] };
};

test("only something shaped like a session is one", () => {
  assert.equal(sessionOf(ask(`Bearer ${TOKEN}`)), TOKEN);
  assert.equal(sessionOf(ask()), null);
  assert.equal(sessionOf(ask("Basic abc")), null);
  assert.equal(sessionOf(ask("Bearer short")), null);
  assert.equal(sessionOf(ask(`Bearer ${TOKEN}; drop table`)), null);
});

test("the account the rooms server names, asked once and kept a while without the session itself", async () => {
  const s = site(() => new Response(JSON.stringify({ user: { id: "uabc123def", name: "  小明明明明明明明明明明明明明明明明明  ", email: "x@example.com" } })));
  const c = cache();
  const got = await whoIs(TOKEN, s, c);
  assert.ok(got.ok);
  assert.equal(got.who.id, "uabc123def");
  assert.equal(Array.from(got.who.name).length, 16, "as much of the name as a seat shows");
  assert.deepEqual(Object.keys(got.who).sort(), ["id", "name"], "nothing else is kept");
  assert.equal(s.asked[0].headers.get("authorization"), `Bearer ${TOKEN}`);
  assert.deepEqual(await whoIs(TOKEN, s, c), got);
  assert.equal(s.asked.length, 1, "the second time it's remembered");
  for (const key of c.kept.keys()) assert.ok(!key.includes(TOKEN));
});

test("nobody's session, a shut-out account and a silent server are told apart, and none is kept", async () => {
  const c = cache();
  for (const [answer, error] of [
    [() => new Response("{}", { status: 401 }), "signin"],
    [() => new Response("{}", { status: 403 }), "signin"],
    [() => new Response("{}", { status: 500 }), "down"],
    [() => new Response(JSON.stringify({ user: null })), "signin"],
    [() => new Response(JSON.stringify({ user: { id: "../../x" } })), "signin"],
    [() => new Response("not json"), "down"],
    [() => Promise.reject(new Error("no network")), "down"],
  ] as const) {
    assert.deepEqual(await whoIs(TOKEN, site(answer), c), { ok: false, error });
  }
  assert.equal(c.kept.size, 0);
});

test("a cache that fails doesn't stop anyone signing in", async () => {
  const broken: Kept = { match: () => Promise.reject(new Error("no")), put: () => Promise.reject(new Error("no")) };
  const got = await whoIs(TOKEN, site(() => new Response(JSON.stringify({ user: { id: "uabc123def", name: "A" } }))), broken);
  assert.deepEqual(got, { ok: true, who: { id: "uabc123def", name: "A" } });
});

test("the door: the rooms server's word, asked once a minute; when it can't say, as it last was", async () => {
  let says = () => new Response(JSON.stringify({ eat: true, go: false }));
  const s = site(() => says());
  assert.equal(await doorShut(undefined, 0), false, "no rooms server bound: open");
  assert.equal(await doorShut(s, 1000), true);
  says = () => new Response(JSON.stringify({ eat: false }));
  assert.equal(await doorShut(s, 30_000), true, "within the minute it isn't asked again");
  assert.equal(s.asked.length, 1);
  assert.equal(await doorShut(s, 62_000), false);
  says = () => new Response(JSON.stringify({ eat: true }));
  assert.equal(await doorShut(s, 130_000), true);
  says = () => new Response("down", { status: 503 });
  assert.equal(await doorShut(s, 200_000), true, "as it last was");
});
