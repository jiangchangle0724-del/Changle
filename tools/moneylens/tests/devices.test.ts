/**
 * The devices that are signed in and what has happened, as the app reads them (src/app/devices.ts):
 * first against the server's own code (account.ts, on Node's SQLite), so that what the one sends
 * is what the other takes; then against answers that are not what they should be, each of which
 * has to come out as trouble and never as a shorter list.
 *
 * The ways in here open nothing: the server does not look inside them (tests/ways.test.ts).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { KINDS, deviceOf, endDevice, endOthers, listing, openedBy, openedOf, outcomeOf, partsOf, restOf, wrongOf, type Device, type Line, type Listing } from "../src/app/devices";
import type { Ask } from "../src/app/door";
import { newId } from "../src/core/ids";
import { act, proofsIn, signIn } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { labelOf } from "../src/server/request";
import { hashOf, newToken } from "../src/server/sessions";
import { sqlite } from "./sqlremote";

const A = "uaaaaaa1";
const T0 = Date.UTC(2026, 10, 27, 22, 0, 0);
// (QUOTA_ACTS_PER_DAY raised: some tests here open the vault or export many times in a day, to see the log held to its number)
const cfg = configOf({ CONSENT: "off", ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A, QUOTA_ACTS_PER_DAY: "10000" })!;

/** One person's database, and devices that ask it the way a browser does: through JSON, with the proofs hashed first. */
function server() {
  const db = sqlite();
  let now = T0;
  const asked: [string, unknown][] = [];
  const device = async (label = "Chrome on Windows"): Promise<{ ask: Ask; id: string }> => {
    const hash = (await hashOf(newToken()))!;
    const id = newId();
    assert.equal(signIn(db, { account: A, session: id, hash, label, owner: false }, now++, cfg.gate), "ok");
    const ask: Ask = async (action, body = {}) => {
      asked.push([action, body]);
      const bytes = new TextEncoder().encode(JSON.stringify(body));
      const proofs = await proofsIn(action, bytes);
      const answer = proofs ? act(db, { account: A, hash, action, body: bytes, proofs }, now++, cfg) : { status: 400, json: { ok: false, why: "bad-request" } };
      return { status: answer.status, json: JSON.parse(JSON.stringify(answer.json ?? {})) as Record<string, unknown> };
    };
    return { ask, id };
  };
  return { db, device, asked, later: (ms: number) => (now += ms) };
}
const way = (vault: string, kind: string) => ({ wrapper: { v: 1, id: newId(), vault, kind, salt: "c2FsdA", wrapped: "d3JhcHBlZA" }, params: { v: 1, kind, salt: "cHJvb2Y" }, proof: newToken() });

const canned =
  (answers: Record<string, { status: number; json?: Record<string, unknown> } | null>, asked: [string, unknown][] = []): Ask =>
  async (action, body = {}) => {
    asked.push([action, body]);
    const answer = answers[action];
    return answer === undefined ? { status: 404, json: { ok: false, why: "no-such-thing" } } : answer && { status: answer.status, json: answer.json ?? {} };
  };
const ID = [newId(), newId(), newId()] as const;
const device = (more: Partial<Record<keyof Device, unknown>> = {}): Record<string, unknown> => ({ id: ID[0], label: "Chrome on Windows", made: T0, seen: T0 + 5, here: true, unlocked: false, opened: false, before: false, ...more });
const line = (more: Partial<Record<keyof Line, unknown>> = {}): Record<string, unknown> => ({ at: T0, kind: "sign-in", here: true, session: ID[0], label: null, ...more });
const VAULT = newId();
/** A server whose three answers are as they should be, but for what is named (named and undefined is "sent without it"). */
const good = (over: { sessions?: unknown; events?: unknown; wrong?: unknown; vault?: unknown; erasing?: unknown } = {}): Ask =>
  canned({
    sessions: { status: 200, json: { ok: true, sessions: "sessions" in over ? over.sessions : [device()] } },
    events: { status: 200, json: { ok: true, events: "events" in over ? over.events : [line()], wrong: "wrong" in over ? over.wrong : 0 } },
    vault: { status: 200, json: { ok: true, vault: "vault" in over ? over.vault : VAULT, erasing: "erasing" in over ? over.erasing : null } },
  });

