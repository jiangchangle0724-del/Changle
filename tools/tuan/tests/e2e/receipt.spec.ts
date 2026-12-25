import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, order, phone, putAway, sheets, start, still } from "./help.ts";

test.afterEach(putAway);

// 单子图和收据 (T149): an order as a picture, drawn on the phone. Made-up people only.

/** The picture in the sheet, once it's drawn: its dots, and how many of them aren't paper. */
async function drawn(page: Page, name: RegExp): Promise<{ width: number; height: number; inked: number }> {
  const image = page.getByRole("dialog").getByRole("img", { name });
  await expect(image).toBeVisible();
  return image.evaluate((el: HTMLImageElement) => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [el.naturalWidth, el.naturalHeight];
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(el, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let inked = 0;
    for (let at = 0; at < data.length; at += 4) if (data[at] < 200 || data[at + 1] < 200 || data[at + 2] < 200) inked++;
    return { width: canvas.width, height: canvas.height, inked };
  });
}

test("a bill to send until it's paid, then a receipt, on both sides", async ({ browser, request }) => {
  const { id } = await start(request);
  const { order: placed } = await order(request, id, { name: "王小美", phone: "6045550157" }, [["五常大米", 1000], ["土鸡蛋", 2000]]);
  const shop = await phone(browser, { session: SESSION.leader });
  await shop.goto(`/tuan/my/t/${id}?order=${placed.code}`);
  await shop.getByRole("button", { name: "单子图" }).click();
  const bill = await drawn(shop, new RegExp(`^账单 ${placed.code}$`));
  expect(bill.width).toBe(1080);
  expect(bill.height).toBeGreaterThan(1300);
  expect(bill.inked).toBeGreaterThan(20_000);
  const save = shop.getByRole("dialog", { name: "账单" }).getByRole("link", { name: "存图" });
  await expect(save).toHaveAttribute("download", `大米团（测试） ${placed.code}.png`);
  await still(shop);
  expect((await new AxeBuilder({ page: shop }).include(".sheet").analyze()).violations.map(({ id: rule }) => rule)).toEqual([]);
  await shop.keyboard.press("Escape");

  // the buyer has no receipt until the shop says it's paid
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/o/${placed.code}`);
  await buyer.fill('input[name="tail"]', "0157");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(buyer.getByRole("button", { name: "收据", exact: true })).toHaveCount(0);
  const mine = (await sheets(request, id)).orders[0];
  expect((await request.post(`/tuan/api/my/orders/${mine.code}`, { headers: as(SESSION.leader), data: { do: "paid", on: true, expectedRev: mine.rev, expectedDue: 6500 } })).ok()).toBe(true);
  await buyer.reload();
  await buyer.getByRole("button", { name: "收据", exact: true }).click();
  const receipt = await drawn(buyer, new RegExp(`^收据 ${placed.code}$`));
  // (paid for, it doesn't say how to pay)
  expect(receipt.height).toBeLessThan(bill.height);
  await shop.reload();
  await expect(shop.getByRole("button", { name: "收据图" })).toBeVisible();
});

test("an order written down with no number is sent on as a picture", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  await page.getByRole("button", { name: "记一单" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "增加 五常大米 10kg" }).click();
  await sheet.getByRole("button", { name: /^下一步/ }).click();
  await sheet.locator('input[name="who"]').fill("楼下王太");
  await sheet.getByRole("button", { name: /^记下来/ }).click();
  await page.locator(".toast").getByRole("button", { name: "发单子图" }).click();
  const [mine] = (await sheets(request, id)).orders;
  await drawn(page, new RegExp(`^账单 ${mine.code}$`));
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}\\?order=${mine.code}`));
});
