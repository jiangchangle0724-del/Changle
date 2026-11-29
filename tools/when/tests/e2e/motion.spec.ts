// Motion borrowed from Rallly and Timeful (2026-11-29): a tapped slot's sign pops in; a count on
// "everyone" that changes while the page is open rolls in from the way it went; someone who joins
// rises into "who's in". With less motion, the sign just appears and nothing moves.
import { expect, test } from "@playwright/test";
import { at, cell, join, make, phone, saved } from "./helpers";

test("a tap's sign pops in, counts roll the way they went, and someone new rises in", async ({ browser }) => {
  const host = await phone(browser);
  const { url } = await make(host, "周末火锅");
  await join(host, url, "Steve");
  await cell(host, at(0, "eve")).click();
  await expect(cell(host, at(0, "eve")).locator("svg")).toHaveCSS("animation-name", "pop");
  await saved(host);
  // opened again: what is there now is what the page opens with
  await host.reload();
  await expect(host.locator(".seg button").nth(1)).toHaveAttribute("aria-pressed", "true");
  const count = cell(host, at(0, "eve")).locator("b");
  await expect(count).toHaveText("1");
  await expect(count, "what was there when the page opened stands still").not.toHaveAttribute("data-roll");

  // someone else answers: the count rolls up, and her name rises into the list
  const may = await phone(browser);
  await join(may, url, "阿May");
  await cell(may, at(0, "eve")).click();
  await saved(may);
  await expect(count).toHaveText("2");
  await expect(count).toHaveAttribute("data-roll", "up");
  await expect(count).toHaveCSS("animation-name", "roll-up");
  await expect(host.locator(".people li").last()).toHaveAttribute("data-new", "");
  await expect(host.locator(".people li").first()).not.toHaveAttribute("data-new");

  // and down when she takes it back
  await cell(may, at(0, "eve")).click();
  await cell(may, at(0, "eve")).click();
  await saved(may);
  await expect(count).toHaveText("1");
  await expect(count).toHaveAttribute("data-roll", "down");
  // a first answer in an empty slot rolls up too
  await cell(may, at(1, "eve")).click();
  await saved(may);
  await expect(cell(host, at(1, "eve")).locator("b")).toHaveAttribute("data-roll", "up");
});

test("with less motion, a tapped slot's sign just appears and counts only fade in", async ({ browser }) => {
  const page = await phone(browser);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { url } = await make(page, "周末火锅");
  await join(page, url, "Steve");
  await cell(page, at(0, "eve")).click();
  await expect(cell(page, at(0, "eve")).locator("svg")).toHaveCSS("animation-name", "none");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--motion-shift").trim())).toBe("0px");
});
