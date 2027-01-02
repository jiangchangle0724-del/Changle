// The server itself, run on this machine (`wrangler dev`, Cloudflare's own runtime): the addresses,
// the key, the Durable Object's SQLite, the live connection, a changle.ca account's ledgers (with a
// stand-in for the rooms server that says whose a sign-in is: tests/rooms), and receipt photos in
// the bucket (which wrangler keeps on disk here; an account's room is TEST_QUOTA bytes, to fill).
// `npm run test:server`.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, before } from "node:test";
import type { Sent } from "../../../site/src/split/changes";
import { autoTime } from "../../../site/src/split/autoplan";
import { balances, bcDay, type Expense } from "../../../site/src/split/core";
import { dayName } from "../../../site/src/split/format";
import { viewKeyOf } from "../../../site/src/split/viewKey";
import { FILE_MAX, KEY_HEADER, LIVE_PROTOCOL, NEXT_HEADER, OWNER_HEADER, VIEW_HEADER, type AutoReminds, type Files, type InviteSent, type MineBody, type MyFiles, type MyInvites, type MyLedgers, type MyPeople, type OwnMail, type ItemsReply, type Push, type Pushed, type ReadReply, type Reminded, type RemindedAll, type Since, type Snapshot, type Stored, type Thanking, type Thanks } from "../src/room/protocol";
import { later } from "../src/room/thanks";
import { SESSION, STRANGER } from "./accounts";

const PORT = 8794;
const HOST = `127.0.0.1:${PORT}`;
const API = `http://${HOST}/split/api`;
let server: ChildProcess;
// Each run starts with nothing kept: an account's day of ledgers, or its list, from an earlier run
// on this machine would change what these tests see.
const kept = mkdtempSync(join(tmpdir(), "split-server-test-"));
/** An account's room for files here: small, so a test can fill it. */
const TEST_QUOTA = 300_000;
/**
 * The month's budget for reading receipts here, in millionths of a dollar: fifty readings by the
 * stand-in for Google (src/server/read.ts, fakeRead: 400 each), so a test can spend it.
 */
const TEST_READ_BUDGET = 20_000;

/** A network the stand-in says is shut out; and what its door on the traps was told of since last asked (tests/rooms). */
const OUT = "203.0.113.99";
const traps = async (...shut: string[]) => (await (await fetch(`${API}/test/traps`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shut }) })).json()) as { trap: string; ua: string }[];

before(async () => {
  // (with the stand-in rooms server beside it, which says whose the test sessions are: tests/rooms)
  server = spawn("npx", ["wrangler", "dev", "-c", "wrangler.jsonc", "-c", "tests/rooms/wrangler.jsonc", "--port", String(PORT), "--ip", "127.0.0.1", "--var", "ALLOW_TEST_SETTINGS:1", "--var", `TEST_QUOTA:${TEST_QUOTA}`, "--var", "FAKE_READ:1", "--var", `TEST_READ_BUDGET:${TEST_READ_BUDGET}`, "--persist-to", kept], {
    stdio: "ignore",
    detached: true,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" },
  });
  const until = Date.now() + 90_000;
  for (;;) {
    try {
      if ((await fetch(`${API}/nothing`)).status === 404) return void (await traps(OUT));
    } catch {
      // not up yet
    }
    if (Date.now() > until) throw new Error("wrangler dev did not start");
    await new Promise((r) => setTimeout(r, 500));
  }
});
after(async () => {
  // wrangler and the runtime it started are one group: ask, then insist
  for (const signal of ["SIGTERM", "SIGKILL"] as const) {
    try {
      process.kill(-server.pid!, signal);
    } catch {
      break; // already gone
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  rmSync(kept, { recursive: true, force: true });
});

const newId = () => `t${randomUUID().replaceAll("-", "").slice(0, 21)}`;
const newKey = () => `${randomUUID()}${randomUUID()}`.replaceAll("-", "");
async function call<T>(method: string, path: string, key: string | null, body?: unknown, more: Record<string, string> = {}): Promise<{ status: number; data: T }> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { ...(key ? { [KEY_HEADER]: key } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...more },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json()) as T };
}
const three = [
  { id: "s", name: "Steve" },
  { id: "w", name: "小王" },
  { id: "m", name: "阿美" },
];
let n = 0;
const expense = (id: string, amount = 3000): Sent => ({
  id: `c${++n}-${randomUUID()}`,
  at: Date.now(),
  change: { do: "expense", expense: { kind: "expense", id, at: Date.now(), payer: "s", amount, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, rot: 0 } },
});
const as = (session: string) => ({ authorization: `Bearer ${session}` });
/** A sign-in of an account of its own (the stand-in rooms server takes any "test-account-…": tests/accounts.ts), so no test runs out of an account's day. */
const someone = () => as(`test-account-${randomUUID().replaceAll("-", "").slice(0, 12)}`);
async function make() {
  const id = newId();
  const key = newKey();
  const made = await call<Snapshot>("POST", "/ledgers", key, { id, name: "周末", currency: "CAD", members: three }, someone());
  return { id, key, made };
}

test("making a ledger, and who may open it", async () => {
  const { id, key, made } = await make();
  assert.equal(made.status, 201);
  assert.deepEqual(made.data, { seq: 0, ledger: { id, name: "周末", currency: "CAD", members: three, entries: [] } });
  assert.equal((await call("POST", "/ledgers", key, { id, name: "周末", currency: "CAD", members: three })).status, 200, "asked for again: the same ledger");
  assert.deepEqual(await call("POST", "/ledgers", newKey(), { id, name: "x", currency: "CAD", members: three }), { status: 409, data: { error: "exists" } });
  assert.equal((await call("GET", `/ledgers/${id}`, key)).status, 200);
  assert.deepEqual(await call("GET", `/ledgers/${id}`, newKey()), { status: 403, data: { error: "key" } });
  assert.deepEqual(await call("GET", `/ledgers/${id}`, null), { status: 403, data: { error: "key" } });
  assert.deepEqual(await call("GET", `/ledgers/${id}?key=${key}`, null), { status: 403, data: { error: "key" } }, "the key is never read from the address");
  assert.deepEqual(await call("GET", `/ledgers/${newId()}`, key), { status: 404, data: { error: "gone" } });
  assert.deepEqual(await call("POST", "/ledgers", null, { id: newId(), name: "x", currency: "CAD", members: three }), { status: 403, data: { error: "key" } });
  assert.deepEqual(await call("POST", "/ledgers", key, { id: newId(), name: "x", currency: "XXX", members: three }, someone()), { status: 400, data: { error: "bad" } });
  assert.deepEqual(await call("POST", "/ledgers", key, "{not json"), { status: 400, data: { error: "bad" } });
});

test("sending changes: in order, once, kept, and in the record", async () => {
  const { id, key } = await make();
  const [e1, e2, e3] = [expense("e1"), { ...expense("e2", 100), by: "w" }, expense("e3")];
  const first = await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [e1, e2] });
  assert.deepEqual([first.status, first.data.took, first.data.seq, first.data.ledger.entries.map((e) => e.id)], [200, ["new", "new"], 2, ["e1", "e2"]]);
  const again = await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [e1, e2, e3] });
  assert.deepEqual([again.data.took, again.data.seq], [["seen", "seen", "new"], 3]);
  const read = await call<Snapshot>("GET", `/ledgers/${id}`, key);
  assert.deepEqual([read.data.seq, read.data.ledger.entries.length], [3, 3], "what was sent is what is read back");
  const record = await call<Since>("GET", `/ledgers/${id}?since=1`, key);
  assert.deepEqual([record.status, record.data.seq, record.data.changes.map((l) => [l.seq, "sent" in l && l.sent.id])], [200, 3, [[2, e2.id], [3, e3.id]]]);
  assert.deepEqual(record.data.changes.map((l) => "sent" in l && (l.sent.by ?? null)), ["w", null], "the record says who made a change, when the phone said (a phone that didn't, nobody)");
  assert.deepEqual(await call("GET", `/ledgers/${id}?since=x`, key), { status: 400, data: { error: "bad" } });

  assert.deepEqual(await call("POST", `/ledgers/${id}/changes`, newKey(), { changes: [expense("e9")] }), { status: 403, data: { error: "key" } });
  assert.deepEqual(await call("POST", `/ledgers/${id}/changes`, key, { changes: [expense("e9"), { id: "junk" }] }), { status: 400, data: { error: "bad" } });
  assert.deepEqual(await call("POST", `/ledgers/${id}/changes`, key, { changes: "e9" }), { status: 400, data: { error: "bad" } });
  assert.deepEqual(await call("POST", `/ledgers/${id}/changes`, key, `{"changes":[],"pad":"${"x".repeat(400_000)}"}`), { status: 400, data: { error: "bad" } }, "a request too long to be changes isn't read");
  assert.equal((await call<Snapshot>("GET", `/ledgers/${id}`, key)).data.seq, 3, "and none of those changed anything");
});

test("a phone that is listening hears what another phone records", async () => {
  const { id, key } = await make();
  const heard: Push[] = [];
  let pongs = 0;
  const ws = new WebSocket(`ws://${HOST}/split/api/ledgers/${id}/live`, [LIVE_PROTOCOL, key]);
  const next = (count: number) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`heard ${heard.length} of ${count}`)), 10_000);
      const check = () => {
        if (heard.length < count) return;
        clearTimeout(timer);
        resolve();
      };
      ws.addEventListener("message", check);
      check();
    });
  ws.addEventListener("message", (e) => {
    if (e.data === "pong") pongs++;
    else heard.push(JSON.parse(String(e.data)) as Push);
  });
  await next(1);
  assert.deepEqual([ws.protocol, heard[0].t, heard[0].seq, heard[0].ledger.id], [LIVE_PROTOCOL, "ledger", 0, id], "on connecting: the ledger as it stands");

  const e1 = expense("e1");
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [e1] });
  await next(2);
  assert.deepEqual([heard[1].seq, heard[1].ledger.entries.map((e) => e.id)], [1, ["e1"]], "another phone records: this one is sent the ledger");
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [e1] });
  ws.send("ping");
  await new Promise((r) => setTimeout(r, 500));
  assert.deepEqual([heard.length, pongs], [2, 1], "a change sent again tells nobody anything; a keep-alive is answered");
  ws.close();

  const opened = (key: string | null, id2 = id) =>
    new Promise<boolean>((resolve) => {
      const s = key ? new WebSocket(`ws://${HOST}/split/api/ledgers/${id2}/live`, [LIVE_PROTOCOL, key]) : new WebSocket(`ws://${HOST}/split/api/ledgers/${id2}/live`);
      s.addEventListener("open", () => (s.close(), resolve(true)));
      s.addEventListener("error", () => resolve(false));
      s.addEventListener("close", () => resolve(false));
    });
  assert.deepEqual([await opened(newKey()), await opened(null), await opened(key, newId())], [false, false, false], "no live connection with the wrong key, with none, or to a ledger that isn't there");
});

test("which way everyone settles, kept as it is by whoever started it (Steve, 2026-12-30): with the owner's key along with the changes, and not without", async () => {
  const [id, key, owner] = [newId(), newKey(), newKey()];
  assert.equal((await call("POST", "/ledgers", key, { id, name: "周末", currency: "CAD", members: three }, { [OWNER_HEADER]: owner, ...someone() })).status, 201);
  const way = (kept: boolean) => ({ id: newId(), at: Date.now(), change: { do: "way", member: null, kept } });
  const hub = () => ({ id: newId(), at: Date.now(), change: { do: "hub", member: three[1].id } });
  const sent = async (change: unknown, headers?: Record<string, string>) => {
    const { status, data } = await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [change] }, headers);
    return [status, data.took?.join(), data.ledger?.hub ?? null, data.ledger?.kept ?? false];
  };
  for (const not of [undefined, { [OWNER_HEADER]: key }, { [OWNER_HEADER]: newKey() }, { [OWNER_HEADER]: "short" }]) assert.deepEqual(await sent(way(true), not), [200, "nothing", null, false], "not theirs to keep");
  assert.deepEqual(await sent(way(true), { [OWNER_HEADER]: owner }), [200, "new", null, true], "its owner keeps it");
  assert.deepEqual(await sent(hub()), [200, "nothing", null, true], "and nobody changes it");
  assert.deepEqual(await sent(way(false), { [OWNER_HEADER]: owner }), [200, "new", null, false]);
  assert.deepEqual(await sent(hub()), [200, "new", three[1].id, false], "until it is anybody's again");
});

test("the owner's two: the lock, and a new key for the invitation", async () => {
  const id = newId();
  const key = newKey();
  const owner = newKey();
  const asOwner = { [OWNER_HEADER]: owner };
  const ledger = { id, name: "周末", currency: "CAD", members: three };
  assert.deepEqual(await call("POST", "/ledgers", newKey(), { ...ledger, id: newId() }, { [OWNER_HEADER]: "short" }), { status: 400, data: { error: "bad" } }, "an owner's key that isn't one makes no ledger");
  assert.deepEqual(await call("POST", "/ledgers", key, { ...ledger, id: newId() }, { [OWNER_HEADER]: key, ...someone() }), { status: 400, data: { error: "bad" } }, "nor does one that is the invitation's key");
  assert.equal((await call("POST", "/ledgers", key, ledger, { ...asOwner, ...someone() })).status, 201);

  const heard: Push[] = [];
  const ws = new WebSocket(`ws://${HOST}/split/api/ledgers/${id}/live`, [LIVE_PROTOCOL, key]);
  ws.addEventListener("message", (e) => heard.push(JSON.parse(String(e.data)) as Push));
  const closed = new Promise<number>((resolve) => ws.addEventListener("close", (e) => resolve(e.code)));
  const until = async (count: number) => {
    for (let i = 0; i < 100 && heard.length < count; i++) await new Promise((r) => setTimeout(r, 100));
    assert.equal(heard.length, count, "what the listening phone was sent");
  };
  await until(1);

  // the lock
  const lock = `/ledgers/${id}/lock`;
  assert.deepEqual(await call("POST", lock, key, { locked: true }), { status: 403, data: { error: "owner" } }, "not with the invitation's key");
  assert.deepEqual(await call("POST", lock, null, { locked: true }, { [OWNER_HEADER]: key }), { status: 403, data: { error: "owner" } }, "nor with it in the owner's place");
  assert.deepEqual(await call("POST", lock, null, { locked: true }, { [OWNER_HEADER]: newKey() }), { status: 403, data: { error: "owner" } });
  assert.deepEqual(await call("POST", lock, null, { locked: "yes" }, asOwner), { status: 400, data: { error: "bad" } });
  assert.deepEqual(await call("POST", `/ledgers/${newId()}/lock`, null, { locked: true }, asOwner), { status: 404, data: { error: "gone" } });
  const locked = await call<Snapshot>("POST", lock, null, { locked: true }, asOwner);
  assert.deepEqual([locked.status, locked.data.seq, typeof locked.data.ledger.locked], [200, 1, "number"], "locked by its owner");
  await until(2);
  assert.deepEqual([heard[1].seq, heard[1].ledger.locked], [1, locked.data.ledger.locked], "the phone that is listening sees it at once");
  const e1 = expense("e1");
  assert.deepEqual(await call("POST", `/ledgers/${id}/changes`, key, { changes: [e1] }), { status: 423, data: { error: "locked" } }, "locked, it takes nothing");
  assert.equal((await call<Snapshot>("GET", `/ledgers/${id}`, key)).data.ledger.locked, locked.data.ledger.locked, "and can be read");
  assert.equal((await call<Snapshot>("POST", lock, null, { locked: true }, asOwner)).data.seq, 1, "locked again: already so");
  const opened = await call<Snapshot>("POST", lock, null, { locked: false }, asOwner);
  assert.deepEqual([opened.status, opened.data.seq, "locked" in opened.data.ledger], [200, 2, false], "opened again");
  const taken = await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [e1] });
  assert.deepEqual([taken.status, taken.data.took, taken.data.seq], [200, ["new"], 3]);
  await until(4);
  const record = await call<Since>("GET", `/ledgers/${id}?since=0`, key);
  assert.deepEqual(record.data.changes.map((l) => ("lock" in l ? `${l.lock ? "locked" : "opened"} ${l.seq}` : `${l.sent.change.do} ${l.seq}`)), ["locked 1", "opened 2", "expense 3"], "the record keeps when it was locked and opened");

  // a new key
  const rekey = `/ledgers/${id}/key`;
  const next = newKey();
  assert.deepEqual(await call("POST", rekey, key, undefined, { [NEXT_HEADER]: next }), { status: 403, data: { error: "owner" } }, "not with the invitation's key");
  assert.deepEqual(await call("POST", rekey, null, undefined, { ...asOwner, [NEXT_HEADER]: "short" }), { status: 400, data: { error: "bad" } });
  assert.deepEqual(await call("POST", rekey, null, undefined, asOwner), { status: 400, data: { error: "bad" } }, "no new key given");
  assert.deepEqual(await call("POST", rekey, null, undefined, { ...asOwner, [NEXT_HEADER]: owner }), { status: 400, data: { error: "bad" } }, "the invitation's key can't be the owner's");
  assert.equal((await call("GET", `/ledgers/${id}`, key)).status, 200, "none of those changed the key");
  const done = await call<Snapshot>("POST", rekey, null, undefined, { ...asOwner, [NEXT_HEADER]: next });
  assert.deepEqual([done.status, done.data.seq, done.data.ledger.entries.length], [200, 3, 1], "the owner changes the key: the ledger is as it was");
  assert.equal(await closed, 4403, "the phone that was listening is let go");
  assert.deepEqual(await call("GET", `/ledgers/${id}`, key), { status: 403, data: { error: "key" } }, "the old key opens nothing");
  assert.deepEqual(await call("POST", `/ledgers/${id}/changes`, key, { changes: [expense("e2")] }), { status: 403, data: { error: "key" } });
  assert.equal((await call<Snapshot>("GET", `/ledgers/${id}`, next)).data.seq, 3, "the new one does");
  assert.equal((await call("POST", rekey, null, undefined, { ...asOwner, [NEXT_HEADER]: next })).status, 200, "asked again: already so");
  const opens = (k: string) =>
    new Promise<boolean>((resolve) => {
      const s = new WebSocket(`ws://${HOST}/split/api/ledgers/${id}/live`, [LIVE_PROTOCOL, k]);
      s.addEventListener("open", () => (s.close(), resolve(true)));
      s.addEventListener("error", () => resolve(false));
      s.addEventListener("close", () => resolve(false));
    });
  assert.deepEqual([await opens(key), await opens(next)], [false, true], "and only the new key listens");

  // a ledger made with no owner's key has no owner
  const plain = await make();
  assert.deepEqual(await call("POST", `/ledgers/${plain.id}/lock`, null, { locked: true }, asOwner), { status: 403, data: { error: "owner" } });
  assert.deepEqual(await call("POST", `/ledgers/${plain.id}/key`, null, undefined, { [OWNER_HEADER]: plain.key, [NEXT_HEADER]: next }), { status: 403, data: { error: "owner" } });
});

