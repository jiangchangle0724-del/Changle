/**
 * What a page tells of when something breaks on it (src/lib/oopsWords.ts), and what the server keeps (worker/oops.ts),
 * on in-memory SQLite as in events.test.ts.
 * npx tsx --import ./tests/support/cloudflare.mjs tests/oops.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { browserOf, ownStack, told, where } from "../src/lib/oopsWords";
import { Hub } from "../worker/hub";
import { fileOf, scrub } from "../worker/oops";

/* ---------- the page ---------- */
const SITE = "https://changle.ca";
assert.deepEqual(["/", "/g/draw-and-guess/play", "/g/undercover", "/tools/clock", "/me", "/cny/tv"].map((p) => where(p)), ["home", "g/draw-and-guess/play", "g/undercover", "tools/clock", "me", "cny"]);
// a table's code, a person's number, whatever else somebody has in their address: not told
assert.deepEqual([where("/t/K7QX", "draw"), where("/t/K7QX"), where("/tv/K7QX", "undercover"), where("/u/u3k9x0a1b2"), where("/chat/u3k9x0a1b2"), where("/%E5%B0%8F%E6%98%8E"), where("/g/Amy's%20game")], ["t/draw", "t", "tv/undercover", "u", "chat", "other", "g"]);
console.log("ok   where it was, without a table's code or anybody's name");

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
assert.deepEqual(
  [
    `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`,
    `${IPHONE} Mobile/15E148 MicroMessenger/8.0.60(0x18003c2f) NetType/WIFI Language/zh_CN`,
    "Mozilla/5.0 (Linux; Android 14; 23127PN0CC Build/UKQ1; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.188 Mobile Safari/537.36 MicroMessenger/8.0.61 Language/zh_CN",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  ].map(browserOf),
  ["iOS 18 Safari 18", "iOS 18 WeChat 8", "Android 14 WeChat 8", "Windows Edge 141", "Mac Chrome 141"],
);
console.log("ok   which browser, by family and version (not the phone's model)");

const chrome = `TypeError: Cannot read properties of undefined (reading 'x')\n    at t (${SITE}/assets/Draw-BxYz12ab.js:1:2345)\n    at https://res.wx.qq.com/other.js:1:1\n    at ${SITE}/assets/index-0nKI0xTm.js:3:99`;
assert.equal(ownStack(chrome, SITE), "at t (/assets/Draw-BxYz12ab.js:1:2345)\nat /assets/index-0nKI0xTm.js:3:99");
assert.equal(ownStack(`t@${SITE}/assets/Draw-BxYz12ab.js:1:2345\n@https://other.example/x.js:1:1`, SITE), "t@/assets/Draw-BxYz12ab.js:1:2345");
const err = (message: string, stack: string, name = "Error") => Object.assign(new Error(message), { name, stack });
assert.deepEqual(told(["error", err("no", chrome, "TypeError")], SITE), ["TypeError: no", ownStack(chrome, SITE)]);
assert.deepEqual(told(["error", "Script error happened", `${SITE}/assets/Draw-BxYz12ab.js:1:9`], SITE), ["Script error happened", "/assets/Draw-BxYz12ab.js:1:9"]);
// somebody else's code; a screen of ours that broke is told of whatever its stack says
assert.equal(told(["error", err("x", "at https://extension.example/a.js:1:1")], SITE), null);
assert.equal(told(["promise", undefined], SITE), null);
assert.deepEqual(told(["screen", err("x", "")], SITE), ["Error: x", ""]);
// nobody's fault
for (const [name, message] of [["Error", "ResizeObserver loop completed with undelivered notifications."], ["AbortError", "The operation was aborted."], ["NotAllowedError", "play() failed because the user didn't interact"], ["TypeError", "Load failed"], ["TypeError", "Failed to fetch"]])
  assert.equal(told(["promise", err(message, chrome, name)], SITE), null, message);
console.log("ok   the site's own errors go, an extension's and a lost signal's don't");

/* ---------- the server ---------- */
assert.equal(scrub("TypeError: Cannot read properties of undefined (reading 'length')", 200), "TypeError: Cannot read properties of undefined (reading 'length')");
assert.equal(scrub("ReferenceError: Can't find variable: foo", 200), "ReferenceError: Can't find variable: foo");
assert.equal(scrub(`SyntaxError: Unexpected token '小', "小明和阿美"... is not valid JSON`, 200), "not valid JSON");
assert.equal(scrub(`Error: no seat for "Amy and Leo's mom" at the table`, 200), "Error: no seat for '…' at the table");
assert.equal(scrub("Error: 小明 is not here", 200), "Error: … is not here");
assert.equal(scrub("TypeError: https://changle.ca/t/K7QX?k=secret for amy@example.com 6045550199", 200), "TypeError: /t/… for … #");
assert.equal(fileOf("at t (/assets/Draw-BxYz12ab.js:1:2345)\nat /assets/index-0nKI0xTm.js:3:99"), "Draw.js");
console.log("ok   what a person may have typed is taken out");

