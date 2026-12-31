// Shared bits for the browser tests: rooms made through the API, phones and big screens, what a page was told.
import { expect, test as base, type APIRequestContext, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { RoomView } from "../../src/room/protocol";

/** every phone and big screen the test on now has opened */
const opened: BrowserContext[] = [];

/**
 * The browser tests' own `test`: the phones and big screens a test opens are closed after it, so the
 * next test doesn't share the machine with the last one's rooms still running.
 */
export const test = base.extend<{ tidy: void }>({
  tidy: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      await use();
      while (opened.length) await opened.pop()!.close().catch(() => undefined);
    },
    { auto: true }
  ]
});

/** A room, as the computer's own start page or a changle.ca table would open it. */
export async function newRoom(request: APIRequestContext, body: Record<string, unknown> = {}): Promise<string> {
  const response = await request.post("/hide/api/rooms", { data: body });
  expect(response.ok()).toBeTruthy();
  const { code } = (await response.json()) as { code: string };
  expect(code).toMatch(/^\d{4}$/);
  return code;
}

// (held sideways: the round is played that way; an upright phone is asked to turn then)
const PHONE: BrowserContextOptions = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const WECHAT = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003237) NetType/WIFI Language/zh_CN";
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

/**
 * A phone with a name and a language, as the table leaves them for the game (an iPhone, as the
 * project's device says). `iphone`: Safari on an iPhone; `wechat`: WeChat on one; `android`: not an iPhone at all. `first`: its
 * very first round (every other phone has had the first round's tips already).
 */
export async function phone(
  browser: Browser,
  name: string,
  lang: "zh" | "en" = "zh",
  extra: { cid?: string; size?: { width: number; height: number }; screen?: { width: number; height: number }; iphone?: boolean; wechat?: boolean; android?: boolean; first?: boolean } = {}
): Promise<Page> {
  const isWebkit = browser.browserType().name() === "webkit";
  const context = await browser.newContext({
    ...PHONE,
    ...(extra.size ? { viewport: extra.size } : {}),
    ...(extra.screen ? { screen: extra.screen } : {}),
    ...(isWebkit ? { isMobile: false } : {}),
    ...(extra.iphone ? { userAgent: IPHONE_SAFARI } : extra.wechat ? { userAgent: WECHAT } : extra.android ? { userAgent: ANDROID_CHROME } : {}),
    locale: lang === "zh" ? "zh-CN" : "en-CA"
  });
  opened.push(context);
  await context.addInitScript(
    ([n, l, cid, first]) => {
      localStorage.setItem("hc.name", n);
      localStorage.setItem("hc.lang", l);
      if (cid) localStorage.setItem("hc.cid", cid);
      if (!first) localStorage.setItem("hc.tips", "move walk reach quest");
    },
    [name, lang, extra.cid ?? "", extra.first ? "1" : ""] as const
  );
  const page = await context.newPage();
  watchErrors(page, name);
  return page;
}

/** A big screen: a TV's browser or a computer. */
export async function screen(browser: Browser, width = 1920, height = 1080, lang: "zh" | "en" = "zh"): Promise<Page> {
  // (a desktop browser: not the phone the project's defaults describe)
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: undefined, locale: lang === "zh" ? "zh-CN" : "en-CA" });
  opened.push(context);
  await context.addInitScript((l) => localStorage.setItem("hc.lang", l), lang);
  const page = await context.newPage();
  watchErrors(page, "tv");
  return page;
}

const errors = new WeakMap<Page, string[]>();
function watchErrors(page: Page, name: string) {
  const list: string[] = [];
  errors.set(page, list);
  page.on("pageerror", (error) => list.push(`${name}: ${error.message}`));
  // (something of the page's own that its policy turns away: site/scripts/headers.mjs)
  page.on("console", (m) => m.text().includes("Content Security Policy") && list.push(`${name}: ${m.text()}`));
}
/** Nothing went wrong on these pages. */
export function noErrors(...pages: Page[]) {
  expect(pages.flatMap((page) => errors.get(page) ?? [])).toEqual([]);
}

