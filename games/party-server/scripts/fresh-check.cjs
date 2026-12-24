// A page older than the room it's in (src/client/fresh.ts): a new version goes live in the middle of a
// dance, on a TV page and a phone. Against the Worker running locally with the short test dance allowed:
//   npm run build && npx wrangler dev --var ALLOW_TEST_SETTINGS:1
//   BASE=http://127.0.0.1:8787 node scripts/fresh-check.cjs
// A deploy is played by dropping both sockets and handing each page, when it asks for its own address
// again, one with another mark. Checked: neither page leaves while the dance plays, nor right as the
// results come; both load themselves anew once they've stood for 20 s, back in the same room with the
// same player its host; a page that finds itself old again at once doesn't go round and round; one phone
// by itself on its songs loads anew as a whole, not only the phone half in its frame. Two and a half minutes.
const { chromium, devices } = require("playwright");
const BASE = process.env.BASE || "http://127.0.0.1:8787";

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const errors = [];
  const open = async (who, options, path) => {
    const p = await (await browser.newContext({ locale: "zh-CN", ...options })).newPage();
    p.on("pageerror", (e) => errors.push(`${who}: ${e}`));
    p.on("console", (m) => m.type() === "error" && !/WebSocket|ERR_/.test(m.text()) && errors.push(`${who}: ${m.text()}`));
    await p.route((u) => /^\/party\/(screen|join|solo)$/.test(u.pathname), async (r) => {
      if (r.request().resourceType() === "document") return r.continue();
      const res = await r.fetch();
      await r.fulfill({ response: res, body: (await res.text()).replace(/(<meta name="show" content=")[^"]*/, "$1newer") });
    });
    await p.goto(BASE + path);
    return p;
  };
  const tv = await open("tv", { viewport: { width: 1280, height: 720 } }, "/party/screen");
  await tv.mouse.click(300, 200);
  await tv.waitForFunction(() => /^#[A-Z0-9]{4}$/.test(location.hash));
  const code = (await tv.evaluate(() => location.hash)).slice(1);
  const ann = await open("ann", devices["iPhone 13"], `/party/join?code=${code}`);
  await ann.fill("#name", "Ann");
  await ann.locator("form button[type=submit]").click();
  await tv.waitForFunction(() => window.partyDebug.state()?.players.length === 1);
  await tv.waitForTimeout(1500);

  const pages = [tv, ann];
  const mark = () => Promise.all(pages.map((p) => p.evaluate(() => void (window.__same = true))));
  /** still the page it was? */
  const same = () => Promise.all(pages.map((p) => p.evaluate(() => window.__same === true).catch(() => false)));
  const drop = () => Promise.all([tv.evaluate(() => window.partyDebug.drop(400)), ann.evaluate(() => window.partyDebug.drop(400))]);
  await mark();

  await ann.evaluate(() => window.partyDebug.act({ type: "START_LEARNING", routineId: "test-short", mode: "dance" }));
  await tv.waitForFunction(() => window.partyDebug.state()?.phase === "dancing", null, { timeout: 90000 });
  await drop();
  await tv.waitForTimeout(6000);
  const inDance = { phase: await tv.evaluate(() => window.partyDebug.state()?.phase), same: await same() };
  await ann.getByRole("button", { name: "看结果" }).waitFor({ timeout: 60000 });
  await ann.evaluate(() => window.partyDebug.act({ type: "FINISH_NOW" }));
  await tv.waitForFunction(() => window.partyDebug.state()?.phase === "results", null, { timeout: 10000 });
  await tv.waitForTimeout(12000);
  const atResults = await same();
  await Promise.all(pages.map((p) => p.waitForFunction(() => window.__same !== true && window.partyDebug?.state()?.players.length === 1, null, { timeout: 30000 })));
  const after = await tv.evaluate(() => ({ code: location.hash.slice(1), phase: window.partyDebug.state().phase, players: window.partyDebug.state().players.map((x) => x.name) }));
  const host = await ann.evaluate(() => window.partyDebug.state().players[0].isHost && window.partyDebug.state().players[0].id === window.partyDebug.myId);

  // old again at once (the new version not everywhere yet): it stays
  await mark();
  await drop();
  await tv.waitForTimeout(34000);
  const again = await same();

  // one phone by itself, on its songs
  const solo = await open("solo", devices["iPhone 13"], "/party/solo");
  const half = () => solo.frames().find((f) => /\/party\/join/.test(f.url()));
  const up = () => solo.waitForFunction(() => window.__same !== true && window.partyDebug?.state()?.phase === "lobby" && window.partyDebug.state().players.length === 1, null, { timeout: 60000 });
  await up();
  await solo.evaluate(() => void (window.__same = true));
  await Promise.all([solo.evaluate(() => window.partyDebug.drop(400)), half().evaluate(() => window.partyDebug.drop(400))]);
  const whole = await up().then(() => true, () => false);
  const songs = await half().locator(".pick").first().waitFor({ timeout: 20000 }).then(() => true, () => false);

  const wrong = [];
  if (inDance.phase !== "dancing" || !inDance.same.every(Boolean)) wrong.push("a page left in the middle of the dance");
  if (!atResults.every(Boolean)) wrong.push("a page left right as the results came");
  if (after.code !== code || after.players.join() !== "Ann" || !host) wrong.push("not back in the same room");
  if (!again.every(Boolean)) wrong.push("round and round");
  if (!whole || !songs) wrong.push("one phone by itself didn't load anew");
  wrong.push(...errors);
  console.log(JSON.stringify({ inDance, atResults, after, host, again, whole, songs }));
  console.log(wrong.length ? `FAILED: ${wrong.join("; ")}` : "OK");
  await browser.close();
  process.exit(wrong.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
