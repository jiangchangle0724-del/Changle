// 收藏时登录 (Steve, 2026-12-22): everything can be looked at; the first heart asks for a sign-in where the owner's switch
// says so, what was tapped is kept as they come back, and the wallet is the account's from then on (src/client/saved.ts).
import { expect } from "@playwright/test";
import { phone, savedOn, settle, test, thrown } from "./help";

const heart = ".left .tk .save";

test("the first heart asks for a sign-in, and what was tapped is in the wallet on the way back", async ({ browser }) => {
  const told: { add: { id: string }[]; remove: string[] }[] = [];
  const page = await phone(browser, "/go/?lang=zh", {
    doors: { keep: true },
    account: (body) => (told.push(body), body.add),
  });
  await page.locator(heart).first().tap();
  await settle(page);
  const sheet = page.locator("#s-sign");
  await expect(sheet.getByRole("heading", { name: "登录一下，就能收进票夹" })).toBeVisible();
  await expect(sheet.getByRole("link", { name: "登录或注册" })).toHaveAttribute("href", `/signin?next=${encodeURIComponent("/go/?lang=zh")}`);
  await expect(page.locator(heart).first()).toHaveAttribute("aria-pressed", "false");
  expect(await savedOn(page)).toEqual([]);
  expect(told, "nobody is signed in: the account hears nothing").toEqual([]);

  // (signed in at changle.ca, and sent back here)
  await page.evaluate(() => localStorage.setItem("changle.session", "a-session-of-somebody-0001"));
  await page.goto("/go/?lang=zh");
  await expect(page.locator(heart).first()).toHaveAttribute("aria-pressed", "true");
  const kept = await savedOn(page);
  expect(kept).toHaveLength(1);
  await expect.poll(() => told.flatMap((x) => x.add.map((k) => k.id))).toEqual([kept[0].id]);

  // taken out again: the account hears of that too
  await page.locator(heart).first().tap();
  await expect.poll(() => told.flatMap((x) => x.remove)).toEqual([kept[0].id]);
  expect(await savedOn(page)).toEqual([]);
  expect(thrown.get(page)).toEqual([]);
});

test("signed in, what was kept on another phone is here, and a phone with no signal says it later", async ({ browser }) => {
  const far = { id: "other-phone-1", d: "2026-12-24", e: "2026-12-24", w: "19:30", t: "别的手机上收的", v: "Orpheum", u: "https://example.org/x" };
  let up = true;
  const told: { add: { id: string }[]; remove: string[] }[] = [];
  const page = await phone(browser, "/go/?lang=zh", {
    kept: { "changle.session": "a-session-of-somebody-0002" },
    account: (body) => (up ? (told.push(body), [far, ...body.add]) : null),
  });
  await expect.poll(async () => (await savedOn(page)).map((k) => k.id)).toEqual([far.id]);
  await expect(page.locator(".dk .n")).toHaveText("1");
  await page.locator(heart).first().tap();
  await expect.poll(() => told.at(-1)?.add.length).toBe(1);
  await expect(page.locator(".dk .n")).toHaveText("2");

  up = false;
  const [first] = (await savedOn(page)).filter((k) => k.id !== far.id);
  await page.locator(heart).first().tap();
  await expect(page.locator(".dk .n")).toHaveText("1");
  const due = () => page.evaluate(() => JSON.parse(localStorage.getItem("changle.go.saved.due.v1") ?? "{}") as { remove?: string[] });
  await expect.poll(async () => (await due()).remove).toEqual([first.id]);
  await page.waitForTimeout(900);
  expect((await due()).remove, "it's still to be said").toEqual([first.id]);
  up = true;
  await page.reload();
  await expect.poll(() => told.at(-1)?.remove).toEqual([first.id]);
});

test("with the switch off nobody is asked", async ({ browser }) => {
  const page = await phone(browser, "/go/?lang=zh");
  await page.locator(heart).first().tap();
  await expect(page.locator(heart).first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#s-sign")).toHaveCount(0);
});
