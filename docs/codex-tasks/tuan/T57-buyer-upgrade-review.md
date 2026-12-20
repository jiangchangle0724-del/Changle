# T57: 买家这边全面升级评审（只写报告，不改代码）

**Files:** one new file, `docs/audit/tuan-upgrade-buyer-2026-12-20.md`, and screenshots under
`docs/audit/tuan-upgrade-buyer-2026-12-20/` (JPEG, at most 40, each under 200 KB). No code changes.
**How:** in `tools/tuan`, run the app the way the e2e tests do (`tests/e2e/help.ts` makes shops, goods, group buys and
orders through the API; `tests/accounts.ts` has the test sign-ins), and drive it with Playwright in **Chromium and
WebKit** at 390×844 (320×568 where a screen is tight), in Chinese and English, also with WeChat's user agent (`WECHAT`
in help.ts). Made-up data only; never the live site's orders.

Why: Steve (owner, 2026-12-19) wants 温村好物 Van Finds upgraded in every way, together with Codex. His bar (12-12):
simple enough for a primary-school kid, beautiful, fun motion, smart (the Claude API), better than the best apps at each
moment, and a way to grow and earn. The bug pass (T51) and its fixes (T52–T56) are done; this pass is about what would
make it better, not what's broken.

## What to look at

As three buyers:

1. **From a link in WeChat.** A friend sent a shop's link (or a good's, or a group buy's). From the link to a placed
   order and its pickup code. Count the taps and screens, and every moment they'd stop: words they don't get, a choice
   they don't understand, a wait with nothing moving, something they have to type twice.
2. **Just looking.** On the home page with no plan: finding something they want (search, kinds, filters, 好物, 小店,
   正在团购), comparing two, saving one for later.
3. **Coming back.** Ordering again, seeing where an order is, picking it up, reviewing it, inviting a friend.

At each screen, say how Uber Eats, Shopify's Shop app, Taobao or 美团, and Instacart handle the same moment (from what
you know of them) and what they do better: layout, what's biggest, pictures, motion, words, number of steps.

Speed: on a production build (`npm run build`, served by the local Worker), with Playwright's CPU throttling at 4× and a
slow 4G profile, measure LCP, CLS, the delay from a tap to the screen changing, and bytes, on home, a shop, a good and
checkout. Name the biggest costs.

## The report

1. **The 15 best upgrades**, ranked by what they do for Steve's bar divided by the work. For each: the problem (with a
   screenshot), the change (concrete: what the screen shows, its words in Chinese and English, its motion with the
   repo's tokens), the files it likely touches, how to test it, and its size (S / M / L).
2. **Quick wins**: each under an hour.
3. **What to take away**: whatever makes a screen busier than it needs to be.
4. **Smart (Claude API)**: where it would really help a buyer (not a gimmick), what one use costs (Haiku or Sonnet
   prices), and how to stop abuse. `src/server/claude.ts` already writes a good's details from a photo for merchants.
5. **Speed**: the measurements and the three biggest wins.

Every proposal follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion) and
keeps everything a buyer reads in Chinese and English.

## Done when

The report is in one PR with only the files above. Don't change code; Claude turns the findings into cards.
