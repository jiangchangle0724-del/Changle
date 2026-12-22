// The pictures to pass around: the invitation and, once the time is set, the ticket. Each is drawn in
// the phone. These tests read the drawn picture back the way whoever gets it does: a scanner has to
// find this gathering's link in it, dish in the middle and all, also in a copy a chat has squeezed.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test, type Page } from "@playwright/test";
import { H, W } from "../../src/client/picture";
import { WECHAT, act, ahead, closePhones, closeSheet, on, open, plan, sheet } from "./helpers";

const SCANNER = readFileSync(createRequire(import.meta.url).resolve("jsqr"), "utf8");
test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);

/** What a scanner reads in a picture on the page: as it is, and in a smaller, poorer copy, as a chat makes them (a phone held over it looks many times; this looks three). */
async function scan(page: Page, picture: string) {
  await page.evaluate(SCANNER);
  return page.locator(picture).evaluate(async (el) => {
    const read = (window as unknown as { jsQR: (data: Uint8ClampedArray, w: number, h: number) => { data: string } | null }).jsQR;
    // a code drawn as SVG on the page is first made a picture too
    const src = el instanceof HTMLImageElement ? el.src : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(el).replace("<svg", '<svg width="600" height="600"').replace(/class="qr-paper"/g, 'fill="#fff"').replace(/class="qr-ink"/g, 'fill="#0f0e1f"'))}`;
    const at = async (from: string, by: number) => {
      const img = new Image();
      img.src = from;
      await img.decode();
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [Math.round(img.naturalWidth * by), Math.round(img.naturalHeight * by)];
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return { text: read(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data ?? null, poor: canvas.toDataURL("image/jpeg", 0.5) };
    };
    let squeezed: string | null = null;
    for (const by of [0.75, 0.7, 0.65]) squeezed ??= (await at((await at(src, by)).poor, 1)).text;
    return [(await at(src, 1)).text, squeezed];
  });
}

/** What the picture in the open sheet is. */
async function read(page: Page) {
  const img = sheet(page).locator("img.share-img");
  await expect(img).toBeVisible();
  return img.evaluate(async (el: HTMLImageElement) => {
    await el.decode();
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [el.naturalWidth, el.naturalHeight];
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(el, 0, 0);
    // how much of the top third is ink: the words
    const { data } = ctx.getImageData(72, 60, canvas.width - 144, 420);
    let ink = 0;
    for (let i = 0; i < data.length; i += 4) if ((data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000 < 60) ink++;
    // nothing on the page cancels the menu a press and hold brings up
    const held = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    el.dispatchEvent(held);
    return { type: el.src.slice(0, el.src.indexOf(";")), size: [el.naturalWidth, el.naturalHeight], alt: el.alt, ink, held: !held.defaultPrevented };
  });
}
const invite = async (page: Page, button = "发给朋友", tile = "存成图片") => {
  await page.getByRole("button", { name: button }).last().click();
  await sheet(page).getByRole("button", { name: tile }).click();
};

test("the invitation is a picture a scanner takes to this gathering, in either language", async ({ browser, request, baseURL }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: on(days, "eve:0"), 小王: {} }, host: "Steve" });
  const link = `${baseURL}/when/${p.code}?from=qr`;
  const host = await open(browser, p, "host");
  await invite(host);
  await expect(sheet(host).locator("h2")).toHaveText("邀请图");
  const seen = await read(host);
  expect(seen).toMatchObject({ type: "data:image/jpeg", size: [W, H], held: true });
  expect(seen.alt).toContain("周末火锅");
  expect(seen.ink, "the name, the question and the days are drawn").toBeGreaterThan(8000);
  expect(await scan(host, "img.share-img")).toEqual([link, link]);
  await expect(sheet(host).locator(".hint")).toContainText("长按图片");
  // outside WeChat it can also be saved with a button
  const save = sheet(host).locator("a[download]");
  const [download] = await Promise.all([host.waitForEvent("download"), save.click()]);
  expect(download.suggestedFilename()).toBe(`when-${p.code}-invite.jpg`);

  // in English the picture is drawn again, with the same code
  await closeSheet(host);
  await host.click(".bar-lang");
  await invite(host, "Send to friends", "A picture");
  expect((await read(host)).alt).toContain("Invitation: 周末火锅");
  expect(await scan(host, "img.share-img")).toEqual([link, link]);
});

test("a long name and a full table leave room for the code", async ({ browser, request, baseURL }) => {
  const names = ["小李", "May", "阿强", "Tina", "老王", "佳佳", "Leo", "小周", "Kevin", "阿芳", "老赵", "Nana"];
  const p = await plan(request, "Christopher 和 Alexandra 的搬家暖房火锅加桌游之夜，欢迎带上小朋友", { days: ahead(14), people: Object.fromEntries(names.map((name) => [name, on(days, "eve:0-2")])), host: "小李" });
  const host = await open(browser, p, "host");
  await invite(host);
  await read(host);
  expect(await scan(host, "img.share-img")).toEqual([`${baseURL}/when/${p.code}?from=qr`, `${baseURL}/when/${p.code}?from=qr`]);
});

test("once the time is set there is the ticket as a picture; in WeChat a picture is only pressed and held", async ({ browser, request, baseURL }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1"), 阿May: on(days, "eve:1") }, host: "Steve" });
  const link = `${baseURL}/when/${p.code}?from=qr`;
  await act(request, p, { do: "settle", slot: `${days[1]}:eve`, from: 1140, to: 1320 });
  const host = await open(browser, p, "host");
  await invite(host, "发到群里");
  await expect(sheet(host).locator("h2")).toHaveText("结果图");
  const seen = await read(host);
  expect(seen).toMatchObject({ type: "data:image/jpeg", size: [W, H], held: true });
  expect(seen.alt).toContain("2 个人里 2 个有空");
  expect(seen.alt).toContain("19:00–22:00");
  expect(await scan(host, "img.share-img")).toEqual([link, link]);
  await expect(sheet(host).locator("a[download]")).toHaveAttribute("download", `when-${p.code}-result.jpg`);

  // a guest in WeChat: the same picture, and no buttons that wouldn't work there
  const guest = await open(browser, p, "阿May", { userAgent: WECHAT });
  await invite(guest, "发到群里");
  await read(guest);
  expect(await scan(guest, "img.share-img")).toEqual([link, link]);
  await expect(sheet(guest).locator(".hint")).toContainText("长按图片");
  await expect(sheet(guest).locator("a[download], .sheet-foot")).toHaveCount(0);
});

test("the code to scan off the screen has the gathering's dish in its middle, and still reads", async ({ browser, request, baseURL }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1") }, host: "Steve" });
  const host = await open(browser, p, "host");
  await invite(host, "发给朋友", "当面扫码");
  await expect(sheet(host).locator(".qr g")).toHaveCount(1);
  expect((await scan(host, ".sheet .qr"))[0]).toBe(`${baseURL}/when/${p.code}?from=qr`);
});
