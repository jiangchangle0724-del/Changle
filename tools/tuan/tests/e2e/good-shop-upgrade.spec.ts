import { expect, test, type APIRequestContext } from "@playwright/test";
import { vancouverHour } from "../../src/engine/time.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { SESSION } from "../accounts.ts";
import { as, DAY, fits, offerOf, order, shopOnly, start, still, WECHAT } from "./help.ts";

const box = { name: "云朵饼 Cloud biscuits", price: 1250, unit: "box", stock: 2000, detail: "四块装 · Box of four" };
// On Sunday morning, skip a partial day so the first time is always 11:00.
const plan = { days: [0], from: 660, to: 720, length: 30, lead: [10, 11].includes(vancouverHour(Date.now())) ? 120 : 0, cap: 19, ahead: 9 };
const points = [{ name: "Mint", area: "burnaby" }, { name: "Fern", area: "richmond" }];
const rules = [{ label: "Pebble Bay", fee: 500 }];
const headers = as(SESSION.leader);

async function store(request: APIRequestContext, slug: string, data: Record<string, unknown>) {
  const made = await request.post(`/tuan/api/my/shops/${slug}/store`, { headers, data: {} });
  expect(made.ok(), await made.text()).toBe(true);
  const { id } = await made.json();
  const path = `/tuan/api/my/offers/${id}/doc`;
  const { offer } = await (await request.get(path, { headers })).json();
  const saved = await request.post(path, { headers, data: { ...offer, open: true, points, rules, ...data } });
  expect(saved.ok(), await saved.text()).toBe(true);
  return offerOf(request, id);
}

test.describe("02 · pickup capacity is separate from stock", () => {
  for (const lang of ["zh", "en"]) {
    test(`${lang} · 2 boxes, 19 slots, one, full, unlimited and no plan`, async ({ page, request }) => {
      const zh = lang === "zh";
      await page.addInitScript(value => localStorage.setItem("tuan.lang", value), lang);
      for (const cap of [19, 1, 0, null]) {
        const { slug } = await shopOnly(request);
        const offer = await store(request, slug, {
          items: [box, { ...box, name: "Pebbles" }],
          slots: cap === null ? null : { ...plan, cap },
        });
        const shop = `/tuan/s/${slug}`;
        await page.goto(shop);
        const tile = page.locator(".good-cell").first();
        // the pickup slip says it once for the whole shop: the first time free, and how many it takes once they're few
        const slip = page.locator(".slip");
        const ask = zh ? "取货时间问店家" : "Ask the shop for pickup times";
        const first = (time: string) => zh ? `最早 ${time} 可取` : `Pickup from ${time}`;
        await expect(slip.locator(".slip-when")).toHaveText(cap === null ? ask : first(zh ? "11:00" : "11 am"));
        if (cap !== null) await expect(slip.locator(".slip-day")).toHaveText(zh ? /周日|今天|明天/ : /Sun|Today|Tomorrow/);
        const few = slip.locator(".slip-few");
        if (cap === 1) await expect(few).toHaveText(zh ? "还可约 1 单" : "1 slot left");
        else await expect(few).toHaveCount(0);
        await tile.locator(".good-name").click();
        await expect(page.locator(".detail-info .slip .slip-when")).toHaveText(cap === null ? ask : first(zh ? "11:00" : "11 am"));
        if (cap === 1) {
          // Fill the first time with a different good. Both boxes are still available.
          await order(request, offer.offer.id, { name: "Fern", phone: "6045550136" }, [["Pebbles", 1000]], { slot: offer.slots![0].slots[0].at });
          await page.goto(shop);
          await expect(slip.locator(".slip-when")).toHaveText(first(zh ? "11:30" : "11:30 am"));
          await expect(few).toHaveText(zh ? "还可约 1 单" : "1 slot left");
        }
      }
    });

    test(`${lang} · filtered group detail has a single order deadline`, async ({ page, request }) => {
      const group = await start(request, { items: [box], points, rules, slots: plan });
      const offer = await offerOf(request, group.id);
      await page.addInitScript(value => {
        localStorage.setItem("tuan.lang", value);
        localStorage.setItem("tuan.pickup", JSON.stringify({ method: "pickup" }));
      }, lang);
      await page.goto(`${group.url}/${offer.items[0].id}`);
      const info = page.locator(".detail-info");
      await expect(info.locator(".slip-when")).toHaveText(lang === "zh" ? "最早 11:00 可取" : "Pickup from 11 am");
      expect((await info.innerText()).match(/下单截止|截单|Order by|Closes/g)).toEqual([lang === "zh" ? "下单截止" : "Order by"]);
    });
  }
});

