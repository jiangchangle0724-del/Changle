/**
 * The app in a real browser, against the server on Cloudflare's own runtime on this machine: the
 * whole way in. A browser that is signed in at the main site (the stand-in, tests/accounts) signs
 * in here, makes a vault with a passphrase, is shown the recovery code, locks, is turned away with
 * a wrong passphrase, opens with the right one, opens with the recovery code after the page was
 * loaded afresh, is locked after fifteen quiet minutes and when the page is left, and signs out.
 * It looks at the devices that are signed in and at what has happened, sees a second device and
 * its wrong try at the passphrase, and signs that device out. It asks for the vault to be erased
 * in seven days and calls that off, erases it at once, and makes a new one.
 * On the way it is checked that the page asks nothing of anyone but this origin (T-8), that
 * nothing it was told is left in the browser's storage (T-24), that it says what it says in both
 * languages, and that every screen passes the accessibility checks the main site runs (UX-5).
 * Run by `npm run test:app`, with the Chrome already on the machine. Every value is invented.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { chromium, type Page, type Route } from "playwright-core";
import { partsOf } from "../src/app/devices";
import { labelOf } from "../src/server/request";
import { makePdf } from "../tests/pdfmake";
import { CARD_SUMMARY, CARD_TABLE } from "../tests/pdfsamples";
import { bankV1, cardV2 } from "../tests/samples";
import { MAIN, ORIGIN, peek, start } from "../tests/platform/run";

const PORT = 8802;
const ACCOUNT = "utestaaaa1";
const PASSPHRASE = "seven tidal marmots in a canoe";
// Statements to import, all invented (SEC-12). One that leaves the order of the day and the month, and the way the money
// went, to the person; one whose table two readings fit; a later one from the same bank; a card's PDF; and a bank's
// file of everything, a chequing account and a card in one.
const OPEN_CSV = "Date,Description,Amount\n10/01/2026,CAFE MAPLE,4.50\n10/02/2026,NORTH SHORE GROCER,82.17\n10/05/2026,PAYROLL MAPLE CO,2500.00\n";
const UNCLEAR_CSV = "2026-10-11,BOOKSHOP,-21.00,3400.00,3500.00\n2026-10-12,BAKERY,-6.25,3393.75,3493.75\n2026-10-13,REFUND,15.00,3408.75,3508.75\n";
const LATER_CSV = "Date,Description,Amount\n11/02/2026,CAFE MAPLE,4.50\n11/03/2026,TRANSIT PASS,98.00\n";
// one statement imported on two devices before either sent it; two of its lines are two real purchases alike
const TWICE_CSV = "Date,Description,Amount\n11/10/2026,BAKERY ON MAIN,6.75\n11/10/2026,BAKERY ON MAIN,6.75\n11/12/2026,HARDWARE STORE,23.10\n";
const CARD_OFX = cardV2();
const TWO_ACCOUNTS = bankV1().replace("</OFX>", `${CARD_OFX.slice(CARD_OFX.indexOf("<CREDITCARDMSGSRSV1>"), CARD_OFX.indexOf("</OFX>"))}</OFX>`);
const file = (name: string, text: string) => ({ name, mimeType: name.endsWith(".pdf") ? "application/pdf" : "text/csv", buffer: Buffer.from(text, "latin1") });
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
const WRONG = "eight tidal marmots in a canoe";
/** The passphrase after it is changed (VAULT-7), invented as the first. */
const NEXT_PASSPHRASE = "copper kettles hum beneath winter bridges";
/** Where pictures of each screen go, for whoever wants to look (never into the repository): `SHOTS=/tmp/shots npm run test:app`. */
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

