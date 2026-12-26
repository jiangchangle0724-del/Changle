/*
 * 接得上 with four phones and a big screen, a whole game: named passes, an objection, two bangs.
 *   npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1
 *   VITE_ROOMS_URL=ws://127.0.0.1:8787 npm run dev -- --port 5173
 *   node scripts/saynext_check.cjs         BASE, CHROME (a browser of your own) and SHOTS (a folder) if need be
 */
const { chromium } = require("playwright");
const S = (process.env.SHOTS ?? "local-shots/autopilot") + "/";
require("fs").mkdirSync(S, { recursive: true });
const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const TILE = 27;
const bad = [];
const all = [];
const ok = (x, what) => (x ? console.log("ok  ", what) : (bad.push(what), console.log("FAIL", what)));
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader"], ...(process.env.CHROME && { executablePath: process.env.CHROME }) });
  const open = async ({ w = 390, h = 844, lang = "zh", touch = true } = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    const p = await ctx.newPage();
    p.setDefaultTimeout(9000);
    p.errs = [];
    all.push(p);
    p.on("pageerror", (e) => p.errs.push(String(e)));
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
  const shot = (name) => Promise.all([...ps, tv].map((p, i) => p.screenshot({ path: `${S}saynext-${name}-${i === 4 ? "tv" : i}.png` })));
  const waitFor = (f, a = null, ms = 30000) => h.waitForFunction(f, a, { timeout: ms });
  await h.locator(`.lobby [data-tile="${TILE}"]`).click();
  await h.locator(".dish-do .btn-primary").click();
  // (the table turns to it first: started sooner, it would be the game it was on)
  await waitFor((n) => window.__room.front === n, TILE, 8000);
  await h.waitForTimeout(600);
  await h.locator(".lobby-actions .btn-primary").click();
  await waitFor(() => window.__room.game?.id === "saynext", null, 8000);
  await h.waitForTimeout(2500);
  await shot("lobby");
  // the teams as the check wants them: 0 and 1 against 2 and 3
  const ids = await Promise.all(ps.map((p) => p.evaluate(() => window.__room.you)));
  for (const [i, side] of [[0, "left"], [1, "left"], [2, "right"], [3, "right"]]) {
    if (!(await V()).teams[side].includes(ids[i])) await ps[i].locator(`.sn-teams section[data-side="${side}"] button`).click();
    await h.waitForTimeout(250);
  }
  await h.locator(".sn-over > .btn-primary").click();
  await waitFor(() => window.__room.game.table?.phase === "burn");
  await h.waitForTimeout(600);
  await shot("read");
  const T = async () => (await V()).table;
  const teams = (await V()).teams;
  const page = (pid) => ps[ids.indexOf(pid)];
  // (four seconds to read the card)
  await h.waitForTimeout(4300);
  await shot("burn");
  let t = await T();
  const [us, them] = [teams[t.turn], teams[t.turn === "left" ? "right" : "left"]];
  ok((await page(them[0]).locator(".sn-slap").count()) === 0, "the others have nothing to slap");
  ok((await tv.locator("button.sn-slap, .sn-name, .sn-no").count()) === 0, "the big screen has no buttons");
  await page(us[0]).locator(".sn-name").nth(1).dispatchEvent("pointerdown");
  await waitFor(() => window.__room.game.table.n === 1);
  t = await T();
  ok(them.includes(t.called), "somebody is named");
  await h.waitForTimeout(900);
  await shot("named");
  const beside = them.find((x) => x !== t.called);
  ok((await page(beside).locator(".sn-slap").count()) === 0, "the one beside them can't answer for them");
  await page(t.called).locator(".sn-slap").dispatchEvent("pointerdown");
  await waitFor(() => window.__room.game.table.n === 2);
  await h.waitForTimeout(600);
  await page(us[1]).locator(".sn-no").click();
  await waitFor(() => window.__room.game.table.phase === "vote");
  await h.waitForTimeout(400);
  await shot("vote");
  for (const p of ps) await p.locator(".sn-ask .sn-row button").nth(0).click().catch(() => {});
  await waitFor(() => window.__room.game.table.phase === "burn" && window.__room.game.table.n === 1);
  ok(true, "more noes send it back");
  await waitFor(() => window.__room.game.table.phase === "boom", null, 45000);
  await h.waitForTimeout(700);
  await shot("boom");
  ok((await h.locator(".sn-answers").count()) > 0 || (await T()).cards.length === 3, "a way it could have gone");
  await ps[2].reload();
  await ps[2].waitForFunction(() => window.__room?.game?.table);
  ok(true, "a phone that reloads is back in it");
  await h.locator(".sn-over > .btn-primary").click();
  await waitFor(() => window.__room.game.table.phase === "burn");
  await waitFor(() => window.__room.game.table.phase !== "burn", null, 45000);
  if ((await T()).phase === "boom") {
    await h.locator(".sn-over > .btn-primary").click();
    await waitFor(() => window.__room.game.table.phase === "end", null, 45000);
  }
  await h.waitForTimeout(1200);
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
