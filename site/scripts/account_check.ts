/*
 * Accounts in two phone-sized browsers: 公仔, signing up, 名片, friends, chat, faces, blocking, leaving.
 * With the rooms server and the site running (README.md 「自己跑起来」; worker/.dev.vars says
 * DEV_SHOW_CODES=1, so the code fills itself in):
 *
 *   npx tsx scripts/account_check.ts [out_dir]     default http://127.0.0.1:5173, pictures in /tmp/account-shots
 *
 * SITE=… another address of the site, ROOMS=… of the server; HEADED=1 shows the phones.
 */
import { mkdirSync } from "node:fs";
import { chromium, type Browser, type BrowserContext, type Page } from "@playwright/test";
import jsQR from "jsqr";

const SITE = (process.env.SITE ?? "http://127.0.0.1:5173").replace(/\/$/, "");
const API = `${(process.env.ROOMS ?? "http://127.0.0.1:8787").replace(/\/$/, "")}/api`;
const OUT = process.argv[2] ?? "/tmp/account-shots";
mkdirSync(OUT, { recursive: true });

const failed: string[] = [];
const errors: string[] = [];
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}`);
  if (!ok) failed.push(what);
};
/** true once `test` is, or false after a while */
async function soon(page: Page, test: () => Promise<boolean>, ms = 12_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await test().catch(() => false)) return true;
    await page.waitForTimeout(150);
  }
  return false;
}

async function phone(b: Browser, who: string): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "zh-CN", timezoneId: "America/Vancouver", permissions: ["clipboard-read", "clipboard-write"] });
  // (software drawing counts as a graphics chip here, so the toys are alive in the check too)
  await ctx.addInitScript(() => ((window as unknown as { __toyChip: boolean }).__toyChip = true));
  await ctx.route("**/{cdn-cgi/rum,beacon.min.js}*", (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(`${who}: ${m.text().slice(0, 200)}`));
  return { ctx, page };
}
const shot = (p: Page, name: string) => p.screenshot({ path: `${OUT}/${name}.png` });
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
type Me = { id: string; name: string; face: string; av: number; city: string; phone: string; handle: string; age: string; gender: string; birthday: string; toy?: { wear: string } };
const meOf = (p: Page) => p.evaluate((api) => fetch(`${api}/me`, { headers: { Authorization: `Bearer ${localStorage.getItem("changle.session")}` } }).then((r) => r.json()).then((d) => d.user), API) as Promise<Me>;

/** the sign-in sheet is open: email, code, then a name, an age, a gender and (if given) a birthday month and day */
async function signUp(p: Page, name: string, gender: string, born?: [month: string, day: string]) {
  await p.fill("#si-email", `${name.toLowerCase()}.${Math.random().toString(36).slice(2, 9)}@example.test`);
  await button(p, "发验证码").click();
  await p.waitForFunction(() => (document.querySelector(".otp-input") as HTMLInputElement | null)?.value.length === 6);
  await button(p, "确认").click();
  await p.waitForSelector("#su-name");
  await p.fill("#su-name", name);
  await p.getByRole("group", { name: "年龄" }).getByRole("button", { name: "25 到 34" }).click();
  await p.getByRole("group", { name: "性别" }).getByRole("button", { name: gender, exact: true }).click();
  if (born) {
    await p.getByLabel("几月").selectOption(born[0]);
    await p.getByLabel("几号").selectOption(born[1]);
  }
  await shot(p, `signup-${name}`);
  await button(p, "我满 19 岁，完成注册").click();
  await p.waitForSelector("#su-name", { state: "detached" });
}

const browser = await chromium.launch({ headless: !process.env.HEADED, executablePath: process.env.CHROMIUM || undefined });
const { page: a, ctx: actx } = await phone(browser, "A");
const { page: b } = await phone(browser, "B");

// ---- A makes a toy without an account, then signs up to keep it ----
await a.goto(`${SITE}/me`);
await a.waitForSelector(".hero-stage.is-on, .hero-stage.is-still", { timeout: 40_000 });
await shot(a, "me-out");
await button(a, "捏一个").click();
await a.waitForSelector(".toy-pic canvas", { timeout: 40_000 });
await a.getByRole("tab", { name: "衣服" }).click();
await a.waitForSelector(".toy-pick:not(.is-waiting) canvas", { timeout: 20_000 });
await a.getByRole("radio", { name: "唐装" }).click();
await a.waitForTimeout(900);
await shot(a, "maker");
await button(a, "完成").click();
await signUp(a, "Annie", "女", ["03", "07"]);
check(await soon(a, async () => new URL(a.url()).pathname === "/me" && (await meOf(a)).face === "toy", 40_000), "A: signed up from the maker, and the toy went with her");
const annie = await meOf(a);
check(annie.toy?.wear === "tang" && annie.av > 0, `A: it's the toy she dressed (${annie.toy?.wear}, picture ${annie.av})`);
check(annie.age === "25-34" && annie.gender === "female" && annie.birthday === "03-07", `A: her age, gender and birthday are kept (${annie.age}, ${annie.gender}, ${annie.birthday})`);
check(annie.city === "" && annie.phone === "", "A: no phone number or city was asked for");
check((await a.evaluate(() => localStorage.getItem("changle.toy"))) === null, "A: the draft on the phone is gone");
await a.waitForSelector(".hero-stage.is-on", { timeout: 40_000 });
await a.waitForTimeout(1500);
await shot(a, "me-A");

