import { expect, test, type Page } from "@playwright/test";
import { fits, offerOf, ORDER_URL, start, typeWho } from "./help.ts";

const deals = [{ kind: "spend", min: 1200, off: 500 }];
const rice = "五常大米 10kg";
const add = (page: Page, name: string) => page.getByRole("button", { name: `加一份 ${name}`, exact: true }).click();
const saved = (page: Page, id: string) => page.evaluate(id => JSON.parse(localStorage.getItem("tuan.cart." + id) ?? "{}"), id);

async function fillCheckout(page: Page, url: string) {
  await page.goto(url);
  await add(page, rice);
  await page.locator(".dock .btn-primary").click();
  await page.locator(".choice", { hasText: "大学区" }).click();
  await typeWho(page, "测试小麦", "6045550107");
  await page.locator("form .more-btn").click();
  await page.fill('[name="note"]', "Blue basket");
}

async function checkInput(page: Page) {
  await expect(page.locator('[name="name"]')).toHaveValue("测试小麦");
  await expect(page.locator('[name="phone"]')).toHaveValue("6045550107");
  await expect(page.locator('[name="note"]')).toHaveValue("Blue basket");
  await expect(page.getByRole("button", { name: /大学区/ }).or(page.locator('.choice:has(:checked)', { hasText: "大学区" }))).toBeVisible();
}

test("B01 · at 60 kinds, another unit fits but another kind does not", async ({ page, request }) => {
  const items = Array.from({ length: 61 }, (_, i) => ({ name: `Roll ${i}`, unit: "bag", price: 100 }));
  const { id, url } = await start(request, { items });
  const offer = await offerOf(request, id);
  const cart = Object.fromEntries(offer.items.slice(0, 60).map(item => [item.id, 1000]));
  await page.addInitScript(({ id, cart }) => localStorage.setItem("tuan.cart." + id, JSON.stringify(cart)), { id, cart });
  await page.goto(url);
  await page.getByRole("button", { name: "增加 Roll 0", exact: true }).click();
  await add(page, "Roll 60");
  expect(await saved(page, id)).toEqual({ ...cart, [offer.items[0].id]: 2000 });
  await expect(page.locator(".toast")).toContainText("60");
  await page.getByRole("button", { name: "减少 Roll 1", exact: true }).click();
  await add(page, "Roll 60");
  expect((await saved(page, id))[offer.items[60].id]).toBe(1000);
});

test("B01 · checkout explains the server's line refusal in English", async ({ page, request }) => {
  const { id, url } = await start(request);
  await fillCheckout(page, url);
  await page.locator(".bar-lang").click();
  await page.route(`**/offers/${id}/orders`, route => route.fulfill({ status: 400, json: { error: "lines" } }));
  await page.locator('[type="submit"]').click();
  await expect(page.getByRole("alert")).toContainText("60 different items per order");
});

test("B02 · a late 201 only removes the quantities sent", async ({ page, request }) => {
  const { id, url } = await start(request, { deals });
  const offer = await offerOf(request, id);
  let received!: (status: number) => void;
  let release!: () => void;
  const ready = new Promise<number>(resolve => { received = resolve; });
  const hold = new Promise<void>(resolve => { release = resolve; });
  await page.route(`**/offers/${id}/orders`, async route => {
    const response = await route.fetch();
    received(response.status());
    await hold;
    await route.fulfill({ response });
  });
  await fillCheckout(page, url);
  await page.locator('[type="submit"]').click();
  try {
    expect(await ready).toBe(201);
    await page.locator(".bar-back").click();
    await add(page, "东北珍珠米 15lb");
    await page.getByRole("button", { name: "增加 " + rice }).click();
    await expect(page.locator(".dock-total")).toHaveText("$93.50");
  } finally {
    release();
  }
  await expect(page).toHaveURL(ORDER_URL);
  expect(await saved(page, id)).toEqual({ [offer.items[0].id]: 1000, [offer.items[1].id]: 1000 });
});

test("B03 · cart, offer and checkout agree after 满减, including weight estimates", async ({ page, request }) => {
  const { url } = await start(request, { deals });
  await page.goto(url);
  await add(page, rice);
  for (const [price, estimate] of [["$33.00", ""], ["$49.99", "预估 "]]) {
    await expect(page.locator(".dock-total")).toHaveText(estimate + price);
    await page.goto("/tuan/cart");
    await expect(page.locator(".me-cart .row-between strong")).toHaveText(estimate + price);
    await page.getByRole("link", { name: "去结算" }).click();
    await expect(page.locator(".sums-total dd")).toHaveText(price);
    if (estimate) await expect(page.locator(".sums-total dt")).toContainText("预估");
    else {
      // (back from it is the carts, where it was tapped)
      await page.locator(".bar-back").click();
      await expect(page).toHaveURL("/tuan/cart");
      await page.goto(url);
      await page.getByRole("button", { name: "选重量：手切羊肉片" }).click();
      await page.getByRole("dialog").locator(".btn-primary").click();
    }
  }
});

