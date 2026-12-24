// What the browser tests share: a phone at an hour, and what's on its screen.
import { test as base, expect, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "@playwright/test";
import { T0 } from "./list";

interface Phone extends BrowserContextOptions {
  /** The hour it is in Vancouver: "2026-12-22T14:10". */
  at?: string;
  /** A first visit: the hint is still to come. */
  fresh?: boolean;
  /** What's kept on the phone from before. */
  kept?: Record<string, string>;
  /** The rooms server's word on what asks for a sign-in (site/src/shared/doors.ts): nothing does unless it says so. */
  doors?: Record<string, boolean>;
  /** What the account signed in on this phone is told, and answers (POST /go/api/saved); null: no signal. */
  account?: (told: { add: { id: string }[]; remove: string[] }) => unknown[] | null;
}

/** The phones a test has open. Left on, each goes on drawing and slows down the ones after it: put away after every test. */
const phones: BrowserContext[] = [];
export const test = base.extend<{ away: void }>({
  away: [
    async ({}, use) => {
      await use();
      await Promise.all(phones.splice(0).map((c) => c.close()));
    },
    { auto: true },
  ],
});

/** Whatever a page threw: checked at the end of a test. */
export const thrown = new WeakMap<Page, string[]>();

/** A phone with the page open, once its script has the two weeks. */
export async function phone(browser: Browser, path = "/go/?lang=zh", o: Phone = {}): Promise<Page> {
  const { at = T0, fresh, kept = {}, doors = {}, account, ...context } = o;
  const c = await browser.newContext({ ...context, extraHTTPHeaders: { "x-now": at } });
  phones.push(c);
  const page = await c.newPage();
  const errors: string[] = [];
  thrown.set(page, errors);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => /Content Security Policy|Content-Security-Policy/i.test(m.text()) && errors.push(m.text()));
  // the map's tiles are another site's
  await page.route("https://**", (r) => r.abort());
  // (the rooms server's word on the door: open. Safari's engine calls a question that gets no answer an error on the page)
  await page.route("https://rooms.changle.ca/api/doors", (r) => r.fulfill({ json: doors, headers: { "access-control-allow-origin": "*" } }));
  if (account) await page.route("**/go/api/saved", (r) => {
    const list = account(r.request().postDataJSON());
    return list ? r.fulfill({ json: { list } }) : r.abort();
  });
  await page.clock.setFixedTime(new Date(`${at}:00-07:00`));
  await page.addInitScript(
    ([k, seen]) => {
      // a phone's own time zones may be old, and an hour out all winter: the page mustn't ask it for Vancouver's
      Intl.DateTimeFormat = new Proxy(Intl.DateTimeFormat, {
        construct(made, args: [string?, Intl.DateTimeFormatOptions?]) {
          if (args[1]?.timeZone) setTimeout(() => { throw new Error(`asked the phone for the time in ${args[1]!.timeZone}`); });
          return new made(...args);
        },
      });
      if (seen) localStorage.setItem("changle.go.turned.v1", "1");
      for (const [name, value] of Object.entries(k as Record<string, string>)) if (localStorage.getItem(name) === null) localStorage.setItem(name, value);
    },
    [kept, !fresh] as const,
  );
  const deck = page.waitForResponse((r) => r.url().includes("/go/api/deck"));
  await page.goto(path);
  await deck;
  await expect(page.locator(".stage")).toHaveAttribute("aria-valuetext", /./);
  await settle(page);
  return page;
}

/** Until the table, the tickets and any sheet have stopped. */
export async function settle(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const look = () => JSON.stringify([document.querySelector(".hour")?.textContent, document.querySelector(".deck ol")?.scrollLeft, [...document.querySelectorAll<HTMLElement>("dialog[open] .panel")].map((p) => p.style.transform), document.querySelector(".table")?.className, location.href]);
        let was = "";
        let same = 0;
        const step = () => {
          const now = look();
          same = now === was ? same + 1 : 0;
          was = now;
          // (.loose: the tickets are being led; .moving: the table is turning)
          if (same >= 6 && !document.querySelector(".left .deck.loose,.table.moving")) done();
          else setTimeout(step, 60);
        };
        step();
      }),
  );
}

export const address = (page: Page) => {
  const u = new URL(page.url());
  return u.pathname + u.search;
};
/** The words over the city, on one line. */
export const hour = async (page: Page) => (await page.locator(".hour").innerText()).replace(/\s+/g, " ").trim();
/** The sheets open, the lowest first. */
export const sheets = (page: Page) => page.evaluate(() => [...document.querySelectorAll("dialog[open]")].map((d) => d.id));
/** The ticket in the middle: which it is, of how many, its hour, its name. */
export const middle = (page: Page) =>
  page.evaluate(() => {
    const ol = document.querySelector(".left .deck ol")!.getBoundingClientRect();
    const all = [...document.querySelectorAll<HTMLElement>(".left .tk")];
    const i = all.findIndex((e) => Math.abs(e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2 - ol.left - ol.width / 2) < 8);
    return { i, n: all.length, h: Number(all[i]?.dataset.h), name: all[i]?.querySelector(".tk-name")?.textContent ?? "" };
  });
export const savedOn = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("changle.go.saved.v1") ?? "[]") as { id: string; t: string; d: string }[]);