const db = new DatabaseSync(":memory:");
let ready: Promise<unknown>;
const ctx = {
  storage: {
    sql: {
      exec(query: string, ...args: SQLInputValue[]) {
        if (!args.length && /;\s*\S/.test(query)) return db.exec(query);
        const rows = db.prepare(query).all(...args).map((row) => ({ ...row }));
        return { one: () => rows[0], toArray: () => rows, [Symbol.iterator]: () => rows[Symbol.iterator]() };
      },
    },
    getAlarm: async () => null,
  },
  blockConcurrencyWhile: (f: () => Promise<unknown>) => (ready = f()),
  getWebSockets: () => [],
};
const hub = new Hub(ctx as never, { DEV_SHOW_CODES: "1", MASTER_EMAIL: "owner@example.test" });
await ready!;
const post = async (body: unknown, ip = "192.0.2.1") => {
  const r = await hub.call({ method: "POST", path: "/oops", body, token: "", device: "", ip });
  assert.equal(r.status, 204);
  assert.equal(r.bytes?.byteLength, 0);
};
const rows = () => db.prepare("SELECT * FROM oops ORDER BY last DESC").all().map((r) => ({ ...r }));
async function signIn(name: string) {
  const auth = async (path: string, body: unknown) => {
    const r = await hub.call({ method: "POST", path, body, token: "", device: name + "-test-phone", ip: "192.0.2.9" });
    assert.equal(r.status, 200, path);
    return r.json as Record<string, unknown>;
  };
  const { dev } = await auth("/auth/code", { email: name + "@example.test", lang: "en" });
  const { ticket } = await auth("/auth/verify", { email: name + "@example.test", code: dev });
  const { token } = await auth("/auth/signup", { ticket, name, phone: "+1 604 555 0199", city: "Vancouver", gender: "private", bio: "", adult: true, agree: true });
  return String(token);
}

