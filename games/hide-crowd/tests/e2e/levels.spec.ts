// 闯关 on one phone: the map, what a level asks, a level played through to its stars and on to the next, and a
// round by yourself that waits while you're away from it.
import { expect, type Page } from "@playwright/test";
import { bigTargets, newRoom, noErrors, noSideScroll, phone, shot, test, until, view } from "./helpers";

/** Levels got through already (a star or three each), as this phone would remember them. */
const through = async (me: Page, stars: readonly number[]) => {
  await me.goto("/hide/practice?flat=1");
  await me.evaluate((list) => localStorage.setItem("hc.levels", JSON.stringify(list.map((star) => [star, 0]))), stars);
  await me.reload();
  await expect(me.locator(".level-map")).toBeVisible();
};

/** Walk round the place's four spots, standing at each until it's done: level 5. */
const visitTheSpots = (me: Page) =>
  me.evaluate(() => {
    const held = new Set<string>();
    const press = (keys: string[]) => {
      for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
        const want = keys.includes(key);
        if (want === held.has(key)) continue;
        window.dispatchEvent(new KeyboardEvent(want ? "keydown" : "keyup", { key, code: key, bubbles: true }));
        if (want) held.add(key);
        else held.delete(key);
      }
    };
    const timer = setInterval(() => {
      const room = (window as unknown as { __hide?: { phase: string; game: { readyMs: number; me: { bites: number } | null; avatars: { me?: boolean; x: number; y: number }[] } | null } }).__hide;
      const body = room?.game?.avatars.find((avatar) => avatar.me);
      if (room?.phase !== "playing") {
        press([]);
        clearInterval(timer);
        return;
      }
      if (!body || !room.game?.me || room.game.readyMs > 0) return;
      const spots = [20, 40, 60, 80].filter((_, spot) => !(room.game!.me!.bites & (1 << spot))).sort((a, b) => Math.abs(a - body.x) - Math.abs(b - body.x));
      if (!spots.length) return press([]);
      const [dx, dy] = [spots[0] - body.x, 8.5 - body.y];
      press([Math.abs(dx) > 1.2 ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : "", Math.abs(dy) > 1.2 ? (dy > 0 ? "ArrowDown" : "ArrowUp") : ""].filter(Boolean));
    }, 40);
  });

test("practice opens on the levels' map: the first one is open, the rest wait, and one says what it asks", async ({ browser }) => {
  const me = await phone(browser, "Steve");
  await me.goto("/hide/practice?flat=1");
  await expect(me.getByRole("tab", { name: "闯关" })).toHaveAttribute("aria-selected", "true");
  await expect(me.locator(".chapter")).toHaveCount(4);
  await expect(me.locator(".level")).toHaveCount(32);
  await expect(me.locator(".level.is-now")).toHaveAttribute("data-level", "1");
  await noSideScroll(me);
  await bigTargets(me);
  await shot(me, "phone-levels");
  // one that isn't open yet can be looked at, not played
  await me.locator('[data-level="2"]').click();
  await expect(me.locator(".sheet-title")).toContainText("第 2 关");
  await expect(me.getByRole("button", { name: "先过第 1 关" })).toBeDisabled();
  await me.getByRole("button", { name: "关闭" }).click();
  await expect(me.locator(".sheet")).toHaveCount(0);
  await me.locator('[data-level="1"]').click();
  await expect(me.locator(".goal-list li")).toHaveCount(3);
  await expect(me.locator(".goal-list li").first()).toContainText("认出 1 个对手");
  // (everything over the button, without a scroll)
  expect(await me.locator(".sheet").evaluate((sheet) => sheet.scrollHeight - sheet.clientHeight)).toBeLessThanOrEqual(1);
  await shot(me, "phone-level-asks");
  await me.getByRole("button", { name: "开始", exact: true }).click();
  await until(me, (v) => v.phase === "playing" && v.level?.id === 1 && v.game?.arena === "plaza");
  await expect(me.locator(".level-main")).toContainText("认出 1 个对手");
  await expect(me.locator(".level-goals li")).toHaveCount(2);
  noErrors(me);
});

test("a level played through: its stars stamped on, kept on the phone, and the next one under the thumb", async ({ browser }) => {
  const me = await phone(browser, "Steve");
  await through(me, [7, 3, 1, 7]);
  await expect(me.locator(".chapter-stars").first()).toContainText("9/24");
  await expect(me.locator(".level.is-now")).toHaveAttribute("data-level", "5");
  await me.locator('[data-level="5"]').click();
  await me.getByRole("button", { name: "开始", exact: true }).click();
  await until(me, (v) => v.phase === "playing" && v.level?.id === 5);
  await visitTheSpots(me);
  // (spot by spot under the clock, then the end of it)
  await expect(me.locator(".level-count")).toHaveText("1/4", { timeout: 30_000 });
  await shot(me, "phone-level-on");
  await until(me, (v) => !!v.level?.end, 90_000);
  const end = (await view(me))!.level!.end!;
  expect(end.passed).toBe(true);
  await expect(me.locator(".result-title")).toContainText("过关", { timeout: 15_000 });
  await expect(me.locator(".big-star.is-on")).toHaveCount(end.stars.filter(Boolean).length, { timeout: 5_000 });
  await noSideScroll(me);
  await bigTargets(me);
  await shot(me, "phone-level-stars");
  const kept = await me.evaluate(() => JSON.parse(localStorage.getItem("hc.levels")!)[4][0]);
  expect(kept).toBe(end.stars.reduce((sum, star, index) => sum | (star ? 1 << index : 0), 0));
  // straight on: the next one opens on its card
  await me.getByRole("button", { name: /下一关/ }).click();
  await expect(me.locator(".mode-card.is-crown")).toContainText("捡到皇冠");
  await until(me, (v) => v.phase === "playing" && v.level?.id === 6);
  noErrors(me);
});