test("a 查看链接: its key reads the ledger, and nothing else", async () => {
  const { id, key } = await make();
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [expense("e1"), { id: "pay-1", at: Date.now(), change: { do: "pay", member: "s", pay: "steve@example.com" } }] });
  const view = newKey();
  assert.deepEqual(await call("GET", `/ledgers/${id}`, view), { status: 403, data: { error: "key" } }, "before it is made, nothing");
  assert.deepEqual(await call("PUT", `/ledgers/${id}/view`, key, undefined, { [VIEW_HEADER]: "short" }), { status: 400, data: { error: "bad" } }, "a key that isn't one");
  assert.deepEqual(await call("PUT", `/ledgers/${id}/view`, newKey(), undefined, { [VIEW_HEADER]: view }), { status: 403, data: { error: "key" } }, "only the ledger's key makes it");
  assert.deepEqual(await call("PUT", `/ledgers/${id}/view`, key, undefined, { [VIEW_HEADER]: view }), { status: 200, data: { ok: true } }, "made");
  assert.deepEqual(await call("PUT", `/ledgers/${id}/view`, key, undefined, { [VIEW_HEADER]: view }), { status: 200, data: { ok: true } }, "made again: the same");
  const seen = await call<Snapshot>("GET", `/ledgers/${id}`, view);
  assert.ok(seen.status === 200 && seen.data.ledger.entries.length === 1 && seen.data.ledger.name === "周末", "its key reads the ledger as it stands");
  assert.ok(seen.data.ledger.members.length > 1 && seen.data.ledger.members.every((m) => !("pay" in m)), "but nobody's 收款方式");
  const own = await call<Snapshot>("GET", `/ledgers/${id}`, key);
  assert.equal(own.data.ledger.members.find((m) => m.id === "s")?.pay, "steve@example.com", "which the ledger's own key reads");
  const refused = { status: 403, data: { error: "key" } };
  assert.deepEqual(
    [
      await call("GET", `/ledgers/${id}?since=0`, view),
      await call("POST", `/ledgers/${id}/changes`, view, { changes: [expense("e2")] }),
      await call("GET", `/ledgers/${id}/files`, view),
      await call("POST", `/ledgers/${id}/invites`, view, { to: "someone" }, someone()),
      await call("PUT", `/ledgers/${id}/view`, view, undefined, { [VIEW_HEADER]: newKey() }),
      await call("PUT", `/me/ledgers/${id}`, view, {}, someone()),
    ],
    Array(6).fill(refused),
    "and nothing else: no record, no changes, no files, no invitations, no other link, not kept in my ledgers",
  );
  const socket = await new Promise<string>((resolve) => {
    const ws = new WebSocket(`ws://${HOST}/split/api/ledgers/${id}/live`, [LIVE_PROTOCOL, view]);
    ws.addEventListener("open", () => resolve("open"));
    ws.addEventListener("error", () => resolve("refused"));
    ws.addEventListener("close", () => resolve("refused"));
  });
  assert.equal(socket, "refused", "no live connection");
});

test("a 查看链接 shows the receipts on the ledger's expenses, and no other file (Steve, 2027-01-02)", async () => {
  const { id, key } = await make();
  const steve = someone();
  const [shown, loose] = [jpeg(1_200), jpeg(800, 9)];
  await putFile(id, "f-shown01", shown, key, steve);
  await putFile(id, "f-loose01", loose, key, steve);
  const sent = expense("e1");
  if (sent.change.do === "expense") sent.change.expense.files = ["f-shown01"];
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [sent] });
  const view = newKey();
  const look = (file: string, method = "GET") => fetch(`${API}/ledgers/${id}/files/${file}`, { method, headers: { [KEY_HEADER]: view } });
  assert.equal((await look("f-shown01")).status, 403, "before the link is made, nothing");
  await call("PUT", `/ledgers/${id}/view`, key, undefined, { [VIEW_HEADER]: view });
  const got = await look("f-shown01");
  assert.deepEqual([got.status, got.headers.get("content-type"), got.headers.get("content-security-policy")], [200, "image/jpeg", "default-src 'none'; sandbox"]);
  assert.deepEqual(new Uint8Array(await got.arrayBuffer()), shown, "the receipt as it was sent");
  assert.deepEqual([(await look("f-loose01")).status, (await look("f-nope0001")).status], [404, 404], "one on no expense isn't shown, no more than one that isn't there");
  assert.deepEqual([(await look("f-shown01", "DELETE")).status, (await putFile(id, "f-other01", loose, view, steve)).status, (await look("f-shown01/read", "POST")).status], [403, 403, 401], "and it takes none off, stores none, and has none read");
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [{ id: `c-${randomUUID()}`, at: Date.now(), change: { do: "out", entry: "e1", at: Date.now() } }] });
  assert.equal((await look("f-shown01")).status, 404, "its expense deleted, the link shows it no more");
});

test("addresses that aren't there", async () => {
  const { id, key } = await make();
  for (const [method, path] of [["GET", ""], ["GET", "/ledgers"], ["GET", "/ledgers/abc"], ["PUT", `/ledgers/${id}`], ["GET", `/ledgers/${id}/changes`], ["POST", `/ledgers/${id}/nope`], ["GET", `/ledgers/${id}/key`], ["GET", `/ledgers/${id}/lock`], ["GET", `/ledgers/${id}/live/more`], ["GET", "/other"]]) {
    assert.deepEqual(await call(method, path, key, method === "GET" ? undefined : {}), { status: 404, data: { error: "notfound" } }, `${method} ${path}`);
  }
  assert.equal((await fetch(`${API}/ledgers/${id}/live`, { headers: { [KEY_HEADER]: key } })).status, 426, "the live address is a WebSocket's");
});

const mineOf = async (session: string) => (await call<MyLedgers>("GET", "/me/ledgers", null, undefined, as(session))).data.ledgers;

/** A JPEG's first bytes, then `size` bytes in all. */
const jpeg = (size: number, fill = 7) => Uint8Array.from({ length: size }, (_, i) => (i === 0 ? 0xff : i === 1 ? 0xd8 : i === 2 ? 0xff : fill));
const pdf = (size: number) => Uint8Array.from({ length: size }, (_, i) => "%PDF-1.7".charCodeAt(i) || 32);
async function putFile(ledger: string, file: string, bytes: Uint8Array, key: string | null, more: Record<string, string> = {}, type = "image/jpeg") {
  const res = await fetch(`${API}/ledgers/${ledger}/files/${file}`, { method: "PUT", headers: { ...(key ? { [KEY_HEADER]: key } : {}), "content-type": type, ...more }, body: bytes });
  return { status: res.status, data: (await res.json()) as Stored & { error?: string } };
}
/** My files, as of `later` ms from now (by then what was just stored has settled: ledger.ts, SETTLING_MS). */
const storageOf = async (who: Record<string, string>, later = 0) => (await call<MyFiles>("GET", `/me/files${later ? `?at=${Date.now() + later}` : ""}`, null, undefined, who)).data;
const nothing = { count: 0, bytes: 0 };

test("receipt photos: stored by a signed-in phone with the key, read back as they were, charged once", async () => {
  const { id, key } = await make();
  const steve = someone();
  const photo = jpeg(1_000);
  for (const [why, got, want] of [
    ["no sign-in", await putFile(id, "f-0000001", photo, key), { status: 401, data: { error: "signin" } }],
    ["a sign-in that is nobody's", await putFile(id, "f-0000001", photo, key, as("nobody")), { status: 401, data: { error: "signin" } }],
    ["the wrong key", await putFile(id, "f-0000001", photo, newKey(), steve), { status: 403, data: { error: "key" } }],
    ["no key", await putFile(id, "f-0000001", photo, null, steve), { status: 403, data: { error: "key" } }],
    ["a ledger that isn't there", await putFile(newId(), "f-0000001", photo, key, steve), { status: 404, data: { error: "gone" } }],
    ["a page, not a photo", await putFile(id, "f-0000001", photo, key, steve, "text/html"), { status: 400, data: { error: "bad" } }],
    ["a JPEG said to be a PNG", await putFile(id, "f-0000001", photo, key, steve, "image/png"), { status: 400, data: { error: "bad" } }],
    ["nothing at all", await putFile(id, "f-0000001", new Uint8Array(), key, steve), { status: 400, data: { error: "bad" } }],
    ["bigger than FILE_MAX", await putFile(id, "f-0000001", jpeg(FILE_MAX + 1), key, steve), { status: 413, data: { error: "big" } }],
    ["an id that isn't one", await putFile(id, "a.b", photo, key, steve), { status: 404, data: { error: "notfound" } }],
  ] as const) assert.deepEqual(got, want, why);
  assert.deepEqual(await storageOf(steve), { used: 0, quota: TEST_QUOTA, unused: nothing, ledgers: [] }, "none of that was kept, or charged");

  const first = await putFile(id, "f-0000001", photo, key, steve);
  assert.equal(first.status, 201);
  assert.deepEqual([first.data.file.id, first.data.file.size, first.data.file.type, first.data.used, first.data.quota, "by" in first.data.file], ["f-0000001", 1_000, "image/jpeg", 1_000, TEST_QUOTA, false], "stored, and charged to the account that sent it");
  const again = await putFile(id, "f-0000001", jpeg(1_000, 9), key, steve);
  assert.deepEqual([again.status, again.data.file, again.data.used], [200, first.data.file, 1_000], "sent again with the same id: the file already kept, charged once");

  const read = await fetch(`${API}/ledgers/${id}/files/f-0000001`, { headers: { [KEY_HEADER]: key } });
  assert.equal(read.status, 200);
  assert.deepEqual(new Uint8Array(await read.arrayBuffer()), photo, "read back as it was sent the first time");
  assert.deepEqual(
    ["content-type", "x-content-type-options", "content-security-policy", "cache-control"].map((h) => read.headers.get(h)),
    ["image/jpeg", "nosniff", "default-src 'none'; sandbox", "private, max-age=31536000, immutable"],
    "as what it is, to be shown and never run, kept only on the phone that asked",
  );
  assert.deepEqual(await call("GET", `/ledgers/${id}/files/f-0000001`, newKey()), { status: 403, data: { error: "key" } }, "not with the wrong key");
  assert.deepEqual(await call("GET", `/ledgers/${id}/files/f-0000001`, null), { status: 403, data: { error: "key" } }, "nor with none");
  assert.deepEqual(await call("GET", `/ledgers/${id}/files/f-nope0001`, key), { status: 404, data: { error: "gone" } }, "an id it doesn't have");

  const friend = someone();
  assert.equal((await putFile(id, "f-0000002", pdf(2_000), key, friend, "application/pdf")).status, 201, "a friend signed in stores a PDF");
  assert.deepEqual((await call<Files>("GET", `/ledgers/${id}/files`, key)).data.files.map((f) => [f.id, f.size, f.type, "by" in f]), [["f-0000001", 1_000, "image/jpeg", false], ["f-0000002", 2_000, "application/pdf", false]], "the ledger's files, the first stored first, and not whose account sent each");
  assert.deepEqual([(await storageOf(steve)).used, (await storageOf(friend)).used], [1_000, 2_000], "each charged for their own");
  assert.deepEqual(await call("GET", `/ledgers/${id}/files`, newKey()), { status: 403, data: { error: "key" } });

  // an expense says which photos are its own: the server takes it, and a later change about the note keeps them
  const withPhoto = { ...expense("e1"), change: { do: "expense", expense: { kind: "expense", id: "e1", at: Date.now(), payer: "s", amount: 3000, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, rot: 0, files: ["f-0000001", "f-0000002"] } } } as Sent;
  const pushed = await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [withPhoto] });
  assert.deepEqual([pushed.data.took, pushed.data.ledger.entries[0]?.kind === "expense" && pushed.data.ledger.entries[0].files], [["new"], ["f-0000001", "f-0000002"]], "an expense with its photos");
});

test("receipt photos: taken off by anyone with the key, the room back to whoever sent them; never past the quota", async () => {
  const { id, key } = await make();
  const steve = someone();
  assert.equal((await putFile(id, "big-0001", jpeg(150_000), key, steve)).status, 201);
  assert.equal((await putFile(id, "big-0002", jpeg(140_000), key, steve)).status, 201);
  assert.deepEqual(await putFile(id, "big-0003", jpeg(10_001), key, steve), { status: 413, data: { error: "quota" } }, `${TEST_QUOTA} bytes in all: one past it is turned away`);
  assert.equal((await putFile(id, "big-0003", jpeg(10_000), key, steve)).status, 201, "up to it, taken");
  assert.deepEqual(await storageOf(steve), { used: TEST_QUOTA, quota: TEST_QUOTA, unused: nothing, ledgers: [{ id, bytes: TEST_QUOTA, count: 3, unused: nothing }] }, "(none on an expense, but all just stored: none to clear yet)");

  assert.deepEqual(await call("DELETE", `/ledgers/${id}/files/big-0001`, newKey()), { status: 403, data: { error: "key" } });
  assert.deepEqual(await call("DELETE", `/ledgers/${id}/files/big-0001`, key), { status: 200, data: { ok: true } }, "taken off by someone with the key, signed in or not");
  assert.deepEqual(await call("GET", `/ledgers/${id}/files/big-0001`, key), { status: 404, data: { error: "gone" } }, "and gone");
  assert.deepEqual(await call("DELETE", `/ledgers/${id}/files/big-0001`, key), { status: 404, data: { error: "gone" } }, "taken off twice: gone");
  assert.equal((await storageOf(steve)).used, 150_000, "its room is back to the account that sent it");
  assert.equal((await putFile(id, "big-0004", jpeg(140_000), key, steve)).status, 201, "and can be used again");
  assert.deepEqual((await call<Files>("GET", `/ledgers/${id}/files`, key)).data.files.map((f) => f.id), ["big-0002", "big-0003", "big-0004"]);
});

test("receipt photos: a locked ledger takes none and lets none go; a deleted one hands every account its room back", async () => {
  const id = newId();
  const key = newKey();
  const owner = newKey();
  const steve = someone();
  const friend = someone();
  assert.equal((await call("POST", "/ledgers", key, { id, name: "周末", currency: "CAD", members: three }, { [OWNER_HEADER]: owner, ...steve })).status, 201);
  assert.equal((await putFile(id, "lk-00001", jpeg(1_000), key, steve)).status, 201);
  assert.equal((await putFile(id, "lk-00002", jpeg(2_000), key, friend)).status, 201);
  assert.equal((await call("POST", `/ledgers/${id}/lock`, null, { locked: true }, { [OWNER_HEADER]: owner })).status, 200);
  assert.deepEqual(await putFile(id, "lk-00003", jpeg(1_000), key, steve), { status: 423, data: { error: "locked" } }, "locked: no new photo");
  assert.deepEqual(await call("DELETE", `/ledgers/${id}/files/lk-00001`, key), { status: 423, data: { error: "locked" } }, "nor one taken off");
  assert.equal((await fetch(`${API}/ledgers/${id}/files/lk-00001`, { headers: { [KEY_HEADER]: key } })).status, 200, "but they can still be seen");
  assert.equal((await putFile(id, "lk-00001", jpeg(1_000), key, steve)).status, 200, "and one stored already, sent again, hears it is there");

  assert.deepEqual(await call("DELETE", `/ledgers/${id}`, null, undefined, { [OWNER_HEADER]: owner }), { status: 200, data: { ok: true } }, "the owner deletes the ledger");
  assert.deepEqual([await storageOf(steve), await storageOf(friend)], [{ used: 0, quota: TEST_QUOTA, unused: nothing, ledgers: [] }, { used: 0, quota: TEST_QUOTA, unused: nothing, ledgers: [] }], "every account that sent it photos has its room back");
  assert.deepEqual(await call("GET", `/ledgers/${id}/files/lk-00001`, key), { status: 404, data: { error: "gone" } });
  assert.deepEqual(await call("GET", "/me/files", null), { status: 401, data: { error: "signin" } }, "my files need a sign-in");
});

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** The Expense change for an expense with these photos. */
const withFiles = (entry: string, files: string[]): Sent => ({ ...expense(entry), change: { do: "expense", expense: { kind: "expense", id: entry, at: Date.now(), payer: "s", amount: 3000, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, rot: 0, files } } }) as Sent;
const editFiles = (entry: string, files: string[] | null): Sent => ({ id: `c${++n}-${randomUUID()}`, at: Date.now(), change: { do: "edit", entry, to: { payer: "s", amount: 3000, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, files } } });
const listed = async (id: string, key: string) => (await call<Files>("GET", `/ledgers/${id}/files`, key)).data.files.map((f) => f.id);
const inBucket = async (id: string, key: string, file: string) => (await fetch(`${API}/ledgers/${id}/files/${file}`, { headers: { [KEY_HEADER]: key } })).status;
/** The account a "test-account-…" sign-in is (tests/accounts.ts). */
const accountIn = (who: Record<string, string>) => who.authorization.replace("Bearer test-account-", "");

test("receipt photos no expense uses: counted on my files once settled, cleared now, the room back", async () => {
  const { id, key } = await make();
  const steve = someone();
  const friend = someone();
  for (const [f, size, who] of [["on-0001", 1_000, steve], ["off-0001", 2_000, steve], ["loose-001", 3_000, steve], ["theirs-01", 4_000, friend]] as const) assert.equal((await putFile(id, f, jpeg(size), key, who)).status, 201);
  assert.equal((await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [withFiles("e1", ["on-0001", "off-0001", "theirs-01"])] })).status, 200);
  assert.deepEqual(await storageOf(steve), { used: 6_000, quota: TEST_QUOTA, unused: nothing, ledgers: [{ id, count: 3, bytes: 6_000, unused: nothing }] }, "just stored: the one on no expense may be on its way onto one, so none to clear");
  assert.deepEqual((await storageOf(steve, 2 * HOUR)).unused, { count: 1, bytes: 3_000 }, "two hours on: the one on no expense");
  assert.equal((await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [editFiles("e1", ["on-0001", "theirs-01"])] })).status, 200, "one taken off the expense");
  const later = await storageOf(steve, 2 * HOUR);
  assert.deepEqual([later.unused, later.ledgers[0]?.unused], [{ count: 2, bytes: 5_000 }, { count: 2, bytes: 5_000 }], "now two of steve's, in all and in that ledger");
  assert.deepEqual((await storageOf(friend, 2 * HOUR)).unused, nothing, "the friend's is on the expense");

  assert.deepEqual(await call("DELETE", "/me/files/unused", null), { status: 401, data: { error: "signin" } }, "clearing needs a sign-in");
  assert.deepEqual(await call("GET", "/me/files/unused", null, undefined, steve), { status: 404, data: { error: "notfound" } });
  const cleared = await call<MyFiles>("DELETE", `/me/files/unused?at=${Date.now() + 2 * HOUR}`, null, undefined, steve);
  assert.deepEqual([cleared.status, cleared.data.used, cleared.data.unused], [200, 1_000, nothing], "cleared: the two go, and the room with them");
  assert.deepEqual(await listed(id, key), ["on-0001", "theirs-01"], "off the ledger's list");
  assert.deepEqual([await inBucket(id, key, "off-0001"), await inBucket(id, key, "loose-001"), await inBucket(id, key, "on-0001")], [404, 404, 200], "not to be had; the one on the expense is");
  assert.equal((await call<{ swept: number }>("POST", "/test/night", null, { ledger: id, at: Date.now() + 2 * HOUR })).data.swept, 0, "and out of the bucket: the night finds nothing of them there");
  assert.equal((await storageOf(friend)).used, 4_000, "the friend's room as it was");
  assert.equal((await call<MyFiles>("DELETE", `/me/files/unused?at=${Date.now() + 2 * HOUR}`, null, undefined, steve)).data.used, 1_000, "twice is once");
});