test("against the server's own code: who is signed in, who holds the vault open, what happened, and a wrong try at the passphrase", async () => {
  const { device: signInOn, asked } = server();
  const mine = await signInOn("Safari on iPhone");
  const theirs = await signInOn("Chrome on Windows");
  // two devices, the one seen last first; neither holds anything open, for there is no vault
  const first = await listing(mine.ask);
  assert.ok(first.ok);
  assert.deepEqual(
    first.devices.map((one) => [one.id, one.label, one.here, one.unlocked, one.opened]),
    [
      [theirs.id, "Chrome on Windows", false, false, false],
      [mine.id, "Safari on iPhone", true, false, false],
    ],
  );
  assert.deepEqual(first.lines.map((one) => [one.kind, one.here, one.session]), [["sign-in", false, theirs.id], ["sign-in", true, mine.id]]);
  assert.equal(first.wrong, 0);
  // (both were asked for, with nothing in the asking, and nothing else was)
  assert.deepEqual(asked.splice(0).sort(), [["events", {}], ["sessions", {}], ["vault", {}]]);
  assert.deepEqual([first.vault, first.pending], [false, null]);

  // this device makes a vault: it holds it open, and the list says so
  const vault = newId();
  const [byPassphrase, byRecovery] = [way(vault, "passphrase"), way(vault, "recovery")];
  assert.equal((await mine.ask("vault/start", { vault, ways: [byPassphrase, byRecovery] }))!.status, 200);
  // the other one guesses at the passphrase, and misses
  assert.equal((await theirs.ask("vault/unlock", { id: byPassphrase.wrapper.id, proof: newToken() }))!.status, 422);
  const second = await listing(mine.ask);
  assert.ok(second.ok);
  // (this device made the vault: it holds it open, and has opened it; a wrong try is neither)
  assert.deepEqual(Object.fromEntries(second.devices.map((one) => [one.id, [one.unlocked, one.opened]])), { [mine.id]: [true, true], [theirs.id]: [false, false] });
  // this device locks: it no longer counts as holding the vault open, and is still said to have opened it
  assert.equal((await mine.ask("vault/lock"))!.status, 200);
  const locked = await listing(mine.ask);
  assert.ok(locked.ok);
  assert.deepEqual(Object.fromEntries(locked.devices.map((one) => [one.id, [one.unlocked, one.opened]])), { [mine.id]: [false, true], [theirs.id]: [false, false] });
  assert.equal((await mine.ask("vault/unlock", { id: byPassphrase.wrapper.id, proof: byPassphrase.proof }))!.status, 200);
  assert.equal(second.wrong, 1);
  // the miss stands apart from everything else, and is known to be that device's
  assert.deepEqual(wrongOf(second.lines).map((one) => [one.kind, one.session]), [["unlock-failed", theirs.id]]);
  assert.deepEqual(restOf(second.lines).map((one) => one.kind), ["vault-started", "sign-in", "sign-in"]);
  assert.deepEqual(restOf(locked.lines).map((one) => one.kind), ["vault-started", "sign-in", "sign-in"]);
  assert.deepEqual(deviceOf(wrongOf(second.lines)[0]!, second.devices), { at: "listed", label: "Chrome on Windows" });
  assert.deepEqual(deviceOf(restOf(second.lines)[0]!, second.devices), { at: "here" });

  // that device is signed out from this one. Once more, and it is already gone, which is what was wanted.
  asked.length = 0;
  assert.equal(await endDevice(mine.ask, theirs.id), "ok");
  assert.deepEqual(asked, [["sessions/end", { id: theirs.id }]]);
  assert.equal(await endDevice(mine.ask, theirs.id), "gone");
  assert.equal(await endDevice(mine.ask, newId()), "gone");
  // it can ask nothing any more
  assert.deepEqual(await listing(theirs.ask), { ok: false, why: "signed-out" });
  assert.deepEqual(await endDevice(theirs.ask, mine.id), "signed-out");
  assert.deepEqual(await endOthers(theirs.ask), { ok: false, why: "signed-out" });
  const third = await listing(mine.ask);
  assert.ok(third.ok);
  assert.deepEqual(third.devices.map((one) => [one.id, one.here, one.unlocked, one.opened]), [[mine.id, true, true, true]]);
  // its wrong try is still shown, now as a device that has since signed out, by the name its line kept (the review of the erasing, finding 4)
  assert.deepEqual(deviceOf(wrongOf(third.lines)[0]!, third.devices), { at: "gone", label: "Chrome on Windows" });
  assert.deepEqual(restOf(third.lines).slice(0, 3).map((one) => [one.kind, one.here]), [["session-ended", true], ["unlocked", true], ["vault-started", true]]);

  // all the others at once: none, and then two
  asked.length = 0;
  assert.deepEqual(await endOthers(mine.ask), { ok: true, ended: 0 });
  assert.deepEqual(asked, [["sessions/end", { others: true }]]);
  await signInOn();
  await signInOn();
  assert.deepEqual(await endOthers(mine.ask), { ok: true, ended: 2 });
  const last = await listing(mine.ask);
  assert.ok(last.ok);
  assert.deepEqual(last.devices.map((one) => one.id), [mine.id]);
  // every kind of line the server writes is one this code knows
  const written = new Set((last.lines as Line[]).map((one) => one.kind));
  assert.ok(!written.has("other"));
  for (const kind of written) assert.ok((KINDS as readonly string[]).includes(kind), kind);
});

