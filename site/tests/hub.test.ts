/**
 * The hub's own wiring for handoff codes and the "account gone" notices (worker/hub.ts, handoff.ts),
 * the real Durable Object class on Node's SQLite with a stand-in for the runtime (tests/support/):
 * which sessions get a code, what signing out, a kick, a ban and a delete do to waiting codes, what
 * a delete leaves for the apps, the alarm behind it, and what the Handoff door does with an error.
 *
 *   npx tsx --import ./tests/support/cloudflare.mjs tests/hub.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { Handoff } from "../worker/handoff";
import Stripe from "stripe";
import { mailToday } from "../src/account/adminMails";
import { CARDS } from "../src/data/straightface";
import { callTo } from "../src/shared/calls";
import { Hub, type Call } from "../worker/hub";
import { allowance, dayKey, standingOf, useTool } from "../worker/membership";
import { state } from "./support/hub";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

type Row = Record<string, unknown>;
type Env = Record<string, unknown>;
async function hubOn(env: Env = {}, s = state()) {
  const hub = new Hub(s.ctx as never, { DEV_SHOW_CODES: "1", ADMIN_EMAILS: "boss@example.test", MASTER_EMAIL: "boss@example.test", ...env } as never);
  await s.ready();
  return { hub, s };
}
/** (each phone its own IP, so the per-IP limits on codes don't run out across a test's phones) */
const ipOf = (device: string) => `203.0.113.${[...device].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 250}`;
const req = (hub: Hub, method: string, path: string, body?: unknown, token = "", device = "test-phone-0001") =>
  hub.call({ method, path, token, device, ip: ipOf(device), body } as Call) as Promise<{ status: number; json: Row }>;

/** a new account, signed in: its session token and id */
async function join(hub: Hub, email: string, device = "test-phone-0001") {
  const code = (await req(hub, "POST", "/auth/code", { email, lang: "zh" }, "", device)).json.dev;
  const v = await req(hub, "POST", "/auth/verify", { email, code }, "", device);
  const r = await req(hub, "POST", "/auth/signup", { ticket: v.json.ticket, name: email.split("@")[0], phone: "+1 604 555 0199", city: "Vancouver", gender: "private", bio: "", agree: true, adult: true }, "", device);
  assert.equal(r.status, 200, `signed up ${email}: ${JSON.stringify(r.json)}`);
  return { token: String(r.json.token), id: String((r.json.user as Row).id) };
}
const NONCE = "hub-test_nonce-0123456789";
const codeFor = async (hub: Hub, token: string, device?: string) => req(hub, "POST", "/handoff", { aud: "moneylens", nonce: NONCE }, token, device);
/** how many 换邮箱 changes wait */
const pendingOf = (s: { db: DatabaseSync }) => Number((s.db.prepare("SELECT COUNT(*) AS n FROM email_pending").get() as Row).n);
const goneRows = (s: { db: DatabaseSync }) => (s.db.prepare("SELECT user_id, app, tries FROM gone_notices ORDER BY app").all() as Row[]).map((r) => ({ ...r }));
/** a deletion waiting its 7 days (an account that has used MoneyLens, deleteWait.ts): the days passed, and the alarm gone off */
async function sevenDays(hub: Hub, s: { db: DatabaseSync; settled(): Promise<void> }) {
  s.db.prepare("UPDATE delete_pending SET due_at = ?").run(Date.now() - 1);
  await hub.alarm();
  await s.settled();
}
const userCount = (s: { db: DatabaseSync }, id: string) => Number((s.db.prepare("SELECT COUNT(*) AS n FROM users WHERE id = ?").get(id) as Row).n);

// ---- who gets a code ----
{
  const { hub } = await hubOn();
  const ann = await join(hub, "ann@example.test");
  assert.equal((await codeFor(hub, "")).status, 401);
  assert.equal((await codeFor(hub, "not-a-session")).status, 401);
  ok("no session, or a made-up one: no code");
  const r = await codeFor(hub, ann.token);
  assert.equal(r.status, 200);
  assert.match(String(r.json.code), /^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(await hub.redeemHandoff(String(r.json.code), "moneylens"), { id: ann.id, master: false, nonce: NONCE });
  ok("signed in: a code, and the app trades it for the account");

  const waiting = String((await codeFor(hub, ann.token)).json.code);
  assert.equal((await req(hub, "POST", "/auth/logout", {}, ann.token)).status, 200);
  assert.equal(await hub.redeemHandoff(waiting, "moneylens"), null);
  assert.equal((await codeFor(hub, ann.token)).status, 401);
  ok("signed out: the code from a moment ago can't be traded, and the old session gets none");
}
{
  const { hub } = await hubOn();
  const boss = await join(hub, "boss@example.test", "boss-phone-0001");
  const ben = await join(hub, "ben@example.test", "ben-phone-0001");
  const waiting = String((await codeFor(hub, ben.token, "ben-phone-0001")).json.code);
  const kicked = await req(hub, "POST", "/admin/kick", { uid: ben.id }, boss.token, "boss-phone-0001");
  assert.equal(kicked.status, 200, JSON.stringify(kicked.json));
  assert.equal(await hub.redeemHandoff(waiting, "moneylens"), null);
  ok("kicked: a waiting code can't be traded");

  const cat = await join(hub, "cat@example.test", "cat-phone-0001");
  const before = String((await codeFor(hub, cat.token, "cat-phone-0001")).json.code);
  assert.equal((await req(hub, "POST", "/admin/ban", { uid: cat.id }, boss.token, "boss-phone-0001")).status, 200);
  assert.equal(await hub.redeemHandoff(before, "moneylens"), null);
  assert.equal((await codeFor(hub, cat.token, "cat-phone-0001")).status, 403, "its phone is banned too");
  assert.equal((await codeFor(hub, cat.token, "other-phone-0002")).status, 401, "and its session is gone");
  ok("banned: no code for its session, on any phone, and none from before can be traded");
  const dan = await join(hub, "dan@example.test", "dan-phone-0001");
  assert.equal((await codeFor(hub, dan.token, "cat-phone-0001")).status, 403);
  ok("an account on a banned phone: no code");
}

// ---- a deleted account, and the apps it used ----
{
  // MoneyLens not bound yet: an account that used it is still noted, to be told once it is
  const { hub, s } = await hubOn();
  const ann = await join(hub, "ann@example.test");
  const ben = await join(hub, "ben@example.test", "ben-phone-0001");
  await hub.redeemHandoff(String((await codeFor(hub, ann.token)).json.code), "moneylens");
  const asked = await req(hub, "DELETE", "/me", {}, ann.token);
  assert.deepEqual([asked.status, asked.json.waiting], [200, true], "an account that has used MoneyLens waits 7 days");
  assert.deepEqual(goneRows(s), [], "nobody told while it waits");
  await sevenDays(hub, s);
  assert.equal(userCount(s, ann.id), 0, "deleted on the day");
  assert.deepEqual(goneRows(s), [{ user_id: ann.id, app: "money", tries: 1 }], "tried (no way to reach it yet), kept for later");
  assert.ok(Number((s.db.prepare("SELECT next_at FROM gone_notices").get() as Row).next_at) > Date.now() + 23 * 3600_000, "next try in a day");
  assert.ok(s.alarm() != null, "the alarm is set");
  ok("deleted before MoneyLens is bound: kept, and tried again daily until it is");
  assert.equal(((await req(hub, "GET", "/me", undefined, ben.token, "ben-phone-0001")).json.user as Row).deleteWaits, false);
  assert.deepEqual((await req(hub, "DELETE", "/me", {}, ben.token, "ben-phone-0001")).json, { ok: true });
  assert.equal(userCount(s, ben.id), 0, "deleted at once");
  assert.equal(goneRows(s).length, 1);
  ok("an account that never used MoneyLens: deleted at once, nothing for it");
  for (const t of ["handoffs", "handoffs_given", "handoff_apps"]) assert.equal((s.db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE user_id = ?`).get(ann.id) as Row).n, 0, t);
  ok("nothing of a deleted account's handoffs left");
}
{
  // bound: told at once
  const heard: string[] = [];
  const { hub, s } = await hubOn({ MONEY: { accountGone: async (id: string) => void heard.push(id) } });
  const ann = await join(hub, "ann@example.test");
  await hub.redeemHandoff(String((await codeFor(hub, ann.token)).json.code), "moneylens");
  await req(hub, "DELETE", "/me", {}, ann.token);
  await s.settled();
  assert.deepEqual(heard, [], "not while it waits");
  await sevenDays(hub, s);
  assert.deepEqual(heard, [ann.id]);
  assert.deepEqual(goneRows(s), []);
  ok("deleted with MoneyLens bound: told on the day it's made, nothing left waiting");
}
{
  // the hub stops in the middle of a try: the next one to start sets the alarm again
  const s = state();
  const first = await hubOn({ MONEY: { accountGone: () => new Promise(() => {}) } }, s);
  const ann = await join(first.hub, "ann@example.test");
  await first.hub.redeemHandoff(String((await codeFor(first.hub, ann.token)).json.code), "moneylens");
  await req(first.hub, "DELETE", "/me", {}, ann.token);
  s.db.prepare("DELETE FROM mail_out").run(); // (the mail about it, out of the way: no mail is set up here)
  s.db.prepare("UPDATE delete_pending SET due_at = ?").run(Date.now() - 1); // (7 days pass)
  void first.hub.alarm();
  await new Promise((r) => setTimeout(r, 20)); // (deleted; the try is on its way, and hangs)
  assert.equal(userCount(s, ann.id), 0);
  s.clearAlarm(); // (as if lost with the hub)
  const heard: string[] = [];
  const again = await hubOn({ MONEY: { accountGone: async (id: string) => void heard.push(id) } }, state(s.db));
  assert.equal(goneRows(s).length, 1);
  const at = await again.s.ctx.storage.getAlarm();
  const due = Number((s.db.prepare("SELECT next_at FROM gone_notices").get() as Row).next_at);
  assert.ok(at! >= due && at! <= Math.max(due, Date.now() + 1000), "a hub starting with notices waiting and no alarm sets one, for when they're due");
  await again.hub.alarm();
  assert.equal(heard.length, 0, "not before it's due");
  s.db.prepare("UPDATE gone_notices SET next_at = ?").run(Date.now() - 1); // (time passes)
  await again.hub.alarm();
  assert.deepEqual(heard, [ann.id]);
  assert.deepEqual(goneRows(s), []);
  ok("a hub that stopped mid-try: the next start sets the alarm again, and the notice goes out on it");
}
{
  // the only alarm a day away (a notice for an app not bound yet), and a new notice whose alarm was never set
  const s = state();
  await hubOn({}, s);
  const now = Date.now();
  s.db.prepare("INSERT INTO gone_notices (user_id, app, tries, next_at, ver) VALUES (?, ?, ?, ?, 0)").run("uaaaaaaaaaaaa", "money", 3, now + 86_400_000);
  s.db.prepare("INSERT INTO gone_notices (user_id, app, tries, next_at, ver) VALUES (?, ?, ?, ?, 0)").run("ubbbbbbbbbbbb", "split", 0, now);
  const again = await hubOn({}, state(s.db, now + 86_400_000));
  assert.ok(again.s.alarm()! <= Date.now() + 1000, `woken in a second, not in a day (${again.s.alarm()! - now} ms)`);
  ok("a later alarm is brought forward on start when a notice is due sooner");
}

// ---- the Handoff door ----
{
  const hubThat = (stub: Row) => ({ HUB: { idFromName: () => "hub", get: () => stub } });
  const fine = new Handoff({} as never, hubThat({ redeemHandoff: async () => ({ id: "uaaaaaaaaaaaa", master: false, nonce: NONCE }), accountsThere: async () => ["uaaaaaaaaaaaa"] }) as never);
  assert.deepEqual(await fine.redeem("x".repeat(43), "moneylens"), { id: "uaaaaaaaaaaaa", master: false, nonce: NONCE });
  assert.deepEqual(await fine.exists(["uaaaaaaaaaaaa"]), ["uaaaaaaaaaaaa"]);
  const broken = new Handoff({} as never, hubThat({ redeemHandoff: async () => Promise.reject(new Error("hub down")), accountsThere: async () => Promise.reject(new Error("hub down")) }) as never);
  const quiet = console.error;
  console.error = () => {};
  assert.equal(await broken.redeem("x".repeat(43), "moneylens"), null);
  console.error = quiet;
  ok("redeem: the hub's error is a plain null (no account)");
  await assert.rejects(() => broken.exists(["uaaaaaaaaaaaa"]), /hub down/);
  const { hub } = await hubOn();
  await assert.rejects(async () => hub.accountsThere(["uaaaaaaaaaaaa", "not an id"]));
  ok("exists: an error goes back to the app as an error, never as \"none\"");
}

// ---- 换邮箱 through the hub ----
{
  // the mail out goes to a stand-in for Resend (DEV_MAIL_URL), kept here; `down` turns the next ones away
  const mails: Row[] = [];
  let down = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
    if (down > 0) return down--, new Response("busy", { status: 503 });
    mails.push(JSON.parse(String(init?.body ?? "{}")));
    return new Response(JSON.stringify({ id: "fake" }), { status: 200 });
  }) as typeof fetch;
  const quiet = console.error;
  console.error = () => {};
  const changed: string[] = [];
  const held: [string, number][] = [];
  const { hub, s } = await hubOn({
    DEV_MAIL_URL: "http://mail.test/emails",
    ADMIN_EMAILS: "boss@example.test,chief@example.test",
    MONEY: { accountGone: async () => {}, accountChanged: async (id: string) => void changed.push(id), accountHeld: async (id: string, until: number) => void held.push([id, until]) },
  });
  /** signed in again, on another phone: a second session of the account */
  const signIn = async (email: string, device: string) => {
    const code = (await req(hub, "POST", "/auth/code", { email, lang: "zh" }, "", device)).json.dev;
    return String((await req(hub, "POST", "/auth/verify", { email, code }, "", device)).json.token);
  };
  const later = () => s.db.prepare("UPDATE email_sent SET at = at - 60000").run(); // (a minute passes, for the spacing)
  const me = async (token: string, device: string) => req(hub, "GET", "/me", undefined, token, device);
  const ann = await join(hub, "ann@example.test");
  const ben = await join(hub, "ben@example.test", "ben-phone-0001");
  const boss = await join(hub, "boss@example.test", "boss-phone-0001");
  const cat = await join(hub, "cat@example.test", "cat-phone-0001");
  const dan = await join(hub, "dan@example.test", "dan-phone-0001");
  await hub.redeemHandoff(String((await codeFor(hub, ann.token)).json.code), "moneylens");
  assert.equal((await req(hub, "POST", "/me/email", { email: "new@example.test" })).status, 401);
  assert.deepEqual((await req(hub, "POST", "/me/email", { email: "new@example.test" }, boss.token, "boss-phone-0001")).json, { error: "admin" });
  ok("换邮箱: none without a session, none for an admin");

  const toBen = await req(hub, "POST", "/me/email", { email: "ben@example.test" }, ann.token);
  assert.equal(toBen.status, 200, "an address that's taken: codes like any other (nothing said yet)");
  assert.deepEqual((await req(hub, "POST", "/me/email/confirm", { code: toBen.json.dev, oldCode: toBen.json.devNow }, ann.token)).json, { error: "taken" });
  const toChief = await req(hub, "POST", "/me/email", { email: "chief@example.test" }, cat.token, "cat-phone-0001");
  assert.deepEqual((await req(hub, "POST", "/me/email/confirm", { code: toChief.json.dev, oldCode: toChief.json.devNow }, cat.token, "cat-phone-0001")).json, { error: "unusable" });
  assert.equal(((await me(cat.token, "cat-phone-0001")).json.user as Row).admin, false);
  ok("换邮箱: taken or an admin's address is said only once the codes come back, and isn't used");
  assert.deepEqual((await req(hub, "POST", "/me/email", { email: "chief@example.test" }, ben.token, "ben-phone-0001")).json, { error: "wait" });
  ok("换邮箱: codes to one address are spaced, whoever asks");

  // both codes: changed at once, the other phones signed out
  const ann2 = await signIn("ann@example.test", "ann-tablet-0002");
  assert.equal((await me(ann2, "ann-tablet-0002")).status, 200, "Ann on a second phone");
  later();
  mails.length = 0;
  down = 1; // (the first try of the note to the old address fails)
  const guess = await req(hub, "POST", "/me/email", { email: "New@Example.test", lang: "zh" }, ann.token);
  assert.deepEqual((await req(hub, "POST", "/me/email/confirm", { code: guess.json.dev, oldCode: "000000" === guess.json.devNow ? "111111" : "000000" }, ann.token)).json, { error: "old-code" });
  assert.deepEqual((await req(hub, "POST", "/me/email/confirm", { code: guess.json.dev, oldCode: guess.json.devNow }, ann.token)).json, { error: "none" }, "a wrong guess at the current address's code ends the pair");
  later();
  const sent = await req(hub, "POST", "/me/email", { email: "New@Example.test", lang: "zh" }, ann.token);
  assert.equal(sent.status, 200);
  const done = await req(hub, "POST", "/me/email/confirm", { code: sent.json.dev, oldCode: sent.json.devNow, lang: "zh" }, ann.token, "test-phone-0001");
  assert.equal(done.status, 200, JSON.stringify(done.json));
  assert.equal((done.json.user as Row).email, "new@example.test");
  assert.equal((await me(ann.token, "test-phone-0001")).status, 200, "the phone that changed it stays signed in");
  assert.equal((await me(ann2, "ann-tablet-0002")).status, 401, "the other phone is signed out");
  ok("换邮箱, both codes: changed at once; the phone that did it stays signed in, the others are signed out");
  await s.settled();
  const toOld = () => mails.find((m) => JSON.stringify(m.to) === JSON.stringify(["ann@example.test"]));
  assert.equal(toOld(), undefined, "Resend said no");
  assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM mail_out").get() as Row).n, 1, "the note is kept");
  s.db.prepare("UPDATE mail_out SET next_at = ?").run(Date.now() - 1); // (time passes)
  await hub.alarm();
  const note = toOld();
  assert.ok(note, "the old address is told on the next try");
  assert.match(String(note.text), /n\*\*\*@example\.test/, "the new address shown masked");
  assert.ok(!String(note.text).includes("new@example.test"), "and only masked");
  assert.equal(note.reply_to, "boss@example.test", "a reply goes to the site's contact (CONTACT_EMAIL, or the first admin)");
  assert.deepEqual(changed, [ann.id], "MoneyLens told, for an account that used it");
  assert.deepEqual(held.map(([id]) => id), [ann.id], "and that the account was kept out (the old address can't sign in any more)");
  assert.ok(Math.abs(held[0][1] - Date.now()) < 60_000, "as of now");
  assert.deepEqual(goneRows(s), []);
  const h = (s.db.prepare("SELECT old, new, device FROM email_history WHERE user_id = ?").all(ann.id) as Row[]).map((r) => ({ ...r }));
  assert.deepEqual(h, [{ old: "ann@example.test", new: "new@example.test", device: "test-phone-0001" }]);
  ok("换邮箱: the change is kept, the old address is told (tried until it's sent), MoneyLens hears");

  const v = await req(hub, "POST", "/auth/verify", { email: "new@example.test", code: (await req(hub, "POST", "/auth/code", { email: "new@example.test", lang: "zh" })).json.dev });
  assert.equal((v.json.user as Row | undefined)?.id, ann.id, "the new address signs in to the same account");
  const old = await req(hub, "POST", "/auth/verify", { email: "ann@example.test", code: (await req(hub, "POST", "/auth/code", { email: "ann@example.test", lang: "zh" })).json.dev });
  assert.ok(old.json.ticket && !old.json.token, "the old one would make a new account");
  ok("换邮箱: the new address opens the account, the old one doesn't");

  const sentBen = await req(hub, "POST", "/me/email", { email: "ben2@example.test" }, ben.token, "ben-phone-0001");
  assert.equal(sentBen.status, 200, JSON.stringify(sentBen.json));
  await req(hub, "POST", "/me/email/confirm", { code: sentBen.json.dev, oldCode: sentBen.json.devNow }, ben.token, "ben-phone-0001");
  await s.settled();
  assert.deepEqual(changed, [ann.id], "an account that never used MoneyLens: nothing for it");
  ok("换邮箱: MoneyLens isn't told about accounts it doesn't know");

  // the current address lost: only the new code, and the change waits three days
  const dan2 = await signIn("dan@example.test", "dan-tablet-0002");
  const wait3 = async (to: string) => {
    later();
    const r = await req(hub, "POST", "/me/email", { email: to, lang: "zh" }, dan.token, "dan-phone-0001");
    assert.equal(r.status, 200, JSON.stringify(r.json));
    return req(hub, "POST", "/me/email/confirm", { code: r.json.dev, lost: true, lang: "zh" }, dan.token, "dan-phone-0001");
  };
  mails.length = 0;
  const w = await wait3("dan-new@example.test");
  assert.equal(w.status, 200, JSON.stringify(w.json));
  const pending = (w.json.user as Row).emailPending as Row;
  assert.equal(pending.email, "dan-new@example.test");
  assert.ok(Math.abs(Number(pending.at) - (Date.now() + 3 * 24 * 3600_000)) < 60_000, "in three days");
  assert.equal(((await me(dan2, "dan-tablet-0002")).json.user as Row).email, "dan@example.test", "nothing changes yet, and nobody is signed out");
  assert.deepEqual(((await me(dan2, "dan-tablet-0002")).json.user as Row).emailPending, pending, "every phone of the account sees it");
  later();
  assert.deepEqual((await req(hub, "POST", "/me/email", { email: "dan-other@example.test" }, dan.token, "dan-phone-0001")).json, { error: "pending" });
  await s.settled();
  const warn = mails.find((m) => JSON.stringify(m.to) === JSON.stringify(["dan@example.test"]));
  assert.ok(warn, "the address it has now is told at once");
  assert.match(String(warn.text), /d\*\*\*@example\.test/, "the new address masked");
  assert.ok(/有人要把/.test(String(warn.text)) && /Someone asked/.test(String(warn.text)), "in both languages (whoever asked chose theirs)");
  const link = /https:\/\/changle\.ca\/me\/email-cancel#([A-Za-z0-9_-]{43})/.exec(String(warn.text));
  assert.ok(link && String(warn.html).includes(link[0]), "with the link that cancels it");
  ok("换邮箱, the current address lost: the change waits three days, every phone sees it, the current address gets a cancel link at once");

  assert.deepEqual((await req(hub, "POST", "/email/cancel", { token: link![1] }, "", "someone-else-0009")).json, { cancelled: true });
  assert.equal(((await me(dan.token, "dan-phone-0001")).json.user as Row).emailPending, null);
  assert.deepEqual((await req(hub, "POST", "/email/cancel", { token: link![1] }, "", "someone-else-0009")).json, { error: "link" }, "the link works once");
  ok("换邮箱: the link cancels the waiting change, signed in or not, once");

  await wait3("dan-new@example.test");
  assert.equal((await req(hub, "POST", "/me/email/cancel", {}, dan2, "dan-tablet-0002")).status, 200);
  assert.equal(((await me(dan.token, "dan-phone-0001")).json.user as Row).emailPending, null);
  ok("换邮箱: any of the account's phones can cancel it too");

  // paused: cancelling stays open; on the day nothing is made, it waits another hour
  const pause = (on: boolean) => req(hub, "POST", "/admin/pause", { on }, boss.token, "boss-phone-0001");
  await wait3("dan-new@example.test");
  await pause(true);
  assert.equal((await me(dan.token, "dan-phone-0001")).status, 503, "the site is paused");
  assert.equal((await req(hub, "POST", "/me/email/cancel", {}, dan2, "dan-tablet-0002")).status, 200, "cancelling from a phone works while paused");
  assert.equal(pendingOf(s), 0);
  await pause(false);
  await wait3("dan-new@example.test");
  await pause(true);
  s.db.prepare("UPDATE email_pending SET due_at = ?").run(Date.now() - 1); // (three days pass, paused)
  await hub.alarm();
  assert.equal((s.db.prepare("SELECT email FROM users WHERE id = ?").get(dan.id) as Row).email, "dan@example.test", "not made while paused");
  assert.ok(Number((s.db.prepare("SELECT due_at FROM email_pending WHERE user_id = ?").get(dan.id) as Row).due_at) > Date.now() + 3500_000, "it waits another hour");
  await pause(false);
  ok("换邮箱: paused, cancelling still works, and nothing is made on the day (it waits another hour)");

  mails.length = 0;
  s.db.prepare("UPDATE email_pending SET due_at = ?").run(Date.now() - 1); // (the site open again, the day come)
  await hub.alarm();
  assert.equal(((await me(dan.token, "dan-phone-0001")).json.user as Row).email, "dan-new@example.test", "made on its day");
  assert.equal((await me(dan2, "dan-tablet-0002")).status, 401, "the other phone is signed out");
  assert.ok(mails.some((m) => JSON.stringify(m.to) === JSON.stringify(["dan-new@example.test"])), "the new address is told it's done");
  assert.ok(mails.some((m) => JSON.stringify(m.to) === JSON.stringify(["dan@example.test"]) && /换了邮箱/.test(String(m.subject))), "and the old one");
  ok("换邮箱: on its day the change is made on the alarm, the asking phone stays signed in, the others are signed out");

  // on its day the new address turned out taken: not made, and the new address hears why
  const eve = await join(hub, "eve@example.test", "eve-phone-0001");
  later();
  const e1 = await req(hub, "POST", "/me/email", { email: "eve-new@example.test", lang: "en" }, eve.token, "eve-phone-0001");
  await req(hub, "POST", "/me/email/confirm", { code: e1.json.dev, lost: true, lang: "en" }, eve.token, "eve-phone-0001");
  await join(hub, "eve-new@example.test", "squatter-0001");
  mails.length = 0;
  s.db.prepare("UPDATE email_pending SET due_at = ? WHERE user_id = ?").run(Date.now() - 1, eve.id);
  await hub.alarm();
  assert.equal(((await me(eve.token, "eve-phone-0001")).json.user as Row).email, "eve@example.test", "not made");
  assert.ok(mails.some((m) => JSON.stringify(m.to) === JSON.stringify(["eve-new@example.test"]) && /didn't move/.test(String(m.subject))), "the new address hears why");
  ok("换邮箱: on its day the address is checked again, and if it's taken by then, the new address hears why");

  // 退出其他手机, from /me: the phones signed in before this one
  const tick = () => new Promise((r) => setTimeout(r, 5));
  await tick();
  const eve2 = await signIn("eve@example.test", "eve-tablet-0002");
  await tick();
  const eve3 = await signIn("eve@example.test", "eve-laptop-0003");
  const fromOldest = await req(hub, "POST", "/me/sessions/others", {}, eve.token, "eve-phone-0001");
  assert.deepEqual([fromOldest.json.out, fromOldest.json.left], [0, 2], "the oldest phone can't sign out newer ones");
  const fromNewest = await req(hub, "POST", "/me/sessions/others", {}, eve3, "eve-laptop-0003");
  assert.deepEqual([fromNewest.json.out, fromNewest.json.left], [2, 0], "the newest signs out all the older ones");
  assert.equal((await me(eve3, "eve-laptop-0003")).status, 200, "this phone stays");
  assert.equal((await me(eve.token, "eve-phone-0001")).status, 401);
  assert.equal((await me(eve2, "eve-tablet-0002")).status, 401);
  ok("退出其他手机: the phones signed in before this one are signed out, newer ones can't be (a fresh sign-in always wins)");

  // someone else's session asked for a 3-day change; the owner signs in afresh and signs it out: the change goes with it
  const fay = await join(hub, "fay@example.test", "fay-phone-0001");
  await tick();
  const thief = await signIn("fay@example.test", "thief-phone-0001");
  const tq = await req(hub, "POST", "/me/email", { email: "thief@example.test", lang: "en" }, thief, "thief-phone-0001");
  await req(hub, "POST", "/me/email/confirm", { code: tq.json.dev, lost: true }, thief, "thief-phone-0001");
  assert.ok(((await me(fay.token, "fay-phone-0001")).json.user as Row).emailPending, "a change waits");
  const older = await req(hub, "POST", "/me/sessions/others", {}, fay.token, "fay-phone-0001");
  assert.deepEqual([older.json.out, older.json.left], [0, 1], "from the owner's older phone the thief's newer session stays");
  assert.ok((older.json.user as Row).emailPending, "and so does its change");
  await req(hub, "POST", "/auth/logout", {}, fay.token, "fay-phone-0001");
  await tick();
  const fresh = await signIn("fay@example.test", "fay-phone-0001");
  const r2 = await req(hub, "POST", "/me/sessions/others", {}, fresh, "fay-phone-0001");
  assert.deepEqual([r2.json.out, r2.json.left, r2.json.cancelled], [1, 0, true], "signed in afresh, the owner signs the thief out, and is told its change is cancelled");
  assert.equal((r2.json.user as Row).emailPending, null, "and the thief's waiting change goes with its session");
  assert.equal((await me(thief, "thief-phone-0001")).status, 401);
  ok("退出其他手机: a waiting change asked from a phone now signed out is cancelled with it");

  // the site open again after a pause: a waiting change gets at least a day more
  later();
  const gq = await req(hub, "POST", "/me/email", { email: "fay-new@example.test", lang: "zh" }, fresh, "fay-phone-0001");
  await req(hub, "POST", "/me/email/confirm", { code: gq.json.dev, lost: true }, fresh, "fay-phone-0001");
  await pause(true);
  s.db.prepare("UPDATE email_pending SET due_at = ? WHERE user_id = ?").run(Date.now() - 1, fay.id);
  await pause(false);
  assert.ok(Number((s.db.prepare("SELECT due_at FROM email_pending WHERE user_id = ?").get(fay.id) as Row).due_at) > Date.now() + 23 * 3600_000, "a day more after reopening");
  ok("换邮箱: the site open again after a pause, a waiting change gets at least a day more for cancelling");

  later();
  assert.equal((await req(hub, "POST", "/me/email", { email: "later@example.test" }, ann.token)).status, 200);
  await req(hub, "DELETE", "/me", {}, ann.token);
  await sevenDays(hub, s); // (Ann has used MoneyLens: it waits 7 days)
  for (const t of ["email_changes", "email_history", "email_pending", "delete_pending"]) assert.equal((s.db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE user_id = ?`).get(ann.id) as Row).n, 0, t);
  ok("换邮箱: a deleted account's waiting codes and email history go with it");
  console.error = quiet;
  globalThis.fetch = realFetch;
}