test("the nightly check: a photo no expense has used for thirty days goes; so does what the bucket has and no ledger lists", async () => {
  const { id, key } = await make();
  const steve = someone();
  for (const f of ["used-0001", "gone-0001", "none-0001"]) assert.equal((await putFile(id, f, jpeg(1_000), key, steve)).status, 201);
  assert.equal((await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [withFiles("e1", ["used-0001"]), withFiles("e2", ["gone-0001"])] })).status, 200);
  assert.equal((await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [{ id: `c${++n}-${randomUUID()}`, at: Date.now(), change: { do: "out", entry: "e2", at: Date.now() } }] })).status, 200, "the expense with the second photo deleted");
  assert.deepEqual(await call("POST", "/test/loose", null, { ledger: id, file: "stray-001" }), { status: 200, data: { ok: true } }, "(and a file in the bucket the ledger doesn't list: a put whose list went wrong)");
  const night = async (later: number) => (await call<{ gone: number; swept: number; left: number }>("POST", "/test/night", null, { ledger: id, at: Date.now() + later })).data;
  assert.deepEqual(await night(2 * HOUR), { gone: 0, swept: 1, left: 3 }, "tonight: none of the ledger's go; the stray one does");
  assert.equal(await inBucket(id, key, "stray-001"), 404);
  assert.deepEqual(await night(5 * DAY), { gone: 0, swept: 0, left: 3 }, "five days on: nothing yet (改回去 and 恢复 can still bring them back)");
  assert.deepEqual(await night(31 * DAY), { gone: 2, swept: 0, left: 1 }, "thirty-one days on: the deleted expense's photo, and the one on no expense, go");
  assert.deepEqual(await listed(id, key), ["used-0001"]);
  assert.deepEqual([await inBucket(id, key, "gone-0001"), await inBucket(id, key, "none-0001"), await inBucket(id, key, "used-0001")], [404, 404, 200], "out of the bucket; the one on an expense stays");
  assert.equal((await storageOf(steve)).used, 1_000, "and their sender has the room back");
});

test("the nightly check of an account: charged for what the ledgers keep, no more and no less", async () => {
  const { id, key } = await make();
  const steve = someone();
  const account = accountIn(steve);
  assert.equal((await putFile(id, "real-0001", jpeg(1_000), key, steve)).status, 201);
  assert.equal((await call("POST", "/test/charge", null, { ledger: id, file: "phantom1", account })).status, 200, "(charged for a file no ledger keeps: a room given back that went wrong)");
  assert.equal((await storageOf(steve)).used, 2_234, "charged for both");
  assert.deepEqual(await call("POST", "/test/night", null, { account }), { status: 200, data: { used: 1_000 } }, "its night: only what the ledger keeps");
  assert.deepEqual((await storageOf(steve)).ledgers, [{ id, count: 1, bytes: 1_000, unused: nothing }]);
  const gone = newId();
  assert.equal((await call("POST", "/test/charge", null, { ledger: gone, file: "phantom2", account })).status, 200, "(and for a file in a ledger that isn't there)");
  assert.deepEqual((await storageOf(steve)).used, 1_000, "my files leave a ledger that isn't there out, and its room is back");
});

test("an account deleted: the rooms server tells this one, and every photo it sent goes, from every ledger; nothing is kept for it", async () => {
  const one = await make();
  const two = await make();
  const steve = someone();
  const friend = someone();
  assert.equal((await call("PUT", `/me/ledgers/${one.id}`, one.key, {}, steve)).status, 200, "(steve keeps a ledger in his list)");
  for (const [l, f, who] of [[one, "s-0000001", steve], [one, "s-0000002", steve], [two, "s-0000003", steve], [one, "f-0000001", friend]] as const) assert.equal((await putFile(l.id, f, jpeg(1_000), l.key, who)).status, 201);
  assert.equal((await call<Pushed>("POST", `/ledgers/${one.id}/changes`, one.key, { changes: [withFiles("e1", ["s-0000001", "f-0000001"])] })).status, 200);
  assert.deepEqual(await call("POST", "/test/account-gone", null, undefined, steve), { status: 200, data: { files: 3, left: 0 } }, "the rooms server says steve's account is deleted (its stand-in, through its binding to Internal, as the real one does)");
  assert.deepEqual([await listed(one.id, one.key), await listed(two.id, two.key)], [["f-0000001"], []], "his photos are off both ledgers, on an expense or not");
  for (const [l, f] of [[one, "s-0000001"], [one, "s-0000002"], [two, "s-0000003"]] as const) assert.equal(await inBucket(l.id, l.key, f), 404, `${f} not to be had`);
  for (const l of [one, two]) assert.equal((await call<{ swept: number }>("POST", "/test/night", null, { ledger: l.id, at: Date.now() + 2 * HOUR })).data.swept, 0, "and out of the bucket: the night finds nothing of them there");
  assert.equal(await inBucket(one.id, one.key, "f-0000001"), 200, "the friend's stays");
  const [e1] = (await call<Snapshot>("GET", `/ledgers/${one.id}`, one.key)).data.ledger.entries;
  assert.equal(e1?.kind === "expense" ? e1.files?.join() : "", "s-0000001,f-0000001", "the expense is as it was (his photo shows as gone)");
  assert.deepEqual([await storageOf(steve), (await call<MyLedgers>("GET", "/me/ledgers", null, undefined, steve)).data.ledgers], [{ used: 0, quota: TEST_QUOTA, unused: nothing, ledgers: [] }, []], "nothing kept for him: no room used, no ledgers");
  assert.equal((await storageOf(friend)).used, 1_000, "the friend's room as it was");
  assert.deepEqual(await call("POST", "/test/account-gone", null, undefined, steve), { status: 200, data: { files: 0, left: 0 } }, "told twice: nothing more to do");
});

test("signed in, a ledger made is kept in the account's list, keys and all", async () => {
  const id = newId();
  const key = newKey();
  const owner = newKey();
  const ledger = { id, name: "周末", currency: "CAD", members: three };
  const before = (await mineOf(SESSION.steve)).length;
  assert.equal((await call("POST", "/ledgers", key, ledger, { [OWNER_HEADER]: owner, ...as(SESSION.steve) })).status, 201);
  const mine = await mineOf(SESSION.steve);
  assert.equal(mine.length, before + 1);
  assert.deepEqual({ ...mine[0], at: 0 }, { id, key, owner, at: 0 }, "the last one made is first, with its key and the owner's key");
  assert.equal((await call("POST", "/ledgers", key, ledger, { [OWNER_HEADER]: owner, ...as(SESSION.steve) })).status, 200, "asked for again: the same ledger");
  assert.equal((await mineOf(SESSION.steve)).length, before + 1, "and still once in the list");
  assert.ok(!(await mineOf(SESSION.wang)).some((m) => m.id === id), "another account's list doesn't have it");
  assert.equal((await call("POST", "/ledgers", key, ledger, { [OWNER_HEADER]: newKey(), ...as(SESSION.wang) })).status, 200, "asked for by another account with the key and some other owner's key");
  assert.deepEqual(Object.keys((await mineOf(SESSION.wang)).find((m) => m.id === id) ?? {}).sort(), ["at", "id", "key"], "that account keeps the key, and not an owner's key that isn't the owner's");

  for (const [session, want] of [[null, { status: 401, data: { error: "signin" } }], [SESSION.nobody, { status: 401, data: { error: "signin" } }], [SESSION.down, { status: 503, data: { error: "down" } }]] as const) {
    assert.deepEqual(await call("GET", "/me/ledgers", null, undefined, session ? as(session) : {}), want, `my ledgers asked by ${session ?? "nobody signed in"}`);
  }
});

test("starting a ledger needs no sign-in, and no sign-in stands in its way", async () => {
  const mine = await mineOf(SESSION.steve);
  for (const [why, headers] of [
    ["signed in to nothing", {}],
    ["a sign-in that is nobody's", as(SESSION.nobody)],
    ["one the rooms server can't answer for now", as(SESSION.down)],
    ["what isn't a sign-in", { authorization: "Bearer x" }],
  ] as [string, Record<string, string>][]) {
    const [id, key, owner] = [newId(), newKey(), newKey()];
    const ledger = { id, name: "周末", currency: "CAD", members: three };
    const made = await call<Snapshot>("POST", "/ledgers", key, ledger, { [OWNER_HEADER]: owner, ...headers });
    assert.deepEqual([made.status, made.data.ledger.id], [201, id], `${why}: the ledger is made`);
    assert.equal((await call("POST", "/ledgers", key, ledger, headers)).status, 200, "asked for again: the same ledger");
    assert.equal((await call("POST", `/ledgers/${id}/lock`, null, { locked: true }, { [OWNER_HEADER]: owner })).status, 200, "and the phone that made it is its owner");
  }
  assert.deepEqual(await mineOf(SESSION.steve), mine, "(none of them is in anybody's list)");
});

/** What a phone nobody is signed in on asks, with the cookie it was given; and the cookie the answer sets. */
const phoneAsks = async <T>(method: string, path: string, cookie: string | null, key: string | null = null, body?: unknown, more: Record<string, string> = {}) => {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { ...(cookie ? { cookie } : {}), ...(key ? { [KEY_HEADER]: key } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...more },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json()) as T, set: res.headers.getSetCookie() };
};

test("a phone nobody is signed in on: a spare of its ledgers, under a cookie of its own", async () => {
  const at = "/phone/ledgers";
  assert.deepEqual(await phoneAsks("GET", at, null), { status: 200, data: { ledgers: [] }, set: [] }, "a phone never seen has none, and gets no cookie for asking");
  assert.deepEqual(await phoneAsks("DELETE", `${at}/${newId()}`, null), { status: 200, data: { ok: true }, set: [] }, "and nothing to let go of");

  const [id, key, owner] = [newId(), newKey(), newKey()];
  assert.equal((await call("POST", "/ledgers", key, { id, name: "周末", currency: "CAD", members: three }, { [OWNER_HEADER]: owner })).status, 201);
  for (const [why, path, k, more, want] of [
    ["not with a key that doesn't open it", `${at}/${id}`, newKey(), {}, [403, "key"]],
    ["nor with an owner's key that isn't its owner's", `${at}/${id}`, key, { [OWNER_HEADER]: newKey() }, [403, "owner"]],
    ["nor one that isn't there", `${at}/${newId()}`, key, {}, [404, "gone"]],
    ["nor with no key", `${at}/${id}`, null, {}, [400, "bad"]],
  ] as [string, string, string | null, Record<string, string>, [number, string]][]) {
    assert.deepEqual(await phoneAsks("PUT", path, null, k, { me: "s" }, more), { status: want[0], data: { error: want[1] }, set: [] }, `${why}: not kept, and no cookie`);
  }

  const kept = await phoneAsks<MineBody>("PUT", `${at}/${id}`, null, key, { me: "s" }, { [OWNER_HEADER]: owner });
  assert.deepEqual([kept.status, { ...kept.data.mine, at: 0 }, kept.set.length], [200, { id, key, owner, me: "s", at: 0 }, 2], "kept, with the owner's key and who they are; and the phone gets its cookie, and one more for the page to read");
  const cookie = kept.set[0].split(";")[0];
  assert.match(cookie, /^split_phone=[A-Za-z0-9_-]{43}$/, "a random name");
  assert.deepEqual(kept.set[0].split("; ").slice(1), ["Max-Age=34560000", "Path=/split/api", "HttpOnly", "SameSite=Lax"], "for four hundred days, for this server's addresses, and out of reach of any script (and `Secure`, over https)");

  assert.deepEqual(kept.set[1].split("; "), ["split_waiting=1", "Max-Age=34560000", "Path=/split", "SameSite=Lax"], "the other says one word, that ledgers are waiting for this phone, for as long; and nothing about whose");

  const back = await phoneAsks<MyLedgers>("GET", at, cookie);
  assert.deepEqual([back.status, back.data.ledgers.map((m) => ({ ...m, at: 0 })), back.set], [200, [{ id, key, owner, me: "s", at: 0 }], kept.set], "the phone, back with nothing but its cookie, has its ledger, and both cookies start their days again");
  assert.deepEqual((await phoneAsks<MyLedgers>("GET", at, `split_phone=${newKey().slice(0, 43)}`)).data, { ledgers: [] }, "another phone's cookie doesn't");
  assert.deepEqual(await phoneAsks("GET", at, "split_phone=nonsense"), { status: 200, data: { ledgers: [] }, set: [] }, "nor something that isn't one of ours");
  assert.deepEqual(await phoneAsks("GET", "/me/ledgers", cookie), { status: 401, data: { error: "signin" }, set: [] }, "and it is no account: \"my ledgers\" still needs a sign-in");
  const again = await phoneAsks<MineBody>("PUT", `${at}/${id}`, `other=1; ${cookie}`, key, { me: "w" });
  assert.deepEqual([{ ...again.data.mine, at: 0 }, again.set[0]], [{ id, key, owner, me: "w", at: 0 }, kept.set[0]], "kept again: the same phone, brought up to date, and what wasn't said stays");

  // taken off the phone; the ledger stays
  const off = await phoneAsks("DELETE", `${at}/${id}`, `${cookie}; split_waiting=1`);
  assert.deepEqual([off.data, off.set], [{ ok: true }, [kept.set[0], "split_waiting=1; Max-Age=0; Path=/split; SameSite=Lax"]], "the last one let go of: nothing is waiting any more, and the page is told so");
  assert.deepEqual((await phoneAsks("GET", at, cookie)).set, [kept.set[0]], "(once: a phone that has no such word isn't told to drop it)");
  assert.deepEqual((await phoneAsks<MyLedgers>("GET", at, cookie)).data.ledgers, [], "taken off the phone, it is off the spare");
  assert.equal((await call("GET", `/ledgers/${id}`, key)).status, 200, "(the ledger itself is still there)");

  // someone signs in on the phone: the ledger goes to their account, and the spare lets go of it
  await phoneAsks("PUT", `${at}/${id}`, cookie, key, { me: "s" }, { [OWNER_HEADER]: owner });
  const steve = someone();
  assert.equal((await phoneAsks("PUT", `/me/ledgers/${id}`, cookie, key, { me: "s" }, { [OWNER_HEADER]: owner, ...steve })).status, 200);
  assert.deepEqual((await call<MyLedgers>("GET", "/me/ledgers", null, undefined, steve)).data.ledgers.map((m) => [m.id, m.owner === owner, m.me]), [[id, true, "s"]], "signed in, the ledger is the account's, owner's key and all");
  assert.deepEqual((await phoneAsks("GET", "/me/ledgers", null, null, undefined, steve)).set, [kept.set[1]], "and ledgers are waiting for this phone still: its account's");
  assert.deepEqual((await phoneAsks("GET", "/me/ledgers", null, null, undefined, someone())).set, [], "an account with none, on a phone that never had any: no word of it");
  assert.deepEqual((await phoneAsks<MyLedgers>("GET", at, cookie)).data.ledgers, [], "and no longer the phone's own");

  // its owner deletes one: off the phone's spare too
  const doomed = { id: newId(), key: newKey(), owner: newKey() };
  await call("POST", "/ledgers", doomed.key, { id: doomed.id, name: "周末", currency: "CAD", members: three }, { [OWNER_HEADER]: doomed.owner });
  await phoneAsks("PUT", `${at}/${doomed.id}`, cookie, doomed.key, {}, { [OWNER_HEADER]: doomed.owner });
  assert.equal((await phoneAsks<MyLedgers>("GET", at, cookie)).data.ledgers.length, 1);
  assert.equal((await phoneAsks("DELETE", `/ledgers/${doomed.id}`, cookie, null, undefined, { [OWNER_HEADER]: doomed.owner })).status, 200);
  assert.deepEqual((await phoneAsks<MyLedgers>("GET", at, cookie)).data.ledgers, [], "deleted by its owner: off the spare");

  // left alone for its four hundred days, it goes; an account's list never does
  await phoneAsks("PUT", `${at}/${id}`, cookie, key, { me: "s" });
  assert.deepEqual((await phoneAsks("POST", "/test/unused", cookie)).data, { gone: true });
  assert.deepEqual((await phoneAsks<MyLedgers>("GET", at, cookie)).data.ledgers, [], "not used for its four hundred days: forgotten");
  const account = steve.authorization.replace("Bearer test-account-", "");
  assert.deepEqual((await phoneAsks("POST", "/test/unused", null, null, { account })).data, { gone: false });
  assert.equal((await call<MyLedgers>("GET", "/me/ledgers", null, undefined, steve)).data.ledgers.length, 1, "(the account's list is as it was)");
});

test("a ledger joined is kept in the account's list when its key opens it", async () => {
  const { id, key } = await make();
  const at = `/me/ledgers/${id}`;
  const wang = as(SESSION.wang);
  assert.deepEqual(await call("PUT", at, newKey(), { me: "w" }, wang), { status: 403, data: { error: "key" } }, "not with a key that doesn't open it");
  assert.deepEqual(await call("PUT", `/me/ledgers/${newId()}`, key, { me: "w" }, wang), { status: 404, data: { error: "gone" } }, "nor one that isn't there");
  assert.deepEqual(await call("PUT", at, null, { me: "w" }, wang), { status: 400, data: { error: "bad" } }, "nor with no key");
  assert.deepEqual(await call("PUT", at, key, { me: "w" }, { ...wang, [OWNER_HEADER]: newKey() }), { status: 403, data: { error: "owner" } }, "nor with an owner's key that isn't its owner's");
  assert.deepEqual(await call("PUT", at, key, { me: "w" }), { status: 401, data: { error: "signin" } }, "nor signed in to nobody");
  assert.ok(!(await mineOf(SESSION.wang)).some((m) => m.id === id), "(none of them kept it)");

  const kept = await call<MineBody>("PUT", at, key, { me: "w" }, wang);
  assert.deepEqual([kept.status, { ...kept.data.mine, at: 0 }], [200, { id, key, me: "w", at: 0 }], "kept, with who they are in it");
  assert.deepEqual({ ...(await mineOf(SESSION.wang)).find((m) => m.id === id), at: 0 }, { id, key, me: "w", at: 0 });
  assert.deepEqual({ ...(await call<MineBody>("PUT", at, key, { me: "nobody-in-it" }, wang)).data.mine, at: 0 }, { id, key, at: 0 }, "someone who isn't in it is forgotten");
  assert.equal((await call<MineBody>("PUT", at, key, {}, wang)).data.mine.me, undefined);
  assert.equal((await call<MineBody>("PUT", at, key, { me: "m" }, wang)).data.mine.me, "m");
  assert.equal((await call<MineBody>("PUT", at, key, undefined, wang)).data.mine.me, "m", "saying nothing of who they are keeps it");

  assert.deepEqual(await call("DELETE", at, null, undefined, wang), { status: 200, data: { ok: true } }, "taken off the list");
  assert.ok(!(await mineOf(SESSION.wang)).some((m) => m.id === id));
  assert.equal((await call("GET", `/ledgers/${id}`, key)).status, 200, "the ledger itself is still there");
  assert.deepEqual(await call("DELETE", at, null, undefined, wang), { status: 200, data: { ok: true } }, "twice is once");
});

