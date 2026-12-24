// The table's photograph for the lobby, the curtain, a sent link and the site's card
// (media/3d/table-tall.webp and table-wide.webp, by share.cjs): all six travelers in a row at the table's
// near edge, some cities bought, their landmarks up on the islands behind them; seen by the camera of a
// game's own opening shot, nothing of the page over it. A room made up here is fed to a phone's page, so it
// needs only the built game served on this computer (npm run dev). It works on a machine with no graphics
// card too, slowly: it steps the page's clock and draws only the last frame sharp.
//   npx tsx scripts/photo.cjs tall|wide out.png [ms into the opening shot]
// BARE=1: the table with nothing on it but its own things, as it lies between moves, out of focus: what's
// behind the board where there's no 3D (media/flat/room-tall.webp and room-wide.webp).
//   BARE=1 npx tsx scripts/photo.cjs tall|wide src/client/media/flat/room-tall.webp
const fs = require("node:fs");
const { chromium } = require("@playwright/test");
const [, , shape = "tall", out = "table.png", at = "2500"] = process.argv;
const BARE = process.env.BARE === "1";
// (shot on a bigger screen and cropped, so the travelers stand clear of the lobby's card: in the tall one's
// upper third, in the wide one's left half)
const VIEW = JSON.parse(process.env.VIEW || "null") || (BARE ? { tall: { width: 390, height: 844 }, wide: { width: 1280, height: 720 } } : { tall: { width: 600, height: 1200 }, wide: { width: 1480, height: 720 } })[shape];
const CROP = JSON.parse(process.env.CROP || "null") || (BARE ? { x: 0, y: 0, ...VIEW } : null) || { tall: { x: 50, y: 440, width: 430, height: 752 }, wide: { x: 409, y: 50, width: 1040, height: 585 } }[shape];
const SHARP = Number(process.env.SHARP) || (BARE ? 1 : shape === "tall" ? 2 : 1.54);
// Where the six stand (the first is this phone's own, at the left), and who has bought what.
const STAND = [0, 38, 36, 34, 32, 30];
const OWNS = [[1, 3, 21, 23], [39, 37, 6, 8], [11, 13, 14], [31, 32, 34], [26, 27, 29], [16, 18, 19, 9]];
(async () => {
  const { Room } = await import("../src/room/room.ts");
  let now = 1_800_000_000_000;
  const [me, key] = ["player-0-aaaaaaaaaaaa", "key-0-aaaaaaaaaaaaaaaaaaaaaaaa"];
  const room = Room.create("6514", { now: () => now, random: Math.random }, { speed: 1, inOrder: true, trivia: false });
  room.join(me, key, { name: "我", lang: "zh" });
  if (!room.st.teams.length) room.handle(me, { t: "team", op: "create" });
  while (room.st.teams.length < 6) room.handle(me, { t: "bot", op: "add", style: "balanced" });

  const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: SHARP, isMobile: true, hasTouch: true, locale: "zh-CN" });
  await ctx.addInitScript((bare) => {
    localStorage.setItem("bt.muted", "1");
    localStorage.setItem("bt.w3d", "1");
    localStorage.setItem("bt.w3d.keep", "1");
    window.__w3dOpening = !bare;
    window.__w3dDebug = bare;
    window.__w3dDay = 0.1;
    window.__w3dSharp = 0.4;
  }, BARE);
  const page = await ctx.newPage();
  await page.clock.install({ time: now });
  let socket = null;
  const send = () => {
    room.flush();
    socket?.send(JSON.stringify({ t: "view", view: room.view(me) }));
  };
  await page.routeWebSocket(/\/ws/, (ws) => {
    socket = ws;
    ws.onMessage(() => {});
    send();
  });
  await page.goto(`${process.env.BASE || "http://127.0.0.1:8787"}/trip/r/6514`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3000);
  now = (await page.evaluate(() => Date.now())) + 1000;
  await page.clock.pauseAt(now);
  const go = async (ms) => {
    now += ms;
    await page.clock.runFor(ms);
  };

  room.handle(me, { t: "start" });
  room.flush();
  const game = room.st.game;
  game.botAt = now + 1e9;
  game.s.ps.forEach((p, i) => (p.pos = STAND[i]));
  OWNS.forEach((spaces, p) => spaces.forEach((n) => (game.s.deeds[n].owner = p)));
  // (the islands are up already: they don't rise as the camera comes in)
  await page.evaluate((t) => sessionStorage.setItem("bt.isles", String(t)), game.startedAt);
  send();
  const up = page.locator(".boardwrap.w3d.isles3d");
  for (let i = 0; i < 1500 && !(await up.count()); i++) {
    await go(40);
    await page.waitForTimeout(40);
  }
  await page.addStyleTag({ content: ".game > :not(.stage), .game::before, .game::after, .ride, .curtain, .map-size, .react-pick, .map-hint, .reactions, .toasts { visibility: hidden !important; opacity: 0 !important; }" });
  for (let t = 0; t < Number(at); t += 40) await go(40);
  await page.evaluate((s) => (window.__w3dSharp = s), SHARP);
  if (BARE)
    await page.evaluate(() => {
      const { scene, room } = window.__w3dScene;
      scene.traverse((o) => o.isLight || o.layers.set(1));
      room.traverse((o) => o.layers.set(0));
    });
  await go(16);
  await page.waitForTimeout(1500);
  const shot = await page.screenshot({ path: BARE ? undefined : out, clip: CROP });
  if (BARE) {
    const url = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement("canvas");
      const k = 320 / Math.max(img.width, img.height);
      [c.width, c.height] = [Math.round(img.width * k), Math.round(img.height * k)];
      const g = c.getContext("2d");
      g.filter = "blur(3px)";
      // (a little over the edge, where the blur would let nothing in)
      g.drawImage(img, -6, -6, c.width + 12, c.height + 12);
      return c.toDataURL("image/webp", 0.8);
    }, `data:image/png;base64,${shot.toString("base64")}`);
    fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
    if (process.env.RAW) fs.writeFileSync(process.env.RAW, shot);
    console.log(out, (fs.statSync(out).size / 1024).toFixed(1), "KB");
  }
  await browser.close();
})().catch((e) => {
  console.error("failed:", e.message.split("\n")[0]);
  process.exit(1);
});
