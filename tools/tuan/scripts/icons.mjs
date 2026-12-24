// Draw the app's icons from its mark (the same as the tab's icon in src/client/index.html: a
// sun rising over water, amber on ink) into src/client/icons/, for a phone's home screen
// (manifest.webmanifest, apple-touch-icon). Run it again only if the mark changes:
//   node scripts/icons.mjs      (PW_CHROME=1 to draw with this computer's own Chrome)
// any: the rounded square as it is, its corners clear; maskable (Android cuts its own shape): the
// ink to every edge and the mark inside the circle that's always shown; apple-touch-icon (iOS
// rounds the corners itself): the ink to every edge; badge (the small one in Android's status bar
// beside a notification, which only its shape shows): the mark alone, in white. my-…: the back
// office's own (T116), the same mark by day, ink on amber: a merchant may have both side by side.
import { chromium } from "@playwright/test";

const ink = "#0e0c22";
const amber = "#ffb82e";
const mark = (scale, sun = amber, lift = 0) =>
  `<g transform="translate(12 ${12 - lift}) scale(${scale}) translate(-12 -12)"><path d="M7 14.2a5 5 0 0 1 10 0z" fill="${sun}"/><path d="M5 17.2c2.33-1.2 4.67-1.2 7 0s4.67 1.2 7 0" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/></g>`;
const art = (size, rounded, scale, day = false) =>
  rounded === "badge"
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}">${mark(scale, "#ffffff", 1.6)}</svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}"><rect width="24" height="24" rx="${rounded ? 7 : 0}" fill="${day ? amber : ink}"/>${mark(scale, day ? ink : amber)}</svg>`;
const icons = [
  ["icon-192.png", 192, true, 1],
  ["icon-512.png", 512, true, 1],
  ["icon-maskable.png", 512, false, 0.82],
  ["apple-touch-icon.png", 180, false, 0.92],
  ["badge.png", 96, "badge", 1.45],
  ["my-192.png", 192, true, 1, true],
  ["my-512.png", 512, true, 1, true],
  ["my-maskable.png", 512, false, 0.82, true],
  ["my-touch-icon.png", 180, false, 0.92, true],
];

const browser = await chromium.launch(process.env.PW_CHROME ? { channel: "chrome" } : {});
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [name, size, rounded, scale, day] of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${art(size, rounded, scale, day)}</body></html>`);
  await page.locator("svg").screenshot({ path: `src/client/icons/${name}`, omitBackground: true });
  console.log(`  ${name} ${size}×${size}`);
}
await browser.close();