test("an account starts at most ten ledgers a day", async () => {
  const someone = as(`test-account-${randomUUID().replaceAll("-", "").slice(0, 12)}`);
  for (let i = 0; i < 10; i++) assert.equal((await call("POST", "/ledgers", newKey(), { id: newId(), name: "周末", currency: "CAD", members: three }, someone)).status, 201, `the ${i + 1}th`);
  const eleventh = { id: newId(), name: "周末", currency: "CAD", members: three };
  const key = newKey();
  assert.deepEqual(await call("POST", "/ledgers", key, eleventh, someone), { status: 429, data: { error: "limit" } }, "an eleventh, no");
  assert.equal((await call("GET", `/ledgers/${eleventh.id}`, key)).status, 404, "(it wasn't made)");
  assert.equal((await call("POST", "/ledgers", key, eleventh, as(SESSION.wang))).status, 201, "another account, yes");
});

/** Two (or more) accounts of a test's own that are friends on changle.ca: the stand-in makes friends of names that start the same up to an "_" (tests/accounts.ts). */
const circle = (...names: string[]) => {
  const tag = `c${randomUUID().replaceAll("-", "").slice(0, 10)}`;
  return names.map((name) => ({ id: `${tag}_${name}`, headers: as(`test-account-${tag}_${name}`) }));
};
const invitesOf = async (headers: Record<string, string>) => (await call<MyInvites>("GET", "/me/invites", null, undefined, headers)).data.invites;
const inviting = (id: string, key: string, body: unknown, headers: Record<string, string>) => call<InviteSent>("POST", `/ledgers/${id}/invites`, key, body, headers);

test("inviting a friend on changle.ca: it waits in their account until they keep the ledger, or say no", async () => {
  const { id, key } = await make();
  // (Steve and 小王 are friends: tests/accounts.ts)
  const steve = as(SESSION.steve);
  const wang = as(SESSION.wang);
  const before = await invitesOf(wang);
  assert.deepEqual(await inviting(id, key, { to: "uwang00000001", member: "w" }, steve), { status: 201, data: { invite: "sent" } }, "anyone with the key, signed in, invites a friend");
  const waiting = (await invitesOf(wang)).filter((i) => !before.some((b) => b.ledger === i.ledger));
  assert.deepEqual(
    waiting.map((i) => ({ ...i, at: 0 })),
    [{ ledger: id, key, name: "周末", from: { id: "usteve0000001", name: "Steve", av: 0 }, member: "w", at: 0 }],
    "it waits in the friend's account: the ledger, the key, its name, who sent it (as changle.ca names them), and the person in it they are",
  );
  assert.ok(Math.abs(waiting[0].at - Date.now()) < 60_000, "and when");
  assert.deepEqual(await inviting(id, key, { to: "uwang00000001" }, steve), { status: 200, data: { invite: "again" } }, "the same one again: nothing new");

  assert.equal((await call("PUT", `/me/ledgers/${id}`, key, { me: "w" }, wang)).status, 200, "小王 keeps the ledger (joined)");
  assert.ok(!(await invitesOf(wang)).some((i) => i.ledger === id), "and the invitation is used up");
  assert.deepEqual(await inviting(id, key, { to: "uwang00000001" }, steve), { status: 200, data: { invite: "in" } }, "inviting someone to a ledger of theirs: nothing new");

  const [amy, ben] = circle("Amy", "Ben");
  assert.deepEqual(await inviting(id, key, { to: ben.id, member: "nobody" }, amy.headers), { status: 201, data: { invite: "sent" } });
  assert.deepEqual(
    (await invitesOf(ben.headers)).map((i) => [i.ledger, i.from.name, i.member ?? null]),
    [[id, "Amy", null]],
    "a person who isn't in the ledger isn't said",
  );
  assert.deepEqual(await call("DELETE", `/me/invites/${id}`, null, undefined, ben.headers), { status: 200, data: { ok: true } }, "Ben says no");
  assert.deepEqual(await invitesOf(ben.headers), [], "and it is gone");
  assert.deepEqual(await call("DELETE", `/me/invites/${id}`, null, undefined, ben.headers), { status: 200, data: { ok: true } }, "twice is once");
});

test("who may invite whom: signed in, with the key, a friend, to a ledger that takes people", async () => {
  const { id, key } = await make();
  const [amy, ben] = circle("Amy", "Ben");
  const [stranger] = circle("Cal");
  const to = { to: ben.id };
  assert.deepEqual(await inviting(id, key, to, {}), { status: 401, data: { error: "signin" } }, "signed out, no");
  assert.deepEqual(await inviting(id, key, to, as(SESSION.nobody)), { status: 401, data: { error: "signin" } }, "a sign-in that is nobody's, no");
  assert.deepEqual(await inviting(id, key, to, as(SESSION.down)), { status: 503, data: { error: "down" } }, "the rooms server can't say whose it is: not now");
  assert.deepEqual(await inviting(id, newKey(), to, amy.headers), { status: 403, data: { error: "key" } }, "without the key, no");
  assert.deepEqual(await inviting(newId(), key, to, amy.headers), { status: 404, data: { error: "gone" } }, "no such ledger");
  assert.deepEqual(await inviting(id, key, { to: stranger.id }, amy.headers), { status: 403, data: { error: "friends" } }, "someone who isn't a friend, no");
  assert.deepEqual(await inviting(id, key, { to: STRANGER }, amy.headers), { status: 403, data: { error: "friends" } }, "someone changle.ca has never heard of, no");
  assert.deepEqual(await invitesOf(stranger.headers), [], "(nothing waits for them)");
  for (const bad of [{}, { to: amy.id }, { to: "not an id!" }, { to: 7 }, { to: ben.id, member: "?" }, "{not json"])
    assert.deepEqual(await inviting(id, key, bad, amy.headers), { status: 400, data: { error: "bad" } }, `not an invitation: ${JSON.stringify(bad)}`);

  const owner = newKey();
  const lockedId = newId();
  const lockedKey = newKey();
  assert.equal((await call("POST", "/ledgers", lockedKey, { id: lockedId, name: "锁了", currency: "CAD", members: three }, { [OWNER_HEADER]: owner, ...someone() })).status, 201);
  assert.equal((await call("POST", `/ledgers/${lockedId}/lock`, null, { locked: true }, { [OWNER_HEADER]: owner })).status, 200);
  assert.deepEqual(await inviting(lockedId, lockedKey, to, amy.headers), { status: 423, data: { error: "locked" } }, "a locked ledger takes nobody new");

  assert.deepEqual(await call("GET", "/me/invites", null), { status: 401, data: { error: "signin" } }, "my invitations: signed in only");
  assert.deepEqual(await call("POST", "/me/invites", null, {}, ben.headers), { status: 404, data: { error: "notfound" } });
  assert.deepEqual(await call("DELETE", "/me/invites/no!", null, undefined, ben.headers), { status: 404, data: { error: "notfound" } });
});

test("an account sends at most fifty invitations a day", async () => {
  const { id, key } = await make();
  const [amy, ...friends] = circle("Amy", ...Array.from({ length: 51 }, (_, i) => `F${i}`));
  for (let i = 0; i < 50; i++) assert.equal((await inviting(id, key, { to: friends[i].id }, amy.headers)).status, 201, `the ${i + 1}th`);
  assert.deepEqual(await inviting(id, key, { to: friends[50].id }, amy.headers), { status: 429, data: { error: "limit" } }, "a fifty-first, no");
  assert.deepEqual(await invitesOf(friends[50].headers), [], "(it didn't go)");
  const [ben, cal] = circle("Ben", "Cal");
  assert.equal((await inviting(id, key, { to: cal.id }, ben.headers)).status, 201, "another account, yes");
});

/** A photo whose bytes say what the stand-in for Google reads off it ("receipt:42.50 CAD Café"). */
const saying = (text: string) => Uint8Array.from([0xff, 0xd8, 0xff, ...new TextEncoder().encode(` ${text}`)]);
const reading = (ledger: string, file: string, key: string | null, headers: Record<string, string>) => call<ReadReply>("POST", `/ledgers/${ledger}/files/${file}/read`, key, undefined, headers);
/** 小票逐项分: a receipt's lines (src/server/read.ts, fakeItems for the stand-in). */
const lining = (ledger: string, file: string, key: string | null, headers: Record<string, string>) => call<ItemsReply>("POST", `/ledgers/${ledger}/files/${file}/items`, key, undefined, headers);

test("reading a receipt: a member's, with the key, a file of the ledger's; so many a day, and not past the month's budget", async () => {
  const { id, key } = await make();
  const [amy, ben, cal, free, unsure] = circle("Amy", "Ben", "Cal", "Dan_Free", "Eva_Unsure");
  const lunch = newId();
  assert.equal((await putFile(id, lunch, saying("receipt:42.50 CAD Tim Hortons"), key, amy.headers)).status, 201);
  assert.deepEqual(await reading(id, lunch, key, amy.headers), { status: 200, data: { read: { total: "42.50", currency: "CAD", merchant: "Tim Hortons", tip: null, tax: null, date: null, place: null, payment: null } } }, "read: the total, its currency, the shop (no tip, tax or day on it)");
  const dinner = newId();
  assert.equal((await putFile(id, dinner, saying("receipt:123.00 CAD Joe's Diner tip=18.00 tax=5.25 date=2026-11-12"), key, amy.headers)).status, 201);
  assert.deepEqual(await reading(id, dinner, key, amy.headers), { status: 200, data: { read: { total: "123.00", currency: "CAD", merchant: "Joe's Diner", tip: "18.00", tax: "5.25", date: "2026-11-12", place: null, payment: null } } }, "and the tip and tax in the total, and the day, when it has them");
  const blank = newId();
  assert.equal((await putFile(id, blank, saying("receipt:none"), key, amy.headers)).status, 201);
  assert.deepEqual(await reading(id, blank, key, ben.headers), { status: 200, data: { read: null } }, "nothing to read on it: said as nothing (and anyone in the ledger may ask, not only who sent it)");
  // 小票逐项分: its lines, asked for the same way, and counted the same (Ben two more)
  const cafe = newId();
  assert.equal((await putFile(id, cafe, saying("receipt:78.60 CAD Cafe items=Poutine:24.00|Burger_and_fries:18.50|Beer:27.00 tax=9.10"), key, amy.headers)).status, 201);
  assert.deepEqual(await lining(id, cafe, key, ben.headers), { status: 200, data: { items: { total: "78.60", items: [{ name: "Poutine", amount: "24.00" }, { name: "Burger and fries", amount: "18.50" }, { name: "Beer", amount: "27.00" }] } } }, "its lines: each with what it came to, and the total");
  assert.deepEqual(await lining(id, blank, key, ben.headers), { status: 200, data: { items: null } }, "nothing to read on it: no lines");
  assert.deepEqual(await lining(id, cafe, key, {}), { status: 401, data: { error: "signin" } }, "signed out, no lines either");
  assert.deepEqual(await call("GET", `/ledgers/${id}/files/${cafe}/items`, key, undefined, amy.headers), { status: 404, data: { error: "notfound" } }, "asked any other way, no such address");

  // what an AI does is the members' (Steve, 2026-12-22): anyone else keeps the photo and types the amount. Asked as often as the day has room, and once more: "member" each time, so nothing was used up
  const theirs = newId();
  assert.equal((await putFile(id, theirs, saying("receipt:9.00 CAD Deli"), key, free.headers)).status, 201, "someone who isn't a member keeps a receipt's photo");
  for (let i = 0; i <= 30; i++) assert.deepEqual(await reading(id, theirs, key, free.headers), { status: 403, data: { error: "member" } }, "and has it read only as a member");
  assert.deepEqual(await lining(id, cafe, key, free.headers), { status: 403, data: { error: "member" } }, "its lines too");
  assert.deepEqual(await reading(id, theirs, key, unsure.headers), { status: 503, data: { error: "down" } }, "the rooms server can't say who is one: not read, and not told they aren't");

  assert.deepEqual(await reading(id, lunch, key, {}), { status: 401, data: { error: "signin" } }, "signed out, no");
  assert.deepEqual(await reading(id, lunch, newKey(), amy.headers), { status: 403, data: { error: "key" } }, "without the key, no");
  assert.deepEqual(await reading(id, newId(), key, amy.headers), { status: 404, data: { error: "gone" } }, "a file the ledger doesn't have");
  assert.deepEqual(await reading(newId(), lunch, key, amy.headers), { status: 404, data: { error: "gone" } }, "a ledger there isn't");
  assert.deepEqual(await call("GET", `/ledgers/${id}/files/${lunch}/read`, key, undefined, amy.headers), { status: 404, data: { error: "notfound" } }, "asked any other way, no such address");
  assert.deepEqual(await call("POST", `/ledgers/${id}/files/${lunch}/look`, key, undefined, amy.headers), { status: 404, data: { error: "notfound" } });

  // so many a day for an account (five read above: Amy two, Ben one and two lines)
  for (let i = 2; i < 30; i++) assert.equal((await reading(id, lunch, key, amy.headers)).status, 200, `Amy's ${i + 1}th`);
  assert.deepEqual(await reading(id, lunch, key, amy.headers), { status: 429, data: { error: "limit" } }, "a thirty-first today, no");
  // and the month's budget for the whole site: 33 readings so far (all of Amy's 30, Ben's three), 13,200 of 20,000; seventeen more spend it
  for (let i = 0; i < 17; i++) assert.equal((await reading(id, lunch, key, i < 15 ? ben.headers : cal.headers)).status, 200, `the ${34 + i}th this month`);
  assert.deepEqual(await lining(id, cafe, key, cal.headers), { status: 429, data: { error: "budget" } }, "and no lines either");
  assert.deepEqual(await reading(id, lunch, key, cal.headers), { status: 429, data: { error: "budget" } }, "the month's money spent: nothing more is read, for anyone (and those who aren't members spent none of it)");
});

test("an expense's tip and tax: kept, and what an edit does with them", async () => {
  const { id, key } = await make();
  const at = Date.now();
  const dinner = { kind: "expense", id: "e1", at, payer: "s", amount: 12300, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, rot: 0 };
  const said = { payer: "s", amount: 12300, note: "晚饭", split: dinner.split };
  const push = (change: unknown) => call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [{ id: `c${++n}-${randomUUID()}`, at: Date.now(), change }] });
  const first = async () => (await call<Snapshot>("GET", `/ledgers/${id}`, key)).data.ledger.entries[0] as Record<string, unknown>;
  assert.deepEqual((await push({ do: "expense", expense: { ...dinner, tip: 1800, tax: 525 } })).data.took, ["new"]);
  assert.deepEqual([(await first()).tip, (await first()).tax], [1800, 525], "recorded with them, and served with them");
  assert.deepEqual((await push({ do: "edit", entry: "e1", to: { ...said, note: "晚饭和酒" } })).data.took, ["new"]);
  assert.deepEqual([(await first()).tip, (await first()).tax], [1800, 525], "an edit that doesn't mention them, what was paid the same: they stay");
  assert.deepEqual((await push({ do: "edit", entry: "e1", to: { ...said, note: "晚饭和酒", tip: 99999 } })).data.took, ["nothing"], "one with a tip bigger than what was paid: nothing");
  assert.deepEqual((await push({ do: "edit", entry: "e1", to: { ...said, note: "晚饭和酒", tip: null } })).data.took, ["new"]);
  const after = await first();
  assert.deepEqual(["tip" in after, after.tax], [false, 525], "one that says there is no tip: it goes, and the tax stays");
  assert.deepEqual((await push({ do: "expense", expense: { ...dinner, id: "e2", tip: 10000, tax: 3000 } })).data.took, ["nothing"], "an expense whose tip and tax come to more than it: not recorded");
  // and the day it was spent
  assert.deepEqual((await push({ do: "expense", expense: { ...dinner, id: "e3", date: "2026-11-12" } })).data.took, ["new"]);
  const third = async () => (await call<Snapshot>("GET", `/ledgers/${id}`, key)).data.ledger.entries.find((e) => e.id === "e3") as Record<string, unknown>;
  assert.equal((await third()).date, "2026-11-12", "recorded with the day it was spent, and served with it");
  assert.equal((await push({ do: "edit", entry: "e3", to: { ...said, date: "2026-02-30" } })).status, 400, "an edit to a day the calendar hasn't: not even read as a change");
  assert.deepEqual((await push({ do: "edit", entry: "e3", to: { ...said, note: "晚饭和茶" } })).data.took, ["new"]);
  assert.equal((await third()).date, "2026-11-12", "an edit that doesn't mention it leaves it");
  assert.deepEqual((await push({ do: "edit", entry: "e3", to: { ...said, date: "2026-11-13" } })).data.took, ["new"]);
  assert.equal((await third()).date, "2026-11-13", "one that says another day changes it");
  // and where it was bought and how it was paid
  const shop = { merchant: "McDonald's", place: "Aldergrove, BC", payment: "Mastercard" };
  assert.deepEqual((await push({ do: "expense", expense: { ...dinner, id: "e4", ...shop } })).data.took, ["new"]);
  const fourth = async () => (({ merchant, place, payment }) => ({ merchant, place, payment }))((await call<Snapshot>("GET", `/ledgers/${id}`, key)).data.ledger.entries.find((e) => e.id === "e4") as Record<string, unknown>);
  assert.deepEqual(await fourth(), shop, "recorded with its business, place and what paid, and served with them");
  assert.deepEqual((await push({ do: "edit", entry: "e4", to: { ...said, note: "晚饭和茶" } })).data.took, ["new"]);
  assert.deepEqual(await fourth(), shop, "an edit that doesn't mention them leaves them");
  assert.deepEqual((await push({ do: "edit", entry: "e4", to: { ...said, place: "Langley, BC", payment: null } })).data.took, ["new"]);
  assert.deepEqual(await fourth(), { ...shop, place: "Langley, BC", payment: undefined }, "one that says another place changes it, and null takes what paid off");
  assert.equal((await push({ do: "edit", entry: "e4", to: { ...said, merchant: 5 } })).status, 400, "a number for a name: not even read as a change");
});

