import { expect, test } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { catchCopies, copied, fits, phone, putAway, start } from "./help.ts";

test.afterEach(putAway);

test("the owner can save a weekly cover and posters and copy the edited post", async ({ browser, request }) => {
  // Other specs share this home. Close soon so this particular buy makes the first eight.
  const buy = "周末新米团 · 合集专场";
  await start(request, { title: buy, closesAt: Date.now() + 3_600_000 });
  const page = await phone(browser, { session: SESSION.owner });
  await catchCopies(page);
  await page.goto("/tuan/my/owner");
  await page.getByRole("link", { name: "每周好物合集" }).click();
  await expect(page).toHaveURL(/\/tuan\/my\/owner\/weekly$/);
  const pics = page.locator(".poster-img");
  await expect(pics.nth(1)).toBeVisible({ timeout: 30_000 });
  await expect(pics.first()).toHaveAttribute("alt", "本周温村好物");
  await expect.poll(() => pics.evaluateAll((images: HTMLImageElement[]) =>
    images.every((image) => image.complete && image.naturalWidth === 1080 && image.naturalHeight === 1440),
  )).toBe(true);
  // (the posters come one after another, each with its way to save it)
  await expect.poll(async () => (await page.getByRole("link", { name: "保存图片" }).count()) - (await pics.count())).toBe(0);
  const title = page.getByRole("textbox", { name: /标题/ });
  expect([...(await title.inputValue())].length).toBeLessThanOrEqual(20);
  const body = page.getByRole("textbox", { name: /正文/ });
  const text = await body.inputValue();
  expect(text).toContain(buy);
  expect(text).toContain("#温村好物");
  // (the site's address as words, once: searching 温村好物 found nothing, Steve 2026-12-13; nothing else that leads away)
  expect(text).toContain("浏览器打开 changle.ca/tuan，搜店名就能下单");
  expect(text.replace("changle.ca/tuan", "")).not.toMatch(/http|changle\.ca|温哥华西区|rice-test|pay@example/);
  await fits(page, "weekly roundup");
  await body.fill(text + "\n周五见！");
  await page.getByRole("button", { name: "复制正文" }).click();
  expect(await copied(page)).toBe(text + "\n周五见！");
});

test("a shop leader cannot open the owner's weekly roundup", async ({ browser }) => {
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto("/tuan/my/owner/weekly");
  await expect(page.getByText("只有站长能用这一页。")).toBeVisible();
  await expect(page.locator(".poster-img")).toHaveCount(0);
});

