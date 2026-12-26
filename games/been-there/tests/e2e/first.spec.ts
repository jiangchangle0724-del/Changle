// Someone's first game, on a phone: one tap from the lobby to the table, each thing said once when it
// first matters, a turn that ends by itself with nothing left in it (and doesn't, once touched), sheets
// that go away with the phone's back button; the way out of a debt; a trade made by tapping; the end of
// the game over the table.
import { devices, expect, test, type Page } from "@playwright/test";
import { closeAll, fits, newPhone, tap, type Phone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];

/** The one-phone game on a phone that has never played (its dice known), from the lobby. */
async function newPlayer(browser: Parameters<typeof newPhone>[0], test: object, told = "{}"): Promise<Phone> {
  const p = await newPhone(browser, "新手", { ...iphone, viewport: { width: 390, height: 664 }, locale: "zh-CN" });
  await p.ctx.addInitScript(
    ({ test, told }) => {
      localStorage.setItem("bt.muted", "1");
      if (!sessionStorage.getItem("told")) {
        localStorage.setItem("bt.told", told);
        sessionStorage.setItem("told", "1");
      }
      (window as unknown as { __demoTest: object }).__demoTest = test;
    },
    { test, told },
  );
  await p.page.goto("/trip/demo");
  await expect(p.page.locator(".lobby")).toBeVisible({ timeout: 20_000 });
  return p;
}
const start = async (p: Phone) => {
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
};
/** The saved game changed by hand, and opened again. `s` is the engine's state. */
async function setUp(p: Phone, change: string) {
  await p.page.waitForTimeout(400);
  await p.page.evaluate((src) => {
    const st = JSON.parse(localStorage.getItem("bt.demo.room")!);
    new Function("s", src)(st.game.s);
    localStorage.setItem("bt.demo.room", JSON.stringify(st));
  }, change);
  await p.page.reload();
  await expect(p.page.locator(".game")).toBeVisible({ timeout: 20_000 });
}
const kind = (page: Page) => page.locator('.playwin[data-open="1"] .decide:not(.waiting)').getAttribute("data-kind", { timeout: 500 }).catch(() => null);

test("城市的规矩生效期间一直写着，点开说全；少走的那一次和付给银行的钱都写明为什么", async ({ browser }) => {
  test.setTimeout(120_000);
  const p = await newPlayer(browser, { dice: [1, 2], speed: 0.4 }, '{"throw":1,"buy":1,"end":1,"goal":1}');
  await start(p);
  // 墨西哥城限行 5 和 6，轮到这一队，掷出 5 + 2：只走 2 步，正好停在离境税
  await setUp(p, `s.turn = 0; s.pending = { k: "roll", who: 0, jail: false }; s.ps[0].pos = 2; s.fx.ban = { lo: 5, hi: 6, by: 1 }; s.forced = [5, 2];`);
  const chip = p.page.locator(".inforce-chip.rule");
  await expect(chip).toHaveText("5、6 不算步数");
  await chip.tap();
  const sheet = p.page.getByRole("dialog", { name: "现在的消息" });
  await expect(sheet).toContainText("今日限行");
  await expect(sheet).toContainText("下回合为止");
  await p.page.goBack();
  await expect(sheet).toHaveCount(0);
  // (a question that has only just come up takes no taps for a moment)
  await expect.poll(() => tap(p, {}), { timeout: 15_000, intervals: [100] }).toBe("roll");
  await expect(p.page.locator(".ride-dice .dice-sum small")).toHaveText("限行", { timeout: 10_000 });
  await expect(p.page.locator(".status .feed li").first()).toHaveText("我付了 $200：离境税", { timeout: 20_000 });
  await p.page.getByRole("button", { name: "记录" }).tap();
  await expect(p.page.getByRole("dialog", { name: "记录" })).toContainText("我掷出 5 + 2，只走 2 步");
  expect(p.errors).toEqual([]);
});

