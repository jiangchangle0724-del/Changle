import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { encode } from "uqr";
import { SESSION } from "../accounts.ts";
import { as, catchCopies, copied, fits, offerOf, order, phone, putAway, start, still, WECHAT } from "./help.ts";

test.afterEach(putAway);

// 分享 (T166, T167): a good, a group buy or a shop as a picture to send on, by whoever found it and by its shop. Made-up goods only.

/** The picture is whole, and the code in it is `link`'s, dot for dot (its place is flyer.ts's: right on the stub). */
async function says(image: Locator, link: string): Promise<void> {
  await expect(image).toBeVisible({ timeout: 15_000 });
  const { size, data } = encode(link, { ecc: "M", border: 0 });
  const seen = await image.evaluate(
    (el: HTMLImageElement, { size, x, y, side }) => {
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [el.naturalWidth, el.naturalHeight];
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(el, 0, 0);
      const dot = Math.floor(side / size);
      const inset = Math.floor((side - dot * size) / 2);
      const dark = (row: number, col: number) => ctx.getImageData(x + inset + col * dot + (dot >> 1), y + inset + row * dot + (dot >> 1), 1, 1).data[0] < 128;
      return { width: canvas.width, height: canvas.height, code: Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) => dark(row, col))) };
    },
    { size, x: 1080 - 44 - 52 - 236, y: 1440 - 80 - 316 + (316 - 236) / 2, side: 236 },
  );
  expect([seen.width, seen.height]).toEqual([1080, 1440]);
  expect(seen.code).toEqual(data);
}

/** A phone that sends files and links on by itself: what it sent, in order. */
const sends = (page: Page) =>
  page.addInitScript(() => {
    const sent: unknown[] = [];
    Object.assign(window, { sent });
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
    Object.defineProperty(navigator, "share", { configurable: true, value: async ({ files, url }: ShareData) => void sent.push(files ? files.map((file) => [file.name, file.type, file.size > 10_000]) : url) });
  });

test("a good sent to a friend: its picture has a code that opens it, and its link can be copied", async ({ browser, request, baseURL }) => {
  const { id } = await start(request);
  const good = (await offerOf(request, id)).items[0];
  const page = await phone(browser);
  await catchCopies(page);
  await page.goto(`/tuan/t/${id}/${good.id}`);
  await page.getByRole("button", { name: "分享" }).click();
  const sheet = page.getByRole("dialog", { name: "分享给朋友" });
  await says(sheet.getByRole("img", { name: `${good.name}的分享图` }), `${baseURL}/tuan/t/${id}/${good.id}?from=friend`);
  // (a computer's browser keeps it: nothing here to send it with)
  await expect(sheet.getByRole("link", { name: "保存图片" })).toHaveAttribute("download", `${good.name}.jpg`);
  await sheet.getByRole("button", { name: "复制链接" }).click();
  expect(await copied(page)).toBe(`${baseURL}/tuan/t/${id}/${good.id}`);
  await fits(page, "a good's picture");
  await still(page);
  expect((await new AxeBuilder({ page }).include(".sheet").analyze()).violations.map(({ id: rule }) => rule)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);
});

test("a phone sends the picture by itself, or the link; in WeChat it's a long press", async ({ browser, request, baseURL }) => {
  const { id } = await start(request);
  const good = (await offerOf(request, id)).items[0];
  const page = await phone(browser, { locale: "en-CA" });
  await sends(page);
  await page.goto(`/tuan/t/${id}/${good.id}`);
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Share with a friend" });
  await sheet.getByRole("button", { name: "Send picture" }).click();
  await sheet.getByRole("button", { name: "Send link" }).click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "sent"))).toEqual([[[expect.stringMatching(/\.jpg$/), "image/jpeg", true]], `${baseURL}/tuan/t/${id}/${good.id}`]);

  const chat = await phone(browser, { userAgent: WECHAT });
  await sends(chat);
  await chat.goto(`/tuan/t/${id}/${good.id}`);
  await chat.getByRole("button", { name: "分享" }).click();
  const there = chat.getByRole("dialog", { name: "分享给朋友" });
  await expect(there.locator(".poster-img")).toBeVisible({ timeout: 15_000 });
  await expect(there.getByText("长按图片，发给朋友或存到手机")).toBeVisible();
  await expect(there.getByRole("button", { name: "复制链接" })).toBeVisible();
  for (const name of ["发图片", "发链接"]) await expect(there.getByRole("button", { name })).toHaveCount(0);
  await expect(there.getByRole("link", { name: "保存图片" })).toHaveCount(0);
});

