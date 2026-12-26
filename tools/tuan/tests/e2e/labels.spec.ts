import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { fits, order, phone, putAway, start, still } from "./help.ts";

test.afterEach(putAway);

// 袋子标签 (T142): one label for each order, on the paper a merchant has, as a PDF to print.

/** Every word a page draws in a picture, in the order it's drawn. */
const drawn = (page: Page) => page.evaluate(() => (window as unknown as { drawn: string[] }).drawn.splice(0));
async function merchantOf(browser: Parameters<typeof phone>[0], more: Parameters<typeof phone>[1] = {}): Promise<Page> {
  const merchant = await phone(browser, { session: SESSION.leader, ...more });
  await merchant.addInitScript(() => {
    const said: string[] = ((window as unknown as { drawn: string[] }).drawn = []);
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args: Parameters<typeof fill>) {
      said.push(args[0]);
      return fill.apply(this, args);
    };
  });
  return merchant;
}
/** The PDF it saves: its name, and what the file says of itself. */
async function saved(page: Page): Promise<{ name: string; text: string }> {
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: /^(存成 PDF 去打印|再存一次 PDF)/ }).click();
  const file = await waiting;
  return { name: file.suggestedFilename(), text: (await readFile((await file.path())!)).toString("latin1") };
}

test("the labels of a pickup point, or of them all: number, name, what's owed, where, what's in the bag and the note; on a sheet of ten, plain paper, or one each", async ({ browser, request }) => {
  const { id } = await start(request);
  await order(request, id, { name: "王小美", phone: "604 555 0101" }, [["五常大米", 1000], ["土鸡蛋", 2000]], { note: "鸡蛋放上面\n到了发微信" });
  await order(request, id, { name: "李先生", phone: "604 555 0102" }, [["手切羊肉片", 1500]]);
  const { points } = (await (await request.get(`/tuan/api/offers/${id}`)).json()) as { points: { id: string; name: string }[] };
  await order(request, id, { name: "Emily", phone: "604 555 0103" }, [["黄小米", 1000]], { pickupId: points[2].id });
  const merchant = await merchantOf(browser);
  await merchant.goto(`/tuan/my/t/${id}`);
  await merchant.getByRole("button", { name: "更多工具" }).click();
  await merchant.getByRole("button", { name: "分拣单" }).click();
  await merchant.locator(".panel").getByRole("button", { name: "打印标签" }).click();
  const sheet = merchant.getByRole("dialog", { name: "打印袋子标签" });
  await expect(sheet.getByRole("button", { name: "这一处 · 2 张" })).toHaveAttribute("aria-pressed", "true");
  await expect(sheet.locator(".poster-img")).toBeVisible();
  const words = (await drawn(merchant)).join("|");
  for (const one of ["王小美", "0101", "未付 $65", "自提 · 温哥华西区 · 周五 4–7pm", "五常大米 10kg", "× 1 袋", "土鸡蛋 30 枚", "× 2 盒", "备注：鸡蛋放上面 到了发微信", "李先生", "待称重", "手切羊肉片", "× 1.5 lb"]) expect(words).toContain(one);
  expect(words).not.toContain("Emily");
  // (nothing but the end of a number: a bag stands where anyone reads it)
  expect(words).not.toMatch(/604|555/);
  await still(merchant);
  await fits(merchant, "the labels' sheet");
  expect((await new AxeBuilder({ page: merchant }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map(({ id: rule, nodes }) => `${rule}: ${nodes[0].html.slice(0, 120)}`)).toEqual([]);
  // all of them, on one Letter page
  await sheet.getByRole("button", { name: "全部 · 3 张" }).click();
  await expect(sheet.getByRole("button", { name: "存成 PDF 去打印（共 1 页）" })).toBeVisible();
  const ten = await saved(merchant);
  expect(ten.name).toMatch(/袋子标签\.pdf$/);
  expect(ten.text).toContain("/Count 1 ");
  expect(ten.text).toContain("/MediaBox [0 0 612 792]");
  // the last page's worth used up already: they go over to another
  for (let n = 0; n < 8; n++) await sheet.getByRole("button", { name: "多一张" }).click();
  await expect(sheet.getByRole("button", { name: "存成 PDF 去打印（共 2 页）" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "第 2 页" })).toBeVisible();
  // a label printer: a page each, 4 by 6 inches; kept for next time
  await sheet.getByText("标签机，一单一张").click();
  await expect(sheet.getByRole("button", { name: "存成 PDF 去打印（共 3 页）" })).toBeVisible();
  const each = await saved(merchant);
  expect(each.text).toContain("/Count 3 ");
  expect(each.text.match(/\/MediaBox \[0 0 288 432\]/g)).toHaveLength(3);
  await merchant.goto(`/tuan/my/t/${id}`);
  const tools = merchant.getByRole("button", { name: "更多工具" });
  await expect(tools).toBeVisible();
  if ((await tools.getAttribute("aria-expanded")) === "false") await tools.click();
  await merchant.locator(".acts").getByRole("button", { name: "打印标签" }).click();
  await expect(sheet.locator('input[name="paper"]').nth(2)).toBeChecked();
});

test("in WeChat, which keeps no files, a page at a time as a picture; at 320 px in English; what's handed over needs no label", async ({ browser, request }) => {
  const { id } = await start(request);
  await order(request, id, { name: "王小美", phone: "604 555 0101" }, [["五常大米", 1000]]);
  const gone = (await order(request, id, { name: "李先生", phone: "604 555 0102" }, [["土鸡蛋", 1000]])).order.code;
  const handed = await request.post(`/tuan/api/my/orders/${gone}`, { headers: { authorization: `Bearer ${SESSION.leader}` }, data: { do: "picked", on: true } });
  expect(handed.ok(), await handed.text()).toBe(true);
  const merchant = await merchantOf(browser, { viewport: { width: 320, height: 640 }, locale: "en-CA", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50" });
  await merchant.addInitScript(() => localStorage.setItem("tuan.lang", "en"));
  await merchant.goto(`/tuan/my/t/${id}`);
  await merchant.getByRole("button", { name: "More tools" }).click();
  await merchant.locator(".acts").getByRole("button", { name: "Print labels" }).click();
  const sheet = merchant.getByRole("dialog", { name: "Print bag labels" });
  await expect(sheet.locator(".poster-img")).toBeVisible();
  const words = (await drawn(merchant)).join("|");
  expect(words).toContain("Owes $38");
  expect(words).not.toContain("李先生");
  await expect(sheet.getByRole("button", { name: /Save a PDF/ })).toHaveCount(0);
  await expect(sheet.getByText(/WeChat can't save a PDF/)).toBeVisible();
  await still(merchant);
  await fits(merchant, "the labels' sheet in English at 320 px");
});