test("what is unpaid in one ledger carried to another: both ends are kept, and one that says what it can't is not", async () => {
  const old = await make();
  const into = await make();
  const push = (at: { id: string; key: string }, change: unknown) => call<Pushed>("POST", `/ledgers/${at.id}/changes`, at.key, { changes: [{ id: `c${++n}-${randomUUID()}`, at: Date.now(), change }] });
  const entries = async (at: { id: string; key: string }) => (await call<Snapshot>("GET", `/ledgers/${at.id}`, at.key)).data.ledger.entries as Record<string, unknown>[];
  assert.deepEqual((await push(old, { do: "expense", expense: { kind: "expense", id: "e1", at: Date.now(), payer: "s", amount: 6000, note: "晚饭", split: { how: "equal", among: ["s", "w"] }, rot: 0 } })).data.took, ["new"]);
  const carried = { kind: "expense", id: "carry-1", at: Date.now(), payer: "s", amount: 3000, note: "《周末》没转的", split: { how: "equal", among: ["w"] }, rot: 0, category: "other", carried: { from: old.id, name: "周末" } };
  assert.deepEqual((await push(into, { do: "expense", expense: carried })).data.took, ["new"]);
  assert.deepEqual((await push(into, { do: "expense", expense: carried })).data.took, ["nothing"], "the same from a second phone: once");
  assert.deepEqual((await entries(into))[0].carried, { from: old.id, name: "周末" }, "the new ledger says where it came from");
  const tick = { id: "paid-1", at: Date.now(), from: "w", to: "s", amount: 3000, moved: { to: into.id, name: "圣诞", as: "carry-1" } };
  assert.deepEqual((await push(old, { do: "transfer", transfer: tick })).data.took, ["new"]);
  assert.deepEqual((await entries(old)).find((e) => e.id === "paid-1")?.moved, tick.moved, "and the old one where it went");
  assert.equal((await push(old, { do: "transfer", transfer: { ...tick, id: "paid-2", moved: { to: 5, name: "圣诞", as: "carry-1" } } })).status, 400, "a number for a ledger: not even read as a change");
  assert.equal((await push(into, { do: "expense", expense: { ...carried, id: "carry-2", carried: { from: old.id } } })).status, 400, "nor one that doesn't say the other's name");
});

test("the owner deletes a ledger: gone for everyone, and off the owner's list", async () => {
  const id = newId();
  const key = newKey();
  const owner = newKey();
  assert.equal((await call("POST", "/ledgers", key, { id, name: "周末", currency: "CAD", members: three }, { [OWNER_HEADER]: owner, ...as(SESSION.steve) })).status, 201);
  assert.equal((await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [expense("e1")] })).status, 200);
  assert.equal((await call("PUT", `/me/ledgers/${id}`, key, { me: "w" }, as(SESSION.wang))).status, 200, "(a friend keeps it too)");
  const ws = new WebSocket(`ws://${HOST}/split/api/ledgers/${id}/live`, [LIVE_PROTOCOL, key]);
  const closed = new Promise<number>((resolve) => ws.addEventListener("close", (e) => resolve(e.code)));
  await new Promise((resolve) => ws.addEventListener("message", resolve, { once: true }));

  for (const who of [{ [KEY_HEADER]: key }, { [OWNER_HEADER]: key }, { [OWNER_HEADER]: newKey() }, {}] as Record<string, string>[]) {
    assert.deepEqual(await call("DELETE", `/ledgers/${id}`, null, undefined, who), { status: 403, data: { error: "owner" } }, "only the owner's key deletes it");
  }
  assert.deepEqual(await call("DELETE", `/ledgers/${newId()}`, null, undefined, { [OWNER_HEADER]: owner }), { status: 404, data: { error: "gone" } });
  assert.deepEqual(await call("DELETE", `/ledgers/${id}`, null, undefined, { [OWNER_HEADER]: owner, ...as(SESSION.steve) }), { status: 200, data: { ok: true } }, "the owner deletes it");
  assert.equal(await closed, 4404, "the phone that was listening is let go");
  assert.deepEqual(await call("GET", `/ledgers/${id}`, key), { status: 404, data: { error: "gone" } }, "it is gone");
  assert.deepEqual(await call("POST", `/ledgers/${id}/changes`, key, { changes: [expense("e2")] }), { status: 404, data: { error: "gone" } });
  assert.deepEqual(await call("GET", `/ledgers/${id}?since=0`, key), { status: 404, data: { error: "gone" } }, "its record too");
  assert.deepEqual(await call("DELETE", `/ledgers/${id}`, null, undefined, { [OWNER_HEADER]: owner }), { status: 404, data: { error: "gone" } }, "deleted twice: gone");
  assert.deepEqual(await call("POST", "/ledgers", key, { id, name: "周末", currency: "CAD", members: three }, { [OWNER_HEADER]: owner, ...someone() }), { status: 404, data: { error: "gone" } }, "its id isn't made into another ledger");
  assert.ok(!(await mineOf(SESSION.steve)).some((m) => m.id === id), "it is off its owner's list");
  assert.deepEqual(await call("PUT", `/me/ledgers/${id}`, key, {}, as(SESSION.wang)), { status: 404, data: { error: "gone" } }, "and can't be kept again by anyone");
});

/** 催一下 by mail: a reminder asked for, and what the stand-in's mail door was handed since last asked. */
const reminding = (id: string, key: string | null, body: unknown, headers: Record<string, string>) => call<Reminded>("POST", `/ledgers/${id}/remind`, key, body, headers);
const mailsSent = async () => (await call<Record<string, unknown>[]>("POST", "/test/mails", null, {})).data;
/** How the stand-in's mail door answers from now on; full: with `more`, it says it has more in so many ms. */
const doorIs = (is: "open" | "full" | "down" | "once", more?: number) => call("POST", "/test/door", null, { is, ...(more === undefined ? {} : { in: more }) });
/** A ledger that owes Steve ("s"): $30 he paid for three, so 小王 and 阿美 owe him $10 each; kept by an account of its own as Steve. */
async function owing() {
  const { id, key } = await make();
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [expense("e1")] });
  const [steve] = circle("Steve");
  assert.equal((await call("PUT", `/me/ledgers/${id}`, key, { me: "s" }, steve.headers)).status, 200);
  return { id, key, steve };
}

test("催一下 by mail: from the server's own words and numbers, to someone who owes the account's person, with the 查看链接", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve } = await owing();
  assert.deepEqual(await reminding(id, key, { member: "w", to: " Wang@Example.com ", lang: "zh" }, steve.headers), { status: 200, data: { sent: true } });
  const [mail, ...more] = await mailsSent();
  assert.equal(more.length, 0);
  const link = `https://changle.ca/split/${id}#v=${await viewKeyOf(key)}&as=w`;
  assert.deepEqual(mail, {
    app: "split",
    to: "wang@example.com",
    by: steve.id,
    subject: "周末的账",
    text: "Hi 小王，周末的账还有 $10.00 没转给我，方便的时候转一下就好，谢谢！\n\n这封邮件是 Steve 用 changle.ca 的两清发给你的，直接回复就能联系到 Steve。",
    link,
    lang: "zh",
  });
  assert.equal((await call<Snapshot>("GET", `/ledgers/${id}`, await viewKeyOf(key))).status, 200, "the 查看链接 in it opens the ledger, to look at");
  // in English, with Steve's 收款方式
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [{ id: `pay-${randomUUID()}`, at: Date.now(), change: { do: "pay", member: "s", pay: "steve@example.com" } }] });
  assert.equal((await reminding(id, key, { member: "m", to: "mei@example.com", lang: "en" }, steve.headers)).status, 200);
  const [en] = await mailsSent();
  assert.equal(en.subject, "周末: a friendly reminder");
  assert.equal(en.text, "Hi 阿美, a friendly reminder about 周末: $10.00 still to send my way, whenever it suits you. Thanks!\nYou can send it to: steve@example.com\n\nSteve sent you this through All Square on changle.ca. Reply to this email to reach Steve.");
  // once a day for each person in a ledger
  assert.deepEqual(await reminding(id, key, { member: "w", to: "wang@example.com", lang: "zh" }, steve.headers), { status: 429, data: { error: "again" } }, "小王 again today: no");
  assert.deepEqual(await mailsSent(), [], "(nothing went)");
});

test("过几天没转加利息: kept for everyone, and a reminder by mail says the same sum the phones do", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve } = await owing();
  const push = (change: unknown) => call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [{ id: `c${++n}-${randomUUID()}`, at: Date.now(), change }] });
  const ledger = async () => (await call<Snapshot>("GET", `/ledgers/${id}`, key)).data.ledger;
  const since = Date.now();
  assert.equal((await push({ do: "late", late: { days: 3, rate: 10, since } })).status, 400, "more than 0.09% a day: not even read as a change");
  assert.deepEqual((await push({ do: "late", late: { days: 3, rate: 5, since } })).data.took, ["new"]);
  assert.deepEqual((await ledger()).late, { days: 3, rate: 5, since });
  assert.deepEqual((await push({ do: "late", late: { days: 3, rate: 5, since: since + 5 } })).data.took, ["nothing"], "the same from a second phone: once");
  // today's dinner: nothing on it yet, and the mail says by when
  assert.equal((await reminding(id, key, { member: "w", to: "wang@example.com", lang: "zh" }, steve.headers)).status, 200);
  assert.match(String((await mailsSent())[0].text), /^Hi 小王，周末的账还有 \$10\.00 没转给我，方便的时候转一下就好，谢谢！\n最晚 (\d+年)?\d+月\d+日 转，不加利息。\n/);
  // a payment keeps what was paid on top of it, never more than the sum itself
  assert.equal((await push({ do: "transfer", transfer: { id: "p1", at: since, from: "w", to: "s", amount: 1000, late: 1001 } })).status, 400);
  assert.deepEqual((await push({ do: "transfer", transfer: { id: "p1", at: since, from: "w", to: "s", amount: 1000, late: 3 } })).data.took, ["new"]);
  assert.equal(((await ledger()).entries.find((e) => e.id === "p1") as { late?: number }).late, 3);
  // and one from ten days ago: a week late
  const old = await make();
  const tenDaysAgo = Date.now() - 10 * 86_400_000;
  await call("POST", `/ledgers/${old.id}/changes`, old.key, {
    changes: [
      { id: `d-${randomUUID()}`, at: tenDaysAgo, change: { do: "expense", expense: { kind: "expense", id: "e1", at: tenDaysAgo, payer: "s", amount: 30_000, note: "火锅", split: { how: "equal", among: ["s", "w", "m"] }, rot: 0 } } },
      { id: `l-${randomUUID()}`, at: tenDaysAgo, change: { do: "late", late: { days: 3, rate: 5, since: tenDaysAgo } } },
    ],
  });
  assert.equal((await call("PUT", `/me/ledgers/${old.id}`, old.key, { me: "s" }, steve.headers)).status, 200);
  assert.equal((await reminding(old.id, old.key, { member: "m", to: "mei@example.com", lang: "zh" }, steve.headers)).status, 200);
  assert.ok(String((await mailsSent())[0].text).startsWith("Hi 阿美，周末的账还有 $100.35 没转给我，方便的时候转一下就好，谢谢！\n里面有利息 $0.35（晚了 7 天），每过一天会再多一点。\n"), "$100.00 a week late: 35 cents on it");
});

test("催一下 by mail: who may, and about whom", async () => {
  const { id, key, steve } = await owing();
  const ask = { member: "w", to: "wang@example.com", lang: "zh" };
  assert.deepEqual(await reminding(id, key, ask, {}), { status: 401, data: { error: "signin" } }, "signed in");
  assert.deepEqual(await reminding(id, newKey(), ask, steve.headers), { status: 403, data: { error: "key" } }, "with the ledger's key");
  assert.deepEqual(await reminding(id, await viewKeyOf(key), ask, steve.headers), { status: 403, data: { error: "key" } }, "its 查看链接's isn't enough");
  for (const bad of [{ ...ask, member: undefined }, { ...ask, member: "w w" }, { ...ask, to: "wang" }, { ...ask, to: "wang@example" }, { ...ask, to: undefined }, { ...ask, lang: "fr" }]) assert.deepEqual(await reminding(id, key, bad, steve.headers), { status: 400, data: { error: "bad" } }, JSON.stringify(bad));
  const [stranger] = circle("Stranger");
  assert.deepEqual(await reminding(id, key, ask, stranger.headers), { status: 409, data: { error: "me" } }, "an account that hasn't said who it is in the ledger");
  assert.deepEqual(await reminding(id, key, { ...ask, member: "s" }, steve.headers), { status: 409, data: { error: "settled" } }, "Steve owes himself nothing");
  assert.deepEqual(await reminding(id, key, { ...ask, member: "nobody" }, steve.headers), { status: 409, data: { error: "settled" } }, "nor does someone not in it");
  const [wang] = circle("Wang");
  assert.equal((await call("PUT", `/me/ledgers/${id}`, key, { me: "w" }, wang.headers)).status, 200);
  assert.deepEqual(await reminding(id, key, { ...ask, member: "m" }, wang.headers), { status: 409, data: { error: "settled" } }, "阿美 owes 小王 nothing: what she owes is Steve's to remind her of");
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [{ id: `t-${randomUUID()}`, at: Date.now(), change: { do: "transfer", transfer: { id: "paid-w", at: Date.now(), from: "w", to: "s", amount: 1000 } } }] });
  assert.deepEqual(await reminding(id, key, ask, steve.headers), { status: 409, data: { error: "settled" } }, "小王 has paid: nothing to remind him of");
  assert.deepEqual(await mailsSent(), [], "(none of those went)");
  assert.deepEqual(await reminding(newId(), key, ask, steve.headers), { status: 404, data: { error: "gone" } }, "a ledger that isn't there");
});

test("催一下 by mail: the day's allowances, and what didn't go out gives back what it took", async () => {
  await mailsSent();
  const { id, key, steve } = await owing();
  // (addresses of this test's own: an address's count is the day's, whichever test sent to it)
  const tag = randomUUID().slice(0, 8);
  const ask = { member: "w", to: `wang-${tag}@example.com`, lang: "zh" };
  await doorIs("full");
  assert.deepEqual(await reminding(id, key, ask, steve.headers), { status: 429, data: { error: "today" } }, "the site's reminders for today are used up");
  await doorIs("full", 3_600_000);
  const told = (await reminding(id, key, ask, steve.headers)) as { status: number; data: { error?: string; in?: number } };
  assert.deepEqual([told.status, told.data.error], [429, "today"]);
  assert.ok(told.data.in! > 3_500_000 && told.data.in! <= 3_600_000, "and in how long there are more");
  await doorIs("down");
  assert.deepEqual(await reminding(id, key, ask, steve.headers), { status: 503, data: { error: "mail" } }, "the mail didn't go out");
  await doorIs("open");
  assert.deepEqual(await reminding(id, key, { ...ask, to: "wang@refused.example" }, steve.headers), { status: 400, data: { error: "to" } }, "an address the site doesn't mail");
  assert.equal((await reminding(id, key, ask, steve.headers)).status, 200, "none of those used 小王's one a day");
  assert.equal((await mailsSent()).length, 1);
  // an address gets three a day, from anyone
  const [amy] = circle("Amy");
  for (let i = 0; i < 2; i++) {
    const other = await owing();
    assert.equal((await reminding(other.id, other.key, ask, other.steve.headers)).status, 200, `小王's address, the ${i + 2}th today`);
  }
  const fourth = await owing();
  assert.deepEqual(await reminding(fourth.id, fourth.key, ask, fourth.steve.headers), { status: 429, data: { error: "limit" } }, "a fourth to that address today: no");
  assert.equal((await reminding(fourth.id, fourth.key, { ...ask, to: `wang2-${tag}@example.com` }, fourth.steve.headers)).status, 200, "and it didn't use up 小王's one a day in that ledger");
  // an account sends twenty a day
  const many: { id: string; key: string }[] = [];
  for (let i = 0; i < 11; i++) {
    const one = await make();
    await call("POST", `/ledgers/${one.id}/changes`, one.key, { changes: [expense("e1")] });
    assert.equal((await call("PUT", `/me/ledgers/${one.id}`, one.key, { me: "s" }, amy.headers)).status, 200);
    many.push(one);
  }
  let sent = 0;
  for (const one of many) {
    for (const member of ["w", "m"]) {
      const got = await reminding(one.id, one.key, { member, to: `a${sent}-${tag}@example.com`, lang: "zh" }, amy.headers);
      assert.equal(got.status, sent < 20 ? 200 : 429, `the ${sent + 1}th from one account`);
      if (sent >= 20) assert.deepEqual(got.data, { error: "limit" });
      sent++;
    }
  }
  assert.equal((await mailsSent()).length, 23, "three to 小王's address, one to another, and Amy's twenty");
});

/** 提醒所有还没转的人: several asked for at once, and what came of each. */
const remindingAll = (id: string, key: string | null, body: unknown, headers: Record<string, string>) => call<RemindedAll>("POST", `/ledgers/${id}/remind`, key, body, headers);
/**
 * A dinner of four that Steve started ("s"; an account of its own, which holds the owner's key), and 小王 ("w") is in with another account:
 * 阿美 ("m") owes Steve $20, and Jason ("j") owes Steve $10 and 小王 $10. Everyone's address is this ledger's own.
 */
async function dinner(started = true) {
  const id = newId();
  const key = newKey();
  const owner = newKey();
  const [steve, wang] = circle("Steve", "Wang");
  const members = [...three, { id: "j", name: "Jason" }];
  const paid = (payer: string, amount: number, among: string[], e: string) => ({ id: `c${++n}-${randomUUID()}`, at: Date.now(), change: { do: "expense", expense: { kind: "expense", id: e, at: Date.now(), payer, amount, note: "", split: { how: "equal", among }, rot: 0 } } });
  assert.equal((await call("POST", "/ledgers", key, { id, name: "圣诞大餐", currency: "CAD", members }, { [OWNER_HEADER]: owner, ...(started ? steve.headers : someone()) })).status, 201);
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [paid("s", 4000, ["s", "w", "m", "j"], "e1"), paid("w", 2000, ["m", "j"], "e2"), { id: `pay-${randomUUID()}`, at: Date.now(), change: { do: "pay", member: "w", pay: "wang@example.com" } }] });
  assert.equal((await call("PUT", `/me/ledgers/${id}`, key, { me: "s" }, steve.headers)).status, 200);
  assert.equal((await call("PUT", `/me/ledgers/${id}`, key, { me: "w" }, wang.headers)).status, 200);
  const to = (member: string) => `${member}-${id}@example.com`.toLowerCase();
  return { id, key, steve, wang, to, ask: (...who: string[]) => ({ people: who.map((member) => ({ member, to: to(member) })), lang: "zh" }) };
}

