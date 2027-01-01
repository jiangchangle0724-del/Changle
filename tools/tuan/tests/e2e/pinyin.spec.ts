// A Chinese keyboard puts a word's letters in the field before the word: "zhu rou", then 猪肉 (T231, src/client/ui/Search.tsx). A
// search that looked for them as they came emptied its list at every letter and said 没找到; and the Enter that puts the word in
// was taken for the one that says it's done. Made-up shops and people only.
import { expect, test, type Locator } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { order, phone, putAway, shopOf, start, word } from "./help.ts";

test.afterEach(putAway);

/** The keyboard at work: these letters in the field one after another, then the word in their place (null: they're left as they are). `older`: as before iOS 16.4, where what goes in doesn't say it's part of a word. */
async function compose(field: Locator, letters: string[], chosen: string | null, older = false): Promise<void> {
  const say = (text: string, over: boolean) =>
    field.evaluate(
      (el: HTMLInputElement, [text, over, older]) => {
        el.value = text as string;
        el.dispatchEvent(new InputEvent("input", { bubbles: true, data: text as string, inputType: over ? "insertFromComposition" : "insertCompositionText", isComposing: !older }));
        if (over) el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: text as string }));
      },
      [text, over, older] as const,
    );
  await field.focus();
  await field.evaluate((el) => el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true, data: "" })));
  for (const text of letters) {
    await say(text, false);
    await field.page().waitForTimeout(300);
  }
  if (chosen !== null) await say(chosen, true);
}
const LETTERS = ["z", "zh", "zhu", "zhu r", "zhu ro", "zhu rou"];
/** …and the other ways there are: 注音, the parts of 速成, and a word half chosen. */
const OTHERS = ["ㄓ", "ㄓㄨ", "竹", "竹火", "猪r", "猪rou"];

test("pinyin on its way into a search leaves every list as it is and asks for nothing; the word is looked for at once", async ({ browser, request }) => {
  const tag = word();
  const { slug } = await shopOf(request, "kitchen", ["手工猪肉水饺", "散养土鸡蛋", ...Array.from({ length: 12 }, (_, n) => `家常小菜 ${n + 1} 号`)].map((name) => `${name} ${tag}`));
  const page = await phone(browser, { viewport: { width: 390, height: 844 } });
  const asked: string[] = [];
  page.on("request", (one) => /\/tuan\/api\/(search|shops\/[^/]+\/goods)\?/.test(one.url()) && new URL(one.url()).searchParams.has("q") && asked.push(new URL(one.url()).searchParams.get("q")!));
  for (const [path, field, list, older] of [
    ["/tuan/", page.getByRole("searchbox"), ".home-all .good", false],
    [`/tuan/s/${slug}`, page.locator('input[name="find"]'), '[data-part="goods"] .good', true],
  ] as const) {
    await page.goto(path);
    await expect(page.locator(list).first()).toBeVisible();
    const before = await page.locator(list).count();
    asked.length = 0;
    await compose(field, LETTERS, null, older);
    await expect(field).toHaveValue("zhu rou");
    expect(await page.locator(list).count(), path).toBe(before);
    await compose(field, OTHERS, null, older);
    await expect(field).toHaveValue("猪rou");
    expect(await page.locator(list).count(), path).toBe(before);
    expect(asked, path).toEqual([]);
    await compose(field, ["zhu rou"], "猪肉", older);
    await expect(field).toHaveValue("猪肉");
    await expect(page.locator(".good", { hasText: `手工猪肉水饺 ${tag}` }).first()).toBeVisible();
    await expect(page.locator(".good", { hasText: `散养土鸡蛋 ${tag}` })).toHaveCount(0);
    await expect.poll(() => asked, path).toEqual(["猪肉"]);
  }
});

test("letters somebody stops at are looked for too, once they've rested", async ({ browser, request }) => {
  const { slug } = await shopOf(request, "kitchen", ["Zhu rou dumplings", ...Array.from({ length: 12 }, (_, n) => `家常小菜 ${n + 1} 号`)]);
  const page = await phone(browser);
  await page.goto(`/tuan/s/${slug}`);
  await compose(page.locator('input[name="find"]'), ["zhu rou"], null);
  await expect(page.locator('[data-part="goods"] .good-name')).toHaveText(["Zhu rou dumplings"]);
});

test("the Enter that puts a word in adds no tag; the next one does", async ({ browser, request }) => {
  const at = await start(request);
  await order(request, at.id, { name: "王小美", phone: "604 555 0178" }, [["五常大米 10kg", 1000]]);
  const page = await phone(browser, { session: SESSION.leader });
  await page.goto(`/tuan/my/s/${at.slug}/customers`);
  await page.getByRole("button", { name: /^王小美 ?的备注和标签/ }).click();
  const sheet = page.getByRole("dialog");
  const field = sheet.locator('[name="tag"]');
  await compose(field, ["l", "lao", "lao ke"], null);
  for (const how of [{ isComposing: true, keyCode: 229 }, { isComposing: false, keyCode: 229 }])
    await field.evaluate((el, how) => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...how })), how);
  await expect(field).toHaveValue("lao ke");
  await compose(field, ["lao ke"], "老客");
  await field.press("Enter");
  await expect(field).toHaveValue("");
  await expect(sheet.getByRole("button", { name: /老客/ })).toHaveCount(1);
  await expect(sheet.getByText("lao ke")).toHaveCount(0);
});
