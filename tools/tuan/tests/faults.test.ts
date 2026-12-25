// 出错了我们自己知道 (T135): what's kept of an error is what a mend needs, and nothing that could be somebody's; the owner reads
// it, nobody else does.
import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import type { FaultsPage } from "../src/api";
import { browserOf, faultOf, kindOfPage, plainWords, readFault } from "../src/engine/faults";
import { expireFaults, missed, saveFaults } from "../src/server/faults";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x1800323c) NetType/WIFI Language/zh_CN";
const place = "chunk-AB12CD34.js:1:20345 < main-EF56GH78.js:1:99";
const tell = (body: unknown, { agent = IPHONE, ip = "198.51.116.10", origin = "https://changle.ca" } = {}) =>
  worker.fetch(new Request("https://changle.ca/tuan/api/oops", { method: "POST", headers: { "cf-connecting-ip": ip, origin, "user-agent": agent, "content-type": "application/json" }, body: JSON.stringify(body) }), env as unknown as Env);
const look = (session: string) => worker.fetch(new Request("https://changle.ca/tuan/api/owner/faults", { headers: { "cf-connecting-ip": "198.51.116.11", authorization: `Bearer ${session}` } }), env as unknown as Env);
const seen = async () => ((await (await look(SESSION.owner)).json()) as FaultsPage).faults;

/** An error as a phone has it, come through these lines. */
const broke = (name: string, message: string, stack: string): Error => Object.assign(new Error(message), { name, stack });
const SAFARI = "render@https://changle.ca/tuan/assets/chunk-AB12CD34.js:1:20345\nM@https://changle.ca/tuan/assets/main-EF56GH78.js:1:99\n[native code]";
const CHROME = "TypeError: x\n    at Good (https://changle.ca/tuan/assets/chunk-AB12CD34.js:1:20345)\n    at https://changle.ca/tuan/assets/main-EF56GH78.js:1:99";

it("keeps the browser's words, and nothing that could be somebody's", () => {
  expect(plainWords("Cannot read properties of null (reading 'length')")).toBe("Cannot read properties of null (reading 'length')");
  expect(plainWords("undefined is not an object (evaluating 'e.shop.name')")).toBe("undefined is not an object (evaluating 'e.shop.name')");
  expect(plainWords(`Unexpected token '<', "<!DOCTYPE 604-555-0142" is not valid JSON`)).toBe("Unexpected token …, … is not valid JSON");
  expect(plainWords("陈小姐 not found at https://changle.ca/tuan/o/HB2Y8N for amy@example.com, 6045550142")).toBe("… not found at … for …, #");
  expect(plainWords("'604 555 0142' is bad, 'a b' too")).toBe("… is bad, … too");
  expect(plainWords(`cut "off in the middle`)).toBe("cut …");
  expect([...plainWords("x".repeat(500))]).toHaveLength(140);
});

it("tells only what's ours, and where in our scripts", () => {
  const told = { what: "TypeError: null is not an object", place, page: "s/:" };
  expect(faultOf(broke("TypeError", "null is not an object", SAFARI), "s/:")).toEqual(told);
  expect(faultOf(broke("TypeError", "null is not an object", CHROME), "s/:")).toEqual(told);
  for (const [name, message, stack] of [
    ["TypeError", "Load failed", SAFARI], ["TypeError", "Failed to fetch", CHROME], ["AbortError", "The operation was aborted.", CHROME],
    ["TypeError", "Importing a module script failed.", SAFARI], ["TypeError", "x is not a function", "at chrome-extension://abc/x.js:1:2"], ["Error", "x", ""],
  ]) expect(faultOf(broke(name, message, stack), "home"), message).toBeNull();
  expect(faultOf(Object.assign(broke("Error", "network", SAFARI), { code: "network" }), "home")).toBeNull();
});

