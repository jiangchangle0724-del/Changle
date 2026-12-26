import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { encode } from "uqr";
import { SESSION } from "../accounts.ts";
import { catchCopies, copied, fits, phone, putAway, shopOf, shopOnly, start, still, WECHAT } from "./help.ts";

test.afterEach(putAway);

// 发朋友圈 (T181): a group buy's or a shop's pictures for WeChat's Moments, and the words with them. Made-up goods only.

/** The code on it is `link`'s, dot for dot (its place is squares.ts's). */
async function opens(image: Locator, link: string): Promise<void> {
  const { size, data } = encode(link, { ecc: "M", border: 0 });
  const seen = await image.evaluate((el: HTMLImageElement, size) => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [el.naturalWidth, el.naturalHeight];
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(el, 0, 0);
    const [side, dot] = [500, Math.floor(500 / size)];
    const [x, y] = [(1080 - side) / 2 + Math.floor((side - dot * size) / 2), 256 + Math.floor((side - dot * size) / 2)];
    const dark = (row: number, col: number) => ctx.getImageData(x + col * dot + (dot >> 1), y + row * dot + (dot >> 1), 1, 1).data[0] < 128;
    return { width: canvas.width, height: canvas.height, code: Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) => dark(row, col))) };
  }, size);
  expect([seen.width, seen.height]).toEqual([1080, 1080]);
  expect(seen.code).toEqual(data);
}
/** All of them drawn: what each says it is, first to last. */
async function pictures(sheet: Locator, names: string[]): Promise<Locator> {
  const all = sheet.locator(".nine img");
  await expect(all).toHaveCount(names.length, { timeout: 20_000 });
  expect(await all.evaluateAll((every) => every.map((one) => (one as HTMLImageElement).alt))).toEqual(names.map((name, n) => `第 ${n + 1} 张：${name}`));
  return all;
}
const sends = (page: Page) =>
  page.addInitScript(() => {
    const sent: unknown[] = [];
    Object.assign(window, { sent });
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
    Object.defineProperty(navigator, "share", { configurable: true, value: async ({ files }: ShareData) => void sent.push(files!.map((file) => [file.name, file.type, file.size > 10_000])) });
  });

test("a group buy as a post: a picture of each good, the code last, and its words; another choice, other pictures", async ({ browser, request, baseURL }) => {
  const { id } = await start(request, { items: [{ name: "巴斯克", variant: "6 寸", unit: "each", price: 3500 }, { name: "巴斯克", variant: "8 寸", unit: "each", price: 5200 }, { name: "蛋挞", unit: "box", price: 1200 }] });
  const page = await phone(browser, { session: SESSION.leader });
  await sends(page);
  await catchCopies(page);
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "发朋友圈" }).click();
  const sheet = page.getByRole("dialog", { name: "发朋友圈" });
  const all = await pictures(sheet, ["巴斯克", "蛋挞", "下单的码"]);
  await opens(all.last(), `${baseURL}/tuan/t/${id}?from=poster`);
  // (in one go, numbered in their order)
  await sheet.getByRole("button", { name: "发送 3 张图" }).click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "sent"))).toEqual([["1 巴斯克.jpg", "2 蛋挞.jpg", "3 下单的码.jpg"].map((name) => [name, "image/jpeg", true])]);
  await sheet.getByRole("button", { name: "复制文字" }).click();
  const words = ((await copied(page)) ?? "").split("\n");
  expect(words.slice(0, 3)).toEqual(["本周大米团 · 周五到货 · 大米团（测试）", "🍰 巴斯克 $35 起 / 个", "🍮 蛋挞 $12 / 盒"]);
  expect(words.slice(-2)).toEqual(["长按图里的码就能下单", `${baseURL}/tuan/t/${id}`]);
  // one good alone: how to order fills the row; the last one chosen stays
  const which = sheet.getByRole("group", { name: "放哪几样，最多 8 样" }).getByRole("button");
  await which.nth(0).click();
  await pictures(sheet, ["蛋挞", "怎么买", "下单的码"]);
  await expect(which.nth(1)).toBeDisabled();
  // (words of the merchant's own are left as they are)
  await sheet.getByRole("textbox", { name: "文字" }).fill("周五到货，手慢无");
  await which.nth(0).click();
  await pictures(sheet, ["巴斯克", "蛋挞", "下单的码"]);
  await sheet.getByRole("button", { name: "复制文字" }).click();
  expect(await copied(page)).toBe("周五到货，手慢无");
});

test("a shop's: eight goods round the code, any of them changed for another; in WeChat, a long press each", async ({ browser, request, baseURL }) => {
  const names = ["水饺", "馄饨", "包子", "烧卖", "锅贴", "花卷", "春卷", "粽子", "汤圆"];
  const { slug } = await shopOf(request, "kitchen", names);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 320, height: 700 }, userAgent: WECHAT });
  await page.goto(`/tuan/my/shop?shop=${slug}`);
  await page.getByRole("button", { name: "发朋友圈" }).click();
  const sheet = page.getByRole("dialog", { name: "发朋友圈" });
  const nine = (goods: string[]) => [...goods.slice(0, 4), "下单的码", ...goods.slice(4)];
  const all = await pictures(sheet, nine(names.slice(0, 8)));
  await opens(all.nth(4), `${baseURL}/tuan/s/${slug}?from=poster`);
  await expect(sheet).toContainText("微信里要一张一张长按保存。");
  await expect(sheet.getByRole("button", { name: /张图$/ })).toHaveCount(0);
  await still(page);
  await fits(page, "nine pictures");
  expect((await new AxeBuilder({ page }).include(".sheet").analyze()).violations.map(({ id: rule }) => rule)).toEqual([]);
  // eight is as many as go with the code: one makes room for another
  const which = sheet.getByRole("group", { name: "放哪几样，最多 8 样" }).getByRole("button");
  await expect(which.nth(8)).toBeDisabled();
  await which.nth(1).click();
  await which.nth(8).click();
  await pictures(sheet, nine(names.filter((name) => name !== "馄饨")));
});

test("on a computer they're kept one after another; a shop with nothing up yet is told what to do first", async ({ browser, request }) => {
  const { id } = await start(request);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 1280, height: 860 } });
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "发朋友圈" }).click();
  const sheet = page.getByRole("dialog", { name: "发朋友圈" });
  const save = sheet.getByRole("button", { name: /^保存 \d 张图$/ });
  await expect(save).toBeEnabled({ timeout: 20_000 });
  const many = Number(/\d/.exec((await save.textContent()) ?? "")![0]);
  const kept: string[] = [];
  page.on("download", (file) => kept.push(file.suggestedFilename()));
  await save.click();
  await expect.poll(() => kept.length, { timeout: 15_000 }).toBe(many);
  // (numbered in their order; some browsers put a "_" where the name has a space)
  expect(kept.map((name) => /^\d+/.exec(name)?.[0])).toEqual(Array.from({ length: many }, (_, n) => String(n + 1)));
  const { slug } = await shopOnly(request);
  await page.goto(`/tuan/my/shop?shop=${slug}`);
  await page.getByRole("button", { name: "发朋友圈" }).click();
  await expect(sheet).toContainText("店里还没有东西可以发。");
  await expect(sheet.getByRole("link", { name: "去上商品" })).toHaveAttribute("href", "/tuan/my/goods");
});