// ---- the site's words: the owner long-presses one and changes it (src/shared/copy.ts) ----
{
  const { hub } = await hubOn();
  const boss = await join(hub, "boss@example.test", "boss-phone-0001");
  const ben = await join(hub, "ben@example.test", "ben-phone-0001");
  const save = (body: unknown, token = boss.token) => req(hub, "POST", "/admin/copy", body, token, token === boss.token ? "boss-phone-0001" : "ben-phone-0001");
  assert.deepEqual(await hub.copy(), { zh: {}, en: {} });
  assert.equal((await save({ lang: "zh", orig: "玩这个", text: "就玩它" }, ben.token)).status, 403);
  assert.equal((await save({ lang: "zh", orig: "玩这个", text: "就玩它" }, "")).status, 401);
  assert.deepEqual(await hub.copy(), { zh: {}, en: {} });
  ok("改字: only the master account saves, and nothing changes for anyone else's try");

  const r = await save({ lang: "zh", orig: " 玩这个 ", text: " 就玩它 " });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.copy, { zh: { 玩这个: "就玩它" }, en: {} });
  await save({ lang: "en", orig: "Play this", text: "Play it" });
  assert.deepEqual(await hub.copy(), { zh: { 玩这个: "就玩它" }, en: { "Play this": "Play it" } });
  await save({ lang: "zh", orig: "玩这个", text: "玩这一个" });
  assert.deepEqual((await hub.copy()).zh, { 玩这个: "玩这一个" });
  const list = (await req(hub, "GET", "/admin/copy", {}, boss.token, "boss-phone-0001")).json.edits as Row[];
  assert.deepEqual(list.map((e) => [e.lang, e.orig, e.text]).sort(), [["en", "Play this", "Play it"], ["zh", "玩这个", "玩这一个"]]);
  assert.equal((await req(hub, "GET", "/admin/copy", {}, ben.token, "ben-phone-0001")).status, 403);
  ok("改字: saved by language and the exact words (spaces trimmed), changed again in place, listed for the owner alone");

  await save({ lang: "zh", orig: "玩这个", text: "玩这个" });
  await save({ lang: "en", orig: "Play this", text: "  " });
  assert.deepEqual(await hub.copy(), { zh: {}, en: {} });
  ok("改字: the words as they were, or nothing, put the original back");

  for (const bad of [{ lang: "fr", orig: "a", text: "b" }, { lang: "zh", orig: "", text: "b" }, { lang: "zh", orig: "a".repeat(2001), text: "b" }, { lang: "zh", orig: "a", text: "b".repeat(2001) }, { lang: "zh", orig: 5, text: "b" }])
    assert.equal((await save(bad)).status, 400, JSON.stringify(bad).slice(0, 60));
  assert.deepEqual(await hub.copy(), { zh: {}, en: {} });
  ok("改字: another language, no words, or more than 2000 characters: turned away");
}