test("no answer, not signed in, told to slow down, a server in trouble: each is said as what it is, whichever of the two requests it happened to", async () => {
  const ok = { sessions: { status: 200, json: { ok: true, sessions: [device()] } }, events: { status: 200, json: { ok: true, events: [line()], wrong: 0 } }, vault: { status: 200, json: { ok: true, vault: VAULT, erasing: null } } };
  assert.deepEqual(await listing(canned(ok)), { ok: true, devices: [device()], lines: [line()], wrong: 0, vault: true, pending: null });
  for (const which of ["sessions", "events", "vault"] as const) {
    for (const [answer, why] of [
      [null, "offline"],
      [{ status: 401, json: { ok: false, why: "signed-out" } }, "signed-out"],
      [{ status: 403, json: { ok: false, why: "not-admitted" } }, "signed-out"],
      [{ status: 403, json: { ok: false, why: "closed" } }, "signed-out"],
      [{ status: 429, json: { ok: false, why: "slow-down" } }, "busy"],
      [{ status: 500, json: {} }, "server"],
      [{ status: 404, json: { ok: false, why: "no-such-thing" } }, "server"],
      // (said to be fine, and not saying so)
      [{ status: 200, json: { ...ok[which].json, ok: false } }, "server"],
      [{ status: 200, json: {} }, "server"],
      [{ status: 201, json: ok[which].json }, "server"],
    ] as const)
      assert.deepEqual(await listing(canned({ ...ok, [which]: answer })), { ok: false, why }, `${which} ${JSON.stringify(answer)}`);
  }
});

