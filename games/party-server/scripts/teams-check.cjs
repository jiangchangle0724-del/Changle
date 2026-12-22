// 分两队比赛 (the team battle), end to end, on one machine: the speaker page (with the 3D coach,
// drawn in software) and five phones in Chromium, against the Worker running locally with the short
// test dance allowed:
//   npm run build && npx wrangler dev --var ALLOW_TEST_SETTINGS:1
//   BASE=http://127.0.0.1:8787 node scripts/teams-check.cjs [folder for the screenshots]
// (W=1280 H=720 for a short TV.) The host turns it on in a song's sheet; Red (Ann, 小美, 老王) dances
// on every beat, Blue (Bob, in English, and Dan) on every other one, a little late. Checked: the
// teams on every phone and on the TV, the host moving someone across and back, the TV's bar while
// the dance plays (Red ahead), who won on the TV and the phones and the tally, the tally kept in the
// lobby, turning it off, and no page errors. About a minute.
const { chromium, devices } = require("playwright");
const BASE = process.env.BASE || "http://127.0.0.1:8787";
const OUT = process.argv[2] || ".";
const W = Number(process.env.W || 1920);
const H = Number(process.env.H || 1080);

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const errs = [];
  const speaker = await (await browser.newContext({ viewport: { width: W, height: H }, locale: "zh-CN" })).newPage();
  speaker.on("pageerror", (e) => errs.push("speaker: " + e));
  await speaker.goto(`${BASE}/party/screen?gl=any`);
  // (the room opens by itself; a tap anywhere turns its sound on)
  await speaker.mouse.click(300, 200);
  await speaker.waitForFunction(() => /^#[A-Z0-9]{4}$/.test(location.hash));
  const code = (await speaker.evaluate(() => location.hash)).slice(1);
  const phones = [];
  for (const [i, name] of ["Ann", "Bob", "小美", "Dan", "老王"].entries()) {
    const p = await (await browser.newContext({ ...devices["iPhone 13"], locale: i === 1 ? "en-US" : "zh-CN" })).newPage();
    p.on("pageerror", (e) => errs.push(name + ": " + e));
    await p.goto(`${BASE}/party/join?code=${code}`);
    await p.fill("#name", name);
    await p.locator("form button[type=submit]").click();
    await p.locator(".room-line").waitFor();
    phones.push(p);
  }
  const [ann, bob] = phones;
  const out = {};

  // the host: a song's sheet, and the team battle on from it
  await ann.locator(".pick").first().click();
  await ann.locator(".sheet").waitFor();
  await ann.waitForTimeout(350);
  await ann.getByRole("dialog").getByRole("switch", { name: "分两队比赛" }).click();
  await ann.locator(".sheet-teams-sizes").waitFor();
  await ann.waitForTimeout(300);
  out.sheet = (await ann.locator(".sheet-teams").innerText()).replace(/\n+/g, " | ");
  await ann.screenshot({ path: `${OUT}/teams-sheet.png` });
  await ann.getByRole("button", { name: "换一首" }).click();
  await ann.locator(".teams").scrollIntoViewIfNeeded();
  await ann.waitForTimeout(400);
  await ann.screenshot({ path: `${OUT}/teams-phone-lobby.png` });
  out.chips = [];
  for (const p of phones) out.chips.push(await p.locator(".team-chip").innerText());
  out.bobTeams = (await bob.locator(".teams").innerText()).replace(/\n+/g, " | ");
  // the host moves Bob across, and back
  const swap = async () => {
    await ann.getByRole("button", { name: /^Bob：/ }).click();
    await ann.locator(".btn.swap").waitFor();
    out.swapButton = await ann.locator(".btn.swap").evaluate((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    await ann.locator(".btn.swap").click();
    await ann.waitForFunction(() => !document.querySelector(".sheet"));
  };
  await swap();
  await bob.waitForFunction((was) => document.querySelector(".team-chip")?.textContent !== was, out.chips[1]);
  out.bobMoved = await bob.locator(".team-chip").innerText();
  await swap();
  await bob.waitForFunction((was) => document.querySelector(".team-chip")?.textContent === was, out.chips[1]);
  await ann.waitForTimeout(300);
  await speaker.waitForTimeout(500);
  out.tvLine = await speaker.locator(".teams-line").innerText();
  out.tvTags = await speaker.locator(".team-tag").allInnerTexts();
  await speaker.screenshot({ path: `${OUT}/teams-tv-lobby.png` });

  // a short dance: Red on every beat, Blue on every other one, 60 ms late
  await speaker.waitForTimeout(3000);
  const origin = await speaker.evaluate(() => performance.timeOrigin - window.partyDebug.origin());
  const truths = [];
  for (const p of phones) truths.push((await p.evaluate(() => performance.timeOrigin)) - origin);
  await ann.evaluate(() => window.partyDebug.act({ type: "START_LEARNING", routineId: "test-short", mode: "dance" }));
  await speaker.waitForFunction(() => window.partyDebug.run().length > 0);
  const run = await speaker.evaluate(() => window.partyDebug.run());
  const off = await speaker.evaluate(() => window.partyDebug.state().audioOffsetMs);
  for (const [i, p] of phones.entries()) {
    const blue = i === 1 || i === 3;
    const ts = run.filter((b, k) => b.score && (!blue || k % 2 === 0)).map((b) => b.t + off + (blue ? 60 : 0) - truths[i]);
    await p.evaluate((ts) => { for (const t of ts) if (t > performance.now()) setTimeout(() => window.partyDebug.tap(), t - performance.now()); }, ts);
  }
  await speaker.waitForFunction(() => window.partyDebug.state()?.phase === "dancing", null, { timeout: 120000, polling: 200 });
  await speaker.waitForFunction(() => /\d/.test(document.querySelector(".team-bar-side.t1")?.textContent ?? ""), null, { timeout: 60000, polling: 300 });
  await speaker.waitForTimeout(2500);
  const num = (t) => Number((t.match(/\d+/) ?? ["-1"])[0]);
  out.bar = { red: num(await speaker.locator(".team-bar-side.t0").innerText()), blue: num(await speaker.locator(".team-bar-side.t1").innerText()), share: parseFloat(await speaker.locator(".team-bar-track > i").evaluate((i) => i.style.width)) };
  await speaker.screenshot({ path: `${OUT}/teams-tv-dance.png` });
  await speaker.waitForFunction(() => window.partyDebug.state()?.phase === "results", null, { timeout: 180000, polling: 300 });
  await speaker.waitForTimeout(2500);
  out.tvHead = await speaker.locator(".results-head .phase").innerText();
  out.tvResult = (await speaker.locator(".team-result").innerText()).replace(/\n+/g, " | ");
  out.annResult = (await ann.locator(".team-result").innerText()).replace(/\n+/g, " | ");
  out.bobResult = (await bob.locator(".team-result").innerText()).replace(/\n+/g, " | ");
  // (on a TV nobody scrolls: everything fits)
  out.tvFits = await speaker.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 2);
  out.tvHeights = await speaker.evaluate(() => ({ page: document.documentElement.scrollHeight, screen: innerHeight, parts: [...document.querySelectorAll(".results > *")].map((e) => `${e.className || e.tagName}:${Math.round(e.getBoundingClientRect().top)}+${Math.round(e.getBoundingClientRect().height)}`) }));
  await speaker.screenshot({ path: `${OUT}/teams-tv-results.png` });
  for (const p of [ann, bob]) await p.evaluate(() => scrollTo(0, 0));
  await ann.screenshot({ path: `${OUT}/teams-phone-results.png` });
  await bob.screenshot({ path: `${OUT}/teams-phone-results-en.png` });

  // back in the lobby the tally stays; turned off, the plain list again, and the switch to turn it on
  await ann.evaluate(() => window.partyDebug.act({ type: "BACK_TO_LOBBY" }));
  await ann.locator(".teams-title").waitFor();
  out.tally = await ann.locator(".teams-title").innerText();
  await ann.getByRole("button", { name: "不分队了" }).click();
  await ann.waitForFunction(() => !document.querySelector(".teams"));
  await bob.waitForFunction(() => !document.querySelector(".team-chip"));
  out.offSwitch = await ann.locator(".people").getByRole("button", { name: "分两队比赛" }).count();
  out.errors = errs;
  console.log(JSON.stringify(out, null, 1));

  const checks = {
    "the sheet turns it on: 3 against 2": /红 3 人 · 蓝 2 人/.test(out.sheet),
    "every phone shows its team, Red first (the host), in its own language": out.chips.join() === "红队,Blue,红队,蓝队,红队",
    "the host moves Bob across and back": out.bobMoved === "Red",
    "the button that moves them is a 48px target": out.swapButton[0] >= 48 && out.swapButton[1] >= 48,
    "the TV says it, each team's name before its dancers": out.tvLine.includes("红队 0 : 0 蓝队") && out.tvTags.join() === "红队,蓝队",
    "the TV's bar: Red ahead": out.bar.red > out.bar.blue && out.bar.share > 55,
    "who won, on the TV": /红队赢了！/.test(out.tvHead) && /红队 1 : 0 蓝队/.test(out.tvResult),
    "and on the phones, each from its side": /你们红队赢了这一首/.test(out.annResult) && /Your team, Blue, lost this one/.test(out.bobResult),
    "the TV's results fit the screen": out.tvFits,
    "the tally kept in the lobby": /红队 1 : 0 蓝队/.test(out.tally),
    "off: no teams anywhere, the switch back": out.offSwitch === 1,
    "no page errors": errs.length === 0,
  };
  const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([k]) => k);
  console.log(failed.length ? `FAILED: ${failed.join("; ")}` : "OK");
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
