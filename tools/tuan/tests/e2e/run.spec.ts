// 送货路线 (T115): a round of deliveries planned on 送货, driven a door at a time, and seen by whoever waits; kept on the phone
// where there's no signal; and played at an example shop with nothing sent. Made-up people at made-up doors.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { RunPage } from "../../src/api.ts";
import { vancouverDay } from "../../src/engine/time.ts";
import { SESSION } from "../accounts.ts";
import { as, fits, offerOf, order, phone, putAway, shopOnly, still, storeOf, word } from "./help.ts";

test.afterEach(putAway);

const DOORS = [
  { name: "王小美", phone: "604 555 0141", address: "8181 Example Rd, Richmond V6Y 1A1", area: "列治文", note: "到了打电话" },
  { name: "陈先生", phone: "604 555 0142", address: "88 Example St\nVancouver, BC V5K 1A1", area: "温哥华", note: "" },
  { name: "李阿姨", phone: "604 555 0143", address: "7 Example Ave, Burnaby V5H 1A1", area: "本拿比", note: "" },
  { name: "Kevin", phone: "604 555 0144", address: "9 Example Way, Richmond V6X 1A1", area: "列治文", note: "" },
];
/** A shop with its own goods and a delivery to each door, agreed to. */
async function shop(request: APIRequestContext, doors = DOORS) {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const { rules } = await offerOf(request, id);
  const codes = new Map<string, string>();
  for (const { area, note, address, ...who } of doors) {
    const { code } = (await order(request, id, who, [["五常大米 10kg", 3000]], { how: "delivery", ruleId: rules.find((rule) => rule.label.startsWith(area))!.id, address, note })).order;
    codes.set(who.name, code);
    expect((await request.post(`/tuan/api/my/orders/${code}`, { headers: as(SESSION.leader), data: { do: "confirm" } })).ok()).toBe(true);
  }
  return { slug, id, codes, page: async () => (await (await request.get(`/tuan/api/my/shops/${slug}/run`, { headers: as(SESSION.leader) })).json()) as RunPage };
}
const names = (page: Page) => page.locator("#app ol.run-rows .run-top strong").allTextContents();
const numbers = (page: Page) => page.locator("#app ol.run-rows .run-n").allTextContents();
async function serious(page: Page, where: string): Promise<void> {
  await still(page);
  const found = await new AxeBuilder({ page }).exclude(".toast[data-leaving]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(found.violations.filter((one) => one.impact === "serious" || one.impact === "critical").flatMap((one) => one.nodes.map((node) => `${one.id}: ${node.html.slice(0, 100)}`)), where).toEqual([]);
}

test("planned: what's to go is ticked and in order, one left out, moved by hand and by keyboard; then off, and each buyer sees how many doors are before theirs", async ({ browser, request }) => {
  test.slow();
  const at = await shop(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/orders?shop=${at.slug}`);
  await page.locator(".wb-run", { hasText: "4 单要送" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/s/${at.slug}/run$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("送货");
  await expect(page.getByRole("heading", { name: "这趟送 4 家" })).toBeVisible();
  await expect(page.locator(".run-owed")).toHaveText(`要收 $${(114 * 4).toFixed(2)}`);
  // (Richmond's two side by side, and the numbers as they stand)
  const first = await names(page);
  expect(first).toHaveLength(4);
  expect(Math.abs(first.indexOf("王小美") - first.indexOf("Kevin"))).toBe(1);
  expect(await numbers(page)).toEqual(["1", "2", "3", "4"]);
  await expect(page.locator(".run-sketch .run-dot")).toHaveCount(4);
  await fits(page, "a round, being planned");
  await serious(page, "a round, being planned");

  // left out, and taken along again
  await page.locator(".run-tick", { hasText: "陈先生" }).click();
  await expect(page.getByRole("heading", { name: "这趟送 3 家" })).toBeVisible();
  await expect(page.locator("ul.run-rows .run-tick", { hasText: "陈先生" })).toHaveAttribute("aria-pressed", "false");
  await page.locator(".run-tick", { hasText: "陈先生" }).click();
  expect(await names(page)).toEqual(first);

  // with the arrows, from its handle: which stays the one in hand
  const grip = (name: string) => page.locator(".run-row", { hasText: name }).locator(".run-grip");
  await grip(first[0]).focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => names(page)).toEqual([first[1], first[0], first[2], first[3]]);
  await expect(grip(first[0])).toBeFocused();
  // …and dragged: the last to the top, the others make room, their numbers with them
  await still(page);
  // (over it once it holds still: the page may have been scrolling to the row the arrows moved)
  await grip(first[3]).hover();
  const [from, to] = [(await grip(first[3]).boundingBox())!, (await page.locator("ol.run-rows .run-row").first().boundingBox())!];
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y - 40, { steps: 4 });
  await page.mouse.move(from.x + from.width / 2, to.y + 8, { steps: 8 });
  await expect(page.locator(".run-row[data-held] .run-n")).toHaveText("1");
  await page.mouse.up();
  const dragged = [first[3], first[1], first[0], first[2]];
  await expect.poll(() => names(page)).toEqual(dragged);
  await expect.poll(() => numbers(page)).toEqual(["1", "2", "3", "4"]);
  await page.getByRole("button", { name: "重新排" }).click();
  await expect.poll(() => names(page)).toEqual(first);

  await page.getByRole("button", { name: "出发，送 4 家" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("第 1 家，共 4 家");
  await expect(page.locator(".run-who")).toHaveText(first[0]);
  await fits(page, "a round, on the road");
  await serious(page, "a round, on the road");
  expect((await at.page()).run!.stops.map((stop) => stop.code)).toEqual(first.map((name) => at.codes.get(name)));

  // the last of them, on their own phone: three doors first, and the van's on its way
  const buyer = await phone(browser);
  const last = DOORS.find((door) => door.name === first[3])!;
  await buyer.goto(`/tuan/o/${at.codes.get(last.name)}`);
  await buyer.fill('input[name="tail"]', last.phone.slice(-4));
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".stage-title, h1").filter({ hasText: "正在给你送来" }).first()).toBeVisible();
  await expect(buyer.locator(".page-order")).toContainText("前面还有 3 家");
  await expect(buyer.locator(".road .road-door")).toHaveCount(3);
  await fits(buyer, "a ticket on its way");
  await serious(buyer, "a ticket on its way");
  // (and in the shop's list, whoever's on the road)
  await page.goto(`/tuan/my/orders?shop=${at.slug}`);
  await expect(page.locator(".wb-run")).toContainText("你正在送：去过 0 家，共 4 家");
});

test("driven: handed over with the money taken, taken back, nobody in, another first, another day; and what it came to", async ({ browser, request }) => {
  test.slow();
  const at = await shop(request);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${at.slug}/run`);
  const all = await names(page);
  await page.getByRole("button", { name: "出发，送 4 家" }).click();
  const who = page.locator(".run-who");
  const nth = page.getByRole("heading", { level: 1 });
  await expect(who).toHaveText(all[0]);

  // what a driver needs at a door
  const wang = DOORS[0];
  const card = page.locator(".run-door");
  if (all[0] !== wang.name) await page.locator(".run-row", { hasText: wang.name }).locator(".run-tick").click();
  if (all[0] !== wang.name) await page.getByRole("button", { name: "先去这家" }).click();
  await expect(who).toHaveText(wang.name);
  await expect(card).toContainText("8181 Example Rd, Richmond");
  await expect(card.locator(".run-note")).toHaveText("到了打电话");
  await expect(card.locator(".run-goods li")).toHaveText(["五常大米 10kg×3"]);
  await expect(card.getByRole("link", { name: "导航" })).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&travelmode=driving&destination=8181%20Example/);
  await expect(card.getByRole("link", { name: "打电话" })).toHaveAttribute("href", "tel:+16045550141");
  await expect(card.getByRole("link", { name: "发短信" })).toHaveAttribute("href", /^sms:\+16045550141\?&body=/);

  // handed over, its money taken; taken back; and again
  await page.getByRole("button", { name: "送到了，收了 $114.00" }).click();
  await expect(nth).toHaveText("第 2 家，共 4 家");
  await expect(page.locator(".toast")).toContainText(`${wang.name}，送到了`);
  const its = async (name: string) => (await at.page()).orders.find((one) => one.code === at.codes.get(name));
  await expect.poll(async () => { const one = await its(wang.name); return one && one.pickedAt !== null && one.paidAt !== null; }).toBe(true);
  await page.locator(".toast").getByRole("button", { name: "撤回" }).click();
  await expect(who).toHaveText(wang.name);
  await expect.poll(async () => { const one = await its(wang.name); return [one?.pickedAt, one?.paidAt]; }).toEqual([null, null]);
  // (handed over, and nothing taken for it)
  await page.getByRole("button", { name: "送到了，钱还没收" }).click();
  await expect(nth).toHaveText("第 2 家，共 4 家");
  await expect.poll(async () => { const one = await its(wang.name); return one && one.pickedAt !== null && one.paidAt === null; }).toBe(true);

  // nobody in: the last of the round
  const second = (await who.textContent())!;
  await page.getByRole("button", { name: "没人在" }).click();
  await fits(page, "nobody in");
  await page.getByRole("dialog", { name: `${second}不在` }).getByRole("button", { name: /^最后再来一次/ }).click();
  await expect(who).not.toHaveText(second);
  await expect(page.locator(".run-row").last()).toContainText(second);
  // another one first
  const third = (await page.locator(".run-row .run-top strong").first().textContent())!;
  await page.locator(".run-row", { hasText: third }).locator(".run-tick").click();
  await fits(page, "a door still to come");
  await serious(page, "a door still to come");
  await page.getByRole("dialog", { name: third }).getByRole("button", { name: "先去这家" }).click();
  await expect(who).toHaveText(third);
  // …not today, that one
  await page.getByRole("button", { name: "没人在" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^改天再送/ }).click();
  await expect(nth).toHaveText("第 3 家，共 4 家");
  await page.locator(".run-went summary").click();
  await expect(page.locator(".run-went li")).toHaveCount(2);
  await expect(page.locator(".run-went li").first()).toContainText("改天再送");
  await fits(page, "a round, half way");
  await serious(page, "a round, half way");

  // the rest
  await page.locator(".run-dock .btn-primary").click();
  await expect(nth).toHaveText("第 4 家，共 4 家");
  await expect(who).toHaveText(second);
  await page.locator(".run-dock .btn-primary").click();
  await expect(nth).toHaveText("这趟结束了");
  const over = page.locator(".run-over");
  await expect(over).toContainText("送到 3 家");
  await expect(over).toContainText("收了 $228.00");
  await expect(over).toContainText("1 家改天再送");
  await serious(page, "what a round came to");
  await expect.poll(async () => (await at.page()).run).toBeNull();
  expect((await at.page()).orders.map((one) => one.code)).toEqual([at.codes.get(third)]);
  await over.getByRole("link", { name: "回到订单" }).click();
  await expect(page.locator(".wb-run")).toContainText("1 单要送");
});

