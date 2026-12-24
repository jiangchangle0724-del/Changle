# The travelers (src/client/media/3d/*.toy)

How the board's six vinyl toys are made. The game ships only the results; nothing here runs in the build
or in CI. Everything is ours: shapes as formulas, no models from outside.

* `cast.mjs`: who the six are (index = team colour, as `CHARACTERS` in `src/client/art/characters.tsx`):
  hair, hat, clothes, face, what each carries, and every colour. **Change a look here.**
* `gear.mjs`: what they carry (camera, neck pillow, flag, pack, suitcase, globe).
* `body.mjs`, `hair.mjs`, `wear.mjs`, `tops.mjs`, `sdf.mjs`, `net.mjs`: the site's own toys' wardrobe and
  mesher, copied from `site/scripts/toy` on 2026-12-22 (that work, #1955, wasn't in main yet), with a
  nightcap, a hairband for an afro and a bun's ribbon added to `tops.mjs`. 21 hairstyles, 15 outfits and
  21 hats to dress somebody new from.
* `build.mjs`: meshes every part, paints it, gives each point its joints, and melts a traveler into one
  mesh (8 to 12 thousand triangles). `RAW=<dir> node build.mjs [key…]`.
* `faces.ts`, `page.ts`, `faces.cjs`: the twelve faces of each (`FACES` in `src/client/world3d/toy.ts`),
  painted in a browser onto one sheet and put into the file.
* `portraits.ts`, `portraits.cjs`: the teams' faces off the board, six moods and a big happy one, and the
  winner on the poster with the whole hat.
* `look.ts`, `look.cjs`: contact sheets on a stand lit as the board is, to judge a look or a move by.

```sh
RAW=/tmp/raw node scripts/toys/build.mjs
node scripts/toys/faces.cjs /tmp/raw src/client/media/3d
node scripts/toys/portraits.cjs src/client/media/3d src/client/media/3d
node scripts/toys/look.cjs src/client/media/3d /tmp/look.png \
  '{"cells":[{"who":"click","act":"cheer","t":0.4},{"who":"packy","base":"walk","steps":3,"t":0.3}],"cols":2,"size":400,"pitch":30}'
```

(`meshoptimizer`, `esbuild` and `playwright` with its Chromium are needed; the last three draw in the browser.)

What each can do, and how, is in `src/client/world3d/toy.ts`. After a change of looks, take the table's
photographs again too, with the built game served on this computer:

```sh
npx tsx scripts/photo.cjs tall /tmp/tall.png && npx tsx scripts/photo.cjs wide /tmp/wide.png
node scripts/share.cjs /tmp/tall.png /tmp/wide.png
```

And the pictures for the board without 3D (below).

# The islands and the landmarks (src/client/media/3d/isles.toy)

What stands in the board's middle and on its ring, out of the same blocks, in one file:

* `isles.mjs`: the sea's chart, the islands and what lives there (the bank's chest, boats, a balloon, clouds,
  plates, flags). Where each region's island lies is at the top (`ISLES`).
* `marks.mjs`: the 22 cities' landmarks and the airliner, a dozen lines each. How big each stands: `SIZE`.
* `sheet.ts`, `sheet.cjs`: contact sheets, to judge them by.

```
node scripts/toys/isles.mjs                       # writes src/client/media/3d/isles.toy (5 s)
ONLY=paris,rio OUT=/tmp/some.toy node scripts/toys/isles.mjs
node scripts/toys/sheet.cjs /tmp/some.toy /tmp/sheet.png '{"names":["mark-paris","mark-rio"],"cols":2,"size":460,"pitch":35}'
```

What moves, and when, is in `src/client/world3d/isles.ts`.

# The board without 3D (src/client/media/flat, src/client/art/flat.json)

The same toys, islands and landmarks as pictures, for a screen that can't have the 3D board. **Make them again
after any change to a `.toy` file** (`tests/flat.test.ts` says when they've been forgotten):

```sh
node scripts/toys/flat.cjs                        # flat.ts in a browser: 60 pictures and where each goes (10 s)
BARE=1 npx tsx scripts/photo.cjs tall src/client/media/flat/room-tall.webp   # the table behind it, out of focus
BARE=1 npx tsx scripts/photo.cjs wide src/client/media/flat/room-wide.webp
```