test.describe("T66 #13", () => {
  const weekly = "/tuan/my/owner/weekly";

  test("deliveries link to immature cohorts and the roundup", async ({ browser }) => {
    const page = await phone(browser, { session: SESSION.owner, viewport: { width: 320, height: 650 } });
    await page.route("**/owner/growth?by=*", async route => {
      const response = await route.fetch();
      const json = await response.json();
      const follow = json.growth.follow;
      Object.assign(follow.week, { shops: 5, real: 6 });
      follow.cohorts = [{ week: "2026-12-14", shops: 1, listed: null, first: null, second: null }];
      await route.fulfill({ response, json });
    });
    await page.goto("/tuan/my/owner/growth");
    const panel = page.locator(".panel").filter({ hasText: "本周有交付 5/6 家" });
    await panel.getByText("看新店进展").click();
    const cohort = page.locator("details").filter({ hasText: "2026-12-14" });
    await expect(cohort).toBeInViewport();
    await cohort.locator("summary").click();
    await expect(cohort.locator("strong")).toHaveText(["没有数据", "没有数据", "没有数据"]);
    await fits(page, "growth");
    await panel.getByText("做本周合集").click();
    await expect(page).toHaveURL(weekly);
  });

  test("two detail reads at most, copy while slow, retry only the broken slot, preserve edits and order", async ({ browser, request }) => {
    // Keep the public shortlist independent of the other specs' shops. The
    // individual detail reads still go to the Worker.
    const now = Date.now();
    const offers = await Promise.all(["柚子", "芋头", "南瓜"].map(async (title, i) => {
      const closesAt = now + (i + 1) * 3600000;
      const { id, slug } = await start(request, { title, closesAt });
      return { id, title, closesAt, opensAt: null, shop: { slug, name: title, kind: "farm" }, areas: [], photo: null };
    }));
    const ids = offers.map(offer => offer.id);
    const page = await phone(browser, { session: SESSION.owner });
    await catchCopies(page);
    await page.route("**/home?weekly=1", route => route.fulfill({ json: { now, shops: [], offers } }));
    let release!: () => void;
    const slow = new Promise<void>(done => { release = done; });
    const reads = [0, 0, 0];
    let active = 0, peak = 0;
    await page.route("**/api/offers/*", async route => {
      const i = ids.indexOf(route.request().url().split("/").pop()!);
      peak = Math.max(peak, ++active);
      reads[i]++;
      if (i === 0) await slow;
      active--;
      if (i === 2 && reads[i] === 1) return route.abort();
      await route.continue();
    });
    await page.goto(weekly);
    const body = page.locator(".xhs-body");
    await expect(body).toHaveValue(/柚子[\s\S]*芋头[\s\S]*南瓜/);
    await expect(page.getByText("3 家店 · 3 个团", { exact: true })).toBeVisible();
    await expect(page.locator(".weekly-pics img").first()).toHaveAttribute("alt", "本周温村好物");
    expect(await body.evaluate(el => el.getBoundingClientRect().top < document.querySelector(".weekly-pics")!.getBoundingClientRect().top)).toBe(true);
    await body.fill("手稿 · 请保留");
    await page.getByRole("button", { name: "复制正文" }).click();
    expect(await copied(page)).toBe("手稿 · 请保留");
    await body.focus();
    await expect.poll(() => reads[1]).toBe(1);
    release();
    await expect(page.getByText("图片 3/4")).toBeVisible();
    await expect(body).toBeFocused();
    await page.getByRole("button", { name: "重试第 4 张" }).click();
    await expect(page.getByText("图片 4/4")).toBeVisible();
    expect(peak).toBe(2);
    expect(reads).toEqual([1, 1, 2]);
    expect(await page.locator(".weekly-pics a").evaluateAll(links => links.map(a => a.getAttribute("download")?.[0]))).toEqual(["1", "2", "3", "4"]);
    await expect(body).toHaveValue("手稿 · 请保留");
    await fits(page, "finished roundup");
  });

  test("a broken cover photo retries in place without redrawing the saved poster", async ({ browser, request }) => {
    const { id, slug } = await start(request);
    const page = await phone(browser, { session: SESSION.owner });
    await page.route("**/home?weekly=1", route => route.fulfill({ json: {
      now: 100, shops: [], offers: [{ id, title: "雪梨", shop: { slug, name: "梨园", kind: "farm" },
        opensAt: null, closesAt: 500, areas: [], photo: "paper-pear" }],
    } }));
    let broken = true;
    await page.route("**/img/paper-pear", route => broken ? route.abort() : route.fulfill({
      contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><circle r="10"/></svg>',
    }));
    await page.goto(weekly);
    await expect(page.getByText("图片 1/2")).toBeVisible();
    const poster = page.locator(".weekly-slot").nth(1).locator("img");
    await expect(poster).toBeVisible();
    const saved = await poster.elementHandle();
    broken = false;
    await page.getByRole("button", { name: "重试第 1 张" }).click();
    await expect(page.getByText("图片 2/2")).toBeVisible();
    await expect(page.locator(".poster-img").first()).toHaveAttribute("alt", "本周温村好物");
    expect(await saved.evaluate(img => img.isConnected)).toBe(true);
  });

  test("new shops only, switch language, empty week and fresh owner check", async ({ browser }) => {
    const page = await phone(browser, { session: SESSION.owner });
    let empty = false;
    await page.route("**/home?weekly=1", route => route.fulfill({ json: {
      now: 100, offers: [], shops: empty ? [] : [{ name: "芽芽", slug: "sprout", kind: "farm", since: 99, shots: [] }],
    } }));
    await page.goto(weekly);
    await expect(page.locator(".xhs-body")).toHaveValue(/芽芽/);
    await expect(page.locator(".xhs-label + span input")).toHaveValue(/1 家店.*0 个团/);
    await page.locator(".bar-lang").click();
    await expect(page.locator(".xhs-body")).toHaveValue(/New shops: 芽芽/);
    await expect(page.getByRole("button", { name: "Copy text" })).toBeVisible();
    empty = true;
    await page.reload();
    await expect(page.getByText(/No group buys open/)).toBeVisible();
    await expect(page.locator(".xhs-body")).toHaveCount(0);
    const other = await phone(browser, { session: SESSION.leader });
    const calls: string[] = [];
    other.on("request", req => calls.push(req.url()));
    await other.goto(weekly);
    await expect(other.getByText("只有站长能用这一页。")).toBeVisible();
    expect(calls.some(url => url.includes("weekly=1"))).toBe(false);
  });
});
