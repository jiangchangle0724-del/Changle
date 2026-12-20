# T58: 商家和站长这边全面升级评审（只写报告，不改代码）

**Files:** one new file, `docs/audit/tuan-upgrade-merchant-2026-12-20.md`, and screenshots under
`docs/audit/tuan-upgrade-merchant-2026-12-20/` (JPEG, at most 40, each under 200 KB). No code changes.
**How:** in `tools/tuan`, run the app the way the e2e tests do (`tests/e2e/help.ts` makes shops, goods, group buys and
orders through the API; `tests/accounts.ts` has the test sign-ins for a merchant, a helper and the owner), and drive it
with Playwright in **Chromium and WebKit** at 390×844 (320×568 where a screen is tight), in Chinese and English. Made-up
data only; never the live site's orders. The Claude API isn't there locally: read `src/server/claude.ts` for what it
does.

Why: Steve (owner, 2026-12-19) wants 温村好物 Van Finds upgraded in every way, together with Codex. His bar (12-12):
simple enough for a primary-school kid, beautiful, fun motion, smart (the Claude API), better than the best tools at
each moment, and a way to grow and earn. Opening a shop and taking orders stay free, with no cut (decided 12-13). The
bug pass (T51) and its fixes (T52–T56) are done; this pass is about what would make it better, not what's broken.

## What to look at

As three people:

1. **A home cook who has never sold online**, from the 开店 page (`/tuan/sell`) to the first order: applying, waiting,
   setting up the shop (photos, the details Claude writes from a photo, decorating), adding goods, opening a group buy,
   sharing it in WeChat, confirming and weighing orders, the pickup check-off, getting paid, answering a review or a
   question. Count the taps and screens, and every moment they'd stop: words they don't get, a setting they don't
   understand, something they have to type twice.
2. **A busy merchant on a Saturday morning** with 80 orders across two pickup points and a delivery round: the fastest
   way through confirming, packing, handing over and marking paid, one-handed on a phone.
3. **Steve as the site's owner**: reviewing applications, the first things to do, growth, the weekly roundup, changing
   words (改字).

At each screen, say how Shopify's admin app, Square, Uber Eats Manager, and 快团团 or 群接龙 handle the same moment (from
what you know of them) and what they do better: layout, what's biggest, words, number of steps, what's automatic.

Speed: on a production build (`npm run build`, served by the local Worker), with Playwright's CPU throttling at 4× and a
slow 4G profile, measure the merchant pages' first load and the delay from a tap to the screen changing on the orders
page with 500 orders (the T33 tests make them). Name the biggest costs.

## The report

1. **The 15 best upgrades**, ranked by what they do for Steve's bar divided by the work. For each: the problem (with a
   screenshot), the change (concrete: what the screen shows, its words in Chinese and English, its motion with the
   repo's tokens), the files it likely touches, how to test it, and its size (S / M / L).
2. **Quick wins**: each under an hour.
3. **What to take away**: settings, steps or words that a home cook doesn't need.
4. **Smart (Claude API)**: where it would really help a merchant or the owner (not a gimmick), what one use costs
   (Haiku or Sonnet prices), and how to stop abuse.
5. **Speed**: the measurements and the three biggest wins.

Every proposal follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion) and
keeps every word in Chinese and English.

## Done when

The report is in one PR with only the files above. Don't change code; Claude turns the findings into cards.
