// The inbox (assessment 1.33): the seal, the server's keeping, the registry's index and reading a message.
// Invented files and addresses only (SEC-12): a "PDF" here is a few bytes that start as one.
import assert from "node:assert/strict";
import test from "node:test";
import { base64url, newId } from "../src/core/ids";
import { inboxHash, isInboxToken, isPdf, newInboxToken, openDrop, sealDrop, type DropHead } from "../src/core/inbox-seal";
import { canNote, canTake, deleteDrops, deleteNotes, getDrop, INBOX, inboxKey, isStatement, listDrops, listNotes, nextExpiry, noteLast, noticeOf, NOTES, putDrop, putNote, startInbox, stopInbox, expireDrops } from "../src/server/inbox";
import { inboxFind, inboxForget, inboxSet, registryTables } from "../src/server/registry";
import { statementsIn } from "../src/server/mailin";
import { addressOf, nameOf } from "../src/app/inbox";
import { sqlite } from "./sqlremote";
import { readFileSync } from "node:fs";
import { finishInboxStart, signIn } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { accountWays, request } from "./accounthelp";
import { alipayFile, wechatFile, type Row } from "./walletsamples";
import { oldWorkbook } from "./oldbook";
import { excelDay, zipOf } from "./workbook";

const CURVE = { name: "ECDH", namedCurve: "P-256" } as const;
const PDF = new TextEncoder().encode("%PDF-1.4\n% invented statement for a test\n%%EOF\n");
const HEAD: DropHead = { v: 1, via: "email", at: 1_766_000_000_000, name: "invented.pdf", from: "someone@example.test" };

async function pair() {
  const keys = (await crypto.subtle.generateKey(CURVE, true, ["deriveBits"])) as CryptoKeyPair;
  return { privateKey: keys.privateKey, public: new Uint8Array((await crypto.subtle.exportKey("raw", keys.publicKey)) as ArrayBuffer) };
}

test("a file sealed to a public key opens with its private half, for that drop only", async () => {
  const mine = await pair(), other = await pair();
  const id = newId();
  const sealed = await sealDrop(mine.public, id, HEAD, PDF);
  assert.ok(!Buffer.from(sealed).includes(Buffer.from("invented statement")), "nothing of the file is in the clear");
  assert.ok(!Buffer.from(sealed).includes(Buffer.from("someone@example.test")), "nor its sender");
  const opened = await openDrop(mine.privateKey, mine.public, id, sealed);
  assert.deepEqual(opened?.head, HEAD);
  assert.deepEqual([...opened!.file], [...PDF]);
  assert.equal(await openDrop(mine.privateKey, mine.public, newId(), sealed), null, "another drop's id");
  assert.equal(await openDrop(other.privateKey, other.public, id, sealed), null, "another key");
  const tampered = new Uint8Array(sealed);
  tampered[tampered.length - 1]! ^= 1;
  assert.equal(await openDrop(mine.privateKey, mine.public, id, tampered), null, "a changed byte");
  // (each file has a key pair of its own: the same file sealed twice is two different things)
  assert.notDeepEqual([...await sealDrop(mine.public, id, HEAD, PDF)], [...sealed]);
});

test("the inbox's secret, its hash, and what counts as a PDF", async () => {
  const token = newInboxToken();
  assert.ok(isInboxToken(token));
  assert.notEqual(newInboxToken(), token);
  assert.match((await inboxHash(token))!, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await inboxHash("in-" + token), null);
  assert.equal(await inboxHash(token.toUpperCase()), null, "lower case only: it is an email address's local part");
  assert.ok(isPdf(PDF));
  assert.ok(!isPdf(new TextEncoder().encode("<html>%PDF-")));
});

async function inbox() {
  const db = sqlite();
  const mine = await pair();
  const hash = (await inboxHash(newInboxToken()))!;
  assert.deepEqual(startInbox(db, mine.public, hash, 1), { ok: true, old: null });
  return { db, mine, hash };
}

const keep = async (db: ReturnType<typeof sqlite>, key: Uint8Array, at: number, file = PDF): Promise<string> => {
  const id = newId();
  putDrop(db, id, await sealDrop(key, id, { ...HEAD, at }, file), file.length, at);
  return id;
};

