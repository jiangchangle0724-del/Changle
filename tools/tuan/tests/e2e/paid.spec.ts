import { expect, test } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, fits, phone, putAway, start } from "./help.ts";

test.afterEach(putAway);

// 收款方式只有店主能改 (T171): a helper with 店铺设置 sees how the shop is paid as a buyer does, changes the rest and saves it.
test("a helper with the shop's settings sees how it's paid, can't change it, and saves the rest", async ({ browser, browserName, request }) => {
  const [session, email] = browserName === "webkit" ? [SESSION.helper2, "helper2@example.com"] : [SESSION.helper, "helper@example.com"];
  const { slug } = await start(request);
  const added = await request.post(`/tuan/api/my/shops/${slug}/helpers`, { headers: as(SESSION.leader), data: { do: "add", email, rights: ["handle", "page"] } });
  expect(added.status(), await added.text()).toBe(200);

  for (const [who, own] of [[SESSION.leader, true], [session, false]] as const) {
    const page = await phone(browser, { session: who });
    await page.goto(`/tuan/my/s/${slug}`);
    const paying = page.locator("details#shopPayPermits");
    await paying.locator("summary").click();
    await expect(paying.locator('[name="pay"]')).toHaveCount(own ? 1 : 0);
    await expect(paying.locator('[name="tax-gst"]')).toHaveCount(own ? 1 : 0);
    if (own) continue;
    await expect(paying.locator(".pay-how")).toContainText("e-Transfer: pay@example.com");
    await expect(paying.getByText("收款方式和税只有店主能改。")).toBeVisible();
    await fits(page, "a helper's settings");
    await test.info().attach("helper-paid", { body: await page.screenshot({ scale: "css" }), contentType: "image/png" });
    // (what's theirs to change is saved as ever)
    await page.locator("details#lookWords summary").click();
    await page.locator('[name="tagline"]').fill("店员改的一句");
    await page.getByRole("button", { name: "保存", exact: true }).first().click();
    await expect(page.getByText("存好了。").first()).toBeVisible();
    const shop = ((await (await request.get(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader) })).json()) as { shop: { tagline: string; pay: string } }).shop;
    expect([shop.tagline, shop.pay]).toEqual(["店员改的一句", "e-Transfer: pay@example.com\n备注里写订单号"]);
  }
});