// ---- membership: games and tools free; what an AI does is the members' (docs/membership.md) ----
{
  const { hub, s } = await hubOn();
  const boss = await join(hub, "boss@example.test", "boss-phone-0001");
  const ann = await join(hub, "ann@example.test", "ann-phone-0001");
  const ben = await join(hub, "ben@example.test", "ben-phone-0001");
  const annId = String(((await req(hub, "GET", "/me", {}, ann.token, "ann-phone-0001")).json.user as Row).id);
  const benId = String(((await req(hub, "GET", "/me", {}, ben.token, "ben-phone-0001")).json.user as Row).id);
  const bossId = String(((await req(hub, "GET", "/me", {}, boss.token, "boss-phone-0001")).json.user as Row).id);

  // (Steve, 2026-12-22: every AI feature is the members'; the owner's, and a member's below)
  const none = { ok: false, member: false, left: 0 };
  assert.deepEqual([await hub.memberUse(annId, "ai"), await hub.memberUse(benId, "ai")], [none, none]);
  assert.deepEqual(await hub.memberUse(bossId, "ai"), { ok: true, member: true, left: null });
  assert.deepEqual(((await req(hub, "GET", "/me/member", {}, ann.token, "ann-phone-0001")).json.standing as Row).left, { ai: 0 });
  assert.equal(Number((s.db.prepare("SELECT COUNT(*) AS n FROM uses").get() as Row).n), 0);
  ok("会员: AI is for members and the owner; anyone else is turned away, and nothing is counted");

  // should a day ever come with some free ones again: counted, and none too many
  allowance.free = 3;
  const lefts = [] as (number | null)[];
  for (let i = 0; i < 4; i++) lefts.push(...[await hub.memberUse(annId, "ai")].map((r) => (r.ok ? r.left : -1)));
  assert.deepEqual(lefts, [2, 1, 0, -1]);
  const st = (await req(hub, "GET", "/me/member", {}, ann.token, "ann-phone-0001")).json as Row;
  assert.deepEqual((st.standing as Row).left, { ai: 0 });
  assert.equal((st.standing as Row).member, null);
  assert.equal(st.lifeLeft, 5);
  ok("会员: with three free AI uses a day, the fourth is turned away; what's left today shows on /me/member");

  const sql = s.ctx.storage.sql as unknown as SqlStorage;
  const at = (iso: string) => Date.parse(iso);
  // hours chosen away from midnight: BC's offset can change (the tz data says so), the day can't
  assert.equal(dayKey("ai", at("2026-12-20T05:00:00Z")), "ai@2026-12-19");
  assert.equal(dayKey("ai", at("2026-12-20T12:00:00Z")), "ai@2026-12-20");
  assert.equal(dayKey("ai", at("2026-07-01T05:00:00Z")), "ai@2026-06-30");
  const benDay = at("2027-01-05T20:00:00Z");
  for (let i = 0; i < 3; i++) assert.equal(useTool(sql, benId, "ai", benDay, false).ok, true);
  assert.deepEqual(useTool(sql, benId, "ai", benDay + 3 * 3600e3, false), { ok: false, member: false, left: 0 });
  assert.deepEqual(useTool(sql, benId, "ai", benDay + 12 * 3600e3, false), { ok: true, member: false, left: 2 });
  assert.deepEqual(standingOf(sql, benId, benDay + 12 * 3600e3, false).left, { ai: 2 });
  ok("会员: a new Vancouver day (midnight there, not UTC) brings three new free AI uses");

  for (const bad of ["split", "suibian", "moneylens", "events", "go", "", "AI"]) assert.deepEqual(await hub.memberUse(annId, bad), { ok: false, member: false, left: null });
  assert.deepEqual(await hub.memberUse("u-nobody-here", "ai"), { ok: false, member: false, left: null });
  assert.equal(await hub.memberStatus("u-nobody-here"), null);
  ok("会员: tools aren't counted any more (free without limit), nor any other name; an account that isn't here: nothing allowed, nothing counted");

  for (let i = 0; i < 5; i++) assert.deepEqual(await hub.memberUse(bossId, "ai"), { ok: true, member: true, left: null });
  assert.deepEqual((await hub.memberStatus(bossId))?.left.ai, 3);
  ok("会员: the owner is never counted");
  allowance.free = 0;

  const give = (body: unknown, token = boss.token) => req(hub, "POST", "/admin/members", body, token, token === boss.token ? "boss-phone-0001" : "ben-phone-0001");
  assert.equal((await give({ email: "ann@example.test", months: 1 }, ben.token)).status, 403);
  assert.equal((await give({ email: "nobody@example.test", months: 1 })).status, 404);
  assert.equal((await give({ email: "ann@example.test", months: 0 })).status, 400);
  const g = await give({ email: " Ann@Example.test ", months: 1, note: "friend" });
  assert.equal(g.status, 200);
  const annRow = (g.json.members as Row[]).find((r) => r.uid === annId)!;
  assert.equal(annRow.tier, "gift");
  assert.equal(annRow.active, true);
  assert.deepEqual(await hub.memberUse(annId, "ai"), { ok: true, member: true, left: null });
  const annMe = (await req(hub, "GET", "/me", {}, ann.token, "ann-phone-0001")).json.user as Row;
  assert.equal((annMe.member as Row).tier, "gift");
  const seen = (await req(hub, "GET", `/users/${annId}`, {}, ben.token, "ben-phone-0001")).json as Row;
  assert.equal(((seen.user ?? seen) as Row).member, true);
  ok("会员: the owner gives a month by email; the member goes through without being counted, and others see the mark");

  const until1 = Number(annRow.until);
  const g2 = await give({ email: "ann@example.test", months: 2 });
  const until2 = Number((g2.json.members as Row[]).find((r) => r.uid === annId)!.until);
  assert.ok(until2 - until1 > 55 * 864e5 && until2 - until1 < 63 * 864e5, String(until2 - until1));
  ok("会员: more months given add to the end of the running one");

  const ended = await give({ uid: annId, end: true });
  assert.equal((ended.json.members as Row[]).some((r) => r.uid === annId), false);
  assert.deepEqual(await hub.memberUse(annId, "ai"), { ok: false, member: false, left: 0 });
  ok("会员: ended by the owner: turned away again");

  for (const who of ["ann", "ben"]) assert.equal((await give({ email: `${who}@example.test`, life: true })).status, 200);
  const extra = [] as string[];
  for (let i = 0; i < 3; i++) extra.push((await join(hub, `life${i}@example.test`, `life${i}-phone-0001`)).token);
  for (let i = 0; i < 3; i++) assert.equal((await give({ email: `life${i}@example.test`, life: true })).status, 200);
  assert.equal(((await req(hub, "GET", "/member", {}, "", "anon-phone-0001")).json as Row).lifeLeft, 0);
  await join(hub, "late@example.test", "late-phone-0001");
  const late = await give({ email: "late@example.test", life: true });
  assert.equal(late.status, 400);
  assert.equal((late.json as Row).error, "full");
  assert.equal((await give({ email: "ann@example.test", months: 3 })).status, 400);
  ok("会员: five lifetime memberships and no sixth; a lifetime member isn't given months on top");
}