test("the server keeps sealed files in pieces, lists them, hands one out and deletes them", async () => {
  const { db, mine, hash } = await inbox();
  assert.equal(canTake(db, hash, PDF.length, 10), null);
  const big = new Uint8Array(INBOX.piece * 2 + 5);
  big.set(PDF);
  const one = await keep(db, mine.public, 10), two = await keep(db, mine.public, 20, big);
  assert.deepEqual(listDrops(db, 30).map((d) => [d.id, d.size]), [[one, PDF.length], [two, big.length]]);
  const opened = await openDrop(mine.privateKey, mine.public, two, getDrop(db, two, 30)!);
  assert.deepEqual([...opened!.file], [...big], "three pieces, put back together");
  assert.equal(getDrop(db, "not an id", 30), null);
  assert.equal(deleteDrops(db, [one, one, "x"]), 1);
  assert.deepEqual(listDrops(db, 30).map((d) => d.id), [two]);
  assert.equal(getDrop(db, one, 30), null);
  assert.equal(getDrop(db, two, 20 + INBOX.keepDays * 86_400_000), null, "past its 30 days, even with the alarm late");
});

test("what is not taken: another secret, too big, a full inbox, too many in a day; and what goes after 30 days", async () => {
  const { db, mine, hash } = await inbox();
  const other = (await inboxHash(newInboxToken()))!;
  assert.equal(canTake(db, other, PDF.length, 10), "no-inbox");
  assert.equal(canTake(db, hash, INBOX.fileBytes + 1, 10), "too-big");
  assert.equal(canTake(db, hash, 0, 10), "too-big");
  const day = 86_400_000;
  for (let n = 0; n < INBOX.perDay; n++) await keep(db, mine.public, 100 + n);
  assert.equal(canTake(db, hash, PDF.length, 200), "too-many", "twenty in 24 hours, whatever was done with them");
  deleteDrops(db, listDrops(db, 200).map((d) => d.id));
  assert.equal(canTake(db, hash, PDF.length, 200), "too-many");
  assert.equal(canTake(db, hash, PDF.length, 100 + day), null, "a day later");
  for (let n = 0; n < INBOX.waiting - INBOX.perDay; n++) await keep(db, mine.public, 100 + day + n);
  for (let n = 0; n < INBOX.perDay; n++) await keep(db, mine.public, 100 + 2 * day + n);
  assert.equal(listDrops(db, 100 + 2 * day + 50).length, INBOX.waiting);
  assert.equal(canTake(db, hash, PDF.length, 100 + 3 * day + 50), "full");
  assert.equal(nextExpiry(db), 100 + day + INBOX.keepDays * day);
  const later = 100 + day + 9 + INBOX.keepDays * day;
  expireDrops(db, later);
  assert.equal(listDrops(db, later).length, INBOX.perDay, "the first ten went after 30 days");
  assert.equal(nextExpiry(db), 100 + 2 * day + INBOX.keepDays * day);
});

test("a new secret keeps what waits; a new key pair, or turning off, deletes it", async () => {
  const { db, mine, hash } = await inbox();
  await keep(db, mine.public, 10);
  const next = (await inboxHash(newInboxToken()))!;
  assert.deepEqual(startInbox(db, mine.public, next, 20), { ok: true, old: hash });
  assert.equal(listDrops(db, 30).length, 1);
  assert.equal(canTake(db, hash, PDF.length, 30), "no-inbox", "the old secret takes nothing");
  const fresh = await pair();
  assert.deepEqual(startInbox(db, fresh.public, next, 40), { ok: true, old: null });
  assert.equal(listDrops(db, 50).length, 0, "nothing sealed to the old key is kept");
  assert.equal(stopInbox(db), next);
  assert.equal(inboxKey(db), null);
  // (turned off and on again, the day's arrivals still count: the review of #1794, finding 6)
  assert.deepEqual(startInbox(db, fresh.public, next, 45), { ok: true, old: null });
  for (let n = 0; n < INBOX.perDay - 1; n++) await keep(db, fresh.public, 46 + n);
  stopInbox(db);
  startInbox(db, fresh.public, next, 70);
  assert.equal(canTake(db, next, PDF.length, 71), "too-many");
  stopInbox(db);
  assert.deepEqual(startInbox(db, new Uint8Array(65), next, 60), { ok: false }, "not a P-256 public key");
  assert.deepEqual(startInbox(db, fresh.public, "short", 60), { ok: false });
});

