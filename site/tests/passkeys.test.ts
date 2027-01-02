/**
 * The lock on the back office (worker/passkeys.ts, worker/hub.ts): the real hub on Node's SQLite, and
 * a phone made here that holds a key and signs with it as an iPhone or a Windows laptop would.
 *
 *   npx tsx --import ./tests/support/cloudflare.mjs tests/passkeys.test.ts
 */
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from "node:crypto";
import { Hub, type Call } from "../worker/hub";
import { didOf, rawSignature } from "../worker/passkeys";
import { state } from "./support/hub";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);
type Row = Record<string, unknown>;

const sha = (x: Buffer | string) => createHash("sha256").update(x).digest();
const b64 = (x: Buffer) => x.toString("base64url");

/** A phone with a key behind its lock. `rs`: the kind older Windows laptops make. */
class Phone {
  id = randomBytes(32);
  count = 0;
  private key: KeyObject;
  spki: Buffer;
  constructor(public rs = false) {
    const pair = rs ? generateKeyPairSync("rsa", { modulusLength: 2048 }) : generateKeyPairSync("ec", { namedCurve: "P-256" });
    this.key = pair.privateKey;
    this.spki = pair.publicKey.export({ type: "spki", format: "der" });
  }
  private auth(rp: string, flags: number, more = Buffer.alloc(0)) {
    const count = Buffer.alloc(4);
    count.writeUInt32BE(this.count);
    return Buffer.concat([sha(rp), Buffer.from([flags]), count, more]);
  }
  /** the public half as the phone itself writes it (COSE), after its id */
  private cose() {
    if (this.rs) return Buffer.concat([Buffer.from("a401030339010020590100", "hex"), this.spki.subarray(-261, -5), Buffer.from("2143010001", "hex")]);
    return Buffer.concat([Buffer.from("a5010203262001215820", "hex"), this.spki.subarray(-64, -32), Buffer.from("225820", "hex"), this.spki.subarray(-32)]);
  }
  private client(type: string, challenge: unknown, origin: string, more = {}) {
    return Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false, ...more }));
  }
  /** what a browser sends for a new key */
  make(q: Row, o: { origin?: string; rp?: string; flags?: number; cose?: Buffer } = {}) {
    const len = Buffer.alloc(2);
    len.writeUInt16BE(this.id.length);
    const auth = this.auth(o.rp ?? "changle.ca", o.flags ?? 0x45, Buffer.concat([Buffer.alloc(16), len, this.id, o.cose ?? this.cose()]));
    return { id: b64(this.id), client: b64(this.client("webauthn.create", q.challenge, o.origin ?? "https://changle.ca")), auth: b64(auth), spki: b64(this.spki), alg: this.rs ? -257 : -7 };
  }
  /** what it sends for a question answered */
  answer(q: Row, o: { origin?: string; rp?: string; flags?: number; type?: string; more?: object } = {}) {
    const auth = this.auth(o.rp ?? "changle.ca", o.flags ?? 0x05);
    const client = this.client(o.type ?? "webauthn.get", q.challenge, o.origin ?? "https://changle.ca", o.more);
    return { id: b64(this.id), client: b64(client), auth: b64(auth), signature: b64(sign("sha256", Buffer.concat([auth, sha(client)]), this.key)) };
  }
}

const BOSS = "boss@example.test";
async function hubOn(env: Row = {}, s = state()) {
  const hub = new Hub(s.ctx as never, { DEV_SHOW_CODES: "1", ADMIN_EMAILS: `${BOSS},boss-too@example.test`, MASTER_EMAIL: BOSS, ...env } as never);
  await s.ready();
  return { hub, s };
}
const req = (hub: Hub, method: string, path: string, body?: unknown, token = "") =>
  hub.call({ method, path, token, device: "d-0001", ip: `203.0.113.${n % 250}`, body, place: "Vancouver, CA · iPhone Safari" } as Call) as Promise<{ status: number; json: Row }>;
