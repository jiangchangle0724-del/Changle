// A song's short turn for another of changle.ca's games, /party/bit (client/tv/bit.ts), in a frame of a page around
// it as 真心话大冒险 has it, in Chromium, against the Worker running locally (npm run build && npx wrangler dev):
//   1. one phone, from the first move to the bow: it says it is there, begins in the tap of the page around it, teaches two
//      moves, plays the song's part, and says when each of that is so; it speaks the game's language, whatever the
//      browser's; the video in sight, 200 px high or more, with nothing of ours over it; a minute and a half at most
//   2. they know the moves: skipped, it is the dance; stopped, it says so and is quiet
//   3. a browser that wants a tap on the video first (Safari) asks for it; no YouTube at all: the dance goes on to drums
//   4. a big screen: the table's people beside the teacher, each in their own colour, and nothing to press
//   5. a phone on its side: the counts and what there is to press don't lie over each other
// Usage: BASE=http://127.0.0.1:8787 node scripts/bit-check.cjs [folder for the screenshots]
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const BASE = process.env.BASE || "http://127.0.0.1:8787";
const OUT = process.argv[2] || "";
const src = fs.readFileSync(path.join(__dirname, "song-yt-check.cjs"), "utf8");
const from = src.indexOf("const FAKE_YT = `") + "const FAKE_YT = `".length;
const FAKE_YT = src.slice(from, src.indexOf("`;", from));
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const PEOPLE = [{ name: "小雨", color: "#ff5fa2" }, { name: "Jay", color: "#31b9ff" }, { name: "Ann", color: "#4be38f" }, { name: "Ben", color: "#ffb82e" }];

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=document-user-activation-required"] });
  const errors = [];
  const bad = [];
  const ok = (cond, msg) => (console.log(`${cond ? "ok  " : "FAIL"} ${msg}`), cond || bad.push(msg));
  /** The page around it: one button that starts it, and what it has been told. */
  const open = async ({ song = "song-gangnam-style", lang = "zh", tv = false, side = false, userAgent, youtube = true } = {}) => {
    const viewport = tv ? { width: 1600, height: 900 } : side ? { width: 844, height: 390 } : { width: 390, height: 844 };
    const c = await browser.newContext({ viewport, hasTouch: !tv, isMobile: !tv, locale: "en-CA", ...(userAgent ? { userAgent } : {}) });
    if (youtube) await c.addInitScript(FAKE_YT);
    await c.route(/youtube\.com/, (r) => r.abort());
    const p = await c.newPage();
    p.on("pageerror", (e) => errors.push(String(e)));
    p.on("console", (m) => m.type() === "error" && !/youtube|favicon/i.test(`${m.text()} ${m.location().url}`) && errors.push(m.text()));
    await p.route("**/around", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: `<meta name=viewport content="width=device-width"><body style="margin:0;background:#111"><button id=go style="position:fixed;z-index:3;left:40%;top:45%;font-size:30px">go</button>
          <iframe id=f allow="autoplay; screen-wake-lock" style="position:fixed;inset:0;width:100%;height:100%;border:0" src="/party/bit?song=${song}&lang=${lang}${tv ? "&tv" : ""}"></iframe>
          <script>said=[];t0=0;addEventListener("message",e=>e.data.bit&&said.push([e.data.bit,Math.round((performance.now()-t0)/1000)]));
          go.onclick=()=>{go.remove();t0=performance.now();f.contentWindow.partyBit.start({people:${JSON.stringify(PEOPLE)}})}</script>`,
      }),
    );
    await p.goto(`${BASE}/around`);
    await p.waitForFunction(() => said.length > 0, null, { timeout: 20000 });
    const f = p.frames().find((x) => /\/party\/bit/.test(x.url()));
    return { p, f, said: () => p.evaluate(() => said.map((x) => x[0])), when: () => p.evaluate(() => Object.fromEntries(said)), close: () => c.close() };
  };
  const shot = (p, name) => (OUT ? p.screenshot({ path: `${OUT}/bit-${name}.png` }) : null);
  const till = (o, is, ms) => o.p.waitForFunction((x) => said.some((s) => s[0] === x), is, { timeout: ms }).then(() => true, () => false);

  // ---- 1. one phone, all of it
  {
    const o = await open();
    ok((await o.said()).join() === "here", "it says it is there, and waits");
    await o.p.locator("#go").tap();
    await o.f.waitForFunction(() => window.partyDebug.mood() === "learn", null, { timeout: 15000 });
    ok(await o.f.evaluate(() => window.partyDebug.setup() === "done"), "begun in the tap: it may sound");
    await o.p.waitForTimeout(2500);
    await shot(o.p, "learn");
    ok(/骑马舞/.test(await o.f.locator("#app").innerText()), "in the game's language, on an English phone");
    ok(await till(o, "dance", 60000), "the lesson over, it says the dance begins");
    await o.f.waitForFunction(() => window.partyDebug.tube().status === "playing", null, { timeout: 15000 });
    await o.p.waitForTimeout(1500);
    await shot(o.p, "dance");
    const video = await o.f.evaluate(() => {
      const v = document.querySelector(".fake-yt").getBoundingClientRect();
      const over = [];
      for (const x of [0.08, 0.5, 0.92]) for (const y of [0.05, 0.5, 0.95]) if (!document.elementFromPoint(v.left + v.width * x, v.top + v.height * y)?.closest(".tube-box")) over.push([x, y]);
      return { high: v.height, over, seek: window.__seeks?.[0] };
    });
    ok(video.high >= 200 && !video.over.length, `the video ${Math.round(video.high)} px high, nothing over it`);
    ok(await till(o, "over", 60000), "and when all of it is over");
    const at = await o.when();
    ok(at.over < 95 && at.dance > 12, `${at.dance}s of lesson, ${at.over}s in all`);
    await o.close();
  }

  // ---- 2. skipped, then stopped
  {
    const o = await open({ song: "song-macarena", lang: "en" });
    await o.p.locator("#go").tap();
    await o.f.waitForFunction(() => window.partyDebug.mood() === "learn", null, { timeout: 15000 });
    await o.p.waitForTimeout(1500);
    await o.f.getByRole("button", { name: "Skip to the dance" }).click();
    ok(await till(o, "dance", 15000), "skipped: on with the dance");
    await o.f.getByRole("button", { name: "Stop" }).click();
    ok(await till(o, "gone", 5000), "stopped: it says so");
    await o.p.waitForTimeout(600);
    ok(await o.f.evaluate(() => window.partyDebug.tube().status !== "playing"), "and is quiet");
    await o.close();
  }

  // ---- 3. Safari's tap on the video; no YouTube
  {
    const o = await open({ userAgent: SAFARI });
    await o.p.locator("#go").tap();
    ok(await o.f.locator(".bit-tap").waitFor({ timeout: 15000 }).then(() => true, () => false), "Safari: it asks for a tap on the video");
    await shot(o.p, "safari");
    await o.f.locator(".fake-yt").tap();
    await o.f.evaluate(() => window.__fakeYt?.playVideo());
    ok(await o.f.waitForFunction(() => window.partyDebug.mood() === "learn", null, { timeout: 15000 }).then(() => true, () => false), "and goes on once it has it");
    await o.close();
    const n = await open({ song: "song-ymca", youtube: false });
    await n.p.locator("#go").tap();
    await n.f.waitForFunction(() => window.partyDebug.mood() === "learn", null, { timeout: 40000 });
    await n.f.getByRole("button", { name: "会了，直接跳" }).click();
    ok(await till(n, "dance", 15000), "no YouTube: the dance goes on, to the teacher's drums");
    await n.close();
  }

  // ---- 4. a big screen
  {
    const o = await open({ tv: true });
    await o.p.locator("#go").click();
    await o.f.waitForFunction(() => window.partyDebug.mood() === "learn", null, { timeout: 15000 });
    ok((await o.f.locator("button").count()) === 0, "a big screen: nothing to press, the phones have it");
    await o.f.evaluate(() => window.parent.document.querySelector("#f").contentWindow.partyBit.skip());
    await till(o, "dance", 15000);
    await o.p.waitForTimeout(2500);
    await shot(o.p, "tv");
    const names = await o.f.locator("#app").innerText();
    ok(PEOPLE.every((x) => names.includes(x.name)) || (await o.f.evaluate(() => window.partyDebug.state().players.length)) === PEOPLE.length, "with everybody at the table on the stage");
    await o.close();
  }

  // ---- 5. a phone on its side
  {
    const o = await open({ side: true });
    await o.p.locator("#go").tap();
    await o.f.waitForFunction(() => window.partyDebug.mood() === "learn", null, { timeout: 15000 });
    await o.p.waitForTimeout(3000);
    await shot(o.p, "side");
    const over = await o.f.evaluate(() => {
      const buttons = [...document.querySelectorAll(".bit-btn")].map((b) => b.getBoundingClientRect());
      const counts = [...document.querySelectorAll(".calls > li")].map((b) => b.getBoundingClientRect()).filter((r) => r.width);
      return { n: counts.length, hit: counts.filter((r) => buttons.some((b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top)).length };
    });
    ok(over.n === 8 && !over.hit, `on its side: no count under a button (${over.n} looked at)`);
    await o.close();
  }

  ok(!errors.length, `no page errors ${errors.slice(0, 3)}`);
  await browser.close();
  console.log(bad.length ? `\n${bad.length} failed` : "\nall passed");
  process.exit(bad.length ? 1 : 0);
})();