// ---- a phone's notices of payments (assessment 1.39)

const json = (x: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(x));

test("a phone's notice: its own parts and only text, and whether it is of a payment at all", () => {
  const paid = { title: "Purchase alert", body: "You made a purchase of $12.34 at PEARBELL GROCER on your card ending in 4821.", app: "Pebble" };
  assert.deepEqual(noticeOf(json({ ...paid, extra: "no part of one", subtitle: 7 })), { notice: paid, paid: true });
  assert.deepEqual(noticeOf(json({ merchant: "Skylark Transit", amount: 3.2, card: "Pebble Visa" })), { notice: { merchant: "Skylark Transit", amount: "3.2", card: "Pebble Visa" }, paid: true });
  assert.equal(noticeOf(json({ title: "x".repeat(5000) }))?.notice.title?.length, NOTES.chars);
  // (let go as soon as it is looked at: a code, an offer, a balance, a friend's message, whatever amounts they have)
  for (const body of ["Your verification code is 482913.", "Earn $50 when you spend $500 by January 31.", "Your balance is $85.12.", "I paid $50 for lunch, you owe me $25", "see you at 6", "Your payment of $123.45 is due on January 5."])
    assert.equal(noticeOf(json({ title: "Pebble", body }))?.paid, false, body);
  for (const wrong of [[], "text", null, {}, { extra: "a" }, { title: 3 }]) assert.equal(noticeOf(json(wrong)), null);
  assert.equal(noticeOf(new TextEncoder().encode("title=Purchase")), null);
  assert.equal(noticeOf(new Uint8Array([0xff, 0xfe, 0x7b])), null);
});

test("the server keeps notices sealed, hands them out a page at a time, and deletes them by id", async () => {
  const { db, mine, hash } = await inbox();
  const put = async (at: number): Promise<string> => { const id = newId(); putNote(db, id, await sealDrop(mine.public, id, { v: 1, via: "notice", at }, json({ title: "PEARBELL GROCER", body: "$12.34" })), at); return id; };
  assert.deepEqual(listNotes(db, 1), { notes: [], more: false, last: null, kept: false });
  assert.deepEqual([canNote(db, hash, 10), canNote(db, "x".repeat(43), 10)], [null, "no-inbox"]);
  const ids: string[] = [];
  for (let n = 0; n < NOTES.page + 3; n++) ids.push(await put(10 + n));
  const first = listNotes(db, 100);
  assert.deepEqual([first.notes.map((n) => n.id), first.more, first.last, first.kept], [ids.slice(0, NOTES.page), true, 12 + NOTES.page, true]);
  const opened = await openDrop(mine.privateKey, mine.public, ids[0]!, first.notes[0]!.sealed);
  assert.deepEqual([opened?.head, JSON.parse(new TextDecoder().decode(opened!.file))], [{ v: 1, via: "notice", at: 10 }, { title: "PEARBELL GROCER", body: "$12.34" }]);
  assert.ok(!Buffer.from(first.notes[0]!.sealed).includes(Buffer.from("PEARBELL")), "nothing of it is in the clear");
  assert.equal(deleteNotes(db, [...ids.slice(0, NOTES.page), ids[0]!, "x"]), NOTES.page);
  assert.deepEqual(listNotes(db, 100).notes.map((n) => n.id), ids.slice(NOTES.page));
  // (one that was of no payment leaves the time it came at, and nothing else)
  noteLast(db, 200, false);
  const { notes, last, kept } = listNotes(db, 300);
  assert.deepEqual([notes.length, last, kept], [3, 200, false]);
});

