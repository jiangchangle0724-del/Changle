// 下单先登录 (Steve, 2026-12-22): everything can be looked at and put in the cart; checkout asks for a sign-in where the
// owner's switch says so, comes back to the cart as it was, and the order is found from another phone of the same account.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { OrderPage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { ELSEWHERE, fits, offerOf, ORDER_URL, phone, putAway, start, typeWho, word } from "./help.ts";

test.afterEach(putAway);

const dock = (page: Page) => page.locator(".dock");
const add = (page: Page, name: string) => page.getByRole("button", { name: `加一份 ${name}` }).click();

test("checkout asks for a sign-in first, the cart waits, and the order follows the account to another phone", async ({ browser, request }) => {
  const { id, url } = await start(request);
  const page = await phone(browser, { first: true });
  await page.context().route("**/signin?*", (route) => route.fulfill({ contentType: "text/html", body: ELSEWHERE }));
  await page.goto(url);
  await add(page, "五常大米 10kg");
  await dock(page).getByRole("button", { name: "去结算" }).click();
  await expect(page.getByRole("heading", { name: "登录一下，就能下单" })).toBeVisible();
  await expect(page.getByText("购物车里的 1 件都留着")).toBeVisible();
  await expect(page.locator("form.page")).toHaveCount(0);
  await fits(page, "sign in first");
  await test.info().attach("sign in first", { body: await page.screenshot({ scale: "css", animations: "disabled" }), contentType: "image/png" });

  // back is the goods again, the cart as it was
  await page.goBack();
  await expect(dock(page).getByRole("button", { name: "去结算" })).toBeVisible();
  await dock(page).getByRole("button", { name: "去结算" }).click();

  // off to sign in, and back to the same checkout
  const way = page.getByRole("link", { name: "登录或注册" });
  await expect(way).toHaveAttribute("href", `/signin?next=${encodeURIComponent(`/tuan/t/${id}?go=checkout`)}`);
  await way.click();
  await expect(page.getByRole("heading", { name: "elsewhere" })).toBeVisible();
  await page.evaluate((token) => localStorage.setItem("changle.session", token), SESSION.visitor);
  await page.goto(`/tuan/t/${id}?go=checkout`);
  await expect(page.locator(".sum-lines-pics > li")).toHaveText([/五常大米/]);
  await page.locator(".choice", { hasText: "温哥华西区" }).click();
  await typeWho(page, "小林", "604 555 0188");
  const sent = page.waitForRequest((one) => one.method() === "POST" && one.url().endsWith(`/offers/${id}/orders`));
  await page.locator('form.page button[type="submit"]').click();
  const headers = (await sent).headers();
  expect([headers["x-account"], headers.authorization]).toEqual([SESSION.visitor, undefined]);
  await expect(page).toHaveURL(ORDER_URL);
  const code = page.url().split("/").at(-1)!;

  // another phone of hers has it once she signs in there; a phone nobody is signed in on is told how
  const other = await phone(browser, { first: true });
  await other.goto("/tuan/me");
  await expect(other.getByRole("link", { name: "登录，换了手机也看得到订单" })).toHaveAttribute("href", `/signin?next=${encodeURIComponent("/tuan/me")}`);
  await fits(other, "me, nobody signed in");
  await other.evaluate((token) => localStorage.setItem("changle.session", token), SESSION.visitor);
  await other.reload();
  await expect(other.locator(`a[href$="/tuan/o/${code}"]`).first()).toBeVisible();
  await expect(other.getByText("登录着：换了手机，登录就看得到订单")).toBeVisible();
  await fits(other, "me, signed in");
});