execFileSync("node", ["scripts/build-app.mjs"], { stdio: "ignore" });
// (agreeing first is asked for, as where the app is deployed: wrangler.jsonc)
const server = await start(PORT, { GATE: "list", ALLOWED_ACCOUNTS: ACCOUNT, CONSENT: "required" }, undefined, true);
const browser = await chromium.launch({
  channel: "chrome",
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

/** A right unlocking now keeps a device token per vault; it grants only a separate wrong-proof count. */
function otherLocalKeys(local: Record<string, string>): string[] {
  return Object.keys(local).filter((key) => {
    if (!key.startsWith("moneylens.known.")) return true;
    assert.match(key, /^moneylens\.known\.[A-Za-z0-9_-]{21}[AQgw]$/);
    assert.match(local[key]!, /^[A-Za-z0-9_-]{43}$/);
    return false;
  });
}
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
  const context = await browser.newContext({ locale: "zh-CN", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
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
  const standing = (page: Page): Promise<{ status: number; vault?: string | null; unlocked?: boolean; erasing?: unknown }> =>
    page.evaluate(`fetch("/api/vault", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then(async (r) => ({ status: r.status, ...(await r.json()) }))`) as Promise<{ status: number; vault?: string | null; unlocked?: boolean }>;
  /**
   * Waits until the page says so, asking from here again and again. (The browser's own waiting asks from inside the
   * page by making a script out of text, which this page's policy forbids; and it takes a promise for a yes.)
   */
  const until = async (page: Page, expression: string, what: string): Promise<void> => {
    for (let tries = 0; tries < 200; tries++) {
      if (await page.evaluate(expression)) return;
      await new Promise((done) => setTimeout(done, 50));
    }
    assert.fail(`never: ${what}`);
  };
  /** What a page asks the server to find out that this session no longer holds the vault open. */
  const LOCKED = `fetch("/api/vault", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then((r) => r.json()).then((said) => said.unlocked === false)`;
  let shots = 0;
  /** A screen as it stands: the checks the main site runs on its own screens (WCAG 2.1 A and AA), and a picture if pictures were asked for. */
  const screen = async (page: Page, name: string): Promise<void> => {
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
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${String(++shots).padStart(2, "0")}-${name}.png`, fullPage: true });
  };
  const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
  /**
   * A place of an open vault's navigation (Nav.tsx): in the bar along a phone's bottom, or behind its "more"; on a
   * screen with no navigation (the door), that screen's own button of the name.
   */
  const place = async (page: Page, name: string): Promise<void> => {
    const button = page.getByRole("button", { name, exact: true });
    if (!(await button.isVisible())) await page.getByRole("button", { name: /^(更多|More)$/ }).click();
    await button.click();
  };
  /** Back from a screen: its own "返回", or, on a place the navigation reaches (which has none: Nav.tsx), the home in the bar. */
  const back = async (page: Page): Promise<void> => {
    const own = page.getByRole("button", { name: "返回", exact: true });
    if (await own.isVisible()) return own.click();
    await page.getByRole("button", { name: "首页", exact: true }).click();
  };
  /** An account's card in the home's wallet (Wallet.tsx), which is folded until it is opened. */
  const account = async (page: Page, name: RegExp): Promise<void> => {
    const toggle = page.locator(".wallet-toggle");
    if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
    await page.getByRole("button", { name }).click();
  };

  const page = await context.newPage();
  watch(page);

  // ---- nobody is signed in: the page says what this is, and offers the way in
  await page.goto(`${ORIGIN}/`);
  await title(page, "把账单变成一本看得懂的账").waitFor();
  assert.equal(await page.evaluate("document.documentElement.lang"), "zh-CN");
  await page.getByText("存下来的账是加密的，钥匙只在你的设备上，网站的经营者读不了你存的交易。").waitFor();
  await screen(page, "signed-out");
  // in English too, and the page remembers which
  await page.getByRole("button", { name: "English" }).click();
  await title(page, "Bank statements, turned into a ledger you can read").waitFor();
  await page.getByText("What is stored is encrypted with a key that stays on your devices; the operator cannot read your stored transactions.").waitFor();
  assert.equal(await page.evaluate("document.documentElement.lang"), "en");
  await screen(page, "signed-out-en");
  await page.reload();
  await title(page, "Bank statements, turned into a ledger you can read").waitFor();
  await page.getByRole("button", { name: "中文" }).click();
  await title(page, "把账单变成一本看得懂的账").waitFor();

  // ---- the server cannot be reached: said so, with a way to try again
  await page.route("**/api/vault", (route) => route.abort());
  await page.reload();
  await title(page, "没连上").waitFor();
  await screen(page, "offline");
  await page.unroute("**/api/vault");
  await page.getByRole("button", { name: "再试一次" }).click();
  await title(page, "把账单变成一本看得懂的账").waitFor();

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
  await title(page, "把账单变成一本看得懂的账").waitFor();

  // ---- a sign-in starts at a press on this page. The address of /enter typed in, or followed from anywhere else, shows the page and begins nothing.
  assert.equal((await peek(`${server.base}/test/who`, JSON.stringify({ id: ACCOUNT }))).status, 200);
  await page.goto(`${ORIGIN}/enter`);
  await title(page, "把账单变成一本看得懂的账").waitFor();
  assert.equal(page.url(), `${ORIGIN}/`);
  assert.equal(asked.filter((line) => line.startsWith(`GET ${MAIN}`)).length, 0, "a sign-in was begun with nothing pressed");
  assert.equal((await standing(page)).status, 401);

  // ---- signing in: to the main site with a nonce, back with a code, and the code is traded and gone from the address
  await page.getByRole("link", { name: "用 changle.ca 账号登录" }).click();
  // ---- before first use (CON-1 to CON-6; assessment 1.22): what matters said first, a box for each thing agreed to,
  // none ticked, each document a tap away; someone it is not for is told so; nothing is made before all are ticked
  await title(page, "开始之前").waitFor();
  const boxes = page.getByRole("checkbox");
  assert.equal(await boxes.count(), 5);
  for (const box of await boxes.all()) assert.equal(await box.isChecked(), false, "no box is ticked for the person");
  assert.ok(await page.getByRole("button", { name: "同意，继续", exact: true }).isDisabled());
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
  await page.getByRole("button", { name: "同意，继续", exact: true }).click();
  await title(page, "先定一个口令").waitFor();
  assert.equal(page.url(), `${ORIGIN}/`, "the code is still in the address");
  assert.deepEqual(asked.filter((line) => line.startsWith(`GET ${MAIN}`)).length, 1);
  assert.match(asked.find((line) => line.startsWith(`GET ${MAIN}`))!, /^GET https:\/\/main\.changle\.test\/tools\/finance\?handoff=[A-Za-z0-9_-]{43}$/);
  assert.equal(times("session"), 1);
  // (a screen starts at its title, for the keyboard and the screen reader; no keyboard comes up before the words were read)
  await until(page, `document.activeElement?.tagName === "H1"`, "the screen starts at its title");
  await screen(page, "new-vault");
  // (who is signed in can be seen from here too, before there is a vault: one device, this one, and no word of a vault there is not)
  await place(page, "设备和记录");
  await title(page, "设备和记录").waitFor();
  await page.locator("li.device").first().waitFor();
  assert.equal(await page.locator("li.device").count(), 1);
  assert.doesNotMatch(await page.locator("li.device").innerText(), /保险库/);
  assert.match(await page.locator("li.device").innerText(), /这台设备/);
  assert.equal(await page.getByRole("heading", { name: "口令或恢复码输错的记录" }).count(), 0);
  assert.equal(await page.getByRole("button", { name: "让其他设备全部退出" }).count(), 0);
  await screen(page, "devices-no-vault");
  await back(page);
  await title(page, "先定一个口令").waitFor();

  // ---- a passphrase: what is too weak is said so, by its kind, and so is a second one that differs
  const first = page.getByLabel("口令", { exact: true });
  const second = page.getByLabel("再输一遍", { exact: true });
  const next = page.getByRole("button", { name: "下一步" });
  assert.ok(await next.isDisabled());
  for (const [weak, says] of [
    ["marmots", "太短了。至少 12 个字符（中文至少 8 个字）。"],
    ["passwordpassword", "太有规律了：重复的字、键盘上连着的键、一串数字，都是别人最先试的。"],
    ["Maplewood2026!!", "只有一两个词加上数字和符号，不够。再加几个词。"],
  ] as const) {
    await first.fill(weak);
    await second.fill(weak);
    await next.click();
    await page.getByRole("alert").filter({ hasText: says }).waitFor();
    assert.equal(await first.getAttribute("aria-invalid"), "true");
  }
  await screen(page, "new-vault-weak");
  await first.fill(PASSPHRASE);
  await second.fill(WRONG);
  await next.click();
  await page.getByRole("alert").filter({ hasText: "两次输的不一样。" }).waitFor();
  assert.deepEqual([await first.getAttribute("aria-invalid"), await second.getAttribute("aria-invalid")], [null, "true"]);
  // hidden as it is typed, until it is asked to be shown
  assert.equal(await first.getAttribute("type"), "password");
  await page.getByRole("button", { name: "显示" }).first().click();
  assert.deepEqual([await first.getAttribute("type"), await first.inputValue()], ["text", PASSPHRASE]);
  await page.getByRole("button", { name: "隐藏" }).first().click();
  assert.equal(await first.getAttribute("type"), "password");

  // ---- a vault that is made and not kept is not left lying: fifteen quiet minutes on the recovery code's screen, and its key and its code are dropped.
  // (On a second page of the same session, while this one still waits at the passphrase: the clock that is moved is the whole browser's.)
  const waited = await context.newPage();
  watch(waited);
  await waited.clock.install();
  await waited.goto(`${ORIGIN}/`);
  await title(waited, "先定一个口令").waitFor();
  await waited.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await waited.getByLabel("再输一遍", { exact: true }).fill(PASSPHRASE);
  await waited.getByRole("button", { name: "下一步" }).click();
  await title(waited, "把恢复码抄下来").waitFor();
  const dropped = (await waited.locator(".code span").allInnerTexts()).join("-");
  assert.match(dropped, /^([0-9A-HJKMNP-TV-Z]{4}-){8}[0-9A-HJKMNP-TV-Z]{2}$/);
  // (a press a minute before the time is up starts the count again, as with an open vault)
  await waited.clock.fastForward("14:00");
  await waited.keyboard.press("Shift");
  await waited.clock.fastForward("14:00");
  assert.ok(await title(waited, "把恢复码抄下来").isVisible(), "the code was dropped fifteen minutes after it was shown, though a key was pressed since");
  await waited.clock.fastForward("01:01");
  await title(waited, "先定一个口令").waitFor();
  await waited.getByText("超过 15 分钟没有动静，这个页面把刚才那把钥匙和恢复码丢掉了。重新定一次口令。").waitFor();
  assert.equal(await waited.getByLabel("口令", { exact: true }).inputValue(), "");
  assert.equal(await waited.locator(".code").count(), 0);
  assert.ok(!(await waited.content()).includes(dropped), "the dropped code is still in the page");
  assert.equal(times("vault/start"), 0);
  assert.deepEqual((await standing(waited)).vault, null);
  await screen(waited, "new-vault-timed-out");
  await waited.close();
  // (the first page is in front again: the clipboard is written only by the page that is looked at)
  await page.bringToFront();
  await second.fill(PASSPHRASE);
  await next.click();

  // ---- the recovery code: shown before anything is kept on the server, and the vault is made only once it was said to be written down
  await title(page, "把恢复码抄下来").waitFor();
  // (The browser's "forward" from here is the step that was the list of devices a while ago. The list is not laid over this screen, nor over the
  // next one once the vault is made: the page goes back off that step by itself.)
  const stood = await page.evaluate("navigation.currentEntry.index");
  // (Listened to for five seconds at most: a step that is not there is never come to, and this check would wait for it for ever.)
  const moves = await page.evaluate(`new Promise((done) => {
    const seen = [];
    const over = () => (removeEventListener("popstate", heard), done(seen));
    const heard = (event) => {
      seen.push(event.state?.moneylens ?? null);
      if (seen.length === 2) over();
    };
    addEventListener("popstate", heard);
    setTimeout(over, 5000);
    history.forward();
  })`);
  assert.deepEqual([moves, await page.evaluate("history.state"), await page.evaluate("navigation.currentEntry.index")], [["devices", null], null, stood]);
  assert.ok(await title(page, "把恢复码抄下来").isVisible());
  const code = (await page.locator(".code span").allInnerTexts()).join("-");
  assert.match(code, /^([0-9A-HJKMNP-TV-Z]{4}-){8}[0-9A-HJKMNP-TV-Z]{2}$/);
  assert.equal(times("vault/start"), 0, "the vault was kept before the code was shown");
  assert.deepEqual((await standing(page)).vault, null);
  const create = page.getByRole("button", { name: "建好保险库" });
  assert.ok(await create.isDisabled());
  await page.getByRole("button", { name: "复制" }).click();
  await page.getByText("复制好了").waitFor();
  assert.equal(await page.evaluate("navigator.clipboard.readText()"), code);
  await screen(page, "recovery-code");
  await page.getByLabel("我已经把恢复码抄下来，放在安全的地方了").check();
  // told to slow down, nothing is kept and the screen says so; the code stays, and the next press keeps the vault
  await page.route("**/api/vault/start", (route) => route.fulfill(slowDown));
  await create.click();
  await page.getByRole("alert").filter({ hasText: "这一会儿请求太多了，保险库还没建好。过一分钟再点一次。恢复码不变。" }).waitFor();
  assert.equal((await page.locator(".code span").allInnerTexts()).join("-"), code);
  await page.unroute("**/api/vault/start");
  assert.deepEqual((await standing(page)).vault, null);
  // the vault is made, and the answer is lost on its way back: the screen does not say it was not made, and the next
  // press uses it as it is
  await page.route("**/api/vault/start", async (route) => {
    // (sent on to the server as the browser would have sent it: Node, unlike the browser, is not told where
    // money.changle.test is, so it goes to the same server by its address)
    await route.fetch({ url: route.request().url().replace(ORIGIN, server.base) });
    await route.abort();
  });
  await create.click();
  await page.getByRole("alert").filter({ hasText: "没连上，不知道保险库建好了没有。检查一下网络，再点一次：已经建好的就直接用。恢复码不变。" }).waitFor();
  await page.unroute("**/api/vault/start");
  assert.equal(typeof (await standing(page)).vault, "string");
  await create.click();
  await title(page, "保险库打开了").waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  // (asked three times: the first never reached the server, the second's answer never came back)
  assert.equal(times("vault/start"), 3);
  const made = await standing(page);
  assert.deepEqual([made.status, typeof made.vault, made.unlocked], [200, "string", true]);
  // C23: a first import brings the charts; an empty vault shows just the account actions and this line.
  await page.getByText("导入第一份账单后，这里就会有图表。", { exact: true }).waitFor();
  assert.equal(await page.locator(".chart-svg, .dashboard-insights").count(), 0);
  await screen(page, "open");

  // ---- what the browser keeps: the cache's own sealed lines and nothing else. Not the passphrase, not the code, no key, no wrapper.
  const secrets = [PASSPHRASE, code, code.replace(/-/g, ""), "wrapped", "passphrase", "recovery"];
  const unreadable = async (when: string): Promise<Stored> => {
    const stored = (await page.evaluate(STORED)) as Stored;
    for (const secret of secrets) assert.ok(!stored.text.includes(secret), `${when}: the browser's storage holds "${secret === code ? "the recovery code" : secret}"`);
    assert.deepEqual([stored.keys, stored.session, stored.cookies], [[], {}, ""], when);
    assert.deepEqual(otherLocalKeys(stored.local), ["moneylens.lang"], when);
    return stored;
  };
  await unreadable("open");

  // ---- locking: the key is gone here, and the server is told
  await place(page, "锁上");
  await title(page, "打开你的账").waitFor();
  await until(page, LOCKED, "the server is told that the vault was locked");
  // (the one thing to do here is to type the passphrase: the field is ready for it)
  await until(page, `document.activeElement?.id === "secret"`, "the passphrase's field is ready for it");
  await screen(page, "locked");
  await unreadable("locked");

  // ---- a wrong passphrase is said to be wrong, and the right one opens
  const secret = page.getByLabel("口令", { exact: true });
  const open = page.getByRole("button", { name: "打开", exact: true });
  await secret.fill(WRONG);
  await open.click();
  await page.getByRole("alert").filter({ hasText: "口令不对。" }).waitFor();
  assert.equal(await secret.getAttribute("aria-invalid"), "true");
  await screen(page, "locked-wrong");
  await secret.fill(PASSPHRASE);
  await secret.press("Enter");
  await title(page, "保险库打开了").waitFor();
  assert.equal((await standing(page)).unlocked, true);

  // ---- the devices that are signed in, and what has happened: one more screen, laid over the one a signed-in person is on
  /** A browser's name as the page says it in Chinese, from what the browser says of itself. */
  const named = (userAgent: string): string => {
    const parts = partsOf(labelOf(userAgent));
    assert.ok(parts?.browser && parts.system, `this browser calls itself something the server has no two words for: ${userAgent}`);
    return `${parts.system} 上的 ${parts.browser}`;
  };
  const mine = named((await page.evaluate("navigator.userAgent")) as string);
  // A second device signs in to the same account, and guesses at the passphrase once.
  const phones = await browser.newContext({
    locale: "zh-CN",
    viewport: { width: 390, height: 844 },
    ignoreHTTPSErrors: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  });
  const phone = await phones.newPage();
  watch(phone);
  await phone.goto(`${ORIGIN}/`);
  await phone.getByRole("link", { name: "用 changle.ca 账号登录" }).click();
  await title(phone, "打开你的账").waitFor();
  await phone.getByLabel("口令", { exact: true }).fill(WRONG);
  await phone.getByRole("button", { name: "打开", exact: true }).click();
  await phone.getByRole("alert").filter({ hasText: "口令不对。" }).waitFor();
  // (it looks at the list too, from its locked screen: itself, and the first device)
  const phoneStood = await phone.evaluate("navigation.currentEntry.index");
  await place(phone, "设备和记录");
  await phone.locator("li.device").nth(1).waitFor();
  assert.ok((await phone.locator("li.device").filter({ hasText: "这台设备" }).innerText()).includes("iPhone 上的 Safari"));

  const panel = (heading: string) => page.locator("section.panel").filter({ has: page.getByRole("heading", { level: 2, name: heading, exact: true }) });
  const devices = page.locator("li.device");
  const here = devices.filter({ hasText: "这台设备" });
  const there = devices.filter({ hasText: "iPhone 上的 Safari" });
  const misses = panel("口令或恢复码输错的记录").locator("li");
  const unlocksBefore = times("vault/unlock");
  await place(page, "设备和记录");
  await title(page, "设备和记录").waitFor();
  // (the screen starts at its title, as every screen does; the phone's page was the last one looked at, so this one takes a moment longer to say so)
  await until(page, `document.activeElement?.tagName === "H1"`, "the list of devices starts at its title");
  // (a step of the browser's history, at the same address)
  // (one laid step deep: the navigation's home goes back that many, Nav.tsx)
  assert.deepEqual([page.url(), await page.evaluate("history.state")], [`${ORIGIN}/`, { moneylens: "devices", depth: 1 }]);
  await devices.nth(1).waitFor();
  assert.deepEqual([await devices.count(), await here.count(), await there.count()], [2, 1, 1]);
  // this device holds the vault open, and is not signed out from this list; the other holds nothing open, and can be
  const hereSays = await here.innerText();
  assert.ok(hereSays.includes(mine) && hereSays.includes("保险库开着"), hereSays);
  assert.equal(await here.getByRole("button").count(), 0);
  // (the other has tried and missed: it is said to have opened nothing, and "locked" is said of no device, for that is only a device's own word)
  assert.ok((await there.innerText()).includes("这次登录后没打开过保险库"));
  assert.equal(await page.getByText("锁着").count(), 0);
  assert.equal(await page.getByText("打开过保险库的设备拿到过钥匙").count(), 0);
  await there.getByRole("button", { name: "让它退出" }).waitFor();
  // wrong tries at the passphrase stand apart, above everything else: two in the last day, the newest first, each with the device it came from
  assert.deepEqual(await page.locator("section.panel h2").allInnerTexts(), ["口令或恢复码输错的记录", "登录着的设备", "最近的记录"]);
  await panel("口令或恢复码输错的记录").getByText("过去 24 小时里输错了 2 次。").waitFor();
  assert.deepEqual(
    (await misses.allInnerTexts()).map((text) => [text.includes("口令或恢复码输错"), text.includes("iPhone 上的 Safari"), text.includes("这台设备")]),
    [
      [true, true, false],
      [true, false, true],
    ],
  );
  // everything else, newest first
  assert.deepEqual(await panel("最近的记录").locator("li .list-main").allInnerTexts(), ["登录", "打开了保险库", "建了保险库", "同意了条款", "登录"]);
  // (every time is said as a time, for whoever does not read it off the screen)
  assert.ok(await page.locator("time").evaluateAll((all) => all.length === 11 && all.every((one) => !Number.isNaN(Date.parse(one.getAttribute("datetime") ?? "")))));
  await screen(page, "devices");
  // in English too
  await page.getByRole("button", { name: "English" }).click();
  await title(page, "Devices and activity").waitFor();
  await page.getByText("Wrong tries in the last 24 hours: 2.").waitFor();
  await devices.filter({ hasText: "Safari on iPhone" }).getByRole("button", { name: "Sign it out" }).waitFor();
  assert.ok((await devices.filter({ hasText: "This device" }).innerText()).includes("Vault open"));
  assert.ok((await devices.filter({ hasText: "Safari on iPhone" }).innerText()).includes("Has not opened the vault since this sign-in"));
  await screen(page, "devices-en");
  await page.getByRole("button", { name: "中文" }).click();
  await title(page, "设备和记录").waitFor();

  // The other device is signed out from here. When the server cannot be told, the page says that it was not done, and the device is still listed.
  await page.route("**/api/sessions/end", (route) => route.abort());
  await there.getByRole("button", { name: "让它退出" }).click();
  await page.getByRole("alert").filter({ hasText: "没连上服务器，这一步没做成。检查一下网络，再试一次。" }).waitFor();
  assert.equal(await devices.count(), 2);
  assert.equal((await standing(phone)).status, 200);
  await screen(page, "devices-not-done");
  await page.unroute("**/api/sessions/end");
  // told: it is gone from the list, and the page says so
  await there.getByRole("button", { name: "让它退出" }).click();
  await page.getByText("那台设备已经退出。").waitFor();
  assert.equal(await devices.count(), 1);
  assert.equal(await page.getByRole("button", { name: "让其他设备全部退出" }).count(), 0);
  // its wrong try is still shown, as that of a device that has since signed out, by the name its line kept (the review of the erasing, finding 4)
  assert.ok((await misses.first().innerText()).includes("iPhone 上的 Safari（已经退出）"), await misses.first().innerText());
  await screen(page, "devices-one-signed-out");
  // and that device can do nothing more: at its next press on its own list (it tries to sign the first device out) it is told that it is signed out, and the first device is not
  await phone.locator("li.device").filter({ hasText: mine }).getByRole("button", { name: "让它退出" }).click();
  await title(phone, "把账单变成一本看得懂的账").waitFor();
  // (and the page went back off the step its list was: nothing is left to press "back" through before the page is left)
  await until(phone, `history.state === null && navigation.currentEntry.index === ${phoneStood}`, "the phone went back off the step that was its list");
  assert.deepEqual([(await standing(phone)).status, (await standing(page)).status], [401, 200]);

  // "Back", the page's own or the browser's, is the screen behind it as it was: the vault is still open, and was not asked for again.
  await back(page);
  await title(page, "保险库打开了").waitFor();
  assert.deepEqual([await page.evaluate("history.state"), (await standing(page)).unlocked, times("vault/unlock")], [null, true, unlocksBefore]);
  await page.evaluate("history.forward()");
  await title(page, "设备和记录").waitFor();
  await page.evaluate("history.back()");
  await title(page, "保险库打开了").waitFor();

  // The phone signs in again, and this time it knows the passphrase. The list says that it holds the vault open, and what that means.
  await phone.getByRole("link", { name: "用 changle.ca 账号登录" }).click();
  await title(phone, "打开你的账").waitFor();
  await phone.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await phone.getByRole("button", { name: "打开", exact: true }).click();
  await title(phone, "保险库打开了").waitFor();
  await place(page, "设备和记录");
  await devices.nth(1).waitFor();
  assert.ok((await there.innerText()).includes("保险库开着"));
  await page.getByText("打开过保险库的设备拿到过钥匙，它后来怎么说都一样。同一种设备算在一起，一次登录算一次。其中要是有你不认识的，说明口令或恢复码已经被别人知道了。").waitFor();
  // It says it has locked. The list no longer counts it as holding the vault open, and goes on saying that it opened it: that it had the key
  // is what the server knows, whatever the device says since.
  await place(phone, "锁上");
  await title(phone, "打开你的账").waitFor();
  await until(phone, LOCKED, "the server is told that the phone locked");
  // (and signs out, signs in again, opens it and locks it: two sign-ins of one kind of device that opened the vault)
  await place(phone, "退出登录");
  await title(phone, "把账单变成一本看得懂的账").waitFor();
  await phone.getByRole("link", { name: "用 changle.ca 账号登录" }).click();
  await title(phone, "打开你的账").waitFor();
  await phone.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await phone.getByRole("button", { name: "打开", exact: true }).click();
  await title(phone, "保险库打开了").waitFor();
  await place(phone, "锁上");
  await title(phone, "打开你的账").waitFor();
  await until(phone, LOCKED, "the server is told that the phone locked again");
  await back(page);
  await title(page, "保险库打开了").waitFor();
  await place(page, "设备和记录");
  await devices.nth(1).waitFor();
  assert.ok((await there.innerText()).includes("打开过保险库，后来说是锁上了"), await there.innerText());
  assert.equal(await page.getByText("打开过保险库的设备拿到过钥匙").count(), 1);
  // the openings by other devices are one entry for each kind of device, however many sign-ins: how many sign-ins,
  // the most recent opening, and each sign-in's time on request (the review of the erasing, finding 4)
  const phoneOpened = panel("别的设备打开过保险库").locator("li.list-item");
  assert.equal(await phoneOpened.count(), 1);
  assert.match(await phoneOpened.innerText(), /^iPhone 上的 Safari\s+2 次登录打开过\s+最近一次 \S/);
  await screen(page, "devices-another-opened");
  const eachTime = phoneOpened.getByRole("button", { name: "每次登录的时间" });
  assert.equal(await eachTime.getAttribute("aria-expanded"), "false");
  await eachTime.click();
  const hideTimes = phoneOpened.getByRole("button", { name: "收起时间" });
  assert.equal(await hideTimes.getAttribute("aria-expanded"), "true");
  assert.equal(await page.locator(`#${await hideTimes.getAttribute("aria-controls")} time`).count(), 2);
  await screen(page, "devices-opened-each");
  await hideTimes.click();
  await eachTime.waitFor();
  assert.equal(await page.locator("#opened-0").count(), 0);
  // in English too
  await page.getByRole("button", { name: "English" }).click();
  await title(page, "Devices and activity").waitFor();
  const phoneOpenedEn = panel("Other devices opened the vault").locator("li.list-item");
  assert.match(await phoneOpenedEn.innerText(), /^Safari on iPhone\s+Sign-ins that opened it: 2\s+Last \S/);
  await phoneOpenedEn.getByRole("button", { name: "Each sign-in's time" }).click();
  await phoneOpenedEn.getByRole("button", { name: "Hide the times" }).waitFor();
  await page.getByText("Devices of the same kind are counted together, each sign-in once.", { exact: false }).waitFor();
  await screen(page, "devices-opened-en");
  await page.getByRole("button", { name: "中文" }).click();
  await title(page, "设备和记录").waitFor();
  // All the others at once, with one press.
  await page.getByRole("button", { name: "让其他设备全部退出" }).click();
  await page.getByText("已经让其他设备退出，一共 1 台。").waitFor();
  assert.equal(await devices.count(), 1);
  // that it opened the vault is still said, now of a device that has signed out since, by the name its lines kept (the
  // review of the devices' screen, finding 3; of the erasing, finding 4)
  const openedPanel = page.locator("section.panel").filter({ has: page.getByRole("heading", { level: 2, name: "别的设备打开过保险库", exact: true }) });
  assert.equal(await page.getByText("打开过保险库的设备拿到过钥匙").count(), 1);
  assert.match(await openedPanel.locator("li").first().innerText(), /^iPhone 上的 Safari\s+2 次登录打开过/);
  assert.equal((await standing(phone)).status, 401);
  await phones.close();
  await back(page);
  await title(page, "保险库打开了").waitFor();

  // The list cannot be read: said so, with a way to try again, and never half a list.
  await page.route("**/api/events", (route) => route.abort());
  await place(page, "设备和记录");
  await page.getByText("没连上服务器，设备和记录没读到。检查一下网络，再试一次。").waitFor();
  assert.equal(await devices.count(), 0);
  await screen(page, "devices-unread");
  await page.unroute("**/api/events");
  await page.getByRole("button", { name: "再试一次" }).click();
  await here.waitFor();

  // Loaded afresh on that step, the page shows the list again. The vault behind it is locked, as after any fresh load: this device is no longer counted as
  // holding it open, and is said to have opened it.
  await page.reload();
  await title(page, "设备和记录").waitFor();
  await here.waitFor();
  assert.ok((await here.innerText()).includes("打开过保险库，后来说是锁上了"), await here.innerText());
  await back(page);
  await title(page, "打开你的账").waitFor();
  assert.equal(await page.evaluate("history.state"), null);
  // (from the locked screen too, and the browser's own "back" closes it)
  await place(page, "设备和记录");
  await title(page, "设备和记录").waitFor();
  await page.evaluate("history.back()");
  await title(page, "打开你的账").waitFor();
  // (open again, as the next check expects to find it)
  await page.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await page.getByRole("button", { name: "打开", exact: true }).click();
  await title(page, "保险库打开了").waitFor();

  // ---- a page loaded afresh has no key: the vault is there, locked, and the recovery code opens it too
  await page.reload();
  await title(page, "打开你的账").waitFor();
  // (there is a way out from here too, without opening anything)
  assert.ok(await page.getByRole("button", { name: "退出登录" }).isVisible());
  await page.getByRole("button", { name: "忘了口令？用恢复码" }).click();
  const typed = page.getByLabel("恢复码", { exact: true });
  await page.getByText("大小写、空格和横线都不要紧。").waitFor();
  // what is not a code is said so here, and the server is not asked: a symbol too few, a symbol miscopied
  const unlocks = times("vault/unlock");
  await typed.fill(code.slice(0, -1));
  await open.click();
  await page.getByRole("alert").filter({ hasText: "恢复码有 34 位，这里是 33 位。" }).waitFor();
  await typed.fill(code.replace(/.$/, (last) => (last === "2" ? "3" : "2")));
  await open.click();
  await page.getByRole("alert").filter({ hasText: "有一位抄错了。" }).waitFor();
  await screen(page, "locked-code-typo");
  assert.equal(times("vault/unlock"), unlocks, "the server was asked about something that is not a code");
  // typed as people type: small letters, spaces for dashes; the whole of it is in sight, and Enter is "go"
  await typed.fill(code.toLowerCase().replace(/-/g, " "));
  assert.ok(await typed.evaluate((field) => field.scrollHeight <= field.clientHeight && field.scrollWidth <= field.clientWidth), "part of the typed code is out of sight");
  await typed.press("Enter");
  await title(page, "保险库打开了").waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await unreadable("opened with the code");

  // ---- left for another page, the vault locks: here, and on the server, which is told as the page goes
  await page.goto(`${ORIGIN}/licences.txt`);
  assert.match(await page.locator("body").innerText(), /SIL Open Font License/);
  await page.goBack();
  await title(page, "打开你的账").waitFor();
  assert.equal((await standing(page)).unlocked, false, "the server still counts a page that was left as unlocked");

  // ---- fifteen quiet minutes lock it; a press before that starts the count again
  const timed = await context.newPage();
  watch(timed);
  await timed.clock.install();
  await timed.goto(`${ORIGIN}/`);
  await title(timed, "打开你的账").waitFor();
  await timed.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await timed.getByRole("button", { name: "打开", exact: true }).click();
  await title(timed, "保险库打开了").waitFor();
  await timed.clock.fastForward("14:50");
  await title(timed, "保险库打开了").waitFor();
  await timed.keyboard.press("Shift");
  await timed.clock.fastForward("14:50");
  assert.ok(await title(timed, "保险库打开了").isVisible(), "it locked fifteen minutes after it was opened, though a key was pressed since");
  await timed.clock.fastForward("00:11");
  await title(timed, "打开你的账").waitFor();
  await timed.getByText("15 分钟没有动静，已经锁上了。").waitFor();
  await screen(timed, "locked-idle");
  await until(timed, LOCKED, "the server is told that the vault locked itself");
  // (with the list of devices laid over an open vault, the fifteen minutes run on; and once it has locked, the list does not go on saying that this device holds it open)
  await timed.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await timed.getByRole("button", { name: "打开", exact: true }).click();
  await title(timed, "保险库打开了").waitFor();
  await place(timed, "设备和记录");
  const timedHere = timed.locator("li.device").filter({ hasText: "这台设备" });
  await timedHere.filter({ hasText: "保险库开着" }).waitFor();
  // (the word that it locked is held up on its way: a list that did not wait for it would be told that the vault is still open)
  await timed.route("**/api/vault/lock", async (route) => {
    await new Promise((done) => setTimeout(done, 500));
    await route.continue();
  });
  await timed.clock.fastForward("15:01");
  await timedHere.filter({ hasText: "打开过保险库，后来说是锁上了" }).waitFor();
  // (and with a statement half read on the import screen: the fifteen minutes run on, and when the vault locks the
  // screen goes, and what it read with it; nothing of the file was kept)
  await back(timed);
  await title(timed, "打开你的账").waitFor();
  await timed.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await timed.getByRole("button", { name: "打开", exact: true }).click();
  await title(timed, "保险库打开了").waitFor();
  await timed.getByRole("button", { name: "导入账单" }).click();
  await timed.setInputFiles("#statement-file", file("statement.csv", OPEN_CSV));
  await timed.getByRole("heading", { name: "日期对吗？" }).waitFor();
  await timed.clock.fastForward("15:01");
  await title(timed, "打开你的账").waitFor();
  assert.equal(await timed.getByRole("heading", { name: "日期对吗？" }).count(), 0);
  const halfRead = (await timed.evaluate(STORED)) as Stored;
  assert.ok(!halfRead.text.includes("NORTH SHORE"), "something of the file was kept");
  assert.deepEqual([otherLocalKeys(halfRead.local), Object.keys(halfRead.session)], [["moneylens.lang"], []]);
  await timed.getByText("15 分钟没有动静，已经锁上了。").waitFor();
  await timed.close();

  // (a laptop has the vault open throughout: it is to be told of an erasing asked for, can call it off with a press,
  // and is to find out that the vault is gone at its next word with the server)
  const laptops = await browser.newContext({ locale: "zh-CN", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  const laptop = await laptops.newPage();
  watch(laptop);
  await laptop.goto(`${ORIGIN}/`);
  await laptop.getByRole("link", { name: "用 changle.ca 账号登录" }).click();
  await title(laptop, "打开你的账").waitFor();
  await laptop.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await laptop.getByRole("button", { name: "打开", exact: true }).click();
  await title(laptop, "保险库打开了").waitFor();
  await laptop.getByText("已同步", { exact: true }).waitFor();

  // ---- a vault gone while the screen asks for it (erased elsewhere, or by its seven days): there is no way in, and the
  // page asks again where things stand and says so (the answers made here; then the page is loaded afresh)
  await title(page, "打开你的账").waitFor();
  const { status: _status, ...real } = await standing(page);
  void _status;
  const goneAnswer = JSON.stringify({ ...real, vault: null, unlocked: false, ways: [], erasing: null });
  await page.route("**/api/vault/way", (route) => route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ ok: false, why: "no-way" }) }));
  await page.route("**/api/vault", (route) => route.fulfill({ status: 200, contentType: "application/json", body: goneAnswer }));
  await page.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await page.getByRole("button", { name: "打开", exact: true }).click();
  await title(page, "先定一个口令").waitFor();
  await page.getByText("这个保险库已经清空了：在别的设备上，或者要求的 7 天到了。现在可以建一个新的。").waitFor();
  await page.unroute("**/api/vault/way");
  await page.unroute("**/api/vault");
  await page.reload();

  // ---- MoneyLens closing (ADM-5): every signed-in screen says from when everything goes, and how to export first;
  // with the vault open, a button to Privacy and data; no new vault is begun (the answers made here; then the page is
  // loaded afresh)
  await title(page, "打开你的账").waitFor();
  const closes = Date.UTC(2027, 2, 1, 8);
  await page.route("**/api/vault", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...real, closing: closes }) }));
  await page.reload();
  await title(page, "打开你的账").waitFor();
  await page.getByText(/^心里有数会在 .+ 关闭。那天起，这里的数据会全部删除。$/).waitFor();
  await page.getByText("在那之前，打开保险库，就能在「隐私和数据」里导出你的交易和设置。").waitFor();
  await screen(page, "locked-closing");
  await page.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await page.getByRole("button", { name: "打开", exact: true }).click();
  await page.getByRole("button", { name: "去导出", exact: true }).waitFor();
  await screen(page, "open-closing");
  await page.getByRole("button", { name: "去导出", exact: true }).click();
  assert.equal(await page.evaluate("history.state?.moneylens"), "privacy");
  await page.unroute("**/api/vault");
  await page.route("**/api/vault", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...real, vault: null, unlocked: false, ways: [], erasing: null, closing: closes }) }));
  await page.reload();
  await title(page, "心里有数要关闭了").waitFor();
  await page.getByText("现在不能再建新的保险库了。").waitFor();
  assert.equal(await page.getByLabel("口令", { exact: true }).count(), 0);
  await screen(page, "new-closing");
  await page.unroute("**/api/vault");
  await page.reload();

  // ---- starting over, from the screen that asks for the passphrase: the vault is to be erased in seven days
  await title(page, "打开你的账").waitFor();
  await page.getByRole("button", { name: "口令和恢复码都忘了？" }).click();
  await title(page, "清空重来").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "reset");
  await page.getByText("口令和恢复码都没了的话，谁也找不回这个保险库里的东西，网站的经营者也不行。只能清空它，建一个新的，把账单重新导入。").waitFor();
  // (and what puts the seven days off: someone kept out)
  await page.getByText(/7 天都会重新算。$/).waitFor();
  await screen(page, "reset");
  await page.getByRole("button", { name: "7 天后清空这个保险库" }).click();
  await page.getByText(/^这个保险库会在 .+ 清空。是这台设备在 .+ 要求的。$/).waitFor();
  assert.equal(await page.getByRole("button", { name: "7 天后清空这个保险库" }).count(), 0);
  const erasingAsked = (await page.evaluate(`fetch("/api/vault", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then((r) => r.json())`)) as { erasing: { asked: number; due: number; here: boolean } | null };
  assert.ok(erasingAsked.erasing && erasingAsked.erasing.here && erasingAsked.erasing.due - erasingAsked.erasing.asked === 7 * 24 * 3_600_000, JSON.stringify(erasingAsked.erasing));
  // how long is left to call it off: in words, and as a line of its seven days, none gone by yet
  await page.getByText("还有 7 天，在这之前都能取消。", { exact: true }).waitFor();
  assert.equal(await page.locator(".erase-track span").count(), 7);
  assert.equal(await page.locator(".erase-track .is-gone").count(), 0);
  await screen(page, "reset-asked");
  // back on the screen that asks for the passphrase, and on the list of devices, it is said: when, from where, and how to call it off
  await back(page);
  await title(page, "打开你的账").waitFor();
  await page.getByText(/^这个保险库会在 .+ 清空。/).waitFor();
  await page.getByText("用口令或恢复码打开保险库，清空就取消了。").waitFor();
  await screen(page, "locked-erasing");
  // turned away for too many wrong tries (an answer made here: nothing is counted on the server), it is said that the
  // erasing waits meanwhile, and what to do
  let turnedAway = 0;
  const readsBefore = times("vault");
  await page.route("**/api/vault/unlock", (route) => (turnedAway++, route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ ok: false, why: "too-many", again: 3_600_000 }) })));
  await page.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await page.getByRole("button", { name: "打开", exact: true }).click();
  await page.getByText(/^试错的次数满了的这段时间，谁来都打不开保险库/).waitFor();
  await page.unroute("**/api/vault/unlock");
  assert.equal(turnedAway, 1);
  // (and the notice asked the server again where the erasing stands: a try can put it off)
  for (let i = 0; i < 50 && times("vault") === readsBefore; i++) await page.waitForTimeout(100);
  assert.ok(times("vault") > readsBefore, "the notice was not asked again after a try");
  await screen(page, "locked-erasing-turned-away");
  // put off because someone was kept out meanwhile (here, or at changle.ca since accounts-requests.md item 5): under the
  // day it is due, the day it was first to be (the answer made here a day later than the server's)
  const putOff = (await page.evaluate(`fetch("/api/vault", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then((r) => r.json())`)) as { erasing: { due: number } | null };
  assert.ok(putOff.erasing);
  putOff.erasing.due += 24 * 3_600_000;
  await page.route("**/api/vault", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(putOff) }));
  await page.reload();
  await title(page, "打开你的账").waitFor();
  await page.getByText(/^原定 .+ 清空；期间有人被挡在门外，所以往后推了。$/).waitFor();
  // (a day longer: eight days, eight left)
  await page.getByText("还有 8 天，在这之前都能取消。", { exact: true }).waitFor();
  assert.equal(await page.locator(".erase-track span").count(), 8);
  await page.unroute("**/api/vault");
  await page.reload();
  await title(page, "打开你的账").waitFor();
  await page.getByText(/^这个保险库会在 .+ 清空。/).waitFor();
  assert.equal(await page.getByText(/^原定 .+ 清空；/).count(), 0);
  await place(page, "设备和记录");
  await title(page, "设备和记录").waitFor();
  const erasingPanel = page.locator("section.panel").filter({ has: page.getByRole("heading", { level: 2, name: "保险库要被清空了", exact: true }) });
  assert.match(await erasingPanel.innerText(), /是这台设备在 .+ 要求的。/);
  assert.match(await erasingPanel.innerText(), /7 天都会重新算。/);
  assert.deepEqual((await page.locator("section.panel h2").allInnerTexts())[0], "保险库要被清空了");
  await page.locator("li .list-main").filter({ hasText: "要求 7 天后清空保险库" }).first().waitFor();
  await screen(page, "devices-erasing");
  await back(page);
  await title(page, "打开你的账").waitFor();

  // the laptop, which had the vault open before it was asked, is told at its next screen, and calls it off with one press
  await place(laptop, "设备和记录");
  await title(laptop, "设备和记录").waitFor();
  await back(laptop);
  await title(laptop, "保险库打开了").waitFor();
  await laptop.getByText(/^这个保险库会在 .+ 清空。是另一次登录在 .+ 要求的。$/).waitFor();
  await screen(laptop, "open-erasing");
  await laptop.getByRole("button", { name: "不清空了" }).click();
  await laptop.getByText("好，不清空了。").waitFor();
  assert.equal(await laptop.getByText(/^这个保险库会在 .+ 清空。/).count(), 0);
  assert.equal((await standing(laptop)).erasing, null);

  // asked for again, and then the vault opened with the passphrase: that calls it off, and the open vault says so
  await page.getByRole("button", { name: "口令和恢复码都忘了？" }).click();
  await page.getByRole("button", { name: "7 天后清空这个保险库" }).click();
  await page.getByText(/^这个保险库会在 .+ 清空。是这台设备在 .+ 要求的。$/).waitFor();
  await back(page);
  await title(page, "打开你的账").waitFor();
  await page.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await page.getByRole("button", { name: "打开", exact: true }).click();
  await title(page, "保险库打开了").waitFor();
  await page.getByText("有人要求过清空这个保险库。你打开了它，清空就取消了。还想清空的话，用下面的「清空保险库」。").waitFor();
  assert.equal(await page.getByText(/^这个保险库会在 .+ 清空。/).count(), 0);
  assert.equal((await standing(page)).erasing, null);
  await screen(page, "open-called-off");
  // asked for once more (here straight from the page), the open vault is told at its next screen; and should the vault
  // be gone when "don't erase it" is pressed (an answer made here), the page asks again where things stand
  const openId = (await standing(page)).vault as string;
  assert.equal(await page.evaluate(`fetch("/api/vault/erase-later", { method: "POST", headers: { "Content-Type": "application/json" }, body: ${JSON.stringify(JSON.stringify({ vault: openId }))} }).then((r) => r.status)`), 200);
  await place(page, "设备和记录");
  await title(page, "设备和记录").waitFor();
  await back(page);
  await title(page, "保险库打开了").waitFor();
  await page.getByText(/^这个保险库会在 .+ 清空。是这台设备在 .+ 要求的。$/).waitFor();
  await page.route("**/api/vault/erase-cancel", (route) => route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ ok: false, why: "no-vault" }) }));
  await page.getByRole("button", { name: "不清空了" }).click();
  await title(page, "打开你的账").waitFor();
  await page.unroute("**/api/vault/erase-cancel");
  // (it was not gone: opened again, which calls the erasing off)
  await page.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await page.getByRole("button", { name: "打开", exact: true }).click();
  await title(page, "保险库打开了").waitFor();
  await page.getByText("有人要求过清空这个保险库。你打开了它，清空就取消了。还想清空的话，用下面的「清空保险库」。").waitFor();
  assert.equal((await standing(page)).erasing, null);
  // each device keeps a copy of the vault (here the line saying whose it is): erased, the vault takes it with it, on
  // the device that erased it and on the other
  const vaultNow = (await standing(page)).vault;
  assert.equal(typeof vaultNow, "string");
  for (const device of [page, laptop]) {
    await device.evaluate(keepCopy(vaultNow as string));
    assert.equal(((await device.evaluate(STORED)) as Stored).entries, 1);
  }

  // ---- erased at once, with the vault open: only once the word is typed
  await place(page, "清空保险库");
  await title(page, "清空保险库").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "erase");
  const eraseNow = page.getByRole("button", { name: "现在清空" });
  const word = page.getByLabel("输入「清空」确认", { exact: true });
  assert.ok(await eraseNow.isDisabled());
  await page.getByRole("button", { name: "导出交易（CSV）", exact: true }).waitFor(); // (C26: offered here too; used in the step further down)
  await word.fill("清");
  assert.ok(await eraseNow.isDisabled());
  await word.fill(" 清空 ");
  assert.ok(await eraseNow.isEnabled());
  await screen(page, "erase");
  // back is back to the vault, open as it was: nothing was erased
  await back(page);
  await title(page, "保险库打开了").waitFor();
  assert.equal((await standing(page)).unlocked, true);
  assert.equal(((await page.evaluate(STORED)) as Stored).entries, 1, "this device kept its copy while the vault was open");
  // (with a sealed blob in it, as a vault with records has: both stores are to be emptied, not only the line)
  await page.evaluate(keepChunk);
  assert.equal(((await page.evaluate(STORED)) as Stored).entries, 2);
  await place(page, "清空保险库");
  await page.getByLabel("输入「清空」确认", { exact: true }).fill("清空");
  await page.getByRole("button", { name: "现在清空" }).click();
  // the screen for a new vault, which says what happened; the step that was the erasing is gone back off
  await title(page, "先定一个口令").waitFor();
  await page.getByText("保险库清空了。现在可以建一个新的。").waitFor();
  await until(page, "history.state === null", "the page went back off the step that was the erasing");
  assert.deepEqual((await standing(page)).vault, null);
  // and this device's copy of the vault is emptied: nothing of it is left in the browser
  await until(page, `${STORED}.then((stored) => stored.entries === 0)`, "this device's copy of the erased vault was emptied");
  await screen(page, "new-after-erase");
  // the list says so, and that another device once opened the vault that is gone
  await place(page, "设备和记录");
  await page.locator("li .list-main").filter({ hasText: "清空了保险库" }).first().waitFor();
  await page.getByRole("heading", { level: 2, name: "别的设备打开过保险库", exact: true }).waitFor();
  await screen(page, "devices-after-erase");
  await back(page);
  // the laptop still shows its open vault; at its next word with the server (here, coming back to the vault from its
  // list) it is told it holds nothing open, asks where things stand, and is shown that there is no vault
  await title(laptop, "保险库打开了").waitFor();
  await place(laptop, "设备和记录");
  await title(laptop, "设备和记录").waitFor();
  await back(laptop);
  await title(laptop, "先定一个口令").waitFor();
  await laptop.getByText("这个保险库已经清空了：在别的设备上，或者要求的 7 天到了。现在可以建一个新的。").waitFor();
  await until(laptop, `${STORED}.then((stored) => stored.entries === 0)`, "the laptop's copy of the erased vault was emptied");
  await laptops.close();
  // a new vault, with the same passphrase as before, for what follows
  await page.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await page.getByLabel("再输一遍", { exact: true }).fill(PASSPHRASE);
  await page.getByRole("button", { name: "下一步" }).click();
  await title(page, "把恢复码抄下来").waitFor();
  await page.getByLabel("我已经把恢复码抄下来，放在安全的地方了").check();
  await page.getByRole("button", { name: "建好保险库" }).click();
  await title(page, "保险库打开了").waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();

  // ---- importing a statement: which account first; then the file, read on this device; what it leaves open is asked;
  // the preview saves nothing; saved, it is sealed in the vault and sent (the statements are invented)
  // The readers are not in the app's script: they come with their worker when a file is first read (UX-7).
  const scripts = (await page.evaluate(`(async () => {
    const app = document.querySelector("script[src]").src;
    const text = await (await fetch(app)).text();
    const reader = "/assets/" + text.match(/reader-[A-Z0-9]+\\.js/)[0];
    return [text, await (await fetch(reader)).text()];
  })()`)) as [string, string];
  for (const word of ["BANKTRANLIST", "titulaire", "CCSTMTRS"]) assert.deepEqual([scripts[0].includes(word), scripts[1].includes(word)], [false, true], word);
  await page.getByRole("button", { name: "导入账单" }).click();
  await title(page, "导入账单").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "import");
  // its own "back", and the phone's, each close it and leave no step of the browser's history behind
  await back(page);
  await title(page, "保险库打开了").waitFor();
  assert.equal(await page.evaluate("history.state"), null);
  await page.getByRole("button", { name: "导入账单" }).click();
  await title(page, "导入账单").waitFor();
  await page.goBack();
  await title(page, "保险库打开了").waitFor();
  assert.equal(await page.evaluate("history.state"), null);
  await page.getByRole("button", { name: "导入账单" }).click();
  await title(page, "导入账单").waitFor();
  // No account questions before the file, even when the vault is empty.
  assert.equal(await page.getByRole("radio").count(), 0);
  assert.equal(await page.getByLabel("叫它什么").count(), 0);
  await page.locator("#statement-file").waitFor({ state: "attached" });
  await screen(page, "import-file");
  // what is no statement is refused, and another file can be chosen; it was read in the readers' worker, of the page's own
  const readerStarts = page.waitForEvent("worker");
  // (dropped on the picker, as from a computer's own file window: the same way in as choosing it)
  const droppedPhoto = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x78, 0x78, 0x78, 0x78, 0x78, 0x78, 0x78, 0x78])], "photo.png", { type: "image/png" }));
    return data;
  });
  await page.locator(".drop").dispatchEvent("drop", { dataTransfer: droppedPhoto });
  const readers = await readerStarts;
  assert.match(new URL(readers.url()).pathname, /^\/assets\/reader-[A-Za-z0-9]+\.js$/);
  const readerEnds = new Promise<"ended">((resolve) => readers.once("close", () => resolve("ended")));
  await page.getByText("这不像银行导出的账单。照片、表格文件和网页都读不了。").waitFor();
  await page.getByRole("button", { name: "换一个文件" }).waitFor();
  // and a file past the readers' limit, before a byte of it is read
  await page.setInputFiles("#statement-file", { name: "video.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await page.getByText("文件太大了，最多 10 MB。").waitFor();
  // the two things the file leaves open are asked, one at a time, with its lines as they were read
  const pushedBefore = times("sync/push");
  await page.setInputFiles("#statement-file", file("statement.csv", OPEN_CSV));
  await page.getByRole("heading", { name: "日期对吗？" }).waitFor();
  await page.getByText("NORTH SHORE GROCER").waitFor();
  await screen(page, "import-ask-date");
  await page.getByRole("button", { name: "对", exact: true }).click();
  await page.getByRole("heading", { name: "钱的方向对吗？" }).waitFor();
  await page.getByRole("button", { name: "反了" }).click();
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("新的 3 笔，账户里已经有的 0 笔，可能重复的 0 笔。").waitFor();
  await page.getByText("文件里没有能对的余额，没法核对这些交易。").waitFor();
  // (money out, as the person said, and the date as it was read)
  const shownLines = await page.locator("ul.lines").innerText();
  assert.match(shownLines, /CAFE MAPLE\n-\$4\.50/); // (what it is, then its amount: as the transactions read)
  assert.match(shownLines, /2026-10-01/);
  await page.getByText("存进：新账户「支票账户 1」", { exact: true }).waitFor();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByText("Into: new account “支票账户 1”", { exact: true }).waitFor();
  await page.getByRole("button", { name: "中文", exact: true }).click();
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
  await page.getByRole("button", { name: "存进保险库（3 笔）" }).click();
  await title(page, "存好了").waitFor();
  await page.getByText("新加了 3 笔，跳过了 0 笔已经有的。").waitFor();
  await page.getByText("已经送到服务器，你别的设备上也会有。").waitFor();
  await screen(page, "import-saved");
  await page.getByRole("button", { name: "好了" }).click();
  await title(page, "保险库打开了").waitFor();
  await page.locator(".wallet-card").filter({ hasText: "Maple 支票" }).filter({ hasText: "3 笔交易" }).waitFor({ state: "attached" });
  // the import screen gone, so is the readers' worker
  assert.equal(await Promise.race([readerEnds, new Promise((resolve) => setTimeout(() => resolve("still running"), 5000))]), "ended");
  // what the browser keeps of it: the vault's sealed lines, and none of the statement's words
  const sealed = (await page.evaluate(STORED)) as Stored;
  assert.ok(sealed.entries > 0 && !sealed.text.includes("NORTH SHORE") && !sealed.text.includes("PAYROLL MAPLE"), "the statement's words are kept in the clear");
  assert.deepEqual([otherLocalKeys(sealed.local), Object.keys(sealed.session)], [["moneylens.lang"], []]);
  // ---- the quick sort (Sort.tsx): the lines nothing has filed, offered from the home, newest first, money out with
  // spending's categories first; one looked at and skipped, and the screen left with nothing changed (filing them all
  // is gone through in the demo, below)
  await page.getByRole("button", { name: "有 2 笔还没分类", exact: true }).click();
  await title(page, "分一分").waitFor();
  await page.getByText("还剩 2 笔没分", { exact: true }).waitFor();
  // C36: an unnamed line has a tidy title, with the original statement words below.
  assert.equal(await page.locator("#sort-what").innerText(), "North Shore Grocer");
  assert.equal(await page.locator(".sort-words").innerText(), "NORTH SHORE GROCER");
  assert.equal(await page.locator(".sort-group-name").first().innerText(), "花出去的");
  await page.getByRole("button", { name: "跳过", exact: true }).click();
  await page.getByText("还剩 1 笔，跳过了 1 笔", { exact: true }).waitFor();
  assert.equal(await page.locator("#sort-what").innerText(), "Cafe Maple");
  assert.equal(await page.locator(".sort-words").innerText(), "CAFE MAPLE");
  await screen(page, "sort");
  await page.getByRole("button", { name: "返回", exact: true }).click();
  await title(page, "保险库打开了").waitFor();
  await page.getByRole("button", { name: "有 2 笔还没分类", exact: true }).waitFor();
  // the same file again, into the same account: read with the layout kept with it (nothing to ask), and nothing new
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("statement.csv", OPEN_CSV));
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("存进：Maple 支票（按文件格式认出来的）", { exact: true }).waitFor();
  await page.getByText("新的 0 笔，账户里已经有的 3 笔，可能重复的 0 笔。").waitFor();
  await page.getByText("没有新的交易要存。").waitFor();
  await page.getByRole("button", { name: "不存了" }).click();
  await title(page, "保险库打开了").waitFor();
  // a line the account may hold already (the same day and amount, in other words): the person says whether it is new
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("again.csv", "Date,Description,Amount\n10/02/2026,N SHORE GROCERY,82.17\n10/06/2026,CAFE MAPLE,4.50\n"));
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("新的 1 笔，账户里已经有的 0 笔，可能重复的 1 笔。").waitFor();
  await page.getByRole("button", { name: "存进保险库（1 笔）" }).waitFor();
  await page.getByRole("checkbox", { name: "这笔是新的，也存" }).check();
  await page.getByRole("button", { name: "存进保险库（2 笔）" }).click();
  await page.getByText("新加了 2 笔，跳过了 0 笔已经有的。").waitFor();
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
  await page.getByText("新的 5 笔，账户里已经有的 0 笔，可能重复的 0 笔。").waitFor();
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
  await page.getByText("新的 2 笔，账户里已经有的 0 笔，可能重复的 0 笔。").waitFor();
  assert.equal(await page.evaluate(`fetch("/api/vault/lock", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then((r) => r.status)`), 200);
  await page.getByRole("button", { name: "存进保险库（2 笔）" }).click();
  await page.getByText("保险库锁上了。这份账单存在这台设备上，再打开保险库时会送到服务器。").waitFor();
  await page.getByRole("button", { name: "好了" }).click();
  await title(page, "打开你的账").waitFor();
  await page.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await page.getByRole("button", { name: "打开", exact: true }).click();
  await title(page, "保险库打开了").waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.locator(".wallet-card").filter({ hasText: "Maple 支票" }).filter({ hasText: "10 笔交易" }).waitFor({ state: "attached" });
  // a file with two accounts in it: which of them goes into the account chosen is asked, and only that one is saved
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("everything.ofx", TWO_ACCOUNTS));
  await page.getByRole("heading", { name: "文件里有几个账户" }).waitFor();
  await page.getByText("选这次要导入的那一个。").waitFor();
  await page.getByRole("button", { name: /····9012/ }).filter({ hasText: "5 笔" }).waitFor();
  await screen(page, "import-which");
  await page.getByRole("button", { name: /····4567/ }).filter({ hasText: "11 笔" }).click();
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByText("新的 11 笔，账户里已经有的 0 笔，可能重复的 0 笔。").waitFor();
  await page.getByRole("button", { name: "换一个账户", exact: true }).click();
  await page.getByLabel("叫它什么").fill("Cedar 支票");
  await page.getByRole("button", { name: "用这个账户", exact: true }).click();
  await page.getByRole("button", { name: "存进保险库（11 笔）" }).click();
  await page.getByText("已经送到服务器，你别的设备上也会有。").waitFor();
  await page.getByRole("button", { name: "好了" }).click();
  await page.locator(".wallet-card").filter({ hasText: "Cedar 支票" }).filter({ hasText: "11 笔交易" }).waitFor({ state: "attached" });
  // a file whose account number is not the account's: the preview says so, and the person decides (here, not to)
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("everything.ofx", TWO_ACCOUNTS));
  await page.getByRole("button", { name: /····9012/ }).click();
  await page.getByRole("heading", { name: "看一下再存" }).waitFor();
  await page.getByRole("button", { name: "换一个账户", exact: true }).click();
  await page.getByRole("radio", { name: /^Cedar 支票/ }).check();
  await page.getByRole("button", { name: "用这个账户", exact: true }).click();
  await page.getByText("文件里账号的末四位是 9012，「Cedar 支票」记的是 4567。是同一个账户再存。").waitFor();
  await page.getByRole("button", { name: "不存了" }).click();
  await title(page, "保险库打开了").waitFor();
  assert.equal(await page.evaluate("history.state"), null);
  // This device's copy refusing to be written (a full disk, a browser that refuses): the screen says it may not be
  // saved, instead of "saving" for good; and since nothing leaves before the copy has it, nothing was sent either.
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("everything.ofx", TWO_ACCOUNTS));
  await page.getByRole("button", { name: /····9012/ }).click();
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
  await title(page, "保险库打开了").waitFor();
  // (the copy takes writes again by the time the screen goes, and a screen lets go of it only once what it holds is
  // written: so the statement is kept after all, and sent. Imported again, nothing of it would be saved twice.)
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.locator(".wallet-card").filter({ hasText: "Cedar 信用卡" }).filter({ hasText: "5 笔交易" }).waitFor({ state: "attached" });

  // The file's institution and last four now identify the saved bank account without asking which vault account.
  await page.getByRole("button", { name: "导入账单" }).click();
  await page.setInputFiles("#statement-file", file("everything.ofx", TWO_ACCOUNTS));
  await page.getByRole("button", { name: /····4567/ }).click();
  await page.getByText("存进：Cedar 支票（按卡号认出来的）", { exact: true }).waitFor();
  await page.getByText("新的 0 笔，账户里已经有的 11 笔，可能重复的 0 笔。").waitFor();
  await page.getByRole("button", { name: "不存了" }).click();
  await title(page, "保险库打开了").waitFor();

  // ---- the transactions: an account's lines, newest first, searched; a category chosen for one, a rule made from it,
  // shown first for what it would change, and taken back; a note. All of it sealed in the vault, and sent.
  await account(page, /^Cedar 支票/);
  await title(page, "流水").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "ledger");
  await page.getByText("11 笔", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await screen(page, "ledger");
  const lines = page.locator("button.line-head");
  assert.match(await lines.first().innerText(), /MONTHLY FEE/);
  // C29: on a Chinese page a dictionary line goes by its Chinese name, its words under it; the search finds that name
  assert.match(await lines.first().innerText(), /月费\nMONTHLY FEE/);
  await page.getByLabel("找一笔（描述或备注里的字）").fill("月费");
  await lines.first().filter({ hasText: "MONTHLY FEE" }).waitFor();
  await page.getByLabel("找一笔（描述或备注里的字）").fill("tim hortons");
  await page.getByText("2 笔", { exact: true }).waitFor();
  await lines.first().click();
  await lines.first().filter({ hasText: "外食" }).filter({ hasText: "按常见商户" }).waitFor();
  // Correct the dictionary's dining category, then turn that correction into a rule.
  await page.getByRole("button", { name: "购物", exact: true }).click();
  await page.getByText("分到了「购物」。").waitFor();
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
  assert.match(await lines.nth(1).innerText(), /购物\n?.*按你的规则/s);
  // taken back: the other line is as it was
  await page.getByRole("button", { name: "撤销" }).click();
  await page.locator("button.line-head").nth(1).filter({ hasText: "外食" }).filter({ hasText: "按常见商户" }).waitFor();
  assert.doesNotMatch(await lines.nth(1).innerText(), /按你的规则/);
  // a note, found by the search, and kept only sealed
  await page.getByRole("textbox", { name: "备注", exact: true }).fill("coffee with Sam");
  await page.getByRole("button", { name: "存备注" }).click();
  await lines.first().filter({ hasText: "coffee with Sam" }).waitFor();
  await page.getByLabel("找一笔（描述或备注里的字）").fill("sam");
  await page.getByText("1 笔", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  const keptNotes = (await page.evaluate(STORED)) as Stored;
  assert.ok(!keptNotes.text.includes("coffee with Sam") && !keptNotes.text.includes("TIM HORTONS"), "a note or a line's words are kept in the clear");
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
  assert.equal(await page.locator(".editor .chips").count(), 0);
  await page.getByRole("button", { name: "不拆分了", exact: true }).click();
  await page.getByText("这一笔是你自己分的，规则不会改它。").waitFor();
  // Enter a line, find it by its invented words, remove it, undo, then remove it again.
  await page.getByRole("button", { name: "手记一笔", exact: true }).click();
  await page.locator("#entry-amount").fill("12.50");
  await page.locator("#entry-description").fill("INVENTED COMET NOTEBOOK");
  await page.locator("#entry-category").selectOption("shopping");
  await page.getByRole("button", { name: "存这一笔", exact: true }).click();
  await page.getByText("这一笔记好了。", { exact: true }).waitFor();
  await page.getByLabel("找一笔（描述或备注里的字）").fill("comet notebook");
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
  // ---- C27: a merchant named from one of its lines. The two TIM HORTONS lines here go by the dictionary's name, their
  // words under it; named by the person, both get the name, a search finds them by it, and undo takes it back;
  // named again, then the name removed (so nothing later sees a name of the person's).
  const searchBox = page.getByLabel("找一笔（描述或备注里的字）");
  await searchBox.fill("tim hortons");
  await page.getByText("2 笔", { exact: true }).waitFor();
  const timLines = lines.filter({ hasText: "TIM HORTONS" });
  assert.equal(await timLines.count(), 2);
  assert.match(await timLines.first().innerText(), /Tim Hortons[\s\S]*TIM HORTONS/);
  await timLines.first().click();
  const naming = page.locator(".editor .name-line");
  assert.equal(await naming.getByLabel("描述里有这些字的，都叫这个名字", { exact: true }).inputValue(), "TIM HORTONS");
  assert.equal(await naming.getByLabel("商户名", { exact: true }).inputValue(), "Tim Hortons");
  await naming.getByLabel("商户名", { exact: true }).fill("");
  await naming.getByRole("button", { name: "看看有几笔", exact: true }).click();
  await naming.getByText("名字和字都不能空着。", { exact: true }).waitFor();
  await naming.getByLabel("商户名", { exact: true }).fill("提姆咖啡");
  await naming.getByRole("button", { name: "看看有几笔", exact: true }).click();
  const willName = await naming.getByText(/^\d+ 笔会叫「提姆咖啡」。$/).innerText();
  const namedTim = Number(willName.split(" ")[0]);
  assert.ok(namedTim >= 2, willName);
  await naming.getByRole("button", { name: "就叫这个", exact: true }).click();
  await page.getByText(`${namedTim} 笔叫「提姆咖啡」了。`, { exact: true }).waitFor();
  const timNamed = lines.filter({ hasText: "提姆咖啡" }).filter({ hasText: "TIM HORTONS" });
  await timNamed.first().waitFor();
  assert.equal(await timNamed.count(), 2);
  await screen(page, "ledger-name");
  await searchBox.fill("提姆");
  await page.getByText("2 笔", { exact: true }).waitFor();
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await page.getByText("没有找到。", { exact: true }).waitFor();
  await searchBox.fill("tim hortons");
  await page.getByText("2 笔", { exact: true }).waitFor();
  assert.match(await timLines.first().innerText(), /Tim Hortons[\s\S]*TIM HORTONS/);
  if ((await timLines.first().getAttribute("aria-expanded")) !== "true") await timLines.first().click();
  await naming.getByLabel("商户名", { exact: true }).fill("提姆咖啡");
  await naming.getByRole("button", { name: "看看有几笔", exact: true }).click();
  await naming.getByRole("button", { name: "就叫这个", exact: true }).click();
  await page.getByText(`${namedTim} 笔叫「提姆咖啡」了。`, { exact: true }).waitFor();
  await page.getByRole("button", { name: "删掉「提姆咖啡」这个名字", exact: true }).click();
  await page.getByText("「提姆咖啡」这个名字删掉了。", { exact: true }).waitFor();
  assert.equal(await lines.filter({ hasText: "提姆咖啡" }).count(), 0);
  await searchBox.fill("");
  await page.getByText("已同步", { exact: true }).waitFor();
  // back: no step of the history left; every account's lines from the open vault
  await back(page);
  await title(page, "保险库打开了").waitFor();
  assert.equal(await page.evaluate("history.state"), null);
  await page.getByRole("button", { name: "流水", exact: true }).click();
  await title(page, "流水").waitFor();
  await page.getByText("31 笔", { exact: true }).waitFor();
  await page.goBack();
  await title(page, "保险库打开了").waitFor();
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
  await page.getByLabel("找一笔（描述或备注里的字）").fill("monthly fee");
  await lines.first().click();
  await page.getByRole("button", { name: "手续费和利息", exact: true }).click();
  await page.getByText("分到了「手续费和利息」。").waitFor();
  assert.equal(await page.getByText("已同步", { exact: true }).count(), 0, "(the change was to be made while the screen was still getting in step)");
  await back(page);
  await title(page, "保险库打开了").waitFor();
  await page.unroute("**/api/sync/pull", slowPull);
  await page.getByText("已同步", { exact: true }).waitFor();
  await account(page, /^Cedar 支票/);
  await title(page, "流水").waitFor();
  await page.getByLabel("找一笔（描述或备注里的字）").fill("monthly fee");
  await lines.first().filter({ hasText: "手续费和利息" }).filter({ hasText: "你分的" }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.goBack();
  await title(page, "保险库打开了").waitFor();

  // ---- the same statement imported on two devices before either sent it (C17): its lines are in the vault twice, the
  // transactions screen says so, takes the copies away (the two alike purchases of one file stay two), and puts them back
  const desks = await browser.newContext({ locale: "zh-CN", viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  const desk = await desks.newPage();
  watch(desk);
  await desk.goto(`${ORIGIN}/`);
  await desk.getByRole("link", { name: "用 changle.ca 账号登录" }).click();
  await title(desk, "打开你的账").waitFor();
  await desk.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await desk.getByRole("button", { name: "打开", exact: true }).click();
  await title(desk, "保险库打开了").waitFor();
  await desk.getByText("已同步", { exact: true }).waitFor();
  const importTwice = async (on: Page): Promise<void> => {
    await on.getByRole("button", { name: "导入账单" }).click();
    await on.setInputFiles("#statement-file", file("twice.csv", TWICE_CSV));
    await on.getByRole("heading", { name: "看一下再存" }).waitFor();
    await on.getByText("新的 3 笔，账户里已经有的 0 笔，可能重复的 0 笔。").waitFor();
    await on.getByRole("button", { name: "存进保险库（3 笔）" }).click();
  };
  // the desk cannot reach the server's copy of the vault for a while, and imports the statement meanwhile
  await desk.route("**/api/sync/**", (route) => route.abort());
  await importTwice(desk);
  await desk.getByText(/^存在这台设备上了，还没送到服务器/).waitFor();
  await desk.getByRole("button", { name: "好了" }).click();
  await title(desk, "保险库打开了").waitFor();
  // this device imports it too, and sends it
  await importTwice(page);
  await page.getByText("已经送到服务器，你别的设备上也会有。").waitFor();
  await page.getByRole("button", { name: "好了" }).click();
  await title(page, "保险库打开了").waitFor();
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
    (await page.locator(".panel li.list-sub").allInnerTexts()).map((line) => line.replace(/\s+/g, " ")).sort(),
    ["2026-11-10 · BAKERY ON MAIN · -$6.75", "2026-11-10 · BAKERY ON MAIN · -$6.75", "2026-11-12 · HARDWARE STORE · -$23.10"],
  );
  await screen(page, "ledger-twice");
  await page.getByRole("button", { name: "删掉这些重复的" }).click();
  await page.getByText("13 笔", { exact: true }).waitFor();
  assert.equal(await page.getByText(/笔重复了/).count(), 0);
  await page.getByLabel("找一笔（描述或备注里的字）").fill("bakery on main");
  await page.getByText("2 笔", { exact: true }).waitFor();
  await page.getByLabel("找一笔（描述或备注里的字）").fill("");
  await page.getByRole("button", { name: "撤销" }).click();
  await page.getByText("16 笔", { exact: true }).waitFor();
  await page.getByText("有 3 笔重复了：同一份账单导入了两次（比如两台设备都导入了）。").waitFor();
  await page.getByRole("button", { name: "删掉这些重复的" }).click();
  await page.getByText("13 笔", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  // C23: the dashboard is this device's current month, independent of the day the check is run.
  // Date alone is fixed; the security/timer checks above have already finished.
  await page.clock.setFixedTime(new Date("2026-11-28T12:00:00-08:00"));
  await page.goBack();
  await title(page, "保险库打开了").waitFor();
  await page.locator(".wallet-card").filter({ hasText: "Maple 支票" }).filter({ hasText: "13 笔交易" }).waitFor({ state: "attached" });
  // November's invented lines: 4.50 + 98.00 + 6.75 + 6.75 + 23.10; none is income.
  // The two equal bakery purchases stay two; the second imported copy of the statement was removed.
  const dashboardLive = async (english = false): Promise<void> => {
    assert.equal(await page.locator(".dashboard-amount").innerText(), "$139.10");
    assert.deepEqual(await page.locator(".dashboard-month .overview-totals dd").allInnerTexts(), ["$0.00", "-$139.10"]);
    await page.locator(".dashboard-insights").getByText(english ? "This month, spending exceeded money in by $139.10." : "这个月花的比进的多 $139.10。", { exact: true }).waitFor();
    assert.ok(await page.locator(".dashboard-insights li").count() <= 4);
    // (the wallet: the pace and the six months are pictures with words; where the money went is bars under their words)
    assert.equal(await page.locator(".chart-svg[role=img][aria-label]").count(), 2);
    const ring = page.locator(".spend-list .spend-row");
    assert.equal(await ring.count(), 1);
    assert.match(await ring.innerText(), english ? /Uncategorized\s+\$139\.10 · 100%/ : /未分类\s+\$139\.10 · 100%/);
    const november = page.locator(".chart-bars ~ details table tbody tr").filter({ hasText: english ? "November 2026" : "2026年11月" });
    // (folded under its line, the table's words are there, not drawn: read as text)
    assert.deepEqual(await november.locator("td").allTextContents(), ["$0.00", "$139.10", "-$139.10"]);
    assert.equal(await page.locator(".chart-bars ~ details table tbody tr").count(), 6);
  };
  await dashboardLive();
  await screen(page, "home-dashboard");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await dashboardLive(true);
  await screen(page, "home-dashboard-en");
  await page.getByRole("button", { name: "中文", exact: true }).click();
  // ---- C24: budgets. None yet: the dashboard says so and offers to set them.
  const budgetSection = page.locator(".dashboard-budgets");
  await budgetSection.getByText("还没有预算。", { exact: true }).waitFor();
  await budgetSection.getByRole("button", { name: "定预算", exact: true }).click();
  await title(page, "预算").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "budgets");
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.getByText("每类每月一个额度，从每月 1 号算起。", { exact: true }).waitFor();
  // October's one fee ($4.00, filed by hand above) over the three whole months before November: $1.33 a month.
  const feesRow = page.locator(".budget-row").filter({ hasText: "手续费和利息" });
  await feesRow.getByText("近三个月平均 $1.33", { exact: true }).waitFor();
  await feesRow.getByText("定预算", { exact: true }).waitFor();
  await feesRow.click();
  assert.equal(await feesRow.getAttribute("aria-expanded"), "true");
  await page.getByRole("button", { name: "用平均值 $1.33", exact: true }).click();
  assert.equal(await page.getByLabel("手续费和利息每月预算", { exact: true }).inputValue(), "1.33");
  await screen(page, "budget-edit");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await feesRow.getByText("每月 $1.33", { exact: true }).waitFor();
  assert.equal(await feesRow.getAttribute("aria-expanded"), "false");
  await page.getByText("已同步", { exact: true }).waitFor();
  // Eating out, among the other categories when it has no usual here. A wrong amount says why and writes nothing.
  const otherCategories = page.getByRole("button", { name: "显示其他分类", exact: true });
  if (await otherCategories.count()) await otherCategories.click();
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
  await diningRow.getByText("每月 $400.00", { exact: true }).waitFor();
  // the closed editor gives the focus back to its row
  await until(page, `document.activeElement?.classList.contains("budget-row") && document.activeElement.textContent.includes("外食")`, "the focus back on the row");
  await page.getByText("已同步", { exact: true }).waitFor();
  // changed; then the fee's budget removed (its row stays: it has a usual)
  await diningRow.click();
  assert.equal(await diningAmount.inputValue(), "400.00");
  await diningAmount.fill("300");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await diningRow.getByText("每月 $300.00", { exact: true }).waitFor();
  await feesRow.click();
  await page.getByRole("button", { name: "删掉这个预算", exact: true }).click();
  await feesRow.getByText("定预算", { exact: true }).waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  await screen(page, "budgets");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await title(page, "Budgets").waitFor();
  await page.locator(".budget-row").filter({ hasText: "Eating out" }).getByText("$300.00 a month", { exact: true }).waitFor();
  await page.locator(".budget-row").filter({ hasText: "Fees and interest" }).getByText("3-month average $1.33", { exact: true }).waitFor();
  await screen(page, "budgets-en");
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await page.goBack();
  await title(page, "保险库打开了").waitFor();
  // On the dashboard: nothing eaten out in November ($139.10 is all uncategorized), all of it left.
  const diningProgress = budgetSection.locator(".budget-progress-row").filter({ hasText: "外食" });
  await diningProgress.getByText("花了 $0.00，预算 $300.00", { exact: true }).waitFor();
  await diningProgress.getByText("还剩 $300.00", { exact: true }).waitFor();
  assert.equal(await budgetSection.locator(".budget-progress-row").count(), 1);
  await budgetSection.getByRole("button", { name: "改预算", exact: true }).waitFor();
  await screen(page, "home-budgets");
  // ---- C28: savings goals. None yet: the dashboard says so and offers to set one.
  const goalSection = page.locator(".dashboard-goals");
  await goalSection.getByText("还没有目标。", { exact: true }).waitFor();
  await goalSection.getByRole("button", { name: "定目标", exact: true }).click();
  await title(page, "目标").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "goals");
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.getByText("还没有目标。", { exact: true }).waitFor();
  const newGoal = page.getByRole("button", { name: "新目标", exact: true });
  await newGoal.click();
  assert.equal(await newGoal.getAttribute("aria-expanded"), "true");
  const goalName = page.getByLabel("叫它什么", { exact: true });
  const goalAmount = page.getByLabel("目标金额", { exact: true });
  // Cedar 支票's statement (bankV1) closes at $1,234.56 on October 31.
  await page.getByLabel("存在哪个账户", { exact: true }).selectOption({ label: "Cedar 支票 · CAD" });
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
  // (how much is saved, from the account's latest statement, before the amount to reach; the ring says the same: Goals.tsx)
  await tripRow.getByText(/^(存了 .+，目标 )?\$3,000\.00$/).waitFor();
  await tripRow.locator(".ring").waitFor();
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
  await page.getByRole("button", { name: "English", exact: true }).click();
  await title(page, "Goals").waitFor();
  await page.locator(".goal-row").filter({ hasText: "旅行基金" }).getByText("Cedar 支票 · by March 31, 2027", { exact: true }).waitFor();
  await page.getByRole("button", { name: "New goal", exact: true }).waitFor();
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await page.goBack();
  await title(page, "保险库打开了").waitFor();
  // On the dashboard: $1,234.56 of $2,000.00 as of October 31; $765.44 over the five month-ends to March 31 is $153.09 a month (rounded up).
  const goalWordsOn = async (english = false): Promise<void> => {
    const rows = goalSection.locator(".goal-progress-row");
    await rows.getByText(english ? "$1,234.56 saved of $2,000.00" : "存了 $1,234.56，目标 $2,000.00", { exact: true }).waitFor();
    assert.equal(await rows.count(), 1);
    assert.deepEqual(await rows.evaluateAll((all) => all.map((row) => [...row.querySelectorAll("p")].map((p) => p.textContent))), [english ? [
      "旅行基金", "$1,234.56 saved of $2,000.00", "As of the statement ending October 31", "$765.44 to go by March 31, 2027, about $153.09 a month",
    ] : [
      "旅行基金", "存了 $1,234.56，目标 $2,000.00", "截至 10 月 31 日的账单", "到 2027 年 3 月 31 日还差 $765.44，每月约 $153.09",
    ]]);
    assert.equal(await rows.getAttribute("class"), "goal-progress-row goal-plan");
    await goalSection.getByRole("button", { name: english ? "Change goals" : "改目标", exact: true }).waitFor();
  };
  await goalWordsOn();
  await screen(page, "home-goals");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await goalWordsOn(true);
  await page.getByRole("button", { name: "中文", exact: true }).click();
  // ---- C26: nothing exported yet, with lines in the vault: one quiet line under the month's panel, and a button to the
  // Privacy page; in English too
  const exportReminder = page.locator(".export-reminder");
  await exportReminder.getByText("还没导出过。口令和恢复码都忘了，谁也打不开这个保险库；导出一份放在自己的地方。", { exact: true }).waitFor();
  assert.equal(await exportReminder.count(), 1);
  assert.equal(await exportReminder.getByRole("button", { name: "导出", exact: true }).count(), 1);
  assert.ok((await exportReminder.getByRole("button", { name: "导出", exact: true }).boundingBox())!.height >= 44);
  assert.ok(await exportReminder.evaluate((el) => el.previousElementSibling?.classList.contains("wallet") === true), "right under the month's card");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await exportReminder.getByText("You have not exported yet. If the passphrase and the recovery code are both lost, nobody can open this vault: keep an export somewhere of your own.", { exact: true }).waitFor();
  await exportReminder.getByRole("button", { name: "Export", exact: true }).waitFor();
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await screen(page, "home-export-reminder");
  // the button goes to the Privacy page
  await exportReminder.getByRole("button", { name: "导出", exact: true }).click();
  await title(page, "隐私和数据").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "privacy");
  // on a phone's bar, "more" is the current place while one of the places it opens is open (Nav.tsx)
  assert.equal(await page.locator(".nav .nav-more").getAttribute("aria-current"), "true");
  assert.equal(await page.locator(".nav [aria-current]").count(), 2, "more on the bar, privacy on the rail (each hidden in turn)");
  await page.goBack();
  await title(page, "保险库打开了").waitFor();

  // ---- C18: the overview reads the same vault without changing it. November is the latest month (LATER_CSV and
  // TWICE_CSV); October's fees are the one MONTHLY FEE of -$4.00 in bankV1(), initially dictionary-filed,
  // then confirmed by hand above in Cedar 支票.
  // The other imports have no fees category or rules. Undo removed the offered TIM HORTONS rule and the manual line.
  const beforeOverview = times("sync/push");
  await place(page, "看板");
  await title(page, "看板").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "overview");
  await page.getByText("已同步", { exact: true }).waitFor();
  const overviewMonth = page.getByLabel("月份", { exact: true });
  assert.equal(await overviewMonth.inputValue(), "2026-11");
  assert.equal(await overviewMonth.locator("option:checked").innerText(), "2026年11月");
  await overviewMonth.selectOption("2026-10");
  assert.equal(await overviewMonth.locator("option:checked").innerText(), "2026年10月");
  // the month's spending leads, against the month before; the months can be stepped through one at a time
  await page.locator(".overview-hero").getByText(/^比上个月(多|少)花 \$[\d,]+\.\d\d$/).waitFor();
  await page.getByRole("button", { name: "上个月", exact: true }).click();
  assert.equal(await overviewMonth.inputValue(), "2026-09");
  await page.getByRole("button", { name: "下个月", exact: true }).click();
  assert.equal(await overviewMonth.inputValue(), "2026-10");
  const feeShare = page.locator(".overview-share").filter({ hasText: "手续费和利息" });
  assert.match(await feeShare.innerText(), /(^|[^+\-$])\$4\.00 · /); // how much, with no plus sign
  const flow = page.getByRole("table", { name: "这几个月", exact: true });
  await flow.waitFor();
  await flow.getByRole("rowheader", { name: "2026年10月", exact: true }).waitFor();
  // Language changes keep the selected month; UTC month formatting cannot shift it to the previous day locally.
  await page.getByRole("button", { name: "English", exact: true }).click();
  assert.equal(await page.getByLabel("Month", { exact: true }).locator("option:checked").innerText(), "October 2026");
  await page.getByRole("table", { name: "Month by month", exact: true }).waitFor();
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await screen(page, "overview"); // also runs axe and the 390px overflow check
  assert.equal(times("sync/push"), beforeOverview, "viewing the overview must not change any records");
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
  await page.getByText(/^有 \d+ 天一分没花/).waitFor();
  await screen(page, "review");
  await page.getByRole("button", { name: "好了", exact: true }).click();
  await title(page, "看板").waitFor();
  assert.equal(await page.getByRole("button", { name: /的小结$/ }).count(), 0, "the month still going offers a review");
  assert.equal(times("sync/push"), beforeOverview, "reading a month's review must not change any records");
  // ---- C31: the year's report, from the overview's button. Its figures are the overview's, month by month.
  await overviewMonth.selectOption("2026-11"); // (the months shown run up to the one chosen)
  await flow.getByRole("rowheader", { name: "2026年11月", exact: true }).waitFor();
  // every month the overview shows, by its number: [money in, money out]
  const flowRows = await flow.locator("tbody tr").evaluateAll((rows) => rows.map((row) => [...row.children].map((cell) => (cell as HTMLElement).innerText)));
  const flowByMonth = new Map(flowRows.map(([month, money, spent]) => [Number(/(\d+)月/.exec(month!)![1]), [money!, spent!]]));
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
  const yearTable = page.getByRole("table", { name: "2026 年 · CAD", exact: true });
  await yearTable.waitFor();
  assert.deepEqual(await yearTable.locator("thead th").allInnerTexts(), ["分类", ...Array.from({ length: 12 }, (_, i) => `${i + 1}月`), "全年"]);
  // money in, out and left over first; then income by category, then spending by category
  const reportRow = (name: string) => yearTable.locator("tr").filter({ has: page.getByRole("rowheader", { name, exact: true }) }).locator("td");
  assert.deepEqual((await yearTable.locator("tbody tr th").allInnerTexts()).slice(0, 4), ["收入", "支出", "结余", "收入，按分类"]);
  const dollars = (text: string): number => Math.round(Number(text.replace(/[$,+]/g, "").replace("−", "-")) * 100);
  const yearIn = await reportRow("收入").allInnerTexts(), yearOut = await reportRow("支出").allInnerTexts();
  assert.equal(yearIn.length, 13);
  for (const [month, [money, spent]] of flowByMonth) assert.deepEqual([yearIn[month - 1], yearOut[month - 1]], [money, spent], `month ${month}: the overview's figures`);
  assert.deepEqual([yearIn[11], yearOut[11]], ["$0.00", "$0.00"]); // (nothing in December yet)
  for (const row of [yearIn, yearOut]) assert.equal(dollars(row[12]!), row.slice(0, 12).reduce((sum, cell) => sum + dollars(cell), 0), "the year is the sum of its months");
  assert.equal((await reportRow("手续费和利息").allInnerTexts())[9], "$4.00");
  // the year at a glance above the table: the same totals, and the month most was spent in is the table's
  const glance = page.locator(".report-currency .glance").first();
  assert.deepEqual((await glance.locator(".glance-totals dd").allInnerTexts()).slice(0, 2), [yearIn[12], yearOut[12]]);
  const mostMonth = yearOut.slice(0, 12).reduce((best, cell, i, all) => (dollars(cell) > dollars(all[best]!) ? i : best), 0);
  await glance.getByText(new RegExp(`^花得最多：${mostMonth + 1}月，${yearOut[mostMonth]!.replace(/[$.]/g, "\\$&")}$`)).waitFor();
  await glance.getByText(/^最大的一类：.+，占支出的 \d+%$/).waitFor();
  await page.locator(".report-about summary").getByText("这张表怎么算", { exact: true }).click(); // (the method is folded under its question)
  await page.getByText("自己账户之间转的钱不算收入和支出", { exact: false }).waitFor(); // words that describe, and no advice
  // the table is wider than the phone: it scrolls in its panel (screen() checks the page does not)
  assert.ok(await page.locator(".report-wrap").first().evaluate((el) => el.scrollWidth > el.clientWidth), "the table scrolls inside its panel");
  // C34: only a past month with lines opens its review; November is still going, December is ahead.
  const octoberReview = yearTable.getByRole("button", { name: "看 10月的小结", exact: true });
  assert.ok((await octoberReview.boundingBox())!.height >= 44);
  for (const i of [0, 10, 11]) assert.equal(await yearTable.locator("thead th").nth(i + 1).getByRole("button").count(), 0);
  await octoberReview.click();
  await title(page, "月度小结").waitFor();
  assert.equal(await page.getByLabel("月份", { exact: true }).inputValue(), "2026-10");
  // The cover's accessible title names the month that was pressed, including its year.
  await page.getByRole("article", { name: "2026年10月", exact: true }).waitFor();
  await screen(page, "report-month-review");
  await page.getByRole("button", { name: "好了", exact: true }).click();
  await title(page, "年度报告").waitFor();
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "report");
  assert.equal(times("sync/push"), beforeOverview, "opening a review from the report changes no records");
  // printed, the page is the table alone
  await page.emulateMedia({ media: "print" });
  assert.equal(await yearTable.getByRole("button").count(), 0, "printed month headings are plain text");
  assert.equal(await yearTable.locator("thead th").nth(10).innerText(), "10月");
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
  assert.equal(reportRows[2]![15], (dollars(yearOut[12]!) / 100).toFixed(2));
  assert.ok(reportRows.some((row) => row[1] === "支出" && row[2] === "手续费和利息" && row[12] === "4.00"));
  for (let tries = 0; times("sync/push") === beforeOverview; tries++) {
    assert.ok(tries < 200, "never: the record of the report's export was sent");
    await new Promise((done) => setTimeout(done, 50));
  }
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await title(page, "Year report").waitFor();
  const yearTableEn = page.getByRole("table", { name: "2026 · CAD", exact: true });
  await yearTableEn.getByRole("button", { name: "See Oct in review", exact: true }).waitFor();
  assert.deepEqual(await yearTableEn.locator("thead th").allInnerTexts(), ["Category", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Year"]);
  assert.deepEqual((await yearTableEn.locator("tbody tr th").allInnerTexts()).slice(0, 4), ["Money in", "Money out", "Left over", "Money in, by category"]);
  await yearTableEn.getByRole("rowheader", { name: "Fees and interest", exact: true }).waitFor();
  await page.getByRole("button", { name: "Export this year (CSV)", exact: true }).waitFor();
  await screen(page, "report-en");
  const reportEnComing = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export this year (CSV)", exact: true }).click();
  const reportEnRows = readReportCsv(await readReport((await (await reportEnComing).path())!, "utf8"));
  assert.deepEqual([reportEnRows[0]![0], reportEnRows[0]![15], reportEnRows[1]![2]], ["Currency", "Year", "Money in"]);
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await page.getByText("已同步", { exact: true }).waitFor();
  await page.goBack();
  await title(page, "看板").waitFor();
  await page.goBack();
  await title(page, "保险库打开了").waitFor();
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
  for (const [name, n] of [["账户", 4], ["交易", 34], ["其中你手记的", 0], ["导入记录", 9], ["规则", 0], ["商户名", 0]] as const) {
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
  assert.ok(csvRows.some((row) => row[0] === "2026-10-01" && row[1] === "Maple 支票" && row[2] === "CAFE MAPLE" && row[4] === "-4.50" && row[5] === "CAD" && row[11] === "导入"));
  assert.ok(csvRows.some((row) => row[8] === "coffee with Sam"));
  const jsonComing = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出分类、规则、预算和目标（JSON）", exact: true }).click();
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
  // each export is a record of the vault now (C26): it is sent with the rest, and the files are still made as before
  for (let tries = 0; times("sync/push") === settledPushes; tries++) {
    assert.ok(tries < 200, "never: the records of the exports were sent");
    await new Promise((done) => setTimeout(done, 50));
  }
  const cedarImport = page.locator(".privacy-import").filter({ has: page.getByText("Cedar 支票", { exact: true }) });
  await cedarImport.getByText("11 笔交易", { exact: true }).waitFor();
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
  await page.getByRole("button", { name: "English", exact: true }).click();
  await title(page, "Privacy and data").waitFor();
  await page.getByText("AI: off. MoneyLens does not send any of your data to an AI.", { exact: true }).waitFor();
  assert.equal(await privacyCount("Transactions").innerText(), "34");
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await screen(page, "privacy"); // axe, 390px overflow and screenshot, as for every screen
  // C30: both exports on Privacy put their lines on Devices and activity, in zh and en
  await back(page);
  await title(page, "保险库打开了").waitFor();
  await place(page, "设备和记录");
  await title(page, "设备和记录").waitFor();
  await page.getByText("导出了交易（CSV）", { exact: true }).first().waitFor();
  await page.getByText("导出了分类、规则、预算和目标（JSON）", { exact: true }).first().waitFor();
  await screen(page, "devices-exported");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await title(page, "Devices and activity").waitFor();
  await page.getByText("Exported the transactions (CSV)", { exact: true }).first().waitFor();
  await page.getByText("Exported categories, rules, budgets and goals (JSON)", { exact: true }).first().waitFor();
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await back(page);
  await title(page, "保险库打开了").waitFor();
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
  assert.ok((await page.getByRole("button", { name: "导出分类、规则、预算和目标（JSON）", exact: true }).boundingBox())!.height >= 48);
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
  await title(page, "保险库打开了").waitFor();
  // exported, so the line is gone from the dashboard
  await page.getByText("已同步", { exact: true }).waitFor();
  assert.equal(await page.locator(".export-reminder").count(), 0, "after an export the reminder is gone");
  assert.equal(await page.getByText("还没导出过。", { exact: false }).count(), 0);
  assert.equal(await page.evaluate("history.state"), null);

  // ---- VAULT-7: a new passphrase, then a new recovery code. Each asks for a secret again, even with the vault open;
  // a wrong one is a wrong try; after the change, the old passphrase opens nothing and the new one opens the vault.
  await place(page, "隐私和数据");
  await title(page, "隐私和数据").waitFor();
  await page.getByRole("button", { name: "换口令", exact: true }).click();
  await title(page, "换口令").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "passphrase");
  await page.getByLabel("现在的口令", { exact: true }).fill(WRONG);
  await page.getByLabel("新口令", { exact: true }).fill(NEXT_PASSPHRASE);
  await page.getByLabel("再输一遍", { exact: true }).fill(NEXT_PASSPHRASE);
  await page.getByRole("button", { name: "换口令", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "口令不对。" }).waitFor();
  await screen(page, "secrets-wrong");
  // the change and the question asked after it get no answer: the screen says it does not know, keeps the same change
  // (the fields stay as they were), and sends that one again (the review of this slice, finding 1; a change done before
  // whose answer was lost is settled the same way: door-replace.test.ts)
  await page.route("**/api/vault/replace", async (route) => {
    await page.route("**/api/vault/way", (way) => way.abort());
    await route.abort();
  });
  await page.getByLabel("现在的口令", { exact: true }).fill(PASSPHRASE);
  await page.getByRole("button", { name: "换口令", exact: true }).click();
  await page.getByText("没收到服务器的回音，不知道换成了没有。再试一次就清楚了：已经换了的，不会再换一次。", { exact: true }).waitFor();
  await page.unroute("**/api/vault/replace");
  await page.unroute("**/api/vault/way");
  assert.equal(await page.getByLabel("现在的口令", { exact: true }).isDisabled(), true, "the same change is sent again, not a new one");
  await page.getByRole("button", { name: "再试一次", exact: true }).click();
  await page.getByText("口令换好了。下次用新口令打开；别的设备也要用新口令重新打开。", { exact: true }).waitFor();
  await screen(page, "secrets-passphrase-done");
  await page.getByRole("button", { name: "好了", exact: true }).click();
  await title(page, "隐私和数据").waitFor();
  await page.getByRole("button", { name: "换一个恢复码", exact: true }).click();
  await title(page, "换一个恢复码").waitFor();
  await page.getByLabel("现在的口令", { exact: true }).fill(NEXT_PASSPHRASE);
  await page.getByRole("button", { name: "做一个新恢复码", exact: true }).click();
  await title(page, "把恢复码抄下来").waitFor();
  const freshCode = (await page.locator(".code span").allInnerTexts()).join("-");
  assert.match(freshCode, /^[0-9A-Z]{4}(-[0-9A-Z]{2,4})+$/);
  assert.notEqual(freshCode, code);
  assert.ok(await page.getByRole("button", { name: "换成这个恢复码", exact: true }).isDisabled(), "not before it is written down");
  await screen(page, "secrets-code-shown");
  await page.getByLabel("我已经把恢复码抄下来，放在安全的地方了", { exact: true }).check();
  await page.getByRole("button", { name: "换成这个恢复码", exact: true }).click();
  await page.getByText("新恢复码换好了，旧的再也打不开保险库。别的设备要重新打开保险库。", { exact: true }).waitFor();
  await back(page);
  await title(page, "隐私和数据").waitFor();
  await back(page);
  await title(page, "保险库打开了").waitFor();
  // both changes are lines of the record, shown apart
  await place(page, "设备和记录");
  await page.getByText("换了口令", { exact: true }).first().waitFor();
  await page.getByText("换了恢复码", { exact: true }).first().waitFor();
  await back(page);
  await title(page, "保险库打开了").waitFor();
  await place(page, "锁上");
  await title(page, "打开你的账").waitFor();
  await page.getByLabel("口令", { exact: true }).fill(PASSPHRASE);
  await page.getByRole("button", { name: "打开", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "口令不对。" }).waitFor();
  // the old passphrase: the screen says when the passphrase was changed, and where to see by which device
  await page.getByText(/^口令在 .+ 换过。如果你输的是换之前的口令，请用新口令/).waitFor();
  await screen(page, "open-passphrase-changed");
  await page.getByRole("button", { name: "忘了口令？用恢复码" }).click();
  // (the old code's turn is in door-replace.test.ts: a wrong try more here would crowd the hour's count)
  await page.getByLabel("恢复码", { exact: true }).fill(freshCode);
  await page.getByRole("button", { name: "打开", exact: true }).click();
  await title(page, "保险库打开了").waitFor();

  // ---- passkeys (ARCH-7; assessment 1.21): one added with the passphrase, the vault opened with it, then taken away.
  // A virtual authenticator in this Chrome stands in for Face ID: it keeps the passkey, checks the person, gives its PRF.
  const authenticator = await page.context().newCDPSession(page);
  await authenticator.send("WebAuthn.enable");
  const { authenticatorId } = await authenticator.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", ctap2Version: "ctap2_1", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, hasPrf: true, automaticPresenceSimulation: true },
  });
  await place(page, "隐私和数据");
  await title(page, "隐私和数据").waitFor();
  await page.getByRole("button", { name: "通行密钥", exact: true }).click();
  await title(page, "通行密钥").waitFor();
  assert.equal(await page.evaluate("history.state?.moneylens"), "passkeys");
  await page.getByText("还没有通行密钥。", { exact: true }).waitFor();
  const emptyPasskeys = page.locator(".passkeys-empty");
  await emptyPasskeys.getByText("在这台设备上，用面容 ID、指纹或 Windows Hello 打开保险库。", { exact: true }).waitFor();
  await emptyPasskeys.getByText("换到新设备，仍用口令或恢复码打开保险库。", { exact: true }).waitFor();
  assert.equal(await emptyPasskeys.locator(".swatch").getAttribute("aria-hidden"), "true");
  await screen(page, "passkeys-none");
  await page.getByRole("button", { name: "加一个通行密钥", exact: true }).click();
  await title(page, "加一个通行密钥").waitFor();
  // first the passphrase, even with the vault open (a wrong one is a wrong try: tests/passkeys.test.ts)
  await page.getByLabel("现在的口令", { exact: true }).fill(NEXT_PASSPHRASE);
  await page.getByRole("button", { name: "继续", exact: true }).click();
  await page.getByRole("button", { name: "加上通行密钥", exact: true }).waitFor();
  await screen(page, "passkey-make");
  await page.getByRole("button", { name: "加上通行密钥", exact: true }).click();
  await page.getByText("加上了。下次打开保险库，点「用通行密钥打开」就行。", { exact: true }).waitFor();
  assert.equal((await authenticator.send("WebAuthn.getCredentials", { authenticatorId })).credentials.length, 1, "the passkey is kept by the authenticator");
  await page.locator(".passkey-list .list-item").filter({ hasText: "加的" }).waitFor();
  await screen(page, "passkeys-one");
  await back(page);
  await title(page, "隐私和数据").waitFor();
  // a new recovery code leaves the passkeys as they were: the screen says so, with the way to them (whoever knew the old
  // secret may have added one of their own; the review of this slice, finding 1)
  await page.getByRole("button", { name: "换一个恢复码", exact: true }).click();
  await title(page, "换一个恢复码").waitFor();
  await page.getByLabel("现在的口令", { exact: true }).fill(NEXT_PASSPHRASE);
  await page.getByRole("button", { name: "做一个新恢复码", exact: true }).click();
  await title(page, "把恢复码抄下来").waitFor();
  await page.getByLabel("我已经把恢复码抄下来，放在安全的地方了", { exact: true }).check();
  await page.getByRole("button", { name: "换成这个恢复码", exact: true }).click();
  await page.getByText("保险库还有 1 个通行密钥，换口令和恢复码不会动它们。有你不认识的，就去删掉。", { exact: true }).waitFor();
  await screen(page, "secrets-passkeys-kept");
  await page.getByRole("button", { name: "看看通行密钥", exact: true }).click();
  await title(page, "通行密钥").waitFor();
  await page.locator(".passkey-list .list-item").first().waitFor();
  // (in the place of the screen it came from: back is Privacy and data)
  await back(page);
  await title(page, "隐私和数据").waitFor();
  await back(page);
  await title(page, "保险库打开了").waitFor();
  await place(page, "设备和记录");
  await page.getByText("加了一个通行密钥", { exact: true }).first().waitFor();
  await back(page);
  await title(page, "保险库打开了").waitFor();
  // locked: the passkey comes first, and opens the vault without the passphrase
  await place(page, "锁上");
  await title(page, "打开你的账").waitFor();
  await page.getByText("用通行密钥打开，或者输入口令。", { exact: true }).waitFor();
  await screen(page, "open-passkey");
  await page.getByRole("button", { name: "用通行密钥打开", exact: true }).click();
  await title(page, "保险库打开了").waitFor();
  // taken away, with the passphrase: the authenticator is told to forget it where the browser can, and it opens nothing
  await place(page, "隐私和数据");
  await page.getByRole("button", { name: "通行密钥", exact: true }).click();
  await title(page, "通行密钥").waitFor();
  await page.getByRole("button", { name: "删掉", exact: true }).click();
  await title(page, "删掉通行密钥").waitFor();
  await page.getByLabel("现在的口令", { exact: true }).fill(NEXT_PASSPHRASE);
  await page.getByRole("button", { name: "删掉这个通行密钥", exact: true }).click();
  await page.getByText("删掉了。别的设备要重新打开保险库。", { exact: true }).waitFor();
  await page.getByText("还没有通行密钥。", { exact: true }).waitFor();
  await back(page);
  await title(page, "隐私和数据").waitFor();
  await back(page);
  await title(page, "保险库打开了").waitFor();
  await place(page, "锁上");
  await title(page, "打开你的账").waitFor();
  assert.equal(await page.getByRole("button", { name: "用通行密钥打开", exact: true }).count(), 0, "a vault without passkeys asks for the passphrase alone");
  await authenticator.send("WebAuthn.removeVirtualAuthenticator", { authenticatorId });
  await authenticator.detach();

  // ---- English, all the way in
  await page.getByRole("button", { name: "English" }).click();
  await title(page, "Open your records").waitFor();
  await page.getByLabel("Passphrase", { exact: true }).fill(WRONG);
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "That's not the passphrase." }).waitFor();
  await page.getByLabel("Passphrase", { exact: true }).fill(NEXT_PASSPHRASE);
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await title(page, "Your vault is open").waitFor();
  await page.getByText("Synced", { exact: true }).waitFor();
  await screen(page, "open-en");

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
  await title(page, "Bank statements, turned into a ledger you can read").waitFor();
  await page.getByText("You're signed out.").waitFor();
  assert.equal((await standing(page)).status, 401);
  await page.reload();
  await title(page, "Bank statements, turned into a ledger you can read").waitFor();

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
  // and nothing went wrong on the page but the answers it was meant to get: signed out (401), a wrong passphrase (422), not invited (403), told to slow down (429), a vault no longer open (423), a vault gone (404, the answers made here), the requests cut off on purpose, and the worker from a blob refused by the policy's own line for workers (without it, a worker falls back to script-src, which would refuse it too)
  const expected = [/status of 401 \(/, /status of 422 \(/, /status of 403 \(/, /status of 429 \(/, /status of 423 \(/, /status of 404 \(/, /net::ERR_FAILED/, /Creating a worker from 'blob:[^']*' violates the following Content Security Policy directive: "worker-src 'self'"/];
  assert.deepEqual(errors.filter((line) => !expected.some((known) => known.test(line))), []);
  for (const known of expected) assert.ok(errors.some((line) => known.test(line)), `nothing matched ${known}`);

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
    const noticeZh = "账都是编的，只存在这个页面里：关掉或刷新就没了，什么都不会送到服务器。";
    const noticeEn = "Invented money, kept only in this page: close or reload it and it is gone. Nothing goes to the server.";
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
    await title(demo, "保险库打开了").waitFor();
    await banner();
    const homeAccounts = demo.locator(".wallet-card-face");
    assert.equal(await homeAccounts.count(), 3);
    const initialAccounts = await homeAccounts.allTextContents();
    assert.ok(initialAccounts.every((s) => s.includes("CAD") && /\d+/.test(s)));
    for (const name of ["Demo chequing", "Demo credit card", "Demo savings"]) assert.ok(initialAccounts.some((s) => s.includes(name)));
    // C23: the demo uses the same dashboard. Transfers are excluded; the split, refund and duplicate
    // shopping line all contribute their actual net amounts. The numbers below come from fillDemo's fixtures.
    const dashboardDemo = async (english = false): Promise<void> => {
      assert.equal(await demo.locator(".dashboard-amount").innerText(), "$2,221.83");
      assert.deepEqual(await demo.locator(".dashboard-month .overview-totals dd").allInnerTexts(), ["$4,902.35", "+$2,680.52"]);
      await demo.locator(".dashboard-insights").getByText(english ? "This month, money in exceeded spending by $2,680.52." : "这个月进的比花的多 $2,680.52。", { exact: true }).waitFor();
      assert.ok(await demo.locator(".dashboard-insights li").count() <= 4);
      assert.equal(await demo.locator(".chart-svg[role=img][aria-label]").count(), 2);
      // (the home shows the six that took the most; the overview, every one)
      const ring = demo.locator(".spend-list .spend-row");
      assert.equal(await ring.count(), 6);
      assert.match(await ring.filter({ hasText: english ? "Housing" : "住房" }).innerText(), /\$1,750\.00 · 79%/);
      assert.match(await ring.filter({ hasText: english ? "Groceries" : "买菜" }).innerText(), /\$182\.60 · 8%/);
      assert.match(await ring.filter({ hasText: english ? "Shopping" : "购物" }).innerText(), /\$37\.00 · 2%/);
      assert.equal(await ring.filter({ hasText: english ? "Eating out" : "外食" }).count(), 0);
      assert.equal(await demo.locator(".chart-bars ~ details table tbody tr").count(), 6);
      // the front card's line is a slider over the days so far: its value says both months' figures by the day it stands on
      const line = demo.locator(".wallet-front .month-line");
      assert.equal(await line.getAttribute("role"), "slider");
      assert.equal(await line.getAttribute("aria-valuetext"), english ? "November 28: $2,221.83 so far this month; $2,060.87 by the same day last month" : "11 月 28 日：这个月累计 $2,221.83，上个月同一天 $2,060.87");
      await demo.getByText(english ? "See daily amounts" : "查看每日金额", { exact: true }).click();
      const daily = demo.locator(".chart-details tbody tr").filter({ has: demo.getByRole("rowheader", { name: "28", exact: true }) });
      assert.deepEqual(await daily.locator("td").allInnerTexts(), ["$2,221.83", "$2,060.87"]);
      await demo.getByText(english ? "See daily amounts" : "查看每日金额", { exact: true }).click();
      // C24: the demo's three budgets from its own usual months: rent's at 80% (over all month), groceries' at 100%
      // (over by the 28th), utilities' at 120% (within).
      const budgetRows = demo.locator(".dashboard-budgets .budget-progress-row");
      assert.equal(await budgetRows.count(), 3);
      const budgetWords = await budgetRows.evaluateAll((rows) => rows.map((row) => [...row.querySelectorAll("p")].map((p) => p.textContent)));
      assert.deepEqual(budgetWords, english ? [
        ["$1,750.00 of $1,400.00", "$350.00 over"], ["$182.60 of $149.00", "$33.60 over"], ["$73.00 of $76.00", "$3.00 left"],
      ] : [
        ["花了 $1,750.00，预算 $1,400.00", "超出 $350.00"], ["花了 $182.60，预算 $149.00", "超出 $33.60"], ["花了 $73.00，预算 $76.00", "还剩 $3.00"],
      ]);
      assert.deepEqual(await budgetRows.evaluateAll((rows) => rows.map((row) => row.className)), ["budget-progress-row budget-over", "budget-progress-row budget-over", "budget-progress-row budget-within"]);
      // C28: the demo's one goal, on its savings account: $14,113.05 of $20,000.00 as of its statement ending
      // November 28; $5,886.95 over the eight months (the last one in part) to June 30 is $735.87 a month (rounded up).
      const goalRows = demo.locator(".dashboard-goals .goal-progress-row");
      await goalRows.getByText(english ? "$14,113.05 saved of $20,000.00" : "存了 $14,113.05，目标 $20,000.00", { exact: true }).waitFor();
      assert.equal(await goalRows.count(), 1);
      assert.deepEqual(await goalRows.evaluateAll((rows) => rows.map((row) => [...row.querySelectorAll("p")].map((p) => p.textContent))), [english ? [
        "应急备用金 · Emergency fund", "$14,113.05 saved of $20,000.00", "As of the statement ending November 28", "$5,886.95 to go by June 30, 2027, about $735.87 a month",
      ] : [
        "应急备用金 · Emergency fund", "存了 $14,113.05，目标 $20,000.00", "截至 11 月 28 日的账单", "到 2027 年 6 月 30 日还差 $5,886.95，每月约 $735.87",
      ]]);
    };
    await dashboardDemo();
    // run along the line with the keys: the card says the day and what had gone out by it, against last month; Escape
    // and leaving it bring today back
    const running = demo.locator(".wallet-front .month-line");
    await running.focus();
    await demo.keyboard.press("Home");
    assert.equal(await running.getAttribute("aria-valuenow"), "1");
    assert.equal(await demo.locator(".wallet-front .wallet-label").innerText(), "到 11 月 1 日");
    assert.equal(await demo.locator(".dashboard-amount").innerText(), "$1,964.98");
    assert.equal(await demo.locator(".wallet-front .wallet-ahead").innerText(), "比上个月这时候多花 $127.00");
    await demo.keyboard.press("ArrowRight");
    assert.equal(await running.getAttribute("aria-valuenow"), "2");
    await demo.keyboard.press("Escape");
    assert.equal(await demo.locator(".dashboard-amount").innerText(), "$2,221.83");
    assert.equal(await demo.locator(".wallet-front .wallet-label").innerText(), "支出");
    await running.blur();
    await screen(demo, "demo");
    // the wallet fanned out: the rest of the home set aside (inert) and still within the contrast rules; Escape folds it
    await demo.locator(".wallet-toggle").click();
    await until(demo, 'document.querySelector(".dash-side")?.hasAttribute("inert") === true', "the rest of the home set aside");
    await screen(demo, "demo-wallet-open");
    await demo.keyboard.press("Escape");
    await until(demo, 'document.querySelector(".wallet-toggle")?.getAttribute("aria-expanded") === "false"', "the wallet folds on Escape");
    // (folded, only the stack's own cards are out of reach: the rest of the home is back)
    assert.equal(await demo.locator(".dash-side[inert], .dash-main > [inert]").count(), 0);
    await demo.getByRole("button", { name: "English", exact: true }).click();
    await banner(true);
    await dashboardDemo(true);
    await screen(demo, "demo-en");
    await demo.getByRole("button", { name: "中文", exact: true }).click();
    // C28: the demo's goals screen, a layer of its own that the phone's Back closes
    await demo.locator(".dashboard-goals").getByRole("button", { name: "改目标", exact: true }).click();
    await title(demo, "目标").waitFor();
    await demo.locator(".goal-row").filter({ hasText: "应急备用金" }).getByText("存了 $14,113.05，目标 $20,000.00", { exact: true }).waitFor();
    await screen(demo, "demo-goals");
    await banner();
    await demo.goBack();
    await title(demo, "保险库打开了").waitFor();
    assert.equal(demo.url(), ORIGIN + "/demo");
    // An account opens the real ledger, and the phone's Back returns at the same address.
    await demo.locator(".wallet-toggle").click();
    await homeAccounts.first().click();
    await title(demo, "流水").waitFor();
    await until(demo, 'document.querySelector("#ledger-account")?.value !== ""', "demo account selected");
    await banner();
    await demo.goBack();
    await title(demo, "保险库打开了").waitFor();
    assert.equal(demo.url(), ORIGIN + "/demo");
    await place(demo, "看板");
    await demo.getByLabel("月份", { exact: true }).waitFor();
    await until(demo, 'document.querySelector("#overview-month")?.value === "2026-11"', "demo month");
    await demo.getByText(/RUFFLECLOUD/i).waitFor();
    await demo.getByText(/BELLFERN/i).waitFor();
    await demo.getByText(/MOSSPARCEL/i).waitFor();
    await demo.getByText(/每年 ·/).waitFor();
    await banner();
    await screen(demo, "demo-overview");
    // October told: its cover against September, its budgets as they are set now, what is paid on a schedule
    await demo.getByLabel("月份", { exact: true }).selectOption("2026-10");
    await demo.getByRole("button", { name: "看 10 月的小结", exact: true }).click();
    await title(demo, "月度小结").waitFor();
    await demo.locator(".review-cover").getByText(/^比 9 月(多|少)花 \$[\d,]+\.\d\d$/).waitFor();
    await demo.getByText(/^\d+ 个预算，守住了 \d+ 个。$/).waitFor();
    await demo.getByRole("heading", { name: "定期扣的钱", exact: true }).waitFor();
    await banner();
    await screen(demo, "demo-review");
    await demo.goBack();
    await title(demo, "看板").waitFor();
    // C31: the demo's report, a layer of its own; its year-old line makes a second year to choose
    await demo.getByRole("button", { name: "年度报告", exact: true }).click();
    await title(demo, "年度报告").waitFor();
    const demoYear = demo.getByLabel("年份", { exact: true });
    await until(demo, 'document.querySelector("#report-year")?.value === "2026"', "demo report year");
    assert.deepEqual(await demoYear.locator("option").allInnerTexts(), ["2026", "2025"]);
    await demoYear.selectOption("2025");
    const demoTable = demo.getByRole("table", { name: "2025 年 · CAD", exact: true });
    await demoTable.waitFor();
    assert.equal(await demoTable.locator("thead").getByRole("button").count(), 0, "the demo's months stay plain text");
    assert.deepEqual(await demoTable.locator("tr").filter({ has: demo.getByRole("rowheader", { name: "订阅", exact: true }) }).locator("td").allInnerTexts(), [...Array(10).fill("$0.00"), "$72.00", "$0.00", "$72.00"]);
    assert.deepEqual(await demoTable.locator("tr").filter({ has: demo.getByRole("rowheader", { name: "支出", exact: true }) }).locator("td").allInnerTexts(), [...Array(10).fill("$0.00"), "$72.00", "$0.00", "$72.00"]);
    await demoTable.getByText("这一年没有。", { exact: true }).waitFor(); // (no income in 2025)
    await banner();
    await screen(demo, "demo-report");
    await demo.goBack();
    await title(demo, "看板").waitFor();
    await demo.goBack();
    await demo.getByRole("button", { name: "流水", exact: true }).click();
    await demo.getByRole("button", { name: "看看重复的", exact: true }).waitFor();
    await demo.getByText("你拆分的", { exact: true }).waitFor();
    await banner();
    await demo.getByRole("button", { name: "看看重复的", exact: true }).click();
    await demo.getByRole("button", { name: "删掉这些重复的", exact: true }).click();
    await until(demo, 'Array.from(document.querySelectorAll("button")).every((b) => b.textContent !== "看看重复的")', "demo copies removed");
    // Make a visible edit; a reload must replace it with the invented vault as new.
    await demo.getByLabel("找一笔（描述或备注里的字）", { exact: true }).fill("Entered sundry");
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
    // ---- the quick sort, all the way, on the sample's two lines: one filed and made a rule, shown first for what it
    // would change (CLS-2); both steps undone, the line back first; then both filed, one at a time, and the end
    await demo.getByRole("button", { name: "有 2 笔还没分类", exact: true }).click();
    await title(demo, "分一分").waitFor();
    await demo.getByText("还剩 2 笔没分", { exact: true }).waitFor();
    const firstSorted = await demo.locator("#sort-what").innerText();
    // (both are today's: money in has income's categories first, money out spending's)
    assert.equal(await demo.locator(".sort-group-name").first().innerText(), firstSorted.includes("退款") ? "进来的" : "花出去的");
    await demo.getByRole("button", { name: "购物", exact: true }).click();
    await demo.getByText("分到了「购物」。", { exact: true }).waitFor();
    await demo.locator(".sort-chosen").getByText("购物", { exact: true }).waitFor();
    await demo.getByText("以前的交易一笔都不会改，以后的会按这条分。", { exact: true }).waitFor();
    assert.match(await demo.locator("#sort-rule-ask").innerText(), /^以后描述里有「.*LANTERNSEED.*」的，都分到「购物」？$/);
    await banner();
    await screen(demo, "demo-sort-rule");
    await demo.getByRole("button", { name: "以后都这样分", exact: true }).click();
    await demo.getByText("记住了，以后的会按这条分。", { exact: true }).waitFor();
    await demo.getByText("还剩 1 笔没分", { exact: true }).waitFor();
    assert.notEqual(await demo.locator("#sort-what").innerText(), firstSorted);
    // undone: the rule taken back, then the line given back to the rules, and shown again first
    await demo.getByRole("button", { name: "撤销", exact: true }).click();
    await demo.getByText("撤销了。", { exact: true }).waitFor();
    await demo.getByRole("button", { name: "撤销", exact: true }).click();
    await demo.getByText("还剩 2 笔没分", { exact: true }).waitFor();
    assert.equal(await demo.locator("#sort-what").innerText(), firstSorted);
    assert.equal(await demo.getByRole("button", { name: "撤销", exact: true }).count(), 0);
    for (let n = 2; n > 0; n--) {
      await demo.getByRole("button", { name: "购物", exact: true }).click();
      await demo.getByRole("button", { name: "只分这一笔", exact: true }).click();
    }
    await demo.getByRole("heading", { name: "都分好了", exact: true }).waitFor();
    await demo.getByText("这次分了 2 笔。", { exact: true }).waitFor();
    await banner();
    await screen(demo, "demo-sort-done");
    await demo.getByRole("button", { name: "好了", exact: true }).click();
    await title(demo, "保险库打开了").waitFor();
    assert.equal(await demo.locator(".sort-prompt").count(), 0);
    await place(demo, "隐私和数据");
    await demoCount("交易").getByText(String(beforeSample + 2), { exact: true }).waitFor();
    await demo.goBack();
    await demo.getByRole("button", { name: "English", exact: true }).click();
    await title(demo, "Your vault is open").waitFor();
    await banner(true);
    await place(demo, "Overview");
    await demo.getByText(/Yearly ·/).waitFor();
    await banner(true);
    await demo.goBack();
    await demo.getByRole("button", { name: "中文", exact: true }).click();
    await demo.reload();
    await title(demo, "保险库打开了").waitFor();
    assert.deepEqual(await homeAccounts.allTextContents(), initialAccounts);
    await demo.getByRole("button", { name: "流水", exact: true }).click();
    await demo.getByRole("button", { name: "看看重复的", exact: true }).waitFor();
    assert.equal(await demo.getByText("demo edit to forget", { exact: true }).count(), 0);
    await demo.getByLabel("找一笔（描述或备注里的字）", { exact: true }).fill("Lanternseed");
    assert.equal(await demo.locator(".line-head").count(), 0);
    await banner();
    await demo.goBack();
    await place(demo, "隐私和数据");
    await demoCount("交易").getByText(String(beforeSample + 1), { exact: true }).waitFor(); // the original copy is back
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