test("a list this code only half understands is trouble, never a shorter list", async () => {
  const server = { ok: false, why: "server" };
  // the devices
  for (const sessions of [
    undefined,
    null,
    "none",
    {},
    [],
    [null],
    ["device"],
    [device({ id: undefined })],
    [device({ id: "short" })],
    [device({ id: 7 })],
    [device({ label: undefined })],
    [device({ label: 7 })],
    [device({ label: "x".repeat(121) })],
    [device({ made: "today" })],
    [device({ made: -1 })],
    [device({ made: 1.5 })],
    [device({ seen: null })],
    [device({ seen: Number.MAX_SAFE_INTEGER + 2 })],
    [device({ here: "yes" })],
    [device({ here: undefined })],
    [device({ unlocked: undefined })],
    [device({ unlocked: 1 })],
    [device({ opened: undefined })],
    [device({ opened: "yes" })],
    // a device that holds the vault open has opened it
    [device({ unlocked: true, opened: false, before: false })],
    // VAULT-7: opened only before the passphrase or the code was changed, or since: not both
    [device({ before: "yes" })],
    [device({ before: 1 })],
    [device({ before: null })],
    [device({ opened: true, before: true })],
    [device({ unlocked: true, opened: true, before: true })],
    // one good device and one that is not: not "one device"
    [device(), null],
    [device(), device({ id: ID[1], here: false, unlocked: "no" })],
    [device(), device({ id: ID[1], here: false, unlocked: true })],
    // this device is in its own list, once
    [device({ here: false })],
    [device(), device({ id: ID[1] })],
    // no device twice
    [device(), device({ here: false })],
    // more than the server ever keeps
    Array.from({ length: 17 }, (_, i) => device({ id: newId(), here: i === 0 })),
  ])
    assert.deepEqual(await listing(good({ sessions })), server, JSON.stringify(sessions)?.slice(0, 80));
  // (sixteen are taken: twice what the server keeps; and a label as long as 120 characters)
  assert.equal((await listing(good({ sessions: Array.from({ length: 16 }, (_, i) => device({ id: newId(), here: i === 0 })) }))).ok, true);
  assert.equal((await listing(good({ sessions: [device({ label: "x".repeat(120) })] }))).ok, true);
  assert.equal((await listing(good({ sessions: [device({ label: "" })] }))).ok, true);
  // (each of the three things a device can be said to have done with the vault)
  assert.deepEqual(await listing(good({ sessions: [device({ unlocked: true, opened: true, before: false }), device({ id: ID[1], here: false, opened: true }), device({ id: ID[2], here: false })] })), {
    ok: true,
    devices: [device({ unlocked: true, opened: true, before: false }), device({ id: ID[1], here: false, opened: true }), device({ id: ID[2], here: false })],
    lines: [line()],
    wrong: 0,
    vault: true,
    pending: null,
  });
  // VAULT-7: a device that opened the vault before a way in was changed, and has not since; a server from before ways
  // could be changed says nothing of it, and nothing was changed
  {
    const { before: _, ...older } = device({ id: ID[1], here: false });
    const said = await listing(good({ sessions: [device(), device({ id: ID[1], here: false, before: true }), { ...older, id: ID[2] }] }));
    assert.ok(said.ok);
    assert.deepEqual(said.devices.map((one) => one.before), [false, true, false]);
  }
  // the lines
  for (const events of [
    undefined,
    null,
    {},
    "none",
    [null],
    [line({ at: undefined })],
    [line({ at: "now" })],
    [line({ at: -5 })],
    [line({ kind: undefined })],
    [line({ kind: 7 })],
    [line({ here: undefined })],
    [line({ here: 1 })],
    [line({ session: undefined })],
    [line({ session: "someone" })],
    [line({ session: 7 })],
    [line(), "line"],
    // (a label is a few words, or null; the review of the erasing, finding 4)
    [line({ label: 7 })],
    [line({ label: "x".repeat(121) })],
    Array.from({ length: 501 }, () => line()),
  ])
    assert.deepEqual(await listing(good({ events })), server, JSON.stringify(events)?.slice(0, 80));
  // (five hundred are taken: more than the server ever sends, 240 openings by other sessions among them)
  assert.equal((await listing(good({ events: Array.from({ length: 500 }, () => line()) }))).ok, true);
  // a line keeps its device's label as it came, up to 120 characters; a server from before lines kept one sends none,
  // and the line's device is not known
  for (const [label, read] of [["Chrome on Windows", "Chrome on Windows"], ["x".repeat(120), "x".repeat(120)], ["", ""], [null, null], [undefined, null]] as const) {
    const got = await listing(good({ events: [line({ here: false, session: ID[1], label })] }));
    assert.ok(got.ok, JSON.stringify(label));
    assert.deepEqual(got.lines.map((one) => one.label), [read]);
  }
  // no lines at all is a list with nothing in it
  assert.deepEqual(await listing(good({ events: [] })), { ok: true, devices: [device()], lines: [], wrong: 0, vault: true, pending: null });
  // how many wrong tries there were
  for (const wrong of [undefined, null, "3", -1, 1.5, Number.NaN, true]) assert.deepEqual(await listing(good({ wrong })), server, String(wrong));
  assert.deepEqual(await listing(good({ wrong: 30 })), { ok: true, devices: [device()], lines: [line()], wrong: 30, vault: true, pending: null });
  // which vault, and its erasing: no vault, a vault, a vault being erased; and what is neither
  const pending = { asked: T0, due: T0 + 7 * 24 * 3_600_000, session: ID[1], here: false };
  assert.deepEqual(await listing(good({ vault: null })), { ok: true, devices: [device()], lines: [line()], wrong: 0, vault: false, pending: null });
  assert.deepEqual(await listing(good({ erasing: pending })), { ok: true, devices: [device()], lines: [line()], wrong: 0, vault: true, pending });
  assert.deepEqual(await listing(good({ erasing: { ...pending, session: null } })), { ok: true, devices: [device()], lines: [line()], wrong: 0, vault: true, pending: { ...pending, session: null } });
  for (const [vault, erasing] of [
    [undefined, null],
    ["a vault", null],
    [7, null],
    [null, pending],
    [VAULT, undefined],
    [VAULT, {}],
    [VAULT, { ...pending, due: T0 - 1 }],
    [VAULT, { ...pending, asked: "today" }],
    [VAULT, { ...pending, due: Number.MAX_SAFE_INTEGER + 2 }],
    [VAULT, { ...pending, session: "someone" }],
    [VAULT, { ...pending, session: null, here: true }],
    [VAULT, { ...pending, here: undefined }],
  ] as const)
    assert.deepEqual(await listing(good({ vault, erasing })), server, JSON.stringify([vault, erasing]));
});

test("a new passphrase and a new recovery code are lines of their own kinds, each known and said (VAULT-7)", async () => {
  const got = await listing(good({ events: [line({ kind: "passphrase-changed" }), line({ kind: "recovery-changed", at: T0 - 1 })] }));
  assert.ok(got.ok);
  assert.deepEqual(got.lines.map((one) => one.kind), ["passphrase-changed", "recovery-changed"]);
});