test("提醒所有还没转的人: whoever started the ledger reminds everyone in one go, a mail each with all of theirs", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve, to, ask } = await dinner();
  assert.deepEqual(await remindingAll(id, key, ask("m", "j"), steve.headers), { status: 200, data: { reminded: { m: "sent", j: "sent" } } });
  const mails = await mailsSent();
  const by = "\n\n这封邮件是 Steve 用 changle.ca 的两清发给你的，直接回复就能联系到 Steve。";
  const same = { app: "split", by: steve.id, subject: "圣诞大餐的账", lang: "zh" };
  // (each with the 查看链接 that opens on what is theirs)
  const view = await viewKeyOf(key);
  const link = (who: string) => `https://changle.ca/split/${id}#v=${view}&as=${who}`;
  assert.deepEqual(mails, [
    { ...same, to: to("m"), link: link("m"), text: `Hi 阿美，圣诞大餐的账还有 $20.00 没转给我，方便的时候转一下就好，谢谢！${by}` },
    { ...same, to: to("j"), link: link("j"), text: `Hi Jason，圣诞大餐的账还有 2 笔没转，一共 $20.00，方便的时候转一下就好，谢谢！\n转给 Steve $10.00\n转给 小王 $10.00（收款方式：wang@example.com）${by}` },
  ]);
  // (a second time that day, by either way of asking: no; and it is each person's own)
  assert.deepEqual(await remindingAll(id, key, ask("m", "j"), steve.headers), { status: 200, data: { reminded: { m: "again", j: "again" } } });
  assert.deepEqual(await reminding(id, key, { member: "m", to: to("m"), lang: "zh" }, steve.headers), { status: 429, data: { error: "again" } });
  assert.deepEqual(await mailsSent(), []);
  // one of Jason's two is paid: the mail is about the other
  const next = await dinner();
  await call("POST", `/ledgers/${next.id}/changes`, next.key, { changes: [{ id: `t-${randomUUID()}`, at: Date.now(), change: { do: "transfer", transfer: { id: "paid-j", at: Date.now(), from: "j", to: "s", amount: 1000 } } }] });
  assert.deepEqual((await remindingAll(next.id, next.key, next.ask("j"), next.steve.headers)).data, { reminded: { j: "sent" } });
  assert.equal((await mailsSent())[0].text, `Hi Jason，圣诞大餐的账还有 $10.00 没转给 小王，方便的时候转一下就好，谢谢！\n小王的收款方式：wang@example.com${by}`);
});

test("提醒所有还没转的人: anyone else reminds those who owe them, and nobody the money isn't due from", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve, wang, ask } = await dinner();
  // 小王 is owed by Jason alone, and Jason's mail says that one only
  assert.deepEqual((await remindingAll(id, key, ask("m", "j", "s", "nobody"), wang.headers)).data, { reminded: { m: "settled", j: "sent", s: "settled", nobody: "settled" } });
  const [mail, ...more] = await mailsSent();
  assert.equal(more.length, 0);
  assert.match(String(mail.text), /^Hi Jason，圣诞大餐的账还有 \$10\.00 没转给我，/);
  // the ledger isn't this Steve's own: somebody else started it
  const other = await dinner(false);
  assert.deepEqual((await remindingAll(other.id, other.key, other.ask("m", "j"), other.steve.headers)).data, { reminded: { m: "sent", j: "sent" } });
  assert.deepEqual((await mailsSent()).map((m) => String(m.text).split("，")[1]), ["圣诞大餐的账还有 $20.00 没转给我", "圣诞大餐的账还有 $10.00 没转给我"], "what is due to him, and not Jason's to 小王");
  // all through 小王 (都转给一个人): he has to be paid before he passes Steve's on
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [{ id: `h-${randomUUID()}`, at: Date.now(), change: { do: "hub", member: "w" } }] });
  assert.deepEqual((await remindingAll(id, key, ask("w", "m"), steve.headers)).data, { reminded: { w: "settled", m: "sent" } });
  assert.match(String((await mailsSent())[0].text), /^Hi 阿美，圣诞大餐的账还有 \$20\.00 没转给 小王，/);
  // and who may ask at all
  const body = ask("m", "j");
  assert.deepEqual(await remindingAll(id, key, body, {}), { status: 401, data: { error: "signin" } });
  assert.deepEqual(await remindingAll(id, newKey(), body, steve.headers), { status: 403, data: { error: "key" } });
  assert.deepEqual(await remindingAll(id, key, body, circle("Stranger")[0].headers), { status: 409, data: { error: "me" } });
  const m = { member: "m", to: "mei@example.com" };
  for (const people of [[], [m, m], [m, null], [{ ...m, to: "mei" }], [{ to: m.to }], "m", null, Array.from({ length: 31 }, (_, i) => ({ member: `p${i}`, to: m.to }))]) assert.deepEqual(await remindingAll(id, key, { people, lang: "zh" }, steve.headers), { status: 400, data: { error: "bad" } }, JSON.stringify(people)?.slice(0, 60));
  assert.deepEqual(await remindingAll(id, key, { ...body, lang: "fr" }, steve.headers), { status: 400, data: { error: "bad" } });
  assert.deepEqual(await mailsSent(), []);
});

test("提醒所有还没转的人: one that didn't go is tried again, and what didn't go out can go later", async () => {
  await mailsSent();
  const { id, key, steve, to, ask } = await dinner();
  await doorIs("full");
  assert.deepEqual((await remindingAll(id, key, ask("m", "j"), steve.headers)).data, { reminded: { m: "today", j: "today" } }, "the site's mails for today are used up");
  await doorIs("full", 1_800_000);
  const told = (await remindingAll(id, key, ask("m", "j"), steve.headers)).data;
  assert.deepEqual(told.reminded, { m: "today", j: "today" });
  assert.ok(told.in! > 1_700_000 && told.in! <= 1_800_000, "and in how long there are more");
  await doorIs("down");
  assert.deepEqual((await remindingAll(id, key, ask("m", "j"), steve.headers)).data, { reminded: { m: "mail", j: "mail" } }, "nothing takes them");
  await doorIs("open");
  assert.deepEqual((await remindingAll(id, key, { ...ask("m"), people: [{ member: "m", to: "mei@refused.example" }] }, steve.headers)).data, { reminded: { m: "to" } }, "an address the site doesn't mail");
  await doorIs("once");
  assert.deepEqual((await remindingAll(id, key, ask("m", "j"), steve.headers)).data, { reminded: { m: "sent", j: "sent" } }, "the first didn't go the first time: once more, and none of that used up anybody's one a day");
  assert.deepEqual((await mailsSent()).map((mail) => mail.to), [to("j"), to("m")]);
  // past the account's twenty a day: said of those past it, and the rest have gone
  const all: Record<string, string>[] = [];
  for (let i = 0; i < 10; i++) {
    const one = await dinner();
    assert.equal((await call("PUT", `/me/ledgers/${one.id}`, one.key, { me: "s" }, steve.headers)).status, 200);
    all.push((await remindingAll(one.id, one.key, one.ask("m", "j"), steve.headers)).data.reminded);
  }
  assert.deepEqual(all, [...Array.from({ length: 9 }, () => ({ m: "sent", j: "sent" })), { m: "limit", j: "limit" }], "two before, and eighteen now");
});

/** 收到钱，发邮件谢谢: "I got this payment", the account's people, and its thank-yous sent as if `later` ms had gone by. */
const thanking = (id: string, key: string | null, body: unknown, headers: Record<string, string>) => call<Thanking>("POST", `/ledgers/${id}/thank`, key, body, headers);
const thanksIn = async (id: string, headers: Record<string, string>) => Object.fromEntries(Object.entries((await call<Thanks>("GET", `/ledgers/${id}/thank`, null, undefined, headers)).data.thanks).map(([t, { state }]) => [t, state]));
const people = (body: unknown, headers: Record<string, string>) => call<MyPeople>("PUT", "/me/people", null, body, headers);
/** Emails written down for people of a ledger: 小王 is "w" in it, 阿美 "m", Steve "s". */
const book = (ledger: string, emails: Record<string, string>) => Object.entries(emails).map(([name, email]) => ({ ledger, member: { 小王: "w", 阿美: "m", Steve: "s" }[name] ?? "x", name, email }));
const sendAsOf = async (account: string, later: number) => (await call<{ due: number }>("POST", "/test/thanks", null, { account, at: Date.now() + later })).data.due;
const paying = (id: string, key: string, transfer: Record<string, unknown>) => call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [{ id: `t-${randomUUID()}`, at: Date.now(), change: { do: "transfer", transfer: { at: Date.now(), to: "s", amount: 1000, ...transfer } } }] });
const changing = (id: string, key: string, change: unknown) => call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [{ id: `t-${randomUUID()}`, at: Date.now(), change }] });

test("大家的邮箱: written down in the account, for it alone", async () => {
  const [amy, bob] = circle("Amy", "Bob");
  const mine = (headers: Record<string, string>) => call<MyPeople>("GET", "/me/people", null, undefined, headers);
  assert.deepEqual(await mine({}), { status: 401, data: { error: "signin" } });
  assert.deepEqual(await people({ people: [] }, {}), { status: 401, data: { error: "signin" } });
  assert.deepEqual(await mine(amy.headers), { status: 200, data: { people: [], on: true } });
  const wang = { ledger: "ledger-one", member: "w", name: "小王", email: "wang@example.com" };
  const mei = { ledger: "ledger-one", member: "m", name: "阿美", email: "mei@example.com" };
  assert.deepEqual(await people({ people: [{ ...wang, name: " 小王 ", email: " Wang@Example.com " }, mei] }, amy.headers), { status: 200, data: { people: [mei, wang], on: true } });
  assert.deepEqual((await people({ on: false }, amy.headers)).data, { people: [mei, wang], on: false }, "the switch alone leaves the people");
  assert.deepEqual((await people({ people: [{ ...wang, email: "" }], on: true }, amy.headers)).data, { people: [mei], on: true }, "an empty email takes one away");
  assert.deepEqual((await mine(bob.headers)).data, { people: [], on: true }, "nobody else's account has them");
  for (const bad of [{ people: "小王" }, { people: [{ name: "小王", email: "" }] }, { people: [{ ...wang, name: " " }] }, { people: [{ ...wang, email: "wang" }] }, { people: [{ ...wang, member: "w w" }] }, { people: [{ ...wang, ledger: "x" }] }, { people: [null] }, { on: "yes" }, { people: Array.from({ length: 101 }, () => wang) }]) {
    assert.deepEqual(await people(bad, amy.headers), { status: 400, data: { error: "bad" } }, JSON.stringify(bad).slice(0, 60));
  }
  assert.equal((await call("DELETE", "/me/people", null, undefined, amy.headers)).status, 404);
  // no ledger says them, to anyone
  const { id, key, steve } = await owing();
  await people({ people: book(id, { 小王: "wang@example.com" }) }, steve.headers);
  assert.ok(!JSON.stringify((await call("GET", `/ledgers/${id}`, key)).data).includes("example.com"));
});

test("收到钱，发邮件谢谢: two minutes after it is marked, in the server's own words and numbers", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve } = await owing();
  const tag = randomUUID().slice(0, 8);
  await people({ people: book(id, { 小王: `wang-${tag}@example.com`, 阿美: `mei-${tag}@example.com` }) }, steve.headers);
  await paying(id, key, { id: "paid-w", from: "w", late: 35 });
  const asked = await thanking(id, key, { transfer: "paid-w", lang: "zh" }, steve.headers);
  assert.equal(asked.status, 200);
  assert.equal(asked.data.state, "waiting");
  assert.ok(asked.data.in > 119_000 && asked.data.in <= 120_000, `in two minutes (${asked.data.in})`);
  assert.deepEqual(await thanksIn(id, steve.headers), { "paid-w": "waiting" });
  assert.equal(await sendAsOf(steve.id, 60_000), 0, "a minute on: not yet");
  assert.deepEqual(await mailsSent(), []);
  assert.equal(await sendAsOf(steve.id, 121_000), 1);
  assert.deepEqual(await mailsSent(), [
    {
      app: "split",
      to: `wang-${tag}@example.com`,
      by: steve.id,
      subject: "周末：收到了，谢谢！",
      text: "Hi 小王，周末的 $10.35 收到了。\n谢谢！这本账你两清了。\n\n这封邮件是 Steve 用 changle.ca 的两清发给你的，直接回复就能联系到 Steve。",
      lang: "zh",
    },
  ], "what was paid, interest and all; and no link");
  assert.deepEqual(await thanksIn(id, steve.headers), { "paid-w": "sent" });
  assert.equal((await thanking(id, key, { transfer: "paid-w", lang: "zh" }, steve.headers)).data.state, "sent");
  assert.equal(await sendAsOf(steve.id, 600_000), 0, "once");
  // the account's next ledger: 小王 by his name, nothing written down again
  const next = await make();
  await call("POST", `/ledgers/${next.id}/changes`, next.key, { changes: [expense("e1")] });
  assert.equal((await call("PUT", `/me/ledgers/${next.id}`, next.key, { me: "s" }, steve.headers)).status, 200);
  await paying(next.id, next.key, { id: "paid-w", from: "w" });
  assert.equal((await thanking(next.id, next.key, { transfer: "paid-w", lang: "zh" }, steve.headers)).data.state, "waiting");
  await sendAsOf(steve.id, 121_000);
  assert.deepEqual((await mailsSent()).map((m) => m.to), [`wang-${tag}@example.com`]);
  // in English, from someone who still owes some of it
  await paying(id, key, { id: "paid-m", from: "m", amount: 400 });
  assert.equal((await thanking(id, key, { transfer: "paid-m", lang: "en" }, steve.headers)).data.state, "waiting");
  await sendAsOf(steve.id, 121_000);
  const [en] = await mailsSent();
  assert.deepEqual([en.to, en.subject, en.text], [`mei-${tag}@example.com`, "周末: got it, thank you!", "Hi 阿美, your $4.00 for 周末 is here.\nThank you!\n\nSteve sent you this through All Square on changle.ca. Reply to this email to reach Steve."]);
});

test("收到钱，发邮件谢谢: one taken back in time is not thanked for, and the same one marked again is thanked once", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve } = await owing();
  await people({ people: book(id, { 小王: `wang-${randomUUID().slice(0, 8)}@example.com` }) }, steve.headers);
  await paying(id, key, { id: "paid-1", from: "w" });
  await thanking(id, key, { transfer: "paid-1", lang: "zh" }, steve.headers);
  assert.deepEqual((await changing(id, key, { do: "out", entry: "paid-1", at: Date.now() })).data.took, ["new"], "marked by mistake, taken back");
  assert.equal(await sendAsOf(steve.id, 121_000), 1);
  assert.deepEqual(await mailsSent(), [], "nothing goes");
  assert.deepEqual(await thanksIn(id, steve.headers), {}, "and nothing is left of it");
  await paying(id, key, { id: "paid-2", from: "w" });
  await thanking(id, key, { transfer: "paid-2", lang: "zh" }, steve.headers);
  await sendAsOf(steve.id, 121_000);
  assert.equal((await mailsSent()).length, 1, "really paid this time");
  await changing(id, key, { do: "out", entry: "paid-2", at: Date.now() });
  await paying(id, key, { id: "paid-3", from: "w" });
  await thanking(id, key, { transfer: "paid-3", lang: "zh" }, steve.headers);
  await sendAsOf(steve.id, 121_000);
  assert.deepEqual(await mailsSent(), [], "taken back and marked again after it went: not thanked twice");
});

test("收到钱，发邮件谢谢: by hand from the payment itself, at once, switched on or not", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve } = await owing();
  const email = `wang-${randomUUID().slice(0, 8)}@example.com`;
  await paying(id, key, { id: "paid-w", from: "w" });
  assert.deepEqual(await thanking(id, key, { transfer: "paid-w", lang: "zh", hand: true }, steve.headers), { status: 400, data: { error: "to" } }, "no email yet");
  await people({ people: book(id, { 小王: email }), on: false }, steve.headers);
  assert.deepEqual(await thanking(id, key, { transfer: "paid-w", lang: "zh" }, steve.headers), { status: 400, data: { error: "to" } }, "switched off: not by itself");
  assert.equal((await thanking(id, key, { transfer: "paid-w", lang: "zh", hand: true }, steve.headers)).data.state, "sent", "by hand it goes, and has gone when it answers");
  assert.deepEqual((await mailsSent()).map((m) => m.to), [email]);
  assert.equal((await thanking(id, key, { transfer: "paid-w", lang: "zh", hand: true }, steve.headers)).data.state, "sent");
  assert.deepEqual(await mailsSent(), [], "pressed twice: one mail");
  // one waiting by itself goes now when asked for by hand
  await people({ people: book(id, { 阿美: email }), on: true }, steve.headers);
  await paying(id, key, { id: "paid-m", from: "m" });
  await thanking(id, key, { transfer: "paid-m", lang: "zh" }, steve.headers);
  assert.equal((await thanking(id, key, { transfer: "paid-m", lang: "zh", hand: true }, steve.headers)).data.state, "sent");
  assert.equal(await sendAsOf(steve.id, 121_000), 0);
  assert.equal((await mailsSent()).length, 1);
});

