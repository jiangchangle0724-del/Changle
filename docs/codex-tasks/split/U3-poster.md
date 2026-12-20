# U3: 结清图 as a poster people want to send, and every share counted

**From:** Steve, 2026-12-19 (beat every app like it), and the site's plan he approved on 2026-12-12
(`docs/briefs/design.md`, AGENTS.md "Counting what people do"): every result and invitation carries
changle.ca and a QR code, links on them carry `?from=`, and shares are counted.
**Files:** `site/src/split/paint.ts` and `site/src/split/picture.ts` (the picture), `PictureSheet.tsx`
(only to count its share), `site/src/split/invite.ts` and the sheets that copy or show the invite and
view links (`Sheets.tsx`, `ViewLink.tsx`, `share.ts`, whichever hold them), `site/src/split/words.ts`,
`site/src/split/split.css` (only if needed), and `site/tests/split-screens.test.ts` or a new
`site/tests/split-poster.test.ts` (with its line in `.github/workflows/site.yml`) for the pure parts.
**Command:** `npx tsx tests/split-screens.test.ts` (and the new test), then everything CI runs
(README in this folder).

## What there is today

发结清图 (`PictureSheet`, drawn by `paint.ts` from `pictureOf` in `picture.ts`) makes a 1080px-wide
dark picture: "两清 · All Square", the ledger's name, "4 笔转账，全部两清", one block per transfer (who
gives whom, the amount, 已转 or 还没转), a summary (一共花了, 付得最多, 花得最多), the time it was
made and `changle.ca` in small grey letters. No people's colours, no seal, no QR. The invite link is
`/split/<id>#k=<key>` (`inviteLink`), its QR drawn by `qrPath`; the view link is like it. Shares
aren't counted.

## What to build

1. **The picture becomes a poster.** Same facts, same order, same size rules, but:
   - each transfer shows both people as the app's coloured initial circles (the colours and letters
     the ledger page uses), `小李 → 小王` with a thin arrow between, the amount in the display face;
     a paid one is dimmed with the tick, as now;
   - when everything is paid, the 两清 seal (the one on the ledger list) is stamped at the top right,
     turned about 12 degrees, in `--gel-vermilion`, about 260px across;
   - at the bottom, after a dashed tear line, a band with a QR code of
     `https://changle.ca/split?from=poster` (about 220px with its white quiet zone, drawn with
     `qrPath` into a `Path2D`), and beside it `posterScan` zh `扫码，下回一起记` / en
     `Scan to split the next one`, and `changle.ca/split` under it. The poster never links to the
     ledger itself: it gets passed around groups.
   - Colours come from the tokens (read them from the page's computed style, as `paint.ts` does for
     what it draws today, or the same way); legible at phone width in a chat: nothing under 30px on the
     1080px canvas.
2. **Shares are counted.** `track("share", "split")` from `site/src/lib/track.ts` once each time a
   person saves or shares the picture, copies its text, or copies or shares the invite link or the
   view link. Nothing else goes with it.
3. **Links say where they came from.** The invite link that's copied or shared becomes
   `/split/<id>?from=friend#k=<key>`, the invite QR encodes `?from=qr`, and the view link carries
   `?from=friend` the same way. The key stays after `#`, never in the query. Opening any of them works
   exactly as today: check the join and the view paths read the key from the hash and ignore the query
   (add a test of `inviteLink`, `keyFrom` and the view link with and without `?from=`).

## Rules

- Tokens only, no colours or `style={…}` in `.ts`/`.tsx` except what `paint.ts` already reads from the
  page (README). Every new word in both languages in `words.ts`.
- Nothing about any person goes to the counter: just the event and `split`.
- The picture keeps working where it works today (save, share, long-press, the stale notice).

## When it's done

The commands pass and CI is green. The PR shows the new picture in Chinese and English, one with
everything paid (seal) and one not, and lists every place that now counts a share.
