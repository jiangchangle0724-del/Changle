// 写到一半的 (T197, src/client/halfway.ts): what's being written is on this phone till it's sent. A page opened again, a sheet
// shut by a stray tap, a call: none of it is lost. Sent, it's gone; so is what's left for two days.
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, DAY, fits, offerOf, order, ORDER_URL, phone, putAway, start, typeWho } from "./help.ts";

test.afterEach(putAway);

/** On this phone or in this tab: what's half written there. */
const kept = (page: Page, where: "localStorage" | "sessionStorage" = "localStorage") => page.evaluate((from) => (JSON.parse(window[from].getItem("tuan.halfway") ?? "[]") as [string][]).map(([what]) => what), where);
const rice = (page: Page) => page.getByRole("button", { name: /^加一份 五常大米/ });

test("checkout is as it was left, on another day too; ordered, the next one starts afresh", async ({ page, request }) => {
  const { url, id } = await start(request);
  await page.goto(url);
  await rice(page).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await page.locator(".choice", { hasText: "温哥华西区" }).click();
  await typeWho(page, "王小美", "604 555 0188");
  await page.getByRole("button", { name: "加微信号或给商家留言（选填）" }).click();
  await page.locator('textarea[name="note"]').fill("六点以后到，麻烦留一下");
  expect(await kept(page)).toEqual([`order.${id}`]);

  // the page was closed; its link opened again, a day later
  await page.goto("about:blank");
  await page.clock.setFixedTime(Date.now() + 20 * 3_600_000);
  await page.goto(url);
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(page.locator('input[name="name"]')).toHaveValue("王小美");
  await expect(page.locator('input[name="phone"]')).toHaveValue("604 555 0188");
  await expect(page.locator('textarea[name="note"]')).toHaveValue("六点以后到，麻烦留一下");
  await expect(page.locator(".choice", { hasText: "温哥华西区" }).getByRole("radio")).toBeChecked();
  await fits(page, "checkout as it was left");
  await page.locator('form.page button[type="submit"]').click();
  await expect(page).toHaveURL(ORDER_URL);
  expect(await kept(page)).toEqual([]);

  await page.goto(url);
  await rice(page).click();
  await page.locator(".dock").getByRole("button", { name: "去结算" }).click();
  await expect(page.locator(".who-card")).toContainText("王小美");
  await page.getByRole("button", { name: "给商家留言（选填）" }).click();
  await expect(page.locator('textarea[name="note"]')).toHaveValue("");
});

test("a message, a review and a question: shut or opened again, the words are there; sent, or two days old, they're gone", async ({ browser, request }) => {
  const { id } = await start(request);
  const good = (await offerOf(request, id)).items.find((item) => item.name.startsWith("五常大米"))!;
  const { order: { code } } = await order(request, id, { name: "王小美", phone: "604 555 0171" }, [["五常大米", 1000]]);
  expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "picked", on: true } })).ok()).toBe(true);
  const page = await phone(browser);
  await page.goto(`/tuan/o/${code}`);
  await page.fill('input[name="tail"]', "0171");
  await page.getByRole("button", { name: "打开" }).click();

  // a message: the back button shuts it, a page opened again has it still
  const sheet = page.getByRole("dialog");
  const box = sheet.locator('textarea[name="talk"]');
  await page.getByRole("button", { name: "给店家留言" }).click();
  await box.fill("米很好，下次");
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: "给店家留言" }).click();
  await expect(box).toHaveValue("米很好，下次");
  await box.fill("米很好，下次还订");
  await page.reload();
  await page.getByRole("button", { name: "给店家留言" }).click();
  await expect(box).toHaveValue("米很好，下次还订");
  await sheet.getByRole("button", { name: "发送" }).click();
  await expect(sheet.locator(".talk-mine")).toContainText(["米很好，下次还订"]);
  await expect(box).toHaveValue("");
  await page.goBack();
  await expect(sheet).toHaveCount(0);

  // a review: its stars and its words
  await page.getByRole("radio", { name: "4 星" }).check();
  await page.locator('textarea[name="words"]').fill("煮粥特别香");
  await page.reload();
  await expect(page.getByRole("radio", { name: "4 星" })).toBeChecked();
  await expect(page.locator('textarea[name="words"]')).toHaveValue("煮粥特别香");
  await page.getByRole("button", { name: "发表评价" }).click();
  await expect(page.getByRole("heading", { name: "谢谢你的评价" })).toBeVisible();
  expect(await kept(page)).toEqual([]);

  // a question, and a tap beside its sheet
  await page.goto(`/tuan/t/${id}/${good.id}`);
  const ask = page.locator("#good-questions").getByRole("button", { name: "我要提问" });
  const field = page.locator('textarea[name="question"]');
  await ask.click();
  await field.fill("新米还是陈米？");
  await page.locator(".scrim").click({ position: { x: 10, y: 10 } });
  await expect(field).toHaveCount(0);
  await ask.click();
  await expect(field).toHaveValue("新米还是陈米？");
  // (two days on, nobody wants it back)
  await page.clock.setFixedTime(Date.now() + 2 * DAY + 60_000);
  await page.reload();
  await ask.click();
  await expect(field).toHaveValue("");
});