/** What the server last told this page. */
export const view = (page: Page) => page.evaluate(() => (window as unknown as { __hide?: RoomView }).__hide ?? null);

/**
 * More people at the table, as lines from one page (`from`, already on the game's address): no need of a page
 * each. They walk about and throw a punch now and then; across, in 木头人, and still while it's looking.
 * Returns a way to hang one of them up.
 */
export async function moreAtTable(from: Page, code: string, names: readonly string[]): Promise<{ hangUp: (index: number) => Promise<void> }> {
  await from.evaluate(
    async ([room, people]) => {
      const lines = ((window as unknown as { lines: WebSocket[] }).lines = []) as WebSocket[];
      for (const [n, name] of (people as string[]).entries()) {
        const query = new URLSearchParams({ cid: `player-at-table-${n}`, key: `key-of-the-player-number-${n}`, role: "player", name, lang: "zh" });
        const line = new WebSocket(`${location.origin.replace("http", "ws")}/hide/api/rooms/${room}/ws?${query}`);
        lines.push(line);
        await new Promise((heard) => (line.onmessage = heard));
        let last: RoomView | null = null;
        line.onmessage = (event) => {
          const message = JSON.parse(String(event.data));
          if (message.t === "view") last = message.view;
        };
        window.setInterval(() => {
          if (last?.phase !== "playing" || line.readyState !== line.OPEN) return;
          const beat = last.game?.beat;
          const way = Math.random() * 6.28;
          line.send(JSON.stringify(beat ? { t: "move", x: beat.phase === "stop" ? 0 : 1, y: 0 } : { t: "move", x: Math.cos(way), y: Math.sin(way) }));
          if (!beat && Math.random() < 0.2) line.send('{"t":"punch"}');
        }, 300);
      }
    },
    [code, names] as const
  );
  return { hangUp: (index) => from.evaluate((n) => (window as unknown as { lines: WebSocket[] }).lines[n].close(), index) };
}

/** Wait until the page's view passes the check. */
export async function until(page: Page, check: (view: RoomView) => boolean, timeout = 15_000) {
  await expect.poll(async () => {
    const current = await view(page);
    return !!current && check(current);
  }, { timeout }).toBe(true);
}

/** The page never scrolls sideways. */
export async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Every button and link on screen is big enough for a thumb (44px). */
export async function bigTargets(page: Page) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, a.btn, .switch-row, .stick, .warm-stick")]
      .filter((el) => el.offsetParent !== null && !el.closest(".sr-only"))
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 43.5 || box.height < 43.5))
      .map(({ el, box }) => `${el.className || el.tagName} ${Math.round(box.width)}x${Math.round(box.height)}`)
  );
  expect(small).toEqual([]);
}

/** Screenshots go here when SHOTS is set (the PR's pictures), else nowhere. */
export async function shot(page: Page, name: string) {
  const dir = process.env.SHOTS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${name}.png`) });
}

interface Finger {
  id: number;
  x: number;
  y: number;
}

/** A phone's glass: every finger on it is named each time, as the browser is told. (Chromium only: Input.dispatchTouchEvent.) */
export async function glassOf(page: Page) {
  const line = await page.context().newCDPSession(page);
  const on: Finger[] = [];
  let ids = 1;
  const say = (type: string, touchPoints: Finger[]) => line.send("Input.dispatchTouchEvent" as never, { type, touchPoints } as never);
  return {
    on,
    async down(x: number, y: number): Promise<Finger> {
      const finger = { id: ids++, x, y };
      on.push(finger);
      await say("touchStart", on);
      return finger;
    },
    async move(finger: Finger, x: number, y: number) {
      Object.assign(finger, { x, y });
      await say("touchMove", on);
    },
    async up(finger: Finger) {
      on.splice(on.indexOf(finger), 1);
      await say("touchEnd", [finger]);
    },
    async cancel() {
      on.length = 0;
      await say("touchCancel", []);
    }
  };
}
