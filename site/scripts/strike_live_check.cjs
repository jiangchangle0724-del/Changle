/*
 * 趁热打铁 as it stands on the live site, by what is on the screens alone (scripts/strike_check.cjs asks the game itself,
 * and needs the dev server): the card, a match on one phone, and a table of three phones with the big screen.
 *   node scripts/strike_live_check.cjs [https://changle.ca]     CHROME (a browser of your own) and SHOTS (a folder) if need be
 * Nobody is counted: the visitor statistics and our own counter are kept from hearing of it.
 */
const { chromium } = require("playwright");
const BASE = (process.argv[2] ?? "https://changle.ca").replace(/\/$/, "");
const S = (process.env.SHOTS ?? "local-shots/live") + "/";
require("fs").mkdirSync(S, { recursive: true });
const TILE = 29;
const bad = [];
const ok = (x, what) => (x ? console.log("ok  ", what) : (bad.push(what), console.log("FAIL", what)));

(async () => {
  const b = await chromium.launch({
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-features=WebRtcHideLocalIpsWithMdns", "--mute-audio"],
  });
  const open = async ({ w = 390, h = 844, lang = "zh", touch = true, still = false } = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    await ctx.route("**/{cdn-cgi/rum,beacon.min.js}*", (r) => r.abort());
    await ctx.route("**/api/{ev,oops}", (r) => r.fulfill({ status: 204, body: "" }));
    const p = await ctx.newPage();
    p.setDefaultTimeout(60000);
    p.errs = [];
    p.gone = [];
    p.on("pageerror", (e) => p.errs.push(String(e).slice(0, 200)));
    p.on("response", (r) => r.status() >= 400 && !/api\/(ev|oops|me)|cdn-cgi/.test(r.url()) && p.gone.push(`${r.status()} ${r.url()}`));
    await p.addInitScript((s) => localStorage.getItem("lazysusan.settings.v1") ?? localStorage.setItem("lazysusan.settings.v1", s), JSON.stringify({ lang, sound: false, music: false, customPenalty: "", players: [] }));
    // (a machine without a graphics chip can't draw several of these at once: this one works everything out and draws nothing)
    if (still)
      await p.addInitScript(() => {
        for (const f of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) WebGL2RenderingContext.prototype[f] = () => {};
      });
    return p;
  };
  const shot = (p, name) => p.screenshot({ path: `${S}${name}.png` });
  const text = async (p, s) => ((await p.locator(s).count()) ? (await p.locator(s).first().innerText()).replace(/\s+/g, " ").trim() : "");
  const phase = (p, want, most = 60000) =>
    p.waitForFunction((w) => document.querySelector(".sk")?.dataset.phase === w, want, { timeout: most }).then(
      () => true,
      () => false,
    );

  // ---------- the card, in both languages
  for (const [lang, name] of [["zh", "趁热打铁"], ["en", "Strike While Hot"]]) {
    const p = await open({ lang });
    const r = await p.goto(`${BASE}/${lang}/g/strike-while-hot?z=${Date.now()}`);
    ok(r.status() === 200 && (await p.title()).includes(name), `${lang}: its page has its name (${await p.title()})`);
    await p.waitForTimeout(3500);
    ok((await p.locator("body").innerText()).includes(name), `${lang}: and shows it`);
    // (one that is further down waits until it is looked at)
    const seen = await p
      .waitForFunction(() => {
        const mine = [...document.images].filter((i) => i.src.includes("strike") && i.getBoundingClientRect().top < innerHeight && i.getBoundingClientRect().width > 0);
        return mine.length && mine.every((i) => i.complete && i.naturalWidth > 0) && mine.length;
      }, null, { timeout: 15000 })
      .then((x) => x.jsonValue(), () => 0);
    ok(seen > 0, `${lang}: its pictures are there (${seen})`);
    await shot(p, `1-card-${lang}`);
    ok(!p.errs.length && !p.gone.length, `${lang}: no errors, nothing missing ${[...p.errs, ...p.gone].slice(0, 3).join(" | ")}`);
    await p.context().close();
  }

  // ---------- one phone
  {
    const p = await open();
    await p.addInitScript(() => localStorage.setItem("changle.strike", JSON.stringify({ mode: "duel", n: 1, who: 0, sky: false })));
    await p.goto(`${BASE}/g/strike-while-hot/play`);
    await p.locator(".sk-view > canvas, .sk-blind").first().waitFor();
    ok(!(await p.locator(".sk-blind").count()), "one phone: it can draw");
    await p.waitForTimeout(3000);
    await shot(p, "2-menu");
    await p.locator(".game-actions > .btn-primary").click();
    ok(await phase(p, "play"), "one phone: it begins");
    await p.waitForTimeout(8000);
    const full = () => p.locator(".sk-load > i[data-heat]").count();
    const had = await full();
    const box = await p.locator(".sk-view > canvas").boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height * 0.6);
    await p.mouse.down();
    let left = had;
    for (let k = 0; k < 20 && left >= had; k++) {
      await p.waitForTimeout(500);
      left = await full();
    }
    await shot(p, "3-fired");
    await p.mouse.up();
    ok(left < had, `one phone: a finger that stays fires (${had} beads, then ${left})`);
    ok(!p.errs.length && !p.gone.length, `one phone: no errors, nothing missing ${[...p.errs, ...p.gone].slice(0, 3).join(" | ")}`);
    await p.context().close();
  }

  // ---------- a table of three and the big screen
  const names = ["测一", "Test B", "测三"];
  const ps = [await open(), await open({ lang: "en", still: true }), await open({ still: true })];
  const h = ps[0];
  await h.goto(BASE);
  await h.evaluate((n) => localStorage.setItem("lazysusan.name", n), names[0]);
  await h.locator(".dock-join").click();
  await h.locator(".way.is-own").click();
  await h.locator(".join-open").click();
  await h.waitForURL(/\/t\/[A-Z0-9]{4}/);
  const code = h.url().match(/\/t\/([A-Z0-9]{4})/)[1];
  for (const [i, p] of ps.slice(1).entries()) {
    await p.goto(`${BASE}/t/${code}`);
    await p.locator(".join-card input").fill(names[i + 1]);
    await p.locator(".join-card button[type=submit]").click();
  }
  const tv = await open({ w: 1280, h: 720, touch: false });
  await tv.goto(`${BASE}/tv/${code}`);
  await h.waitForTimeout(2500);
  await h.locator(`.lobby [data-tile="${TILE}"]`).click();
  await h.locator(".dish-do .btn-primary").click();
  await h.waitForTimeout(1200);
  await h.locator(".lobby-actions .btn-primary").click();
  for (const p of ps) ok(await phase(p, "ready"), "the table: a phone is at the game");
  const linked = await h.waitForFunction(() => document.querySelector(".sk-linked")?.textContent, null, { timeout: 30000 }).then(
    (x) => x.jsonValue(),
    () => "",
  );
  await h.waitForTimeout(3000);
  ok(!!linked, `the table: the lobby says how they are linked (${await text(h, ".sk-linked")})`);
  await shot(h, "4-lobby");
  await shot(tv, "4-lobby-tv");
  await h.locator(".sk .btn-primary").last().click();
  for (const p of ps) ok(await phase(p, "play"), "the table: a phone is in the match");
  // everybody keeps a finger on it, from side to side
  const at = Date.now();
  let k = 0;
  while (Date.now() - at < 26000) {
    for (const [i, p] of ps.entries()) {
      if (k % 6 === 0) await p.mouse.down().catch(() => {});
      if (k % 6 === 4) await p.mouse.up().catch(() => {});
      await p.mouse.move(195 + 110 * Math.sin(k / 3 + i), 560).catch(() => {});
    }
    k++;
    await h.waitForTimeout(250);
  }
  // (the plate says the settled score, on every screen the same but for a moment)
  let plates = [];
  for (let t = 0; t < 12; t++) {
    plates = await Promise.all([...ps, tv].map((p) => p.evaluate(() => [...document.querySelectorAll(".sk-plate .sk-dots, .sk-plate b:not(.sk-mid)")].map((x) => x.getAttribute("aria-label") ?? x.textContent).join(":"))));
    if (plates[0] && new Set(plates).size === 1) break;
    await h.waitForTimeout(400);
  }
  ok(plates[0] && new Set(plates).size === 1, `the table: the same score on three phones and the big screen (${plates.join(" | ")})`);
  await shot(h, "5-play");
  await shot(tv, "5-play-tv");
  ok(await phase(h, "end", 200000), "the table: the match comes to its end");
  await h.waitForTimeout(8000);
  await shot(h, "6-end");
  await shot(tv, "6-end-tv");
  for (const [i, p] of [...ps, tv].entries()) ok(!p.errs.length && !p.gone.length, `the table: no errors on ${i < 3 ? `phone ${i + 1}` : "the big screen"}, nothing missing ${[...p.errs, ...p.gone].slice(0, 3).join(" | ")}`);
  console.log(bad.length ? `${bad.length} failed` : "all good");
  await b.close();
  process.exit(bad.length ? 1 : 0);
})();
