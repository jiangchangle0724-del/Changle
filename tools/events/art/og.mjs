// The picture a chat app shows for a link to 玩什么 that has none of its own: node art/og.mjs [chrome's path], in tools/events
import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const b = await chromium.launch(process.argv[2] ? { executablePath: process.argv[2], args: ["--no-sandbox"] } : {});
const page = await b.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(new URL("og.html", import.meta.url).href);
await page.waitForTimeout(400);
await page.screenshot({ path: here("../assets/v1/og.jpg"), type: "jpeg", quality: 86 });
await b.close();