test("B04 · a failed read can be retried independently, only notfound means gone", async ({ page, request }) => {
  const live = await start(request);
  const gone = await start(request);
  for (const { url } of [live, gone]) {
    await page.goto(url);
    await add(page, rice);
  }
  await page.route(`**/offers/${live.id}`, route => route.abort(), { times: 1 });
  await page.route(`**/offers/${gone.id}`, route => route.fulfill({ status: 404, json: { error: "notfound" } }));
  await page.goto("/tuan/cart");
  const failed = page.locator(".me-cart", { hasText: "网络" });
  await expect(failed).toBeVisible();
  await expect(page.getByText("这个团找不到了")).toHaveCount(1);
  await failed.getByRole("button", { name: "重试" }).click();
  await expect(page.locator(".me-cart", { hasText: rice })).toContainText("$38.00");
  await expect(page.locator(".me-cart", { hasText: "找不到" }).getByRole("button", { name: "重试" })).toBeVisible();
});

test("B05 · an example shop's cart checks out like any other (T72: its orders are a demo)", async ({ page, request }) => {
  const { id, url } = await start(request);
  await page.goto(url);
  await add(page, rice);
  // Keep the example local to this cart. The sell page lists every demo in the shared test DB.
  const offer = await offerOf(request, id);
  await page.route(`**/offers/${id}`, route => route.fulfill({ json: { ...offer, shop: { ...offer.shop, demo: true } } }));
  await page.goto("/tuan/cart");
  const card = page.locator(".me-cart");
  await expect(card.getByRole("link", { name: "去结算" })).toBeVisible();
  await page.locator(".bar-lang").click();
  await expect(card.getByRole("link", { name: "Check out" })).toBeVisible();
});

for (const width of [320, 390]) {
  test(`V05 · the entire estimate fits beside Add at ${width} in both languages`, async ({ page, request }) => {
    const { id, url } = await start(request, { deals, items: [
      { name: "Tea", unit: "g", price: 999999, step: 500, least: 1000 },
      { name: "Bag", unit: "bag", price: 1 },
      { name: "Box", unit: "box", price: 999999 },
    ] });
    const { items } = await offerOf(request, id);
    const cart = { [items[0].id]: 1500, [items[1].id]: 1000 };
    await page.addInitScript(({ id, cart }) => localStorage.setItem("tuan.cart." + id, JSON.stringify(cart)), { id, cart });
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await page.goto(`${url}/${items[2].id}`);
    for (const label of ["预估", "about"]) {
      if (label === "about") await page.locator(".bar-lang").click();
      const total = page.locator(".dock-total");
      await expect(total).toHaveText(label + " $14,995.00");
      await fits(page, "detail dock");
      const overlap = await total.evaluate(el => {
        const add = document.querySelector(".dock .btn-primary")!.getBoundingClientRect();
        const text = document.createRange();
        text.selectNodeContents(el);
        return [...text.getClientRects()].some(r => r.right > add.left && r.bottom > add.top && r.top < add.bottom);
      });
      expect.soft(overlap, label).toBe(false);
    }
  });
}

// (写到一半的, T197: what's typed at checkout stays on this phone till it's ordered, two days at the most, as 隐私说明 says. In that
// one place, src/client/halfway.ts, and nowhere besides: not in the page's address or its history, not among who orders on it)
test("R01 · back from privacy restores checkout, and what's typed is kept only with what's half done", async ({ page, request }) => {
  const { url } = await start(request);
  await fillCheckout(page, url);
  await page.getByRole("link", { name: "隐私说明" }).click();
  await expect(page.getByText(/Global Privacy Control/)).toBeVisible();
  await expect(page.getByText(/写到一半没发出去的.*没发的两天后删/)).toBeVisible();
  await page.goBack();
  await checkInput(page);
  const kept = await page.evaluate(() => {
    const { "tuan.halfway": halfway = "", ...others } = { ...localStorage } as Record<string, string>;
    return { halfway, others: JSON.stringify([location.href, history.state, others, { ...sessionStorage }]) };
  });
  expect(kept.halfway).toContain("6045550107");
  expect(kept.others).not.toContain("6045550107");
  await page.reload();
  await page.locator(".dock .btn-primary").click();
  await checkInput(page);
});

test("R02 · checkout switches language in place without losing any fields", async ({ page, request }) => {
  const { url } = await start(request);
  await fillCheckout(page, url);
  await page.setViewportSize({ width: 320, height: 568 });
  const toggle = page.locator("form .bar-lang");
  await expect(toggle).toHaveText("English");
  await fits(page, "checkout in Chinese");
  await toggle.click();
  await fits(page, "checkout in English");
  await expect(page.locator(".bar-brand")).toHaveText("Check out");
  await checkInput(page);
  await toggle.click();
  await checkInput(page);
});
