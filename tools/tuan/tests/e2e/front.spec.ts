import { expect, test } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, catchCopies, copied, fits, order, phone, putAway, shopOnly, storeOf, typeWho } from "./help.ts";

test.afterEach(putAway);

// T143: a shop has one front, its own page. What its people send, a friend's link and the way back from an order all go there;
// they used to open another page of the same goods.
test("a friend's link opens the shop's page and says whose it is; their order counts for whoever sent it, and both go back to the shop", async ({ browser, request, baseURL }) => {
  const { slug } = await shopOnly(request);
  const store = await storeOf(request, slug);
  const saved = await request.post(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader), data: { changed: ["invite"], invite: { off: 500, min: 3000, days: 14 } } });
  expect(saved.ok(), await saved.text()).toBe(true);
  const mine = await order(request, store, { name: "王小美", phone: "604 555 0161" }, [["五常大米", 1000]]);
  const buyer = await phone(browser);
  await catchCopies(buyer);
  await buyer.goto(`/tuan/o/${mine.order.code}`);
  await buyer.fill('input[name="tail"]', "0161");
  await buyer.getByRole("button", { name: "打开" }).click();
  const panel = buyer.locator(".invite");
  await expect(panel.getByRole("heading", { name: "邀请朋友逛这家店" })).toBeVisible();
  await panel.getByRole("button", { name: "发给朋友" }).click();
  await buyer.getByRole("dialog", { name: "分享给朋友" }).getByRole("button", { name: "复制链接" }).click();
  const link = `${baseURL}/tuan/s/${slug}?from=${mine.order.ref}`;
  expect(await copied(buyer)).toBe(link);
  await expect(buyer.getByRole("link", { name: "回到店里" })).toHaveAttribute("href", `/tuan/s/${slug}`);

  const friend = await phone(browser);
  // (who sent them is asked for after the page is there: its place is kept, and nothing moves as it comes)
  let answer!: () => void;
  const held = new Promise<void>((go) => (answer = go));
  await friend.route("**/invites/*", async (route) => {
    await held;
    await route.continue();
  });
  await friend.goto(link);
  await expect(friend.locator(".shop-head h1")).toBeVisible();
  await expect(friend.locator(".invite-from")).toBeVisible();
  const first = async () => (await friend.locator(".good-cell").first().boundingBox())!.y;
  const before = await first();
  answer();
  await expect(friend.locator(".invite-from")).toContainText("王*美 推荐你来这家店");
  expect(Math.abs((await first()) - before)).toBeLessThan(1);
  await fits(friend, "a shop opened from a friend's link");
  await friend.locator(".good-cell", { hasText: "东北珍珠米" }).first().getByRole("button", { name: /^加/ }).click();
  await friend.locator(".dock").getByRole("link", { name: "去结算" }).click();
  await friend.locator(".choice", { hasText: "大学区" }).click();
  await typeWho(friend, "李雷", "604 555 0162");
  await friend.locator('form.page button[type="submit"]').click();
  await expect(friend).toHaveURL(/\/tuan\/o\/[A-Z0-9]+/);
  await expect(friend.locator(".invite")).toContainText("是 王*美 推荐你来的");
  await buyer.reload();
  await expect(panel.locator(".invite-line")).toHaveText("李* 从你的链接下单了");
  // the one it's from sees nothing about it on their own phone
  await buyer.goto(link);
  await expect(buyer.locator(".shop-head h1")).toBeVisible();
  await expect(buyer.locator(".invite-from")).toHaveCount(0);

  // what the shop's people send is the shop's page too
  const merchant = await phone(browser, { session: SESSION.leader });
  await catchCopies(merchant);
  await merchant.goto(`/tuan/my/t/${store}`);
  await merchant.getByRole("button", { name: "更多工具" }).click();
  await merchant.locator(".acts").getByRole("button", { name: "复制链接" }).click();
  expect(await copied(merchant)).toBe(`${baseURL}/tuan/s/${slug}`);
  await expect(merchant.locator(".acts").getByRole("link", { name: "看店铺主页" })).toHaveAttribute("href", `/tuan/s/${slug}`);
});
