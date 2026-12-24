/**
 * Signing in with Google, the profile's new questions, the birthday month's gift and the tools' doors
 * (worker/googleIn.ts, worker/hub.ts): the real hub on Node's SQLite.
 *
 *   npx tsx --import ./tests/support/cloudflare.mjs tests/google-in.test.ts
 */
import assert from "node:assert/strict";
import { Hub, type Call } from "../worker/hub";
import { read } from "../worker/googleIn";
import { ageWords, birthdayWords, isBirthday, monthNow } from "../src/shared/profile";
import { state } from "./support/hub";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);
type Row = Record<string, unknown>;
const BOSS = "boss@example.test";
const NONCE = "a-page-that-set-out-000001";

const s = state();
const hub = new Hub(s.ctx as never, { DEV_SHOW_CODES: "1", ADMIN_EMAILS: BOSS, MASTER_EMAIL: BOSS } as never);
await s.ready();
const clear = () => {
  (hub as unknown as { limits: Map<string, unknown> }).limits.clear();
  s.db.prepare("DELETE FROM gates").run();
  s.db.prepare("UPDATE asks SET sent_at = 0").run();
};
const req = (method: string, path: string, body?: unknown, token = "", phone = "phone-cookie-0001") =>
  hub.call({ method, path, token, device: "d-0001", ip: `203.0.113.${n % 250}`, body, phone, place: "Vancouver, CA · iPhone Safari" } as Call) as Promise<{ status: number; json: Row }>;
const google = async (claims: Row, nonce = NONCE, back = nonce) => {
  const code = await hub.googleCode(claims as never, nonce);
  return req("POST", "/auth/google", { code, nonce: back });
};
const byMail = async (email: string, extra: Row = {}) => {
  clear();
  const c = (await req("POST", "/auth/code", { email, v: 2 })).json;
  return (await req("POST", "/auth/verify", { email, code: c.dev, ask: c.ask, ...extra })).json;
};
const FORM = { v: 2, name: "小安", phone: "", city: "", gender: "female", bio: "", age: "25-34", adult: true };
const why = (r: { status: number; json: Row }) => [r.status, r.json.error];
const me = async (token: string) => (await req("GET", "/me", undefined, token)).json.user as Row;