test("a sign-in that ran out is asked for again as the order goes in, and nobody is asked where the switch is off", async ({ browser, request }) => {
  const { id, url } = await start(request);
  const page = await phone(browser, { first: true, session: SESSION.nobody });
  await page.goto(url);
  await page.route(`**/tuan/api/offers/${id}/orders`, (route) => route.fulfill({ status: 401, json: { error: "signin" } }));
  await add(page, "五常大米 10kg");
  await dock(page).getByRole("button", { name: "去结算" }).click();
  await page.locator(".choice", { hasText: "温哥华西区" }).click();
  await typeWho(page, "小林", "604 555 0189");
  await page.locator('form.page button[type="submit"]').click();
  await expect(page.getByRole("heading", { name: "登录一下，就能下单" })).toBeVisible();

  // (at an example shop anyone may see how an order goes, the switch on or off)
  const example = await start(request, {}, { demo: true });
  const visitor = await phone(browser, { first: true });
  await visitor.goto(example.url);
  await add(visitor, "五常大米 10kg");
  await dock(visitor).getByRole("button", { name: "去结算" }).click();
  await expect(visitor.locator("form.page")).toBeVisible();

  const open = await phone(browser);
  await open.goto(url);
  await add(open, "五常大米 10kg");
  await dock(open).getByRole("button", { name: "去结算" }).click();
  await expect(open.locator("form.page")).toBeVisible();
});

test("你的单，只认你的账号 (T174): its code and four digits show where it stands; signed in to the account it's from, whose it is too", async ({ browser, request }) => {
  const { id } = await start(request);
  const { rules, items } = await offerOf(request, id);
  const rule = rules.find((one) => one.kind === "area")!;
  const sent = await request.post(`/tuan/api/offers/${id}/orders`, {
    headers: { "x-account": SESSION.visitor },
    data: { key: `${word()}${word()}${word()}`, name: "王小美", wechat: "xiaomei_w", phone: "604 555 0171", how: "delivery", ruleId: rule.id, address: "1234 Kingsway, Vancouver", note: "门禁 0420", lines: [{ itemId: items[0].id, qty: 10_000 }] },
  });
  expect(sent.status(), await sent.text()).toBe(201);
  const { code } = ((await sent.json()) as OrderPage).order;

  // somebody else's phone, or hers with nobody signed in on it
  const page = await phone(browser, { first: true });
  await page.goto(`/tuan/o/${code}`);
  await page.locator('input[name="tail"]').fill("0171");
  await page.getByRole("button", { name: "打开" }).click();
  const ticket = page.locator(".ticket");
  await expect(ticket).toContainText("王** · ···· 0171");
  await expect(page.locator(".stage-title")).toBeVisible();
  await expect(page.locator(".sum-lines-pics > li")).toHaveCount(1);
  const all = page.locator("#app");
  for (const word of ["王小美", "xiaomei_w", "Kingsway", "0420"]) await expect(all).not.toContainText(word);
  for (const name of ["给店家留言", "取消订单", "我付好了"]) await expect(page.getByRole("button", { name })).toHaveCount(0);
  await expect(page.getByText("要改请联系商家。")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "是你的单吗？" })).toBeVisible();
  const way = page.getByRole("link", { name: "登录", exact: true });
  await expect(way).toHaveAttribute("href", `/signin?next=${encodeURIComponent(`/tuan/o/${code}`)}`);
  await fits(page, "an order, nobody signed in");
  const scan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(scan.violations.filter((one) => one.impact === "serious" || one.impact === "critical")).toEqual([]);

  // signed in as somebody else: which account it was, not said; but that it was another
  await page.evaluate((token) => localStorage.setItem("changle.session", token), SESSION.helper);
  await page.reload();
  await expect(page.getByText("它是用另一个账号下的")).toBeVisible();
  await expect(way).toHaveCount(0);
  await expect(all).not.toContainText("Kingsway");

  // signed in to her own: all of it, and hers to change
  await page.evaluate((token) => localStorage.setItem("changle.session", token), SESSION.visitor);
  await page.reload();
  await expect(ticket).toContainText("王小美 · ···· 0171 · xiaomei_w");
  await expect(ticket).toContainText("1234 Kingsway, Vancouver");
  await expect(ticket).toContainText("门禁 0420");
  await expect(page.getByRole("heading", { name: "是你的单吗？" })).toHaveCount(0);
  await page.getByRole("button", { name: "取消订单" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /取消/ }).last().click();
  await expect(page.locator(".stage-title")).toContainText("取消");
});