// ---- paying with Stripe (worker/stripe.ts): a stand-in for Stripe's client, events signed for real ----
type O = Record<string, any>;
function fakeStripe(live: boolean) {
  const signer = new Stripe("sk_test_only_for_signing");
  let seq = 0;
  const id = (p: string) => `${p}_${String(++seq).padStart(4, "0")}`;
  const nowS = () => Math.floor(Date.now() / 1000);
  const calls: { op: string; args: any }[] = [];
  const st = {
    prices: [] as O[],
    products: [] as O[],
    hooks: [] as O[],
    portals: [] as O[],
    customers: new Map<string, O>(),
    sessions: new Map<string, O>(),
    subs: new Map<string, O>(),
    invoices: new Map<string, O>(),
    invoicePayments: [] as { pi: string; invoice: string }[],
    charges: new Map<string, O>(),
  };
  const missing = (what: string) => Object.assign(new Error(`No such ${what}`), { type: "StripeInvalidRequestError" });
  const api = {
    prices: {
      list: async (p: O) => ({ data: st.prices.filter((x) => x.active && p.lookup_keys.includes(x.lookup_key)) }),
      create: async (p: O) => {
        if (p.transfer_lookup_key) for (const x of st.prices) if (x.lookup_key === p.lookup_key) x.lookup_key = null;
        const x = { id: id("price"), active: true, currency: p.currency, unit_amount: p.unit_amount, recurring: p.recurring ?? null, tax_behavior: p.tax_behavior, lookup_key: p.lookup_key, product: p.product };
        st.prices.push(x);
        return x;
      },
    },
    products: { create: async (p: O) => (st.products.push({ id: id("prod"), ...p }), st.products.at(-1)) },
    billingPortal: {
      configurations: { create: async (p: O) => (st.portals.push(p), { id: id("bpc") }) },
      sessions: { create: async (p: O) => (calls.push({ op: "portal", args: p }), { url: `https://billing.stripe.test/p/${p.customer}` }) },
    },
    webhookEndpoints: {
      list: async () => ({ data: st.hooks }),
      create: async (p: O) => {
        const w = { id: id("we"), url: p.url, enabled_events: p.enabled_events, status: "enabled", api_version: p.api_version, secret: `whsec_test_${seq}` };
        st.hooks.push({ ...w, secret: undefined });
        return w;
      },
      update: async (i: string, p: O) => Object.assign(st.hooks.find((w) => w.id === i)!, p),
      del: async (i: string) => ((st.hooks = st.hooks.filter((w) => w.id !== i)), { id: i, deleted: true }),
    },
    customers: {
      create: async (p: O, o?: O) => {
        const k = o?.idempotencyKey ?? id("key");
        if (!st.customers.has(k)) st.customers.set(k, { id: id("cus"), ...p });
        return st.customers.get(k)!;
      },
    },
    checkout: {
      sessions: {
        create: async (p: O) => {
          const sid = `cs_${live ? "live" : "test"}_a1b2c3d4e5f6${String(++seq).padStart(4, "0")}`;
          const x = { id: sid, url: `https://checkout.stripe.test/c/${sid}`, status: "open", payment_status: "unpaid", mode: p.mode, customer: p.customer, client_reference_id: p.client_reference_id, metadata: p.metadata, subscription: null, payment_intent: null, expires_at: p.expires_at ?? nowS() + 86400, params: p };
          st.sessions.set(sid, x);
          calls.push({ op: "checkout", args: p });
          return x;
        },
        retrieve: async (i: string) => st.sessions.get(i) ?? Promise.reject(missing("session")),
        expire: async (i: string) => {
          const x = st.sessions.get(i);
          if (!x || x.status !== "open") throw missing("open session");
          x.status = "expired";
          calls.push({ op: "expire", args: i });
          return x;
        },
      },
    },
    subscriptions: {
      retrieve: async (i: string) => st.subs.get(i) ?? Promise.reject(missing("subscription")),
      update: async (i: string, p: O) => (calls.push({ op: "sub.update", args: [i, p] }), Object.assign(st.subs.get(i)!, p)),
      cancel: async (i: string) => (calls.push({ op: "sub.cancel", args: i }), Object.assign(st.subs.get(i)!, { status: "canceled", ended_at: nowS() })),
    },
    invoicePayments: {
      list: (p: O) => ({
        async *[Symbol.asyncIterator]() {
          for (const r of st.invoicePayments.filter((x) => x.pi === p.payment.payment_intent)) yield { invoice: r.invoice };
        },
      }),
    },
    invoices: { retrieve: async (i: string) => st.invoices.get(i) },
    charges: { retrieve: async (i: string) => st.charges.get(i) },
    webhooks: signer.webhooks,
  };
  const priceOf = (plan: string) => st.prices.find((x) => x.lookup_key === `changle_member_${plan}`)!;
  const helpers = {
    api,
    st,
    calls,
    priceOf,
    /** someone pays on the Checkout page: the session completes (a subscription starts, or the payment lands) */
    paid(sid: string, opts: { periodEnd?: number; slow?: boolean } = {}) {
      const x = st.sessions.get(sid)!;
      x.status = "complete";
      x.payment_status = opts.slow ? "unpaid" : "paid";
      if (x.mode === "subscription") {
        const plan = x.metadata.plan;
        const sub = { id: id("sub"), customer: x.customer, status: "active", created: nowS(), cancel_at_period_end: false, cancel_at: null, ended_at: null, metadata: x.metadata, items: { data: [{ current_period_end: Math.floor((opts.periodEnd ?? Date.now() + 30 * 864e5) / 1000), price: priceOf(plan) }] } };
        st.subs.set(sub.id, sub);
        x.subscription = sub.id;
        const pi = id("pi");
        const inv = { id: id("in"), parent: { type: "subscription_details", subscription_details: { subscription: sub.id } } };
        st.invoices.set(inv.id, inv);
        st.invoicePayments.push({ pi, invoice: inv.id });
        st.charges.set(`ch_for_${pi}`, { id: `ch_for_${pi}`, payment_intent: pi });
        return { sub, pi };
      }
      x.payment_intent = id("pi");
      st.charges.set(`ch_for_${x.payment_intent}`, { id: `ch_for_${x.payment_intent}`, payment_intent: x.payment_intent });
      return { sub: null, pi: x.payment_intent as string };
    },
    /** an event, signed with the webhook's secret */
    async event(secret: string, type: string, object: O, evid = id("evt")) {
      const raw = JSON.stringify({ id: evid, object: "event", type, livemode: live, created: nowS(), api_version: Stripe.API_VERSION, data: { object } });
      return { raw, sig: await signer.webhooks.generateTestHeaderStringAsync({ payload: raw, secret }), id: evid };
    },
  };
  return helpers;
}
{
  // no key: nothing to buy
  {
    const { hub } = await hubOn();
    const ann = await join(hub, "ann@example.test", "ann-phone-0001");
    assert.equal(((await req(hub, "GET", "/member", {}, "", "anon-phone-0001")).json as Row).pay, null);
    assert.equal((await req(hub, "POST", "/stripe/checkout", { plan: "month" }, ann.token, "ann-phone-0001")).status, 503);
    assert.equal((await hub.stripeWebhook("{}", "t=1,v1=x")).status, 503);
    ok("付款: no Stripe key, no buy buttons and nothing to buy");
  }

  // a sandbox key: set up by the owner; only he and his admins may try it
  {
    const fake = fakeStripe(false);
    const { hub, s } = await hubOn({ STRIPE_SECRET_KEY: "sk_test_51abcDEF", STRIPE_CLIENT: fake.api });
    const boss = await join(hub, "boss@example.test", "boss-phone-0001");
    const ann = await join(hub, "ann@example.test", "ann-phone-0001");
    const adm = (path: string, body?: unknown, method = body === undefined ? "GET" : "POST") => req(hub, method, path, body, boss.token, "boss-phone-0001");
    assert.equal((await req(hub, "POST", "/admin/stripe/setup", {}, ann.token, "ann-phone-0001")).status, 403);
    const before = (await adm("/admin/stripe")).json as Row;
    assert.equal((before.status as Row).ready, false);
    const set = (await adm("/admin/stripe/setup", {})).json as Row;
    const status = set.status as Row;
    assert.equal(status.mode, "test");
    assert.equal(status.ready, true);
    assert.deepEqual(
      fake.st.prices.map((x) => [x.lookup_key, x.unit_amount, x.currency, x.recurring?.interval ?? null, x.tax_behavior]),
      [
        ["changle_member_month", 520, "cad", "month", "inclusive"],
        ["changle_member_year", 5200, "cad", "year", "inclusive"],
        ["changle_member_life", 52000, "cad", null, "inclusive"],
      ],
    );
    assert.equal(fake.st.products.length, 2);
    assert.equal(fake.priceOf("month").product, fake.priceOf("year").product);
    assert.notEqual(fake.priceOf("month").product, fake.priceOf("life").product);
    assert.equal(fake.st.hooks.length, 1);
    assert.equal(fake.st.hooks[0].url, "https://rooms.changle.ca/api/stripe/webhook");
    assert.equal(fake.st.hooks[0].api_version, Stripe.API_VERSION);
    assert.ok(fake.st.hooks[0].enabled_events.includes("invoice.paid") && fake.st.hooks[0].enabled_events.includes("charge.dispute.created"));
    assert.equal(fake.st.portals[0].features.subscription_cancel.mode, "at_period_end");
    assert.ok(!JSON.stringify(set).includes("whsec_"), "the signing secret never leaves the hub");
    await adm("/admin/stripe/setup", {});
    assert.equal(fake.st.prices.length, 3);
    assert.equal(fake.st.hooks.length, 1);
    assert.equal(fake.st.portals.length, 1);
    ok("付款: setting up makes two products, three CAD prices with tax included, the billing page and the webhook, once; its secret is never shown");

    assert.equal(((await req(hub, "GET", "/member", {}, ann.token, "ann-phone-0001")).json as Row).pay, null);
    assert.equal(((await req(hub, "GET", "/member", {}, boss.token, "boss-phone-0001")).json as Row).pay, "test");
    assert.equal((await req(hub, "POST", "/stripe/checkout", { plan: "month" }, ann.token, "ann-phone-0001")).status, 503);
    const c = await req(hub, "POST", "/stripe/checkout", { plan: "month", lang: "en", site: "https://evil.example" }, boss.token, "boss-phone-0001");
    assert.equal(c.status, 200);
    const p = fake.calls.find((x) => x.op === "checkout")!.args;
    assert.equal(p.success_url, "https://changle.ca/member?paid={CHECKOUT_SESSION_ID}");
    assert.equal(p.locale, "en");
    void s;
    ok("付款: with a sandbox key only the owner and admins see or reach checkout; a return address that isn't ours goes to changle.ca");
  }

  // a live key: buying, renewing, failing, ending, lifetime's five, refunds and disputes
  {
    const fake = fakeStripe(true);
    const { hub, s } = await hubOn({ STRIPE_SECRET_KEY: "rk_live_51abcDEF", STRIPE_CLIENT: fake.api });
    const boss = await join(hub, "boss@example.test", "boss-phone-0001");
    const ann = await join(hub, "ann@example.test", "ann-phone-0001");
    const ben = await join(hub, "ben@example.test", "ben-phone-0001");
    await req(hub, "POST", "/admin/stripe/setup", {}, boss.token, "boss-phone-0001");
    const secret = String((s.db.prepare(`SELECT v FROM stripe_kv WHERE k = 'live:hook-secret'`).get() as Row).v);
    const as = (who: { token: string }, dev: string) => (method: string, path: string, body?: unknown) => req(hub, method, path, body, who.token, dev);
    const A = as(ann, "ann-phone-0001");
    const B = as(ben, "ben-phone-0001");
    const send = async (type: string, object: O, evid?: string) => {
      const e = await fake.event(secret, type, object, evid);
      return hub.stripeWebhook(e.raw, e.sig);
    };
    const me = async (X: typeof A) => ((await X("GET", "/me/member")).json as Row);
    assert.equal(((await req(hub, "GET", "/member", {}, "", "anon-phone-0001")).json as Row).pay, "live");

    const c = await A("POST", "/stripe/checkout", { plan: "month", lang: "zh", site: "https://changle.ca" });
    assert.equal(c.status, 200);
    const p = fake.calls.filter((x) => x.op === "checkout").at(-1)!.args;
    assert.equal(p.mode, "subscription");
    assert.equal(p.client_reference_id, ann.id);
    assert.equal(p.payment_method_types, undefined);
    assert.equal(p.subscription_data.billing_mode.type, "flexible");
    assert.match(p.integration_identifier, /^changle-member-[a-z]{8}$/);
    assert.equal(p.line_items[0].price, fake.priceOf("month").id);
    assert.equal(p.automatic_tax, undefined);
    const sid = String(c.json.url).split("/").at(-1)!;
    ok("付款: a monthly checkout is a subscription on Stripe's page, for this account, with no card types forced and no tax added");

    assert.equal((await hub.stripeWebhook("{\"id\":\"evt_x\"}", "t=1,v1=00")).status, 400);
    const { sub } = fake.paid(sid);
    const evid = "evt_completed_0001";
    assert.equal((await send("checkout.session.completed", { id: sid, object: "checkout.session" }, evid)).body, "ok");
    let mine = await me(A);
    assert.equal(((mine.standing as Row).member as Row).tier, "month");
    assert.equal(Math.round(Number(((mine.standing as Row).member as Row).until) / 1000), sub!.items.data[0].current_period_end);
    assert.deepEqual(mine.sub, { plan: "month", status: "active", periodEnd: sub!.items.data[0].current_period_end * 1000, cancelAtEnd: false });
    assert.equal(mine.billing, true);
    assert.equal((await send("checkout.session.completed", { id: sid, object: "checkout.session" }, evid)).body, "seen");
    assert.deepEqual(await hub.memberUse(ann.id, "ai"), { ok: true, member: true, left: null });
    ok("付款: paid on Stripe, the signed event makes a monthly member to the end of the period; a forged one is refused, a repeat ignored");

    assert.equal((await B("GET", "/stripe/done", { id: sid })).status, 403);
    const done = await A("GET", "/stripe/done", { id: sid });
    assert.equal(done.json.paid, true);
    assert.equal(((done.json.standing as Row).member as Row).tier, "month");
    assert.equal((await A("POST", "/stripe/checkout", { plan: "year" })).status, 409);
    const portal = await A("POST", "/stripe/portal", { lang: "en" });
    assert.match(String(portal.json.url), /^https:\/\/billing\.stripe\.test\//);
    assert.equal((await B("POST", "/stripe/portal", {})).status, 404);
    ok("付款: back from Checkout the page sees it at once (only its own payment); a subscriber manages it on the billing page instead of buying twice");

    // a renewal that fails: the period moves on, the membership doesn't
    const paidTo = Number(((((await me(A)).standing as Row).member as Row).until));
    Object.assign(sub!, { status: "past_due" });
    sub!.items.data[0].current_period_end += 30 * 86400;
    await send("invoice.payment_failed", { id: "in_x", object: "invoice", parent: { type: "subscription_details", subscription_details: { subscription: sub!.id } } });
    mine = await me(A);
    assert.equal(Number(((mine.standing as Row).member as Row).until), paidTo);
    assert.equal((mine.sub as Row).status, "past_due");
    // paid after all: on to the new period's end
    Object.assign(sub!, { status: "active" });
    await send("invoice.paid", { id: "in_y", object: "invoice", parent: { type: "subscription_details", subscription_details: { subscription: sub!.id } } });
    assert.equal(Number(((((await me(A)).standing as Row).member as Row).until)), sub!.items.data[0].current_period_end * 1000);
    ok("付款: a renewal that doesn't go through doesn't extend the membership; once it's paid, it does");

    // cancelled on the billing page: to the period's end, then over
    Object.assign(sub!, { cancel_at_period_end: true });
    await send("customer.subscription.updated", { id: sub!.id, object: "subscription" });
    assert.equal(((await me(A)).sub as Row).cancelAtEnd, true);
    Object.assign(sub!, { status: "canceled", ended_at: Math.floor(Date.now() / 1000) - 5 });
    await send("customer.subscription.deleted", { id: sub!.id, object: "subscription" });
    mine = await me(A);
    assert.equal((mine.standing as Row).member, null);
    assert.equal(mine.sub, null);
    ok("付款: cancelled, it runs to the period's end; when Stripe ends it, the membership ends");

    // lifetime: five places, held while someone pays
    for (let i = 0; i < 3; i++) {
      await join(hub, `life${i}@example.test`, `life${i}-phone-0001`);
      assert.equal((await req(hub, "POST", "/admin/members", { email: `life${i}@example.test`, life: true }, boss.token, "boss-phone-0001")).status, 200);
    }
    const annLife = await A("POST", "/stripe/checkout", { plan: "life" });
    assert.equal(annLife.status, 200);
    const lifeParams = fake.calls.filter((x) => x.op === "checkout").at(-1)!.args;
    assert.equal(lifeParams.mode, "payment");
    assert.ok(lifeParams.expires_at * 1000 - Date.now() > 30 * 60_000 && lifeParams.expires_at * 1000 - Date.now() <= 31 * 60_000);
    assert.equal(((await req(hub, "GET", "/member", {}, "", "anon-phone-0001")).json as Row).lifeLeft, 1);
    assert.equal((await A("POST", "/stripe/checkout", { plan: "life" })).json.url, annLife.json.url);
    const benLife = await B("POST", "/stripe/checkout", { plan: "life" });
    assert.equal(benLife.status, 200);
    assert.equal(((await req(hub, "GET", "/member", {}, "", "anon-phone-0001")).json as Row).lifeLeft, 0);
    const dan = await join(hub, "dan@example.test", "dan-phone-0001");
    const full = await req(hub, "POST", "/stripe/checkout", { plan: "life" }, dan.token, "dan-phone-0001");
    assert.equal(full.status, 409);
    assert.equal(full.json.error, "full");
    const benSid = String(benLife.json.url).split("/").at(-1)!;
    await send("checkout.session.expired", { id: benSid, object: "checkout.session" });
    assert.equal(((await req(hub, "GET", "/member", {}, "", "anon-phone-0001")).json as Row).lifeLeft, 1);
    ok("付款: a lifetime place is held while someone pays (the same page again for them, \"full\" for the next); a page left to expire frees it");

    const annSid = String(annLife.json.url).split("/").at(-1)!;
    const { pi } = fake.paid(annSid);
    await send("checkout.session.completed", { id: annSid, object: "checkout.session" });
    mine = await me(A);
    assert.equal(((mine.standing as Row).member as Row).tier, "life");
    assert.equal(((await req(hub, "GET", "/member", {}, "", "anon-phone-0001")).json as Row).lifeLeft, 1);
    assert.equal((await A("POST", "/stripe/checkout", { plan: "life" })).json.error, "life");
    ok("付款: a lifetime payment lands: lifetime member, one place fewer, and nothing more to buy");

    await send("charge.refunded", { id: `ch_for_${pi}`, object: "charge", refunded: true, payment_intent: pi });
    assert.equal(((await me(A)).standing as Row).member, null);
    assert.equal(((await req(hub, "GET", "/member", {}, "", "anon-phone-0001")).json as Row).lifeLeft, 2);
    ok("付款: refunded in full, the lifetime membership ends and its place is for sale again");

    // a yearly one refunded within the week: cancelled at once, over now
    const y = await B("POST", "/stripe/checkout", { plan: "year" });
    const ySid = String(y.json.url).split("/").at(-1)!;
    assert.deepEqual(fake.calls.at(-1)!.op, "checkout");
    const yp = fake.paid(ySid, { periodEnd: Date.now() + 365 * 864e5 });
    await send("checkout.session.completed", { id: ySid, object: "checkout.session" });
    assert.equal((((await me(B)).standing as Row).member as Row).tier, "year");
    await send("charge.refunded", { id: `ch_for_${yp.pi}`, object: "charge", refunded: false, payment_intent: yp.pi });
    assert.equal((((await me(B)).standing as Row).member as Row).tier, "year");
    await send("charge.refunded", { id: `ch_for_${yp.pi}`, object: "charge", refunded: true, payment_intent: yp.pi });
    assert.ok(fake.calls.some((x) => x.op === "sub.cancel" && x.args === yp.sub!.id));
    assert.equal(((await me(B)).standing as Row).member, null);
    ok("付款: a part refund changes nothing; a yearly one refunded in full is cancelled and ends now");

    // disputed: the owner hears of it, and the membership ends
    const m2 = await A("POST", "/stripe/checkout", { plan: "month" });
    const m2Sid = String(m2.json.url).split("/").at(-1)!;
    const m2p = fake.paid(m2Sid);
    await send("checkout.session.completed", { id: m2Sid, object: "checkout.session" });
    const mailsBefore = Number((s.db.prepare(`SELECT COUNT(*) AS n FROM mail_out WHERE to_addr = 'boss@example.test'`).get() as Row).n);
    await send("charge.dispute.created", { id: "du_1", object: "dispute", amount: 520, reason: "fraudulent", charge: `ch_for_${m2p.pi}`, payment_intent: null });
    assert.equal(((await me(A)).standing as Row).member, null);
    await send("radar.early_fraud_warning.created", { id: "issfr_1", object: "radar.early_fraud_warning", fraud_type: "stolen_card", charge: `ch_for_${m2p.pi}`, payment_intent: m2p.pi });
    assert.equal(Number((s.db.prepare(`SELECT COUNT(*) AS n FROM mail_out WHERE to_addr = 'boss@example.test'`).get() as Row).n), mailsBefore + 2);
    ok("付款: a dispute ends the membership it paid for, and a dispute or a fraud warning mails the owner");

    // the owner ends a paying member, or the account is deleted: the subscription stops at once
    const m3 = await B("POST", "/stripe/checkout", { plan: "month" });
    const m3Sid = String(m3.json.url).split("/").at(-1)!;
    const m3p = fake.paid(m3Sid);
    await send("checkout.session.completed", { id: m3Sid, object: "checkout.session" });
    await req(hub, "POST", "/admin/members", { uid: ben.id, end: true }, boss.token, "boss-phone-0001");
    assert.ok(fake.calls.some((x) => x.op === "sub.cancel" && x.args === m3p.sub!.id));
    assert.equal(((await me(B)).standing as Row).member, null);
    const m4 = await B("POST", "/stripe/checkout", { plan: "month" });
    const m4Sid = String(m4.json.url).split("/").at(-1)!;
    const m4p = fake.paid(m4Sid);
    await send("checkout.session.completed", { id: m4Sid, object: "checkout.session" });
    assert.equal((await B("DELETE", "/me")).status, 200);
    await s.settled();
    assert.ok(fake.calls.some((x) => x.op === "sub.cancel" && x.args === m4p.sub!.id));
    ok("付款: ending a paid member in the back office, or deleting the account, cancels the subscription in Stripe");

    // the earlier Checkout page is closed when a new one opens
    const e1 = await A("POST", "/stripe/checkout", { plan: "month" });
    const e2 = await A("POST", "/stripe/checkout", { plan: "year" });
    assert.ok(fake.calls.some((x) => x.op === "expire" && x.args === String(e1.json.url).split("/").at(-1)));
    ok("付款: opening a new Checkout page closes the account's earlier one, so it can't be paid twice");

    // the owner gives lifetime to a subscriber: the subscription stops renewing
    const e2Sid = String(e2.json.url).split("/").at(-1)!;
    const e2p = fake.paid(e2Sid, { periodEnd: Date.now() + 365 * 864e5 });
    await send("checkout.session.completed", { id: e2Sid, object: "checkout.session" });
    assert.equal((await req(hub, "POST", "/admin/members", { email: "ann@example.test", life: true }, boss.token, "boss-phone-0001")).status, 200);
    assert.ok(fake.calls.some((x) => x.op === "sub.update" && x.args[0] === e2p.sub!.id && x.args[1].cancel_at_period_end === true));
    assert.equal((((await me(A)).standing as Row).member as Row).tier, "life");
    ok("付款: lifetime given to a subscriber stops the subscription renewing");

    // after going live, the sandbox's webhook still calls: acknowledged, nothing done
    s.db.prepare(`INSERT INTO stripe_kv (k, v) VALUES ('test:hook-secret', 'whsec_old_sandbox')`).run();
    const stale = await fake.event("whsec_old_sandbox", "customer.subscription.deleted", { id: e2p.sub!.id, object: "subscription" });
    assert.deepEqual(await hub.stripeWebhook(stale.raw, stale.sig), { status: 200, body: "other mode" });
    const forged = await fake.event("whsec_someone_else", "customer.subscription.deleted", { id: e2p.sub!.id, object: "subscription" });
    assert.deepEqual(await hub.stripeWebhook(forged.raw, forged.sig), { status: 400, body: "bad signature" });
    ok("付款: the other mode's webhook is answered and ignored; an unknown signature is still refused");
  }
}

// ---- 删号等 7 天: an account that has used MoneyLens (worker/deleteWait.ts, MoneyLens's request 4) ----
{
  const mails: Row[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
    mails.push(JSON.parse(String(init?.body ?? "{}")));
    return new Response(JSON.stringify({ id: "fake" }), { status: 200 });
  }) as typeof fetch;
  const heard: string[] = [];
  const heldFor: string[] = [];
  const { hub, s } = await hubOn({
    DEV_MAIL_URL: "http://mail.test/emails",
    MONEY: { accountGone: async (id: string) => void heard.push(id), accountChanged: async () => {}, accountHeld: async (id: string) => void heldFor.push(id) },
  });
  const signIn = async (email: string, device: string) => {
    const code = (await req(hub, "POST", "/auth/code", { email, lang: "zh" }, "", device)).json.dev;
    return String((await req(hub, "POST", "/auth/verify", { email, code }, "", device)).json.token);
  };
  const me = (token: string, device: string) => req(hub, "GET", "/me", undefined, token, device);
  const waiting = () => Number((s.db.prepare("SELECT COUNT(*) AS n FROM delete_pending").get() as Row).n);
  const linkIn = () => {
    const m = mails.find((x) => JSON.stringify(x.to) === JSON.stringify(["ann@example.test"]));
    return m && String(m.text).match(/https:\/\/changle\.ca\/me\/delete-cancel#([A-Za-z0-9_-]{43})/)?.[1];
  };
  const boss = await join(hub, "boss@example.test", "boss-phone-0001");
  const ann = await join(hub, "ann@example.test");
  await hub.redeemHandoff(String((await codeFor(hub, ann.token)).json.code), "moneylens");
  await new Promise((r) => setTimeout(r, 5)); // (signed in later than the first phone)
  const ann2 = await signIn("ann@example.test", "ann-tablet-0002");
  assert.equal(((await me(ann.token, "test-phone-0001")).json.user as Row).deleteWaits, true, "the page knows deleting it waits");

  mails.length = 0;
  const asked = await req(hub, "DELETE", "/me", {}, ann.token);
  assert.deepEqual([asked.status, asked.json.waiting], [200, true]);
  const at = Number(((asked.json.user as Row).deletePending as Row).at);
  assert.ok(Math.abs(at - (Date.now() + 7 * 86_400_000)) < 5000, "in 7 days");
  await s.settled();
  assert.equal((await me(ann.token, "test-phone-0001")).status, 200, "the phone that asked stays signed in");
  assert.deepEqual(((await me(ann2, "ann-tablet-0002")).json.user as Row).deletePending, { at }, "every phone signed in to it sees when");
  assert.equal(userCount(s, ann.id), 1, "nothing deleted yet");
  assert.deepEqual([heard, goneRows(s)], [[], []], "nobody told yet");
  const note = mails.find((x) => JSON.stringify(x.to) === JSON.stringify(["ann@example.test"]));
  assert.ok(note, "the account's address hears at once");
  assert.match(String(note.subject), /7 天/);
  assert.match(String(note.text), /心里有数/);
  assert.match(String(note.text), /MoneyLens/, "in both languages");
  const link = linkIn();
  assert.ok(link, "with a link that cancels it");
  assert.ok(!JSON.stringify(s.db.prepare("SELECT * FROM delete_pending").all()).includes(link!), "only the link's hash is kept");
  assert.ok(s.alarm() != null && s.alarm()! <= at, "the alarm is set by the day");
  ok("删号, an account that has used MoneyLens: it waits 7 days; every phone sees when, the address gets a cancel link at once");

  mails.length = 0;
  const again = await req(hub, "DELETE", "/me", {}, ann2, "ann-tablet-0002");
  assert.deepEqual(((again.json.user as Row).deletePending as Row).at, at);
  await s.settled();
  assert.deepEqual([mails.length, waiting()], [0, 1]);
  ok("删号 asked again while it waits: the same day, no new mail");

  assert.deepEqual((await req(hub, "POST", "/delete/cancel", { token: link }, "", "someone-else-0009")).json, { cancelled: true });
  assert.equal(((await me(ann.token, "test-phone-0001")).json.user as Row).deletePending, null);
  assert.deepEqual((await req(hub, "POST", "/delete/cancel", { token: link }, "", "someone-else-0009")).json, { error: "link" }, "the link works once");
  assert.deepEqual((await req(hub, "POST", "/delete/cancel", { token: "x".repeat(43) }, "", "someone-else-0009")).json, { error: "link" });
  ok("删号: the mailed link cancels it, signed in or not, once");

  await req(hub, "DELETE", "/me", {}, ann.token);
  assert.equal(waiting(), 1, "asked again after a cancel: a new 7 days");
  assert.equal(((await req(hub, "POST", "/me/delete/cancel", {}, ann2, "ann-tablet-0002")).json.user as Row).deletePending, null);
  assert.equal(waiting(), 0);
  ok("删号: any of the account's phones can cancel it");

  // a stolen older session asks; the owner, on a phone signed in since, signs it out
  await req(hub, "DELETE", "/me", {}, ann.token);
  const out = await req(hub, "POST", "/me/sessions/others", {}, ann2, "ann-tablet-0002");
  assert.deepEqual([out.json.out, out.json.deleteCancelled, (out.json.user as Row).deletePending], [1, true, null]);
  assert.equal((await me(ann.token, "test-phone-0001")).status, 401);
  assert.equal(waiting(), 0);
  ok("退出其他手机: a waiting deletion asked from a phone now signed out is cancelled with it");

  // paused: cancelling stays open; nothing is made on the day (another hour); open again, a day more
  const pause = (on: boolean) => req(hub, "POST", "/admin/pause", { on }, boss.token, "boss-phone-0001");
  mails.length = 0;
  await req(hub, "DELETE", "/me", {}, ann2, "ann-tablet-0002");
  await s.settled();
  const link2 = linkIn();
  await pause(true);
  assert.equal((await me(ann2, "ann-tablet-0002")).status, 503, "the site is paused");
  assert.deepEqual((await req(hub, "POST", "/delete/cancel", { token: link2 }, "", "someone-else-0009")).json, { cancelled: true }, "the link works while paused");
  await pause(false);
  await req(hub, "DELETE", "/me", {}, ann2, "ann-tablet-0002");
  await pause(true);
  assert.equal((await req(hub, "POST", "/me/delete/cancel", {}, ann2, "ann-tablet-0002")).status, 200, "and so does a phone");
  assert.equal(waiting(), 0);
  await pause(false);
  await req(hub, "DELETE", "/me", {}, ann2, "ann-tablet-0002");
  await pause(true);
  await sevenDays(hub, s);
  assert.equal(userCount(s, ann.id), 1, "not made while paused");
  const dueNow = () => Number((s.db.prepare("SELECT due_at FROM delete_pending").get() as Row).due_at);
  assert.ok(dueNow() > Date.now() + 3500_000, "it waits another hour");
  s.db.prepare("UPDATE delete_pending SET due_at = ?").run(Date.now() - 1);
  await pause(false);
  assert.ok(dueNow() > Date.now() + 23 * 3600_000, "open again: a day more, for cancelling");
  ok("删号: paused, cancelling still works and nothing is made (another hour); open again, a day more");

  // a kick or a ban ends a waiting deletion too
  const dan = await join(hub, "dan@example.test", "dan-phone-0001");
  await hub.redeemHandoff(String((await codeFor(hub, dan.token, "dan-phone-0001")).json.code), "moneylens");
  await req(hub, "DELETE", "/me", {}, dan.token, "dan-phone-0001");
  assert.equal(waiting(), 2);
  assert.equal((await req(hub, "POST", "/admin/kick", { uid: dan.id }, boss.token, "boss-phone-0001")).status, 200);
  assert.equal(waiting(), 1, "Dan's is gone, Ann's stays");
  await s.settled();
  assert.ok(heldFor.includes(dan.id), "and MoneyLens hears Dan was kept out");
  ok("删号: a kick ends a waiting deletion (the phone that asked may not be the owner's)");

  // the day: deleted, and MoneyLens told
  await sevenDays(hub, s);
  assert.equal(userCount(s, ann.id), 0, "deleted on its day");
  assert.equal((await me(ann2, "ann-tablet-0002")).status, 401);
  assert.deepEqual(heard, [ann.id], "MoneyLens told once it's made");
  assert.deepEqual([goneRows(s), waiting()], [[], 0]);
  ok("删号: on the day it's made, and MoneyLens told (tried until it hears)");

  /** a new account that has used MoneyLens, signed in on its own phone */
  const moneyUser = async (name: string) => {
    const u = await join(hub, `${name}@example.test`, `${name}-phone-0001`);
    await hub.redeemHandoff(String((await codeFor(hub, u.token, `${name}-phone-0001`)).json.code), "moneylens");
    return { ...u, device: `${name}-phone-0001` };
  };
  const to = (a: string) => mails.find((x) => JSON.stringify(x.to) === JSON.stringify([a]));
  const keyIn = (m?: Row) => (m ? String(m.text).match(/delete-cancel#([A-Za-z0-9_-]{43})/)?.[1] : undefined);

  // moved to another address lately (say, by someone holding the mailbox): the old address hears too
  const eve = await moneyUser("eve");
  const ch = await req(hub, "POST", "/me/email", { email: "eve-new@example.test", lang: "zh" }, eve.token, eve.device);
  assert.equal((await req(hub, "POST", "/me/email/confirm", { code: ch.json.dev, oldCode: ch.json.devNow }, eve.token, eve.device)).status, 200);
  await s.settled();
  mails.length = 0;
  await req(hub, "DELETE", "/me", {}, eve.token, eve.device);
  await s.settled();
  assert.ok(to("eve-new@example.test") && to("eve@example.test"), "the address it has now, and the one it moved off");
  assert.ok(keyIn(to("eve@example.test")) && keyIn(to("eve@example.test")) === keyIn(to("eve-new@example.test")), "with the same link");
  assert.match(String(to("eve@example.test")!.text), /换走/);
  assert.match(String(to("eve@example.test")!.text), /reply to this email/);
  assert.doesNotMatch(String(to("eve-new@example.test")!.text), /换走/);
  ok("删号: an address the account moved off in the last 30 days hears too, with the same link");

  // only a link that matches nothing counts toward the limit (20 an hour from one IP)
  const link3 = keyIn(to("eve@example.test"))!;
  const junk = () => req(hub, "POST", "/delete/cancel", { token: "y".repeat(43) }, "", "cafe-wifi-0001");
  for (let i = 0; i < 19; i++) assert.equal((await junk()).status, 400);
  assert.deepEqual((await req(hub, "POST", "/delete/cancel", { token: link3 }, "", "cafe-wifi-0001")).json, { cancelled: true }, "a real link still works, and isn't counted");
  assert.equal((await junk()).status, 400, "the 20th miss");
  assert.deepEqual([(await junk()).status, (await junk()).json], [429, { error: "slow-down" }]);
  ok("删号: only links that match nothing count toward the cancel limit");

  // one that fails on its day waits an hour; the others are made
  const gus = await moneyUser("gus");
  const hal = await moneyUser("hal");
  await req(hub, "DELETE", "/me", {}, gus.token, gus.device);
  await req(hub, "DELETE", "/me", {}, hal.token, hal.device);
  const own = hub as unknown as { deleteUser(id: string): void };
  const real = own.deleteUser;
  own.deleteUser = function (this: Hub, id: string) {
    if (id === gus.id) throw new Error("the disk is full");
    return real.call(this, id);
  };
  const quiet = console.error;
  console.error = () => {};
  await sevenDays(hub, s);
  console.error = quiet;
  assert.deepEqual([userCount(s, gus.id), userCount(s, hal.id)], [1, 0], "Hal deleted, Gus not");
  assert.ok(Number((s.db.prepare("SELECT due_at FROM delete_pending WHERE user_id = ?").get(gus.id) as Row).due_at) > Date.now() + 3500_000, "Gus's waits an hour");
  delete (own as Partial<typeof own>).deleteUser;
  await sevenDays(hub, s);
  assert.equal(userCount(s, gus.id), 0, "and is made then");
  ok("删号: one that fails on its day is tried again in an hour; the others are made");

  // an email change from another phone signs out the one that asked: the reply says the deletion went
  const ida = await moneyUser("ida");
  const ida2 = await signIn("ida@example.test", "ida-tablet-0002");
  await req(hub, "DELETE", "/me", {}, ida.token, ida.device);
  const c2 = await req(hub, "POST", "/me/email", { email: "ida-new@example.test", lang: "zh" }, ida2, "ida-tablet-0002");
  const made = await req(hub, "POST", "/me/email/confirm", { code: c2.json.dev, oldCode: c2.json.devNow }, ida2, "ida-tablet-0002");
  assert.deepEqual([made.status, made.json.deleteCancelled, (made.json.user as Row).deletePending], [200, true, null]);
  ok("删号: an email change that signs out the phone that asked ends the deletion, and says so");
  await s.settled(); // (the mail still on its way goes to the stand-in, not out)
  globalThis.fetch = realFetch;
}

// ---- finding somebody by name ----
{
  const { hub, s } = await hubOn();
  const me = await join(hub, "me@example.test", "me-phone-0001");
  const called: Record<string, string> = {};
  for (const [i, name] of ["王小明", "王小美", "王", "Annie", "Ann", "Al", "50%_off"].entries()) {
    const u = await join(hub, `someone${i}@example.test`, `someone-phone-${i}1`);
    s.db.prepare("UPDATE users SET name = ?, last_seen = ? WHERE id = ?").run(name, 1000 - i, u.id);
    called[name] = u.id;
  }
  s.db.prepare("UPDATE users SET name = '我' WHERE id = ?").run(me.id);
  const find = async (q: string) => ((await req(hub, "GET", "/users", { q }, me.token, "me-phone-0001")).json.users as Row[]).map((u) => String(u.name));
  assert.deepEqual(await find("王小"), ["王小明", "王小美"], "two characters: everybody whose name begins so");
  assert.deepEqual([await find("王"), await find("a"), await find("Al"), await find("an")], [["王"], [], ["Al"], []], "fewer: only somebody called just that");
  assert.deepEqual(await find("ann"), ["Ann", "Annie"], "the very name first");
  assert.deepEqual([await find("50%"), await find("%%%"), await find("___"), await find("")], [["50%_off"], [], [], []], "a sign for anything stands for itself");
  const handle = String((s.db.prepare("SELECT handle FROM users WHERE id = ?").get(called.Al) as Row).handle);
  assert.deepEqual(await find(handle.toLowerCase()), ["Al"], "the friend code, however it's typed");
  s.db.prepare("UPDATE users SET banned = 1 WHERE id = ?").run(called["王小美"]);
  assert.deepEqual(await find("王小"), ["王小明"], "nobody who is banned");
  for (let i = 0; i < 12; i++) {
    const u = await join(hub, `chen${i}@example.test`, `chen-phone-${i}-1`);
    s.db.prepare("UPDATE users SET name = ? WHERE id = ?").run(`陈大${i}`, u.id);
  }
  assert.equal((await find("陈大")).length, 10, "ten at a time");
  let more = 0;
  while ((await req(hub, "GET", "/users", { q: "王小" }, me.token, "me-phone-0001")).status === 200 && more < 100) more++;
  assert.ok(more > 20 && more < 40, `${more} more in the hour`);
  ok("somebody by their name or friend code: never a list of everyone, and forty looks an hour");
}

// ---- kept out here: MoneyLens told, so a vault's emptying waits (its request 5) ----
{
  const held: [string, number][] = [];
  const { hub, s } = await hubOn({ MONEY: { accountGone: async () => {}, accountChanged: async () => {}, accountHeld: async (id: string, until: number) => void held.push([id, until]) } });
  const heldOf = (id: string) => held.filter(([who]) => who === id).map(([, until]) => until);
  const askCode = (email: string, device = "someone-0001") => req(hub, "POST", "/auth/code", { email, lang: "zh" }, "", device);
  const roomy = () => s.db.prepare("UPDATE asks SET sent_at = ?").run(Date.now() - 60_000); // (past the 45 s spacing)
  const ann = await join(hub, "ann@example.test");
  await hub.redeemHandoff(String((await codeFor(hub, ann.token)).json.code), "moneylens");
  const ben = await join(hub, "ben@example.test", "ben-phone-0001"); // (never used MoneyLens)

  // sign-in codes: someone asks for the address's code till it's out for the hour
  const start = Date.now();
  for (let i = 0; i < 5; i++) {
    roomy();
    assert.equal((await askCode("ann@example.test", `someone-${i}-0001`)).status, 200);
  }
  roomy();
  assert.deepEqual((await askCode("ann@example.test", "someone-9-0001")).json, { error: "slow-down" });
  await s.settled();
  assert.equal(heldOf(ann.id).length, 1, "MoneyLens told");
  assert.ok(heldOf(ann.id)[0] >= start + 3600_000 - 1000 && heldOf(ann.id)[0] <= Date.now() + 3600_000, "kept out till the hour's codes come back");
  for (let i = 0; i < 3; i++) await askCode("ann@example.test", `someone-${i}-0002`);
  await s.settled();
  assert.equal(heldOf(ann.id).length, 1, "refused again in the same hour: nothing new to tell");
  for (let i = 0; i < 7; i++) {
    roomy();
    await askCode("ben@example.test", `someone-${i}-0003`);
  }
  for (let i = 0; i < 7; i++) {
    roomy();
    await askCode("nobody@example.test", `someone-${i}-0004`);
  }
  await s.settled();
  assert.deepEqual(held.map(([id]) => id), [ann.id], "an account that never used MoneyLens, or an address with no account: nothing");
  ok("kept out: an address out of sign-in codes for the hour tells MoneyLens till when, once");

  // handoff codes: the account out of them (5 a minute here; 100 a day the same way)
  const bob = await join(hub, "bob@example.test", "bob-phone-0001");
  await hub.redeemHandoff(String((await codeFor(hub, bob.token, "bob-phone-0001")).json.code), "moneylens");
  for (let i = 0; i < 4; i++) assert.equal((await codeFor(hub, bob.token, "bob-phone-0001")).status, 200);
  const first = Number((s.db.prepare("SELECT MIN(at) AS at FROM handoffs_given WHERE user_id = ?").get(bob.id) as Row).at);
  assert.equal((await codeFor(hub, bob.token, "bob-phone-0001")).status, 429);
  await s.settled();
  assert.deepEqual(heldOf(bob.id), [first + 60_000], "till the minute's first code is a minute old");
  ok("kept out: an account out of handoff codes tells MoneyLens till when it may ask again");

  // a sign-in code killed by five wrong tries
  const cat = await join(hub, "cat@example.test", "cat-phone-0001");
  await hub.redeemHandoff(String((await codeFor(hub, cat.token, "cat-phone-0001")).json.code), "moneylens");
  roomy();
  const real = String((await askCode("cat@example.test", "cat-laptop-0002")).json.dev);
  const wrong = real === "111111" ? "222222" : "111111";
  for (let i = 0; i < 4; i++) assert.deepEqual((await req(hub, "POST", "/auth/verify", { email: "cat@example.test", code: wrong }, "", "someone-0005")).json, { error: "wrong" });
  await s.settled();
  assert.equal(heldOf(cat.id).length, 0, "four wrong tries: the code still works");
  await req(hub, "POST", "/auth/verify", { email: "cat@example.test", code: wrong }, "", "someone-0005");
  await s.settled();
  assert.equal(heldOf(cat.id).length, 1, "the fifth kills it: MoneyLens told");
  assert.deepEqual((await req(hub, "POST", "/auth/verify", { email: "cat@example.test", code: real }, "", "cat-laptop-0002")).json, { error: "too-many" });
  ok("kept out: a sign-in code killed by wrong tries tells MoneyLens");

  // wrong tries sent all at once: still no more than five are checked against the code
  roomy();
  const real2 = String((await askCode("cat@example.test", "cat-laptop-0002")).json.dev);
  const wrong2 = real2 === "333333" ? "444444" : "333333";
  const tries = await Promise.all(Array.from({ length: 9 }, (_, i) => req(hub, "POST", "/auth/verify", { email: "cat@example.test", code: wrong2 }, "", `guess-${i}-0006`)));
  const said = tries.map((r) => String(r.json.error));
  assert.equal(said.filter((e) => e === "wrong").length, 5, `five checked, the rest refused: ${said.join(" ")}`);
  assert.equal(said.filter((e) => e === "too-many").length, 4);
  assert.deepEqual((await req(hub, "POST", "/auth/verify", { email: "cat@example.test", code: real2 }, "", "cat-laptop-0002")).json, { error: "too-many" });
  ok("sign-in: wrong tries sent all at once still get five checks, no more");

  // phones signed out by another: 退出其他手机 from a newer phone
  await new Promise((r) => setTimeout(r, 5));
  const code = (await askCode("bob@example.test", "bob-tablet-0002")).json.dev;
  const bob2 = String((await req(hub, "POST", "/auth/verify", { email: "bob@example.test", code }, "", "bob-tablet-0002")).json.token);
  s.db.prepare("UPDATE money_held SET until_at = ? WHERE user_id = ?").run(Date.now() - 1000, bob.id); // (a minute passes: the code hold is over)
  const before = Date.now();
  assert.equal((await req(hub, "POST", "/me/sessions/others", {}, bob2, "bob-tablet-0002")).json.out, 1);
  await s.settled();
  assert.equal(heldOf(bob.id).length, 2);
  assert.ok(heldOf(bob.id)[1] >= before && heldOf(bob.id)[1] <= Date.now(), "as of now");
  await new Promise((r) => setTimeout(r, 5));
  assert.equal((await req(hub, "POST", "/me/sessions/others", {}, bob2, "bob-tablet-0002")).json.out, 0);
  await s.settled();
  assert.equal(heldOf(bob.id).length, 2, "no phone signed out: nothing");
  assert.equal(heldOf(ben.id).length, 0);
  ok("kept out: phones signed out by another phone tell MoneyLens (none signed out: nothing)");

  assert.deepEqual(goneRows(s), [], "every notice delivered");
  // deleted: what was noted goes with it
  await req(hub, "DELETE", "/me", {}, bob2, "bob-tablet-0002");
  s.db.prepare("UPDATE delete_pending SET due_at = ?").run(Date.now() - 1);
  await hub.alarm();
  await s.settled();
  assert.equal(Number((s.db.prepare("SELECT COUNT(*) AS n FROM money_held WHERE user_id = ?").get(bob.id) as Row).n), 0);
  ok("kept out: a deleted account's holds go with it");
}

// ---- MoneyLens's mail about a vault being emptied (eraseMail.ts, its request 6) ----
{
  const mails: Row[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
    mails.push(JSON.parse(String(init?.body ?? "{}")));
    return new Response(JSON.stringify({ id: "fake" }), { status: 200 });
  }) as typeof fetch;
  const { hub, s } = await hubOn({ DEV_MAIL_URL: "http://mail.test/emails", MONEY: { accountGone: async () => {}, accountChanged: async () => {}, accountHeld: async () => {} } });
  const to = (a: string) => mails.filter((x) => JSON.stringify(x.to) === JSON.stringify([a]));
  const ann = await join(hub, "ann@example.test");
  const asked = Date.UTC(2026, 11, 2, 4, 40); // (Dec 1 in the evening in Vancouver: 8:40 or 9:40 p.m., as the time zone data has it)
  const facts = { asked, due: asked + 7 * 86_400_000, device: "Chrome on Windows" };
  await s.settled();
  mails.length = 0;

  assert.equal(await hub.mailErase(ann.id, "asked", facts), true);
  await s.settled();
  const m = to("ann@example.test");
  assert.equal(m.length, 1, "to the account's address");
  const text = String(m[0].text);
  assert.match(String(m[0].subject), /清空你的心里有数保险库.*MoneyLens vault/);
  assert.match(text, /有人在 12月1日 2[01]:40 用 Chrome on Windows 要求清空你的心里有数保险库，12月8日 2[01]:40 会清空/);
  assert.match(text, /用口令、恢复码或通行密钥打开保险库，就取消了。两样都丢了的话不用管/);
  assert.match(text, /on December 1 at [89]:40 p\.m\., from Chrome on Windows, and it will be emptied on December 8 at [89]:40 p\.m\. unless/);
  assert.doesNotMatch(String(m[0].html), /<a /, "no link to cancel it: that takes the passphrase, recovery code or passkey");
  assert.doesNotMatch(text, /\.\./);
  assert.ok(m[0].reply_to, "replies go to the site's contact");
  ok("mailErase asked: the account's address hears when, from what device, and how only the vault cancels it (no link)");

  assert.equal(await hub.mailErase(ann.id, "asked", facts), true, "MoneyLens calling again: true");
  await s.settled();
  assert.equal(to("ann@example.test").length, 1, "and no second mail");
  assert.equal(await hub.mailErase(ann.id, "erased", facts), true);
  await s.settled();
  const done = to("ann@example.test")[1];
  assert.match(String(done.subject), /清空了.*was emptied/);
  assert.match(String(done.text), /你的心里有数保险库在 12月8日 2[01]:40 清空了（12月1日 2[01]:40 有人要求的）。/);
  assert.match(String(done.text), /Your MoneyLens vault was emptied on December 8 at [89]:40 p\.m\. \(asked for on December 1 at [89]:40 p\.m\.\)\./);
  ok("mailErase: once per kind and ask; erased says when it was emptied and when it was asked");

  // moved to another address lately: the old one hears too
  const ch = await req(hub, "POST", "/me/email", { email: "ann-new@example.test", lang: "zh" }, ann.token);
  assert.equal((await req(hub, "POST", "/me/email/confirm", { code: ch.json.dev, oldCode: ch.json.devNow }, ann.token)).status, 200);
  await s.settled();
  mails.length = 0;
  assert.equal(await hub.mailErase(ann.id, "asked", { ...facts, asked: asked + 1000, device: "<b>Anything</b>" }), true);
  await s.settled();
  const now = to("ann-new@example.test")[0];
  const old = to("ann@example.test")[0];
  assert.ok(now && old, "the address it has now, and the one it moved off");
  assert.match(String(old.text), /换走了，所以也告诉你/);
  assert.match(String(old.text), /reply to this email right away/);
  assert.doesNotMatch(String(now.text), /换走/);
  assert.doesNotMatch(String(now.text), /Anything|<b>/, "a device name that isn't MoneyLens's own is left out");
  assert.match(String(now.text), /有人在 12月1日 2[01]:40 要求清空/);
  ok("mailErase: an address the account moved off in the last 30 days hears too; a strange device name is left out");

  assert.equal(await hub.mailErase("uzzzzzzzzzzzz", "asked", facts), false, "no such account: false");
  await assert.rejects(hub.mailErase("not an id", "asked", facts), /mailErase/);
  await assert.rejects(hub.mailErase(ann.id, "asked", { ...facts, due: "soon" }), /mailErase/);
  // (three sent already today: seven more make ten)
  for (let i = 2; i < 9; i++) assert.equal(await hub.mailErase(ann.id, "asked", { ...facts, asked: asked + i * 1000 }), true);
  await assert.rejects(hub.mailErase(ann.id, "asked", { ...facts, asked: asked + 99_000 }), /10 today/, "an 11th the same day throws (MoneyLens tries again later)");
  ok("mailErase: no such account is false; a wrong call throws, and so does an account's 11th in a day");

  await req(hub, "DELETE", "/me", {}, ann.token);
  assert.deepEqual(Number((s.db.prepare("SELECT COUNT(*) AS n FROM erase_mails WHERE user_id = ?").get(ann.id) as Row).n), 0);
  assert.equal(await hub.mailErase(ann.id, "erased", facts), false, "deleted: false");
  ok("mailErase: a deleted account's rows go, and it's no such account after");
  await s.settled();
  globalThis.fetch = realFetch;
}

// ---- the back office: what waits on accounts, recent email changes, putting an address back ----
{
  const mails: Row[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
    mails.push(JSON.parse(String(init?.body ?? "{}")));
    return new Response(JSON.stringify({ id: "fake" }), { status: 200 });
  }) as typeof fetch;
  const changed: string[] = [];
  const { hub, s } = await hubOn({ DEV_MAIL_URL: "http://mail.test/emails", MONEY: { accountGone: async () => {}, accountChanged: async (id: string) => void changed.push(id), accountHeld: async () => {} } });
  const boss = await join(hub, "boss@example.test", "boss-phone-0001");
  const ann = await join(hub, "ann@example.test");
  await hub.redeemHandoff(String((await codeFor(hub, ann.token)).json.code), "moneylens");
  const ben = await join(hub, "ben@example.test", "ben-phone-0001");
  const admin = (path: string, body: unknown, token = boss.token, device = "boss-phone-0001") => req(hub, "POST", path, body, token, device);
  const overview = async () => (await req(hub, "GET", "/admin/overview", undefined, boss.token, "boss-phone-0001")).json as { waiting: Record<string, Row[]>; mails: Row[]; todo: Row };
  const ids = (rows: Row[]) => rows.map((r) => (r.p as Row).id);

  assert.deepEqual((await overview()).todo, { scenes: 0, cards: 0, unlocked: true, pay: "none", oops: 0, copies: 0 }, "nothing sent in, no lock on the back office, nobody can pay");
  for (const device of ["ann-phone-0001", "ben-phone-0001"]) assert.equal((await req(hub, "POST", "/sf/report", { card: CARDS[0].id, reason: "wrong" }, undefined, device)).status, 200);
  assert.equal((await overview()).todo.cards, 1, "one card flagged on two phones is one thing to look at");
  ok("back office: what waits for the owner is counted on top");

  await req(hub, "DELETE", "/me", {}, ann.token);
  assert.deepEqual(ids((await overview()).waiting.deleting), [ann.id], "a waiting deletion shows, with who");
  assert.equal((await admin("/admin/delete/cancel", { uid: ann.id }, ben.token, "ben-phone-0001")).status, 403, "only the owner of the site");
  assert.equal((await admin("/admin/delete/cancel", { uid: ann.id })).status, 200);
  assert.equal(((await req(hub, "GET", "/me", undefined, ann.token)).json.user as Row).deletePending, null);
  assert.deepEqual((await overview()).waiting.deleting, []);
  ok("back office: a waiting deletion shows and can be cancelled from there (only by the site's owner)");

  // taken over: someone holding Ann's session and a mailbox of their own moves her to it
  const ch = await req(hub, "POST", "/me/email", { email: "thief@example.test", lang: "zh" }, ann.token);
  assert.equal((await req(hub, "POST", "/me/email/confirm", { code: ch.json.dev, oldCode: ch.json.devNow }, ann.token)).status, 200);
  await s.settled();
  const moved = (await overview()).waiting.moved;
  assert.deepEqual(
    moved.map((r) => [(r.p as Row).id, r.from, r.to, r.admin]),
    [[ann.id, "ann@example.test", "thief@example.test", false]],
  );
  assert.equal((await admin("/admin/email/revert", { uid: ann.id, to: "nobody@example.test" })).status, 400, "only to an address the account had");
  assert.equal((await admin("/admin/email/revert", { uid: ann.id, to: "ann@example.test" }, ben.token, "ben-phone-0001")).status, 403, "only by the site's owner");
  assert.equal((await admin("/admin/email/revert", { uid: boss.id, to: "x@example.test" })).status, 400, "not the owner's own");
  mails.length = 0;
  changed.length = 0;
  assert.equal((await admin("/admin/email/revert", { uid: ann.id, to: "ann@example.test" })).status, 200);
  await s.settled();
  assert.equal(String((s.db.prepare("SELECT email FROM users WHERE id = ?").get(ann.id) as Row).email), "ann@example.test", "back on her address");
  assert.equal((await req(hub, "GET", "/me", undefined, ann.token)).status, 401, "every phone signed out (the taker's too)");
  const to = (a: string) => mails.find((x) => JSON.stringify(x.to) === JSON.stringify([a]));
  assert.match(String(to("ann@example.test")?.text), /改回了这个邮箱/);
  assert.match(String(to("thief@example.test")?.text), /登不进那个账号了/);
  assert.deepEqual(changed, [ann.id], "MoneyLens told the email changed");
  const after = (await overview()).waiting.moved;
  assert.deepEqual([after[0].from, after[0].to, after[0].admin], ["thief@example.test", "ann@example.test", true], "the put-back shows as made from here");
  assert.deepEqual((await admin("/admin/email/revert", { uid: ann.id, to: "thief@example.test" })).json, { error: "not-before" }, "a second tap doesn't send it back to the taker");
  const code = (await req(hub, "POST", "/auth/code", { email: "ann@example.test", lang: "zh" }, "", "ann-new-phone-0001")).json.dev;
  assert.ok((await req(hub, "POST", "/auth/verify", { email: "ann@example.test", code }, "", "ann-new-phone-0001")).json.token, "Ann signs in with her address again");
  ok("back office: an email change shows, and can be put back: every phone out, both addresses and MoneyLens told");

  // the address taken by another account meanwhile: not put back
  const c2 = await req(hub, "POST", "/me/email", { email: "ben-new@example.test", lang: "zh" }, ben.token, "ben-phone-0001");
  assert.equal((await req(hub, "POST", "/me/email/confirm", { code: c2.json.dev, oldCode: c2.json.devNow }, ben.token, "ben-phone-0001")).status, 200);
  const eve = await join(hub, "ben@example.test", "eve-phone-0001");
  assert.ok(eve.id);
  assert.deepEqual((await admin("/admin/email/revert", { uid: ben.id, to: "ben@example.test" })).json, { error: "taken" });
  ok("back office: an address another account has now isn't given back");

  // an address shut out here since: not given back either
  const fay = await join(hub, "fay@example.test", "fay-phone-0001");
  const c4 = await req(hub, "POST", "/me/email", { email: "fay-new@example.test", lang: "zh" }, fay.token, "fay-phone-0001");
  assert.equal((await req(hub, "POST", "/me/email/confirm", { code: c4.json.dev, oldCode: c4.json.devNow }, fay.token, "fay-phone-0001")).status, 200);
  s.db.prepare("INSERT INTO bans (k, note, at) VALUES ('e:fay@example.test', 'test', ?)").run(Date.now());
  assert.deepEqual((await admin("/admin/email/revert", { uid: fay.id, to: "fay@example.test" })).json, { error: "unusable" });
  ok("back office: nor to an address shut out here since");

  const c3 = await req(hub, "POST", "/me/email", { email: "eve-new@example.test", lang: "zh" }, eve.token, "eve-phone-0001");
  assert.equal((await req(hub, "POST", "/me/email/confirm", { code: c3.json.dev, lost: true }, eve.token, "eve-phone-0001")).status, 200);
  assert.deepEqual(
    (await overview()).waiting.moving.map((r) => [(r.p as Row).id, r.to]),
    [[eve.id, "eve-new@example.test"]],
    "a change waiting its three days shows, with where to",
  );
  assert.equal((await admin("/admin/email/cancel", { uid: eve.id })).status, 200);
  assert.deepEqual((await overview()).waiting.moving, []);
  assert.equal(((await req(hub, "GET", "/me", undefined, eve.token, "eve-phone-0001")).json.user as Row).emailPending, null);
  ok("back office: a waiting email change shows and can be cancelled from there");

  s.db.prepare("INSERT INTO mails (k, day, n) VALUES ('tuan', ?, 3)").run(new Date().toISOString().slice(0, 10));
  assert.deepEqual((await overview()).mails, [{ app: "tuan", n: 3, own: 60 }]);
  ok("back office: today's mail for the tools, by tool, and how many are each one's own");
  await s.settled();
  globalThis.fetch = realFetch;
}

// ---- an email change drops waiting handoff codes, even with no other phone signed in ----
{
  const { hub } = await hubOn();
  const gus = await join(hub, "gus@example.test", "gus-phone-0001");
  const waiting = String((await codeFor(hub, gus.token, "gus-phone-0001")).json.code);
  const r = await req(hub, "POST", "/me/email", { email: "gus-new@example.test", lang: "zh" }, gus.token, "gus-phone-0001");
  assert.equal((await req(hub, "POST", "/me/email/confirm", { code: r.json.dev, oldCode: r.json.devNow }, gus.token, "gus-phone-0001")).status, 200);
  assert.equal(await hub.redeemHandoff(waiting, "moneylens"), null);
  ok("换邮箱: a handoff code asked for just before the change can't be traded after it (one phone, nothing else to sign out)");
}

// ---- signed out while a handoff code is being made: none is given ----
{
  const { hub, s } = await hubOn();
  const hal = await join(hub, "hal@example.test", "hal-phone-0001");
  const digest = crypto.subtle.digest;
  let n = 0;
  // (the first is his session looked up; it ends right after)
  crypto.subtle.digest = (...a) => {
    if (++n > 1) s.db.exec("DELETE FROM sessions");
    return digest.apply(crypto.subtle, a);
  };
  const r = await codeFor(hub, hal.token, "hal-phone-0001");
  crypto.subtle.digest = digest;
  assert.deepEqual([r.status, r.json], [401, { error: "signin" }]);
  assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM handoffs").get() as Row).n, 0);
  ok("signed out while a handoff code is being made: no code");
}

// ---- the Mail door: 两清's reminders go to anyone, from whoever asked (worker/notice.ts, TO_ANYONE) ----
{
  const { hub, s } = await hubOn({ DEV_MAIL_URL: "https://mail.example.test/send" });
  const steve = await join(hub, "steve@example.test", "steve-phone-0001");
  const was = globalThis.fetch;
  const mails: Row[] = [];
  globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== "https://mail.example.test/send") return was(url, init);
    mails.push(JSON.parse(String(init?.body)) as Row);
    return new Response("{}");
  }) as typeof fetch;
  try {
    const reminder = { app: "split", to: "Nora@Nowhere.example", by: steve.id, subject: "生日的账", text: "Hi Nora，生日的账还有 $36.50 没转给我。", link: "https://changle.ca/split/abc#v=xyz", lang: "zh" };
    assert.deepEqual(await hub.notice(reminder), { status: "sent" });
    assert.equal(mails.length, 1);
    assert.deepEqual(mails[0].to, ["nora@nowhere.example"]);
    assert.equal(mails[0].reply_to, "steve@example.test");
    assert.ok(String(mails[0].text).includes("代「两清」发出"));
    ok("两清's reminder: to an address with no account here, the reply going to the account that asked");
    assert.deepEqual(await hub.notice({ ...reminder, by: "unobody000000" }), { status: "failed", why: "by" });
    assert.deepEqual(await hub.notice({ ...reminder, by: undefined }), { status: "failed", why: "by" });
    s.db.prepare("UPDATE users SET banned = 1 WHERE id = ?").run(steve.id);
    assert.deepEqual(await hub.notice(reminder), { status: "failed", why: "by" });
    s.db.prepare("UPDATE users SET banned = 0 WHERE id = ?").run(steve.id);
    s.db.prepare("INSERT INTO bans (k, at) VALUES (?, ?)").run("e:nora@nowhere.example", Date.now());
    assert.deepEqual(await hub.notice(reminder), { status: "failed", why: "to" });
    s.db.prepare("DELETE FROM bans").run();
    assert.equal(mails.length, 1);
    ok("两清's reminder: not asked by an account, or by one shut out, or to an address shut out here: nothing goes");
    assert.deepEqual(await hub.notice({ ...reminder, app: "tuan", by: undefined }), { status: "failed", why: "to" });
    ok("跟一单's notices still go only to accounts here");
    // to whoever asked, at the address they sign in with
    const told = { ...reminder, to: "self", subject: "生日：明天自动提醒还没转的人", link: "https://changle.ca/split/abc#settle" };
    assert.deepEqual(await hub.notice(told), { status: "sent" });
    assert.deepEqual([mails.length, mails[1].to, mails[1].reply_to], [2, ["steve@example.test"], undefined]);
    assert.deepEqual(await hub.notice({ ...told, by: "unobody000000" }), { status: "failed", why: "by" });
    s.db.prepare("INSERT INTO bans (k, at) VALUES (?, ?)").run("e:steve@example.test", Date.now());
    assert.deepEqual(await hub.notice(told), { status: "failed", why: "to" });
    s.db.prepare("DELETE FROM bans").run();
    assert.deepEqual(await hub.notice({ ...told, app: "tuan" }), { status: "failed", why: "to" });
    assert.equal(mails.length, 2);
    ok("两清 tells the account itself: at its own address, with nobody to reply to, and nobody else's");
    assert.equal(mails.filter((m) => m.reply_to === undefined).length, 1);
  } finally {
    globalThis.fetch = was;
  }
}

