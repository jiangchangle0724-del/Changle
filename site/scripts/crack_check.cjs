/*
 * 憋住别笑 with four phones and a big screen, a whole game. The camera, the engine and the model are the real ones; only
 * what is read off a face is made up (`__face`), so that no real person's picture has to be kept here.
 *   npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1
 *   VITE_ROOMS_URL=ws://127.0.0.1:8787 npm run dev -- --port 5173
 *   node scripts/crack_check.cjs          BASE, CHROME (a browser of your own) and SHOTS (a folder) if need be
 */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const S = (process.env.SHOTS ?? "local-shots/autopilot") + "/";
fs.mkdirSync(S, { recursive: true });
const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const WASM = path.join(__dirname, "../node_modules/@mediapipe/tasks-vision/wasm/");
const CALM = { smile: 0.02, jaw: 0.02, wide: 0.36, turned: 4, lips: 0.2, skin: [], x: 0.5, y: 0.5, size: 0.4 };
const bad = [];
const all = [];
const ok = (x, what) => (x ? console.log("ok  ", what) : (bad.push(what), console.log("FAIL", what)));
(async () => {
  const b = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"], ...(process.env.CHROME && { executablePath: process.env.CHROME }) });
  const open = async ({ w = 390, h = 844, lang = "zh", touch = true, deny = false } = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    p.errs = [];
    p.sent = [];
    all.push(p);
    p.on("pageerror", (e) => p.errs.push(String(e)));
    p.on("websocket", (ws) => ws.on("framesent", (f) => p.sent.push(String(f.payload))));
    await p.route("**/party/camera/wasm/**", (r) => {
      const f = WASM + r.request().url().split("/").pop();
      return r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith("js") ? "text/javascript" : "application/wasm" });
    });
    await p.route(/\/src\/party\/crack\/read\.ts/, (r) => r.fulfill({ contentType: "text/javascript", body: "export const facesOf = () => (window.__face ? [{ ...window.__face }] : []);" }));
    await p.addInitScript(
      ([s, calm, deny]) => {
        if (!localStorage.getItem("lazysusan.settings.v1")) localStorage.setItem("lazysusan.settings.v1", s);
        window.__face = calm;
        if (deny) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError"));
      },
      [JSON.stringify({ lang, sound: false, music: false, customPenalty: "", players: [] }), CALM, deny],
    );
    return p;
  };
  const names = ["Host", "Mia", "Jay", "阿宁"];
  const ps = [await open(), await open({ w: 320, h: 568, lang: "en" }), await open({ w: 844, h: 390 }), await open({ deny: true })];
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
  const id = (p) => p.evaluate(() => window.__room.you);
  const shot = (name) => Promise.all([...ps, tv].map((p, i) => p.screenshot({ path: `${S}crack-${name}-${i === 4 ? "tv" : i}.png` })));
  const waitFor = (f, ms = 30000) => h.waitForFunction(f, null, { timeout: ms });
  const face = (p, x) => p.evaluate((o) => (window.__face = o), x && { ...CALM, ...x });
  const LAUGH = { smile: 0.95, wide: 0.45, jaw: 0.3 };
  const stamps = () => Promise.all(ps.map((p) => p.locator(".stamp-layer button").first().click({ timeout: 2500 }).catch(() => {})));

  await h.locator('.lobby [data-tile="25"]').click();
  await h.locator(".dish-do .btn-primary").click();
  await h.waitForFunction(() => window.__room.front === 25, null, { timeout: 8000 });
  await h.waitForTimeout(600);
  await h.locator(".lobby-actions .btn-primary").click();
  await waitFor(() => window.__room.game?.id === "crack", 8000);
  await h.waitForTimeout(2500);
  await shot("lobby");
  for (const p of ps) await p.getByRole("button", { name: /^(开摄像头|Turn on the camera)$/ }).click();
  await waitFor(() => Object.keys(window.__room.game.how).length === 3, 60000);
  ok(await ps[3].locator(".ck-mirror .ck-note").count(), "a camera that is refused says what to do");
  await ps[3].getByRole("button", { name: /让旁边的人盯着我/ }).click();
  await waitFor(() => Object.values(window.__room.game.how).includes("eyes"), 5000);
  await h.waitForTimeout(700);
  await shot("ready");
  await h.locator(".stand-foot > .btn").last().click();
  await waitFor(() => window.__room.game.phase === "play");
  await h.waitForTimeout(1500);
  await shot("count");
  await h.waitForFunction(() => /第 1 条/.test(document.querySelector(".ck-dare")?.textContent ?? ""));
  await h.waitForTimeout(4000);
  await shot("line");
  ok((await V()).fell.length === 0, "four straight faces: nobody is out");
  // the one without a camera: somebody points, the others vote no
  await h.locator(".ck-crowd button").click();
  await ps[1].locator(".ck-votes").waitFor();
  await h.waitForTimeout(500);
  await shot("vote");
  await Promise.all([ps[1], ps[2]].map((p) => p.locator(".ck-votes button").first().click()));
  await waitFor(() => !window.__room.game.review, 5000);
  ok((await V()).fell.length === 0, "voted down: on it goes");
  await h.waitForTimeout(1500);
  ok((await V()).fell.length === 0 && !(await V()).review, "and no phone calls its owner out for waiting");
  await face(ps[2], LAUGH);
  await waitFor(() => window.__room.game.fell.length === 1, 9000);
  ok((await V()).fell[0].pid === (await id(ps[2])), "a big laugh is caught, and it's the right one");
  await face(ps[2], {});
  await h.waitForTimeout(600);
  await shot("out");
  // off camera: a warning, then the meter, then the table is asked
  await face(ps[1], null);
  await ps[1].locator(".ck-meter em:not(:empty)").waitFor({ timeout: 6000 });
  ok(!(await V()).review && (await V()).fell.length === 1, "out of the picture: first a warning");
  await waitFor(() => window.__room.game.review, 15000);
  ok((await V()).review.pid === (await id(ps[1])), "then the table is asked");
  await face(ps[1], {});
  await Promise.all([ps[0], ps[2], ps[3]].map((p) => p.locator(".ck-votes button").first().click()));
  await waitFor(() => !window.__room.game.review, 5000);
  await h.waitForTimeout(1200);
  ok((await V()).fell.length === 1, "and may let it go");
  // a reload in the middle
  await ps[1].reload();
  await ps[1].locator(".ck-meter").waitFor({ timeout: 30000 });
  // (it learns its owner's face again: three seconds, or fifteen looks. LEARN: longer, on a computer that looks once a second)
  await h.waitForTimeout(+(process.env.LEARN ?? 6500));
  ok((await V()).fell.length === 1, "a reload in the middle comes back to the same round");
  await face(ps[1], LAUGH);
  await waitFor(() => window.__room.game.fell.length === 2, 15000);
  ok((await h.locator(".ck-crowd button").count()) === 0, "whoever was wrong about somebody doesn't point at them twice in a round");
  await ps[2].locator(".ck-crowd button").click();
  await Promise.all([ps[0], ps[1]].map((p) => p.locator(".ck-votes button").last().click()));
  await waitFor(() => window.__room.game.phase === "result", 8000);
  await face(ps[1], {});
  await h.waitForTimeout(1200);
  await shot("result");
  ok((await V()).log[0].winners.join() === (await id(h)), "the last straight face wins the round");
  await stamps();
  await waitFor(() => window.__room.game.phase === "play");
  await h.waitForFunction(() => /第 1 条/.test(document.querySelector(".ck-dare")?.textContent ?? ""));
  await h.waitForTimeout(1500);
  await face(ps[1], LAUGH);
  await face(ps[2], LAUGH);
  await waitFor(() => window.__room.game.fell.length === 2, 12000);
  await h.locator(".ck-crowd button").click();
  await Promise.all([ps[1], ps[2]].map((p) => p.locator(".ck-votes button").last().click()));
  await waitFor(() => window.__room.game.phase === "end", 8000);
  await h.waitForTimeout(1600);
  await shot("end");
  ok((await ps[2].locator(".ck-album canvas").count()) > 0, "the photo is on the phone of whoever laughed");
  await h.waitForTimeout(2500);
  await stamps();
  const longest = Math.max(...all.flatMap((p) => p.sent.map((m) => m.length)));
  ok(longest < 600 && !all.some((p) => p.sent.some((m) => /image|"smile"|"level"/.test(m))), `nothing of anyone's face was sent (longest message: ${longest} characters)`);
  await h.getByRole("button", { name: /再来一局/ }).click();
  await waitFor(() => window.__room.game.phase === "ready");
  ok(true, "and again");
  [...ps, tv].forEach((p, i) => p.errs.length && bad.push(`page ${i}: ${p.errs.slice(0, 3).join(" | ")}`));
  console.log(bad.length ? bad : "all good");
  await b.close();
  process.exit(bad.length ? 1 : 0);
})().catch(async (e) => {
  console.error(String(e).slice(0, 700), bad, all.flatMap((p) => p.errs).slice(0, 4));
  await Promise.all(all.map((p, i) => p.screenshot({ path: `${S}crack-stuck-${i}.png` }).catch(() => {})));
  process.exit(1);
});
