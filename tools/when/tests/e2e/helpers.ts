// What every browser test here starts from: a gathering, and phones that open it as someone. Each
// phone is its own browser context, so each has its own storage, like a real phone. A gathering is
// made and filled in through the API (`plan`), which is quick; how people do it by hand is what
// flow.spec.ts and its neighbours are about.
import { expect, type APIRequestContext, type Browser, type BrowserContextOptions, type Locator, type Page } from "@playwright/test";
import { addDays, vancouverDay, type Answers, type Day, type EventState, type Grain, type Part } from "../../src/engine";

/** The header a phone sends its key in. */
export const KEY = "x-when-key";
export const newKey = (): string => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** `n` days from today, in Vancouver; tomorrow on, so no part of it has gone by. */
export const day = (n: number): Day => addDays(vancouverDay(Date.now()), n);
/** `count` days in a row, from tomorrow. */
export const ahead = (count: number): Day[] => Array.from({ length: count }, (_, i) => day(i + 1));
/** Answers in short: `on(days, "eve:0-2 noon:1 afternoon?:3")` is free on the first three evenings and the second noon, and will try on the fourth afternoon. */
export function on(days: readonly Day[], words: string): Answers {
  const out: Answers = {};
  for (const word of words.split(" ").filter(Boolean)) {
    const [part, which] = word.split(":");
    for (const run of which.split(",")) {
      const [from, to = from] = run.split("-").map(Number);
      for (let i = from; i <= to; i++) out[`${days[i]}:${part.replace("?", "")}`] = part.endsWith("?") ? 1 : 2;
    }
  }
  return out;
}

export type Plan = { code: string; url: string; adminCode: string; days: Day[]; host: string; keys: Record<string, string> };
const post = async (request: APIRequestContext, path: string, key: string, data: unknown) => {
  const res = await request.post(`/when/api${path}`, { headers: { [KEY]: key }, data });
  expect(res.ok(), `${path}: ${res.status()} ${await res.text()}`).toBe(true);
  return res.json();
};

/**
 * A gathering, with people in it. `people`: who has answered, by name; the one named `host` runs it
 * and answers from the same phone. Nobody has to be: a gathering always has its host's key.
 * `places`: a call between these cities, as the world clock hands them over.
 */
export async function plan(
  request: APIRequestContext,
  title: string,
  { days = ahead(7), grain = "periods", people = {}, host = null, invited, places }: { days?: Day[]; grain?: Grain; people?: Record<string, Answers>; host?: string | null; invited?: string[]; places?: string[] } = {},
): Promise<Plan> {
  const mine = newKey();
  const made = await post(request, "/events", mine, { title, days, grain, places });
  const keys: Record<string, string> = {};
  for (const [name, answers] of Object.entries(people)) {
    keys[name] = name === host ? mine : newKey();
    await post(request, `/e/${made.code}/me`, keys[name], { name, answers });
  }
  if (invited) await post(request, `/e/${made.code}/host`, mine, { do: "edit", invited });
  return { code: made.code, url: `/when/${made.code}`, adminCode: made.adminCode, days: made.state.days, host: mine, keys };
}
/** Something the host does, straight away: `act(request, p, { do: "settle", slot })`. */
export const act = (request: APIRequestContext, p: Plan, action: Record<string, unknown>) => post(request, `/e/${p.code}/host`, p.host, action);
/** The gathering as the server has it now. */
export const stateOf = async (request: APIRequestContext, code: string): Promise<EventState> => (await (await request.get(`/when/api/e/${code}`)).json()).state;
/** What the server has for someone, once it has `answers`. */
export const savedAs = (request: APIRequestContext, code: string, name: string, answers: Answers) => expect.poll(async () => (await stateOf(request, code)).people.find((p) => p.name === name)?.answers).toEqual(answers);

/** A new phone. `options` changes what kind (its size, what it says it is); the rest is in playwright.config.ts. */
export async function phone(browser: Browser, options?: BrowserContextOptions): Promise<Page> {
  const page = await newcomer(browser, options);
  // it has had 教一下 (the first-time lesson in swiping), so nothing is drawn over the tests
  await page.addInitScript(() => {
    try {
      localStorage.setItem("when.taught", "1");
    } catch {}
  });
  return page;
}
/** A phone that has never filled anything in: the first time it does, it's shown how to swipe. */
export async function newcomer(browser: Browser, options?: BrowserContextOptions): Promise<Page> {
  const context = await browser.newContext(options);
  return context.newPage();
}