test("a line of a kind this version does not know is shown as something else, not dropped; and a line about no device says so", async () => {
  const got = await listing(good({ sessions: [device(), device({ id: ID[1], here: false, label: "Firefox on Linux" })], events: [line({ kind: "consent-changed", here: false, session: ID[1] }), line({ kind: "email-changed", here: false, session: null }), line({ kind: "unlock-failed", here: false, session: ID[2] }), line()], wrong: 1 }));
  assert.ok(got.ok);
  assert.deepEqual(got.lines.map((one) => one.kind), ["other", "email-changed", "unlock-failed", "sign-in"]);
  assert.deepEqual(got.lines.map((one) => deviceOf(one, got.devices)), [{ at: "listed", label: "Firefox on Linux" }, { at: "none" }, { at: "gone", label: null }, { at: "here" }]);
  assert.deepEqual([wrongOf(got.lines).length, restOf(got.lines).length], [1, 3]);
  // ("this device" is what the server says of the line, whatever the list of devices looks like)
  assert.deepEqual(deviceOf({ at: T0, kind: "sign-in", here: true, session: null, label: null }, []), { at: "here" });
  assert.deepEqual(deviceOf({ at: T0, kind: "sign-in", here: false, session: ID[0], label: null }, []), { at: "gone", label: null });
});

test("signing another device out, and all the others: what each answer means", async () => {
  for (const [answer, said] of [
    [{ status: 200, json: { ok: true, ended: 1 } }, "ok"],
    [{ status: 404, json: { ok: false, why: "no-session" } }, "gone"],
    [{ status: 401, json: { ok: false, why: "signed-out" } }, "signed-out"],
    [{ status: 403, json: { ok: false, why: "not-admitted" } }, "signed-out"],
    [{ status: 429, json: { ok: false, why: "slow-down" } }, "busy"],
    [{ status: 500, json: {} }, "server"],
    [{ status: 200, json: { ok: false } }, "server"],
    [{ status: 200, json: {} }, "server"],
    // (said to be done, by an answer that is not one)
    [{ status: 201, json: { ok: true, ended: 1 } }, "server"],
    [{ status: 500, json: { ok: true, ended: 1 } }, "server"],
    [{ status: 429, json: { ok: true, ended: 1 } }, "busy"],
    [null, "offline"],
  ] as const) {
    const asked: [string, unknown][] = [];
    assert.equal(await endDevice(canned({ "sessions/end": answer }, asked), ID[1]), said, JSON.stringify(answer));
    assert.deepEqual(asked, [["sessions/end", { id: ID[1] }]]);
  }
  for (const [answer, said] of [
    [{ status: 200, json: { ok: true, ended: 0 } }, { ok: true, ended: 0 }],
    [{ status: 200, json: { ok: true, ended: 7 } }, { ok: true, ended: 7 }],
    // (said to be done, without saying how many: not taken as done)
    [{ status: 200, json: { ok: true } }, { ok: false, why: "server" }],
    [{ status: 200, json: { ok: true, ended: "all" } }, { ok: false, why: "server" }],
    [{ status: 200, json: { ok: false, ended: 2 } }, { ok: false, why: "server" }],
    [{ status: 404, json: { ok: false, why: "no-session" } }, { ok: false, why: "server" }],
    [{ status: 401, json: {} }, { ok: false, why: "signed-out" }],
    [{ status: 403, json: {} }, { ok: false, why: "signed-out" }],
    [{ status: 429, json: {} }, { ok: false, why: "busy" }],
    [{ status: 503, json: {} }, { ok: false, why: "server" }],
    // (said to be done, by an answer that is not one)
    [{ status: 201, json: { ok: true, ended: 2 } }, { ok: false, why: "server" }],
    [{ status: 500, json: { ok: true, ended: 2 } }, { ok: false, why: "server" }],
    [{ status: 429, json: { ok: true, ended: 2 } }, { ok: false, why: "busy" }],
    [null, { ok: false, why: "offline" }],
  ] as const) {
    const asked: [string, unknown][] = [];
    assert.deepEqual(await endOthers(canned({ "sessions/end": answer }, asked)), said, JSON.stringify(answer));
    assert.deepEqual(asked, [["sessions/end", { others: true }]]);
  }
});

