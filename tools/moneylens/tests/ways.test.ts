// Account vault session and sync checks, using invented devices.
import { request, accountWays } from "./accounthelp";
import { openedSessions, tidyUnlocked, unlockMaker, isUnlocked } from "../src/server/ways";
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { signEveryoneOut, signIn, type Answer } from "../src/server/account";
import type { Db } from "../src/server/chunks";
import { configOf, type Config } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { packPush, unpackPulled, unpackPushed } from "../src/server/wire";
import { sqlite } from "./sqlremote";

const A = "uaaaaaa1";
const T0 = Date.UTC(2026, 10, 26, 20, 0, 0);
const cfg: Config = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A, QUOTA_ACTS_PER_DAY: "10000" })!;
const json = (value: unknown): Uint8Array => new TextEncoder().encode(typeof value === "string" ? value : JSON.stringify(value));
const why = (answer: Answer): [number, unknown] => [answer.status, answer.json?.why];


/** A database with one device signed in, as after the first sign-in. */
async function device(db: Db, now: number): Promise<{ hash: string; session: string }> {
  const hash = (await hashOf(newToken()))!;
  const session = newId();
  assert.equal(signIn(db, { account: A, session, hash, label: "Chrome on Windows", owner: false }, now, cfg.gate), "ok");
  return { hash, session };
}
async function ask(db: Db, hash: string, action: string, now: number, body: unknown = {}): Promise<Answer> {
  const bytes = body instanceof Uint8Array ? body : json(body);
  return request(db, { account: A, hash, action, body: bytes }, now, cfg);
}
test("sync is for a session that has unlocked, and locking, signing out and being signed out all end that", async () => {
  const db = sqlite();
  const maker = await device(db, T0);
  const vault = newId();
  const push = (hash: string, now: number): Promise<Answer> => ask(db, hash, "sync/push", now, packPush(vault, [{ id: newId(), base: 0, blob: new Uint8Array(64).fill(7) }]));
  const pull = (hash: string, now: number): Promise<Answer> => ask(db, hash, "sync/pull", now, { vault, since: 0 });
  const locked = async (hash: string, now: number): Promise<void> => {
    assert.deepEqual(why(await push(hash, now)), [423, "locked"]);
    assert.deepEqual(why(await pull(hash, now)), [423, "locked"]);
  };
  const open = async (hash: string, now: number): Promise<void> => {
    assert.equal(unpackPushed((await push(hash, now)).bytes!)?.ok, true);
    assert.equal(unpackPulled((await pull(hash, now)).bytes!)?.ok, true);
  };
  // before there is a vault, nobody is unlocked; its maker is, from the moment it is made
  await locked(maker.hash, T0);
  assert.equal((await ask(db, maker.hash, "vault/start", T0, { vault, ways: accountWays() })).status, 200);
  await open(maker.hash, T0 + 1);
  // another session is not, until it opens the vault; a body that is nonsense is "locked" to it all the same
  const laptop = await device(db, T0 + 2);
  await locked(laptop.hash, T0 + 3);
  assert.deepEqual(why(await ask(db, laptop.hash, "sync/pull", T0 + 3, "nonsense")), [423, "locked"]);
  assert.deepEqual(why(await ask(db, laptop.hash, "sync/push", T0 + 3, new Uint8Array(3))), [423, "locked"]);
  // asking to start the vault that is already there is answered as before, and unlocks nobody
  assert.deepEqual(await ask(db, laptop.hash, "vault/start", T0 + 3, { vault, ways: accountWays() }), { status: 200, json: { ok: true, vault } });
  await locked(laptop.hash, T0 + 3);
  assert.equal((await ask(db, laptop.hash, "vault/open", T0 + 4, { vault })).status, 200);
  await open(laptop.hash, T0 + 5);
  // unlocking is the session's own: the maker's did nothing for the laptop, and the laptop locking does nothing to the maker
  assert.deepEqual(await ask(db, laptop.hash, "vault/lock", T0 + 6), { status: 200, json: { ok: true } });
  await locked(laptop.hash, T0 + 7);
  await open(maker.hash, T0 + 7);
  assert.deepEqual(await ask(db, laptop.hash, "vault/lock", T0 + 7), { status: 200, json: { ok: true } });
  // unlocked again, then ended from the other device: a session that is gone is not unlocked, and its row goes with it
  assert.equal((await ask(db, laptop.hash, "vault/open", T0 + 8, { vault })).status, 200);
  assert.equal(isUnlocked(db, laptop.session), true);
  assert.equal((await ask(db, maker.hash, "sessions/end", T0 + 9, { id: laptop.session })).status, 200);
  assert.equal(isUnlocked(db, laptop.session), false);
  // signing out everywhere else, and signing out here
  const [phone, tablet] = [await device(db, T0 + 10), await device(db, T0 + 11)];
  for (const d of [phone, tablet]) assert.equal((await ask(db, d.hash, "vault/open", T0 + 12, { vault })).status, 200);
  assert.equal((await ask(db, phone.hash, "sessions/end", T0 + 13, { others: true })).json!.ended, 2);
  assert.deepEqual([isUnlocked(db, phone.session), isUnlocked(db, tablet.session), isUnlocked(db, maker.session)], [true, false, false]);
  assert.equal((await ask(db, phone.hash, "session/end", T0 + 14)).status, 200);
  assert.equal(isUnlocked(db, phone.session), false);
  assert.equal(db.raw.prepare(`SELECT COUNT(*) AS n FROM unlocked`).all().length, 1);
  assert.equal((db.raw.prepare(`SELECT COUNT(*) AS n FROM unlocked`).all()[0] as { n: number }).n, 0);
  // the address changed: everyone signs in again, and unlocks again
  const [one, two] = [await device(db, T0 + 20), await device(db, T0 + 21)];
  for (const d of [one, two]) assert.equal((await ask(db, d.hash, "vault/open", T0 + 22, { vault })).status, 200);
  signEveryoneOut(db, T0 + 23);
  assert.equal((db.raw.prepare(`SELECT COUNT(*) AS n FROM unlocked`).all()[0] as { n: number }).n, 0);
  const back = await device(db, T0 + 24);
  await locked(back.hash, T0 + 25);
  // the ways in are still there, and the chunks: only the sessions went
  assert.equal(((await ask(db, back.hash, "vault", T0 + 25)).json!.ways as unknown[]).length, 1);
});