test("what a shop writes: an answer to a question, and an order for somebody, in that tab alone, till it's written down or begun again", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  const good = (await offerOf(request, id)).items.find((item) => item.name.startsWith("五常大米"))!;
  expect((await request.post(`/tuan/api/offers/${id}/goods/${good.id}/questions`, { data: { words: "新米还是陈米？", asker: "halfwayasker000000" } })).ok()).toBe(true);
  const page = await phone(browser, { session: SESSION.leader });
  const sheet = page.getByRole("dialog");
  await page.goto(`/tuan/my?shop=${slug}`);
  await page.getByRole("link", { name: "问答 · 1 个等你回答" }).click();
  const answer = sheet.locator('textarea[name="answer"]');
  await answer.fill("今年的新米");
  await page.reload();
  await page.getByRole("button", { name: /问答/ }).click();
  await expect(answer).toHaveValue("今年的新米");
  await sheet.getByRole("button", { name: "回答", exact: true }).click();
  await expect(sheet.getByRole("button", { name: "改回答" })).toBeVisible();
  expect(await kept(page)).toEqual([]);

  // 记一单, from a call: shut halfway, it's there again with a way to begin anew
  await page.goto(`/tuan/my/orders?shop=${slug}`);
  const write = page.getByRole("button", { name: "记一单" });
  await write.click();
  await expect(sheet.getByText("上次写到一半的，还在。")).toHaveCount(0);
  await sheet.getByRole("button", { name: "增加 五常大米 10kg" }).click();
  await sheet.getByRole("button", { name: /^下一步/ }).click();
  await sheet.locator('input[name="who"]').fill("楼下王太");
  await page.reload();
  await write.click();
  await expect(sheet.getByText("上次写到一半的，还在。")).toBeVisible();
  await fits(page, "an order half written");
  await sheet.getByRole("button", { name: "下一步 · $38.00" }).click();
  await expect(sheet.locator('input[name="who"]')).toHaveValue("楼下王太");
  // (whose it is stays in this tab: nothing of it on the phone)
  expect(await kept(page)).toEqual([]);
  expect(await kept(page, "sessionStorage")).toEqual([`write.${slug}`]);
  await sheet.getByRole("button", { name: "改商品" }).click();
  await sheet.getByRole("button", { name: "重新写" }).click();
  await expect(sheet.getByRole("button", { name: "先选商品" })).toBeDisabled();
  await expect(sheet.getByText("上次写到一半的，还在。")).toHaveCount(0);
  await sheet.getByRole("button", { name: "增加 五常大米 10kg" }).click();
  await sheet.getByRole("button", { name: /^下一步/ }).click();
  await expect(sheet.locator('input[name="who"]')).toHaveValue("");
  await sheet.locator('input[name="who"]').fill("老张");
  await sheet.getByRole("button", { name: /^记下来/ }).click();
  await expect(page.locator(".toast")).toContainText("老张 的单记好了");
  expect(await kept(page, "sessionStorage")).toEqual([]);
});
