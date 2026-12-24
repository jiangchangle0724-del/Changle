// 帮人开店 (T122): the site's owner gets a shop ready for somebody and sends its link; whoever it's for sees the whole of
// it, signs in, looks it over and takes it, and it's open. The rules and the Worker's side: tests/give.test.ts.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { Made, MyHome, MyOfferDoc } from "../../src/api";
import { SESSION } from "../accounts.ts";
import { offerDoc } from "../sample.ts";
import { as, catchCopies, copied, DAY, fits, phone, putAway, still, word } from "./help.ts";

test.afterEach(putAway);
const owner = as(SESSION.owner);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function readable(page: Page, what: string, within = "#app") {
  await still(page);
  const found = await new AxeBuilder({ page }).include(within).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(found.violations.map((one) => `${what}, ${one.id}: ${one.nodes.map((node) => node.target).join(" ")}`)).toEqual([]);
}
/** One got ready, with the sample's goods on its shelf. */
async function readyOne(request: APIRequestContext, name: string) {
  const made = await request.post("/tuan/api/admin/gives", { headers: owner, data: { name, kind: "kitchen" } });
  expect(made.status(), await made.text()).toBe(201);
  const slug = ((await made.json()) as Made).id;
  await fill(request, slug);
  return slug;
}
async function fill(request: APIRequestContext, slug: string) {
  const store = await request.post(`/tuan/api/my/shops/${slug}/store`, { headers: owner, data: {} });
  expect(store.ok(), await store.text()).toBe(true);
  const { id } = (await store.json()) as Made;
  const doc = (await (await request.get(`/tuan/api/my/offers/${id}/doc`, { headers: owner })).json()) as MyOfferDoc;
  const saved = await request.post(`/tuan/api/my/offers/${id}/doc`, { headers: owner, data: { ...offerDoc(Date.now() + DAY), title: doc.offer.title, open: true } });
  expect(saved.ok(), await saved.text()).toBe(true);
}
const ownerHome = async (request: APIRequestContext) => (await (await request.get("/tuan/api/my", { headers: owner })).json()) as MyHome;
const linkOf = async (request: APIRequestContext, slug: string) => `/tuan/s/${slug}?take=${(await ownerHome(request)).shops.find((shop) => shop.slug === slug)!.give!.key}`;