it("says which kind of page it was, never whose", () => {
  const kinds = { "": "home", shops: "shops", "s/cloud": "s/:", "s/shop/book": "s/:/book", "s/hall/x7k2-pool-3": "s/:/:", "t/yzb26k5q/jzt8347b7m": "t/:/:", "o/HB2Y8N": "o/:", "my/orders": "my/orders", "my/t/yzb26k5q/edit": "my/t/:/edit", "my/s/amei/customs/F69XHC": "my/s/:/customs/:", "陈小姐": ":" };
  for (const [path, kind] of Object.entries(kinds)) expect(kindOfPage(path.split("/").filter(Boolean)), path).toBe(kind);
});

it("names the browser as somebody would", () => {
  const names = {
    [IPHONE]: "WeChat 8.0 · iOS 17",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1": "Safari 18 · iOS 18",
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36": "Chrome 131 · Android 14",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15": "Safari 17 · Mac",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0": "Edge 130 · Windows",
    "": "?",
  };
  for (const [agent, name] of Object.entries(names)) expect(browserOf(agent), agent).toBe(name);
});

it("takes no more than that from a phone, whatever it sends", () => {
  expect(readFault({ what: "TypeError: x", place, page: "s/:" })).toEqual({ what: "TypeError: x", place, page: "s/:" });
  for (const bad of [null, {}, { what: "x", place, page: "s/陈小姐" }, { what: "x", place, page: "s/amei-604" }, { what: "x", place: "https://evil.example/x.js:1:2", page: "home" }, { what: "x", place: "", page: "home" }, { what: 7, place, page: "home" }, { what: "  ", place, page: "home" }])
    expect(readFault(bad as Record<string, unknown> | null), JSON.stringify(bad)).toBeNull();
});

it("a page that broke is counted, and the owner alone reads it", async () => {
  expect((await tell({ what: "TypeError: null is not an object", place, page: "s/:" })).status).toBe(204);
  await tell({ what: "TypeError: null is not an object", place, page: "s/:" });
  await tell({ what: "TypeError: null is not an object", place, page: "s/:" }, { agent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" });
  // (a test's browser, our own cloud, another site's page: not counted)
  await tell({ what: "TypeError: robot", place, page: "home" }, { agent: "Mozilla/5.0 HeadlessChrome/131.0.0.0" });
  await tell({ what: "TypeError: cloud", place, page: "home" }, { ip: "160.79.104.9" });
  await tell({ what: "TypeError: elsewhere", place, page: "home" }, { origin: "https://evil.example" });
  const faults = await seen();
  expect(faults).toHaveLength(1);
  expect(faults[0]).toMatchObject({ what: "TypeError: null is not an object", place, page: "s/:", n: 3 });
  expect([...faults[0].browsers].sort()).toEqual(["Chrome 131 · Android 14", "WeChat 8.0 · iOS 17"]);
  expect((await look(SESSION.leader)).status).toBe(403);
  expect((await look("")).status).toBe(401);
});

it("what the server couldn't do is counted with them, by its kind alone, once the answer's out", async () => {
  missed("slots soon", new TypeError("604-555-0142 is not a function"));
  await seen();
  const kept = (await seen()).find((one) => one.page === "server");
  expect(kept).toMatchObject({ what: "TypeError", place: "slots soon", n: 1, browsers: [] });
});

it("no more than two hundred kinds a day, and none after a month", async () => {
  const now = Date.now();
  const many = Array.from({ length: 230 }, (_, n) => ({ what: "Error: x", place: `chunk-A.js:1:${n + 1}`, page: "home" }));
  for (let at = 0; at < many.length; at += 40) await saveFaults(env.DB, many.slice(at, at + 40), "x", now + 5 * 86_400_000);
  const count = async () => (await env.DB.prepare("SELECT COUNT(*) AS n, SUM(n) AS times FROM faults WHERE browser = 'x'").first<{ n: number; times: number }>())!;
  expect((await count()).n).toBe(200);
  // (one that's there already is still counted on)
  await saveFaults(env.DB, [many[0]], "x", now + 5 * 86_400_000);
  expect(await count()).toEqual({ n: 200, times: 201 });
  await expireFaults(env.DB, now + 40 * 86_400_000);
  expect(await count()).toEqual({ n: 0, times: null });
});
