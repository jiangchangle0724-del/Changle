# T6: money changes hands on the board

**Files:** `games/been-there/src/client/world3d/coins.ts` (new), `games/been-there/src/client/world3d/main.ts`
(only: making the coins, updating them each frame, the travelers' reactions in section 2),
`games/been-there/src/client/ui/stage3d.ts` (one new field), `games/been-there/src/client/ui/World3D.tsx`
(hands it on), `games/been-there/src/client/ui/Moments.tsx` (only: exporting, unchanged, the function
that turns a game event into who pays whom, and noting each payment it plays in `stage3d.ts`),
`games/been-there/tests/coins3d.test.ts` (new), `games/been-there/tests/e2e/world3d.spec.ts` (one new
test), `games/been-there/DESIGN.md` (a paragraph in its 3D part). Nothing else.
**Command:** in `games/been-there`: `npm ci`, `npx tsc --noEmit -p .`, `npx tsx --test tests/*.test.ts`,
`node scripts/build.mjs`, then
`npx playwright test --project=chromium tests/e2e/world3d.spec.ts tests/e2e/print.spec.ts tests/e2e/phone.spec.ts`.

Why (Steve, 2026-12-19 and 12-20): the board should be alive, as in his video, where what happens
in the game happens on the board. Today, when a team pays another's rent, the houses there bounce
and the numbers at the top of the page change: nothing passes between the two travelers standing
on the board. Money is what the game is about, and it never appears on the table.

## 1. Coins (`world3d/coins.ts`)

- When one team pays another (rent, a card's payment between teams: what `ui/Moments.tsx` already
  turns into `{ from, to, amount }`), coins leave the payer's traveler at chest height and arc over
  the board to the receiver's, one after another: 4 coins for a small payment up to 12 for a big
  one (by the amount against the starting cash, steps of two), 70 ms apart, each in the air about
  0.6 s, turning as it flies, the arc's top a traveler's height above their heads, a little spread
  sideways so they don't fly in a line. Each lands at the receiver's chest and is gone with a small
  glint (the sparks system, two or three motes).
- To or from the bank (a salary, a tax, a fine, buying from the bank if `Moments.tsx` shows that as
  a payment): the bank is the globe in the middle of the board; coins rise from it or sink into it.
- One `InstancedMesh` for every coin in the air (a short gold cylinder, the page's coin colours:
  `--coin`, `--coin-hi`, `--coin-edge` in `styles.css`, read once as the layer starts), made once,
  capacity 48, `count` 0 and nothing sent to the graphics card while none flies. Coins cast no
  shadow.
- The payment plays on the board when the page's own moment for it plays (the same clock: note it
  in `stage3d.ts` from `Moments.tsx` as that moment starts, with the performance clock's time), so
  the numbers at the top and the coins on the table tell one story. A payment during a move waits
  for the move's landing, as the page's does. With reduced motion there is no 3D board.

## 2. The two travelers

The payer turns to the receiver as the first coin leaves (its heading eased, back afterwards); the
receiver, as the last coin lands, plays its happy gesture once (one of the moods' gestures the
layer has: the clip, not a new one) unless it is on a move. Nothing here changes where anyone
stands.

## 3. Tests

- `tests/coins3d.test.ts` (no browser): how many coins for an amount; where a coin is along its
  arc at a given time (starts at the payer's chest, ends at the receiver's, highest in the middle,
  the spread within bounds); the queue (two payments one after another don't share coins; more
  than 48 wanted never grows the pool); nothing sent while none flies.
- `tests/e2e/world3d.spec.ts`, one test in the demo (`bt.w3d` = "1", `LIGHT`, dice set so the phone's
  team lands on a city a computer team owns, or the other way round: `__demoTest`): as the page's
  payment moment plays, coins are in the air (a debug field `window.__w3dCoins`: how many, from and
  to which seats), they end at the receiver, the count returns to 0, and no drawing program is made
  after the layer is up.
- In the PR: phone-sized stills (393 x 852) of a rent at four moments (first coin leaving, mid-air,
  landing, after), and the frame's draw calls with and without coins in the air.

Done when: the command passes, and a rent paid is seen crossing the board from one traveler to the
other.