test("how many notices it takes, and when they go: two hundred a day, three hundred waiting, thirty days, or with the inbox", async () => {
  const { db, mine, hash } = await inbox(), day = 86_400_000, sealed = await sealDrop(mine.public, newId(), { v: 1, via: "notice", at: 1 }, json({ title: "a" }));
  for (let n = 0; n < NOTES.perDay; n++) { assert.equal(canNote(db, hash, 100 + n), null); putNote(db, newId(), sealed, 100 + n); }
  assert.equal(canNote(db, hash, 400), "too-many");
  assert.equal(canTake(db, hash, PDF.length, 400), null, "a statement still comes in");
  for (let n = 0; n < NOTES.waiting - NOTES.perDay; n++) { assert.equal(canNote(db, hash, 100 + day + NOTES.perDay + n), null); putNote(db, newId(), sealed, 100 + day + NOTES.perDay + n); }
  assert.equal(canNote(db, hash, 100 + 3 * day), "full");
  assert.equal(nextExpiry(db), 100 + INBOX.keepDays * day);
  await keep(db, mine.public, 50);
  assert.equal(nextExpiry(db), 50 + INBOX.keepDays * day, "whichever is the older");
  expireDrops(db, 99 + NOTES.perDay + NOTES.keepDays * day);
  assert.equal(listNotes(db, 99 + NOTES.perDay + NOTES.keepDays * day).more, true);
  assert.equal(Number(db.sql.exec(`SELECT COUNT(*) AS n FROM inbox_notes`).toArray()[0]?.n), NOTES.waiting - NOTES.perDay);
  // a new secret keeps them; a new key, which opens none of them, or turning it off, does not
  const next = (await inboxHash(newInboxToken()))!;
  startInbox(db, mine.public, next, 500);
  assert.equal(Number(db.sql.exec(`SELECT COUNT(*) AS n FROM inbox_notes`).toArray()[0]?.n), NOTES.waiting - NOTES.perDay);
  startInbox(db, (await pair()).public, next, 600);
  assert.deepEqual(listNotes(db, 700), { notes: [], more: false, last: null, kept: false });
});

test("the registry finds whose a secret is: one per account, never another's, never one given up", async () => {
  const db = sqlite();
  registryTables(db);
  const [one, two, three] = [(await inboxHash(newInboxToken()))!, (await inboxHash(newInboxToken()))!, (await inboxHash(newInboxToken()))!];
  assert.ok(inboxSet(db, one, "uinvented1"));
  assert.equal(inboxFind(db, one), "uinvented1");
  assert.ok(inboxSet(db, one, "uinvented1"), "its own again: nothing changes");
  // (someone else who learned the address, or its hash, cannot take it over: the review of #1794, finding 1)
  assert.ok(!inboxSet(db, one, "uinvented2"));
  assert.equal(inboxFind(db, one), "uinvented1");
  assert.ok(inboxSet(db, two, "uinvented1"));
  assert.equal(inboxFind(db, one), null, "the older secret goes");
  assert.equal(inboxFind(db, two), "uinvented1");
  assert.ok(!inboxSet(db, one, "uinvented2"), "and is nobody's again, not even another account's");
  assert.ok(!inboxSet(db, one, "uinvented1"), "nor its own account's");
  assert.ok(!inboxSet(db, "nope", "uinvented1"));
  inboxForget(db, "uinvented1");
  assert.equal(inboxFind(db, two), null);
  assert.ok(!inboxSet(db, two, "uinvented2"), "turned off: retired");
  assert.ok(inboxSet(db, three, "uinvented2"));
});

