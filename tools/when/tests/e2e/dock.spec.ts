// 底部的最佳时间 (2026-12-02): the best time so far stays at the bottom of the window while the grid is
// in view and the best three aren't, and changes as answers come in, this phone's own included.
import { expect, test } from "@playwright/test";
import { at, cell, join, make, phone, saved } from "./helpers";

test("the best time so far follows the grid, changes as people answer, and leads to the best three", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  await join(host, url, "Steve");
  const dock = host.locator(".dock");
  // nobody has answered: no best time, no dock
  await expect(dock).toHaveCount(0);
  await cell(host, at(0, "eve")).click();
  await saved(host);
  await host.locator(".grid").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await expect(dock).toHaveAttribute("data-shown", "");
  await expect(dock).toContainText("现在最好");
  await expect(dock.locator(".dock-count")).toHaveText("1/1");

  // someone else answers; the host's own taps move it too, and when everyone can make it, it says so
  const guest = await phone(browser);
  await join(guest, url, "阿May");
  await cell(guest, at(1, "eve")).click();
  await saved(guest);
  await expect(dock.locator(".dock-count")).toHaveText("1/2");
  await cell(host, at(1, "eve")).click();
  await expect(dock.locator(".dock-count")).toHaveText("2/2");
  await expect(dock).toContainText("大家都有空");
  await expect(dock.locator(".dock-btn")).toHaveAttribute("data-all", "");

  // "undo" comes up above it, not over it
  await host.locator(".quick button").filter({ hasText: "晚上都行" }).click();
  await host.locator(".grid").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await expect(dock).toHaveAttribute("data-shown", "");
  await expect(host.locator("html")).toHaveAttribute("data-dock", "");
  // (measured once both have come in)
  await host.locator(".dock, .toast").evaluateAll((els) => Promise.all(els.flatMap((el) => el.getAnimations({ subtree: true }).map((a) => a.finished))));
  const [toast, bar] = [await host.locator(".toast").boundingBox(), await dock.locator(".dock-btn").boundingBox()];
  expect(toast!.y + toast!.height).toBeLessThanOrEqual(bar!.y);
  await host.locator(".toast .link-btn").click();
  await saved(host);

  // a tap brings the best three into view, and the dock steps aside
  await dock.locator(".dock-btn").click();
  await expect(host.locator(".best")).toBeInViewport();
  await expect(dock).not.toHaveAttribute("data-shown", "");
  // not over a sheet
  await host.locator(".grid").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await expect(dock).toHaveAttribute("data-shown", "");
  await host.locator(".quick-say").click();
  await expect(dock).not.toHaveAttribute("data-shown", "");
  // (once the sheet is ready: it takes Escape from when its field has focus)
  await expect(host.locator(".sheet textarea")).toBeFocused();
  await host.keyboard.press("Escape");
  await expect(host.locator(".sheet")).toHaveCount(0);
  // (closing a sheet may bring the button that opened it back into view: look at the grid again)
  await host.locator(".grid").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await expect(dock).toHaveAttribute("data-shown", "");
  // once the time is set, the top of the page says it: no dock
  await host.locator(".best .btn-primary").first().click();
  await expect(host.locator(".set")).toBeVisible();
  await expect(dock).toHaveCount(0);
});