async function photo(request: APIRequestContext, slug: string, tag: number) {
  const buffer = Buffer.concat([Buffer.from(JPEG_BASE64, "base64"), Buffer.from([tag])]);
  const jpeg = { name: "cloud.jpg", mimeType: "image/jpeg", buffer };
  const sent = await request.post(`/tuan/api/my/shops/${slug}/photos`, { headers, multipart: { large: jpeg, small: jpeg } });
  expect(sent.ok(), await sent.text()).toBe(true);
  return (await sent.json()).id as string;
}

test.describe("12 · slow reviews", () => {
  let urls: string[];
  test.beforeAll(async ({ request }) => {
    const { slug } = await shopOnly(request);
    const first = await photo(request, slug, 12);
    const second = await photo(request, slug, 13);
    const offer = await store(request, slug, {
      items: [
        { ...box, photo: first, photos: [second] },
        { ...box, name: "Small batch lemon and elderflower cloud biscuits for sharing" },
        { ...box, name: "Snow", photo: second },
      ],
    });
    urls = offer.items.map(item => `/tuan/t/${offer.offer.id}/${item.id}`);
  });

  for (const [scenario, count, english] of [
    ["none", 0, false], ["two", 2, false], ["many", 12, true], ["timeout", -1, false], ["long English without photo", 2, true],
  ] as const) {
    test(scenario, async ({ page, browserName }) => {
      const plain = scenario === "long English without photo";
      await page.setViewportSize(plain ? { width: 320, height: 568 } : { width: 390, height: 844 });
      await page.addInitScript(lang => {
        localStorage.setItem("tuan.lang", lang);
        if (!PerformanceObserver.supportedEntryTypes.includes("layout-shift")) return;
        const metrics = Object.assign(window, { shift: 0 });
        new PerformanceObserver(list => {
          for (const entry of list.getEntries() as (PerformanceEntry & { hadRecentInput: boolean; value: number })[]) {
            if (!entry.hadRecentInput) metrics.shift += entry.value;
          }
        }).observe({ type: "layout-shift", buffered: true });
      }, english ? "en" : "zh");
      let release!: () => void;
      const ready = new Promise<void>(resolve => { release = resolve; });
      const endpoint = "**/api/offers/*/goods/*";
      await page.route(endpoint, async route => {
        await ready;
        await new Promise(done => setTimeout(done, 1000));
        if (count < 0) return route.abort("timedout");
        const reviews = Array.from({ length: count }, (_, i) => ({
          stars: 5, words: "Soft and light. ".repeat(10), name: "C*", goods: box.name,
          reply: "", photos: [], at: Date.now() - i, ref: "", helpful: 0,
        }));
        await route.fulfill({ json: { reviews, count, stars: count > 2 ? 5 : null, questions: [], questionCount: 0, shots: [], shotCount: 0 } });
      });
      const reply = count < 0 ? page.waitForEvent("requestfailed", r => r.url().includes("/goods/")) : page.waitForResponse(endpoint);
      await page.goto(urls[plain ? 1 : 0]);
      const chip = page.locator(".detail-info .slip");
      const meta = page.locator(".detail-meta");
      await expect(chip).toBeVisible();
      // (the shop's line keeps its place till what's said of it has come; what's under the reviews waits for them)
      await expect(meta).toHaveText("");
      await expect(page.locator("#good-reviews [aria-busy]")).toBeVisible();
      await expect(page.locator("#good-questions, .detail-more")).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      await still(page);
      const before = (await chip.boundingBox())!.y;
      const initial = await meta.boundingBox();
      release();
      await reply;
      await expect(meta).toContainText(english ? "Group buys" : "团长");
      await expect(page.locator("#good-questions")).toBeVisible();
      await expect(page.locator(".detail-more")).toBeVisible();
      if (count < 0) await expect(page.locator("#good-reviews a")).toHaveAttribute("href", /#reviews$/);
      await still(page);
      const after = (await chip.boundingBox())!.y;
      expect.soft(Math.abs(after - before)).toBeLessThanOrEqual(1);
      expect.soft(initial?.y ?? 0).toBeGreaterThan(before);
      expect.soft((await meta.boundingBox())?.height).toBe(initial?.height);
      if (browserName === "chromium") {
        const shift = await page.evaluate(() => (window as Window & { shift?: number }).shift);
        console.log(`${scenario}: pickup Δ ${after - before}px, total layout shift ${shift}`);
        expect.soft(shift).toBeLessThan(0.02);
      }
      await expect(page.getByText(box.detail, { exact: true })).toBeVisible();
      if (!plain) {
        const photos = page.locator(".detail-photo");
        await expect(photos.first()).toHaveAttribute("fetchpriority", "high");
        await expect(photos.last()).toHaveAttribute("loading", "lazy");
      } else await expect(page.locator(".detail-plain")).toBeVisible();
      if (count > 0) {
        // (stars from three reviews on; until then, how many there are)
        await expect(meta.locator(".rating")).toHaveText(count > 2 ? `5.0(${count})` : english ? `${count} reviews` : `${count} 条评价`);
        await expect(page.locator("#good-reviews .review")).toHaveCount(count);
      } else await expect(meta).toHaveText(english ? "Group buys" : "团长");
      await fits(page, scenario);
    });
  }
});

test.describe("13 · the shop's first screen", () => {
  test.use({ userAgent: WECHAT });
  let shop: string, small: string;
  const longName = "TheLittleMoonAndMarshmallowCloudKitchen";
  test.beforeAll(async ({ request }) => {
    for (const pictured of [true, false]) {
      const { slug } = await shopOnly(request);
      const cover = pictured ? await photo(request, slug, 21) : null;
      const first = pictured ? await photo(request, slug, 22) : null;
      const saved = await request.post(`/tuan/api/my/shops/${slug}`, { headers, data: {
        name: pictured ? "云朵 Cloud" : longName, tagline: "每天现烤 · Baked daily", pay: "Cash",
        look: { cover, logo: cover }, invite: { off: 500, min: 3000, days: 7 },
      } });
      expect(saved.ok(), await saved.text()).toBe(true);
      await store(request, slug, {
        slots: { ...plan, days: [0, 1, 2, 3, 4, 5, 6] },
        items: [
          pictured ? { ...box, photo: first } : { name: "Loose tea", unit: "lb", price: 850 },
          // (enough of them for the shop's own search)
          ...["Puff", "Cedar", "Elm", "Maple", "Birch", "Hazel", "Willow", "Aspen", "Alder", "Rowan", "Larch"].map(name => ({ ...box, name })),
        ],
      });
      if (pictured) shop = `/tuan/s/${slug}`;
      else small = `/tuan/s/${slug}`;
    }
  });

  for (const lang of ["zh", "en"]) {
    const zh = lang === "zh";
    test(`${lang} · 390, add without scrolling, undo and search`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ reducedMotion: zh ? "no-preference" : "reduce" });
      await page.addInitScript(value => localStorage.setItem("tuan.lang", value), lang);
      await page.goto(shop);
      await page.evaluate(() => document.fonts.ready);
      await still(page);
      const first = page.locator(".good-cell").first();
      const add = first.locator("button.add");
      await expect(first.locator(".good-price")).toContainText("$12.50");
      await expect(page.locator(".shop-head .slip-where")).toHaveText(zh ? "Mint 另有 1 处 · 也送货" : "Mint +1 more · delivery too");
      await expect(page.locator(".home-kinds")).toHaveCount(0);
      await expect(page.locator(".cover-img")).toBeVisible();
      await expect(page.locator(".shop-logo img")).toBeVisible();
      for (const part of [first.locator(".good-pic"), first.locator(".good-price"), add]) {
        await expect(part).toBeInViewport({ ratio: 1 });
      }
      await expect(add).toHaveAccessibleName(`${zh ? "加一盒" : "Add one box"} ${box.name}`);
      await fits(page, "shop before adding");
      // The product link and the add button need distinct hit targets, including in WebKit.
      await first.locator("a.good").click({ trial: true, timeout: 3000 });
      await add.click();
      await expect(first.locator(".pic-n")).toHaveText("1");
      expect(await page.evaluate(() => scrollY)).toBe(0);
      // (its pill grows out of the + that was tapped; where nothing may move, it's just there)
      const animation = await first.locator(".pic-step").evaluate(el => {
        const style = getComputedStyle(el, "::before");
        return [style.animationName, style.animationDuration, style.animationTimingFunction, style.animationIterationCount];
      });
      if (zh) {
        expect(animation[0]).toBe("pic-open");
        expect(parseFloat(animation[1])).toBeCloseTo(0.2);
        expect(animation[2].replaceAll(" ", "")).toBe("cubic-bezier(0.16,1,0.3,1)");
        expect(animation[3]).toBe("1");
      } else expect(animation[0]).toBe("none");
      await expect(page.locator(".dock-total")).toHaveText("$12.50");
      await first.locator(".pic-less").click();
      await expect(page.locator(".dock")).toHaveCount(0);
      await page.getByRole("searchbox").fill("Maple");
      await expect(page.locator(".good-name")).toHaveText(["Maple"]);
    });

    test(`${lang} · 320, long product names wrap in their rows without horizontal scrolling`, async ({ page, request }) => {
      const name = zh ? "云朵柠檬饼".repeat(12) : "CloudBiscuit".repeat(5);
      const { slug } = await shopOnly(request);
      await store(request, slug, { items: [{ ...box, name }, box] });
      await page.setViewportSize({ width: 320, height: 568 });
      await page.addInitScript(value => localStorage.setItem("tuan.lang", value), lang);
      await page.goto(`/tuan/s/${slug}`);
      const cells = page.locator(".goods .good-cell");
      await expect(cells).toHaveCount(2);
      await expect(cells.first().locator(".good-name")).toHaveText(name);
      await page.evaluate(() => document.fonts.ready);
      await fits(page, `320 ${lang} long product name`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      const [first, next] = await cells.evaluateAll(tiles => tiles.map(tile => {
        const { top, bottom, right, width } = tile.getBoundingClientRect();
        const { position, minWidth } = getComputedStyle(tile);
        return { top, bottom, right, width, position, minWidth };
      }));
      expect(first.bottom).toBeLessThanOrEqual(next.top + 1);
      expect(first.width).toBeCloseTo(next.width, 0);
      expect(next.right).toBeLessThanOrEqual(320);
      for (const cell of [first, next]) expect(cell).toMatchObject({ position: "relative", minWidth: "0px" });
    });

    test(`${lang} · 320, wrapped name, no photo, weighed good`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.addInitScript(value => localStorage.setItem("tuan.lang", value), lang);
      await page.goto(small);
      await expect(page.locator(".shop-title h1")).toHaveText(longName);
      await fits(page, "narrow shop");
      const first = page.locator(".good-cell").first();
      // (no picture: a row is its words alone)
      await expect(first.locator(".good-pic")).toHaveCount(0);
      await expect(first.locator(".good-price")).toContainText("$8.50");
      await first.locator("button.add").click();
      await expect(page.getByRole("dialog", { name: "Loose tea" })).toBeVisible();
      await fits(page, "how much of it, at 320");
    });
  }

  test("a duplicate group cover goes, a separate one stays", async ({ page, request }) => {
    const { slug } = await shopOnly(request);
    const pic = await photo(request, slug, 24);
    const path = `/tuan/api/my/shops/${slug}`;
    const saved = await request.post(path, { headers, data: { name: "Rain", pay: "Cash", look: { cover: pic } } });
    expect(saved.ok(), await saved.text()).toBe(true);
    for (const photo of [pic, null]) {
      const group = await request.post(path + "/offers", { headers, data: {
        title: "Cloud day", closesAt: Date.now() + DAY, points, rules, items: [{ ...box, photo }],
      } });
      expect(group.ok(), await group.text()).toBe(true);
      await page.goto(`/tuan/t/${(await group.json()).id}`);
      await expect(page.locator(".item")).toHaveCount(1);
      await expect(page.locator(".cover")).toHaveCount(photo ? 0 : 1);
      await expect(page.locator(photo ? ".item img" : ".cover-img")).toHaveAttribute("src", new RegExp(pic));
    }
  });
});