test("开局前选玩多久：点「15 分钟」，目标跟着变成看时间，开始后钱下面走倒数；手机横着拿，开始键也在一屏里", async ({ browser }) => {
  test.setTimeout(90_000);
  const p = await newPlayer(browser, { dice: [1, 2], speed: 0.4 });
  const pick = (name: RegExp) => p.page.locator(".lobby-length").getByRole("radio", { name });
  await expect(pick(/^约 40 分钟/)).toBeChecked();
  await expect(p.page.locator(".lobby-goal")).toContainText("先攒到 $3,500 就赢");
  await expect(pick(/^1 小时/)).toBeVisible();
  await pick(/^15 分钟/).click();
  await expect(pick(/^15 分钟/)).toBeChecked();
  await expect(pick(/^约 40 分钟/)).not.toBeChecked();
  await expect(p.page.locator(".lobby-goal")).toContainText("时间到了谁最有钱谁赢");
  for (const size of [{ width: 667, height: 331 }, { width: 844, height: 340 }]) {
    await p.page.setViewportSize(size);
    await expect(p.page.getByRole("button", { name: "开始", exact: true }), `${size.width}x${size.height}`).toBeInViewport({ ratio: 1 });
    for (const name of ["怎么玩", "玩法设置", "邀请好友"]) await expect(p.page.getByRole("button", { name }), `${name} ${size.width}x${size.height}`).toBeInViewport({ ratio: 1 });
  }
  await p.page.setViewportSize({ width: 390, height: 664 });
  await start(p);
  await expect(p.page.locator(".wallet")).toContainText(/剩 \d+:\d\d/);
  expect(p.errors).toEqual([]);
});

test("第一次玩：大厅一屏放得下，点一下就开局；每件事第一次发生时说一句，说过就不再说", async ({ browser }) => {
  test.setTimeout(120_000);
  // 1 + 2: Cape Town (its vote, then the city to buy); the others go to Immigration, just passing.
  const p = await newPlayer(browser, { dice: [1, 2, 4, 6, 4, 6, 4, 6, 3, 4, 1, 2, 5, 3], speed: 0.4 });
  // The lobby: nothing to fill in, Start in reach without scrolling, on the smallest phone too.
  for (const size of [{ width: 390, height: 664 }, { width: 375, height: 548 }, { width: 320, height: 568 }]) {
    await p.page.setViewportSize(size);
    await expect(p.page.getByRole("button", { name: "开始", exact: true }), `${size.width}x${size.height}`).toBeInViewport({ ratio: 1 });
    await fits(p, `大厅 ${size.width}x${size.height}`);
  }
  await p.page.setViewportSize({ width: 390, height: 664 });
  await start(p);
  // The first throw says to throw; nothing else is said beside it.
  await expect(p.page.locator(".tip")).toHaveText("按一下掷骰子，出发！");
  await expect(p.page.locator(".tip")).toHaveCount(1);
  await p.page.waitForTimeout(1_600);
  await p.page.locator('.decide[data-kind="roll"] .btn.primary').click();
  // The first city to buy says what buying one is for.
  await expect.poll(async () => ((await kind(p.page)) !== "buy" ? void (await tap(p, { skip: ["buy", "end"] })) : "buy"), { timeout: 30_000 }).toBe("buy");
  await expect(p.page.locator(".buy-tip.lit")).toHaveText("买下它，别人停在这里就要付你租金");
  await p.page.locator('.decide[data-kind="buy"] .btn.primary').click();
  // While the others play: how it's won, by the money.
  await expect.poll(async () => ((await p.page.locator(".tip.at-wallet").count()) ? "said" : void (await tap(p, { skip: ["buy"] }))), { timeout: 30_000 }).toBe("said");
  await expect(p.page.locator(".tip.at-wallet")).toContainText("先到 $3,500 就赢");
  // Said once: not on the next throw.
  await expect.poll(async () => ((await kind(p.page)) === "roll" ? "roll" : void (await tap(p, { skip: ["roll"] }))), { timeout: 40_000 }).toBe("roll");
  await expect(p.page.locator(".banner.me")).toHaveText("轮到你了");
  await expect(p.page.locator(".tip.at-hero")).toHaveCount(0);
  expect(p.errors).toEqual([]);
});

