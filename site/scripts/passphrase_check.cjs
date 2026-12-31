/*
 * 接头暗号 with four phones and a big screen, a whole game, reading every message each of them gets: the key (who
 * is behind which word) must reach the two captains only, and the cards a captain has in mind nobody at all.
 *   npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1
 *   VITE_ROOMS_URL=ws://127.0.0.1:8787 npm run dev -- --port 5173
 *   node scripts/passphrase_check.cjs [people=4]          BASE, CHROME (a browser of your own) and SHOTS (a folder, or
 *                                                         none: no pictures, much faster) if need be
 */
const { chromium } = require("playwright");
const blind = process.env.SHOTS === "none";
const S = (process.env.SHOTS ?? "local-shots/autopilot") + "/";
if (!blind) require("fs").mkdirSync(S, { recursive: true });
const launch = (o) => chromium.launch({ ...o, ...(process.env.CHROME && { executablePath: process.env.CHROME }) });
const open = async (b, { w = 390, h = 844, lang = "zh", touch = true } = {}) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  const p = await ctx.newPage();
  p.errs = [];
  p.on("pageerror", (e) => p.errs.push(String(e)));
  await p.addInitScript(
    (s) => localStorage.getItem("lazysusan.settings.v1") ?? localStorage.setItem("lazysusan.settings.v1", s),
    JSON.stringify({ lang, sound: false, music: false, customPenalty: "", players: [] }),
  );
  return p;
};
const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const bad = [];
(async () => {
  const b = await launch({ args: ["--use-angle=swiftshader"] });
  const N = +(process.argv[2] || 4),
    names = ["Steve", "Mia", "Jay", "阿宁", "Kev", "小鹿"].slice(0, N);
  const sizes = [{}, { w: 320, h: 568 }, { w: 844, h: 390 }, {}, {}, {}];
  const ps = [];
  for (let i = 0; i < N; i++) ps.push(await open(b, { names: [], ...sizes[i], lang: i == 1 ? "en" : "zh" }));
  const h = ps[0];
  await h.goto(BASE);
  await h.waitForTimeout(500);
  await h.evaluate(() => localStorage.setItem("lazysusan.name", "Steve"));
  await h.locator(".dock-join").click();
  await h.locator(".way.is-own").click();
  await h.waitForTimeout(400);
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
  await h.waitForFunction((n) => window.__room?.seats?.length === n, N);
  // the wire, as each phone and the TV get it
  const tv = await open(b, { names: [], w: 1600, h: 900, touch: false });
  const wire = {};
  const listen = (p, n) => {
    wire[n] = [];
    p.on("websocket", (w) => w.on("framereceived", (f) => wire[n].push(String(f.payload))));
  };
  listen(tv, "tv");
  await tv.goto(BASE + "/tv/" + code);
  await tv.waitForTimeout(1500);
  for (let i = 0; i < N; i++) {
    listen(ps[i], names[i]);
    await ps[i].reload();
  }
  await h.waitForTimeout(1500);
  const V = (p) => p.evaluate(() => window.__room.game),
    me = (p) => p.evaluate(() => window.__room.you);
  await h.locator('.lobby [data-tile="23"]').click();
  await h.locator(".dish-do .btn-primary").click();
  await h.waitForFunction(() => window.__room.front === 23, null, { timeout: 8000 });
  await h.waitForTimeout(600);
  // (the table turns to it first: a tap while it turns is no tap)
  for (let k = 0; k < 12 && !(await h.evaluate(() => window.__room?.game?.id === "passphrase")); k++) {
    await h.locator(".lobby .btn-primary").first().click({ timeout: 2000 }).catch(() => {});
    await h.waitForTimeout(900);
  }
  await h.waitForTimeout(900);
  const all = async (t) => {
    if (blind) return;
    await Promise.all([...ps.slice(0, 4).map((p, i) => p.screenshot({ path: S + `net-${t}-${i}.png` })), tv.screenshot({ path: S + `net-${t}-tv.png` })]);
  };
  await all("a");
  await h.locator(".stand-foot > .btn").click();
  await h.waitForFunction(() => window.__room.game.phase === "call");
  await h.waitForTimeout(800);
  const ids = await Promise.all(ps.map(me));
  const P = (id) => ps[ids.indexOf(id)];
  await all("b");
  let v = await V(h),
    key = (await V(P(v.callers.red))).key;
  // (the captain points at the ones they mean on their own phone: the number goes along)
  const capt = async (word, n) => {
    v = await V(h);
    const c = P(v.callers[v.team]);
    const own = key.map((o, i) => (o === v.team && !v.up[i] ? i : -1)).filter((i) => i >= 0);
    for (const i of own.slice(0, n)) await c.locator(".psp-card").nth(i).click();
    await c.locator(".psp-form input").fill(word);
    await c.locator(".psp-form .btn").click();
    await h.waitForFunction(() => window.__room.game.phase === "pick");
    const said = (await V(h)).turns.at(-1).n;
    if (said !== n) bad.push(`${n} cards in mind, and the number said was ${said}`);
    await h.waitForTimeout(400);
  };
  const tap = async (i) => {
    v = await V(h);
    const eat = ids.filter((p) => v.teams[p] === v.team && p !== v.callers[v.team]);
    for (const e of eat) await P(e).locator(".psp-card").nth(i).click({ timeout: 5000 });
    await h.waitForFunction((i) => window.__room.game.up[i], i, { timeout: 5000 });
  };
  // a long clue goes to the other captain first
  {
    const c = P(v.callers[v.team]), j = P(v.callers[v.team === "red" ? "blue" : "red"]);
    await c.locator(".psp-form input").fill("丂丄丅丆丏");
    await c.locator(".psp-form .btn").click();
    await h.waitForTimeout(500);
    if ((await V(h)).phase === "rule") {
      await all("rule");
      await j.locator(".psp-does .btn-ghost").click();
      await h.waitForFunction(() => window.__room.game.gift);
      await h.waitForTimeout(500);
      v = await V(h);
      await j.locator(".psp-card").nth(key.indexOf(v.team)).click();
      await h.waitForTimeout(300);
      await all("gift");
      await j.locator(".psp-does .btn-primary").click();
      await h.waitForFunction(() => !window.__room.game.gift);
    } else bad.push("the long clue wasn't in doubt");
  }
  await capt("ㄅㄆ", 3);
  const mine = key.map((o, i) => (o === v.team && !v.up[i] ? i : -1)).filter((i) => i >= 0);
  await tap(mine[0]);
  await h.waitForTimeout(300);
  await all("c");
  await h.waitForTimeout(1400);
  await tap(mine[1]);
  await h.waitForTimeout(1600);
  // leak check
  const caps = [v.callers.red, v.callers.blue];
  const told = (n) => wire[n].some((x) => x.includes('"killer"') || /"key":\[/.test(x));
  for (const [i, id] of ids.entries()) {
    const has = told(names[i]);
    console.log(names[i], caps.includes(id) ? "captain" : "guesses", wire[names[i]].length, "messages, key in them:", has);
    if (has !== caps.includes(id)) bad.push(names[i]);
  }
  console.log("big screen", wire.tv.length, "messages, key in them:", told("tv"));
  for (const [n, got] of Object.entries(wire)) if (got.some((x) => /"aim":\[/.test(x))) bad.push(`${n} was told what a captain has in mind`);
  if (told("tv") || !wire.tv.length) bad.push("tv");
  // a guesser reloads
  const g = ids.find((p) => !caps.includes(p));
  await P(g).reload();
  await P(g).waitForSelector(".psp-board");
  console.log("reload ok");
  await tap(key.indexOf("killer"));
  await h.waitForTimeout(2100);
  await all("d");
  await h.waitForTimeout(3800);
  await all("e");
  for (const p of ps) {
    const b = p.locator(".stamp-layer button").first();
    if (await b.count()) await b.click().catch(() => {});
  }
  await h.waitForTimeout(1500);
  await all("f");
  for (const p of [...ps, tv]) if (p.errs.length) bad.push(p.errs[0]);
  await b.close();
  console.log(bad.length ? bad : "all good");
  process.exit(bad.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
