import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, catchCopies, copied, fits, order, phone, putAway, start, still } from "./help.ts";

test.afterEach(putAway);

// 要备的货 (T152): what the orders to be handed over need, on one list. Made-up people only.

const clean = async (page: Page, part: string) => {
  await still(page);
  expect((await new AxeBuilder({ page }).include(part).analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
};

test("the goods of every order to hand over, added up, ticked as they're ready, and more of one said when it comes", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  await order(request, id, { name: "王小美", phone: "6045550195" }, [["五常大米", 2000], ["土鸡蛋", 1000]], { note: "米要新的" });
  await order(request, id, { name: "李雷", phone: "6045550196" }, [["五常大米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.goto(`/tuan/my/orders?shop=${slug}&show=hand`);
  // (what was asked for is on its card too)
  await expect(page.locator(".wb-order", { hasText: "王小美" })).toContainText("备注：米要新的");
  const row = page.getByRole("button", { name: /^要备的货/ });
  await row.click();
  const sheet = page.getByRole("dialog", { name: "要备的货" });
  const things = sheet.locator(".prep-thing");
  await expect(things).toHaveText([/五常大米 10kg\s*3 袋/, /土鸡蛋 30 枚\s*1 盒/]);
  await expect(sheet.locator(".prep-top")).toContainText(/0\/2 样备好了\s*其中 2 单还没确认/);
  await expect(sheet.locator(".prep-asked")).toHaveText([/#1 王小美\s*米要新的/]);
  await things.first().click();
  await expect(things.first()).toHaveAttribute("aria-pressed", "true");
  await expect(sheet.locator(".prep-top")).toContainText("1/2 样备好了");
  await fits(page, "what there is to get ready");
  await clean(page, ".sheet");
  await sheet.getByRole("button", { name: "复制这张单子" }).click();
  await expect.poll(() => copied(page)).toMatch(/^【大米团（测试）】.+要备的货（2 单）\n五常大米 10kg 3 袋\n土鸡蛋 30 枚 1 盒\n\n客人的备注\n#1 王小美：米要新的$/);

  // two more bags after it was ticked: it isn't ready any more, and says why
  await order(request, id, { name: "韩梅梅", phone: "6045550197" }, [["五常大米", 2000]]);
  await page.reload();
  await row.click();
  await expect(things.first()).toHaveAttribute("aria-pressed", "false");
  await expect(things.first()).toContainText(/勾完又来了 2 袋\s*5 袋/);
  await things.first().click();
  await things.nth(1).click();
  await expect(sheet.locator(".prep-top")).toContainText("都备好了");
  await things.nth(1).click();
  await expect(sheet.locator(".prep-top")).toContainText("1/2 样备好了");
});

test("on paper: that list, and what goes into which bag, with a box to tick before each and nothing else of the page", async ({ browser, request }) => {
  const { id, slug } = await start(request, { title: "周末的团" });
  await order(request, id, { name: "王小美", phone: "6045550195" }, [["五常大米", 2000], ["土鸡蛋", 1000]], { note: "米要新的" });
  const two = await order(request, id, { name: "李雷", phone: "6045550196" }, [["五常大米", 1000]]);
  const paid = await request.post(`/tuan/api/my/orders/${two.order.code}`, { headers: as(SESSION.leader), data: { do: "paid", on: true, code: two.order.code, expectedRev: 0, expectedDue: 3800 } });
  expect(paid.ok(), await paid.text()).toBe(true);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 1280, height: 900 }, hasTouch: false, isMobile: false });
  // (the computer's own window for it can't be looked into: what's there for it is)
  await page.addInitScript(() => {
    window.print = () => Reflect.set(window, "printed", ((Reflect.get(window, "printed") as number | undefined) ?? 0) + 1);
  });
  const paper = page.locator("body > .paper");
  const printed = async () => {
    expect(await page.evaluate(() => [Reflect.get(window, "printed"), document.documentElement.hasAttribute("data-paper")])).toEqual([1, true]);
    // on the screen it isn't seen, and on paper there's nothing but it
    await expect(paper).toBeHidden();
    await page.emulateMedia({ media: "print" });
    await expect(paper).toBeVisible();
    expect(await page.evaluate(() => [...document.body.children].filter((one) => getComputedStyle(one).display !== "none").map((one) => one.className))).toEqual(["paper"]);
    const words = await paper.evaluate((one) => (one as HTMLElement).innerText.replace(/\s+/g, " ").trim());
    await page.emulateMedia({ media: null });
    await page.evaluate(() => dispatchEvent(new Event("afterprint")));
    await expect(paper).toHaveCount(0);
    expect(await page.evaluate(() => (Reflect.set(window, "printed", 0), document.documentElement.hasAttribute("data-paper")))).toBe(false);
    return words;
  };
  await page.goto(`/tuan/my/orders?shop=${slug}&show=hand`);
  await page.getByRole("button", { name: /^要备的货/ }).click();
  await page.getByRole("dialog", { name: "要备的货" }).getByRole("button", { name: "打印" }).click();
  expect(await printed()).toMatch(/^要备的货 · .+ 大米团（测试） · 2 单 .+ 打印 五常大米 10kg 3 袋 土鸡蛋 30 枚 1 盒 客人的备注 #1 王小美 米要新的$/);

  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "更多工具" }).click();
  await page.getByRole("button", { name: "分拣单" }).click();
  await page.locator(".panel").getByRole("button", { name: "打印", exact: true }).click();
  expect(await printed()).toMatch(/^自提 · 温哥华西区 大米团（测试） · 周末的团 · 2 单 .+ 打印 一共 五常大米 10kg 3 袋 土鸡蛋 30 枚 1 盒 分拣单 #1 王小美 ···· 0195 五常大米 10kg × 2 袋 土鸡蛋 30 枚 × 1 盒 备注：米要新的 未付 \$89\.50 #2 李雷 ···· 0196 五常大米 10kg × 1 袋 已付$/);
});
