// The same way through (drive.js) in Playwright's WebKit on Linux, for when no Mac is to be had: the engine
// inside iPhone Safari, without the iPhone. Films it, and keeps what the pages noted.
//   node webkit.mjs OUT [chromium]          (npm ci and npm run build done in tools/when)
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import * as playwright from "@playwright/test";

const out = resolve(process.argv[2] ?? "webkit-out");
const engine = process.argv[3] ?? "webkit";
const here = import.meta.dirname;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(out, { recursive: true });
const report = join(out, "report.json");
const programs = [
  spawn("npx", ["wrangler", "dev", "--port", "8787", "--ip", "127.0.0.1", "--var", "ALLOW_TEST_SETTINGS:1", "--persist-to", mkdtempSync(join(tmpdir(), "when-"))], { cwd: join(here, "../.."), env: { ...process.env, WRANGLER_SEND_METRICS: "false" }, stdio: "ignore", detached: true }),
  spawn("node", [join(here, "proxy.mjs"), "8890", "8787", report], { stdio: "ignore", detached: true }),
];
process.on("exit", () => programs.forEach((p) => { try { process.kill(-p.pid); } catch {} }));
for (let i = 0; i < 90; i++) if (await fetch("http://127.0.0.1:8890/when").then((r) => r.ok, () => false)) break; else await wait(1000);

const { defaultBrowserType: _, ...iphone } = playwright.devices["iPhone 15 Pro"];
const browser = await playwright[engine].launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
for (const speed of process.env.SPEEDS?.split(",") ?? ["1", "0.2"]) {
  rmSync(report, { force: true });
  const context = await browser.newContext({ ...iphone, locale: "zh-CN", recordVideo: { dir: out, size: iphone.viewport } });
  const page = await context.newPage();
  page.on("console", (m) => /error|warning/.test(m.type()) && console.log(speed, m.type(), m.text().slice(0, 300)));
  await page.goto(`http://127.0.0.1:8890/when?drive=${speed}`);
  for (let i = 0; i < 180 && !existsSync(report); i++) await wait(1000);
  if (!existsSync(report)) await page.screenshot({ path: join(out, `stuck-${speed}.png`) });
  await context.close();
  renameSync(await page.video().path(), join(out, `${engine}-${speed}.webm`));
  if (!existsSync(report)) { console.log(`speed ${speed}: it never came to the end`); continue; }
  renameSync(report, join(out, `${engine}-${speed}.json`));
  const { notes, stopped, agent } = JSON.parse(readFileSync(join(out, `${engine}-${speed}.json`), "utf8"));
  console.log(`speed ${speed}`, agent, stopped ?? "");
  for (const n of notes) console.log("  ", JSON.stringify(n));
}
await browser.close();
process.exit(0);
