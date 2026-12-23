// 评价：来过的、定做的也能评 (T100; src/client/ui/ReviewForm.tsx, Visits.tsx): a time booked and over is reviewed from its
// page, by way of 我的, and shows on the shop's; whoever has just paid says so at the table; a cake is reviewed with its
// picture. Five stars to begin with, the rest once some are picked. Made-up people only.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { TablePage } from "../../src/api.ts";
import { SESSION } from "../accounts.ts";
import { JPEG_BASE64 } from "../photo.ts";
import { as, fits, phone, putAway, word } from "./help.ts";

test.afterEach(putAway);

const NET = { "cf-connecting-ip": "198.51.100.88" };
const HALL = {
  on: true, unit: "table", shared: 0, kinds: [{ id: "pool", name: "中式八球", note: "", count: 6, price: 1800, seats: 6, minutes: null }],
  week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 240, lead: 0, ahead: 14, hold: 15, gap: 0, ask: false, live: true, line: false, address: "", note: "",
};
const CAKES = {
  on: true, kinds: [{ id: "cake", name: "定制蛋糕", note: "", from: 6800, photos: [], asks: [] }],
  week: Array.from({ length: 7 }, () => true), shut: [], lead: 1, ahead: 60, most: 0, deposit: 0, pickup: true, delivery: false, address: "", note: "",
};
const leader = as(SESSION.leader);
const key = () => `${word()}${word()}${word()}`;
const ok = async (sent: Promise<{ ok(): boolean; text(): Promise<string>; json(): Promise<unknown> }>) => {
  const got = await sent;
  expect(got.ok(), await got.text()).toBe(true);
  return (await got.json()) as Record<string, never>;
};
async function hall(request: APIRequestContext): Promise<{ slug: string; mark: string }> {
  const slug = `visit-${word()}`;
  await ok(request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "八号台球（测试）", kind: "play", contact: "微信 hall-test", members: ["leader@example.com"] } }));
  await ok(request.post(`/tuan/api/my/shops/${slug}/booking`, { headers: leader, data: HALL }));
  const { codes } = (await ok(request.post(`/tuan/api/my/shops/${slug}/codes`, { headers: leader, data: { on: true, menu: [] } }))) as unknown as { codes: { mark: string } };
  return { slug, mark: codes.mark };
}
/** A booking somebody made on this phone: its page has been opened there. */
async function booked(request: APIRequestContext, page: Page, slug: string, name = "王小美"): Promise<string> {
  const at = Math.ceil((Date.now() + 5 * 60_000) / 1_800_000) * 1_800_000;
  const { booking } = (await ok(request.post(`/tuan/api/shops/${slug}/bookings`, { headers: NET, data: { key: key(), kind: "pool", at, minutes: 60, people: 2, name, phone: "604-555-0188" } }))) as unknown as { booking: { code: string } };
  await page.goto(`/tuan/b/${booking.code}`);
  await page.fill('input[name="tail"]', "0188");
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator(".ticket")).toBeVisible();
  return booking.code;
}
const does = (request: APIRequestContext, code: string, move: string) => ok(request.post(`/tuan/api/my/bookings/${code}`, { headers: leader, data: { do: move } }));
const stars = (page: Page) => page.locator(".star-picks");

