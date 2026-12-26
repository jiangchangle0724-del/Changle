/*
 * 端稳了 with four phones and a big screen, a whole game, with made-up sensors: each page feels what `__hand` says
 * (push in m/s², twist in degrees a second, beta and gamma for how it lies).
 *   npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1
 *   VITE_ROOMS_URL=ws://127.0.0.1:8787 npm run dev -- --port 5173
 *   node scripts/spill_check.cjs          BASE, CHROME (a browser of your own) and SHOTS (a folder) if need be
 */
const { chromium } = require("playwright");
const S = (process.env.SHOTS ?? "local-shots/autopilot") + "/";
require("fs").mkdirSync(S, { recursive: true });
const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const HAND = () => {
  window.__hand = { push: 0, twist: 0, beta: 3, gamma: 2 };
  if (window.__deaf) return;
  setInterval(() => {
    const h = window.__hand;
    const n = Math.random() * 0.1;
    window.dispatchEvent(new DeviceMotionEvent("devicemotion", { acceleration: { x: h.push + n, y: 0, z: 0 }, accelerationIncludingGravity: { x: 0, y: 0, z: 9.8 }, rotationRate: { alpha: h.twist, beta: 1, gamma: 1 }, interval: 16 }));
    window.dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta: h.beta, gamma: h.gamma }));
  }, 16);
};
const bad = [];
const all = [];
const ok = (x, what) => (x ? console.log("ok  ", what) : (bad.push(what), console.log("FAIL", what)));
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader"], ...(process.env.CHROME && { executablePath: process.env.CHROME }) });
  const open = async ({ w = 390, h = 844, lang = "zh", touch = true, deaf = false } = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, permissions: deaf ? [] : ["accelerometer", "gyroscope"] });
    const p = await ctx.newPage();
    p.setDefaultTimeout(9000);
    p.errs = [];
    all.push(p);
    p.on("pageerror", (e) => p.errs.push(String(e)));
    await p.addInitScript((s) => localStorage.getItem("lazysusan.settings.v1") ?? localStorage.setItem("lazysusan.settings.v1", s), JSON.stringify({ lang, sound: false, music: false, customPenalty: "", players: [] }));
    if (deaf) await p.addInitScript(() => (window.__deaf = true));
    await p.addInitScript(HAND);
    return p;
  };
  const names = ["Host", "Mia", "Jay", "阿宁"];
  const ps = [await open(), await open({ w: 320, h: 568, lang: "en" }), await open({ w: 844, h: 390 }), await open({ deaf: true })];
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
  const tv = await open({ w: 1600, h: 900, touch: false, deaf: true });
  await tv.goto(BASE + "/tv/" + code);
  const V = () => h.evaluate(() => window.__room.game);
  const shot = (name) => Promise.all([...ps, tv].map((p, i) => p.screenshot({ path: `${S}spill-${name}-${i === 4 ? "tv" : i}.png` })));
  await h.locator('.lobby [data-tile="24"]').click();
  await h.locator(".dish-do .btn-primary").click();
  // (the table turns to it first: started sooner, it would be the game it was on)
  await h.waitForFunction(() => window.__room.front === 24, null, { timeout: 8000 });
  await h.waitForTimeout(600);
  await h.locator(".lobby-actions .btn-primary").click();
  await h.waitForFunction(() => window.__room.game?.id === "spill", null, { timeout: 8000 });
  await h.waitForTimeout(2500);
  await shot("lobby");
  // (an Android that needn't ask feels it from the start; anyone else taps)
  for (const p of ps) await p.getByRole("button", { name: /^(端起来|Pick it up)$/ }).click({ timeout: 6000 }).catch(() => {});
  await h.waitForTimeout(1800);
  ok((await V()).sensors.length === 3, "three phones feel themselves move, the one without a sensor doesn't");
  ok(await ps[3].locator(".sp-trouble").count(), "and it says what to do about it");
  const waitFor = (f, ms = 30000) => h.waitForFunction(f, null, { timeout: ms });
  const hand = (p, x) => p.evaluate((o) => Object.assign(window.__hand, o), x);
  const bump = async (p) => {
    await hand(p, { push: 14, twist: 300 });
    await p.waitForTimeout(220);
    await hand(p, { push: 0, twist: 0 });
  };
  const id = (p) => p.evaluate(() => window.__room.you);
  await h.locator(".sp-lobby .btn-primary").last().click();
  await waitFor(() => window.__room.game.phase === "play");
  await h.waitForTimeout(2200);
  await shot("count");
  await h.waitForFunction(() => document.querySelector('.sp-play[data-gear="slow"]'));
  await hand(ps[1], { gamma: 16, beta: -12 });
  await h.waitForTimeout(1500);
  await shot("slow");
  ok((await V()).fell.length === 0, "tilting it a little spills nothing");
  await h.waitForFunction(() => document.querySelector('.sp-play[data-gear="fast"]'), null, { timeout: 20000 });
  await h.waitForTimeout(700);
  await hand(ps[2], { push: 3.6, twist: 50 });
  await h.waitForTimeout(900);
  await shot("fast");
  ok((await V()).fell.length === 0, "a brisk walk on 大火 spills nothing");
  await hand(ps[2], { push: 0, twist: 0 });
  await bump(ps[2]);
  await h.waitForTimeout(400);
  ok((await V()).fell.map((f) => f.pid).join() === (await id(ps[2])), "a shove does, and only theirs");
  await ps[2].locator(".sp-shake").click();
  await h.waitForTimeout(350);
  await shot("shake");
  ok((await V()).fell.length === 1, "上菜啦 changes nothing in the judging");
  // locked for two seconds and back; then for longer than five
  await ps[1].evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => window.__vis ?? "visible" });
    window.__vis = "hidden";
    document.dispatchEvent(new Event("visibilitychange"));
  });
  ok(await waitFor(() => Object.keys(window.__room.game.away).length === 1, 3000).then(() => true, () => false), "a locked phone is counted down");
  await ps[1].evaluate(() => ((window.__vis = "visible"), document.dispatchEvent(new Event("visibilitychange"))));
  await h.waitForTimeout(500);
  ok(!Object.keys((await V()).away).length && (await V()).fell.length === 1, "back in time, it plays on");
  // a reload in the middle: back in the round
  await ps[1].reload();
  await ps[1].getByRole("button", { name: "Pick it up", exact: true }).click();
  await waitFor(() => !Object.keys(window.__room.game.away).length, 5000).catch(() => {});
  await h.waitForTimeout(700);
  ok((await V()).fell.length === 1 && (await ps[1].locator(".sp-play").count()) === 1, "a reload in the middle comes back to the same bowl");
  await bump(ps[1]);
  await waitFor(() => window.__room.game.phase === "result");
  await h.waitForTimeout(1500);
  await shot("result");
  ok((await V()).log[0].winners.join() === (await id(h)), "the last bowl wins the round");
  for (const p of ps) await p.locator(".stamp-layer button").first().click({ timeout: 2500 }).catch(() => {});
  await waitFor(() => window.__room.game.phase === "play");
  await h.waitForFunction(() => document.querySelector('.sp-play[data-gear="slow"]'));
  await h.waitForTimeout(1300);
  await bump(ps[2]);
  await h.waitForTimeout(800);
  await bump(ps[1]);
  await waitFor(() => window.__room.game.phase === "end");
  await h.waitForTimeout(1600);
  await shot("end");
  await h.waitForTimeout(2500);
  for (const p of ps) await p.locator(".stamp-layer button").first().click({ timeout: 1500 }).catch(() => {});
  await h.getByRole("button", { name: /再来一局/ }).click();
  await waitFor(() => window.__room.game.phase === "ready");
  ok(true, "and again");
  [...ps, tv].forEach((p, i) => p.errs.length && bad.push(`page ${i}: ${p.errs.slice(0, 3).join(" | ")}`));
  console.log(bad.length ? bad : "all good");
  await b.close();
  process.exit(bad.length ? 1 : 0);
})().catch((e) => {
  console.error(String(e).slice(0, 700), bad, all.flatMap((p) => p.errs).slice(0, 4));
  process.exit(1);
});
