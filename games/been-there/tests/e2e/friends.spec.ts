// Alone with the game, and friends who are somewhere else: it opens on its start page every time, with the game
// left unfinished there to carry on; 邀请好友 opens a room set up the same and sends its link; friends take the
// computers' places, before the game and once it's on.
import { devices, expect, test, type Page } from "@playwright/test";
import { closeAll, fits, newPhone, openMenu, playUntil, settled, type Phone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];
const PHONE = { ...iphone, viewport: { width: 390, height: 664 }, locale: "zh-CN" };

const start = (p: Phone) => p.page.getByRole("button", { name: "开始", exact: true });
const lobby = (p: Phone) => p.page.locator(".lobby");
/** The clock under the money, in seconds. */
const left = async (page: Page) => {
  const m = /剩 (\d+):(\d\d)/.exec(await page.locator(".wallet").innerText())!;
  return Number(m[1]) * 60 + Number(m[2]);
};

/** A phone with a share sheet of its own, or none: what it sends, or copies, goes to `window.__sent`. */
async function sends(p: Phone, how: "share" | "copy") {
  await p.ctx.addInitScript((how) => {
    const w = window as unknown as { __sent: string[] };
    w.__sent = JSON.parse(sessionStorage.getItem("sent") ?? "[]");
    const note = async (url: string) => {
      w.__sent.push(url);
      sessionStorage.setItem("sent", JSON.stringify(w.__sent));
    };
    Object.defineProperty(navigator, "share", { configurable: true, value: how === "share" ? (d: ShareData) => note(d.url!) : undefined });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: note } });
  }, how);
}
const sent = (p: Phone) => p.page.evaluate(() => (window as unknown as { __sent: string[] }).__sent);

