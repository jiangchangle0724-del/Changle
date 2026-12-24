import { expect, test, type Page } from "@playwright/test";
import { DECLARATION } from "../../src/engine/apply.ts";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, catchCopies, copied, DAY, phone, putAway, start, word } from "./help.ts";

const small = { viewport: { width: 320, height: 568 }, reducedMotion: "reduce" as const };
const owner = { ...small, session: SESSION.owner };
const headers = as(SESSION.owner);
test.afterEach(putAway);

test("A01 the owner form sends the full address to the API, leaving its prefix alone", async ({ browser, request }) => {
  const short = word().repeat(4);
  const slug = short + "-central";
  for (const id of [short, slug]) {
    const res = await request.post("/tuan/api/admin/shops", { headers, data: { slug: id, name: id, members: ["berry@example.test"] } });
    expect(res.ok()).toBe(true);
  }
  const page = await phone(browser, owner);
  await page.goto("/tuan/my/owner");
  await page.getByText("自己填：建店、改店、开团").click();
  await page.check('[name="editShop"]');
  const address = page.locator('[name="slug"]');
  await address.fill(slug);
  await page.check('[name="change-about"]');
  await page.fill('[name="about"]', "Central only");
  const save = page.getByRole("button", { name: "保存店铺" });
  page.once("dialog", dialog => dialog.accept());
  const [saved] = await Promise.all([page.waitForResponse("**/api/admin/shops"), save.click()]);
  expect(await saved.json()).toMatchObject({ id: slug });
  const about = async (id: string) => (await (await request.get("/tuan/api/shops/" + id)).json()).shop.about;
  expect(await about(short)).toBe("");
  expect(await about(slug)).toBe("Central only");
  await address.fill(slug + "x");
  await page.check('[name="change-about"]');
  await expect(address).toHaveValue(slug + "x");
  await expect(save).toBeDisabled();
  await expect(page.getByRole("alert")).toContainText("40");
});

test("A02 an old confirmation closes and the owner can review the replacement", async ({ browser, request, browserName }) => {
  const slug = "spring-" + word();
  const apply = async (name: string) => {
    const res = await request.post("/tuan/api/my/apply", {
      headers: as(browserName === "webkit" ? SESSION.asker4 : SESSION.asker3),
      data: { slug, name, note: name + " note", declared: DECLARATION },
    });
    expect(res.ok()).toBe(true);
  };
  await apply("Spring Farm");
  const page = await phone(browser, owner);
  await page.goto("/tuan/my/owner");
  const card = page.locator("article").filter({ hasText: slug });
  const approve = card.getByRole("button", { name: "通过", exact: true });
  const confirm = card.getByRole("button", { name: "开通这家店" });
  await approve.click();
  await apply("Autumn Bread");
  const [stale] = await Promise.all([page.waitForResponse("**/admin/applications/" + slug), confirm.click()]);
  expect(stale.status()).toBe(409);
  await expect(card).toContainText("Autumn Bread note");
  await expect(confirm).toHaveCount(0);
  await expect(page.getByRole("alert")).toContainText("更新");
  await approve.click();
  await confirm.click();
  await expect(card).toHaveCount(0);
  expect(await (await request.get("/tuan/api/shops/" + slug)).json()).toMatchObject({ shop: { name: "Autumn Bread" } });
});

test("A03 the import form creates a paused example via the API", async ({ browser, request }) => {
  const shop = { slug: "muffins-" + word(), name: "Example Muffins", members: ["test@example.test"], demo: true, status: "paused" };
  const page = await phone(browser, owner);
  await page.goto("/tuan/my/owner");
  await page.getByText("自己填：建店、改店、开团").click();
  await page.setInputFiles('input[name="file"]', {
    name: "muffins.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ shop, offer: offerDoc(Date.now() + DAY) })),
  });
  const [made] = await Promise.all([
    page.waitForResponse("**/my/shops/" + shop.slug + "/offers"),
    page.getByRole("button", { name: "建店并开团" }).click(),
  ]);
  expect(made.status()).toBe(201);
  const saved = await request.get("/tuan/api/my/shops/" + shop.slug, { headers });
  expect(await saved.json()).toMatchObject({ status: "paused", shop: { demo: true } });
});

