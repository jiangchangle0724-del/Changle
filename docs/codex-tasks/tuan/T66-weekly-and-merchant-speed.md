# T66: 周合集先出字、商家页少等两轮下载（升级评审商家 13、14）

**Read first:** `docs/audit/tuan-upgrade-merchant-2026-12-20.md`, section 1, items **13, 14**, and section 6.
**Files:** `tools/tuan/src/client/ui/Growth.tsx`, `Weekly.tsx`, `XhsSheet.tsx`, `src/engine/weekly.ts`,
`scripts/build.mjs`, the page headers for `/tuan/my` in `src/server/worker.ts`, `src/client/main.tsx`,
`src/client/my.tsx`, `src/client/sw.js`, `src/client/i18n-my.ts`, the matching rules in `src/client/styles.css`, and
tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to build

1. **13** On the growth page, by the deliveries: 本周有交付 5/6 家, 看新店进展 and 做本周合集. The roundup writes its
   words first (6 家店 · 5 个团, the editable text above the cover) from the public list, then fills the pictures in
   order, two at a time, 图片 3/7, 重试第 4 张 for one that fails; 复制正文 works before the pictures are done. A new shop
   isn't counted as a shop with a group buy open. Target: editable text within 3.5 s (CPU 4×, slow 4G).
2. **14** The merchant pages stop waiting for one script after another: `/tuan/my` and its pages preload the merchant
   entry and what it needs (hashed names from the build), growth, the roundup and other side pages load when opened, and
   a buyer's page downloads none of the merchant's script. A steady 正在读订单 (or 正在打开商品) where the content will be,
   再试一次 when it fails. Never show the last person's data first. Targets: the first merchant data request before
   1.6 s, the home usable under 2 s; the home page's first-download budget (`scripts/budget.ts`) still passes.

## Tests

A failing test first for each item: `tests/e2e/weekly.spec.ts` and `tests/weekly.test.ts` (only new shops, several group
buys in one shop, a slow picture, a broken picture, an empty week, a language switch, demo shops left out, not the
owner refused); `tests/e2e/nav.spec.ts` and the build's file list for 14 (cold start, refresh, an old cache, switching
accounts, a chunk that fails and is retried, a buyer page with no merchant script). Made-up data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in the i18n files, never written in a component.
Keep what's there today reachable: move things, don't drop them, unless the item says to.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. The PR gives the
before and after timings, says by number how each item was done, the result of each command, and which old tests
changed and why.
