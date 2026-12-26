// What moves when one screen gives way to the next, filmed in Safari's engine and slowed down, so that each step of it can
// be looked at: the real app, signed in to an invented vault on this machine's own server (SEC-12). The walk
// (../check-app.ts) runs in Chrome alone; the tour (tour.js) goes through the demo, whose screens change in a simpler way;
// and a picture taken while something moves leaves parts of it out in this engine. A film does not.
//   npx playwright-core install webkit     once
//   npm run build && npx tsx scripts/ios/moves.ts OUT [push pop tab open back ask] [old]
// It leaves a film of each in OUT and, where there is ffmpeg, a strip of eight pictures from it. `old`: as on an iPhone
// before iOS 18, whose Safari cannot move whole screens by itself (motion.ts then moves a copy of the last one).
import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { connect, createServer } from "node:net";
import { type Page, webkit } from "playwright-core";
import { ORIGIN, peek, start } from "../../tests/platform/run";

const SLOW = 3000, PORT = 8833, ACCOUNT = "utestaaaa1";
const STATEMENT = "Date,Description,Withdrawals,Deposits,Balance\n2026-12-01,PAYROLL DEPOSIT ACME FOODS,,2450.00,3450.00\n2026-12-02,WILLOW CORNER,12.34,,3437.66\n2026-12-03,TIM HORTONS #12,6.25,,3431.41\n2026-12-05,SHELL 1234,60.10,,3371.31\n2026-12-07,SAVE ON FOODS,140.22,,3231.09\n";
const tab = (page: Page, name: string) => page.locator(".nav button").filter({ hasText: name }).click();
const goals = (page: Page) => page.locator(".more-list button").filter({ hasText: "目标" }).click();
const category = (page: Page) => page.locator(".spend-pick").first().click();
const back = async (page: Page) => void (await page.goBack());
/** What is pressed first, each with time to come to rest, and last the press that is filmed. */
const MOVES: Record<string, ((page: Page) => Promise<void>)[]> = {
  push: [(page) => tab(page, "更多"), goals],
  pop: [(page) => tab(page, "更多"), goals, back],
  tab: [(page) => tab(page, "流水"), (page) => tab(page, "首页"), (page) => tab(page, "流水")],
  open: [category],
  back: [category, back],
  ask: [(page) => page.locator(".ask-entry").first().click()],
};

const [out = "ios-out", ...words] = process.argv.slice(2);
const old = words.includes("old"), asked = words.filter((word) => word !== "old");
mkdirSync(out, { recursive: true });
const server = await start(PORT, { GATE: "list", ALLOWED_ACCOUNTS: ACCOUNT, CONSENT: "required" }, undefined, true);
// Every address the page asks for is this machine (Chrome has a flag for it, this engine only a proxy).
const proxy = createServer((from) => from.once("data", () => {
  const to = connect(PORT, "127.0.0.1", () => { from.write("HTTP/1.1 200 OK\r\n\r\n"); from.pipe(to).pipe(from); });
  to.on("error", () => from.destroy());
  from.on("error", () => to.destroy());
}));
await new Promise<void>((up) => proxy.listen(PORT + 1, "127.0.0.1", up));
const browser = await webkit.launch({ proxy: { server: `http://127.0.0.1:${PORT + 1}` } });
try {
  await peek(`${server.base}/test/who`, JSON.stringify({ id: ACCOUNT, master: true }));
  let first = true;
  for (const name of asked.length ? asked : Object.keys(MOVES)) {
    const size = { width: 390, height: 760 };
    const context = await browser.newContext({ locale: "zh-CN", timezoneId: "America/Vancouver", viewport: size, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true, recordVideo: { dir: out, size } });
    if (old) await context.addInitScript("delete Document.prototype.startViewTransition");
    const page = await context.newPage(), from = Date.now();
    page.on("pageerror", (error) => console.log(`${name}: ${error.message}`));
    await page.goto(`${ORIGIN}/`);
    await page.getByRole("link", { name: "用 changle.ca 账号登录" }).click();
    if (first) {
      await page.getByRole("checkbox", { name: "全部同意", exact: true }).check();
      await page.getByRole("button", { name: "同意，继续", exact: true }).click();
      await page.locator("h1[data-home]").waitFor();
      await tab(page, "导入账单");
      await page.setInputFiles("#statement-file", { name: "12.csv", mimeType: "text/csv", buffer: Buffer.from(STATEMENT) });
      await page.locator(".import-go .btn-primary").click();
      await page.getByRole("button", { name: "好了", exact: true }).click();
      first = false;
    }
    await page.locator(".spend-pick").first().waitFor();
    const steps = MOVES[name]!;
    for (const step of steps.slice(0, -1)) {
      await page.waitForTimeout(900);
      await step(page);
    }
    await page.waitForTimeout(900);
    await page.evaluate(`for (const name of ["--dur-push", "--dur-tab"]) document.documentElement.style.setProperty(name, "${SLOW}ms")`);
    const pressed = (Date.now() - from) / 1000;
    await steps.at(-1)!(page);
    await page.waitForTimeout(SLOW + 1200);
    await context.close();
    const film = `${out}/move-${name}${old ? "-old" : ""}.webm`;
    renameSync(await page.video()!.path(), film);
    try {
      // (at the first, things move fast: they slow down as they come to rest)
      execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(pressed), "-t", String(SLOW / 1000 + 1), "-i", film, "-vf", "fps=2,tile=8x1:padding=8:color=red", "-frames:v", "1", film.replace("webm", "png")]);
    } catch { /* (no ffmpeg here: the film is there) */ }
    console.log(`${name}: pressed ${pressed.toFixed(1)} s into ${film}`);
  }
} finally {
  await browser.close();
  proxy.close();
  await server.stop();
  rmSync(server.kept, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
}
process.exit(0);
