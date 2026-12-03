// 电脑上两栏 (2026-12-03): from 720 wide, the grid has the left and the best three stand beside it,
// staying in view as the grid scrolls by, so there's no bar at the bottom. A phone is one column.
import { expect, test } from "@playwright/test";
import { at, cell, join, make, phone } from "./helpers";

test("on a computer the best three stand beside the grid and stay in view; there's no bar at the bottom", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  await join(host, url, "老张");
  await cell(host, at(3, "eve")).click();

  const wide = await phone(browser, { viewport: { width: 1280, height: 720 } });
  await join(wide, url, "阿May");
  await cell(wide, at(3, "eve")).click();
  const grid = (await wide.locator(".grid").boundingBox())!;
  const best = wide.locator(".event-best");
  const box = (await best.boundingBox())!;
  expect(box.x).toBeGreaterThan(grid.x + grid.width);
  expect(box.y).toBeLessThan(grid.y);
  await expect(best.locator(".best li").first()).toContainText("2 个人里 2 个有空");

  // scrolled down the grid, they're still there, at the top
  await wide.locator(".grid-row").last().scrollIntoViewIfNeeded();
  await wide.evaluate(() => scrollBy(0, 200));
  await expect(best).toBeInViewport({ ratio: 1 });
  expect((await best.boundingBox())!.y).toBeLessThan(40);
  await expect(wide.locator("html")).not.toHaveAttribute("data-dock", "");
  expect(await wide.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // a tablet held upright has two columns too, the grid still wide enough
  await wide.setViewportSize({ width: 768, height: 1024 });
  const narrow = (await wide.locator(".grid").boundingBox())!;
  expect((await best.boundingBox())!.x).toBeGreaterThan(narrow.x + narrow.width);
  expect(narrow.width).toBeGreaterThan(380);
});

test("on a phone the best three are under the grid, as ever", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  const grid = (await host.locator(".grid").boundingBox())!;
  expect((await host.locator(".event-best").boundingBox())!.y).toBeGreaterThan(grid.y + grid.height);
});