test("a device's label is taken apart into the words the server made it of, so that a page can say it in its own language; anything else is left as it came", () => {
  // every label the server can make (request.ts, `labelOf`), from what a browser says of itself
  const browsers = { Edge: "Edg/131.0", Opera: "OPR/115.0", Firefox: "Firefox/133.0", Chrome: "Chrome/131.0", Safari: "Safari/605.1" };
  const systems = { iPhone: "iPhone", iPad: "iPad", Android: "Android 15", Windows: "Windows NT 10.0", ChromeOS: "X11; CrOS x86_64", Mac: "Macintosh", Linux: "X11; Linux x86_64" };
  for (const [browser, says] of Object.entries(browsers)) {
    for (const [system, on] of Object.entries(systems)) {
      const label = labelOf(`Mozilla/5.0 (${on}) ${says}`);
      assert.equal(label, `${browser} on ${system}`);
      assert.deepEqual(partsOf(label), { browser, system });
    }
    assert.deepEqual(partsOf(labelOf(`Mozilla/5.0 ${says}`)), { browser, system: null });
  }
  for (const [system, on] of Object.entries(systems)) assert.deepEqual(partsOf(labelOf(`Mozilla/5.0 (${on})`)), { browser: null, system });
  for (const nothing of ["curl/8.5.0", "", undefined, null, 7]) {
    assert.equal(labelOf(nothing), "Browser");
    assert.deepEqual(partsOf(labelOf(nothing)), { browser: null, system: null });
  }
  // a label of any other shape is not guessed at
  for (const label of ["", " ", "Brave on Windows", "Chrome on Plan 9", "chrome on windows", "Chrome on Windows on Mac", "Windows on Chrome", "Chrome  on Windows", "Chrome on  Windows", " on ", "Chrome on ", " on Windows", "Browser on Windows", "Chrome on Browser", "Chrome on Windows ", "Chrome\ton Windows", "browser", "x".repeat(60)])
    assert.equal(partsOf(label), null, JSON.stringify(label));
});

test("what is said after a device was asked to be signed out goes by the list read afterwards where the answer does not", () => {
  const other = (id: string): Device => ({ id, label: "Chrome on Windows", made: T0, seen: T0, here: false, unlocked: false, opened: false, before: false });
  /** The list as read afterwards: this device, and the others named. */
  const list = (...others: string[]): Listing => ({ ok: true, devices: [{ id: ID[0], label: "Safari on iPhone", made: T0, seen: T0, here: true, unlocked: true, opened: true, before: false }, ...others.map(other)], lines: [], wrong: 0, vault: true, pending: null });
  const unread: Listing = { ok: false, why: "offline" };

  // one device. The server said it is signed out (or was already): that is what is said, whatever was read afterwards.
  for (const result of ["ok", "gone"] as const) for (const now of [list(), list(ID[2]), list(ID[1]), unread]) assert.deepEqual(outcomeOf(ID[1], result, now), { said: "one" });
  for (const why of ["offline", "busy", "server"] as const) {
    // no answer, or not a good one. The list no longer has it: it was done, and that is said.
    assert.deepEqual(outcomeOf(ID[1], why, list()), { said: "one" });
    assert.deepEqual(outcomeOf(ID[1], why, list(ID[2])), { said: "one" });
    // the list still has it: it was not done
    assert.deepEqual(outcomeOf(ID[1], why, list(ID[1])), { said: "not-done", why });
    assert.deepEqual(outcomeOf(ID[1], why, list(ID[2], ID[1])), { said: "not-done", why });
    // the list could not be read either: nothing is known, and nothing is claimed
    assert.deepEqual(outcomeOf(ID[1], why, unread), { said: "nothing" });
    // all the others, the same way
    assert.deepEqual(outcomeOf("others", why, list()), { said: "none" });
    assert.deepEqual(outcomeOf("others", why, list(ID[1])), { said: "not-done", why });
    assert.deepEqual(outcomeOf("others", why, list(ID[1], ID[2])), { said: "not-done", why });
    assert.deepEqual(outcomeOf("others", why, unread), { said: "nothing" });
  }
  // all the others, by the server's own count of those it signed out
  for (const now of [list(), list(ID[1]), unread]) {
    assert.deepEqual(outcomeOf("others", { ended: 3 }, now), { said: "others", ended: 3 });
    assert.deepEqual(outcomeOf("others", { ended: 1 }, now), { said: "others", ended: 1 });
  }
  // None were signed out, because there were none. "There is no other device" is said only over a list that shows none:
  // one may have signed in since, and then the list speaks for itself; and a list that could not be read shows nothing.
  assert.deepEqual(outcomeOf("others", { ended: 0 }, list()), { said: "none" });
  assert.deepEqual(outcomeOf("others", { ended: 0 }, list(ID[1])), { said: "nothing" });
  assert.deepEqual(outcomeOf("others", { ended: 0 }, list(ID[1], ID[2])), { said: "nothing" });
  assert.deepEqual(outcomeOf("others", { ended: 0 }, unread), { said: "nothing" });
  // (this device is never one of the others: a list that has it alone has none, and asking after its id finds nothing to keep)
  assert.deepEqual(outcomeOf(ID[0], "offline", list(ID[1])), { said: "one" });
  // (answers that the two askings never give for the other's question claim nothing they cannot show)
  for (const result of ["ok", "gone"] as const) {
    assert.deepEqual(outcomeOf("others", result, list(ID[1])), { said: "nothing" });
    assert.deepEqual(outcomeOf("others", result, list()), { said: "none" });
  }
  assert.deepEqual(outcomeOf(ID[1], { ended: 0 }, list(ID[1])), { said: "nothing" });
  assert.deepEqual(outcomeOf(ID[1], { ended: 0 }, list()), { said: "one" });
});

