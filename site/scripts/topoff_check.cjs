/*
 * 顶住了 with four phones and a big screen, a whole relay, with made-up sensors: each page feels what `__head` says
 * (push in m/s², twist in degrees a second, weight in m/s², beta and gamma for how it lies).
 *   npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1
 *   VITE_ROOMS_URL=ws://127.0.0.1:8787 npm run dev -- --port 5173
 *   node scripts/topoff_check.cjs         BASE, CHROME (a browser of your own) and SHOTS (a folder) if need be
 */
const { chromium } = require("playwright");
const S = (process.env.SHOTS ?? "local-shots/autopilot") + "/";
require("fs").mkdirSync(S, { recursive: true });
const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const HEAD = () => {
  // (a line that is down without anybody knowing: the first thing said with `__lose` in it goes nowhere)
  const send = WebSocket.prototype.send;
  WebSocket.prototype.send = function (d) {
    if (window.__lose && typeof d === "string" && d.includes(window.__lose)) return void (window.__lose = null);
    return send.call(this, d);
  };
  window.__head = { push: 0, twist: 0, weight: 9.8, beta: 5, gamma: 2 };
  if (window.__deaf) return;
  setInterval(() => {
    const h = window.__head;
    const n = Math.random() * 0.1;
    window.dispatchEvent(new DeviceMotionEvent("devicemotion", { acceleration: { x: h.push + n, y: 0, z: 0 }, accelerationIncludingGravity: { x: 0, y: 0, z: h.weight }, rotationRate: { alpha: h.twist, beta: 1, gamma: 1 }, interval: 16 }));
    window.dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta: h.beta, gamma: h.gamma }));
  }, 16);
};
const TILE = 26;
const bad = [];
const all = [];
const ok = (x, what) => (x ? console.log("ok  ", what) : (bad.push(what), console.log("FAIL", what)));
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader"], ...(process.env.CHROME && { executablePath: process.env.CHROME }) });
  const open = async ({ w = 390, h = 844, lang = "zh", touch = true, deaf = false } = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, permissions: deaf ? [] : ["accelerometer", "gyroscope"] });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    p.errs = [];
    all.push(p);
    p.on("pageerror", (e) => p.errs.push(String(e)));
    await p.addInitScript((s) => localStorage.getItem("lazysusan.settings.v1") ?? localStorage.setItem("lazysusan.settings.v1", s), JSON.stringify({ lang, sound: false, music: false, customPenalty: "", players: [] }));
    if (deaf) await p.addInitScript(() => (window.__deaf = true));
    await p.addInitScript(HEAD);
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
  const shot = (name) => Promise.all([...ps, tv].map((p, i) => p.screenshot({ path: `${S}topoff-${name}-${i === 4 ? "tv" : i}.png` })));
  const waitFor = (f, a = null, ms = 30000) => h.waitForFunction(f, a, { timeout: ms });
  const head = (p, x) => p.evaluate((o) => Object.assign(window.__head, o), x);
  await h.locator(`.lobby [data-tile="${TILE}"]`).click();
  await h.locator(".dish-do .btn-primary").click();
  // (the table turns to it first: started sooner, it would be the game it was on)
  await waitFor((n) => window.__room.front === n, TILE, 8000);
  await h.waitForTimeout(600);
  await h.locator(".lobby-actions .btn-primary").click();
  await waitFor(() => window.__room.game?.id === "topoff", null, 8000);
  await h.waitForTimeout(2500);
  await shot("lobby");
  // the teams as the check wants them: 0 and 1 against 2 and 3
  const ids = await Promise.all(ps.map((p) => p.evaluate(() => window.__room.you)));
  const join = async (i, side) => {
    if (!(await V()).teams[side].includes(ids[i])) await ps[i].locator(".stand-join").click();
    await h.waitForTimeout(200);
  };
  for (const i of [0, 1]) await join(i, "pink");
  for (const i of [2, 3]) await join(i, "mint");
  const order = (await V()).teams;
  const who = (pid) => ps[ids.indexOf(pid)];
  await h.locator(".stand-foot > .btn").click();
  await waitFor(() => window.__room.game.phase === "place");
  await h.waitForTimeout(500);
  await shot("place");

  const lieDown = async () => {
    const up = (await V()).up.map((r) => who(r.pid));
    for (const p of up) {
      await head(p, { push: 0, twist: 0, weight: 9.8, beta: 5, gamma: 2 }).catch(() => {});
      await p.locator(".tio-call .btn-primary").click();
      // (the phone whose browser says no to the sensors: it plays by eye)
      if (p === ps[3]) await p.getByRole("button", { name: /不用感应/ }).click();
      await p.locator(".tio-carry").waitFor();
      if (p === ps[3]) await p.locator(".tio-carry .tio-home").click();
    }
    await waitFor(() => window.__room.game.goAt > 0, null, 9000);
    return up;
  };
  // in the hand first: whichever side of the phone is low, that is where the water is
  const up0 = (await V()).up.map((r) => who(r.pid));
  const hand = up0.find((p) => p !== ps[3]);
  await hand.locator(".tio-call .btn-primary").click();
  await hand.locator(".tio-carry").waitFor();
  // (which side of a glass is wet: the phone's own, or the picture of it beside its tub on another screen)
  const wet = (p, glass) =>
    p.evaluate((glass) => {
      const from = document.querySelector(glass);
      const to = Object.assign(document.createElement("canvas"), { width: 20, height: 20 });
      const g = to.getContext("2d");
      g.drawImage(from, 0, 0, 20, 20);
      // (three places along each side of the page; the figures in the middle are left out)
      const at = (x, y) => { const [r, gr, b, a] = g.getImageData(x, y, 1, 1).data; return a > 100 && Math.max(r, gr, b) > 90; };
      const side = (f) => [3, 13, 16].filter((k) => at(...f(k))).length >= 2;
      return { left: side((k) => [1, k]), right: side((k) => [18, k]), top: side((k) => [k, 1]), bottom: side((k) => [k, 18]) };
    }, glass);
  const its = (await V()).up.find((r) => who(r.pid) === hand).side;
  const others = [["the big screen", tv], ["a friend's phone", ps.find((p) => !up0.includes(p))]];
  // (one of the three plays with the page on its side, its phone standing up: to the sensors it's the same)
  for (const [low, beta, gamma] of [["right", 0, 70], ["left", 0, -70], ["top", -70, 0], ["bottom", 70, 0]]) {
    await head(hand, { push: 0, twist: 0, beta, gamma });
    await h.waitForTimeout(2600);
    const at = await wet(hand, ".tio-carry .tio-water");
    const dry = { right: "left", left: "right", top: "bottom", bottom: "top" }[low];
    ok(at[low] && !at[dry], `held with its ${low} side low, the water is there and not at the ${dry} (${JSON.stringify(at)})`);
    for (const [name, p] of others) {
      const far = await wet(p, `.tio-tub[data-side="${its}"] .tio-far .tio-water`);
      ok(far[low] && !far[dry], `and so it is on ${name} (${JSON.stringify(far)})`);
    }
    await hand.screenshot({ path: `${S}topoff-low-${low}.png` });
    await tv.screenshot({ path: `${S}topoff-low-${low}-tv.png` });
  }
  await hand.locator(".tio-quit").click();
  await h.waitForTimeout(400);

  let up = await lieDown();
  // somebody turns their head in the count: from the top
  const feels = up.find((p) => p !== ps[3]);
  await head(feels, { twist: 500 });
  ok(await waitFor(() => window.__room.game.goAt === 0, null, 4000).then(() => true, () => false), "moving during the count starts it over");
  await head(feels, { twist: 0 });
  await waitFor(() => window.__room.game.goAt > 0, null, 9000);
  await h.waitForTimeout(1500);
  await shot("count");
  await waitFor(() => window.__room.game.phase === "run", null, 9000);
  await h.waitForTimeout(1500);
  ok((await V()).up.every((r) => r.left > 0.99), "level, nothing is lost");
  // a careful walk
  await head(feels, { push: 2, twist: 30, beta: 11 });
  await h.waitForTimeout(1500);
  ok((await V()).up.every((r) => r.left > 0.95), "nor by walking");
  await head(feels, { push: 0, twist: 0, beta: 34 });
  await h.waitForTimeout(2500);
  await shot("lean");
  ok(await others[1][1].evaluate(() => (window.scrollTo(300, 0), window.scrollX === 0 && document.documentElement.scrollWidth <= innerWidth)), "what flies off a glass doesn't make a page wider");
  const pid = ids[ps.indexOf(feels)];
  const left = (await V()).up.find((r) => r.pid === pid).left;
  ok(left < 0.9 && left > 0.2, `leaning runs, and the table sees it (${left})`);
  // one tap on the glass is a warning
  await feels.mouse.click(200, 200);
  await h.waitForTimeout(300);
  ok(await feels.locator(".tio-carry[data-warned]").count(), "a finger on the glass: a warning");
  await head(feels, { beta: 5 });
  await h.waitForTimeout(1700);
  // (what it says when it is poured out is lost on the way: it says it again)
  await feels.evaluate(() => (window.__lose = '"end":"home"'));
  await feels.locator(".tio-home").click();
  await h.waitForTimeout(700);
  await shot("there");
  await head(feels, { beta: 80 });
  const other = up.find((p) => p !== feels);
  if (other === ps[3]) {
    await other.locator(".tio-home").click();
    await other.waitForTimeout(400);
    await shot("tell");
    await other.locator(".tio-tell button").nth(2).click();
  } else {
    await head(other, { weight: 0.5, push: 9 });
  }
  await waitFor(() => window.__room.game.phase === "result", null, 12000);
  await h.waitForTimeout(1100);
  await shot("pour");
  await h.waitForTimeout(2200);
  await shot("result");
  let v = await V();
  ok(v.log.length === 2 && v.tubs[v.log.find((t) => t.pid === pid).side] > 100, "what was left is in the tub");
  ok((await feels.evaluate(() => window.__lose)) === null, "though the first word of it was lost");
  ok((await tv.locator(".tio-far").count()) === 0 && (await others[1][1].locator(".tio-far").count()) === 0, "and the glasses have gone from beside the tubs");
  await h.locator(".tio-watch .btn-primary").click();
  await waitFor(() => window.__room.game.phase === "place" && window.__room.game.heat === 1);
  up = await lieDown();
  await waitFor(() => window.__room.game.phase === "run", null, 9000);
  await h.waitForTimeout(900);
  // one falls off; the other is held on to, or caught at it
  const [x, y] = up[0] === ps[3] ? [up[1], up[0]] : up;
  await head(x, { weight: 0.4, push: 9.4, twist: 200 });
  await h.waitForTimeout(500);
  ok((await V()).log.some((t) => t.heat === 1 && t.end === "drop"), "a phone that falls has fallen");
  await shot("drop");
  await y.locator(".tio-home").click();
  if (y === ps[3]) await y.locator(".tio-tell button").first().click();
  await waitFor(() => window.__room.game.phase === "end", null, 12000);
  await h.waitForTimeout(3600);
  await shot("end");
  v = await V();
  ok(v.winner && v.tubs[v.winner] > v.tubs[v.winner === "pink" ? "mint" : "pink"], "the fuller tub wins");
  ok(JSON.stringify(v.teams) === JSON.stringify(order), "in the same teams");
  await h.waitForTimeout(2500);
  await shot("stamp");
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
