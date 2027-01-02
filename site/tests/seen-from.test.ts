/**
 * Where an account is used from, and the back office's list of everybody (worker/seenFrom.ts, hub.ts /admin/users, /admin/user,
 * /me/seen). Steve, Jan 2, 2027: 「我点一下members 应该能看到所有member的信息，并且我也可以拉黑，查看他们的ip，具体的profile，登录信息地点等，
 * 也可以给他们vip」. And that nobody else gets any of it, and that it goes when it should.
 *
 *   npx tsx --import ./tests/support/cloudflare.mjs tests/seen-from.test.ts
 */
import assert from "node:assert/strict";
import { Hub, type Call } from "../worker/hub";
import { fromOf, handsetOf, netTyped, noteSeen, SEEN_KEPT, seenOf, type From } from "../worker/seenFrom";
import { state } from "./support/hub";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);
type Row = Record<string, any>;

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const WECHAT = "Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0 Mobile Safari/537.36 MMWEBID/1 MicroMessenger/8.0.50";
const EDGE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0";

// ---- what a request says of itself ----
{
  const asks = (ua: string, cf?: unknown, more = {}) => fromOf({ headers: new Headers({ "User-Agent": ua, ...more }), cf } as never)!;
  assert.deepEqual(asks(IPHONE, { city: "Burnaby", region: "British Columbia", regionCode: "BC", country: "CA" }), { phone: "iPhone · Safari", city: "Burnaby", region: "BC", country: "CA" });
  assert.deepEqual(asks(IPHONE, { city: "Guangzhou", region: "Guangdong", regionCode: "GD", country: "CN" }).region, "Guangdong");
  assert.deepEqual(asks(WECHAT, { country: "CN" }), { phone: "Android · WeChat", city: "", region: "", country: "CN" });
  assert.deepEqual(asks(EDGE, { country: "XX", city: 7 }), { phone: "Windows · Edge", city: "", region: "", country: "" });
  assert.deepEqual(asks("a browser nobody knows"), { phone: "", city: "", region: "", country: "" });
  // another server of ours, asking for somebody: not where they are
  assert.deepEqual([asks(""), fromOf({ headers: new Headers({ Authorization: "Bearer x" }) } as never), asks(IPHONE, { city: "Ashburn", country: "US" }, { "CF-Worker": "changle.ca" })], [null, null, null]);
  assert.deepEqual(handsetOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148"), { on: "iPhone", by: "" });
  assert.equal(asks(IPHONE, { city: "x".repeat(500), country: "CANADA" }).city.length, 60);
  ok("the phone, the browser and the city, as the request has them; what nobody knows stays empty");
}
{
  assert.deepEqual(["24.80.1.2", "24.80", "2604:3D08:1:2::/64", "2604:3d08:", "ann", "604 555 0199", "7.5", "12:30"].map(netTyped), ["24.80.1.2", "24.80", "2604:3d08:1:2", "2604:3d08", "", "", "7.5", "12:30"]);
  ok("a network address typed in the search box, or the start of one");
}

const s0 = state();
const PHONES = { a: "ann-phone-0001", b: "ben-phone-0001", boss: "boss-phone-0001" };
const FROM = (phone: string, city = "Burnaby", country = "CA"): From => ({ phone, city, region: city && "British Columbia", country });
async function hubOn(s = state(), env: Row = {}) {
  const hub = new Hub(s.ctx as never, { DEV_SHOW_CODES: "1", ADMIN_EMAILS: "boss@example.test", MASTER_EMAIL: "boss@example.test", ...env } as never);
  await s.ready();
  return { hub, s };
}
type At = { ip?: string; from?: From; device?: string };
const ask = (hub: Hub, method: string, path: string, body: unknown, token: string, at: At = {}) =>
  hub.call({ method, path, token, device: at.device ?? "", ip: at.ip ?? "203.0.113.9", body, ...(at.from ? { from: at.from } : {}) } as Call) as Promise<{ status: number; json: Row }>;
async function join(hub: Hub, email: string, at: At, more: Row = {}) {
  const { dev, ask: q } = (await ask(hub, "POST", "/auth/code", { email, lang: "zh", v: 2 }, "", at)).json;
  const v = (await ask(hub, "POST", "/auth/verify", { email, code: dev, ask: q }, "", at)).json;
  if (v.token) return { token: String(v.token), id: String(v.user.id) };
  const r = await ask(hub, "POST", "/auth/signup", { ticket: v.ticket, name: email.split("@")[0], phone: "", city: "", gender: "private", bio: "", age: "25-34", birthday: "", adult: true, v: 2, ...more }, "", at);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return { token: String(r.json.token), id: String(r.json.user.id) };
}

// ---- kept where, when and how ----
const { hub, s } = await hubOn(s0);
const home = { ip: "24.80.1.2", from: FROM("iPhone · Safari"), device: PHONES.a };
const ann = await join(hub, "ann@example.test", home, { phone: "(604) 555-0199", city: "Burnaby", birthday: "07-24", bio: "嗨" });
const boss = await join(hub, "boss@example.test", { ip: "70.1.1.1", from: FROM("Mac · Safari", "Vancouver"), device: PHONES.boss });
const mine = async (who: { token: string }) => (await ask(hub, "GET", "/me/seen", {}, who.token)).json as { seen: Row[]; phones: number };
{
  const { seen, phones } = await mine(ann);
  assert.equal(seen.length, 1);
  assert.deepEqual([seen[0].net, seen[0].phone, seen[0].city, seen[0].country, seen[0].how, phones], ["24.80.1.2", "iPhone · Safari", "Burnaby", "CA", "signup", 1]);
  assert.ok(Date.now() - seen[0].signed < 60_000 && seen[0].first === seen[0].signed);
  ok("signing up is written down: the phone, the network, the city, how");
}
{
  // the same phone somewhere else, without signing in again; and a page from before, or another Worker, that doesn't say where it is
  await ask(hub, "GET", "/me", {}, ann.token, { ip: "2604:3d08:1:2::/64", from: FROM("iPhone · Safari", "Richmond"), device: PHONES.a });
  await ask(hub, "GET", "/me", {}, ann.token, { ip: "198.51.100.7" });
  const { seen } = await mine(ann);
  assert.deepEqual(seen.map((x) => [x.net, x.city, x.how, x.signed > 0]), [["2604:3d08:1:2::/64", "Richmond", "", false], ["24.80.1.2", "Burnaby", "signup", true]]);
  ok("an account already signed in is seen where it's used, the latest first");
  const was = seen[0].last;
  s.db.prepare("UPDATE seen_from SET last_at = last_at - 60000, first_at = first_at - 60000 WHERE net LIKE '2604%'").run();
  await ask(hub, "GET", "/me", {}, ann.token, { ip: "2604:3d08:1:2::/64", from: FROM("iPhone · Safari", "Richmond"), device: PHONES.a });
  assert.equal((await mine(ann)).seen[0].net, "24.80.1.2", "not written again within a quarter of an hour");
  assert.ok(was > 0);
  ok("the same phone in the same place isn't written down at every tap");
}
{
  const again = await join(hub, "ann@example.test", home);
  const { seen, phones } = await mine(again);
  assert.deepEqual([seen[0].net, seen[0].how, phones], ["24.80.1.2", "code", 2]);
  ok("signed in again with a code: the same line, and two phones signed in");
}
{
  // ninety days, and no more than forty an account
  const uid = ann.id;
  noteSeen(s.ctx.storage.sql as never, uid, "192.0.2.1", FROM("Windows · Chrome", "Paris", "FR"), "", Date.now() - SEEN_KEPT - 1000);
  assert.ok(!(await mine(ann)).seen.some((x) => x.net === "192.0.2.1"), "past its time, nobody reads it");
  noteSeen(s.ctx.storage.sql as never, uid, "192.0.2.2", FROM("Windows · Chrome"));
  assert.equal(s.db.prepare("SELECT COUNT(*) AS n FROM seen_from WHERE net = '192.0.2.1'").get()!.n, 0, "...and the next line sweeps it out");
  for (let i = 0; i < 60; i++) noteSeen(s.ctx.storage.sql as never, "uroamer00000", `10.0.0.${i}`, FROM("Android · Chrome"), "", Date.now() + i);
  const kept = seenOf(s.ctx.storage.sql as never, "uroamer00000");
  assert.deepEqual([kept.length, kept[0].net, kept.at(-1)!.net], [40, "10.0.0.59", "10.0.0.20"]);
  assert.equal(seenOf(s.ctx.storage.sql as never, uid).length, 3, "nobody else's lines go with them");
  s.db.prepare("DELETE FROM seen_from WHERE net LIKE '10.0.0.%' OR net = '192.0.2.2'").run();
  await ask(hub, "GET", "/me", {}, ann.token, { ...home, from: FROM("iPhone · Chrome") });
  ok("gone after 90 days, and the forty latest at most");
}

// ---- who may read it ----
const ben = await join(hub, "ben@example.test", { ip: "24.80.1.2", from: FROM("Android · WeChat"), device: PHONES.b });
const about = (uid: string, who = boss) => ask(hub, "GET", "/admin/user", { uid }, who.token);
const list = async (q: Row = {}, who = boss) => (await ask(hub, "GET", "/admin/users", q, who.token)).json as { users: Row[]; more: boolean; counts: Row };
{
  for (const path of ["/admin/user", "/admin/users"]) {
    assert.equal((await ask(hub, "GET", path, { uid: ann.id }, "")).status, 401);
    assert.deepEqual((await ask(hub, "GET", path, { uid: ann.id }, ben.token)).json, { error: "forbidden" });
  }
  assert.equal((await ask(hub, "GET", "/me/seen", {}, "")).status, 401);
  assert.ok((await mine(ben)).seen.every((x) => x.phone === "Android · WeChat"), "everybody reads their own, and no one else's");
  const page = JSON.stringify((await ask(hub, "GET", `/users/${ann.id}`, {}, ben.token)).json) + JSON.stringify((await ask(hub, "GET", "/users", { q: "ann" }, ben.token)).json);
  assert.ok(!/24\.80|Richmond|near|0199|07-24|example\.test/.test(page), "nothing of it on the page others see");
  ok("only the owner reads anybody's; everybody reads their own");
}
{
  const a = (await about(ann.id)).json;
  assert.deepEqual([a.person.email, a.phone, a.age, a.birthday, a.person.city, a.person.bio, a.google, a.friends, a.vip, a.lifeLeft], ["ann@example.test", "(604) 555-0199", "25-34", "07-24", "Burnaby", "嗨", false, 0, null, 5]);
  assert.deepEqual([a.seen.length, a.phones, a.games, a.person.master], [3, 2, [], false]);
  assert.deepEqual(a.seen.map((x: Row) => [x.net, x.others]), [["24.80.1.2", 1], ["24.80.1.2", 1], ["2604:3d08:1:2::/64", 0]], "and how many others use the same network");
  assert.equal((await about("u0000nobody0")).status, 404);
  hub.recordGame({ game: "truth", room: "ABCD", started: Date.now() - 600_000, ended: Date.now(), players: [{ pid: "p1", uid: ann.id, name: "ann", drinks: 1 }, { pid: "p2", uid: ben.id, name: "ben", drinks: 0 }] });
  hub.recordGame({ game: "truth", room: "ABCD", started: Date.now() - 600_000, ended: Date.now(), players: [{ pid: "p1", uid: ann.id, name: "ann", drinks: 1 }] });
  hub.recordGame({ game: "king", room: "ABCD", started: Date.now() - 600_000, ended: Date.now(), players: [{ pid: "p1", uid: ann.id, name: "ann", drinks: 1 }] });
  assert.deepEqual((await about(ann.id)).json.games.map((g: Row) => [g.game, g.n]), [["truth", 2], ["king", 1]]);
  ok("one account in full: what they filled in, where it's used, what they play");
}

// ---- everybody: kinds, pages, finding ----
{
  const all = await list();
  assert.deepEqual([all.users.length, all.more, all.counts], [3, false, { all: 3, online: 0, vip: 0, fresh: 3, banned: 0 }]);
  assert.deepEqual(all.users.find((u) => u.id === ben.id)!.near, { city: "Burnaby", country: "CA" });
  const who = async (q: string) => (await list({ q })).users.map((u) => u.name).sort();
  assert.deepEqual(await who("ann"), ["ann"]);
  assert.deepEqual(await who("604 555"), ["ann"], "a phone number, however it's typed");
  assert.deepEqual(await who("5550199"), ["ann"]);
  assert.deepEqual(await who("24.80.1.2"), ["ann", "ben"], "whoever came from a network");
  assert.deepEqual(await who("2604:3d08:1:2::/64"), ["ann"]);
  assert.deepEqual(await who(all.users.find((u) => u.name === "ben")!.handle.toLowerCase()), ["ben"]);
  assert.deepEqual(await who("%"), [], "a percent sign is a percent sign");
  ok("found by name, address, phone number, friend code and network");

  // VIP, from their own card
  assert.equal((await ask(hub, "POST", "/admin/members", { uid: ann.id, months: 1, note: "生日" }, boss.token)).status, 200);
  const v = (await about(ann.id)).json.vip;
  assert.deepEqual([v.tier, v.source, v.note, v.on, v.until > Date.now() + 27 * 86_400_000], ["gift", "admin", "生日", true, true]);
  assert.deepEqual((await list({ f: "vip" })).users.map((u) => [u.name, u.member, u.vip.tier, u.vip.until]), [["ann", true, "gift", v.until]]);
  assert.equal((await ask(hub, "POST", "/admin/members", { uid: ann.id, end: true }, boss.token)).status, 200);
  assert.deepEqual([!!(await about(ann.id)).json.vip?.on, (await list({ f: "vip" })).users.length], [false, 0]);
  assert.equal((await ask(hub, "POST", "/admin/members", { uid: ann.id, life: true }, boss.token)).status, 200);
  assert.deepEqual([(await about(ann.id)).json.vip.tier, (await about(ann.id)).json.vip.until, (await about(ann.id)).json.lifeLeft], ["life", null, 4]);
  await ask(hub, "POST", "/admin/members", { uid: ann.id, end: true }, boss.token);
  ok("a membership given and ended from their card, and the list of those who have one");

  // shut out, and let in again
  assert.equal((await ask(hub, "POST", "/admin/ban", { uid: ben.id, on: true }, boss.token)).status, 200);
  assert.deepEqual((await list({ f: "banned" })).users.map((u) => u.name), ["ben"]);
  assert.deepEqual([(await about(ben.id)).json.person.banned, (await about(ben.id)).json.phones, (await list()).counts.banned], [true, 0, 1]);
  assert.equal((await ask(hub, "GET", "/me", {}, ben.token, { device: PHONES.b })).status, 401, "signed out everywhere");
  const { dev, ask: q } = (await ask(hub, "POST", "/auth/code", { email: "ben@example.test", lang: "zh", v: 2 }, "", { device: PHONES.b })).json;
  assert.ok(!dev || (await ask(hub, "POST", "/auth/verify", { email: "ben@example.test", code: dev, ask: q }, "", { device: PHONES.b })).status === 403, "...and can't come back in");
  await ask(hub, "POST", "/admin/ban", { uid: ben.id, on: false }, boss.token);
  assert.equal((await list({ f: "banned" })).users.length, 0);
  ok("shut out from their card: their phones too, and the list of those who are");

  for (let i = 0; i < 45; i++)
    s.db.prepare("INSERT INTO users (id, email, name, phone, city, gender, handle, created_at, last_seen) VALUES (?, ?, ?, '', '', 'private', ?, ?, ?)").run(`uold${String(i).padStart(8, "0")}`, `old${i}@example.test`, `Old ${i}`, `OLD${i}`, Date.now() - 30 * 86_400_000, Date.now() - (i + 1) * 3600_000);
  const first = await list();
  const second = await list({ from: "40" });
  assert.deepEqual([first.users.length, first.more, second.users.length, second.more, first.counts.all, first.counts.fresh], [40, true, 8, false, 48, 3]);
  assert.equal(new Set([...first.users, ...second.users].map((u) => u.id)).size, 48, "each of them once");
  assert.deepEqual((await list({ f: "fresh" })).users.map((u) => u.name), ["ben", "boss", "ann"], "the newest first");
  assert.equal((await list({ f: "constructor" })).users.length, 40);
  ok("forty at a time, and the ones new this week");
}
{
  // gone with the account
  assert.equal((await ask(hub, "DELETE", "/me", {}, ann.token)).status, 200);
  assert.equal(s.db.prepare("SELECT COUNT(*) AS n FROM seen_from WHERE user_id = ?").get(ann.id)!.n, 0);
  ok("a deleted account leaves no line of where it was");
}

console.log(`\n${n} checks passed`);
process.exit(0);
