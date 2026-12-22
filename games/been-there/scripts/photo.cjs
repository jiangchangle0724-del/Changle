// The table's photograph for the lobby, the curtain and the site's card (media/3d/table-tall.webp and
// table-wide.webp): six travelers at Departure, the dice just thrown, seen by a move's own camera, nothing
// of the page over it. Against a game running on this computer (npm run dev), on a machine with no
// graphics card too (slowly: it steps the page's clock and draws only the last frame sharp).
//   node scripts/photo.cjs tall|wide out.png [frame]
const { chromium } = require("@playwright/test");
const [, , shape = "tall", out = "table.png", at = "52"] = process.argv;
// (shot on a bigger screen and cropped, so the travelers stand clear of the lobby's card: in the tall one's
// upper third, in the wide one's left half)
const VIEW = { tall: { width: 430, height: 1300 }, wide: { width: 2040, height: 760 } }[shape];
const CROP = { tall: { x: 0, y: 548, width: 430, height: 752 }, wide: { x: 760, y: 30, width: 1280, height: 720 } }[shape];
const SHARP = shape === "tall" ? 2.4 : 1.4;
(async () => {
  const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: SHARP, isMobile: true, hasTouch: true, locale: "zh-CN" });
  const page = await ctx.newPage();
  await page.clock.install();
  await ctx.addInitScript(() => {
    localStorage.setItem("bt.muted", "1");
    localStorage.setItem("bt.w3d", "1");
    localStorage.setItem("bt.w3d.keep", "1");
    window.__demoTest = { dice: [5, 6] };
    window.__w3dDay = 0.1;
    window.__w3dSharp = 0.6;
  });
  await page.goto(`${process.env.BASE || "http://127.0.0.1:8787"}/trip/demo`, { waitUntil: "domcontentloaded" });
  const add = page.getByRole("button", { name: "加一个电脑队" });
  for (let i = 0; i < 2; i++) {
    await add.click();
    await page.waitForTimeout(200);
  }
  await page.getByRole("button", { name: "开始", exact: true }).click();
  await page.locator(".boardwrap.w3d").waitFor({ timeout: 240000 });
  await page.addStyleTag({ content: ".game > :not(.stage), .game::before, .game::after, .ride, .curtain, .map-size, .react-pick, .map-hint, .reactions, .toasts { visibility: hidden !important; opacity: 0 !important; }" });
  await page.waitForTimeout(6000);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.evaluate(() => document.querySelector(".playwin .btn.primary").click());
  for (let i = 0; i < Number(at); i++) await page.clock.fastForward(16);
  await page.evaluate((s) => (window.__w3dSharp = s), SHARP);
  await page.clock.fastForward(16);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out, clip: CROP });
  await browser.close();
})().catch((e) => {
  console.error("failed:", e.message.split("\n")[0]);
  process.exit(1);
});
