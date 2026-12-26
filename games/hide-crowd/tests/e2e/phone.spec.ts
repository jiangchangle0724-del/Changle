// One phone: practice against the computer (its free half: what to play, and the four places), the screens a
// phone shows (the lobby either way up; a round sideways: turned.spec.ts has the upright phones), a first
// round's tips, and an iPhone's ways to full screen (hide Safari's toolbar, or the Home Screen).
import { expect, type Page } from "@playwright/test";
import type { RoomView } from "../../src/room/protocol";
import { bigTargets, newRoom, noErrors, noSideScroll, phone, shot, test, until } from "./helpers";

/** A sheet listens for Escape once it has taken the focus (it, or something in it): a key pressed before that is lost. */
const sheetReady = (page: Page) => expect.poll(() => page.evaluate(() => !!document.activeElement?.closest(".sheet"))).toBe(true);

test("practice: pick what to play and a place, then one phone against three computer rivals hidden in the crowd", async ({ browser }) => {
  const me = await phone(browser, "Steve");
  await me.goto("/hide/practice?flat=1");
  // (it opens on the levels: levels.spec.ts) the other half is what there is to play and the four places, and waits
  await me.getByRole("tab", { name: "自由玩" }).click();
  await expect(me.getByRole("heading", { name: "一个人玩" })).toBeVisible();
  await expect(me.getByRole("radio", { name: /淘汰挑战赛/ })).toBeChecked();
  await expect(me.locator(".pick-options .arena-option")).toHaveCount(4);
  // (all four in sight at once, held sideways)
  expect(await me.locator(".pick-options .arena-option").last().evaluate((card) => innerHeight - card.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0);
  await me.getByRole("radio", { name: /混战/ }).click();
  await expect(me.locator(".play-line")).toContainText("打一拳得一分");
  await until(me, (v) => v.phase === "lobby" && v.settings.play === "classic");
  await noSideScroll(me);
  await bigTargets(me);
  await shot(me, "phone-practice-pick");
  await me.getByRole("button", { name: /温哥华海堤公园/ }).click();
  await expect(me.locator(".play")).toBeVisible();
  await until(me, (v) => v.phase === "playing" && v.players.length === 4 && !!v.game?.me && v.game.arena === "plaza");
  await expect(me.locator(".hud-clock")).toHaveText(/^[23]:\d\d$/);
  await expect(me.locator(".controls .move-punch")).toBeVisible();
  await me.getByRole("button", { name: "出拳" }).dispatchEvent("pointerdown");
  await noSideScroll(me);
  // the seawall's ferry horn: the whole crowd stops, and the phone says so
  await expect(me.locator(".order")).toContainText("停下，看海", { timeout: 20_000 });
  await expect(me.locator(".order")).toContainText("渡轮鸣笛了");
  // (nobody touched the stick: standing still is keeping in step)
  await expect(me.locator(".order.is-good")).toHaveText("跟上了", { timeout: 8_000 });
  noErrors(me);
});

test("a wrong punch: dizzy where you stand, the seconds till the next one on the button, and none thrown before", async ({ browser }) => {
  const me = await phone(browser, "Steve");
  await me.goto("/hide/practice?arena=plaza&flat=1");
  await until(me, (v) => v.phase === "playing" && !!v.game?.me && v.game.readyMs <= 0, 20_000);
  const own = () => me.evaluate(() => {
    const game = (window as unknown as { __hide: RoomView }).__hide.game!;
    const body = game.avatars.find((avatar) => avatar.me)!;
    const near = game.avatars.filter((avatar) => !avatar.me && !avatar.o && avatar.p !== "stunned").sort((a, b) => Math.hypot(a.x - body.x, a.y - body.y) - Math.hypot(b.x - body.x, b.y - body.y))[0];
    return { x: near.x - body.x, y: near.y - body.y, f: body.f, p: body.p, dizzy: !!body.z, wait: game.me!.punchReadyAt - (game.endsAt - game.remainingMs) };
  });
  // up to whoever is nearest, and a punch, till it's a passer-by (most of them are)
  const held = new Set<string>();
  const push = async (keys: string[]) => {
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
      if (keys.includes(key) === held.has(key)) continue;
      if (held.delete(key)) await me.keyboard.up(key);
      else held.add(key), await me.keyboard.down(key);
    }
  };
  await expect.poll(async () => {
    const { x, y, f, dizzy, wait } = await own();
    if (dizzy) return true;
    const way = Math.atan2(y, x);
    await push([Math.cos(way) > 0.38 ? "ArrowRight" : Math.cos(way) < -0.38 ? "ArrowLeft" : "", Math.sin(way) > 0.38 ? "ArrowDown" : Math.sin(way) < -0.38 ? "ArrowUp" : ""]);
    if (Math.hypot(x, y) < 7 && Math.cos(way - f) > 0.9 && wait <= 0) await me.keyboard.press("Space");
    return false;
  }, { timeout: 45_000, intervals: [40] }).toBe(true);
  await push([]);
  await expect(me.locator(".play-notice", { hasText: "打错人了！4 秒不能出拳" })).toBeVisible();
  const punch = me.locator(".move-punch");
  await expect(punch).toHaveAttribute("aria-disabled", "true");
  await expect(punch.locator(".move-sore")).toHaveText(/^[34]$/);
  await shot(me, "phone-wrong-punch");
  // pressed all the while: nothing, till it's ready
  const seen: string[] = [];
  for (let wait = (await own()).wait; wait > 400; { wait } = await own()) {
    await punch.tap({ force: true });
    seen.push((await own()).p);
  }
  expect(seen.filter((pose) => pose === "windup" || pose === "punch")).toEqual([]);
  await expect(punch.locator(".move-sore")).toHaveCount(0, { timeout: 3_000 });
  await expect(punch).toHaveAttribute("aria-disabled", "false");
  noErrors(me);
});

