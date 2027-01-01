// The same tour in WebKit, Safari's engine, on this machine: no Mac to wait for, and a minute instead of half an hour. It
// has no iPhone around it (its fonts, its bars, its keyboard), so it shows less than run.sh; what it does find is so there too.
//   npx playwright-core install webkit     once
//   npm run build && npx tsx scripts/ios/sample.ts OUT && node scripts/ios/webkit.mjs OUT [zh en] [390 320] [165%]
// (165%: with the phone's letters made that much larger, the most there is: web/app/ui/letters.ts)
import { spawn } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { webkit } from "playwright-core";

const [out = "ios-out", ...rest] = process.argv.slice(2), port = 8890;
const letters = rest.find((word) => word.endsWith("%"))?.slice(0, -1);
const langs = rest.filter((word) => /^[a-z]+$/.test(word)), widths = rest.filter((word) => /^\d+$/.test(word)).map(Number);
const server = spawn(process.execPath, [fileURLToPath(new URL("serve.mjs", import.meta.url)), String(port), out], { stdio: ["ignore", "pipe", "inherit"] });
await new Promise((up) => server.stdout.once("data", up));
const browser = await webkit.launch();
let found = 0;
try {
  for (const lang of langs.length ? langs : ["zh", "en"]) for (const width of widths.length ? widths : [390, 320]) {
    rmSync(`${out}/report.json`, { force: true });
    const page = await browser.newPage({ locale: lang === "zh" ? "zh-CN" : "en-CA", timezoneId: "America/Vancouver", viewport: { width, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.route("**/__picture?*", async (route) => {
      await page.screenshot({ path: `${out}/${width}-${letters ? `${letters}-` : ""}${new URL(route.request().url()).searchParams.get("name")}.png` });
      await route.fulfill({ status: 204 });
    });
    const done = page.waitForResponse("**/__report", { timeout: 240_000 });
    await page.goto(`http://127.0.0.1:${port}/demo?tour=${lang}${letters ? `&letters=${letters}` : ""}`);
    await done;
    const { notes } = JSON.parse(readFileSync(`${out}/report.json`, "utf8"));
    found += notes.length;
    console.log(`${lang}, ${width} wide${letters ? `, letters ${letters}%` : ""}: ${notes.length ? "" : "nothing wrong"}`);
    for (const { at, what, where } of notes) console.log(`  ${what} (${at}): ${where}`);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
process.exitCode = found ? 1 : 0;