test("a session that has opened the vault is said to have, whatever it says since; one that has not is not (the review of the devices' screen, finding 1)", async () => {
  const db = sqlite();
  const maker = await device(db, T0);
  const laptop = await device(db, T0 + 1);
  const guesser = await device(db, T0 + 2);
  const vault = newId();
  /** Each listed session: [it counts as holding the vault open, it has opened the vault since it signed in]. */
  const said = async (hash: string, now: number): Promise<Record<string, [boolean, boolean]>> =>
    Object.fromEntries(((await ask(db, hash, "sessions", now)).json!.sessions as { id: string; unlocked: boolean; opened: boolean }[]).map((one) => [one.id, [one.unlocked, one.opened]]));
  const rows = (): [string, number][] => (db.raw.prepare(`SELECT session, at FROM opened ORDER BY at, session`).all() as { session: string; at: number }[]).map((row) => [row.session, row.at]);
  // no vault: nobody has opened anything
  assert.deepEqual(await said(maker.hash, T0 + 3), { [maker.session]: [false, false], [laptop.session]: [false, false], [guesser.session]: [false, false] });
  // whoever made the vault has opened it
  assert.equal((await ask(db, maker.hash, "vault/start", T0 + 4, { vault, ways: accountWays() })).status, 200);
  assert.equal((await ask(db, laptop.hash, "vault/open", T0 + 6, { vault })).status, 200);
  assert.deepEqual(await said(maker.hash, T0 + 7), { [maker.session]: [true, true], [laptop.session]: [true, true], [guesser.session]: [false, false] });
  assert.deepEqual(rows(), [[maker.session, T0 + 4], [laptop.session, T0 + 6]]);

  // The laptop says it has locked (one of its pages did, or it means harm and kept the key). It is no longer counted as
  // holding the vault open, it may not sync, and it is still said to have opened the vault.
  assert.equal((await ask(db, laptop.hash, "vault/lock", T0 + 8)).status, 200);
  assert.deepEqual((await said(maker.hash, T0 + 9))[laptop.session], [false, true]);
  assert.equal(isUnlocked(db, laptop.session), false);
  assert.equal((await ask(db, laptop.hash, "sync/pull", T0 + 10, { vault, since: 0 })).status, 423);
  // it opens again: noted once, with the time of the first
  assert.equal((await ask(db, laptop.hash, "vault/open", T0 + 11, { vault })).status, 200);
  assert.deepEqual((await said(maker.hash, T0 + 12))[laptop.session], [true, true]);
  assert.deepEqual(rows(), [[maker.session, T0 + 4], [laptop.session, T0 + 6]]);
  assert.deepEqual([...openedSessions(db)].sort(), [maker.session, laptop.session].sort());

  // Signed out from another device: out of the list. What was noted of it goes at the next tidying (an opening or signing out all other sessions), and nothing of a session that is gone is ever listed.
  assert.equal((await ask(db, maker.hash, "sessions/end", T0 + 13, { id: laptop.session })).status, 200);
  assert.deepEqual(await said(maker.hash, T0 + 14), { [maker.session]: [true, true], [guesser.session]: [false, false] });
  assert.deepEqual(rows().map(([session]) => session), [maker.session, laptop.session]);
  assert.equal((await ask(db, maker.hash, "vault/lock", T0 + 15)).status, 200);
  assert.equal((await ask(db, maker.hash, "vault/open", T0 + 16, { vault })).status, 200);
  assert.deepEqual(rows(), [[maker.session, T0 + 4]]);
  // a new sign-in of the same browser is a new session, and has opened nothing yet
  const again = await device(db, T0 + 17);
  assert.deepEqual((await said(again.hash, T0 + 18))[again.session], [false, false]);
  // everyone else signed out: their notes go with them
  assert.equal((await ask(db, again.hash, "vault/open", T0 + 19, { vault })).status, 200);
  assert.deepEqual((await ask(db, again.hash, "sessions/end", T0 + 20, { others: true })).json, { ok: true, ended: 2 });
  assert.deepEqual(rows(), [[again.session, T0 + 19]]);
  assert.deepEqual(await said(again.hash, T0 + 21), { [again.session]: [true, true] });
});