test("a phone's first round: the place and a count, then one line at a time, each gone once it's done and never back", async ({ browser }) => {
  const me = await phone(browser, "Steve", "zh", { first: true });
  await me.goto("/hide/practice?arena=plaza&flat=1");
  await until(me, (v) => v.phase === "playing" && !!v.game?.me && v.game.readyMs > 0);
  await expect(me.locator(".ready-place")).toContainText("温哥华海堤公园");
  await expect(me.locator(".tip")).toHaveText("推左边的摇杆，找到自己");
  await expect(me.locator(".ready-count.is-go")).toHaveText("开始！", { timeout: 8_000 });
  await shot(me, "phone-first-round");
  // the stick comes up under the thumb; pushed part of the way, it strolls at the passers-by's pace
  const zone = (await me.locator(".stick").boundingBox())!;
  const at = { x: zone.x + zone.width * 0.6, y: zone.y + zone.height * 0.6 };
  await me.locator(".stick").dispatchEvent("pointerdown", { pointerId: 7, clientX: at.x, clientY: at.y });
  await expect(me.locator(".stick")).toHaveClass(/is-held/);
  const ring = (await me.locator(".stick__ring").boundingBox())!;
  expect(Math.abs(ring.x + ring.width / 2 - at.x)).toBeLessThan(2);
  expect(Math.abs(ring.y + ring.height / 2 - at.y)).toBeLessThan(2);
  await me.locator(".stick").dispatchEvent("pointermove", { pointerId: 7, clientX: at.x - 34, clientY: at.y });
  await expect(me.locator(".stick")).not.toHaveClass(/is-running/);
  // all the way out it runs, and says so in amber
  await me.locator(".stick").dispatchEvent("pointermove", { pointerId: 7, clientX: at.x - 54, clientY: at.y });
  await expect(me.locator(".stick")).toHaveClass(/is-running/);
  await me.locator(".stick").dispatchEvent("pointerup", { pointerId: 7, clientX: at.x - 54, clientY: at.y });
  await expect(me.locator(".stick")).not.toHaveClass(/is-held/);
  // done: the next line, and the first never comes back
  await expect(me.locator(".tip")).toHaveText("走走停停才像路人，推到底会跑");
  await me.reload();
  await until(me, (v) => v.phase === "playing" && !!v.game?.me);
  await me.waitForTimeout(1_200);
  await expect(me.locator(".tip", { hasText: "推左边的摇杆" })).toHaveCount(0);
  noErrors(me);
});