// ---- the Mail door's day: each app's own, what 两清 borrows of 跟一单's, and every mail of the site's counted (worker/notice.ts, nextTurn) ----
{
  const { hub, s } = await hubOn({ DEV_MAIL_URL: "https://mail.example.test/send" });
  const steve = await join(hub, "steve@example.test", "steve-phone-0001");
  const boss = await join(hub, "boss@example.test", "boss-phone-0001");
  const [was, clock] = [globalThis.fetch, Date.now];
  let mails = 0;
  let says: () => Response = () => new Response("{}");
  globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== "https://mail.example.test/send") return was(url, init);
    const said = says();
    if (said.ok) mails++;
    return said;
  }) as typeof fetch;
  // (tomorrow, so that nothing of today's is in it; five in the afternoon in B.C. is when its mails begin)
  const begins = (Math.floor(clock() / 86_400_000) + 1) * 86_400_000;
  const at = (h: number, day = 0) => (Date.now = () => begins + (day * 24 + h) * 3600_000);
  const reminder = { app: "split", to: "nora@nowhere.example", by: steve.id, subject: "生日的账", text: "Hi Nora，生日的账还有 $36.50 没转给我。", lang: "zh" };
  const order = { app: "tuan", to: "steve@example.test", subject: "新订单", text: "小明下了一单", lang: "zh" };
  /** so many of them, one after the other: how many went, and what was said to the first that didn't */
  const send = async (notice: unknown, n: number) => {
    for (let i = 0; i < n; i++) {
      const said = await hub.notice(notice);
      if (said.status !== "sent") return [i, said];
    }
    return [n];
  };
  const counted = () => Object.fromEntries((s.db.prepare("SELECT k, n FROM mails").all() as Row[]).map((r) => [r.k, r.n]));
  try {
    at(5);
    assert.deepEqual(await send(order, 8), [8]);
    assert.deepEqual(await send(reminder, 20), [20], "its own twenty");
    const [n, full] = (await send(reminder, 40)) as [number, { status: string; again: number }];
    assert.deepEqual([n, full.status], [20, "full"], "at ten in the evening, twenty more of what 跟一单 has over");
    assert.ok(full.again > Date.now() && full.again < begins + 6 * 3600_000, "and when there are more: within the hour");
    assert.deepEqual(counted(), { all: 48, split: 40, tuan: 8 });
    Date.now = () => full.again;
    assert.deepEqual(await hub.notice(reminder), { status: "sent" });
    at(18);
    assert.deepEqual(await send(reminder, 40), [11, { status: "full", again: begins + 86_400_000 + 60_000 }], "at eleven in the morning, all but the twenty 跟一单 keeps; then tomorrow");
    assert.deepEqual(await send(order, 40), [20, { status: "full", again: begins + 86_400_000 + 60_000 }], "which it has");
    assert.deepEqual(counted(), { all: 80, split: 52, tuan: 28 });
    assert.equal(mails, 80);
    ok("the Mail door: 两清's own twenty a day, then what 跟一单 has over, and never more than the two had");

    const told = (await req(hub, "GET", "/admin/overview", undefined, boss.token, "boss-phone-0001")).json;
    assert.deepEqual([told.mails, told.mailed], [[{ app: "split", n: 52, own: 20 }, { app: "tuan", n: 28, own: 60 }], { sent: 80, most: 100 }]);
    assert.equal(mailToday(told.mails as never, told.mailed as never, true), "今天发了 80 封邮件，一天最多 100 封（下午 5 点重新算）：两清 52（借了 32），跟一单 28。");
    assert.equal(mailToday([{ app: "split", n: 4, own: 20 }], { sent: 9, most: 100 }, true), "今天发了 9 封邮件，一天最多 100 封（下午 5 点重新算）：两清 4，验证码和别的 5。");
    assert.equal(mailToday([{ app: "split", n: 21, own: 20 }], { sent: 23, most: 100 }, false), "23 of the day's 100 emails sent (the count starts over at 5 pm): All Square 21 (1 borrowed), sign-in codes and the rest 2.");
    ok("back office: what went out today, by app, and of how many");

    // the codes are counted with the rest, and one that didn't go isn't
    at(0, 1);
    const none = await hubOn({ DEV_MAIL_URL: "https://mail.example.test/send", DEV_SHOW_CODES: "0" });
    const code = (email: string) => req(none.hub, "POST", "/auth/code", { email, lang: "zh" }, undefined, `phone-${email.slice(0, 6)}-01`);
    assert.equal((await code("ann@example.test")).status, 200);
    says = () => new Response("no", { status: 500 });
    assert.equal((await code("ben@example.test")).status, 503);
    assert.deepEqual((none.s.db.prepare("SELECT k, n FROM mails").all() as Row[]).map((r) => [r.k, r.n]), [["all", 1]]);
    ok("the site's mails: the sign-in codes count too, and one that didn't go out doesn't");

    // the mail service's own count says no more: nothing is asked for again till tomorrow, and nobody borrows
    says = () => new Response(JSON.stringify({ statusCode: 429, name: "daily_quota_exceeded", message: "You have exceeded your daily email sending quota." }), { status: 429 });
    assert.deepEqual(await hub.notice(reminder), { status: "full", again: begins + 2 * 86_400_000 + 60_000 });
    assert.deepEqual(counted(), { all: 100, split: 0, tuan: 28 });
    says = () => new Response("{}");
    at(20, 1);
    assert.deepEqual(await send(reminder, 40), [20, { status: "full", again: begins + 2 * 86_400_000 + 60_000 }], "its own may go again once the service takes them; borrowed, none");
    // and any other no isn't that
    at(0, 2);
    says = () => new Response(JSON.stringify({ statusCode: 429, name: "rate_limit_exceeded" }), { status: 429 });
    assert.deepEqual(await hub.notice(reminder), { status: "failed", why: "mail" });
    assert.deepEqual(counted(), { all: 0, split: 0, tuan: 28 });
    ok("the mail service has no more for the day: full till tomorrow, not one that failed");
  } finally {
    globalThis.fetch = was;
    Date.now = clock;
  }
}

