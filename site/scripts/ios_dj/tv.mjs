// The big screen for the finger's phone (run.sh): opens the DJ booth in this Mac's Chrome, writes the table's code into
// a file, and stays until it's stopped.  node tv.mjs BASE FILE
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const [base, file] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=no-user-gesture-required", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const tv = await (await b.newContext({ viewport: { width: 1280, height: 720 }, locale: "zh-CN" })).newPage();
await tv.goto(`${base}/dj`);
await tv.waitForURL(/\/tv\/[A-Z0-9]{4}/, { timeout: 90000 });
await tv.getByRole("button", { name: /开始派对/ }).first().click({ timeout: 90000 }).catch(() => {});
writeFileSync(file, tv.url().slice(-4));
await new Promise(() => {});
