// The server itself, on Cloudflare's own runtime on this machine (`wrangler dev`): the Worker, each
// person's Durable Object with its SQLite, the registry, and `Internal`, with a stand-in for the
// accounts service beside it (tests/accounts). `npm run test:server`. It is not part of `npm test`,
// which needs no runtime but Node's.
//
// The rules are tested where they are written, on Node (tests/shell.test.ts, sessions, chunks,
// request, wire). What is tested here is that the Worker applies them to real requests: T-1 and
// T-2 (two people), T-3 (sessions and handoff codes), T-6 (no marker in what the server stores),
// T-14 (quotas), T-22 (the Origin), T-23 (the gate), and what Node's SQLite cannot show: that a
// Durable Object's storage takes and gives what the code expects, and keeps it over a restart.
//
// Every request goes in through the stand-in, which passes it on untouched as if it had come to
// money.changle.test. The settings are wrangler.jsonc's own, with the gate and the origin of a test.
// The app's pages are built first (scripts/build-app.mjs), and handed out from where they were built.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import test, { after, before } from "node:test";
import { endDevice, endOthers, listing, restOf, type Listing } from "../../src/app/devices";
import type { Ask } from "../../src/app/door";
import { base64url, newId } from "../../src/core/ids";
import { HEAD_MAX, packPush, unpackPulled, unpackPushed } from "../../src/server/wire";
import { MemoryCache } from "../../src/vault/memory";
import { LIMITS, Store } from "../../src/vault/sync";
import { HttpRemote } from "../../src/web/remote";
import { testVault } from "../vaulthelp";
import { isAccount } from "../../src/server/request";
import { MAIN, ORIGIN, plainJson, start as startServer, type Server } from "./run";
import { CONSENT_ITEMS, CURRENT, HASHES } from "../../src/core/consent";
import { SPENDING, RESEARCH_HASH, RESEARCH_VERSION, monthAt, shiftMonth, researchCsv, type ResearchReport } from "../../src/server/research-schema";
import { inboxHash, newInboxToken, openDrop } from "../../src/core/inbox-seal";

// Parallel worktrees can run these checks on separate ports. CI keeps the existing defaults.
const start: typeof startServer = (port, ...args) => startServer(port + Number(process.env.MONEYLENS_TEST_PORT_OFFSET ?? 0), ...args);

/** Two people who are let in, and one who is not. */
const [A, B, C] = ["utestaaaa1", "utestbbbb2", "utestcccc3"];
const MARKER = "MARKER-CAFE-MAPLE-7731";

// ---------------------------------------------------------------------------------------------
// A browser, as far as these tests need one
// ---------------------------------------------------------------------------------------------

/** The cookies a browser would hold for this origin. */
type Jar = Map<string, string>;