async function signIn(hub: Hub, email: string) {
  const code = (await req(hub, "POST", "/auth/code", { email })).json;
  const v = (await req(hub, "POST", "/auth/verify", { email, code: code.dev, ask: code.ask })).json;
  if (v.token) return String(v.token);
  return String((await req(hub, "POST", "/auth/signup", { ticket: v.ticket, name: email.split("@")[0], phone: "+1 604 555 0199", city: "Vancouver", gender: "private", bio: "", agree: true, adult: true })).json.token);
}
const ask = async (hub: Hub, token: string, what: "add" | "use", ticket?: unknown) => {
  // (the limit on tries, which a whole test's worth would use up)
  (hub as unknown as { limits: Map<string, unknown> }).limits.clear();
  const r = await req(hub, "POST", "/me/passkeys/ask", { what, ticket }, token);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json;
};
/** a key used to change the keys: the word that lets this phone do it, once */
const ticketFor = async (hub: Hub, token: string, phone: Phone) => {
  const r = await req(hub, "POST", "/me/passkeys/use", { ...phone.answer(await ask(hub, token, "use")), change: true }, token);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return String(r.json.ticket);
};
const me = async (hub: Hub, token: string) => (await req(hub, "GET", "/me", undefined, token)).json.user as Row;
const why = (r: { status: number; json: Row }) => [r.status, r.json.error];
const mails = (s: ReturnType<typeof state>) => (s.db.prepare("SELECT to_addr, subject FROM mail_out ORDER BY id").all() as Row[]).map((r) => `${String(r.to_addr)} ${String(r.subject)}`);
const older = (s: ReturnType<typeof state>, ms: number) => s.db.prepare("UPDATE sessions SET created_at = created_at - ?").run(ms);

const { hub, s } = await hubOn();
const boss = await signIn(hub, BOSS);
const ann = await signIn(hub, "ann@example.test");
{
  assert.deepEqual([(await me(hub, boss)).owner, (await me(hub, boss)).master], [true, true]);
  assert.equal((await req(hub, "GET", "/admin/overview", undefined, boss)).status, 200);
  assert.deepEqual([(await me(hub, ann)).owner, (await me(hub, ann)).master], [undefined, false]);
  assert.deepEqual(why(await req(hub, "GET", "/admin/overview", undefined, ann)), [403, "forbidden"]);
  assert.deepEqual(why(await req(hub, "GET", "/me/passkeys", undefined, ann)), [403, "forbidden"]);
  ok("no key yet: the back office opens as it always did, to him alone");
}