/** (a driven browser is only told to turn when a test asks for it; `can`: one that lets a page turn itself, Android) */
const turnable = (p: Phone, can: boolean) =>
  p.ctx.addInitScript((can) => {
    const w = window as unknown as { __turnHint: boolean; __turned: string[] };
    w.__turnHint = true;
    w.__turned = [];
    let full: Element | null = null;
    for (const [name, value] of [["fullscreenEnabled", () => can], ["webkitFullscreenEnabled", () => can], ["fullscreenElement", () => full], ["webkitFullscreenElement", () => full]] as const)
      Object.defineProperty(document, name, { configurable: true, get: value });
    Element.prototype.requestFullscreen = async function () {
      full = this;
      w.__turned.push("full");
    };
    Object.defineProperty(screen, "orientation", { configurable: true, value: { type: "portrait-primary", lock: async (way: string) => void w.__turned.push(way), unlock() {} } });
  }, can);

test("竖着拿开局，说一声横过来棋盘更大：不挡要按的，别的提示等它收了再说；点 × 就收，横过来也收，这一趟不再说", async ({ browser }) => {
  test.setTimeout(120_000);
  const p = await newPlayer(browser, { dice: [1, 2], speed: 0.4 });
  await turnable(p, false);
  await p.page.reload();
  await expect(p.page.locator(".lobby")).toBeVisible();
  const hint = p.page.locator(".turn-hint");
  await expect(hint, "not in the lobby, which reads either way").toHaveCount(0);
  await start(p);
  await expect(hint).toContainText("手机横过来玩，棋盘更大");
  await expect(hint).toContainText("先关掉竖屏锁定");
  await expect(p.page.locator(".tip"), "one thing said at a time").toHaveCount(0);
  for (const size of [{ width: 390, height: 664 }, { width: 320, height: 568 }]) {
    await p.page.setViewportSize(size);
    await fits(p, `横过来的提示 ${size.width}x${size.height}`, ".turn-hint");
    // (once it has come to rest)
    const clear = () =>
      p.page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const hint = box(".turn-hint");
        return hint.top >= Math.max(box(".wallet").bottom, box(".rivals").bottom) && box(".tabs").top - hint.bottom > 200;
      });
    await expect.poll(clear, `under the teams, far over the bar ${size.width}x${size.height}`).toBe(true);
  }
  await hint.getByRole("button", { name: "关上" }).tap();
  await expect(hint).toHaveCount(0);
  await expect(p.page.locator(".tip")).toHaveText("按一下掷骰子，出发！");
  await p.page.reload();
  await expect(p.page.locator(".tip")).toHaveText("按一下掷骰子，出发！", { timeout: 20_000 });
  await expect(hint, "once a visit").toHaveCount(0);
  // Another visit: it goes as the phone turns.
  await p.page.evaluate(() => sessionStorage.removeItem("bt.turn.said"));
  await p.page.setViewportSize({ width: 390, height: 664 });
  await p.page.reload();
  await expect(hint).toBeVisible({ timeout: 20_000 });
  await p.page.setViewportSize({ width: 750, height: 342 });
  await expect(p.page.locator(".game.side-by")).toBeVisible();
  await expect(hint).toHaveCount(0);
  expect(p.errors).toEqual([]);
});

test("安卓上点一下那句话，画面自己全屏转过去，锁着竖屏也行", async ({ browser }) => {
  test.setTimeout(90_000);
  const p = await newPlayer(browser, { dice: [1, 2], speed: 0.4 });
  await turnable(p, true);
  await p.page.reload();
  await expect(p.page.locator(".lobby")).toBeVisible();
  await start(p);
  const hint = p.page.locator(".turn-hint");
  await expect(hint).toContainText("点一下，画面就转过去");
  await hint.getByRole("button", { name: /手机横过来玩/ }).tap();
  await expect(hint).toHaveCount(0);
  await expect.poll(() => p.page.evaluate(() => (window as unknown as { __turned: string[] }).__turned)).toEqual(["full", "landscape"]);
  expect(p.errors).toEqual([]);
});