test("a round by yourself waits: paused by the menu, on from where it was, and the back button leads to the map", async ({ browser }) => {
  const me = await phone(browser, "Steve", "en", { size: { width: 844, height: 390 } });
  await through(me, [7, 7]);
  await me.locator('[data-level="3"]').click();
  await me.getByRole("button", { name: "Start", exact: true }).click();
  await until(me, (v) => v.phase === "playing" && v.game!.readyMs <= 0, 15_000);
  await me.waitForTimeout(1_200);
  await me.getByRole("button", { name: "Pause" }).click();
  await expect(me.locator(".sheet-title")).toHaveText("Paused");
  await expect(me.locator(".level-asks li")).toHaveCount(3);
  await me.waitForTimeout(300);
  const left = (await view(me))!.game!.remainingMs;
  await me.waitForTimeout(2_000);
  expect((await view(me))!.game!.remainingMs, "the clock stands still").toBe(left);
  await shot(me, "phone-paused");
  await me.getByRole("button", { name: "Carry on" }).click();
  await until(me, (v) => v.game!.remainingMs < left - 500 && v.game!.remainingMs > left - 4_000);
  // the phone's back button: out of the round, not off the page
  await me.goBack();
  await expect(me.locator(".level-map")).toBeVisible();
  expect((await view(me))!.phase).toBe("lobby");
  noErrors(me);
});

test("a place got through gives its hat: put on from the map, and everyone in a friend's room sees it", async ({ browser, request }) => {
  const me = await phone(browser, "Steve");
  await through(me, [7, 3, 1, 7, 1, 1, 3, 1, 7]);
  await expect(me.locator(".hat-chip")).toHaveCount(4);
  await expect(me.locator(".hat-chip.is-shut")).toHaveCount(3);
  await me.getByRole("button", { name: "船长帽", exact: true }).click();
  await expect(me.locator(".hat-card")).toHaveCount(4);
  await expect(me.getByRole("button", { name: /列车长帽/ }).last()).toBeDisabled();
  const cap = me.locator(".hat-card").first();
  await expect(cap).toHaveAttribute("aria-pressed", "false");
  await cap.click();
  await expect(cap).toHaveAttribute("aria-pressed", "true");
  await until(me, (v) => v.players[0].hat === 1);
  await noSideScroll(me);
  await bigTargets(me);
  await shot(me, "phone-hats");
  await me.getByRole("button", { name: "关闭" }).click();
  await expect(me.locator(".level-you .dango-gold")).toHaveCount(1);
  // into a room with it on
  const code = await newRoom(request);
  const mia = await phone(browser, "Mia");
  await mia.goto(`/hide/r/${code}?flat=1`);
  await until(mia, (v) => v.players.length === 1);
  await me.goto(`/hide/r/${code}?flat=1`);
  await until(mia, (v) => v.players.find((player) => player.name === "Steve")?.hat === 1);
  await expect(mia.locator(".seat .dango-gold")).toHaveCount(1);
  // and off again there, from the menu
  await me.getByRole("button", { name: "更多" }).click();
  await me.getByRole("button", { name: "帽子", exact: true }).click();
  await me.locator(".hat-card").first().click();
  await until(mia, (v) => v.players.every((player) => !player.hat));
  await expect(mia.locator(".seat .dango-gold")).toHaveCount(0);
  // (nothing to put on: no such line in the menu)
  await mia.getByRole("button", { name: "更多" }).click();
  await expect(mia.getByRole("button", { name: "帽子", exact: true })).toHaveCount(0);
  noErrors(me);
  noErrors(mia);
});

test("the map upright: there and back, every level on it, in English", async ({ browser }) => {
  const me = await phone(browser, "Mia", "en", { size: { width: 390, height: 844 } });
  await through(me, [7, 7, 7, 7, 7, 7, 7, 7, 3]);
  await expect(me.getByRole("tab", { name: "Levels" })).toBeVisible();
  await expect(me.locator(".chapter-stars.is-all")).toHaveCount(1);
  await expect(me.locator(".level.is-now")).toHaveAttribute("data-level", "10");
  await expect(me.locator(".level.is-now")).toBeInViewport();
  await noSideScroll(me);
  await bigTargets(me);
  await shot(me, "phone-levels-upright");
  noErrors(me);
});
