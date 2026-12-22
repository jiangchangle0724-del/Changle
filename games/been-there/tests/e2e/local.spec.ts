// Being there (issue #44), on real screens, in one game (the browser tests' time on GitHub is limited).
// A team's first landing in a city plays the city's recording and no song; landing there
// again plays one of the city's songs (Apple's 30-second preview, looked up and streamed at play time:
// here Apple's two addresses answer from the test) on one device only: the big screen while there is one,
// the landing team's phone once it's gone. Every screen shows "Now playing", where it plays, and the link
// to Apple Music; it stops when the team's turn ends. Nothing is fetched or played while the sound is off
// on the device that would play it. The arrival card shows the city's local time, the weather, how to
// say hello and what it means, and the local money; the buy prompt shows the price in it.
//
// The dice: we throw 1+2 to Cape Town (a first visit), the computer 1+3 to the departure tax, we 4+6 to
// Mumbai, it 2+4 to Immigration, we 4+6 to Beijing and take its Central Axis straight across the board,
// back to Cape Town: a second visit. The room keeps the teams in the order they were made (a test
// setting), so ours throws first. The test waits for what the phone has drawn, not for time: each of our
// turns ends only once the phone shows where the team landed (a busy phone, WebKit on GitHub, can be
// seconds behind the room, and a turn ended before it shows the landing takes the song away unseen).
import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext } from "@playwright/test";
import { COORDS } from "../../src/client/art/coords";
import { closeAll, createRoom, explain, joinWithTeam, newPhone, playUntil, quizOff, track, watch, type Phone } from "./phones";

test.afterEach(closeAll);

const DICE = [1, 2, 1, 3, 4, 6, 2, 4, 4, 6];
const RAIN = { at: Date.now(), cities: Object.fromEntries(Object.keys(COORDS).map((id) => [id, { t: 12, code: 63, day: true }])) };
/** Cape Town's songs, as the game has them. */
const CAPE = (JSON.parse(readFileSync("src/client/songs.json", "utf8")) as { cities: Record<string, { id: number; title: string; preview: string; show?: { zh?: string } }[]> }).cities.capetown;

/** What Apple's preview server answers here: two seconds of a tone, as a WAV file (every browser decodes WAV). */
function wav(seconds = 2, rate = 8000): Buffer {
  const n = seconds * rate;
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 3000), 44 + i * 2);
  return b;
}
const PREVIEW = wav();

/** Apple's lookup and preview server, and the weather, answered from here. Returns Apple's addresses asked, in order. */
async function apple(ctx: BrowserContext): Promise<string[]> {
  const asked: string[] = [];
  const cors = { "access-control-allow-origin": "*" };
  await ctx.route(/^https:\/\/itunes\.apple\.com\/lookup/, (route) => {
    const url = route.request().url();
    asked.push(url);
    const id = Number(new URL(url).searchParams.get("id"));
    return route.fulfill({ headers: cors, contentType: "text/javascript; charset=utf-8", body: JSON.stringify({ resultCount: 1, results: [{ trackId: id, previewUrl: `https://audio-ssl.itunes.apple.com/test/${id}.m4a` }] }) });
  });
  await ctx.route(/^https:\/\/audio-ssl\.itunes\.apple\.com\//, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ headers: cors, contentType: "audio/wav", body: PREVIEW });
  });
  await ctx.route("**/api/weather", (route) => route.fulfill({ json: RAIN }));
  return asked;
}

const songOf = (text: string | null) => CAPE.find((s) => text?.includes(s.show?.zh ?? s.title));

