// An iPhone held sideways in Safari as it really is: its island and round corners take 62 px off either side, and
// Safari's bars a quarter of the height (seen in Apple's simulator, 2026-12-24: the room's code and the first face lay
// under the island, and the day's leaf over its name). Chromium only: it can be told how much a phone keeps for itself.
import { expect, type Browser, type Page } from "@playwright/test";
import { newRoom, noErrors, noSideScroll, phone, shot, test, until } from "./helpers";

const SIDE = 62;

async function sideways(browser: Browser, name: string): Promise<Page> {
  const page = await phone(browser, name, "zh", { iphone: true, size: { width: 874, height: 292 }, screen: { width: 402, height: 874 } });
  const line = await page.context().newCDPSession(page);
  await line.send("Emulation.setSafeAreaInsetsOverride", { insets: { left: SIDE, leftMax: SIDE, right: SIDE, rightMax: SIDE, bottom: 20, bottomMax: 20 } });
  return page;
}

/** Everything there is to read or tap keeps clear of the sides (a button's own edge may reach a little way in). */
async function clearOfTheIsland(page: Page) {
  const under = await page.evaluate((side) => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("button, a, input, h1, h2, h3, p, b, strong, small, span")) {
      if (!el.offsetParent || el.closest("[aria-hidden=true], .sr-only, .level-map, .film, .play-arena")) continue;
      const own = el.matches("button, a, input") || [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
      const box = el.getBoundingClientRect();
      if (!own || !box.width || !box.height || box.bottom < 0 || box.top > innerHeight) continue;
      if (box.left < side - 9 || box.right > innerWidth - side + 9) out.push(`${el.tagName} ${el.className} "${el.textContent!.trim().slice(0, 12)}" ${Math.round(box.left)}..${Math.round(box.right)}`);
    }
    return out;
  }, SIDE);
  expect(under).toEqual([]);
  await noSideScroll(page);
}

test("held sideways, an iPhone's island hides nothing: the map, the day's level, what to play and where", async ({ browser }) => {
  const me = await sideways(browser, "Steve");
  await me.goto("/hide/practice?flat=1");
  await expect(me.locator(".level-map")).toBeVisible();
  await clearOfTheIsland(me);
  await me.getByRole("tab", { name: "自由玩" }).tap();
  await expect(me.locator(".practice-pick")).toBeVisible();
  await clearOfTheIsland(me);
  // (with so little height, the places to tap still show)
  const place = (await me.locator(".pick-options .arena-option").first().boundingBox())!;
  expect(292 - place.y).toBeGreaterThan(60);
  await shot(me, "island-free");
  await me.getByRole("tab", { name: /今日/ }).tap();
  await expect(me.locator(".today")).toBeVisible();
  await clearOfTheIsland(me);
  // the day's leaf stands beside its name, not over it
  const leaf = (await me.locator(".leaf").boundingBox())!;
  const name = (await me.locator(".today-name h1").boundingBox())!;
  expect(leaf.x + leaf.width).toBeLessThan(name.x);
  const picture = (await me.locator(".today-place").boundingBox())!;
  expect(name.y).toBeGreaterThan(picture.y);
  await shot(me, "island-today");
  // in the round, the line about Safari's bars comes once the count is over: under the top bar, but in 木头人, where the big
  // dumpling's face is up there, down between the thumbs (the day decides which it is)
  await me.locator(".today-buttons .btn-primary").tap();
  await until(me, (v) => v.phase === "playing" && !!v.game && v.game.readyMs > 0);
  await expect(me.locator(".bars-hint")).toHaveCount(0);
  await expect(me.locator(".bars-hint")).toBeVisible();
  const statues = (await me.locator(".play.is-mode-statues").count()) > 0;
  expect((await me.locator(".bars-hint").boundingBox())!.y > 292 / 2).toBe(statues);
  await clearOfTheIsland(me);
  await shot(me, "island-round");
  noErrors(me);
});

test("held sideways, the room's code, everyone in it and the results are all in sight", async ({ browser, request }) => {
  const code = await newRoom(request, { test: { roundMs: 1_500, overtimeMs: 1_500, readyMs: 300 } });
  const steve = await sideways(browser, "Steve");
  await steve.goto(`/hide/r/${code}?flat=1`);
  const others = [];
  for (const name of ["Mia", "Bo", "Ann"]) {
    others.push(await phone(browser, name));
    await others.at(-1)!.goto(`/hide/r/${code}?flat=1`);
  }
  await until(steve, (v) => v.players.length === 4);
  await clearOfTheIsland(steve);
  await expect(steve.locator(".lobby-code .code")).toBeInViewport({ ratio: 1 });
  await shot(steve, "island-lobby");
  await steve.locator('[role="radio"]', { hasText: "混战" }).tap();
  await steve.getByRole("button", { name: "开始" }).tap();
  await until(steve, (v) => v.phase === "over", 40_000);
  await steve.locator("dialog.stamp").waitFor({ timeout: 20_000 });
  await clearOfTheIsland(steve);
  await steve.locator("dialog.stamp button").tap();
  await expect(steve.locator(".result")).toBeVisible();
  await clearOfTheIsland(steve);
  // (four players, and once they've come in, nobody is under the buttons)
  await expect(steve.locator(".result-table tbody tr")).toHaveCount(4);
  await expect
    .poll(async () => {
      const last = (await steve.locator(".result-table tbody tr").last().boundingBox())!;
      const buttons = (await steve.locator(".result-actions").boundingBox())!;
      return buttons.y - (last.y + last.height);
    })
    .toBeGreaterThanOrEqual(0);
  await shot(steve, "island-result");
  noErrors(steve, ...others);
});