test("the vault opened by other devices, one entry for each kind of device: the most recent first, each with its times; named by the list, or by the line, or not known (the review of the erasing, finding 4)", () => {
  const listed: Device[] = [
    { id: ID[0], label: "Safari on Mac", made: T0, seen: T0, here: true, unlocked: true, opened: true, before: false },
    { id: ID[1], label: "Safari on iPhone", made: T0, seen: T0, here: false, unlocked: false, opened: true, before: false },
  ];
  const [gone1, gone2, gone3] = [newId(), newId(), newId()];
  const opened = (at: number, session: string | null, label: string | null, here = false): Line => ({ at, kind: "unlocked", here, session, label });
  const lines: Line[] = [
    // (newest first, as the server sends them; this device's own and the other kinds are not openings by others)
    opened(T0 + 90, ID[0], "Safari on Mac", true),
    opened(T0 + 80, ID[1], null),
    { at: T0 + 75, kind: "sign-in", here: false, session: gone1, label: "Chrome on Windows" },
    opened(T0 + 70, gone1, "Safari on iPhone"),
    opened(T0 + 60, gone2, "Chrome on Windows"),
    opened(T0 + 50, gone3, null),
    opened(T0 + 40, gone1, "Safari on iPhone"),
    opened(T0 + 30, null, null),
  ];
  assert.deepEqual(openedBy(lines, listed), [
    // the phone that is still listed is named by the list, though its line kept no label; with the phone's other sign-ins
    { label: "Safari on iPhone", times: [T0 + 80, T0 + 70, T0 + 40] },
    { label: "Chrome on Windows", times: [T0 + 60] },
    // a device that signed out before lines kept their label, and a line about no session: not known
    { label: null, times: [T0 + 50, T0 + 30] },
  ]);
  // two as recent: the unknown last, the rest by name, whichever came first
  const tie = [opened(T0, gone1, "Safari on iPhone"), opened(T0, gone2, null), opened(T0, gone3, "Chrome on Windows")];
  for (const order of [tie, [...tie].reverse(), [tie[1]!, tie[0]!, tie[2]!]]) assert.deepEqual(openedBy(order, listed).map((one) => one.label), ["Chrome on Windows", "Safari on iPhone", null]);
  // times are said the most recent first, whatever order they came in
  assert.deepEqual(openedBy([opened(T0 + 1, gone1, "Firefox on Linux"), opened(T0 + 3, gone2, "Firefox on Linux"), opened(T0 + 2, gone3, "Firefox on Linux")], listed), [{ label: "Firefox on Linux", times: [T0 + 3, T0 + 2, T0 + 1] }]);
  assert.deepEqual(openedBy([], listed), []);
});

test("each line in its place: wrong tries, the vault opened by other devices, and the rest", () => {
  const lines = [line({ kind: "unlock-failed", here: false, session: ID[1] }), line({ kind: "unlocked", here: false, session: ID[1] }), line({ kind: "unlocked", here: true }), line({ kind: "sign-in" }), line({ kind: "unlocked", here: false, session: null })] as unknown as Line[];
  assert.deepEqual(wrongOf(lines).map((one) => one.kind), ["unlock-failed"]);
  assert.deepEqual(openedOf(lines).map((one) => [one.kind, one.session]), [["unlocked", ID[1]], ["unlocked", null]]);
  // (this device's own opening is one of the rest)
  assert.deepEqual(restOf(lines).map((one) => [one.kind, one.here]), [["unlocked", true], ["sign-in", true]]);
});

test("an export's line is one of two kinds, the file's: each is known and said, and a line of any other kind is something else (C30)", async () => {
  const got = await listing(good({ events: [line({ kind: "exported-transactions" }), line({ kind: "exported-settings" }), line({ kind: "exported" })] }));
  assert.ok(got.ok);
  assert.deepEqual(got.lines.map((one) => one.kind), ["exported-transactions", "exported-settings", "other"]);
  assert.deepEqual(restOf(got.lines).length, 3);
});

