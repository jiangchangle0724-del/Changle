// 开店 (/tuan/sell), for whoever might open a shop: its films one at a time in the reader's language,
// played a piece at a time; the way in to apply (at the top, following the page down, at the end);
// and the ways to it from home and from a shop's page.
import { expect, test } from "@playwright/test";
import { fits, phone, putAway, start } from "./help.ts";

test.afterEach(putAway);

test("开店: the films one at a time in the reader's language, the questions, and the way in at the top, following down and at the end", async ({ browser }) => {
  const page = await phone(browser);
  await page.goto("/tuan/sell");
  await expect(page).toHaveTitle("开一家自己的小店 · 温村好物");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("在温村，开一家自己的小店");
  await expect(page.getByRole("link", { name: "免费开店" }).first()).toHaveAttribute("href", "/tuan/my/apply");

  // the first film picked, its first picture shown, nothing of it downloaded before it's played
  const video = page.locator(".sell-video");
  await expect(page.getByRole("button", { name: "一分钟开团", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(video).toHaveAttribute("src", /^\/tuan\/assets\/media\/open-zh-[A-Z0-9]+\.mp4$/);
  await expect(video).toHaveAttribute("poster", /^\/tuan\/assets\/media\/open-zh-[A-Z0-9]+\.jpg$/);
  await expect(video).toHaveAttribute("preload", "none");
  await expect(page.getByRole("button", { name: "播放「一分钟开团」" })).toBeVisible();
  await fits(page, "开店");

  // another picked: its film, its words
  await page.getByRole("button", { name: "卖出第一单", exact: true }).click();
  await expect(page.getByRole("button", { name: "卖出第一单", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(video).toHaveAttribute("src", /\/first-zh-[A-Z0-9]+\.mp4$/);
  await expect(page.getByText("邻居点开链接下单")).toBeVisible();
  // …which a phone plays a piece at a time (an iPhone asks for the first two bytes first)
  const film = (await video.getAttribute("src"))!;
  const piece = await page.request.get(film, { headers: { range: "bytes=0-1" } });
  expect(piece.status()).toBe(206);
  expect(piece.headers()["content-range"]).toMatch(/^bytes 0-1\/\d+$/);
  expect(piece.headers()["content-type"]).toBe("video/mp4");
  expect((await piece.body()).length).toBe(2);
  const picture = await page.request.get((await video.getAttribute("poster"))!);
  expect(picture.headers()["content-type"]).toBe("image/jpeg");

  // a post as it comes out, its pictures fetched once it's near; what else comes with a shop folded away
  const post = page.locator(".sell-post img");
  await expect(post).toHaveAttribute("loading", "lazy");
  await post.scrollIntoViewIfNeeded();
  await expect.poll(() => post.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(1000);
  await expect(page.getByText("店员账号、取货码、送货和邮寄")).toBeHidden();
  await page.getByText("还有 6 样").click();
  await expect(page.getByText("店员账号、取货码、送货和邮寄")).toBeVisible();

  // a question opened
  await page.getByText("开店要交钱吗？").click();
  await expect(page.getByText("现在开店免费，订单也不抽成。")).toBeVisible();

  // the way in follows the page down once the first has gone by, and gives way to the last one
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.locator(".sell-dock")).toHaveCount(0);
  await page.locator(".sell-money").scrollIntoViewIfNeeded();
  await expect(page.locator(".sell-dock")).toBeVisible();
  await expect(page.locator(".sell-dock").getByRole("link", { name: "免费开店" })).toHaveAttribute("href", "/tuan/my/apply");
  await page.locator(".sell-end").scrollIntoViewIfNeeded();
  await expect(page.locator(".sell-dock")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "已经有店了？去商家后台" })).toHaveAttribute("href", "/tuan/my");
  await fits(page, "开店, at its end");

  // in English: the English words and films, the same one picked
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Open a shop of your own");
  await expect(page.getByRole("button", { name: "First sale", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(video).toHaveAttribute("src", /\/first-en-[A-Z0-9]+\.mp4$/);
  await page.evaluate(() => scrollTo(0, 0));
  await fits(page, "开店 in English");
});

test("开店's ways in: 商家's call to merchants, and the line under a shop's page", async ({ browser, request }) => {
  const at = await start(request);
  const page = await phone(browser);
  await page.goto("/tuan/shops");
  await expect(page.getByRole("link", { name: "看看怎么开店" })).toHaveAttribute("href", "/tuan/sell");
  await page.goto(`/tuan/s/${at.slug}`);
  await expect(page.getByRole("link", { name: "想开一家自己的小店？温村好物不抽成" })).toHaveAttribute("href", "/tuan/sell");
  await page.getByRole("link", { name: "想开一家自己的小店？温村好物不抽成" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("在温村，开一家自己的小店");
});