test("a database made before sessions were noted as having opened the vault: the table is made where it is needed, and a session that is unlocked has opened it", async () => {
  const db = sqlite();
  const maker = await device(db, T0);
  const other = await device(db, T0 + 1);
  const vault = newId();
  assert.equal((await ask(db, maker.hash, "vault/start", T0 + 2, { vault, ways: accountWays() })).status, 200);
  const tables = (): string[] => (db.raw.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`).all() as { name: string }[]).map((row) => row.name);
  const opened = async (hash: string, now: number): Promise<Record<string, boolean>> => Object.fromEntries(((await ask(db, hash, "sessions", now)).json!.sessions as { id: string; opened: boolean }[]).map((one) => [one.id, one.opened]));
  /** The database as the code before this left it: everything but that table. */
  const before = (): void => {
    db.raw.exec(`DROP TABLE opened`);
    assert.ok(!tables().includes("opened"));
  };
  // the list of devices: the maker is unlocked, so it has opened the vault, noted or not
  before();
  assert.deepEqual(await opened(maker.hash, T0 + 3), { [maker.session]: true, [other.session]: false });
  assert.ok(tables().includes("opened"));
  // an account opening
  before();
  assert.equal((await ask(db, other.hash, "vault/open", T0 + 4, { vault })).status, 200);
  assert.deepEqual(await opened(maker.hash, T0 + 5), { [maker.session]: true, [other.session]: true });
  // locking, and signing the others out
  before();
  assert.equal((await ask(db, other.hash, "vault/lock", T0 + 6)).status, 200);
  assert.deepEqual((await ask(db, maker.hash, "sessions/end", T0 + 7, { others: true })).json, { ok: true, ended: 1 });
  assert.ok(tables().includes("opened"));
  // and the functions by themselves
  before();
  tidyUnlocked(db);
  before();
  assert.deepEqual([...openedSessions(db)], [maker.session]);
  before();
  unlockMaker(db, maker.session, T0 + 8);
  assert.deepEqual((db.raw.prepare(`SELECT session, at FROM opened`).all() as { session: string; at: number }[]).map((row) => [row.session, row.at]), [[maker.session, T0 + 8]]);
});


test("only a valid session and timestamp can record an opening", () => {
  const db = sqlite();
  const id = newId();
  for (const session of ["", "short"]) assert.throws(() => unlockMaker(db, session, T0), /unlock/);
  for (const when of [-1, 1.5, NaN]) assert.throws(() => unlockMaker(db, id, when), /unlock/);
});