// ---- signing in, guarded (worker/signGates.ts) ----
{
  const { hub, s } = await hubOn();
  const knock = (path: string, body: unknown, phone: string, ip: string, place = "") => hub.call({ method: "POST", path, token: "", device: "test-phone-0009", ip, body, phone, place } as Call) as Promise<{ status: number; json: Row }>;
  const code = async (email: string, phone: string, ip: string) => {
    s.db.prepare("UPDATE asks SET sent_at = 0").run(); // (45 seconds pass)
    return knock("/auth/code", { email, lang: "zh" }, phone, ip);
  };
  const hers = "ann-own-phone-cookie-000001";
  const stranger = "a-strangers-cookie-0000001";
  const v = await knock("/auth/verify", { email: "ann@example.test", code: (await code("ann@example.test", hers, "198.51.100.1")).json.dev }, hers, "198.51.100.1");
  assert.equal((await knock("/auth/signup", { ticket: v.json.ticket, name: "Ann", phone: "+1 604 555 0199", city: "Vancouver", gender: "private", bio: "", adult: true }, hers, "198.51.100.1")).status, 200);
  // a stranger, from a new address every time, guesses all day
  let wrong = 0;
  for (let i = 0; i < 6 && wrong < 20; i++) {
    assert.equal((await code("ann@example.test", stranger, `198.51.101.${i}`)).status, 200);
    for (let k = 0; k < 5; k++, wrong++) assert.equal((await knock("/auth/verify", { email: "ann@example.test", code: "000000" }, stranger, `198.51.102.${wrong}`)).json.error, "wrong");
  }
  assert.equal(wrong, 20);
  assert.equal((await code("ann@example.test", stranger, "198.51.103.1")).status, 429);
  const own = await code("ann@example.test", hers, "198.51.100.1");
  assert.equal(own.status, 200);
  assert.equal((await knock("/auth/verify", { email: "ann@example.test", code: own.json.dev }, stranger, "198.51.103.2")).status, 429);
  assert.equal((await knock("/auth/verify", { email: "ann@example.test", code: own.json.dev }, hers, "198.51.100.1")).status, 200);
  ok("twenty wrong codes in a day, from anywhere: strangers are shut out till tomorrow, her own phone gets in");

  // the hub asleep and awake again: what it counted still counts
  s.db.prepare("DELETE FROM gates").run();
  for (let i = 0; i < 6; i++) assert.equal((await code("ben@example.test", stranger, `198.51.104.${i}`)).status, 200);
  const again = await hubOn({}, s);
  s.db.prepare("UPDATE asks SET sent_at = 0").run();
  assert.equal(((await again.hub.call({ method: "POST", path: "/auth/code", token: "", device: "x", ip: "198.51.105.1", body: { email: "ben@example.test" }, phone: stranger } as Call)) as { status: number }).status, 429);
  ok("six codes an hour to one address, asleep or not");

  // each asking its own: a stranger's codes and wrong tries aren't hers
  s.db.prepare("DELETE FROM gates").run();
  s.db.prepare("DELETE FROM asks").run();
  const v2 = (email: string, phone: string, ip: string) => knock("/auth/code", { email, lang: "zh", v: 2 }, phone, ip);
  const mine = await v2("ann@example.test", hers, "198.51.100.1");
  for (let i = 0; i < 6; i++) {
    s.db.prepare("UPDATE asks SET sent_at = 0 WHERE known = 0").run();
    assert.equal((await v2("ann@example.test", stranger, `198.51.106.${i}`)).status, 200);
  }
  s.db.prepare("UPDATE asks SET sent_at = 0 WHERE known = 0").run();
  assert.equal((await v2("ann@example.test", stranger, "198.51.106.9")).json.error, "slow-down");
  for (let i = 0; i < 5; i++) assert.equal((await knock("/auth/verify", { email: "ann@example.test", code: "000000" }, stranger, "198.51.106.9")).json.error, "no-code", "not told which asking: nothing to try it against");
  assert.equal((await knock("/auth/verify", { email: "ann@example.test", code: mine.json.dev, ask: mine.json.ask }, hers, "198.51.100.1")).status, 200);
  ok("a stranger asking for codes to her address all day uses up their own: hers still opens");
  const both = await Promise.all([v2("ann@example.test", hers, "198.51.100.1"), v2("ann@example.test", hers, "198.51.100.1")]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 429]);
  ok("two asked for at the same moment: one is sent");

  s.db.prepare("DELETE FROM gates").run();
  for (let i = 0; i < 60; i++) assert.equal((await code(`new${i}@example.test`, stranger, `198.51.${107 + Math.floor(i / 10)}.${i}`)).json.busy, undefined);
  const late = await code("one-more@example.test", stranger, "198.51.120.1");
  const annToo = await code("ann@example.test", stranger, "198.51.120.2");
  assert.deepEqual([late.status, late.json.sent, late.json.busy, typeof late.json.ask], [200, true, true, "string"]);
  assert.deepEqual([annToo.status, annToo.json.sent, annToo.json.busy], [200, true, true]);
  assert.equal(late.json.dev, undefined, "nothing sent");
  assert.ok(annToo.json.dev, "sent");
  assert.equal((await code("ann@example.test", hers, "198.51.100.1")).json.busy, undefined);
  assert.equal((await knock("/auth/verify", { email: "one-more@example.test", code: "000000", ask: late.json.ask }, stranger, "198.51.120.1")).json.error, "wrong");
  assert.equal((await knock("/auth/verify", { email: "ann@example.test", code: "000000", ask: annToo.json.ask }, stranger, "198.51.120.2")).json.error, "wrong");
  ok("the day's codes for newcomers used up: whoever has an account is still sent one, and everyone asking is told the same");

  // one network, all by itself: three quarters of the day's at most, and the rest of them are everybody else's
  s.db.prepare("DELETE FROM gates").run();
  for (let i = 0; i < 45; i++) {
    assert.equal((await code(`crowd${i}@example.test`, stranger, "198.51.130.1")).json.busy, undefined, `the ${i + 1}th from one Wi-Fi`);
  }
  const past = [await code("crowd-past@example.test", stranger, "198.51.130.1"), await code("ann@example.test", stranger, "198.51.130.1")];
  assert.deepEqual(past.map((r) => [r.status, r.json.sent, r.json.busy]), [[200, true, true], [200, true, true]], "told the same, with an account or without");
  assert.deepEqual([past[0].json.dev, typeof past[1].json.dev], [undefined, "string"], "and only whoever has one is sent it");
  assert.equal((await code("ann@example.test", hers, "198.51.130.1")).json.busy, undefined, "her own phone, on that same Wi-Fi");
  for (let i = 0; i < 15; i++) assert.equal((await code(`elsewhere${i}@example.test`, stranger, `198.51.131.${i}`)).json.busy, undefined);
  assert.equal((await code("elsewhere-late@example.test", stranger, "198.51.131.99")).json.busy, true, "all sixty are gone");
  ok("one network can't use up the day's codes for newcomers: a quarter of them are everybody else's");

  s.db.prepare("DELETE FROM gates WHERE k LIKE 'code%'").run();
  let went = 0;
  for (let i = 0; i < 40; i++) {
    s.db.prepare("DELETE FROM gates WHERE k LIKE 'code%'").run();
    if ((await code("ann@example.test", stranger, `198.51.121.${i}`)).json.dev) went++;
  }
  assert.equal(went, 85 - 61);
  assert.ok((await code("ann@example.test", hers, "198.51.100.1")).json.dev);
  ok("the last fifteen mails of the day are for people on their own phones");
}
{
  const { hub, s } = await hubOn({ ADMIN_EMAILS: "boss@example.test,boss-too@example.test" });
  const boss = await join(hub, "boss@example.test", "boss-phone-0001");
  assert.ok(boss.id);
  s.db.prepare("DELETE FROM mail_out").run();
  const from = async (phone: string, place: string) => {
    s.db.prepare("UPDATE asks SET sent_at = 0").run();
    const c = (await hub.call({ method: "POST", path: "/auth/code", token: "", device: "d", ip: "198.51.100.7", body: { email: "boss@example.test" }, phone } as Call)) as { json: Row };
    await hub.call({ method: "POST", path: "/auth/verify", token: "", device: "d", ip: "198.51.100.7", body: { email: "boss@example.test", code: c.json.dev }, phone, place } as Call);
    return (s.db.prepare("SELECT to_addr, text FROM mail_out ORDER BY id").all() as Row[]).map((r) => [String(r.to_addr), String(r.text)]);
  };
  const told = await from("a-new-phones-cookie-00001", "Lagos, NG · Windows Chrome");
  assert.deepEqual(told.map(([to]) => to).sort(), ["boss-too@example.test", "boss@example.test"]);
  assert.ok(told[0][1].includes("Lagos, NG · Windows Chrome"));
  assert.equal((await from("a-new-phones-cookie-00001", "Lagos, NG · Windows Chrome")).length, 2);
  ok("the owner's account on a phone it has never been on: he hears at every address of his, once");
}

