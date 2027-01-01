// 放到手机桌面 (T116): how to put the app on a phone's home screen, taught where someone wants it (src/client/ui/
// InstallSheet.tsx): from 我的's card, and from any bell on an iPhone, which can be told of things only from there. The
// taps are the ones of the Safari it's open in, called what the phone calls them; and 今天 asks a merchant for the bell.
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { catchCopies, copied, fits, phone, putAway, start, still, WECHAT } from "./help.ts";

test.afterEach(putAway);

const safari = (version: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Mobile/15E148 Safari/604.1`;
const guide = (page: Page) => page.getByRole("dialog", { name: "放到手机桌面" });
const taps = (page: Page) => page.locator(".put-say");
const TOP = ["点「共享」", "点「查看更多」", "点「添加到主屏幕」", "点右上角的「添加」"];

test("我的's card shows how, by the Safari it's open in; a tap on a step shows it and stays there; turned down, the card is gone for good on this phone", async ({ browser }) => {
  for (const [version, first] of [["27.0", ["点网址左边的按钮", ...TOP]], ["26.5", ["点网址右边的三个点", ...TOP]], ["18.6", ["点最下面中间的按钮", "点「添加到主屏幕」", "点右上角的「添加」"]]] as const) {
    const page = await phone(browser, { userAgent: safari(version) });
    await page.goto("/tuan/me");
    const card = page.locator(".install");
    await expect(card.locator(".install-title")).toHaveText("把温村好物放到手机桌面");
    await card.getByRole("button", { name: "看怎么放" }).click();
    await expect(taps(page)).toHaveText([...first, "以后从桌面打开它"]);
    // it plays by itself, from the first; an arrow points at the browser's own button, under the sheet
    await expect(page.locator(".put-step").first()).toHaveAttribute("aria-current", "step");
    await expect(page.locator(".put-aim")).toHaveText("从这里开始");
    const add = page.getByRole("button", { name: "点「添加到主屏幕」" });
    await add.click();
    await expect(add).toHaveAttribute("aria-current", "step");
    await expect(page.locator(".put-step[aria-current]")).toHaveCount(1);
    await fits(page, `how to put it on the home screen, Safari ${version}`);
    if (version !== "27.0") continue;
    await page.locator(".put-else summary").click();
    await expect(page.locator(".put-else .hint").last()).toContainText("点「编辑操作」加上");
    // the phone's back button closes it, and 我的 is as it was
    await page.goBack();
    await expect(guide(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/tuan\/me$/);
    await card.getByRole("button", { name: "不用了" }).click();
    await expect(card).toHaveCount(0);
    await page.reload();
    await expect(page.locator(".me-head h1")).toBeVisible();
    await expect(card).toHaveCount(0);
  }
});

test("Safari's bar drawn in: that's the first tap, and once its buttons are back the arrow has gone on to them", async ({ browser }) => {
  const page = await phone(browser, { userAgent: safari("27.0") });
  await page.goto("/tuan/me");
  await page.getByRole("button", { name: "看怎么放" }).click();
  await expect(taps(page).first()).toHaveText("点网址左边的按钮");
  // (no browser here draws its bar in: the page is taller than its least by as much)
  const drawnIn = (by: number) =>
    page.evaluate((by) => {
      document.querySelector<HTMLElement>(".put-ruler")!.style.height = by ? `calc(100svh - ${by}px)` : "";
      dispatchEvent(new Event("resize"));
    }, by);
  await drawnIn(34);
  await expect(taps(page).first()).toHaveText("先点最下面的网址");
  await expect(page.locator(".put-step").first()).toHaveAttribute("aria-current", "step");
  await expect(page.locator(".put-aim")).toHaveText("先点这里");
  await drawnIn(0);
  await expect(taps(page).first()).toHaveText("点网址左边的按钮");
  await expect(page.locator(".put-aim")).toHaveText("从这里开始");
});

test("the phone's buttons are called what the phone calls them, whatever the page is read in", async ({ browser }) => {
  const page = await phone(browser, { userAgent: safari("27.0"), locale: "en-CA" });
  await page.addInitScript(() => localStorage.setItem("tuan.lang", "zh"));
  await page.goto("/tuan/me");
  await page.getByRole("button", { name: "看怎么放" }).click();
  await expect(taps(page)).toHaveText(["点网址左边的按钮", "点「Share」", "点「View More」", "点「Add to Home Screen」", "点右上角的「Add」", "以后从桌面打开它"]);
});

test("inside another app there's nothing to put anywhere: the way out to the phone's own browser instead, its address to copy or 微信's menu", async ({ browser }) => {
  const other = await phone(browser, { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0.0" });
  await catchCopies(other);
  await other.goto("/tuan/me");
  await other.getByRole("button", { name: "看怎么放" }).click();
  const out = other.getByRole("dialog", { name: "在浏览器里打开" });
  await expect(out.locator(".put-say")).toHaveText(["复制这个网址", "打开 Safari，贴到网址栏里", "在那边登录，再点一次「通知」，那里接着教你"]);
  await out.getByRole("button", { name: "复制这个网址" }).click();
  expect(await copied(other)).toMatch(/\/tuan\/me$/);
  await fits(other, "the way out of another app");
});

test("今天 asks a merchant for the bell, once: taught on an iPhone in Safari and in 微信, one tap from its home screen; gone once it's on, or turned down", async ({ browser, request }) => {
  const { slug } = await start(request);
  const today = `/tuan/my?shop=${slug}`;
  const inSafari = await phone(browser, { session: SESSION.leader, userAgent: safari("27.0") });
  await inSafari.goto(today);
  const card = (page: Page) => page.locator(".bell-card");
  await expect(card(inSafari).locator("h2")).toHaveText("来了新订单，马上知道");
  await card(inSafari).getByRole("button", { name: "教我" }).click();
  await expect(guide(inSafari).locator(".put-why")).toHaveText("iPhone 要先放到桌面，才能通知你。放好以后，一来新订单手机就响。");
  await expect(taps(inSafari).last()).toHaveText("从桌面打开它，登录一次，打开通知");
  await fits(inSafari, "how to put the back office on the home screen");
  await guide(inSafari).getByRole("button", { name: "关闭" }).click();
  await card(inSafari).getByRole("button", { name: "不用了" }).click();
  await inSafari.reload();
  await expect(inSafari.locator(".wb-part").first()).toBeVisible();
  await expect(card(inSafari)).toHaveCount(0);
  // (the bell itself stays, where the orders keep themselves up to date)
  await inSafari.getByRole("button", { name: "锁屏通知" }).click();
  await expect(guide(inSafari)).toBeVisible();

  const inWeChat = await phone(browser, { session: SESSION.leader, userAgent: WECHAT });
  await inWeChat.goto(today);
  await card(inWeChat).getByRole("button", { name: "教我" }).click();
  await expect(taps(inWeChat)).toHaveText(["点右上角的三个点", "选「在浏览器打开」", "在那边登录，再点一次「通知」，那里接着教你"]);

  // opened from the home screen the first time: nothing of Safari's came along, so it signs in once more, and says why
  const bare = await phone(browser, { userAgent: safari("27.0") });
  await bare.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await bare.goto("/tuan/my");
  await expect(bare.getByText("从桌面第一次打开，要再登录一次")).toBeVisible();
  await expect(bare.locator(".signin")).toBeVisible();

  // …and signed in: a phone that can be told
  const app = await phone(browser, { session: SESSION.leader, userAgent: safari("27.0") });
  await app.addInitScript(() => {
    const sub = { options: { applicationServerKey: new Uint8Array([1]).buffer }, toJSON: () => ({ endpoint: "https://push.test/t116", keys: { auth: "a", p256dh: "b" } }) };
    const registration = { pushManager: { getSubscription: async () => sub } };
    // (said yes to once, a phone doesn't forget it with the page)
    let permission = localStorage.getItem("test.may") ?? "default";
    Object.defineProperty(navigator, "standalone", { value: true });
    Object.defineProperty(navigator, "serviceWorker", { value: { ready: Promise.resolve(registration), getRegistration: async () => registration, register: async () => registration } });
    Object.defineProperty(window, "Notification", { value: { get permission() { return permission; }, requestPermission: async () => (localStorage.setItem("test.may", "granted"), (permission = "granted")) } });
    Object.defineProperty(window, "PushManager", { value: {} });
  });
  await app.route("**/api/push", (route) => route.fulfill({ json: { key: "AQ" } }));
  const told: unknown[] = [];
  await app.route("**/api/my/push", (route) => {
    const { do: what, morning } = route.request().postDataJSON() as { do: string; morning: boolean };
    told.push(`${what}${morning ? ", mornings too" : ""}`);
    return route.fulfill({ json: { on: true } });
  });
  await app.goto(today);
  await expect(card(app).locator("h2")).toHaveText("还差一步：打开通知");
  await fits(app, "the one step left");
  await card(app).getByRole("button", { name: "打开" }).click();
  await expect(app.locator(".toast")).toHaveText("开好了：来了新订单，手机锁着也会通知你。每天早上 8 点，再说一声今天要做什么。");
  await expect(card(app)).toHaveCount(0);
  expect(told).toEqual(["on, mornings too"]);
  await still(app);

  // 早上一条 (T119): under 店铺, theirs to turn off by itself, and on again
  await app.goto("/tuan/my/shop");
  const early = app.getByRole("button", { name: "早上说一声" });
  await expect(early).toHaveAttribute("aria-pressed", "true");
  await early.click();
  await expect(app.locator(".toast")).toHaveText("好，早上不说了。");
  await expect(early).toHaveAttribute("aria-pressed", "false");
  await fits(app, "the phone's own part of 店铺");
  await app.reload();
  await expect(early).toHaveAttribute("aria-pressed", "false");
  await early.click();
  await expect(early).toHaveAttribute("aria-pressed", "true");
  expect(told).toEqual(["on, mornings too", "on", "on, mornings too"]);
  // (the alerts off, there's no morning word to choose)
  await app.getByRole("button", { name: "锁屏通知" }).click();
  await expect(early).toHaveCount(0);
});