test("没事做了，回合自己结束；碰一下屏幕就停下来等你按", async ({ browser }) => {
  test.setTimeout(90_000);
  // 4 + 6: Immigration, just passing: nothing to do there
  const p = await newPlayer(browser, { dice: [4, 6, 1, 2, 1, 2, 1, 2, 4, 6], speed: 0.4 }, '{"throw":9,"goal":9}');
  await p.ctx.addInitScript(() => localStorage.setItem("bt.autoend", "1"));
  await p.page.reload();
  await expect(p.page.locator(".lobby")).toBeVisible();
  await start(p);
  const ring = p.page.locator(".end-ring");
  await p.page.locator('.decide[data-kind="roll"] .btn.primary').click();
  await expect(ring, "the ring runs down").toBeVisible({ timeout: 15_000 });
  await expect(p.page.locator(".banner.me"), "and the turn passes, nothing pressed").toHaveCount(0, { timeout: 8_000 });
  // The next time it is touched: it waits.
  await expect.poll(async () => ((await kind(p.page)) === "roll" ? "roll" : void (await tap(p, { skip: ["roll"] }))), { timeout: 40_000 }).toBe("roll");
  await p.page.locator('.decide[data-kind="roll"] .btn.primary').click();
  await expect.poll(async () => ((await ring.count()) ? "ring" : (await kind(p.page)) === "end" ? "end" : void (await tap(p, { skip: ["end"] }))), { timeout: 30_000 }).toMatch(/ring|end/);
  if (await ring.count()) {
    await p.page.locator(".wallet").dispatchEvent("pointerdown");
    await expect(ring).toHaveCount(0);
    await p.page.waitForTimeout(4_600);
    await expect(p.page.locator(".banner.me"), "still ours").toHaveCount(1);
  }
  expect(p.errors).toEqual([]);
});

test("我的城市：集齐一组一个键就能盖；点城市看能做什么；手机返回键关掉面板，不离开游戏", async ({ browser }) => {
  test.setTimeout(90_000);
  const p = await newPlayer(browser, { dice: [1, 2], speed: 0.4 }, '{"throw":9,"goal":9,"build":9,"deal":9}');
  await start(p);
  await setUp(p, "s.ps[0].cash = 700; [1, 3, 6, 8].forEach((at) => (s.deeds[at].owner = 0)); s.deeds[9].owner = 2;");
  await p.page.locator(".wallet").click();
  const sheet = p.page.locator(".sheet-bg:not([hidden]) .sheet");
  await expect(sheet.locator(".shelf")).toHaveCount(2);
  // The full set first; its one button builds, evenly, wherever the next one goes.
  const africa = sheet.locator(".shelf.full");
  await expect(africa.locator("header")).toContainText("集齐了");
  await africa.locator(".build-next").click();
  await expect(p.page.locator(".wallet-cash")).toContainText("$650");
  await africa.locator(".build-next").click();
  await expect(p.page.locator(".wallet-cash")).toContainText("$600");
  await expect(africa.locator(".lot"), "one in each city").toHaveCount(2);
  // A card opens for the rest.
  await africa.locator(".deed").first().getByRole("button").click();
  await expect(africa.locator(".deed-open")).toContainText("卖房 +$25");
  await fits(p, "我的城市", ".sheet-bg:not([hidden]) .sheet .x");
  // One city short, and a team has it: straight to asking for it, a price already on the table.
  await sheet.getByRole("button", { name: "去换" }).click();
  await expect(sheet.locator(".sides")).toBeVisible();
  await expect(sheet.locator('.mini[aria-pressed="true"]')).toContainText("里约热内卢");
  await expect(sheet.locator(".says.yes"), "a price its computer takes").toContainText("会答应");
  const price = Number(await sheet.locator(".purse input").first().inputValue());
  expect(price).toBeGreaterThan(0);
  await sheet.locator(".purse button").first().click();
  await expect(sheet.locator(".says.no")).toBeVisible();
  await sheet.locator(".says.no button").click();
  await expect(sheet.locator(".says.yes")).toBeVisible();
  await sheet.getByRole("button", { name: "发出报价" }).click();
  await expect(p.page.locator(".wallet-cash")).toContainText(`$${600 - price}`);
  // The back button puts the sheet away and the game stays.
  await expect(p.page.locator(".sheet-bg:not([hidden])"), "the offer sent, the sheet is gone").toHaveCount(0);
  await p.page.locator(".wallet").click();
  await expect(sheet.locator(".shelf")).toHaveCount(2);
  await p.page.goBack();
  await expect(p.page.locator(".sheet-bg:not([hidden])")).toHaveCount(0);
  await expect(p.page.locator(".game")).toBeVisible();
  await p.page.locator('.sp[data-at="21"] .wedge').dispatchEvent("click");
  await expect(p.page.locator(".sheet-bg:not([hidden]) .citycard")).toBeVisible();
  await expect(p.page.locator(".sheet-bg:not([hidden]) .rents li")).toHaveCount(7);
  await p.page.goBack();
  await expect(p.page.locator(".sheet-bg:not([hidden])")).toHaveCount(0);
  await expect(p.page).toHaveURL(/\/trip\/demo$/);
  expect(p.errors).toEqual([]);
});