// ---- 记价本: the price book on the account (src/shared/priceBook.ts) ----
{
  const { hub, s } = await hubOn();
  const ann = await join(hub, "ann@example.test");
  const ben = await join(hub, "ben@example.test", "ben-phone-0001");
  const now = Date.now();
  const thing = (id: string, name: string, price: string, ago: number, more: Row = {}) => ({ id, name, made: now - 9e8, t: now - ago, seen: [{ at: now - ago, price, qty: "12", unit: "each", cur: "CAD" }], ...more });
  const put = (book: unknown, token = ann.token) => req(hub, "PUT", "/me/prices", { book }, token);
  const get = async (token = ann.token) => (await req(hub, "GET", "/me/prices", {}, token)).json.book as ReturnType<typeof thing>[];
  assert.deepEqual([(await req(hub, "GET", "/me/prices")).status, (await put([], "")).status], [401, 401]);
  assert.deepEqual(await get(), []);
  assert.deepEqual((await put([thing("eggs", "鸡蛋", "4.99", 5000)])).json.book, await get());
  // another phone, which hasn't heard of the eggs, sends its milk; and later the eggs, taken out there
  assert.deepEqual(((await put([thing("milk", "牛奶", "6.29", 4000)])).json.book as Row[]).map((i) => i.name), ["鸡蛋", "牛奶"]);
  await put([{ id: "eggs", name: "", made: now - 9e8, t: now, seen: [], gone: true }]);
  assert.deepEqual((await get()).map((i) => [i.id, (i as Row).gone ?? false]), [["eggs", true], ["milk", false]]);
  ok("记价本: each phone sends its own, and the account has them all together; what one takes out is gone for all");
  assert.deepEqual([(await put("x")).status, (await put(undefined)).status, (await put([{ ...thing("eggs", "x", "1", 0), junk: "y".repeat(100_000) }])).status], [400, 400, 400]);
  await put([thing("oil0", "<script>", "4.99", 1, { admin: true }), { id: "../../x", name: "x" }, null, thing("free", "x", "free", 1)]);
  assert.deepEqual((await get()).map((i) => i.name), ["", "牛奶", "<script>"]);
  assert.deepEqual(Object.keys((await get())[2]), ["id", "name", "made", "t", "seen"]);
  ok("记价本: too much is turned away, and only what the book's own rules can read is kept");
  assert.deepEqual(await get(ben.token), []);
  assert.equal((await req(hub, "DELETE", "/me", {}, ann.token)).status, 200);
  assert.equal(Number((s.db.prepare("SELECT COUNT(*) AS n FROM price_books").get() as Row).n), 0);
  ok("记价本: nobody else sees it, and it goes with the account");
}

