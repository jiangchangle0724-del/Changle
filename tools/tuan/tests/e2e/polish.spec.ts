import { expect, test } from "@playwright/test";
import { vancouverDay } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, offerOf, shopOnly, still } from "./help.ts";

const name = "手工猪肉白菜水饺";

test.describe("T50 · prices and pickup filters", () => {
  let shop: string, good: string;

  test.beforeAll(async ({ request }) => {
    const { slug } = await shopOnly(request);
    shop = `/tuan/s/${slug}`;
    const api = `/tuan/api/my/shops/${slug}`;
    const saved = await request.post(api, {
      headers: as(SESSION.owner), data: { name: "月湾水饺", demo: true, tagline: "每天现包", pay: "现金" },
    });
    expect(saved.ok(), await saved.text()).toBe(true);
    const headers = as(SESSION.leader);
    const picture = await request.get("/tuan/demo/granny-dumplings.jpg");
    const large = { name: "dumplings.jpg", mimeType: "image/jpeg", buffer: await picture.body() };
    const small = { ...large, buffer: Buffer.from(JPEG_BASE64, "base64") };
    const sent = await request.post(api + "/photos", { headers, multipart: { large, small } });
    expect(sent.ok(), await sent.text()).toBe(true);
    const photo = (await sent.json()).id;
    const made = await request.post(api + "/store", { headers, data: {} });
    expect(made.ok(), await made.text()).toBe(true);
    const { id } = await made.json();
    const path = `/tuan/api/my/offers/${id}/doc`;
    const { offer } = await (await request.get(path, { headers })).json();
    const items = [name, "鲜肉包", "荷叶饭", "豆花", "米糕"].map((name, i) => ({ name, price: 1250, unit: "box", photo: i ? null : photo }));
    const opened = await request.post(path, {
      headers, data: { ...offer, open: true, items, points: [{ name: "月湾", area: "burnaby" }], rules: [] },
    });
    expect(opened.ok(), await opened.text()).toBe(true);
    good = `/tuan/t/${id}/${(await offerOf(request, id)).items[0].id}`;
  });

  for (const locale of ["zh-CN", "en-CA"]) {
    const zh = locale === "zh-CN";
    const ask = zh ? "取货时间问店家" : "Ask the shop for pickup times";

    test.describe(locale, () => {
      test.use({ locale });

      for (const [width, height] of [[390, 844], [320, 568]]) {
        test(`pictured good above the dock at ${width}×${height}`, async ({ page }, info) => {
          await page.setViewportSize({ width, height });
          await page.goto(good);
          await expect(page.locator(".detail-name")).toHaveText(name);
          await expect(page.locator(".detail-price")).toContainText("$12.50");
          await expect(page.locator(".dock .detail-add")).toBeVisible();
          await page.locator(".detail-photo").evaluate(img => (img as HTMLImageElement).decode());
          await page.evaluate(() => document.fonts.ready);
          await still(page);
          await page.screenshot({ path: info.outputPath(`good-${locale}-${width}.png`), scale: "css" });
          const dock = await page.locator(".dock").boundingBox();
          expect(dock!.y + dock!.height).toBeLessThanOrEqual(height);
          for (const selector of [".detail-name", ".detail-price"]) {
            const box = await page.locator(selector).boundingBox();
            expect.soft(box!.y, selector).toBeGreaterThanOrEqual(0);
            expect.soft(box!.y + box!.height, selector).toBeLessThanOrEqual(dock!.y);
          }
          await expect(page.locator(".home-kinds")).toHaveCount(0);
          await expect(page.locator(".detail-info")).toContainText(ask);
        });
      }

      test("a standing shop without a plan asks for times before and after choosing a day", async ({ page }) => {
        await page.goto(shop);
        const tile = page.locator(".good-cell", { hasText: name });
        await expect(tile).toBeVisible();
        await expect(page.locator(".slip-when")).toHaveText(ask);
        await expect(page.locator(".home-kinds")).toHaveCount(0);
        // (tomorrow, picked on home)
        await page.evaluate((day) => localStorage.setItem("tuan.pickup", JSON.stringify({ day })), vancouverDay(Date.now() + 86_400_000));
        await page.goto(shop);
        await expect(page.locator(".shop-part .home-kinds .tab")).toHaveAttribute("aria-pressed", "true");
        await expect(page.locator(".shop-head .home-kinds")).toHaveCount(0);
        await expect(page.locator(".slip-when")).toHaveText(ask);
        await tile.locator("a.good").click();
        await expect(page.locator(".slip-when")).toHaveText(ask);
        await expect(page.locator(".home-kinds")).toHaveCount(0);
      });

      test("a shop found without 子 can clear a filter that hides all its goods", async ({ page }) => {
        await page.goto("/tuan/?q=水饺子");
        await expect(page.locator(`a.kept-card[href="${shop}"]`)).toBeVisible();
        await page.getByRole("button", { name: zh ? "任何区域" : "Any area" }).click();
        await page.getByRole("dialog").getByRole("button", { name: zh ? "列治文" : "Richmond" }).click();
        await page.goto(shop);
        await expect(page.getByRole("button", { name: zh ? "列治文" : "Richmond" })).toHaveAttribute("aria-pressed", "true");
        await expect(page.locator(".good-cell")).toHaveCount(0);
        await page.goto(good);
        await expect(page.locator(".detail-info > .hint").first()).toHaveText(zh ? "没有符合条件的商品，换个条件试试。" : "No goods match. Try changing your filters.");
        await page.goto(shop);
        await page.getByRole("button", { name: zh ? "清除" : "Clear", exact: true }).click();
        await expect(page.locator(".good-cell", { hasText: name })).toBeVisible();
      });
    });
  }
});
