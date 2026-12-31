// One phone by itself, /party/solo, in Chromium on an upright phone's screen, against the Worker
// running locally with ALLOW_TEST_SETTINGS (npm run build && npx wrangler dev --var ALLOW_TEST_SETTINGS:1):
//   1. the page opens its own stage and its own phone page over it, with nobody else in the room; what
//      it drew before any script was there has gone
//   2. a song picked: its video got ready (a pretend YouTube player: song-yt-check.cjs's) while the
//      player steps back in front of a pretend camera; both hands up starts it; the video is in sight,
//      200 px high or more, and nothing of ours lies over it
//   3. the short test dance, danced like the coach: the word and the stars on the stage, the results
//   4. both hands up again: the same dance once more; after that one hand up: the next song, by itself;
//      then stop, back to the songs, whose covers wear the stars they've had on this phone
//   5. a slow network: the sign given before the song is there counts, and it starts once it is
//   6. a next song whose video won't play here: another one, by itself; YouTube not to be reached at
//      all: it says so, and it's back to the songs
//   7. a room that takes its time: the songs are up all the same, and one picked starts once it's there
//   8. a browser that wants a tap on the video first (Safari) asks for it, once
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
  const open = async (userAgent, noYouTube, locale = "zh-CN") => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale, ...(userAgent ? { userAgent } : {}) });
    if (!noYouTube) await c.addInitScript(FAKE_YT);
    await c.route(/youtube\.com/, (r) => r.abort());
    await c.addInitScript(() => localStorage.setItem("party:best", '{"song-apt":92,"song-ymca":40}'));
    const p = await c.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    p.on("console", (m) => m.type() === "error" && !/youtube|favicon/i.test(`${m.text()} ${m.location().url}`) && errors.push(m.text()));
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
  // (what the page drew before any script has given way to the songs)
  await p.waitForTimeout(600);
  said.first = await p.evaluate(() => !document.querySelector(".boot") && getComputedStyle(document.querySelector(".solo-phone")).opacity === "1");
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
  // (the video held ready is the one that plays: it isn't fetched again as the room starts)
  said.fetchedOnce = await p.evaluate(() => (window.__cued ?? []).length);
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
  await phone.locator(".solo-go.is-again").waitFor();
  said.score = await p.evaluate(() => window.partyDebug.results().players[0]?.participation);
  await p.waitForTimeout(1200);
  await shot(p, "results");
  // ---- hands up again
  await phone.evaluate(() => window.partyDebug.camera({ up: true }));
  await p.waitForFunction(() => window.partyDebug.state().phase === "dancing", null, { timeout: 15000 }).then(() => (said.again = true), () => (said.again = false));
  await phone.evaluate(() => window.partyDebug.camera({ lagMs: 20 }));
  await phone.getByRole("button", { name: "看结果" }).click({ timeout: 60000 });
  // ---- and one hand: the next song
  await phone.locator(".solo-go.is-next").waitFor();
  said.offered = await phone.locator(".solo-go.is-next").getAttribute("data-id");
  await phone.evaluate(() => window.partyDebug.camera({ up: "one" }));
  await p.waitForTimeout(6000);
  await shot(p, "signs");
  await p.waitForFunction(() => window.partyDebug.state().phase === "learning", null, { timeout: 20000 }).catch(() => {});
  said.next = await p.evaluate(() => window.partyDebug.routine()?.routineId ?? null);
  await phone.evaluate(() => window.partyDebug.camera({}));
  await p.waitForTimeout(2500);
  await shot(p, "next");
  await phone.getByRole("button", { name: "停下" }).click();
  await p.waitForFunction(() => window.partyDebug.state().phase === "lobby");
  await phone.locator(".solo-list").waitFor();
  said.kept = await phone.evaluate(() => [document.querySelector('.pick[data-id="song-apt"]').querySelectorAll(".pick-best .is-on").length, document.querySelector('.pick[data-id="song-ymca"]').querySelectorAll(".pick-best .is-on").length, document.querySelectorAll('.pick[data-id="song-macarena"] .pick-best').length, document.querySelector(".top-got").textContent]);

  /** what of the strip under the stage can't be reached, has one character alone on its second line, or more than two lines: nothing */
  const outOfReach = (phone) =>
    phone.evaluate(() =>
      [...document.querySelectorAll(".solo-bar .btn")]
        .filter((b) => b.offsetParent)
        .filter((b) => {
          const r = b.getBoundingClientRect();
          const t = document.createRange();
          t.selectNodeContents(b);
          const lines = [...t.getClientRects()].filter((x) => x.width > 1);
          const alone = lines.length > 1 && Math.min(...lines.map((x) => x.width)) < 1.5 * parseFloat(getComputedStyle(b).fontSize);
          return r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth || alone || lines.length > 2;
        })
        .map((b) => b.textContent),
    );

  // ---- a lesson: on from the warm-up with a tap; the slow part, danced by nobody, comes once more by itself, and no more than once
  await phone.evaluate(() => window.partyDebug.camera({ still: true }));
  await phone.evaluate(() => window.partyDebug.act({ type: "START_LEARNING", routineId: "test-short", mode: "learn" }));
  await p.waitForFunction(() => window.partyDebug.state().phase === "learning" && window.partyDebug.run().length > 0);
  await phone.waitForFunction(() => document.querySelector(".solo-says")?.textContent, null, { timeout: 8000 });
  await p.waitForTimeout(400);
  await shot(p, "warm");
  said.reach = await outOfReach(phone);
  await phone.getByRole("button", { name: "直接开始学" }).click();
  /** the part being taught comes to this (`after`: its count-in over too) */
  const part = (want, after, timeout) =>
    p.waitForFunction(([want, after]) => {
      const now = window.partyDebug.now();
      const b = window.partyDebug.run().filter((x) => x.t <= now).at(-1);
      return !!b?.part && `${b.n} ${b.part}` === want && (!after || !b.ready);
    }, [want, after], { timeout, polling: 60 }).then(() => true, () => false);
  said.lesson = [await part("1 look", false, 4000), await part("1 slow", true, 20000)];
  await shot(p, "lesson");
  said.reach.push(...(await outOfReach(phone)));
  said.lesson.push(await part("1 full", false, 12000), await part("1 slow", false, 5000), await part("1 full", true, 20000));
  await phone.getByRole("button", { name: "暂停" }).click();
  await phone.locator(".solo-bar.is-paused").waitFor();
  await p.waitForTimeout(300);
  await shot(p, "paused");
  said.reach.push(...(await outOfReach(phone)));
  // (English has the longer words)
  const abroad = await open(undefined, false, "en-CA");
  await abroad.phone.evaluate(() => window.partyDebug.act({ type: "START_LEARNING", routineId: "test-short", mode: "learn" }));
  await abroad.phone.locator(".solo-tools.is-lesson").waitFor();
  await abroad.p.waitForTimeout(300);
  said.reach.push(...(await outOfReach(abroad.phone)));
  await abroad.phone.getByRole("button", { name: "Pause" }).click();
  await abroad.phone.locator(".solo-bar.is-paused").waitFor();
  await abroad.p.waitForTimeout(300);
  await shot(abroad.p, "paused-en");
  said.reach.push(...(await outOfReach(abroad.phone)));
  await abroad.p.context().close();
  await phone.getByRole("button", { name: "继续" }).click();
  await phone.getByRole("button", { name: "停下" }).click();
  await p.waitForFunction(() => window.partyDebug.state().phase === "lobby");
  await phone.locator(".solo-list").waitFor();

  // ---- a slow network: both hands before the song is there, and down again; it starts by itself
  await p.evaluate(() => (window.__fakeLag = 5000));
  await phone.evaluate(() => window.partyDebug.camera({}));
  await phone.locator('.pick[data-id="song-ymca"]').first().click();
  await phone.getByRole("button", { name: /直接跳/ }).click();
  await phone.waitForFunction(() => window.partyDebug.solo()?.ready?.step === "look", null, { timeout: 8000 });
  await phone.evaluate(() => window.partyDebug.camera({ up: true }));
  said.early = await phone.waitForFunction(() => window.partyDebug.solo()?.ready?.step === "wait" && window.partyDebug.solo().ready.video === "loading", null, { timeout: 8000 }).then(() => true, () => false);
  await phone.evaluate(() => window.partyDebug.camera({}));
  await shot(p, "early");
  await p.waitForFunction(() => window.partyDebug.state().phase !== "lobby", null, { timeout: 20000 }).then(() => (said.startsWhenHere = true), () => (said.startsWhenHere = false));
  await p.evaluate(() => delete window.__fakeLag);
  await phone.getByRole("button", { name: "停下" }).click();
  await p.waitForFunction(() => window.partyDebug.state().phase === "lobby");

  // ---- the next song's video won't play here: another
  await phone.evaluate(() => window.partyDebug.camera({ lagMs: 20 }));
  await phone.evaluate(() => window.partyDebug.act({ type: "START_LEARNING", routineId: "test-short", mode: "dance" }));
  await phone.evaluate(() => window.partyDebug.act({ type: "START_DANCING" }));
  await phone.getByRole("button", { name: "看结果" }).click({ timeout: 60000 });
  await phone.locator(".solo-go.is-next").waitFor();
  said.refused = await phone.locator(".solo-go.is-next").getAttribute("data-id");
  await p.evaluate((id) => (window.__fakeBad = [window.partyDebug.videoOf(id)]), said.refused);
  await phone.evaluate(() => window.partyDebug.camera({ up: "one" }));
  await p.waitForFunction(() => window.partyDebug.state().phase === "learning", null, { timeout: 30000 }).catch(() => {});
  said.instead = await p.evaluate(() => (window.partyDebug.state().phase === "learning" ? window.partyDebug.routine().routineId : null));
  await p.context().close();

  // ---- a room that takes its time: the songs are up all the same, and one picked starts once it's there
  const slow = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: "zh-CN" });
  let letIn;
  const roomComes = new Promise((r) => (letIn = r));
  await slow.route("**/party/api/rooms", async (r) => (await roomComes, r.continue()));
  await slow.addInitScript(FAKE_YT);
  const sp = await slow.newPage();
  sp.on("pageerror", (e) => errors.push(String(e)));
  await sp.goto(`${BASE}/party/solo`);
  const sf = sp.frames().find((f) => /\/party\/join/.test(f.url()));
  await sf.locator('.pick[data-id="square-easy"]').first().click();
  await sf.getByRole("button", { name: /直接跳/ }).click();
  await sf.getByRole("button", { name: "不打分，直接跟着跳" }).click();
  await sp.waitForTimeout(700);
  said.beforeRoom = await sp.evaluate(() => window.partyDebug.state() === null && document.documentElement.classList.contains("is-here"));
  letIn();
  await sp.waitForFunction(() => window.partyDebug.state() && window.partyDebug.state().phase !== "lobby", null, { timeout: 15000 }).then(() => (said.onceRoom = true), () => (said.onceRoom = false));
  await slow.close();

  // ---- no YouTube at all
  const n = await open(undefined, true);
  await n.phone.locator('.pick[data-id="song-ymca"]').first().click();
  await n.phone.getByRole("button", { name: /直接跳/ }).click();
  said.offline = await n.phone.getByText("连不上 YouTube").first().waitFor({ timeout: 15000 }).then(() => true, () => false);
  await n.p.waitForTimeout(400);
  said.offlineBack = await n.phone.evaluate(() => window.partyDebug.solo().ready === null && !!document.querySelector(".solo-list"));
  await shot(n.p, "offline");
  await n.p.context().close();

  // ---- Safari: the video wants one tap
  const s = await open(SAFARI);
  await s.p.evaluate(() => (window.__fakeLag = 2500));
  await s.phone.locator('.pick[data-id="song-ymca"]').first().click();
  await s.phone.getByRole("button", { name: /直接跳/ }).click();
  await s.phone.getByRole("button", { name: "不打分，直接跟着跳" }).click();
  // (it's on its way: they're asked to stay for the tap, not to step back)
  said.staysForTap = await s.phone.getByText("先别走开").waitFor({ timeout: 2500 }).then(() => true, () => false);
  await s.phone.getByText("点一下上面的视频").waitFor({ timeout: 15000 });
  said.asksForTap = await s.p.evaluate(() => window.partyDebug.state().phase === "lobby");
  await s.p.evaluate(() => { window.__fakeYt.unMute(); window.__fakeYt.playVideo(); });
  await s.p.waitForFunction(() => window.partyDebug.state().phase !== "lobby", null, { timeout: 15000 }).then(() => (said.startsAfterTap = true), () => (said.startsAfterTap = false));

  console.log(JSON.stringify({ ...said, errors }, null, 1));
  const checks = {
    "one player, the host": said.players.length === 1 && said.players[0] === true,
    "the page drawn before any script gives way to the songs": said.first === true,
    "it waits for the sign": said.waits === "lobby",
    "the video is 200 px high or more, in sight, nothing over it": said.video.height >= 200 && said.video.width >= 200 && said.video.inSight && said.video.over.length === 0,
    "the video held ready is the one that plays": said.fetchedOnce === 0,
    "a word for the beats": !!said.word,
    "the stars fill up": said.stars > 20,
    "dancing like the coach scores": said.score >= 80,
    "both hands up: again": said.again === true,
    "one hand up: the next song, the one offered, by itself": !!said.offered && said.next === said.offered,
    "the stars each song has had are on its cover, and counted": JSON.stringify(said.kept) === JSON.stringify([5, 2, 0, "7"]),
    "a lesson: on with a tap, and a move nobody got comes slowly once more": said.lesson.length === 5 && said.lesson.every(Boolean),
    "in a lesson every button of the strip can be reached, and none has a character alone on its second line": said.reach.length === 0,
    "a slow network: the sign counts before the song is there": said.early === true && said.startsWhenHere === true,
    "the songs are up before the room; one picked starts once it's there": said.beforeRoom === true && said.onceRoom === true,
    "a next song that won't play here: another, by itself": !!said.instead && said.instead !== said.refused,
    "no YouTube: it says so, back to the songs": said.offline === true && said.offlineBack === true,
    "Safari: a tap on the video first, then it starts": said.staysForTap === true && said.asksForTap === true && said.startsAfterTap === true,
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