test("A04 the weekly text and posters include real shops only", async ({ browser, request }) => {
  const shop = { slug: "bakery-" + word(), name: "Sample Cake", members: ["demo@example.test"], demo: true };
  const create = await request.post("/tuan/api/admin/shops", { headers, data: shop });
  expect(create.ok()).toBe(true);
  try {
    const made = await request.post("/tuan/api/my/shops/" + shop.slug + "/offers", {
      headers, data: { ...offerDoc(Date.now() + 1800000), title: "Demo Pie" },
    });
    expect(made.status()).toBe(201);
    await start(request, { title: "Proper Pie", closesAt: Date.now() + 2000000 });
    const page = await phone(browser, owner);
    await page.goto("/tuan/my/owner/weekly");
    const body = page.locator(".xhs-body");
    await expect(body).toHaveValue(/Proper Pie/, { timeout: 30000 });
    expect(await body.inputValue()).not.toMatch(/Demo Pie|Sample Cake/);
    await expect(page.locator(".poster-img[alt='Sample Cake']")).toHaveCount(0);
  } finally {
    // The sell page uses the same local database and lists every open example.
    const paused = await request.post("/tuan/api/admin/shops", {
      headers, data: { action: "update", slug: shop.slug, status: "paused" },
    });
    expect(paused.ok()).toBe(true);
  }
});

test("V03 the weekly and monthly sales total fits 320px", async ({ browser, request }) => {
  const { slug } = await start(request);
  const page = await phone(browser, { ...small, session: SESSION.leader });
  await page.route("**/report?by=*", async route => {
    const res = await route.fetch();
    const json = await res.json();
    Object.assign(json.report.total, { orders: 3, sales: 1000465 });
    await route.fulfill({ json });
  });
  await page.goto("/tuan/my/s/" + slug + "/report");
  for (const period of ["按周", "按月"]) {
    await page.getByRole("button", { name: period }).click();
    const total = page.locator(".rep-total");
    await expect(total).toHaveText("$10,004.65");
    await page.evaluate(() => document.fonts.ready.then(() => true));
    expect(await total.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].every(rect => rect.left >= 0 && rect.right <= innerWidth && rect.right <= el.getBoundingClientRect().right + 1);
    })).toBe(true);
  }
});

test("V04 the sales and buyer figures have space between them on 320px", async ({ browser }) => {
  const page = await phone(browser, { ...owner, locale: "en-CA" });
  await page.route("**/owner/growth?by=*", async route => {
    const res = await route.fetch();
    const json = await res.json();
    Object.assign(json.growth.total, { sales: 3186630, orders: 529, buyers: 16 });
    await route.fulfill({ json });
  });
  await page.goto("/tuan/my/owner/growth");
  for (const period of ["Weeks", "Months"]) {
    await page.getByRole("button", { name: period }).click();
    const stats = page.locator(".rep-nums").filter({ hasText: "$31,866.30" }).locator("strong");
    await expect(stats.nth(2)).toHaveText("16");
    await page.evaluate(() => document.fonts.ready.then(() => true));
    expect(await stats.evaluateAll(nodes => {
      const range = document.createRange();
      range.selectNodeContents(nodes[1]);
      const money = range.getBoundingClientRect();
      const buyers = nodes[2].getBoundingClientRect();
      return range.getClientRects().length === 1 && money.right + 4 <= buyers.left;
    })).toBe(true);
  }
});

async function signIn(page: Page, code: string) {
  await page.fill(".signin [name=email]", "visitor@example.com");
  await page.click(".signin [type=submit]");
  await page.fill(".signin [name=code]", code);
  await page.click(".signin [type=submit]");
}