test("the lobby works either way up: a guest scans the code with the phone upright, and is in at once", async ({ browser, request }) => {
  const code = await newRoom(request);
  const steve = await phone(browser, "Steve", "zh", { size: { width: 390, height: 844 } });
  const mia = await phone(browser, "Mia", "en", { size: { width: 360, height: 640 } });
  await steve.goto(`/hide/r/${code}?flat=1`);
  await expect(steve.locator(".lobby")).toBeVisible();
  // (a new room is set to 淘汰挑战赛, which computers fill up: one person can start it)
  await expect(steve.getByRole("button", { name: "开始", exact: true })).toBeVisible();
  // 混战 is one short: the button calls them, with a code to scan and the link
  await steve.getByRole("radio", { name: /混战/ }).click();
  await steve.getByRole("button", { name: "还差 1 人，叫人来" }).click();
  await expect(steve.locator(".invite .qr")).toBeVisible();
  expect(await steve.locator(".invite .qr").getAttribute("aria-label")).toMatch(new RegExp(`/hide/r/${code}$`));
  await expect(steve.locator(".invite")).toContainText(code);
  await bigTargets(steve);
  await sheetReady(steve);
  await steve.keyboard.press("Escape");
  await expect(steve.locator(".sheet")).toHaveCount(0);
  await mia.goto(`/hide/r/${code}?flat=1`);
  await expect(steve.locator(".seats")).toContainText("Mia");
  await expect(steve.getByRole("button", { name: "开始" })).toBeVisible();
  for (const page of [steve, mia]) {
    await expect(page.locator(".seat")).toHaveCount(8);
    await noSideScroll(page);
    await bigTargets(page);
  }
  // your own 团子: a tap changes its flavour, and everyone sees the new one
  const seat = async () => (await until(mia, (v) => v.players.length === 2), (await mia.evaluate(() => (window as unknown as { __hide: { players: { you: boolean; seat: number }[] } }).__hide.players.find((p) => p.you)!.seat)));
  const before = await seat();
  await mia.locator(".seat-own").click();
  await expect.poll(seat).not.toBe(before);
  const after = await seat();
  await until(steve, (v) => v.players.find((p) => p.name === "Mia")?.seat === after);
  // a place picked shows who picked it
  await steve.getByRole("button", { name: /温哥华交通站厅/ }).click();
  await expect(mia.locator(".arena-voters .dango")).toHaveCount(1);
  await shot(steve, "phone-lobby-upright");
  noErrors(steve, mia);
});

test("sideways: nothing scrolls sideways, every button is big enough, a double tap never zooms", async ({ browser, request }) => {
  const code = await newRoom(request, { test: { roundMs: 60_000 } });
  const steve = await phone(browser, "Steve");
  const mia = await phone(browser, "Mia", "en");
  await steve.goto(`/hide/r/${code}?flat=1`);
  await expect(steve.locator(".lobby")).toBeVisible();
  await mia.goto(`/hide/r/${code}?flat=1`);
  await expect(steve.locator(".seats")).toContainText("Mia");
  await noSideScroll(steve);
  await noSideScroll(mia);
  await bigTargets(steve);
  await bigTargets(mia);
  await shot(mia, "phone-lobby-sideways");
  await steve.getByRole("button", { name: "开始" }).click();
  await until(mia, (v) => v.phase === "playing");
  await expect(mia.locator(".controls")).toBeVisible();
  await steve.waitForTimeout(1_500);
  await noSideScroll(steve);
  await noSideScroll(mia);
  await bigTargets(steve);
  await bigTargets(mia);
  await shot(steve, "phone-round-zh");
  await shot(mia, "phone-round-sideways");
  // a quick second tap on Punch (its move not back yet) still lands on the button, which keeps it from the browser
  const punch = steve.locator(".controls .move-punch");
  await punch.tap();
  await expect(punch).toHaveAttribute("aria-disabled", "true");
  await punch.tap({ force: true });
  expect(await punch.evaluate((button) => (button as HTMLButtonElement).disabled)).toBe(false);
  const touch = await steve.evaluate(() => [".play-arena", ".move-punch"].map((selector) => getComputedStyle(document.querySelector(selector)!).touchAction).join(" "));
  expect(touch).toBe("none none");
  expect(await steve.evaluate(() => visualViewport?.scale ?? 1)).toBe(1);
  // the menu: the language switches in place
  await mia.getByRole("button", { name: "More" }).first().click();
  await mia.getByRole("button", { name: "中文" }).click();
  await expect(mia.locator(".sheet-title")).toHaveText("更多");
  await sheetReady(mia);
  await mia.keyboard.press("Escape");
  await expect(mia.locator(".sheet")).toHaveCount(0);
  noErrors(steve, mia);
});

