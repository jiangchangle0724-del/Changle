// 订单卡 (T137): on a group buy's page an order is brief: who, what it comes to, where, what's in it and what's next in one
// row; what only matters now and then (the number itself, each line's price, undoing, its story) is under 更多.
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { SESSION } from "../accounts.ts";
import { catchCopies, copied, fits, offerOf, order, phone, putAway, start } from "./help.ts";

test.afterEach(putAway);

for (const [width, locale] of [[390, "zh-CN"], [320, "en-CA"]] as const)
  test(`an order on its group buy's page is brief, and 更多 has the rest (${width}, ${locale})`, async ({ browser, request }) => {
    const en = locale === "en-CA";
    const { id } = await start(request);
    const richmond = (await offerOf(request, id)).rules.find((rule) => rule.label === "列治文")!;
    await order(request, id, { name: "王阿姨", phone: "604-555-0134" }, [["五常大米", 2000], ["土鸡蛋", 1000]], { wechat: "wang-ayi", note: "少放点葱" });
    await order(request, id, { name: "Leo", phone: "604-555-0135" }, [["五常大米", 1000]], { how: "delivery", ruleId: richmond.id, address: "8888 No. 3 Rd, Richmond, BC V6X 2C2" });
    const page = await phone(browser, { viewport: { width, height: 800 }, locale, session: SESSION.leader });
    await catchCopies(page);
    await page.goto(`/tuan/my/t/${id}`);
    const card = (name: string) => page.locator(".order", { hasText: name });
    const more = (name: string) => card(name).getByRole("button", { name: en ? "More" : "更多", exact: true });
    await expect(page.locator(".order")).toHaveCount(2);
    await expect(card("王阿姨").locator(".order-due")).toHaveText("$89.50");
    await expect(card("王阿姨")).toContainText("少放点葱");
    // half a screen for one, or less; the ones there are fit a phone
    for (const name of ["王阿姨", "Leo"]) expect((await card(name).boundingBox())!.height, name).toBeLessThan(en ? 400 : 300);
    await fits(page, "a group buy's orders");
    expect((await new AxeBuilder({ page }).include(".orders").analyze()).violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);

    // reached at a tap: called, their WeChat copied, the address copied by tapping on it
    await expect(card("王阿姨").getByRole("link", { name: /604-555-0134$/ })).toHaveAttribute("href", "tel:+16045550134");
    await card("王阿姨").getByRole("button", { name: /wang-ayi$/ }).click();
    expect(await copied(page)).toBe("wang-ayi");
    // (订单留言, T144: who left no WeChat has a message there instead; the other's is under 更多)
    const write = (name: string) => card(name).getByRole("button", { name: en ? `Message ${name}` : `给 ${name} 留言` });
    await expect(write("Leo")).toBeVisible();
    await expect(write("王阿姨")).toHaveCount(0);
    await card("Leo").getByText("8888 No. 3 Rd").click();
    expect(await copied(page)).toBe("8888 No. 3 Rd, Richmond, BC V6X 2C2");

    // what's next, in one row with 更多; done, it says so there
    await expect(card("王阿姨")).not.toContainText("$76.00");
    await card("王阿姨").getByRole("button", { name: en ? "Mark paid $89.50" : "记为已收 $89.50" }).click();
    await expect(card("王阿姨").locator(".pick-paid")).toHaveText(en ? "Paid" : "已收款");

    // the rest: the number to read, each line's price, how it adds up, and taking a tap back
    await more("王阿姨").click();
    await expect(more("王阿姨")).toHaveAttribute("aria-expanded", "true");
    await expect(card("王阿姨").getByText("604-555-0134", { exact: true })).toBeVisible();
    await expect(write("王阿姨")).toBeVisible();
    await expect(card("王阿姨").locator(".sum-lines li").first()).toContainText("$76.00");
    await expect(card("王阿姨").locator(".sums-total")).toContainText("$89.50");
    await fits(page, "an order opened up");
    await test.info().attach("orders", { body: await page.screenshot({ scale: "css", animations: "disabled", fullPage: true }), contentType: "image/png" });
    await card("王阿姨").getByRole("button", { name: en ? "Undo payment" : "撤销收款" }).click();
    await expect(card("王阿姨").locator(".pick-paid")).toHaveCount(0);
    await more("王阿姨").click();
    await expect(card("王阿姨").locator(".sums-total")).toHaveCount(0);
  });