const ann = { sub: "100000000000000000001", email: "Ann@gmail.com", verified: true, name: "Ann <b>" };
let annToken = "";
{
  const r = await google(ann);
  assert.deepEqual([r.status, r.json.email, r.json.name, r.json.token], [200, "ann@gmail.com", "Ann b", undefined]);
  assert.deepEqual(why(await req("POST", "/auth/signup", { ticket: r.json.ticket, ...FORM, age: "" })), [400, "age"]);
  assert.deepEqual(why(await req("POST", "/auth/signup", { ticket: r.json.ticket, ...FORM, age: "12" })), [400, "age"]);
  assert.deepEqual(why(await req("POST", "/auth/signup", { ticket: r.json.ticket, ...FORM, name: " " })), [400, "name"]);
  const up = await req("POST", "/auth/signup", { ticket: r.json.ticket, ...FORM });
  const u = up.json.user as Row;
  assert.deepEqual([up.status, u.email, u.age, u.birthday, u.phone, u.city], [200, "ann@gmail.com", "25-34", "", "", ""]);
  const again = await google({ ...ann, email: "ann.new@gmail.com" });
  assert.equal((again.json.user as Row).id, u.id);
  annToken = String(again.json.token);
  ok("someone new: Google knows the address, the profile asks a name and an age (a phone and a city are up to them); next time she's straight in, whatever address the Google account has by then");
}
{
  const v = await byMail("ben@gmail.com");
  const up = (await req("POST", "/auth/signup", { ticket: v.ticket, name: "Ben", phone: "+1 604 555 0199", city: "Burnaby", gender: "male", bio: "hi", adult: true })).json;
  assert.equal((up.user as Row).age, "");
  const r = await google({ sub: "100000000000000000002", email: "ben@gmail.com", verified: true, name: "Ben" });
  assert.equal((r.json.user as Row).id, (up.user as Row).id);
  ok("an account made with an emailed code (on a page from before) is the same one with Google");
}
{
  const v = await byMail("cat@hotmail.test");
  const up = (await req("POST", "/auth/signup", { ticket: v.ticket, ...FORM, name: "Cat" })).json;
  const cat = { sub: "100000000000000000003", email: "cat@hotmail.test", verified: true, name: "Cat" };
  const r = await google(cat);
  assert.deepEqual([r.status, r.json.confirm, r.json.token, r.json.user], [200, "cat@hotmail.test", undefined, undefined]);
  const wrong = await byMail("dan@hotmail.test", { tie: r.json.tie });
  assert.ok(wrong.ticket, "a word for one address does nothing for another");
  assert.deepEqual((await google(cat)).json.token, undefined);
  const r2 = await google(cat);
  const signed = await byMail("cat@hotmail.test", { tie: r2.json.tie });
  assert.equal((signed.user as Row).id, (up.user as Row).id);
  assert.equal(((await google(cat)).json.user as Row).id, (up.user as Row).id);
  // (a company's address on Google passes from one person to the next: its mailbox is asked too)
  for (const c of [{ ...cat, email: "x@gmail.com", verified: false }, { ...cat, email: "x@company.test", hd: "company.test" }, { ...cat, email: "x@gmail.com.evil.test" }]) assert.equal(read(c)?.sure, false);
  assert.equal(read({ ...cat, email: "X@Gmail.com" })?.sure, true);
  ok("an address that isn't Google's own: its mailbox gets a code first, then Google is enough");
}
{
  const eve = { sub: "100000000000000000004", email: "eve@outlook.test", verified: true, name: "Eve" };
  const r = await google(eve);
  const v = await byMail("eve@outlook.test", { tie: r.json.tie });
  const up = (await req("POST", "/auth/signup", { ticket: v.ticket, ...FORM, name: "Eve" })).json;
  assert.equal(((await google(eve)).json.user as Row).id, (up.user as Row).id);
  ok("the same for someone new: tied once the mailbox answered and the profile is done");
}
{
  // the same company address, given to someone else: her Google account doesn't open the account his opens
  const his = { sub: "100000000000000000010", email: "desk@shop.test", verified: true, name: "Gus" };
  const r = await google(his);
  const v = await byMail("desk@shop.test", { tie: r.json.tie });
  const gus = (await req("POST", "/auth/signup", { ticket: v.ticket, ...FORM, name: "Gus" })).json;
  const hers = { ...his, sub: "100000000000000000011", name: "Hana" };
  const second = await google(hers);
  assert.deepEqual([second.json.token, second.json.confirm], [undefined, "desk@shop.test"]);
  assert.equal(((await google(his)).json.user as Row).id, (gus.user as Row).id, "asking changed nothing");
  // once the mailbox has answered for hers, his is the one that has to ask
  assert.equal(((await byMail("desk@shop.test", { tie: second.json.tie })).user as Row).id, (gus.user as Row).id);
  assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM google_ids WHERE user_id = ?").get((gus.user as Row).id) as Row).n, 1);
  assert.equal((await google(his)).json.confirm, "desk@shop.test");
  // and one that opens an account already is never moved to another, whatever a waiting sign-up says
  const ida = { sub: "100000000000000000012", email: "ida@one.test", verified: true, name: "Ida" };
  const first = await byMail("ida@one.test", { tie: (await google(ida)).json.tie });
  const later = await byMail("ida@two.test", { tie: (await google({ ...ida, email: "ida@two.test" })).json.tie });
  const one = (await req("POST", "/auth/signup", { ticket: first.ticket, ...FORM, name: "Ida" })).json;
  const two = (await req("POST", "/auth/signup", { ticket: later.ticket, ...FORM, name: "Ida 2" })).json;
  assert.notEqual((one.user as Row).id, (two.user as Row).id);
  assert.equal(((await google(ida)).json.user as Row).id, (one.user as Row).id);
  ok("an account has one Google account, a Google account opens one account, and neither moves quietly");
  // signing the other phones out asks Google's side to start again too
  const out = await req("POST", "/me/sessions/others", {}, String(one.token));
  assert.equal(out.status, 200);
  assert.equal((await google(ida)).json.confirm, "ida@one.test");
  ok("退出其他手机: an old tie opens nothing, the mailbox answers once more");
}
{
  const code = await hub.googleCode(ann as never, NONCE);
  assert.deepEqual(why(await req("POST", "/auth/google", { code, nonce: "someone-else-set-out-0001" })), [400, "google"]);
  assert.deepEqual(why(await req("POST", "/auth/google", { code, nonce: NONCE })), [400, "google"]);
  const late = await hub.googleCode(ann as never, NONCE);
  s.db.prepare("UPDATE google_codes SET expires = expires - 130000").run();
  assert.deepEqual(why(await req("POST", "/auth/google", { code: late, nonce: NONCE })), [400, "google"]);
  const both = await hub.googleCode(ann as never, NONCE);
  const race = await Promise.all([1, 2, 3].map(() => req("POST", "/auth/google", { code: both, nonce: NONCE })));
  assert.deepEqual(race.map((x) => x.status).sort(), [200, 400, 400]);
  // (thirty an hour for one Google account)
  clear();
  for (let i = 0; i < 30; i++) assert.ok(await hub.googleCode(ann as never, NONCE));
  assert.equal(await hub.googleCode(ann as never, NONCE), null);
  clear();
  for (const bad of [{ ...ann, sub: "x" }, { ...ann, email: "nope" }, { ...ann, email: 'a"b@gmail.com' }, null]) assert.equal(await hub.googleCode(bad as never, NONCE), null);
  assert.equal(await hub.googleCode(ann as never, "short"), null);
  ok("a code is good once, for two minutes, for the page that set out");
}
{
  // she moves the account to another address: the Google account that came with the old one opens it no more
  s.db.prepare("UPDATE users SET email = 'ann@new.test' WHERE email = 'ann@gmail.com'").run();
  (hub as unknown as { emailMade(id: string, made: Row, lang: string, keep: string, kick: boolean): void }).emailMade(String((await me(annToken)).id), { old: "ann@gmail.com", email: "ann@new.test" }, "zh", "", true);
  const r = await google(ann);
  assert.deepEqual([r.json.token, !!r.json.ticket], [undefined, true]);
  ok("an account moved to another address leaves its old Google account behind");
}
{
  const r = await google({ sub: "100000000000000000005", email: BOSS, verified: true, name: "Boss" });
  assert.equal(r.json.confirm, BOSS);
  const v = await byMail(BOSS, { tie: r.json.tie });
  const boss = String((await req("POST", "/auth/signup", { ticket: v.ticket, ...FORM, name: "Boss" })).json.token);
  s.db.prepare("DELETE FROM mail_out").run();
  const code = await hub.googleCode({ sub: "100000000000000000005", email: BOSS, verified: true } as never, NONCE);
  await req("POST", "/auth/google", { code, nonce: NONCE }, "", "a-phone-never-seen-before-01");
  assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM mail_out WHERE subject LIKE '%新设备%'").get() as Row).n, 1);
  assert.deepEqual(await hub.doors(), { eat: true, go: false, tuan: false, order: true, keep: true }, "随便 asks at the door, an order and an event kept ask as they're wanted, until the owner says otherwise");
  assert.deepEqual(why(await req("POST", "/admin/doors", { door: "eat", on: true }, annToken)), [401, "signin"]);
  assert.deepEqual((await req("POST", "/admin/doors", { door: "tuan", on: true }, boss)).json, { doors: { eat: true, go: false, tuan: true, order: true, keep: true } });
  assert.deepEqual((await req("POST", "/admin/doors", { door: "eat", on: false }, boss)).json, { doors: { eat: false, go: false, tuan: true, order: true, keep: true } });
  assert.deepEqual(why(await req("POST", "/admin/doors", { door: "window", on: true }, boss)), [400, "bad"]);
  assert.deepEqual(await hub.doors(), { eat: false, go: false, tuan: true, order: true, keep: true }, "his word stays");
  ok("the owner is told of a new phone with Google too; a tool's door is his to open and shut");
}
{
  const [year, month] = monthNow(Date.now());
  const v = await byMail("flo@example.test");
  const born = `${month}-05`;
  const up = (await req("POST", "/auth/signup", { ticket: v.ticket, ...FORM, name: "Flo", birthday: born })).json;
  const t = String(up.token);
  assert.deepEqual([(up.user as Row).birthday, (up.user as Row).birthdayGift, (up.user as Row).member], [born, "wait", null]);
  assert.deepEqual(why(await req("POST", "/me/birthday", {}, t)), [400, "not-now"]);
  const edit = { ...FORM, name: "Flo", age: "" };
  assert.deepEqual(why(await req("PUT", "/me", { ...edit, birthday: "01-01" }, t)), [400, "birthday-kept"]);
  assert.deepEqual(why(await req("PUT", "/me", { ...edit, birthday: "02-30" }, t)), [400, "birthday"]);
  const same = (await req("PUT", "/me", { ...edit, bio: "new" }, t)).json.user as Row;
  assert.deepEqual([same.birthday, same.age, same.bio], [born, "25-34", "new"]);
  s.db.prepare("UPDATE users SET birthday_at = birthday_at - ?").run(31 * 86_400_000);
  assert.equal((await me(t)).birthdayGift, "ready");
  const got = (await req("POST", "/me/birthday", {}, t)).json.user as Row;
  assert.equal((got.member as Row).tier, "gift");
  assert.equal(got.birthdayGift, "had");
  assert.deepEqual(why(await req("POST", "/me/birthday", {}, t)), [400, "not-now"]);
  assert.equal((s.db.prepare("SELECT year FROM birthday_gifts").get() as Row).year, year);
  // the account deleted and made again with the same mailbox: this year's was had, and no address is kept
  await req("DELETE", "/me", {}, t);
  const again = (await req("POST", "/auth/signup", { ticket: (await byMail("flo@example.test")).ticket, ...FORM, name: "Flo", birthday: born })).json;
  s.db.prepare("UPDATE users SET birthday_at = birthday_at - ?").run(31 * 86_400_000);
  assert.deepEqual(why(await req("POST", "/me/birthday", {}, String(again.token))), [400, "not-now"]);
  assert.ok(!JSON.stringify(s.db.prepare("SELECT * FROM birthday_gifts").all()).includes("flo@"));
  s.db.prepare("UPDATE birthday_gifts SET year = '2020'").run();
  assert.equal((await req("POST", "/me/birthday", {}, String(again.token))).status, 200);
  assert.equal((s.db.prepare("SELECT COUNT(*) AS n FROM birthday_gifts WHERE year = '2020'").get() as Row).n, 0, "last year's marks go");
  const other = String(Number(month) % 12 + 1).padStart(2, "0");
  s.db.prepare("UPDATE users SET birthday = ? WHERE name = 'Flo'").run(`${other}-05`);
  assert.equal((await me(String(again.token))).birthdayGift, null);
  const seen = (await req("GET", `/users/${(again.user as Row).id}`, undefined, String(again.token))).json;
  for (const secret of ["birthday", "25-34", "flo@example.test"]) assert.ok(!JSON.stringify(seen.user).includes(secret), secret);
  ok("a birthday is told once and kept to them; its month brings a month's membership, once a year, and not to one told last week");
}
{
  // sixty new accounts a day from one network, by code or with Google
  clear();
  const from = (path: string, body: Row) => hub.call({ method: "POST", path, token: "", device: "d-0002", ip: "198.51.100.7", body, phone: "" } as Call) as Promise<{ status: number; json: Row }>;
  let made = 0;
  for (let i = 0; i < 61; i++) {
    const code = await hub.googleCode({ sub: `2000000000000000${String(i).padStart(4, "0")}`, email: `guest${i}@gmail.com`, verified: true, name: "Guest" } as never, NONCE);
    const r = await from("/auth/google", { code, nonce: NONCE });
    const up = await from("/auth/signup", { ticket: r.json.ticket, ...FORM, name: `Guest ${i}` });
    if (up.status === 200) made++;
    else assert.deepEqual(why(up), [429, "slow-down"]);
  }
  assert.equal(made, 60);
  ok("sixty new accounts a day from one network");
}
{
  assert.ok(isBirthday("02-29") && !isBirthday("02-30") && !isBirthday("13-01") && !isBirthday("1-1") && !isBirthday(""));
  assert.deepEqual([birthdayWords("03-07", true), birthdayWords("03-07", false)], ["3 月 7 日", "March 7"]);
  assert.deepEqual([ageWords("25-34", true), ageWords("55+", true), ageWords("private", false)], ["25 到 34", "55 以上", "Rather not say"]);
  ok("days that exist, said in both languages");
}
console.log(`\nall ${n} passed`);
process.exit(0);
