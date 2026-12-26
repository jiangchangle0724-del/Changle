/**
 * Asked to be friends by an email address or a phone number (worker/friendAsks.ts, src/shared/reach.ts): the real hub on
 * Node's SQLite. Above all: nobody can tell from any of it whether somebody has an account.
 *
 *   npx tsx --import ./tests/support/cloudflare.mjs tests/friend-asks.test.ts
 */
import assert from "node:assert/strict";
import { Hub, type Call } from "../worker/hub";
import { reachOf, telKey } from "../src/shared/reach";
import { ASK_LASTS, ASKS_A_DAY } from "../worker/friendAsks";
import { state } from "./support/hub";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);
type Row = Record<string, unknown>;

// ---------- what was typed ----------
{
  const by = (q: string) => reachOf(q)?.by ?? "name";
  assert.deepEqual(["Ann@Example.test ", "ann@example", "K7QM2P", "234567", "小明", "Steve 2000", "604 555 0199", "+1 (604) 555-0199", "138 0013 8000", "555-0199"].map(by), ["email", "name", "name", "name", "name", "name", "phone", "phone", "phone", "name"]);
  assert.deepEqual(["6045550199", "+1 604.555.0199", "1-604-555-0199", "001 604 555 0199"].map(telKey), Array(4).fill("16045550199"));
  assert.deepEqual(["13800138000", "+86 138 0013 8000", "0086 13800138000"].map(telKey), Array(3).fill("13800138000"));
  assert.deepEqual([reachOf("Ann.Lee@Example.test")!.said, reachOf("604 555 0199")!.said], ["a•••@example.test", "••• 0199"]);
  ok("an address, a number, or a name or code; one number in however many ways it is typed; what is left of it to show");
}

const s = state();
const hub = new Hub(s.ctx as never, { DEV_SHOW_CODES: "1", ADMIN_EMAILS: "boss@example.test", MASTER_EMAIL: "boss@example.test" } as never);
await s.ready();
const rang: { to: string; e: Row }[] = [];
(hub as unknown as { push: (to: string, e: Row) => void }).push = (to, e) => void rang.push({ to, e });
const req = (method: string, path: string, body?: unknown, token = "") => hub.call({ method, path, token, device: "d-0001", ip: `203.0.113.${n}`, body, phone: "p-0001", place: "" } as Call) as Promise<{ status: number; json: Row }>;
const clear = () => {
  (hub as unknown as { limits: Map<string, unknown> }).limits.clear();
  s.db.prepare("DELETE FROM gates").run();
};
type Who = { id: string; token: string };
const FORM = { v: 2, phone: "", city: "", gender: "female", bio: "", age: "25-34", adult: true };
const join = async (name: string, extra: Row = {}): Promise<Who> => {
  clear();
  const email = `${name}@example.test`;
  const c = (await req("POST", "/auth/code", { email, v: 2 })).json;
  const v = (await req("POST", "/auth/verify", { email, code: c.dev, ask: c.ask })).json;
  const up = (await req("POST", "/auth/signup", { ticket: v.ticket, ...FORM, name, ...extra })).json;
  return { id: (up.user as Row).id as string, token: up.token as string };
};
const ask = (who: Who, q: string) => req("POST", "/friends/ask", { q }, who.token);
const lists = async (who: Who) => (await req("GET", "/friends", undefined, who.token)).json as { friends: Row[]; incoming: Row[]; outgoing: Row[]; asks: Row[] };
const seen = async (who: Who, other: Who) => (await req("GET", `/users/${other.id}`, undefined, who.token)).json.relation;
const names = (r: Row[]) => r.map((x) => x.name);

const ann = await join("ann");
const ben = await join("ben", { phone: "(604) 555-0199" });