test("friends on changle.ca are there by their faces: a tap sends it to their chat, and they get what it is, where, and its picture", async ({ browser, request }) => {
  const { id } = await start(request);
  const good = (await offerOf(request, id)).items[0];
  const page = await phone(browser, { session: SESSION.visitor });
  const told: { to: string; body: string; as: string | undefined }[] = [];
  let up = false;
  await page.route("**/api/friends", (route) => route.fulfill({ json: { friends: [{ id: "uaaaaaaaaaaaa", name: "小安", av: 0 }, { id: "ubbbbbbbbbbbb", name: "阿本", av: 3 }], incoming: [], outgoing: [], blocked: [] } }));
  await page.route("**/api/avatar/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' }));
  await page.route("**/api/chat/*", (route) => {
    const ask = route.request();
    told.push({ to: ask.url().split("/").pop()!, body: (ask.postDataJSON() as { body: string }).body, as: ask.headers().authorization });
    return route.fulfill(up ? { json: { message: {} } } : { status: 503, json: { error: "server" } });
  });
  await page.goto(`/tuan/t/${id}/${good.id}`);
  await page.getByRole("button", { name: "分享" }).click();
  const sheet = page.getByRole("dialog", { name: "分享给朋友" });
  const row = sheet.getByRole("region", { name: "点一下，发给好友" });
  await expect(row.getByRole("button")).toHaveCount(2);
  await row.getByRole("button", { name: "阿本" }).click();
  await expect(row.getByText("再点一次")).toBeVisible();
  up = true;
  await row.getByRole("button", { name: "阿本" }).click();
  await expect(row.getByText("发了")).toBeVisible();
  await row.getByRole("button", { name: "阿本" }).click();
  expect(told.length).toBe(2);
  expect(told[1]).toEqual({ to: "ubbbbbbbbbbbb", as: `Bearer ${SESSION.visitor}`, body: expect.stringMatching(new RegExp(`^${good.name} · \\$[\\d.]+ / .+ · 大米团（测试） https://changle\\.ca/tuan/t/${id}/${good.id}\\?from=friend`)) });
  await fits(page, "friends to send it to");
  await still(page);
  expect((await new AxeBuilder({ page }).include(".sheet").analyze()).violations.map(({ id: rule }) => rule)).toEqual([]);

  // (nobody signed in: nothing of it, and nobody is asked)
  const guest = await phone(browser);
  const asked: string[] = [];
  guest.on("request", (r) => /api\/friends/.test(r.url()) && asked.push(r.url()));
  await guest.goto(`/tuan/t/${id}/${good.id}`);
  await guest.getByRole("button", { name: "分享" }).click();
  await expect(guest.getByRole("dialog", { name: "分享给朋友" }).locator(".poster-img")).toBeVisible({ timeout: 15_000 });
  await expect(guest.locator(".to-friends")).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("a group buy and a shop are sent on the same way, from the top of their pages", async ({ browser, request, baseURL }) => {
  const { id, slug } = await start(request);
  const page = await phone(browser);
  await catchCopies(page);
  for (const [path, name, link] of [
    [`/tuan/t/${id}`, "本周大米团 · 周五到货", `${baseURL}/tuan/t/${id}`],
    [`/tuan/s/${slug}`, "大米团（测试）", `${baseURL}/tuan/s/${slug}`],
  ]) {
    await page.goto(path);
    await page.locator(".bar").getByRole("button", { name: "分享" }).click();
    const sheet = page.getByRole("dialog", { name: "分享给朋友" });
    await says(sheet.getByRole("img", { name: `${name}的分享图` }), `${link}?from=friend`);
    await sheet.getByRole("button", { name: "复制链接" }).click();
    expect(await copied(page)).toBe(link);
    await fits(page, `${name}'s picture`);
    await page.keyboard.press("Escape");
    await expect(page.locator(".sheet")).toHaveCount(0);
  }
  // (a group buy that has closed isn't sent on; a friend would find nothing to order)
  expect((await request.post(`/tuan/api/my/offers/${id}`, { headers: as(SESSION.leader), data: { do: "close" } })).ok()).toBe(true);
  await page.goto(`/tuan/t/${id}`);
  await expect(page.locator(".state-shut")).toBeVisible();
  await expect(page.locator(".bar").getByRole("button", { name: "分享" })).toHaveCount(0);
});

test("an order's invitation is a picture too, and its code is that buyer's own link", async ({ browser, request, baseURL }) => {
  const { id } = await start(request);
  const { order: placed } = await order(request, id, { name: "王小美", phone: "604 555 0168" }, [["五常大米", 1000]]);
  const page = await phone(browser);
  await page.goto(`/tuan/o/${placed.code}`);
  await page.fill('input[name="tail"]', "0168");
  await page.getByRole("button", { name: "打开" }).click();
  await page.locator(".invite").getByRole("button", { name: "发给朋友" }).click();
  await says(page.getByRole("img", { name: "本周大米团 · 周五到货的分享图" }), `${baseURL}/tuan/t/${id}?from=${placed.ref}`);
  await fits(page, "an invitation's picture");
});

test("the shop makes one of any good, from its poster: options are one good, at the lowest price", async ({ browser, request, baseURL }) => {
  const { id } = await start(request, { items: [{ name: "巴斯克", variant: "6 寸", unit: "each", price: 3500 }, { name: "巴斯克", variant: "8 寸", unit: "each", price: 5200 }, { name: "蛋挞", unit: "box", price: 1200 }] });
  const { items } = await offerOf(request, id);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/t/${id}`);
  await page.getByRole("button", { name: "生成海报" }).click();
  const sheet = page.getByRole("dialog", { name: "分享海报" });
  await expect(sheet.getByRole("img", { name: "本周大米团 · 周五到货" })).toBeVisible({ timeout: 15_000 });
  const which = sheet.getByRole("group", { name: "图上放什么" }).getByRole("button");
  await expect(which).toHaveText(["全部", "🥯巴斯克", "🍮蛋挞"].map((name) => new RegExp(name.replace(/^\P{L}+/u, ""))));
  await which.nth(1).click();
  await expect(which.nth(1)).toHaveAttribute("aria-pressed", "true");
  await says(sheet.getByRole("img", { name: "巴斯克" }), `${baseURL}/tuan/t/${id}/${items[0].id}?from=poster`);
  await expect(sheet.getByRole("link", { name: "保存图片" })).toHaveAttribute("download", "巴斯克 海报.jpg");
  await fits(page, "one good's poster");
  await which.first().click();
  await expect(sheet.getByRole("img", { name: "本周大米团 · 周五到货" })).toBeVisible({ timeout: 15_000 });
  await expect(sheet.getByRole("link", { name: "保存图片" })).toHaveAttribute("download", "本周大米团 · 周五到货 海报.jpg");
});

test("the pages for merchants go to a friend as a picture: what opening a shop costs, and a code to try it (T180)", async ({ browser, baseURL }) => {
  const page = await phone(browser, { viewport: { width: 320, height: 700 } });
  for (const [path, name] of [["sell", "在温村，开一家自己的小店"], ["hall", "预约排队开台，一部手机就行"]]) {
    await page.goto(`/tuan/${path}`);
    // from the top, or from the line at the end
    await page.getByRole("button", { name: "分享", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "分享给朋友" });
    await says(sheet.getByRole("img", { name: `${name}的分享图` }), `${baseURL}/tuan/${path}?from=friend`);
    await sheet.getByRole("button", { name: "关闭" }).click();
    await expect(sheet).toHaveCount(0);
    const friend = page.locator(".sell-friend");
    await friend.scrollIntoViewIfNeeded();
    await expect(friend).toContainText("认识想开店的朋友？");
    await still(page);
    await fits(page, `/tuan/${path} with a friend to tell`);
    expect((await new AxeBuilder({ page }).include(".sell-friend").analyze()).violations.map(({ id: rule }) => rule)).toEqual([]);
    await friend.getByRole("button", { name: "拿图" }).click();
    await expect(sheet.getByRole("img", { name: `${name}的分享图` })).toBeVisible({ timeout: 15_000 });
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
  }
});

test("a tunnel as the sheet is opened: its scripts didn't come, and the next tap asks for them again", async ({ page, request, browserName }) => {
  const { url } = await start(request);
  await page.goto(url);
  const share = page.getByRole("button", { name: "分享" }).first();
  await expect(share).toBeVisible();
  const [script, failed] = [/\/tuan\/assets\/[^/]+\.js/, new Set<string>()];
  await page.route(script, (route) => {
    failed.add(route.request().url());
    return route.abort();
  });
  await share.click();
  await expect(page.getByText("连不上，看看网络再试一次")).toBeVisible();
  await page.unroute(script);
  // (most browsers go on saying no to an address that failed: so this one does. Safari asks again)
  if (browserName === "chromium") await page.route((address) => failed.has(address.href), (route) => route.abort());
  await share.click();
  await expect(page.getByRole("dialog", { name: "分享给朋友" }).locator(".poster-img")).toBeVisible({ timeout: 15_000 });
});
