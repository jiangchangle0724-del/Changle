# grow-C8: 战报卡: a poster of tonight's game to share, with a QR code to start the next one

**Why:** the upgrade plan's loop: every table should bring the next one. When a one-phone game ends, the
table gets a picture worth posting in the group chat or on 小红书, with changle.ca and a QR code on it.
No AI in this card (the AI line comes later, once the key is in).

**Files (the only ones to change):**
- `site/src/games/GameTally.tsx`: one button, `分享战报 · Share the recap`, above the three buttons it has.
- `site/src/games/recapPoster.ts` (new): ranking, titles and the drawing; `site/src/games/recapWords.ts` (new).
- `site/tests/recap.test.ts` (new) and one line for it in `.github/workflows/site.yml`.

Not the games, `GameShell.tsx` beyond passing the game's id and name if `GameTally` lacks them, the home
page, the worker. Nothing loads before the button is tapped (`import()` the poster code on tap).

**Branch:** `codex/grow-c8-recap-poster`, from main. **Command:** in `site/`: `npm ci`, `npx tsc --noEmit`,
the new test, every test `site.yml` runs, `npm run build`, `npx tsx scripts/budget.ts` (unchanged). Paste
the output and two posters (zh and en, PNG) into the PR.

## The poster (1080x1350 PNG, drawn on a canvas like `site/src/season/Nye.tsx`'s)

- Night background with the game's own gel as a soft band at the top (no blur, no glow): `开席 · 今晚战报`
  / `Lazy Susan · Tonight's recap`, the game's name in both languages, the date (Vancouver).
- Up to 8 players from the tally, most first: name, count, and a title by place (below). Names exactly as
  typed; nothing else about anyone.
- Bottom: the QR code (the `qrcode` package, as Nye.tsx) for `https://changle.ca/g/<slug>?from=poster`,
  `扫码开下一局 · Scan to start the next one`, and `changle.ca`. Fonts as the site's; quiet space around the QR.
- Language: the site's; the other language in smaller type under each heading.

## Titles (`recapWords.ts`, final words)

Drinking (the default penalty): 1st `今晚酒神 · Tonight's legend`, 2nd `差一点封神 · Almost a legend`,
3rd `稳稳的 · Steady hand`, last when it's 0 `滴酒不沾 · Dry as a bone`, everyone else `气氛担当 · Good vibes`.
A custom penalty or family mode (grow-C3): 1st `今晚最佳表演 · Star of the show`, 2nd `舞台常客 · Regular on stage`,
3rd `热场高手 · Warm-up act`, last when it's 0 `全身而退 · Got away clean`, others `气氛担当 · Good vibes`.
Ties share the title. No player counts (a game without a tally): skip the list and show the game and date.

## Sharing

On tap: draw, then `navigator.share({ files: [png], title })` where the phone can share files; else
download `changle-<slug>-<date>.png`. Count it with `track("share", <game id>, "one")` (AGENTS.md
"Counting what people do"). The picture never leaves the phone otherwise.

## Tests (`site/tests/recap.test.ts`)

Ranking and ties; titles for drinking and for custom or family; at most 8 rows; the QR link has the slug
and `?from=poster`; a long name is cut with an ellipsis to fit; both languages present.

## Done when

The button is on the end sheet of every one-phone game; the poster draws in both languages on a phone
(390x844, check in a browser); tests and CI green; home budget unchanged. Don't merge, don't push to main,
don't deploy. No keys or secrets anywhere.