test("收到钱，发邮件谢谢: who may, and for what", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve } = await owing();
  const [wang, stranger] = circle("Wang", "Stranger");
  assert.equal((await call("PUT", `/me/ledgers/${id}`, key, { me: "w" }, wang.headers)).status, 200);
  for (const who of [steve, wang, stranger]) await people({ people: book(id, { 小王: "wang@example.com", Steve: "steve@example.com" }) }, who.headers);
  await paying(id, key, { id: "paid-w", from: "w" });
  const ask = { transfer: "paid-w", lang: "zh" };
  assert.deepEqual(await thanking(id, key, ask, {}), { status: 401, data: { error: "signin" } }, "signed in");
  assert.deepEqual(await call("GET", `/ledgers/${id}/thank`, null), { status: 401, data: { error: "signin" } });
  assert.deepEqual(await thanking(id, newKey(), ask, steve.headers), { status: 403, data: { error: "key" } }, "with the ledger's key");
  assert.deepEqual(await thanking(id, await viewKeyOf(key), ask, steve.headers), { status: 403, data: { error: "key" } }, "its 查看链接's isn't enough");
  for (const bad of [{ lang: "zh" }, { transfer: "a b", lang: "zh" }, { transfer: "paid-w" }, { transfer: "paid-w", lang: "fr" }, { ...ask, hand: "yes" }]) assert.deepEqual(await thanking(id, key, bad, steve.headers), { status: 400, data: { error: "bad" } }, JSON.stringify(bad));
  assert.deepEqual(await thanking(id, key, ask, stranger.headers), { status: 409, data: { error: "me" } }, "an account that hasn't said who it is in the ledger");
  assert.deepEqual(await thanking(id, key, ask, wang.headers), { status: 409, data: { error: "settled" } }, "whoever paid doesn't thank themselves");
  assert.deepEqual(await thanking(id, key, { ...ask, transfer: "e1" }, steve.headers), { status: 409, data: { error: "settled" } }, "an expense is no payment");
  assert.deepEqual(await thanking(id, key, { ...ask, transfer: "paid-x" }, steve.headers), { status: 409, data: { error: "settled" } }, "nor is one that isn't there");
  await paying(id, key, { id: "moved-m", from: "m", moved: { to: newId(), name: "圣诞", as: "carry-1" } });
  assert.deepEqual(await thanking(id, key, { ...ask, transfer: "moved-m" }, steve.headers), { status: 409, data: { error: "settled" } }, "nor one taken to another ledger: nobody paid");
  await changing(id, key, { do: "out", entry: "paid-w", at: Date.now() });
  assert.deepEqual(await thanking(id, key, ask, steve.headers), { status: 409, data: { error: "settled" } }, "nor one taken back");
  assert.deepEqual(await thanking(newId(), key, ask, steve.headers), { status: 404, data: { error: "gone" } });
  // an email taken away, or the ledger taken off the account's list, in the two minutes: nothing goes
  await paying(id, key, { id: "paid-w2", from: "w" });
  assert.equal((await thanking(id, key, { ...ask, transfer: "paid-w2" }, steve.headers)).data.state, "waiting");
  await people({ people: book(id, { 小王: "" }) }, steve.headers);
  assert.equal(await sendAsOf(steve.id, 121_000), 1);
  assert.deepEqual(await mailsSent(), []);
  await people({ people: book(id, { 小王: "wang@example.com" }) }, steve.headers);
  assert.equal((await thanking(id, key, { ...ask, transfer: "paid-w2" }, steve.headers)).data.state, "waiting");
  assert.equal((await call("DELETE", `/me/ledgers/${id}`, null, undefined, steve.headers)).status, 200);
  await sendAsOf(steve.id, 121_000);
  assert.deepEqual(await mailsSent(), []);
});

test("收到钱，发邮件谢谢: a day's mails used up goes the next day; a door that doesn't answer is tried again; and all of it goes with the account", async () => {
  await mailsSent();
  const { id, key, steve } = await owing();
  const tag = randomUUID().slice(0, 8);
  await people({ people: book(id, { 小王: `wang-${tag}@example.com`, 阿美: "mei@refused.example" }) }, steve.headers);
  await paying(id, key, { id: "paid-w", from: "w" });
  await paying(id, key, { id: "paid-m", from: "m" });
  await doorIs("down");
  await thanking(id, key, { transfer: "paid-w", lang: "zh" }, steve.headers);
  await sendAsOf(steve.id, 121_000);
  assert.deepEqual(await thanksIn(id, steve.headers), { "paid-w": "waiting" }, "nothing answered: tried again");
  await doorIs("full");
  assert.equal(await sendAsOf(steve.id, 121_000), 0, "(not at once)");
  assert.equal(await sendAsOf(steve.id, 730_000), 1);
  assert.deepEqual(await thanksIn(id, steve.headers), { "paid-w": "later" }, "today's are used up: tomorrow");
  await doorIs("open");
  assert.equal(await sendAsOf(steve.id, 25 * 3_600_000), 1);
  assert.deepEqual((await mailsSent()).map((m) => m.to), [`wang-${tag}@example.com`]);
  assert.equal((await thanking(id, key, { transfer: "paid-m", lang: "zh", hand: true }, steve.headers)).data.state, "failed", "an address the site doesn't mail");
  assert.deepEqual(await thanksIn(id, steve.headers), { "paid-w": "sent", "paid-m": "failed" });
  // one address gets five a day from anyone; the sixth goes the next day, and it takes nobody else's place
  for (let i = 0; i < 5; i++) {
    const other = await owing();
    await people({ people: book(other.id, { 小王: `wang-${tag}@example.com` }) }, other.steve.headers);
    await paying(other.id, other.key, { id: "paid-w", from: "w" });
    assert.equal((await thanking(other.id, other.key, { transfer: "paid-w", lang: "zh", hand: true }, other.steve.headers)).data.state, i < 4 ? "sent" : "later", `to that address, the ${i + 2}th today`);
  }
  assert.equal((await mailsSent()).length, 4);
  // the door says when it has more: then, the same day (unless that is in the night)
  await people({ people: book(id, { 阿美: `mei-${tag}@example.com` }) }, steve.headers);
  await paying(id, key, { id: "paid-m5", from: "m", amount: 500 });
  await doorIs("full", 1_800_000);
  const now = Date.now();
  const soon = (await thanking(id, key, { transfer: "paid-m5", lang: "zh", hand: true }, steve.headers)).data;
  assert.equal(soon.state, "later");
  assert.ok(Math.abs(soon.in - (later(now, now + 1_800_000) - now)) < 10_000, `in ${soon.in} ms`);
  await doorIs("open");
  // the account deleted: its people go, and what was still to go
  await paying(id, key, { id: "paid-w9", from: "w", amount: 5 });
  assert.equal((await thanking(id, key, { transfer: "paid-w9", lang: "zh" }, steve.headers)).data.state, "waiting");
  assert.equal((await call("POST", "/test/account-gone", null, undefined, steve.headers)).status, 200);
  assert.deepEqual((await call<MyPeople>("GET", "/me/people", null, undefined, steve.headers)).data, { people: [], on: true });
  assert.deepEqual(await thanksIn(id, steve.headers), {});
  assert.equal(await sendAsOf(steve.id, 121_000), 0);
  assert.deepEqual(await mailsSent(), []);
});

/** 过几天没转，自动提醒一次: switched on or off, how it stands, and the day's look as if it were eleven in the morning so many days from now (and some minutes). */
const auto = (id: string, key: string | null, body: unknown, headers: Record<string, string>) => call<AutoReminds>("PUT", `/ledgers/${id}/auto`, key, body, headers);
const autoIn = async (id: string, headers: Record<string, string>) => (await call<AutoReminds>("GET", `/ledgers/${id}/auto`, null, undefined, headers)).data;
const eleven = (days: number, minutes = 0) => autoTime(bcDay(Date.now()) + days) + minutes * 60_000;
const lookAt = async (account: string, at: number) => (await call<{ looked: number }>("POST", "/test/thanks", null, { account, at })).data.looked;
/** A day so many days from now, as a mail says it. */
const dayOn = (days: number) => {
  const day = new Date((bcDay(Date.now()) + days) * 86_400_000).toISOString().slice(0, 10);
  return dayName(day, "zh", Number(day.slice(0, 4)), true);
};
const three_days = { days: 3, lang: "zh", skip: [] as string[] };
/** The dinner, with an email for 阿美 and Jason (or for those named). */
async function mailed(who = ["m", "j"]) {
  const d = await dinner();
  await people({ people: who.map((member) => ({ ledger: d.id, member, name: member === "m" ? "阿美" : "Jason", email: d.to(member) })) }, d.steve.headers);
  return d;
}

/** Another one the same account starts: 小王 and 阿美 owe Steve $10 each, and 阿美's email is known by her name. */
async function dinnerOf(steve: { headers: Record<string, string> }, at = Date.now()) {
  const [id, key, owner] = [newId(), newKey(), newKey()];
  assert.equal((await call("POST", "/ledgers", key, { id, name: "周末", currency: "CAD", members: three }, { [OWNER_HEADER]: owner, ...steve.headers })).status, 201);
  await changing(id, key, { do: "expense", expense: { kind: "expense", id: "e1", at, payer: "s", amount: 3000, note: "晚饭", split: { how: "equal", among: ["s", "w", "m"] }, rot: 0 } });
  assert.equal((await call("PUT", `/me/ledgers/${id}`, key, { me: "s" }, steve.headers)).status, 200);
  return { id, key, owner };
}

test("过几天没转，自动提醒一次: off until it is switched on; then the account is told the day before, and each is reminded once", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve, to } = await mailed();
  assert.deepEqual(await call("GET", `/ledgers/${id}/auto`, null, undefined, steve.headers), { status: 200, data: { days: null, skip: [], marks: {} } });
  assert.equal(await lookAt(steve.id, eleven(30)), 0, "off: nothing is looked at");
  assert.deepEqual(await auto(id, key, three_days, steve.headers), { status: 200, data: { days: 3, skip: [], marks: {} } });
  assert.equal(await lookAt(steve.id, eleven(1)), 1);
  assert.deepEqual(await mailsSent(), [], "the day after the dinner: nothing");
  assert.equal(await lookAt(steve.id, eleven(1, 30)), 0, "once a day");
  await lookAt(steve.id, eleven(2));
  assert.deepEqual(await mailsSent(), [
    {
      app: "split",
      to: "self",
      by: steve.id,
      subject: "圣诞大餐：明天自动提醒还没转的人",
      text: `明天（${dayOn(3)}）上午 11 点，网站自动提醒：\n\n阿美 $20.00，发到 ${to("m")}\nJason $20.00（转给 你、小王），发到 ${to("j")}\n\n谁已经转了，打开账本勾一下，就不发了。\n不想自动提醒了，在「结清」里关掉就行。`,
      link: `https://changle.ca/split/${id}#settle`,
      lang: "zh",
    },
  ], "the day before: the account, at its own address, with no key in the link");
  assert.deepEqual(Object.keys((await autoIn(id, steve.headers)).marks), ["m", "j"]);
  await lookAt(steve.id, eleven(3, 1));
  const by = "\n\n过了 3 天还没转，两清替 Steve 自动提醒一次。\n已经转了的话，直接回复告诉 Steve 一声就好。";
  const same = { app: "split", by: steve.id, subject: "圣诞大餐的账", lang: "zh" };
  // (each with the 查看链接 that opens on what is theirs)
  const view = await viewKeyOf(key);
  const link = (who: string) => `https://changle.ca/split/${id}#v=${view}&as=${who}`;
  assert.deepEqual(await mailsSent(), [
    { ...same, to: to("m"), link: link("m"), text: `Hi 阿美，圣诞大餐的账还有 $20.00 没转给我，方便的时候转一下就好，谢谢！${by}` },
    { ...same, to: to("j"), link: link("j"), text: `Hi Jason，圣诞大餐的账还有 2 笔没转，一共 $20.00，方便的时候转一下就好，谢谢！\n转给 Steve $10.00\n转给 小王 $10.00（收款方式：wang@example.com）${by}` },
  ], "what a reminder by hand says, but for its end");
  const { marks } = await autoIn(id, steve.headers);
  assert.deepEqual([marks.m, marks.j], [{ told: eleven(2), self: eleven(3, 1) }, { told: eleven(2), self: eleven(3, 1) }]);
  for (const days of [4, 5, 9]) assert.equal(await lookAt(steve.id, eleven(days)), 1);
  assert.deepEqual(await mailsSent(), [], "once each, however long they take");
  // off, and nothing is looked at; on again: afresh. The page says they are due now, so no mail tells the account
  assert.deepEqual((await auto(id, key, { days: 0 }, steve.headers)).data.days, null);
  assert.equal(await lookAt(steve.id, eleven(12)), 0);
  assert.deepEqual(await mailsSent(), []);
});

test("过几天没转，自动提醒一次: whoever was ticked meanwhile isn't reminded; nor one left out, nor one reminded by hand a moment ago", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve, to } = await mailed();
  await auto(id, key, three_days, steve.headers);
  await lookAt(steve.id, eleven(2));
  assert.equal((await mailsSent()).length, 1);
  await paying(id, key, { id: "paid-m", from: "m", amount: 2000 });
  await lookAt(steve.id, eleven(3));
  assert.deepEqual((await mailsSent()).map((m) => m.to), [to("j")], "阿美 was ticked the evening before");
  // left out: neither told of nor reminded; let in again: told of first
  const next = await mailed();
  assert.deepEqual((await auto(next.id, next.key, { ...three_days, skip: ["m", "m"] }, next.steve.headers)).data, { days: 3, skip: ["m"], marks: {} });
  await lookAt(next.steve.id, eleven(2));
  assert.ok(!String((await mailsSent())[0].text).includes("阿美"));
  await lookAt(next.steve.id, eleven(3));
  assert.deepEqual((await mailsSent()).map((m) => m.to), [next.to("j")]);
  // an old bill, switched on today: the page has just named them, so they go tomorrow; by hand first, and it waits three days from that
  const old = await dinnerOf(steve, Date.now() - 20 * 86_400_000);
  await people({ people: [{ ledger: old.id, member: "w", name: "小王", email: to("wang") }] }, steve.headers);
  await auto(id, key, { days: 0 }, steve.headers);
  const justNow = (at?: number) => Math.abs((at ?? 0) - Date.now()) < 5000;
  assert.deepEqual(Object.keys((await auto(old.id, old.key, { ...three_days, skip: ["w"] }, steve.headers)).data.marks), ["m"], "whoever is left out isn't told of");
  const on = (await auto(old.id, old.key, three_days, steve.headers)).data;
  assert.ok(["m", "w"].every((m) => justNow(on.marks[m]?.told)), "told by the page");
  assert.deepEqual((await remindingAll(old.id, old.key, { people: [{ member: "m", to: to("mei") }], lang: "zh" }, steve.headers)).data, { reminded: { m: "sent" } });
  await mailsSent();
  assert.ok(justNow((await autoIn(old.id, steve.headers)).marks.m.hand), "a reminder by hand is known of");
  await lookAt(steve.id, eleven(1));
  const [wang, ...more] = await mailsSent();
  assert.deepEqual([wang.to, more], [to("wang"), []]);
  assert.match(String(wang.text), /过了 21 天还没转/, "as many days as it has been");
  await lookAt(steve.id, eleven(2));
  assert.deepEqual((await mailsSent()).map((m) => [m.to, String(m.text).split("\n\n")[1]]), [["self", `阿美 $10.00，发到 ${to("m")}`]], "(her address, known by her name from another ledger, is said)");
  await lookAt(steve.id, eleven(3));
  assert.deepEqual((await mailsSent()).map((m) => m.to), [to("m")]);
  // both have had theirs. Off, and on again: afresh. The page has named 小王 again; 阿美 was reminded by hand today, so hers is a mail's to tell of
  await auto(old.id, old.key, { days: 0 }, steve.headers);
  const { marks } = (await auto(old.id, old.key, three_days, steve.headers)).data;
  assert.ok(justNow(marks.w.told) && marks.w.self === undefined && Object.keys(marks.m).join() === "hand", JSON.stringify(marks));
});

test("过几天没转，自动提醒一次: no email yet, one there is no sending to, a day's mails used up, and a door that doesn't answer", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve, to } = await mailed(["m"]);
  const write = (member: string, email: string) => people({ people: [{ ledger: id, member, name: member === "m" ? "阿美" : "Jason", email }] }, steve.headers);
  await write("m", "mei@refused.example");
  await auto(id, key, { ...three_days, lang: "en" }, steve.headers);
  await lookAt(steve.id, eleven(2));
  assert.equal(String((await mailsSent())[0].text).split("\n\n")[1], "阿美: $20.00, at mei@refused.example\nJason: $20.00 (to you, 小王), no email yet: add one and it can go");
  await lookAt(steve.id, eleven(3));
  assert.deepEqual(await mailsSent(), []);
  assert.deepEqual((await autoIn(id, steve.headers)).marks, { m: { told: eleven(2), no: eleven(3) }, j: { told: eleven(2) } }, "that address is no good: not tried again");
  await lookAt(steve.id, eleven(4));
  // an email for each of them now: at the next look
  await write("m", to("m"));
  await write("j", to("j"));
  assert.deepEqual((await autoIn(id, steve.headers)).marks.m, { told: eleven(2) });
  // the day's mails used up: the first after five in the afternoon, when the day's allowance is new
  await doorIs("full");
  await lookAt(steve.id, eleven(5));
  await doorIs("open");
  assert.equal(await lookAt(steve.id, eleven(5, 5 * 60)), 0);
  // (one of the two doesn't get an answer: it alone is tried again, ten minutes later)
  await doorIs("once");
  assert.equal(await lookAt(steve.id, eleven(5, 6 * 60 + 6)), 1);
  assert.deepEqual((await mailsSent()).map((m) => m.to), [to("j")]);
  assert.equal(await lookAt(steve.id, eleven(5, 6 * 60 + 15)), 0);
  assert.equal(await lookAt(steve.id, eleven(5, 6 * 60 + 17)), 1);
  const [mei, ...more] = await mailsSent();
  assert.deepEqual([mei.to, more], [to("m"), []]);
  assert.match(String(mei.text), /It's been 5 days, so All Square on changle\.ca sent this for Steve by itself, just once\.\nAlready paid\? Reply to this email and let Steve know\.$/);
  // the account couldn't be told: nobody is reminded the next day either, but the day after it has been
  const next = await mailed();
  await auto(next.id, next.key, three_days, next.steve.headers);
  await doorIs("full");
  await lookAt(next.steve.id, eleven(2));
  await lookAt(next.steve.id, eleven(2, 6 * 60 + 6));
  await doorIs("open");
  await lookAt(next.steve.id, eleven(3));
  assert.deepEqual((await mailsSent()).map((m) => m.to), ["self"]);
  await lookAt(next.steve.id, eleven(4));
  assert.deepEqual((await mailsSent()).map((m) => m.to), [next.to("m"), next.to("j")]);
  // and when the door says it has more the same day: then
  const third = await mailed();
  await auto(third.id, third.key, three_days, third.steve.headers);
  await doorIs("full", eleven(2, 2 * 60) - Date.now());
  await lookAt(third.steve.id, eleven(2));
  await doorIs("open");
  assert.deepEqual([await lookAt(third.steve.id, eleven(2, 2 * 60 - 1)), await lookAt(third.steve.id, eleven(2, 2 * 60 + 1))], [0, 1]);
  assert.deepEqual((await mailsSent()).map((m) => m.to), ["self"]);
});

