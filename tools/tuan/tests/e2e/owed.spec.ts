import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { as, catchCopies, copied, fits, order, phone, putAway, sheets, start, still, storeOf } from "./help.ts";

test.afterEach(putAway);

// 催付款 (T148): who still has to pay, how much and how to, written out for the shop's group chat. Made-up people only.

const text = (page: Page) => page.getByLabel("要发的话").inputValue();

test("who hasn't paid, written out for the group: somebody's two orders on one line, and nobody who has paid", async ({ browser, request }) => {
  const { id, slug } = await start(request);
  expect((await request.post(`/tuan/api/my/shops/${slug}`, { headers: as(SESSION.leader), data: { name: "大米团（测试）", pay: "", pays: { ways: ["cash", "etransfer"], email: "pay@example.com", cardFee: 0 } } })).ok()).toBe(true);
  await order(request, id, { name: "王小美", phone: "6045550151" }, [["五常大米", 1000]]);
  await order(request, id, { name: "李雷", phone: "6045550152" }, [["五常大米", 2000]]);
  await order(request, id, { name: "王小美", phone: "6045550151" }, [["五常大米", 1000]]);
  await order(request, id, { name: "张姐", phone: "6045550153" }, [["五常大米", 1000]]);
  const paid = (await sheets(request, id)).orders.find((one) => one.name === "张姐")!;
  expect((await request.post(`/tuan/api/my/orders/${paid.code}`, { headers: as(SESSION.leader), data: { do: "paid", on: true, expectedRev: paid.rev, expectedDue: 3800 } })).ok()).toBe(true);

  const page = await phone(browser, { session: SESSION.leader });
  await catchCopies(page);
  await page.goto(`/tuan/my/orders?shop=${slug}&show=pay`);
  await page.getByRole("button", { name: /把没付的 3 单发到群里/ }).click();
  const sheet = page.getByRole("dialog", { name: "发到群里催一下" });
  await expect(sheet).toBeVisible();
  const words = ["【大米团（测试）】本周大米团 · 周五到货，还没付的 2 位", "1、3. 王小美 $76.00", "2. 李雷 $76.00", "付款：现金、e-Transfer（pay@example.com）", "转账请备注名字。刚付的不用管，我还没对上账。"];
  expect((await text(page)).split("\n")).toEqual(words);
  await still(page);
  expect((await new AxeBuilder({ page }).include(".sheet").analyze()).violations.map(({ id: rule, nodes }) => `${rule}: ${nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
  await fits(page, "the message for the group");

  // names by their first character, for a group that needn't know who
  await sheet.getByRole("button", { name: "只写头一个字" }).click();
  expect((await text(page)).split("\n").slice(1, 3)).toEqual(["1、3. 王** $76.00", "2. 李** $76.00"]);
  await sheet.getByRole("button", { name: "写全" }).click();
  await sheet.getByRole("button", { name: "复制，去群里粘贴" }).click();
  await expect(sheet.getByRole("button", { name: "复制好了，去群里粘贴" })).toBeVisible();
  expect((await copied(page))?.split("\n")).toEqual(words);
  // …and next time it says when that was
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await page.getByRole("button", { name: /把没付的 3 单发到群里/ }).click();
  await expect(sheet.getByText(/^上次是 .+ 复制的$/)).toBeVisible();
});

test("a group buy's own page writes out everybody too; a list that keeps its names starts with first characters", async ({ browser, request }) => {
  const { id, slug } = await start(request, { roster: "anon" });
  await order(request, id, { name: "王小美", phone: "6045550154" }, [["五常大米", 1000]]);
  await order(request, id, { name: "Ben", phone: "6045550155" }, [["五常大米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "发到群里催", exact: true }).click();
  await expect(page.getByLabel("要发的话")).toBeVisible();
  // (a shop that wrote how it's paid in its own words)
  expect((await text(page)).split("\n")).toEqual(["【大米团（测试）】本周大米团 · 周五到货，还没付的 2 位", "1. 王** $38.00", "2. B** $38.00", "付款：e-Transfer: pay@example.com", "备注里写订单号", "转账请备注名字。刚付的不用管，我还没对上账。"]);
  await expect(page.getByText(/^这个单子的名单不给大家看/)).toBeVisible();
  await page.getByRole("button", { name: "每个人" }).click();
  await page.getByRole("button", { name: "写全" }).click();
  expect((await text(page)).split("\n").slice(0, 3)).toEqual(["【大米团（测试）】本周大米团 · 周五到货，每人多少钱", "1. 王小美 $38.00：五常大米 10kg ×1", "2. Ben $38.00：五常大米 10kg ×1"]);

  // several lists: the shop's own goods are one more
  const store = await storeOf(request, slug);
  await order(request, store, { name: "小陈", phone: "6045550156" }, [["五常大米", 1000]]);
  await page.goto(`/tuan/my/orders?shop=${slug}&show=pay`);
  await page.getByRole("button", { name: /把没付的 3 单发到群里/ }).click();
  await page.getByRole("button", { name: "店里的商品 1" }).click();
  expect((await text(page)).split("\n").slice(0, 2)).toEqual(["【大米团（测试）】还没付的 1 位", expect.stringMatching(/^1\. 小\*\* \$/)]);
});
