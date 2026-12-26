/**
 * 朋友自己留的邮箱 (src/split/ownMail.ts; what a friend's phone does with it is watched in a browser: scripts/split_check.ts
 * ownmail): the usual ends of an email, what the phone keeps, when it asks by itself, what the server says, and where an
 * address in Steve's list is from. Run with `npx tsx tests/split-own-mail.test.ts`.
 */
import { startLedger } from "../src/split/ops";
import { emailFor } from "../src/split/mailbook";
import { declineOwn, endsFor, leaveLater, mayAsk, ownKept, withEnd } from "../src/split/ownMail";
import { addressOf, isEmail, tidyEmail, type Address } from "../src/split/remind";
import { asBook, asOwnMail } from "../src/split/shape";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? msg : `${msg}\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`);

// ---------- the usual ends, a tap each ----------
{
  const ends = (typed: string, lang: "zh" | "en" = "zh") => endsFor(typed, lang).map((e) => e.end + (e.on ? "*" : "")).join(" ");
  eq(["", "mia", "mia@"].map((x) => ends(x)), Array(3).fill("gmail.com qq.com outlook.com"), "three to begin with, and while the name is typed");
  eq(["mia@q", "mia@o", "mia@1", "mia@H", "ｍｉａ＠ｇ"].map((x) => ends(x)), ["qq.com", "outlook.com", "163.com", "hotmail.com", "gmail.com"], "after the @: those it could go on to be, on a Chinese keyboard too");
  eq(["mia@gmail.com", "mia@QQ.com", "mia@163.com"].map((x) => ends(x)), ["gmail.com* qq.com outlook.com", "gmail.com qq.com* outlook.com", "163.com* gmail.com qq.com"], "one that is there is marked, with others to change it to");
  eq(["mia@sfu.ca", "mia@g.com", "mia@@", "mia li@", "a@b@gmail.com"].map((x) => ends(x)), ["", "", "", "", ""], "none for one that ends some other way, or isn't one");
  const near = (typed: string, lang: "zh" | "en" = "zh") => endsFor(typed, lang).filter((e) => e.near).map((e) => e.end).join(" ");
  const slip = { "gmial.com": "gmail.com", "gamil.com": "gmail.com", "gmai.com": "gmail.com", "gmail.con": "gmail.com", "gmailcom": "gmail.com", "gmail.ca": "gmail.com", "gmali.co": "gmail.com", "hotmial.com": "hotmail.com", "hotmail.cm": "hotmail.com", "outlok.com": "outlook.com", "outloook.con": "outlook.com", "iclod.com": "icloud.com", "yaho.com": "yahoo.com", "qq.con": "qq.com", "qqq.com": "qq.com", "163.con": "163.com" };
  eq(Object.keys(slip).map((x) => near(`mia@${x}`)), Object.values(slip), "one with a slip in it offers what was meant, in any language");
  eq(near("mia@GMIAL.com", "en"), "gmail.com", "(however it is typed)");
  const real = ["mail.com", "ymail.com", "me.com", "126.com", "hotmail.ca", "yahoo.ca", "hotmail.fr", "outlook.fr", "live.ca", "live.com", "msn.com", "sina.com", "foxmail.com", "139.com", "188.com", "vip.qq.com", "sfu.ca", "ubc.ca", "my.bcit.ca", "telus.net", "shaw.ca", "yahoo.co.uk", "yahoo.com.cn", "protonmail.com", "fastmail.com", "hey.com", "example.com", "hardware.ca"];
  eq(real.filter((x) => near(`mia@${x}`) || near(`mia@${x}`, "en")), [], "and real ones are left alone");
  eq("mia@gmail.com".split("").map((_, i, all) => near(all.slice(0, i + 1).join(""))).join(""), "", "nothing is doubted on the way to a right one");
  eq(ends("mia", "en"), "gmail.com outlook.com icloud.com", "in English the ones people have here");
  eq(["mia", " mia@", "mia@gm", "mia@qq.com", "ｍｉａ＠"].map((x) => withEnd(x, "gmail.com")), Array(5).fill("mia@gmail.com"), "a tap finishes what is typed, or changes its end");
  ok((["zh", "en"] as const).every((lang) => endsFor("mia", lang).every(({ end }) => isEmail(tidyEmail(withEnd("mia", end))))), "and it is an email then");
}

