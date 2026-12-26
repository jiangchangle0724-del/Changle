/*
 * The pictures a chat shows with a link to 两清 (public/og/split/<world>.jpg, 1200 x 630): the ledger's
 * little world in its own light, and what is behind the link in a line. One for each world, since a
 * link to a ledger says which it stands on (src/split/invite.ts, scripts/postbuild.ts); the plain one is
 * /split's own, and `guide` its manual's. Drawn by a browser out of the site itself, so the type and the colours are the page's.
 *
 *   npx vite                                 (in another terminal)
 *   npx tsx scripts/split_cards.ts           [--base http://127.0.0.1:5173] [world…]
 *
 * CHROME=/path/to/chrome uses that browser, else Playwright's own.
 */
import { chromium } from "@playwright/test";
import { mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LEAD } from "../src/split/manualWords";
import { W } from "../src/split/words";
import { WORLDS } from "../src/split/worlds";

const args = process.argv.slice(2);
const at = args.indexOf("--base");
const base = at < 0 ? "http://127.0.0.1:5173" : args[at + 1];
const wanted = args.filter((a, i) => at < 0 || (i !== at && i !== at + 1));
const out = join(dirname(fileURLToPath(import.meta.url)), "../public/og/split");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.route("**/{cdn-cgi/rum,beacon.min.js}*", (r) => r.abort());
await page.goto(`${base}/split`);
await page.locator(".split-page").waitFor();

for (const name of [...WORLDS, "guide" as const].filter((w) => !wanted.length || wanted.includes(w))) {
  const guide = name === "guide";
  const world = guide ? "table" : name;
  const plain = name === "table";
  const big = guide ? LEAD.title.zh : plain ? W.firstTitle.zh.replace("，", "，<br>") : W.cardTitle.zh.replace("，", "，<br>");
  const small = guide ? LEAD.title.en : plain ? W.firstTitle.en.replace("? ", "?<br>") : W.cardTitle.en;
  // (coming in by a link needs no sign-up; starting a ledger of your own does, so 两清's own picture doesn't say so)
  const how = guide ? LEAD.card : plain ? W.cardHow : W.ticketHow;
  await page.evaluate(
    ({ html }) => {
      document.body.innerHTML = html;
    },
    {
      html: `<style>
        body { margin: 0; overflow: hidden; background: var(--color-bg); }
        .card { position: relative; width: 1200px; height: 630px; overflow: hidden; color: var(--color-text);
          background: radial-gradient(circle 620px at 866px 380px, color-mix(in oklab, var(--world) 38%, transparent), transparent), radial-gradient(circle 700px at 0 700px, color-mix(in oklab, var(--world) 14%, transparent), transparent), var(--color-bg); }
        .card img { position: absolute; right: 8px; top: -34px; width: 690px; height: 690px; }
        .card div { position: absolute; left: 72px; top: 0; height: 630px; width: 560px; display: flex; flex-direction: column; justify-content: center; }
        .mark { color: var(--type-tool); font: 700 32px/1.2 var(--font-display); }
        .big { margin: 30px 0 0; font: 800 ${plain ? 62 : 84}px/1.18 var(--font-display); white-space: nowrap; }
        .small { margin: 18px 0 0; font: 700 ${plain ? 29 : 36}px/1.3 var(--font-display); color: var(--color-text); }
        .how { margin: 34px 0 0; font: 500 26px/1.5 var(--font-text); color: var(--color-text-2); }
      </style>
      <div class="card is-world-${world}">
        <img alt="" src="/src/split/worlds/${world}-lg.webp">
        <div>
          <span class="mark">${W.name.zh} · ${W.name.en}</span>
          <p class="big">${big}</p>
          <p class="small">${small}</p>
          <p class="how">${how.zh}<br>${how.en}</p>
        </div>
      </div>`,
    },
  );
  await page.evaluate(async () => {
    await document.querySelector("img")!.decode();
    await document.fonts.ready;
  });
  await page.waitForTimeout(200);
  const file = join(out, `${name}.jpg`);
  await page.screenshot({ path: file, type: "jpeg", quality: 86 });
  console.log(name, Math.round(statSync(file).size / 1024), "KB");
}
await browser.close();
