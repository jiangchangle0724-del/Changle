# T51: 全面找 bug（只写报告，不改代码）

**Files:** one new file, `docs/audit/tuan-qa-2026-12-15.md`, and screenshots under `docs/audit/tuan-qa-2026-12-15/`
(JPEG, at most 40, each under 200 KB). No code changes.
**How:** in `tools/tuan`, run the app the way the e2e tests do (`tests/e2e/help.ts` makes shops, group buys and orders
through the API; `tests/accounts.ts` has the test sign-ins), and drive it with Playwright in **both Chromium and WebKit**
at 390×844 and 320×568, in Chinese and English, also with WeChat's user agent (`WECHAT` in help.ts) and with
`prefers-reduced-motion: reduce`. Made-up data only; never the live site's orders.

Why: Steve (owner, 2026-12-14) wants the whole of 跟一单 checked for bugs and rough edges, every page and every action.
The tests pass in both engines; this pass is for what they don't cover.

## What to try (buyer and merchant)

- Every page and every button, link, sheet and form, as a buyer and as a merchant, owner and helper.
- Moving: tap a link twice fast; Back and Forward fast; Back while a page is still sliding in; open a sheet then Back;
  switch language in the middle of checkout; tabs while a page loads; rotate to landscape and back.
- Slow and broken network (`page.route` delays of 1–3 s, a failed request, offline then online): what each page shows,
  whether a retry works, whether anything is left half done.
- Worst-case data: a 60-character shop name, a 200-character good name, a name with emoji only, 80 goods in a shop,
  a group buy with 0 goods, a price of $0.01 and of $9,999.99, a weight-priced good, a sold-out good, a closed group buy,
  a scheduled one, 500 orders on one group buy (the T33 tests make these).
- Look at each screen: anything cut off, overlapping, misaligned, too small to tap (under 44 px), unreadable contrast,
  text that wraps badly in English, a picture that's blank or jumps, a layout shift after loading.
- The browser console and network panel on every page: errors, warnings, failed requests, requests repeated needlessly.

## The report

For each problem: a short title, severity (blocks an order / wrong data / looks broken / rough edge), the steps to make
it happen, what was expected and what happened, which engines, languages and sizes, and a screenshot when it's visual.
Group them by page. Put the ones that block an order or show wrong data first. End with the ten you'd fix first.

## Done when

The report is in one PR with only the files above. Don't fix anything in this PR; Claude turns the findings into cards.
