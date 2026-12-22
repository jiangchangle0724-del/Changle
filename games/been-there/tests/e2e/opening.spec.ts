// How the game opens: a picture of the table before any of its code is here, then the lobby; files the
// browser keeps; and how a link to it looks where it's sent.
import { devices, expect, test } from "@playwright/test";
import { closeAll, createRoom, newPhone } from "./phones";

test.afterEach(closeAll);

const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];

test("打开就有画面：代码还没到，先看到桌子和名字；代码到了，大厅接上", async ({ browser }) => {
  const p = await newPhone(browser, "慢网", { ...iphone, locale: "zh-CN" });
  let let_go = () => {};
  const held = new Promise<void>((go) => (let_go = go));
  await p.ctx.route("**/trip/demo.js*", async (route) => {
    await held;
    await route.continue();
  });
  await p.page.goto("/trip/demo", { waitUntil: "commit" });
  const boot = p.page.locator("#boot");
  await expect(boot).toBeVisible();
  await expect(boot.locator("svg")).toBeInViewport({ ratio: 1 });
  await expect.poll(() => boot.locator("img").evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 500)).toBe(true);
  // (the picture covers the screen, whatever its shape)
  const box = (await boot.locator("img").boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(390);
  expect(box.height).toBeGreaterThanOrEqual(p.page.viewportSize()!.height);
  let_go();
  await expect(p.page.locator(".lobby")).toBeVisible({ timeout: 20_000 });
  await expect(boot).toHaveCount(0);
  await expect(p.page.getByRole("heading", { name: "到此一游" })).toBeVisible();
  expect(p.errors).toEqual([]);
});

test("网断了一下，样式没下来：开场画面留着，自己再要一次，不会露出没样子的页面；一直要不到就让人点一下重试", async ({ browser }) => {
  const p = await newPhone(browser, "断网", { ...iphone, locale: "zh-CN" });
  let asked = 0;
  let lose = 2;
  await p.ctx.route("**/trip/app.css*", (route) => (++asked <= lose ? route.abort() : route.continue()));
  await p.page.goto("/trip/demo", { waitUntil: "commit" });
  const boot = p.page.locator("#boot");
  await expect.poll(() => asked, { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
  await expect(boot, "the picture stays over a page with no styles").toBeVisible();
  await expect(boot).toHaveCount(0, { timeout: 15_000 });
  expect(asked).toBe(3);
  await expect(p.page.locator(".lobby")).toHaveCSS("display", /grid|flex/);
  // (never: a tap tries the page again)
  lose = Infinity;
  await p.page.reload({ waitUntil: "commit" });
  const retry = p.page.locator("#boot a");
  await expect(retry).toBeVisible({ timeout: 20_000 });
  lose = 0;
  await retry.tap();
  await expect(boot).toHaveCount(0, { timeout: 20_000 });
  await expect(p.page.getByRole("button", { name: "开始", exact: true })).toBeInViewport();
});

test("文件按内容编号，浏览器留着不再问；页面本身每次都问；链接发给朋友有图、有房间号", async ({ browser, request }) => {
  const code = await createRoom(request, {});
  const p = await newPhone(browser, "甲", { ...iphone, locale: "zh-CN" });
  const files = new Map<string, string | undefined>();
  p.page.on("response", (r) => {
    const u = new URL(r.url());
    if (/^\/trip\/.*\.\w+$/.test(u.pathname) && !u.pathname.startsWith("/trip/api")) files.set(u.pathname + u.search, r.headers()["cache-control"]);
  });
  await p.page.goto("/trip/demo");
  await expect(p.page.locator(".lobby")).toBeVisible({ timeout: 20_000 });
  await p.page.waitForTimeout(500);
  const seen = [...files].filter(([path]) => /\.(js|css|woff2|webp|glb)/.test(path));
  expect(seen.length).toBeGreaterThan(4);
  for (const [path, keep] of seen) {
    expect(path, "its address says what's in it").toMatch(/\?v=[0-9a-f]{8}$/);
    expect(Number(keep?.match(/max-age=(\d+)/)?.[1]), `${path} is kept`).toBeGreaterThanOrEqual(604_800);
  }
  for (const page of ["/trip/demo", `/trip/r/${code}`]) {
    const res = await request.get(page);
    expect(res.headers()["cache-control"] ?? "", page).not.toMatch(/max-age=[1-9]/);
    const html = await res.text();
    // (light: it's the one thing every visit waits for)
    expect(html.length, page).toBeLessThan(40_000);
    const image = html.match(/property="og:image" content="https:\/\/changle\.ca([^"]+)"/)?.[1];
    expect(image, page).toBeTruthy();
    const pic = await request.get(image!);
    expect(pic.headers()["content-type"]).toBe("image/jpeg");
    expect((await pic.body()).length).toBeLessThan(200_000);
    if (page.includes("/r/")) expect(html.match(/property="og:title" content="([^"]+)"/)?.[1]).toContain(code);
  }
});
