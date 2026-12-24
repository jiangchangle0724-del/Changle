// 一次加好照片 (T132): a merchant's goods without a photo, all given theirs in one place, from 商品 and from 推上首页: the ones
// picked go to them in order, two change places with a tap on each, and they're on the shop's page. Made-up shops only.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { SESSION } from "../accounts.ts";
import { fits, phone, pictures, putAway, shopOf, word } from "./help.ts";

test.afterEach(putAway);
const sheet = (page: Page) => page.getByRole("dialog", { name: "加照片" });
const put = (page: Page) => sheet(page).locator(".paste-pic img[src*='/img/']");
const bare = { photo: null };

for (const width of [320, 390])
  test(`three goods get their photos at once at ${width}, two of them swapped, one closed by mistake; then there's nothing to add`, async ({ browser, request }) => {
    const w = word();
    const names = [`手串 ${w}`, `项链 ${w}`, `耳环 ${w}`];
    const { slug } = await shopOf(request, "handmade", [...names, `戒指 ${w}`], { 0: bare, 1: bare, 2: bare });
    const page = await phone(browser, { viewport: { width, height: 800 }, session: SESSION.leader });
    await page.goto(`/tuan/my/goods?shop=${slug}`);
    const chore = page.getByRole("button", { name: "3 样还没有照片" });
    await expect(chore).toBeVisible();
    // (its drawing, its words and its arrow side by side)
    const [drawing, words, arrow] = await chore.evaluate((el) => [...el.children].map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
    expect(drawing.right).toBeLessThanOrEqual(words.left);
    expect(words.right).toBeLessThanOrEqual(arrow.left);
    await chore.click();
    await expect(sheet(page).locator(".pic-name")).toHaveText(names);
    await fits(page, "加照片");
    expect((await new AxeBuilder({ page }).include(".sheet").analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
    // two picked together go to the first two; the third gets its own
    await sheet(page).locator('input[name="pictures"]').setInputFiles(pictures(2));
    await expect(put(page)).toHaveCount(2);
    await expect(sheet(page).getByRole("button", { name: "存好这 2 张" })).toBeVisible();
    // (closed by mistake: what was picked is there as it's opened again)
    await sheet(page).getByRole("button", { name: "关闭" }).click();
    await expect(sheet(page)).toHaveCount(0);
    await page.getByRole("button", { name: "3 样还没有照片" }).click();
    await expect(put(page)).toHaveCount(2);
    await sheet(page).getByLabel(`给耳环 ${w}放照片`).setInputFiles(pictures(3).slice(2));
    await expect(put(page)).toHaveCount(3);
    const [first, second] = [await put(page).nth(0).getAttribute("src"), await put(page).nth(1).getAttribute("src")];
    expect(first).not.toBe(second);
    await sheet(page).getByRole("button", { name: `手串 ${w}的照片` }).click();
    await expect(sheet(page).getByText("点另一样，两张照片就对调")).toBeVisible();
    await fits(page, "加照片, one tapped");
    await sheet(page).getByRole("button", { name: `照片换到项链 ${w}` }).click();
    await expect(put(page).nth(0)).toHaveAttribute("src", second!);
    await expect(put(page).nth(1)).toHaveAttribute("src", first!);
    await sheet(page).getByRole("button", { name: "存好这 3 张" }).click();
    await expect(page.locator(".toast")).toHaveText("3 样有照片了");
    await expect(page.getByRole("button", { name: /样还没有照片/ })).toHaveCount(0);
    // on the shop's page, each its own
    await page.goto(`/tuan/s/${slug}`);
    const good = (name: string) => page.locator(".good-cell", { hasText: name }).locator(".good-pic img, .item-photo img").first();
    const idOf = (src: string | null) => /[0-9a-f]{32}/.exec(src ?? "")?.[0];
    expect(idOf(await good(names[0]).getAttribute("src"))).toBe(idOf(second));
    expect(idOf(await good(names[1]).getAttribute("src"))).toBe(idOf(first));
  });

test("推上首页 with nothing it can put there leads straight to adding photos", async ({ browser, request }) => {
  const w = word();
  const { slug } = await shopOf(request, "handmade", [`手串 ${w}`], { 0: bare });
  const page = await phone(browser, { viewport: { width: 390, height: 844 }, session: SESSION.leader });
  await page.goto(`/tuan/my/s/${slug}/top`);
  await page.getByRole("link", { name: "去加照片" }).click();
  await expect(sheet(page).locator(".pic-name")).toHaveText([`手串 ${w}`]);
  await expect(page).toHaveURL("/tuan/my/goods");
});