test("a time booked and over: stars first, then the rest; 我的 leads to it, and the shop's page shows it", async ({ browser, request }) => {
  const { slug } = await hall(request);
  const page = await phone(browser);
  const code = await booked(request, page, slug);
  await does(request, code, "here");
  await page.reload();
  await expect(page.locator(".stage-title")).toBeVisible();
  await expect(stars(page)).toHaveCount(0);
  await does(request, code, "done");
  await page.reload();
  await expect(page.getByRole("heading", { name: "这次体验怎么样？" })).toBeVisible();
  // five stars, and nothing else to fill in yet
  await expect(page.getByRole("radio")).toHaveCount(5);
  await expect(page.locator('[name="words"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "发表评价" })).toHaveCount(0);
  await fits(page, "a booking that's over");

  // (as it's kept on the phone: its time come, and nothing said)
  await page.evaluate((mine) => {
    const held = JSON.parse(localStorage.getItem("tuan.bookings")!);
    localStorage.setItem("tuan.bookings", JSON.stringify(held.map((one: { code: string; card: object }) => (one.code === mine ? { ...one, card: { ...one.card, at: Date.now() - 7_200_000, end: Date.now() - 3_600_000, status: "here", mayReview: undefined } } : one))));
  }, code);
  await page.goto("/tuan/me");
  const visit = page.locator("#me-visits ~ .me-past > li");
  await expect(visit).toHaveCount(1);
  await expect(visit).toContainText("八号台球（测试）");
  // (nothing ordered on it, and it doesn't say so)
  await expect(page.locator(".me-none")).toHaveCount(0);
  await fits(page, "我的 with a visit to review");
  await visit.getByRole("link", { name: "去评价" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/b/${code}$`));
  await expect(stars(page)).toBeInViewport();
  await page.getByRole("radio", { name: "3 星" }).check();
  await expect(stars(page)).toContainText("还行");
  await page.getByRole("radio", { name: "5 星" }).check();
  await expect(stars(page)).toContainText("太棒了");
  await expect(page.locator(".star-pick[data-lit]")).toHaveCount(5);
  await page.locator('[name="words"]').fill("到了直接开打");
  await fits(page, "a visit's review being written");
  await page.getByRole("button", { name: "发表评价" }).click();
  await expect(page.getByRole("heading", { name: "谢谢你的评价" })).toBeVisible();
  await expect(page.locator(".review-saved")).toContainText("到了直接开打");
  await page.goto("/tuan/me");
  await expect(visit).toHaveCount(1);
  await expect(visit.getByRole("link", { name: "去评价" })).toHaveCount(0);
  await page.goto(`/tuan/s/${slug}`);
  await expect(page.locator("#reviews .review")).toContainText("来过：中式八球");
  await expect(page.locator("#reviews .review-name")).toHaveText("王*美");
  // the shop answers it from its desk
  const desk = await phone(browser, { session: SESSION.leader });
  await desk.goto(`/tuan/my/shop?shop=${slug}&open=reviews`);
  const reviews = desk.getByRole("dialog");
  await reviews.locator('[name="reply"]').fill("下次给你留 3 号台");
  await reviews.getByRole("button", { name: "回复" }).click();
  await expect(reviews.locator(".review-reply")).toContainText("下次给你留 3 号台");
  await page.goto(`/tuan/b/${code}`);
  await expect(page.locator(".review-saved .review-reply")).toContainText("下次给你留 3 号台");
});

test("at the table, once the bill is closed: stars and a word, nobody's name", async ({ browser, request }) => {
  const { slug, mark } = await hall(request);
  const page = await phone(browser, { extraHTTPHeaders: NET });
  await ok(request.post(`/tuan/api/my/shops/${slug}/bookings`, { headers: leader, data: { key: key(), kind: "pool", place: 2, walkin: true } }));
  // (an hour goes by in the answers: the clock here can't be put on)
  const at = Date.now();
  let said: { stars: number; words: string; at: number } | null = null;
  const over = (page: TablePage): TablePage => ({ ...page, stay: null, over: { at, minutes: 83, amount: 2700, stars: said?.stars ?? null } });
  await page.route(`**/tuan/api/shops/${slug}/table/**`, async (route) => {
    if (route.request().method() === "POST") {
      const sent = route.request().postDataJSON();
      expect(sent).toMatchObject({ what: "review", at });
      said = sent;
      return route.fulfill({ status: 201, json: over(await (await request.get(`/tuan/api/shops/${slug}/table/${mark}-pool-2`)).json()) });
    }
    return route.fulfill({ json: over(await (await route.fetch()).json()) });
  });
  await page.goto(`/tuan/s/${slug}/${mark}-pool-2`);
  await page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator(".felt")).toContainText("$27.00");
  await expect(page.getByRole("radio")).toHaveCount(5);
  await page.getByRole("radio", { name: "4 星" }).check();
  await expect(page.locator('[name="photo"]')).toHaveCount(0);
  await page.locator('[name="words"]').fill("可乐送得快");
  await fits(page, "a table's page being reviewed");
  await page.getByRole("button", { name: "发表评价" }).click();
  await expect(page.getByRole("heading", { name: "谢谢你的评价" })).toBeVisible();
  await expect(page.locator(".review-saved .stars")).toHaveAttribute("aria-label", "4 星");
  expect(said).toMatchObject({ stars: 4, words: "可乐送得快" });
});

for (const locale of ["zh-CN", "en-CA"]) {
  test(`a cake is reviewed with its picture, on a small phone (${locale})`, async ({ browser, request }) => {
    const zh = locale === "zh-CN";
    const slug = `cake-${word()}`;
    await ok(request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, name: "云朵烘焙", kind: "bakery", contact: "微信 cloud-test", members: ["leader@example.com"] } }));
    await ok(request.post(`/tuan/api/my/shops/${slug}/custom`, { headers: leader, data: CAKES }));
    const day = new Date(Date.now() + 6 * 86_400_000 - 7 * 3_600_000).toISOString().slice(0, 10);
    const { custom: { code } } = (await ok(request.post(`/tuan/api/shops/${slug}/customs`, { headers: NET, data: { key: key(), kind: "cake", answers: {}, words: "一只小兔子", day, how: "pickup", name: "李雷", phone: "604-555-0189" } }))) as unknown as { custom: { code: string } };
    await ok(request.post(`/tuan/api/my/customs/${code}`, { headers: leader, data: { do: "quote", price: 8800, deposit: 0, words: "", days: 3 } }));
    await ok(request.post(`/tuan/api/customs/${code}`, { headers: { "x-tail": "0189" }, data: { do: "agree", price: 8800 } }));
    for (const step of ["making", "ready", "done"]) await ok(request.post(`/tuan/api/my/customs/${code}`, { headers: leader, data: { do: step } }));
    const page = await phone(browser, { viewport: { width: 320, height: 640 }, locale });
    await page.goto(`/tuan/c/${code}?review=1`);
    await page.fill('input[name="tail"]', "0189");
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByRole("heading", { name: zh ? "做得合心意吗？" : "How did it turn out?" })).toBeInViewport();
    await page.getByRole("radio").nth(4).check();
    await page.locator('input[name="photo"]').setInputFiles({ name: "cake.jpg", mimeType: "image/jpeg", buffer: Buffer.from(JPEG_BASE64, "base64") });
    await expect(page.locator(".album-pic")).toHaveCount(1);
    await fits(page, `a cake's review being written, ${locale}`);
    await page.getByRole("button", { name: zh ? "发表评价" : "Post review" }).click();
    await expect(page.locator(".review-saved .review-photo")).toHaveCount(1);
    await page.goto(`/tuan/s/${slug}`);
    await expect(page.locator("#reviews .review")).toContainText(zh ? "定做的：定制蛋糕" : "Made to order:");
    await expect(page.locator("#reviews .review-photo")).toHaveCount(1);
  });
}