{
  rang.length = 0;
  const there = await ask(ann, "Ben@Example.test");
  const nobody = await ask(ann, "bob@example.test");
  assert.equal(there.status, 200);
  const shape = (r: { json: Row }) => ({ again: r.json.again, last: Object.keys((r.json.asks as Row[])[0]).sort() });
  assert.deepEqual(shape(there), shape(nobody));
  assert.deepEqual(((await lists(ann)).asks as Row[]).map((a) => a.said).sort(), ["b•••@example.test", "b•••@example.test"]);
  const mine = await lists(ann);
  assert.deepEqual([mine.outgoing, mine.friends, await seen(ann, ben)], [[], [], "none"]);
  assert.ok(!JSON.stringify(rang.filter((r) => r.to === ann.id)).includes("ben"), "nor is it heard on the asker's own phones");
  ok("an address with an account and one without get the same answer, and nothing on the asker's side tells them apart");

  const his = await lists(ben);
  assert.deepEqual([names(his.incoming), his.incoming[0].by, await seen(ben, ann)], [["ann"], "email", "received"]);
  assert.deepEqual(rang.filter((r) => r.to === ben.id).map((r) => (r.e.ask as Row)?.name), ["ann"]);
  assert.ok(!JSON.stringify([his, rang]).includes("ann@"), "who asks, not their address");
  ok("whoever has the address hears of it at once, and that it came by it");

  rang.length = 0;
  assert.equal((await ask(ann, "ben@example.test")).json.again, true);
  assert.deepEqual([rang.length, names((await lists(ben)).incoming)], [0, ["ann"]]);
  await req("DELETE", `/friends/${ann.id}`, undefined, ben.token);
  await ask(ann, "ben@example.test");
  assert.deepEqual([names((await lists(ben)).incoming), (await lists(ann)).asks.length], [[], 2]);
  ok("asked again, it rings nobody twice; turned down, it stays so, and the asker isn't told");
}
{
  const cat = await join("cat");
  await ask(cat, "ben@example.test");
  rang.length = 0;
  await req("POST", `/friends/${cat.id}`, {}, ben.token);
  const hers = await lists(cat);
  assert.deepEqual([names(hers.friends), hers.asks, await seen(cat, ben)], [["ben"], [], "friends"]);
  assert.deepEqual((rang.find((r) => r.to === cat.id)!.e.yes as Row).name, "ben");
  ok("said yes to, they are friends, the asking is over, and whoever asked is told who it was");
}
{
  const dan = await join("dan");
  await ask(dan, "+1 604 555 0199");
  assert.deepEqual([(await lists(ben)).incoming.map((r) => [r.name, r.by])], [[["dan", "phone"]]]);
  await req("POST", `/friends/${ben.id}`, {}, dan.token);
  assert.deepEqual([await seen(dan, ben), names((await lists(dan)).outgoing), names((await lists(ben)).incoming)], ["sent", ["ben"], ["dan"]]);
  ok("by a phone number, however it is written; asked openly after that, it is one request, and an open one");
}
{
  const eve = await join("eve");
  await ask(eve, "ben@example.test");
  const [{ id }] = (await lists(eve)).asks;
  assert.deepEqual((await req("DELETE", `/friends/ask/${id as string}`, undefined, eve.token)).json.asks, []);
  assert.deepEqual(names((await lists(ben)).incoming), ["dan"]);
  ok("taken back, it is gone on both sides");
}
{
  const fay = await join("fay");
  await ask(fay, "gus@example.test");
  await ask(fay, "604 555 0123");
  rang.length = 0;
  const gus = await join("gus");
  assert.deepEqual([names((await lists(gus)).incoming), (rang.find((r) => r.to === gus.id)?.e.ask as Row)?.name], [["fay"], "fay"]);
  await req("DELETE", `/friends/${fay.id}`, undefined, gus.token);
  await req("PUT", "/me", { name: "gus", phone: "604-555-0123", city: "", gender: "male", bio: "", ac: 0 }, gus.token);
  assert.deepEqual((await lists(gus)).incoming.map((r) => r.by), ["phone"]);
  ok("it waits for whoever signs up with that address, or writes that number down");

  const hal = await join("hal");
  await ask(fay, "ivy@example.test");
  s.db.prepare("UPDATE friend_asks SET at = at - ?").run(ASK_LASTS + 1000);
  const ivy = await join("ivy");
  assert.deepEqual([(await lists(ivy)).incoming, (await lists(fay)).asks], [[], []]);
  await req("PUT", "/me", { name: "ivy", phone: "", city: "", gender: "male", bio: "", ac: 0, findable: false }, ivy.token);
  assert.equal(((await req("GET", "/me", undefined, ivy.token)).json.user as Row).findable, false);
  await ask(hal, "ivy@example.test");
  assert.deepEqual([(await lists(ivy)).incoming, (await lists(hal)).asks.length], [[], 1]);
  await req("PUT", "/me", { name: "ivy", phone: "", city: "", gender: "male", bio: "", ac: 0, findable: true }, ivy.token);
  assert.deepEqual(names((await lists(ivy)).incoming), ["hal"]);
  ok("not for more than thirty days, nor to somebody who doesn't want to be found that way");
}
{
  const jan = await join("jan");
  await req("POST", `/blocks/${jan.id}`, {}, ben.token);
  await ask(jan, "ben@example.test");
  assert.deepEqual([names((await lists(ben)).incoming), (await lists(jan)).asks.length], [["dan"], 1]);
  assert.deepEqual([(await ask(jan, "jan@example.test")).json.error, (await ask(jan, "小明")).json.error], ["self", "bad"]);
  for (let i = 1; i < ASKS_A_DAY; i++) assert.equal((await ask(jan, `x${i}@example.test`)).status, 200);
  assert.equal((await ask(jan, "one-more@example.test")).status, 429);
  assert.equal((await req("POST", "/friends/ask", { q: "ben@example.test" })).status, 401);
  ok("nothing gets past a block, one's own address leads nowhere, and a day has its limit");
  const kim = await join("kim", { phone: "604 555 0177" });
  const lou = await join("lou", { phone: "6045550177" });
  await ask(ann, "604 555 0177");
  assert.deepEqual([(await lists(kim)).incoming, (await lists(lou)).incoming], [[], []]);
  ok("two people with one number: it leads to neither, since nobody has checked whose it is");
  await req("DELETE", "/me", undefined, jan.token);
  assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM friend_asks WHERE user_id = ?").get(jan.id) as Row).n, 0);
  const kept = JSON.stringify(s.db.prepare("SELECT * FROM friend_asks").all());
  assert.ok(!/ben@|gus@|5550199|0177"/.test(kept.replace(/"said":"[^"]*"/g, "")) && kept.includes("•••"));
  ok("an account that goes takes its askings along; no address is ever written down");
}
console.log("\nall passed");
process.exit(0);