test("欠钱：说清楚差多少、怎么凑，一个键凑钱付清；凑不够才能破产", async ({ browser }) => {
  test.setTimeout(90_000);
  const p = await newPlayer(browser, { dice: [1, 2], speed: 0.4 }, '{"throw":9,"goal":9,"build":9,"deal":9}');
  await start(p);
  await setUp(p, 's.ps[0].cash = 60; s.deeds[9].owner = 0; s.deeds[21].owner = 0; s.turn = 0; s.pending = { k: "debt", who: 0, amount: 150, to: 1 };');
  const card = p.page.locator('.decide[data-kind="debt"]');
  await expect(card.locator(".ask")).toContainText("$150");
  await expect(card.locator(".debt-way")).toContainText("还差 $90");
  await expect(card.locator(".buy-tip"), "the city that covers it by itself").toHaveText("抵押东京");
  await expect(card.getByRole("button", { name: "宣布破产" }), "no need for that").toHaveCount(0);
  await fits(p, "欠钱");
  await card.locator(".btn.primary").click();
  await expect(card).toHaveCount(0, { timeout: 5_000 });
  await expect(p.page.locator(".wallet-cash")).toContainText("$35");
  // Not enough for all it has: only then.
  await setUp(p, 's.ps[0].cash = 60; s.turn = 0; s.pending = { k: "debt", who: 0, amount: 1500, to: 1 };');
  await expect(card.locator(".buy-tip")).toContainText("也只有");
  await expect(card.locator(".btn.primary")).toHaveCount(0);
  await card.getByRole("button", { name: "宣布破产" }).click();
  await expect(card.getByRole("alertdialog")).toContainText("确定破产");
  await card.getByRole("button", { name: "再想想" }).click();
  await expect(card.getByRole("alertdialog")).toHaveCount(0);
  expect(p.errors).toEqual([]);
});

test("一局结束：还在那张桌子上，谁赢了、各队多少钱一屏看完，再来一局和分享战报不用找", async ({ browser }) => {
  test.setTimeout(90_000);
  const p = await newPlayer(browser, { dice: [4, 6], speed: 0.4 }, '{"throw":9,"goal":9,"build":9,"deal":9}');
  await start(p);
  await setUp(p, 's.ps[0].cash = 9000; s.ps[0].stamps = ["cairo", "rio"];');
  await expect.poll(async () => ((await p.page.locator(".game.finale").count()) ? "over" : void (await tap(p))), { timeout: 40_000 }).toBe("over");
  await expect(p.page.locator(".stage .boardwrap"), "the table is still there").toBeVisible();
  await expect(p.page.locator(".fin-who")).toHaveText("你赢了！");
  await expect(p.page.locator(".fin-rank li")).toHaveCount(4);
  await expect(p.page.locator(".fin-rank li.won")).toHaveCount(1);
  await expect(p.page.locator(".fin-rank li.won .num").last()).toHaveText(/\$9,\d{3}/, { timeout: 10_000 });
  await expect(p.page.getByRole("button", { name: "再来一局" })).toBeInViewport({ ratio: 1 });
  await expect(p.page.getByRole("button", { name: "分享战报" })).toBeInViewport({ ratio: 1 });
  await fits(p, "结局");
  await p.page.getByRole("button", { name: "分享战报" }).click();
  await expect(p.page.locator(".report-pic")).toBeVisible({ timeout: 20_000 });
  await p.page.goBack();
  await expect(p.page.locator(".report-pic")).toHaveCount(0);
  await p.page.getByRole("button", { name: "再来一局" }).click();
  await expect(p.page.locator(".lobby")).toBeVisible({ timeout: 10_000 });
  expect(p.errors).toEqual([]);
});