/** What every answer carries (SEC-1), and what none does. */
function checked(answer: Response): Response {
  assert.equal(answer.headers.get("Cache-Control"), "no-store, no-transform");
  assert.equal(answer.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(answer.headers.get("Referrer-Policy"), "no-referrer");
  assert.equal(answer.headers.get("Strict-Transport-Security"), "max-age=31536000; includeSubDomains");
  assert.equal(answer.headers.get("X-Frame-Options"), "DENY");
  assert.equal(answer.headers.get("Cross-Origin-Opener-Policy"), "same-origin");
  assert.match(answer.headers.get("Permissions-Policy") ?? "", /^camera=\(\), microphone=\(\), geolocation=\(\), /);
  assert.match(answer.headers.get("Content-Security-Policy") ?? "", /default-src 'none'; frame-ancestors 'none'/);
  for (const [name] of answer.headers) assert.ok(!/^access-control-|^x-ml-/i.test(name), `an answer carries ${name}`);
  return answer;
}

function took(jar: Jar, answer: Response): void {
  for (const set of answer.headers.getSetCookie()) {
    const [, name, value] = /^([^=]+)=([^;]*)/.exec(set)!;
    // every cookie is host-only, for this origin's own requests, and out of scripts' reach (ARCH-4)
    assert.match(set, /^__Host-ml(-n)?=[^;]*; Max-Age=\d+; Path=\/; Secure; HttpOnly; SameSite=Strict$/, set);
    if (/Max-Age=0;/.test(set)) jar.delete(name!);
    else jar.set(name!, value!);
  }
}

type Sent = { headers?: Record<string, string>; origin?: string | null; method?: string };

async function send(server: Server, path: string, body: string | Uint8Array | null, jar: Jar, { headers = {}, origin = ORIGIN, method = "POST" }: Sent = {}): Promise<Response> {
  const answer = checked(
    await fetch(`${server.base}${path}`, {
      method,
      redirect: "manual",
      headers: {
        ...(origin === null ? {} : { Origin: origin }),
        ...(body === null ? {} : { "Content-Type": typeof body === "string" ? "application/json" : "application/octet-stream" }),
        ...(jar.size ? { Cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") } : {}),
        ...headers,
      },
      ...(body === null ? {} : { body: body as BodyInit }),
    }),
  );
  took(jar, answer);
  return answer;
}
const said = async (answer: Response): Promise<[number, unknown]> => [answer.status, ((await answer.json()) as { why?: unknown }).why];

/** A handoff code, made by the stand-in for the accounts service as the main site would have one made for whoever is signed in there. */
async function codeFor(server: Server, id: string, nonce: string, more: { master?: boolean; aud?: string; during?: Notice } = {}): Promise<string> {
  const made = await fetch(`${server.base}/test/mint`, { method: "POST", body: JSON.stringify({ id, nonce, master: more.master ?? false, aud: more.aud ?? "moneylens", during: more.during }) });
  return ((await made.json()) as { code: string }).code;
}
/** A notice from the accounts service that is sent, and heard, while a code is being traded: after the trade, before its answer (tests/accounts/worker.ts). */
type Notice = { what: "gone" | "changed"; id: string };

/** Signs in as an account, the whole way round: /enter, the nonce to the main site, a code back, the trade. */
async function signInAs(server: Server, account: string, more: { master?: boolean; during?: Notice } = {}): Promise<{ jar: Jar; answer: Response }> {
  const jar: Jar = new Map();
  const entered = await send(server, "/enter", null, jar, { method: "GET", origin: null });
  assert.equal(entered.status, 302);
  const nonce = new URL(entered.headers.get("Location")!).searchParams.get("handoff")!;
  const answer = await send(server, "/api/session", JSON.stringify({ code: await codeFor(server, account, nonce, more) }), jar);
  return { jar, answer };
}

async function beginVault(server: Server, jar: Jar, vault: string): Promise<Response> {
  const key = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64");
  return send(server, "/api/vault/start", JSON.stringify({ vault, ways: [{ kind: "account", key }] }), jar);
}
const unlockAs = (server: Server, jar: Jar, vault: string): Promise<Response> => send(server, "/api/vault/open", JSON.stringify({ vault }), jar);

/** The device's own way to the server (web/remote.ts), with this jar's cookies. */
const remoteFor = (server: Server, jar: Jar): HttpRemote =>
  new HttpRemote(async (input, init) => {
    const { headers, body } = init as { headers: Record<string, string>; body: string | Uint8Array };
    return send(server, new URL(String(input), "https://x").pathname, body, jar, { headers });
  });

// ---------------------------------------------------------------------------------------------
// The gate open to a list
// ---------------------------------------------------------------------------------------------

let server: Server;
before(async () => {
  execFileSync("node", ["scripts/build-app.mjs"], { stdio: "ignore" });
  server = await start(8795, { GATE: "list", ALLOWED_ACCOUNTS: `${A},${B}`, QUOTA_WRITES_PER_DAY: "10" });
});
after(async () => {
  await server.stop();
  rmSync(server.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

test("C57 on the platform: optional answers, replacement, deletion, isolation, invitations and owner-only totals", async () => {
  const ids = ["utestsurvey1","utestsurvey2"];
  const run = await start(8857, {GATE:"list",ALLOWED_ACCOUNTS:ids.join(",")});
  try {
    const owner=await signInAs(run,ids[0]!,{master:true}), user=await signInAs(run,ids[1]!);
    const call=(action:string,jar:Jar,body:unknown={})=>send(run,"/api/"+action,JSON.stringify(body),jar);
    for(const action of ["survey","survey/save","survey/delete","survey/invite"]){
      assert.deepEqual(await said(await call(action,new Map())),[401,"signed-out"]);
      assert.deepEqual(await said(await send(run,"/api/"+action,"{}",user.jar,{origin:"https://other.invalid"})),[403,"origin"]);
    }
    assert.equal((await beginVault(run,user.jar,newId())).status,200);
    const readUser=async(imports=0)=>await(await call("survey",user.jar,{imports})).json() as {answers:object;day:string|null;invite:boolean};
    assert.equal((await readUser(1)).invite,false);assert.equal((await readUser(2)).invite,true);
    assert.equal((await call("survey/invite",user.jar,{choice:"later"})).status,200);
    assert.equal((await readUser(2)).invite,false);
    for(const choice of ["answer","never"]){assert.equal((await call("survey/invite",user.jar,{choice})).status,200);assert.equal((await readUser(100)).invite,false);}
    assert.equal((await call("survey/save",user.jar,{answers:{age:"25-34",recommend:"10",wants:["ai","other"],other:"Invented platform request"}})).status,200);
    assert.deepEqual((await readUser()).answers,{age:"25-34",wants:["ai","other"],recommend:"10",other:"Invented platform request"});
    assert.deepEqual((await(await call("survey",owner.jar)).json() as {answers:object}).answers,{});
    assert.equal((await call("owner",user.jar)).status,404);
    type Totals={counts:{question:string;answer:string;n:number}[];answered:Record<string,number>;nps:number|null};
    const totals=async()=> (await(await call("owner",owner.jar)).json() as {survey:Totals}).survey;
    let view=await totals();assert.equal(view.answered.age,1);assert.equal(view.answered.gender,0);assert.equal(view.answered.wants,1);assert.equal(view.nps,null,"one answer: no NPS for the owner yet");assert.equal(view.counts.some(c=>c.question==="age"),false,"one answer: no option totals yet (SHOWN_FROM)");assert.ok(view.counts.some(c=>c.question==="other"));
    assert.equal((await call("survey/save",user.jar,{answers:{age:"35-44",recommend:"3"}})).status,200);
    view=await totals();assert.equal(view.nps,null);assert.equal(view.answered.recommend,1);assert.equal(view.answered.wants,0);assert.equal(view.counts.some(c=>c.question==="other"),false);
    assert.equal((await call("survey/save",user.jar,{answers:{recommend:"11"}})).status,400);
    assert.equal((await call("survey/delete",user.jar)).status,200);
    assert.equal((await call("survey/delete",user.jar)).status,200);
    assert.deepEqual((await readUser()).answers,{});assert.equal((await readUser()).day,null);
    view=await totals();assert.equal(view.nps,null);assert.ok(Object.values(view.answered).every(n=>n===0));assert.deepEqual(view.counts,[]);
    assert.equal((await call("survey/save",user.jar,{answers:{}})).status,200);assert.deepEqual((await totals()).counts,[]);
    await call("usage",user.jar,{"survey-done":1});
    const shown=await(await call("owner",owner.jar)).json() as {usage:{event:string;n:number}[]};
    assert.equal(shown.usage.find(c=>c.event==="survey-done")?.n,1);
    assert.equal((await call("survey/save",user.jar,{answers:{city:"burnaby",recommend:"9"}})).status,200);
    assert.equal((await fetch(`${run.base}/test/gone?id=${ids[1]}`)).status,200);
    assert.deepEqual((await totals()).counts,[],"account deletion subtracts the last contribution");
  } finally {await run.stop();rmSync(run.kept,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
});

test("only the app's page, the security contact, /enter and POST /api answer, with the same headers on everything", async () => {
  const none: Jar = new Map();
  for (const path of ["/index.html", "/index", "/api", "/enterprise", "/enter/", "/.well-known/security.txt/", "/.well-known/", "/API/sessions", "/assets", "/assets/", "/assets/nothing.js", "/assets/fonts", "/assets/..%2findex.html", "/assets/..%2flicences.txt", "/assets//icon.svg", "/assets/icon.svg/", "/licences", "/Licences.txt", "//"])
    assert.deepEqual(await said(await send(server, path, null, none, { method: "GET", origin: null })), [404, "no-such-thing"], path);
  assert.deepEqual(await said(await send(server, "/api/nothing", "{}", none)), [404, "no-such-thing"]);
  // how to report a security problem (SEC-14): plain text, from the Worker itself
  for (const path of ["/.well-known/security.txt", "/.well-known/security-policy.txt"]) {
    const told = await send(server, path, null, none, { method: "GET", origin: null });
    assert.deepEqual([told.status, told.headers.get("Content-Type")], [200, "text/plain; charset=utf-8"], path);
    assert.match(await told.text(), /security@changle\.ca/, path);
  }
  // /api is POST only, whatever is asked for
  for (const method of ["GET", "PUT", "DELETE", "PATCH", "OPTIONS"]) {
    const answer = await send(server, "/api/sessions", null, none, { method });
    assert.deepEqual([answer.status, answer.headers.get("Allow")], [405, "POST"], method);
  }
  assert.equal((await send(server, "/enter", "{}", none)).status, 405);
  // /enter: a nonce in a cookie, and the same nonce on its way to the main site
  const jar: Jar = new Map();
  const entered = await send(server, "/enter", null, jar, { method: "GET", origin: null });
  const to = new URL(entered.headers.get("Location")!);
  assert.deepEqual([entered.status, to.origin, to.pathname, [...to.searchParams.keys()]], [302, MAIN, "/tools/finance", ["handoff"]]);
  assert.match(to.searchParams.get("handoff")!, /^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual([...jar], [["__Host-ml-n", to.searchParams.get("handoff")]]);
  // (each one is new)
  const again: Jar = new Map();
  await send(server, "/enter", null, again, { method: "GET", origin: null });
  assert.notEqual(again.get("__Host-ml-n"), jar.get("__Host-ml-n"));
  // only from this origin's own page (or a browser that does not say where from): sent to /enter from anywhere else, a browser is shown the page and no sign-in is begun
  for (const from of ["cross-site", "same-site", "none"]) {
    const sent: Jar = new Map();
    const shown = await send(server, "/enter", null, sent, { method: "GET", origin: null, headers: { "Sec-Fetch-Site": from } });
    assert.deepEqual([shown.status, shown.headers.get("Location"), [...sent]], [302, `${ORIGIN}/`, []], from);
  }
  const own: Jar = new Map();
  assert.equal(new URL((await send(server, "/enter", null, own, { method: "GET", origin: null, headers: { "Sec-Fetch-Site": "same-origin" } })).headers.get("Location")!).origin, MAIN);
  assert.equal(own.size, 1);
});

test("a request whose Origin is not this origin gets nothing, sync included (T-22)", async () => {
  const { jar } = await signInAs(server, A);
  const paths = ["session", "session/end", "sessions", "sessions/end", "vault", "vault/start", "sync/pull", "sync/push", "events", "usage", "feedback", "owner", "nothing"];
  for (const path of paths) {
    const body = path === "sync/push" ? new Uint8Array(8) : "{}";
    for (const origin of [null, "https://changle.ca", "https://evil.example", "http://money.changle.test", "https://money.changle.test.evil.example", "https://MONEY.changle.test", "null", `${ORIGIN}/`])
      assert.deepEqual(await said(await send(server, `/api/${path}`, body, new Map(jar), { origin })), [403, "origin"], `${path} from ${origin}`);
    // the right Origin on a request the browser says came from another site, or from a page of the main site
    for (const site of ["cross-site", "same-site", "none"]) assert.deepEqual(await said(await send(server, `/api/${path}`, body, new Map(jar), { headers: { "Sec-Fetch-Site": site } })), [403, "origin"], `${path} ${site}`);
  }
  // and with it, from this origin's own page, the same request is answered
  assert.equal((await send(server, "/api/sessions", "{}", jar, { headers: { "Sec-Fetch-Site": "same-origin" } })).status, 200);
  // nothing above signed anyone out
  assert.equal((await send(server, "/api/sessions", "{}", jar)).status, 200);
});

test("a handoff code works once, for its audience and its browser, and a session is what gets in (T-3)", async () => {
  const fresh = async (): Promise<{ jar: Jar; nonce: string }> => {
    const jar: Jar = new Map();
    const entered = await send(server, "/enter", null, jar, { method: "GET", origin: null });
    return { jar, nonce: new URL(entered.headers.get("Location")!).searchParams.get("handoff")! };
  };
  // the trade: a session cookie, and the nonce's cookie is gone
  const one = await fresh();
  const code = await codeFor(server, A, one.nonce);
  assert.match(code, /^[A-Za-z0-9_-]{43}$/);
  const traded = await send(server, "/api/session", JSON.stringify({ code }), one.jar);
  assert.deepEqual([traded.status, await traded.json()], [200, { ok: true }]);
  assert.deepEqual([...one.jar.keys()], ["__Host-ml"]);
  assert.match(one.jar.get("__Host-ml")!, new RegExp(`^${A}\\.[A-Za-z0-9_-]{43}$`));
  assert.equal((await send(server, "/api/sessions", "{}", one.jar)).status, 200);
  // the same code again, from the same browser state: nothing
  const replay: Jar = new Map([["__Host-ml-n", one.nonce]]);
  assert.deepEqual(await said(await send(server, "/api/session", JSON.stringify({ code }), replay)), [401, "code"]);
  assert.deepEqual([...replay], []);
  // a code made for another audience; one bound to another browser's nonce; one for an id that is no account
  for (const make of [(nonce: string) => codeFor(server, A, nonce, { aud: "split" }), () => codeFor(server, A, newId() + newId()), (nonce: string) => codeFor(server, "not an account", nonce), async () => base64url(crypto.getRandomValues(new Uint8Array(32)))]) {
    const next = await fresh();
    assert.deepEqual(await said(await send(server, "/api/session", JSON.stringify({ code: await make(next.nonce) }), next.jar)), [401, "code"]);
    assert.deepEqual([...next.jar], []);
  }
  // without the cookie from /enter nothing is traded, and the code is not spent on it
  const lost = await fresh();
  const kept = await codeFor(server, A, lost.nonce);
  assert.deepEqual(await said(await send(server, "/api/session", JSON.stringify({ code: kept }), new Map())), [400, "no-nonce"]);
  assert.equal((await send(server, "/api/session", JSON.stringify({ code: kept }), lost.jar)).status, 200);
  // what is no code at all
  for (const body of ["{}", "[]", "nope", JSON.stringify({ code: 5 }), JSON.stringify({ code: "short" }), JSON.stringify({ code: "has spaces in it, and is long enough" })]) {
    const next = await fresh();
    assert.deepEqual(await said(await send(server, "/api/session", body, next.jar)), [400, "bad-request"], body);
  }
  // no session, a made-up one, another site's token, two cookies of the name: nothing, and the cookie is cleared
  for (const cookie of [null, `${A}.${"x".repeat(43)}`, "eyJhbGciOiJIUzI1NiJ9.e30.abc", `${A}.short`, "garbage"]) {
    const jar: Jar = new Map(cookie === null ? [] : [["__Host-ml", cookie]]);
    assert.deepEqual(await said(await send(server, "/api/sessions", "{}", jar)), [401, "signed-out"], String(cookie));
    assert.deepEqual([...jar], []);
  }
  const doubled = await send(server, "/api/sessions", "{}", new Map(), { headers: { Cookie: `__Host-ml=${one.jar.get("__Host-ml")}; __Host-ml=${one.jar.get("__Host-ml")}` } });
  assert.equal(doubled.status, 401);
  // signing out ends it here and now, and clears the cookie
  const out = await send(server, "/api/session/end", "{}", one.jar);
  assert.deepEqual([out.status, [...one.jar]], [200, []]);
});

test("the gate: an account that is not on the list gets nothing from any route (T-23)", async () => {
  const refused = await signInAs(server, C);
  assert.deepEqual(await said(refused.answer), [403, "not-admitted"]);
  assert.deepEqual([...refused.jar], []);
  // the owner is not on the list either
  assert.deepEqual(await said((await signInAs(server, C, { master: true })).answer), [403, "not-admitted"]);
  // a cookie that names such an account, with any token, and with the token of someone who is let in
  const { jar } = await signInAs(server, A);
  const token = jar.get("__Host-ml")!.split(".")[1]!;
  for (const path of ["session/end", "sessions", "sessions/end", "vault", "vault/start", "sync/pull", "events"]) {
    for (const cookie of [`${C}.${"y".repeat(43)}`, `${C}.${token}`]) {
      const forged: Jar = new Map([["__Host-ml", cookie]]);
      assert.deepEqual(await said(await send(server, `/api/${path}`, "{}", forged)), [403, "not-admitted"], path);
      assert.deepEqual([...forged], []);
    }
  }
  assert.deepEqual(await said(await send(server, "/api/sync/push", new Uint8Array(8), new Map([["__Host-ml", `${C}.${token}`]]))), [403, "not-admitted"]);
});

test("two people: each gets their own, through every route, and neither the other's (T-1, T-2)", async () => {
  const [a, b] = [await signInAs(server, A), await signInAs(server, B)];
  const [vaultA, vaultB] = [newId(), newId()];
  assert.equal((await beginVault(server, a.jar, vaultA)).status, 200);
  assert.equal((await beginVault(server, b.jar, vaultB)).status, 200);
  const blob = (fill: number): Uint8Array => new Uint8Array(100).fill(fill);
  const [chunkA, chunkB] = [newId(), newId()];
  const push = async (jar: Jar, vault: string, id: string, fill: number): Promise<unknown> => unpackPushed(new Uint8Array(await (await send(server, "/api/sync/push", packPush(vault, [{ id, base: 0, blob: blob(fill) }]), jar)).arrayBuffer()));
  const pull = async (jar: Jar, vault: string): Promise<unknown> => unpackPulled(new Uint8Array(await (await send(server, "/api/sync/pull", JSON.stringify({ vault, since: 0 }), jar)).arrayBuffer()));
  assert.deepEqual(await push(a.jar, vaultA, chunkA, 1), { ok: true, versions: [{ id: chunkA, version: 1 }] });
  assert.deepEqual(await push(b.jar, vaultB, chunkB, 2), { ok: true, versions: [{ id: chunkB, version: 1 }] });
  // each pulls what is theirs
  const mine = (await pull(a.jar, vaultA)) as { ok: true; chunks: { id: string; blob: Uint8Array }[] };
  assert.deepEqual(mine.chunks, [{ id: chunkA, version: 1, blob: blob(1) }]);
  // A names B's vault, and B's chunk: A's own database is asked, which holds neither
  assert.deepEqual(await pull(a.jar, vaultB), { ok: false, why: "wrong-vault" });
  assert.deepEqual(await push(a.jar, vaultB, chunkB, 9), { ok: false, why: "wrong-vault" });
  assert.deepEqual(await push(a.jar, vaultA, chunkB, 9), { ok: true, versions: [{ id: chunkB, version: 2 }] });
  assert.deepEqual(((await pull(b.jar, vaultB)) as typeof mine).chunks, [{ id: chunkB, version: 1, blob: blob(2) }]);
  // A's token under B's name is asked for in B's database, which does not know it; and is not signed in as A either way
  const tokenA = a.jar.get("__Host-ml")!.split(".")[1]!;
  for (const path of ["sessions", "vault", "events", "sync/pull", "session/end", "sessions/end", "vault/start"]) assert.deepEqual(await said(await send(server, `/api/${path}`, "{}", new Map([["__Host-ml", `${B}.${tokenA}`]]))), [401, "signed-out"], path);
  // the lists are each person's own, and one cannot end the other's session by its id
  const sessionsOf = async (jar: Jar): Promise<{ id: string; here: boolean }[]> => ((await (await send(server, "/api/sessions", "{}", jar)).json()) as { sessions: { id: string; here: boolean }[] }).sessions;
  const [listA, listB] = [await sessionsOf(a.jar), await sessionsOf(b.jar)];
  assert.ok(listA.every((one) => !listB.some((other) => other.id === one.id)));
  const hers = listB.find((one) => one.here)!.id;
  assert.deepEqual(await said(await send(server, "/api/sessions/end", JSON.stringify({ id: hers }), a.jar)), [404, "no-session"]);
  assert.equal((await send(server, "/api/sessions", "{}", b.jar)).status, 200);
  assert.equal(((await (await send(server, "/api/vault", "{}", b.jar)).json()) as { vault: string }).vault, vaultB);
  // signing out everywhere else is everywhere else of one's own
  assert.equal((await send(server, "/api/sessions/end", JSON.stringify({ others: true }), a.jar)).status, 200);
  assert.equal((await send(server, "/api/sessions", "{}", b.jar)).status, 200);
});

test("devices sync through it, and what it stores holds none of what they wrote (T-6)", async () => {
  const account = "utestsync4";
  const listed = await start(8796, { GATE: "list", ALLOWED_ACCOUNTS: account });
  try {
    const vault = await testVault();
    const [phone, laptop] = [await signInAs(listed, account), await signInAs(listed, account)];
    assert.equal((await beginVault(listed, phone.jar, vault.id)).status, 200);
    const [one, two] = [await Store.open(vault, new MemoryCache()), await Store.open(vault, new MemoryCache())];
    // The laptop is signed in and has not unlocked: its sync reports no answer, and its way to the server says why.
    const early = remoteFor(listed, laptop.jar);
    const shut = await two.sync(early);
    assert.deepEqual([shut.ok, !shut.ok && shut.why, early.locked, early.signedOut], [false, "offline", true, null]);
    assert.equal((await unlockAs(listed, laptop.jar, vault.id)).status, 200);
    // (and once it has unlocked, the same way to the server says so no longer)
    assert.ok((await two.sync(early)).ok);
    assert.equal(early.locked, false);
    const ids = Array.from({ length: 40 }, () => newId());
    ids.forEach((id, i) => assert.deepEqual(one.add("txn", "t/2026-10", { id, description: `${MARKER} ${i}`, amount: -450 - i, posted: "2026-10-02" }), { ok: true }));
    const first = await one.sync(remoteFor(listed, phone.jar));
    assert.ok(first.ok && first.sent > 0, JSON.stringify(first));
    const second = await two.sync(remoteFor(listed, laptop.jar));
    assert.ok(second.ok && second.received > 0, JSON.stringify(second));
    assert.equal(two.list("txn").length, 40);
    // each changes something else, and they come to the same
    assert.deepEqual(one.change(ids[0]!, { note: `${MARKER} from the phone` }), { ok: true });
    assert.deepEqual(two.change(ids[1]!, { note: `${MARKER} from the laptop` }), { ok: true });
    for (const [store, jar] of [[one, phone.jar], [two, laptop.jar], [one, phone.jar]] as const) assert.ok((await store.sync(remoteFor(listed, jar))).ok);
    const sorted = (store: Store): string => JSON.stringify(store.list("txn").map((value) => JSON.stringify(value)).sort());
    assert.equal(sorted(one), sorted(two));
    assert.ok(sorted(one).includes(`${MARKER} from the laptop`) && sorted(two).includes(`${MARKER} from the phone`));
    // a device that is signed out: its sync reports no answer, and its way to the server says why
    const way = remoteFor(listed, laptop.jar);
    assert.ok((await two.sync(way)).ok);
    assert.equal(way.signedOut, null);
    await send(listed, "/api/session/end", "{}", laptop.jar);
    const cut = await two.sync(way);
    assert.deepEqual([cut.ok, !cut.ok && cut.why, way.signedOut], [false, "offline", 401]);
    // Stopped, so that everything is on disk; then every file the runtime kept is searched for the marker, as text and
    // as the UTF-16 some stores use. (That there is something to search is checked too.)
    await listed.stop();
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else files.push(path);
      }
    };
    walk(join(listed.kept, "state"));
    let bytes = 0;
    for (const file of files) {
      const held = readFileSync(file);
      bytes += held.length;
      for (const needle of [Buffer.from(MARKER, "utf8"), Buffer.from(MARKER, "utf16le"), Buffer.from("from the phone", "utf8")]) assert.equal(held.indexOf(needle), -1, `${file} holds what a device wrote`);
    }
    assert.ok(bytes > 10_000, `only ${bytes} bytes were kept`);
  } finally {
    await listed.stop();
    rmSync(listed.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("devices report opened and locked sessions and can end other sessions", async () => {
  const account = "utestdoor9";
  const open = await start(8793, { GATE: "list", ALLOWED_ACCOUNTS: account });
  try {
    const [phone, laptop] = [await signInAs(open, account), await signInAs(open, account)];
    const vault = newId();
    assert.equal((await beginVault(open, phone.jar, vault)).status, 200);
    assert.equal((await unlockAs(open, laptop.jar, vault)).status, 200);
    const tablet = await signInAs(open, account);
    assert.equal((await unlockAs(open, tablet.jar, vault)).status, 200);
    const askAs =
      (jar: Jar): Ask =>
      async (action, body = {}) => {
        const answer = await send(open, `/api/${action}`, JSON.stringify(body), jar);
        return { status: answer.status, json: (await answer.json().catch(() => ({}))) as Record<string, unknown> };
      };
    const shown = await listing(askAs(tablet.jar));
    assert.ok(shown.ok);
    assert.deepEqual(shown.devices.map((one) => [one.here, one.unlocked, one.opened]).sort(), [[false, true, true], [false, true, true], [true, true, true]]);
    const laptopHere = (await listing(askAs(laptop.jar))) as Extract<Listing, { ok: true }>;
    const laptopId = laptopHere.devices.find((one) => one.here)!.id;
    // the laptop locks: it is signed in still, counts as holding nothing open, and is still said to have opened the vault
    assert.equal((await send(open, "/api/vault/lock", "{}", laptop.jar)).status, 200);
    const locked = (await listing(askAs(tablet.jar))) as Extract<Listing, { ok: true }>;
    assert.deepEqual(Object.fromEntries(locked.devices.map((one) => [one.id, [one.unlocked, one.opened]]))[laptopId], [false, true]);
    assert.deepEqual([locked.devices.filter((one) => one.unlocked).length, locked.devices.filter((one) => one.opened).length], [2, 3]);
    // (a fourth device that only signs in has opened nothing)
    const fourth = await signInAs(open, account);
    const seenByFourth = (await listing(askAs(fourth.jar))) as Extract<Listing, { ok: true }>;
    assert.deepEqual(seenByFourth.devices.filter((one) => one.here).map((one) => [one.unlocked, one.opened]), [[false, false]]);
    assert.equal((await send(open, "/api/session/end", "{}", fourth.jar)).status, 200);
    // the tablet signs the laptop out: it is in no list any more and it can ask nothing
    assert.equal(await endDevice(askAs(tablet.jar), laptopId), "ok");
    assert.equal(await endDevice(askAs(tablet.jar), laptopId), "gone");
    const after = (await listing(askAs(tablet.jar))) as Extract<Listing, { ok: true }>;
    assert.deepEqual([after.devices.length, after.devices.some((one) => one.id === laptopId), after.wrong], [2, false, 0]);
    assert.deepEqual(await listing(askAs(new Map(laptop.jar))), { ok: false, why: "signed-out" });
    // and all the others at once: the phone goes, the tablet stays
    assert.deepEqual(await endOthers(askAs(tablet.jar)), { ok: true, ended: 1 });
    assert.deepEqual(await endOthers(askAs(tablet.jar)), { ok: true, ended: 0 });
    assert.deepEqual(await listing(askAs(new Map(phone.jar))), { ok: false, why: "signed-out" });
    const alone = (await listing(askAs(tablet.jar))) as Extract<Listing, { ok: true }>;
    assert.deepEqual(alone.devices.map((one) => [one.here, one.unlocked]), [[true, true]]);
    assert.deepEqual(restOf(alone.lines).slice(0, 2).map((one) => [one.kind, one.here]), [["sessions-ended", true], ["session-ended", true]]);
  } finally {
    await open.stop();
    rmSync(open.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("bodies: of the stated kind, with a stated length, and no longer than the kind may be (SEC-5)", async () => {
  const { jar } = await signInAs(server, A);
  // the wrong kind for the route, or none
  assert.deepEqual(await said(await send(server, "/api/sessions", "{}", jar, { headers: { "Content-Type": "text/plain" } })), [415, "content-type"]);
  assert.deepEqual(await said(await send(server, "/api/sessions", "{}", jar, { headers: { "Content-Type": "application/x-www-form-urlencoded" } })), [415, "content-type"]);
  assert.deepEqual(await said(await send(server, "/api/sync/push", "{}", jar)), [415, "content-type"]);
  assert.deepEqual(await said(await send(server, "/api/sync/pull", new Uint8Array(4), jar)), [415, "content-type"]);
  assert.equal((await send(server, "/api/sessions", "{}", jar, { headers: { "Content-Type": "application/json; charset=utf-8" } })).status, 200);
  // too long for what it is
  assert.deepEqual(await said(await send(server, "/api/sessions", JSON.stringify({ pad: "x".repeat(5000) }), jar)), [413, "too-big"]);
  assert.deepEqual(await said(await send(server, "/api/session", JSON.stringify({ code: "x".repeat(5000) }), new Map([["__Host-ml-n", newId() + newId()]]))), [413, "too-big"]);
  // (the largest push is a frame's four bytes of length, the largest head, and a batch of blobs: one byte more is too long)
  assert.deepEqual(await said(await send(server, "/api/sync/push", new Uint8Array(4 + HEAD_MAX + LIMITS.batchBytes + 1), jar)), [413, "too-big"]);
  // (a session that has not unlocked its vault is told so, whatever it pushes; this one unlocks, and then its push is looked at)
  assert.deepEqual(await said(await send(server, "/api/sync/push", new Uint8Array(64), jar)), [423, "locked"]);
  const held = ((await (await send(server, "/api/vault", "{}", jar)).json()) as { vault: string | null }).vault;
  assert.equal((held === null ? await beginVault(server, jar, newId()) : await unlockAs(server, jar, held)).status, 200);
  // as long as a push may be, and no frame: read, and refused for what it is
  assert.deepEqual(await said(await send(server, "/api/sync/push", new Uint8Array(4 + HEAD_MAX + LIMITS.batchBytes), jar)), [400, "bad-request"]);
  // a body sent in pieces, with no length stated
  const status = await new Promise<number>((done, failed) => {
    const request = http.request(`${server.base}/api/sessions`, { method: "POST", headers: { Origin: ORIGIN, "Content-Type": "application/json", Cookie: `__Host-ml=${jar.get("__Host-ml")}`, "Transfer-Encoding": "chunked" } }, (answer) => {
      answer.resume();
      done(answer.statusCode ?? 0);
    });
    request.on("error", failed);
    request.write("{");
    request.end("}");
  });
  assert.equal(status, 411);
  assert.equal((await send(server, "/api/sessions", "{}", jar)).status, 200);
});

test("the day's writes are counted, and the count holds (T-14)", async () => {
  const { jar } = await signInAs(server, B);
  const held = ((await (await send(server, "/api/vault", "{}", jar)).json()) as { vault: string | null; limits: { writesPerDay: number } });
  assert.equal(held.limits.writesPerDay, 10);
  const vault = held.vault ?? newId();
  if (held.vault === null) assert.equal((await beginVault(server, jar, vault)).status, 200);
  else assert.equal((await unlockAs(server, jar, vault)).status, 200);
  const push = async (count: number): Promise<{ ok: boolean; why?: string }> => unpackPushed(new Uint8Array(await (await send(server, "/api/sync/push", packPush(vault, Array.from({ length: count }, () => ({ id: newId(), base: 0, blob: new Uint8Array(64).fill(7) }))), jar)).arrayBuffer())) as { ok: boolean; why?: string };
  // (whatever this account wrote in the tests before this one counts too: fill the day, then one more)
  let room = 10;
  while (room > 0 && !(await push(room)).ok) room--;
  assert.deepEqual(await push(1), { ok: false, why: "quota-writes" });
  assert.deepEqual(await push(1), { ok: false, why: "quota-writes" });
  // reading is not writing
  assert.equal((await send(server, "/api/sync/pull", JSON.stringify({ vault, since: 0 }), jar)).status, 200);
});

test("the accounts service says an email changed, or an account is gone (ARCH-9, ARCH-10)", async () => {
  const account = "utestgone5";
  const open = await start(8797, { GATE: "list", ALLOWED_ACCOUNTS: `${account},${A}` });
  try {
    const tell = async (what: "gone" | "changed", id: string): Promise<number> => (await fetch(`${open.base}/test/${what}?id=${encodeURIComponent(id)}`)).status;
    const noted = async (): Promise<number> => ((await (await fetch(`${open.base}/test/count`)).json()) as { accounts: number }).accounts;
    // The registry: an account is noted the first time it signs in, and once. One that is not let in is not noted.
    assert.equal(await noted(), 0);
    assert.equal((await signInAs(open, C)).answer.status, 403);
    assert.equal(await noted(), 0);
    const [phone, laptop, bystander] = [await signInAs(open, account), await signInAs(open, account), await signInAs(open, A)];
    assert.equal(await noted(), 2);
    const vault = newId();
    assert.equal((await beginVault(open, phone.jar, vault)).status, 200);
    const chunk = newId();
    assert.equal((await send(open, "/api/sync/push", packPush(vault, [{ id: chunk, base: 0, blob: new Uint8Array(64).fill(3) }]), phone.jar)).status, 200);
    // the email changed: every device signs in again, and what is kept stays
    assert.equal(await tell("changed", account), 200);
    for (const jar of [phone.jar, laptop.jar]) assert.deepEqual(await said(await send(open, "/api/sessions", "{}", new Map(jar))), [401, "signed-out"]);
    const back = await signInAs(open, account);
    assert.equal(((await (await send(open, "/api/vault", "{}", back.jar)).json()) as { vault: string }).vault, vault);
    const events = ((await (await send(open, "/api/events", "{}", back.jar)).json()) as { events: { kind: string }[] }).events.map((e) => e.kind);
    assert.deepEqual(events.slice(0, 2), ["sign-in", "email-changed"]);
    // the account is gone: nothing of it is left, and saying so twice is saying it once
    assert.equal(await tell("gone", account), 200);
    assert.equal(await noted(), 1);
    assert.equal(await tell("gone", account), 200);
    assert.equal(await noted(), 1);
    assert.deepEqual(await said(await send(open, "/api/sessions", "{}", new Map(back.jar))), [401, "signed-out"]);
    // (were the account to exist again, it would start from nothing: no vault, no chunk, no event before this sign-in)
    const reborn = await signInAs(open, account);
    assert.equal(((await (await send(open, "/api/vault", "{}", reborn.jar)).json()) as { vault: null }).vault, null);
    assert.deepEqual(((await (await send(open, "/api/events", "{}", reborn.jar)).json()) as { events: { kind: string }[] }).events.map((e) => e.kind), ["sign-in"]);
    // an account that was never here, either way: done, without complaint. What is no account: an error, for the caller to see.
    assert.deepEqual([await tell("gone", "utestnever6"), await tell("changed", "utestnever6")], [200, 200]);
    assert.deepEqual([await tell("gone", "not an account"), await tell("changed", "")], [500, 500]);
    // nobody else was touched
    assert.equal((await send(open, "/api/sessions", "{}", bystander.jar)).status, 200);
  } finally {
    await open.stop();
    rmSync(open.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("accountHeld validates notices and never initiates erasure or signs devices out", async () => {
  const account = "utestheld7";
  const open = await start(8805, { GATE: "list", ALLOWED_ACCOUNTS: account });
  try {
    const held = async (id: string, until: string): Promise<number> => (await fetch(`${open.base}/test/held?id=${encodeURIComponent(id)}&until=${encodeURIComponent(until)}`)).status;
    const [phone, laptop] = [await signInAs(open, account), await signInAs(open, account)];
    const vault = newId();
    assert.equal((await beginVault(open, phone.jar, vault)).status, 200);
    const until = Date.now() + 3_600_000;
    assert.equal(await held(account, String(until)), 200);
    const before = await (await send(open, "/api/vault", "{}", laptop.jar)).json();
    assert.equal(await held(account, String(until)), 200);
    assert.deepEqual(await (await send(open, "/api/vault", "{}", laptop.jar)).json(), before);
    assert.equal(Object.hasOwn(before as object, "erasing"), false);
    // an account never here: done without complaint; what is no account or no time: thrown back, for the caller to try again
    assert.equal(await held("utestnever8", String(until)), 200);
    assert.deepEqual([await held("not an account", String(until)), await held(account, "-1"), await held(account, "soon")], [500, 500, 500]);
    // nobody was signed out by it
    for (const jar of [phone.jar, laptop.jar]) assert.equal((await send(open, "/api/sessions", "{}", jar)).status, 200);
  } finally {
    await open.stop();
    rmSync(open.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("a notice that comes while a code is being traded turns the sign-in away, and nothing is opened (the review of #814, finding 1)", async () => {
  const [account, late] = ["utestrace7", "utestlate8"];
  const open = await start(8794, { GATE: "list", ALLOWED_ACCOUNTS: `${account},${late},${A}` });
  try {
    const noted = async (): Promise<number> => ((await (await fetch(`${open.base}/test/count`)).json()) as { accounts: number }).accounts;
    const kinds = async (jar: Jar): Promise<string[]> => ((await (await send(open, "/api/events", "{}", jar)).json()) as { events: { kind: string }[] }).events.map((e) => e.kind);
    const devices = async (jar: Jar): Promise<number> => ((await (await send(open, "/api/sessions", "{}", jar)).json()) as { sessions: unknown[] }).sessions.length;
    const [phone, bystander] = [await signInAs(open, account), await signInAs(open, A)];
    assert.deepEqual([phone.answer.status, bystander.answer.status, await noted()], [200, 200, 2]);

    // The address changes while a laptop's code is being traded: no session for the laptop, no cookie, and the nonce is spent.
    const laptop = await signInAs(open, account, { during: { what: "changed", id: account } });
    assert.deepEqual(await said(laptop.answer), [503, "try-again"]);
    assert.deepEqual([...laptop.jar.keys()], []);
    // the phone was signed out by the notice, as everyone is
    assert.deepEqual(await said(await send(open, "/api/sessions", "{}", new Map(phone.jar))), [401, "signed-out"]);
    // trying again works, and the sign-in that was turned away left no trace: one device, and no line of its own in the log
    const again = await signInAs(open, account);
    assert.equal(again.answer.status, 200);
    assert.equal(await devices(again.jar), 1);
    assert.deepEqual(await kinds(again.jar), ["sign-in", "email-changed", "sign-in"]);

    // Someone else's notice while this account signs in: turned away too, and nothing else happens to it.
    const second = await signInAs(open, account, { during: { what: "changed", id: A } });
    assert.deepEqual(await said(second.answer), [503, "try-again"]);
    assert.equal(await devices(again.jar), 1);
    assert.deepEqual(await said(await send(open, "/api/sessions", "{}", new Map(bystander.jar))), [401, "signed-out"]);
    assert.equal((await signInAs(open, account)).answer.status, 200);
    assert.equal(await devices(again.jar), 2);

    // A first sign-in that is turned away: the account is on the registry (it still exists), and has nothing here.
    const first = await signInAs(open, late, { during: { what: "changed", id: A } });
    assert.deepEqual(await said(first.answer), [503, "try-again"]);
    assert.equal(await noted(), 3);
    const then = await signInAs(open, late);
    assert.equal(then.answer.status, 200);
    assert.deepEqual([await devices(then.jar), await kinds(then.jar)], [1, ["sign-in"]]);

    // The account is deleted while one of its codes is being traded: nothing is opened, nothing of it is left, and it is off the registry.
    const vault = newId();
    assert.equal((await beginVault(open, again.jar, vault)).status, 200);
    const last = await signInAs(open, account, { during: { what: "gone", id: account } });
    assert.deepEqual(await said(last.answer), [503, "try-again"]);
    assert.deepEqual([...last.jar.keys()], []);
    assert.equal(await noted(), 2);
    assert.deepEqual(await said(await send(open, "/api/sessions", "{}", new Map(again.jar))), [401, "signed-out"]);
    // (were the account to exist again, it would start from nothing)
    const reborn = await signInAs(open, account);
    assert.equal(((await (await send(open, "/api/vault", "{}", reborn.jar)).json()) as { vault: null }).vault, null);
    assert.deepEqual(await kinds(reborn.jar), ["sign-in"]);
    // and the other account that was here all along still is
    assert.equal(await devices(then.jar), 1);
  } finally {
    await open.stop();
    rmSync(open.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("a transaction inside a transaction, on this platform, is what signing in takes it to be", async () => {
  // (asked of a Durable Object of the tests' own: tests/accounts/worker.ts, `Probe`)
  const seen = (await (await fetch(`${server.base}/test/nested`)).json()) as { same: boolean; tables: number; rows: number[] };
  // the outer one failing takes the inner one's writes with it, what was thrown comes out as itself, and an inner one failing alone takes only its own
  assert.deepEqual(seen, { same: true, tables: 0, rows: [3, 5] });
});

test("what is kept is still there after the server stops and starts", async () => {
  const account = "utestkeep7";
  let run = await start(8798, { GATE: "list", ALLOWED_ACCOUNTS: account });
  try {
    const { jar } = await signInAs(run, account);
    const vault = newId();
    assert.equal((await beginVault(run, jar, vault)).status, 200);
    const blob = Uint8Array.from({ length: 300_000 }, (_, i) => (i * 31) % 251);
    const chunk = newId();
    assert.equal((await send(run, "/api/sync/push", packPush(vault, [{ id: chunk, base: 0, blob }]), jar)).status, 200);
    await run.stop();
    run = await start(8798, { GATE: "list", ALLOWED_ACCOUNTS: account }, run.kept);
    // the same cookie, the same vault, the same bytes
    const pulled = unpackPulled(new Uint8Array(await (await send(run, "/api/sync/pull", JSON.stringify({ vault, since: 0 }), jar)).arrayBuffer())) as { ok: true; chunks: { id: string; version: number; blob: Uint8Array }[] };
    assert.deepEqual([pulled.chunks.length, pulled.chunks[0]!.id, pulled.chunks[0]!.version], [1, chunk, 1]);
    assert.deepEqual(pulled.chunks[0]!.blob, blob);
    // and with the gate shut on the same storage, the same cookie gets nothing
    await run.stop();
    run = await start(8798, { GATE: "closed" }, run.kept);
    assert.deepEqual(await said(await send(run, "/api/sessions", "{}", new Map(jar))), [403, "closed"]);
  } finally {
    await run.stop();
    rmSync(run.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

// ---------------------------------------------------------------------------------------------
// The app's pages
// ---------------------------------------------------------------------------------------------

const PAGE_POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const NOTHING_POLICY = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

/** A page or a file of the app, asked for as a browser asks. What every answer carries (SEC-1) is checked; what differs between them is given back. */
async function got(from: Server, path: string, method = "GET"): Promise<{ status: number; type: string | null; kept: string | null; policy: string | null; body: Uint8Array }> {
  const answer = await fetch(`${from.base}${path}`, { method, redirect: "manual", headers: { Cookie: `__Host-ml=${A}.${"x".repeat(43)}` } });
  assert.equal(answer.headers.get("X-Content-Type-Options"), "nosniff", path);
  assert.equal(answer.headers.get("Referrer-Policy"), "no-referrer", path);
  assert.equal(answer.headers.get("Strict-Transport-Security"), "max-age=31536000; includeSubDomains", path);
  assert.equal(answer.headers.get("X-Frame-Options"), "DENY", path);
  assert.equal(answer.headers.get("Cross-Origin-Resource-Policy"), "same-origin", path);
  assert.equal(answer.headers.get("Cross-Origin-Opener-Policy"), "same-origin", path);
  assert.deepEqual(answer.headers.getSetCookie(), [], `${path} sets a cookie`);
  for (const [name] of answer.headers) assert.ok(!/^access-control-|^x-ml-|^etag$|^last-modified$/i.test(name), `${path} carries ${name}`);
  return { status: answer.status, type: answer.headers.get("Content-Type"), kept: answer.headers.get("Cache-Control"), policy: answer.headers.get("Content-Security-Policy"), body: new Uint8Array(await answer.arrayBuffer()) };
}
const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);

test("the app's page: one page that may load its own files and talk to its own /api, and nothing else (SEC-2, T-8)", async () => {
  const page = await got(server, "/");
  assert.deepEqual([page.status, page.type, page.kept, page.policy], [200, "text/html; charset=utf-8", "no-store, no-transform", PAGE_POLICY]);
  const html = text(page.body);
  assert.equal(html, readFileSync("dist/app/index.html", "utf8"));
  // nothing written into the page to run or to style, and nothing from anywhere else
  assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>|<style|\son[a-z]+=|style=|javascript:/i.test(html), "the page carries script or style of its own");
  const loads = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]!);
  const assets = loads.filter((path) => path !== "/manifest.webmanifest");
  assert.equal(new Set(loads).size, loads.length);
  assert.deepEqual(loads.filter((path) => !path.includes("/chunk-")), [
    "/assets/icon.svg", "/manifest.webmanifest", "/assets/apple-touch-icon.png", "/assets/fonts/figtree.woff2",
    loads.find((p) => /^\/assets\/app-[0-9A-Z]{8}\.css$/.test(p)),
    loads.find((p) => /^\/assets\/app-[0-9A-Z]{8}\.js$/.test(p)),
  ]);
  const shared = loads.filter((path) => path.includes("/chunk-"));
  assert.ok(shared.length > 0);
  for (const path of shared) assert.match(path, /^\/assets\/chunk-[0-9A-Z]{8}\.js$/);
  // the same page whoever asks, and with whatever before or after the address
  assert.equal(text((await got(server, "/?x=1")).body), html);
  const head = await got(server, "/", "HEAD");
  assert.deepEqual([head.status, head.type, head.policy, head.body.length], [200, "text/html; charset=utf-8", PAGE_POLICY, 0]);

  // what it loads: kept for a year under a name that says what is in it, and each of the kind it says it is
  const kinds: Record<string, RegExp> = { js: /^text\/javascript\b/, css: /^text\/css\b/, svg: /^image\/svg\+xml\b/, png: /^image\/png$/, woff2: /^font\/woff2$/ };
  const css = loads.find((load) => load.endsWith(".css"))!;
  const fonts = [...text((await got(server, css)).body).matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]!.replace(/["']/g, ""));
  assert.deepEqual(fonts.sort(), ["/assets/fonts/figtree.woff2", "/assets/fonts/unbounded.woff2"], "the styles load the two fonts, from here");
  for (const path of [...assets, ...fonts]) {
    const file = await got(server, path);
    assert.deepEqual([file.status, file.kept, file.policy], [200, "public, max-age=31536000, immutable", NOTHING_POLICY], path);
    assert.match(file.type ?? "", kinds[path.split(".").pop()!]!, path);
    assert.deepEqual(file.body, new Uint8Array(readFileSync(`dist/app${path}`)), path);
  }
  const manifest = await got(server, "/manifest.webmanifest");
  assert.deepEqual([manifest.status, manifest.type, manifest.kept, manifest.policy], [200, "application/manifest+json", "no-store, no-transform", NOTHING_POLICY]);
  assert.equal(text(manifest.body), readFileSync("web/app/manifest.webmanifest", "utf8"));
  const icons = JSON.parse(text(manifest.body)).icons;
  for (const { src, sizes } of [...icons, { src: "/assets/apple-touch-icon.png", sizes: "180x180" }]) {
    const icon = await got(server, src);
    assert.deepEqual([icon.status, icon.type, icon.kept, icon.policy], [200, "image/png", "public, max-age=31536000, immutable", NOTHING_POLICY]);
    const png = Buffer.from(icon.body);
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
  }
  const version = await got(server, "/version");
  assert.deepEqual([version.status, version.kept, version.policy], [200, "no-store, no-transform", NOTHING_POLICY]);
  assert.equal(text(version.body), readFileSync("dist/app/version.txt", "utf8"));
  assert.match(text(version.body), /^[a-z0-9]{1,12}$/i);
  // the licences of the fonts and the code in it: a page of text, not kept
  const licences = await got(server, "/licences.txt");
  assert.deepEqual([licences.status, licences.kept, licences.policy], [200, "no-store, no-transform", NOTHING_POLICY]);
  assert.match(licences.type ?? "", /^text\/plain\b/);
  assert.match(text(licences.body), /SIL Open Font License[\s\S]*MIT License/);

  // nothing of the request goes to where the files are kept: whatever a browser adds to its question, the answer is the whole file
  for (const path of ["/", css]) {
    const asked = await fetch(`${server.base}${path}`, { headers: { Range: "bytes=0-9", "If-None-Match": "*", "If-Modified-Since": "Fri, 01 Jan 2100 00:00:00 GMT", "Accept-Encoding": "identity" } });
    assert.deepEqual([asked.status, new Uint8Array(await asked.arrayBuffer())], [200, new Uint8Array(readFileSync(`dist/app${path === "/" ? "/index.html" : path}`))], path);
  }
  // what is not the page or one of its files is not there, whatever is asked of it (the files are asked only for those)
  for (const path of ["/index.html", "/nothing", "/assets"]) assert.deepEqual(await said(await send(server, path, "{}", new Map())), [404, "no-such-thing"], `POST ${path}`);

  // only to be read: anything else is turned away before the files are asked
  for (const path of ["/", css, "/licences.txt", "/version", "/manifest.webmanifest"]) {
    for (const method of ["POST", "PUT", "DELETE", "PATCH", "OPTIONS"]) {
      const answer = await send(server, path, method === "OPTIONS" ? null : "{}", new Map(), { method });
      assert.deepEqual([answer.status, answer.headers.get("Allow"), ((await answer.json()) as { why: string }).why], [405, "GET, HEAD", "get-only"], `${method} ${path}`);
    }
  }
});

test("the demo is a separate no-sign-in page under the same policy and gate as the app", async () => {
  const owners = await start(8803, { GATE: "owner", ALLOWED_ACCOUNTS: A });
  let demoLoads: string[] = [];
  try {
    // No session cookie: the demo, like the front page, is public while the operator's gate is open.
    const demo = await got(owners, "/demo");
    const html = text(demo.body);
    assert.deepEqual([demo.status, demo.type, demo.kept, demo.policy], [200, "text/html; charset=utf-8", "no-store, no-transform", PAGE_POLICY]);
    assert.equal(html, readFileSync("dist/app/demo.html", "utf8"));
    assert.notEqual(html, readFileSync("dist/app/index.html", "utf8"));
    assert.match(html, /src="\/assets\/demo-[0-9A-Z]{8}\.js"/);
    assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>|<style|\son[a-z]+=|style=|javascript:/i.test(html));
    demoLoads = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]!);
    for (const path of demoLoads) {
      const file = await got(owners, path);
      assert.equal(file.status, 200, path);
      assert.equal(file.kept, path === "/manifest.webmanifest" ? "no-store, no-transform" : "public, max-age=31536000, immutable");
      assert.deepEqual(file.body, new Uint8Array(readFileSync(`dist/app${path}`)));
    }
    const head = await got(owners, "/demo", "HEAD");
    assert.deepEqual([head.status, head.policy, head.body.length], [200, PAGE_POLICY, 0]);
    assert.equal(text((await got(owners, "/demo?try=1")).body), html);
    for (const path of ["/demo/", "/demo.html"]) assert.equal((await got(owners, path)).status, 404, path);
    for (const method of ["POST", "PUT", "DELETE", "PATCH", "OPTIONS"]) {
      const answer = await send(owners, "/demo", method === "OPTIONS" ? null : "{}", new Map(), { method });
      assert.deepEqual([answer.status, answer.headers.get("Allow")], [405, "GET, HEAD"]);
    }
    const conditional = await fetch(`${owners.base}/demo`, { headers: { Range: "bytes=0-9", "If-None-Match": "*", Cookie: "invented=ignored", "Accept-Encoding": "identity" } });
    assert.equal(conditional.status, 200);
    assert.equal(await conditional.text(), html);
  } finally {
    await owners.stop();
    rmSync(owners.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
  const shut = await start(8804, { GATE: "closed" });
  try {
    const demo = await got(shut, "/demo"), home = await got(shut, "/");
    assert.deepEqual([demo.status, demo.type, demo.kept, demo.policy, text(demo.body)], [403, home.type, "no-store, no-transform", NOTHING_POLICY, text(home.body)]);
    assert.ok(!/<script|<link|<img|<style|href=|src=/i.test(text(demo.body)));
    for (const path of [...demoLoads, "/demo/", "/demo.html", "/version"]) assert.equal((await got(shut, path)).status, 404, path);
  } finally {
    await shut.stop();
    rmSync(shut.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

// The gate shut, the gate open to the owner, and no origin set
// ---------------------------------------------------------------------------------------------

test("exchange rates: a year there can be rates of, asked for and nothing else, with no session and no cookie (rates.ts)", async () => {
  // (the Bank itself is not asked from here: what it answers is tested in tests/rates.test.ts)
  for (const path of ["/rates/2016", "/rates/2099", "/rates/", "/rates/2026/x", "/rates/20260", "/rates/abcd"]) {
    const none = await got(server, path);
    assert.ok(none.status === 404 || none.type?.startsWith("text/html"), `${path}: ${none.status} ${none.type}`);
    assert.ok(!text(none.body).includes('"rates"'), path);
  }
  const posted = await send(server, "/rates/2026", "{}", new Map(), { method: "POST" });
  assert.deepEqual([posted.status, posted.headers.get("Allow"), posted.headers.getSetCookie(), await posted.json()], [405, "GET", [], { ok: false, why: "get-only" }]);
});

test("the gate shut: to everyone, on every route (SEC-10)", async () => {
  const shut = await start(8799, { GATE: "closed" });
  try {
    const entered = await send(shut, "/enter", null, new Map(), { method: "GET", origin: null });
    const page = await entered.text();
    assert.deepEqual([entered.status, entered.headers.get("Location"), entered.headers.getSetCookie()], [403, null, []]);
    // in both languages, and with nothing in it to load or run
    assert.ok(page.includes("心里有数还没有开放。") && page.includes("MoneyLens is not open yet."));
    assert.ok(!/<script|<link|<img|<style|href=|src=/i.test(page));
    // the app's own address says the same, and hands out nothing: no script, no styles, no licences
    const front = await got(shut, "/");
    assert.deepEqual([front.status, front.type, front.kept, front.policy, text(front.body)], [403, "text/html; charset=utf-8", "no-store, no-transform", NOTHING_POLICY, page]);
    for (const path of [...[...readFileSync("dist/app/index.html", "utf8").matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]!), "/assets/fonts/figtree.woff2", "/licences.txt", "/rates/2026"]) {
      const file = await got(shut, path);
      assert.deepEqual([file.status, file.kept, text(file.body)], [404, "no-store, no-transform", '{"ok":false,"why":"no-such-thing"}'], path);
    }
    for (const path of ["session", "session/end", "sessions", "sessions/end", "vault", "vault/start", "sync/pull", "events", "nothing"]) assert.deepEqual(await said(await send(shut, `/api/${path}`, "{}", new Map([["__Host-ml", `${A}.${"x".repeat(43)}`], ["__Host-ml-n", newId() + newId()]]))), [403, "closed"], path);
    // the Origin is asked before the gate says anything
    assert.deepEqual(await said(await send(shut, "/api/sessions", "{}", new Map(), { origin: "https://changle.ca" })), [403, "origin"]);
  } finally {
    await shut.stop();
    rmSync(shut.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("the gate as the repository sets it: open to the one account written down, when the accounts service calls it the owner's, and to nobody else (SEC-10)", async () => {
  // (no setting changed: this is wrangler.jsonc's own gate, and the one account is read from it)
  const set = (JSON.parse(plainJson(readFileSync("wrangler.jsonc", "utf8"))) as { vars: Record<string, string> }).vars;
  assert.equal(set.GATE, "owner");
  const written = (set.ALLOWED_ACCOUNTS ?? "").split(/[\s,]+/).filter(Boolean);
  assert.equal(written.length, 1, "the repository lets in more than one account, or none");
  const owner = written[0]!;
  assert.ok(isAccount(owner) && ![A, B, C].includes(owner));
  const repo = await start(8803, {});
  try {
    // the app's page is handed out
    assert.equal((await got(repo, "/")).status, 200);
    // anyone else is not let in, the owner of the site or not, and with a cookie of their own making reaches no database
    for (const [account, master] of [[A, false], [A, true], [B, true]] as const) assert.deepEqual(await said((await signInAs(repo, account, { master })).answer), [403, "not-admitted"], `${account} ${master}`);
    for (const made of [A, "umadeup0001"]) assert.deepEqual(await said(await send(repo, "/api/vault", "{}", new Map([["__Host-ml", `${made}.${"x".repeat(43)}`]]))), [403, "not-admitted"], made);
    // the account written down is not let in either while the accounts service does not call it the owner's
    assert.deepEqual(await said((await signInAs(repo, owner)).answer), [403, "not-admitted"]);
    // and is when it does: signed in, with no vault yet
    const signedIn = await signInAs(repo, owner, { master: true });
    assert.equal(signedIn.answer.status, 200);
    const stands = (await (await send(repo, "/api/vault", "{}", signedIn.jar)).json()) as { ok: boolean; vault: string | null };
    assert.deepEqual([stands.ok, stands.vault], [true, null]);
  } finally {
    await repo.stop();
    rmSync(repo.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("the gate open to the owner: the account written down, when the accounts service calls it the owner's, and no other", async () => {
  const owners = await start(8800, { GATE: "owner", ALLOWED_ACCOUNTS: `${A},${B}` });
  try {
    // on the list and not the owner's; the owner's and not on the list: neither is let in
    assert.deepEqual(await said((await signInAs(owners, B)).answer), [403, "not-admitted"]);
    assert.deepEqual(await said((await signInAs(owners, C, { master: true })).answer), [403, "not-admitted"]);
    const owner = await signInAs(owners, A, { master: true });
    assert.equal(owner.answer.status, 200);
    assert.equal((await send(owners, "/api/sessions", "{}", owner.jar)).status, 200);
    assert.deepEqual(await said((await signInAs(owners, A)).answer), [403, "not-admitted"]);
    // An id that is not written down goes no further than the Worker, whatever its cookie says. (An object that was
    // reached would say "signed out", having no session for it; that no object is asked is shown in tests/limits.test.ts.)
    for (const made of [C, "umadeup0001", "umadeup0002"]) assert.deepEqual(await said(await send(owners, "/api/sessions", "{}", new Map([["__Host-ml", `${made}.${"x".repeat(43)}`]]))), [403, "not-admitted"], made);
    // a dozen sign-ins an hour, and no more (the one above counts; the two that were not let in do not)
    for (let i = 0; i < 11; i++) assert.equal((await signInAs(owners, A, { master: true })).answer.status, 200, `sign-in ${i}`);
    assert.deepEqual(await said((await signInAs(owners, A, { master: true })).answer), [429, "too-many"]);
  } finally {
    await owners.stop();
    rmSync(owners.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("one address is told to slow down past its limits, on this platform's own count, and nobody else is asked for it (the review of #814, finding 1)", async () => {
  // (the limits as wrangler.jsonc sets them: twenty trades and three hundred other requests a minute from one address)
  const counted = await start(8792, { GATE: "list", ALLOWED_ACCOUNTS: A }, undefined, false, "own");
  // (the local runtime counts by the minute on the clock: each count below is begun with enough of its minute left to finish in)
  const roomFor = async (ms: number): Promise<void> => {
    const left = 60_000 - (Date.now() % 60_000);
    if (left < ms) await new Promise((r) => setTimeout(r, left + 250));
  };
  try {
    await roomFor(20_000);
    const person = await signInAs(counted, A);
    assert.equal(person.answer.status, 200);
    // trades: the one above, nineteen more with codes nobody made, and then no more
    const bad = async (): Promise<[number, unknown]> => {
      const jar: Jar = new Map();
      await send(counted, "/enter", null, jar, { method: "GET", origin: null });
      return said(await send(counted, "/api/session", JSON.stringify({ code: base64url(crypto.getRandomValues(new Uint8Array(32))) }), jar));
    };
    for (let i = 0; i < 19; i++) assert.deepEqual(await bad(), [401, "code"], `trade ${i + 2}`);
    for (let i = 0; i < 3; i++) assert.deepEqual(await bad(), [429, "slow-down"], `trade ${i + 21}`);
    // (a real code is turned away too, and is not spent: nobody was asked about it)
    const late: Jar = new Map();
    const entered = await send(counted, "/enter", null, late, { method: "GET", origin: null });
    const code = await codeFor(counted, A, new URL(entered.headers.get("Location")!).searchParams.get("handoff")!);
    const refused = await send(counted, "/api/session", JSON.stringify({ code }), late);
    assert.deepEqual([await said(refused), refused.headers.getSetCookie()], [[429, "slow-down"], []]);
    // other requests have their own count: the session opened above goes on working, three hundred times
    await roomFor(40_000);
    let ok = 0;
    for (let i = 0; i < 300; i++) ok += (await send(counted, "/api/sessions", "{}", person.jar)).status === 200 ? 1 : 0;
    assert.equal(ok, 300);
    const stopped = await send(counted, "/api/sessions", "{}", person.jar);
    assert.deepEqual([await said(stopped), stopped.headers.getSetCookie()], [[429, "slow-down"], []]);
    // what costs nothing is still answered as what it is
    assert.deepEqual(await said(await send(counted, "/api/sessions", "{}", new Map())), [401, "signed-out"]);
    assert.deepEqual(await said(await send(counted, "/api/sessions", "{}", new Map([["__Host-ml", `${C}.${"x".repeat(43)}`]]))), [403, "not-admitted"]);
    assert.equal((await got(counted, "/")).status, 200);
  } finally {
    await counted.stop();
    rmSync(counted.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("with no origin set, nothing is answered at all", async () => {
  const unset = await start(8801, { ORIGIN: undefined, GATE: "owner" });
  try {
    for (const [path, method] of [["/enter", "GET"], ["/api/sessions", "POST"], ["/", "GET"]] as const) assert.deepEqual(await said(await send(unset, path, method === "POST" ? "{}" : null, new Map(), { method })), [503, "not-set-up"], path);
  } finally {
    await unset.stop();
    rmSync(unset.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("D1′ on the platform: account isolation, encrypted storage, restart, erasing and daily opening limits", async () => {
  const [accountA, accountB] = ["utestkeya1", "utestkeyb2"];
  const vars = { GATE: "list", ALLOWED_ACCOUNTS: `${accountA},${accountB}`, QUOTA_ACTS_PER_DAY: "50" };
  let run = await start(8838, vars);
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const key = Buffer.from(raw).toString("base64");
  const vault = newId();
  try {
    const owner = await signInAs(run, accountA), other = await signInAs(run, accountA), foreign = await signInAs(run, accountB);
    const call = (action: string, jar: Jar, body: unknown = { vault }) => send(run, `/api/${action}`, JSON.stringify(body), jar);
    const unknown = await said(await call("vault/unknown", owner.jar));
    assert.equal(unknown[0], 404);
    for (const action of ["way", "unlock", "replace", "add", "remove", "erase-later", "erase-cancel"]) {
      assert.deepEqual(await said(await call("vault/" + action, owner.jar)), unknown, action);
    }
    const legacy = ["passphrase", "recovery"].map((kind) => ({ wrapper: { id: newId(), vault, kind }, params: { kind }, proof: base64url(crypto.getRandomValues(new Uint8Array(32))) }));
    assert.deepEqual(await said(await call("vault/start", owner.jar, { vault, ways: legacy })), [400, "bad-request"]);
    assert.equal((await call("vault/start", owner.jar, { vault, ways: [{ kind: "account", key }] })).status, 200);
    assert.deepEqual(await said(await call("vault/open", new Map())), [401, "signed-out"]);
    assert.deepEqual(await said(await call("vault/open", foreign.jar)), [404, "no-vault"]);
    const stolen = owner.jar.get("__Host-ml")!.split(".")[1]!;
    assert.deepEqual(await said(await call("vault/open", new Map([["__Host-ml", `${accountB}.${stolen}`]]))), [401, "signed-out"]);
    assert.deepEqual(await said(await send(run, "/api/vault/open", JSON.stringify({ vault }), owner.jar, { origin: "https://foreign.invalid" })), [403, "origin"]);
    assert.equal((await call("vault/erase", other.jar)).status, 423);
    assert.deepEqual(await (await call("vault/open", other.jar)).json(), { ok: true, key });
    const ways = (await (await call("vault", owner.jar, {})).json() as { ways: object[] }).ways;
    assert.equal(ways.length, 1);
    assert.deepEqual(Object.keys(ways[0]!).sort(), ["id", "kind", "made"]);
    assert.deepEqual(await (await call("vault/open", other.jar)).json(), { ok: true, key });
    // Stopping flushes every Registry/vault file. No vault key spelling may be present in any of them.
    await run.stop();
    const files: string[] = [];
    const walk = (dir: string) => { for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else files.push(path); } };
    walk(join(run.kept, "state"));
    assert.ok(files.length > 0);
    for (const path of files) {
      const kept = readFileSync(path);
      for (const needle of [Buffer.from(raw), Buffer.from(key), Buffer.from(raw).toString("hex"), Buffer.from(raw).toString("base64url")]) assert.equal(kept.includes(needle), false, "a persisted file holds the vault key");
    }
    run = await start(8838, vars, run.kept);
    // A new object asks the persistent Registry for the same server key, then decrypts the existing account way.
    assert.deepEqual(await (await call("vault/open", owner.jar)).json(), { ok: true, key });
    assert.equal((await call("vault/erase", owner.jar)).status, 200);
    assert.deepEqual(await said(await call("vault/open", other.jar)), [404, "no-vault"]);
    const next = newId();
    assert.equal((await call("vault/start", owner.jar, { vault: next, ways: [{ kind: "account", key }] })).status, 200);
    // Successful starts, opens and erases share the independent day's count, even across a reset.
    for (let i = 0; i < 44; i++) assert.deepEqual(await (await call("vault/open", other.jar, { vault: next })).json(), { ok: true, key });
    assert.deepEqual(await said(await call("vault/open", other.jar, { vault: next })), [429, "slow-down"]);
  } finally {
    raw.fill(0);
    await run.stop();
    rmSync(run.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});


test("C56 on the platform: anonymous counts and feedback are session-bound and only the owner can read them", async () => {
  const [ownerId, userId] = ["uteststats1", "uteststats2"];
  const run = await start(8856, { GATE: "list", ALLOWED_ACCOUNTS: ownerId + "," + userId });
  try {
    const owner = await signInAs(run, ownerId, { master: true });
    const user = await signInAs(run, userId);
    assert.equal(owner.answer.status, 200);
    assert.equal(user.answer.status, 200);
    const call = (action: string, jar: Jar, body: unknown = {}) => send(run, "/api/" + action, JSON.stringify(body), jar);
    assert.equal((await (await call("vault", owner.jar)).json() as { owner?: boolean }).owner, true);
    assert.equal(Object.hasOwn(await (await call("vault", user.jar)).json() as object, "owner"), false);
    assert.deepEqual(await said(await call("owner", user.jar)), await said(await call("unknown", user.jar)));
    for (const action of ["usage", "feedback", "owner"]) {
      assert.deepEqual(await said(await call(action, new Map())), [401, "signed-out"], action);
      assert.deepEqual(await said(await send(run, "/api/" + action, "{}", owner.jar, { origin: "https://other.invalid" })), [403, "origin"], action);
    }
    const vault = newId();
    assert.equal((await beginVault(run, user.jar, vault)).status, 200);
    assert.equal((await call("usage", user.jar, { signup: 1, from: "qr", "vault-opened": 7, "made-up-name": 900 })).status, 200);
    assert.equal((await call("usage", user.jar, { "vault-opened": 3 })).status, 200);
    type Usage = { day: string; event: string; source: string; n: number };
    type Feedback = { day: string; text: string; contact: string; lang: string; version: string };
    type Owner = { ok: boolean; usage: Usage[]; feedback: Feedback[] };
    const read = async (): Promise<Owner> => {
      const answer = await call("owner", owner.jar);
      assert.equal(answer.status, 200);
      return await answer.json() as Owner;
    };
    let shown = await read();
    assert.equal(shown.usage.filter((row) => row.event === "vault-opened").reduce((n, row) => n + row.n, 0), 10);
    assert.equal(shown.usage.find((row) => row.event === "signup")?.source, "qr");
    assert.equal(shown.usage.some((row) => row.event === "made-up-name"), false);
    assert.equal((await call("usage", user.jar, { "lines-opened": 2000 })).status, 200);
    shown = await read();
    assert.equal(shown.usage.reduce((n, row) => n + row.n, 0), 1000, "all names share the session's daily cap");
    await call("usage", user.jar, { "review-opened": 1, signup: 1, from: "poster" });
    assert.deepEqual((await read()).usage, shown.usage, "over-cap and repeated signup do not add rows");
    for (const body of [
      { text: "", lang: "en", version: "0.1.0" },
      { text: "x".repeat(1001), lang: "en", version: "0.1.0" },
      { text: "Invented suggestion", contact: "x".repeat(101), lang: "en", version: "0.1.0" },
    ]) assert.equal((await call("feedback", user.jar, body)).status, 400);
    const firstText = "请".repeat(1000);
    assert.equal((await call("feedback", user.jar, { text: firstText, contact: "invented@example.invalid", lang: "zh", version: "0.1.0" })).status, 200);
    for (let n = 1; n < 5; n++) assert.equal((await call("feedback", user.jar, { text: "Invented suggestion " + n, lang: "en", version: "0.1.0" })).status, 200);
    assert.equal((await call("feedback", user.jar, { text: "One too many", lang: "en", version: "0.1.0" })).status, 429);
    shown = await read();
    assert.equal(shown.feedback.length, 5);
    assert.equal(shown.feedback.find((row) => row.text === firstText)?.contact, "invented@example.invalid");
    assert.deepEqual(Object.keys(shown).sort(), ["feedback", "ok", "survey", "usage"]);
    for (const row of shown.usage) {
      assert.deepEqual(Object.keys(row).sort(), ["day", "event", "n", "source"]);
      assert.match(row.day, /^\d{4}-\d{2}-\d{2}$/);
    }
    for (const row of shown.feedback) assert.deepEqual(Object.keys(row).sort(), ["contact", "day", "lang", "text", "version"]);
    const serialized = JSON.stringify(shown);
    for (const forbidden of [ownerId, userId, vault, "account", "session", "chunks", "key", "127.0.0.1"]) assert.equal(serialized.includes(forbidden), false, forbidden + " leaked in owner data");
  } finally {
    await run.stop();
    rmSync(run.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("C58 on the platform: separate consent, twenty contributors, private owner reports, withdrawal and account deletion",async()=>{
  const ids=Array.from({length:21},(_,i)=>"utestresearch"+i),current=monthAt(Date.now());
  const run=await start(8858,{GATE:"list",ALLOWED_ACCOUNTS:ids.join(",")});
  try {
    const owner=await signInAs(run,ids[0]!,{master:true});
    const call=(action:string,jar:Jar,body:unknown={})=>send(run,"/api/"+action,JSON.stringify(body),jar);
    const report=async()=>{const response=await call("owner/research",owner.jar,{dimensions:["age","work"],months:3});assert.equal(response.status,200);return (await response.json() as {report:ResearchReport}).report;};
    const made:{jar:Jar;id:string}[]=[];
    const payload=Array.from({length:12},(_,i)=>({month:shiftMonth(current,i-12),currency:"CAD",totals:Object.fromEntries(SPENDING.map(c=>[c,c==="groceries"?635:0]))}));
    const consent=CONSENT_ITEMS.map(item=>({item,version:CURRENT[item],hash:HASHES[`${item}/${CURRENT[item]}/en`]!.at(-1)}));
    for(let i=1;i<ids.length;i++) {
      const user=await signInAs(run,ids[i]!);
      assert.equal((await call("owner/research",user.jar,{dimensions:[],months:3})).status,404);
      assert.equal((await call("research/join",user.jar)).status,423);
      assert.equal((await beginVault(run,user.jar,newId())).status,200);
      assert.equal((await call("research/send",user.jar,{id:newId(),rows:payload})).status,428,"required new legal agreement even with optional config off");
      assert.equal((await call("consent",user.jar,{items:consent,lang:"en",app:"invented-platform"})).status,200);
      assert.equal((await call("research/send",user.jar,{id:newId(),rows:payload})).status,403,"not joined");
      assert.equal((await call("research/join",user.jar,{version:RESEARCH_VERSION,hash:RESEARCH_HASH.en,lang:"en",app:"invented-platform"})).status,200);
      const own=await(await call("research",user.jar)).json() as {id:string;since:string};
      assert.equal(typeof own.id,"string");
      if(i===1) {
        assert.equal((await call("research/send",user.jar,{id:newId(),rows:payload})).status,400);
        assert.equal((await call("research/send",user.jar,{id:own.id,rows:[{...payload[0],merchant:"INVENTED"}]})).status,400);
        assert.equal((await send(run,"/api/research/send",JSON.stringify({id:own.id,rows:payload}),user.jar,{origin:"https://foreign.invalid"})).status,403);
      }
      assert.equal((await call("research/send",user.jar,{id:own.id,rows:payload})).status,200);
      made.push({jar:user.jar,id:own.id});
    }
    let view=await report();const released=new Date().getUTCDate()>=8;
    if(released){assert.equal(view.releaseMonth,current);assert.equal(view.figures[0]!.peopleRounded,20);for(const f of view.figures){assert.equal(f.average%100,0);assert.equal(f.margin%100,0);assert.ok(f.margin>=100);}assert.match(researchCsv(view),/people_rounded/);}else{assert.equal(view.releaseMonth,null);assert.deepEqual(view.figures,[]);}
    const original=view;
    for(const user of made)assert.equal(JSON.stringify(view).includes(user.id),false);
    const first=made[0]!;
    assert.equal((await call("research/leave",first.jar)).status,200);
    assert.equal((await call("research/leave",first.jar)).status,200);
    assert.equal((await(await call("research",first.jar)).json() as {id?:string}).id,undefined);
    assert.equal((await call("research/send",first.jar,{id:first.id,rows:payload})).status,403);
    assert.deepEqual(await report(),original,"withdrawal deletes contributions without recomputing the monthly release");
    // Delete all remaining accounts through the actual ARCH-10 notice, which invokes the sweep's same erase path.
    for(let i=2;i<ids.length;i++)assert.equal((await fetch(`${run.base}/test/gone?id=${ids[i]}`)).status,200);
    view=await report();assert.deepEqual(view,original,"account deletion also leaves this month’s figures unchanged");
    assert.equal((await call("owner/research",new Map(),{dimensions:[],months:3})).status,401);
    assert.equal((await call("owner/research",owner.jar,{dimensions:["age","work","home"],months:3})).status,400);
  } finally {await run.stop();rmSync(run.kept,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
});

test("a phone's notice of a payment on the platform: sealed at once and only its owner's open vault has it; of any other notice nothing is kept (assessment 1.39)", async () => {
  const run = await start(8843, { GATE: "list", ALLOWED_ACCOUNTS: `${A},${B}`, QUOTA_ACTS_PER_DAY: "50" });
  try {
    const owner = await signInAs(run, A), other = await signInAs(run, B), vault = newId();
    assert.equal((await beginVault(run, owner.jar, vault)).status, 200);
    assert.equal((await unlockAs(run, owner.jar, vault)).status, 200);
    const call = (action: string, jar: Jar, body: unknown = {}) => send(run, `/api/${action}`, JSON.stringify(body), jar);
    const keys = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
    const pub = new Uint8Array((await crypto.subtle.exportKey("raw", keys.publicKey)) as ArrayBuffer), token = newInboxToken(), ear = newInboxToken(), both = `${token}.${ear}`;
    const post = (body: unknown, secret: string | undefined = both, type = "application/json") => send(run, "/inbox/note", typeof body === "string" ? body : JSON.stringify({ secret, ...(body as object) }), new Map(), { origin: null, headers: { "Content-Type": type } });
    const notice = { title: "Purchase alert", body: `You made a purchase of $12.34 at ${MARKER} on your card ending in 4821.`, app: "Pebble" };
    assert.deepEqual(await said(await post(notice)), [401, "no-inbox"], "the inbox is off");
    assert.equal((await call("inbox/start", owner.jar, { key: base64url(pub), hash: await inboxHash(token) })).status, 200);
    // (it is turned on by itself, with a second secret: the first is in every email sent to the address)
    assert.deepEqual(await said(await post(notice)), [401, "no-inbox"], "notices are not taken yet");
    assert.deepEqual(await said(await call("inbox/hear", owner.jar, {})), [400, "bad-request"]);
    assert.deepEqual(await said(await call("inbox/hear", other.jar, { hash: await inboxHash(ear) })), [423, "locked"]);
    assert.equal((await call("inbox/hear", owner.jar, { hash: await inboxHash(ear) })).status, 200);
    for (const secret of ["", token, `${token}.${token}`, `${token}.${newInboxToken()}`, `${newInboxToken()}.${ear}`, `${ear}.${token}`])
      assert.deepEqual(await said(await post(notice, secret)), [401, "no-inbox"], secret);
    assert.deepEqual(await said(await post(JSON.stringify(notice))), [401, "no-inbox"]);
    assert.deepEqual(await said(await post(notice, both, "text/plain")), [415, "content-type"]);
    assert.deepEqual(await said(await post("title=Purchase")), [400, "bad-request"]);
    assert.deepEqual(await said(await post({ title: "x".repeat(4096) })), [413, "too-big"]);
    assert.equal((await send(run, "/inbox/note", null, new Map(), { method: "GET", origin: null })).status, 405);
    type Listed = { notes: { id: string; at: number; sealed: string }[]; more: boolean; last: number | null; kept: boolean };
    const listed = async (jar: Jar): Promise<Listed> => (await (await call("inbox/notes", jar)).json()) as Listed;
    assert.deepEqual([(await listed(owner.jar)).last, (await listed(owner.jar)).notes], [null, []]);
    // a Shortcut run by hand, with nothing to pass on: it got here, and that is all
    const tried = await post({ title: "", subtitle: "", body: "", app: "" });
    assert.deepEqual([tried.status, await tried.json(), typeof (await listed(owner.jar)).last], [200, { ok: true, kept: false }, "number"]);
    // a code, or a friend's message: let go at once, and only that something came is known
    const code = await post({ title: "Pebble", body: `Your verification code is 482913. ${MARKER}` });
    assert.deepEqual([code.status, await code.json()], [200, { ok: true, kept: false }]);
    const after = await listed(owner.jar);
    assert.deepEqual([after.notes, after.kept, typeof after.last], [[], false, "number"]);
    // a payment: kept, sealed, for the owner's open vault alone
    const kept = await post(notice);
    assert.deepEqual([kept.status, await kept.json()], [201, { ok: true, kept: true }]);
    const { notes } = await listed(owner.jar);
    assert.equal(notes.length, 1);
    const opened = await openDrop(keys.privateKey, pub, notes[0]!.id, new Uint8Array(Buffer.from(notes[0]!.sealed, "base64url")));
    assert.deepEqual([opened?.head.via, JSON.parse(new TextDecoder().decode(opened!.file))], ["notice", notice]);
    assert.deepEqual(await said(await call("inbox/notes", new Map())), [401, "signed-out"]);
    assert.deepEqual(await said(await call("inbox/notes", other.jar)), [423, "locked"]);
    const otherVault = newId();
    assert.equal((await beginVault(run, other.jar, otherVault)).status, 200);
    assert.equal((await unlockAs(run, other.jar, otherVault)).status, 200);
    assert.deepEqual((await listed(other.jar)).notes, []);
    assert.equal(((await (await call("inbox/notes/delete", other.jar, { ids: [notes[0]!.id] })).json()) as { deleted: number }).deleted, 0);
    const files: string[] = [];
    const walk = (dir: string): void => { for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else files.push(path); } };
    walk(join(run.kept, "state"));
    for (const file of files) assert.equal(readFileSync(file).indexOf(Buffer.from(MARKER, "utf8")), -1, `${file} holds the notice`);
    // written down: deleted; and with the vault erased, the secret lets nothing in
    assert.deepEqual(await said(await call("inbox/notes/delete", owner.jar, { ids: [] })), [400, "bad-request"]);
    assert.equal(((await (await call("inbox/notes/delete", owner.jar, { ids: [notes[0]!.id] })).json()) as { deleted: number }).deleted, 1);
    assert.deepEqual((await listed(owner.jar)).notes, []);
    // turned off: none is taken, and the inbox goes on; on again, and the vault erased with it
    assert.equal((await post(notice)).status, 201);
    assert.equal((await call("inbox/hear", owner.jar, { hash: null })).status, 200);
    const standing = async (): Promise<unknown> => { const { on, hears } = (await (await call("inbox", owner.jar)).json()) as { on: boolean; hears: boolean }; return [on, hears]; };
    assert.deepEqual([await said(await post(notice)), (await listed(owner.jar)).notes, await standing()], [[401, "no-inbox"], [], [true, false]]);
    assert.equal((await call("inbox/hear", owner.jar, { hash: await inboxHash(ear) })).status, 200);
    assert.deepEqual(await standing(), [true, true]);
    assert.equal((await post(notice)).status, 201);
    assert.equal((await call("vault/erase", owner.jar, { vault })).status, 200);
    assert.deepEqual(await said(await post(notice)), [401, "no-inbox"]);
  } finally {
    await run.stop();
    rmSync(run.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test("the inbox on the platform: a secret lets a PDF in, sealed at once; only its owner's open vault lists, fetches and deletes it (assessment 1.33)", async () => {
  const run = await start(8841, { GATE: "list", ALLOWED_ACCOUNTS: `${A},${B}`, QUOTA_ACTS_PER_DAY: "50" });
  try {
    const owner = await signInAs(run, A), other = await signInAs(run, B);
    const vault = newId();
    assert.equal((await beginVault(run, owner.jar, vault)).status, 200);
    assert.equal((await unlockAs(run, owner.jar, vault)).status, 200);
    const call = (action: string, jar: Jar, body: unknown = {}) => send(run, `/api/${action}`, JSON.stringify(body), jar);
    const keys = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
    const pub = new Uint8Array((await crypto.subtle.exportKey("raw", keys.publicKey)) as ArrayBuffer);
    const token = newInboxToken();
    assert.deepEqual(await said(await call("inbox/start", owner.jar, { key: "short", hash: await inboxHash(token) })), [400, "bad-request"]);
    assert.equal((await call("inbox/start", owner.jar, { key: base64url(pub), hash: await inboxHash(token) })).status, 200);
    // another person who learned the address cannot take it over to receive what is sent to it (the review of #1794, finding 1)
    const otherVault = newId();
    assert.equal((await beginVault(run, other.jar, otherVault)).status, 200);
    assert.equal((await unlockAs(run, other.jar, otherVault)).status, 200);
    assert.deepEqual(await said(await call("inbox/start", other.jar, { key: base64url(pub), hash: await inboxHash(token) })), [409, "address-taken"]);
    // (from a phone's share sheet: no cookie, no Origin; the secret is what lets a PDF in)
    const pdf = new TextEncoder().encode(`%PDF-1.4\n${MARKER}\n%%EOF\n`);
    const post = (headers: Record<string, string>, body: Uint8Array = pdf) => send(run, "/inbox", body, new Map(), { origin: null, headers: { "Content-Type": "application/pdf", ...headers } });
    assert.deepEqual(await said(await post({})), [401, "no-inbox"]);
    assert.deepEqual(await said(await post({ Authorization: `Bearer ${newInboxToken()}` })), [401, "no-inbox"]);
    assert.deepEqual(await said(await post({ Authorization: `Bearer ${token}`, "Content-Type": "text/html" })), [415, "content-type"]);
    assert.deepEqual(await said(await post({ Authorization: `Bearer ${token}` }, new TextEncoder().encode("<html>not a statement</html>"))), [415, "not-statement"]);
    assert.deepEqual(await said(await post({ Authorization: `Bearer ${token}`, "Content-Type": "image/png" }, new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))), [415, "not-statement"]);
    assert.deepEqual(await said(await post({ Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data; boundary=x" })), [415, "content-type"]);
    assert.deepEqual(await said(await post({ Authorization: `Bearer ${token}` }, new Uint8Array(4 * 1024 * 1024 + 1).fill(37))), [413, "too-big"]);
    assert.equal((await send(run, "/inbox", null, new Map(), { method: "GET", origin: null })).status, 405);
    assert.equal((await post({ Authorization: `Bearer ${token}`, "X-Name": encodeURIComponent("invented 账单.pdf") })).status, 201);
    // the owner's open vault lists it; another person's session, and no session, get nothing of it
    const listed = (await (await call("inbox", owner.jar)).json()) as { on: boolean; drops: { id: string; size: number }[] };
    assert.equal(listed.on, true);
    assert.deepEqual(listed.drops.map((d) => d.size), [pdf.length]);
    const id = listed.drops[0]!.id;
    assert.deepEqual(((await (await call("inbox", other.jar)).json()) as { on: boolean; drops: unknown[] }).drops, []);
    assert.deepEqual(await said(await call("inbox/get", other.jar, { id })), [404, "no-such-thing"]);
    assert.deepEqual(await said(await call("inbox", new Map())), [401, "signed-out"]);
    const got = await call("inbox/get", owner.jar, { id });
    assert.equal(got.headers.get("Content-Type"), "application/octet-stream");
    const sealed = new Uint8Array(await got.arrayBuffer());
    assert.equal(Buffer.from(sealed).indexOf(Buffer.from(MARKER)), -1, "sealed on the way out too");
    const opened = await openDrop(keys.privateKey, pub, id, sealed);
    assert.deepEqual([opened?.head.via, opened?.head.name], ["shortcut", "invented 账单.pdf"]);
    assert.deepEqual([...opened!.file], [...pdf]);
    // nothing of the file is kept in the clear (T-6)
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else files.push(path);
      }
    };
    walk(join(run.kept, "state"));
    for (const file of files) assert.equal(readFileSync(file).indexOf(Buffer.from(MARKER, "utf8")), -1, `${file} holds the statement`);
    // deleted, then the inbox turned off: the secret lets nothing in
    assert.deepEqual(((await (await call("inbox/delete", owner.jar, { ids: [id] })).json()) as { deleted: number }).deleted, 1);
    // (a bank's table and a payment app's zip are taken as a PDF is, by what they are and not by what the phone calls them)
    assert.equal((await post({ Authorization: `Bearer ${token}`, "Content-Type": "text/csv" }, new TextEncoder().encode("Date,Description,Amount\n2026-11-02,INVENTED SHOP,-4.50\n"))).status, 201);
    assert.equal((await post({ Authorization: `Bearer ${token}`, "Content-Type": "application/x-invented" }, new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 1, 0]))).status, 201);
    assert.equal((await call("inbox/stop", owner.jar)).status, 200);
    assert.deepEqual(await said(await post({ Authorization: `Bearer ${token}` })), [401, "no-inbox"]);
    assert.deepEqual(((await (await call("inbox", owner.jar)).json()) as { on: boolean; hears: boolean; drops: unknown[] }), { ok: true, on: false, hears: false, drops: [], limits: { fileBytes: 4 * 1024 * 1024, waiting: 30, keepDays: 30 } });
    // a secret given up is nobody's again, its own account's included
    assert.deepEqual(await said(await call("inbox/start", owner.jar, { key: base64url(pub), hash: await inboxHash(token) })), [409, "address-taken"]);
    // on again with a new one, then the vault erased: its secret lets nothing in any more
    const fresh = newInboxToken();
    assert.equal((await call("inbox/start", owner.jar, { key: base64url(pub), hash: await inboxHash(fresh) })).status, 200);
    assert.equal((await post({ Authorization: `Bearer ${fresh}` })).status, 201);
    assert.equal((await call("vault/erase", owner.jar, { vault })).status, 200);
    assert.deepEqual(await said(await post({ Authorization: `Bearer ${fresh}` })), [401, "no-inbox"]);
  } finally {
    await run.stop();
    rmSync(run.kept, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});
