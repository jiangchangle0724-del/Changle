# drama-C16: a set of its own for each 辣 scene of Dec 3

The same job as [drama-C2](C2-scenes-crime-palace.md) to C8, for the 16 scenes of
`site/src/data/dramaHot.ts` (the 辣 scenes written on Dec 3). Today they borrow their kind's picture.
Follow every rule on C2 ("Every picture"): 1600 × 900 WebP of at most 150 KB, the same painted look
(open `kind-love.webp`, `kind-family.webp` and two or three `scene-*.webp` first), an empty set with
no people or faces anywhere, the bottom third simple and dark, no words, letters or numbers, no
logos, night colours, and no clue to who did it. Spicy shows only through objects (a lipstick mark on
a glass, a ring box, a dropped bouquet), tasteful, never a bed with anyone in it or anything bare.

## Files

- Add `site/public/drama/scene-<id>.webp` for each of the 16 scenes below.
- Add each name, `scene-<id>` without `.webp`, to `DRAWN_ART` in `site/src/data/dramaArt.ts`, after the
  existing ones, in the table's order.
- Nothing else.

## The pictures

| File | What it shows |
| --- | --- |
| `scene-love-hotel-welcome-back.webp` | A boutique hotel's front desk late at night, deep teal and brass: a polished counter with a silver bell, two key cards fanned beside it, a vase of white orchids, a luggage cart with two suitcases, and a small paper gift bag at the counter's end. Dark carpet below; a polite smile hiding something. |
| `scene-family-paternity-at-the-party.webp` | A banquet room dressed for a baby's one-month party, red and gold lanterns: a round table with a tiered cake and a bowl of red eggs, a high chair tied with a ribbon, a stack of red envelopes, and a sealed courier envelope resting on a silver tray by the door. Dark carpet; festive and tense. |
| `scene-office-shared-screen-babe.webp` | A company town hall in a glass meeting room: a big projector screen glowing plain blue with a small blank pop-up box in its corner, an open laptop on a lectern, a clicker, rows of empty chairs, a glass door at the back. Cool blue light with one warm lamp; dark floor; the second before everyone reads it. |
| `scene-love-knock-on-the-brides-door.webp` | A hotel corridor at midnight before a wedding, plum and gold: a row of doors, one with a garment bag hanging on its handle, a room-service tray with two champagne flutes on the floor, a few rose petals, dimmed wall sconces. Dark carpet runner; a whisper just went through that door. |
| `scene-show-villa-two-kisses.webp` | A dating-show villa's garden at night: a glowing turquoise pool, two daybeds with cushions, a fire pit, string lights, a small camera high on a wall, and two cocktail glasses with lipstick marks on a side table. Dark decking below. |
| `scene-palace-left-handed-consort.webp` | An imagined palace bedchamber at night, jade and vermilion: a canopied bed with its heavy silk curtains drawn shut, a low lacquered table with a wine jug and two cups, a tray of blank name tablets on a stand, tall lanterns. Dark stone floor. |
| `scene-family-will-last-page.webp` | A grand old study for the reading of a will, mahogany and green leather: a desk with an open will whose last page is a slightly different shade, a fountain pen, a portrait frame turned to face the wall, and a folded apron on the back of a chair. Dark rug below. |
| `scene-love-two-boyfriends-one-birthday.webp` | A small apartment birthday party, pink and gold fairy lights: a cake with candles on a coffee table, a bunch of balloons, gift bags, and two identical bouquets of red roses on the floor just inside the front door. Dark floorboards; delightfully awkward. |
| `scene-office-raffle-hotel-receipt.webp` | A company holiday party in a hotel ballroom, silver and winter blue: a raffle drum on a small stage beside a microphone stand, one small blank slip of paper resting on top of the drum, snowflake decorations and garlands, a buffet table along the side. Dark carpet. |
| `scene-family-two-lost-heiresses.webp` | A press conference in a hotel function room, champagne and navy: a long table with a row of microphones, a plain backdrop, two easels each holding an identical blank photo frame, flashes of camera light, empty folding chairs. Dark carpet. |
| `scene-love-who-objected.webp` | A wedding hall seen from the back row, ivory and blush: rows of chairs with bows, a flower arch at the front, an aisle runner, a video camera on a tripod at the back, and a single bouquet dropped in the aisle. Dark runner below; everyone holding their breath. |
| `scene-show-the-top-tipper.webp` | A livestreamer's bedroom studio, neon pink and violet: a ring light, a phone on a tripod, a monitor showing a blank shower of hearts and gift shapes, a pastel chair, plush toys on a shelf, and a glass of water on the desk just off camera. Dark floor. |
| `scene-solo-paternity-results.webp` | A family dining room at dinner time, warm amber lamp: a long table set for a meal, a torn-open envelope and a folded report beside one plate, a pair of reading glasses, a teapot and cups. Dark floor; a hush over the table. |
| `scene-solo-bachelorette-speech.webp` | The private room of a cocktail bar booked for a bachelorette, rose gold: a champagne tower, balloons, a blank sash over a velvet chair, a microphone on a stand, and a little stage of fairy lights. Dark floor. |
| `scene-solo-splitting-the-assets.webp` | A lawyer's conference room on a rainy evening, slate grey and warm lamp: a long table split down the middle by a strip of tape, with two matching mugs, a dog's leash and an old hoodie on it, a box of tissues, and rain on the window. Dark floor. |
| `scene-solo-ceo-surprise-wedding.webp` | The all-hands stage at the top of a glass office tower at dusk, black and gold: a lectern with an open ring box on it, a wall-size screen glowing plain, rows of empty seats, and city lights beyond the windows. Dark floor. |

## Check and done

In `site`: `npm ci`, `npx tsc --noEmit`, `npx tsx tests/engine.test.ts` (the picture test checks every
name in `DRAWN_ART` has its file; check the size and weight yourself) and `npm run build`. Done when the 16 sets
are in and the checks pass; the PR lists the files.

## Send

```
先把本机的 Changle 仓库更新到最新的 main，再从 main 开分支 codex/drama-c16-art-hot。按 docs/codex-tasks/drama/C16-art-hot.md 做，规矩全照 C2-scenes-crime-palace.md 的「Every picture」：先打开 site/public/drama/ 里的 kind-love.webp、kind-family.webp 和两三张 scene-*.webp 看画风，再照卡上的表画这 16 张背景图，加进 dramaArt.ts。只改卡上写的文件，跑卡上的检查，通过后推分支，用文字告诉我加了哪些图和检查结果。不要合并，不要推 main，不要部署；代码和提交里都不能出现任何密钥。
```