const words = (text: string) => new TextEncoder().encode(text);
const ROWS: Row[] = [{ at: "2026-12-22 16:48:09", kind: "商户消费", who: "编造的咖啡店", what: "拿铁", way: "支出", yuan: 25.5 }];
/** One of each kind of file the app reads, as banks and payment apps make them; everything in them is invented. */
const READ: [name: string, bytes: Uint8Array][] = [
  ["november.pdf", PDF],
  ["november.csv", words("Date,Description,Amount\n2026-11-02,INVENTED SHOP,-4.50\n")],
  ["支付宝交易明细(20261201-20261224).csv", alipayFile(ROWS)], // (in GBK, with a page of words before the table)
  ["november.ofx", words("OFXHEADER:100\nDATA:OFXSGML\n\n<OFX></OFX>")],
  ["november.qfx", words('<?xml version="1.0"?><?OFX OFXHEADER="200"?><OFX></OFX>')],
  ["november.tsv", words("Date\tDescription\tAmount\n2026-11-02\tINVENTED SHOP\t-4.50\n")],
  ["november.qif", words("!Type:CCard\nD11/02/2026\nT-4.50\nPINVENTED SHOP\n^\n")],
  ["november.qbo", words("OFXHEADER:100\nDATA:OFXSGML\n\n<OFX></OFX>")],
  ["november.xls", oldWorkbook([{ rows: [["Date", "Description", "Amount"], [{ days: excelDay("2026-11-02") }, "INVENTED SHOP", -4.5]] }])],
  ["november.xlsx", wechatFile(ROWS)],
  ["微信支付账单(20261201-20261224).zip", zipOf([{ name: "微信支付账单流水文件.xlsx", from: wechatFile(ROWS), lock: { password: "482913", bits: 256 } }])],
];
const OTHER: [name: string, bytes: Uint8Array][] = [
  ["logo.png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])], ["photo.jpg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0])],
  ["page.html", words("<!doctype html><title>invented</title>")], ["november.pdf", words("<html>not a pdf</html>")], ["nothing.csv", new Uint8Array(0)], ["program.csv", new Uint8Array([77, 90, 0, 0, 3])],
];

test("what the inbox takes: every kind of file the app reads, by its bytes, and by its name where those do not say it", () => {
  for (const [name, bytes] of READ) {
    assert.ok(isStatement(bytes, name), name);
    assert.ok(isStatement(bytes, name.toUpperCase()), name);
    assert.ok(isStatement(bytes), `${name}, from a Shortcut, which sends no name`);
  }
  for (const [name, bytes] of OTHER) for (const as of [name, undefined]) assert.ok(!isStatement(bytes, as), `${name} ${as}`);
  // mail brings more that is text or packed: a calendar's entry, a mailing list's note, a letter; and parts with no name
  for (const [name, bytes] of [["invite.ics", words("BEGIN:VCALENDAR\nEND:VCALENDAR\n")], ["ATT00001.txt", words("Sent to you by an invented list.")], ["letter.docx", zipOf([{ name: "word/document.xml", from: "<x/>" }])], ["", words("a,b,c\n1,2,3\n")], ["", zipOf([{ name: "a.csv", from: "a,b" }])]] as const)
    assert.ok(!isStatement(bytes, name), name);
  assert.ok(isStatement(PDF, ""), "a PDF is one whatever it is called");
  // the old Office container holds letters and mail too; a web page is a statement under one name only, and never without one
  const office = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1, 2]), table = words("<html><table><tr><td>Date</td></tr></table></html>");
  assert.deepEqual(["letter.doc", "mail.msg", ""].map((name) => isStatement(office, name)), [false, false, false]);
  assert.deepEqual(["november.xls", "november.html", undefined].map((name) => isStatement(table, name)), [true, false, false]);
});

test("what a waiting file is called: as it came, or by what it is, and a zip always as one", () => {
  const of = (end: string): Uint8Array => READ.find(([name]) => name.endsWith(end))![1], csv = of(".csv"), xls = of(".xls"), xlsx = of(".xlsx"), zip = of(".zip");
  assert.deepEqual([nameOf({ name: "november.pdf" }, PDF), nameOf({}, PDF), nameOf({}, csv), nameOf({}, zip), nameOf({ name: "bill" }, zip), nameOf({ name: "a.zip" }, zip), nameOf({ name: "a.XLSX" }, xlsx), nameOf({}, xlsx), nameOf({}, xls), nameOf({ name: "a.xls" }, xls)],
    ["november.pdf", "statement.pdf", "statement.csv", "statement.zip", "bill.zip", "a.zip", "a.XLSX", "statement.zip", "statement.xls", "a.xls"]);
});

