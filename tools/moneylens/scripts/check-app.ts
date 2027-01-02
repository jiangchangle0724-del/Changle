// Browser checks use invented records only. D1′ account creation/opening plus the existing import, ledger, reports, export and demo walks.
import assert from "node:assert/strict";
import { HASHES } from "../src/core/consent";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { chromium, type Page, type Route } from "playwright-core";
import { makePdf } from "../tests/pdfmake";
import { dayOnce } from "../tests/pdflayouts";
import { at as text, CARD_SUMMARY, CARD_TABLE, ending } from "../tests/pdfsamples";
import { bankV1, cardV2, CHEQUING_NUMBER, SAVINGS_NUMBER } from "../tests/samples";
import { wechatFile, type Row } from "../tests/walletsamples";
import { zipOf } from "../tests/workbook";
import { MAIN, ORIGIN, peek, start } from "../tests/platform/run";
import { MemoryRemote } from "../src/vault/memory";
import { packPulled, packPushed, unpackPush } from "../src/server/wire";

import { RESEARCH_ACCOUNTS, seedResearch } from "../tests/platform/research-fixture";

const PORT = Number(process.env.MONEYLENS_TEST_PORT ?? 8802);
const ACCOUNT = "utestaaaa1";
// Statements to import, all invented (SEC-12). One that leaves the order of the day and the month, and the way the money
// went, to the person; one whose table two readings fit; a later one from the same bank; a card's PDF; and a bank's
// file of everything, a chequing account and a card in one.
const OPEN_CSV = "Date,Description,Amount\n10/01/2026,MAPLE BAKERY,4.50\n10/02/2026,NORTH SHORE PRODUCE,82.17\n10/05/2026,PAYROLL MAPLE CO,2500.00\n";
const UNCLEAR_CSV = "2026-10-11,PAPER STALL,-21.00,3400.00,3500.00\n2026-10-12,BAKERY,-6.25,3393.75,3493.75\n2026-10-13,REFUND,15.00,3408.75,3508.75\n";
const LATER_CSV = "Date,Description,Amount\n11/02/2026,MAPLE BAKERY,4.50\n11/03/2026,TRANSIT PASS,98.00\n";
// one statement imported on two devices before either sent it; two of its lines are two real purchases alike
const TWICE_CSV = "Date,Description,Amount\n11/10/2026,BAKERY ON MAIN,6.75\n11/10/2026,BAKERY ON MAIN,6.75\n11/12/2026,LADDER AND NAIL,23.10\n";
const CARD_OFX = cardV2();
const TWO_ACCOUNTS = bankV1().replace("</OFX>", `${CARD_OFX.slice(CARD_OFX.indexOf("<CREDITCARDMSGSRSV1>"), CARD_OFX.indexOf("</OFX>"))}</OFX>`);
/** What stands on the page, with plain spaces: no line ends inside a date (common.tsx, `spaced`). */
const said = (text: string | null): string => (text ?? "").replace(/\u00a0/g, " ");
/** An invented card's statement, as a PDF: its days, what it asks for, and its lines. */
const bill = (number: string, [from, to, due]: [string, string, string], owed: string, least: string, lines: [string, string, string][]) => {
  const runs = [text("Birchbark Credit Card", 54, 40), text(`Card number 4510 55** **** ${number}`, 54, 60), text(`Statement period: ${from} to ${to}`, 54, 74), text("Previous balance", 54, 100), ending("$0.00", 290, 100), text("New balance", 54, 113), ending(owed, 290, 113),
    text("Minimum payment", 330, 100), ending(least, 570, 100), text("Payment due date", 330, 113), ending(due, 570, 113), text("Date", 54, 160), text("Description", 130, 160), ending("Amount ($)", 560, 160)];
  lines.forEach(([day, words, amount], i) => runs.push(text(day, 54, 174 + i * 14), text(words, 130, 174 + i * 14), ending(amount, 560, 174 + i * 14)));
  return { name: `${number}.pdf`, mimeType: "application/pdf", buffer: Buffer.from(makePdf([{ runs }])) };
};
const file = (name: string, text: string) => ({ name, mimeType: name.endsWith(".pdf") ? "application/pdf" : "text/csv", buffer: Buffer.from(text, "latin1") });
// Chromium can acknowledge emulation before dispatching the media change.
// Observe that same event as the app, without waiting for any animation to end.
async function reduceMotion(page: Page) {
  const preference = await page.evaluateHandle(() => ({
    changed: new Promise<void>((done) => {
      const query = matchMedia("(prefers-reduced-motion: reduce)");
      if (query.matches) done();
      else query.addEventListener("change", () => done(), { once: true });
    }),
  }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preference.evaluate(({ changed }) => changed);
  await preference.dispose();
}

/** A worker started from a blob, as a page's own script could: started, or refused (by the page's policy). */
const BLOB_WORKER = `new Promise((resolve) => {
  try {
    const worker = new Worker(URL.createObjectURL(new Blob(["postMessage('up')"], { type: "text/javascript" })));
    worker.onmessage = () => { worker.terminate(); resolve("started"); };
    worker.onerror = () => { worker.terminate(); resolve("refused"); };
    setTimeout(() => { worker.terminate(); resolve("silent"); }, 3000);
  } catch {
    resolve("refused");
  }
})`;
/** Where pictures of each screen go, for whoever wants to look (never into the repository): `SHOTS=/tmp/shots npm run test:app`. */
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

execFileSync("node", ["scripts/build-app.mjs"], { stdio: "ignore" });
// (agreeing first is asked for, as where the app is deployed: wrangler.jsonc)
const server = await start(PORT, { GATE: "list", ALLOWED_ACCOUNTS: [ACCOUNT,...RESEARCH_ACCOUNTS].join(","), CONSENT: "required" }, undefined, true);
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
  headless: true,
  // both names are this machine: the app's own origin, and the main site's (the stand-in answers for it)
  // (and it asks this machine itself, through no proxy: nothing here is meant to leave it)
  args: [`--host-resolver-rules=MAP money.changle.test 127.0.0.1:${PORT}, MAP main.changle.test 127.0.0.1:${PORT}`, "--ignore-certificate-errors", "--no-proxy-server"],
});

/** Everything this site has in the browser's storage, as text to search, and what kinds of thing are there. */
const STORED = `(async () => {
  const texts = [];
  const keys = [];
  const see = (x, depth = 0) => {
    if (depth > 8 || x === null || x === undefined) return;
    if (typeof x === "string") texts.push(x);
    else if (typeof x === "number" || typeof x === "boolean") texts.push(String(x));
    else if (x instanceof CryptoKey) keys.push(x.type + (x.extractable ? " extractable" : ""));
    else if (x instanceof ArrayBuffer || ArrayBuffer.isView(x)) {
      const bytes = x instanceof ArrayBuffer ? new Uint8Array(x) : new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
      texts.push(new TextDecoder("utf-8").decode(bytes), Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
    } else if (Array.isArray(x)) x.forEach((y) => see(y, depth + 1));
    else if (typeof x === "object") for (const [k, v] of Object.entries(x)) (texts.push(k), see(v, depth + 1));
  };
  const databases = (await indexedDB.databases()).map((db) => db.name);
  let entries = 0;
  for (const name of databases) {
    const open = indexedDB.open(name);
    const db = await new Promise((done, failed) => ((open.onsuccess = () => done(open.result)), (open.onerror = () => failed(open.error))));
    for (const store of db.objectStoreNames) {
      const tx = db.transaction(store, "readonly");
      const all = (request) => new Promise((done, failed) => ((request.onsuccess = () => done(request.result)), (request.onerror = () => failed(request.error))));
      const [ks, vs] = await Promise.all([all(tx.objectStore(store).getAllKeys()), all(tx.objectStore(store).getAll())]);
      entries += vs.length;
      see([ks, vs]);
    }
    db.close();
  }
  const local = Object.fromEntries(Object.entries(localStorage));
  const session = Object.fromEntries(Object.entries(sessionStorage));
  see([local, session, document.cookie]);
  return { databases, entries, keys, local, session, cookies: document.cookie, text: texts.join("\\n") };
})()`;
type Stored = { databases: string[]; entries: number; keys: string[]; local: Record<string, string>; session: Record<string, string>; cookies: string; text: string };

/**
 * Puts in this device's copy of the vault the line that says whose copy it is, as a device that has used its vault
 * keeps (src/web/idbcache.ts): a new vault has nothing else to keep yet, and without it there is nothing to empty.
 */
const keepCopy = (vault: string): string => `new Promise((done, failed) => {
  const open = indexedDB.open("moneylens");
  open.onerror = () => failed(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction("meta", "readwrite");
    tx.objectStore("meta").put({ vault: ${JSON.stringify(vault)}, cursor: 0 }, "vault");
    tx.oncomplete = () => (open.result.close(), done(true));
    tx.onerror = () => failed(tx.error);
  };
})`;
/** And one sealed blob beside it, as the copy of a vault with records has (invented bytes, that nothing could open). */
const keepChunk = `new Promise((done, failed) => {
  const open = indexedDB.open("moneylens");
  open.onerror = () => failed(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction("chunks", "readwrite");
    tx.objectStore("chunks").put({ id: "cinventedinvent", version: 1, base: new Uint8Array(64).map((_, i) => i) });
    tx.oncomplete = () => (open.result.close(), done(true));
    tx.onerror = () => failed(tx.error);
  };
})`;

try {
  // (exchange rates are the Bank of Canada's, asked for by the server: none here, so that nothing hangs on the network; the
  // walk with cash in two currencies brings its own)
  const openContext = browser.newContext.bind(browser);
  /** Somebody new to it is shown round by the app itself, once there is something to see (Tour.tsx): gone through in the walk's own vault, and skipped by every newcomer after that. */
  let newcomers = false;
  browser.newContext = async (options) => {
    const made = await openContext(options);
    if (newcomers) made.on("page", (on) => void on.addLocatorHandler(on.locator(".tour[data-here]"), () => on.locator(".tour .btn-quiet").click()));
    await made.route("**/rates/*", (route) => route.fulfill({ json: {} }));
    // (the browser's own frames, under the test's clock too: that would ask for one every 16 ms whether or not the last
    // has been shown, and the flowers, drawn here without a graphics card, would leave nothing else its turn)
    await made.addInitScript(`(() => {
      const next = requestAnimationFrame.bind(window), cancel = cancelAnimationFrame.bind(window);
      const own = { requestAnimationFrame: (run) => next(() => run(performance.now())), cancelAnimationFrame: cancel };
      for (const name of Object.keys(own)) Object.defineProperty(window, name, { configurable: true, get: () => own[name], set() {} });
    })()`);
    return made;
  };
  const context = await browser.newContext({ locale: "zh-CN", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  // Each step the page takes in the browser's history, and each "back" it hears, kept in the page (the last 200), so
  // that a step that goes where it should not can be said when it does (the erase screen's export, below).
  await context.addInitScript(`(() => {
    const steps = (window.__steps = []);
    const note = (what, about) => {
      steps.push(String(Date.now() % 1e6) + " " + what + " " + JSON.stringify(about ?? null) + " on " + JSON.stringify(history.state));
      if (steps.length > 200) steps.splice(0, steps.length - 200);
    };
    for (const name of ["pushState", "replaceState", "back", "go", "forward"]) {
      const was = history[name].bind(history);
      history[name] = (...args) => (note(name, args[0] ?? null), was(...args));
    }
    addEventListener("popstate", (event) => note("popstate", event.state));
  })()`);
  const errors: string[] = [];
  const asked: string[] = [];
  const watch = (page: Page): void => {
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("request", (request) => asked.push(`${request.method()} ${request.url()}`));
  };
  /** How many times the page asked the server for `action` so far. */
  const times = (action: string): number => asked.filter((line) => line === `POST ${ORIGIN}/api/${action}`).length;
  /** Waits until the pages have told the server of `n` more exports than `before` (C30), and that they have told it of no more. */
  const toldOfExports = async (before: number, n: number, where: string): Promise<void> => {
    for (let tries = 0; times("vault/exported") < before + n; tries++) {
      assert.ok(tries < 100, `the server was not told of the export (${where})`);
      await new Promise((done) => setTimeout(done, 50));
    }
    assert.equal(times("vault/exported"), before + n, `the server was told more than once (${where})`);
  };
  /** What the server says of this browser's session, asked from the page as the page asks. */
  const standing = (page: Page): Promise<{ status: number; vault?: string | null; unlocked?: boolean }> =>
    page.evaluate(`fetch("/api/vault", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then(async (r) => ({ status: r.status, ...(await r.json()) }))`) as Promise<{ status: number; vault?: string | null; unlocked?: boolean }>;
  /**
   * Waits until the page says so, asking from here again and again. (The browser's own waiting asks from inside the
   * page by making a script out of text, which this page's policy forbids; and it takes a promise for a yes.)
   */
  const until = async (page: Page, expression: string, what: string): Promise<void> => {
    for (let tries = 0; tries < 200; tries++) {
      try {
        if (await page.evaluate(expression)) return;
      } catch (error) {
        // An expired session deliberately navigates through the handoff while this check is waiting.
        if (!(error instanceof Error) || !/Execution context was destroyed|Cannot find context with specified id/.test(error.message)) throw error;
      }
      await new Promise((done) => setTimeout(done, 50));
    }
    assert.fail(`never: ${what}`);
  };
  /** Laid over the whole page for a finger to lie on, and taken away under it. */
  const LAID = `(() => {
    const laid = Object.assign(document.createElement("i"), { id: "laid" });
    Object.assign(laid.style, { position: "fixed", inset: "0", zIndex: "9" });
    document.querySelector("main").append(laid);
  })()`;
  /** What a page asks the server to find out that this session no longer holds the vault open. */
  let shots = 0;
  /** A screen as it stands: the checks the main site runs on its own screens (WCAG 2.1 A and AA), and a picture if pictures were asked for. */
  const screen = async (page: Page, name: string, phoneHeight = false): Promise<void> => {
    assert.equal(await page.locator('input[type="password"]').count(), 0, `${name}: a secret field remains`);
    // (once what was moving has come to rest: a colour read halfway through a fade is no colour the screen shows)
    await page.evaluate("Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)))");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    assert.deepEqual(
      violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
      [],
      `${name}: accessibility`,
    );
    // nothing is wider than the phone it is on
    assert.ok(await page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `${name}: the page scrolls sideways`);
    if (SHOTS) {
      const file = `${String(++shots).padStart(2, "0")}-${name}.png`;
      const size = page.viewportSize()!;
      const top = await page.evaluate(() => window.scrollY);
      for (const width of [size.width, 360]) {
        if (width !== size.width) await page.setViewportSize({ width, height: size.height });
        assert.ok(await page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `${name}: the page scrolls sideways at ${width}px`);
        // Chromium's fullPage capture can reset the table to January and put the tabs across the picture.
        // Measure at phone height first, then extend only for the picture and restore the scroll position.
        // A bottom sheet belongs to the phone's viewport, even over a long ledger.
        if (!phoneHeight) await page.setViewportSize({ width, height: await page.evaluate(() => document.documentElement.scrollHeight) });
        await page.screenshot({ path: `${SHOTS}/${width === 360 ? "360/" : ""}${file}` });
      }
      await page.setViewportSize(size);
      await page.evaluate((y) => window.scrollTo(0, y), top);
    }
  };
  // A lazy screen has its heading even before the controls arrive. Wait for the screen itself.
  const title = (page: Page, name: string) => page.locator("main").filter({ hasNot: page.locator(".screen-loading, .screen-failed") })
    .getByRole("heading", { level: 1, name, exact: true });
  // the home's heading (C74): the month and a hello by the hour, so it is found by what it is, not its words
  const homeTitle = (page: Page) => page.locator("main").filter({ hasNot: page.locator(".screen-loading, .screen-failed") })
    .locator("h1[data-home]");
  /** The year's whole table, unfolded: on a phone it starts folded under the year's own lines (Report.tsx). */
  const wholeTable = async (page: Page): Promise<void> => {
    const fold = page.locator(".report-fold").first();
    await fold.waitFor();
    if (await fold.getAttribute("aria-expanded") === "false") await fold.click();
  };
  /**
   * A place of an open vault's navigation (Nav.tsx): in the bar along a phone's bottom, or behind its "more"; on a
   * screen with no navigation (the door), that screen's own button of the name.
   */
  // (the home has a way to the overview of its own, which keeps the month shown there: whether that was drawn yet had decided
  // which of the two a press took. Here it is always the rail's, or the one in 更多)
  const place = async (page: Page, name: string): Promise<void> => {
    const button = (/^(看板|Overview)$/.test(name) ? page.locator('.nav, [data-at="more"] main') : page).getByRole("button", { name, exact: true });
    if (!(await button.isVisible())) await page.getByRole("button", { name: /^(更多|More)$/ }).click();
    await button.click();
  };
  // C72: keep drafts, drill-downs and confirmations in place during the bilingual checks.
  // The wide layout has both language choices in the rail, without leaving the current screen.
  const railLanguage = async (on: Page, name: "中文" | "English") => {
    const size = on.viewportSize()!;
    await on.setViewportSize({ ...size, width: 1024 });
    try {
      await on.locator(".nav .language").getByRole("button", { name, exact: true }).click();
      await on.locator(name === "中文" ? 'html[lang="zh-CN"]' : 'html[lang="en"]').waitFor();
    } finally {
      await on.setViewportSize(size);
    }
  };
  /** Back from a screen: its own "返回", or, on a place the navigation reaches (which has none: Nav.tsx), the home in the bar. */
  const back = async (page: Page): Promise<void> => {
    const own = page.getByRole("button", { name: "返回", exact: true });
    if (await own.isVisible()) return own.click();
    await page.getByRole("button", { name: "首页", exact: true }).click();
  };
  /** An account's card on the home (Accounts.tsx). */
  const account = (page: Page, name: RegExp): Promise<void> => page.locator(".wallet-cards").getByRole("button", { name }).click();
  /** A category pressed among the tiles (CategoryPick.tsx), all of them opened where it is not one of the first. */
  const category = async (on: Page, name: string): Promise<void> => {
    const tile = on.locator(".tile-choices").getByRole("button", { name, exact: true });
    if (!(await tile.isVisible())) await on.locator('.tile[aria-expanded="false"]').click();
    await tile.click();
  };
  /**
   * A line written down by hand (Enter.tsx), from whatever screen has the way to it: out of the first account when none is
   * chosen already, unless it is paid in cash (`cash`: in which currency). `under`: a category's id.
   */
  const enterLine = async (on: Page, line: { amount: string; what?: string; day?: string; way?: "out" | "in"; under?: string; cash?: string }): Promise<void> => {
    await on.getByRole("button", { name: /^(?:记一笔|Add a line)$/ }).first().click();
    const sheet = on.locator(".enter-sheet[open]");
    await sheet.waitFor();
    if (line.cash) {
      await sheet.locator("#entry-cash").click();
      await sheet.locator("#entry-currency").selectOption(line.cash);
    } else if (await sheet.locator("#entry-cash").getAttribute("aria-pressed") === "true") await sheet.locator(".enter-by .chip:has(.enter-dot)").first().click();
    await sheet.locator(`#entry-${line.way ?? "out"}`).click();
    await sheet.locator("#entry-amount").fill(line.amount);
    if (line.what) await sheet.locator("#entry-description").fill(line.what);
    if (line.day) await sheet.locator("#entry-day").fill(line.day);
    if (line.under) {
      const tile = sheet.locator(`.tile:has(.category-${line.under})`);
      if (!(await tile.count())) await sheet.locator('.tile[aria-expanded="false"]').click();
      await tile.first().click();
    }
    await sheet.getByRole("button", { name: /^(?:存这一笔|Save this line)$/ }).click();
    await sheet.waitFor({ state: "detached" });
  };
  /** A month on the home, under its flower (Bloom.tsx): pressed, the whole home tells that month. */
  const homeMonth = async (page: Page, name: string): Promise<void> => {
    const bar = page.locator(".months-row").getByRole("button", { name: new RegExp(`^${name}`) });
    await bar.click();
    assert.equal(await bar.getAttribute("aria-pressed"), "true", name);
  };

  const page = await context.newPage();
  watch(page);

  // ---- nobody is signed in: the page says what this is, and offers the way in
  await page.goto(`${ORIGIN}/`);
  await title(page, "花掉的钱，开成一朵花").waitFor();
  assert.equal(await page.evaluate("document.documentElement.lang"), "zh-CN");
  assert.equal(await page.getByRole("link", { name: "回大厅", exact: true }).getAttribute("href"), "https://changle.ca/tools");
  await page.getByText("存下来的账是加密的。钥匙由服务器另外保管，只在你登录以后用来打开你的账。我们不看你的账。").waitFor();
  // (by invitation still: whoever has none can look at the demo from here; and the way in is in sight before any scrolling)
  assert.equal(await page.getByRole("link", { name: "先看看演示", exact: true }).getAttribute("href"), "/demo#tour");
  const wayIn = (await page.getByRole("link", { name: "用 changle.ca 账号登录" }).boundingBox())!;
  assert.ok(wayIn.y + wayIn.height <= page.viewportSize()!.height, "the way in is in sight before scrolling");
  await screen(page, "signed-out");
  // in English too, and the page remembers which
  await page.getByRole("button", { name: "English" }).click();
  await title(page, "Your spending, in bloom").waitFor();
  await page.getByText("What is stored is encrypted. The key is kept by the server, apart from the records, and is used only to open them once you have signed in. We don't look at your records.").waitFor();
  assert.equal(await page.evaluate("document.documentElement.lang"), "en");
  await screen(page, "signed-out-en");
  await page.reload();
  await title(page, "Your spending, in bloom").waitFor();
  await page.getByRole("button", { name: "中文" }).click();
  await title(page, "花掉的钱，开成一朵花").waitFor();
  // (the merchants the app knows are not asked for before there is a vault to open: src/app/shops.ts)
  const shopsAsked = (on: Page): Promise<string[]> => on.evaluate(() => performance.getEntriesByType("resource").map((e) => new URL(e.name).pathname).filter((path) => path.startsWith("/assets/shops")));
  assert.deepEqual(await shopsAsked(page), []);

  // ---- the server cannot be reached: said so, with a way to try again
  await page.route("**/api/vault", (route) => route.abort());
  await page.reload();
  await title(page, "没连上").waitFor();
  await screen(page, "offline");
  await page.unroute("**/api/vault");
  await page.getByRole("button", { name: "再试一次" }).click();
  await title(page, "花掉的钱，开成一朵花").waitFor();

  // ---- told to slow down (too many requests from this address in a minute): said so, and not as the server's fault
  const slowDown = { status: 429, contentType: "application/json", body: JSON.stringify({ ok: false, why: "slow-down" }) };
  await page.route("**/api/vault", (route) => route.fulfill(slowDown));
  await page.reload();
  await title(page, "请求太多了").waitFor();
  await page.getByText("这一会儿请求太多了，过一分钟再试。").waitFor();
  assert.equal(await page.getByText("服务器没答上来").count(), 0);
  await screen(page, "busy");
  await page.unroute("**/api/vault");
  await page.getByRole("button", { name: "再试一次" }).click();
  await title(page, "花掉的钱，开成一朵花").waitFor();

  // ---- a sign-in starts at a press on this page. The address of /enter typed in, or followed from anywhere else, shows the page and begins nothing.
  assert.equal((await peek(`${server.base}/test/who`, JSON.stringify({ id: ACCOUNT, master: true }))).status, 200);
  await page.goto(`${ORIGIN}/enter`);
  await title(page, "花掉的钱，开成一朵花").waitFor();
  assert.equal(page.url(), `${ORIGIN}/`);
  assert.equal(asked.filter((line) => line.startsWith(`GET ${MAIN}`)).length, 0, "a sign-in was begun with nothing pressed");
  assert.equal((await standing(page)).status, 401);

  assert.equal(times("usage"), 0, "signed-out visits send no usage counts");

  // ---- signing in: to the main site with a nonce, back with a code, and the code is traded and gone from the address
  await page.getByRole("link", { name: "用 changle.ca 账号登录" }).click();
  // ---- before first use (CON-1 to CON-6; assessment 1.22): what matters said first, a box for each thing agreed to,
  // none ticked, each document a tap away; someone it is not for is told so; nothing is made before all are ticked
  await title(page, "开始之前").waitFor();
  // C58: an existing acceptance of the earlier material texts does not satisfy their new versions.
  const olderTexts={items:[{item:"terms",version:2,hash:HASHES["terms/2/en"]!.at(-1)},{item:"privacy",version:3,hash:HASHES["privacy/3/en"]!.at(-1)}],lang:"en",app:"invented-older"};
  await page.evaluate((body)=>fetch("/api/consent",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}).then(r=>r.json()),olderTexts);
  await page.reload();await title(page,"开始之前").waitFor();
  const boxes = page.locator(".consent-item:not(.consent-all) input[type=checkbox]");
  const allBox = page.getByRole("checkbox", { name: "全部同意", exact: true });
  assert.equal(await boxes.count(), 5);
  for (const box of [...await boxes.all(), allBox]) assert.equal(await box.isChecked(), false, "no box is ticked for the person");
  assert.ok(await page.getByRole("button", { name: "同意，继续", exact: true }).isDisabled());
  // C54: the way on is in sight before any scrolling, and "agree to all" ticks the five and unticks them; each stays its own
  // (the page settles first: on a slow CI runner the sticky bar was measured mid-layout once, 12-13)
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.textContent?.trim() === "同意，继续" && b.getBoundingClientRect().bottom <= innerHeight), undefined, { timeout: 5_000 }).catch(() => undefined);
  const goBox = (await page.getByRole("button", { name: "同意，继续", exact: true }).boundingBox())!;
  assert.ok(goBox.y + goBox.height <= page.viewportSize()!.height, "the button is in sight before scrolling");
  await allBox.check();
  for (const box of await boxes.all()) assert.equal(await box.isChecked(), true, "agree to all ticks each");
  await boxes.nth(2).uncheck();
  assert.equal(await allBox.isChecked(), false, "one unticked: not all");
  assert.ok(await page.getByRole("button", { name: "同意，继续", exact: true }).isDisabled());
  await allBox.check();
  await allBox.uncheck();
  for (const box of await boxes.all()) assert.equal(await box.isChecked(), false, "agree to all unticks each");
  await page.locator(".bar").getByRole("button", { name: "English", exact: true }).waitFor();
  await screen(page, "consent");
  // (a box ticked, then a document read: back, the box is still ticked)
  await boxes.first().check();
  await page.getByRole("button", { name: "看全文：心里有数使用条款", exact: true }).click();
  await title(page, "条款和说明").waitFor();
  await page.getByText("本中文译文仅供参考，以英文版为准。", { exact: false }).first().waitFor();
  await screen(page, "legal-terms");
  await back(page);
  await title(page, "开始之前").waitFor();
  assert.equal(await boxes.first().isChecked(), true, "reading a document leaves the boxes as they were");
  await page.getByRole("button", { name: "我不住在 BC，或者还不到 19 岁", exact: true }).click();
  await title(page, "暂时还不能用").waitFor();
  await page.getByRole("button", { name: "回到上一步", exact: true }).click();
  await title(page, "开始之前").waitFor();
  for (const box of (await boxes.all()).slice(0, 4)) await box.check();
  assert.ok(await page.getByRole("button", { name: "同意，继续", exact: true }).isDisabled(), "not before every box is ticked");
  await boxes.last().check();
  let starts = 0;
  const sentKeys: string[] = [];
  await page.route("**/api/vault/start", async (route) => {
    const body = route.request().postDataJSON() as { ways: { kind: string; key: string }[] };
    assert.equal(body.ways.length, 1);
    assert.equal(body.ways[0]!.kind, "account");
    sentKeys.push(body.ways[0]!.key);
    if (++starts === 1) return route.fulfill(slowDown);
    if (starts === 2) { await route.fetch({ url: route.request().url().replace(ORIGIN, server.base) }); return route.abort(); }
    return route.continue();
  });
  await page.getByRole("button", { name: "同意，继续", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "这一会儿请求太多了，过一分钟再试。" }).waitFor();
  await screen(page, "create-busy");
  await page.getByRole("button", { name: "再试一次", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "网络" }).waitFor();
  await screen(page, "create-offline");
  await page.getByRole("button", { name: "再试一次", exact: true }).click();
  await homeTitle(page).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.unroute("**/api/vault/start");
  assert.equal(starts, 3);
  assert.equal(new Set(sentKeys).size, 1, "a retry replaced the draft key");
  assert.equal(page.url(), `${ORIGIN}/`);
  assert.equal(times("session"), 1);
  const noSecrets = async (on: Page): Promise<void> => {
    assert.equal(await on.locator('input[type="password"], #secret, .code-card, .passkeys-empty').count(), 0);
    for (const label of ["锁上", "换口令", "换一个恢复码", "通行密钥", "Lock", "Passkeys", "Change passphrase"]) assert.equal(await on.getByRole("button", { name: label, exact: true }).count(), 0);
  };
  const unreadable = async (when: string): Promise<Stored> => {
    const stored = await page.evaluate(STORED) as Stored;
    for (const key of sentKeys) {
      const raw = Buffer.from(key, "base64");
      for (const text of [key, raw.toString("hex"), raw.toString("latin1")]) assert.ok(!stored.text.includes(text), `${when}: a vault key is stored`);
    }
    assert.deepEqual([stored.keys, stored.session, stored.cookies], [[], {}, ""], when);
    assert.deepEqual(Object.keys(stored.local), ["moneylens.lang"], when);
    return stored;
  };
  await noSecrets(page);
  await unreadable("created");
  await screen(page, "created");
  // C54: the empty home shows the demo first, in this tab; before it, how to begin in three steps, the button clear of the tabs
  // (and somebody who goes to the demo from here is shown round in it: Tour.tsx)
  assert.equal(await page.getByRole("link", { name: "先看看演示", exact: true }).getAttribute("href"), "/demo#tour");
  assert.equal(await page.getByRole("region", { name: "三步看清自己的钱", exact: true }).locator("ol > li").count(), 3);
  const begin = (await page.getByRole("button", { name: "导入第一份账单", exact: true }).boundingBox())!;
  assert.ok(begin.y + begin.height <= (await page.locator(".nav").boundingBox())!.y, "the first step is in sight before scrolling");
  // Where theirs is, and how it is got at there (First.tsx): one way open at a time, and the way on says so
  const ways = page.getByRole("group", { name: "拿到账单", exact: true }).getByRole("button");
  assert.deepEqual(await ways.allInnerTexts(), ["网银", "银行 App", "支付宝、微信", "纸质账单"]);
  for (const [n, step] of [/格式选 CSV/, /一张一张截图，也能读/, /微信：我 → 服务/, /放平，光线均匀/].entries()) {
    const way = ways.nth(n);
    assert.ok((await way.boundingBox())!.height >= 48);
    await way.click();
    assert.deepEqual(await ways.evaluateAll((all) => all.map((one) => one.getAttribute("aria-expanded"))), [0, 1, 2, 3].map((at) => String(at === n)));
    await page.locator(".first-steps > li").filter({ hasText: step }).waitFor();
  }
  await page.getByRole("button", { name: "拿到了，放进来", exact: true }).waitFor();
  await screen(page, "first-way");
  await ways.nth(3).click();
  await page.getByRole("button", { name: "导入第一份账单", exact: true }).waitFor();
  // (there is nothing to be shown round in yet: asked for, that is where somebody ends up)
  await place(page, "怎么用");
  await homeTitle(page).waitFor();
  await page.locator(".tour").waitFor({ state: "detached" });
  // Every other page of somebody who has only just begun says what will be on it, under a flower that has not opened, and leads
  // to the import (Empty.tsx). And a budget can be set before there is any account: until 2 January 2027 a press on a category
  // broke the page.
  await page.getByRole("button", { name: "流水", exact: true }).click();
  const bud = page.locator(".empty");
  await bud.getByRole("heading", { name: "还没有交易", exact: true }).waitFor();
  await screen(page, "empty-ledger");
  await page.getByRole("button", { name: "预算", exact: true }).click();
  await bud.getByRole("heading", { name: "还不知道你平常花多少", exact: true }).waitFor();
  await page.getByRole("button", { name: /^现在就定，挑一类/ }).click();
  await page.locator(".budget-row").filter({ hasText: "外食" }).click();
  await page.locator(".budget-editor input").fill("200");
  await screen(page, "empty-budgets");
  await page.getByRole("button", { name: "取消", exact: true }).click();
  for (const [name, said] of [["看板", "还没有交易"], ["年度报告", "还没有交易"], ["旅行", "还没看到出门的日子"]] as const) {
    await place(page, name);
    await bud.getByRole("heading", { name: said, exact: true }).waitFor();
    await bud.getByRole("button", { name: "导入账单", exact: true }).waitFor();
  }
  await page.getByRole("button", { name: "首页", exact: true }).click();
  await homeTitle(page).waitFor();
  const firstVault = (await standing(page)).vault!;
  const opens = times("vault/open");
  await page.reload();
  await homeTitle(page).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.equal(times("vault/open"), opens + 1);
  assert.equal((await standing(page)).vault, firstVault);
  await noSecrets(page);
  await unreadable("reloaded");
  await screen(page, "reopened");

  // ---- the merchants the app knows come beside the opening: without them no vault is shown, its lines would be filed
  // wrong. Trying again asks for them once more, without the page being loaded again.
  assert.equal((await shopsAsked(page)).length, 1);
  await page.route("**/assets/shops-*.txt", (route) => route.abort());
  await page.reload();
  await title(page, "没连上").waitFor();
  assert.equal(await homeTitle(page).count(), 0);
  const loaded = await page.evaluate("performance.timeOrigin");
  await page.unroute("**/assets/shops-*.txt");
  await page.getByRole("button", { name: "再试一次" }).click();
  await homeTitle(page).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.equal(await page.evaluate("performance.timeOrigin"), loaded);

  // No 15-minute lock. Advancing the browser's timer does not advance the server's session clock.
  await page.clock.install();
  await page.clock.fastForward("15:01");
  await homeTitle(page).waitFor();
  assert.equal((await standing(page)).unlocked, true);
  await noSecrets(page);
  await page.clock.resume();

  // C62: only the home counts visits, by local date. Use separate browser storage and the
  // invented account's existing session. A reload on day one is still just one day.
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const mobile = { locale: "zh-CN", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true, userAgent: iphone };
  const safari = await browser.newContext(mobile);
  try {
    await safari.addCookies(await context.cookies());
    const tab = await safari.newPage();
    for (const day of [1, 1, 3, 7, 8]) {
      await tab.clock.setFixedTime(new Date(Date.UTC(2026, 9, day, 12)));
      await tab.goto(`${ORIGIN}/`);
      await tab.getByText("已同步", { exact: true }).waitFor();
      const hint = tab.locator(".install-hint");
      if (day === 7) {
        await hint.getByText("把心里有数加到主屏幕：点分享按钮，再点「添加到主屏幕」").waitFor();
        await screen(tab, "install-safari");
        await hint.getByRole("button", { name: "关闭安装提示" }).click();
      }
      assert.equal(await hint.count(), 0);
    }
    assert.equal(await tab.evaluate(() => localStorage.getItem("moneylens.install")), "closed");
  } finally { await safari.close(); }

  // Android needs a real installation opportunity, and a click before calling prompt().
  const android = await browser.newContext({ ...mobile, userAgent: "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36" });
  try {
    await android.addCookies(await context.cookies());
    const tab = await android.newPage();
    await tab.addInitScript(() => localStorage.setItem("moneylens.install", "ready"));
    await tab.goto(ORIGIN);
    await tab.getByText("已同步", { exact: true }).waitFor();
    assert.equal(await tab.locator(".install-hint").count(), 0);
    assert.equal(await tab.evaluate(`(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      Object.assign(event, { prompt: async () => { document.title = "prompted"; } });
      return window.dispatchEvent(event);
    })()`), false);
    await tab.getByRole("button", { name: "安装", exact: true }).click();
    assert.equal(await tab.title(), "prompted");
    assert.equal(await tab.locator(".install-hint").count(), 0);
  } finally { await android.close(); }

  // Another signed-in device opens automatically; devices and audit lines remain available, including after reload.
  const phones = await browser.newContext(mobile);
  const phone = await phones.newPage();
  const standalone = async (on: Page) => {
    await on.addInitScript(() => {
      // (an iPhone's own word for it: from here on the page scrolls in a box of its own, site/src/lib/ownScroll.ts)
      Object.defineProperty(navigator, "standalone", { value: true });
      const media = matchMedia.bind(window);
      window.matchMedia = (query) => {
        const result = media(query);
        if (query === "(display-mode: standalone)") Object.defineProperty(result, "matches", { value: true });
        return result;
      };
      if (location.hostname === "money.changle.test") localStorage.setItem("moneylens.install", "ready");
    });
    const cdp = await on.context().newCDPSession(on);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 47, bottom: 34 } });
  };
  await standalone(phone);
  watch(phone);
  await phone.goto(`${ORIGIN}/`);
  await phone.getByText("在 Safari 里登录过，这里也要再登录一次。").waitFor();
  assert.equal(await phone.locator(".bar a[href='https://changle.ca/tools']").count(), 0);
  await phone.getByRole("link", { name: "用 changle.ca 账号登录" }).click();
  await homeTitle(phone).waitFor().catch(async (error: unknown) => { console.error("second device:", await phone.locator("main").innerText()); throw error; });
  await phone.getByText("已同步", { exact: true }).waitFor();
  await noSecrets(phone);
  assert.equal(await phone.locator(".install-hint").count(), 0);
  const foreground = () => phone.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const withinInsets = async (on: Page, step = "home") => {
    const bar = (await on.locator(".bar").boundingBox())!;
    assert.ok(bar.y >= 47 && bar.y + bar.height <= 47 + 44, "the bar fits below the inset in one 44px row");
    assert.equal(await on.locator(".bar a[href='https://changle.ca/tools'], .bar-lang").count(), 0);
    assert.ok(await on.locator(".bar-mark").isVisible());
    // Erasing deliberately has no tabs. Its own Back button is the way out.
    const home = on.locator(".nav-home");
    if (step === "erase") assert.equal(await home.count(), 0);
    else {
      const tab = (await home.boundingBox())!;
      assert.ok(tab.y + tab.height <= 844 - 34, step);
    }
    assert.ok(await on.evaluate(() => document.documentElement.scrollWidth <= innerWidth), step);
  };
  await screen(phone, "standalone-home");
  await withinInsets(phone);
  // Its tabs stay at the foot whatever the keyboard did: the page scrolls in a box, the window never.
  await phone.waitForFunction(() => document.documentElement.classList.contains("is-boxed"));
  await phone.evaluate(() => window.scrollTo(0, 200));
  assert.deepEqual(await phone.evaluate(() => [document.body.scrollTop, scrollY, document.documentElement.getBoundingClientRect().top]), [200, 200, 0]);
  await withinInsets(phone);
  await phone.evaluate(() => window.scrollTo(0, 0));
  let checks = 0;
  const current = readFileSync("dist/app/version.txt", "utf8");
  await phone.route("**/version", (route) => route.fulfill({ contentType: "text/plain", body: ++checks === 1 ? current : "nextBuild" }));
  const now = Date.now();
  await phone.clock.setFixedTime(now);
  const checked = phone.waitForResponse(`${ORIGIN}/version`);
  await foreground();
  await checked;
  await phone.clock.setFixedTime(now + 599_999);
  await foreground();
  await phone.locator(".nav-more").click();
  const goBack = phone.locator(".hero-head .back-btn");
  await goBack.waitFor();
  await screen(phone, "standalone-more");
  await withinInsets(phone);
  assert.ok((await goBack.boundingBox())!.height >= 48);
  // The phone's two-way switch lives in More. Both the selection and the page follow it.
  for (const [name, row, heading, lang] of [
    ["English", "语言", "More", "en"],
    ["中文", "Language", "更多", "zh-CN"],
  ] as const) {
    const group = phone.locator(".sheet").getByRole("group", { name: row, exact: true });
    const choice = group.getByRole("button", { name, exact: true, pressed: false });
    const target = (await choice.boundingBox())!;
    assert.ok(target.width >= 48 && target.height >= 48);
    await choice.click();
    await title(phone, heading).waitFor();
    assert.equal(await phone.locator("html").getAttribute("lang"), lang);
    assert.equal(await phone.locator('.sheet .language button[aria-pressed="true"]').innerText(), name);
  }
  await phone.clock.setFixedTime(now + 600_000);
  await foreground();
  assert.equal(checks, 1, "no version request within ten minutes or on a sheet");
  assert.equal(await phone.locator(".update-ready").count(), 0);

  // Hold the next home sync open until the user taps. Only its completion may allow a reload.
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await phone.route("**/api/sync/pull", async (route) => { await held; await route.continue(); }, { times: 1 });
  const pulling = phone.waitForRequest(`${ORIGIN}/api/sync/pull`);
  await goBack.click();
  await pulling;
  await phone.locator(".start").waitFor();
  await foreground();
  await phone.getByRole("button", { name: "有新版本 · 点一下更新" }).click();
  await phone.getByText("同步完成后更新").waitFor();
  assert.equal(checks, 2);
  const reloaded = phone.waitForEvent("framenavigated", (frame) => frame === phone.mainFrame());
  release();
  await reloaded;
  await phone.getByText("已同步", { exact: true }).waitFor();
  assert.equal(await phone.locator(".update-ready, .install-hint").count(), 0);
  console.log("C62: Safari and Android install prompts, standalone sign-in, safe areas, back, version throttle and reload after sync passed");
  await place(page, "设备和记录");
  await title(page, "设备和记录").waitFor();
  await page.locator("li.device").nth(1).waitFor();
  await screen(page, "devices");
  await page.reload();
  await title(page, "设备和记录").waitFor();
  await page.locator("li.device").nth(1).waitFor();
  await page.locator("li.device").filter({ hasNotText: "这台设备" }).getByRole("button", { name: "让它退出", exact: true }).click();
  await page.getByText("那台设备已经退出。", { exact: true }).waitFor();
  assert.equal((await standing(phone)).status, 401);
  const entries = times("session");
  await phone.reload();
  await phone.getByText("在 Safari 里登录过，这里也要再登录一次。").waitFor();
  await foreground();
  await phone.getByRole("link", { name: "用 changle.ca 账号登录" }).waitFor();
  assert.equal(times("session"), entries, "a missing standalone session never redirects on its own");
  await phones.close();
  await back(page);
  await homeTitle(page).waitFor();
  assert.equal(await page.evaluate("history.state"), null);

  // An ended session follows the existing handoff again without an additional vault secret.
  // (the refusal is for the reloaded page's first pull: armed only once the reload has replaced the old page, whose own
  // background pull could otherwise take it and be cut off by the reload, leaving nothing to send through the handoff;
  // that race is what made this step fail now and then, in CI on #1529 and here on #1538 and C54)
  let armed = false, expired = false;
  await page.route("**/api/sync/pull", (route) => {
    if (armed && !expired) { expired = true; return route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ ok: false, why: "signed-out" }) }); }
    return route.continue();
  });
  const beforeReenter = times("session");
  await page.reload({ waitUntil: "commit" });
  armed = true;
  // (the home can show before the refused pull sends the page through the handoff again: wait for that sign-in itself;
  // and if it ever fails, the last requests the page made say how far it got)
  for (let tries = 0; times("session") < beforeReenter + 1; tries++) {
    assert.ok(tries < 300, `the session was not entered again through the handoff; last requests: ${asked.slice(-8).join(", ")}`);
    await page.waitForTimeout(100);
  }
  await until(page, `document.querySelector('h1[data-home]') !== null`, "the session reentered");
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.equal(times("session"), beforeReenter + 1);
  await page.unroute("**/api/sync/pull");

  // Closing notices survive account opening, and a closing service still refuses new vaults.
  const real = await page.evaluate(`fetch("/api/vault", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then(r => r.json())`) as Record<string, unknown>;
  assert.equal(Object.hasOwn(real, "erasing"), false, "vault no longer advertises waiting erasure");
  assert.equal(await page.locator(".erasing, .erase-days").count(), 0);
  assert.equal(await page.getByRole("button", { name: "不清空了", exact: true }).count(), 0);
  const closes = Date.UTC(2027, 2, 1, 8);
  await page.route("**/api/vault", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...real, closing: closes }) }));
  await page.reload();
  await homeTitle(page).waitFor();
  await page.locator(".closing").waitFor();
  await screen(page, "closing-open");
  await page.unroute("**/api/vault");
  await page.route("**/api/vault", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...real, vault: null, ways: [], closing: closes }) }));
  await page.reload();
  await title(page, "心里有数要关闭了").waitFor();
  await screen(page, "closing-no-new");
  await page.unroute("**/api/vault");
  await page.reload();
  await homeTitle(page).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();

  // Erase with the vault open: typed confirmation; both cache stores go before a fresh account vault opens.
  await page.evaluate(keepCopy(firstVault as string));
  await place(page, "清空保险库");
  await title(page, "清空保险库").waitFor();
  const eraseNow = page.getByRole("button", { name: "现在清空", exact: true });
  assert.ok(await eraseNow.isDisabled());
  await page.getByLabel("输入「清空」确认", { exact: true }).fill("清");
  assert.ok(await eraseNow.isDisabled());
  await page.getByLabel("输入「清空」确认", { exact: true }).fill(" 清空 ");
  await screen(page, "erase");
  await eraseNow.click();
  await homeTitle(page).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.notEqual((await standing(page)).vault, firstVault);
  await until(page, "history.state === null", "erasing left no history step");

  // (the cities' lists of shops: for a line that nothing files, or an import, and never for an empty book: src/app/local.ts)
  const listsAsked = (): number => asked.filter((line) => line.includes("/assets/places-")).length;
  assert.equal(listsAsked(), 0, "an empty book asked for the cities' lists of shops");
  // ---- importing a statement: which account first; then the file, read on this device; what it leaves open is asked;
  // the preview saves nothing; saved, it is sealed in the vault and sent (the statements are invented)
  // Check every app module, including Import and chunks shared with the demo. Only the reader worker
  // should contain parsers (UX-7). Looking at the files avoids warming them in this browser.
  const modules = readdirSync("dist/app/assets").filter((file) => file.endsWith(".js") && !/^(?:pdf|demo)-/.test(file));
  const source = (file: string) => readFileSync(`dist/app/assets/${file}`, "utf8");
  const readerFile = modules.find((file) => /^reader-[A-Z0-9]+\.js$/.test(file))!;
  const scripts = modules.filter((file) => file !== readerFile).map(source).join("\n");
  assert.ok(readerFile && scripts.includes(readerFile), "Import names the reader worker");
  assert.ok(!/cloudpebble/i.test(scripts) && !scripts.includes("snapshot(){return{seq:this.seq"), "the demo and MemoryRemote stay out of the app");
  const workerScript = source(readerFile);
  for (const word of ["BANKTRANLIST", "titulaire", "CCSTMTRS"]) assert.deepEqual([scripts.includes(word), workerScript.includes(word)], [false, true], word);
  // (the way to it from a page with nothing on it yet)
  await page.getByRole("button", { name: "流水", exact: true }).click();
  await page.locator(".empty").getByRole("button", { name: "导入账单", exact: true }).click();
  await title(page, "导入账单").waitFor();
  await back(page);
  await page.getByRole("button", { name: "首页", exact: true }).click();
  await homeTitle(page).waitFor();
  await page.getByRole("button", { name: "导入账单" }).click();
  await title(page, "导入账单").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "import");
  // its own "back", and the phone's, each close it and leave no step of the browser's history behind
  await back(page);
  await homeTitle(page).waitFor();
  assert.equal(await page.evaluate("history.state"), null);
  await page.getByRole("button", { name: "导入账单" }).click();
  await title(page, "导入账单").waitFor();
  await page.goBack();
  await homeTitle(page).waitFor();
  assert.equal(await page.evaluate("history.state"), null);
  await page.getByRole("button", { name: "导入账单" }).click();
  await title(page, "导入账单").waitFor();
  // No account questions before the file, even when the vault is empty.
  assert.equal(await page.getByRole("radio").count(), 0);
  assert.equal(await page.getByLabel("叫它什么").count(), 0);
  await page.locator("#statement-file").waitFor({ state: "attached" });
  await screen(page, "import-file");
  // C54: how to get a statement from the bank, step by step, naming no bank
  // (and the two payment apps', which say how to get theirs)
  for (const said of ["怎么从网银下载账单", "怎么导出支付宝、微信账单"]) {
    await page.getByText(said, { exact: true }).click();
    assert.equal(await page.locator(".drop-way[open] li:visible").count(), 4, said);
    await page.getByText(said, { exact: true }).click();
  }
  // (dropped on the picker, as from a computer's own file window: the same way in as choosing it)
  const drop = async (name: string, type: string, bytes: number[]): Promise<void> => {
    const data = await page.evaluateHandle(([name, type, bytes]) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(bytes)], name, { type }));
      return data;
    }, [name, type, bytes] as const);
    await page.locator(".drop").dispatchEvent("drop", { dataTransfer: data });
  };
  // a picture goes the pictures' way, wherever it is let go of; one that cannot be opened is told so, and nothing is fetched to read it
  await drop("photo.png", "image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x78, 0x78, 0x78, 0x78, 0x78, 0x78, 0x78, 0x78]);
  await page.getByText("有一张图打不开。选原图（PNG 或 JPG）再试。", { exact: true }).waitFor();
  assert.deepEqual(page.workers().map((worker) => worker.url()), []);
  // what is no statement is refused, and another file can be chosen; it was read in the readers' worker, of the page's own
  const readerStarts = page.waitForEvent("worker");
  await drop("page.html", "text/html", [...Buffer.from("<!doctype html><title>Invented</title><p>Not a statement.</p>")]);
  const readers = await readerStarts;
  assert.match(new URL(readers.url()).pathname, /^\/assets\/reader-[A-Za-z0-9]+\.js$/);
  const readerEnds = new Promise<"ended">((resolve) => readers.once("close", () => resolve("ended")));
  await page.getByText("这不像导出的账单，里面没有能读的交易。", { exact: true }).waitFor();
  await page.getByRole("button", { name: "换一个文件" }).waitFor();
  // and a file past the readers' limit, before a byte of it is read
  await page.setInputFiles("#statement-file", { name: "video.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await page.getByText("文件太大了，最多 10 MB。").waitFor();
  // the two things the file leaves open are asked, one at a time, with its lines as they were read
  const pushedBefore = times("sync/push");
  await page.setInputFiles("#statement-file", file("statement.csv", OPEN_CSV));
  await page.getByRole("heading", { name: "日期对吗？" }).waitFor();
  await page.getByText("NORTH SHORE PRODUCE").waitFor();
  await screen(page, "import-ask-date");
  await page.getByRole("button", { name: "对", exact: true }).click();
  await page.getByRole("heading", { name: "钱的方向对吗？" }).waitFor();
  await page.getByRole("button", { name: "反了" }).click();
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("新的 3 笔，没有重复。").waitFor();
  await page.getByText("文件里没有能对的余额，没法核对这些交易。").waitFor();
  // (money out, as the person said, and the date as it was read)
  const shownLines = said(await page.locator("ul.lines").innerText());
  assert.match(shownLines, /Maple Bakery\n-\$4\.50/); // (what it is, then its amount: as the transactions read)
  assert.match(shownLines, /10 月 1 日/);
  await page.getByText("存进：新账户「支票账户 1」", { exact: true }).waitFor();
  await railLanguage(page, "English");
  await page.getByText("Into: new account “支票账户 1”", { exact: true }).waitFor();
  await railLanguage(page, "中文");
  // One quiet change, after the preview: name the new account without saving anything yet.
  await page.getByRole("button", { name: "换一个账户", exact: true }).click();
  assert.ok(await page.getByRole("radio", { name: "一个新账户" }).isChecked());
  await page.getByLabel("叫它什么").fill("Maple 支票");
  await screen(page, "import-account-change");
  await page.getByRole("button", { name: "用这个账户", exact: true }).click();
  await page.getByText("存进：新账户「Maple 支票」", { exact: true }).waitFor();
  await screen(page, "import-preview");
  // nothing was saved by the preview
  assert.equal(times("sync/push"), pushedBefore);
  assert.equal(listsAsked(), 1, "the import, opened three times, asks for the cities' lists of shops once");
  await page.getByRole("button", { name: "存进保险库（3 笔）" }).click();
  await title(page, "存好了").waitFor();
  await page.getByText("新加了 3 笔。", { exact: true }).waitFor();
  await page.getByText("已经送到服务器，你别的设备上也会有。").waitFor();
  await screen(page, "import-saved");
  // C54: lines left to sort, so sorting them is the way on (and "done" the quiet one); the sort takes the import's place
  assert.ok(await page.getByRole("button", { name: "好了", exact: true }).evaluate((el) => el.classList.contains("btn-quiet")));
  await page.getByRole("button", { name: /^现在分一分（\d+ 笔）$/ }).click();
  await title(page, "分一分").waitFor();
  await back(page);
  await homeTitle(page).waitFor();
  await page.locator(".wallet-card").filter({ hasText: "Maple 支票" }).filter({ hasText: "3 笔交易" }).waitFor({ state: "attached" });
  // ---- the first time there is something to see, somebody is shown round (Tour.tsx): by itself, over what is their own, and once
  const tour = page.locator(".tour[data-here]");
  /** What is lit and what is said of it: both on the glass and clear of each other, the thing under its light, once they have come to rest. */
  const LIT = `(() => {
    const box = (r) => [r.left, r.top, r.right, r.bottom], words = box(document.querySelector(".tour-card").getBoundingClientRect()), light = box(document.querySelector(".tour-shade rect").getBoundingClientRect());
    const inside = ([a, b, c, d]) => a >= 0 && b >= 0 && c <= innerWidth && d <= innerHeight;
    return { at: words.concat(light).map(Math.round).join(), ok: inside(words) && inside(light) && light[2] - light[0] > 40 && light[3] - light[1] > 40 && (words[1] >= light[3] || words[3] <= light[1]) };
  })()`;
  const goRound = async (said: readonly string[], look?: string): Promise<void> => {
    for (const [n, name] of said.entries()) {
      await tour.getByRole("heading", { name, exact: true }).waitFor();
      let was = "", now = { at: "-", ok: false };
      for (let tries = 0; now.at !== was && tries < 100; tries++) {
        was = now.at;
        await new Promise((done) => setTimeout(done, 120));
        now = (await page.evaluate(LIT)) as typeof now;
      }
      assert.ok(now.ok, `${name}: the light and the words (${now.at})`);
      assert.equal(await tour.locator(".sr-only").innerText(), `第 ${n + 1} 步，一共 ${said.length} 步`);
      if (look && (n === 0 || n === said.length - 1)) await screen(page, `${look}-${n + 1}`, true);
      await tour.getByRole("button", { name: n === said.length - 1 ? "开始用" : "下一步", exact: true }).click();
    }
    await page.locator(".tour").waitFor({ state: "detached" });
  };
  const ROUND = ["一个月花了多少", "花掉的钱，开成一朵花", "钱去了哪", "说一句，问一句", "分错了，点开改一次", "每个月来一次"];
  await tour.waitFor();
  await goRound(ROUND, "tour");
  await homeTitle(page).waitFor();
  // (that they were is kept with what is theirs: not once more, here or on another device. Asked for, it comes again from wherever they are, and
  // goes at a press of Escape; and at its end, which says "press here", a press there does what the button does)
  await page.reload();
  await homeTitle(page).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await new Promise((done) => setTimeout(done, 3000));
  assert.equal(await page.locator(".tour").count(), 0, "somebody is shown round a second time");
  await place(page, "怎么用");
  await tour.getByRole("heading", { name: ROUND[0]!, exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".tour").waitFor({ state: "detached" });
  await homeTitle(page).waitFor();
  // (led back from under it, by the browser or the phone: it is over, and they are where that leads)
  await place(page, "怎么用");
  await tour.getByRole("heading", { name: ROUND[0]!, exact: true }).waitFor();
  for (const _ of ROUND.slice(2)) await page.keyboard.press("ArrowRight");
  await tour.getByRole("heading", { name: ROUND[4]!, exact: true }).waitFor();
  await until(page, `(() => { const light = document.querySelector(".tour-shade rect").getBoundingClientRect(), line = [...document.querySelectorAll(".month-lines .line")].find((e) => e.querySelector(".line-amount:not(.is-in):not(.is-moved)"))?.getBoundingClientRect(); return !!line && Math.abs(light.top - line.top) < 2 && Math.abs(light.bottom - line.bottom) < 2; })()`, "the light comes to a transaction, and to nothing over it");
  await page.goBack();
  await page.locator(".tour").waitFor({ state: "detached" });
  await homeTitle(page).waitFor();
  await place(page, "怎么用");
  await tour.getByRole("heading", { name: ROUND[0]!, exact: true }).waitFor();
  for (const _ of ROUND.slice(1)) await page.keyboard.press("ArrowRight");
  await tour.getByRole("heading", { name: ROUND.at(-1)!, exact: true }).waitFor();
  await until(page, `(() => { const light = document.querySelector(".tour-shade rect").getBoundingClientRect(), way = [...document.querySelectorAll(".nav-import")].find((e) => e.getClientRects().length).getBoundingClientRect(); return Math.abs(light.top + 8 - way.top) < 3 && Math.abs(light.left + 8 - way.left) < 3; })()`, "the light comes to the way to bring one in");
  const way = (await page.locator(".nav-import:visible").boundingBox())!;
  await page.mouse.click(way.x + way.width / 2, way.y + way.height / 2);
  await title(page, "导入账单").waitFor();
  await page.locator(".tour").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "首页", exact: true }).click();
  await homeTitle(page).waitFor();
  newcomers = true;
  // the import screen gone, so is the readers' worker
  assert.equal(await Promise.race([readerEnds, new Promise((resolve) => setTimeout(() => resolve("still running"), 5000))]), "ended");
  // what the browser keeps of it: the vault's sealed lines, and none of the statement's words
  const sealed = (await page.evaluate(STORED)) as Stored;
  assert.ok(sealed.entries > 0 && !sealed.text.includes("NORTH SHORE") && !sealed.text.includes("PAYROLL MAPLE"), "the statement's words are kept in the clear");
  assert.deepEqual([Object.keys(sealed.local), Object.keys(sealed.session)], [["moneylens.lang"], []]);
  // ---- the quick sort (Sort.tsx): the lines nothing has filed, offered from the home, newest first, money out with
  // spending's categories first; one looked at and skipped, and the screen left with nothing changed (filing them all
  // is gone through in the demo, below)
  await page.getByRole("button", { name: "有 2 笔还没分类", exact: true }).click();
  await title(page, "分一分").waitFor();
  await page.getByText("还剩 2 笔没分", { exact: true }).waitFor();
  // C36: an unnamed line has a tidy title, with the original statement words below.
  assert.equal(await page.locator("#sort-what").innerText(), "North Shore Produce");
  assert.equal(await page.locator(".sort-words").innerText(), "NORTH SHORE PRODUCE");
  // (money out has spending's categories in sight, each a tile with room for a thumb; the last one opens the rest, by kind)
  const tiles = page.locator(".tile-choices .tile");
  assert.equal(await tiles.count(), 8);
  for (const tile of await tiles.all()) assert.ok((await tile.boundingBox())!.height >= 48);
  assert.ok(await page.locator(".tile-choices").getByRole("button", { name: "住房", exact: true }).isVisible());
  assert.equal(await page.locator(".tile-choices").getByRole("button", { name: "工资", exact: true }).count(), 0);
  await tiles.last().click();
  assert.equal(await tiles.filter({ hasText: "收起" }).getAttribute("aria-expanded"), "true");
  for (const kind of ["花出去的", "转账和还卡", "进来的"]) await page.locator(".tile-choices").getByRole("group", { name: kind, exact: true }).waitFor();
  await page.locator(".tile-choices").getByRole("button", { name: "工资", exact: true }).waitFor();
  await tiles.filter({ hasText: "收起" }).click();
  assert.equal(await tiles.count(), 8);
  await page.getByRole("button", { name: "跳过", exact: true }).click();
  await page.getByText("还剩 1 笔，跳过了 1 笔", { exact: true }).waitFor();
  assert.equal(await page.locator("#sort-what").innerText(), "Maple Bakery");
  assert.equal(await page.locator(".sort-words").innerText(), "MAPLE BAKERY");
  await screen(page, "sort");
  await page.getByRole("button", { name: "返回", exact: true }).click();
  await homeTitle(page).waitFor();
  await page.getByRole("button", { name: "有 2 笔还没分类", exact: true }).waitFor();
  // the same file again, into the same account: read with the layout kept with it (nothing to ask), and nothing new
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("statement.csv", OPEN_CSV));
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("存进：Maple 支票（按文件格式认出来的）", { exact: true }).waitFor();
  await page.getByText("3 笔都已经有了。").waitFor();
  assert.equal(await page.locator(".line-exact .list-main").first().evaluate(el => getComputedStyle(el).fontWeight),
    "600", "the deferred import styles preserve the shared preview weight");
  await page.getByText("没有新的交易要存。").waitFor();
  await page.getByRole("button", { name: "不存了" }).click();
  await homeTitle(page).waitFor();
  // a line the account may hold already (the same day and amount, in other words): the person says whether it is new
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("again.csv", "Date,Description,Amount\n10/02/2026,N SHORE PRODUCE,82.17\n10/06/2026,MAPLE BAKERY,4.50\n"));
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("新的 1 笔，可能重复的 1 笔。").waitFor();
  await page.getByRole("button", { name: "存进保险库（1 笔）" }).waitFor();
  await page.getByRole("checkbox", { name: "这笔是新的，也存" }).check();
  await page.getByRole("button", { name: "存进保险库（2 笔）" }).click();
  await page.getByText("新加了 2 笔。", { exact: true }).waitFor();
  await page.getByRole("button", { name: "好了" }).click();
  await page.locator(".wallet-card").filter({ hasText: "Maple 支票" }).filter({ hasText: "5 笔交易" }).waitFor({ state: "attached" });
  // a table two readings fit: shown as the file has it, and read as the person says which column is which
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("other.csv", UNCLEAR_CSV));
  await page.getByRole("heading", { name: "哪一列是什么？" }).waitFor();
  await page.locator("table.sample").getByText("BAKERY").waitFor();
  await screen(page, "import-columns");
  await page.getByLabel("日期", { exact: true }).selectOption("0");
  await page.getByLabel("说明", { exact: true }).selectOption("1");
  await page.getByLabel("金额", { exact: true }).selectOption("2");
  // (a column picked twice is not a layout)
  await page.getByLabel("余额（没有就选「没有」）").selectOption("2");
  await page.getByRole("button", { name: "照这样读" }).click();
  await page.getByText("每个都要选，而且每一列只能用一次。").waitFor();
  await page.getByLabel("余额（没有就选「没有」）").selectOption("4");
  await page.getByRole("button", { name: "照这样读" }).click();
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByRole("button", { name: "换一个账户", exact: true }).click();
  await page.getByRole("radio", { name: /^Maple 支票/ }).check();
  await page.getByRole("button", { name: "用这个账户", exact: true }).click();
  await page.getByText("余额对上了：期初加上这些交易，正好是期末。").waitFor();
  await page.getByRole("button", { name: "存进保险库（3 笔）" }).click();
  await page.getByText("已经送到服务器，你别的设备上也会有。").waitFor();
  await page.getByRole("button", { name: "好了" }).click();
  await page.locator(".wallet-card").filter({ hasText: "Maple 支票" }).filter({ hasText: "8 笔交易" }).waitFor({ state: "attached" });
  // a card's PDF: its text taken out by PDF.js, in a worker of the page's own (the policy lets nothing else start one)
  await page.getByRole("button", { name: "导入账单" }).click();
  const started = page.waitForEvent("worker", { predicate: (worker) => /\/pdf-worker-/.test(worker.url()) });
  await page.setInputFiles("#statement-file", { name: "card.pdf", mimeType: "application/pdf", buffer: Buffer.from(makePdf([{ runs: CARD_SUMMARY }, { runs: CARD_TABLE }])) });
  const reader = await started;
  assert.match(new URL(reader.url()).pathname, /^\/assets\/pdf-worker-[A-Za-z0-9]+\.js$/);
  const ended = new Promise<"ended">((resolve) => reader.once("close", () => resolve("ended")));
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("余额对上了：期初加上这些交易，正好是期末。").waitFor();
  await page.getByText("新的 5 笔，没有重复。").waitFor();
  await page.getByText("PAYMENT RECEIVED - THANK YOU").waitFor();
  await page.getByText("存进：新账户「信用卡 ·4821」", { exact: true }).waitFor();
  await page.getByRole("button", { name: "换一个账户", exact: true }).click();
  await page.getByLabel("叫它什么").fill("Maple 信用卡");
  await page.getByRole("button", { name: "用这个账户", exact: true }).click();
  await screen(page, "import-pdf-preview");
  // and a worker from a blob, which nothing here starts, the page's policy refuses
  assert.equal(await page.evaluate(BLOB_WORKER), "refused");
  await page.getByRole("button", { name: "存进保险库（5 笔）" }).click();
  await page.getByText("已经送到服务器，你别的设备上也会有。").waitFor();
  await page.getByRole("button", { name: "好了" }).click();
  await page.locator(".wallet-card").filter({ hasText: "Maple 信用卡" }).filter({ hasText: "5 笔交易" }).waitFor({ state: "attached" });
  // the import screen gone, so is PDF.js's worker
  assert.equal(await Promise.race([ended, new Promise((resolve) => setTimeout(() => resolve("still running"), 5000))]), "ended");
  await screen(page, "open-accounts");
  // a bank's PDF that prints each day once, and first how a line's money moved, then whom it went to: every line is
  // there, the sums agree, and a line goes by whom, the statement's own words under it (looked at, and not saved)
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", { name: "bank.pdf", mimeType: "application/pdf", buffer: Buffer.from(makePdf(dayOnce())) });
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("新的 10 笔，没有重复。").waitFor();
  await page.getByText("余额对上了：期初加上这些交易，正好是期末。").waitFor();
  await page.getByText("存进：新账户「支票账户 ·1234」", { exact: true }).waitFor();
  const bankLines = page.locator("ul.lines > li");
  assert.match(said(await bankLines.nth(1).innerText()), /^Pearbell Grocer\n-\$12\.34\nContactless Interac purchase - 4821 PEARBELL GROCER\n12 月 3 日/);
  // (three on one day, printed once; what says no more than the name is not said again; cash is called what it is)
  assert.match(said(await bankLines.nth(2).innerText()), /^e-Transfer sent Mira\n-\$50\.00\n12 月 3 日/);
  assert.match(said(await bankLines.nth(3).innerText()), /^Duskfog Coffee\n[\s\S]*\n12 月 3 日/);
  assert.match(await bankLines.nth(7).innerText(), /^ATM withdrawal\n/);
  await screen(page, "import-bank-pdf");
  await page.getByRole("button", { name: "不存了" }).click();
  await homeTitle(page).waitFor();
  console.log("PDF: a bank's statement laid out another way read whole, its lines called by whom, not how");
  // The inbox (IMP-10, assessment 1.33): turned on on the Import screen; a PDF posted the way the iPhone Shortcut does
  // (no cookie needed: the secret is the header) waits sealed, is listed with its name, opens into the same preview as
  // a chosen file, and is deleted; then the inbox is turned off. Nothing is saved, so the rest of the walk is unchanged.
  await page.getByRole("button", { name: "导入账单" }).click();
  const inboxPanel = page.locator(".drop .inbox"), inboxRow = inboxPanel.locator("summary").first();
  await inboxRow.filter({ hasText: "让账单和付款自己进来" }).click();
  await inboxPanel.getByRole("button", { name: "打开", exact: true }).click();
  await inboxPanel.getByText("打开了。用下面的地址发账单。").waitFor();
  assert.match(await page.locator("#inbox-address").inputValue(), /^money\+[a-z2-7]{32}@changle\.test$/);
  await inboxPanel.getByText("在 iPhone 分享菜单里加「发到心里有数」").click();
  assert.equal(await page.locator("#inbox-url").inputValue(), `${ORIGIN}/inbox`);
  const inboxSecret = (await page.locator("#inbox-header").inputValue()).replace(/^Bearer /, "");
  assert.match(inboxSecret, /^[a-z2-7]{32}$/);
  await screen(page, "inbox-on");
  // (somebody who has just sent one asks whether it has come; and back from their mail it is looked for without being asked)
  await inboxPanel.getByRole("button", { name: "刷新", exact: true }).click();
  await inboxPanel.getByText("还没到。一般一两分钟就到，到了会自己出现在这里。", { exact: true }).waitFor();
  const postCard = (name: string): Promise<number> => page.evaluate(async ([secret, bytes, called]) => (await fetch("/inbox", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/pdf", Authorization: `Bearer ${secret}`, "X-Name": encodeURIComponent(called as string) }, body: new Uint8Array(bytes as number[]) })).status,
    [inboxSecret, [...makePdf([{ runs: CARD_SUMMARY }, { runs: CARD_TABLE }])], name] as const);
  assert.equal(await postCard("invented-card.pdf"), 201);
  const waiting = inboxPanel.locator(".inbox-drop");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await waiting.getByText("invented-card.pdf").waitFor();
  await inboxRow.filter({ hasText: "1 份等着导入" }).waitFor();
  await page.getByRole("button", { name: "首页", exact: true }).click();
  await page.getByRole("button", { name: "导入账单" }).click();
  await waiting.getByText("invented-card.pdf").waitFor();
  await waiting.getByText(/^快捷指令 · /).waitFor();
  await screen(page, "inbox-waiting");
  await waiting.getByRole("button", { name: "导入", exact: true }).click();
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("5 笔都已经有了。").waitFor();
  await back(page);
  await page.getByRole("button", { name: "导入账单" }).click();
  await waiting.getByRole("button", { name: "删除", exact: true }).click();
  await inboxPanel.getByText("删掉了。").waitFor();
  await inboxPanel.getByText("还没收到账单。").waitFor();
  // (C80: two waiting are taken together. The account holds every line of them, so nothing is saved, and the two wait no more)
  for (const name of ["invented-card.pdf", "invented-card-again.pdf"]) assert.equal(await postCard(name), 201);
  await page.getByRole("button", { name: "首页", exact: true }).click();
  await page.getByRole("button", { name: "导入账单" }).click();
  await inboxPanel.getByRole("button", { name: "全部导入（2 份）", exact: true }).click();
  await page.getByRole("heading", { name: "2 份账单", exact: true }).waitFor();
  assert.equal(await page.getByRole("region", { name: "Maple 信用卡", exact: true }).getByText("都已经有了", { exact: true }).count(), 2);
  await page.getByRole("button", { name: "好了", exact: true }).click();
  await homeTitle(page).waitFor();
  await page.getByRole("button", { name: "导入账单" }).click();
  await inboxRow.click();
  await inboxPanel.getByText("还没收到账单。").waitFor();
  // (what a payment app mails: a zip with a password, sent on from the phone without a name. Left out for now it still
  // waits; opened, what is in it is looked at as from a chosen zip, and it goes from the inbox by the person's hand)
  const zipped = zipOf([{ name: "微信支付账单流水文件.xlsx", lock: { password: "482913", bits: 256 }, from: wechatFile([{ at: "2026-11-27 16:48:09", kind: "商户消费", who: "云朵咖啡", what: "拿铁", way: "支出", yuan: 25.5 }], { from: "2026-11-01", to: "2026-11-28" }) }]);
  assert.equal(await page.evaluate(async ([secret, bytes]) => (await fetch("/inbox", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/zip", Authorization: `Bearer ${secret}` }, body: new Uint8Array(bytes as number[]) })).status, [inboxSecret, [...zipped]] as const), 201);
  await page.getByRole("button", { name: "首页", exact: true }).click();
  await page.getByRole("button", { name: "导入账单" }).click();
  await waiting.getByRole("button", { name: "导入", exact: true }).click();
  await page.getByRole("heading", { name: "这个压缩包要密码", exact: true }).waitFor();
  await page.getByRole("button", { name: "不开这一份", exact: true }).click();
  await waiting.getByRole("button", { name: "导入", exact: true }).click();
  await page.locator("#unzip-password").fill("482913");
  await page.keyboard.press("Enter");
  await page.getByText("存进：新账户「微信支付」", { exact: true }).waitFor();
  await page.getByText("和文件里写的收支合计对上了。", { exact: true }).waitFor();
  await back(page);
  await page.getByRole("button", { name: "导入账单" }).click();
  await waiting.getByRole("button", { name: "删除", exact: true }).click();
  await inboxPanel.getByText("还没收到账单。").waitFor();
  // Payments the person's iPhone passes on as they are made (IMP-11, assessment 1.39): a code is not kept; a payment of a
  // card with a name of its own waits sealed, is asked about once on the home, written down, and then deleted; one that is
  // not clear is shown in its own words. The line is taken out again, so that the rest of the walk is unchanged.
  await page.getByRole("button", { name: "不想等账单？" }).click();
  // (turned on by itself, with a second secret: the first is in every email sent to the address)
  await inboxPanel.getByRole("button", { name: "打开，看步骤", exact: true }).click();
  await inboxPanel.getByText("打开了。照下面的步骤在 iPhone 上设一次。").waitFor();
  await inboxPanel.getByText("还没收到过。做完第 4 步，这里会变。").waitFor();
  assert.equal(await page.locator("#note-url").inputValue(), `${ORIGIN}/inbox/note`);
  const noteSecret = await page.locator("#note-secret").inputValue();
  assert.match(noteSecret, /^[a-z2-7]{32}\.[a-z2-7]{32}$/);
  assert.ok(noteSecret.startsWith(`${inboxSecret}.`));
  await screen(page, "heard-set-up");
  const tell = (notice: Record<string, string>, secret = noteSecret): Promise<unknown> => page.evaluate(async (body) => {
    const answer = await fetch("/inbox/note", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" }, body });
    return [answer.status, ((await answer.json()) as { kept: boolean }).kept];
  }, JSON.stringify({ secret, ...notice }));
  // (the Shortcut run by hand, with nothing in it, and the person back from it: it is said at once that it got here)
  assert.deepEqual(await tell({ title: "", subtitle: "", body: "", app: "" }), [200, false]);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await inboxPanel.getByText(/^最近一次收到：.*不是付款，没留下。$/).waitFor();
  assert.deepEqual(await tell({ title: "Invented Bank", body: "You paid $9.00 to INVENTED STALL." }, inboxSecret), [401, undefined], "the address's own secret lets no payment in");
  assert.deepEqual(await tell({ title: "Invented Bank", body: "Your verification code is 482913." }), [200, false]);
  assert.deepEqual(await tell({ title: "Invented Gold Visa", subtitle: "INVENTED TEA HOUSE", body: "$7.25", app: "Wallet" }), [201, true]);
  assert.deepEqual(await tell({ title: "Did you make this purchase?", body: "$80.00 at INVENTED AIR. Reply YES or NO.", app: "Invented Bank" }), [201, true]);
  const forgotten = times("inbox/notes/delete");
  await page.reload();
  await page.getByRole("button", { name: "首页", exact: true }).click();
  const told = page.locator(".snack");
  await told.getByText("手机转来 2 笔，要你说一句是哪个账户的。").waitFor();
  await told.getByRole("button", { name: "说一下", exact: true }).click();
  const heard = page.locator("dialog[aria-labelledby='heard-title'][open]"), newCard = heard.getByRole("region", { name: "Invented Gold Visa", exact: true });
  await newCard.getByText("INVENTED TEA HOUSE").waitFor();
  await screen(page, "heard-asks", true);
  await newCard.getByRole("button", { name: "Maple 信用卡", exact: true }).click();
  await heard.getByText("1 笔，记进「Maple 信用卡」了。").waitFor();
  await heard.getByText("Did you make this purchase? · $80.00 at INVENTED AIR. Reply YES or NO.").waitFor();
  await heard.getByRole("button", { name: "不用记", exact: true }).click();
  await heard.getByText("$80.00，不记。").waitFor();
  await heard.getByRole("button", { name: "好了", exact: true }).click();
  await heard.waitFor({ state: "detached" });
  // (written down here and sent first; only then does the server forget each)
  for (let tries = 0; times("inbox/notes/delete") < forgotten + 2; tries++) {
    assert.ok(tries < 100, "the server still keeps what was written down");
    await new Promise((done) => setTimeout(done, 50));
  }
  await place(page, "流水");
  await page.locator("#ledger-search").fill("INVENTED TEA");
  const tea = page.locator(".line").filter({ hasText: "$7.25" });
  await tea.locator(".line-head").click();
  await tea.getByText("付款时手机记下的，账单来了换成账单上的。").waitFor();
  await screen(page, "heard-line");
  await tea.getByRole("button", { name: "移除这一笔", exact: true }).click();
  await tea.waitFor({ state: "detached" });
  await page.getByRole("button", { name: "导入账单" }).click();
  await inboxPanel.getByText("付款时让 iPhone 自动记一笔").click();
  await inboxPanel.getByText(/^最近一次收到：.*记下了。$/).waitFor();
  console.log("IMP-11: what an iPhone tells of: a code not kept, a card asked about once, its payment written down and forgotten by the server, one that was not clear let go");
  await inboxPanel.getByRole("button", { name: "关掉", exact: true }).click();
  await inboxPanel.getByText("关掉后地址和快捷指令都会失效，还没导入的账单会被删除。").waitFor();
  await inboxPanel.getByRole("group").getByRole("button", { name: "关掉", exact: true }).click();
  await inboxPanel.getByText("关掉了。").waitFor();
  assert.equal(await page.evaluate(async (secret) => (await fetch("/inbox", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/pdf", Authorization: `Bearer ${secret}` }, body: "%PDF-1.4 invented" })).status, inboxSecret), 401);
  await page.getByRole("button", { name: "首页", exact: true }).click();
  console.log("IMP-10: the inbox turned on, a Shortcut-style PDF waiting sealed, opened into the preview, deleted, two taken together, a payment app's zip opened with its password, turned off");
  // Back after months away, the home shows the last months it knows of. A line written down today brings it up to now, with more
  // of them than before; taken out again elsewhere, there are as many as there were, and the flowers, which are kept as they
  // were last drawn, are theirs (until 2 January 2027 the home came back without any).
  await page.locator(".months button").first().waitFor();
  const knew = await page.locator(".months button").count();
  await enterLine(page, { amount: "4.10", what: "INVENTED KIOSK" });
  await until(page, `document.querySelectorAll(".months button").length > ${knew}`, "the home is up to now");
  await place(page, "流水");
  await page.locator("#ledger-search").fill("INVENTED KIOSK");
  await page.locator(".line").filter({ hasText: "$4.10" }).locator(".line-head").click();
  await page.getByRole("button", { name: "移除这一笔", exact: true }).click();
  await page.locator(".line").filter({ hasText: "$4.10" }).waitFor({ state: "detached" });
  await page.getByRole("button", { name: "首页", exact: true }).click();
  await homeTitle(page).waitFor();
  await until(page, `document.querySelectorAll(".months button").length === ${knew} && !!document.querySelector(".bloom-stage canvas")`, "and as it was before");
  assert.deepEqual(errors.filter((line) => line.startsWith("TypeError")), [], "and its flowers with it");
  // A write that comes back 423: the vault was locked on the server meanwhile (here, told so from the page). What was
  // saved stays on this device and is said not to be on the server yet; opened again, the vault sends it.
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("later.csv", LATER_CSV));
  // (the layout kept with the account is now the one said for the table before, which this file does not fit: so it
  // is worked out afresh, and what it leaves open is asked again)
  await page.getByRole("heading", { name: "日期对吗？" }).waitFor();
  await page.getByRole("button", { name: "对", exact: true }).click();
  await page.getByRole("button", { name: "反了" }).click();
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByRole("button", { name: "换一个账户", exact: true }).click();
  await page.getByRole("radio", { name: /^Maple 支票/ }).check();
  await page.getByRole("button", { name: "用这个账户", exact: true }).click();
  await page.getByText("新的 2 笔，没有重复。").waitFor();
  assert.equal(await page.evaluate(`fetch("/api/vault/lock", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then((r) => r.status)`), 200);
  await page.getByRole("button", { name: "存进保险库（2 笔）" }).click();
  await page.getByText("保险库锁上了。这份账单存在这台设备上，再打开保险库时会送到服务器。").waitFor();
  await page.getByRole("button", { name: "好了" }).click();
  await homeTitle(page).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.locator(".wallet-card").filter({ hasText: "Maple 支票" }).filter({ hasText: "10 笔交易" }).waitFor({ state: "attached" });
  // a file with two accounts in it (C80): both are in the list, each under its account. Of a month nothing is here of yet,
  // its chequing account may be the one kept from a file that named no number: asked once, over its statements, with that
  // account one press away; until it is said, only the other one goes in
  const inList = (name: string | RegExp) => page.getByRole("region", { name });
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("summer.ofx", TWO_ACCOUNTS.replaceAll("202610", "202607")));
  await page.getByRole("heading", { name: "2 份账单", exact: true }).waitFor();
  await inList(/·9012$/).getByText("5 笔新的", { exact: true }).waitFor();
  await page.getByRole("button", { name: "一起存进保险库（5 笔）", exact: true }).waitFor();
  const mayBe = inList(/·4567$/).getByRole("group", { name: "可能是你已经有的账户。是的话，点一下：", exact: true });
  await mayBe.getByRole("button", { name: "Maple 支票", exact: true }).waitFor();
  await page.getByText("点好上面的账户，账单就能一起存。", { exact: true }).waitFor();
  await screen(page, "import-asked");
  await mayBe.getByRole("button", { name: "不是，是新的", exact: true }).click();
  await page.getByRole("button", { name: "一起存进保险库（16 笔）", exact: true }).waitFor();
  await mayBe.waitFor({ state: "detached" });
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-statement") === true); // (reading goes on from the statement the answer was for)
  await page.getByRole("button", { name: "重新选文件", exact: true }).click();
  // of a month that account has other lines for it is another's, and nobody is asked. One of the two is opened, named and
  // saved there; back in the list it is ticked, and the other is left out
  await page.setInputFiles("#statement-file", file("everything.ofx", TWO_ACCOUNTS));
  await page.getByRole("heading", { name: "2 份账单", exact: true }).waitFor();
  await page.getByRole("button", { name: "一起存进保险库（16 笔）", exact: true }).waitFor();
  assert.equal(await mayBe.count(), 0);
  await screen(page, "import-many");
  await inList(/·4567$/).getByRole("button", { name: /11 笔新的/ }).click();
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("新的 11 笔，没有重复。").waitFor();
  await page.getByRole("button", { name: "换一个账户", exact: true }).click();
  await page.getByLabel("叫它什么").fill("Cedar 支票");
  await page.getByRole("button", { name: "用这个账户", exact: true }).click();
  await page.getByRole("button", { name: "存进保险库（11 笔）" }).click();
  await page.getByText("存好了 1 份，新加了 11 笔。", { exact: true }).waitFor();
  await inList("Cedar 支票").getByText("11 笔", { exact: true }).waitFor();
  await inList(/·9012$/).getByText("5 笔新的", { exact: true }).waitFor();
  await page.getByRole("button", { name: "剩下的不存了", exact: true }).click();
  await page.getByText("新加了 11 笔。", { exact: true }).waitFor();
  await page.getByText("已经送到服务器，你别的设备上也会有。").waitFor();
  await page.getByRole("button", { name: "好了" }).click();
  await page.locator(".wallet-card").filter({ hasText: "Cedar 支票" }).filter({ hasText: "11 笔交易" }).waitFor({ state: "attached" });
  // a file whose account number is not the account's: the preview says so, and the person decides (here, not to)
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("everything.ofx", TWO_ACCOUNTS));
  await inList(/·9012$/).getByRole("button").click();
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByRole("button", { name: "换一个账户", exact: true }).click();
  await page.getByRole("radio", { name: /^Cedar 支票/ }).check();
  await page.getByRole("button", { name: "用这个账户", exact: true }).click();
  await page.getByText("文件里账号的末四位是 9012，「Cedar 支票」记的是 4567。是同一个账户再存，以后这个号码也认得。").waitFor();
  await page.getByRole("button", { name: "回到清单", exact: true }).click();
  await inList("Cedar 支票").getByText("都已经有了", { exact: true }).waitFor();
  await page.getByRole("button", { name: "首页", exact: true }).click();
  await homeTitle(page).waitFor();
  assert.equal(await page.evaluate("history.state"), null);
  // This device's copy refusing to be written (a full disk, a browser that refuses): the screen says it may not be
  // saved, instead of "saving" for good; and since nothing leaves before the copy has it, nothing was sent either.
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("everything.ofx", TWO_ACCOUNTS));
  await inList(/·9012$/).getByRole("button").click();
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByRole("button", { name: "换一个账户", exact: true }).click();
  await page.getByLabel("叫它什么").fill("Cedar 信用卡");
  await page.getByRole("button", { name: "用这个账户", exact: true }).click();
  const pushedThen = times("sync/push");
  await page.evaluate(`(() => {
    const real = IDBDatabase.prototype.transaction;
    globalThis.realTransaction = real;
    IDBDatabase.prototype.transaction = function (stores, mode, ...rest) {
      if (mode === "readwrite") throw new DOMException("refused", "QuotaExceededError");
      return real.call(this, stores, mode, ...rest);
    };
  })()`);
  await page.getByRole("button", { name: "存进保险库（5 笔）" }).click();
  await title(page, "可能没存上").waitFor();
  await page.getByText("这台设备的存储写不进去（可能空间满了，或者浏览器不让存），这份账单可能没存上。", { exact: false }).waitFor();
  await screen(page, "import-unsure");
  assert.equal(times("sync/push"), pushedThen);
  await page.evaluate("IDBDatabase.prototype.transaction = globalThis.realTransaction");
  await page.getByRole("button", { name: "好了" }).click();
  await homeTitle(page).waitFor();
  // (the copy takes writes again by the time the screen goes, and a screen lets go of it only once what it holds is
  // written: so the statement is kept after all, and sent. Imported again, nothing of it would be saved twice.)
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.locator(".wallet-card").filter({ hasText: "Cedar 信用卡" }).filter({ hasText: "5 笔交易" }).waitFor({ state: "attached" });

  // The file's institution and last four now identify the saved bank account without asking which vault account.
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("everything.ofx", TWO_ACCOUNTS));
  await inList("Cedar 支票").getByRole("button", { name: /都已经有了/ }).click();
  await page.getByText("存进：Cedar 支票（按卡号认出来的）", { exact: true }).waitFor();
  await page.getByText("11 笔都已经有了。").waitFor();
  await page.getByRole("button", { name: "回到清单", exact: true }).click();
  await page.getByRole("button", { name: "好了", exact: true }).click();
  await homeTitle(page).waitFor();

  // ---- the transactions: an account's lines, newest first, searched; a category chosen for one, a rule made from it,
  // shown first for what it would change, and taken back; a note. All of it sealed in the vault, and sent.
  await account(page, /^Cedar 支票/);
  await title(page, "流水").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "ledger");
  await page.getByText("11 笔", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await screen(page, "ledger");
  const lines = page.locator("button.line-head");
  // C73: a closed line is its name, its category and its amount; the bank's own words wait for the open line.
  assert.match(await lines.first().innerText(), /^月费 Monthly Fee\n手续费和利息/);
  assert.doesNotMatch(await lines.first().innerText(), /MONTHLY FEE/);
  // C71: the last line of the statement agrees with its closing balance, and October 25's two
  // coffees keep their date and total in sight while the first one scrolls under the heading.
  const runningToggle = page.getByRole("button", { name: "逐笔余额", exact: true });
  await runningToggle.click();
  assert.equal(await runningToggle.getAttribute("aria-pressed"), "true");
  assert.match(await lines.first().locator(".line-balance").innerText(), /\$1,234\.56/);
  await runningToggle.click();
  assert.equal(await lines.locator(".line-balance").count(), 0);
  const coffeeDay = page.locator(".day").filter({ has: lines.filter({ hasText: "Tim Hortons" }) });
  assert.match(await coffeeDay.locator(".day-head").innerText(), /\$9\.00/);
  const phoneSize = page.viewportSize()!;
  await page.setViewportSize({ ...phoneSize, height: 540 }); // leave room to scroll even with compact fonts
  await page.evaluate(() => window.scrollTo(0, 0));
  const compact = page.locator(".bar .bar-title");
  const large = title(page, "流水");
  const collapsed = 'document.querySelector(".bar-title")';
  await until(page, `!${collapsed} || getComputedStyle(${collapsed}).opacity === "0"`, "large title alone at the top");
  assert.ok(await coffeeDay.evaluate((day) => {
    const head = day.querySelector(".day-head")!;
    const inset = parseFloat(getComputedStyle(head).top);
    window.scrollBy(0, day.getBoundingClientRect().top - inset + 48);
    const rect = head.getBoundingClientRect();
    return day.getBoundingClientRect().top < inset - 40 && Math.abs(rect.top - inset) < 1 &&
      head.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
  }), "the day heading followed its rows off screen or was covered");
  await until(page, `${collapsed} && getComputedStyle(${collapsed}).opacity === "1"`, "the title settled in the bar");
  assert.equal(await compact.innerText(), "流水");
  assert.equal(await compact.getAttribute("aria-hidden"), "true");
  const compactBox = (await compact.boundingBox())!;
  assert.ok(Math.abs(compactBox.x + compactBox.width / 2 - phoneSize.width / 2) < 1, "centred title");
  assert.ok(compactBox.y >= 0 && compactBox.y + compactBox.height <= 44, "title stays in view");
  assert.ok(await large.evaluate((el) => el.getBoundingClientRect().bottom <= 0));
  assert.ok(await large.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)) >
    await compact.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)));
  await page.evaluate(() => window.scrollTo(0, 0));
  await until(page, `!${collapsed} || getComputedStyle(${collapsed}).opacity === "0"`, "large title returns");
  await page.setViewportSize(phoneSize);
  const searchBox = page.getByLabel("找一笔（描述或备注里的字，或者金额）");
  const combined = "2026年10月 外食 小于 5";
  const chips = page.locator(".ledger-chips button");
  await searchBox.fill(combined);
  await searchBox.press("Enter");
  assert.equal(await chips.count(), 3);
  assert.equal(await lines.count(), 2);
  assert.match(await page.locator("#ledger-count").innerText(), /2 笔.*-\$9\.00/s);
  await screen(page, "ledger-search");
  // Removing just the category lets the fee back in. Replaying the original search drops it again.
  await page.getByRole("button", { name: "移除筛选「外食」", exact: true }).click();
  assert.equal(await chips.count(), 2);
  assert.equal(await lines.count(), 3);
  assert.match(await page.locator("#ledger-count").innerText(), /3 笔.*-\$13\.00/s);
  await searchBox.fill("");
  await page.locator(".ledger-recent button").filter({ hasText: combined }).click();
  assert.equal(await searchBox.inputValue(), combined);
  assert.equal(await lines.count(), 2);
  // C29: on a Chinese page a dictionary line goes by its Chinese name, its words under it; the search finds that name
  await searchBox.fill("月费");
  await lines.first().filter({ hasText: "MONTHLY FEE" }).waitFor();
  // an amount finds the line of that amount, money out as well as in (2026-12-12)
  await searchBox.fill("4.00");
  await lines.filter({ hasText: "MONTHLY FEE" }).first().waitFor();
  assert.ok(!(await lines.allInnerTexts()).some((text) => /tim hortons/i.test(text)), "an amount search listed a line of another amount");
  // pay goes by who pays it, and opened it says by which of the statement's own words it was filed
  await searchBox.fill("acme foods");
  await lines.first().filter({ hasText: "Acme Foods Ltd" }).filter({ hasText: "工资" }).click();
  await page.getByText("账单上写着「PAYROLL」，按这个分的。", { exact: true }).waitFor();
  await lines.first().filter({ hasText: "按账单上写的" }).filter({ hasText: "PAYROLL DEPOSIT · ACME FOODS LTD" }).waitFor();
  await screen(page, "ledger-by-statement");
  await lines.first().click();
  await searchBox.fill("tim hortons");
  await page.getByText("2 笔", { exact: true }).waitFor();
  // Send a finger through Chromium so pan/zoom, pointer capture and the trailing click all
  // participate. Holding opens actions without expanding the row. Swipe to sort that very row.
  const finger = await context.newCDPSession(page);
  await finger.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  const touch = async (type: "touchStart" | "touchMove" | "touchEnd", dx = 0) => {
    const box = (await lines.first().boundingBox())!;
    await finger.send("Input.dispatchTouchEvent", {
      type, touchPoints: type === "touchEnd" ? [] : [{ x: box.x + box.width * 0.8 + dx, y: box.y + box.height / 2 }],
    });
  };
  await lines.first().evaluate((el) => el.scrollIntoView({ block: "center" }));
  await touch("touchStart");
  const menu = page.getByRole("dialog");
  await menu.getByRole("button", { name: "分类", exact: true }).waitFor();
  await touch("touchEnd");
  for (const action of ["分类", "修改商家名", "拆分", "备注", "看同一商家", "复制金额"]) {
    assert.ok(await menu.getByRole("button", { name: action, exact: true }).isVisible(), action);
  }
  await screen(page, "ledger-menu");
  const firstRow = page.locator(".line").first();
  const rowTop = (await firstRow.boundingBox())!.y;
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  await until(page, '!history.state?.lineActions', "the menu used its own Back step");
  assert.ok(Math.abs((await firstRow.boundingBox())!.y - rowTop) < 1, "closing the action sheet kept the row in place");
  assert.equal(await lines.first().getAttribute("aria-expanded"), "false");
  await touch("touchStart");
  await menu.waitFor();
  await touch("touchEnd");
  await menu.evaluate((el) => Promise.all(el.getAnimations().map(a => a.finished)));
  const grip = (await menu.locator("strong").boundingBox())!;
  const pull = (await menu.boundingBox())!.height * 0.4;
  const gripPoint = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 };
  await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [gripPoint] });
  await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...gripPoint, y: gripPoint.y + pull }] });
  await touch("touchEnd");
  await menu.waitFor({ state: "hidden" });
  await until(page, '!history.state?.lineActions', "dragging closed just the action sheet");
  assert.ok(Math.abs((await firstRow.boundingBox())!.y - rowTop) < 1);
  await touch("touchStart");
  await touch("touchMove", -160);
  await touch("touchEnd");
  await finger.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await finger.detach();
  const rail = page.locator(".line").first().locator(".line-rail");
  await rail.getByRole("button", { name: "拆分", exact: true }).waitFor();
  await rail.getByRole("button", { name: "分类", exact: true }).click();
  await until(page, 'document.activeElement?.classList.contains("tile")', "swiping to sort focuses the categories");
  await lines.first().filter({ hasText: "外食" }).filter({ hasText: "按常见商家" }).waitFor();
  // The one it is in is marked. Correct the dictionary's dining category, then turn that correction into a rule.
  assert.equal(await page.locator(".tile-choices").getByRole("button", { name: "外食", exact: true }).getAttribute("aria-pressed"), "true");
  await category(page, "购物");
  // (said over the bar, with the way back, wherever on the page it was done)
  const snack = page.locator(".snack");
  await snack.getByText("分到了「购物」。").waitFor();
  assert.ok(await snack.evaluate((el) => { const box = el.getBoundingClientRect(); return box.top > 0 && box.bottom <= innerHeight; }), "what was done is said in sight");
  await snack.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined)); // (it comes in a little smaller)
  assert.ok((await snack.getByRole("button", { name: "撤销", exact: true }).boundingBox())!.height >= 48);
  assert.equal(await page.getByRole("button", { name: "购物", exact: true }).getAttribute("aria-pressed"), "true");
  await page.getByText("这一笔是你自己分的，规则不会改它。").waitFor();
  // offered as a rule: what it would change shown first
  assert.equal(await page.getByLabel("以后描述里有这些字的，都分到这一类").inputValue(), "TIM HORTONS");
  await page.getByRole("button", { name: "看看会改哪些：「TIM HORTONS」分到「购物」" }).click();
  await page.getByText("会改 1 笔以前的交易：").waitFor();
  await screen(page, "ledger-rule");
  const pushedBeforeRule = times("sync/push");
  await page.getByRole("button", { name: "建这条规则" }).click();
  await page.getByText("规则建好了，改了 1 笔以前的交易。").waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.ok(times("sync/push") > pushedBeforeRule, "the rule was not sent");
  assert.match(await lines.nth(1).innerText(), /购物/);
  assert.doesNotMatch(await lines.nth(1).innerText(), /按你的规则/, "a closed line does not say who filed it");
  // taken back: the other line is as it was
  await page.getByRole("button", { name: "撤销" }).click();
  await page.locator("button.line-head").nth(1).filter({ hasText: "外食" }).waitFor();
  assert.equal(await snack.count(), 0, "taken back, there is nothing left to take back");
  // a note, found by the search, and kept only sealed
  await page.getByRole("textbox", { name: "备注", exact: true }).fill("coffee with Sam");
  await page.getByRole("button", { name: "存备注" }).click();
  await lines.first().filter({ hasText: "coffee with Sam" }).waitFor();
  await page.getByLabel("找一笔（描述或备注里的字，或者金额）").fill("sam");
  await page.getByText("1 笔", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  const keptNotes = (await page.evaluate(STORED)) as Stored;
  assert.ok(!keptNotes.text.includes("coffee with Sam") && !keptNotes.text.includes("TIM HORTONS"), "a note or a line's words are kept in the clear");
  assert.ok(!keptNotes.text.includes(combined), "a recent search was kept in clear text in browser storage");
  // Split the searched line in its own currency, see both parts, and take the split away.
  await page.getByRole("button", { name: "拆分", exact: true }).click();
  const split = page.locator(".split-editor form");
  const splitAmount = await split.getByLabel("金额", { exact: true }).first().inputValue();
  // The invented coffee purchase here is at least two cents. Keep the arithmetic in whole cents.
  const splitCents = Math.round(Number(splitAmount) * 100);
  await split.getByLabel("金额", { exact: true }).first().fill(((splitCents - 1) / 100).toFixed(2));
  await split.getByLabel("金额", { exact: true }).nth(1).fill("0.01");
  await split.getByLabel("分到哪一类", { exact: true }).first().selectOption("dining");
  await split.getByLabel("分到哪一类", { exact: true }).nth(1).selectOption("groceries");
  await split.getByRole("button", { name: "存拆分", exact: true }).click();
  await lines.first().filter({ hasText: "你拆分的" }).filter({ hasText: "外食" }).filter({ hasText: "买菜" }).waitFor();
  assert.equal(await page.locator(".editor .tile-choices").count(), 0);
  await page.getByRole("button", { name: "不拆分了", exact: true }).click();
  await page.getByText("这一笔是你自己分的，规则不会改它。").waitFor();
  // Enter a line, find it by its invented words, remove it, undo, then remove it again.
  await enterLine(page, { amount: "12.50", what: "INVENTED COMET NOTEBOOK", under: "shopping" });
  await page.getByText("这一笔记好了。", { exact: true }).waitFor();
  await page.getByLabel("找一笔（描述或备注里的字，或者金额）").fill("comet notebook");
  await lines.first().filter({ hasText: "INVENTED COMET NOTEBOOK" }).filter({ hasText: "你手记的" }).waitFor();
  assert.equal(await lines.first().locator(".list-main").innerText(), "Invented Comet Notebook");
  assert.equal(await lines.first().locator(".line-words").innerText(), "INVENTED COMET NOTEBOOK");
  await page.getByRole("button", { name: "移除这一笔", exact: true }).click();
  await page.getByText("没有找到。", { exact: true }).waitFor();
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await lines.first().filter({ hasText: "INVENTED COMET NOTEBOOK" }).waitFor();
  // Restoring a line preserves the open editor's id.
  await page.getByRole("button", { name: "移除这一笔", exact: true }).click();
  await page.getByText("没有找到。", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  // ---- C27, C66: a repeated store name waits for the line to open. A different alias keeps both visible.
  // Named by the person, both get the name, a search finds them by it, and undo takes it back;
  // named again, then the name removed (so nothing later sees a name of the person's).
  await searchBox.fill("tim hortons");
  await page.getByText("2 笔", { exact: true }).waitFor();
  const timLines = lines.filter({ hasText: "Tim Hortons" });
  assert.equal(await timLines.count(), 2);
  assert.equal(await timLines.locator(".line-words").count(), 0);
  await timLines.first().click();
  assert.equal(await timLines.first().locator(".line-words").innerText(), "TIM HORTONS #1234");
  const naming = page.locator(".editor .name-line");
  const openNaming = async (): Promise<void> => {
    if (!(await naming.isVisible())) await page.locator(".editor").getByRole("button", { name: "修改商家名", exact: true }).click();
  };
  await openNaming();
  assert.equal(await naming.getByLabel("描述里有这些字的，都叫这个名字", { exact: true }).inputValue(), "TIM HORTONS");
  assert.equal(await naming.getByLabel("商家名", { exact: true }).inputValue(), "Tim Hortons");
  await naming.getByLabel("商家名", { exact: true }).fill("");
  await naming.getByRole("button", { name: "看看有几笔", exact: true }).click();
  await naming.getByText("名字和字都不能空着。", { exact: true }).waitFor();
  await naming.getByLabel("商家名", { exact: true }).fill("提姆咖啡");
  await naming.getByRole("button", { name: "看看有几笔", exact: true }).click();
  const willName = await naming.getByText(/^\d+ 笔会叫「提姆咖啡」。$/).innerText();
  const namedTim = Number(willName.split(" ")[0]);
  assert.ok(namedTim >= 2, willName);
  await naming.getByRole("button", { name: "就叫这个", exact: true }).click();
  await page.getByText(`${namedTim} 笔叫「提姆咖啡」了。`, { exact: true }).waitFor();
  const timNamed = lines.filter({ hasText: "提姆咖啡" }).filter({ hasText: "TIM HORTONS" });
  await timNamed.first().waitFor();
  assert.equal(await timNamed.count(), 2);
  // (taken back over the bar, before the page is scrolled on; then nothing is found by it)
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await timNamed.first().waitFor({ state: "detached" });
  await searchBox.fill("提姆");
  await page.getByText("没有找到。", { exact: true }).waitFor();
  await searchBox.fill("tim hortons");
  await page.getByText("2 笔", { exact: true }).waitFor();
  if ((await timLines.first().getAttribute("aria-expanded")) !== "true") await timLines.first().click();
  assert.match(await timLines.first().innerText(), /Tim Hortons[\s\S]*TIM HORTONS/);
  await openNaming();
  await naming.getByLabel("商家名", { exact: true }).fill("提姆咖啡");
  await naming.getByRole("button", { name: "看看有几笔", exact: true }).click();
  await naming.getByRole("button", { name: "就叫这个", exact: true }).click();
  await page.getByText(`${namedTim} 笔叫「提姆咖啡」了。`, { exact: true }).waitFor();
  await screen(page, "ledger-name");
  await searchBox.fill("提姆");
  await page.getByText("2 笔", { exact: true }).waitFor();
  await searchBox.fill("tim hortons");
  await page.getByText("2 笔", { exact: true }).waitFor();
  if (!(await page.getByRole("button", { name: "删掉「提姆咖啡」这个名字", exact: true }).isVisible())) await openNaming();
  await page.getByRole("button", { name: "删掉「提姆咖啡」这个名字", exact: true }).click();
  await page.getByText("「提姆咖啡」这个名字删掉了。", { exact: true }).waitFor();
  assert.equal(await lines.filter({ hasText: "提姆咖啡" }).count(), 0);
  // C44: use the same invented lines. One manually filed, one filed by the rule, both named.
  await openNaming();
  await naming.getByLabel("商家名", { exact: true }).fill("提姆咖啡");
  await naming.getByRole("button", { name: "看看有几笔", exact: true }).click();
  await naming.getByRole("button", { name: "就叫这个", exact: true }).click();
  await category(page, "购物");
  await page.getByRole("button", { name: "看看会改哪些：「TIM HORTONS」分到「购物」" }).click();
  await page.getByRole("button", { name: "建这条规则" }).click();
  await page.getByText("规则建好了，改了 1 笔以前的交易。").waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.getByRole("button", { name: "更多", exact: true }).click();
  await page.getByRole("button", { name: "规则和商家名", exact: true }).click();
  // a line each; the rule opens to the category tiles, and what is done is undone from the bar that says it
  const ruleRow = page.locator("button.rule-row"), ruleTile = (name: string) => page.locator(".rule-open").getByRole("button", { name, exact: true });
  await ruleRow.getByText("购物 · 分好 1 笔", { exact: true }).waitFor();
  await page.locator("li.rule-row").getByText(`TIM HORTONS · ${namedTim} 笔`, { exact: true }).waitFor();
  await screen(page, "rules-names-zh");
  await railLanguage(page, "English");
  await title(page, "Rules and names").waitFor();
  await ruleRow.click();
  assert.equal(await ruleTile("Shopping").getAttribute("aria-pressed"), "true");
  await screen(page, "rules-names-en");
  await ruleTile("Eating out").click();
  await ruleRow.getByText("Eating out · 1 transaction", { exact: true }).waitFor();
  assert.equal(await ruleTile("Eating out").getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await ruleRow.getByText("Shopping · 1 transaction", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Remove the name “提姆咖啡”", exact: true }).click();
  await page.getByText(/^No names yet/).waitFor();
  await page.getByRole("button", { name: "Remove this rule", exact: true }).click();
  await page.getByText(/^No rules yet/).waitFor();
  await railLanguage(page, "中文");
  await page.getByText("已同步", { exact: true }).waitFor();
  // back: no step of the history left; every account's lines from the open vault
  await back(page);
  await homeTitle(page).waitFor();
  assert.equal(await page.evaluate("history.state"), null);
  await page.getByRole("button", { name: "流水", exact: true }).click();
  await title(page, "流水").waitFor();
  await page.getByText("31 笔", { exact: true }).waitFor();
  await page.goBack();
  await homeTitle(page).waitFor();
  // A change made while the screen is still getting in step with the server, and the screen left at once: kept (the
  // screen lets go of this device's copy only once what it changed is written; the review's finding 2), and sent.
  const slowPull = async (route: Route): Promise<void> => {
    await new Promise((done) => setTimeout(done, 1500));
    // (a pull still waiting here when the route is taken away is let through by the browser itself)
    await route.continue().catch(() => undefined);
  };
  await page.route("**/api/sync/pull", slowPull);
  await account(page, /^Cedar 支票/);
  await title(page, "流水").waitFor();
  await page.getByLabel("找一笔（描述或备注里的字，或者金额）").fill("monthly fee");
  await lines.first().click();
  await category(page, "手续费和利息");
  await page.getByText("分到了「手续费和利息」。").waitFor();
  assert.equal(await page.getByText("已同步", { exact: true }).count(), 0, "(the change was to be made while the screen was still getting in step)");
  await back(page);
  await homeTitle(page).waitFor();
  await page.unroute("**/api/sync/pull", slowPull);
  await page.getByText("已同步", { exact: true }).waitFor();
  await account(page, /^Cedar 支票/);
  await title(page, "流水").waitFor();
  await page.getByLabel("找一笔（描述或备注里的字，或者金额）").fill("monthly fee");
  await lines.first().filter({ hasText: "手续费和利息" }).waitFor();
  await lines.first().click();
  await lines.first().filter({ hasText: "你分的" }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.goBack();
  await homeTitle(page).waitFor();

  // ---- the same statement imported on two devices before either sent it (C17): its lines are in the vault twice, the
  // transactions screen says so, takes the copies away (the two alike purchases of one file stay two), and puts them back
  const desks = await browser.newContext({ locale: "zh-CN", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  const desk = await desks.newPage();
  watch(desk);
  await desk.goto(`${ORIGIN}/`);
  await desk.getByRole("link", { name: "用 changle.ca 账号登录" }).click();
  await homeTitle(desk).waitFor();
  await desk.getByText("已同步", { exact: true }).waitFor();
  const importTwice = async (on: Page): Promise<void> => {
    await on.getByRole("button", { name: "导入账单" }).click();
    await on.setInputFiles("#statement-file", file("twice.csv", TWICE_CSV));
    await on.getByRole("heading", { name: "看一下再存" }).waitFor();
    await on.getByText("新的 3 笔，没有重复。").waitFor();
    await on.getByRole("button", { name: "存进保险库（3 笔）" }).click();
  };
  // the desk cannot reach the server's copy of the vault for a while, and imports the statement meanwhile
  await desk.route("**/api/sync/**", (route) => route.abort());
  await importTwice(desk);
  await desk.getByText(/^存在这台设备上了，还没送到服务器/).waitFor();
  await desk.getByRole("button", { name: "好了" }).click();
  await homeTitle(desk).waitFor();
  // this device imports it too, and sends it
  await importTwice(page);
  await page.getByText("已经送到服务器，你别的设备上也会有。").waitFor();
  await page.getByRole("button", { name: "好了" }).click();
  await homeTitle(page).waitFor();
  // the desk reaches the server again, and sends its copy (the transactions screen gets in step as it opens)
  await desk.unroute("**/api/sync/**");
  await desk.getByRole("button", { name: "流水", exact: true }).click();
  await title(desk, "流水").waitFor();
  await desk.getByText("已同步", { exact: true }).waitFor();
  await desks.close();
  // here: the copies are said, seen, taken away, put back, and taken away again
  await account(page, /^Maple 支票/);
  await title(page, "流水").waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.getByText("16 笔", { exact: true }).waitFor();
  await page.getByText("有 3 笔重复了：同一份账单导入了两次（比如两台设备都导入了）。").waitFor();
  await page.getByRole("button", { name: "看看重复的" }).click();
  assert.deepEqual(
    (await page.locator(".copy-list li").allInnerTexts()).map((line) => line.replace(/\s+/g, " ")).sort(),
    ["Bakery On Main -$6.75 11 月 10 日", "Bakery On Main -$6.75 11 月 10 日", "Ladder and Nail -$23.10 11 月 12 日"],
  );
  await screen(page, "ledger-twice");
  await page.getByRole("button", { name: "删掉这些重复的" }).click();
  await page.getByText("13 笔", { exact: true }).waitFor();
  assert.equal(await page.getByText(/笔重复了/).count(), 0);
  await page.getByLabel("找一笔（描述或备注里的字，或者金额）").fill("bakery on main");
  await page.getByText("2 笔", { exact: true }).waitFor();
  await page.getByLabel("找一笔（描述或备注里的字，或者金额）").fill("");
  await page.getByRole("button", { name: "撤销" }).click();
  await page.getByText("16 笔", { exact: true }).waitFor();
  await page.getByText("有 3 笔重复了：同一份账单导入了两次（比如两台设备都导入了）。").waitFor();
  await page.getByRole("button", { name: "删掉这些重复的" }).click();
  await page.getByText("13 笔", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  // C23: the home's months go by this device's day, independent of the day the check is run.
  // Date alone is fixed; the security/timer checks above have already finished.
  await page.clock.setFixedTime(new Date("2026-11-28T12:00:00-08:00"));
  await page.goBack();
  await homeTitle(page).waitFor();
  await page.locator(".wallet-card").filter({ hasText: "Maple 支票" }).filter({ hasText: "13 笔交易" }).waitFor({ state: "attached" });
  // The statements in so far tell less than half of November's days, so the home opens on October; November is a press away.
  const shownMonth = page.locator('.months-row button[aria-pressed="true"]');
  assert.match(said(await shownMonth.getAttribute("aria-label")), /^2026 年 10 月，花了 \$/);
  await homeMonth(page, "2026 年 11 月");
  // November's invented lines: 4.50 + 98.00 + 6.75 + 6.75 + 23.10; none is income.
  // The two equal bakery purchases stay two; the second imported copy of the statement was removed.
  const dashboardLive = async (english = false): Promise<void> => {
    assert.equal(await page.locator(".dashboard-amount").innerText(), "$139.10");
    assert.deepEqual(await page.locator(".dashboard-month .overview-totals dd").allInnerTexts(), ["$0.00", "-$139.10"]);
    assert.equal(await page.locator(".dashboard-insights .insight").count(), 0, "five lines are too few for an insight");
    // (the flowers are pictures; each month's button under them says its figure)
    assert.equal(await page.locator(".months-row button").count(), 3, "September to November: the months from the first with a line");
    assert.equal(said(await shownMonth.getAttribute("aria-label")), english ? "Nov 2026, $139.10 spent" : "2026 年 11 月，花了 $139.10");
    for (const bar of await page.locator(".months-row button").all()) assert.ok((await bar.boundingBox())!.height >= 44);
    const went = page.locator(".dashboard-spend .spend-row");
    assert.equal(await went.count(), 1);
    assert.match(await went.innerText(), english ? /Uncategorized\s+\$139\.10 · 100%/ : /未分类\s+\$139\.10 · 100%/);
  };
  await dashboardLive();
  await screen(page, "home-dashboard");
  await railLanguage(page, "English");
  await dashboardLive(true);
  await screen(page, "home-dashboard-en");
  await railLanguage(page, "中文");
  // C48: the home's one press opens November's five unsorted lines, with the exact figure on the row.
  // A statement may already contain later dates of this month: the category row and ledger both count them.
  await page.clock.setFixedTime(new Date("2026-11-10T12:00:00-08:00"));
  await place(page, "流水");
  await page.goBack();
  await homeTitle(page).waitFor();
  const homeSpend = page.locator("button.spend-pick");
  assert.ok((await homeSpend.boundingBox())!.height >= 44);
  assert.equal(await homeSpend.locator(".chevron").count(), 1);
  assert.ok(await homeSpend.getAttribute("aria-describedby"));
  // C67: record even a transition that starts and finishes between two Playwright polls.
  // Check the source before it disappears, and the live heading once the lazy screen has drawn.
  await until(page, '!document.documentElement.className.includes("moving-")', "home at rest");
  // The fixed rail can leave us partway down the page. Take keyboard control
  // from Back's scroll restoration before centring the category for this push.
  await page.keyboard.press("Home");
  await until(page, "scrollY === 0", "keyboard reached the top of the home screen");
  const spendTop = await homeSpend.evaluate((el) => {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "center" });
    return scrollY;
  });
  assert.ok(spendTop > 0, "start partway down the home screen");
  await page.evaluate(`(() => {
    const root = document.documentElement;
    const seen = window.__motion = { classes: [], morph: false };
    const observer = new MutationObserver(() => {
      seen.classes.push(...root.classList);
      const label = document.querySelector("button.spend-pick .spend-name");
      if (label && getComputedStyle(label).viewTransitionName === "category") seen.morph = true;
    });
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    observer.observe(document.querySelector("button.spend-pick .spend-name"), { attributes: true });
    seen.stop = () => observer.disconnect();
  })()`);
  const moved = async (kind: "push" | "pop") => {
    await until(page, `__motion.classes.includes("moving-${kind}") && !document.documentElement.classList.contains("moving-${kind}")`, `${kind} applied and cleared`);
    await until(page, 'document.activeElement?.matches("main h1")', `${kind} focused the heading`);
    assert.equal(await page.locator("[data-morph]").count(), 0, "transition names cleared");
  };
  await homeSpend.press("Enter");
  await title(page, "流水").waitFor();
  await page.locator(".ledger-only-amount").getByText("$139.10", { exact: true }).waitFor();
  await moved("push");
  assert.ok(await page.evaluate("!document.startViewTransition || __motion.morph"), "the category title joins the push");
  assert.equal(await page.locator("#ledger-count").innerText(), "5 笔");
  await screen(page, "home-category-lines");
  await page.goBack();
  await homeTitle(page).waitFor();
  await moved("pop");
  await until(page, `Math.abs(scrollY - ${spendTop}) < 1`, `Back restored the category row's position to ${spendTop}`);
  await page.evaluate("__motion.stop(); delete window.__motion");
  // The English name and description expose the same action and the same total/count.
  await railLanguage(page, "English");
  assert.equal(await homeSpend.getAttribute("aria-pressed"), null);
  assert.equal(await homeSpend.getAttribute("aria-describedby").then((id) => page.locator('[id="' + id + '"]').innerText()), "See this category's transactions for this month, and change their categories.");
  // Reduced motion must stay still throughout the change, not just on its last frame.
  await reduceMotion(page);
  await page.evaluate(`(() => {
    const seen = window.__motion = { shifted: false, faded: false };
    const sample = () => {
      for (const { effect } of document.getAnimations()) {
        if (!effect) continue;
        const frames = effect.getKeyframes();
        const changes = key => new Set(frames.map(f => f[key])).size > 1;
        if (["translate", "transform", "scale"].some(changes)) seen.shifted = true;
        if (changes("opacity")) seen.faded = true;
      }
      seen.frame = requestAnimationFrame(sample);
    };
    sample();
  })()`);
  await homeSpend.click();
  await title(page, "Transactions").waitFor();
  assert.equal(await page.locator(".ledger-only-amount").innerText(), "$139.10");
  assert.equal(await page.locator("#ledger-count").innerText(), "5 transactions");
  await until(page, '__motion.faded && !document.documentElement.className.includes("moving-")', "reduced-motion fade");
  assert.equal(await page.evaluate("cancelAnimationFrame(__motion.frame); __motion.shifted"), false, "reduced motion: no translation or scaling");
  await page.evaluate("delete window.__motion");
  await page.goBack();
  await homeTitle(page).waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await railLanguage(page, "中文");
  await page.clock.setFixedTime(new Date("2026-11-28T12:00:00-08:00"));
  // ---- C24: budgets. None yet: the home says so and offers to set them.
  const plans = page.locator(".dashboard-plans");
  await plans.getByText("给几类开销定个数，这里就能看出这个月花到哪了。", { exact: true }).waitFor();
  await plans.getByRole("button", { name: "定预算", exact: true }).click();
  await title(page, "预算").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "budgets");
  await page.getByText("已同步", { exact: true }).waitFor();
  // October's one fee ($4.00, filed by hand above). Nothing tells of the months before October: it is told as October's,
  // and not as an average over months that nobody knows.
  const feesRow = page.locator(".budget-row").filter({ hasText: "手续费和利息" });
  await feesRow.getByText("10 月花了 $4.00", { exact: true }).waitFor();
  await feesRow.getByText("定预算", { exact: true }).waitFor();
  await feesRow.click();
  assert.equal(await feesRow.getAttribute("aria-expanded"), "true");
  await page.getByRole("button", { name: "照 10 月的 $4.00", exact: true }).click();
  assert.equal(await page.getByLabel("手续费和利息每月预算", { exact: true }).inputValue(), "4.00");
  // C48: the editor still edits; the separate quiet action opens this month's lines (none for fees in November).
  await page.getByLabel("手续费和利息每月预算", { exact: true }).fill("2.50");
  await page.getByRole("button", { name: /^看这个月的每一笔/ }).click();
  await title(page, "流水").waitFor();
  assert.equal(await page.locator(".ledger-only-amount").innerText(), "$0.00");
  assert.equal(await page.locator(".line-head").count(), 0);
  await page.getByText("这个月这一类没有交易了。", { exact: true }).waitFor();
  await page.goBack();
  await title(page, "预算").waitFor();
  assert.equal(await feesRow.getAttribute("aria-expanded"), "true");
  assert.equal(await page.getByLabel("手续费和利息每月预算", { exact: true }).inputValue(), "2.50", "a draft budget was lost on return");
  // Positive spending as well: keep an unsaved budget while opening October's one fee and returning.
  await page.clock.setFixedTime(new Date("2026-10-31T12:00:00-07:00"));
  await page.getByLabel("手续费和利息每月预算", { exact: true }).fill("2.75");
  await page.locator(".budget-lines").getByText("整月净支出 $4.00", { exact: true }).waitFor();
  await page.getByRole("button", { name: /^看这个月的每一笔/ }).click();
  await title(page, "流水").waitFor();
  await page.locator(".ledger-only").getByText("2026 年 10 月", { exact: true }).waitFor();
  assert.equal(await page.locator(".ledger-only-amount").innerText(), "$4.00");
  assert.equal(await page.locator("#ledger-count").innerText(), "1 笔");
  await screen(page, "budget-category-lines");
  await page.goBack();
  await title(page, "预算").waitFor();
  assert.equal(await page.getByLabel("手续费和利息每月预算", { exact: true }).inputValue(), "2.75");
  await page.clock.setFixedTime(new Date("2026-11-28T12:00:00-08:00"));
  await page.getByLabel("手续费和利息每月预算", { exact: true }).fill("2.50");
  await railLanguage(page, "English");
  await page.getByRole("button", { name: /^See this month's transactions/ }).waitFor();
  await screen(page, "budget-edit-en");
  await railLanguage(page, "中文");
  await page.getByRole("button", { name: "照 10 月的 $4.00", exact: true }).click();
  await screen(page, "budget-edit");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await feesRow.getByText("花了 $0.00，预算 $4.00", { exact: true }).waitFor();
  assert.equal(await feesRow.getAttribute("aria-expanded"), "false");
  await page.getByText("已同步", { exact: true }).waitFor();
  // C66: no education spending. Setting a budget moves it out of the folded group even at zero spent.
  const otherCategories = page.getByRole("button", { name: /^还有 \d+ 类那时候没花钱$/ });
  const education = page.locator(".budget-row").filter({ hasText: "教育" });
  assert.equal(await otherCategories.getAttribute("aria-expanded"), "false");
  assert.equal(await education.count(), 0);
  const inactive = Number(/\d+/.exec(await otherCategories.innerText())![0]);
  await otherCategories.click();
  assert.equal(await page.locator("#budget-others .budget-row").count(), inactive);
  await education.click();
  await page.getByLabel("教育每月预算", { exact: true }).fill("25");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await education.getByText("花了 $0.00，预算 $25.00", { exact: true }).waitFor();
  await otherCategories.click();
  assert.equal(await otherCategories.getAttribute("aria-expanded"), "false");
  assert.ok(await education.isVisible());
  await education.click();
  await page.getByRole("button", { name: "删掉这个预算", exact: true }).click();
  await page.getByText("已同步", { exact: true }).waitFor();
  await otherCategories.click();
  assert.equal(await education.count(), 0);
  // Eating out has spending. A wrong amount says why and writes nothing.
  const diningRow = page.locator(".budget-row").filter({ hasText: "外食" });
  await diningRow.click();
  const diningAmount = page.getByLabel("外食每月预算", { exact: true });
  const beforeWrong = times("sync/push");
  for (const wrong of ["0", "-5", "abc"]) {
    await diningAmount.fill(wrong);
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await page.getByText("金额要大于 0，比如 400 或 400.50", { exact: true }).waitFor();
    assert.equal(await diningAmount.getAttribute("aria-invalid"), "true");
    // (each time, the focus goes to the field, so the error is read again)
    await until(page, `document.activeElement?.getAttribute("aria-invalid") === "true"`, "the focus on the wrong amount");
    await page.getByRole("button", { name: "保存", exact: true }).focus();
  }
  assert.equal(times("sync/push"), beforeWrong, "a wrong amount writes nothing");
  await diningAmount.fill("400");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await diningRow.getByText("花了 $0.00，预算 $400.00", { exact: true }).waitFor();
  // the closed editor gives the focus back to its row
  await until(page, `document.activeElement?.classList.contains("budget-row") && document.activeElement.textContent.includes("外食")`, "the focus back on the row");
  await page.getByText("已同步", { exact: true }).waitFor();
  // changed; then the fee's budget removed (its row stays: it has a usual)
  await diningRow.click();
  assert.equal(await diningAmount.inputValue(), "400.00");
  await diningAmount.fill("300");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await diningRow.getByText("花了 $0.00，预算 $300.00", { exact: true }).waitFor();
  await feesRow.click();
  await page.getByRole("button", { name: "删掉这个预算", exact: true }).click();
  await feesRow.getByText("定预算", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await screen(page, "budgets");
  await railLanguage(page, "English");
  await title(page, "Budgets").waitFor();
  await page.getByRole("button", { name: /^\d+ more with no spending in that time$/ }).waitFor();
  await page.locator(".budget-row").filter({ hasText: "Eating out" }).getByText("$0.00 of $300.00", { exact: true }).waitFor();
  await page.locator(".budget-row").filter({ hasText: "Fees and interest" }).getByText("$4.00 in October", { exact: true }).waitFor();
  await screen(page, "budgets-en");
  await railLanguage(page, "中文");
  await page.goBack();
  await homeTitle(page).waitFor();
  // On the home: nothing eaten out in November ($139.10 is all uncategorized), all of it left: one ring, its figures said.
  const diningPlan = plans.locator(".plan").filter({ hasText: "外食" });
  await diningPlan.getByText("剩 $300.00", { exact: true }).waitFor();
  await diningPlan.getByText("花了 $0.00，预算 $300.00", { exact: true }).waitFor({ state: "attached" });
  assert.equal(await plans.locator(".plan").count(), 1);
  assert.ok((await diningPlan.boundingBox())!.height >= 48);
  await screen(page, "home-budgets");
  // ---- C28: savings goals. None yet: the home offers to set one.
  await plans.getByRole("button", { name: "定目标", exact: true }).click();
  await title(page, "目标").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "goals");
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.getByText("还没有目标。", { exact: true }).waitFor();
  const newGoal = page.getByRole("button", { name: "新目标", exact: true });
  await newGoal.click();
  await page.getByRole("heading", { name: "新目标", exact: true }).waitFor();
  const goalName = page.getByLabel("叫它什么", { exact: true });
  const goalAmount = page.getByLabel("目标金额", { exact: true });
  // Cedar 支票's statement (bankV1) closes at $1,234.56 on October 31.
  await page.getByLabel("存在哪个账户", { exact: true }).selectOption({ label: "Cedar 支票" });
  await page.getByLabel("到哪天（可以不填）", { exact: true }).fill("2027-03-31");
  const beforeWrongGoal = times("sync/push");
  // a wrong name (nothing but spaces), then wrong amounts: each says why beside its field and writes nothing
  await goalName.fill("   ");
  await goalAmount.fill("3000");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.getByText("名字要有 1 到 60 个字", { exact: true }).waitFor();
  assert.equal(await goalName.getAttribute("aria-invalid"), "true");
  await until(page, `document.activeElement?.id === "goal-new-name"`, "the focus on the wrong name");
  await goalName.fill("旅行基金");
  for (const wrong of ["0", "-5", "abc"]) {
    await goalAmount.fill(wrong);
    await page.getByRole("button", { name: "保存", exact: true }).click();
    await page.getByText("金额要大于 0，比如 15000 或 15000.50", { exact: true }).waitFor();
    assert.equal(await goalAmount.getAttribute("aria-invalid"), "true");
    await until(page, `document.activeElement?.id === "goal-new-amount"`, "the focus on the wrong amount");
    await page.getByRole("button", { name: "保存", exact: true }).focus();
  }
  assert.equal(times("sync/push"), beforeWrongGoal, "a wrong goal writes nothing");
  await goalAmount.fill("3000");
  await screen(page, "goal-edit");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  const tripRow = page.locator(".goal-row").filter({ hasText: "旅行基金" });
  // (how much is saved, from the account's latest statement, before the amount to reach; beside it its plant, as far grown: Goals.tsx)
  await tripRow.getByText(/^(存了 .+，目标 )?\$3,000\.00$/).waitFor();
  await tripRow.locator(".goal-share").getByText("41%", { exact: true }).waitFor();
  await page.locator(".goal-garden > canvas").waitFor();
  await tripRow.getByText("Cedar 支票 · 到 2027 年 3 月 31 日", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  // changed: the amount; the closed editor gives the focus back to its row
  await tripRow.click();
  assert.equal(await tripRow.getAttribute("aria-expanded"), "true");
  assert.equal(await goalName.inputValue(), "旅行基金");
  assert.equal(await goalAmount.inputValue(), "3000.00");
  await goalAmount.fill("2000");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await tripRow.getByText(/^(存了 .+，目标 )?\$2,000\.00$/).waitFor();
  await tripRow.locator(".goal-share").getByText("61%", { exact: true }).waitFor();
  assert.equal(await tripRow.getAttribute("aria-expanded"), "false");
  await until(page, `document.activeElement?.classList.contains("goal-row") && document.activeElement.textContent.includes("旅行基金")`, "the focus back on the goal's row");
  await page.getByText("已同步", { exact: true }).waitFor();
  // a second goal, with no day, then removed
  await newGoal.click();
  await goalName.fill("换电脑");
  await goalAmount.fill("800");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  const laptopRow = page.locator(".goal-row").filter({ hasText: "换电脑" });
  await laptopRow.getByText(/^(存了 .+，目标 )?\$800\.00$/).waitFor();
  assert.equal(await page.locator(".goal-row").count(), 2);
  await laptopRow.click();
  await page.getByRole("button", { name: "删掉这个目标", exact: true }).click();
  await laptopRow.waitFor({ state: "detached" });
  assert.equal(await page.locator(".goal-row").count(), 1);
  await page.getByText("已同步", { exact: true }).waitFor();
  await screen(page, "goals");
  await railLanguage(page, "English");
  await title(page, "Goals").waitFor();
  await page.locator(".goal-row").filter({ hasText: "旅行基金" }).getByText("Cedar 支票 · by March 31, 2027", { exact: true }).waitFor();
  await page.getByRole("button", { name: "New goal", exact: true }).waitFor();
  // $1,234.56 of $2,000.00 as of October 31; $765.44 over the five month-ends to March 31 is $153.09 a month (rounded up).
  const travelRow = page.locator(".goal-row").filter({ hasText: "旅行基金" });
  await travelRow.getByText("$765.44 to go, about $153.09 a month", { exact: true }).waitFor();
  await railLanguage(page, "中文");
  await travelRow.getByText("还差 $765.44，每月约存 $153.09", { exact: true }).waitFor();
  await page.goBack();
  await homeTitle(page).waitFor();
  // On the home: its ring, how far it has come, and the figures said.
  const goalWordsOn = async (english = false): Promise<void> => {
    const goal = plans.locator(".plan.goal-plan");
    await goal.getByText("旅行基金", { exact: true }).waitFor();
    assert.equal(await goal.count(), 1);
    await goal.getByText("61%", { exact: true }).waitFor();
    await goal.getByText(english ? "$1,234.56 saved of $2,000.00" : "存了 $1,234.56，目标 $2,000.00", { exact: true }).waitFor({ state: "attached" });
    assert.equal(await plans.locator(".plan").count(), 2, "the budget and the goal, side by side");
  };
  await goalWordsOn();
  await screen(page, "home-goals");
  await railLanguage(page, "English");
  await goalWordsOn(true);
  await railLanguage(page, "中文");
  // ---- C26: nothing exported yet, with lines in the vault: one of the things to do on the home, the least pressing
  // of them, and a press opens the Privacy page; in English too
  const exportReminder = page.locator(".todo .sort-prompt").filter({ hasText: "自己留一份备份" });
  await exportReminder.getByText("还没导出过。导出一份，自己存好。", { exact: true }).waitFor();
  assert.equal(await exportReminder.count(), 1);
  assert.ok((await exportReminder.boundingBox())!.height >= 48);
  assert.ok(await exportReminder.evaluate((el) => el.parentElement!.lastElementChild === el), "after what is more pressing");
  await railLanguage(page, "English");
  await page.locator(".todo .sort-prompt").filter({ hasText: "Keep a copy of your own" }).getByText("Not exported yet. Keep one somewhere of your own.", { exact: true }).waitFor();
  await railLanguage(page, "中文");
  await screen(page, "home-export-reminder");
  await exportReminder.click();
  await title(page, "隐私和数据").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "privacy");
  // on a phone's bar, "more" is the current place while one of the places it opens is open (Nav.tsx)
  assert.equal(await page.locator(".nav .nav-more").getAttribute("aria-current"), "true");
  assert.equal(await page.locator(".nav [aria-current]").count(), 2, "more on the bar, privacy on the rail (each hidden in turn)");
  await page.goBack();
  await homeTitle(page).waitFor();

  // ---- C18: the overview reads the same vault without changing it. November is the latest month (LATER_CSV and
  // TWICE_CSV); October's fees are the one MONTHLY FEE of -$4.00 in bankV1(), initially dictionary-filed,
  // then confirmed by hand above in Cedar 支票.
  // The other imports have no fees category or rules. Undo removed the offered TIM HORTONS rule and the manual line.
  let beforeOverview = times("sync/push");
  await place(page, "看板");
  await title(page, "看板").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "overview");
  await page.getByText("已同步", { exact: true }).waitFor();
  const overviewMonth = page.getByLabel("月份", { exact: true });
  // (it opens on the month the home does: of November's days too few are known yet)
  assert.equal(await overviewMonth.inputValue(), "2026-10");
  await overviewMonth.selectOption("2026-11");
  assert.equal(said(await overviewMonth.locator("option:checked").innerText()), "2026 年 11 月");
  await overviewMonth.selectOption("2026-10");
  assert.equal(said(await overviewMonth.locator("option:checked").innerText()), "2026 年 10 月");
  // the month's spending leads (how it stands against the month before is the home's own sentence: checked in the demo,
  // below); the months can be stepped through one at a time
  assert.match(await page.locator(".overview-hero-amount").innerText(), /^\$[\d,]+\.\d\d$/);
  await page.getByRole("button", { name: "上个月", exact: true }).click();
  assert.equal(await overviewMonth.inputValue(), "2026-09");
  await page.getByRole("button", { name: "下个月", exact: true }).click();
  assert.equal(await overviewMonth.inputValue(), "2026-10");
  const feeShare = page.locator(".chart-list .spend-item").filter({ hasText: "手续费和利息" });
  assert.match(await feeShare.innerText(), /(^|[^+\-$])\$4\.00 · /); // how much, with no plus sign
  // (every month's figures are folded under the bars)
  const flow = page.getByRole("table", { name: "这几个月", exact: true });
  const openFlow = async (): Promise<void> => {
    if (!(await flow.isVisible())) await page.locator(".overview-flow-panel summary").click();
    await flow.waitFor();
  };
  await openFlow();
  await flow.getByRole("rowheader", { name: "2026 年 10 月", exact: true }).waitFor();
  // Language changes keep the selected month; UTC month formatting cannot shift it to the previous day locally.
  await railLanguage(page, "English");
  assert.equal(await page.getByLabel("Month", { exact: true }).locator("option:checked").innerText(), "October 2026");
  await page.getByRole("table", { name: "Month by month", exact: true }).waitFor();
  await railLanguage(page, "中文");
  await screen(page, "overview"); // also runs axe and the 390px overflow check
  assert.equal(times("sync/push"), beforeOverview, "viewing the overview must not change any records");
  // Keep the mouse off the ring: a resize can move a slice under it. Reached with the keys, a line lights its part.
  await page.mouse.move(0, 0);
  const feeRow = page.locator(".chart-list .spend-pick").filter({ hasText: "手续费和利息" });
  await feeRow.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await page.locator(".chart-ring-total").getByText("手续费和利息", { exact: true }).waitFor();
  assert.equal(await feeRow.getAttribute("aria-describedby") !== null, true, "the line does not say it opens");
  // ---- one press on a line opens its category's lines of the month shown, as on the home (Steve, 2026-12-12: the
  // lines behind a figure; one press since 2026-12-21): October's one fee, under the category's name, the month and what it comes to; filed elsewhere there, it stays in view and the
  // total follows; undone, it counts again; then all the lines, and back to the overview at the month it showed
  await feeRow.press("Enter");
  await title(page, "流水").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "ledger");
  const only = page.locator(".ledger-only");
  await only.getByRole("heading").getByText("手续费和利息", { exact: true }).waitFor();
  await only.getByText("2026 年 10 月", { exact: true }).waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), "$4.00");
  assert.equal(await page.locator("#ledger-count").innerText(), "1 笔");
  await page.getByText("已同步", { exact: true }).waitFor();
  await screen(page, "ledger-share");
  // a page loaded again on this step (a phone does that to a tab left behind) keeps the category and its month
  await page.reload();
  await title(page, "流水").waitFor();
  await only.getByText("2026 年 10 月", { exact: true }).waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), "$4.00");
  await page.getByText("已同步", { exact: true }).waitFor();
  const feeLine = page.locator("button.line-head").filter({ hasText: "MONTHLY FEE" });
  await feeLine.click();
  await category(page, "其他支出");
  await page.getByText("分到了「其他支出」。").waitFor();
  await only.locator(".ledger-only-amount").filter({ hasText: /^\$0\.00$/ }).waitFor();
  assert.equal(await feeLine.count(), 1, "the line filed elsewhere jumped out of view");
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await only.locator(".ledger-only-amount").filter({ hasText: /^\$4\.00$/ }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await only.getByRole("button", { name: "看全部流水", exact: true }).click();
  assert.equal(await page.locator(".ledger-only").count(), 0);
  assert.notEqual(await page.locator("#ledger-count").innerText(), "1 笔", "all the lines are not back");
  await page.goBack();
  await title(page, "看板").waitFor();
  assert.equal(await overviewMonth.inputValue(), "2026-10", "coming back, the overview forgot its month");
  // C51: one press opens a line of income, with its total and count; reload and Back keep its kind and month.
  const incomeRow = page.locator(".overview-shares .spend-pick").first();
  await incomeRow.waitFor();
  const incomeCategory = await incomeRow.locator(".spend-name").innerText();
  const incomeAmount = (await incomeRow.locator(".spend-amount").innerText()).split(" · ")[0]!;
  assert.equal(await incomeRow.locator(".chevron").count(), 1);
  assert.ok((await incomeRow.boundingBox())!.height >= 44);
  assert.equal(await incomeRow.getAttribute("aria-pressed"), null);
  assert.equal(await page.locator("#" + await incomeRow.getAttribute("aria-describedby")).innerText(), "看这一类这个月的每一笔，也能重新分类。");
  await incomeRow.click();
  await title(page, "流水").waitFor();
  await only.getByText(incomeCategory, { exact: true }).waitFor();
  await only.getByText("2026 年 10 月", { exact: true }).waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), incomeAmount);
  const incomeCount = await page.locator("button.line-head").count();
  assert.ok(incomeCount > 0);
  assert.equal(await page.locator("#ledger-count").innerText(), incomeCount + " 笔");
  assert.equal(await page.evaluate("history.state.share.kind"), "income");
  await page.getByText("已同步", { exact: true }).waitFor();
  await screen(page, "ledger-income");
  await page.reload();
  await title(page, "流水").waitFor();
  await only.getByText(incomeCategory, { exact: true }).waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), incomeAmount);
  assert.equal(await page.locator("#ledger-count").innerText(), incomeCount + " 笔");
  await page.locator("button.line-head").first().click();
  await category(page, "其他收入");
  await page.getByText("分到了「其他收入」。").waitFor();
  assert.equal(await page.locator("button.line-head").count(), incomeCount);
  assert.notEqual(await only.locator(".ledger-only-amount").innerText(), incomeAmount);
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await only.locator(".ledger-only-amount").filter({ hasText: incomeAmount }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.goBack();
  await title(page, "看板").waitFor();
  assert.equal(await overviewMonth.inputValue(), "2026-10");
  await railLanguage(page, "English");
  const incomeEnglish = page.locator(".overview-shares .spend-pick").first();
  assert.equal(await page.locator("#" + await incomeEnglish.getAttribute("aria-describedby")).innerText(), "See this category's transactions for this month, and change their categories.");
  await incomeEnglish.focus();
  await incomeEnglish.press("Enter");
  await title(page, "Transactions").waitFor();
  await only.getByText("October 2026", { exact: true }).waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), incomeAmount);
  assert.equal(await page.locator("#ledger-count").innerText(), incomeCount === 1 ? "1 transaction" : incomeCount + " transactions");
  await page.goBack();
  await title(page, "Overview").waitFor();
  await railLanguage(page, "中文");
  assert.equal(await overviewMonth.inputValue(), "2026-10");
  // (filed and put back: the same records, sent again; reading what follows must send nothing more)
  beforeOverview = times("sync/push");
  // ---- a month gone by, told (Review.tsx): October, from the overview's button (a month still going has none); its
  // cover, where the money went and its days, none of them today; reading it changes nothing either
  await page.getByRole("button", { name: "看 10 月的小结", exact: true }).click();
  await title(page, "月度小结").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "review");
  assert.equal(await page.getByLabel("月份", { exact: true }).inputValue(), "2026-10");
  await page.getByText("10 月花了", { exact: true }).waitFor();
  await page.getByRole("heading", { name: "钱都去哪了", exact: true }).waitFor();
  await page.getByRole("heading", { name: "和平时不一样的", exact: true }).waitFor();
  await page.getByRole("heading", { name: "这个月的日子", exact: true }).waitFor();
  assert.equal(await page.locator(".rhythm .is-today").count(), 0, "a month gone by has a day marked as today");
  const stillDays = page.locator(".review-facts > div").filter({ hasText: "一分没花" });
  await stillDays.getByText(/^\d+ 天$/).waitFor();
  // C48: choose another review month before drilling down; return must keep that month.
  await page.getByLabel("月份", { exact: true }).selectOption("2026-09");
  const septemberShare = page.locator("button.spend-pick").first();
  const septemberAmount = (await septemberShare.locator(".spend-amount").innerText()).split(" · ")[0];
  await septemberShare.press("Enter");
  await title(page, "流水").waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), septemberAmount);
  await only.getByText("2026 年 9 月", { exact: true }).waitFor();
  assert.ok(await page.locator(".line-head").count() > 0);
  await page.goBack();
  await title(page, "月度小结").waitFor();
  assert.equal(await page.getByLabel("月份", { exact: true }).inputValue(), "2026-09", "coming back reset the chosen review month");
  await page.getByLabel("月份", { exact: true }).selectOption("2026-10");
  const reviewShare = page.locator("button.spend-pick").first();
  const reviewAmount = (await reviewShare.locator(".spend-amount").innerText()).split(" · ")[0];
  const reviewCategory = await reviewShare.locator(".spend-name").innerText();
  await reviewShare.click();
  await title(page, "流水").waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), reviewAmount);
  await only.getByRole("heading").getByText(reviewCategory, { exact: true }).waitFor();
  const reviewCount = await page.locator(".line-head").count();
  assert.ok(reviewCount > 0);
  assert.equal(await page.locator("#ledger-count").innerText(), `${reviewCount} 笔`);
  await only.getByText("2026 年 10 月", { exact: true }).waitFor();
  await screen(page, "review-category-lines");
  await page.goBack();
  await title(page, "月度小结").waitFor();
  assert.equal(await page.getByLabel("月份", { exact: true }).inputValue(), "2026-10");
  await screen(page, "review");
  await page.getByRole("button", { name: "好了", exact: true }).click();
  await title(page, "看板").waitFor();
  assert.equal(await overviewMonth.inputValue(), "2026-10", "coming back from the review, the overview forgot its month");
  await overviewMonth.selectOption("2026-11");
  await page.getByRole("button", { name: /的小结$/ }).waitFor({ state: "detached" });
  assert.equal(await page.getByRole("button", { name: /的小结$/ }).count(), 0, "the month still going offers a review");
  assert.equal(times("sync/push"), beforeOverview, "reading a month's review must not change any records");
  // ---- C31: the year's report, from the overview's button. Its figures are the overview's, month by month.
  await overviewMonth.selectOption("2026-11"); // (the months shown run up to the one chosen)
  await openFlow();
  await flow.getByRole("rowheader", { name: "2026 年 11 月", exact: true }).waitFor();
  // every month the overview shows, by its number: [money in, money out]
  const flowRows = await flow.locator("tbody tr").evaluateAll((rows) => rows.map((row) => [...row.children].map((cell) => (cell as HTMLElement).innerText)));
  const flowByMonth = new Map(flowRows.map(([month, money, spent]) => [Number(/(\d+) 月/.exec(said(month!))![1]), [money!, spent!]]));
  assert.ok(flowByMonth.has(10) && flowByMonth.has(11));
  const reportButton = page.getByRole("button", { name: "年度报告", exact: true });
  assert.ok((await reportButton.boundingBox())!.height >= 44);
  await reportButton.click();
  await title(page, "年度报告").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "report");
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.equal(times("sync/push"), beforeOverview, "viewing the report must not change any records");
  const reportYear = page.getByLabel("年份", { exact: true });
  await until(page, 'document.querySelector("#report-year")?.value === "2026"', "report year");
  assert.deepEqual(await reportYear.locator("option").allInnerTexts(), ["2026"]); // (this vault's lines are all of 2026)
  await reportYear.selectOption("2026");
  // on a phone the year is told first, its table folded under it
  const yearTable = page.getByRole("table", { name: "2026 年 · CAD", exact: true });
  assert.equal(await yearTable.count(), 0, "the whole table is folded at first");
  await screen(page, "report-year");
  await wholeTable(page);
  await yearTable.waitFor();
  // (the year is still running: it goes as far as this month, November, and then its total)
  const ran = 11;
  assert.deepEqual((await yearTable.locator("thead th").allInnerTexts()).map(said), ["分类", ...Array.from({ length: ran }, (_, i) => `${i + 1} 月`), "全年"]);
  // money in, out and left over first; then income by category, then spending by category
  const reportRow = (name: string) => yearTable.locator("tr").filter({ has: page.getByRole("rowheader", { name, exact: true }) }).locator("td");
  assert.deepEqual((await yearTable.locator("tbody tr th").allInnerTexts()).slice(0, 4), ["收入", "支出", "结余", "收入，按分类"]);
  // (a month whose statements do not say what came in has a dash there)
  const dollars = (text: string): number => text === "–" ? 0 : Math.round(Number(text.replace(/[$,+]/g, "").replace("−", "-")) * 100);
  const yearIn = await reportRow("收入").allInnerTexts(), yearOut = await reportRow("支出").allInnerTexts();
  assert.equal(yearIn.length, ran + 1);
  for (const [month, [money, spent]] of flowByMonth) assert.deepEqual([yearIn[month - 1], yearOut[month - 1]], [money, spent], `month ${month}: the overview's figures`);
  assert.deepEqual([yearIn[0], yearOut[0]], ["$0.00", "$0.00"]); // (nothing in January)
  for (const row of [yearIn, yearOut]) assert.equal(dollars(row[ran]!), row.slice(0, ran).reduce((sum, cell) => sum + dollars(cell), 0), "the year is the sum of its months");
  assert.equal((await reportRow("手续费和利息").allInnerTexts())[9], "$4.00");
  // the year at a glance above the table: the same totals, and the month most was spent in is the table's
  const glance = page.locator(".report-currency .glance").first();
  assert.deepEqual((await glance.locator(".glance-totals dd").allInnerTexts()).slice(0, 2), [yearIn[ran], yearOut[ran]]);
  const mostMonth = yearOut.slice(0, ran).reduce((best, cell, i, all) => (dollars(cell) > dollars(all[best]!) ? i : best), 0);
  await glance.getByText(new RegExp(`^花得最多：${mostMonth + 1}\\s月，${yearOut[mostMonth]!.replace(/[$.]/g, "\\$&")}$`)).waitFor();
  await glance.getByText(/^最大的一类：.+（\d+%）$/).waitFor();
  // a month picked from the bars is told in the year's place: with the keys, and with a press on its column
  const bars = glance.getByRole("slider");
  await bars.focus();
  await bars.press("Home");
  for (let i = 0; i < 9; i++) await bars.press("ArrowRight");
  await glance.getByText(/^2026\s年\s10\s月(留下|多花)了$/).waitFor();
  assert.deepEqual(await glance.locator(".glance-totals dd").allInnerTexts(), [yearIn[9], yearOut[9]]);
  await glance.getByRole("button", { name: "看 10 月的小结", exact: true }).waitFor();
  await bars.press("Escape");
  await glance.getByText("2026 年花了", { exact: true }).waitFor(); // (September's statement says nothing of what came in)
  const barsBox = (await bars.boundingBox())!;
  await page.mouse.click(barsBox.x + barsBox.width * 10.5 / 12, barsBox.y + barsBox.height / 2);
  assert.deepEqual(await glance.locator(".glance-totals dd").allInnerTexts(), [yearIn[10], yearOut[10]]);
  assert.equal(await glance.getByRole("button", { name: /的小结$/ }).count(), 0, "the month still going has no review");
  await glance.getByRole("button", { name: "看全年", exact: true }).click();
  assert.deepEqual(await glance.locator(".glance-totals dd").allInnerTexts(), [yearIn[ran], yearOut[ran]]);
  // a category's line opens its months in figures; one of them opens its lines, and Back finds it open again
  const feeYear = page.locator(".year-line").filter({ hasText: "手续费和利息" });
  assert.match(await feeYear.locator(".spend-amount").innerText(), /^\$4\.00 · /);
  await feeYear.click();
  const feeOctober = page.locator(".year-months").getByRole("button", { name: "看 2026 年 10 月「手续费和利息」的流水，$4.00", exact: true });
  assert.ok((await feeOctober.boundingBox())!.height >= 48);
  await feeOctober.click();
  await title(page, "流水").waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), "$4.00");
  await page.goBack();
  await title(page, "年度报告").waitFor();
  await feeOctober.waitFor();
  assert.equal(await feeYear.getAttribute("aria-expanded"), "true");
  await feeYear.click();
  // C72: the explanation is optional. Neither Escape nor browser Back should leave the year.
  const aboutReport = page.locator(".hero-head .info-button");
  const aboutBox = (await aboutReport.boundingBox())!;
  assert.ok(aboutBox.width >= 48 && aboutBox.height >= 48);
  const method = page.getByRole("dialog", { name: "这张表怎么算", exact: true });
  for (const close of ["Escape", "Back"]) {
    assert.equal(await aboutReport.getAttribute("aria-expanded"), "false");
    await aboutReport.press("Enter");
    await method.getByText("自己账户之间转的钱不算收入和支出", { exact: false }).waitFor();
    assert.equal(await aboutReport.getAttribute("aria-expanded"), "true");
    assert.ok(await method.evaluate((el) => el.contains(document.activeElement)));
    if (close === "Escape") {
      await screen(page, "report-help");
      await page.keyboard.press("Escape");
    } else await page.goBack();
    await method.waitFor({ state: "hidden" });
    await until(page, 'document.activeElement?.matches(".hero-head .info-button[aria-expanded=false]")', "help returns focus");
    assert.equal(await page.evaluate("history.state?.moneylens"), "report");
    assert.equal(await reportYear.inputValue(), "2026");
  }
  console.log("C72: compact standalone bar, both languages in More, scrolling title, and help via keyboard and Back passed");
  // the table is wider than the phone: it scrolls in its panel (screen() checks the page does not)
  assert.ok(await page.locator(".report-wrap").first().evaluate((el) => el.scrollWidth > el.clientWidth), "the table scrolls inside its panel");
  // C52: nonzero category cells open that month; sum rows, zero cells and yearly totals stay plain.
  assert.equal(await yearTable.locator(".report-sums button").count(), 0);
  assert.equal(await yearTable.locator(".report-zero button, .report-total button").count(), 0);
  for (const rowName of ["工资", "手续费和利息"]) {
    const cell = reportRow(rowName).nth(9).locator("button.report-cell");
    const amount = await cell.innerText();
    assert.ok((await cell.boundingBox())!.height >= 44);
    assert.match(said(await cell.getAttribute("aria-label")), /2026 年 10 月/);
    await cell.press("Enter");
    await title(page, "流水").waitFor();
    await only.getByRole("heading").getByText(rowName, { exact: true }).waitFor();
    await only.getByText("2026 年 10 月", { exact: true }).waitFor();
    assert.equal(await only.locator(".ledger-only-amount").innerText(), amount);
    if (rowName === "工资") {
      assert.equal(await page.evaluate("history.state.share.kind"), "income");
      await page.reload();
      await title(page, "流水").waitFor();
      await only.getByRole("heading").getByText(rowName, { exact: true }).waitFor();
    }
    await screen(page, rowName === "工资" ? "report-income-lines" : "report-spending-lines");
    await page.goBack();
    await title(page, "年度报告").waitFor();
    await yearTable.waitFor();
    assert.equal(await reportYear.inputValue(), "2026");
  }
  // C34: only a past month with lines opens its review; November is still going, and December is not there yet.
  const octoberReview = yearTable.getByRole("button", { name: "看 10 月的小结", exact: true });
  assert.ok((await octoberReview.boundingBox())!.height >= 44);
  for (const i of [0, 10, 11]) assert.equal(await yearTable.locator("thead th").nth(i + 1).getByRole("button").count(), 0);
  await octoberReview.click();
  await title(page, "月度小结").waitFor();
  assert.equal(await page.getByLabel("月份", { exact: true }).inputValue(), "2026-10");
  // The cover's accessible title names the month that was pressed, including its year.
  await page.getByRole("article", { name: "2026 年 10 月", exact: true }).waitFor();
  await screen(page, "report-month-review");
  await page.getByRole("button", { name: "好了", exact: true }).click();
  await title(page, "年度报告").waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "report");
  assert.equal(times("sync/push"), beforeOverview, "opening a review from the report changes no records");
  // printed, the page is the table alone
  await page.emulateMedia({ media: "print" });
  assert.equal(await yearTable.getByRole("button").count(), 0, "printed month headings are plain text");
  assert.equal(said(await yearTable.locator("thead th").nth(10).innerText()), "10 月");
  for (const hidden of [title(page, "年度报告"), page.locator(".bar"), reportYear, page.getByRole("button", { name: "导出这一年（CSV）", exact: true }), page.getByRole("button", { name: "返回", exact: true })]) assert.equal(await hidden.isVisible(), false);
  await yearTable.getByRole("rowheader", { name: "收入", exact: true }).waitFor({ state: "visible" });
  assert.equal(await page.locator(".report-wrap").first().evaluate((el) => getComputedStyle(el).overflowX), "visible", "printed, the table does not scroll: it all goes on the paper");
  assert.equal(await page.getByText("自己账户之间转的钱不算收入和支出", { exact: false }).isVisible(), false);
  await page.emulateMedia({ media: "screen" });
  await screen(page, "report");
  // the export: the same table as a file, its record sent with the rest (C26), and the server told (C30)
  const reportComing = page.waitForEvent("download");
  const toldBefore = times("vault/exported");
  await page.getByRole("button", { name: "导出这一年（CSV）", exact: true }).click();
  const reportDownload = await reportComing;
  await toldOfExports(toldBefore, 1, "the year report");
  assert.equal(reportDownload.suggestedFilename(), "moneylens-report-2026.csv");
  const { readFile: readReport } = await import("node:fs/promises");
  const { parseCsv: readReportCsv } = await import("../src/core/csv");
  const reportText = await readReport((await reportDownload.path())!, "utf8");
  assert.equal(reportText.charCodeAt(0), 0xfeff); assert.ok(reportText.endsWith("\r\n"));
  const reportRows = readReportCsv(reportText);
  assert.deepEqual(reportRows[0], ["币种", "收支", "分类", ...Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`), "全年"]);
  assert.deepEqual(reportRows[1]!.slice(0, 3), ["CAD", "合计", "收入"]);
  assert.equal(reportRows[1]![12], (dollars(flowByMonth.get(10)![0]!) / 100).toFixed(2)); // a decimal, with no $ or grouping
  assert.equal(reportRows[2]![15], (dollars(yearOut[ran]!) / 100).toFixed(2));
  assert.ok(reportRows.some((row) => row[1] === "支出" && row[2] === "手续费和利息" && row[12] === "4.00"));
  for (let tries = 0; times("sync/push") === beforeOverview; tries++) {
    assert.ok(tries < 200, "never: the record of the report's export was sent");
    await new Promise((done) => setTimeout(done, 50));
  }
  await page.getByText("已同步", { exact: true }).waitFor();
  await railLanguage(page, "English");
  await title(page, "Year report").waitFor();
  const yearTableEn = page.getByRole("table", { name: "2026 · CAD", exact: true });
  await yearTableEn.getByRole("button", { name: "See Oct in review", exact: true }).waitFor();
  assert.deepEqual(await yearTableEn.locator("thead th").allInnerTexts(), ["Category", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Year"]);
  assert.deepEqual((await yearTableEn.locator("tbody tr th").allInnerTexts()).slice(0, 4), ["Money in", "Money out", "Left over", "Money in, by category"]);
  await yearTableEn.getByRole("rowheader", { name: "Fees and interest", exact: true }).waitFor();
  await page.getByRole("button", { name: "Export this year (CSV)", exact: true }).waitFor();
  await screen(page, "report-en");
  const reportEnComing = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export this year (CSV)", exact: true }).click();
  const reportEnRows = readReportCsv(await readReport((await (await reportEnComing).path())!, "utf8"));
  assert.deepEqual([reportEnRows[0]![0], reportEnRows[0]![15], reportEnRows[1]![2]], ["Currency", "Year", "Money in"]);
  await railLanguage(page, "中文");
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.goBack();
  await title(page, "看板").waitFor();
  await page.goBack();
  await homeTitle(page).waitFor();
  assert.equal(await page.evaluate("history.state"), null);
  // ---- C19: four accounts; Maple 13 (3 + 2 + 3 + 2 + 3 after duplicate cleanup), Maple card 5,
  // Cedar chequing 11 and Cedar card 5 = 34 lines. Nine imports: Maple's four plus two concurrent
  // copies of TWICE_CSV (one now empty), and one each for the other three accounts. No manual
  // lines, rules or aliases remain from the earlier editing/undo steps.
  const beforePrivacy = times("sync/push");
  await place(page, "隐私和数据");
  await title(page, "隐私和数据").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "privacy");
  await page.getByText("已同步", { exact: true }).waitFor();
  const settledPushes = times("sync/push");
  assert.equal(settledPushes, beforePrivacy, "viewing the Privacy page must not change the vault");
  const privacyCount = (name: string) => page.locator(".privacy-counts > div").filter({ has: page.getByText(name, { exact: true }) }).locator("dd");
  for (const [name, n] of [["账户", 4], ["交易", 34], ["其中你手记的", 0], ["导入记录", 9], ["规则", 0], ["商家名", 0]] as const) {
    assert.equal(await privacyCount(name).innerText(), String(n));
  }
  const { readFile: readDownload } = await import("node:fs/promises");
  const { parseCsv: readCsvDownload } = await import("../src/core/csv");
  const csvComing = page.waitForEvent("download");
  const toldBeforePrivacy = times("vault/exported");
  await page.getByRole("button", { name: "导出交易（CSV）", exact: true }).click();
  const csvDownload = await csvComing;
  await toldOfExports(toldBeforePrivacy, 1, "the Privacy page's CSV");
  assert.match(csvDownload.suggestedFilename(), /^moneylens-transactions-\d{4}-\d{2}-\d{2}\.csv$/);
  const csvPath = await csvDownload.path(); assert.ok(csvPath);
  const csvText = await readDownload(csvPath, "utf8");
  assert.equal(csvText.charCodeAt(0), 0xfeff);
  assert.ok(csvText.endsWith("\r\n"));
  const csvRows = readCsvDownload(csvText);
  assert.deepEqual(csvRows[0], ["日期", "账户", "描述", "附言", "金额", "币种", "分类", "分类来源", "备注", "拆分", "自己账户之间", "来源", "参考编号"]);
  assert.equal(csvRows.length, 35);
  assert.ok(csvRows.some((row) => row[0] === "2026-10-01" && row[1] === "Maple 支票" && row[2] === "MAPLE BAKERY" && row[4] === "-4.50" && row[5] === "CAD" && row[11] === "导入"));
  assert.ok(csvRows.some((row) => row[8] === "coffee with Sam"));
  const jsonComing = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出分类、预算等（JSON）", exact: true }).click();
  const jsonDownload = await jsonComing;
  await toldOfExports(toldBeforePrivacy, 2, "the Privacy page's JSON");
  assert.match(jsonDownload.suggestedFilename(), /^moneylens-settings-\d{4}-\d{2}-\d{2}\.json$/);
  const jsonPath = await jsonDownload.path(); assert.ok(jsonPath);
  const exportedSettings = JSON.parse(await readDownload(jsonPath, "utf8"));
  assert.equal(exportedSettings.format, "moneylens-settings"); assert.equal(exportedSettings.version, 1);
  assert.deepEqual(Object.keys(exportedSettings).sort(), ["accounts", "aliases", "budgets", "categories", "exported", "format", "goals", "rules", "version"]);
  assert.deepEqual(exportedSettings.budgets, [{ category: "dining", currency: "CAD", amount: "300.00" }]); // (C24, set above)
  const cedarId = exportedSettings.accounts.find((a: { name: string }) => a.name === "Cedar 支票")?.id;
  assert.ok(cedarId);
  assert.deepEqual(exportedSettings.goals, [{ name: "旅行基金", currency: "CAD", target: "2000.00", account: cedarId, by: "2027-03-31" }]); // (C28, set above)
  assert.deepEqual(exportedSettings.accounts.map((a: { name: string }) => a.name).sort(), ["Maple 支票", "Maple 信用卡", "Cedar 支票", "Cedar 信用卡"].sort());
  assert.ok(exportedSettings.categories.some((c: { id: string }) => c.id === "fees"));
  assert.deepEqual(exportedSettings.rules, []); assert.deepEqual(exportedSettings.aliases, []);
  // (an iPhone's app on the home screen has no downloads, and would leave the page for one: the phone's own sheet takes the
  // file, over the page. Put away again nothing was given, and nothing is noted or told)
  const sheet = (puts: boolean): Promise<void> => page.evaluate(`(() => {
    window.given = [];
    for (const [name, value] of Object.entries({ standalone: true, canShare: () => true,
      share: async ({ files: [file] }) => { window.given.push(file.name); if (${puts}) throw new DOMException("put away", "AbortError"); } })) Object.defineProperty(navigator, name, { configurable: true, value });
  })()`);
  let fetched = 0;
  const counted = (): void => void fetched++;
  page.on("download", counted);
  await sheet(true);
  await page.getByRole("button", { name: "导出交易（CSV）", exact: true }).click();
  await until(page, "window.given.length === 1", "the phone's sheet takes the file");
  await new Promise((done) => setTimeout(done, 300));
  await toldOfExports(toldBeforePrivacy, 2, "a file that was put away again");
  await sheet(false);
  await page.getByRole("button", { name: "导出交易（CSV）", exact: true }).click();
  await toldOfExports(toldBeforePrivacy, 3, "the phone's sheet");
  assert.match(await page.evaluate<string>("window.given.join()"), /^moneylens-transactions-\d{4}-\d{2}-\d{2}\.csv$/);
  assert.equal(fetched, 0, "and no download beside it");
  page.off("download", counted);
  await page.evaluate("for (const name of ['standalone', 'canShare', 'share']) delete navigator[name]");
  // each export is a record of the vault now (C26): it is sent with the rest, and the files are still made as before
  for (let tries = 0; times("sync/push") === settledPushes; tries++) {
    assert.ok(tries < 200, "never: the records of the exports were sent");
    await new Promise((done) => setTimeout(done, 50));
  }
  // (the page lists the latest six imports, and the rest when asked; each on two lines with its bin at the row's end)
  assert.equal(await page.locator(".privacy-import").count(), 6);
  await page.getByRole("button", { name: "显示全部 9 次导入", exact: true }).click();
  assert.equal(await page.locator(".privacy-import").count(), 9);
  const cedarImport = page.locator(".privacy-import").filter({ has: page.getByText("Cedar 支票", { exact: true }) });
  await cedarImport.getByText("11 笔交易", { exact: true }).waitFor();
  assert.ok((await cedarImport.getByRole("button", { name: "删掉这次导入的交易", exact: true }).boundingBox())!.height >= 48);
  await cedarImport.getByRole("button", { name: "删掉这次导入的交易", exact: true }).click();
  await cedarImport.getByText("会删掉这次导入的 11 笔交易和它的导入记录。确定吗？", { exact: true }).waitFor();
  assert.equal(await privacyCount("交易").innerText(), "34");
  await cedarImport.getByRole("button", { name: "先不删", exact: true }).click();
  await cedarImport.getByRole("button", { name: "删掉这次导入的交易", exact: true }).click();
  await cedarImport.getByRole("button", { name: "确定删掉", exact: true }).click();
  await privacyCount("交易").getByText("23", { exact: true }).waitFor();
  assert.equal(await privacyCount("导入记录").innerText(), "8");
  assert.equal(await privacyCount("账户").innerText(), "4");
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await privacyCount("交易").getByText("34", { exact: true }).waitFor();
  assert.equal(await privacyCount("导入记录").innerText(), "9");
  await cedarImport.getByText("11 笔交易", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await railLanguage(page, "English");
  await title(page, "Privacy and data").waitFor();
  await page.getByText("AI: off. MoneyLens does not send any of your data to an AI.", { exact: true }).waitFor();
  assert.equal(await privacyCount("Transactions").innerText(), "34");
  await railLanguage(page, "中文");
  await screen(page, "privacy"); // axe, 390px overflow and screenshot, as for every screen
  // C30: both exports on Privacy put their lines on Devices and activity, in zh and en
  await back(page);
  await homeTitle(page).waitFor();
  await place(page, "设备和记录");
  await title(page, "设备和记录").waitFor();
  // (the latest ten, under the day each was; the rest a press away)
  await page.locator(".record-day").first().waitFor();
  assert.equal(await page.locator(".record-day li").count(), 10);
  await page.getByRole("button", { name: /^看全部 \d+ 条$/ }).click();
  assert.ok((await page.locator(".record-day li").count()) > 10);
  await page.getByText("导出了交易（CSV）", { exact: true }).first().waitFor();
  await page.getByText("导出了分类、规则、预算和目标（JSON）", { exact: true }).first().waitFor();
  await screen(page, "devices-exported");
  await railLanguage(page, "English");
  await title(page, "Devices and activity").waitFor();
  await page.getByText("Exported the transactions (CSV)", { exact: true }).first().waitFor();
  await page.getByText("Exported categories, rules, budgets and goals (JSON)", { exact: true }).first().waitFor();
  await railLanguage(page, "中文");
  await back(page);
  await homeTitle(page).waitFor();
  await place(page, "隐私和数据");
  await title(page, "隐私和数据").waitFor();
  // The existing erasing screen is reached from here; back returns here without erasing. (By the Privacy page's own
  // button, waited for: "清空保险库" is also a place behind "更多", and pressed before the page's button was drawn, that
  // one took the Privacy page's step in the history, so that back went home. The history's log, below, showed it.)
  await page.getByRole("button", { name: "清空保险库", exact: true }).click();
  assert.equal(await page.evaluate("history.state?.moneylens"), "erase");
  // C26: before the word is typed, the same two export buttons; each records its export (sent with the rest) and makes its file
  await title(page, "清空保险库").waitFor();
  // what goes, counted as the Privacy page counts it
  const eraseWhat = page.locator(".erase-what");
  await eraseWhat.getByRole("heading", { name: "会清掉这些", exact: true }).waitFor();
  assert.ok(Number(await eraseWhat.locator("div").filter({ hasText: "交易" }).first().locator("dd").innerText()) > 0);
  const eraseExport = page.locator("#erase-export");
  await eraseExport.getByText("清空之前，先导出一份？", { exact: true }).waitFor();
  await page.getByRole("button", { name: "导出交易（CSV）", exact: true }).waitFor();
  assert.ok((await page.getByRole("button", { name: "导出分类、预算等（JSON）", exact: true }).boundingBox())!.height >= 48);
  assert.equal(await page.getByRole("button", { name: "现在清空" }).isDisabled(), true, "erasing still waits for the word, not for an export");
  await screen(page, "erase-export");
  const pushesBeforeEraseExport = times("sync/push");
  const eraseDownload = page.waitForEvent("download");
  const toldBeforeErase = times("vault/exported");
  await page.getByRole("button", { name: "导出交易（CSV）", exact: true }).click();
  const eraseFile = await eraseDownload;
  assert.match(eraseFile.suggestedFilename(), /^moneylens-transactions-\d{4}-\d{2}-\d{2}\.csv$/);
  // (the file is all there before the page goes back: a download still under way can take the back step for itself)
  assert.ok(await eraseFile.path());
  await toldOfExports(toldBeforeErase, 1, "the erase screen");
  for (let tries = 0; times("sync/push") === pushesBeforeEraseExport; tries++) {
    assert.ok(tries < 200, "never: the record of the export made on the erase screen was sent");
    await new Promise((done) => setTimeout(done, 50));
  }
  // (the page settled first: a frame painted after the download, so that the back step is not taken while the browser
  // still winds the download's navigation up; this step has timed out now and then with the back step not taken. If
  // it does again, what the page stood on is said, so that the next look starts from it.)
  await page.evaluate("new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)))");
  await page.goBack();
  await title(page, "隐私和数据")
    .waitFor()
    .catch(async (error: unknown) => {
      console.error("after going back from the erase screen:", await page.evaluate("JSON.stringify({ steps: history.length, state: history.state, heading: document.querySelector('h1')?.textContent, log: window.__steps })"));
      throw error;
    });
  await page.goBack();
  await homeTitle(page).waitFor();
  // exported, so the line is gone from the dashboard
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.equal(await exportReminder.count(), 0, "after an export the reminder is gone");
  assert.equal(await page.getByText("还没导出过。", { exact: false }).count(), 0);
  assert.equal(await page.evaluate("history.state"), null);

  // C40: two invented OFX statements in a month with no other activity.
  for (const incoming of [false, true]) {
    const lines = `<STMTTRN><TRNTYPE>XFER<DTPOSTED>20260814<TRNAMT>${incoming ? "73.21" : "-73.21"}<FITID>move-${incoming}<NAME>INVENTED TRANSFER</STMTTRN>`;
    const statement = bankV1({ lines }).replaceAll("202610", "202608");
    const savings = statement.replace("CHECKING", "SAVINGS").replace(CHEQUING_NUMBER, SAVINGS_NUMBER);
    await page.getByRole("button", { name: "导入账单" }).click();
    await page.setInputFiles("#statement-file", file("move.ofx", incoming ? savings : statement));
    await page.getByRole("button", { name: "存进保险库（1 笔）" }).click();
    await page.getByText("已经送到服务器，你别的设备上也会有。").waitFor();
    await page.getByRole("button", { name: "好了" }).click();
    await homeTitle(page).waitFor();
  }
  await place(page, "看板");
  await overviewMonth.selectOption("2026-08");
  await page.getByText("在自己的账户之间转出 $73.21、转入 $73.21，不算收入和支出。").waitFor();
  await back(page);
  await homeTitle(page).waitFor();
  // Two that could be one move, but only one side reads like one (a transfer out, a plain deposit the next day): never
  // paired by a guess; the home asks, and "same money" pairs them.
  assert.equal(await page.locator(".unsure-moves").count(), 0);
  for (const incoming of [false, true]) {
    const lines = incoming
      ? `<STMTTRN><TRNTYPE>DEP<DTPOSTED>20260715<TRNAMT>41.07<FITID>maybe-in<NAME>INVENTED DEPOSIT</STMTTRN>`
      : `<STMTTRN><TRNTYPE>XFER<DTPOSTED>20260714<TRNAMT>-41.07<FITID>maybe-out<NAME>INVENTED TRANSFER</STMTTRN>`;
    const statement = bankV1({ lines }).replaceAll("202610", "202607");
    const savings = statement.replace("CHECKING", "SAVINGS").replace(CHEQUING_NUMBER, SAVINGS_NUMBER);
    await page.getByRole("button", { name: "导入账单" }).click();
    await page.setInputFiles("#statement-file", file("maybe.ofx", incoming ? savings : statement));
    await page.getByRole("button", { name: "存进保险库（1 笔）" }).click();
    await page.getByText("已经送到服务器，你别的设备上也会有。").waitFor();
    await page.getByRole("button", { name: "好了" }).click();
    await homeTitle(page).waitFor();
  }
  const unsure = page.locator(".unsure-moves");
  await unsure.getByRole("heading", { name: "这两笔是同一笔钱吗？", exact: true }).waitFor();
  await unsure.getByText("-$41.07", { exact: false }).waitFor();
  await unsure.getByText("$41.07", { exact: false }).first().waitFor();
  await screen(page, "unsure-move");
  // (its code comes only when there is something to ask, and still it stands there with the wallet: nothing is pushed down after)
  // (the wallet waits six tenths of a second for it and no longer, which a machine with too much to do can miss: one time in three will do)
  let arrived: { asked: boolean } | null = null;
  for (let n = 0; n < 3 && !arrived?.asked; n++) {
    await page.reload();
    arrived = await (await page.waitForFunction(() => document.querySelector(".wallet-card") ? { asked: !!document.querySelector(".unsure-moves") } : null)).jsonValue();
  }
  assert.ok(arrived?.asked, "the question came after the wallet it stands over");
  await page.getByText("已同步", { exact: true }).waitFor();
  const pushedBeforeMove = times("sync/push");
  await unsure.getByRole("button", { name: "是同一笔钱", exact: true }).click();
  // Wait for the lazy edit itself before looking for the new sync, since the old status can still be visible.
  await unsure.waitFor({ state: "detached" });
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.ok(times("sync/push") > pushedBeforeMove, "the move was not sent");
  assert.equal(await page.locator(".unsure-moves").count(), 0);
  await place(page, "看板");
  await overviewMonth.selectOption("2026-07");
  await page.getByText("在自己的账户之间转出 $41.07、转入 $41.07，不算收入和支出。").waitFor();
  await back(page);
  await homeTitle(page).waitFor();

  // English automatically reopens the same records too.
  await railLanguage(page, "English");
  await page.reload();
  await homeTitle(page).waitFor();
  await page.getByText("Synced", { exact: true }).waitFor();
  await noSecrets(page);
  await unreadable("after imports and reload");
  await screen(page, "open-en");

  // ---- one card stays one card (the owner's vault, December 2026: each statement of a card had become a card of its
  // own). The card's PDF again: its number finds the account it made before, though neither names a bank. Kept as a
  // second card on purpose, as the old matching did by itself, the home says the two look like one account and merges
  // them at a press; the lines both hold then show as copies, and the transactions screen takes them out.
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.setInputFiles("#statement-file", { name: "card.pdf", mimeType: "application/pdf", buffer: Buffer.from(makePdf([{ runs: CARD_SUMMARY }, { runs: CARD_TABLE }])) });
  await page.getByRole("heading", { name: "Check before saving" }).waitFor();
  await page.getByText("Into: Maple 信用卡 (matched by account number)", { exact: true }).waitFor();
  await page.getByText("All 5 already in the account.").waitFor();
  await page.getByRole("button", { name: "Choose another account", exact: true }).click();
  await page.getByRole("radio", { name: "A new account" }).check();
  await page.getByLabel("What to call it").fill("Maple 信用卡 1");
  await page.getByRole("button", { name: "Use this account", exact: true }).click();
  await page.getByRole("button", { name: "Save into the vault (5)" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await homeTitle(page).waitFor();
  const sameCards = page.locator(".same-cards");
  await sameCards.getByRole("heading", { name: "Some cards look like the same account", exact: true }).waitFor();
  await sameCards.getByText("Maple 信用卡", { exact: true }).waitFor();
  await sameCards.getByText("2 cards, 10 lines in all", { exact: true }).waitFor();
  await screen(page, "same-cards");
  const cardsBefore = await page.locator(".wallet-card").count();
  const pushedBeforeMerge = times("sync/push");
  await sameCards.getByRole("button", { name: "Merge them", exact: true }).click();
  await sameCards.getByText("Merged: one card for each account.", { exact: true }).waitFor();
  await sameCards.getByText("5 lines were in two of the statements and show as copies now. Transactions can remove them at once.", { exact: true }).waitFor();
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.ok(times("sync/push") > pushedBeforeMerge, "the merge was not sent");
  assert.equal(await page.locator(".wallet-card").count(), cardsBefore - 1);
  await sameCards.getByRole("button", { name: "Open Transactions", exact: true }).click();
  await title(page, "Transactions").waitFor();
  await page.getByText("5 lines are here twice: the same statement was imported twice (on two devices, say).").waitFor();
  await page.getByRole("button", { name: "Remove these copies", exact: true }).click();
  await page.getByText("Removed. You can undo this.").waitFor();
  await page.getByText("Synced", { exact: true }).waitFor();
  await page.goBack();
  await homeTitle(page).waitFor();
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.equal(await page.locator(".same-cards").count(), 0);
  assert.equal(await page.locator(".wallet-card").count(), cardsBefore - 1);

  // ---- an account renamed, and put into another the person chose (a card with a new number, which its four digits
  // can't tell): a name another account has is refused; the merge says how many lines move and asks once more; then
  // the list shows the account kept, with them.
  await place(page, "Transactions");
  await title(page, "Transactions").waitFor();
  const pickAccount = page.getByRole("group", { name: "Account", exact: true }), pickedAccount = pickAccount.locator('button[aria-pressed="true"]');
  assert.equal(await pickedAccount.innerText(), "All accounts");
  await pickAccount.getByRole("button", { name: "Cedar 信用卡", exact: true }).click();
  assert.equal(await pickedAccount.innerText(), "Cedar 信用卡");
  for (const one of await pickAccount.getByRole("button").all()) assert.ok((await one.boundingBox())!.height >= 44);
  const cedarLines = Number(/\d+/.exec((await page.locator("#ledger-count").textContent()) ?? "")![0]);
  await page.getByRole("button", { name: "Rename or merge this account", exact: true }).click();
  await page.getByLabel("Account name", { exact: true }).fill("Maple 信用卡");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await page.getByText("Another account already has this name. Choose another.", { exact: true }).waitFor();
  await page.getByLabel("Account name", { exact: true }).fill("  Cedar   Visa ");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await page.getByText("Renamed: it is “Cedar Visa” now.", { exact: true }).waitFor();
  await page.getByText("Synced", { exact: true }).waitFor();
  const mapleCard = await page.locator("#account-into option").filter({ hasText: "Maple 信用卡" }).getAttribute("value");
  await page.locator("#account-into").selectOption(mapleCard!);
  await page.getByRole("button", { name: "Merge", exact: true }).click();
  await page.getByText(`Move the ${cedarLines} ${cedarLines === 1 ? "transaction" : "transactions"} of “Cedar Visa” into “Maple 信用卡” and remove “Cedar Visa”?`, { exact: true }).waitFor();
  await screen(page, "account-merge-en");
  const pushedBeforeJoin = times("sync/push");
  await page.getByRole("button", { name: "Merge them", exact: true }).click();
  await page.getByText("Merged: the transactions are in “Maple 信用卡” now.", { exact: true }).waitFor();
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.ok(times("sync/push") > pushedBeforeJoin, "the merge was not sent");
  assert.equal(await pickedAccount.innerText(), "Maple 信用卡");
  assert.equal(await pickAccount.getByRole("button", { name: "Cedar Visa" }).count(), 0);
  await page.goBack();
  await homeTitle(page).waitFor();

  // C52 recurring: enter invented charges only after the older fixed-count checks are finished.
  await place(page, "Transactions");
  // C66: a large invented December amount next to the November charge and the total in the 2025 report.
  await enterLine(page, { day: "2025-12-12", amount: "12342533.83", what: "INVENTED C66 EXHIBIT" });
  await page.getByText("Synced", { exact: true }).waitFor();
  for (const day of ["2025-11-01", "2026-09-01", "2026-10-01", "2026-11-01"]) {
    await enterLine(page, { day, amount: day.startsWith("2025") ? "9" : "12", what: "NETFLIX" });
    await page.getByText("Line entered.", { exact: true }).waitFor();
    await page.getByText("Synced", { exact: true }).waitFor();
  }
  await enterLine(page, { day: "2026-11-02", way: "in", amount: "3", what: "NETFLIX" });
  await page.getByText("Synced", { exact: true }).waitFor();
  // C53: from a searched ledger, a new merchant step has all months and both directions.
  await page.locator("#ledger-search").fill("NETFLIX");
  if (await page.locator(".line-head").first().getAttribute("aria-expanded") !== "true") await page.locator(".line-head").first().click();
  const sourcePanel = await page.locator(".line-head[aria-expanded=true]").getAttribute("aria-controls");
  const merchantWay = page.getByRole("button", { name: "Every line from Netflix", exact: true });
  assert.ok((await merchantWay.boundingBox())!.height >= 44);
  await screen(page, "merchant-action-en");
  await merchantWay.click();
  await title(page, "Transactions").waitFor();
  await only.getByRole("heading", { name: "Netflix", exact: true }).waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), "$42.00");
  assert.equal(await page.locator(".line-head").count(), 5);
  assert.equal(await page.locator("#ledger-search").inputValue(), "");
  await page.locator(".line-head").first().click();
  assert.equal(await page.getByRole("button", { name: "Every line from Netflix", exact: true }).count(), 0);
  await screen(page, "merchant-lines-en");
  // Reload on the new step, then Back still restores the source's search and the exact open line.
  await page.reload();
  await only.getByRole("heading", { name: "Netflix", exact: true }).waitFor();
  await page.goBack();
  // Both screens have the same heading and can show the same expanded row.
  // The outgoing merchant view stays live until the transition's update callback.
  await only.waitFor({ state: "detached" });
  await title(page, "Transactions").waitFor();
  await page.locator(".line-head[aria-expanded=true]").waitFor();
  assert.equal(await page.locator(".line-head[aria-expanded=true]").getAttribute("aria-controls"), sourcePanel);
  assert.equal(await page.locator("#ledger-search").inputValue(), "NETFLIX");
  assert.equal(await only.count(), 0);
  await screen(page, "merchant-back-en");
  await place(page, "Overview");
  await title(page, "Overview").waitFor();
  await page.getByLabel("Month", { exact: true }).selectOption("2026-11");
  const recurringButton = page.locator(".recurring-pick").filter({ hasText: "Netflix" });
  await recurringButton.waitFor();
  assert.ok((await recurringButton.boundingBox())!.height >= 44);
  assert.equal(await recurringButton.locator(".chevron").count(), 1);
  assert.ok(await recurringButton.getAttribute("aria-describedby"));
  assert.match(await page.locator("#" + await recurringButton.getAttribute("aria-describedby")).innerText(), /charges across all months/);
  await screen(page, "recurring-overview-en");
  await recurringButton.press("Enter");
  await title(page, "Transactions").waitFor();
  await only.getByRole("heading", { name: "Netflix", exact: true }).waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), "$42.00");
  await only.getByText(/5 transactions/).waitFor();
  assert.equal(await page.locator(".line-head").count(), 5);
  await page.reload();
  await title(page, "Transactions").waitFor();
  await only.getByRole("heading", { name: "Netflix", exact: true }).waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), "$42.00");
  await screen(page, "recurring-lines-en");
  await railLanguage(page, "中文");
  await only.getByRole("heading", { name: "网飞 Netflix", exact: true }).waitFor();
  await only.getByText(/5 笔/).waitFor();
  await screen(page, "recurring-lines-zh");
  await page.locator(".line-head").first().click();
  const merchantNaming = page.locator(".editor .name-line");
  await page.locator(".editor").getByRole("button", { name: "修改商家名", exact: true }).click();
  await merchantNaming.getByLabel("商家名", { exact: true }).fill("编造的影厅");
  await merchantNaming.getByRole("button", { name: "看看有几笔", exact: true }).click();
  await merchantNaming.getByRole("button", { name: "就叫这个", exact: true }).click();
  await only.locator(".ledger-only-amount").filter({ hasText: /^\$0\.00$/ }).waitFor();
  assert.equal(await page.locator(".line-head").count(), 5, "renaming hid the charges being edited");
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await only.locator(".ledger-only-amount").filter({ hasText: /^\$42\.00$/ }).waitFor();
  await page.goBack();
  await title(page, "看板").waitFor();
  assert.equal(await page.getByLabel("月份", { exact: true }).inputValue(), "2026-11");
  await page.locator(".recurring-pick").first().click();
  await title(page, "流水").waitFor();
  await only.getByRole("button", { name: "看全部流水", exact: true }).click();
  await page.reload();
  await title(page, "流水").waitFor();
  assert.equal(await only.count(), 0);
  await page.goBack();
  await title(page, "看板").waitFor();
  await page.getByRole("button", { name: "年度报告", exact: true }).click();
  await title(page, "年度报告").waitFor();
  await page.getByLabel("年份", { exact: true }).selectOption("2025");
  await wholeTable(page);
  // The sticky first column used to hide digits even when every cell passed a scrollWidth check.
  const largeReport = page.locator(".report-wrap").first();
  const december = largeReport.locator("td:nth-child(13) button.report-cell").first();
  assert.equal(await december.innerText(), "$12,342,533.83");
  const reportSize = page.viewportSize()!;
  for (const width of [360, 390]) {
    await page.setViewportSize({ ...reportSize, width });
    for (const column of [14, 13]) {
      await largeReport.locator(`thead th:nth-child(${column})`).evaluate((el) => el.scrollIntoView({ inline: "end", block: "nearest" }));
      assert.ok(await largeReport.evaluate((wrap, col) => {
        const right = wrap.getBoundingClientRect().right;
        const left = wrap.querySelector("thead th")!.getBoundingClientRect().right;
        return wrap.scrollWidth > wrap.clientWidth && [...wrap.querySelectorAll("td:not([colspan])")].every((cell) => {
          const box = cell.getBoundingClientRect();
          const visible = box.left >= left - 1 && box.right <= right + 1;
          const outside = box.right <= left + 1 || box.left >= right - 1;
          return (visible || (outside && (cell as HTMLTableCellElement).cellIndex !== col - 1)) && cell.scrollWidth <= cell.clientWidth;
        });
      }, column), `report column ${column} clipped at ${width}px`);
    }
  }
  await screen(page, "report-large");
  const olderCell = page.locator("td:nth-child(12) button.report-cell").first(); // November
  await olderCell.scrollIntoViewIfNeeded();
  const reportPosition = await page.locator(".report-wrap").first().evaluate((el) => ({ left: el.scrollLeft, top: window.scrollY }));
  const olderAmount = await olderCell.innerText();
  await olderCell.click();
  await title(page, "流水").waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), olderAmount);
  await page.reload();
  await title(page, "流水").waitFor();
  await only.getByText("2025 年 11 月", { exact: true }).waitFor();
  await page.goBack();
  await title(page, "年度报告").waitFor();
  await page.locator("button.report-cell").first().waitFor();
  assert.equal(await page.getByLabel("年份", { exact: true }).inputValue(), "2025");
  await until(page, `Math.abs(window.scrollY - ${reportPosition.top}) < 2`, "report vertical scroll restored");
  assert.ok(Math.abs(await page.locator(".report-wrap").first().evaluate((el) => el.scrollLeft) - reportPosition.left) < 2);
  await screen(page, "report-return-2025");
  await railLanguage(page, "English");
  await place(page, "Home");
  await homeTitle(page).waitFor();

  // C69: enough activity in both months for the C53 changes below. One invented file, after the fixed-count checks.
  const activity = ["202610", "202611"].flatMap((month) => Array.from({ length: 20 }, (_, i) => {
    const date = month + String(i + 1).padStart(2, "0");
    return `<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${date}<TRNAMT>-1.${i + 10}<FITID>notice-${date}<NAME>INVENTED BOOKMARK</STMTTRN>`;
  }));
  await place(page, "Import");
  await page.setInputFiles("#statement-file", file("activity.ofx", bankV1({ lines: activity.join("\n") }).replaceAll("20261031", "20261128")));
  await page.getByRole("button", { name: "Save into the vault (40)", exact: true }).click();
  await page.getByText("Sent to the server: your other devices will have it too.").waitFor();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await homeTitle(page).waitFor();

  // C53: invented category changes open the described month, with a visible chevron and description.
  await place(page, "Transactions");
  for (const [day, amount] of [["2026-07-03", "10"], ["2026-08-03", "10"], ["2026-09-03", "10"], ["2026-10-03", "400"], ["2026-11-03", "600"]]) {
    await enterLine(page, { day: day!, amount: amount!, what: "INVENTED C53 DINNER", under: "dining" });
    await page.getByText("Synced", { exact: true }).waitFor();
  }
  await place(page, "Home");
  await homeTitle(page).waitFor();
  /** Every finding shown (with more than three, behind "all"). */
  const allInsights = async (on: Page): Promise<void> => {
    await on.locator(".dashboard-insights:not([aria-busy]) .insight").first().waitFor();
    const all = on.locator('.dashboard-insights .insight-all[aria-expanded="false"]');
    if (await all.count()) await all.click();
  };
  await allInsights(page);
  const diningRise = page.locator(".dashboard-insights .insight-rise").filter({ hasText: "Eating out" });
  const homeChange = diningRise.locator(".insight-pick");
  assert.ok((await homeChange.boundingBox())!.height >= 48);
  assert.ok(await homeChange.getAttribute("aria-describedby"));
  await homeChange.scrollIntoViewIfNeeded();
  await screen(page, "home-change-en");
  await homeChange.press("Enter");
  await title(page, "Transactions").waitFor();
  await only.getByRole("heading").getByText("Eating out", { exact: true }).waitFor();
  await only.getByText("November 2026", { exact: true }).waitFor();
  assert.equal(await only.locator(".ledger-only-amount").innerText(), "$600.00");
  await screen(page, "home-change-lines-en");
  await page.goBack();
  await homeTitle(page).waitFor();
  // The demo forgets all edits on reload. Check that a real vault remembers the monthly dismissal.
  await page.getByText("Synced", { exact: true }).waitFor();
  await allInsights(page);
  const beforeDismiss = await page.locator(".dashboard-insights .insight").count();
  // put away by mistake: a line in its place says so and takes it back
  await diningRise.locator(".insight-dismiss").click();
  await diningRise.waitFor({ state: "detached" });
  const putAway = page.locator(".insight-gone");
  await putAway.getByText("Put away", { exact: true }).waitFor();
  assert.ok((await putAway.getByRole("button", { name: "Undo", exact: true }).boundingBox())!.height >= 48);
  await screen(page, "home-put-away-en");
  // (the way back is sent too, and the home's own "Synced" says nothing of it: wait for its answer, or it would be
  // taken for the next one's below and the page reloaded before that one was written down)
  const undone = page.waitForResponse((r) => r.url() === ORIGIN + "/api/sync/push" && r.request().method() === "POST");
  await putAway.getByRole("button", { name: "Undo", exact: true }).click();
  await diningRise.waitFor();
  assert.equal(await putAway.count(), 0);
  assert.equal(await page.locator(".dashboard-insights .insight").count(), beforeDismiss);
  assert.equal((await undone).status(), 200);
  await page.getByText("Synced", { exact: true }).waitFor();
  const noticeSaved = page.waitForResponse((r) => r.url() === ORIGIN + "/api/sync/push" && r.request().method() === "POST");
  await diningRise.locator(".insight-dismiss").click();
  await diningRise.waitFor({ state: "detached" });
  assert.equal((await noticeSaved).status(), 200);
  await page.reload();
  await homeTitle(page).waitFor();
  await page.getByText("Synced", { exact: true }).waitFor();
  await allInsights(page);
  assert.equal(await diningRise.count(), 0);
  assert.equal(await page.locator(".dashboard-insights .insight").count(), beforeDismiss - 1);
  await place(page, "Overview");
  await page.getByLabel("Month", { exact: true }).selectOption("2026-10");
  await page.getByRole("button", { name: "See October in review", exact: true }).click();
  await title(page, "Month in review").waitFor();
  const reviewChange = page.locator(".review-changes .change").filter({ hasText: "Eating out" });
  assert.ok((await reviewChange.boundingBox())!.height >= 44);
  assert.equal(await reviewChange.locator(".chevron").count(), 1);
  assert.ok(await reviewChange.getAttribute("aria-describedby"));
  await screen(page, "review-change-en");
  await reviewChange.click();
  await title(page, "Transactions").waitFor();
  await only.getByRole("heading").getByText("Eating out", { exact: true }).waitFor();
  await only.getByText("October 2026", { exact: true }).waitFor();
  // The bakery's line of before contributes $4.50 alongside the new $400 dinner, and the sample's one at an A&W, which the app knows by itself, $9.75.
  assert.equal(await only.locator(".ledger-only-amount").innerText(), "$414.25");
  await page.goBack();
  await title(page, "Month in review").waitFor();
  await railLanguage(page, "中文");
  await screen(page, "review-change-zh");
  await page.locator(".review-changes .change").filter({ hasText: "外食" }).click();
  await only.getByRole("heading").getByText("外食", { exact: true }).waitFor();
  await only.getByText("2026 年 10 月", { exact: true }).waitFor();
  await page.goBack();
  await title(page, "月度小结").waitFor();
  await railLanguage(page, "English");
  await place(page, "Home");
  await homeTitle(page).waitFor();

  // ---- C57: all questions optional; invented answers, private listing, aggregate owner totals and deletion.
  await page.locator(".survey-invite").waitFor();
  await screen(page, "survey-invite-en");
  await page.locator(".survey-invite").getByRole("button", {name:"Answer",exact:true}).click();
  await title(page,"Help us improve").waitFor();
  /** One answer of one question, a chip under its heading. */
  const surveyChip = (question: string, answer: string) => page.getByRole("group",{name:question,exact:true}).getByRole("button",{name:answer,exact:true});
  const surveyWants = "What you'd want most (up to 3)", surveyPicked = page.locator('.survey-question [aria-pressed="true"]');
  await surveyChip("Age","25–34").waitFor();
  assert.equal(await page.locator(".survey-question").count(),10);
  assert.equal(await surveyPicked.count(),0,"nothing is answered for the person");
  // (taken back by pressing it again, and the save in sight all the way)
  await surveyChip("Age","19–24").click();
  assert.equal(await surveyPicked.count(),1);
  await surveyChip("Age","19–24").click();
  assert.equal(await surveyPicked.count(),0);
  await page.getByText("0 of 10 answered. Any number will do.",{exact:true}).waitFor();
  await screen(page,"survey-en");
  await railLanguage(page, "中文");
  await screen(page,"survey-zh");
  await railLanguage(page, "English");
  await surveyChip("Age","25–34").click();
  await surveyChip("City","Vancouver").click();
  await page.locator(".survey-scale").getByRole("button",{name:"10",exact:true}).click();
  for (const want of ["AI sorting","Bank connection","Other"]) await surveyChip(surveyWants,want).click();
  assert.equal(await surveyChip(surveyWants,"Help at tax time").isDisabled(),true);
  await page.getByText("4 of 10 answered. Any number will do.",{exact:true}).waitFor();
  await page.locator("#survey-other").fill("Invented C57 request: clearer help");
  await page.getByRole("button",{name:"Save answers",exact:true}).click();
  await page.getByText("Thank you. Answers saved. View, change or delete them in Privacy and data.",{exact:true}).waitFor();
  await screen(page,"survey-thanks-en");
  await place(page,"Privacy and data");
  await page.locator(".survey-privacy").getByText("25–34",{exact:true}).waitFor();
  await page.locator(".survey-privacy").getByText("Invented C57 request: clearer help",{exact:true}).waitFor();
  await screen(page,"survey-privacy-en");
  await railLanguage(page, "中文");
  await screen(page,"survey-privacy-zh");
  await railLanguage(page, "English");
  await page.getByRole("button",{name:"Change survey answers",exact:true}).click();
  await title(page,"Help us improve").waitFor();
  await page.locator('.survey-question [aria-pressed="true"]').getByText("25–34",{exact:true}).waitFor();
  await surveyChip("Age","35–44").click();
  assert.equal(await surveyChip("Age","25–34").getAttribute("aria-pressed"),"false","one age at a time");
  await page.getByRole("button",{name:"Save answers",exact:true}).click();
  await page.getByText("Thank you. Answers saved. View, change or delete them in Privacy and data.",{exact:true}).waitFor();
  await seedResearch(server); // twenty invented complete contributors, before the first owner report
  await place(page,"Owner");
  await title(page,"Owner").waitFor();
  // (one person answered: the owner sees how many answered, not what; the NPS waits for 5 too)
  await page.getByText("Shown once 5 people have answered, so no one can be picked out.",{exact:true}).first().waitFor();
  assert.equal(await page.getByText("NPS (percentage of promoters minus percentage of detractors): 100",{exact:true}).count(),0);
  await page.getByText("Invented C57 request: clearer help",{exact:true}).waitFor();
  await screen(page,"survey-owner-en");
  await railLanguage(page, "中文");
  await screen(page,"survey-owner-zh");
  await railLanguage(page, "English");
  await place(page,"Privacy and data");
  // C60: new joiners see version 2; C59 still serves fixed noisy figures.
  const researchSwitch=page.getByRole("switch",{name:"Join spending statistics (group averages only)",exact:true});
  assert.equal(await researchSwitch.isChecked(),false);
  await page.locator(".research-privacy summary").click();
  await screen(page,"research-consent-en");
  await railLanguage(page, "中文");await screen(page,"research-consent-zh");
  await railLanguage(page, "English");
  await researchSwitch.click();assert.equal(await researchSwitch.isChecked(),false,"confirmation before joining");
  await page.getByRole("button",{name:"Confirm joining",exact:true}).click();
  await page.getByText("Joined. Only ended months’ category totals and your demographic choices are sent.",{exact:true}).waitFor();
  assert.equal(await researchSwitch.isChecked(),true);
  assert.ok(times("research/send")>0,"invented ended-month contributions sent after recorded consent");
  // Simulate the legacy read response; agreement/withdrawal still use the actual local Worker.
  // Backend v1 authorization and Registry migration are exercised in research-v2.test.ts.
  const legacyResearch=async(route:Route)=>{
    const response=await route.fetch({url:route.request().url().replace(ORIGIN,server.base)});const json=await response.json();
    await route.fulfill({response,json:{...json,again:true}});
  };
  await place(page,"Owner");
  await page.route("**/api/research",legacyResearch);
  await place(page,"Privacy and data");
  await page.getByText("The statistics text changed (version 2)",{exact:true}).waitFor();
  assert.equal(await page.locator(".research-privacy details").getAttribute("open"),"");
  await page.getByRole("button",{name:"Agree to version 2 and stay in",exact:true}).waitFor();
  await screen(page,"research-again-en");
  await railLanguage(page, "中文");
  await page.getByRole("button",{name:"同意第 2 版，继续参加",exact:true}).waitFor();
  await screen(page,"research-again-zh");
  await railLanguage(page, "English");
  await page.unroute("**/api/research",legacyResearch);
  await page.getByRole("button",{name:"Agree to version 2 and stay in",exact:true}).click();
  await page.getByText("Joined. Only ended months’ category totals and your demographic choices are sent.",{exact:true}).waitFor();
  await place(page,"Owner");
  const reportSection=page.locator(".research-owner");
  if(new Date().getUTCDate()>=8){
    // each group's bars, and the whole table a press away
    const table=async()=>{await reportSection.locator(".spend-fill").first().waitFor();await reportSection.locator("summary").click();await reportSection.locator("tbody tr").first().waitFor();};
    await table();assert.ok((await reportSection.locator("tbody").innerText()).includes("±"));
    await reportSection.locator("#research-dimension-0").selectOption("age");await table();
    await reportSection.locator("#research-period").selectOption("12");await table();
  }
  else await reportSection.getByText("The first figures come out on the 8th.",{exact:true}).waitFor();
  await screen(page,"research-owner-en");
  await railLanguage(page, "中文");await screen(page,"research-owner-zh");
  await railLanguage(page, "English");
  await page.route("**/api/research",legacyResearch);
  await place(page,"Privacy and data");
  await page.getByRole("button",{name:"Leave and delete my contributions",exact:true}).waitFor();
  await page.unroute("**/api/research",legacyResearch);
  await page.getByRole("button",{name:"Leave and delete my contributions",exact:true}).click();
  await page.getByRole("button",{name:"Confirm leaving and delete",exact:true}).click();
  await page.getByText("Left. Your contributions have been deleted.",{exact:true}).waitFor();
  await screen(page,"research-left-en");
  const noResearch=await page.evaluate('fetch("/api/research",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}).then(r=>r.json())') as {id?:string};
  assert.equal(noResearch.id,undefined);
  await page.getByRole("button",{name:"Delete my survey answers",exact:true}).click();
  await page.getByText("Your survey answers and their owner totals have been deleted.",{exact:true}).waitFor();
  await screen(page,"survey-deleted-en");
  const deletedSurvey = await page.evaluate('fetch("/api/owner",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}).then(r=>r.json()).then(j=>j.survey)') as {counts:unknown[];answered:Record<string,number>;nps:number|null};
  assert.deepEqual(deletedSurvey.counts,[]);
  assert.ok(Object.values(deletedSurvey.answered).every(n=>n===0));
  assert.equal(deletedSurvey.nps,null);
  await place(page,"Help us improve");
  await title(page,"Help us improve").waitFor();
  await surveyChip("Age","25–34").waitFor();
  assert.equal(await surveyPicked.count(),0);
  await page.getByRole("button",{name:"Save answers",exact:true}).click(); // every question skipped
  await page.getByText("Thank you. Answers saved. View, change or delete them in Privacy and data.",{exact:true}).waitFor();
  await place(page,"Privacy and data");
  await page.getByRole("button",{name:"Delete my survey answers",exact:true}).click();
  await page.getByText("Your survey answers and their owner totals have been deleted.",{exact:true}).waitFor();
  await place(page,"Home");
  assert.equal(await page.locator(".survey-invite").count(),0);
  console.log("选填问卷：跳题、改答、删除、邀请和后台合计通过 / survey: skipping, editing, deletion, invitation and owner totals passed");

  // ---- C56: the operator receives only anonymous counts and text deliberately sent as feedback.
  assert.equal((await page.evaluate(
    'fetch("/api/vault", { method:"POST", headers:{"Content-Type":"application/json"}, body:"{}" }).then(r => r.json())'
  ) as { owner?: boolean }).owner, true);
  await place(page, "Send feedback");
  await title(page, "Send feedback").waitFor();
  await screen(page, "feedback-en");
  await railLanguage(page, "中文");
  await title(page, "提意见").waitFor();
  await screen(page, "feedback-zh");
  await railLanguage(page, "English");
  const inventedFeedback = "Invented C56 suggestion: make the help easier to find.";
  await page.locator("textarea").fill(inventedFeedback);
  await page.getByLabel("How to reach you (optional)", { exact: true }).fill("invented@example.invalid");
  const feedbackSent = page.waitForResponse(r => r.url() === ORIGIN + "/api/feedback" && r.request().method() === "POST");
  await page.locator('form button[type="submit"]').click();
  assert.equal((await feedbackSent).status(), 200);
  await page.getByText("Thank you. Your feedback has been received.", { exact: true }).waitFor();
  await screen(page, "feedback-thanks-en");
  // Exercise the page-hidden flush without waiting a minute or leaving the open vault.
  const flushCounts = async (phone: Page) => {
    const sent = phone.waitForResponse(r => r.url() === ORIGIN + "/api/usage" && r.request().method() === "POST");
    await phone.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
      delete (document as unknown as Record<string, unknown>).visibilityState;
    });
    const response = await sent;
    assert.equal(response.status(), 200);
    return response.request().postDataJSON();
  };
  await flushCounts(page);
  type OwnerCounts = { usage: { day: string; event: string; source: string; n: number }[]; feedback: { text: string; contact: string }[] };
  const ownerCounts = await page.evaluate('fetch("/api/owner", { method:"POST", headers:{"Content-Type":"application/json"}, body:"{}" }).then(r => r.json())') as OwnerCounts;
  assert.ok(ownerCounts.usage.some(row => row.event === "vault-opened" && row.n > 0), "memory counts reached the registry");
  assert.ok(ownerCounts.usage.some(row => row.event === "import-saved" && row.n > 0), "successful imports were counted");
  assert.ok(ownerCounts.feedback.some(row => row.text === inventedFeedback && row.contact === "invented@example.invalid"));
  await place(page, "Owner");
  await title(page, "Owner").waitFor();
  await page.getByText(inventedFeedback, { exact: true }).waitFor();
  await screen(page, "owner-en");
  await railLanguage(page, "中文");
  await title(page, "后台").waitFor();
  await screen(page, "owner-zh");
  await railLanguage(page, "English");
  await place(page, "Home");
  await homeTitle(page).waitFor();

  // C65: another phone with this invented session, but no open cache, module map or HTTP cache.
  // Start each screen on its own history step, as on a phone restoring a discarded tab.
  const fresh = await browser.newContext({
    ...mobile, storageState: await context.storageState(),
    locale: "en-CA", reducedMotion: "reduce", ignoreHTTPSErrors: true,
  });
  try {
    const cold = await fresh.newPage();
    await standalone(cold);
    watch(cold);
    await cold.clock.setFixedTime(new Date("2026-11-28T12:00:00-08:00")); // same month as the dismissal above
    await cold.addInitScript("window.requestIdleCallback = () => 1"); // no idle warming
    await cold.addInitScript(`new MutationObserver(() => { if (document.querySelector(".start")) window.toldToBegin = true; }).observe(document, { childList: true, subtree: true })`);

    // C78: on slow 3G (400 kbps, 400 ms), allow only the entry and its modulepreloads.
    // Hold every other script until the synced figures have actually had a frame to paint.
    const cdp = await fresh.newCDPSession(cold);
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 400, downloadThroughput: 400_000 / 8, uploadThroughput: 400_000 / 8, connectionType: "cellular3g",
    });
    const html = readFileSync("dist/app/index.html", "utf8");
    const first = new Set(Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g), (match) => match[1]!));
    const gate = () => {
      let release!: () => void;
      const wait = new Promise<void>((resolve) => { release = resolve; });
      return { wait, release };
    };
    const homePaint = gate(), firstTab = gate(), firstSwipe = gate();
    const loaded: string[] = [];
    await cold.route("**/assets/*.js", async (route) => {
      const path = new URL(route.request().url()).pathname;
      loaded.push(path);
      if (!first.has(path)) await homePaint.wait;
      if (path.startsWith("/assets/More-")) await firstTab.wait;
      if (path.startsWith("/assets/edge-")) await firstSwipe.wait;
      return route.continue();
    });
    await cold.goto(ORIGIN, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await cold.getByText("Synced", { exact: true }).waitFor();
    assert.equal(await cold.evaluate("window.toldToBegin === true"), false, "with statements on their way, nobody is told how to begin");
    const placeholder = cold.locator('.dashboard-insights[aria-busy="true"] .skeleton').first();
    await placeholder.waitFor();
    await cold.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))");
    const figures = cold.locator(".dashboard-amount + .figure-chars");
    await figures.first().waitFor();
    assert.deepEqual(await figures.allTextContents(), await page.locator(".dashboard-amount").allTextContents());
    assert.ok(!loaded.some((path) => /\/(More|Ledger|edge|gestures|Ask)-/.test(path)), "no idle warming before the first tap");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    const plansTop = () => cold.locator(".dashboard-plans").evaluate((el) => el.getBoundingClientRect().top + scrollY);
    const beforeInsights = await plansTop();
    homePaint.release();
    const findings = cold.locator(".dashboard-insights:not([aria-busy]) .insight");
    await findings.first().waitFor();
    assert.equal(await placeholder.count(), 0);
    // (three in sight; with more, the way to all of them says how many)
    const allFound = cold.locator(".insight-all");
    assert.equal(await allFound.count() ? await allFound.innerText() : "", beforeDismiss - 1 > 3 ? `All ${beforeDismiss - 1}` : "");
    assert.ok(loaded.some((path) => path.startsWith("/assets/Insights-") && !first.has(path)), "the findings arrived separately");
    const initial = new Set(loaded);
    assert.ok(Math.abs(await plansTop() - beforeInsights) < 1, "the budgets above the findings stayed in place");
    assert.equal(await cold.locator(".dashboard-insights").evaluate((el) => el.parentElement!.lastElementChild === el), true, "nothing under the findings to move");
    console.log("C78: slow 3G home painted with lazy scripts held, then the findings respected the prior dismissal and moved nothing");
    const sheets = await cold.locator('link[rel="stylesheet"]').evaluateAll((links) => links.map((link) => new URL((link as HTMLLinkElement).href).pathname.replace(/-[^/]*$/, "")));
    assert.deepEqual(sheets.sort(), ["/assets/Bloom", "/assets/Insights", "/assets/app"], "only the first stylesheet, the flowers' and the findings' own on a cold home");

    // Use the already synced phone before the cold screen reloads and retry probes.
    // The initial request set above stays frozen. Each cold reload below starts a new log.
    await cold.emulateMedia({ reducedMotion: "no-preference" });
    // C67: real touch input, so Chromium can take a vertical drag for scrolling.
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const lift = async () => {
      // Release from rest so the distance determines dismissal, and scrolling leaves no momentum.
      await new Promise((done) => setTimeout(done, 160));
      await touch("touchEnd");
    };
    const settle = async () => {
      await until(cold, '!document.documentElement.className.includes("moving-")', "screen settled");
      await cold.evaluate("Promise.all(document.getAnimations().map(a => a.finished.catch(() => undefined)))");
    };
    await cold.locator(".nav-more").tap();
    await cold.locator(".screen-loading").waitFor();
    assert.equal(await cold.evaluate("history.state?.moneylens"), "more");
    firstTab.release();
    const sheet = cold.locator(".sheet");
    const headerBox = sheet.locator(".hero-head");
    await headerBox.waitFor();
    await settle();
    const box = (await sheet.boundingBox())!;
    const handle = (await headerBox.boundingBox())!;
    const x = handle.x + handle.width / 2, y = handle.y + handle.height / 2;
    await touch("touchStart", x, y);
    await touch("touchMove", x, y + 20);
    await until(cold, `Math.abs(document.querySelector(".sheet").getBoundingClientRect().y - ${box.y + 20}) < 2`, "the sheet follows the finger");
    await lift();
    await settle();
    assert.ok(Math.abs((await sheet.boundingBox())!.y - box.y) < 1, "a small pull springs back");
    await touch("touchStart", x, y);
    await touch("touchMove", x, y + box.height * 0.4);
    await lift();
    await sheet.waitFor({ state: "detached" });
    await homeTitle(cold).waitFor();
    // Throttle just the cold stylesheet: even if the module wins by several frames,
    // the first frame with a real day heading must already have its Ledger type size.
    const ledgerCss = "**/assets/Ledger-*.css";
    let release!: () => void;
    const slow = new Promise<void>((resolve) => { release = resolve; });
    await cold.route(ledgerCss, async (route) => { await slow; await route.continue(); }, { times: 1 });
    const firstHeading = cold.evaluate<string>(`new Promise(resolve => {
      requestAnimationFrame(function sample() {
        const heading = document.querySelector("main h3.day-head");
        if (heading) resolve(getComputedStyle(heading).fontSize);
        else requestAnimationFrame(sample);
      });
    })`);
    try {
      await Promise.all([
        cold.waitForRequest(ledgerCss), cold.waitForResponse("**/assets/Ledger-*.js"),
        cold.locator(".nav-ledger").click(),
      ]);
      await cold.locator(".screen-loading").waitFor();
      await cold.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
      assert.equal(await cold.locator(".day-head").count(), 0, "wait for CSS before rendering the ledger");
    } finally {
      release();
    }
    // With the preview script still in flight the first edge gesture must complete
    // a plain Back, leaving neither a translated page nor a detached preview.
    await cold.locator(".nav-ledger").tap();
    await cold.locator(".line-head").first().waitFor();
    await settle();
    await touch("touchStart", 18, 500);
    await touch("touchMove", 70, 500);
    await touch("touchMove", 190, 500);
    await lift();
    await homeTitle(cold).waitFor();
    await settle();
    assert.equal(await cold.evaluate("history.state?.moneylens ?? null"), null);
    assert.equal(await cold.locator(".previous-screen, main.swiping").count(), 0);
    assert.ok(loaded.some((path) => path.startsWith("/assets/edge-")), "standalone preview requested on demand");
    const preview = cold.waitForResponse("**/assets/edge-*.js");
    firstSwipe.release();
    await (await preview).finished();
    console.log("C78: first tab, sheet pull and standalone Back passed without idle warming");
    await cold.locator(".nav-ledger").click();
    await cold.locator(".line-head").first().waitFor();
    await settle();
    const finalHeading = await cold.locator("main h3.day-head").first().evaluate(el => getComputedStyle(el).fontSize);
    assert.equal(finalHeading, "14px"); // --text-sm
    assert.equal(await firstHeading, finalHeading, "the first frame already has the final heading size");
    console.log("C75: throttled Ledger stylesheet, day heading on first paint", finalHeading);
    await touch("touchStart", 18, 500);
    await touch("touchMove", 20, 460);
    await touch("touchMove", 23, 350);
    await lift();
    await until(cold, "scrollY > 0", "a vertical edge gesture scrolls");
    assert.equal(await cold.evaluate("history.state?.moneylens"), "ledger");
    const left = (await cold.locator("main").boundingBox())!.x;
    await touch("touchStart", 18, 500);
    await touch("touchMove", 70, 500);
    await touch("touchMove", 190, 500);
    await until(cold, `Math.abs(document.querySelector("main").getBoundingClientRect().x - ${left + 172}) < 2`, "the screen follows the finger");
    await lift();
    await homeTitle(cold).waitFor();
    await settle();
    assert.equal(await cold.evaluate("history.state?.moneylens ?? null"), null, "one edge swipe went back one step");
    // More -> Owner -> More -> Privacy, without a transition wait. Sample the
    // first render microtask so even a fast browser can catch a stale menu.
    await cold.locator(".nav-more").tap();
    const ownerAction = cold.getByRole("button", { name: "Owner", exact: true });
    const moreButton = (await cold.locator(".nav-more").boundingBox())!;
    assert.deepEqual(await ownerAction.evaluate(async el => {
      (el as HTMLButtonElement).click();
      await Promise.resolve();
      return [history.state?.moneylens, document.querySelector(".page")?.getAttribute("data-at"),
        !!document.querySelector("main .sheet .nav-privacy")];
    }), ["owner", "owner", false], "the outgoing menu has no live actions after selection");
    await touch("touchStart", moreButton.x + moreButton.width / 2, moreButton.y + moreButton.height / 2);
    await touch("touchEnd");
    await cold.locator(".sheet .nav-privacy").tap();
    await title(cold, "Privacy and data").waitFor();
    assert.equal(await cold.evaluate("history.state?.moneylens"), "privacy", "one immediate More tap reopened the sheet");
    console.log("C67: rapid Owner, More and Privacy navigation passed");
    // C80: a statement looked at is a step of the import's own list. A swipe from the edge leads back to the list, which
    // still holds what was read, and the page is put back where it stands; one more leads out of the import.
    await cold.getByRole("navigation").getByRole("button", { name: "Home", exact: true }).tap();
    await homeTitle(cold).waitFor();
    await settle();
    await cold.getByRole("navigation").getByRole("button", { name: "Import", exact: true }).tap();
    await cold.locator("#statement-file").waitFor({ state: "attached" });
    await cold.setInputFiles("#statement-file", file("everything.ofx", TWO_ACCOUNTS));
    await cold.getByRole("heading", { name: "2 statements", exact: true }).waitFor();
    await settle();
    await cold.locator(".many-row").first().tap();
    await cold.getByRole("heading", { name: "Check before saving", exact: true }).waitFor();
    assert.equal(await cold.evaluate("history.state?.looking !== undefined && history.state?.depth === 2"), true);
    const swipe = async (gone = false) => {
      if (gone) await cold.evaluate(LAID);
      await touch("touchStart", 18, 500);
      await touch("touchMove", 70, 500);
      await touch("touchMove", 190, 500);
      if (gone) await cold.evaluate("document.getElementById('laid').remove()");
      await lift();
    };
    await swipe();
    await cold.getByRole("heading", { name: "2 statements", exact: true }).waitFor();
    await settle();
    assert.equal(await cold.evaluate("history.state?.moneylens + (history.state?.looking ?? '')"), "import");
    assert.equal(await cold.locator(".previous-screen, main.swiping").count(), 0);
    assert.ok(Math.abs((await cold.locator("main").boundingBox())!.x - left) < 1, "the page stands where it stood");
    // (this time what the finger lies on is taken away while it goes: see C68)
    await swipe(true);
    await homeTitle(cold).waitFor();
    await settle();
    assert.equal(await cold.evaluate("history.state?.moneylens ?? null"), null);
    assert.equal(await cold.locator(".previous-screen, main.swiping").count(), 0);
    // (outside an installed app the edge is the browser's: Safari and Android slide the last page in themselves, and say so.
    // The app, which hears of it only then, changes without moving it once more)
    await cold.locator(".nav-ledger").click();
    await cold.locator(".line-head").first().waitFor();
    await settle();
    assert.deepEqual(await cold.evaluate(`(async () => {
      const own = document.startViewTransition, name = "hasUAVisualTransition", said = Object.getOwnPropertyDescriptor(PopStateEvent.prototype, name);
      let moves = 0;
      document.startViewTransition = (update) => { moves++; return own.call(document, update); };
      Object.defineProperty(PopStateEvent.prototype, name, { configurable: true, get: () => true });
      history.back();
      await new Promise((done) => setTimeout(done, 700));
      Object.defineProperty(PopStateEvent.prototype, name, said);
      delete document.startViewTransition;
      return [moves, document.querySelector(".page").dataset.at, document.documentElement.className.includes("moving")];
    })()`), [0, "home", false], "what the browser has moved is not moved again");
    console.log("C80: a swipe from the edge leads from a statement to its list, and from the list out of the import");
    console.log("C67: category push/pop, heading focus, scroll restoration, reduced motion, sheet pulls and standalone edge gestures passed");
    await cdp.detach();
    await cold.emulateMedia({ reducedMotion: "reduce" });

    const tabs = new Map<string, string>();
    const screens = [
      ["import", "Import a statement"], ["budgets", "Budgets"], ["more", "More"], ["worth", "What you have"],
      ["devices", "Devices and activity"], ["erase", "Erase the vault"], ["sort", "Quick sort"],
      ["goals", "Goals"], ["trips", "Trips"], ["rules", "Rules and names"], ["review", "Month in review"],
      ["overview", "Overview"], ["report", "Year report"], ["privacy", "Privacy and data"],
      ["feedback", "Send feedback"], ["survey", "Help us improve"], ["owner", "Owner"],
      ["doc-terms", "Terms and notices"], ["doc-privacy", "Terms and notices"], ["doc-disclaimers", "Terms and notices"],
    ] as const;
    for (const [step, heading] of screens) {
      await cold.evaluate((moneylens) => history.replaceState({ moneylens, depth: 1 }, ""), step);
      loaded.length = 0;
      await cold.reload();
      await title(cold, heading).waitFor();
      if (step === "worth") await cold.locator(".worth-summary").waitFor();
      if (step === "privacy") await cold.locator(".research-privacy").waitFor();
      if (step === "owner") await cold.locator(".research-owner").waitFor();
      if (step.startsWith("doc-")) await cold.locator("article.legal").waitFor();
      await cold.locator(".hero-head .back-btn").waitFor();
      await withinInsets(cold, step);
      // An edge preview or shared helper can arrive before the screen on a restored history step.
      const name = step.startsWith("doc-") ? "consent" : step === "rules" ? "rulesnames" : step === "worth" ? "worthdetails" : step;
      const chunk = loaded.find((path) => !initial.has(path) && path.toLowerCase().startsWith(`/assets/${name}-`));
      assert.ok(chunk, `${step} needed no new script beyond the first screen`);
      if (step === "import" || step === "budgets" || step === "more") tabs.set(step, chunk);
    }
    assert.equal(new Set(tabs.values()).size, 3, "the three tabs load separately");

    // Hold Import to see the loading state, then abort its script. Retrying on the same build
    // must fetch the module again without navigating away or losing this history step.
    const isImport = (url: URL) => url.pathname === tabs.get("import");
    let drop!: () => void;
    const held = new Promise<void>((resolve) => { drop = resolve; });
    await cold.route(isImport, async (route) => { await held; await route.abort(); }, { times: 1 });
    const before = await cold.evaluate("performance.timeOrigin");
    await cold.getByRole("navigation").getByRole("button", { name: "Import", exact: true }).click();
    const header = cold.getByRole("heading", { level: 1, name: "Import a statement", exact: true });
    await cold.locator(".screen-loading").waitFor();
    await header.waitFor();
    const top = await header.boundingBox();
    drop();
    const failed = cold.locator(".screen-failed");
    await failed.filter({ hasText: "This page didn't open: the network, or a new version" }).waitFor();
    const retry = failed.getByRole("button", { name: "Try again", exact: true });
    await Promise.all([cold.waitForRequest((request) => isImport(new URL(request.url()))), retry.click()]);
    await cold.locator("#statement-file").waitFor({ state: "attached" });
    assert.equal(await cold.evaluate("performance.timeOrigin"), before, "retry unnecessarily reloaded the page");
    assert.equal(await cold.evaluate("history.state?.moneylens"), "import");
    assert.equal((await header.boundingBox())?.y, top?.y, "the loading header moved");

    // Failing just the stylesheet must also leave a retryable screen, with no broken link cached. (It is asked for twice:
    // ahead, and as a sheet of the page's. One of the two that fails is nothing anybody sees.)
    await cold.route("**/assets/Import-*.css", (route) => route.abort(), { times: 2 });
    await cold.reload();
    await retry.waitFor();
    await retry.click();
    await cold.locator("#statement-file").waitFor({ state: "attached" });
    assert.equal(await cold.locator('link[href*="/assets/Import-"]').count(), 1);

    // A newer entry script on the server requires a whole new document. The actual navigation
    // gets the real test build, still at Import.
    await cold.route(isImport, (route) => route.abort(), { times: 1 });
    await cold.reload();
    await retry.waitFor();
    await cold.route(`${ORIGIN}/`, (route) => {
      assert.equal(route.request().isNavigationRequest(), false);
      return route.fulfill({ contentType: "text/html", body: '<script type="module" src="/assets/app-NEWBUILD.js"></script>' });
    }, { times: 1 });
    await Promise.all([cold.waitForRequest((request) => request.isNavigationRequest()), retry.click()]);
    await cold.locator("#statement-file").waitFor({ state: "attached" });
    await cold.close();

    // With normal idle time, the home asks for tab scripts and their styles without a tap.
    const warm = await fresh.newPage();
    watch(warm);
    await warm.route("**/assets/*.js", (route) => route.continue());
    const styles = ["Ledger", "Import", "Budgets", "More"].map(name => warm.waitForResponse(`**/assets/${name}-*.css`));
    await Promise.all([...Array.from(tabs.values(), (path) => warm.waitForResponse(`${ORIGIN}${path}`)), ...styles, warm.goto(ORIGIN)]);
    for (const response of await Promise.all(styles)) {
      assert.equal(response.status(), 200);
      assert.match(response.headers()["cache-control"] ?? "", /immutable/);
    }
    await homeTitle(warm).waitFor();
    // C76: an idle Transactions preload must not bring the sheet (or its stylesheet) with it.
    assert.ok(!asked.some((line) => line.includes("/assets/Ask-")), "Ask loaded before its first tap");
    // Until the sheet is there the home stays as it is, its button saying that it is on its way: no page's outline is
    // drawn into the middle of it meanwhile.
    let send = (): void => {};
    const sent = new Promise<void>((done) => { send = done; });
    await warm.route("**/assets/Ask-*.js", async (route) => { await sent; await route.continue(); });
    const came = Promise.all([warm.waitForResponse("**/assets/Ask-*.js"), warm.waitForResponse("**/assets/Ask-*.css")]);
    await warm.getByRole("button", { name: "Ask", exact: true }).tap();
    await warm.locator('.ask-entry[aria-busy="true"]').waitFor();
    assert.equal(await warm.locator(".screen-loading").count(), 0, "the home gave way to an outline while the sheet's code came");
    assert.ok(await warm.locator(".dashboard-month").isVisible());
    send();
    await came;
    const warmSheet = warm.getByRole("dialog");
    const warmQuestion = warmSheet.locator('form input[type="text"]');
    await warmQuestion.fill("How much did I spend in October 2026?");
    await warmQuestion.press("Enter");
    await warmSheet.locator(".ask-answer").first().waitFor();
    // This phone has only opened the vault and asked once. Only counts can leave it.
    const counts = await flushCounts(warm);
    assert.deepEqual(counts, { "vault-opened": 1, ask: 1 });
    await warm.goBack();
    await warmSheet.waitFor({ state: "detached" });
    await homeTitle(warm).waitFor();
    console.log(`按需加载与重试通过 / ${screens.length} cold screens, retry, new build and idle tabs passed`);
  } finally {
    await fresh.close();
  }

  // ---- signing out. When the server cannot be told, the page does not say it is done: the session is still there.
  await page.route("**/api/session/end", (route) => route.abort());
  await place(page, "Sign out");
  await page.getByRole("alert").filter({ hasText: "Couldn't reach the server, so you are still signed in. Try again." }).waitFor();
  // (on a phone, signing out is behind "more": still there, and the vault still open)
  await title(page, "More").waitFor();
  assert.equal((await standing(page)).status, 200);
  await screen(page, "sign-out-failed-en");
  await page.unroute("**/api/session/end");
  // told, the session is over, here and on the server
  await place(page, "Sign out");
  await title(page, "Your spending, in bloom").waitFor();
  await page.getByText("You're signed out.").waitFor();
  assert.equal((await standing(page)).status, 401);
  await page.reload();
  await title(page, "Your spending, in bloom").waitFor();

  await page.getByRole("link", { name: "Sign in with your changle.ca account" }).click();
  await homeTitle(page).waitFor();
  await page.getByText("Synced", { exact: true }).waitFor();
  await noSecrets(page);
  await screen(page, "signed-in-again-en");

  // C50：只让此页看到编造的回退，实际测试服务器不变。 Only this page sees the invented rollback; the test server stays intact.
  const recoveryVault = (await standing(page)).vault!;
  const rollback = new MemoryRemote(recoveryVault);
  const rollbackEmpty = rollback.snapshot();
  let recoveryWrites = 0;
  const recoveredWire = async (route: Route): Promise<void> => {
    const request = route.request();
    if (new URL(request.url()).pathname.endsWith("/pull")) {
      const { vault, since } = request.postDataJSON() as { vault: string; since: number };
      await route.fulfill({ contentType: "application/octet-stream", body: Buffer.from(packPulled(await rollback.pull(vault, since))) });
    } else {
      const push = unpackPush(new Uint8Array(request.postDataBuffer()!));
      assert.ok(push, "编造的恢复请求可读 / invented recovery request is readable");
      recoveryWrites++;
      await route.fulfill({ contentType: "application/octet-stream", body: Buffer.from(packPushed(await rollback.push(push.vault, push.writes))) });
    }
  };
  await page.route("**/api/sync/*", recoveredWire);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await homeTitle(page).waitFor();
  await page.getByRole("button", { name: "Recover after the server went back", exact: true }).click();
  await title(page, "Privacy and data").waitFor();
  const recovery = page.locator('section[aria-labelledby="sync-recovery"]');
  await recovery.getByText(/records deleted on only one side may return/).waitFor();
  await screen(page, "server-older-en");
  await recovery.getByRole("button", { name: "Put this device's copy back", exact: true }).click();
  assert.equal(recoveryWrites, 0, "确认前不发送 / no writes before confirmation");
  await recovery.getByRole("button", { name: "Cancel and keep things as they are", exact: true }).click();
  assert.deepEqual(rollback.snapshot(), rollbackEmpty);
  await railLanguage(page, "中文");
  await recovery.getByRole("button", { name: "把这台设备的账送回服务器", exact: true }).click();
  await screen(page, "server-older-put-confirm-zh");
  await recovery.getByRole("button", { name: "确定合并并送回", exact: true }).click();
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.ok(rollback.size > 0, "本机账已送回 / the device's copy was put back");
  assert.ok(recoveryWrites > 0);
  assert.equal(await recovery.count(), 0);
  rollback.restore(rollbackEmpty);
  await page.reload();
  await recovery.getByRole("button", { name: "改用服务器的账", exact: true }).click();
  assert.equal(await recovery.getByRole("button", { name: "确定清本机缓存并重新取账", exact: true }).count(), 0, "先提供导出 / exports are offered first");
  const beforeTaking = recoveryWrites;
  for (const name of ["导出交易（CSV）", "导出分类、预算等（JSON）"]) {
    const button = recovery.getByRole("button", { name, exact: true });
    await button.waitFor();
    const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
    assert.equal(await download.failure(), null, "编造的数据导出成功 / invented data exported");
  }
  await recovery.getByRole("button", { name: "已提供导出，继续确认", exact: true }).click();
  await screen(page, "server-older-take-confirm-zh");
  await recovery.getByRole("button", { name: "取消，先保留现状", exact: true }).click();
  assert.equal(recoveryWrites, beforeTaking, "导出与取消不发送账本 / export and cancellation do not push records");
  assert.ok((await page.evaluate(STORED) as Stored).entries > 1, "确认前缓存仍在 / cache remains before confirmation");
  await recovery.getByRole("button", { name: "改用服务器的账", exact: true }).click();
  await recovery.getByRole("button", { name: "已提供导出，继续确认", exact: true }).click();
  await railLanguage(page, "English");
  await screen(page, "server-older-take-confirm-en");
  await recovery.getByRole("button", { name: "Confirm clear cache and fetch again", exact: true }).click();
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.equal(recoveryWrites, beforeTaking, "采用服务器不上传账本 / taking server uploads no records");
  assert.equal(await recovery.count(), 0);
  assert.equal((await page.evaluate(STORED) as Stored).entries, 0, "编造的服务器为空，本机也为空 / invented server and device are empty");
  await page.unroute("**/api/sync/*", recoveredWire);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.ok((await page.evaluate(STORED) as Stored).entries > 1, "实际测试服务器未变 / actual test server is intact");
  console.log("服务器回退：两条出路、双语、确认与取消、导出先于清缓存均通过 / server rollback: both paths, both languages, confirmations, cancellation and export before clearing passed");
  await place(page, "Sign out");
  await title(page, "Your spending, in bloom").waitFor();

  // ---- an account that was not invited is told so, and gets no session
  assert.equal((await peek(`${server.base}/test/who`, JSON.stringify({ id: "utestcccc3" }))).status, 200);
  await page.getByRole("link", { name: "Sign in with your changle.ca account" }).click();
  await page.getByText("This account hasn't been invited yet.").waitFor();
  assert.equal(page.url(), `${ORIGIN}/`);
  assert.equal((await standing(page)).status, 401);
  await screen(page, "not-invited-en");

  // ---- nothing was asked of anyone but this origin, and of the main site for the one hop of each sign-in (T-8)
  const elsewhere = asked.filter((line) => !line.includes(` ${ORIGIN}/`) && !/^GET https:\/\/main\.changle\.test\/tools\/finance\?handoff=[A-Za-z0-9_-]{43}$/.test(line));
  assert.deepEqual(elsewhere, [], "the page asked somewhere else");
  // and nothing went wrong on the page but the answers it was meant to get: signed out (401), not invited (403), told to slow down (429), a vault no longer open (423), a vault gone (404, the answers made here), the requests cut off on purpose, and the worker from a blob refused by the policy's own line for workers (without it, a worker falls back to script-src, which would refuse it too)
  const expected = [/status of 401 \(/, /status of 403 \(/, /status of 429 \(/, /status of 423 \(/, /status of 404 \(/, /net::ERR_FAILED/, /Creating a worker from 'blob:[^']*' violates the following Content Security Policy directive: "worker-src 'self'"/];
  assert.deepEqual(errors.filter((line) => !expected.some((known) => known.test(line))), []);


  // C68: real touch events on the invented demo: a finger run along the home's months, one that scrolls the page
  // instead, a tap on a petal, and the month's own line on the overview. Each owns its whole gesture, including the release.
  const living = await browser.newContext({ ...mobile, timezoneId: "America/Vancouver" });
  try {
    const home = await living.newPage();
    const requests: string[] = [];
    home.on("request", (r) => { if (r.url().includes("/api/")) requests.push(r.url()); });
    await home.clock.install({ time: new Date("2026-11-28T11:00:00-08:00") });
    await home.goto(ORIGIN + "/demo");
    const months = home.locator(".months"), amount = home.locator(".dashboard-amount");
    const chosen = home.locator('.months-row button[aria-pressed="true"]');
    await months.waitFor();
    assert.equal(await home.locator(".pull-sync").count(), 0);
    const touch = await living.newCDPSession(home);
    const finger = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
      touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const bars = (await months.boundingBox())!, y = bars.y + 48;
    const over = (i: number): number => bars.x + bars.width * (i + 0.5) / 6;
    assert.equal(said(await chosen.getAttribute("aria-label")), "2026 年 11 月，花了 $3,225.93");
    // across: the month under the finger as it goes, and the one it was let go on stays; the card and what is under it follow
    await finger("touchStart", over(5), y);
    await finger("touchMove", over(4), y + 4);
    await home.locator(".dashboard-month.is-running").waitFor();
    assert.equal(said(await chosen.getAttribute("aria-label")), "2026 年 10 月，花了 $2,936.78");
    await finger("touchMove", over(2), y + 4);
    await finger("touchEnd");
    await home.locator(".dashboard-month:not(.is-running)").waitFor();
    assert.match(said(await chosen.getAttribute("aria-label")), /^2026 年 8 月，花了 \$/);
    assert.ok((await chosen.getAttribute("aria-label"))!.endsWith(await amount.innerText()));
    await home.getByRole("heading", { name: /^8 月花在哪/ }).waitFor();
    // up: the page scrolls, and the month stays
    await finger("touchStart", over(1), y);
    for (const up of [30, 80, 140]) await finger("touchMove", over(1) + 2, y - up);
    await finger("touchEnd");
    await until(home, "scrollY > 60", "a finger moving up over the bars scrolls the page");
    assert.match(said(await chosen.getAttribute("aria-label")), /^2026 年 8 月/);
    await home.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await home.locator(".months-row button").last().tap();
    assert.equal(await amount.innerText(), "$3,225.93");
    // the month's flower: it is there to be seen; a tap on one of its outer petals says what they are (the rent) and leads
    // to those lines, one on its heart says what was kept, and one beside it puts it all back
    const flower = home.locator(".bloom-stage"), asked = home.locator(".bloom-pick"), worth = home.locator(".bloom-worth");
    assert.match(await flower.getAttribute("aria-label") ?? "", /^这个月花的钱画成一朵花：住房 54%、/);
    assert.equal(await worth.innerText(), "一瓣花掉 $50\n一籽留下 $50");
    await until(home, `(() => {
      const it = document.querySelector(".bloom-stage canvas"), small = document.createElement("canvas");
      small.width = small.height = 60;
      it.dispatchEvent(new Event("redraw"));
      const pen = small.getContext("2d");
      pen.drawImage(it, 0, 0, 60, 60);
      return pen.getImageData(0, 0, 60, 60).data.filter((a, i) => i % 4 === 3 && a > 200).length > 700;
    })()`, "the flower is drawn");
    await flower.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await until(home, '!document.querySelector(".bloom-stage canvas").hasAttribute("data-moving")', "the flower is open and at rest");
    const bed = (await flower.boundingBox())!, touched = (x: number, y: number) => home.touchscreen.tap(bed.x + bed.width * x, bed.y + bed.height * y);
    await touched(0.27, 0.37);
    assert.equal(await asked.innerText(), "住房\n$1,750.00\n54%");
    await touched(0.5, 0.36);
    assert.match(await asked.innerText(), /^留下\n\$1,6\d\d\.\d\d\n3\d%$/);
    await touched(0.03, 0.03);
    await worth.waitFor();
    await touched(0.27, 0.37);
    await asked.tap();
    await home.locator(".ledger-only-head", { hasText: "住房" }).waitFor();
    await home.goBack();
    await months.waitFor();
    await home.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    // the year told in petals: not offered in November on the home, but over the year's report; on by a tap anywhere and
    // back by one on the left, a figure in each scene; and at its end a picture without an amount, until one is asked for
    assert.equal(await home.getByText("你的 2026，开成了一朵花", { exact: true }).count(), 0);
    await home.locator(".month-more").tap();
    await home.getByRole("button", { name: "年度报告", exact: true }).first().tap();
    await home.getByRole("button", { name: "看 2026 开成什么花", exact: true }).tap();
    const tale = home.locator("dialog.year"), told = (words: string) => tale.locator(".year-words").getByText(words, { exact: true }).waitFor();
    await tale.getByRole("heading", { name: "你的 2026", exact: true }).waitFor();
    await tale.getByRole("button", { name: "看它们开花", exact: true }).tap();
    await told("6 个月，一共花了");
    await home.touchscreen.tap(300, 420);
    await told("花得最多的一个月");
    await home.touchscreen.tap(20, 420);
    await told("6 个月，一共花了");
    await home.keyboard.press("ArrowRight");
    for (const words of ["合在一起，是这样一朵花", "去得最多的一家"]) { await tale.getByRole("button", { name: "下一张", exact: true }).tap(); await told(words); }
    while (!await tale.locator(".keep-picture").count()) await tale.getByRole("button", { name: "下一张", exact: true }).tap();
    const poster = tale.locator(".keep-picture"), drawn = (): Promise<number> => poster.evaluate((it: HTMLCanvasElement) => { const { data } = it.getContext("2d")!.getImageData(0, 0, it.width, it.height); let sum = 0; for (let i = 0; i < data.length; i += 41) sum = (sum * 31 + data[i]!) % 1_000_003; return it.width === 1080 && it.height === 1440 ? sum : 0; });
    await until(home, `document.querySelector(".keep-picture").width === 1080`, "the picture is drawn");
    await home.waitForTimeout(400);
    const plain = await drawn();
    await tale.getByLabel("写上金额", { exact: true }).check();
    await home.waitForTimeout(400);
    assert.notEqual(await drawn(), plain, "the amounts are written on it when they are asked for");
    const saved = home.waitForEvent("download");
    await tale.getByRole("button", { name: "存成图片", exact: true }).tap();
    assert.equal((await saved).suggestedFilename(), "moneylens-2026.png");
    await home.goBack();
    await tale.waitFor({ state: "detached" });
    await home.getByRole("heading", { name: "年度报告", exact: true }).waitFor();
    await home.goBack();
    await home.goBack();
    await months.waitFor();
    // a month gone by is told with its flower, which can be taken along by itself
    await home.locator(".month-more").tap();
    await home.getByRole("button", { name: "上个月", exact: true }).tap();
    await home.getByRole("button", { name: "看 10 月的小结", exact: true }).tap();
    const cover = home.locator(".review-cover"), taken = home.locator("dialog.ask-sheet");
    await cover.getByRole("button", { name: "存成图", exact: true }).tap();
    await taken.getByRole("heading", { name: "带走 10 月这朵花", exact: true }).waitFor();
    await until(home, `document.querySelector(".keep-picture").width === 1080`, "the month's picture is drawn");
    await home.waitForTimeout(400);
    const month = home.waitForEvent("download");
    await taken.getByRole("button", { name: "存成图片", exact: true }).tap();
    assert.equal((await month).suggestedFilename(), "moneylens-2026-10.png");
    await home.goBack();
    await taken.waitFor({ state: "detached" });
    await cover.locator(".bloom-worth").waitFor();
    await home.goBack();
    await home.goBack();
    await months.waitFor();
    // the month's line on the overview: by the day under the finger, then back to all of it
    await home.locator(".month-more").tap();
    const line = home.locator(".overview-hero .month-line"), figure = home.locator(".overview-hero-amount");
    await line.waitFor();
    assert.equal(await line.locator("svg").evaluate((el) => getComputedStyle(el).animationName), "month-draw");
    await until(home, '!document.documentElement.className.includes("moving-")', "the overview at rest");
    const box = (await line.boundingBox())!;
    await finger("touchStart", box.x + 22, box.y + 36);
    await finger("touchMove", box.x + 14 + (box.width - 28) / 3, box.y + 36);
    await home.locator('.month-line[aria-valuenow="10"].is-running').waitFor();
    assert.equal(await figure.innerText(), "$2,371.09");
    assert.equal(said(await home.locator(".overview-hero .month-line-key-then").innerText()), "10 月 $2,179.99");
    assert.equal(await home.locator(".overview-hero .month-story").innerText(), "比上个月这时多花 $191.10");
    await finger("touchEnd");
    await home.locator('.month-line[aria-valuenow="28"]').waitFor();
    assert.equal(await figure.innerText(), "$3,225.93");
    await home.goBack();
    await months.waitFor();
    await until(home, '!document.documentElement.className.includes("moving-")', "the home at rest");
    for (const [bar, ink] of [[".spend-bar", ".spend-fill"], [".budget-over .dial", ".ring-fill"], [".goal-plan .dial", ".ring-fill"]] as const) {
      const meter = home.locator(bar).first();
      await meter.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await until(home, `document.querySelector("${bar}").dataset.grow === "done" && !document.querySelector("${bar} ${ink}").getAnimations().length`, bar + " fills on entry");
      assert.ok(await meter.locator(ink).evaluate((el) => el.getBoundingClientRect().width > 0));
    }
    await standalone(home);
    await home.goto(ORIGIN + "/demo");
    await home.locator(".pull-sync").waitFor({ state: "attached" });
    await home.evaluate(() => window.scrollTo(0, 0));
    await finger("touchStart", over(3), y);
    await finger("touchMove", over(3) - 23, y + 110);
    await home.locator('.pull-sync[data-phase="ready"]').waitFor();
    assert.match(said(await chosen.getAttribute("aria-label")), /^2026 年 11 月/, "a diagonal pull cannot also choose a month");
    // (it says so for less than a second: written down as it comes, and not looked for while it may be gone again)
    await home.evaluate(() => {
      const at = document.querySelector<HTMLElement>(".pull-sync")!, seen: string[] = (window as unknown as { pulled: string[] }).pulled = [];
      new MutationObserver(() => { seen.push(`${at.dataset.phase} ${at.textContent}`); }).observe(at, { attributes: true, childList: true, subtree: true, characterData: true });
    });
    await finger("touchEnd");
    await until(home, 'window.pulled.some((said) => said.startsWith("done") && said.includes("已同步"))', "pulled, it syncs and says so");
    await until(home, 'document.querySelector(".pull-sync").dataset.phase === "idle"', "pull settles back");
    // What the finger lies on is taken away under it (a flower's empty place, when the flower comes): a browser then tells the
    // rest of that touch to nobody else, and the page stayed pulled down. It lets go all the same.
    await home.evaluate(() => { (window as unknown as { pulled: string[] }).pulled.length = 0; window.scrollTo(0, 0); });
    await home.evaluate(LAID);
    await finger("touchStart", over(3), y);
    await finger("touchMove", over(3) - 23, y + 110);
    await home.locator('.pull-sync[data-phase="ready"]').waitFor();
    await home.evaluate("document.getElementById('laid').remove()");
    await finger("touchEnd");
    await until(home, 'window.pulled.some((said) => said.startsWith("done") && said.includes("已同步"))', "what the finger lay on is gone, and it syncs");
    await until(home, 'document.querySelector(".pull-sync").dataset.phase === "idle"', "and settles back");
    // (the licences are a page of nothing but words. In a window of its own, as in a browser, it has no way out here: it comes in a sheet)
    await home.getByRole("button", { name: "更多", exact: true }).click();
    await home.locator(".foot a").click();
    const words = home.locator("dialog[open] .words");
    await words.filter({ hasText: /^心里有数 · MoneyLens/ }).waitFor();
    assert.equal(living.pages().length, 1, "the licences opened a window of their own");
    await screen(home, "licences-sheet-zh");
    await home.getByRole("button", { name: "关掉", exact: true }).click();
    await words.waitFor({ state: "detached" });
    await home.goBack();
    await home.locator(".spend-bar").first().waitFor();
    assert.deepEqual(requests, [], "sync stays in the demo room");
    // Freeze real meter growth mid-fill. Turning on Reduce Motion must expose
    // the final bar on the first frame, even if that animation never finishes.
    await home.locator(".spend-bar").first().evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await home.waitForFunction(() => {
      const growth = document.querySelector(".spend-fill")?.getAnimations()[0];
      if (!growth) return false;
      growth.pause();
      return true;
    });
    await reduceMotion(home);
    const still = await home.evaluate(() => new Promise<boolean>((done) => requestAnimationFrame(() => {
      const ink = document.querySelector(".spend-fill")!;
      done(!ink.getAnimations().length && getComputedStyle(ink).transform === "none");
    })));
    assert.ok(still, "switching on reduced motion cancels a live meter on its first frame");
    await home.reload();
    await months.waitFor();
    assert.equal(await home.locator('[data-grow="waiting"]').count(), 0);
    await home.locator(".month-more").tap();
    await line.waitFor();
    assert.equal(await line.locator("svg").evaluate((el) => getComputedStyle(el).animationName), "none");
    console.log("C68: months run along by a finger, scrolling over them, day 10 of the overview's line, meter growth, standalone pull and reduced motion passed");
  } finally {
    await living.close();
  }

  // ---- C20 demo, in a new browser context with no session and a fixed device day.
  // These are additional checks; all the real app's pictures and checks above stay as they were.
  const demoContext = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  try {
    const demoRequests: string[] = [], demoErrors: string[] = [];
    demoContext.on("request", (r) => demoRequests.push(r.url())); // includes the readers' workers
    // (a string, not a function: tsx would wrap a function's inner names in a helper the page does not have)
    await demoContext.addInitScript(`(() => {
      const count = { opens: 0, writes: 0 };
      globalThis.demoIdb = count;
      const open = IDBFactory.prototype.open;
      IDBFactory.prototype.open = function (...args) { count.opens++; return open.apply(this, args); };
      for (const name of ["add", "put", "delete", "clear"]) {
        const original = IDBObjectStore.prototype[name];
        Object.defineProperty(IDBObjectStore.prototype, name, { configurable: true, value: function (...args) {
          count.writes++;
          return Reflect.apply(original, this, args);
        } });
      }
    })();`);
    const demo = await demoContext.newPage();
    demo.on("pageerror", (e) => demoErrors.push(String(e)));
    demo.on("console", (m) => { if (m.type() === "error") demoErrors.push(m.text()); });
    await demo.clock.setFixedTime(new Date("2026-11-28T12:00:00-08:00"));
    const noticeZh = "账都是编的，关掉这一页就没了。";
    const noticeEn = "Invented money. Close the page and it is gone.";
    const banner = async (english = false): Promise<void> => {
      await demo.locator(".demo-notice").getByText(english ? noticeEn : noticeZh, { exact: true }).waitFor();
      assert.equal(await demo.getByRole("link", { name: english ? "About MoneyLens" : "了解心里有数", exact: true }).getAttribute("href"), "https://changle.ca/tools/finance");
      for (const name of ["锁上", "设备和记录", "退出登录", "清空保险库", "Lock", "Devices and activity", "Sign out", "Erase the vault"]) assert.equal(await demo.getByRole("button", { name, exact: true }).count(), 0);
      assert.equal(await demo.getByText("已同步", { exact: true }).count(), 0);
      assert.equal(await demo.getByText("Synced", { exact: true }).count(), 0);
      assert.equal(await demo.getByText("这个窗口不让网页存东西（比如无痕窗口），所以这台设备上什么都不会留，每次都从服务器取。", { exact: true }).count(), 0);
      assert.equal(await demo.getByText("This window won't let pages keep anything (a private window, for one), so nothing is kept on this device: everything comes from the server each time.", { exact: true }).count(), 0);
    };
    await demo.goto(ORIGIN + "/demo");
    await homeTitle(demo).waitFor();
    await banner();
    // (its home comes first and its other screens by themselves behind it, so that each of them opens at once: ui/Demo.tsx)
    const behind = [...readFileSync("web/app/ui/screens.ts", "utf8").matchAll(/import\("\.\/(\w+)"\)/g)].map(([, name]) => name!);
    assert.ok(behind.length > 10 && behind.includes("Ledger"));
    await until(demo, `${JSON.stringify(behind)}.every((name) => document.querySelector('link[rel="stylesheet"][href^="/assets/' + name + '-"]')?.sheet)`, "the demo's other screens come by themselves");
    assert.deepEqual(behind.filter((name) => !demoRequests.some((url) => new RegExp(`/assets/${name}-\\w+\\.js$`).test(url))), [], "and their scripts");
    const homeAccounts = demo.locator(".wallet-card-face");
    assert.equal(await homeAccounts.count(), 3);
    const initialAccounts = await homeAccounts.allTextContents();
    assert.ok(initialAccounts.every((s) => /\$[\d,]+\.\d\d/.test(s)));
    for (const [i, name] of ["演示支票", "演示信用卡", "演示储蓄"].entries()) assert.ok(initialAccounts[i]!.startsWith(name));
    // C23: the demo uses the same dashboard. Transfers are excluded; the split, refund and duplicate
    // shopping line all contribute their actual net amounts. The numbers below come from fillDemo's fixtures.
    const dashboardDemo = async (english = false): Promise<void> => {
      assert.equal(await demo.locator(".dashboard-amount").innerText(), "$3,225.93");
      assert.deepEqual(await demo.locator(".dashboard-month .overview-totals dd").allInnerTexts(), ["$4,902.35", "+$1,676.42"]);
      assert.equal(await demo.locator(".month-story").innerText(), english ? "$289.15 more than this time last month." : "比上个月这时多花 $289.15。");
      // (six months of bars, each a button that says its month and what it came to; they come with the flower's own script)
      await demo.locator(".months-row button").nth(5).waitFor();
      assert.equal(await demo.locator(".months-row button").count(), 6);
      assert.equal(said(await demo.locator('.months-row button[aria-pressed="true"]').getAttribute("aria-label")), english ? "Nov 2026, $3,225.93 spent" : "2026 年 11 月，花了 $3,225.93");
      const noticed = demo.locator(".dashboard-insights");
      await noticed.getByRole("heading", { name: english ? "MoneyLens noticed" : "心里有数发现了", exact: true }).waitFor();
      const found = noticed.locator(".insight");
      await found.nth(2).waitFor();
      assert.equal(await found.count(), 3);
      assert.equal(await found.first().locator(".insight-dismiss").getAttribute("aria-label"), english ? "Got it" : "知道了");
      for (const selector of [".insight-pick", ".insight-dismiss", ".insight-all"]) {
        const box = await noticed.locator(selector).first().boundingBox();
        assert.ok(box && box.height >= 48 && box.width >= 48, selector);
      }
      const allText = await noticed.locator(".insight-all").innerText();
      await allInsights(demo);
      const n = await found.count();
      assert.ok(n > 3);
      assert.equal(allText, english ? `All ${n}` : `全部 ${n} 条`);
      await noticed.getByText(english ? "This month, money in exceeded spending by $1,676.42." : "这个月进的比花的多 $1,676.42。", { exact: true }).waitFor();
      await screen(demo, english ? "demo-insights-en" : "demo-insights-zh");
      if (english) {
        // Stop every price change from the line that one leaves behind, then bring them all back from the bottom of the list.
        const prices = noticed.locator(".insight-price");
        const count = await prices.count();
        assert.ok(count > 0);
        await prices.first().locator(".insight-dismiss").click();
        const stop = noticed.locator(".insight-gone .insight-mute");
        assert.equal(await stop.innerText(), "Don't show this kind");
        assert.ok((await stop.boundingBox())!.height >= 48);
        await stop.click();
        const restore = noticed.locator(".insight-restore");
        await restore.waitFor();
        assert.equal(await prices.count(), 0);
        assert.equal(await noticed.locator(".insight-gone").count(), 0);
        assert.ok((await restore.boundingBox())!.height >= 48);
        await restore.click();
        await restore.waitFor({ state: "detached" });
        assert.equal(await prices.count(), count);
      }
      await noticed.locator(".insight-all").click();
      await until(demo, 'document.querySelectorAll(".dashboard-insights .insight").length === 3', "back to the first three");
      // (the home shows the five that took the most, and the rest as one that opens the overview, where every one is)
      const went = demo.locator(".dashboard-spend .spend-row");
      assert.equal(await went.count(), 6);
      assert.match(await went.filter({ hasText: english ? "Housing" : "住房" }).innerText(), /\$1,750\.00 · 54%/);
      assert.match(await went.filter({ hasText: english ? "Groceries" : "买菜" }).innerText(), /\$528\.00 · 16%/);
      assert.match(await went.filter({ hasText: english ? "Eating out" : "外食" }).innerText(), /\$286\.10 · 9%/);
      assert.match(await went.last().innerText(), english ? /6 more categories\s+\$373\.63/ : /其他 6 类\s+\$373\.63/);
      // C24, C28: the demo's three budgets from its own usual months: eating out's at 150% (over by the 28th),
      // groceries' at 120% and shopping's at 100% (within); and its one goal, on its savings account: $14,113.05 of
      // $20,000.00 as of its statement ending November 28. A ring each, with the figures said.
      const rings = demo.locator(".dashboard-plans .plan");
      const planWords = await rings.evaluateAll((all) => all.map((plan) => [...plan.querySelectorAll("span")].map((s) => s.textContent)));
      assert.deepEqual(planWords, english ? [
        ["Eating out", "$39.10 over", "$286.10 of $247.00"], ["Groceries", "$14.00 left", "$528.00 of $542.00"], ["Shopping", "$16.80 left", "$150.20 of $167.00"],
        ["Emergency fund", "70%", "$14,113.05 saved of $20,000.00"],
      ] : [
        ["外食", "超 $39.10", "花了 $286.10，预算 $247.00"], ["买菜", "剩 $14.00", "花了 $528.00，预算 $542.00"], ["购物", "剩 $16.80", "花了 $150.20，预算 $167.00"],
        ["应急备用金", "70%", "存了 $14,113.05，目标 $20,000.00"],
      ]);
      assert.deepEqual(await rings.evaluateAll((all) => all.map((plan) => plan.className)), ["plan budget-over", "plan budget-within", "plan budget-within", "plan goal-plan"]);
      for (const ring of await rings.all()) assert.ok((await ring.boundingBox())!.height >= 48);
    };
    await dashboardDemo();
    await screen(demo, "demo");
    // the month's line on the overview is a slider over the days so far: its value says both months' figures by the day
    // it stands on. Run along it with the keys: the figure over it says what had gone out by that day, against last
    // month; Escape and leaving it bring today back
    await demo.locator(".month-more").click();
    await title(demo, "看板").waitFor();
    const running = demo.locator(".overview-hero .month-line"), hero = demo.locator(".overview-hero");
    assert.equal(await running.getAttribute("role"), "slider");
    assert.equal(said(await running.getAttribute("aria-valuetext")), "11 月 28 日：这个月累计 $3,225.93，上个月同一天 $2,936.78");
    assert.equal(await hero.locator(".month-story").innerText(), "比上个月这时多花 $289.15。", "the overview says what the home says");
    await running.focus();
    await demo.keyboard.press("Home");
    assert.equal(await running.getAttribute("aria-valuenow"), "1");
    assert.equal(said(await hero.locator(".month-name").innerText()), "到 11 月 1 日");
    assert.equal(await hero.locator(".overview-hero-amount").innerText(), "$1,872.00");
    assert.equal(await hero.locator(".month-story").innerText(), "比上个月这时多花 $122.00");
    await demo.keyboard.press("ArrowRight");
    assert.equal(await running.getAttribute("aria-valuenow"), "2");
    await demo.keyboard.press("Escape");
    assert.equal(await hero.locator(".overview-hero-amount").innerText(), "$3,225.93");
    assert.equal(said(await hero.locator(".month-name").innerText()), "11 月花了");
    await running.blur();
    await demo.getByText("查看每日金额", { exact: true }).click();
    const daily = demo.locator(".chart-details tbody tr").filter({ has: demo.getByRole("rowheader", { name: "28", exact: true }) });
    assert.deepEqual(await daily.locator("td").allInnerTexts(), ["$3,225.93", "$2,936.78"]);
    await demo.getByText("查看每日金额", { exact: true }).click();
    await demo.goBack();
    await homeTitle(demo).waitFor();
    await railLanguage(demo, "English");
    await banner(true);
    await dashboardDemo(true);
    await screen(demo, "demo-en");
    // The estimate opens this month's biggest contributor, with its actual amount.
    const forecast = demo.locator(".dashboard-insights .insight-forecast");
    await forecast.locator(".insight-pick").click();
    await title(demo, "Transactions").waitFor();
    await demo.locator(".ledger-only").getByText("Housing", { exact: true }).waitFor();
    assert.equal(await demo.locator(".ledger-only-amount").innerText(), "$1,750.00");
    await demo.goBack();
    await homeTitle(demo).waitFor();
    // C63. The same signed amounts and coverage in both languages, including the card owed.
    const checkWorth = async (english: boolean): Promise<void> => {
      const heading = english ? "What you have" : "你有多少";
      const card = demo.locator(".accounts").getByRole("button", { name: new RegExp("^" + heading) });
      await card.getByText("$26,989.27", { exact: true }).waitFor();
      await demo.locator(".accounts").getByText(english ? "+$1,676.42 since last month’s end" : "比上月底 +$1,676.42", { exact: true }).waitFor();
      await card.click();
      await title(demo, heading).waitFor();
      // C74: the line starts at the first month known (the seven before it are not drawn as holes), with one point: now.
      assert.equal(await demo.locator(".worth-base").count(), 0);
      assert.equal(await demo.locator(".worth-trend .month-line-now").count(), 1);
      assert.equal(await demo.locator(".worth-trend .month-line-dot").count(), 1);
      // run along the line, the figure over it is that month's end, and the line under it how far it has come since
      const whole = demo.locator(".worth-total"), trend = demo.locator(".worth-trend");
      assert.equal(await trend.getAttribute("aria-valuetext"), english ? "Today: $26,989.27" : "今天: $26,989.27");
      await trend.focus();
      await trend.press("ArrowLeft");
      await whole.locator(".worth-amount").getByText("$25,312.85", { exact: true }).waitFor();
      await whole.getByText(english ? "End of October 2026" : "2026 年 10 月底", { exact: true }).first().waitFor();
      await whole.getByText(english ? "+$1,676.42 from then to now" : "+$1,676.42，从那时到现在", { exact: true }).waitFor();
      await trend.press("Escape");
      await whole.locator(".worth-amount").getByText("$26,989.27", { exact: true }).waitFor();
      await banner(english);
      const rows = demo.locator(".worth-account");
      assert.equal(await rows.count(), 3);
      assert.deepEqual(await rows.locator(".worth-ledger strong").allInnerTexts(), english ? ["Demo chequing", "Demo savings", "Demo credit card"] : ["演示支票", "演示储蓄", "演示信用卡"]);
      const credit = rows.last();
      await credit.getByText("-$1,259.68", { exact: true }).waitFor();
      await credit.getByText(english ? "Statement November 28" : "账单 11 月 28 日", { exact: true }).waitFor();
      await demo.locator(".worth-history summary").click();
      assert.equal(await demo.locator(".worth-history dt").count(), 12);
      assert.equal(await demo.locator(".worth-history dd").last().innerText(), "$25,312.85");
      await demo.locator(".worth-history summary").click();
      await screen(demo, english ? "demo-worth-en" : "demo-worth-zh");
      await credit.locator(".worth-ledger").click();
      await demo.locator('.account-pick [aria-pressed="true"]').filter({ hasText: english ? "Demo credit card" : "演示信用卡" }).waitFor();
      await demo.goBack();
      await title(demo, heading).waitFor();
      if (!english) {
        // (what counts, and a balance typed by hand, are behind the account's own pen)
        assert.ok(await credit.locator(".worth-edit").evaluate((el) => el.getBoundingClientRect().height >= 48 && el.getBoundingClientRect().width >= 48));
        await credit.locator(".worth-edit").click();
        const included = credit.locator(".worth-include").getByRole("checkbox");
        await included.uncheck();
        await demo.locator(".worth-amount").getByText("$28,248.95", { exact: true }).waitFor();
        await included.check();
        const input = credit.locator(".worth-form input[inputmode=decimal]");
        await input.fill("1.234");
        await credit.getByRole("button", { name: "保存", exact: true }).click();
        await credit.getByRole("alert").waitFor();
        await input.fill("1259.68");
        await credit.getByRole("checkbox", { name: "这笔是欠款（记为负数）", exact: true }).check();
        await credit.getByRole("button", { name: "保存", exact: true }).click();
        await credit.getByText("你填的 11 月 28 日", { exact: true }).waitFor();
      }
      await demo.goBack();
      await card.getByText("$26,989.27", { exact: true }).waitFor();
    };
    await checkWorth(true);
    await railLanguage(demo, "中文");
    await checkWorth(false);
    // C28: the demo's goals screen, a layer of its own that the phone's Back closes
    await demo.locator(".dashboard-plans .plan").filter({ hasText: "应急备用金" }).click();
    await title(demo, "目标").waitFor();
    await demo.locator(".goal-row").filter({ hasText: "应急备用金" }).getByText("存了 $14,113.05，目标 $20,000.00", { exact: true }).waitFor();
    await screen(demo, "demo-goals");
    await banner();
    await demo.goBack();
    await homeTitle(demo).waitFor();
    assert.equal(demo.url(), ORIGIN + "/demo");
    // ACC-13: the demo's trips, found in what its slips say: on the map and in flower, what was paid for beforehand added
    // and taken back, a day opened, the other trip chosen; out to its lines and back to the same trip.
    await place(demo, "旅行");
    const trip = demo.locator(".trip-front"), tripSum = trip.locator(".wallet-amount .sr-only");
    await trip.getByRole("heading", { name: "托菲诺 Tofino", exact: true }).waitFor();
    await trip.getByText("2026 年出门 2 次，一共 5 天", { exact: true }).waitFor();
    await trip.getByText("7 月 18 日 – 20 日 · 3 天", { exact: true }).waitFor();
    await trip.getByRole("img", { name: "去过的地方：托菲诺 Tofino、惠斯勒 Whistler", exact: true }).waitFor();
    assert.deepEqual([await trip.locator(".trip-bloom path").count(), await trip.locator(".trip-home").count(), await tripSum.innerText()], [5, 1, "$683.25"]);
    await demo.getByRole("button", { name: "算上 灯舟旅行 Driftlantern Travel", exact: true }).click();
    await tripSum.getByText("$1,295.25", { exact: true }).waitFor();
    await demo.locator(".trip-day").filter({ hasText: "出发前付的" }).getByText("$612.00", { exact: true }).waitFor();
    await demo.getByRole("button", { name: "撤销", exact: true }).click();
    await tripSum.getByText("$683.25", { exact: true }).waitFor();
    await demo.locator(".trip-day-row").first().click();
    await demo.locator(".trip-day").first().getByRole("button", { name: "浪阁旅馆 Waveloft Inn 不是这次的", exact: true }).waitFor();
    assert.equal(await demo.locator(".trip-day").first().locator(".trip-line").count(), 3);
    await screen(demo, "demo-trips");
    // (and it can be taken along: the way there on the map, and its flower)
    await trip.getByRole("button", { name: "存成图", exact: true }).click();
    const along = demo.locator("dialog.ask-sheet"), picture = demo.waitForEvent("download");
    await along.getByRole("heading", { name: "带走这次旅行", exact: true }).waitFor();
    await along.getByRole("img", { name: "一张图：去托菲诺 Tofino 的路和这次的花，花语是「去看世界」", exact: true }).waitFor();
    await until(demo, `document.querySelector(".keep-picture").width === 1080`, "the trip's picture is drawn");
    await along.getByRole("button", { name: "存成图片", exact: true }).click();
    assert.equal((await picture).suggestedFilename(), "moneylens-2026-07-18.png");
    await screen(demo, "demo-trip-picture");
    await demo.goBack();
    await along.waitFor({ state: "detached" });
    await trip.locator(".months-row").getByText("惠斯勒", { exact: true }).click();
    await trip.getByRole("heading", { name: "惠斯勒 Whistler", exact: true }).waitFor();
    await demo.getByRole("button", { name: "这次的每一笔", exact: true }).click();
    await title(demo, "流水").waitFor();
    await demo.locator(".ledger-only").getByText(/^惠斯勒 Whistler · /).waitFor();
    assert.equal(await demo.locator(".line-head").count(), 3);
    await demo.goBack();
    await trip.getByRole("heading", { name: "惠斯勒 Whistler", exact: true }).waitFor();
    await banner();
    await demo.goBack();
    await homeTitle(demo).waitFor();
    assert.equal(demo.url(), ORIGIN + "/demo");
    // An account opens the real ledger, and the phone's Back returns at the same address.
    await homeAccounts.first().click();
    await title(demo, "流水").waitFor();
    await demo.locator('.account-pick [aria-pressed="true"]').filter({ hasText: "演示支票" }).waitFor();
    await demo.locator(".line-head").filter({ hasText: "Demo card payment" }).first().click();
    assert.equal(await demo.getByRole("button", { name: /^「.+」的每一笔$/ }).count(), 0, "a paired move offers no merchant lines");
    await banner();
    await demo.goBack();
    await homeTitle(demo).waitFor();
    assert.equal(demo.url(), ORIGIN + "/demo");
    // The demo opens a figure's lines as the app does (#1457, C48, C52): a category of this month from the home, one
    // press; Back returns to the home at the same address.
    await demo.locator(".dashboard-spend .spend-row").filter({ hasText: "买菜" }).click();
    await title(demo, "流水").waitFor();
    const demoOnly = demo.locator(".ledger-only");
    await demoOnly.getByRole("heading").getByText("买菜", { exact: true }).waitFor();
    await demoOnly.getByText("2026 年 11 月", { exact: true }).waitFor();
    assert.equal(await demoOnly.locator(".ledger-only-amount").innerText(), "$528.00");
    await banner();
    await screen(demo, "demo-lines");
    await demo.locator(".line-head").filter({ hasText: "Sproutlamp" }).first().click();
    const demoSource = await demo.locator(".line-head[aria-expanded=true]").getAttribute("aria-controls");
    const demoSourceCount = await demo.locator(".line-head").count();
    await demo.getByRole("button", { name: /^「.+」的每一笔$/ }).click();
    await title(demo, "流水").waitFor();
    // (every month of it: the month goes once the merchant's own lines are there)
    await demoOnly.locator(".ledger-only-month").waitFor({ state: "detached" });
    await demoOnly.locator(".hint").getByText(/^\d+ 笔$/).waitFor();
    assert.ok(await demo.locator(".line-head").count() > demoSourceCount);
    await screen(demo, "demo-merchant-lines-zh");
    await demo.goBack();
    await demoOnly.getByRole("heading").getByText("买菜", { exact: true }).waitFor();
    await demo.locator(".line-head[aria-expanded=true]").waitFor();
    assert.equal(await demo.locator(".line-head[aria-expanded=true]").getAttribute("aria-controls"), demoSource);
    assert.equal(await demo.locator(".line-head").count(), demoSourceCount);
    await demo.goBack();
    await homeTitle(demo).waitFor();
    assert.equal(demo.url(), ORIGIN + "/demo");
    await place(demo, "看板");
    await demo.getByLabel("月份", { exact: true }).waitFor();
    await until(demo, 'document.querySelector("#overview-month")?.value === "2026-11"', "demo month");
    // (in the list of charges that come back: since C55 a big one can be among the month's top merchants as well)
    await demo.locator("li.recurring").getByText(/RUFFLECLOUD/i).waitFor();
    await demo.locator("li.recurring").getByText(/BELLFERN/i).waitFor();
    await demo.locator("li.recurring").getByText(/MOSSPARCEL/i).waitFor();
    await demo.getByText(/每年 ·/).waitFor();
    await banner();
    await screen(demo, "demo-overview");
    // C64: both halves share one scale, and each small band still has a full-size target at 390px.
    const chart = demo.locator(".overview-money-flow");
    for (const en of [false, true]) {
      if (en) await railLanguage(demo, "English");
      await chart.getByRole("heading", { name: en ? "Where the money went" : "钱的流向" }).waitFor();
      const svg = chart.locator(".flow-svg");
      assert.match((await svg.locator(":scope > title").textContent())!, /CAD/);
      const numbers = chart.locator("summary");
      assert.equal(await numbers.innerText(), en ? "See the numbers" : "看数字");
      assert.equal(await chart.locator(".flow-label").count(), await svg.locator(".flow-band").count());
      await demo.evaluate("Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)))");
      const rects = await chart.locator(".flow-label, summary").evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
      for (const [i, a] of rects.entries()) {
        assert.ok(a.width >= 48 && a.height >= 48 && a.left >= 0 && a.right <= 390, `flow target ${i} at 390px: ${JSON.stringify(a)}`);
        for (const b of rects.slice(i + 1)) assert.ok(a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left, "flow labels overlap");
      }
      await numbers.click();
      assert.deepEqual(await chart.locator("tbody tr:last-child td").allInnerTexts(), ["$4,902.35", "$4,902.35"]);
      await screen(demo, en ? "flow-en" : "flow-zh");
      await numbers.click();
      // November's largest spending band opens the rent. Back keeps November in both languages.
      await svg.locator(".flow-out path").first().click();
      await title(demo, en ? "Transactions" : "流水").waitFor();
      await demoOnly.getByRole("heading").getByText(en ? "Housing" : "住房", { exact: true }).waitFor();
      assert.equal(await demoOnly.locator(".ledger-only-amount").innerText(), "$1,750.00");
      assert.equal(await demo.locator(".line-head").count(), 1);
      await demo.goBack();
      await title(demo, en ? "Overview" : "看板").waitFor();
      await svg.waitFor();
      assert.equal(await demo.locator("#overview-month").inputValue(), "2026-11");
      await chart.locator(".flow-label").filter({ hasText: en ? "Kept" : "存下" }).click();
      await chart.locator(".flow-lines h3").waitFor();
      assert.deepEqual(await chart.locator(".flow-open strong").allInnerTexts(), ["$4,900.00", "$2.35"]);
      assert.equal(await chart.locator(".flow-line").count(), 3);
      await chart.locator(".flow-label").filter({ hasText: en ? "Other" : "其他" }).click();
      await chart.getByRole("heading", { name: en ? "Other" : "其他", exact: true }).waitFor();
      assert.deepEqual(await chart.locator(".flow-open strong").allInnerTexts(), ["$91.98", "$86.00", "$56.00", "$22.40", "$12.75"]);
      await chart.locator(".flow-open").first().click();
      await demoOnly.getByRole("heading").getByText(en ? "Subscriptions" : "订阅", { exact: true }).waitFor();
      assert.equal(await demoOnly.locator(".ledger-only-amount").innerText(), "$91.98");
      await demo.goBack();
      await svg.waitFor();
    }
    await railLanguage(demo, "中文");

    // (and a merchant that charges again and again, every month of it; Back returns to the overview's month)
    await demo.locator(".recurring-pick").first().click();
    await title(demo, "流水").waitFor();
    await demo.locator(".ledger-only .hint").getByText(/^\d+ 笔$/).waitFor();
    await demo.goBack();
    await title(demo, "看板").waitFor();
    await until(demo, 'document.querySelector("#overview-month")?.value === "2026-11"', "the demo overview's month kept");
    // C55: the month's top merchants, at most five, largest first; one opens that merchant's lines of the month, and what
    // they add up to is the line's amount; Back returns to the same month
    const demoMerchants = demo.locator(".overview-merchants .spend-pick");
    await demoMerchants.first().waitFor();
    assert.ok(await demoMerchants.count() <= 5);
    const demoMerchantAmount = (await demoMerchants.first().locator(".spend-amount").innerText()).split(" · ")[0]!;
    assert.ok((await demoMerchants.first().boundingBox())!.height >= 44);
    await screen(demo, "demo-overview-merchants");
    await demoMerchants.first().click();
    await title(demo, "流水").waitFor();
    await demoOnly.getByText("2026 年 11 月", { exact: true }).waitFor();
    assert.equal(await demoOnly.locator(".ledger-only-amount").innerText(), demoMerchantAmount);
    await demo.goBack();
    await title(demo, "看板").waitFor();
    await until(demo, 'document.querySelector("#overview-month")?.value === "2026-11"', "the demo overview's month kept after a merchant");
    // C53: the demo's home also opens a category change.
    await place(demo, "首页");
    await homeTitle(demo).waitFor();
    // C55: what lands in the next two weeks on the demo's home, four rows at most: its pay and the bills of December 1.
    // A bill opens its merchant's lines
    const demoAhead = demo.locator(".dashboard-coming .ahead-row");
    assert.equal(await demoAhead.count(), 4);
    assert.match(await demoAhead.first().innerText(), /云砾工坊工资[\s\S]*\+\$2,450\.00/);
    const demoComing = demo.locator(".dashboard-coming .income-pick");
    assert.equal(await demoComing.count(), 3);
    await demoComing.first().getByText(/月窝房租/).waitFor();
    for (const bill of await demoComing.all()) assert.ok((await bill.boundingBox())!.height >= 48);
    await screen(demo, "demo-home-coming");
    await demoComing.first().click();
    await title(demo, "流水").waitFor();
    await demoOnly.getByRole("heading").getByText(/月窝房租/).waitFor();
    await demo.goBack();
    await homeTitle(demo).waitFor();
    // C77: what is left to spend this month, over what lands next; its ⓘ lists every part, to check; the calendar beside
    // it is the month's, where a bill's day lists it
    const demoLeft = demo.locator(".dashboard-coming");
    const leftWords = (await demoLeft.locator(".wallet-left-words").innerText()).replace(/\s+/g, " ");
    assert.match(leftWords, /^\$[\d,]+\.\d\d 每天约 \$[\d,]+\.\d\d，还有 3 天$/, leftWords);
    // (on the last day of a month what is left is for that day: the same figure is not said twice)
    // (in a window of its own: the clock is the whole window's)
    const lastDay = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true }), then = await lastDay.newPage();
    await then.clock.setFixedTime(new Date("2026-11-30T12:00:00-08:00"));
    await then.goto(`${ORIGIN}/demo`);
    await then.locator(".wallet-left-words").getByText("今天是这个月最后一天", { exact: true }).waitFor();
    await lastDay.close();
    await demoLeft.getByRole("heading", { name: "还能花", exact: true }).waitFor();
    await demoLeft.getByRole("button", { name: /还能花多少，怎么算的/ }).click();
    const leftSheet = demo.getByRole("dialog");
    await leftSheet.locator(".left-sum .is-total").waitFor();
    const leftParts = await leftSheet.locator(".left-sum > div").allInnerTexts();
    assert.ok(leftParts[0]!.startsWith("这个月已经进账") && leftParts.some((p) => p.startsWith("已经花了")) && leftParts.at(-1)!.startsWith("还能花"), leftParts.join(" | "));
    await screen(demo, "demo-home-left");
    await demo.keyboard.press("Escape");
    await leftSheet.waitFor({ state: "detached" });
    await demoLeft.getByRole("button", { name: "日历", exact: true }).click();
    await title(demo, "进出日历").waitFor();
    const billDay = demo.locator(".coming-day").filter({ has: demo.locator(".coming-dots .is-bill") }).first();
    assert.ok((await billDay.boundingBox())!.height >= 44);
    await billDay.click();
    assert.equal(await billDay.getAttribute("aria-pressed"), "true");
    await demo.locator(".coming-picked .ahead-row").getByText(/账单 · (已扣款|预计)/).first().waitFor();
    await screen(demo, "demo-calendar");
    // pressed again, the list is the month's again: what comes next, and what has gone by in a fold
    await billDay.click();
    assert.equal(await billDay.getAttribute("aria-pressed"), "false");
    await demo.locator(".coming-picked").getByRole("heading", { name: "接下来", exact: true }).waitFor();
    assert.match(await demo.locator(".coming-picked .chart-details summary").innerText(), /^这个月已经过的 \d+ 笔$/);
    // what the account has, day by day: the figure is the month's end, and follows the line
    const comingFigure = demo.locator(".coming-balance .wallet-amount .sr-only"), comingLine = demo.getByRole("slider");
    const monthEnd = await comingFigure.innerText();
    await demo.locator(".coming-balance .month-name").getByText("11 月底，付完账单大约还有", { exact: true }).waitFor();
    await comingLine.press("Home");
    await demo.locator(".coming-balance .month-name").getByText("11 月 1 日还有", { exact: true }).waitFor();
    assert.notEqual(await comingFigure.innerText(), monthEnd);
    await comingLine.press("Escape");
    await demo.locator(".coming-balance .month-name").getByText("11 月底，付完账单大约还有", { exact: true }).waitFor();
    // a bill opens its merchant's lines; back, the calendar is at the month it was left at
    await demo.getByRole("button", { name: "下个月", exact: true }).click();
    assert.equal(await demo.locator("#coming-month").inputValue(), "2026-12");
    await demo.locator(".coming-picked .income-pick").first().click();
    await title(demo, "流水").waitFor();
    await demo.goBack();
    await title(demo, "进出日历").waitFor();
    assert.equal(await demo.locator("#coming-month").inputValue(), "2026-12", "coming back, the calendar forgot its month");
    await demo.goBack();
    await homeTitle(demo).waitFor();
    console.log("C77: left to spend on the demo's home, its breakdown, the calendar beside it and a bill's day");
    await allInsights(demo);
    const demoChange = demo.locator(".dashboard-insights .insight-rise .insight-pick").filter({ hasText: "订阅" });
    await demoChange.waitFor();
    await demoChange.scrollIntoViewIfNeeded();
    await screen(demo, "demo-home-change-zh");
    await demoChange.click();
    await title(demo, "流水").waitFor();
    await demoOnly.getByRole("heading").getByText("订阅", { exact: true }).waitFor();
    await demoOnly.getByText("2026 年 11 月", { exact: true }).waitFor();
    await screen(demo, "demo-home-change-lines-zh");
    await demo.goBack();
    await homeTitle(demo).waitFor();
    // C69: a dismissal survives loading Home again within this in-memory demo, including after
    // opening the copy warning. It points straight at the Transactions banner, with no filter.
    await forecast.locator(".insight-dismiss").click();
    await forecast.waitFor({ state: "detached" });
    await allInsights(demo);
    assert.equal(await forecast.count(), 0);
    await demo.locator(".insight-copies .insight-pick").click();
    await title(demo, "流水").waitFor();
    await demo.getByRole("button", { name: "看看重复的", exact: true }).waitFor();
    assert.equal(await demoOnly.count(), 0);
    await demo.goBack();
    await homeTitle(demo).waitFor();
    await allInsights(demo);
    await demo.locator(".insight-copies").waitFor();
    assert.equal(await forecast.count(), 0);
    await place(demo, "看板");
    await place(demo, "流水");
    await enterLine(demo, { day: "2026-10-03", amount: "400", what: "编造的十月晚餐 · Invented October dinner", under: "dining" });
    await demo.getByText("这一笔记好了。", { exact: true }).waitFor();
    await place(demo, "看板");
    // October told: its cover against September, its budgets as they are set now, what is paid on a schedule
    await demo.getByLabel("月份", { exact: true }).selectOption("2026-10");
    await demo.getByRole("button", { name: "看 10 月的小结", exact: true }).click();
    await title(demo, "月度小结").waitFor();
    // (the $400 dinner entered above did all of it)
    await demo.locator(".review-cover .month-story").getByText(/^比\s9\s月多花 \$[\d,]+\.\d\d，主要是外食多了\s\$[\d,]+\.\d\d。$/).waitFor();
    await demo.getByText(/^\d+ 个预算，守住了 \d+ 个。$/).waitFor();
    await demo.getByRole("heading", { name: "定期扣的钱", exact: true }).waitFor();
    await banner();
    await screen(demo, "demo-review");
    const demoReviewChange = demo.locator(".review-changes .change").first();
    await demoReviewChange.waitFor();
    await screen(demo, "demo-review-change-zh");
    await demoReviewChange.click();
    await title(demo, "流水").waitFor();
    await demoOnly.getByText("2026 年 10 月", { exact: true }).waitFor();
    assert.ok(await demo.locator(".line-head").count() > 0);
    await demo.goBack();
    await title(demo, "月度小结").waitFor();
    assert.equal(await demo.getByLabel("月份", { exact: true }).inputValue(), "2026-10");
    await demo.goBack();
    await title(demo, "看板").waitFor();
    // C31: the demo's report, a layer of its own; its year-old line makes a second year to choose
    await demo.getByRole("button", { name: "年度报告", exact: true }).click();
    await title(demo, "年度报告").waitFor();
    const demoYear = demo.getByLabel("年份", { exact: true });
    await until(demo, 'document.querySelector("#report-year")?.value === "2026"', "demo report year");
    assert.deepEqual(await demoYear.locator("option").allInnerTexts(), ["2026", "2025"]);
    // ACC-9: what may matter for the year's tax return: counted, or only offered; ticked by the person; and saved as a table
    const taxes = demo.locator(".tax"), care = taxes.getByRole("button", { name: /^医药费/ });
    await taxes.getByRole("button", { name: /^报税用得上的/ }).click();
    await taxes.getByRole("button", { name: /^房租/ }).filter({ hasText: "$10,500.00" }).click();
    await taxes.getByText(/账里有 6 个月的。/).waitFor();
    await care.filter({ hasText: "$22.45" }).filter({ hasText: "3 笔要你看一眼" }).click();
    assert.deepEqual(await taxes.getByRole("checkbox").evaluateAll((all) => all.map((one) => (one as HTMLInputElement).checked)), [false, false, false, true], "a dentist counts; a drugstore sells more than prescriptions, and is left for the person to say");
    await taxes.getByRole("checkbox").first().check();
    await care.filter({ hasText: "$44.85" }).filter({ hasText: "2 笔要你看一眼" }).waitFor();
    await banner();
    await screen(demo, "demo-taxes", true);
    const taxComing = demo.waitForEvent("download");
    await taxes.getByRole("button", { name: "存成表格，给报税的人", exact: true }).click();
    const taxFile = await taxComing;
    assert.equal(taxFile.suggestedFilename(), "moneylens-tax-2026.csv");
    const taxRows = readCsvDownload(await readDownload((await taxFile.path())!, "utf8")).filter((row) => row[3] === "合计").map((row) => [row[0], row[1], row[5], row[6]]);
    assert.deepEqual(taxRows.slice(0, 2), [["房租", "BC479", "10500.00", "CAD"], ["医药费", "33099", "44.85", "CAD"]]);
    assert.equal(taxRows[2]?.[0], "利息");
    // (from February to the end of April the home asks for it, and opens it)
    const season = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true }), filing = await season.newPage();
    await filing.clock.setFixedTime(new Date("2027-02-15T12:00:00-08:00"));
    await filing.goto(`${ORIGIN}/demo`);
    await filing.getByRole("button", { name: /^2026 年报税用得上的/ }).click();
    await filing.locator(".tax .year-months li").filter({ hasText: /最晚报税\s*4\s月\s30\s日/ }).waitFor();
    assert.equal(await filing.locator("#report-year").inputValue(), "2026");
    // (and Ask offers it then: when it is due, what was found, and the way to it)
    await filing.goBack();
    await filing.getByRole("button", { name: "问一问", exact: true }).first().click();
    await filing.getByRole("dialog").getByRole("button", { name: "报税要用到哪些？", exact: true }).click();
    const taxAnswer = filing.locator(".ask-answer").filter({ hasText: /2026 年的税，最晚报到\s*4\s月\s30\s日/ });
    await taxAnswer.locator(".ask-row").filter({ hasText: "房租" }).filter({ hasText: "$7,000.00" }).waitFor();
    await screen(filing, "ask-tax");
    await taxAnswer.getByRole("button", { name: "看每一笔，存成表格", exact: true }).click();
    await filing.locator(".tax .year-months li").filter({ hasText: /最晚报税\s*4\s月\s30\s日/ }).waitFor();
    await season.close();
    await demoYear.selectOption("2025");
    const demoTable = demo.getByRole("table", { name: "2025 年 · CAD", exact: true });
    await wholeTable(demo);
    await demoTable.waitFor();
    assert.equal(await demoTable.locator("thead").getByRole("button").count(), 1, "the one month with a line opens its review");
    assert.equal(await demo.locator(".tax").count(), 0, "a year with nothing for a tax return has no list of it");
    assert.deepEqual(await demoTable.locator("tr").filter({ has: demo.getByRole("rowheader", { name: "订阅", exact: true }) }).locator("td").allInnerTexts(), [...Array(10).fill("$0.00"), "$72.00", "$0.00", "$72.00"]);
    assert.deepEqual(await demoTable.locator("tr").filter({ has: demo.getByRole("rowheader", { name: "支出", exact: true }) }).locator("td").allInnerTexts(), [...Array(10).fill("$0.00"), "$72.00", "$0.00", "$72.00"]);
    // (its one line is a card's: nothing in 2025 says what came in, and no row says that nothing did)
    assert.equal(await demoTable.getByRole("rowheader", { name: "收入", exact: true }).count(), 0);
    await banner();
    await screen(demo, "demo-report");
    await demo.goBack();
    await title(demo, "看板").waitFor();
    await demo.goBack();
    await demo.getByRole("button", { name: "流水", exact: true }).click();
    await demo.getByRole("button", { name: "看看重复的", exact: true }).waitFor();
    // (the mixed basket is the first of the month's, further down than the first lines reach)
    const demoFind = demo.getByLabel("找一笔（描述或备注里的字，或者金额）", { exact: true });
    await demoFind.fill("Windpouch");
    await demo.locator(".line-head .facts").filter({ hasText: "买菜 · -$7.00" }).filter({ hasText: "购物 · -$18.00" }).first().waitFor();
    await demoFind.fill("");
    await banner();
    await demo.getByRole("button", { name: "看看重复的", exact: true }).click();
    await demo.getByRole("button", { name: "删掉这些重复的", exact: true }).click();
    await until(demo, 'Array.from(document.querySelectorAll("button")).every((b) => b.textContent !== "看看重复的")', "demo copies removed");
    // Make a visible edit; a reload must replace it with the invented vault as new.
    await demo.getByLabel("找一笔（描述或备注里的字，或者金额）", { exact: true }).fill("Entered sundry");
    await demo.locator(".line-head").filter({ hasText: "Entered sundry" }).first().click();
    await demo.getByLabel("备注", { exact: true }).fill("demo edit to forget");
    await demo.getByRole("button", { name: "存备注", exact: true }).click();
    await demo.goBack();
    await place(demo, "隐私和数据");
    const demoCount = (name: string) => demo.locator(".privacy-counts > div").filter({ has: demo.getByText(name, { exact: true }) }).locator("dd");
    await demoCount("交易").waitFor();
    const beforeSample = Number(await demoCount("交易").innerText());
    const demoCsvComing = demo.waitForEvent("download");
    await demo.getByRole("button", { name: "导出交易（CSV）", exact: true }).click();
    const demoCsv = await demoCsvComing;
    assert.match(demoCsv.suggestedFilename(), /^moneylens-transactions-2026-11-28\.csv$/);
    const demoCsvPath = await demoCsv.path(); assert.ok(demoCsvPath);
    const demoCsvText = await readDownload(demoCsvPath, "utf8");
    assert.equal(readCsvDownload(demoCsvText).length, beforeSample + 2); // header and the split's extra row
    assert.ok(demoCsvText.includes("demo edit to forget"));
    await banner();
    await demo.goBack();
    await demo.getByRole("button", { name: "导入账单", exact: true }).click();
    await banner();
    await demo.getByRole("button", { name: "用示例账单试试", exact: true }).click();
    await demo.getByRole("button", { name: "存进保险库（2 笔）", exact: true }).waitFor();
    await demo.getByRole("button", { name: "存进保险库（2 笔）", exact: true }).click();
    await demo.getByText("已记在这个演示页面里，关掉或刷新就没了。", { exact: true }).waitFor();
    await banner();
    await demo.getByRole("button", { name: "好了", exact: true }).click();
    // ---- the quick sort, all the way, on the sample's two lines: one press files a line and is learned for its
    // merchant without a question, since the rule moves nothing else (CLS-2); undone whole, the line back first; then
    // both filed, one press each; the demo's own third, half of a supper from who was there, goes to that supper (ACC-10)
    await demo.getByRole("button", { name: "有 3 笔还没分类", exact: true }).click();
    await title(demo, "分一分").waitFor();
    await demo.getByText("还剩 3 笔没分", { exact: true }).waitFor();
    const firstSorted = await demo.locator("#sort-what").innerText();
    // (both are today's: money in has income's categories first, money out spending's)
    assert.equal(await demo.locator(".tile-choices").getByRole("button", { name: "工资", exact: true }).count(), firstSorted.includes("退款") ? 1 : 0);
    await category(demo, "购物");
    await demo.getByText(/^分到了「购物」。记住了：以后「.*LANTERNSEED.*」都这样分。$/).waitFor();
    await demo.getByText("还剩 2 笔没分", { exact: true }).waitFor();
    assert.notEqual(await demo.locator("#sort-what").innerText(), firstSorted);
    assert.equal(await demo.locator("#sort-rule-ask").count(), 0, "nothing was moved, so nothing was asked");
    await demo.locator(".sort-bloom > canvas").waitFor(); // (its lines as petals, one of them in its category's colour)
    await banner();
    await screen(demo, "demo-sort-learned");
    // undone whole: the rule goes back with the choice it was learned from, and the line is shown again first
    await demo.getByRole("button", { name: "撤销", exact: true }).click();
    await demo.getByText("撤销了。", { exact: true }).waitFor();
    await demo.getByText("还剩 3 笔没分", { exact: true }).waitFor();
    assert.equal(await demo.locator("#sort-what").innerText(), firstSorted);
    assert.equal(await demo.getByRole("button", { name: "撤销", exact: true }).count(), 0);
    await category(demo, "购物");
    await demo.getByText("还剩 2 笔没分", { exact: true }).waitFor();
    await category(demo, "购物");
    await demo.getByText("还剩 1 笔没分", { exact: true }).waitFor();
    await demo.getByRole("region", { name: "是朋友还你的钱吗？", exact: true }).locator(".ahead-row").filter({ hasText: "Velvetspoon" }).filter({ hasText: "2 个人分，每人 $35.60" }).click();
    await demo.getByRole("heading", { name: "都分好了", exact: true }).waitFor();
    await demo.getByText("这次分了 3 笔，记了 2 条规则。", { exact: true }).waitFor();
    await demo.locator(".sort-bouquet > canvas").waitFor();
    await banner();
    await screen(demo, "demo-sort-done");
    await demo.getByRole("button", { name: "好了", exact: true }).click();
    await homeTitle(demo).waitFor();
    assert.equal(await demo.locator(".sort-prompt").count(), 0);
    await place(demo, "隐私和数据");
    await demoCount("交易").getByText(String(beforeSample + 2), { exact: true }).waitFor();
    await demo.goBack();
    // C70: the demo has six months of Velvetspoon meals and Paperrail fares. Wispfog has just two
    // conflicting choices and a hint, so it must stay in the queue when the sure ones are filed.
    await homeTitle(demo).waitFor();
    await place(demo, "流水");
    for (const [day, what, under] of [["20", "WISPFOG GALLERY", "entertainment"], ["23", "WISPFOG OUTFITTERS", "shopping"]] as const)
      await enterLine(demo, { day: "2026-11-" + day, amount: day + ".50", what, under });
    // (the other three come in a file: one written down by hand is filed at once by what the quick sort would offer)
    await demo.getByRole("button", { name: "导入账单", exact: true }).click();
    await demo.setInputFiles("#statement-file", file("wispfog.csv", "Date,Description,Amount\n2026-11-26,WISPFOG MOTORS,-26.50\n2026-11-27,PAPERRAIL GREEN,-27.50\n2026-11-28,VELVETSPOON HARBOUR,-28.50\n"));
    await demo.getByRole("button", { name: "换一个账户", exact: true }).click();
    await demo.getByLabel("叫它什么").fill("Wispfog 卡");
    await demo.getByRole("button", { name: "用这个账户", exact: true }).click();
    await demo.getByRole("button", { name: "存进保险库（3 笔）", exact: true }).click();
    await demo.getByRole("button", { name: "好了", exact: true }).click();
    await homeTitle(demo).waitFor();
    await demo.getByRole("button", { name: "有 3 笔还没分类", exact: true }).click();
    const primary = demo.locator(".sort-guess-take");
    const review = demo.locator(".sort-review");
    const undoSort = demo.locator(".sort-undo");
    const threeLeft = demo.getByText("还剩 3 笔没分", { exact: true });
    await threeLeft.waitFor();
    assert.match(await demo.locator(".sort-reason").innerText(), /Velvetspoon/i);
    assert.match(await primary.innerText(), /外食/);
    assert.ok((await primary.boundingBox())!.height >= 48);
    await screen(demo, "demo-sort-reason-zh");
    await primary.click();
    await demo.getByText("还剩 2 笔没分", { exact: true }).waitFor();
    assert.match(await demo.locator("#sort-what").innerText(), /Paperrail/i);
    await undoSort.click();
    await threeLeft.waitFor();
    await review.click();
    const groups = demo.locator(".sort-preview li");
    await groups.first().waitFor();
    assert.equal(await groups.count(), 2);
    assert.equal(await groups.filter({ hasText: "外食" }).count(), 1);
    assert.equal(await groups.filter({ hasText: "交通" }).count(), 1);
    await screen(demo, "demo-sort-preview-zh");
    await demo.locator(".sort-cancel").click();
    await threeLeft.waitFor();
    assert.equal(await undoSort.count(), 0);
    await review.click();
    await demo.locator(".sort-confirm").click();
    await demo.getByText("还剩 1 笔没分", { exact: true }).waitFor();
    assert.match(await demo.locator("#sort-what").innerText(), /Wispfog Motors/i);
    assert.equal(await review.count(), 0);
    const guesses = demo.locator(".sort-guess .chip-category");
    assert.equal(await guesses.count(), 3);
    for (const chip of await guesses.all()) assert.ok((await chip.boundingBox())!.height >= 48);
    await screen(demo, "demo-sort-chips-zh");
    await railLanguage(demo, "English");
    for (const category of ["Transport", "Shopping", "Entertainment"]) await guesses.filter({ hasText: category }).waitFor();
    await screen(demo, "demo-sort-chips-en");
    await undoSort.click();
    await demo.getByText("3 left to file", { exact: true }).waitFor();
    assert.equal(await undoSort.count(), 0);
    await review.click();
    await groups.filter({ hasText: "Eating out" }).waitFor();
    await groups.filter({ hasText: "Transport" }).waitFor();
    await screen(demo, "demo-sort-preview-en");
    await demo.locator(".sort-cancel").click();
    await place(demo, "Home");
    await homeTitle(demo).waitFor();
    await banner(true);
    await place(demo, "Overview");
    await demo.getByText(/Yearly ·/).waitFor();
    await banner(true);
    await demo.goBack();
    await railLanguage(demo, "中文");
    await demo.reload();
    await homeTitle(demo).waitFor();
    await forecast.waitFor(); // a fresh demo forgets dismissals just like all the other edits
    assert.deepEqual(await homeAccounts.allTextContents(), initialAccounts);
    await demo.getByRole("button", { name: "流水", exact: true }).click();
    await demo.getByRole("button", { name: "看看重复的", exact: true }).waitFor();
    assert.equal(await demo.getByText("demo edit to forget", { exact: true }).count(), 0);
    await demo.getByLabel("找一笔（描述或备注里的字，或者金额）", { exact: true }).fill("Lanternseed");
    assert.equal(await demo.locator(".line-head").count(), 0);
    await banner();
    await demo.goBack();
    await place(demo, "隐私和数据");
    await demoCount("交易").getByText(String(beforeSample), { exact: true }).waitFor(); // the original duplicate is back, and the added C53 dinner is gone

    // C76: the invented ledger is fresh again. Preserve the earlier pictures' numbering.
    await place(demo, "首页");
    await homeTitle(demo).waitFor();
    assert.ok(!demoRequests.some((url) => url.includes("/assets/Ask-")), "the demo must also defer Ask");
    const questionZh = "上个月外食花了多少";
    const questionEn = "How much did I spend on groceries this month?";
    const questionHave = "我有多少钱";
    const questionAhead = "下个月底大约还有多少钱？";
    const nonsense = "Indigo planets sing backwards";
    const questions = [questionZh, questionEn, questionHave, questionAhead, nonsense];
    const revealsQuestion = (text: string) => questions.some((q) => text.includes(q) || text.includes(encodeURIComponent(q)));
    let leaked = false;
    demo.on("request", (r) => { if (revealsQuestion(r.url()) || revealsQuestion(r.postData() ?? "")) leaked = true; });
    demo.on("console", (m) => { if (revealsQuestion(m.text())) leaked = true; });
    const privateStep = async () => {
      assert.equal(demo.url(), ORIGIN + "/demo");
      assert.ok(!revealsQuestion(await demo.evaluate("JSON.stringify(history.state)")), "question in history");
    };
    const askSheet = demo.getByRole("dialog");
    const question = askSheet.locator('form input[type="text"]');
    const suggestions = askSheet.locator(".ask-suggestions button");
    const answer = askSheet.locator(".ask-answer");
    const chips = askSheet.locator(".ask-chips button");
    await demo.getByRole("button", { name: "问一问", exact: true }).click();
    await question.waitFor();
    for (const ext of [".js", ".css"]) {
      assert.ok(demoRequests.some((url) => url.includes("/assets/Ask-") && url.endsWith(ext)), "Ask loaded its own " + ext);
    }
    await askSheet.getByText("只在这台设备上算", { exact: true }).waitFor();
    assert.equal(await suggestions.count(), 6);
    await question.fill(questionZh);
    await askSheet.getByRole("button", { name: "问一问", exact: true }).click();
    // October's meals and cups, and its $18.00 refund, all belong in the net figure.
    await answer.filter({ hasText: "$228.30" }).waitFor();
    assert.equal(await chips.filter({ hasText: "上个月" }).count(), 1);
    assert.equal(await chips.filter({ hasText: "外食" }).count(), 1);
    // (a box read a hair under its 48 while the sheet comes to rest is still 48)
    for (const chip of await chips.all()) assert.ok((await chip.boundingBox())!.height >= 47.9);
    await privateStep();
    await screen(demo, "demo-ask-zh", true);
    const seeLines = async () => {
      await askSheet.getByRole("button", { name: "看这些流水", exact: true }).click();
      await title(demo, "流水").waitFor();
      await demo.locator(".line-head").first().waitFor();
      assert.deepEqual(await demo.locator(".line-head .line-amount").allTextContents(), ["+$18.00", "-$71.20", "-$6.90", "-$26.10", "-$6.20", "-$64.75", "-$6.55", "-$58.90", "-$5.70"]);
      await privateStep();
    };
    await seeLines();
    // Back from the lines finds the answer they were opened from.
    await demo.goBack();
    await answer.filter({ hasText: "$228.30" }).waitFor();
    assert.equal(await question.inputValue(), questionZh);
    await privateStep();
    // What follows it, in a word: the same question with another time in it.
    await question.fill("这个月呢");
    await question.press("Enter");
    await answer.filter({ hasText: "这个月外食花了" }).waitFor();
    assert.equal(await question.inputValue(), "这个月外食花了多少");
    // And what is offered next is asked with a press.
    const next = askSheet.locator(".ask-next > .chips:not(.ask-chips) button");
    assert.ok((await next.count()) >= 2);
    for (const chip of await next.all()) assert.ok((await chip.boundingBox())!.height >= 43.9);
    await next.filter({ hasText: "平均每个月" }).click();
    await answer.filter({ hasText: "外食平均每个月花" }).waitFor();
    // What a person has is what the accounts hold, the home's own figure, and leads to that screen.
    await question.fill(questionHave);
    await question.press("Enter");
    await answer.filter({ hasText: "你一共有" }).waitFor();
    const have = await answer.locator(".wallet-amount .sr-only").first().innerText();
    assert.ok((await answer.locator(".ask-row").count()) >= 2, "an account for each part of it");
    await screen(demo, "demo-ask-have-zh", true);
    // How it will stand is what the calendar says: the next month's end, whether the rent is covered, the card's day.
    await question.fill(questionAhead);
    await question.press("Enter");
    await answer.filter({ hasText: "12 月底，付完账单大约还有" }).waitFor();
    const ahead = await answer.locator(".wallet-amount .sr-only").first().innerText();
    assert.equal(await answer.locator(".ask-course").count(), 1);
    assert.equal(await answer.locator(".ahead-row").count(), 5, "the first few of what lands by then");
    await privateStep();
    await screen(demo, "demo-ask-ahead-zh", true);
    await question.fill("钱够付房租吗");
    await question.press("Enter");
    await answer.filter({ hasText: "够。12 月 1 日付完房租，大约还有" }).waitFor();
    await question.fill("信用卡什么时候还");
    await question.press("Enter");
    assert.equal(said(await answer.locator(".ask-word").innerText()), "12 月 24 日");
    // The calendar opens on that day; its whole month ends on the figure Ask gave, and Back finds the answer again.
    await askSheet.getByRole("button", { name: "进出日历", exact: true }).click();
    await title(demo, "进出日历").waitFor();
    assert.equal(await demo.locator("#coming-month").inputValue(), "2026-12");
    await demo.locator(".coming-picked").getByRole("heading", { name: /^12 月 24 日/ }).waitFor();
    await demo.getByRole("button", { name: "整个月", exact: true }).click();
    assert.equal(await demo.locator(".coming-balance .wallet-amount .sr-only").innerText(), ahead);
    await demo.goBack();
    await answer.filter({ hasText: "12 月 24 日" }).waitFor();
    await privateStep();
    // In more of the words people use: a festival's days, the day with the most, how often, what part of it.
    for (const [q, told] of [["感恩节花了多少", "10 月 10 日到 10 月 12 日花了"], ["上个月哪天花得最多", "上个月花得最多的一天"], ["多久去一次绒勺小馆", "天一次"], ["房租占支出多少", "房租占支出的"], ["哪个月存得最多", "留下最多的月份"], ["再存多久能到一万", "按现在每个月留下"], ["这个月有几天没花钱", "11 月没花钱的日子"]] as const) {
      await question.fill(q);
      await question.press("Enter");
      await answer.filter({ hasText: told }).waitFor();
    }
    await screen(demo, "demo-ask-quiet-zh", true);
    // A word it does not know is named, and the question without it is the first thing offered.
    await question.fill("这学期外食花了多少？");
    await question.press("Enter");
    await askSheet.locator(".ask-lost").filter({ hasText: "没看懂「这学期」" }).waitFor();
    await screen(demo, "demo-ask-lost-zh", true);
    await askSheet.locator(".ask-questions button").first().filter({ hasText: "去掉「这学期」" }).click();
    await answer.filter({ hasText: "外食一共花了" }).waitFor();
    assert.equal(await question.inputValue(), "外食花了多少");
    // And where to look first, to spend less: each leads to its lines, and Back to the answer.
    await question.fill("哪里可以省？");
    await question.press("Enter");
    await answer.filter({ hasText: "想少花一点，可以先看这几样" }).waitFor();
    assert.ok((await answer.locator("button.ask-row").count()) >= 2);
    await screen(demo, "demo-ask-save-zh", true);
    await answer.locator("button.ask-row").first().click();
    await title(demo, "流水").waitFor();
    await privateStep();
    await demo.goBack();
    await answer.filter({ hasText: "想少花一点，可以先看这几样" }).waitFor();
    // (asked once more, to be among the few that are kept as recent)
    await question.fill(questionZh);
    await question.press("Enter");
    await answer.filter({ hasText: "$228.30" }).waitFor();
    await askSheet.getByRole("button", { name: "关闭问一问", exact: true }).click();
    await askSheet.waitFor({ state: "detached" });
    await homeTitle(demo).waitFor();
    assert.ok((await demo.locator("main").innerText()).includes(have.replace(/\.\d\d$/, "")), `the home says ${have} too`);
    await demo.getByRole("button", { name: "问一问", exact: true }).click();
    await askSheet.getByRole("button", { name: questionZh, exact: true }).click();
    await answer.filter({ hasText: "$228.30" }).waitFor();
    await seeLines();

    // Ask again directly from Transactions. The mixed basket contributes only its groceries split.
    await railLanguage(demo, "English");
    await title(demo, "Transactions").waitFor();
    await demo.getByRole("button", { name: "Ask", exact: true }).click();
    await askSheet.getByText("Worked out on this device", { exact: true }).waitFor();
    await askSheet.getByRole("button", { name: questionZh, exact: true }).waitFor();
    await question.fill(questionEn);
    await question.press("Enter");
    await answer.filter({ hasText: "$528.00" }).waitFor();
    assert.equal(await chips.filter({ hasText: /groceries/i }).count(), 1);
    await privateStep();
    await screen(demo, "demo-ask-en", true);
    await chips.filter({ hasText: /groceries/i }).click();
    await answer.filter({ hasText: "$3,225.93" }).waitFor();
    assert.equal(await chips.filter({ hasText: /groceries/i }).count(), 0);
    await question.fill(nonsense);
    await askSheet.getByRole("button", { name: "Ask", exact: true }).click();
    await suggestions.nth(2).waitFor();
    assert.equal(await suggestions.count(), 3);
    assert.equal(await answer.count(), 0, "no stale figure for an unknown question");
    await privateStep();
    await demo.keyboard.press("Escape");
    await askSheet.waitFor({ state: "detached" });
    await title(demo, "Transactions").waitFor();
    assert.equal(leaked, false, "question in a request or console message");
    await railLanguage(demo, "中文");
    await title(demo, "流水").waitFor();
    console.log("C76: Ask loads on demand, answers in both languages, opens the exact lines and declines nonsense");

    // C80: a month's files chosen together. Three months of a new account and a card's month go in with one press, oldest
    // first. A CSV never says what kind of account it is, nor whose it is, and a bank's chequing and savings exports look
    // the same: two months of each are told apart, one of each is looked at, and the other then has nothing to ask. A file
    // that is no statement is named, and left out.
    const mapleIn = (month: string, closing: string) => bankV1().replaceAll("20261031", "20261030").replaceAll("202610", "2026" + month).replaceAll("1234.56", closing);
    const birchIn = (month: string) => `Date,Description,Debit,Credit\n2026-${month}-03,BIRCH CAFE,12.50,\n2026-${month}-14,BIRCH TRANSIT,3.15,\n2026-${month}-29,BIRCH PAYROLL,,1200.00\n`;
    const putBy = (month: string) => `Date,Description,Debit,Credit\n2026-${month}-15,TRANSFER FROM CHEQUING,,250.00\n2026-${month}-28,INTEREST PAID,,4.10\n`;
    await demo.getByRole("button", { name: "导入账单", exact: true }).click();
    await demo.getByText("可以一次选好几份：几张卡的、几个月的，一起存。", { exact: true }).waitFor();
    await demo.setInputFiles("#statement-file", [
      file("maple-10.ofx", mapleIn("10", "1234.56")), file("maple-08.ofx", mapleIn("08", "825.28")), file("cedar-10.ofx", CARD_OFX), file("maple-09.ofx", mapleIn("09", "1029.92")),
      file("activity (1).csv", putBy("10")), file("activity (2).csv", birchIn("09")), file("activity (3).csv", putBy("09")), file("activity (4).csv", birchIn("10")), file("holiday.csv", "\u0000\u0001 invented, and no statement"),
    ]);
    await demo.getByRole("heading", { name: "9 份账单", exact: true }).waitFor();
    const mapleRows = demo.getByRole("region", { name: "Maple Test Bank 支票账户 ·4567", exact: true }).locator(".many-row");
    assert.deepEqual((await mapleRows.locator(".many-words > span:first-child").allInnerTexts()).map(said), ["8 月 1 日 – 30 日", "9 月 1 日 – 30 日", "10 月 1 日 – 30 日"]);
    for (const row of await mapleRows.all()) assert.ok((await row.boundingBox())!.height >= 48);
    await demo.getByText("holiday.csv", { exact: true }).waitFor();
    // (one of each new account's asks to be looked at, the first; the other waits for it, and says how much is in it)
    const toCheck = demo.locator(".many-row").filter({ hasText: "是哪种账户只是猜的" });
    for (const [name, lines] of [["支票账户 1", 3], ["储蓄账户 1", 2]] as const) {
      const rows = demo.getByRole("region", { name, exact: true });
      await rows.getByText("看好一份，另外 1 份跟着一起存。", { exact: true }).waitFor();
      assert.deepEqual((await rows.locator(".many-row").allInnerTexts()).map((text) => said(text).replace(/\s+/g, " ").trim()), [`9 月 ${lines === 3 ? "3 日 – 29" : "15 日 – 28"} 日 是哪种账户只是猜的 看一眼`, `10 月 ${lines === 3 ? "3 日 – 29" : "15 日 – 28"} 日 ${lines} 笔新的`]);
    }
    await screen(demo, "demo-many-zh");
    await demo.getByRole("button", { name: "一起存进保险库（38 笔）", exact: true }).click();
    await demo.getByText("存好了 4 份，新加了 38 笔。", { exact: true }).waitFor();
    assert.equal(await mapleRows.locator(".many-in").count(), 3);
    assert.equal(await toCheck.count(), 2);
    await screen(demo, "demo-many-some-zh");
    const look = (name: string) => demo.getByRole("region", { name, exact: true }).locator(".many-row").filter({ hasText: "看一眼" }).click();
    await look("支票账户 1");
    await demo.getByText("存进：新账户「支票账户 1」", { exact: true }).waitFor();
    await demo.getByText("另外 1 份看着也是它的，会跟着存进同一个账户。", { exact: true }).waitFor();
    await demo.getByRole("button", { name: "回到清单", exact: true }).click();
    await look("支票账户 1");
    await demo.getByRole("button", { name: "存进保险库（3 笔）", exact: true }).click();
    await demo.getByRole("button", { name: "一起存进保险库（3 笔）", exact: true }).waitFor();
    assert.equal(await toCheck.count(), 1, "the savings account's is still to be looked at");
    await look("储蓄账户 1");
    await demo.getByText("存进：新账户「储蓄账户 1」", { exact: true }).waitFor();
    await demo.getByRole("button", { name: "存进保险库（2 笔）", exact: true }).click();
    await demo.getByRole("button", { name: "一起存进保险库（5 笔）", exact: true }).click();
    await demo.getByText("8 份账单，新加了 48 笔。", { exact: true }).waitFor();
    await demo.getByText(/^有 1 个文件没读进来。/).waitFor();
    await screen(demo, "demo-many-done-zh");
    await demo.getByRole("button", { name: "好了", exact: true }).click();
    await homeTitle(demo).waitFor();
    for (const [name, lines] of [["Maple Test Bank 支票账户 ·4567", 33], ["Cedar Test Cards 信用卡 ·9012", 5], ["支票账户 1", 6], ["储蓄账户 1", 4]] as const)
      await demo.locator(".wallet-card").filter({ hasText: name }).filter({ hasText: `${lines} 笔交易` }).waitFor({ state: "attached" });
    console.log("C80: nine files chosen together, four saved with one press, two look-alike accounts' files told apart and each looked at once, one named and left out");

    // A bank that says what kind of merchant each is: lines saved from an export without it are filed when the same days
    // come in again with it, and nothing is saved twice. A line filed so says by which of the bank's words.
    const willow = (kinds: boolean) => `Date,Description${kinds ? ",Merchant Category Description" : ""},Amount\n${([["01", "WILLOW CORNER", '"Grocery Stores, Supermarkets"', "12.34"], ["03", "WILLOW NOOK", "Fast Food Restaurants", "6.25"], ["05", "WILLOW YARD", "Payment Service Provider", "31.00"]] as const).map(([day, who, kind, amount]) => `2026-10-${day},${who}${kinds ? `,${kind}` : ""},-${amount}`).join("\n")}\n`;
    await demo.getByRole("button", { name: "导入账单", exact: true }).click();
    await demo.setInputFiles("#statement-file", file("willow.csv", willow(false)));
    await demo.getByRole("button", { name: "换一个账户", exact: true }).click();
    await demo.getByLabel("叫它什么").fill("Willow 卡");
    await demo.getByRole("button", { name: "用这个账户", exact: true }).click();
    await demo.getByRole("button", { name: "存进保险库（3 笔）", exact: true }).click();
    await demo.getByRole("button", { name: "好了", exact: true }).click();
    await homeTitle(demo).waitFor();
    await demo.getByRole("button", { name: "导入账单", exact: true }).click();
    await demo.setInputFiles("#statement-file", file("willow-kinds.csv", willow(true)));
    await demo.getByRole("button", { name: "换一个账户", exact: true }).click();
    await demo.getByRole("radio", { name: /^Willow 卡/ }).check();
    await demo.getByRole("button", { name: "用这个账户", exact: true }).click();
    await demo.getByText("3 笔都已经有了。", { exact: true }).waitFor();
    await demo.getByText("这份账单写着每家店是做什么的。以前存的 2 笔还没分类，可以照它补上。", { exact: true }).waitFor();
    // (which lines, and what each becomes, before anything is changed)
    assert.match(said(await demo.locator("ul.lines").innerText()), /Willow Corner[\s\S]*已经有了，补成「买菜」[\s\S]*Willow Nook[\s\S]*已经有了，补成「外食」[\s\S]*Willow Yard[\s\S]*10 月 5 日\s*已经有了\s*$/);
    await screen(demo, "demo-import-fills-zh");
    await demo.getByRole("button", { name: "补上 2 笔的分类", exact: true }).click();
    await demo.getByText("给以前的 2 笔补上了分类。", { exact: true }).waitFor();
    await screen(demo, "demo-import-filled-zh");
    await demo.getByRole("button", { name: "好了", exact: true }).click();
    await homeTitle(demo).waitFor();
    await demo.locator(".wallet-card").filter({ hasText: "Willow 卡" }).filter({ hasText: "3 笔交易" }).waitFor({ state: "attached" });
    await demo.getByRole("button", { name: "流水", exact: true }).click();
    await demo.getByLabel("找一笔（描述或备注里的字，或者金额）").fill("willow");
    const willows = demo.locator(".line-head");
    await willows.filter({ hasText: "Willow Corner" }).filter({ hasText: "买菜" }).waitFor();
    await willows.filter({ hasText: "Willow Yard" }).filter({ hasText: "未分类" }).waitFor();
    await willows.filter({ hasText: "Willow Nook" }).filter({ hasText: "外食" }).click();
    await demo.getByText("账单上写着「Fast Food Restaurants」，按这个分的。", { exact: true }).waitFor();
    console.log("a bank's own kind of merchant files what an earlier export did not say, once");

    // A payment to a credit card, as the account it left tells of it (cardpaid.ts; Steve, 1 January 2027). The card that got it is
    // named, and it is in no sum a second time; one from before that card's first statement is what was spent; and what no card
    // here got is asked about over the lines, once for all that are worded like it. (The demo's own card is known all along.)
    {
      const paying = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true }), on = await paying.newPage();
      await on.clock.setFixedTime(new Date("2027-01-10T12:00:00-08:00"));
      const ofx = (card: boolean, number: string, lines: readonly (readonly [day: string, name: string, sum: number])[]): string => {
        const list = lines.map(([day, name, sum], i) => `<STMTTRN><TRNTYPE>${sum < 0 ? "DEBIT" : "CREDIT"}<DTPOSTED>${day}120000<TRNAMT>${sum.toFixed(2)}<FITID>${day}${i}<NAME>${name}</STMTTRN>`).join("\n");
        const from = `<BANKTRANLIST><DTSTART>${lines[0]![0]}<DTEND>${lines.at(-1)![0]}\n${list}</BANKTRANLIST>`, said = "<STATUS><CODE>0<SEVERITY>INFO</STATUS>";
        return `${bankV1().slice(0, bankV1().indexOf("<OFX>"))}<OFX><SIGNONMSGSRSV1><SONRS>${said}<DTSERVER>20270110<LANGUAGE>ENG</SONRS></SIGNONMSGSRSV1>${card
          ? `<CREDITCARDMSGSRSV1><CCSTMTTRNRS><TRNUID>1${said}<CCSTMTRS><CURDEF>CAD<CCACCTFROM><ACCTID>${number}</CCACCTFROM>${from}</CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1>`
          : `<BANKMSGSRSV1><STMTTRNRS><TRNUID>1${said}<STMTRS><CURDEF>CAD<BANKACCTFROM><BANKID>000<ACCTID>${number}<ACCTTYPE>CHECKING</BANKACCTFROM>${from}</STMTRS></STMTTRNRS></BANKMSGSRSV1>`}</OFX>`;
      };
      await on.goto(`${ORIGIN}/demo`);
      await homeTitle(on).waitFor();
      await on.getByRole("button", { name: "导入账单", exact: true }).click();
      await on.setInputFiles("#statement-file", [
        file("bank.ofx", ofx(false, "00012344567", [["20261020", "MASTERCARD PAYMENT 7788", -410.2], ["20261110", "VISA PAYMENT 1122", -240], ["20261120", "MASTERCARD PAYMENT 7788", -512.4], ["20261120", "WILLOW CORNER", -6.15], ["20261210", "VISA PAYMENT 1122", -260]])),
        file("card.ofx", ofx(true, "5500000000007788", [["20261101", "WILLOW NOOK", -64], ["20261123", "PAYMENT - THANK YOU", 512.4], ["20261228", "ACME WIDGETS", -52]])),
      ]);
      await on.getByRole("button", { name: /^一起存进保险库/ }).click();
      await on.getByRole("button", { name: "好了", exact: true }).click();
      await on.getByRole("button", { name: "流水", exact: true }).click();
      const asked = on.locator(".unfound-paid"), december = on.locator(".month").filter({ has: on.locator("#month-2026-12") }).locator(".month-out");
      const out = async (): Promise<number> => Math.round(Number(/\$([\d,.]+)/.exec(await december.innerText())![1]!.replaceAll(",", "")) * 100);
      await asked.getByText("写法一样的还有 1 笔，会一起改。", { exact: false }).waitFor();
      await asked.filter({ hasText: "-$260.00" }).filter({ hasText: "VISA PAYMENT 1122" }).waitFor();
      await screen(on, "card-payment-asked");
      const before = await out();
      await asked.getByRole("button", { name: "算成支出", exact: true }).click();
      await on.getByText("算成支出了，写着「VISA PAYMENT」的也都这样算。", { exact: true }).waitFor();
      await asked.waitFor({ state: "detached" });
      assert.equal(await out(), before + 26000);
      await on.getByRole("button", { name: "撤销", exact: true }).click();
      await asked.waitFor();
      assert.equal(await out(), before, "taken back, it is as it was");
      await asked.getByRole("button", { name: "不算支出", exact: true }).click();
      await asked.waitFor({ state: "detached" });
      assert.equal(await out(), before);
      await on.locator(".snack").getByRole("button").last().click();
      await on.locator(".snack").waitFor({ state: "detached" });
      // the account by itself: each payment says what became of it, and a day's sum has what was spent on it
      await on.getByRole("button", { name: /·4567$/ }).click();
      const line = (words: string, sum: string) => on.locator(".line").filter({ hasText: words }).filter({ hasText: sum });
      assert.equal(await on.locator(".day").filter({ has: line("Willow Corner", "-$6.15") }).locator(".day-out").innerText(), "-$6.15");
      for (const [words, sum, says, counts] of [
        ["Mastercard", "-$512.40", "11 月 23 日收到了这笔。那张卡买的东西已经一笔笔算过支出，这里不再算，不会重复。", false],
        ["Mastercard", "-$410.20", "信用卡的账单从 11 月 1 日才有，之前买了什么看不到，所以整笔算支出。", true],
        ["Visa", "-$260.00", "12 月 10 日前后都没收到这笔。", false],
      ] as const) {
        const one = line(words, sum);
        assert.equal(await one.getByText("不算支出", { exact: true }).count(), counts ? 0 : 1, `${sum}: whether it is counted is said`);
        await one.locator(".line-head").click();
        await one.locator(".line-paid").getByText(says, { exact: false }).waitFor();
        await one.locator('.tile[aria-pressed="true"]').filter({ hasText: "还信用卡" }).waitFor();
        await screen(on, `card-payment-${sum.replace(/\D/g, "")}`);
        if (words === "Visa") {
          // (and said otherwise in the line itself)
          await one.locator(".line-paid").getByRole("button", { name: "算成支出", exact: true }).click();
          await one.locator(".line-paid").getByText("照你说的，还的是没导入的卡，算成支出。", { exact: true }).waitFor();
        }
        await one.locator(".line-head").click();
      }
      await paying.close();
      console.log("a payment to a card: found on it, before its first statement, or on none of them; asked about once, counted once, and taken back");
    }

    // A card's statement says by when it has to be paid, and the least. It is in the preview, to check; after saving, with
    // the other card's, and for the phone's calendar; on the card; in the week before, among what there is to do; on its
    // day in the month's calendar; and what Ask says of it. Once the person says that it is paid, nothing asks for it.
    // (In a window of its own: the clock is the whole window's.)
    {
      const cards = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true }), on = await cards.newPage();
      await on.clock.setFixedTime(new Date("2027-01-10T12:00:00-08:00"));
      const one = bill("7788", ["November 25, 2026", "December 24, 2026", "January 14, 2027"], "$1,623.31", "$48.00", [["Nov 28", "WILLOW NOOK", "1,423.31"], ["Dec 20", "ACME WIDGETS", "200.00"]]);
      const two = bill("3344", ["November 29, 2026", "December 28, 2026", "January 17, 2027"], "$86.40", "$10.00", [["Dec 3", "NORTH SHORE GROCER", "46.40"], ["Dec 21", "WILLOW NOOK", "40.00"]]);
      await on.goto(`${ORIGIN}/demo`);
      await homeTitle(on).waitFor();
      const todo = on.getByRole("region", { name: "要做的", exact: true });
      await on.getByRole("button", { name: "导入账单", exact: true }).click();
      await on.setInputFiles("#statement-file", [one, two]);
      await on.locator(".many-row").filter({ hasText: "11 月 25 日" }).click();
      await on.locator(".facts").filter({ hasText: /1\s月\s14\s日前还 \$1,623\.31/ }).filter({ hasText: "最少还 $48.00" }).waitFor();
      await screen(on, "card-due-preview");
      await on.getByRole("button", { name: "回到清单", exact: true }).click();
      await on.getByRole("button", { name: "一起存进保险库（4 笔）", exact: true }).click();
      const both = on.getByRole("region", { name: "2 张卡要还", exact: true });
      assert.deepEqual((await both.locator(".ahead-row").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim()), ["14 周四 信用卡 ·7788 1 月 14 日前要还 最少还 $48.00 $1,623.31", "17 周日 信用卡 ·3344 1 月 17 日前要还 最少还 $10.00 $86.40"]);
      await both.getByText("$1,709.71", { exact: true }).waitFor();
      await screen(on, "card-due-saved");
      const daysComing = on.waitForEvent("download");
      await both.getByRole("button", { name: "都加到日历", exact: true }).click();
      const daysFile = await daysComing, days = (await readDownload((await daysFile.path())!, "utf8")).split("\r\n");
      assert.equal(daysFile.suggestedFilename(), "card-2027-01-14.ics");
      assert.deepEqual(days.filter((x) => /^(?:DTSTART|SUMMARY|DESCRIPTION:要|TRIGGER)/.test(x)), ["DTSTART;VALUE=DATE:20270114", "SUMMARY:还信用卡：信用卡 ·7788", "DESCRIPTION:要还 $1\\,623.31，最少还 $48.00", "TRIGGER:-PT63H", "DTSTART;VALUE=DATE:20270117", "SUMMARY:还信用卡：信用卡 ·3344", "DESCRIPTION:要还 $86.40，最少还 $10.00", "TRIGGER:-PT63H"]);
      await on.getByRole("button", { name: "好了", exact: true }).click();
      await homeTitle(on).waitFor();
      // (the two within the week are one thing to do, which leads to the calendar, where each is on its last day)
      await todo.getByRole("button", { name: /^2 张卡快到还款日了/ }).click();
      await title(on, "进出日历").waitFor();
      for (const [day, name] of [["1 月 14 日", "信用卡 ·7788"], ["1 月 17 日", "信用卡 ·3344"]] as const) await on.locator(".coming-picked .ahead-row").filter({ hasText: name }).filter({ hasText: "还信用卡 · 最晚这天" }).filter({ hasText: new RegExp(day.replace(/ /g, "\\s")) }).waitFor();
      await screen(on, "card-due-calendar");
      await on.goBack();
      await homeTitle(on).waitFor();
      await on.locator(".wallet-card-face").filter({ hasText: "·7788" }).filter({ hasText: /1\s月\s14\s日前还 \$1,623\.31/ }).click();
      const paper = on.locator(".card-bill");
      await paper.getByText("离还款日还有 4 天", { exact: true }).waitFor();
      await on.getByRole("button", { name: "问一问", exact: true }).click();
      await on.getByRole("dialog").locator('form input[type="text"]').fill("信用卡什么时候还");
      await on.getByRole("dialog").locator('form input[type="text"]').press("Enter");
      await on.getByRole("dialog").locator(".ask-answer").filter({ hasText: "信用卡 ·7788 最晚哪天还" }).filter({ hasText: "账单上要还 $1,623.31" }).waitFor();
      assert.equal(said(await on.getByRole("dialog").locator(".ask-word").innerText()), "1 月 14 日");
      await screen(on, "card-due-ask", true);
      await on.keyboard.press("Escape");
      await on.getByRole("dialog").waitFor({ state: "detached" });
      await screen(on, "card-due-card", true);
      await paper.getByRole("button", { name: "我还过了", exact: true }).click();
      await paper.getByText("这期还清了", { exact: true }).waitFor();
      await on.goBack();
      await homeTitle(on).waitFor();
      await todo.getByRole("button", { name: /^信用卡 ·3344，1\s月\s17\s日前要还 \$86\.40/ }).waitFor();
      assert.equal(await on.locator(".wallet-card-face").filter({ hasText: "·7788" }).filter({ hasText: "前还" }).count(), 0, "a card that is paid asks for nothing");
      // (brought in again, a statement has nothing new to say)
      await on.getByRole("button", { name: "导入账单", exact: true }).click();
      await on.setInputFiles("#statement-file", two);
      await on.getByText("没有新的交易要存。", { exact: true }).waitFor();
      await cards.close();
      console.log("two cards' statements say by when each has to be paid: in the preview, after saving, in the phone's calendar, on the home, the card and its day; and nothing asks once it is paid");
    }

    // ACC-10: one paid for the table, and three sent their part. The quick sort asks of each whether it is that, with the
    // dinner it is an even part of; then it comes off the dinner, which says what was the person's own. Taken back from
    // the dinner's own panel, and put back.
    {
      const friends = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true }), on = await friends.newPage();
      await on.clock.setFixedTime(new Date("2026-12-31T12:00:00-08:00"));
      await on.goto(`${ORIGIN}/demo`);
      await homeTitle(on).waitFor();
      await on.getByRole("button", { name: "导入账单", exact: true }).click();
      await on.setInputFiles("#statement-file", file("table.csv", ["Date,Description,Withdrawals,Deposits,Balance", "2026-12-18,QUILLMOSS SUPPER CLUB,200.00,,1800.00", "2026-12-19,INTERAC E-TRANSFER FROM MIRA FERNSBY,,50.00,1850.00", "2026-12-20,INTERAC E-TRANSFER FROM PIPPIN THISTLE,,50.00,1900.00", "2026-12-23,INTERAC E-TRANSFER FROM ODA BRINDLE,,50.00,1950.00", "2026-12-29,BRACKENWOOD PAYROLL,,900.00,2850.00"].join("\n")));
      await on.getByRole("button", { name: "存进保险库（5 笔）", exact: true }).click();
      await on.getByRole("button", { name: /^现在分一分/ }).click();
      await title(on, "分一分").waitFor();
      const asked = on.getByRole("region", { name: "是朋友还你的钱吗？", exact: true });
      for (const [who, words] of [["Oda Brindle", "4 个人分，每人 $50.00"], ["Pippin Thistle", "已经还了 $50.00"], ["Mira Fernsby", "已经还了 $100.00"]] as const) {
        await on.locator(".sort-what").filter({ hasText: who }).waitFor();
        if (who === "Oda Brindle") await screen(on, "friend-paid-back-sort", true);
        await asked.locator(".ahead-row").filter({ hasText: "Quillmoss Supper Club" }).filter({ hasText: words }).filter({ hasText: "$200.00" }).click();
      }
      // (the dinner itself is left: once it is filed, what came for it comes off there)
      await on.locator(".sort-what").filter({ hasText: "Quillmoss Supper Club" }).waitFor();
      assert.equal(await asked.count(), 0);
      await on.locator(".tile, .sort-guess button").filter({ hasText: "外食" }).first().click();
      // (the demo's own: half of a supper in November)
      await on.locator(".sort-what").filter({ hasText: "Juniper Fallow" }).waitFor();
      await asked.locator(".ahead-row").filter({ hasText: "Velvetspoon" }).filter({ hasText: "2 个人分，每人 $35.60" }).click();
      await on.getByRole("heading", { name: "都分好了", exact: true }).waitFor();
      await on.getByRole("button", { name: "流水", exact: true }).click();
      await on.getByLabel("找一笔（描述或备注里的字，或者金额）", { exact: true }).fill("Quillmoss");
      const table = on.locator(".line").filter({ hasText: "Quillmoss Supper Club" });
      await table.getByText("朋友还了 $150.00，自己花了 $50.00", { exact: true }).waitFor();
      await table.locator(".line-head").click();
      await table.getByRole("button", { name: "有人会还我（AA、退款、报销）", exact: true }).click();
      await screen(on, "friend-paid-back-line");
      await table.locator(".ahead-row").filter({ hasText: "Pippin Thistle" }).filter({ hasText: "还的是这一笔，点一下取消" }).click();
      await table.getByText("朋友还了 $100.00，自己花了 $100.00", { exact: true }).waitFor();
      await on.getByText("不算还那一笔的了", { exact: true }).waitFor();
      await on.getByRole("button", { name: "撤销", exact: true }).click();
      await table.getByText("朋友还了 $150.00，自己花了 $50.00", { exact: true }).waitFor();
      // (and from the money itself: what it was for, and where that is filed)
      await on.getByLabel("找一笔（描述或备注里的字，或者金额）", { exact: true }).fill("Mira");
      const came = on.locator(".line").filter({ hasText: "Mira Fernsby" });
      await came.getByText(/^还的是 12\s月\s18\s日那笔：Quillmoss Supper Club$/).waitFor();
      await came.locator(".facts").filter({ hasText: "外食" }).waitFor();
      await friends.close();
      console.log("what three friends sent comes off the dinner one person paid: asked in the quick sort, said on the dinner, taken back and put back");
    }

    // ACC-11: what is still to come back. Shared by four, a dinner says what is left of it: on the line, with the words for
    // the others, on the home, in a list of its own and to Ask. What comes is asked about with it first; a return is known
    // by its own shop's money; and nobody waits any more once the person says so.
    {
      const waits = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true }), on = await waits.newPage();
      await waits.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
      await on.clock.setFixedTime(new Date("2026-12-31T12:00:00-08:00"));
      await on.goto(`${ORIGIN}/demo`);
      await homeTitle(on).waitFor();
      const bring = async (name: string, ...rows: string[]): Promise<void> => {
        await on.getByRole("button", { name: "导入账单", exact: true }).click();
        await on.setInputFiles("#statement-file", file(name, ["Date,Description,Withdrawals,Deposits,Balance", ...rows].join("\n")));
        await on.getByRole("button", { name: `存进保险库（${rows.length} 笔）`, exact: true }).click();
      };
      const find = async (words: string, name: string) => {
        await on.getByRole("button", { name: "流水", exact: true }).click();
        await on.getByLabel("找一笔（描述或备注里的字，或者金额）", { exact: true }).fill(words);
        return on.locator(".line").filter({ hasText: name });
      };
      await bring("shared.csv", "2026-12-18,QUILLMOSS SUPPER CLUB,200.00,,1800.00", "2026-12-20,DUSKLOOM OUTFITTERS,61.20,,1738.80");
      const meal = await find("Quillmoss", "Quillmoss Supper Club");
      await meal.locator(".line-head").click();
      await meal.getByRole("button", { name: "有人会还我（AA、退款、报销）", exact: true }).click();
      const much = meal.getByRole("group", { name: "会还回来多少？", exact: true });
      for (const chip of await much.getByRole("button").all()) assert.ok((await chip.boundingBox())!.height >= 44);
      await much.getByRole("button", { name: "4 人分", exact: true }).click();
      await meal.getByText("还在等 $150.00", { exact: true }).waitFor();
      await meal.getByText(/^每人 \$50\.00，还差 \$150\.00。/).waitFor();
      await screen(on, "waiting-line", true);
      await meal.getByRole("button", { name: "复制", exact: true }).click();
      await meal.getByText("复制好了", { exact: true }).waitFor();
      assert.match(said((await on.evaluate("navigator.clipboard.readText()")) as string), /^12 月 18 日 Quillmoss Supper Club，一共 \$200\.00，4 个人分，每人 \$50\.00。$/);
      // (a sum of its own: more than it was is refused; the same press that chose it takes it back)
      await much.getByRole("button", { name: "自己写", exact: true }).click();
      await meal.getByLabel("一共会还回来多少", { exact: true }).fill("200.01");
      await meal.getByRole("button", { name: "记下", exact: true }).click();
      await meal.getByRole("alert").filter({ hasText: "写一个不超过 $200.00 的金额。" }).waitFor();
      await much.getByRole("button", { name: "4 人分", exact: true }).click();
      await meal.getByText("还在等 $150.00", { exact: true }).waitFor({ state: "detached" });
      await much.getByRole("button", { name: "4 人分", exact: true }).click();
      await meal.getByText("还在等 $150.00", { exact: true }).waitFor();
      // a return, all of it
      const shirt = await find("Duskloom", "Duskloom Outfitters");
      await shirt.locator(".line-head").click();
      await shirt.getByRole("button", { name: "有人会还我（AA、退款、报销）", exact: true }).click();
      await shirt.getByRole("button", { name: "全部", exact: true }).click();
      await shirt.getByText("还在等 $61.20", { exact: true }).waitFor();
      // the home: one line for all of them (the demo waits for half of two cinema tickets), and a list of their own
      await on.getByRole("button", { name: "首页", exact: true }).click();
      await homeTitle(on).waitFor();
      await on.locator(".insight").first().filter({ hasText: "还有 3 笔钱没回来，一共 $227.20" }).locator(".insight-pick").click();
      await on.getByRole("heading", { name: "还在等的钱", exact: true }).waitFor();
      await on.getByText("3 笔，一共 $227.20", { exact: true }).waitFor();
      assert.equal(await on.locator(".line").count(), 3);
      await screen(on, "waiting-list");
      await on.goBack();
      await homeTitle(on).waitFor();
      await on.getByRole("button", { name: "问一问", exact: true }).first().click();
      await on.getByRole("dialog").getByRole("button", { name: "谁还没还我钱？", exact: true }).click();
      await on.locator(".ask-answer").filter({ hasText: "$227.20" }).filter({ hasText: /3 笔，最早的是 11\s月\s18\s日。/ }).waitFor();
      await screen(on, "waiting-ask");
      await on.keyboard.press("Escape");
      await on.getByRole("dialog").waitFor({ state: "detached" });
      // what comes: a friend's part is asked about with the dinner first, and by itself; the shop's own money needs no asking
      await bring("later.csv", "2026-12-27,INTERAC E-TRANSFER FROM MIRA FERNSBY,,50.00,1788.80", "2026-12-28,DUSKLOOM OUTFITTERS,,61.20,1850.00");
      await on.getByRole("button", { name: /^现在分一分/ }).click();
      await title(on, "分一分").waitFor();
      const asked = on.getByRole("region", { name: "是朋友还你的钱吗？", exact: true });
      // (the shop's two lines come first, then what she sent; each card is there before the next press)
      for (const amount of ["+$61.20", "-$61.20"]) {
        await on.locator(".sort-card").filter({ hasText: "Duskloom Outfitters" }).filter({ hasText: amount }).waitFor();
        assert.equal(await asked.count(), 0);
        await on.getByRole("button", { name: "跳过", exact: true }).click();
      }
      await on.locator(".sort-what").filter({ hasText: "Mira Fernsby" }).waitFor();
      assert.equal(await asked.locator(".ahead-row").count(), 1);
      await asked.locator(".ahead-row").filter({ hasText: "Quillmoss Supper Club" }).filter({ hasText: "你在等的，还差 $150.00" }).click();
      await (await find("Duskloom", "Duskloom Outfitters")).filter({ hasText: /12\s月\s28\s日退回来了 \$61\.20/ }).waitFor();
      const rest = await find("Quillmoss", "Quillmoss Supper Club");
      await rest.getByText("还在等 $100.00，已还 $50.00", { exact: true }).waitFor();
      await rest.locator(".line-head").click();
      await rest.getByRole("button", { name: "有人会还我（AA、退款、报销）", exact: true }).click();
      await rest.getByRole("button", { name: "不等了", exact: true }).click();
      await rest.getByText("朋友还了 $50.00，自己花了 $150.00", { exact: true }).waitFor();
      await waits.close();
      console.log("what is still to come back of a shared dinner and a return: on the line, the home and to Ask, asked about first when it comes, and let go of");
    }

    // ACC-12: a subscription said to be cancelled. From what comes next to its own lines, where it says what it takes and
    // when; cancelled, nothing expects it; and charged all the same, it is the first thing the home says.
    {
      const ended = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true }), on = await ended.newPage();
      await on.clock.setFixedTime(new Date("2026-12-31T12:00:00-08:00"));
      await on.goto(`${ORIGIN}/demo`);
      await homeTitle(on).waitFor();
      const calendar = on.getByRole("button", { name: /^日历/ }).first(), next = on.locator(".coming-picked .income-pick:not(details *)"), head = on.locator(".ledger-only");
      await calendar.click();
      await next.filter({ hasText: "Rufflecloud" }).click();
      await head.getByText(/^每月 \$12\.99，下次在 1\s月\s9\s日 前后$/).waitFor();
      assert.ok((await head.getByRole("button", { name: "我取消了", exact: true }).boundingBox())!.height >= 44);
      await screen(on, "round-before");
      await head.getByRole("button", { name: "我取消了", exact: true }).click();
      await head.getByText(/^你说 12\s月\s31\s日取消了，接下来不再算它。/).waitFor();
      await on.goBack();
      await next.filter({ hasText: "Glowthread Phone" }).waitFor();
      assert.equal(await next.filter({ hasText: "Rufflecloud" }).count(), 0);
      // (taken back from its own lines, and cancelled again)
      await on.goForward();
      await head.getByRole("button", { name: "还在用", exact: true }).click();
      await head.getByText(/^每月 \$12\.99，/).waitFor();
      await head.getByRole("button", { name: "我取消了", exact: true }).click();
      await head.getByText(/^你说 12\s月\s31\s日取消了，/).waitFor();
      await on.clock.setFixedTime(new Date("2027-01-12T12:00:00-08:00"));
      await on.getByRole("button", { name: "导入账单", exact: true }).click();
      await on.setInputFiles("#statement-file", { ...file("january.csv", ""), buffer: Buffer.from("Date,Description,Amount\n2027-01-04,芽灯 SPROUTLAMP,-61.20\n2027-01-09,绒云 RUFFLECLOUD,-13.64\n") });
      await on.getByRole("button", { name: "存进保险库（2 笔）", exact: true }).click();
      await on.getByRole("button", { name: "首页", exact: true }).click();
      await homeTitle(on).waitFor();
      await on.locator(".insight").first().filter({ hasText: /你说取消了的 绒云 Rufflecloud，1\s月\s9\s日又扣了 \$13\.64/ }).locator(".insight-pick").click();
      await head.getByText(/^你说 12\s月\s31\s日取消了，1\s月\s9\s日又扣了 \$13\.64。$/).waitFor();
      await head.getByText(/^每月 \$13\.64，下次在 2\s月\s9\s日 前后$/).waitFor();
      await screen(on, "round-again");
      await ended.close();
      console.log("a subscription said to be cancelled is not expected any more, and charged all the same it is the first thing the home says");
    }

    // A statement printed from a web page, as many are: long names over several lines, the amounts beside the middle of
    // them, a row cut by the end of the page. It is read as any other. And a file with a line nobody can read says so,
    // and what that line says (here a name with a comma in it, not in quotes).
    const printer = await browser.newPage(), lines = [["Nov 2, 2026", "Interac e-Transfer sent to Mira Fernsby", -12000], ["Nov 3, 2026", "WILLOW MUTUAL INSURANCE MONTHLY PREMIUM", -4550], ["Nov 15, 2026", "Payroll Deposit CLOUDPEBBLE LTD", 150000], ...Array.from({ length: 16 }, (_, n) => [`Nov ${16 + (n >> 1)}, 2026`, "PEARBELL GROCER #12 VANCOUVER BC", -1000 - 37 * n])] as [string, string, number][];
    const cents = (n: number): string => (Math.abs(n) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    let left = 100000;
    const rows = lines.map(([day, what, amount]) => `<tr><td>${day}<td>${what}<td>${amount < 0 ? cents(amount) : ""}<td>${amount > 0 ? cents(amount) : ""}<td>${cents((left += amount))}`).join("");
    await printer.setContent(`<!doctype html><style>body{font:10pt/1.4 sans-serif}table{border-collapse:collapse}td,th{padding:4px 6px;text-align:left}td:nth-child(2){width:110px}td:nth-child(n+3),th:nth-child(n+3){text-align:right}</style>
      <h1>Willow Savings</h1><p>Chequing account</p><p>Statement period: November 1, 2026 to November 30, 2026</p><p>Opening balance $1,000.00</p><p>Closing balance $${cents(left)}</p>
      <table><thead><tr><th>Date<th>Description<th>Withdrawals ($)<th>Deposits ($)<th>Balance ($)</thead>${rows}</table>`);
    const printed = await printer.pdf({ format: "Letter" });
    await printer.close();
    await demo.getByRole("button", { name: "首页", exact: true }).click();
    await homeTitle(demo).waitFor();
    await demo.getByRole("button", { name: "导入账单", exact: true }).click();
    await demo.setInputFiles("#statement-file", { name: "printed.pdf", mimeType: "application/pdf", buffer: printed });
    await demo.getByText("余额对上了：期初加上这些交易，正好是期末。", { exact: true }).waitFor();
    await demo.getByText("新的 19 笔，没有重复。", { exact: true }).waitFor();
    const told = await demo.locator("ul.lines").innerText();
    for (const whole of ["Interac e-Transfer sent to Mira Fernsby", "Willow Mutual Insurance Monthly Premium", "Payroll Deposit CLOUDPEBBLE LTD"]) assert.ok(told.includes(whole), `${whole}: ${told}`);
    assert.equal(told.split("Pearbell Grocer").length - 1, 16);
    await screen(demo, "demo-import-printed-zh");
    await demo.getByRole("button", { name: "不存了", exact: true }).click();
    await homeTitle(demo).waitFor();
    await demo.getByRole("button", { name: "导入账单", exact: true }).click();
    await demo.setInputFiles("#statement-file", file("odd.csv", "Date,Description,Amount\n2026-12-01,PEARBELL GROCER,-12.34\n2026-12-02,DUSKFOG COFFEE, SOUTH GATE,-8.40\n2026-12-03,MOSSWAY TRANSIT,-6.25\n2026-12-04,KITEFIELD BOOKS,-31.00\n"));
    await demo.getByText("有 1 行没读出来，没算在里面。存之前对着原来的账单看一眼。", { exact: true }).waitFor();
    assert.deepEqual(await demo.locator(".unread-words li").allInnerTexts(), ["2026-12-02 DUSKFOG COFFEE SOUTH GATE -8.40"]);
    await screen(demo, "demo-import-unread-zh");
    await demo.getByRole("button", { name: "不存了", exact: true }).click();
    await homeTitle(demo).waitFor();
    console.log("a statement printed from a web page is read whole; a line that is not read is said, and what it says");

    // A card's statements for five months, all but the middle one: under the place a file is chosen that month stands out
    // among the others, with the days it covers, and it is among what there is to do (Steve, 2026-12-20).
    const now = new Date(), ends = [5, 4, 3, 2, 1].map((back) => new Date(Date.UTC(now.getFullYear(), now.getMonth() - back, 12)));
    const inWords = (d: Date): string => new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(d);
    const months = ends.map((end, i) => {
      const first = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 1, 13)), mid = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 2)), before = 200 + i * 30;
      return { name: `willow-${i}.pdf`, mimeType: "application/pdf", buffer: Buffer.from(makePdf([{ runs: [
        text("Willow Mastercard", 50, 40, 16), text("Card number XXXX XXXX XXXX 6604", 50, 70), text(`Statement period ${inWords(first)} to ${inWords(end)}`, 50, 86),
        text("Previous balance", 50, 110), ending(`$${before}.00`, 300, 110), text("Purchases", 50, 124), ending("$30.00", 300, 124), text("New balance", 50, 138), ending(`$${before + 30}.00`, 300, 138),
        text("Date", 50, 180), text("Description", 150, 180), ending("Amount ($)", 400, 180),
        text(inWords(first), 50, 196), text("PEARBELL GROCER", 150, 196), ending("18.00", 400, 196), text(inWords(mid), 50, 210), text("DUSKFOG COFFEE", 150, 210), ending("12.00", 400, 210),
      ] }], "fern0612")) };
    });
    await demo.getByRole("button", { name: "导入账单", exact: true }).click();
    await demo.setInputFiles("#statement-file", months.filter((_, i) => i !== 2));
    // (each has a password, the same one, as a bank that sends them by email does: it is asked for once)
    await demo.getByRole("heading", { name: "这份 PDF 要密码", exact: true }).waitFor();
    await demo.locator("#unzip-password").fill("fern");
    await demo.keyboard.press("Enter");
    await demo.getByText("密码不对。对着那条消息再输一次。", { exact: true }).waitFor();
    await screen(demo, "import-pdf-password-zh");
    await demo.locator("#unzip-password").fill("fern0612 ");
    await demo.keyboard.press("Enter");
    await demo.getByRole("heading", { name: "4 份账单", exact: true }).waitFor();
    await demo.locator(".import-go").getByRole("button", { name: /^一起存进保险库/ }).click();
    await demo.getByRole("heading", { name: "存好了", exact: true }).waitFor();
    await demo.getByRole("button", { name: "好了", exact: true }).last().click();
    await homeTitle(demo).waitFor();
    assert.match(await demo.locator(".todo").innerText(), /信用卡 ·6604/);
    await demo.getByRole("button", { name: "导入账单", exact: true }).click();
    const ofCard = demo.locator(".statement-list > li").filter({ hasText: "·6604" });
    await ofCard.getByText(/^中间漏了一份：/).waitFor();
    assert.match(said(await ofCard.locator(".is-missing").first().innerText()), new RegExp(`^${ends[2]!.getUTCMonth() + 1}\\s?月\\n缺$`));
    assert.equal(await ofCard.locator(".is-here").count(), 4);
    await ofCard.getByText("该导入", { exact: true }).waitFor();
    await screen(demo, "demo-statement-missing-zh");
    await demo.getByRole("button", { name: "首页", exact: true }).click();
    await homeTitle(demo).waitFor();
    console.log("a card's statement missing between two that are here stands out in its row, and is among what there is to do");

    assert.deepEqual(demoRequests.filter((url) => new URL(url).pathname.startsWith("/api/")), [], "demo made an API request");
    assert.deepEqual(demoRequests.filter((url) => new URL(url).origin !== ORIGIN), [], "demo requested another origin");
    assert.deepEqual(await demo.evaluate("demoIdb"), { opens: 0, writes: 0 });
    const demoStored = await demo.evaluate(STORED) as Stored;
    assert.deepEqual(demoStored.databases, []);
    assert.deepEqual(demoStored.session, {});
    assert.deepEqual(demoStored.local, { "moneylens.lang": "zh" });
    assert.deepEqual(await demoContext.cookies(), []);
    assert.deepEqual(demoErrors, []);
  } finally {
    await demoContext.close();
  }

  // What was paid in cash is written down by hand, in any currency, and told in one by its day's rate (Steve, 24 December
  // 2026). Invented rates; a demo of its own, since these are kept on the device.
  const purse = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: { width: 390, height: 844 }, hasTouch: true, ignoreHTTPSErrors: true });
  try {
    const asked: string[] = [], purseErrors: string[] = [];
    await purse.route("**/rates/*", (route) => {
      const year = Number(route.request().url().split("/").at(-1));
      asked.push(`${year}${route.request().headers().cookie ? " with a cookie" : ""}`);
      return route.fulfill({ json: { year, days: ["01-02", "11-02", "11-20"], rates: { CNY: [0.25, 0.2, 0.2], USD: [1.4, 1.4, 1.4] } } });
    });
    const on = await purse.newPage();
    on.on("pageerror", (error) => purseErrors.push(String(error)));
    await on.clock.setFixedTime(new Date("2026-11-28T12:00:00-08:00"));
    await on.goto(`${ORIGIN}/demo`);
    await homeTitle(on).waitFor();
    const came = async (): Promise<number> => Math.round(Number((await on.locator(".dashboard-month .dashboard-amount").innerText()).replace(/[^\d.]/g, "")) * 100);
    const before = await came(), cards = await on.locator(".wallet-card").count();
    assert.deepEqual(asked, [], "one currency asks for no rates");
    // with no amount nothing is kept, and the sheet says what is missing; the phone's way back puts it away
    await on.getByRole("button", { name: "记一笔", exact: true }).click();
    const sheet = on.locator(".enter-sheet[open]");
    await sheet.waitFor();
    assert.equal(await on.evaluate("document.activeElement.id"), "entry-amount");
    assert.equal(await sheet.locator("#entry-cash").getAttribute("aria-pressed"), "true", "cash, unless it is opened from an account");
    await sheet.getByRole("button", { name: "存这一笔", exact: true }).click();
    await sheet.getByText("先填金额，写数字就行。", { exact: true }).waitFor();
    await screen(on, "enter-line-zh");
    await on.goBack();
    await sheet.waitFor({ state: "detached" });
    // yuan: what it is worth here is said as it is typed, and its name says what it is filed under
    await on.getByRole("button", { name: "记一笔", exact: true }).click();
    await sheet.locator("#entry-currency").selectOption("CNY");
    await sheet.locator("#entry-amount").fill("128");
    await sheet.getByText("约 $25.60", { exact: true }).waitFor();
    await sheet.locator("#entry-description").fill("编造的火锅店");
    await sheet.getByText("按名字先放在「外食」，不对就点别的。", { exact: true }).waitFor();
    assert.equal(await sheet.locator(".tile:has(.category-dining)").getAttribute("aria-pressed"), "true");
    await screen(on, "enter-line-yuan-zh");
    await sheet.getByRole("button", { name: "存这一笔", exact: true }).click();
    await on.getByText("记好了：编造的火锅店 ¥128.00", { exact: true }).waitFor();
    await on.getByText("其中 ¥128.00，按当天汇率换成 $25.60。", { exact: true }).waitFor();
    assert.equal(await came() - before, 2560, "a meal paid in yuan is part of what the month came to");
    assert.deepEqual([...new Set(asked)], ["2026"], "one year, with nothing that says whose");
    await on.locator(".wallet-card").filter({ hasText: "人民币现金" }).filter({ hasText: "¥128.00" }).waitFor({ state: "attached" });
    await screen(on, "home-two-currencies-zh");
    // another at once, what was written down before a tap away; taken back, the account made for it goes too
    await on.getByRole("button", { name: "再记一笔", exact: true }).click();
    await sheet.getByRole("button", { name: "编造的火锅店 ¥128.00" }).waitFor();
    await sheet.locator("#entry-currency").selectOption("CAD");
    await sheet.locator("#entry-amount").fill("30");
    await sheet.getByRole("button", { name: "昨天", exact: true }).click();
    assert.equal(await sheet.locator("#entry-day").inputValue(), "2026-11-27");
    await sheet.getByRole("button", { name: "存这一笔", exact: true }).click();
    await on.getByText("记好了：现金 $30.00", { exact: true }).waitFor();
    assert.equal(await came() - before, 5560);
    assert.equal(await on.locator(".wallet-card").count(), cards + 2);
    await on.locator(".snack").getByRole("button", { name: "撤销", exact: true }).click();
    await on.locator(".snack").waitFor({ state: "detached" });
    assert.equal(await came() - before, 2560);
    assert.equal(await on.locator(".wallet-card").count(), cards + 1);
    // Several at once, in the words they are said in (Say.tsx): each stands there as the line it will be while it is being
    // written, one with no amount waits, a tap puts one right; saved with one press, and taken back with one.
    await on.getByRole("button", { name: "记一笔", exact: true }).click();
    await sheet.getByRole("button", { name: "说一句", exact: true }).click();
    assert.equal(await on.evaluate("document.activeElement.id"), "say-text");
    await screen(on, "say-empty-zh", true);
    await sheet.locator("#say-text").fill("昨天吃编造的面馆 12.5 加币，奶茶 6，打车二十块 刷卡，理发");
    const saidOf = async (): Promise<string[]> => (await sheet.locator(".say-head").allInnerTexts()).map((one) => one.replace(/\s+/g, " ").trim());
    assert.deepEqual(await saidOf(), ["吃编造的面馆 -$12.50 昨天 现金 外食", "奶茶 -$6.00 昨天 现金 外食", "打车 -$20.00 昨天 演示信用卡 交通", "理发 多少钱？ 昨天 现金 未分类"]);
    await sheet.getByText("还有 1 笔没说多少钱，先不记", { exact: true }).waitFor();
    await sheet.getByText("一共 $38.50", { exact: true }).waitFor();
    await screen(on, "say-zh", true);
    await sheet.getByRole("button", { name: /^奶茶/ }).click();
    await category(on, "买菜");
    await sheet.getByRole("button", { name: /^奶茶.*买菜$/s }).waitFor();
    await screen(on, "say-put-right-zh", true);
    await sheet.getByRole("button", { name: "存这 3 笔", exact: true }).click();
    await on.getByText("记好了 3 笔，一共 $38.50", { exact: true }).waitFor();
    assert.equal(await came() - before, 2560 + 3850);
    await on.locator(".snack").getByRole("button", { name: "撤销", exact: true }).click();
    await on.locator(".snack").waitFor({ state: "detached" });
    assert.equal(await came() - before, 2560);
    assert.equal(await on.locator(".wallet-card").count(), cards + 1, "and the account for cash made for two of them");
    // (written where a question is asked, it is offered to be written down)
    await on.getByRole("button", { name: "问一问", exact: true }).click();
    await on.locator(".ask-form input").fill("今天火锅 30");
    await on.keyboard.press("Enter");
    await on.getByRole("heading", { name: "要把它记下来吗？", exact: true }).waitFor();
    await screen(on, "ask-tells-zh");
    await on.getByRole("button", { name: "记下来", exact: true }).click();
    assert.equal(await sheet.locator("#say-text").inputValue(), "今天火锅 30");
    await on.goBack();
    await sheet.waitFor({ state: "detached" });
    // the same again with a tap, and in the transactions what it comes to beside what it was
    await on.getByRole("button", { name: "记一笔", exact: true }).click();
    await sheet.getByRole("button", { name: "编造的火锅店 ¥128.00" }).click();
    assert.deepEqual([await sheet.locator("#entry-amount").inputValue(), await sheet.locator("#entry-currency").inputValue()], ["128.00", "CNY"]);
    await sheet.locator("#entry-amount").fill("50");
    await sheet.getByRole("button", { name: "存这一笔", exact: true }).click();
    await on.getByText("记好了：编造的火锅店 ¥50.00", { exact: true }).waitFor();
    assert.equal(await came() - before, 3560);
    // how it is told, and that it can be left apart
    await on.getByRole("button", { name: "说明 · 汇率", exact: true }).click();
    const money = on.locator("dialog[open]");
    await money.getByText("100 人民币 ≈ 20.00 加拿大元", { exact: true }).waitFor();
    await screen(on, "money-info-zh");
    await money.getByLabel("换算后合在一起算").uncheck();
    await on.keyboard.press("Escape");
    await on.locator(".currency-pick").getByRole("button", { name: "CNY", exact: true }).waitFor();
    assert.equal(await came() - before, 0, "apart, each currency has its own month");
    // (the way to write one down is there for the next, also while what was written last is still said; and a phone takes a canvas's
    // memory back from a page it has put away, and gives it again: the flowers are made anew then, and are what they have become
    // since the home came up, here a month of yuan that had only meals in it, and has groceries now)
    await on.locator(".currency-pick").getByRole("button", { name: "CNY", exact: true }).click();
    await on.locator(".snack").getByText("记好了：编造的火锅店 ¥50.00", { exact: true }).waitFor();
    await enterLine(on, { amount: "300", what: "编造的菜场", under: "groceries", cash: "CNY" });
    await on.locator(".snack").getByText("记好了：编造的菜场 ¥300.00", { exact: true }).waitFor();
    const atRest = '!document.querySelector(".bloom-stage canvas").hasAttribute("data-moving")', drawn = `(() => {
      const it = document.querySelector(".bloom-stage canvas"), small = document.createElement("canvas"), pen = small.getContext("2d");
      small.width = small.height = 40;
      it.dispatchEvent(new Event("redraw"));
      pen.drawImage(it, 0, 0, 40, 40);
      return Array.from(pen.getImageData(0, 0, 40, 40).data);
    })()`;
    await new Promise((done) => setTimeout(done, 600));
    await until(on, atRest, "the flower has its new petals, and is at rest");
    const flower = await on.evaluate(drawn) as number[];
    await on.evaluate(`new Promise((done) => {
      const it = document.querySelector(".bloom-stage canvas"), memory = it.getContext("webgl2").getExtension("WEBGL_lose_context");
      it.addEventListener("webglcontextlost", () => setTimeout(() => memory.restoreContext(), 100), { once: true });
      it.addEventListener("webglcontextrestored", () => setTimeout(done, 1600), { once: true });
      memory.loseContext();
    })`);
    await until(on, atRest, "made anew, and at rest");
    const anew = await on.evaluate(drawn) as number[], other = Array.from({ length: 1600 }, (_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + Math.abs(anew[4 * i + k]! - flower[4 * i + k]!), 0)).filter((by) => by > 90).length;
    // (the others it can be made of differ in some 850 of them; where it has turned to, in some 50)
    assert.ok(other < 200, `made anew it is the same flower (${other} of its 1600 points are not)`);
    await on.locator(".snack").getByRole("button", { name: "撤销", exact: true }).click();
    await on.locator(".currency-pick").getByRole("button", { name: "CAD", exact: true }).click();
    await on.getByRole("button", { name: "说明 · 汇率", exact: true }).click();
    await money.getByLabel("换算后合在一起算").check();
    await on.keyboard.press("Escape");
    await on.locator(".currency-pick").waitFor({ state: "detached" });
    assert.equal(await came() - before, 3560);
    await place(on, "流水");
    const yuan = on.locator(".line-head").filter({ hasText: "¥128.00" });
    await yuan.filter({ hasText: "约 $25.60" }).waitFor();
    await screen(on, "ledger-two-currencies-zh");
    // the import page is where someone looks for it who has no statement; and in English on the narrowest phone, by its name
    await on.getByRole("button", { name: "导入账单", exact: true }).click();
    await on.getByRole("button", { name: /^没有账单，付的现金？/ }).click();
    await sheet.waitFor();
    await sheet.getByRole("button", { name: "收起", exact: true }).click();
    await sheet.waitFor({ state: "detached" });
    // Bills of two payment apps from pictures of them (invented; tests/pictures): read on the device by the app's own
    // networks, checked against what the apps say, put right beside the picture, and in, each into an account of its own.
    const sent: string[] = [];
    on.on("request", (request) => sent.push(`${request.method()} ${new URL(request.url()).pathname.replace(/-\w+(?=\.\w+$)/, "")}`));
    const pictures = [["list-a.png", "Screenshot_20261127-180500.png", "image/png"], ["list-b.jpg", "Screenshot_20261127-180600.jpg", "image/jpeg"]].map(([from, name, mimeType]) => ({ name: name!, mimeType: mimeType!, buffer: readFileSync(`tests/pictures/${from}`) }));
    const bills = async (files: { name: string; mimeType: string; buffer: Buffer }[]): Promise<void> => {
      const [chooser] = await Promise.all([on.waitForEvent("filechooser"), on.getByRole("button", { name: /^只有截图或照片？/ }).click()]);
      assert.equal(chooser.isMultiple(), true);
      await chooser.setFiles(files);
    };
    // (the second picture is held back until the screen has been looked at: a quick machine had both read halfway through)
    await on.evaluate(`(() => {
      const open = window.createImageBitmap.bind(window), held = new Promise((go) => (window.letGo = go));
      let n = 0;
      window.createImageBitmap = async (...of) => { if (++n === 2) await held; return open(...of); };
    })()`);
    await bills(pictures);
    await on.getByRole("heading", { name: "正在认第 1 张，一共 2 张", exact: true }).waitFor();
    await on.getByText(/^认出 \d+ 笔了$/).first().waitFor({ timeout: 90_000 });
    await screen(on, "bill-pictures-reading-zh");
    await on.evaluate("window.letGo()");
    await on.getByRole("heading", { name: "正在认第 2 张，一共 2 张", exact: true }).waitFor({ timeout: 90_000 });
    await on.getByRole("heading", { name: "2 份账单", exact: true }).waitFor({ timeout: 90_000 });
    await on.getByText("有 1 笔没截全", { exact: true }).waitFor();
    await screen(on, "bill-pictures-two-zh");
    const lines = async (): Promise<string[]> => (await on.locator(".preview-line").all()).reduce<Promise<string[]>>(async (all, line) => [...(await all), (await line.locator(".list-main, .line-amount").allInnerTexts()).join(" ")], Promise.resolve([]));
    await on.getByRole("region", { name: "微信支付", exact: true }).getByRole("button").click();
    await on.getByText("存进：新账户「微信支付」", { exact: true }).waitFor();
    await on.getByText("和截图上写的支出对上了：11 月 ¥171.90。", { exact: true }).waitFor();
    await on.getByText("有 1 笔付了又全额退回，没算进来。", { exact: true }).waitFor();
    await on.getByText("支出 ¥171.90 约 $34.38", { exact: true }).waitFor();
    assert.deepEqual(await lines(), ["松果超市(滨河路店) -¥80.00", "青禾生鲜 -¥64.00", "小满 +¥50.00", "地铁出行-风铃线 -¥2.40", "云朵咖啡 -¥25.50"]);
    // a line beside its picture: put right, which the app's own sum then does not agree with; and put back
    const coffee = on.getByRole("button", { name: /^对着图看：云朵咖啡/ });
    await coffee.click();
    await on.getByRole("img", { name: "图上的这一笔", exact: true }).waitFor();
    await on.getByLabel("金额（¥）", { exact: true }).fill("28.50");
    await screen(on, "bill-line-picture-zh", true);
    await on.getByRole("button", { name: "改好了", exact: true }).click();
    await on.getByText("截图上写着 11 月支出 ¥171.90，这里多出 ¥3.00。看看有没有读错的。", { exact: true }).waitFor();
    await coffee.click();
    await on.getByLabel("金额（¥）", { exact: true }).fill("25.5");
    await on.getByRole("button", { name: "改好了", exact: true }).click();
    await on.getByText("和截图上写的支出对上了：11 月 ¥171.90。", { exact: true }).waitFor();
    const had = await on.evaluate("JSON.stringify(localStorage)");
    await on.getByRole("button", { name: "存进保险库（5 笔）", exact: true }).click();
    // the other app's, in the dark: today and yesterday are the picture's, the row under its edge is said and left, and so is one the person does not want
    await on.getByRole("region", { name: "支付宝", exact: true }).getByRole("button").click();
    await on.getByText("截图上写着 11 月支出 ¥300.00，还差 ¥42.00 没截到。以后再选进来就行，重复的只算一次。", { exact: true }).waitFor();
    await on.getByText("有 1 笔没截全，先不算：", { exact: true }).waitFor();
    await on.getByText("小满书店 ¥42.00", { exact: true }).waitFor();
    assert.deepEqual(await lines(), ["老街牛肉面馆 -¥24.00", "晓月手作 -¥36.20", "星河影城(中心广场店) -¥79.80", "手机充值 -¥100.00", "一碗半米粉 -¥18.00"]);
    assert.deepEqual((await on.locator(".preview-line .facts").allInnerTexts()).map((facts) => facts.replace(/\s+/g, " ")), ["11 月 22 日 外食", "11 月 24 日 购物", "11 月 25 日 娱乐", "11 月 26 日 水电网", "11 月 27 日 外食"]);
    await on.getByRole("button", { name: /^对着图看：晓月手作/ }).click();
    await on.getByRole("button", { name: "不要这一笔", exact: true }).click();
    await screen(on, "bill-pictures-preview-zh", true);
    await on.getByRole("button", { name: "存进保险库（4 笔）", exact: true }).click();
    await on.getByRole("heading", { name: "存好了", exact: true }).waitFor();
    await on.getByRole("button", { name: "好了", exact: true }).click();
    await homeTitle(on).waitFor();
    // (171.90 and 221.80 spent, at the rates of their days: nothing of it is income but what came in)
    assert.equal(await came() - before, 3560 + 3438 + 4436);
    for (const [app, spent] of [["微信支付", "¥171.90"], ["支付宝", "¥221.80"]] as const) await on.locator(".wallet-card").filter({ hasText: app }).filter({ hasText: spent }).waitFor({ state: "attached" });
    // the card one of them was paid with has it too, in dollars and by the app's name: it counts once, and that line says why
    await on.getByRole("button", { name: "导入账单", exact: true }).click();
    await on.setInputFiles("#statement-file", file("card.csv", "Date,Description,Debit,Credit\n2026-11-24,WILLOW CORNER VANCOUVER BC,12.00,\n2026-11-26,ALIPAY *INVENTED TELECOM SHANGHAI,20.61,\n2026-11-27,ALIPAY *INVENTED ONE MORE,7.77,\n"));
    await on.getByRole("button", { name: "存进保险库（3 笔）", exact: true }).click();
    await on.getByRole("heading", { name: "存好了", exact: true }).waitFor();
    await on.getByRole("button", { name: "好了", exact: true }).click();
    await homeTitle(on).waitFor();
    assert.equal(await came() - before, 3560 + 3438 + 4436 + 1200 + 777, "the ¥100.00 already in the app's bill is not spent twice; what its bill does not have is spent");
    await place(on, "流水");
    const through = on.locator(".line-head").filter({ hasText: "$20.61" });
    await through.filter({ hasText: "自己账户之间" }).waitFor();
    await through.click();
    await on.getByText("这是付进支付宝的钱。花在哪儿，支付宝的账单里已经有了，所以这里不再算一次。不是的话就在下面改。", { exact: true }).waitFor();
    await screen(on, "ledger-paid-into-app-zh", true);
    await through.click();
    await place(on, "首页");
    // the same picture again: every payment on it is here already, and one that is no bill is told so
    await on.getByRole("button", { name: "导入账单", exact: true }).click();
    await bills([pictures[0]!]);
    await on.getByRole("heading", { name: "正在认这张图", exact: true }).waitFor();
    await on.getByText("5 笔都已经有了。", { exact: true }).waitFor({ timeout: 90_000 });
    await on.getByRole("button", { name: "不存了", exact: true }).click();
    await homeTitle(on).waitFor();
    await on.getByRole("button", { name: "导入账单", exact: true }).click();
    // (pasted this time, as a screenshot is on a computer)
    await on.evaluate(async (bytes) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(bytes)], "image.png", { type: "image/png" }));
      window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    }, [...await on.screenshot()]);
    await on.getByText("没在图上认出账单。日期、名称、金额这几栏都要在图里，放平、拍正、拍清楚再试。支付宝、微信的，截「账单」那一页。", { exact: true }).waitFor({ timeout: 90_000 });
    // (and a shop's receipt is told that it is one, and where it goes)
    const receipt = { name: "IMG_2216.jpg", mimeType: "image/jpeg", buffer: readFileSync("tests/pictures/slip.jpg") };
    await bills([receipt]);
    await on.getByText("这像是一张小票，不是账单。付现金的，在首页「记一笔」里拍它就记好了；刷卡付的，账单里会有。", { exact: true }).waitFor({ timeout: 90_000 });
    // There it fills in what would have been typed: what it came to (not the cash that was handed over), whose it is, the
    // day, and that it was cash; beside the part of the picture that says so.
    await place(on, "首页");
    await on.getByRole("button", { name: "记一笔", exact: true }).click();
    await sheet.locator("#entry-receipt").setInputFiles(receipt);
    await sheet.getByRole("heading", { name: "正在认这张图", exact: true }).waitFor();
    await sheet.getByText("照着小票填好了，看看对不对。", { exact: true }).waitFor({ timeout: 90_000 });
    assert.deepEqual(await Promise.all(["amount", "description", "day", "currency"].map((id) => sheet.locator(`#entry-${id}`).inputValue())), ["44.97", "Emberleaf Market", "2026-11-26", "CAD"]);
    await sheet.getByRole("img", { name: "图上的这一笔", exact: true }).waitFor();
    await sheet.getByText("按名字先放在「买菜」，不对就点别的。", { exact: true }).waitFor();
    await screen(on, "receipt-zh");
    await sheet.getByRole("button", { name: "存这一笔", exact: true }).click();
    await on.getByText("记好了：Emberleaf Market $44.97", { exact: true }).waitFor();
    // (the same one again is here already)
    await on.locator(".snack").getByRole("button", { name: "再记一笔", exact: true }).click();
    await sheet.locator("#entry-receipt").setInputFiles(receipt);
    await sheet.getByText("账里已经有这一笔了：11 月 26 日，Emberleaf Market，$44.97。不用再记。", { exact: true }).waitFor({ timeout: 90_000 });
    await sheet.getByRole("button", { name: "收起", exact: true }).click();
    await sheet.waitFor({ state: "detached" });
    await on.getByRole("button", { name: "导入账单", exact: true }).click();
    // A bank's statement off a photograph of the paper (invented; tests/pictures/page.jpg): it leans, the light is uneven
    // and a stain covers one amount. Read on the device, and checked against its balances, which also say what that
    // amount is; the person sees the line beside the picture, and can put it right there.
    await bills([{ name: "IMG_2217.jpg", mimeType: "image/jpeg", buffer: readFileSync("tests/pictures/page.jpg") }]);
    await on.getByText("存进：新账户「信用卡 ·7719」", { exact: true }).waitFor({ timeout: 90_000 });
    const agrees = on.getByText("余额对上了：期初加上这些交易，正好是期末。", { exact: true });
    await agrees.waitFor();
    await on.getByText("有 1 笔看得不太清，对着图看一眼。", { exact: true }).waitFor();
    assert.deepEqual((await lines()).map((line) => line.replace(/^.* /, "")), ["-$64.18", "-$5.75", "-$88.90", "-$32.15", "+$412.30", "-$61.20", "-$42.60", "-$71.34", "-$12.99", "-$114.83", "-$6.40", "-$29.75"]);
    await on.locator(".preview-line").filter({ hasText: "-$61.20" }).getByText("金额看不清，这个数是按余额算出来的。", { exact: true }).waitFor();
    await screen(on, "bill-photo-zh", true);
    const stained = on.getByRole("button", { name: /^对着图看：Mossbank Fuel/ }), size = on.getByLabel("金额（加拿大元）", { exact: true });
    await stained.click();
    assert.equal(await size.inputValue(), "61.20");
    await size.fill("62.20");
    await on.getByRole("button", { name: "改好了", exact: true }).click();
    await on.getByText("余额对不上，差 $1.00：可能漏了一笔，或者有一笔读错了。对着图看一眼。", { exact: true }).waitFor();
    await stained.click();
    await size.fill("61.2");
    await on.getByRole("button", { name: "改好了", exact: true }).click();
    await agrees.waitFor();
    await on.getByRole("button", { name: "不存了", exact: true }).click();
    await homeTitle(on).waitFor();
    // and a bank's own app's list (tests/pictures/app.png), chosen with the photograph: two statements. What is not posted
    // yet is left out, a balance under each line is what they are checked by, and the bank's kind files what a name does not say
    await on.getByRole("button", { name: "导入账单", exact: true }).click();
    await bills([{ name: "IMG_2217.jpg", mimeType: "image/jpeg", buffer: readFileSync("tests/pictures/page.jpg") }, { name: "Screenshot_20261127-190000.png", mimeType: "image/png", buffer: readFileSync("tests/pictures/app.png") }]);
    await on.getByRole("heading", { name: "2 份账单", exact: true }).waitFor({ timeout: 90_000 });
    await screen(on, "bill-photo-and-app-zh");
    await on.getByRole("region", { name: /4431/ }).locator(".many-row").click();
    await agrees.waitFor();
    await on.getByText("还没入账的交易先不算，等入账了再导入就有。", { exact: true }).waitFor();
    assert.deepEqual((await lines()).map((line) => line.replace(/^.* /, "")), ["-$88.90", "+$1,900.00", "-$5.75", "-$45.10"]);
    await screen(on, "bill-app-list-zh", true);
    await on.getByRole("button", { name: "回到清单", exact: true }).click();
    await on.getByRole("heading", { name: "2 份账单", exact: true }).waitFor();
    await place(on, "首页");
    // The same sheet as a scanned PDF: a picture lying on its side, and a line the scanner put under it. It is no text of a
    // statement's, so its page is drawn, turned and read as the photograph was
    await on.getByRole("button", { name: "导入账单", exact: true }).click();
    const scannedSheet = { says: "/Width 1170 /Height 1071 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode", bytes: new Uint8Array(readFileSync("tests/pictures/page.jpg")) };
    await on.setInputFiles("#statement-file", { name: "Scan 2026-11-22.pdf", mimeType: "application/pdf", buffer: Buffer.from(makePdf([{ runs: [{ text: "Scanned with an invented app", x: 230, y: 776 }], picture: scannedSheet, draws: "q 612 0 0 560 0 200 cm /X1 Do Q", rotate: 90 }])) });
    await on.getByRole("heading", { name: "正在认这张图", exact: true }).waitFor();
    await on.getByText("存进：新账户「信用卡 ·7719」", { exact: true }).waitFor({ timeout: 90_000 });
    await agrees.waitFor();
    assert.deepEqual((await lines()).map((line) => line.replace(/^.* /, "")), ["-$64.18", "-$5.75", "-$88.90", "-$32.15", "+$412.30", "-$61.20", "-$42.60", "-$71.34", "-$12.99", "-$114.83", "-$6.40", "-$29.75"]);
    await screen(on, "bill-scan-zh", true);
    await on.getByRole("button", { name: "不存了", exact: true }).click();
    await homeTitle(on).waitFor();
    await on.getByRole("button", { name: "导入账单", exact: true }).click();
    // The same app's own file of the month as it emails it, a workbook in a zip with a password: opened here, checked
    // against its own totals, and only what the pictures did not have is new. What was paid back is neither.
    const paid = (at: string, who: string, what: string, yuan: number, more: Partial<Row> = {}): Row => ({ at: `2026-11-${at}:09`, kind: "商户消费", who, what, way: "支出", yuan, ...more });
    const emailed = { name: "微信支付账单(20261101-20261128).zip", mimeType: "application/zip", buffer: Buffer.from(zipOf([{ name: "微信支付账单流水文件.xlsx", lock: { password: "482913", bits: 256 }, from: wechatFile([
      paid("27 16:48", "云朵咖啡", "拿铁", 25.5), paid("27 08:12", "地铁出行-风铃线", "乘车", 2.4), paid("26 20:01", "小满", "/", 50, { kind: "转账", way: "收入", state: "已存入零钱" }), paid("25 18:20", "青禾生鲜", "买菜", 64),
      paid("25 10:00", "暖冬服饰旗舰店", "毛衣", 99, { kind: "暖冬服饰旗舰店-退款", way: "收入", state: "已全额退款" }), paid("24 21:15", "暖冬服饰旗舰店", "毛衣", 99, { state: "已全额退款" }), paid("23 19:02", "松果超市(滨河路店)", "日用", 80), paid("10 12:05", "一碗半米粉", "午饭", 18),
    ], { from: "2026-11-01", to: "2026-11-28" }) }])) };
    await on.setInputFiles("#statement-file", emailed);
    await on.getByRole("heading", { name: "这个压缩包要密码", exact: true }).waitFor();
    await on.locator("#unzip-password:focus").waitFor();
    await on.getByRole("button", { name: "打开", exact: true }).click();
    await on.getByText("先输入密码。", { exact: true }).waitFor();
    await on.locator("#unzip-password").fill("000000");
    await on.keyboard.press("Enter");
    await on.getByText("密码不对。对着那条消息再输一次。", { exact: true }).waitFor();
    await screen(on, "import-zip-password-zh", true);
    // (as copied from the message, a space and all)
    await on.locator("#unzip-password").fill(" 482913 ");
    await on.keyboard.press("Enter");
    await on.getByText("存进：微信支付", { exact: true }).waitFor();
    await on.getByText("和文件里写的收支合计对上了。", { exact: true }).waitFor();
    assert.deepEqual(await lines(), ["一碗半米粉 -¥18.00", "松果超市(滨河路店) -¥80.00", "青禾生鲜 -¥64.00", "小满 +¥50.00", "地铁出行-风铃线 -¥2.40", "云朵咖啡 -¥25.50"]);
    await screen(on, "wallet-file-preview-zh", true);
    await on.getByRole("button", { name: "存进保险库（1 笔）", exact: true }).click();
    await on.getByRole("heading", { name: "存好了", exact: true }).waitFor();
    await on.getByRole("button", { name: "好了", exact: true }).click();
    await homeTitle(on).waitFor();
    assert.equal(await came() - before, 3560 + 3438 + 4436 + 1200 + 777 + 360 + 4497, "and the receipt's");
    // (nothing but the app's own files was asked for, by nothing that could carry a picture; and nothing of one was kept in the browser)
    assert.deepEqual([...new Set(sent)].filter((one) => !/^GET \/assets\/(?:ocr\.js|ort\.wasm|(?:find|read)\.onnx|[\w-]+\.(?:js|css|woff2|svg))$/.test(one)), []);
    assert.ok(["ocr.js", "ort.wasm", "find.onnx", "read.onnx"].every((name) => sent.includes(`GET /assets/${name}`)), [...new Set(sent)].join());
    assert.equal(await on.evaluate("JSON.stringify(localStorage)"), had);
    await place(on, "首页");
    await railLanguage(on, "English");
    await on.setViewportSize({ width: 320, height: 640 });
    // (and one left closed: back to choosing)
    await on.getByRole("button", { name: "Import", exact: true }).click();
    await on.setInputFiles("#statement-file", emailed);
    await on.getByRole("heading", { name: "This zip file asks for a password", exact: true }).waitFor();
    await screen(on, "import-zip-password-320-en", true);
    await on.getByRole("button", { name: "Leave this one out", exact: true }).click();
    await on.getByText("Choose statement files", { exact: true }).waitFor();
    await place(on, "Home");
    await on.getByRole("button", { name: "Add a line", exact: true }).click();
    await sheet.waitFor();
    await screen(on, "enter-line-320-en", true);
    await sheet.getByRole("button", { name: "Just say it", exact: true }).click();
    await sheet.getByRole("button", { name: "Groceries 64.30 and parking 5, all cash", exact: true }).click();
    await sheet.getByRole("button", { name: "Save these 2", exact: true }).waitFor();
    await screen(on, "say-320-en", true);
    await on.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });
    assert.ok(await on.evaluate("JSON.parse(localStorage.getItem('moneylens.rates')).years.length") === 1, "the rates are kept on this device");
    assert.ok(asked.every((year) => /^20\d\d$/.test(year)), asked.join());
    assert.deepEqual(purseErrors, []);
    console.log("bills of two payment apps are read from pictures of them on the device, checked against their own sums, put right beside the picture and saved once; nothing of a picture is sent");
    console.log("the file such an app emails is opened with its password on the device, agrees with its own totals, and brings in only what is new");
    console.log("cash is written down by hand in any currency, told in one by its day's rate, taken back whole, and kept apart when asked");
  } finally {
    await purse.close();
  }

  // The place one is at, pressed again in the bar, is its top, and after a statement is saved the next one to choose. What is
  // still to import is said there and then, and once all are in, the day to come back on, for the person's own calendar.
  const monthly = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "zh-CN", timezoneId: "America/Vancouver", ignoreHTTPSErrors: true });
  try {
    const on = await monthly.newPage(), errors: string[] = [];
    on.on("pageerror", (e) => errors.push(String(e)));
    await on.clock.setFixedTime(new Date("2027-01-10T12:00:00-08:00"));
    await on.goto(`${ORIGIN}/demo`);
    await homeTitle(on).waitFor();
    for (const name of ["首页", "流水", "预算", "更多", "导入账单"]) {
      if (name !== "首页") await on.locator(".nav").getByRole("button", { name, exact: true }).click(), await title(on, name).waitFor();
      await until(on, "(scrollTo({ top: 400, behavior: 'instant' }), scrollY > 0)", `${name}, further down`);
      await on.locator(".nav").getByRole("button", { name, exact: true }).click();
      await until(on, "scrollY === 0", `${name} at its top`);
    }
    const foot = on.locator(".statement-sitting"), left = on.locator(".statements");
    assert.match(said(await foot.innerText()), /^下次 2 月 5 日来导入，以后每个月都是这天。\s+到时候提醒我$/);
    await on.setInputFiles("#statement-file", bill("7788", ["October 25, 2026", "November 24, 2026", "December 15, 2026"], "$40.00", "$10.00", [["Nov 2", "WILLOW NOOK", "40.00"]]));
    await on.getByRole("button", { name: /^存进保险库/ }).click();
    await left.getByRole("heading", { name: "还没导入的", exact: true }).waitFor();
    assert.deepEqual((await left.locator(".statement-list > li").allInnerTexts()).map((x) => said(x).replace(/\s+/g, " ").trim()), ["信用卡 ·7788 该导入 11 月 12 月 缺 1 月 待出 12 月 24 日的账单可以导入了"]);
    await screen(on, "saved-still-to-import");
    await left.getByRole("button", { name: "接着导入", exact: true }).click();
    await on.setInputFiles("#statement-file", bill("7788", ["November 25, 2026", "December 24, 2026", "January 14, 2027"], "$75.00", "$10.00", [["Dec 2", "WILLOW NOOK", "35.00"]]));
    await on.getByRole("button", { name: /^存进保险库/ }).click();
    await left.getByRole("heading", { name: "账单都是最新的了", exact: true }).waitFor();
    // (the card's comes on the 27th, the demo's own on the 3rd: after that, none for weeks)
    assert.match(said(await foot.innerText()), /^下次 2 月 5 日来导入，以后每个月都是这天。\s+到时候提醒我$/);
    await screen(on, "saved-all-in");
    const handed = on.waitForEvent("download");
    await foot.getByRole("button", { name: "到时候提醒我", exact: true }).click();
    const file = await handed, day = readFileSync((await file.path())!, "utf8").replace(/\r\n /g, "").split("\r\n");
    assert.equal(file.suggestedFilename(), "statements-2027-02-05.ics");
    assert.deepEqual(day.filter((x) => /^(?:DTSTART|RRULE|SUMMARY|DESCRIPTION:新|TRIGGER|URL)/.test(x)), ["DTSTART;VALUE=DATE:20270205", "RRULE:FREQ=MONTHLY", "SUMMARY:该导入账单了", "DESCRIPTION:新账单都能下载了，放进心里有数：演示支票、演示信用卡、演示储蓄、信用卡 ·7788", "URL:https://money.changle.ca/", "TRIGGER:PT19H"]);
    await until(on, "document.querySelector('.statement-sitting .hint').textContent.includes('你的日历会提醒你')", "the calendar is said to have it");
    // the bar's own 导入账单, from here: the next one, and the day is known there too
    await on.locator(".nav-import").click();
    await on.locator("#statement-file").waitFor({ state: "attached" });
    assert.match(said(await foot.innerText()), /^下次 2 月 5 日，你的日历会提醒你。\s+再加一次$/);
    await screen(on, "statements-reminded");
    assert.deepEqual(errors, []);
    console.log("a place pressed again is at its top; what is still to import is said once one is saved, and the next is a press away; the calendar says when to come back");
  } finally {
    await monthly.close();
  }

  // On a computer: the transactions on a bank's own page are selected, copied and pasted on whichever page of the app is open;
  // and a file let go of over any of them is brought in, and never opened by the browser in the app's place (ui/brought.ts).
  const copied = await browser.newContext({ viewport: { width: 1180, height: 860 }, locale: "zh-CN", timezoneId: "America/Vancouver", ignoreHTTPSErrors: true, permissions: ["clipboard-read", "clipboard-write"] });
  try {
    const bank = await copied.newPage(), on = await copied.newPage(), errors: string[] = [];
    on.on("pageerror", (e) => errors.push(String(e)));
    await on.clock.setFixedTime(new Date("2026-12-31T12:00:00-08:00"));
    const rows = [["Dec 30, 2026", "WILLOW NOOK", "Restaurants", "$12.40", "$1,187.60"], ["Dec 29, 2026", "PAYROLL CLOUDPEBBLE", "Income", "$2,450.00", "$1,200.00"], ["Dec 28, 2026", "MOONBURROW RENT", "Housing", "$1,750.00", "-$1,250.00"]];
    await bank.setContent(`<style>.row{display:grid;grid-template-columns:repeat(4,1fr)}small{display:block}</style><a href="#">Accounts</a><h1>Everyday chequing (4567)</h1><p>Current balance</p><p>$1,187.60</p><button>Filter</button>
      ${rows.map(([day, name, kind, amount, left]) => `<div class="row"><div>${day}</div><div>${name}<small>${kind}</small></div><div>${amount}</div><div>${left}</div></div>`).join("")}<button>Show more</button>`);
    await bank.keyboard.press("Control+A");
    await bank.keyboard.press("Control+C");
    await on.goto(`${ORIGIN}/demo`);
    await homeTitle(on).waitFor();
    await on.bringToFront();
    // (it listens a second after the page stands)
    for (let n = 0; n < 40 && !(await on.locator(".import-destination").count()); n++) { await on.keyboard.press("Control+V"); await on.waitForTimeout(250); }
    await on.getByText("存进：新账户「支票账户 ·4567」", { exact: true }).waitFor();
    await on.getByText("余额对上了：期初加上这些交易，正好是期末。", { exact: true }).waitFor();
    assert.deepEqual((await on.locator(".import-line .amount, .preview-lines .amount, .line-amount").allInnerTexts()).slice(0, 3).map(said), ["-$1,750.00", "+$2,450.00", "-$12.40"]);
    await screen(on, "pasted-off-a-page");
    // a file let go of while that one is looked at is neither taken nor opened
    const held = (what: string): Promise<boolean> => on.evaluate((what) => {
      const data = new DataTransfer();
      data.items.add(new File(["Date,Description,Amount\n2026-12-30,NORTH SHORE GROCER,-46.40\n2026-12-29,ACME WIDGETS,-20.00\n"], "bank.csv", { type: "text/csv" }));
      return !document.body.dispatchEvent(new DragEvent(what, { dataTransfer: data, bubbles: true, cancelable: true }));
    }, what);
    assert.equal(await held("drop"), true, "the browser opens it");
    await on.getByText("存进：新账户「支票账户 ·4567」", { exact: true }).waitFor();
    await on.getByRole("button", { name: /^存进保险库/ }).click();
    await title(on, "存好了").waitFor();
    // over the transactions, the page says what letting go does, and it is done
    await on.locator(".nav").getByRole("button", { name: "流水", exact: true }).click();
    await title(on, "流水").waitFor();
    assert.equal(await held("dragover"), true);
    assert.equal(await on.evaluate(() => document.documentElement.dataset.drop), "松手就导入");
    assert.equal(await held("drop"), true);
    await title(on, "导入账单").waitFor();
    await on.getByText("新的 2 笔，没有重复。", { exact: true }).waitFor();
    assert.equal(await on.evaluate(() => document.documentElement.dataset.drop), undefined);
    await on.getByRole("button", { name: "不存了", exact: true }).click();
    // what is written into a field stays there; and what is no list of transactions is said to be none
    await on.locator(".nav").getByRole("button", { name: "流水", exact: true }).click();
    await on.locator("#ledger-search").focus();
    await on.evaluate((text) => navigator.clipboard.writeText(text), "Dec 30, 2026\nWILLOW NOOK\n$12.40\nDec 29, 2026\nACME\n$20.00");
    await on.keyboard.press("Control+V");
    await on.waitForTimeout(300);
    await title(on, "流水").waitFor();
    assert.match(await on.locator("#ledger-search").inputValue(), /WILLOW NOOK/);
    await on.evaluate(() => navigator.clipboard.writeText("hello"));
    await on.locator(".nav").getByRole("button", { name: "导入账单", exact: true }).click();
    await on.getByRole("button", { name: "网银上没有下载？", exact: true }).click();
    await on.getByText(/^粘贴的里面没有看到交易。/).waitFor();
    await screen(on, "import-nothing-pasted");
    assert.deepEqual(errors, []);
    console.log("what is copied off a bank's page is pasted on any page and read, its balances agreeing; a file is taken wherever it is let go of, and never opened in the app's place");
  } finally {
    await copied.close();
  }

  // A tap that a phone's browser keeps to itself (the pointer comes, and no click: ui/press.ts) is given to what it was on, once;
  // and letters made larger keep the home's hello on its own lines, and a transaction's whole name.
  const hand = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "zh-CN" });
  try {
    const on = await hand.newPage(), errors: string[] = [];
    on.on("pageerror", (e) => errors.push(String(e)));
    await on.goto(ORIGIN + "/demo");
    await homeTitle(on).waitFor();
    const clicks = await on.evaluate(async () => {
      const b = document.createElement("button"), how = { bubbles: true, isPrimary: true, pointerType: "touch", pointerId: 7 };
      let n = 0;
      b.type = "button";
      b.addEventListener("click", () => { n++; });
      document.body.append(b);
      const out: number[] = [];
      for (const then of [
        ["pointerup", "mousemove", "mousemove"],
        ["pointerup", "mousemove", "mousedown", "mouseup", "click"],
        ["pointerup", "mousemove"],
        ["pointercancel", "mousemove", "mousemove"],
        ["pointerup", "mouse", "mousemove", "mouse", "mousemove"],
      ]) {
        b.dispatchEvent(new PointerEvent("pointerdown", how));
        for (const what of then) {
          if (what === "click") b.click();
          else if (what === "mouse") b.dispatchEvent(new PointerEvent("pointermove", { ...how, pointerType: "mouse", pointerId: 1 }));
          else b.dispatchEvent(what.startsWith("pointer") ? new PointerEvent(what, how) : new MouseEvent(what, { bubbles: true }));
        }
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        out.push(n);
        n = 0;
      }
      b.remove();
      return out;
    });
    assert.deepEqual(clicks, [1, 1, 0, 0, 0], "a tap kept by the browser is given once, one that clicked is left alone, one it is still thinking about is waited for; a scroll is no tap, nor is a mouse that passes by");
    // A tab pressed while the screen before it is still on its way in (slowed down, to have the time) finds only the page under
    // it: the move ends, and the press counts, by a finger and by the mouse.
    await on.evaluate(() => document.documentElement.style.setProperty("--dur-push", "5s"));
    for (const press of ["finger", "mouse"]) {
      await on.locator(".nav-more").click();
      await until(on, 'document.querySelector(".page").dataset.at === "more"', "the other screen is there");
      await on.waitForTimeout(300);
      const tab = (await on.locator(".nav-home").boundingBox())!, x = tab.x + tab.width / 2, y = tab.y + tab.height / 2;
      assert.equal(await on.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.tagName, [x, y]), "HTML", "nothing lies over the page while it moves any more: this is checked for nothing");
      if (press === "finger") await on.touchscreen.tap(x, y);
      else await on.mouse.click(x, y);
      await until(on, 'document.querySelector(".page").dataset.at === "home"', `a press by the ${press} while the page moves was lost`);
      await until(on, 'document.elementFromPoint(20, 300)?.tagName !== "HTML"', "the home stands");
    }
    await on.evaluate(() => document.documentElement.style.removeProperty("--dur-push"));
    // (as an iPhone's Text Size sets them: ui/letters.ts)
    await on.evaluate(() => { document.documentElement.style.fontSize = "165%"; document.documentElement.toggleAttribute("data-large", true); });
    const rows = (css: string): Promise<number> => on.locator(css).first().evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map((box) => Math.round(box.top / 8))).size; });
    assert.equal(await rows(".home-hello .hint"), 1, "the day is broken over several lines");
    assert.equal(await rows(".home-hello h1"), 1, "the hello is broken over several lines");
    assert.ok(await on.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the home is wider than the phone");
    await screen(on, "large-home");
    await on.locator(".nav-ledger").click();
    await on.locator(".line-track .line-head").first().waitFor();
    assert.ok(await on.locator(".line-head .list-main > span").evaluateAll((names) => names.every((el) => el.scrollHeight <= el.clientHeight + 2 && el.scrollWidth <= el.clientWidth + 2)), "a name is cut, with large letters");
    await screen(on, "large-ledger");
    assert.deepEqual(errors, []);
    console.log("a tap the browser keeps to itself is given to what it was on, once; with letters two thirds larger nothing on the home or a transaction is cut");
  } finally {
    await hand.close();
  }

  // A phone some years old (iOS 15.4 to 16.1): styles that mix no colours, patterns that cannot look behind them, none of
  // the methods that came later. It opens all the same, in its own colours, and reads a file and a PDF. One older still, which
  // cannot start the app at all, is not left with an empty page.
  const older = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1" });
  try {
    const lacking = `{
      const Now = RegExp, Then = function (pattern, flags) {
        if (/\\(\\?<[=!]/.test(pattern instanceof Now ? pattern.source : pattern)) throw new SyntaxError("Invalid regular expression: invalid group specifier name");
        return new Now(pattern, flags);
      };
      Then.prototype = Now.prototype;
      Object.setPrototypeOf(Then, Now);
      globalThis.RegExp = Then;
      const each = Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()));
      for (const [on, names] of [[Array.prototype, ["toSorted", "toReversed", "toSpliced", "with"]], [Array, ["fromAsync"]], [Object, ["groupBy"]], [Map, ["groupBy"]], [Set.prototype, ["union", "intersection", "difference", "isSubsetOf"]], [Promise, ["withResolvers", "try"]], [AbortSignal, ["any", "timeout"]], [URL, ["parse", "canParse"]], [Math, ["sumPrecise"]], [Map.prototype, ["getOrInsert", "getOrInsertComputed"]], [Uint8Array, ["fromBase64", "fromHex"]], [Uint8Array.prototype, ["toBase64", "toHex"]], [ArrayBuffer.prototype, ["transfer"]], [each, ["map", "filter", "take", "drop", "flatMap", "toArray", "forEach", "some", "every", "find"]], [globalThis.Document?.prototype ?? {}, ["startViewTransition"]], [globalThis, ["Iterator", "OffscreenCanvas", "requestIdleCallback", "CompressionStream", "DecompressionStream"]]]) for (const name of names) delete on[name];
    }`;
    await older.addInitScript(lacking);
    // (a worker starts anew, without what was taken from the page: it lacks the same)
    const script = (path: string): string => {
      const text = readFileSync(`dist/app/assets/${path}`, "utf8");
      assert.ok(!/\bstatic ?\{/.test(text), `${path} has a static block, which stops the whole script before iOS 16.4`);
      return text;
    };
    await older.route("**/assets/{pdf-worker,reader}-*.js", (route) => route.fulfill({ contentType: "text/javascript", body: `${lacking};${script(route.request().url().split("/").at(-1)!)}` }));
    await older.route("**/*.css", (route) => route.fulfill({ contentType: "text/css", body: readFileSync(`dist/app${new URL(route.request().url()).pathname}`, "utf8").replaceAll("color-mix(", "no-such-mix(") }));
    const aged = await older.newPage(), agedErrors: string[] = [];
    aged.on("pageerror", (error) => agedErrors.push(String(error)));
    await aged.goto(`${ORIGIN}/demo`);
    await homeTitle(aged).waitFor();
    const cards = await aged.evaluate(`[...document.querySelectorAll(".wallet-card-face")].map((card) => getComputedStyle(card).backgroundImage)`) as string[];
    assert.ok(cards.length > 1 && cards.every((card) => /^linear-gradient\(135deg, rgb\(/.test(card)) && new Set(cards).size > 1, `each account's card has its colour: ${cards}`);
    const spent = await aged.evaluate(`[...document.querySelectorAll(".spend-fill")].map((part) => getComputedStyle(part).fill)`) as string[];
    assert.ok(new Set(spent).size > 3, `where the month went is in its categories' colours: ${spent}`);
    await screen(aged, "older-phone-home-zh");
    await aged.getByRole("button", { name: "导入账单", exact: true }).click();
    await aged.setInputFiles("#statement-file", file("aged.csv", "Date,Description,Amount\n2026-12-01,WILLOW CORNER 4500123456789012 VANCOUVER BC,-12.34\n2026-12-03,WILLOW NOOK,-6.25\n"));
    await aged.getByText("WILLOW CORNER ****9012 VANCOUVER BC", { exact: true }).waitFor();
    // and a PDF (before iOS 17.4 the reader of those lacks a method, and called every one of them damaged)
    await aged.getByRole("button", { name: "不存了", exact: true }).click();
    await homeTitle(aged).waitFor();
    await aged.getByRole("button", { name: "导入账单", exact: true }).click();
    await aged.setInputFiles("#statement-file", { name: "card.pdf", mimeType: "application/pdf", buffer: Buffer.from(makePdf([{ runs: CARD_SUMMARY }, { runs: CARD_TABLE }])) });
    await aged.getByText("余额对上了：期初加上这些交易，正好是期末。", { exact: true }).waitFor();
    for (const name of readdirSync("dist/app/assets")) if (/^pdf-/.test(name)) script(name);
    assert.deepEqual(agedErrors, []);
    const oldest = await older.newPage();
    await oldest.route("**/*.js", (route) => route.abort());
    await oldest.goto(`${ORIGIN}/demo`);
    const told = oldest.locator(".unopened");
    assert.equal(await told.isVisible(), false, "nothing is said while the app may still be on its way");
    await oldest.evaluate(`document.querySelector(".unopened").getAnimations().forEach((wait) => wait.finish())`);
    assert.match(await told.innerText(), /一直停在这里，多半是浏览器太旧了[\s\S]*the browser is probably too old/);
    await screen(oldest, "older-phone-told");
    console.log("a phone some years old opens the app in its colours and reads a file and a PDF; one that cannot is told so");
  } finally {
    await older.close();
  }

  console.log(`the app in the browser: ok (${shots || "no"} pictures)`);
} catch (error) {
  // Keep the failed assertion visible even if the local runtime's cleanup also fails.
  console.error(error);
  throw error;
} finally {
  await browser.close();
  await server.stop();
  rmSync(server.kept, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
}