test("第二次到开普敦放当地热歌：只在一台设备上放（有大屏放大屏，大屏走了换落地那队的手机），没开声音就不放也不向 Apple 要，回合结束就停；第一次只放录音；到达卡有当地时间、天气、问候语，买地显示当地货币", async ({
  browser,
  request,
  contextOptions,
}) => {
  test.setTimeout(240_000);
  // A room with a big screen, our phone and a computer team. Ours is made first, and the room keeps
  // that order: our team throws first.
  const code = await createRoom(request, { test: { speed: 0.5, dice: DICE, inOrder: true } });
  const ctx = await browser.newContext({ ...contextOptions, viewport: { width: 1600, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  track(ctx);
  const tvAsked = await apple(ctx);
  const tv: Phone = { name: "大屏", ctx, page: await ctx.newPage(), errors: [], log: [], taps: 0 };
  watch(tv, tv.page);
  await tv.page.goto(`/trip/tv/${code}`);
  await expect(tv.page.locator(".lobby-tv")).toBeVisible({ timeout: 20_000 });
  const p = await newPhone(browser, "游", contextOptions);
  // (what each postcard said, kept as it comes: it's gone again in a few seconds)
  await p.ctx.addInitScript(() => {
    const w = window as unknown as { cards: string[] };
    w.cards = [];
    setInterval(() => {
      const card = document.querySelector(".postcard");
      const text = [...(card?.querySelectorAll("h2, p") ?? [])].map((x) => x.textContent).join(" ");
      if (text && !w.cards.includes(text)) w.cards.push(text, card!.querySelector("h2")!.firstChild!.textContent!.trim());
    }, 100);
  });
  const asked = await apple(p.ctx);
  await joinWithTeam(p, code);
  await p.page.getByRole("button", { name: "加一个电脑队" }).click();
  await quizOff(p);
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible();
  await expect(p.page.locator('.decide[data-kind="roll"]:not(.waiting) .btn.primary:not(.off)'), "our team throws first").toBeVisible({ timeout: 20_000 });
  // The big screen's sound is off (the M key: also the press that lets it play sound at all).
  await tv.page.keyboard.press("m");
  const phoneNow = p.page.locator(".game .now-playing");
  const tvNow = tv.page.locator(".screen .now-playing");
  const song = (page: Phone) => page.page.locator("html").getAttribute("data-song");
  const end = p.page.locator('.decide[data-kind="end"]:not(.waiting) .btn.primary');
  /** Play on to the end of our turn, and end it once the phone shows the city we landed in. */
  const endTurnIn = async (city: string) => {
    await playUntil([p], async () => (await end.count()) > 0, 90_000, { skip: ["end"] });
    await expect(p.page.locator(".status .feed"), "the phone has told the landing").toContainText(/./, { timeout: 30_000 });
    // (the question is built while the token is still on its way: the postcard comes with the stamp)
    await expect.poll(() => p.page.evaluate(() => (window as unknown as { cards: string[] }).cards), { message: "a postcard from each new city", timeout: 20_000 }).toContain(city);
    await expect(phoneNow, `no song on a first visit (${city})`).toHaveCount(0);
    await end.click();
    await expect(end).toHaveCount(0);
  };
  try {
    // Our first throw: Cape Town, a first visit. Its buy prompt has the price in rand too.
    const buy = p.page.locator('.decide[data-kind="buy"]:not(.waiting)');
    await playUntil([p], async () => (await buy.count()) > 0, 60_000, { skip: ["buy"] });
    await expect(buy.locator(".buy-price .local-money")).toHaveText("约 1,300 兰特");
    // The postcard it gets from a new city: hello, and how to say it; the time and the weather there now.
    await expect.poll(() => p.page.evaluate(() => (window as unknown as { cards: string[] }).cards.join("|")), { timeout: 30_000 }).toMatch(/开普敦.*Molo.*读作「莫洛」，意思是「你好（科萨语）」.*当地时间 \d\d:\d\d · 雨 12°C/s);
    // The city's sheet, a tap on the board, has the same and the money.
    await p.page.locator('.sp[data-at="3"] .wedge').dispatchEvent("click");
    const arrival = p.page.locator(".sheet-bg:not([hidden]) .city-now");
    await expect(arrival.locator(".arrival-hello")).toContainText("Molo");
    await expect(arrival.locator(".arrival-say")).toHaveText("读作「莫洛」，意思是「你好（科萨语）」");
    const there = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Johannesburg" });
    const time = (await arrival.locator(".arrival-time").textContent())?.match(/当地时间 (\d\d):(\d\d)/);
    expect(time, "the local time").toBeTruthy();
    const [h, m] = there.format(new Date()).split(":").map(Number);
    // (a minute either way: the card was written a moment before this looks at the clock, and the
    // minute may have turned between the two; a minute behind is 1439 ahead, the day going round)
    const ahead = (Number(time![1]) * 60 + Number(time![2]) - (h * 60 + m) + 1440) % 1440;
    expect(Math.min(ahead, 1440 - ahead), "Cape Town's time, give or take a minute").toBeLessThanOrEqual(1);
    await expect(arrival.locator(".arrival-wx")).toHaveText("此刻 雨 12°C");
    await expect(arrival.locator(".arrival-cur")).toHaveText("南非兰特$1 约 17 兰特");
    await p.page.keyboard.press("Escape");
    // A first visit: the city's recording (with the postcard), no song anywhere, nothing asked of Apple.
    await expect(phoneNow).toHaveCount(0);
    await expect(tvNow).toHaveCount(0);
    expect([...asked, ...tvAsked]).toEqual([]);
    await buy.locator(".btn.primary").click();
    // Day Zero's vote, and the turn's end; the computer's 1+3; our 4+6 to Mumbai, bought.
    await endTurnIn("开普敦");
    await endTurnIn("孟买");

    // The computer's 2+4; our 4+6 to Beijing, and straight across the board on its Central Axis: Cape
    // Town again, a second visit. (This turn stays open: the song is on until it ends.) The big screen
    // would play it, but its sound is off: nothing plays, nothing is asked of Apple. The phone says where
    // it's playing.
    await playUntil([p], async () => (await phoneNow.count()) > 0, 90_000, { skip: ["end"] });
    await expect(tvNow).toHaveAttribute("data-state", "muted", { timeout: 10_000 });
    await expect(tvNow.locator(".np-where")).toHaveText("这台设备的声音关着");
    await expect(phoneNow).toHaveAttribute("data-state", "elsewhere");
    await expect(phoneNow.locator(".np-where")).toHaveText("大屏正在播放");
    const chosen = songOf(await phoneNow.locator(".np-song b").textContent());
    expect(chosen, "one of Cape Town's own songs").toBeTruthy();
    await expect(phoneNow.locator(".np-link")).toHaveText("在 Apple Music 听完整版");
    await expect(phoneNow.locator(".np-link")).toHaveAttribute("href", /^https:\/\/music\.apple\.com\/za\//);
    await p.page.waitForTimeout(1_000);
    expect(tvAsked, "nothing asked of Apple while the big screen's sound is off").toEqual([]);
    expect(asked, "the phone doesn't play it: it never asks").toEqual([]);
    expect(await song(tv)).not.toBe("playing");

    // Sound on, on the big screen: it plays there, and only there. Looked up at play time, in its
    // storefront, then streamed from Apple.
    await tvNow.locator(".np-on").click();
    await expect(tvNow).toHaveAttribute("data-state", "playing", { timeout: 15_000 });
    expect(await song(tv)).toBe("playing");
    expect(tvAsked).toHaveLength(2);
    expect(tvAsked[0]).toBe(`https://itunes.apple.com/lookup?id=${chosen!.id}&country=za&entity=song`);
    // (the preview the lookup gave; or, on a screen too busy to read the answer within 4 s, the one found
    // when the list was made)
    expect([`https://audio-ssl.itunes.apple.com/test/${chosen!.id}.m4a`, chosen!.preview]).toContain(tvAsked[1]);
    expect(asked).toEqual([]);
    expect(await song(p)).toBeNull();

    // The big screen goes away: the team's phone plays it now.
    await tv.ctx.close();
    await expect(phoneNow).toHaveAttribute("data-state", "playing", { timeout: 20_000 });
    await expect(phoneNow.locator(".np-where")).toHaveText("正在播放");
    expect(await song(p)).toBe("playing");
    expect(asked.length).toBe(2);

    // It plays through the rest of the turn (Day Zero's vote again) and stops when the turn ends.
    await playUntil([p], async () => (await end.count()) > 0, 60_000, { skip: ["end"] });
    expect(await song(p)).toBe("playing");
    await end.click();
    await expect(p.page.locator("html")).toHaveAttribute("data-song", "off", { timeout: 6_000 });
    await expect(phoneNow).toHaveCount(0);
    expect(asked.length, "nothing more asked of Apple").toBe(2);
    expect([...tv.errors, ...p.errors]).toEqual([]);
  } catch (e) {
    await explain(p, "local hit");
    if (!tv.page.isClosed()) await explain(tv, "big screen");
    throw e;
  }
});