// ---- her card ----
await button(a, "名片").click();
await a.waitForSelector("img.card-pic", { timeout: 20_000 });
await a.waitForTimeout(500);
await shot(a, "card");
const px = await a.evaluate(async () => {
  const img = document.querySelector<HTMLImageElement>("img.card-pic")!;
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  const x = Math.round(c.width * 0.6), y = Math.round(c.height * 0.69), w = c.width - x, h = c.height - y;
  return { w, h, data: Array.from(g.getImageData(x, y, w, h).data) };
});
const read = jsQR(new Uint8ClampedArray(px.data), px.w, px.h)?.data;
check(read === `https://changle.ca/u/${annie.id}?from=friend`, `A: the card's code leads to her page (${read})`);
await a.keyboard.press("Escape");

// ---- B scans it, signs up right there, asks ----
await b.goto(`${SITE}/u/${annie.id}?from=friend`);
check(await soon(b, async () => (await b.locator(".hero-name").innerText()).trim() === "Annie", 20_000), "B: without an account, the page says whose it is");
await b.waitForTimeout(1500);
await shot(b, "user-out");
await button(b, "登录，加 Annie 好友").click();
await signUp(b, "Ben", "男");
await button(b, "加好友").click();
check(await soon(b, () => button(b, "已发送，点这里撤回").isVisible()), "B: asked, right from the card's page");
await shot(b, "user-asked");
const ben = await meOf(b);

// ---- A hears at once, says yes ----
check(await soon(a, async () => (await a.locator(".dock-badge").innerText()).trim() === "1"), "A: the bar counts the request, live");
check(await soon(a, async () => (await a.locator(".face-seat.is-asking .me-face-name").innerText()) === "Ben"), "A: Ben is asking in her friends row");
await a.locator(".face-seat.is-asking").scrollIntoViewIfNeeded();
await shot(a, "me-asked");
await a.locator(".face-seat.is-asking").click();
await button(a, "通过").click();
check(await soon(a, () => a.locator(`.person-main[href="/chat/${ben.id}"]`).isVisible()), "A: accepted, and Ben's chat is on the list");
check(await soon(b, () => b.getByRole("link", { name: "发消息" }).isVisible()), "B: her page offers a message now, live");
await shot(b, "user-friends");

// ---- chat ----
await a.locator(`.person-main[href="/chat/${ben.id}"]`).click();
await a.fill(".chat-field textarea", "今晚来玩吗？十点见");
await a.click(".chat-send");
await b.goto(`${SITE}/me`);
check(await soon(b, async () => (await b.locator(".face-badge").innerText()).trim() === "1"), "B: her message shows on her face in his row");
await b.locator(`.face-seat[href="/chat/${annie.id}"]`).click();
check(await soon(b, () => b.locator(".chat-line.is-theirs", { hasText: "十点见" }).isVisible()), "B: reads it");
check(await soon(a, () => a.locator(".chat-note", { hasText: "已读" }).isVisible()), "A: sees it was read, live");
await b.fill(".chat-field textarea", "来！我带两瓶酒 🍷");
await b.click(".chat-send");
check(await soon(a, () => a.locator(".chat-line.is-theirs", { hasText: "两瓶酒" }).isVisible()), "A: his answer arrives live");
await a.waitForTimeout(500);
await shot(a, "chat");

// ---- her toy says it ----
await button(a, "公仔表情").click();
check(await soon(a, async () => (await a.locator(".tray-pick canvas").count()) > 20, 40_000), "A: her toy is in the tray, in every move");
await shot(a, "stickers");
await button(a, "发送干杯").click();
check(await soon(a, () => a.locator(".is-mine .sticker.is-live .sticker-live").isVisible(), 30_000), "A: the one she sent comes alive");
await a.waitForTimeout(900);
await shot(a, "sticker-sent");
check(await soon(b, () => b.getByRole("button", { name: /公仔：干杯/ }).isVisible()), "B: and arrives on his phone, live");
check(await soon(b, async () => (await b.locator(".is-theirs .sticker-pic canvas").count()) === 1, 30_000), "B: with her toy, as she dressed it");
await b.goto(`${SITE}/me/friends`);
check(await soon(b, () => b.locator(".person-main small", { hasText: "[干杯]" }).isVisible()), "B: the list says it in a word");

