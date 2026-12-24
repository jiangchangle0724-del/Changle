// The big screen for the finger's phone (run.sh): opens the DJ booth in this Mac's Chrome, writes the table's code into
// a file, and stays until it's stopped.  node tv.mjs BASE FILE
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const [base, file] = process.argv.slice(2);
// (as little of it as there can be: the Mac has three cores and 7 GB for a phone, Xcode, the rooms server and this. On Dec 24 the
// rooms server answered the phone after fourteen minutes. No 3D, no pictures, a picture a second: nobody looks at it)
const b = await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=no-user-gesture-required", "--disable-gpu", "--disable-3d-apis"] });
const tv = await (await b.newContext({ viewport: { width: 640, height: 360 }, locale: "zh-CN", reducedMotion: "reduce" })).newPage();
await tv.route(/\/(models|media|art|og|sounds)\/|youtube|ytimg|googlevideo|\.(webp|png|jpg|mp3|m4a|ogg|glb|gz)(\?|$)/, (r) => r.abort());
await tv.addInitScript(() => {
  window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 1000);
  window.cancelAnimationFrame = (n) => clearTimeout(n);
  addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "*, *::before, *::after { animation: none !important; transition: none !important; backdrop-filter: none !important; filter: none !important }" })));
});
await tv.goto(`${base}/dj`);
await tv.waitForURL(/\/tv\/[A-Z0-9]{4}/, { timeout: 90000 });
await tv.getByRole("button", { name: /开始派对/ }).first().click({ timeout: 90000 }).catch(() => {});
writeFileSync(file, tv.url().slice(-4));
await new Promise(() => {});