test("一个人打开：每次都先到开局页，时长人数照上次的；没玩完的那局在最上面，点一下接着玩；菜单里能重新开局", async ({ browser }) => {
  test.setTimeout(150_000);
  const p = await newPhone(browser, "我", PHONE);
  await p.ctx.addInitScript("window.__demoTest = { dice: [1, 2] };");
  await p.page.goto("/trip/demo");
  await expect(lobby(p)).toBeVisible({ timeout: 20_000 });
  await expect(p.page.locator(".lobby-kept")).toHaveCount(0);
  await p.page.getByRole("radio", { name: "15 分钟" }).click();
  await p.page.getByRole("button", { name: "加一个真人队" }).click();
  await p.page.getByRole("button", { name: "少一个电脑队" }).click();
  await start(p).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  await expect(p.page.locator(".wallet")).toContainText(/剩 \d+:\d\d/);
  // Loaded again in the middle of it (a phone that let go of the page): straight on.
  await p.page.reload();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  // Looked away from (another app, a locked phone): its clock stands still.
  const look = (hidden: boolean) =>
    p.page.evaluate((hidden) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  const before = await left(p.page);
  await look(true);
  await p.page.waitForTimeout(6_000);
  await look(false);
  await p.page.waitForTimeout(300);
  expect(before - (await left(p.page)), "six seconds away, and none of them counted").toBeLessThan(4);
  // Opened again: the start page, as it was set, with that game to carry on.
  await p.page.goto("/trip/demo");
  await expect(lobby(p)).toBeVisible({ timeout: 20_000 });
  const kept = p.page.locator(".lobby-kept");
  await expect(kept).toContainText("上次没玩完");
  await expect(kept).toContainText(/总资产 \$[\d,]+，还剩 15 分钟/);
  await expect(p.page.getByRole("radio", { name: "15 分钟" })).toBeChecked();
  await expect(p.page.locator(".stepper b")).toHaveText(["2", "2"]);
  for (const size of [{ width: 390, height: 664 }, { width: 320, height: 568 }, { width: 667, height: 331 }]) {
    await p.page.setViewportSize(size);
    await expect(p.page.getByRole("button", { name: "开新的一局" }), `${size.width}x${size.height}`).toBeInViewport({ ratio: 1 });
    await expect(kept, `${size.width}x${size.height}`).toBeInViewport({ ratio: 1 });
    if (size.height > 400) await fits(p, `接着玩 ${size.width}x${size.height}`);
  }
  await p.page.setViewportSize({ width: 390, height: 664 });
  await kept.click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  expect(before - (await left(p.page)), "nor the time on the start page").toBeLessThan(12);
  // From the menu: to the start page, and this game waits there too, till another begins.
  await openMenu(p);
  await p.page.getByRole("button", { name: "重新开局" }).click();
  await expect(kept).toBeVisible({ timeout: 10_000 });
  await p.page.getByRole("radio", { name: "1 小时" }).click();
  await p.page.getByRole("button", { name: "开新的一局" }).click();
  await expect(p.page.locator(".wallet")).toContainText(/剩 (60|59):\d\d/, { timeout: 20_000 });
  await p.page.goto("/trip/demo");
  await expect(kept).toContainText("还剩 60 分钟", { timeout: 20_000 });
  expect(p.errors).toEqual([]);
});

test("邀请好友：点一下就开好房间、发出链接；好友点开就顶替一个电脑队；开局以后才来的，挑一个电脑队接着玩", async ({ browser }) => {
  test.setTimeout(240_000);
  const host = await newPhone(browser, "阿常", PHONE);
  await sends(host, "share");
  await host.page.goto("/trip/demo");
  await expect(lobby(host)).toBeVisible({ timeout: 20_000 });
  // (the room it opens goes at a test's pace, with no question over what the test taps)
  await host.ctx.route("**/trip/api/rooms", async (route) => {
    const body = route.request().postDataJSON();
    expect(body.setup.seats).toBe(4);
    expect(body.setup.computers).toHaveLength(3);
    body.setup.rules.trivia = false;
    await route.continue({ postData: JSON.stringify({ ...body, test: { speed: 0.3 } }) });
  });
  await host.page.getByRole("radio", { name: "15 分钟" }).click();
  await host.page.getByRole("button", { name: "邀请好友" }).click();
  await host.page.waitForURL(/\/trip\/r\/\d{4}$/, { timeout: 20_000 });
  const code = /\d{4}$/.exec(host.page.url())![0];
  const links = await sent(host);
  expect(links).toHaveLength(1);
  expect(links[0]).toMatch(new RegExp(`/trip/r/${code}\\?from=friend$`));
  // The room: set up as the start page was, this phone its host, its own team first.
  await expect(host.page.locator(".teams li:not(.add)")).toHaveCount(4, { timeout: 20_000 });
  await expect(host.page.locator(".teams li").first()).toHaveClass(/mine/);
  await expect(host.page.locator(".teams li.bot")).toHaveCount(3);
  await expect(host.page.getByRole("radio", { name: "15 分钟" })).toBeChecked();
  await expect(host.page.locator(".lobby-note")).toHaveText("好友进来，就顶替一个电脑队");
  await expect(start(host)).toBeInViewport({ ratio: 1 });
  await fits(host, "房间");
  await host.page.getByRole("button", { name: "把链接发给好友" }).click();
  await expect.poll(() => sent(host).then((x) => x.length)).toBe(2);

  // A friend opens the link: in, with a team of their own, a computer one gone.
  const ann = await newPhone(browser, "安安", PHONE);
  await ann.page.goto(new URL(links[0]).pathname + "?from=friend");
  await expect(ann.page.locator(".teams li.mine")).toBeVisible({ timeout: 20_000 });
  await expect(ann.page.locator(".lobby-wait")).toContainText("等房主开始");
  await expect(start(ann)).toHaveCount(0);
  for (const p of [host, ann]) {
    await expect(p.page.locator(".teams li:not(.add)")).toHaveCount(4);
    await expect(p.page.locator(".teams li.bot")).toHaveCount(2);
  }

  // The game is on when another comes: the computer teams, to play on for one. (Watching first, too.)
  await start(host).click();
  await expect(host.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  const lee = await newPhone(browser, "小李", PHONE);
  await lee.page.goto(new URL(links[0]).pathname);
  const sheet = lee.page.getByRole("dialog", { name: "已经开局了，挑一队接着玩" });
  await expect(sheet).toBeVisible({ timeout: 20_000 });
  await expect(sheet.locator("li")).toHaveCount(2);
  await fits(lee, "接着玩哪一队");
  await sheet.getByRole("button", { name: "先看看" }).click();
  await expect(sheet).toHaveCount(0);
  await lee.page.getByRole("button", { name: "我也要玩" }).click();
  await expect(sheet).toBeVisible();
  await settled(lee.page);
  await sheet.locator("input").fill("小李");
  await sheet.locator("li button").first().click();
  await expect(sheet).toHaveCount(0);
  await expect(lee.page.locator(".wallet")).toBeVisible();
  // Everyone's told, and it's theirs: on their turn the throw is this phone's.
  await openMenu(host);
  await expect(host.page.getByRole("button", { name: "邀请好友" })).toBeVisible();
  await host.page.keyboard.press("Escape");
  await host.page.getByRole("button", { name: "记录" }).click();
  await expect(host.page.getByRole("dialog", { name: "记录" })).toContainText(/小李来了，接着.+玩/);
  await host.page.keyboard.press("Escape");
  let threw = false;
  await playUntil(
    [host, ann, lee],
    async () => {
      threw ||= (await lee.page.locator('.decide[data-kind="roll"]:not(.waiting)').count()) > 0;
      return threw && (await lee.page.locator(".wallet").count()) > 0;
    },
    120_000,
  );
  for (const p of [host, ann, lee]) expect(p.errors).toEqual([]);
});

test("正玩着一局也能邀请好友：开一间新房，这局留着；没有分享菜单的浏览器就复制链接；房间散了，点一下自己开一局", async ({ browser }) => {
  test.setTimeout(120_000);
  const p = await newPhone(browser, "我", PHONE);
  await sends(p, "copy");
  await p.page.goto("/trip/demo");
  await expect(lobby(p)).toBeVisible({ timeout: 20_000 });
  // (two on this phone: the second is a friend's seat in the room)
  await p.page.getByRole("button", { name: "加一个真人队" }).click();
  await p.page.getByRole("button", { name: "少一个电脑队" }).click();
  await start(p).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
  await openMenu(p);
  await p.page.getByRole("button", { name: "邀请好友" }).click();
  const say = p.page.getByRole("dialog", { name: "邀请好友" });
  await expect(say).toContainText("这局给你留着");
  await fits(p, "正玩着，邀请好友");
  await say.getByRole("button", { name: "开房间，发链接" }).click();
  await p.page.waitForURL(/\/trip\/r\/\d{4}$/, { timeout: 20_000 });
  await expect(p.page.locator(".teams li.bot")).toHaveCount(2, { timeout: 20_000 });
  await expect(p.page.locator(".teams li.add b")).toHaveText(["等好友", "加电脑"]);
  await p.page.getByRole("button", { name: "复制链接给好友" }).click();
  await expect(p.page.locator(".toasts")).toContainText("链接复制好了");
  expect((await sent(p))[0]).toBe(`${p.page.url()}?from=friend`);
  // Back on the game's own page (closed by mistake, say): the game left there, and the way back to the room.
  const code = /\d{4}$/.exec(p.page.url())![0];
  await p.page.goto("/trip/demo");
  await expect(p.page.locator(".lobby-kept")).toHaveText([`房间 ${code} 还开着好友点开链接，就到这里回去`, /上次没玩完.*接着玩/], { timeout: 20_000 });
  for (const size of [{ width: 390, height: 664 }, { width: 667, height: 331 }]) {
    await p.page.setViewportSize(size);
    await expect(p.page.getByRole("button", { name: "开新的一局" }), `${size.width}x${size.height}`).toBeInViewport({ ratio: 1 });
    for (const i of [0, 1]) await expect(p.page.locator(".lobby-kept").nth(i), `${i}, ${size.width}x${size.height}`).toBeInViewport({ ratio: 1 });
  }
  await p.page.setViewportSize({ width: 390, height: 664 });
  await p.page.locator(".lobby-kept.room").click();
  await p.page.waitForURL(new RegExp(`/trip/r/${code}$`), { timeout: 20_000 });
  await expect(start(p), "still its host").toBeVisible({ timeout: 20_000 });
  // An old link: nothing there any more, but a game a tap away.
  await p.page.goto("/trip/r/9999");
  await expect(p.page.locator(".center-msg")).toContainText("这个房间不在了", { timeout: 20_000 });
  await p.page.getByRole("button", { name: "自己开一局" }).click();
  await expect(lobby(p)).toBeVisible({ timeout: 20_000 });
  expect(p.errors).toEqual([]);
});
