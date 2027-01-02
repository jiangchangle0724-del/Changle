// A page read through a browser's translator (T238, src/client/translated.ts): Chrome and Edge take every text of ours out and put
// a <font> with their own words there, Safari a text of its own, and each does so again for whatever comes later. Stood in for here,
// every way it may go about it; its "words" are ours between brackets, so what it has read can be told from what it hasn't.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { SESSION } from "../accounts.ts";
import { ORDER_URL, order, phone, putAway, start } from "./help.ts";

test.afterEach(putAway);

/** a <font> for each text; put in beside it first; or, as Safari does, all of them out and then its own texts in */
type How = "for" | "beside" | "texts";
/** Starts on the page that's there, as a tap on "translate" does; `window.original()` puts everything back, as "show original" does. */
const translate = (page: Page, how: How) =>
  page.evaluate((how) => {
    const took = new Map<Node, Node>();
    const mine = new Set<Node>();
    const left = (node: Node) => {
      for (let one = node.parentElement; one; one = one.parentElement) if (one.translate === false || /^(SCRIPT|STYLE|TEXTAREA|SELECT|FONT)$/i.test(one.tagName)) return true;
      return false;
    };
    const all = () => {
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), texts: Text[] = [];
      while (walk.nextNode()) texts.push(walk.currentNode as Text);
      const todo = texts.filter((text) => /[\p{L}\d]/u.test(text.data) && !left(text) && !mine.has(text));
      if (how === "texts") {
        const where = todo.map((text) => ({ text, parent: text.parentNode!, next: text.nextSibling }));
        for (const { text } of where) text.remove();
        for (const { text, parent, next } of where) {
          const word = document.createTextNode(`[${text.data}]`);
          mine.add(word);
          parent.insertBefore(word, next?.parentNode === parent ? next : null);
          took.set(word, text);
        }
        return;
      }
      for (const text of todo) {
        const font = document.createElement("font");
        font.appendChild(document.createElement("font")).textContent = `[${text.data}]`;
        if (how === "for") text.parentNode!.replaceChild(font, text);
        else {
          text.parentNode!.insertBefore(font, text);
          text.parentNode!.removeChild(text);
        }
        took.set(font, text);
      }
    };
    all();
    document.documentElement.classList.add("translated-ltr");
    let soon = 0;
    const watch = new MutationObserver(() => {
      clearTimeout(soon);
      soon = window.setTimeout(all, 50);
    });
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    Reflect.set(window, "original", () => {
      watch.disconnect();
      clearTimeout(soon);
      // (Safari writes the page's own words in texts of its own once more)
      for (const [font, text] of took) font.parentNode?.replaceChild(how === "texts" ? document.createTextNode(text.nodeValue!) : text, font);
      document.documentElement.classList.remove("translated-ltr");
    });
  }, how);

/** What's read there, whoever's words they are. */
const reads = (place: Locator) => expect.poll(async () => (await place.innerText()).replace(/[[\]\s]/g, ""));

for (const how of ["for", "beside", "texts"] as const)
  test(`an order, from the goods to its number, through a translator that puts its words ${{ for: "where ours were", beside: "beside ours first", texts: "there as texts (Safari)" }[how]}`, async ({ browser, request }) => {
    const { url } = await start(request);
    const page = await phone(browser);
    const broke: string[] = [];
    page.on("pageerror", (error) => broke.push(String(error)));
    await page.goto(url);
    // (it's fetched once the page is there)
    await page.waitForLoadState("networkidle");
    await translate(page, how);
    await expect(page.locator("h1").first()).toHaveText("[本周大米团 · 周五到货]");
    const dock = page.locator(".dock");
    await page.getByRole("button", { name: "加一份 五常大米 10kg" }).click();
    await reads(dock).toContain("$38.00");
    const more = page.locator(".items").getByRole("button", { name: "增加 五常大米 10kg" });
    const many = page.locator(".item", { hasText: "五常大米 10kg" }).locator(".stepper");
    await more.click();
    await expect(many).toHaveText("[2]");
    await more.click();
    await expect(many).toHaveText("[3]");
    await reads(dock).toContain("$114.00");
    await dock.getByRole("button", { name: "去结算" }).click();
    await expect(page.locator("form.page")).toBeVisible();
    await page.locator(".choice", { hasText: "温哥华西区" }).click();
    await page.locator('input[name="name"]').fill("Kim");
    await page.locator('input[name="phone"]').fill("604 555 0188");
    await reads(page.locator(".sums-total")).toContain("$114.00");
    await page.locator('form.page button[type="submit"]').click();
    await expect(page).toHaveURL(ORDER_URL);
    await expect(page.locator(".ticket .code")).toHaveText(/^\[?[2-9A-HJKMNP-Z]{6}\]?$/);
    expect(broke).toEqual([]);
  });

for (const how of ["for", "texts"] as const)
  test(`the page's other language, and its own words again, with a translator at work${how === "texts" ? " (Safari's)" : ""}`, async ({ browser, request }) => {
    const { url } = await start(request);
    const page = await phone(browser);
    const broke: string[] = [];
    page.on("pageerror", (error) => broke.push(String(error)));
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    await translate(page, how);
    const rice = page.locator(".item", { hasText: "五常大米 10kg" });
    await reads(rice).toContain("$38.00/袋");
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("button", { name: "中文" })).toBeVisible();
    await reads(rice).toContain("$38.00/bag");
    // "show original": what's drawn after that is drawn in the page's own words
    await page.evaluate(() => (Reflect.get(window, "original") as () => void)());
    await expect(page.locator("font")).toHaveCount(0);
    await expect(rice).not.toContainText("[");
    await page.getByRole("button", { name: "中文" }).click();
    await expect(page.getByRole("button", { name: "English" })).toBeVisible();
    await page.getByRole("button", { name: "加一份 五常大米 10kg" }).click();
    await expect(rice.locator(".stepper")).toHaveText("1");
    await page.locator(".items").getByRole("button", { name: "增加 五常大米 10kg" }).click();
    await expect(rice.locator(".stepper")).toHaveText("2");
    await expect(page.locator(".dock")).toContainText("$76.00");
    expect(broke).toEqual([]);
  });

for (const how of ["beside", "texts"] as const)
  test(`an order confirmed on a merchant's page that's read through a translator${how === "texts" ? " (Safari's)" : ""}`, async ({ browser, request }) => {
    const { id } = await start(request);
    const placed = await order(request, id, { name: "小林", phone: "604 555 0189" }, [["五常大米", 1000]]);
    const shop = await phone(browser, { session: SESSION.leader });
    const broke: string[] = [];
    shop.on("pageerror", (error) => broke.push(String(error)));
    await shop.goto(`/tuan/my/t/${id}`);
    await shop.waitForLoadState("networkidle");
    await translate(shop, how);
    await reads(shop.locator(".filters")).toContain("新单1");
    const theirs = shop.locator(`#order-${placed.order.code}`);
    await theirs.getByRole("button", { name: "确认" }).click();
    await expect(shop.locator(".filters")).not.toContainText("新单");
    await reads(theirs).toContain("已确认");
    expect(broke).toEqual([]);
  });