const phone = new Phone();
{
  older(s, 11 * 60_000);
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/ask", { what: "add" }, boss)), [403, "fresh"]);
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/add", {}, boss)), [403, "fresh"]);
  ok("a phone signed in a while ago (or a session taken off one) can't add the first key");
}
const fresh = await signIn(hub, BOSS);
{
  s.db.prepare("DELETE FROM mail_out").run();
  const q = await ask(hub, fresh, "add");
  assert.deepEqual([(q.rp as Row).id, (q.authenticatorSelection as Row).userVerification, q.attestation], ["changle.ca", "required", "none"]);
  for (const [what, body] of [
    ["another site's page", phone.make(q, { origin: "https://changle.ca.evil.test" })],
    ["a page on some computer, when the site is asked", phone.make({ ...q, challenge: "made-up" })],
    ["a key for another address", phone.make(await ask(hub, fresh, "add"), { rp: "evil.test" })],
    ["a phone that didn't check who held it", phone.make(await ask(hub, fresh, "add"), { flags: 0x41 })],
    ["an answer to nothing asked", phone.make({ challenge: b64(randomBytes(32)) })],
    ["a key that isn't the one the phone says it made", { ...phone.make(await ask(hub, fresh, "add")), spki: b64(new Phone().spki) }],
  ] as const)
    assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/add", body, fresh)), [400, "refused"], what);
  assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM passkeys").get() as Row).n, 0);
  const good = phone.make(await ask(hub, fresh, "add"));
  const r = await req(hub, "POST", "/me/passkeys/add", good, fresh);
  assert.deepEqual([r.status, (r.json.user as Row).master], [200, true]);
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/add", good, fresh)), [403, "again"], "the same answer again");
  assert.deepEqual(mails(s), [`${BOSS} [changle 安全] 后台多了一把钥匙`, "boss-too@example.test [changle 安全] 后台多了一把钥匙"]);
  ok("a phone signed in just now adds one: our question, our page, our address, a phone that knew its owner; he's mailed at every address");
}
{
  assert.equal((await req(hub, "GET", "/admin/overview", undefined, fresh)).status, 200);
  assert.deepEqual([(await me(hub, boss)).owner, (await me(hub, boss)).master], [true, false]);
  for (const [m, path] of [["GET", "/admin/overview"], ["GET", "/admin/users"], ["GET", "/admin/user"], ["POST", "/admin/ban"], ["POST", "/admin/pause"], ["POST", "/admin/copy"], ["GET", "/admin/events"], ["POST", "/admin/members"]] as const)
    assert.deepEqual(why(await req(hub, m, path, { on: true }, boss)), [403, "locked"], path);
  assert.deepEqual(why(await req(hub, "GET", "/admin/overview", undefined, ann)), [403, "forbidden"]);
  ok("from then on a sign-in alone opens nothing: every other phone of his is locked, whatever it asks");
}
{
  const thief = await signIn(hub, BOSS);
  assert.equal((await me(hub, thief)).master, false);
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/ask", { what: "add" }, thief)), [403, "locked"]);
  const theirs = new Phone();
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/use", theirs.answer(await ask(hub, thief, "use")), thief)), [403, "refused"]);
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/remove", { id: b64(phone.id) }, thief)), [403, "locked"]);
  assert.deepEqual((await req(hub, "GET", "/me/passkeys", undefined, thief)).json, { keys: [], locked: true, open: false, phones: 0, log: [] });
  ok("someone in his mailbox signs in and is still outside: no key of their own, none taken off, no look at what he did");
}
{
  const q = await ask(hub, boss, "use");
  assert.deepEqual((q.allowCredentials as Row[]).map((k) => k.id), [b64(phone.id)]);
  const refused = async (what: string, body: unknown, token = boss) => assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/use", body, token)), [403, "refused"], what);
  await refused("another page", phone.answer(await ask(hub, boss, "use"), { origin: "https://changle.example" }));
  await refused("inside another site's frame", phone.answer(await ask(hub, boss, "use"), { more: { crossOrigin: true } }));
  await refused("another address", phone.answer(await ask(hub, boss, "use"), { rp: "changle.example" }));
  await refused("nobody checked", phone.answer(await ask(hub, boss, "use"), { flags: 0x01 }));
  await refused("the wrong kind", phone.answer(await ask(hub, boss, "use"), { type: "webauthn.create" }));
  const other = await ask(hub, fresh, "use");
  await refused("a question put to another phone", phone.answer(other));
  const body = phone.answer(await ask(hub, boss, "use"));
  await refused("a letter of the signature changed", { ...body, signature: body.signature.slice(0, -3) + (body.signature.at(-3) === "A" ? "B" : "A") + body.signature.slice(-2) });
  await refused("then the right one: its question is spent", body);
  const late = await ask(hub, boss, "use");
  s.db.prepare("UPDATE passkey_asks SET expires = expires - 400000").run();
  await refused("after five minutes", phone.answer(late));
  assert.equal((await me(hub, boss)).master, false);
  const r = await req(hub, "POST", "/me/passkeys/use", phone.answer(await ask(hub, boss, "use")), boss);
  assert.deepEqual([r.status, (r.json.user as Row).master], [200, true]);
  assert.equal((await req(hub, "GET", "/admin/overview", undefined, boss)).status, 200);
  ok("his key opens the phone it's used on, and only an answer to its own question, once, on our page");
}
{
  s.db.prepare("UPDATE sessions SET strong = strong - ?").run(24 * 3600_000);
  assert.deepEqual(why(await req(hub, "GET", "/admin/overview", undefined, boss)), [403, "locked"]);
  assert.equal((await me(hub, fresh)).master, false);
  await req(hub, "POST", "/me/passkeys/use", phone.answer(await ask(hub, boss, "use")), boss);
  await req(hub, "POST", "/me/passkeys/use", phone.answer(await ask(hub, fresh, "use")), fresh);
  assert.deepEqual([(await me(hub, boss)).master, (await me(hub, fresh)).master], [true, true]);
  assert.equal(((await req(hub, "POST", "/me/passkeys/lock", {}, boss)).json.user as Row).master, false);
  assert.deepEqual([(await me(hub, boss)).master, (await me(hub, fresh)).master], [false, false]);
  ok("it locks again after a day, and all his phones at once when he says so");
}
{
  phone.count = 7;
  assert.equal((await req(hub, "POST", "/me/passkeys/use", phone.answer(await ask(hub, boss, "use")), boss)).status, 200);
  phone.count = 7;
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/use", phone.answer(await ask(hub, boss, "use")), boss)), [403, "refused"]);
  phone.count = 8;
  assert.equal((await req(hub, "POST", "/me/passkeys/use", phone.answer(await ask(hub, boss, "use")), boss)).status, 200);
  ok("a key that counts its uses can't be a copy that fell behind");
}
const laptop = new Phone(true);
{
  // his session taken off his open phone, a second after he used his key: everything but his key
  assert.equal((await me(hub, boss)).master, true);
  const theirs = new Phone();
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/ask", { what: "add" }, boss)), [403, "again"]);
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/add", theirs.make({ challenge: "x" }), boss)), [403, "again"]);
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/remove", { id: b64(phone.id) }, boss)), [403, "again"]);
  phone.count = 9;
  const word = await ticketFor(hub, boss, phone);
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/remove", { id: b64(phone.id), ticket: word }, fresh)), [403, "locked"], "another phone's word");
  const made = theirs.make(await ask(hub, boss, "add", word));
  s.db.prepare("UPDATE passkey_asks SET expires = expires - 400000 WHERE what = 'ticket'").run();
  assert.deepEqual(why(await req(hub, "POST", "/me/passkeys/add", { ...made, ticket: word }, boss)), [403, "again"], "after five minutes");
  assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM passkeys").get() as Row).n, 1);
  ok("an open phone's session alone changes no key: that takes his key again, each time, on that phone");
}
{
  phone.count = 10;
  const word = await ticketFor(hub, boss, phone);
  // locked from another phone, and that session ended, while the new key was being checked
  const q = await ask(hub, boss, "add", word);
  const body = { ...laptop.make(q), ticket: word };
  const both = await Promise.all([req(hub, "POST", "/me/passkeys/add", body, boss), req(hub, "POST", "/me/passkeys/add", body, boss)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 400]);
  assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM passkeys").get() as Row).n, 2);
  s.db.prepare("DELETE FROM passkeys WHERE id = ?").run(b64(laptop.id));
  ok("one word and one answer add one key, however they're raced");
}
{
  phone.count = 11;
  const word = await ticketFor(hub, boss, phone);
  const r = await req(hub, "POST", "/me/passkeys/add", { ...laptop.make(await ask(hub, boss, "add", word)), ticket: word }, boss);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal((await req(hub, "POST", "/me/passkeys/use", laptop.answer(await ask(hub, fresh, "use")), fresh)).status, 200);
  const all = (await req(hub, "GET", "/me/passkeys", undefined, boss)).json;
  assert.deepEqual([(all.keys as Row[]).length, (all.keys as Row[])[0].name], [2, "iPhone Safari"]);
  ok("a second key, a laptop's, from a phone that's open");
}
{
  const uid = String((await me(hub, ann)).id);
  await req(hub, "POST", "/admin/members", { email: "ann@example.test", months: 1, note: "" }, boss);
  await req(hub, "POST", "/admin/ban", { uid, on: true }, boss);
  await req(hub, "POST", "/admin/ban", { uid, on: false }, boss);
  await req(hub, "GET", "/admin/overview", undefined, boss);
  assert.equal((await req(hub, "POST", "/admin/ban", { uid: "u0000nobody0", on: true }, boss)).status, 404);
  const log = async () => ((await req(hub, "GET", "/me/passkeys", undefined, boss)).json.log as Row[]).slice(0, 3).map((l) => [l.what, l.who, l.detail, l.gone]);
  assert.deepEqual(await log(), [["ban", "ann", "off", false], ["ban", "ann", "on", false], ["members", "ann", "1m", false]]);
  s.db.prepare("DELETE FROM users WHERE id = ?").run(uid);
  assert.deepEqual((await log())[0], ["ban", "", "off", true]);
  assert.ok(!JSON.stringify(s.db.prepare("SELECT * FROM owner_log").all()).includes("ann@"), "no address is kept in it");
  assert.deepEqual(didOf("/admin/scenes/12", { status: "live" }, () => ""), { what: "scenes", who: "", detail: "#12 · live" });
  assert.deepEqual(didOf("/admin/ban", { code: "AB12", pid: "p-1", name: "Guest", on: true }, () => ""), { what: "ban", who: "", detail: "AB12 · Guest · on" });
  ok("everything changed there is written down: what, to whom, and nothing of someone whose account is gone");
}
{
  await req(hub, "POST", "/admin/pause", { on: true }, boss);
  await req(hub, "POST", "/me/passkeys/lock", {}, boss);
  assert.equal((await me(hub, boss)).owner, true);
  assert.deepEqual(why(await req(hub, "POST", "/admin/pause", { on: false }, boss)), [403, "locked"]);
  await req(hub, "POST", "/me/passkeys/use", (phone.count++, phone.answer(await ask(hub, boss, "use"))), boss);
  assert.deepEqual((await req(hub, "POST", "/admin/pause", { on: false }, boss)).json, { paused: false });
  ok("the site paused and his phone locked: he's still let in, and his key opens the switch");
}
{
  assert.deepEqual(why(await req(hub, "DELETE", "/me", undefined, fresh)), [403, "locked"]);
  assert.deepEqual(why(await req(hub, "DELETE", "/wishes/1", undefined, fresh)), [403, "locked"]);
  ok("a sign-in alone can't take his account away either (and its keys with it), nor clear the wishes");
}
{
  for (const key of [phone, laptop]) {
    if (key === phone) phone.count++;
    assert.equal((await req(hub, "POST", "/me/passkeys/remove", { id: b64(key.id), ticket: await ticketFor(hub, boss, key) }, boss)).status, 200);
  }
  assert.equal((await me(hub, boss)).master, true);
  assert.equal((await req(hub, "GET", "/me", undefined, fresh)).status, 401);
  ok("the last key taken off: back to the sign-in alone, and only this phone still has one");
}
{
  const one = await hubOn();
  const t = await signIn(one.hub, BOSS);
  await req(one.hub, "POST", "/me/passkeys/add", new Phone().make(await ask(one.hub, t, "add")), t);
  const again = await signIn(one.hub, BOSS);
  assert.equal((await me(one.hub, again)).master, false);
  const { hub: open } = await hubOn({ PASSKEYS_OFF: "1" }, one.s);
  assert.equal((await me(open, again)).master, true);
  const [{ id }] = (await req(open, "GET", "/me/passkeys", undefined, again)).json.keys as Row[];
  assert.equal((await req(open, "POST", "/me/passkeys/remove", { id }, again)).status, 200);
  const next = new Phone();
  assert.equal((await req(open, "POST", "/me/passkeys/add", next.make(await ask(open, again, "add")), again)).status, 200);
  const { hub: shut } = await hubOn({}, one.s);
  const later = await signIn(shut, BOSS);
  assert.equal((await me(shut, later)).master, false);
  ok("every key lost: the word in Cloudflare lets him take the old one off and add a new one");
}
{
  let last = 200;
  for (let i = 0; i < 50; i++) last = (await req(hub, "POST", "/me/passkeys/use", {}, boss)).status;
  assert.equal(last, 429);
  const his = await signIn(hub, BOSS);
  assert.equal((await req(hub, "POST", "/me/passkeys/use", {}, his)).status, 403);
  ok("tried over and over, that phone gets no answer for a while; his others still do");
}
{
  const pad = (hex: string) => Buffer.from(hex, "hex");
  assert.equal(rawSignature(pad("3006020101020102"))?.length, 64);
  for (const bad of ["", "3006020101020102ff", "3006020101030102", "30060201010201", "3080020101020102"]) assert.equal(rawSignature(pad(bad)), null, bad);
  ok("a signature that isn't written as one is turned away");
}
console.log(`\nall ${n} passed`);
process.exit(0);
