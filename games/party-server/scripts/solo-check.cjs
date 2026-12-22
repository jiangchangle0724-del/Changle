// One phone by itself, /party/solo, in Chromium on an upright phone's screen, against the Worker
// running locally with ALLOW_TEST_SETTINGS (npm run build && npx wrangler dev --var ALLOW_TEST_SETTINGS:1):
//   1. the page opens its own stage and its own phone page over it, with nobody else in the room
//   2. a song picked: its video got ready (a pretend YouTube player: song-yt-check.cjs's) while the
//      player steps back in front of a pretend camera; both hands up starts it; the video is in sight,
//      200 px high or more, and nothing of ours lies over it
//   3. the short test dance, danced like the coach: the word and the stars on the stage, the results
//   4. both hands up again: the same dance once more; then stop, back to the songs
//   5. a browser that wants a tap on the video first (Safari) asks for it, once
// Usage: BASE=http://127.0.0.1:8787 node scripts/solo-check.cjs [folder for the screenshots]
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const BASE = process.env.BASE || "http://127.0.0.1:8787";
const OUT = process.argv[2] || "";
const src = fs.readFileSync(path.join(__dirname, "song-yt-check.cjs"), "utf8");
const from = src.indexOf("const FAKE_YT = `") + "const FAKE_YT = `".length;
const FAKE_YT = src.slice(from, src.indexOf("`;", from));
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const errors = [];
  const open = async (userAgent) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: "zh-CN", ...(userAgent ? { userAgent } : {}) });
    await c.addInitScript(FAKE_YT);
    const p = await c.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    p.on("console", (m) => m.type() === "error" && !/youtube|favicon/i.test(m.text()) && errors.push(m.text()));
    await p.goto(`${BASE}/party/solo`);
    await p.waitForFunction(() => window.partyDebug?.state()?.players.length === 1, null, { timeout: 15000 });
    const phone = p.frames().find((f) => /\/party\/join/.test(f.url()));
    await phone.locator(".solo-list").waitFor();
    return { p, phone };
  };
  const shot = (p, name) => (OUT ? p.screenshot({ path: `${OUT}/solo-${name}.png` }) : null);
  const { p, phone } = await open();
  const said = {};
  said.players = await p.evaluate(() => window.partyDebug.state().players.map((x) => x.isHost));
  await shot(p, "lobby");

  // ---- a song: picked, got ready, started by raised hands
  await phone.locator('.pick[data-id="song-gangnam-style"]').first().click();
  await phone.getByRole("button", { name: /直接跳/ }).click();
  await phone.getByRole("button", { name: "打开摄像头" }).waitFor();
  await shot(p, "ready");
  await phone.evaluate(() => window.partyDebug.camera({}));
  await phone.waitForFunction(() => window.partyDebug.solo()?.ready?.video === "ready", null, { timeout: 15000 });
  await p.waitForTimeout(1500);
  said.waits = await p.evaluate(() => window.partyDebug.state().phase);
  await phone.evaluate(() => window.partyDebug.camera({ up: true }));
  await p.waitForFunction(() => window.partyDebug.state().phase !== "lobby", null, { timeout: 8000 });
  await phone.evaluate(() => window.partyDebug.camera({}));
  await p.waitForFunction(() => window.partyDebug.tube().status === "playing", null, { timeout: 15000 });
  await p.waitForTimeout(700);
  said.video = await p.evaluate(() => {
    const v = document.querySelector(".fake-yt").getBoundingClientRect();
    const over = [];
    for (const x of [0.08, 0.5, 0.92]) for (const y of [0.05, 0.5, 0.95]) {
      const e = document.elementFromPoint(v.left + v.width * x, v.top + v.height * y);
      if (!e?.closest(".tube-box")) over.push(e?.className ?? "nothing");
    }
    return { width: Math.round(v.width), height: Math.round(v.height), inSight: v.top >= 0 && v.bottom <= innerHeight, over };
  });
  await shot(p, "song");
  await phone.getByRole("button", { name: "停下" }).click();
  await p.waitForFunction(() => window.partyDebug.state().phase === "lobby");

  // ---- the short test dance, like the coach
  await phone.evaluate(() => window.partyDebug.camera({ lagMs: 20 }));
  await phone.evaluate(() => window.partyDebug.act({ type: "START_LEARNING", routineId: "test-short", mode: "dance" }));
  await phone.evaluate(() => window.partyDebug.act({ type: "START_DANCING" }));
  await p.waitForFunction(() => window.partyDebug.state().phase === "dancing", null, { timeout: 30000 });
  await p.waitForFunction(() => document.querySelector(".solo-word")?.textContent, null, { timeout: 30000 });
  said.word = await p.evaluate(() => document.querySelector(".solo-word").textContent);
  await p.waitForFunction(() => window.partyDebug.run().length && window.partyDebug.now() > window.partyDebug.run().find((b) => b.danceBeat === 12).t, null, { timeout: 30000 });
  said.stars = await p.evaluate(() => parseFloat(document.querySelector(".solo-stars > i").style.width));
  await shot(p, "dance");
  await phone.getByRole("button", { name: "看结果" }).click({ timeout: 40000 });
  await phone.locator(".solo-again").waitFor();
  said.score = await p.evaluate(() => window.partyDebug.results().players[0]?.participation);
  await p.waitForTimeout(1200);
  await shot(p, "results");
  // ---- hands up again
  await phone.evaluate(() => window.partyDebug.camera({ up: true }));
  await p.waitForFunction(() => window.partyDebug.state().phase === "dancing", null, { timeout: 15000 }).then(() => (said.again = true), () => (said.again = false));
  await phone.getByRole("button", { name: "停下" }).click();
  await p.waitForFunction(() => window.partyDebug.state().phase === "lobby");
  await phone.locator(".solo-list").waitFor();

  // ---- Safari: the video wants one tap
  const s = await open(SAFARI);
  await s.phone.locator('.pick[data-id="song-ymca"]').first().click();
  await s.phone.getByRole("button", { name: /直接跳/ }).click();
  await s.phone.getByRole("button", { name: "不打分，直接跟着跳" }).click();
  await s.phone.getByText("点一下上面的视频").waitFor({ timeout: 15000 });
  said.asksForTap = await s.p.evaluate(() => window.partyDebug.state().phase === "lobby");
  await s.p.evaluate(() => { window.__fakeYt.unMute(); window.__fakeYt.playVideo(); });
  await s.p.waitForFunction(() => window.partyDebug.state().phase !== "lobby", null, { timeout: 15000 }).then(() => (said.startsAfterTap = true), () => (said.startsAfterTap = false));

  console.log(JSON.stringify({ ...said, errors }, null, 1));
  const checks = {
    "one player, the host": said.players.length === 1 && said.players[0] === true,
    "it waits for the sign": said.waits === "lobby",
    "the video is 200 px high or more, in sight, nothing over it": said.video.height >= 200 && said.video.width >= 200 && said.video.inSight && said.video.over.length === 0,
    "a word for the beats": !!said.word,
    "the stars fill up": said.stars > 20,
    "dancing like the coach scores": said.score >= 80,
    "both hands up: again": said.again === true,
    "Safari: a tap on the video first, then it starts": said.asksForTap === true && said.startsAfterTap === true,
    "no page errors": errors.length === 0,
  };
  const bad = Object.entries(checks).filter(([, ok]) => !ok).map(([k]) => k);
  console.log(bad.length ? `FAILED: ${bad.join("; ")}` : "OK");
  await browser.close();
  process.exit(bad.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
