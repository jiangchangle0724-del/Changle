// The app opened by its icon on an iPhone's home screen (T233). There's no browser round it: no downloads, and no button that
// leads back from what isn't ours. How the phone itself does it is played by a finger on Apple's simulator (scripts/ios/plays).
import { expect, test, type Page } from "@playwright/test";
import { SESSION } from "../accounts";
import { DAY, order, phone, putAway, start } from "./help";

test.afterEach(putAway);

/** The phone's own sheet, which takes a file in a press and at no other time: what it was given. */
const sheet = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { value: true });
    const given: string[] = [];
    Object.assign(window, { given, late: false });
    Object.assign(navigator, {
      canShare: () => true,
      share: async ({ files = [] }: ShareData) => {
        if (Reflect.get(window, "late")) throw new DOMException("not in a press", "NotAllowedError");
        given.push(...files.map((file) => `${file.name} ${file.type}`));
      },
    });
  });
};
const given = (page: Page) => page.evaluate(() => Reflect.get(window, "given") as string[]);

test("a table, a picture and a page to print go by the phone's own sheet, and the page stays where it is", async ({ browser, request }) => {
  const { id } = await start(request, { title: "周末水饺" });
  await order(request, id, { name: "小林", phone: "604 555 0133" }, [["五常大米", 1000]]);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 390, height: 844 }, hasTouch: true });
  await sheet(page);
  let left = 0;
  page.on("download", () => left++);
  await page.goto(`/tuan/my/t/${id}`);
  const tool = async (name: string) => {
    const tools = page.getByRole("button", { name: "更多工具" });
    if ((await tools.getAttribute("aria-expanded")) !== "true") await tools.click();
    await page.getByRole("button", { name }).click();
  };
  await tool("导出表格");
  await expect.poll(() => given(page)).toEqual([expect.stringMatching(/^周末水饺 订单 \d{4}-\d{2}-\d{2}\.csv text\/csv/)]);
  await tool("生成海报");
  await page.getByRole("dialog").getByRole("link", { name: "保存图片" }).click();
  await expect.poll(async () => (await given(page)).length).toBe(2);
  expect((await given(page))[1]).toMatch(/^周末水饺 海报\.(?:jpg|png) image\//);
  await page.getByRole("dialog").getByRole("button", { name: "关闭" }).click();
  // (drawn in its own time: the phone wants another press for it, and the button says so)
  await tool("打印标签");
  await page.evaluate(() => Reflect.set(window, "late", true));
  await page.getByRole("button", { name: /存成 PDF 去打印/ }).click();
  const ready = page.getByRole("button", { name: /^PDF 做好了，点这里存下来/ });
  await expect(ready).toBeVisible();
  await page.evaluate(() => Reflect.set(window, "late", false));
  await ready.click();
  await expect.poll(async () => (await given(page)).length).toBe(3);
  expect((await given(page))[2]).toMatch(/\.pdf application\/pdf$/);
  await expect(page.getByRole("button", { name: /^再存一次 PDF/ })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "关闭" }).click();
  // a list for the wall: that app prints nothing but empty sheets, so it's a PDF, which the phone's sheet prints
  await tool("分拣单");
  await page.evaluate(() => Reflect.set(window, "late", true));
  await page.getByRole("button", { name: "打印（PDF）" }).click();
  const list = page.getByRole("button", { name: "做好了，点这里打印" });
  await expect(list).toBeVisible();
  await page.evaluate(() => Reflect.set(window, "late", false));
  await list.click();
  await expect.poll(async () => (await given(page)).length).toBe(4);
  expect((await given(page))[3]).toMatch(/^自提 · 温哥华西区\.pdf application\/pdf$/);
  await expect(page.getByRole("button", { name: "打印（PDF）" })).toBeVisible();
  await expect(page.locator("body > .paper")).toHaveCount(0);
  expect([left, new URL(page.url()).pathname]).toEqual([0, `/tuan/my/t/${id}`]);
});

test("a day for the calendar is handed over as a file the page has made: a link to one does nothing there", async ({ browser, request }) => {
  const { url } = await start(request, { opensAt: Date.now() + 2 * DAY, closesAt: Date.now() + 4 * DAY });
  const page = await phone(browser);
  await sheet(page);
  await page.goto(url);
  const taken = page.waitForEvent("download");
  await page.getByRole("link", { name: "加到日历" }).click();
  expect((await taken).url()).toMatch(/^blob:/);
  await expect(page).toHaveURL(url);
});

test("the code is in the mail: back from there, on a page the phone had to open afresh, it's the code that's asked for", async ({ browser }) => {
  const page = await phone(browser);
  await page.route("**/api/auth/**", (route) => route.fulfill({ json: route.request().url().endsWith("/code") ? { sent: true } : { token: SESSION.leader, user: { id: "uleader1" } } }));
  await page.goto("/tuan/my");
  const email = page.getByRole("textbox", { name: "邮箱" }), code = page.getByRole("textbox", { name: "验证码" });
  await email.fill("leader@example.com");
  await page.getByRole("button", { name: "发验证码" }).click();
  await expect(code).toBeVisible();
  await page.reload();
  await expect(page.getByText("验证码发到 leader@example.com 了")).toBeVisible();
  await expect(code).toBeVisible();
  // a code is good for ten minutes, and so is this; another email forgets it at once
  await page.evaluate(() => localStorage.setItem("tuan.signin", JSON.stringify({ email: "leader@example.com", at: Date.now() - 11 * 60_000 })));
  await page.reload();
  await expect(email).toBeVisible();
  await email.fill("leader@example.com");
  await page.getByRole("button", { name: "发验证码" }).click();
  await page.getByRole("button", { name: "换个邮箱" }).click();
  await page.reload();
  await expect(email).toBeVisible();
  // and nothing of it stays once they're in
  await email.fill("leader@example.com");
  await page.getByRole("button", { name: "发验证码" }).click();
  await code.fill("424242");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(code).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.getItem("tuan.signin"), localStorage.getItem("changle.session")])).toEqual([null, SESSION.leader]);
});
