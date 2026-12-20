// The inbox (assessment 1.33): the seal, the server's keeping, the registry's index and reading a message.
// Invented files and addresses only (SEC-12): a "PDF" here is a few bytes that start as one.
import assert from "node:assert/strict";
import test from "node:test";
import { base64url, newId } from "../src/core/ids";
import { inboxHash, isInboxToken, isPdf, newInboxToken, openDrop, sealDrop, type DropHead } from "../src/core/inbox-seal";
import { canTake, deleteDrops, getDrop, INBOX, inboxKey, listDrops, nextExpiry, putDrop, startInbox, stopInbox, expireDrops } from "../src/server/inbox";
import { inboxFind, inboxForget, inboxSet, registryTables } from "../src/server/registry";
import { pdfsIn } from "../src/server/mailin";
import { addressOf } from "../src/app/inbox";
import { sqlite } from "./sqlremote";
import { readFileSync } from "node:fs";
import { finishInboxStart, signIn } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { accountWays, request } from "./accounthelp";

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

test("a message: the PDFs attached, by their bytes, and who it is from", async () => {
  const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");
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
    "--b",
    'Content-Type: application/pdf; name="invented.pdf"',
    'Content-Disposition: attachment; filename="invented.pdf"',
    "Content-Transfer-Encoding: base64",
    "",
    b64(PDF),
    "--b",
    'Content-Type: application/pdf; name="not-really.pdf"',
    'Content-Disposition: attachment; filename="not-really.pdf"',
    "Content-Transfer-Encoding: base64",
    "",
    b64(new TextEncoder().encode("<html>not a pdf</html>")),
    "--b--",
    "",
  ].join("\r\n");
  const read = await pdfsIn(new TextEncoder().encode(raw).buffer as ArrayBuffer, 5);
  assert.equal(read.from, "someone@example.test");
  assert.deepEqual(read.pdfs.map((p) => p.name), ["invented.pdf"]);
  assert.deepEqual([...read.pdfs[0]!.bytes], [...PDF]);
  assert.equal(base64url(read.pdfs[0]!.bytes).length > 0, true);
});

test("what the inbox's code on the device talks to: the vault's sync, its own actions, and one fetch of a sealed file", () => {
  const app = readFileSync(new URL("../src/app/inbox.ts", import.meta.url), "utf8");
  const panel = readFileSync(new URL("../web/app/ui/Inbox.tsx", import.meta.url), "utf8");
  assert.deepEqual(app.match(/fetcher\("[^"]+"/g), ['fetcher("/api/inbox/get"']);
  assert.deepEqual([...app.matchAll(/ask\("([^"]+)"/g)].map((m) => m[1]), ["inbox/start", "inbox/stop", "inbox", "inbox/delete"]);
  for (const code of [app, panel]) assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon|XMLHttpRequest|WebSocket|innerHTML|console\./);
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