// ---- B has no toy: one is waiting; he keeps it ----
await b.goto(`${SITE}/me`);
await b.waitForSelector(".hero-stage.is-on", { timeout: 40_000 });
await shot(b, "me-no-toy");
await button(b, "就要它").click();
check(await soon(b, async () => (await meOf(b)).face === "toy", 40_000), "B: keeps the toy that was waiting for him, in one tap");

// ---- faces: a photo, the toy back, only a name, the toy again; the profile's lines ----
await a.goto(`${SITE}/me`);
await button(a, "编辑资料").click();
const face = (name: string) => a.getByRole("radio", { name, exact: true });
await a.setInputFiles(".edit input[type=file]", { name: "me.png", mimeType: "image/png", buffer: await a.locator(".fc-pic").first().screenshot() });
check(await soon(a, async () => (await meOf(a)).face === "photo" && (await face("照片").getAttribute("aria-checked")) === "true"), "A: a photo takes over");
await face("公仔").click();
check(await soon(a, async () => (await meOf(a)).face === "toy"), "A: one tap, and the toy is back");
await face("名字").click();
check(await soon(a, async () => (await meOf(a)).face === "none"), "A: or no picture at all");
await face("公仔").click();
check(await soon(a, async () => (await meOf(a)).face === "toy" && (await meOf(a)).av > annie.av + 2), "A: the toy again, under a new number");
await face("会员 动漫").click();
check(await soon(a, () => a.getByRole("link", { name: "看看会员" }).isVisible()), "A: a drawn face is a member's, and she's shown the way");
await a.waitForTimeout(400);
await shot(a, "for-members");
await a.keyboard.press("Escape");
await a.waitForTimeout(500);
await a.waitForTimeout(400);
await shot(a, "edit");
await a.fill("#ed-bio", "猜歌名没输过");
await a.fill("#ed-city", "Burnaby");
await button(a, "保存").click();
check(await soon(a, async () => (await a.locator(".hero-bio").innerText()) === "猜歌名没输过" && (await meOf(a)).city === "Burnaby"), "A: what she wrote is on her page");

// ---- an evening, and its photo ----
for (const game of ["king", "dice", "king"])
  await a.evaluate(([api, g]) => fetch(`${api}/me/history`, { method: "POST", headers: { Authorization: `Bearer ${localStorage.getItem("changle.session")}`, "Content-Type": "application/json" }, body: JSON.stringify({ game: g, players: ["Annie", "小王", "Ben"], minutes: 12 }) }).then((r) => r.status), [API, game]);
await a.goto(`${SITE}/me`);
await a.waitForSelector(".night", { timeout: 20_000 });
check((await a.locator(".night").count()) === 1 && (await a.locator(".night").innerText()).includes("3 局"), "A: three games in one evening are one ticket");
check((await a.locator(".cab.is-lit").count()) === 2, "A: two toys on the shelf are lit");
await a.locator(".night").click();
await button(a, "拍张合照").click();
await a.waitForSelector('img.card-pic[alt*="合照"]', { timeout: 60_000 });
await a.waitForTimeout(500);
await shot(a, "photo");
check(await a.locator('img.card-pic[alt*="合照"]').evaluate((i: HTMLImageElement) => i.naturalWidth === 1080 && i.naturalHeight === 1440 && i.src.length > 200_000), "A: everyone's in the photo");

// ---- A blocks B and takes it back ----
await a.goto(`${SITE}/u/${ben.id}`);
await button(a, "屏蔽").click();
await a.waitForTimeout(400);
await shot(a, "block");
await a.locator(".ui-sheet[open]").getByRole("button", { name: "屏蔽", exact: true }).click();
check(await soon(a, async () => !a.url().includes("/u/")), "A: blocked, and back where she was");
await a.waitForTimeout(400);
await a.goto(`${SITE}/me/friends`);
check(await soon(a, () => a.locator(".blocked-people", { hasText: "Ben" }).isVisible()), "A: Ben is under 已屏蔽");
await shot(a, "friends-blocked");
await button(a, "解除").click();
check(await soon(a, async () => (await a.locator(".blocked-people").count()) === 0), "A: and off it again");

// ---- leaving ----
await b.goto(`${SITE}/me`);
await b.getByRole("button", { name: /账号与安全/ }).click();
await button(b, "删除账号").click();
await b.waitForTimeout(400);
await shot(b, "delete");
await b.locator(".ui-sheet[open]").last().getByRole("button", { name: "删除", exact: true }).click();
check(await soon(b, () => button(b, "登录 / 注册").isVisible()), "B: account deleted, signed out");
check((await b.request.get(`${API}/hello/${ben.id}`)).status() === 404, "B: nobody by that id any more");

await actx.close();
await browser.close();
check(errors.length === 0, `no errors on either phone${errors.length ? `:\n  ${[...new Set(errors)].join("\n  ")}` : ""}`);
console.log(failed.length ? `\n${failed.length} failed` : `\nall passed; pictures in ${OUT}`);
process.exit(failed.length ? 1 : 0);