test("the penalty stamp fits a phone held sideways, Continue in reach", async ({ browser, request }) => {
  const code = await newRoom(request, { test: { duel: true, roundMs: 8_000 } });
  const steve = await phone(browser, "Steve", "zh", { size: { width: 740, height: 360 } });
  const mia = await phone(browser, "Mia", "en");
  await steve.goto(`/hide/r/${code}?flat=1`);
  await mia.goto(`/hide/r/${code}?flat=1`);
  await expect(steve.locator(".seats")).toContainText("Mia");
  await steve.getByRole("button", { name: "开始" }).click();
  await until(mia, (v) => v.phase === "playing");
  await steve.getByRole("button", { name: "出拳" }).dispatchEvent("pointerdown");
  for (const [page, button] of [[steve, "继续"], [mia, "Continue"]] as const) {
    await expect(page.locator("dialog.stamp .stamp-seal")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator("dialog.stamp .stamp-faces .dango")).toHaveCount(1);
    // (after the slam)
    await page.waitForTimeout(1_200);
    const size = page.viewportSize()!;
    for (const part of [page.locator("dialog.stamp .stamp-seal"), page.locator("dialog.stamp .stamp-names"), page.getByRole("button", { name: button })]) {
      const box = (await part.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(size.height);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    }
    await noSideScroll(page);
  }
  noErrors(steve, mia);
});

test("an iPhone in Safari is shown how to play full screen when it asks: hide the toolbar, or the Home Screen", async ({ browser, request }) => {
  const code = await newRoom(request);
  const steve = await phone(browser, "Steve", "zh", { iphone: true });
  const mia = await phone(browser, "Mia", "en", { android: true });
  await steve.goto(`/hide/r/${code}?flat=1`);
  await mia.goto(`/hide/r/${code}?flat=1`);
  await expect(steve.locator(".lobby")).toBeVisible();
  // never by itself over someone's first lobby: the lobby has a line about it
  await steve.waitForTimeout(1_500);
  await expect(steve.locator(".sheet")).toHaveCount(0);
  await steve.getByRole("button", { name: "怎么做" }).click();
  // the quickest way (Safari's page menu), then the four taps to the Home Screen, acted out
  await expect(steve.locator(".sheet-title")).toHaveText("iPhone 上全屏玩");
  await expect(steve.locator(".home-way")).toHaveCount(2);
  await expect(steve.locator(".home-quick")).toContainText("隐藏工具栏");
  await expect(steve.locator(".home-step")).toHaveCount(4);
  await expect(steve.locator(".mini-phone")).toBeVisible();
  await steve.waitForTimeout(2_800);
  await shot(steve, "phone-home-guide");
  await bigTargets(steve);
  await steve.getByRole("button", { name: "知道了" }).click();
  await expect(steve.locator(".sheet")).toHaveCount(0);
  // (the closed sheet takes back its step in the history first)
  await expect.poll(() => steve.evaluate(() => (history.state as { hcSheet?: string } | null)?.hcSheet ?? null)).toBeNull();
  // the menu has it too
  await steve.getByRole("button", { name: "更多" }).first().click();
  await steve.getByRole("button", { name: "iPhone 上全屏玩" }).click();
  await expect(steve.locator(".home-guide")).toBeVisible();
  // a phone that isn't an iPhone has none of it
  await expect(mia.locator(".lobby")).toBeVisible();
  await expect(mia.getByText("Show me")).toHaveCount(0);
  noErrors(steve, mia);
});

test("in a round on an iPhone, while Safari's bars take part of the screen, a line says how to hide them", async ({ browser }) => {
  // an iPhone 15 held sideways in Safari: 393 points of screen, 283 left under the toolbar and the tab bar
  const steve = await phone(browser, "Steve", "zh", { iphone: true, size: { width: 852, height: 283 }, screen: { width: 393, height: 852 } });
  await steve.goto("/hide/practice?arena=plaza&flat=1");
  await until(steve, (v) => v.phase === "playing" && !!v.game?.me);
  const hint = steve.locator(".bars-hint");
  // (its Safari is iOS 18's: a box over two lines, and Hide Toolbar behind the menu's ···)
  await expect(hint).toContainText("再点 ···，选「隐藏工具栏」");
  await expect(hint.locator(".icon")).toHaveCount(2);
  await bigTargets(steve);
  await noSideScroll(steve);
  await shot(steve, "phone-bars-hint");
  // more ways: the whole guide
  await hint.getByRole("button", { name: "更多办法" }).click();
  await expect(steve.locator(".sheet-title")).toHaveText("iPhone 上全屏玩");
  await sheetReady(steve);
  await steve.keyboard.press("Escape");
  await expect(steve.locator(".sheet")).toHaveCount(0);
  // closed for good: not in the next round either
  await hint.getByRole("button", { name: "知道了" }).click();
  await expect(steve.locator(".bars-hint")).toHaveCount(0);
  await steve.reload();
  // (it comes once the count is over)
  await until(steve, (v) => v.phase === "playing" && !!v.game?.me && v.game.readyMs <= 0);
  await steve.waitForTimeout(800);
  await expect(steve.locator(".bars-hint")).toHaveCount(0);
  // with the bars hidden (the whole screen's height), there's nothing to say
  const full = await phone(browser, "Mia", "zh", { iphone: true, size: { width: 852, height: 393 }, screen: { width: 393, height: 852 } });
  await full.goto("/hide/practice?arena=plaza&flat=1");
  await until(full, (v) => v.phase === "playing" && !!v.game?.me && v.game.readyMs <= 0);
  await full.waitForTimeout(800);
  await expect(full.locator(".bars-hint")).toHaveCount(0);
  noErrors(steve, full);
});

test("in someone's first round the tips are said first, then the line about Safari's bars: never one on the other", async ({ browser }) => {
  const steve = await phone(browser, "Steve", "zh", { iphone: true, first: true, size: { width: 852, height: 283 }, screen: { width: 393, height: 852 } });
  await steve.goto("/hide/practice?arena=plaza&flat=1");
  await until(steve, (v) => v.phase === "playing" && !!v.game?.me && v.game.readyMs <= 0);
  await expect(steve.locator(".tip")).toBeVisible();
  const both = () => steve.evaluate(() => [!!document.querySelector(".tip"), !!document.querySelector(".bars-hint")]);
  const seen: string[] = [];
  // (nobody pushes the stick, so each tip stays its time)
  for (const end = Date.now() + 40_000; Date.now() < end && !seen.includes("line"); await steve.waitForTimeout(150)) {
    const [tip, line] = await both();
    expect(tip && line, "one thing said at a time").toBe(false);
    if (tip) seen.push("tip");
    if (line) seen.push("line");
  }
  expect(seen[0]).toBe("tip");
  expect(seen.at(-1)).toBe("line");
  noErrors(steve);
});

test("in WeChat, no button that would do nothing: the link goes by its own menu, the result's picture by a long press", async ({ browser, request }) => {
  const code = await newRoom(request, { test: { roundMs: 1_500, readyMs: 300 } });
  const steve = await phone(browser, "Steve", "zh", { wechat: true });
  // (a phone whose browser says it could share, as WeChat's does)
  await steve.addInitScript(() => {
    Object.assign(navigator, { share: async () => undefined, canShare: () => true });
  });
  await steve.goto(`/hide/r/${code}?flat=1`);
  await steve.getByRole("button", { name: "还差 1 人，叫人来" }).click();
  await expect(steve.locator(".invite")).toContainText("点右上角的 ···");
  await expect(steve.locator(".invite-actions .btn")).toHaveText(["复制链接"]);
  await noSideScroll(steve);
  await shot(steve, "phone-wechat-invite");
  await sheetReady(steve);
  await steve.keyboard.press("Escape");
  await expect(steve.locator(".sheet")).toHaveCount(0);
  const mia = await phone(browser, "Mia", "en");
  await mia.goto(`/hide/r/${code}?flat=1`);
  await steve.getByRole("button", { name: "开始" }).click();
  await until(steve, (v) => v.phase === "over", 30_000);
  const go = steve.getByRole("button", { name: "继续" });
  await expect(go.or(steve.locator(".result"))).toBeVisible({ timeout: 20_000 });
  if (await go.isVisible()) await go.click();
  await steve.getByRole("button", { name: "分享战报" }).click();
  await expect(steve.locator(".poster-picture")).toHaveAttribute("src", /^data:image\/jpeg/);
  await expect(steve.locator(".poster-side")).toContainText("长按图片，发给朋友");
  await expect(steve.locator(".poster-side .btn")).toHaveCount(0);
  await shot(steve, "phone-wechat-poster");
  noErrors(steve, mia);
});

test("nine at a table for eight: the ninth waits at the door, and is in by itself when somebody leaves", async ({ browser, request }) => {
  const code = await newRoom(request, { table: "ABCD" });
  // (eight lines are eight players: no need of eight pages)
  const eight = await phone(browser, "eight");
  await eight.goto("/hide/");
  await eight.evaluate(async (room) => {
    const lines = ((window as unknown as { lines: WebSocket[] }).lines = []) as WebSocket[];
    for (let n = 0; n < 8; n++) {
      const query = new URLSearchParams({ cid: `player-at-table-${n}`, key: `key-of-the-player-number-${n}`, role: "player", name: `P${n + 1}`, lang: "zh" });
      const line = new WebSocket(`${location.origin.replace("http", "ws")}/hide/api/rooms/${room}/ws?${query}`);
      lines.push(line);
      await new Promise((heard) => (line.onmessage = heard));
    }
  }, code);
  const ninth = await phone(browser, "小九", "zh", { size: { width: 390, height: 844 } });
  await ninth.goto(`/hide/r/${code}?table=ABCD`);
  const says = ninth.locator(".notice-text");
  await expect(says).toHaveText("满 8 个人了。有人走了，你就自动进来。");
  await expect(ninth.locator(".notice-body .btn-primary")).toHaveText("回到这桌");
  await shot(ninth, "door-full");
  // (it asks now and then, and stays where it is while they're all here)
  await ninth.waitForTimeout(6_000);
  await expect(says).toHaveText("满 8 个人了。有人走了，你就自动进来。");
  await eight.evaluate(() => (window as unknown as { lines: WebSocket[] }).lines[3].close());
  await until(ninth, (v) => v.phase === "lobby" && v.players.length === 8 && v.players.some((player) => player.you && player.name === "小九"), 12_000);
  await expect(ninth.locator(".seats")).toContainText("小九");
  noErrors(ninth);
});

test("a file that isn't there is never remembered as missing", async ({ request }) => {
  // (while an update spreads, a phone can ask for a file that its data centre doesn't have yet)
  const gone = await request.get("/hide/parts/Arena3D-NOTHERE1.js");
  expect(gone.status()).toBe(404);
  expect(gone.headers()["cache-control"]).toBe("no-store");
  expect((await request.get("/hide/art/share.jpg")).headers()["cache-control"]).toContain("immutable");
});
