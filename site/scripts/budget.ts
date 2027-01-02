/*
 * The home page's first download, after `npm run build` (UI plan A6). Run with `npx tsx scripts/budget.ts`;
 * CI runs it after the build and fails when the home page grows past its budget.
 *
 * Counted: what dist/index.html makes every phone download before anything shows: its script, the
 * modules it preloads, its stylesheet. Each game, the tools and the wishlist tab load later, on their
 * own. Sizes are gzip (what a phone actually downloads; Cloudflare serves gzip or smaller brotli).
 * React's own part is about 60 KB of that and can't shrink.
 *
 * When a change makes the home page smaller, lower the budget to just above the new size, so it stays
 * there. Raising it is a decision: say why in the PR.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

// KB, gzip. JS was 150 until A6 step 2 took GSAP out (147.7 → 115.7). 118 → 119 with 最后一张 (2026-11-05):
// main stood at 117.96 and a new game's card (its words in two languages, its icon, its lazy route) adds
// about 0.6, so no new game fitted any more; the game itself still loads only when it starts.
// 119 → 120 with 一起跳 going live (2026-11-05): main stood at 118.9 and its card (two languages, the
// stage and join buttons) adds 0.3; the game is another Worker, so nothing of it loads here at all.
// 120 → 121 (2026-11-11): main stood at 120.1, over it. The DJ booth's card took 0.4 with its shared
// phone (#338: its words in two languages, and the few lines that wake the sound, which only work
// inside the card's own tap, so they can't load later), and 最佳称号 and 林波舞 the rest since.
// 121 → 122 (2026-11-11): main stood at 121.0. 一起跳's card now says to mirror this phone or computer
// to the TV (Steve's words, both languages, a `mirror` flag on its stage) and adds 0.2.
// 122 → 123 (2026-11-13): main stood at 121.8. The tools open on pages of their own (/tools/currency,
// /tools/clock, /tools/price; Steve: cards like 随便's): their route and names add 0.2, and the game
// header they share with the games becomes a file of its own, which every game's list of files names
// (0.07). The tools themselves still load with their tab or page.
// 123 → 124 (2026-11-19): main stood at 122.6. On an iPhone, an open sheet is now placed on the screen
// by its own numbers (ui/screenAnchor: Steve's game card opened at the top of the page after a while,
// iPhone Safari having lost track of position: fixed). It has to be in the sheet the home page opens
// first, and adds 0.4.
// 124 → 125 (2026-11-29): main stood at 124.0. Deleting an account that has used 心里有数 waits 7
// days (MoneyLens's request 4), and the mailed link that cancels it opens a page of its own
// (/me/delete-cancel), outside the site's gate like /me/email-cancel's; while it waits, the account
// button on the front page wears a mark. The route, its names and the mark add 0.1; the page itself
// and /me's part still load later.
// 125 → 114.5 (2026-12-19, grow-C4): 123.3 → 114.3. The game card's play options and their words,
// game-only sounds and instruments, and room helpers now load with the screens that need them.
// The five home cues stay available immediately. Audio still unlocks inside the tap.
// 114.5 → 115 (2026-12-19): main stood just over 114.5 once grow-C5 merged beside grow-C4: its four
// collection pages' addresses and tab titles in the router add 0.2 KB. Still 10 KB under the old 125.
// 115 → 112 (2026-12-22): 115.4 → 110.5. The list of every other screen, with the names of the 340 files they
// are made of, was 5 KB of this and grew each time a game was split up better: it is a file of its own now
// (screens.tsx). In the same change 谁来了 put tonight's people on the front door (2.3 KB: the guests of the
// online table, their colours and hats).
// 112 → 112.5 (2026-12-31): main stood at 112.0, so nothing fitted any more. Twenty at a table: those guests have
// five more colours to come in, and the first fifteen are given first (shared/looks.ts); it adds 0.2.
// 112.5 → 112.8 (2027-01-02): main stood at 112.2. Whether the page is at the site's own address (lib/address.ts) has to
// be known before anything is drawn, so it can't load later; it adds 0.2.
const BUDGET = { js: 112.8, css: 22 };

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const html = readFileSync(join(dist, "index.html"), "utf8");
const find = (re: RegExp) => Array.from(html.matchAll(re), (m) => m[1]);
const js = [...find(/<script[^>]*\bsrc="(\/assets\/[^"]+\.js)"/g), ...find(/<link rel="modulepreload"[^>]*\bhref="(\/assets\/[^"]+\.js)"/g)];
const css = find(/<link rel="stylesheet"[^>]*\bhref="(\/assets\/[^"]+\.css)"/g);
if (!js.length) throw new Error("dist/index.html loads no script: run npm run build first");

const kb = (files: string[]) =>
  files.reduce(
    (sum, f) => {
      const bytes = readFileSync(join(dist, f));
      return { raw: sum.raw + bytes.length / 1024, gz: sum.gz + gzipSync(bytes, { level: 9 }).length / 1024 };
    },
    { raw: 0, gz: 0 },
  );

let over = 0;
for (const [kind, files] of [["js", js], ["css", css]] as const) {
  const { raw, gz } = kb(files);
  const limit = BUDGET[kind];
  const ok = gz <= limit;
  if (!ok) over++;
  console.log(`${ok ? "ok  " : "OVER"} home ${kind.padEnd(3)} ${gz.toFixed(1).padStart(6)} KB gzip (budget ${limit}), ${raw.toFixed(1)} KB unzipped, ${files.length} file(s)`);
}
if (over) {
  console.log("\nThe home page's first download grew past its budget (scripts/budget.ts). Load the new part later (import() or React.lazy), or raise the budget in the PR and say why.");
  process.exit(1);
}
