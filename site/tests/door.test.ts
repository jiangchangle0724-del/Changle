/* A tool's door, at its own page (src/lib/door.ts). Run with `npx tsx tests/door.test.ts` */
import assert from "node:assert/strict";

const kept = new Map<string, string>();
let went = "";
let answer: () => Promise<Response> = async () => Response.json({ eat: true });
let asked = 0;
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) },
  location: { replace: (to: string) => void (went = to) },
  fetch: (url: string, o?: { signal?: AbortSignal }) => {
    asked++;
    assert.equal(url, "https://rooms.changle.ca/api/doors");
    return Promise.race([answer(), new Promise<Response>((_, no) => o?.signal?.addEventListener("abort", () => no(new Error("aborted"))))]);
  },
});
const { atTheDoor, shutLast, signedIn, signInAt, signInFirst } = await import("../src/lib/door");
let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

assert.equal(shutLast("eat"), null);
assert.equal(await atTheDoor("eat", "/eat/"), true);
assert.equal(went, "/signin?next=%2Feat%2F");
assert.deepEqual([shutLast("eat"), shutLast("go")], [true, false]);
ok("shut, and nobody signed in: off to sign in, with the way back");

went = "";
assert.equal(await atTheDoor("go", "/go/"), false);
assert.equal(went, "");
ok("another tool's door is its own");

kept.set("changle.session", "a-session");
asked = 0;
assert.deepEqual([signedIn(), await atTheDoor("eat", "/eat/"), asked, went], [true, false, 0, ""]);
kept.delete("changle.session");
ok("someone signed in isn't asked, and nor is the server");

for (const bad of [async () => new Response("no", { status: 503 }), async () => new Response("<html>"), async () => Promise.reject(new Error("offline"))]) {
  answer = bad;
  assert.equal(await atTheDoor("eat", "/eat/"), false);
}
answer = () => new Promise(() => {});
assert.equal(await atTheDoor("eat", "/eat/", 30), false);
assert.equal(went, "");
ok("no answer, or a slow one: the door is open");

answer = async () => (kept.set("changle.session", "just-now"), Response.json({ eat: true }));
assert.equal(await atTheDoor("eat", "/eat/"), false);
assert.equal(went, "");
ok("signed in in another tab meanwhile: straight in");
kept.delete("changle.session");
kept.delete("changle.doors");
went = "";
answer = async () => Response.json({ eat: true, order: true });
assert.deepEqual([await signInFirst("order"), await signInFirst("keep"), shutLast("order"), went], [true, false, true, ""]);
for (const bad of [async () => new Response("no", { status: 503 }), async () => Promise.reject(new Error("offline"))]) {
  answer = bad;
  assert.equal(await signInFirst("order"), true, "no answer: as it last stood");
}
kept.delete("changle.doors");
assert.equal(await signInFirst("order"), false, "and nobody is stopped who never heard");
kept.set("changle.session", "a-session");
asked = 0;
assert.deepEqual([await signInFirst("order"), asked], [false, 0]);
assert.equal(signInAt("/tuan/t/k7m?go=checkout"), "/signin?next=%2Ftuan%2Ft%2Fk7m%3Fgo%3Dcheckout");
ok("looked at first: whether it's time to sign in is said, and nobody is sent anywhere");
console.log(`\nall ${n} passed`);
