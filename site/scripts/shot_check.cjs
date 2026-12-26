/*
 * 追着镜头跑 with four phones and a big screen, a whole game, on the browser's own test camera (nobody in its picture).
 *   npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1
 *   VITE_ROOMS_URL=ws://127.0.0.1:8787 npm run dev -- --port 5173
 *   node scripts/shot_check.cjs         BASE, CHROME (a browser of your own) and SHOTS (a folder) if need be
 */
const { chromium } = require("playwright");
const S = (process.env.SHOTS ?? "local-shots/autopilot") + "/";
require("fs").mkdirSync(S, { recursive: true });
const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const TILE = 28;
// (the model comes from games/party-server; the engine from here)
const WASM = require("path").join(__dirname, "../node_modules/@mediapipe/tasks-vision/wasm/");
const MODEL = require("path").join(__dirname, "../../games/party-server/assets/camera/pose_landmarker_lite.task");
const bad = [];
const all = [];
const ok = (x, what) => (x ? console.log("ok  ", what) : (bad.push(what), console.log("FAIL", what)));
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"], ...(process.env.CHROME && { executablePath: process.env.CHROME }) });
  const open = async ({ w = 390, h = 844, lang = "zh", touch = true } = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    const p = await ctx.newPage();
    p.setDefaultTimeout(9000);
    p.errs = [];
    all.push(p);
    p.on("pageerror", (e) => p.errs.push(String(e)));
    await p.route(/\/party\/camera\/(wasm\/|pose_)/, (r) => {
      const f = new URL(r.request().url()).pathname.split("/").pop();
      r.fulfill({ path: f.endsWith(".task") ? MODEL : WASM + f, contentType: f.endsWith("js") ? "text/javascript" : "application/wasm" });
    });
    await p.addInitScript((s) => localStorage.getItem("lazysusan.settings.v1") ?? localStorage.setItem("lazysusan.settings.v1", s), JSON.stringify({ lang, sound: false, music: false, customPenalty: "", players: [] }));
    return p;
  };
  const names = ["Host", "Mia", "Jay", "阿宁"];
  const ps = [await open(), await open({ w: 320, h: 568, lang: "en" }), await open({ w: 844, h: 390 }), await open()];
  const h = ps[0];
  await h.goto(BASE);
  await h.evaluate(() => localStorage.setItem("lazysusan.name", "Host"));
  await h.locator(".dock-join").click();
  await h.locator(".way.is-own").click();
  await h.locator(".join-open").click();
  await h.waitForURL(/\/t\/[A-Z0-9]{4}/);
  const code = h.url().match(/\/t\/([A-Z0-9]{4})/)[1];
  await Promise.all(
    ps.slice(1).map(async (p, i) => {
      await p.goto(BASE + "/t/" + code);
      await p.locator(".join-card input").fill(names[i + 1]);
      await p.locator(".join-card button[type=submit]").click();
    }),
  );
  await h.waitForFunction((n) => window.__room?.seats?.length === n, 4);
  const tv = await open({ w: 1600, h: 900, touch: false });
  await tv.goto(BASE + "/tv/" + code);
  const V = () => h.evaluate(() => window.__room.game);
  const shot = (name) => Promise.all([...ps, tv].map((p, i) => p.screenshot({ path: `${S}shot-${name}-${i === 4 ? "tv" : i}.png` })));
  const waitFor = (f, a = null, ms = 30000) => h.waitForFunction(f, a, { timeout: ms });
  await h.locator(`.lobby [data-tile="${TILE}"]`).click();
  await h.locator(".dish-do .btn-primary").click();
  // (the table turns to it first: started sooner, it would be the game it was on)
  await waitFor((n) => window.__room.front === n, TILE, 8000);
  await h.waitForTimeout(600);
  await h.locator(".lobby-actions .btn-primary").click();
  await waitFor(() => window.__room.game?.id === "shot", null, 8000);
  await h.waitForTimeout(2500);
  await shot("lobby");
  const ids = await Promise.all(ps.map((p) => p.evaluate(() => window.__room.you)));
  const page = (pid) => ps[ids.indexOf(pid)];
  const see = (p) => p.evaluate(() => window.__room.game);
  await h.locator(".sh-floor > .btn-primary").click();
  await waitFor(() => window.__room.game.phase === "arrange");
  for (let k = 0; k < 2; k++) {
    await h.waitForTimeout(800);
    let v = await V();
    const up = v.squads[v.up].map(page);
    const rivals = v.squads[1 - v.up].map(page);
    ok((await see(up[0])).line === null && (await see(up[1])).line === null, "the squad that is up isn't told");
    ok((await see(tv)).line === null, "nor is the big screen");
    ok((await up[0].locator(".sh-pick, .sh-line").count()) === 0, "and sees no line");
    await rivals[0].locator(".sh-pick").first().click();
    await rivals[0].waitForTimeout(500);
    if (!k) await rivals[0].screenshot({ path: `${S}shot-poses.png` });
    await rivals[0].locator(".sh-poses button").nth(9).click();
    await rivals[1].waitForFunction(() => window.__room.game.line[0].pose === 9);
    ok(true, "what one of them picks, the other sees");
    await h.waitForTimeout(500);
    if (!k) await shot("arrange");
    await rivals[1].locator(".sh-floor > .btn-primary").click();
    await waitFor(() => window.__room.game.phase === "learn", null, 20000);
    ok((await see(up[0])).line?.length === 2, "shown, they see it");
    await h.waitForTimeout(700);
    if (!k) await shot("learn");
    await waitFor(() => window.__room.game.phase === "shoot", null, 15000);
    await h.waitForTimeout(700);
    if (!k) await shot("shoot");
    ok((await up[0].locator(".sh-shoot").count()) === 0 && (await rivals[1].locator(".sh-shoot video").count()) === 1, "one phone is the camera");
    if (!k) {
      await up[0].reload();
      await up[0].waitForFunction(() => window.__room?.game?.phase === "shoot");
      ok(true, "a phone that reloads is back in it");
    }
    await waitFor(() => window.__room.game.phase === "judge", null, 40000);
    v = await V();
    ok(v.snaps === 3, "three pictures");
    // (nobody in the test picture)
    await waitFor(() => window.__room.game.marks.flat().every((m) => !m.seen), null, 60000);
    ok(true, "an empty picture has nobody in it");
    if (!k) await rivals[1].locator(".sh-marks button").nth(0).click();
    if (!k) await waitFor(() => window.__room.game.marks[0][0].ok);
    await h.waitForTimeout(500);
    if (!k) await shot("judge");
    ok((await up[0].locator(".sh-judge").count()) === 0, "only the phone with the pictures marks them");
    await rivals[1].locator(".sh-floor > .btn-primary").click();
    if (!k) {
      await waitFor(() => window.__room.game.phase === "board");
      ok((await V()).turns[0].score === 2, "a tick by hand counts");
      await h.waitForTimeout(600);
      await shot("board");
      await h.locator(".sh-floor > .btn-primary").click();
      await waitFor(() => window.__room.game.phase === "arrange");
    }
  }
  await waitFor(() => window.__room.game.phase === "end");
  const sent = JSON.stringify(await V());
  ok(!/data:image|blob:/.test(sent) && sent.length < 6000, "no picture ever reached the table");
  await h.waitForTimeout(1300);
  await shot("end");
  await h.waitForTimeout(3500);
  await shot("paid");
  for (const p of all) {
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 1) bad.push("a page scrolls sideways by " + wide);
    if (p.errs.length) bad.push(...p.errs);
  }
  console.log(bad.length ? "BAD " + bad.join("\n") : "all good");
  await b.close();
  process.exit(bad.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
