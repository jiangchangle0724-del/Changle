import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { SESSION } from "../accounts.ts";
import { fits, offerOf, phone, putAway, shopOnly, still, storeOf } from "./help.ts";

test.afterEach(putAway);

// 帮你提亮 and 调照片 (T178): a photo taken in a dim kitchen is made lighter as it's added, and is as it was taken at a tap; and a
// good's photo framed, turned and lightened by hand. What's done to it: tests/tone.test.ts. The example shops' own photos.

const PHOTO = "demo/photos/dumplings-chive.jpg";
/** A photo as a dim kitchen's lamp has it (`share`: how much light there is). */
async function dimmed(page: Page, share: number): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const src = `data:image/jpeg;base64,${readFileSync(PHOTO).toString("base64")}`;
  const made = await page.evaluate(async ([src, share]) => {
    const picture = new Image();
    picture.src = src;
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 480;
    const pen = canvas.getContext("2d")!;
    pen.drawImage(picture, 0, 0, 600, 480);
    const all = pen.getImageData(0, 0, 600, 480);
    for (let at = 0; at < all.data.length; at += 4) for (const [n, one] of [1, 0.86, 0.68].entries()) all.data[at + n] *= share * one;
    pen.putImageData(all, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.9);
  }, [src, share] as const);
  return { name: `dim-${share}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(made.split(",")[1], "base64") };
}
/** How light a picture on the page is, all in all, and its shape. */
const lightOf = (image: Locator): Promise<{ light: number; shape: number }> =>
  image.evaluate(async (img: HTMLImageElement) => {
    const picture = new Image();
    picture.src = img.src.replace(/\/[sm]$/, "");
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const pen = canvas.getContext("2d")!;
    pen.drawImage(picture, 0, 0, 32, 32);
    const { data } = pen.getImageData(0, 0, 32, 32);
    let sum = 0;
    for (let at = 0; at < data.length; at += 4) sum += 0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2];
    return { light: sum / (32 * 32), shape: picture.width / picture.height };
  });
const clean = async (page: Page, part: string) => expect((await new AxeBuilder({ page }).include(part).analyze()).violations.map((one) => `${one.id}: ${one.nodes[0].html}`)).toEqual([]);

test("a photo from a dim kitchen is made lighter, is as it was taken at a tap, and is framed by hand", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  const id = await storeOf(request, slug);
  const page = await phone(browser, { session: SESSION.leader, viewport: { width: 320, height: 700 }, hasTouch: true });
  await page.goto(`/tuan/my/t/${id}/edit`);
  await page.locator(".row-btn", { hasText: "五常大米 10kg" }).click();
  const sheet = page.getByRole("dialog", { name: "改商品" });
  const preview = sheet.locator("img.photo-preview");
  await sheet.locator('[name="item-photo"]').setInputFiles(await dimmed(page, 0.5));
  const line = sheet.locator(".photo-lit");
  await expect(line).toContainText("拍得有点暗，帮你提亮了");
  const lit = await lightOf(preview);
  // …as it was taken, and lighter again: only the first time is anything sent
  let sent = 0;
  page.on("request", (one) => one.method() === "POST" && one.url().endsWith("/photos") && sent++);
  await line.getByRole("button", { name: "用原图" }).click();
  await expect(line).toContainText("用的是原图");
  const taken = await lightOf(preview);
  expect(lit.light).toBeGreaterThan(taken.light * 1.4);
  await line.getByRole("button", { name: "提亮" }).click();
  await expect(line).toContainText("帮你提亮了");
  expect((await lightOf(preview)).light).toBeCloseTo(lit.light, 0);
  await line.getByRole("button", { name: "用原图" }).click();
  await expect(line).toContainText("用的是原图");
  expect(sent).toBe(1);
  await still(page);
  await fits(page, "a photo made lighter");
  await clean(page, "[role='dialog']");

  // framed by hand: larger, dragged, turned, lighter
  await sheet.getByRole("button", { name: "调一下" }).click();
  const over = page.getByRole("dialog", { name: "调照片" });
  const frame = over.locator("canvas");
  const zoom = over.getByLabel("大小");
  await expect(zoom).toBeEnabled();
  await still(page);
  await fits(page, "a photo being framed");
  await clean(page, "[role='dialog'][aria-label='调照片']");
  const drawn = () => frame.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL("image/jpeg", 0.5));
  const first = await drawn();
  await zoom.fill("40");
  await expect.poll(drawn).not.toBe(first);
  const box = (await frame.boundingBox())!;
  const larger = await drawn();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2 - 30, { steps: 5 });
  await expect(frame).toHaveAttribute("data-held", "");
  await page.mouse.up();
  await expect(frame).not.toHaveAttribute("data-held", "");
  await expect.poll(drawn).not.toBe(larger);
  // (from a keyboard: the arrows move it, plus makes it larger)
  await frame.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("+");
  expect(Number(await zoom.inputValue())).toBeGreaterThan(40);
  await over.getByRole("button", { name: "转一下" }).click();
  await over.getByLabel("亮度").fill("100");
  await over.getByRole("button", { name: "用这张" }).click();
  await expect(over).toHaveCount(0);
  await expect(line).toHaveCount(0);
  const framed = await lightOf(preview);
  expect(framed.shape).toBe(1);
  expect(framed.light).toBeGreaterThan(taken.light * 1.4);
  // opened again, it goes on from there; as it was left, nothing's sent
  await sheet.getByRole("button", { name: "调一下" }).click();
  await expect(over.getByLabel("亮度")).toHaveValue("100");
  expect(Number(await over.getByLabel("大小").inputValue())).toBeGreaterThan(40);
  await over.getByRole("button", { name: "用这张" }).click();
  await expect(over).toHaveCount(0);
  expect(sent).toBe(2);

  // it's the good's, for buyers
  const src = await preview.getAttribute("src");
  await sheet.getByRole("button", { name: "确定" }).click();
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page).toHaveURL(new RegExp(`/tuan/my/t/${id}$`));
  expect((await offerOf(request, id)).items.find((item) => item.name === "五常大米 10kg")!.photo).toBe(/img\/([^/]+)/.exec(src!)![1]);
});

test("photos added all at once: the dark ones are made lighter, and it says how many", async ({ browser, request }) => {
  const { slug } = await shopOnly(request);
  await storeOf(request, slug);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/goods?shop=${slug}`);
  await page.getByRole("button", { name: /样还没有照片/ }).click();
  const sheet = page.getByRole("dialog");
  const files = [await dimmed(page, 0.45), { name: "day.jpg", mimeType: "image/jpeg", buffer: readFileSync(PHOTO) }, await dimmed(page, 0.5)];
  await sheet.locator('[name="pictures"]').setInputFiles(files);
  const line = sheet.locator(".photo-lit");
  await expect(line).toContainText("2 张拍得有点暗，帮你提亮了");
  const pictures = sheet.locator(".paste-pic img");
  await expect(pictures).toHaveCount(3);
  const lit = await lightOf(pictures.first());
  await line.getByRole("button", { name: "用原图" }).click();
  await expect(line).toContainText("用的是原图");
  expect((await lightOf(pictures.first())).light).toBeLessThan(lit.light / 1.4);
  await expect(pictures).toHaveCount(3);
});