test("a message: the statements attached, by what they are, and who it is from", async () => {
  const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64").replace(/.{76}/g, "$&\r\n");
  const all: [name: string, type: string, bytes: Uint8Array][] = [
    ...OTHER.map(([name, bytes]) => [name, name.endsWith(".pdf") ? "application/pdf" : "application/octet-stream", bytes] as [string, string, Uint8Array]),
    ["invite.ics", "text/calendar", words("BEGIN:VCALENDAR\nEND:VCALENDAR\n")],
    ...READ.map(([name, bytes]) => [name, "application/octet-stream", bytes] as [string, string, Uint8Array]),
  ];
  const raw = [
    "From: Invented Person <someone@example.test>",
    "To: money+" + newInboxToken() + "@changle.test",
    "Subject: statement",
    "MIME-Version: 1.0",
    'Content-Type: multipart/mixed; boundary="b"',
    "",
    "--b",
    "Content-Type: text/plain",
    "",
    "Here it is.",
    // (a name in Chinese goes as mail programs write it: RFC 2231)
    ...all.flatMap(([name, type, bytes]) => ["--b", `Content-Type: ${type}`, `Content-Disposition: attachment; filename*=UTF-8\'\'${encodeURIComponent(name).replace(/[()]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`, "Content-Transfer-Encoding: base64", "", b64(bytes)]),
    "--b--",
    "",
  ].join("\r\n");
  const read = await statementsIn(words(raw).buffer as ArrayBuffer, 5);
  assert.equal(read.from, "someone@example.test");
  assert.deepEqual(read.files.map((one) => one.name), READ.slice(0, 5).map(([name]) => name), "five at most, in order");
  for (const [n, one] of read.files.entries()) assert.deepEqual(Buffer.from(one.bytes), Buffer.from(READ[n]![1]));
  assert.deepEqual((await statementsIn(words(raw).buffer as ArrayBuffer, 50)).files.map((one) => one.name), READ.map(([name]) => name));
});

test("what the inbox's code on the device talks to: the vault's sync, its own actions, and one fetch of a sealed file", () => {
  const app = readFileSync(new URL("../src/app/inbox.ts", import.meta.url), "utf8");
  const panel = readFileSync(new URL("../web/app/ui/Inbox.tsx", import.meta.url), "utf8");
  assert.deepEqual(app.match(/fetcher\("[^"]+"/g), ['fetcher("/api/inbox/get"']);
  assert.deepEqual([...app.matchAll(/ask\("([^"]+)"/g)].map((m) => m[1]), ["inbox/start", "inbox/stop", "inbox", "inbox/delete"]);
  const heard = readFileSync(new URL("../src/app/heard.ts", import.meta.url), "utf8");
  assert.deepEqual([...heard.matchAll(/ask\("([^"]+)"/g)].map((m) => m[1]), ["inbox/notes", "inbox/notes/delete"]);
  assert.doesNotMatch(heard, /\bfetch\b/);
  for (const code of [app, panel, heard]) assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon|XMLHttpRequest|WebSocket|innerHTML|console\./);
  assert.doesNotMatch(panel, /\bfetch\s*\(/);
});

test("the address: money+ the secret, at the site's own domain", () => {
  const token = newInboxToken();
  assert.equal(addressOf({ token }, "money.changle.ca"), `money+${token}@changle.ca`);
  assert.equal(addressOf({ token }, "money.changle.test"), `money+${token}@changle.test`);
});

test("turning the inbox on keeps the new key only while the vault is there (the second review of #1794)", async () => {
  const A = "uaaaaaa1", T = Date.UTC(2026, 11, 20, 12);
  const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A, QUOTA_WRITES_PER_DAY: "10" })!;
  const db = sqlite();
  const hash = (await hashOf(newToken()))!;
  assert.equal(signIn(db, { account: A, session: newId(), hash, label: "Chrome on Windows", owner: false }, T, cfg.gate), "ok");
  const body = new TextEncoder().encode(JSON.stringify({ vault: newId(), ways: accountWays() }));
  assert.equal((await request(db, { account: A, hash, action: "vault/start", body }, T + 1, cfg)).status, 200);
  const key = base64url((await pair()).public);
  assert.equal(finishInboxStart(db, { account: A, hash }, T + 2, cfg, key, (await inboxHash(newInboxToken()))!).status, 200);
  const kept = inboxKey(db)?.hash;
  db.sql.exec("DELETE FROM vault");
  const gone = finishInboxStart(db, { account: A, hash }, T + 3, cfg, key, (await inboxHash(newInboxToken()))!);
  assert.deepEqual([gone.status, gone.json?.why], [404, "no-vault"]);
  assert.equal(inboxKey(db)?.hash, kept);
});