test("vault/exported: only a session with the vault open, with what was exported and nothing else, writes a line, of the file's kind; it is shown apart and held to its number (C30, SEC-17)", async () => {
  const s = server();
  const owner = await s.device("Safari on iPhone");
  const other = await s.device("Chrome on Windows");
  const vault = newId();
  const ways = [way(vault, "passphrase"), way(vault, "recovery")];
  const exportLines = (): number => (s.db.raw.prepare("SELECT COUNT(*) AS n FROM events WHERE kind LIKE 'exported%'").all()[0] as { n: number }).n;

  // before a vault exists, or from a session that has not opened it: refused, and nothing is written
  assert.equal((await owner.ask("vault/exported", { what: "transactions" }))!.status, 423);
  assert.equal((await owner.ask("vault/start", { vault, ways }))!.status, 200);
  assert.equal((await other.ask("vault/exported", { what: "transactions" }))!.status, 423);
  // a session that locked: refused too
  assert.equal((await owner.ask("vault/lock", {}))!.status, 200);
  assert.equal((await owner.ask("vault/exported", { what: "settings" }))!.status, 423);
  assert.equal((await owner.ask("vault/unlock", { id: ways[0]!.wrapper.id, proof: ways[0]!.proof }))!.status, 200);
  // no session: refused
  assert.equal(act(s.db, { account: A, hash: (await hashOf(newToken()))!, action: "vault/exported", body: new TextEncoder().encode('{"what":"transactions"}'), proofs: [] }, T0 + 1000, cfg).status, 401);
  // anything but what was exported, from a session with the vault open: refused
  for (const body of [{}, { what: "other" }, { what: 123 }, { what: "transactions", file: "a.csv" }, { what: "settings", count: 5 }, [], null, "transactions"]) {
    assert.equal((await owner.ask("vault/exported", body as Record<string, unknown>))!.status, 400, JSON.stringify(body));
  }
  assert.equal(exportLines(), 0);

  // with the vault open: one line for each, of the file's kind, in the session's name, with nothing more than any line
  assert.equal((await owner.ask("vault/exported", { what: "transactions" }))!.status, 200);
  assert.equal((await owner.ask("vault/exported", { what: "settings" }))!.status, 200);
  const shown = ((await owner.ask("events", {}))!.json.events as Record<string, unknown>[]).filter((e) => String(e.kind).startsWith("exported"));
  for (const e of shown) assert.deepEqual(Object.keys(e).sort(), ["at", "here", "kind", "label", "session"]);
  assert.deepEqual(shown.map((e) => [e.kind, e.here, e.session, e.label]), [
    ["exported-settings", true, owner.id, "Safari on iPhone"],
    ["exported-transactions", true, owner.id, "Safari on iPhone"],
  ]);

  // another sign-in's export is shown apart, whatever came after it, by its name after it has signed out
  assert.equal((await other.ask("vault/unlock", { id: ways[0]!.wrapper.id, proof: ways[0]!.proof }))!.status, 200);
  assert.equal((await other.ask("vault/exported", { what: "transactions" }))!.status, 200);
  assert.equal((await other.ask("session/end", {}))!.status, 200);
  for (let i = 0; i < 60; i++) {
    s.later(6 * 60_000);
    const passing = await s.device("Edge on Windows");
    await passing.ask("session/end", {});
    await owner.ask("vault", {});
  }
  const after = await listing(owner.ask);
  assert.ok(after.ok);
  const theirs = after.lines.find((l) => l.kind === "exported-transactions" && l.session === other.id);
  assert.ok(theirs && !theirs.here);
  assert.deepEqual(deviceOf(theirs, after.devices), { at: "gone", label: "Chrome on Windows" });

  // a session's exports of one file are one line, at its latest: told over and over, it moves its own line to the top
  // of what is shown, which can push one line out of the newest fifty, and no more
  const others = (listed: Awaited<ReturnType<typeof listing>>): string[] => (listed.ok ? listed.lines.filter((l) => !l.kind.startsWith("exported")).map((l) => `${l.kind} ${l.session} ${l.at}`) : []);
  const before = others(await listing(owner.ask));
  for (let i = 0; i < 505; i++) assert.equal((await owner.ask("vault/exported", { what: "transactions" }))!.status, 200);
  assert.deepEqual(
    ["exported-transactions", "exported-settings"].map((kind) => (s.db.raw.prepare("SELECT COUNT(*) AS n FROM events WHERE kind = ?").all(kind)[0] as { n: number }).n),
    [2, 1],
  );
  const flooded = await listing(owner.ask);
  const still = others(flooded);
  const gone = before.filter((one) => !still.includes(one));
  assert.ok(still.every((one) => before.includes(one)));
  assert.ok(gone.length <= 1 && gone.every((one) => /^sign-(in|out) /.test(one)), JSON.stringify(gone));
  assert.ok(flooded.ok && flooded.lines.some((l) => l.kind === "exported-transactions" && l.session === other.id));
});