/** A phone with the gathering open: as `who` answered (or "host"), or as someone new when nobody is given. */
export async function open(browser: Browser, p: Plan, who?: string, options?: BrowserContextOptions): Promise<Page> {
  const page = await phone(browser, options);
  await become(page, p, who);
  await page.goto(p.url);
  await expect(page.locator(".fill, .everyone, .ticket").first()).toBeVisible();
  return page;
}
/** Make this phone that person's, before it opens the page. */
export async function become(page: Page, p: Plan, who?: string) {
  const key = who === "host" ? p.host : who ? p.keys[who] : undefined;
  if (!key) return;
  const name = who === "host" ? (Object.entries(p.keys).find(([, k]) => k === p.host)?.[0] ?? "") : who!;
  await page.addInitScript(
    ([code, key, name]) => {
      try {
        if (localStorage.getItem(`when.k.${code}`)) return;
        localStorage.setItem(`when.k.${code}`, key);
        if (name) localStorage.setItem("when.name", name);
      } catch {}
    },
    [p.code, key, name] as const,
  );
}

/** From now on this phone's looks at a gathering wait until they are let go (saving isn't held up). */
export async function hold(page: Page): Promise<() => void> {
  let release!: () => void;
  const released = new Promise<void>((ready) => (release = ready));
  await page.route(/\/when\/api\/e\/[a-z0-9]+$/, async (route) => (await released, await route.continue()));
  return release;
}
/** The pages this phone opens come without the gathering in them, as for a browser that doesn't say what it asks for (Safari before 16.4): they have to ask. */
export const bare = (page: Page) =>
  page.route(/\/when\/[a-z0-9]{8}$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace(/<script type="application\/json"[^]*?<\/script>/, "") });
  });

/** One cell of the grid in view: mine to fill in, or everyone's. */
export const slot = (page: Page, day: Day, part: Part): Locator => page.locator(`.grid .cell[data-slot="${day}:${part}"]`);
/** The time the table shows now: its words, over the round table (the second and third best wait beside it). */
export const hero = (page: Page): Locator => page.locator('.hero-page:not([aria-hidden="true"])');
/** The button under the thumb that says "done", and what the bar says beside it. */
export const done = (page: Page): Locator => page.locator(".foot .btn").last();
export const said = (page: Page): Locator => page.locator(".foot-say");
/** The open sheet (one that is sliding away doesn't count). */
export const sheet = (page: Page): Locator => page.locator(".scrim:not(.scrim-leaving) .sheet");
export const closeSheet = async (page: Page) => {
  await sheet(page).locator(".sheet-head .icon-btn").click();
  await expect(sheet(page)).toHaveCount(0);
};

/** Say who I am and sit down: the last step of filling in for the first time. Ends on everyone's table. */
export async function sit(page: Page, name: string) {
  await done(page).click();
  await sheet(page).locator('input[type="text"]').fill(name);
  await sheet(page).getByRole("button", { name: /^(入座|Take a seat)$/ }).click();
  await expect(page.locator(".everyone")).toBeVisible();
}
/** From everyone's table back to my times. */
export async function edit(page: Page) {
  await page.getByRole("button", { name: /^(改|填)我的时间$|^(Edit|Add) my times$/ }).first().click();
  await expect(page.locator(".fill")).toBeVisible();
}
/** Open one of the host's tools. */
export async function manage(page: Page, name: string | RegExp) {
  await page.getByRole("button", { name: /^(管理|Manage)$/ }).click();
  await sheet(page).getByRole("button", { name }).click();
}

/**
 * Keep what this page copies where the test can read it. (Reading the real clipboard needs a
 * permission only Chromium can grant.) Call it before the page opens anything.
 */
export const catchCopies = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => void ((window as unknown as { copied: string }).copied = text) } });
    // a phone that can share would open its own sheet: these tests read what is copied
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
  });
export const copied = (page: Page) => page.evaluate(() => (window as unknown as { copied?: string }).copied);

/** The phones in these tests say they are iPhones (playwright.config.ts). Two that don't: */
export const WECHAT = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003200) NetType/WIFI Language/zh_CN";
export const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
export const calendarFile = (code: string) => `/when/api/e/${code}/calendar.ics`;

/** Close the contexts made with phone(), including when a check failed. */
export const closePhones = (browser: Browser) => Promise.all(browser.contexts().map((context) => context.close()));

/** Nothing on the page is wider than the phone. */
export const fits = (page: Page) => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
/** Every button in view can be pressed with a thumb: 44 high or more (one just let go of is, a moment later). */
export async function thumbs(page: Page) {
  const small = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("button, a[href]")]
        .filter((el) => !el.closest("[aria-hidden=true], .wx-credit") && el.getClientRects().length > 0)
        .map((el) => ({ el, box: el.getBoundingClientRect(), round: ["::before", "::after"].map((it) => getComputedStyle(el, it)) }))
        // a small mark may have a larger place to tap round it
        .filter(({ box, round }) => box.height > 0 && box.height < 43.5 && !round.some((hit) => hit.content !== "none" && hit.position === "absolute" && parseFloat(hit.height) >= 43.5))
        .map(({ el, box }) => `${el.className}: ${el.textContent} (${Math.round(box.height)})`),
    );
  await expect.poll(small).toEqual([]);
}