test("过几天没转，自动提醒一次: who may, for whom, and where it stops", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve, wang, to } = await mailed();
  assert.deepEqual(await auto(id, key, three_days, {}), { status: 401, data: { error: "signin" } });
  assert.deepEqual(await call("GET", `/ledgers/${id}/auto`, key), { status: 401, data: { error: "signin" } });
  assert.deepEqual(await auto(id, newKey(), three_days, steve.headers), { status: 403, data: { error: "key" } });
  assert.deepEqual(await auto(id, await viewKeyOf(key), three_days, steve.headers), { status: 403, data: { error: "key" } }, "a 查看链接 isn't enough");
  const [stranger] = circle("Stranger");
  assert.deepEqual(await auto(id, key, three_days, stranger.headers), { status: 409, data: { error: "me" } });
  assert.equal((await call("PUT", `/me/ledgers/${id}`, key, {}, stranger.headers)).status, 200);
  assert.deepEqual(await auto(id, key, three_days, stranger.headers), { status: 409, data: { error: "me" } }, "in their list, and they haven't said who they are in it");
  for (const bad of [{ ...three_days, days: 61 }, { ...three_days, days: 1.5 }, { ...three_days, days: "3" }, { ...three_days, lang: "fr" }, { days: 3, lang: "zh" }, { ...three_days, skip: ["m m"] }, { ...three_days, skip: Array.from({ length: 31 }, (_, i) => `p${i}`) }, null]) {
    assert.deepEqual(await auto(id, key, bad, steve.headers), { status: 400, data: { error: "bad" } }, JSON.stringify(bad)?.slice(0, 60));
  }
  assert.equal((await call("POST", `/ledgers/${id}/auto`, key, three_days, steve.headers)).status, 404);
  // it is each account's own: 小王 has it on for whoever owes him, at the emails he has himself
  await people({ people: [{ ledger: id, member: "j", name: "Jason", email: to("jason") }] }, wang.headers);
  assert.equal((await auto(id, key, three_days, wang.headers)).data.days, 3);
  assert.equal((await autoIn(id, steve.headers)).days, null, "and nobody else's");
  await lookAt(wang.id, eleven(2));
  assert.equal(String((await mailsSent())[0].text).split("\n\n")[1], `Jason $10.00，发到 ${to("jason")}`);
  await lookAt(wang.id, eleven(3));
  const [jason, ...more] = await mailsSent();
  assert.deepEqual([jason.to, more], [to("jason"), []]);
  assert.match(String(jason.text), /^Hi Jason，圣诞大餐的账还有 \$10\.00 没转给我，/);
  // whoever is paid by everybody isn't chased before they have been (都转给一个人)
  await changing(id, key, { do: "hub", member: "w" });
  await auto(id, key, three_days, steve.headers);
  await lookAt(steve.id, eleven(2));
  assert.deepEqual(String((await mailsSent())[0].text).split("\n\n")[1], `阿美 $20.00（转给 小王），发到 ${to("m")}\nJason $20.00（转给 小王），发到 ${to("j")}`);
  // locked: nothing goes and nothing is changed; open again, it goes on
  const owned = await dinnerOf(steve);
  await auto(owned.id, owned.key, three_days, steve.headers);
  await lookAt(steve.id, eleven(2, 1));
  await mailsSent();
  assert.equal((await call("POST", `/ledgers/${owned.id}/lock`, null, { locked: true }, { [OWNER_HEADER]: owned.owner })).status, 200);
  assert.deepEqual(await auto(owned.id, owned.key, { ...three_days, days: 5 }, steve.headers), { status: 423, data: { error: "locked" } });
  assert.deepEqual((await autoIn(owned.id, steve.headers)).days, 3);
  await auto(id, key, { days: 0 }, steve.headers);
  await lookAt(steve.id, eleven(3));
  assert.deepEqual(await mailsSent(), []);
  await call("POST", `/ledgers/${owned.id}/lock`, null, { locked: false }, { [OWNER_HEADER]: owned.owner });
  await lookAt(steve.id, eleven(4));
  assert.equal((await mailsSent()).length, 1);
  // (locked for good: after sixty days with nothing new in it, it isn't looked at any more)
  const shut = await dinnerOf(steve);
  await auto(shut.id, shut.key, { ...three_days, days: 60 }, steve.headers);
  await call("POST", `/ledgers/${shut.id}/lock`, null, { locked: true }, { [OWNER_HEADER]: shut.owner });
  await lookAt(steve.id, eleven(59));
  assert.equal((await autoIn(shut.id, steve.headers)).days, 60);
  await lookAt(steve.id, eleven(61));
  assert.equal((await autoIn(shut.id, steve.headers)).days, null);
  await mailsSent();
  // deleted, taken off the account's list, or the account deleted: that is the end of it
  const [a, b, c] = [await dinnerOf(steve), await dinnerOf(steve), await dinnerOf(steve)];
  for (const l of [a, b, c]) assert.equal((await auto(l.id, l.key, { ...three_days, days: 9 }, steve.headers)).data.days, 9);
  assert.equal((await call("DELETE", `/ledgers/${a.id}`, null, undefined, { [OWNER_HEADER]: a.owner })).status, 200);
  assert.deepEqual(await autoIn(a.id, steve.headers), { days: null, skip: [], marks: {} });
  assert.equal((await call("DELETE", `/me/ledgers/${b.id}`, null, undefined, steve.headers)).status, 200);
  await lookAt(steve.id, eleven(5));
  assert.deepEqual([(await autoIn(b.id, steve.headers)).days, (await autoIn(c.id, steve.headers)).days], [null, 9]);
  assert.equal((await call("POST", "/test/account-gone", null, undefined, steve.headers)).status, 200);
  assert.deepEqual([(await autoIn(c.id, steve.headers)).days, await lookAt(steve.id, eleven(20)), await mailsSent()], [null, 0, []]);
});

test("一起认领: an expense kept with its receipt's lines; claims sent from several phones at once all count", async () => {
  const { id, key } = await make();
  const lines = [{ id: "a", name: "牛肉", amount: 3000 }, { id: "b", name: "啤酒", amount: 1200 }, { id: "c", name: "饺子", amount: 1800 }];
  const hotpot = expense("h", 6900);
  (hotpot.change as { expense: Record<string, unknown> }).expense.items = lines;
  assert.deepEqual((await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [hotpot] })).data.took, ["new"]);
  const claim = (item: string, member: string, portion: number): Sent => ({ id: `k${++n}-${randomUUID()}`, at: Date.now(), change: { do: "claim", entry: "h", item, member, portion }, by: member });
  // four phones at the table, each sending as it taps, all at once
  const answers = await Promise.all([claim("a", "w", 1), claim("b", "m", 1), claim("c", "s", 1), claim("c", "w", 2)].map((c) => call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [c] })));
  assert.deepEqual(answers.map((a) => a.data.took), [["new"], ["new"], ["new"], ["new"]]);
  const got = (await call<Snapshot>("GET", `/ledgers/${id}`, key)).data.ledger;
  const kept = got.entries.find((e) => e.id === "h") as Expense;
  assert.deepEqual(kept.items, [{ id: "a", name: "牛肉", amount: 3000, by: { w: 1 } }, { id: "b", name: "啤酒", amount: 1200, by: { m: 1 } }, { id: "c", name: "饺子", amount: 1800, by: { s: 1, w: 2 } }]);
  assert.deepEqual(balances(got), { s: 6210, w: -4830, m: -1380 }, "each bears what they had, tax and tip in proportion");
  // a claim that changes nothing, or on a line it hasn't: nothing
  const nothing = await call<Pushed>("POST", `/ledgers/${id}/changes`, key, { changes: [claim("c", "w", 2), claim("z", "w", 1)] });
  assert.deepEqual(nothing.data.took, ["nothing", "nothing"]);
  // a 查看链接 can't claim
  const look = await call("POST", `/ledgers/${id}/changes`, await viewKeyOf(key), { changes: [claim("a", "m", 1)] });
  assert.equal(look.status, 403);
});

/** 朋友自己留的邮箱: whom it would be left with; and one left, or taken back. No sign-in, only the ledger's key. */
const askedOf = (id: string, key: string | null) => call<OwnMail>("GET", `/ledgers/${id}/mail`, key);
const leaving = (id: string, key: string | null, member: unknown, email: unknown, more: { was?: unknown; before?: unknown } = {}) => call<{ ok: true } | { error: string }>("PUT", `/ledgers/${id}/mail`, key, { member, email, ...more });

test("朋友自己留的邮箱: a friend with the link leaves theirs, for whoever started the ledger alone, and is thanked at it", async () => {
  await doorIs("open");
  await mailsSent();
  const { id, key, steve } = await dinner();
  const book = async () => (await call<MyPeople>("GET", "/me/people", null, undefined, steve.headers)).data.people;
  assert.deepEqual(await askedOf(id, key), { status: 200, data: { from: "Steve", want: ["w", "m", "j"], left: [] } }, "whom it is for, and everyone's but his own");
  assert.deepEqual(await leaving(id, key, "m", " Mei@Example.com "), { status: 200, data: { ok: true } });
  assert.deepEqual((await askedOf(id, key)).data, { from: "Steve", want: ["w", "j"], left: ["m"] }, "there now, and not said which");
  assert.deepEqual(await book(), [{ ledger: id, member: "m", name: "阿美", email: "mei@example.com", self: true }], "among Steve's people, as one she left herself");
  assert.ok(!JSON.stringify((await call<Snapshot>("GET", `/ledgers/${id}`, key)).data).includes("mei@"), "nobody else in the ledger can read it");
  // Steve marks her payment as received: she is thanked there, with nothing written down by him
  await call("POST", `/ledgers/${id}/changes`, key, { changes: [{ id: `t-${randomUUID()}`, at: Date.now(), change: { do: "transfer", transfer: { id: "paid-m", at: Date.now(), from: "m", to: "s", amount: 2000 } } }] });
  assert.equal((await thanking(id, key, { transfer: "paid-m", lang: "zh" }, steve.headers)).status, 200);
  await call("POST", "/test/thanks", null, { account: steve.id, at: Date.now() + 121_000 });
  assert.deepEqual((await mailsSent()).filter((m) => m.by === steve.id).map((m) => m.to), ["mei@example.com"]);
  // one Steve wrote down: its owner isn't asked, and can still leave another; what is left last counts
  await call("PUT", "/me/people", null, { people: [{ ledger: id, member: "j", name: "Jason", email: "jason@example.com" }] }, steve.headers);
  assert.deepEqual((await askedOf(id, key)).data.want, ["w"]);
  assert.equal((await leaving(id, key, "j", "")).status, 200);
  assert.ok((await book()).some((a) => a.email === "jason@example.com"), "what Steve wrote down isn't theirs to take back");
  assert.equal((await leaving(id, key, "j", "j2@example.com")).status, 200);
  assert.deepEqual((await book()).filter((a) => a.member === "j").map((a) => [a.email, a.self]), [["j2@example.com", true]]);
  // taken back
  assert.equal((await leaving(id, key, "m", "")).status, 200);
  assert.ok(!(await book()).some((a) => a.member === "m" && a.email));
  assert.deepEqual((await askedOf(id, key)).data, { from: "Steve", want: ["w", "m"], left: ["j"] });
  // switched off: nobody is asked any more
  await call("PUT", "/me/people", null, { on: false }, steve.headers);
  assert.deepEqual((await askedOf(id, key)).data.want, []);
});

test("朋友自己留的邮箱: once is enough for the same person's next ledger, and it goes along with whom they say they are", async () => {
  const { id, key, steve } = await dinner();
  const book = async (who = steve) => Object.fromEntries((await call<MyPeople>("GET", "/me/people", null, undefined, who.headers)).data.people.map((a) => [`${a.ledger === id ? "dinner" : "next"}/${a.member}`, a.email]));
  // said she was Jason at first: put right, it goes along
  assert.equal((await leaving(id, key, "j", "mei@example.com")).status, 200);
  assert.deepEqual(await leaving(id, key, "m", "mei@example.com", { was: "j" }), { status: 200, data: { ok: true } });
  assert.deepEqual([(await askedOf(id, key)).data, await book()], [{ from: "Steve", want: ["w", "j"], left: ["m"] }, { "dinner/m": "mei@example.com" }]);
  // the next ledger, by a phone that says where it left the same one before
  const start = async (who: typeof steve) => {
    const next = { id: newId(), key: newKey(), owner: newKey() };
    assert.equal((await call("POST", "/ledgers", next.key, { id: next.id, name: "跨年", currency: "CAD", members: [{ id: "s", name: "Steve" }, { id: "x", name: "阿美" }] }, { [OWNER_HEADER]: next.owner, ...who.headers })).status, 201);
    assert.equal((await call("PUT", `/me/ledgers/${next.id}`, next.key, { me: "s" }, who.headers)).status, 200);
    return next;
  };
  const next = await start(steve);
  assert.deepEqual(await leaving(next.id, next.key, "x", "mei@example.com", { before: [newId()] }), { status: 409, data: { error: "to" } }, "not in one she never left it in");
  assert.deepEqual(await leaving(next.id, next.key, "x", "other@example.com", { before: [id] }), { status: 409, data: { error: "to" } }, "nor another one");
  assert.deepEqual((await askedOf(next.id, next.key)).data.want, ["x"]);
  assert.equal((await leaving(next.id, next.key, "x", "mei@example.com", { before: [newId(), id] })).status, 200);
  assert.deepEqual(await book(), { "next/x": "mei@example.com", "dinner/m": "mei@example.com" });
  // somebody else's ledger, whatever they are called: never by itself
  const [another] = circle("Steve");
  const theirs = await start(another);
  assert.deepEqual(await leaving(theirs.id, theirs.key, "x", "mei@example.com", { before: [id, next.id] }), { status: 409, data: { error: "to" } });
  assert.deepEqual(await book(another), {});
  // the ledger deleted: hers goes with it, from that one; and nobody else can have it done
  assert.equal((await call("DELETE", `/ledgers/${next.id}`, null, undefined, { [OWNER_HEADER]: newKey(), ...steve.headers })).status, 403);
  assert.deepEqual(await book(), { "next/x": "mei@example.com", "dinner/m": "mei@example.com" });
  assert.equal((await call("DELETE", `/ledgers/${next.id}`, null, undefined, { [OWNER_HEADER]: next.owner, ...steve.headers })).status, 200);
  assert.deepEqual(await book(), { "dinner/m": "mei@example.com" });
  // nonsense
  for (const more of [{ was: 5 }, { was: "m m" }, { before: "x" }, { before: [5] }, { before: ["short"] }, { before: Array.from({ length: 21 }, newId) }]) assert.equal((await leaving(id, key, "m", "mei@example.com", more)).status, 400, JSON.stringify(more).slice(0, 40));
  for (const more of [{ was: "j" }, { before: [id] }]) assert.equal((await leaving(id, key, "m", "", more)).status, 400, "neither goes with taking it back");
});

test("朋友自己留的邮箱: whose ledger it has to be, and who may", async () => {
  const { id, key, steve, wang } = await dinner();
  for (const k of [null, newKey(), await viewKeyOf(key)]) {
    assert.deepEqual(await askedOf(id, k), { status: 403, data: { error: "key" } }, "with the ledger's own key");
    assert.deepEqual(await leaving(id, k, "m", "mei@example.com"), { status: 403, data: { error: "key" } });
  }
  assert.equal((await askedOf(newId(), key)).status, 404);
  for (const [member, email] of [["m", "mei"], ["m", undefined], ["m", 5], ["m m", "mei@example.com"], [undefined, "mei@example.com"]]) assert.deepEqual(await leaving(id, key, member, email), { status: 400, data: { error: "bad" } }, JSON.stringify([member, email]));
  for (const member of ["nobody", "s"]) assert.deepEqual(await leaving(id, key, member, "x@example.com"), { status: 409, data: { error: "settled" } }, "someone in it, and not whoever started it");
  // somebody else who keeps the ledger without having started it is left nothing
  assert.deepEqual((await call<MyPeople>("GET", "/me/people", null, undefined, wang.headers)).data.people, []);
  // off his list: nobody to leave it with
  assert.equal((await call("DELETE", `/me/ledgers/${id}`, null, undefined, steve.headers)).status, 200);
  assert.deepEqual((await askedOf(id, key)).data, { from: null, want: [], left: [] });
  assert.deepEqual(await leaving(id, key, "m", "mei@example.com"), { status: 409, data: { error: "me" } });

  // a ledger nobody signed in has started: nobody to leave it with, until whoever started it signs in
  const own = { id: newId(), key: newKey(), owner: newKey() };
  assert.equal((await call("POST", "/ledgers", own.key, { id: own.id, name: "周末", currency: "CAD", members: [{ id: "s", name: "我" }, { id: "w", name: "小王" }] }, { [OWNER_HEADER]: own.owner })).status, 201);
  assert.deepEqual((await askedOf(own.id, own.key)).data, { from: null, want: [], left: [] });
  const [amy, bob] = circle("Amy", "Bob");
  assert.equal((await call("PUT", `/me/ledgers/${own.id}`, own.key, { me: "w" }, bob.headers)).status, 200);
  assert.deepEqual((await askedOf(own.id, own.key)).data.from, null, "one who only joined it isn't who started it");
  assert.equal((await call("PUT", `/me/ledgers/${own.id}`, own.key, { me: "s" }, { ...amy.headers, [OWNER_HEADER]: own.owner })).status, 200);
  assert.deepEqual((await askedOf(own.id, own.key)).data, { from: "Amy", want: ["w"], left: [] }, "by their name on changle.ca, where the ledger only has 我");
  // so many a day in one ledger
  let last = 200;
  for (let i = 0; i < 101 && last === 200; i++) last = (await leaving(own.id, own.key, "w", `w${i}@example.com`)).status;
  assert.equal(last, 429);
  // the account deleted: the ledger stays, and is nobody's
  await call("POST", "/test/account-gone", null, {}, amy.headers);
  assert.deepEqual((await askedOf(own.id, own.key)).data, { from: null, want: [], left: [] });
  assert.equal((await call("GET", `/ledgers/${own.id}`, own.key)).status, 200);
  assert.equal((await call("PUT", `/me/ledgers/${own.id}`, own.key, { me: "s" }, amy.headers)).status, 200);
  assert.deepEqual((await askedOf(own.id, own.key)).data.from, null, "also when somebody of that very id comes back to it");
});

test("a network the site has shut out makes no ledger without a sign-in, and goes on with those it has; the box nobody sees makes none anywhere", async () => {
  const make = (more: Record<string, string>, body: object = {}) => call<{ error?: string }>("POST", "/ledgers", newKey(), { id: newId(), name: "聚餐", currency: "CAD", members: three, ...body }, more);
  const out = { "cf-connecting-ip": OUT };
  const refused = await make(out);
  assert.deepEqual([refused.status, refused.data.error], [429, "limit"]);
  assert.equal((await make({ ...out, ...someone() })).status, 201);
  const [id, key] = [newId(), newKey()];
  assert.equal((await call("POST", "/ledgers", key, { id, name: "聚餐", currency: "CAD", members: three })).status, 201);
  assert.equal((await call("GET", `/ledgers/${id}`, key, undefined, out)).status, 200);
  assert.equal((await call("POST", `/ledgers/${id}/changes`, key, { changes: [expense("e1")] }, out)).status, 200);
  // (a phone asking again for the one it has made already gets it)
  assert.equal((await call("POST", "/ledgers", key, { id, name: "聚餐", currency: "CAD", members: three }, out)).status, 200);

  await traps(OUT);
  const robot = await make({ "user-agent": "HeadlessChrome/140" }, { subject: "Best SEO offers" });
  assert.deepEqual([robot.status, robot.data.error], [400, "again"]);
  // (as the page tells of it: the box and nothing else)
  assert.equal((await call("POST", "/ledgers", null, { subject: "x" })).status, 400);
  const told = await traps(OUT);
  assert.deepEqual(told.map((one) => one.trap), ["ledger", "ledger"]);
  assert.equal(told[0].ua, "HeadlessChrome/140");
});