const clock = Date.now;
let now = Date.parse("2026-12-22T20:00:00-07:00");
Date.now = () => now;
try {
  const one = { k: "error", m: "TypeError: Cannot read properties of undefined (reading 'x')", s: "at t (/assets/Draw-BxYz12ab.js:1:2345)", w: "g/draw-and-guess/play", b: "iOS 18 Safari 18", v: "0nKI0xTm" };
  await post({ ...one, k: "unknown" });
  await post({ ...one, m: undefined });
  await post(null);
  assert.deepEqual(rows(), []);
  await post(one);
  // the next version: another name for the file and another column, and it is the same problem; a promise's is, too
  await post({ ...one, k: "promise", s: "at e (/assets/Draw-Zz99zz99.js:1:77)", w: "t/draw", b: "Android 14 WeChat 8", v: "NEWNEWNE" });
  assert.equal(rows().length, 1);
  assert.deepEqual([JSON.parse(String(rows()[0].w)), JSON.parse(String(rows()[0].b))], [{ "g/draw-and-guess/play": 1, "t/draw": 1 }, { "iOS 18 Safari 18": 1, "Android 14 WeChat 8": 1 }]);
  // anything odd in the fields is not kept as it came
  await post({ ...one, m: "Error: boom", w: "t/K7QX secret", b: "<b>", v: "?? ??" });
  const odd = rows().find((r) => r.m === "Error: boom")!;
  assert.deepEqual([odd.w, odd.b, odd.v].map((x) => JSON.parse(String(x))), [{ other: 1 }, { "?": 1 }, { "?": 1 }]);
  // a freeze is one for each page, whatever it lasted; a file that didn't come is one in all
  for (const m of ["the page stood still for 7 s", "the page stood still for 12 s"]) await post({ ...one, k: "freeze", m, s: "" });
  await post({ ...one, k: "freeze", m: "the page stood still for 7 s", s: "", w: "home" });
  for (const f of ["A", "B"]) await post({ ...one, k: "file", m: `TypeError: ${f}`, s: "" });
  assert.deepEqual(rows().map((r) => r.k).sort(), ["error", "error", "file", "freeze", "freeze"]);
  console.log("ok   one row a kind of problem, whichever version it was in");

  // a copy of the site somebody opened: its address and nothing else, one row for each
  const before = rows().length;
  for (const m of ["copy1.example", "copy2.example", "20270102.copy.example", "203.0.113.7", "xn--fiqs8s.example", "copy1.example"]) await post({ k: "copy", m, s: "", w: "home", b: "iOS 18 Safari 18", v: "0nKI0xTm" });
  for (const m of ["", "nowhere", "two words.example", "https://copy.example/x", "小明.example", "a@copy.example", "<b>.example", `${"a".repeat(260)}.example`]) await post({ k: "copy", m, s: "", w: "home", b: "?", v: "?" });
  const copies = rows().filter((r) => r.k === "copy");
  assert.deepEqual(copies.map((r) => r.m).sort(), ["20270102.copy.example", "203.0.113.7", "copy1.example", "copy2.example", "xn--fiqs8s.example"]);
  assert.equal(rows().length, before + 5);
  assert.equal(db.prepare("SELECT n FROM oops_days WHERE id = ?").get(String(copies.find((r) => r.m === "copy1.example")!.id))!.n, 2);
  db.exec("DELETE FROM oops WHERE k = 'copy'");
  db.exec("DELETE FROM oops_days WHERE id NOT IN (SELECT id FROM oops)");
  console.log("ok   where a copy of the site was opened: the address alone");

  for (let i = 0; i < 40; i++) await post({ ...one, m: `Error: storm ${"abcdefghijklmnopqrstuvwxyz"[i % 26]}${i > 25 ? "x" : ""}` }, "192.0.2.77");
  const storm = db.prepare("SELECT COUNT(*) AS n FROM oops WHERE m LIKE 'Error: storm%'").get()!.n;
  assert.equal(storm, 20);
  now += 11 * 60_000;
  await post({ ...one, m: "Error: storm later" }, "192.0.2.77");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM oops WHERE m LIKE 'Error: storm%'").get()!.n, 21);
  db.exec("DELETE FROM oops WHERE m LIKE 'Error: storm%'");
  console.log("ok   one address is heard twenty times in ten minutes");

  const [owner, guest] = [await signIn("owner"), await signIn("guest")];
  const read = (token: string) => hub.call({ method: "GET", path: "/admin/oops", body: {}, token, device: "", ip: "192.0.2.9" });
  assert.equal((await read("")).status, 401);
  assert.equal((await read(guest)).status, 403);
  now += 86_400_000;
  await post(one);
  type Report = { problems: { id: string; k: string; m: string; days: number[]; w: Record<string, number> }[]; late: number };
  const report = (await read(owner)).json as Report;
  assert.equal(report.late, 2);
  assert.deepEqual(report.problems.map((p) => p.k).sort(), ["error", "error", "freeze", "freeze"]);
  assert.deepEqual([report.problems[0].m, report.problems[0].days], [one.m, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1]]);
  await post({ k: "copy", m: "copy.example", s: "", w: "home", b: "?", v: "?" });
  const overview = (await hub.call({ method: "GET", path: "/admin/overview", body: {}, token: owner, device: "", ip: "192.0.2.9" })).json as { todo: { oops: number; copies: number } };
  assert.deepEqual([overview.todo.oops, overview.todo.copies], [4, 1]);
  const copied = ((await read(owner)).json as Report).problems.find((p) => p.k === "copy")!;
  assert.deepEqual([copied.m, copied.days.at(-1)], ["copy.example", 1]);
  const after = (await hub.call({ method: "POST", path: "/admin/oops/fixed", body: { id: report.problems[0].id }, token: owner, device: "", ip: "192.0.2.9" })).json as Report;
  assert.deepEqual(after.problems.map((p) => p.m).includes(one.m), false);
  await post(one);
  assert.deepEqual((((await read(owner)).json) as Report).problems[0].days.slice(-2), [0, 1]);
  console.log("ok   the owner reads them, marks one fixed, and it is back when it happens again; nobody else can");

  // two months later it is all forgotten, at the first one that comes
  now += 61 * 86_400_000;
  await post({ ...one, m: "Error: another" });
  assert.deepEqual(rows().map((r) => r.m), ["Error: another"]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM oops_days").get()!.n, 1);
  console.log("ok   kept for sixty days");

  // from everywhere at once, all day: three thousand of a day are kept
  now += 3 * 86_400_000;
  const heard = () => Number(db.prepare("SELECT SUM(n) AS n FROM oops_days GROUP BY day ORDER BY day DESC LIMIT 1").get()!.n);
  for (let ten = 0; ten < 12; ten++) {
    now += 11 * 60_000;
    for (let i = 0; i < 300; i++) await post(one, `198.51.100.${i % 20}`);
  }
  assert.equal(heard(), 3000);
  now += 86_400_000;
  await post(one);
  assert.equal(heard(), 1);
  console.log("ok   three thousand a day, whoever sends them");
} finally {
  Date.now = clock;
}
console.log("\nall passed");
