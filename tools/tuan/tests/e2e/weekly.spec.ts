import { expect, test } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { catchCopies, copied, fits, phone, putAway, start } from "./help.ts";

test.afterEach(putAway);

test("the owner can save a weekly cover and posters and copy the edited post", async ({ browser, request }) => {
  // Other specs share this home. Close soon so this particular buy makes the first eight.
  const buy = "周末新米团 · 合集专场";
  await start(request, { title: buy, closesAt: Date.now() + 3_600_000 });
  const page = await phone(browser, { session: SESSION.owner });
  await catchCopies(page);
  await page.goto("/tuan/my");
  await page.getByRole("link", { name: "每周好物合集" }).click();
  await expect(page).toHaveURL(/\/tuan\/my\/owner\/weekly$/);
  const pics = page.locator(".poster-img");
  await expect(pics.nth(1)).toBeVisible({ timeout: 30_000 });
  await expect(pics.first()).toHaveAttribute("alt", "本周温村好物");
  await expect.poll(() => pics.evaluateAll((images: HTMLImageElement[]) =>
    images.every((image) => image.complete && image.naturalWidth === 1080 && image.naturalHeight === 1440),
  )).toBe(true);
  await expect(page.getByRole("link", { name: "保存图片" })).toHaveCount(await pics.count());
  const title = page.getByRole("textbox", { name: /标题/ });
  expect([...(await title.inputValue())].length).toBeLessThanOrEqual(20);
  const body = page.getByRole("textbox", { name: /正文/ });
  const text = await body.inputValue();
  expect(text).toContain(buy);
  expect(text).toContain("#温村好物");
  // (the site's address as words, once: searching 温村好物 found nothing, Steve 2026-12-13; nothing else that leads away)
  expect(text).toContain("浏览器打开 changle.ca/tuan，搜店名就能下单");
  expect(text.replace("changle.ca/tuan", "")).not.toMatch(/http|changle\.ca|温哥华西区|rice-test|pay@example/);
  await fits(page, "weekly roundup");
  await body.fill(text + "\n周五见！");
  await page.getByRole("button", { name: "复制正文" }).click();
  expect(await copied(page)).toBe(text + "\n周五见！");
});

test("a shop leader cannot open the owner's weekly roundup", async ({ browser }) => {
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto("/tuan/my/owner/weekly");
  await expect(page.getByText("只有站长能用这一页。")).toBeVisible();
  await expect(page.locator(".poster-img")).toHaveCount(0);
});