test("a shop started for a friend, sent, seen whole, and taken: it's theirs and open", async ({ browser, request }, info) => {
  test.slow();
  const name = `阿明的厨房 ${word()}`;
  const steve = await phone(browser, { session: SESSION.owner });
  await catchCopies(steve);
  await steve.goto("/tuan/my/owner");
  await button(steve, "开一家").click();
  const start = steve.getByRole("dialog", { name: "帮人开一家店" });
  await expect(button(steve, "开始弄")).toBeDisabled();
  await start.getByLabel("店叫什么").fill(name);
  await start.getByRole("button", { name: "私厨" }).click();
  await readable(steve, "starting one", ".sheet");
  await button(steve, "开始弄").click();

  // 今天, over a shop that waits: what to do first, and sending it
  await expect(steve.getByRole("heading", { name: "这家店还没交给店主" })).toBeVisible();
  await expect(steve.locator(".wb-name")).toHaveText(name);
  const { slug } = (await ownerHome(request)).shops.find((shop) => shop.name === name)!;
  await expect(steve.getByText("还没人打开")).toBeVisible();
  await fill(request, slug);
  await steve.reload();
  await expect(steve.getByRole("link", { name: /看看他会看到什么/ })).toBeVisible();
  await readable(steve, "today, over a shop that waits");
  await button(steve, "发给店主").click();
  const send = steve.getByRole("dialog", { name: "发给店主" });
  await readable(steve, "sending it", ".sheet");
  await send.getByRole("button", { name: "复制这段话" }).click();
  await expect(send.getByRole("button", { name: "复制好了" })).toBeVisible();
  const link = await linkOf(request, slug);
  expect(await copied(steve)).toBe(`「${name}」这家店我帮你开好了，点开看看，喜欢就收下：${new URL(link, steve.url()).href}`);

  // nobody else sees it, by its address or on home
  const stranger = await phone(browser);
  await stranger.goto(`/tuan/s/${slug}`);
  await expect(stranger.getByText(name)).toHaveCount(0);

  // whoever it's for: the whole shop as buyers will see it; a tap into it says when
  const friend = await phone(browser);
  await friend.goto(link);
  await expect(friend.getByText("这家店是给你开好的，现在只有你看得到。")).toBeVisible();
  await expect(friend.getByRole("heading", { level: 1 })).toHaveText(name);
  await friend.locator(".good-buy .add").first().click();
  await expect(friend.getByText("收下以后，客人就能这样点进来")).toBeVisible();
  await friend.locator("a.good").first().click();
  await expect(friend).toHaveURL(link);
  await expect(friend.getByRole("link", { name: /想开一家自己的小店/ })).toHaveCount(0);
  await readable(friend, "their shop, before it's theirs");
  // (the owner sees it was opened)
  await steve.reload();
  await expect(steve.getByText(/打开过$/)).toBeVisible();

  // they sign in, look it over, say how they're paid, tick the line
  await friend.getByRole("link", { name: "收下这家店" }).click();
  await expect(friend.getByRole("heading", { name: "登录一下，店就是你的" })).toBeVisible();
  await readable(friend, "signing in to take it");
  const taker = info.project.name === "webkit" ? SESSION.takerWebkit : SESSION.takerChromium;
  await friend.evaluate((session) => localStorage.setItem("changle.session", session), taker);
  await friend.reload();
  await expect(friend.getByRole("heading", { name: "看看对不对" })).toBeVisible();
  await friend.locator("label", { hasText: "e-Transfer" }).first().click();
  await friend.locator('[name="pay-email"]').fill("ming@example.com");
  await friend.locator('[name="wechat"]').fill("ming-kitchen");
  await readable(friend, "looking it over");
  await button(friend, "下一步").click();
  await expect(friend.getByRole("heading", { name: "最后一步" })).toBeVisible();
  await readable(friend, "the last step");
  await friend.locator(".apply-declare").click();
  await button(friend, "收下，开门").click();
  await expect(friend.getByRole("heading", { name: `「${name}」是你的了` })).toBeVisible();
  await readable(friend, "it's theirs");
  await friend.getByRole("link", { name: "去我的店" }).click();
  await expect(friend.locator(".wb-name")).toHaveText(name);
  await expect(friend.getByText("还没交给店主")).toHaveCount(0);

  // open to everybody; its link is used up, and the owner's list has it no more
  await stranger.reload();
  await expect(stranger.getByRole("heading", { level: 1 })).toHaveText(name);
  await stranger.evaluate((session) => localStorage.setItem("changle.session", session), SESSION.visitor);
  await stranger.goto(link.replace(/^.*take=/, "/tuan/my/take/"));
  await expect(stranger.getByRole("heading", { name: "这家店已经有人收下了" })).toBeVisible();
  await steve.goto("/tuan/my/owner");
  await expect(steve.getByRole("heading", { name: "帮人开一家店" })).toBeVisible();
  await expect(steve.locator('section[aria-labelledby="give-start"]')).not.toContainText(name);
});

test("a new link stops the old one, on a small phone in English", async ({ browser, request }) => {
  const slug = await readyOne(request, `Mimi's Kitchen ${word()}`);
  const link = await linkOf(request, slug);
  const small = { locale: "en-CA", viewport: { width: 320, height: 640 } };
  const friend = await phone(browser, small);
  await friend.goto(link);
  await expect(friend.getByText("This shop was made ready for you. Nobody else can see it yet.")).toBeVisible();
  await fits(friend, "their shop, before it's theirs");
  const steve = await phone(browser, { ...small, session: SESSION.owner });
  await steve.goto(`/tuan/my?shop=${slug}`);
  await fits(steve, "today, over a shop that waits");
  await button(steve, "Send it to its owner").click();
  await fits(steve, "sending it");
  await button(steve, "Make a new link").click();
  await expect(steve.getByText("Done. The old link no longer opens")).toBeVisible();
  const next = await linkOf(request, slug);
  expect(next).not.toBe(link);
  await friend.goto(link);
  await expect(friend.getByRole("heading", { name: "This link doesn't open any more" })).toBeVisible();
  await fits(friend, "the old link");
  await readable(friend, "the old link");
  await friend.goto(next);
  await friend.getByRole("link", { name: "Make it mine" }).click();
  await expect(friend.getByRole("heading", { name: "Sign in, and the shop is yours" })).toBeVisible();
  await fits(friend, "signing in to take it");
});