// ---- 公仔 (toys.ts) ----
{
  const { hub, s } = await hubOn();
  const ann = await join(hub, "ann@example.test", "toy-phone-0001");
  const bob = await join(hub, "bob@example.test", "toy-phone-0002");
  const jpeg = (k: number, size: number) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, k]), Buffer.alloc(size, k)]).toString("base64");
  const webp = Buffer.concat([Buffer.from("RIFF\0\0\0\0WEBP", "latin1"), Buffer.alloc(3000, 7)]).toString("base64");
  const toy = { v: 2, hair: "afro", wear: "hero", top: "crown", move: "flip", skin: 4 };
  const send = (body: Row, who = ann) => req(hub, "PUT", "/me/toy", body, who.token);
  const pic = async (path: string) => (await hub.call({ method: "GET", path, token: "", device: "", ip: "203.0.113.9" } as Call)) as { status: number; bytes?: ArrayBuffer; type?: string };
  const first = async (path: string) => new Uint8Array((await pic(path)).bytes!)[3];

  assert.equal((await send({ toy, full: jpeg(1, 4000), round: jpeg(2, 900), mime: "image/jpeg" }, { token: "nobody", id: "" })).status, 401);
  assert.equal((await send({ full: jpeg(1, 4000), round: jpeg(2, 900), mime: "image/jpeg" })).status, 400);
  assert.equal((await send({ toy, full: "aGVsbG8=", round: jpeg(2, 900), mime: "image/jpeg" })).status, 400);
  assert.equal((await send({ toy, full: jpeg(1, 4000), round: jpeg(2, 900), mime: "text/html" })).status, 400);
  assert.equal((await send({ toy, full: Buffer.alloc(4000, 65).toString("base64"), round: jpeg(2, 900), mime: "image/jpeg" })).status, 400);
  let me = (await req(hub, "GET", "/me", undefined, ann.token)).json.user as Row;
  assert.ok(me.face === "none" && !me.toy);
  ok("a toy needs a session, clothes and real pictures");

  let r = await send({ toy: { ...toy, hat: "x".repeat(50), color: 999 }, full: jpeg(1, 4000), round: jpeg(2, 900), mime: "image/jpeg", cut: webp, cutMime: "image/webp" });
  me = r.json.user as Row;
  assert.equal(r.status, 200);
  assert.ok(me.face === "toy" && me.figure === true && me.av === 1);
  assert.ok((me.toy as Row).hair === "afro" && (me.toy as Row).color === 0 && !("hat" in (me.toy as Row)));
  assert.equal(await first(`/avatar/${ann.id}`), 2);
  assert.equal(await first(`/figure/${ann.id}`), 1);
  assert.equal((await pic(`/figure/${ann.id}/cut`)).type, "image/webp");
  assert.equal((await hub.whoami(ann.token))?.fg, 1_000_001);
  const seen = (await req(hub, "GET", `/users/${ann.id}`, undefined, bob.token)).json.user as Row;
  assert.ok((seen.toy as Row).wear === "hero" && seen.figure === true && !("email" in seen));
  ok("saved, it is the face everywhere: the round picture, the page, the games' stages");

  // a photo instead: the toy is kept, and comes back with one tap
  await hub.call({ method: "PUT", path: "/me/avatar", token: ann.token, device: "toy-phone-0001", ip: "203.0.113.9", bytes: new Uint8Array(Buffer.from(jpeg(5, 900), "base64")).buffer, type: "image/jpeg" } as Call);
  me = (await req(hub, "GET", "/me", undefined, ann.token)).json.user as Row;
  assert.ok(me.face === "photo" && (me.toy as Row).hair === "afro" && me.figure === false);
  assert.equal(await first(`/avatar/${ann.id}`), 5);
  assert.equal((await pic(`/figure/${ann.id}`)).status, 404);
  assert.equal((await hub.whoami(ann.token))?.fg, 0);
  assert.ok(!("toy" in ((await req(hub, "GET", `/users/${ann.id}`, undefined, bob.token)).json.user as Row)));
  r = await req(hub, "POST", "/me/toy/use", {}, ann.token);
  assert.ok((r.json.user as Row).face === "toy" && Number((r.json.user as Row).av) === 3);
  assert.equal(await first(`/avatar/${ann.id}`), 2);
  assert.equal((await req(hub, "POST", "/me/toy/use", {}, bob.token)).status, 404);
  r = await req(hub, "DELETE", "/me/avatar", undefined, ann.token);
  assert.ok((r.json.user as Row).face === "none" && (r.json.user as Row).av === 0 && !!(r.json.user as Row).toy);
  assert.equal((await pic(`/avatar/${ann.id}`)).status, 404);
  // (a number once used never comes back with another picture: phones keep each for good)
  assert.equal(Number(((await req(hub, "POST", "/me/toy/use", {}, ann.token)).json.user as Row).av), 4);
  const faces = (await req(hub, "GET", "/me/faces", undefined, ann.token)).json;
  assert.ok(String(faces.toy).startsWith("data:image/jpeg;base64,/9j/") && faces.anime === null);
  assert.equal((await req(hub, "GET", "/me/faces")).status, 401);
  ok("another face hides it and keeps it; one tap puts it back");

  // itself at a table (shared/seat.ts): sent along when it's dressed, or on its own for one from before
  const seat = (body: Row, who = ann) => req(hub, "PUT", "/me/toy/seat", body, who.token);
  /** a JPEG as a canvas writes it, up to where it says how large it is: `rows` of moods, four of 256 in a row, and their shapes under them */
  const moods = (k: number, rows: number) => {
    const head = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, ...Buffer.from("JFIF\0"), 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xc0, 0, 17, 8, 0, 0, 4, 0, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
    head.writeUInt16BE(rows * 256 * 2, 25);
    return Buffer.concat([head, Buffer.alloc(4000, k)]).toString("base64");
  };
  const last = async () => new Uint8Array((await pic(`/figure/${ann.id}/seat`)).bytes!).at(-1);
  assert.equal((await pic(`/figure/${ann.id}/seat`)).status, 404);
  assert.ok(((await req(hub, "GET", "/me", undefined, ann.token)).json.user as Row).seated === false);
  for (const bad of [{}, { seat: webp }, { seat: jpeg(8, 400) }, { seat: jpeg(8, 400_000) }]) assert.equal((await seat(bad)).status, 400);
  assert.equal((await seat({ seat: moods(8, 4) }, bob)).status, 404);
  // (one with fewer moods than there are now is shown, and her phone is told to draw it again)
  me = (await seat({ seat: moods(7, 3) })).json.user as Row;
  assert.ok(me.seated === false && Number(me.fg) > 2_000_000 && (await hub.whoami(ann.token))?.fg === me.fg && (await last()) === 7);
  me = (await seat({ seat: moods(8, 4) })).json.user as Row;
  assert.ok(me.seated === true && Number(me.fg) > 2_000_000 && (await hub.whoami(ann.token))?.fg === me.fg);
  assert.equal(await last(), 8);
  assert.equal((await pic(`/figure/${ann.id}/seat`)).type, "image/jpeg");
  const redressed = (await send({ toy, full: jpeg(1, 4000), round: jpeg(2, 900), mime: "image/jpeg", cut: webp, cutMime: "image/webp", seat: moods(9, 4) })).json.user as Row;
  assert.ok(Number(redressed.fg) === Number(me.fg) + 1 && redressed.seated === true && (await last()) === 9);
  await req(hub, "DELETE", "/me/avatar", undefined, ann.token);
  assert.ok((await pic(`/figure/${ann.id}/seat`)).status === 404 && (await hub.whoami(ann.token))?.fg === 0);
  ok("it at a table, in every mood: kept with it, and gone with it when another face shows");

  assert.equal((await req(hub, "DELETE", "/me", undefined, ann.token)).status, 200);
  assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM toys").get() as Row).n, 0);
  ok("deleting the account deletes its toy");
}

// ---- a friend called over to a table (src/shared/calls.ts) ----
{
  const { hub } = await hubOn();
  const ann = await join(hub, "ann@example.test", "call-phone-0001");
  const ben = await join(hub, "ben@example.test", "call-phone-0002");
  const rang: { to: string; e: Row }[] = [];
  (hub as unknown as { push: (to: string, e: Row) => void }).push = (to, e) => void rang.push({ to, e });
  const say = (body: string) => req(hub, "POST", `/chat/${ben.id}`, { body }, ann.token, "call-phone-0001");
  assert.equal((await say(callTo("KTV7"))).status, 403, "only between friends");
  await req(hub, "POST", `/friends/${ben.id}`, {}, ann.token, "call-phone-0001");
  await req(hub, "POST", `/friends/${ann.id}`, {}, ben.token, "call-phone-0002");
  const heard = async (body: string) => {
    rang.length = 0;
    assert.equal((await say(body)).status, 200);
    return rang.find((r) => r.to === ben.id && r.e.t === "msg")!.e;
  };
  assert.ok(!("who" in (await heard("今晚来吗"))), "words are just a message");
  const e = await heard(callTo("KTV7"));
  assert.equal((e.who as Row).name, "ann");
  assert.ok(!JSON.stringify(e).includes("@"), "who it is, not their address");
  assert.ok(rang.every((r) => r.to === ben.id || !r.e.who), "it doesn't ring on the caller's own phones");
  await heard(callTo("KTV7"));
  await heard(callTo("AB22"));
  assert.equal((await say(callTo("KTV7"))).status, 429, "three calls in ten minutes to one friend");
  assert.equal((await say("快来")).status, 200, "words still go through");
  ok("a friend called over to a table: it says who's calling, only to them, and not without end");
}

// ---- friends come from the table and from a link ----
{
  const { hub, s } = await hubOn();
  const cat = await join(hub, "cat@example.test", "easy-phone-0001");
  const dog = await join(hub, "dog@example.test", "easy-phone-0005");
  const eel = await join(hub, "eel@example.test", "easy-phone-0006");
  const fox = await join(hub, "fox@example.test", "easy-phone-0007");
  const played = (room: string, ended: number, who: { id: string }[]) => hub.recordGame({ game: "punchline", room, started: ended - 600_000, ended, players: who.map((w, i) => ({ pid: `p${i}`, uid: w.id, name: `n${i}`, drinks: i })) });
  const now = Date.now();
  played("AB12", now - 5000, [cat, dog, eel]);
  played("AB12", now - 1000, [cat, dog]);
  played("ZZ99", now - 1000, [fox]);
  played("CD34", now - 90 * 86400_000, [cat, fox]);
  const met = async () => ((await req(hub, "GET", "/friends/met", undefined, cat.token)).json.people as Row[]).map((p) => `${p.name}:${p.n}`);
  assert.deepEqual(await met(), ["dog:2", "eel:1"]);
  await req(hub, "POST", `/friends/${dog.id}`, {}, cat.token);
  await req(hub, "POST", `/blocks/${eel.id}`, {}, cat.token);
  assert.deepEqual(await met(), []);
  assert.equal((await req(hub, "GET", "/friends/met")).status, 401);
  ok("people from the same table lately, until they're friends, asked, or blocked");

  const mine = (await req(hub, "GET", "/me/history", undefined, cat.token)).json;
  assert.deepEqual(mine.games, { punchline: 3 });
  ok("how often each game was played, for the shelf");

  // (the last one written first; eel is blocked, so eel isn't there)
  const there = (mine.history as Row[]).map((r) => ((mine.with as Record<string, string[]>)[String(r.id)] ?? []).map((id) => (mine.people as Record<string, Row>)[id].name));
  assert.deepEqual(there, [["fox"], ["dog"], ["dog"]]);
  assert.deepEqual(Object.keys((mine.people as Record<string, Row>)[dog.id]).sort(), ["ac", "av", "fg", "id", "name"]);
  assert.ok(!("with" in (await req(hub, "GET", `/users/${dog.id}`, undefined, cat.token)).json));
  ok("who was there, for the evening's group photo, without whoever's blocked");

  const hello = await req(hub, "GET", `/hello/${cat.id}`);
  assert.deepEqual(Object.keys(hello.json.user as Row).sort(), ["ac", "av", "figure", "id", "name"]);
  assert.equal((await req(hub, "GET", "/hello/uaaaaaaaaaaaa")).status, 404);
  ok("a link says who it's from: the name and the face, nothing else");

  const mine2 = await req(hub, "PUT", "/me", { name: "小猫", city: "", gender: "", bio: "", phone: "", ac: 3 }, cat.token);
  assert.ok(mine2.status === 200 && (mine2.json.user as Row).phone === "" && (mine2.json.user as Row).gender === "private" && (mine2.json.user as Row).city === "");
  assert.equal((await req(hub, "PUT", "/me", { name: "小猫", phone: "12" }, cat.token)).json.error, "phone");
  assert.equal((await req(hub, "PUT", "/me", { name: " " }, cat.token)).json.error, "name");
  ok("only a name has to stay on a profile; the rest can be taken back");
  void s;
}

// ---- AI avatars: a member's (Steve, Dec 22, 2026) ----
{
  const { hub, s } = await hubOn();
  const boss = await join(hub, "boss@example.test", "boss-phone-0001");
  const cat = await join(hub, "cat@example.test", "draw-phone-0001");
  const dog = await join(hub, "dog@example.test", "draw-phone-0002");
  const ask = (who: { token: string }) => hub.drawAllowance({ token: who.token, ticket: "" });
  const draw = (who: { token: string }, limited = false) => hub.drawGate({ token: who.token, ticket: "", ip: "", limited });
  const draws = async (who: { token: string }) => ((await req(hub, "GET", "/me", undefined, who.token)).json.user as Row).draws;

  assert.deepEqual(await ask(cat), { left: 0, per: 20, members: true });
  assert.deepEqual(await draw(cat), { error: "members" });
  assert.equal(await draws(cat), false);
  assert.deepEqual(await hub.drawGate({ token: "", ticket: "", ip: "" }), { error: "signin" });
  ok("AI avatars: not without a membership");

  assert.equal((await req(hub, "POST", "/admin/members", { email: "cat@example.test", months: 1 }, boss.token, "boss-phone-0001")).status, 200);
  assert.equal(await draws(cat), true);
  assert.deepEqual(await draw(cat), { key: "e:cat@example.test", left: 19 });
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(3000, 7)]).toString("base64");
  assert.equal((await req(hub, "PUT", "/me/figure", { full: jpeg, round: jpeg, mime: "image/jpeg", choices: {} }, cat.token)).status, 200);
  assert.deepEqual(await ask(cat), { left: 19, per: 20 });
  for (let i = 0; i < 19; i++) await draw(cat);
  assert.deepEqual(await draw(cat), { error: "month" });
  await hub.drawRefund({ key: "e:cat@example.test", ip: "" });
  assert.deepEqual(await ask(cat), { left: 1, per: 20 });
  assert.deepEqual(await draw(cat, true), { error: "locked" });
  ok("AI avatars: a member draws, twenty a month, and choosing one doesn't end it");

  await req(hub, "POST", "/admin/members", { email: "cat@example.test", end: true, uid: cat.id }, boss.token, "boss-phone-0001");
  assert.deepEqual(await draw(cat), { error: "members" });
  assert.equal((await req(hub, "DELETE", "/me/avatar", undefined, cat.token)).status, 200);
  assert.equal(((await req(hub, "POST", "/me/figure/use", {}, cat.token)).json.user as Row).face, "anime");
  ok("AI avatars: a membership over, the drawing you have is still yours to show");

  assert.deepEqual(await draw(boss), { key: "e:boss@example.test", left: null });
  s.db.prepare(`UPDATE users SET perks = 'wish' WHERE id = ?`).run(dog.id);
  assert.ok("key" in (await draw(dog, true)));
  ok("AI avatars: no limit for the owner; a wish come true draws its limited outfits");
}

console.log(`\nall ${n} passed`);
// (the first hub in "stopped mid-try" still has its never-answered send on a 30-second timer)
process.exit(0);