test("R06 switching language retranslates a visible verification error", async ({ browser }) => {
  const page = await phone(browser, small);
  await page.route("**/api/auth/code", route => route.fulfill({ json: { sent: true } }));
  await page.route("**/api/auth/verify", route => route.fulfill({ status: 400, json: { error: "wrong" } }));
  await page.goto("/tuan/my/apply");
  await signIn(page, "222222");
  const error = page.getByRole("alert");
  await expect(error).toHaveText("验证码不对。");
  await page.click(".bar-lang");
  await expect(error).toHaveText("That code isn't right.");
  await page.click(".bar-lang");
  await expect(error).toHaveText("验证码不对。");
});

test("R07 expired application opens sign-in and asks for contact and payment again", async ({ browser }) => {
  const page = await phone(browser, { ...small, session: SESSION.visitor });
  let submissions = 0;
  await page.route("**/api/my/apply", route => {
    submissions++;
    return route.fulfill({ status: 401, json: { error: "signin" } });
  });
  await page.route("**/api/auth/code", route => route.fulfill({ json: { sent: true } }));
  await page.route("**/api/auth/verify", route => route.fulfill({ json: { token: SESSION.visitor } }));
  await page.goto("/tuan/my/apply");
  await page.click('.kind-tile[data-kind="handmade"]');
  await page.fill("[name=shopname]", "Tiny Loom");
  await page.click(".wiz-more summary");
  await page.fill("[name=phone]", "6045550112");
  await page.locator("label").filter({ has: page.locator("[name=pay-cash]") }).click();
  await page.click(".apply-foot button");
  await page.fill("[name=note]", "Linen");
  await page.click(".apply-declare");
  // A successful re-authentication will replace this expired session.
  await page.evaluate(() => localStorage.setItem("changle.session", "expired-test-account"));
  await page.click(".apply-foot button");
  await expect(page.locator(".signin")).toBeVisible();
  await signIn(page, "424242");
  await expect(page.getByRole("status")).toContainText(/联系.*收款/);
  await expect(page.locator("[name=shopname]")).toHaveValue("Tiny Loom");
  await expect(page.locator("[name=phone]")).toBeVisible();
  await expect(page.locator("[name=phone]")).toHaveValue("");
  await expect(page.locator("[name=pay-cash]")).not.toBeChecked();
  await page.click(".apply-foot button");
  await expect(page.locator("[name=note]")).toHaveValue("Linen");
  await expect(page.locator("[name=declared]")).not.toBeChecked();
  expect(submissions).toBe(1);
});

test("R08 weekly title counts and copies the same 20 characters including emoji", async ({ browser, request }) => {
  await start(request);
  const page = await phone(browser, owner);
  await catchCopies(page);
  await page.goto("/tuan/my/owner/weekly");
  const title = page.getByRole("textbox", { name: /标题/ });
  await title.waitFor({ timeout: 30000 });
  const dumplings = "🥟".repeat(15);
  await title.fill(dumplings);
  await expect(title).toHaveValue(dumplings);
  await expect(page.locator(".xhs-label")).toContainText("15/20");
  await title.pressSequentially("123456");
  await expect(title).toHaveValue(dumplings + "12345");
  const joined = "👩🏽‍🍳".repeat(20);
  await title.fill(joined + "x");
  await expect(title).toHaveValue(joined);
  await title.fill("🥟".repeat(22));
  await expect(title).toHaveValue("🥟".repeat(20));
  await expect(page.locator(".xhs-label")).toContainText("20/20");
  await page.getByRole("button", { name: "复制标题" }).click();
  expect(await copied(page)).toBe("🥟".repeat(20));
});

test("R09 a warm owner home asks for tasks once per reload", async ({ browser }) => {
  const page = await phone(browser, owner);
  let calls = 0;
  page.on("request", req => { if (req.url().endsWith("/api/owner/tasks")) calls++; });
  for (let i = 0; i < 3; i++) {
    calls = 0;
    await Promise.all([page.waitForResponse("**/api/my"), i ? page.reload() : page.goto("/tuan/my/owner")]);
    await expect(page.locator("#tasks-title")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(calls).toBe(1);
  }
});