test("定制 goes along (T118): ticked once it's ready, its pictures a tap away; and whoever asked for it sees the van coming", async ({ browser, request }) => {
  const at = await shop(request, DOORS.slice(0, 1));
  const plan = { on: true, kinds: [{ id: "cake", name: "定制蛋糕", note: "", from: 6800, photos: [], asks: [] }], lead: 1, ahead: 60, week: Array.from({ length: 7 }, () => true), shut: [], most: 0, deposit: 50, pickup: true, delivery: true, address: "本拿比", note: "" };
  const headers = as(SESSION.leader);
  expect((await request.post(`/tuan/api/my/shops/${at.slug}/custom`, { headers, data: plan })).ok()).toBe(true);
  const cake = async (name: string, phone: string) => {
    const made = await request.post(`/tuan/api/my/shops/${at.slug}/customs`, { headers, data: { key: word() + word(), kind: "cake", name, phone, day: vancouverDay(Date.now()), price: 16800, deposit: 5000, got: "deposit", how: "delivery", address: "77 Example Ave\nRichmond, BC V6Y 1A1", words: "" } });
    expect(made.ok(), await made.text()).toBe(true);
    return ((await made.json()) as { custom: { code: string } }).custom.code;
  };
  const [ready, baking] = [await cake("妮妮妈妈", "604 555 0151"), await cake("周先生", "604 555 0152")];
  expect((await request.post(`/tuan/api/my/customs/${ready}`, { headers, data: { do: "ready" } })).ok()).toBe(true);

  const page = await phone(browser, { session: SESSION.leader });
  // (the way there is over the 定制 too, with the goods in the same count)
  await page.goto(`/tuan/my/orders?shop=${at.slug}&of=made`);
  await page.locator(".wb-run", { hasText: "3 单要送" }).click();
  await expect(page.getByRole("heading", { name: "这趟送 2 家" })).toBeVisible();
  const row = page.locator("ol.run-rows .run-row", { hasText: "妮妮妈妈" });
  await expect(row).toContainText("定制 · 定制蛋糕");
  await expect(row.locator(".run-due")).toHaveText("$118.00");
  // one that's still in the oven isn't ticked, and says so
  await expect(page.locator("ul.run-rows .run-row", { hasText: "周先生" })).toContainText("还没做好");
  await fits(page, "a round with a cake in it");
  await serious(page, "a round with a cake in it");
  await page.getByRole("button", { name: "出发，送 2 家" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("第 1 家，共 2 家");

  // its customer's page, wherever its door is on the way
  const first = (await page.locator(".run-who").textContent()) === "妮妮妈妈";
  const buyer = await phone(browser);
  await buyer.goto(`/tuan/c/${ready}`);
  await buyer.fill('input[name="tail"]', "0151");
  await buyer.getByRole("button", { name: "打开" }).click();
  await expect(buyer.locator(".stage-title")).toHaveText(first ? "下一家就是你" : "正在给你送来");
  await expect(buyer.locator(".road .road-door")).toHaveCount(first ? 0 : 1);
  await fits(buyer, "a cake on its way");
  await serious(buyer, "a cake on its way");

  // at its door: what's left of its price, and its own page for the pictures
  if (!first) await page.locator(".run-dock .btn-primary").click();
  await expect(page.locator(".run-who")).toHaveText("妮妮妈妈");
  await expect(page.locator(".run-goods li")).toHaveText(["定制蛋糕×1"]);
  await expect(page.getByRole("link", { name: "看图和要求" })).toHaveAttribute("href", `/tuan/my/s/${at.slug}/customs/${ready}`);
  await page.getByRole("button", { name: "送到了，收了 $118.00" }).click();
  await expect.poll(async () => ((await (await request.get(`/tuan/api/my/customs/${ready}`, { headers })).json()) as { custom: { status: string; paidAt: number | null } }).custom).toMatchObject({ status: "done", paidAt: expect.any(Number) });
  expect(baking).not.toBe(ready);
});

test("no signal: a door done with stays done on the phone, over a page opened again, and is sent once there is", async ({ browser, request }) => {
  const at = await shop(request, DOORS.slice(0, 2));
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${at.slug}/run`);
  await page.getByRole("button", { name: "出发，送 2 家" }).click();
  const nth = page.getByRole("heading", { level: 1 });
  await expect(nth).toHaveText("第 1 家，共 2 家");
  const name = (await page.locator(".run-who").textContent())!;
  const moves = /\/tuan\/api\/my\/shops\/[^/]+\/run\/[^/]+$/;
  await page.route(moves, (route) => route.abort());
  await page.getByRole("button", { name: "送到了，收了 $114.00" }).click();
  await expect(nth).toHaveText("第 2 家，共 2 家");
  await expect(page.locator(".run-cut")).toHaveText("没信号。先记在这台手机上，有信号就补上。");
  await serious(page, "a round where there's no signal");
  const its = async () => (await at.page()).orders.find((one) => one.code === at.codes.get(name))!;
  expect((await its()).pickedAt).toBeNull();
  // the page opened again: it's still the second door
  await page.reload();
  await expect(nth).toHaveText("第 2 家，共 2 家");
  await page.unroute(moves);
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await expect.poll(async () => (await its()).pickedAt !== null && (await its()).paidAt !== null).toBe(true);
  await expect(page.locator(".run-cut")).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("tuan.run.")))).toEqual([]);
  // changed on the shop's list meanwhile: the driver's page says so, and goes by it
  await page.route(moves, (route) => route.abort());
  await page.locator(".run-dock .btn-primary").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("都送完了");
  await expect(page.locator(".run-cut")).toBeVisible();
  await page.unroute(moves);
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await expect(page.locator(".run-cut")).toHaveCount(0);
  await expect.poll(async () => (await at.page()).orders.length).toBe(0);
});

for (const [locale, words] of [
  ["zh-CN", { plan: "送货", note: "示例：", go: "出发，送 6 家", first: "第 1 家，共 6 家", over: "都送完了", again: "再排一趟" }],
  ["en-CA", { plan: "Deliveries", note: "An example:", go: "Set off: 6 stops", first: "Stop 1 of 6", over: "All done", again: "Plan another run" }],
] as const)
  test(`at an example shop it's played on the phone, on a small one (${locale})`, async ({ browser, request }) => {
    const slug = `demo-${word()}`;
    const made = await request.post("/tuan/api/admin/shops", { headers: as(SESSION.owner), data: { slug, demo: true, name: "示例小厨（测试）", contact: "微信 demo-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] } });
    expect(made.status(), await made.text()).toBe(200);
    await storeOf(request, slug);
    const page = await phone(browser, { locale, viewport: { width: 320, height: 640 } });
    const sent: string[] = [];
    page.on("request", (one) => void (one.method() !== "GET" && one.url().includes("/tuan/api/my/") && sent.push(one.url())));
    await page.goto(`/tuan/my/orders?look=${slug}`);
    await page.locator(".wb-run").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(words.plan);
    await expect(page.locator(".demo-note")).toContainText(words.note);
    await expect(page.locator("ol.run-rows .run-row")).toHaveCount(6);
    await fits(page, "an example's round");
    await page.getByRole("button", { name: words.go }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(words.first);
    await expect(page.locator(".run-door .run-address")).toContainText("Burnaby, BC");
    await expect(page.locator(".run-goods li").first()).not.toHaveText("");
    await fits(page, "an example's round, on the road");
    for (let n = 0; n < 6; n++) await page.locator(".run-dock .btn-primary").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(words.over);
    await fits(page, "an example's round, over");
    await page.getByRole("button", { name: words.again }).click();
    await expect(page.locator("ol.run-rows .run-row")).toHaveCount(6);
    expect(sent).toEqual([]);
  });