// ---------- what the phone keeps, and when it asks by itself ----------
{
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  const say = (x: unknown) => void kept.set("changle.split.own.v1", typeof x === "string" ? x : JSON.stringify(x));
  eq(ownKept(store), {}, "nothing to begin with");
  say({ email: "mia@example.com", no: true, left: { l1: { member: "m", email: "mia@example.com" }, l2: { member: "m", email: "mia@example.com", not: true }, l3: { member: "m", email: "mia" }, l4: { email: "mia@example.com" }, l5: null } });
  eq(ownKept(store), { email: "mia@example.com", no: true, left: { l1: { member: "m", email: "mia@example.com" }, l2: { member: "m", email: "mia@example.com", not: true } } }, "what isn't what it says is left out");
  for (const junk of ["not json", "[1]", '"x"', "null", { email: 5, no: "yes", left: [] }]) {
    say(junk);
    eq(ownKept(store), {}, `nothing of ${JSON.stringify(junk)}`);
  }
  // (the phone's own storage from here on)
  (globalThis as { localStorage?: unknown }).localStorage = store;
  kept.clear();
  ok(mayAsk("l1", "m"), "a friend who hasn't been asked is");
  say({ left: { l1: { member: "m", email: "mia@example.com" } } });
  eq([mayAsk("l1", "m"), mayAsk("l1", "j"), mayAsk("l2", "m")], [false, false, true], "not where they left one, whoever took it out since; in another ledger, yes");
  kept.clear();
  declineOwn("l1", "m");
  eq([ownKept(store).no, mayAsk("l1", "m"), mayAsk("l2", "m"), mayAsk("l1", "j")], [true, false, false, true], "先不用: nowhere again; but for one who had said they were somebody else there");
  declineOwn("l1", "j");
  eq([mayAsk("l1", "j"), mayAsk("l1", "m"), mayAsk("l1", undefined)], [false, false, false], "(asked as each at most once)");
  kept.clear();
  leaveLater("l5", "mia@example.com");
  eq([mayAsk("l5", "m"), mayAsk("l6", "m"), ownKept(store)], [false, true, { email: "mia@example.com" }], "one that didn't get through: not again on this visit, and no 先不用; typed already the next time");
  delete (globalThis as { localStorage?: unknown }).localStorage;
}

// ---------- what the server says ----------
eq(
  [asOwnMail({ from: "Steve", want: ["m", 5], left: ["j"] }), asOwnMail({ from: null, want: [], left: [] }), asOwnMail({ from: 5, want: [], left: [] }), asOwnMail({ from: "Steve", want: "m", left: [] }), asOwnMail({ from: "Steve" }), asOwnMail(null)],
  [{ from: "Steve", want: ["m"], left: ["j"] }, { from: null, want: [], left: [] }, null, null, null, null],
  "whom it is for, whose are wanted, whose are there: anything else is nothing",
);

// ---------- in Steve's list: where one is from ----------
{
  const at = (ledger: string, member: string, name: string, email: string, self?: true): Address => ({ ledger, member, name, email, ...(self ? { self } : {}) });
  const book = [at("dinner", "m", "阿美", "mei@example.com", true), at("dinner", "w", "小王", "wang@example.com"), at("trip", "x", "小林", "", true)];
  eq([addressOf(book, "dinner", "m", "阿美"), addressOf(book, "new", "a", "阿美"), addressOf(book, "new", "b", "小王"), addressOf(book, "trip", "x", "小林")], [{ email: "mei@example.com", borrowed: false, self: true }, { email: "mei@example.com", borrowed: true, self: true }, { email: "wang@example.com", borrowed: true }, null], "one they left themselves says so, there and in the next ledger; one they took back is none");
  const next = startLedger("new", "跨年", "CAD", [{ id: "s", name: "Steve" }, { id: "a", name: "阿美" }, { id: "b", name: "小王" }]);
  const now = { people: book, on: true, is: "kept" as const };
  eq(next.members.slice(1).map((m) => emailFor(next, m, now)), [{ email: "mei@example.com", from: "name", self: true }, { email: "wang@example.com", from: "name" }], "and so does the field it starts in");
  eq(asBook({ people: [{ ...book[0] }, { ...book[1], self: "yes" }, { ...book[1], self: false }], on: true }), { people: [book[0], book[1], book[1]], on: true }, "as the server lists them: only a real one counts");
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
