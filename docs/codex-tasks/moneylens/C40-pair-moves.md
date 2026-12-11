# C40: pair the two sides of a move after an import (ACC-4)

Written by Claude Code for Codex, 2026-12-10. One branch, one PR: `codex/moneylens-c40-pair-moves`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, and `docs/moneylens.md` (ACC-4, CLS-1,
CLS-2) first.

## Why

`src/core/transfers.ts` (`pairMoves`) finds the two lines of a move between a person's own accounts: money out of
one, the same amount into another a few days apart, at least one of them worded like a move. It is tested
(`tests/transfers.test.ts`), and **the app never calls it**: only the demo's invented lines carry a `pair`. So a
transfer from chequing to savings counts once as spending and once as income, and a card payment counts as spending
on the account it left. Since 2026-12-10 a payment to a card is told by its own words on both sides
(`src/core/classify.ts`, `paysCard`), which covers the commonest case without pairing; a transfer between two bank
accounts is still counted twice.

## Do

- **After a statement is saved** (`src/app/ledger.ts`, `save`, or a function beside it that the import screen calls
  after `save`; say which in the PR and why): run `pairMoves` over the unpaired lines of the open accounts, and write
  `pair` on both lines of every pairing that is `sure`. A line already paired, or marked `unpaired`, is never touched.
  One currency per pair, as `pairMoves` already requires.
- **The kind of a pair** (`transfer` or `card-payment`) is not kept on a line today: `classify` reads `pairKind` from
  what it is given, and only the demo gives it. Decide where it comes from and say so in the PR: worked out where a
  paired line is classified, from the kinds of the two accounts (preferred: nothing new is stored), or kept on the
  line. Whichever it is, every caller of `classify` for a kept line must get it right, and `tests/classify.test.ts`
  stays as it is.
- **A pair that is not sure** (only one side reads like a move) is not written. Leave it for a later card: it needs a
  question on a screen.
- **Undo**: taking an import out on the privacy page (`removeImport`) and removing copies (`removeTwice`) already
  clear the `pair` of the line left behind (`removal`). Check that still holds for pairs made here, with a test.
- **The ledger** shows a paired line as it shows the demo's ("between your accounts"); a person can still choose a
  category for it by hand, which wins (CLS-1). Add the way to say "these two are not one move": it sets `unpaired`
  on both and clears `pair`, and is undone like any step on that screen.

## Don't

- Don't change `pairMoves` itself, `src/vault/`, the server, `legal/`, or the screens beyond the ledger's line.
- Don't pair across currencies, and don't pair two lines of the same account.
- No stored field is renamed or removed.

## Tests

- A statement of each side, saved one after the other in either order: the pair is made when the second arrives;
  the overview's month counts neither side as income or spending, and says both under "between your own accounts".
- Two candidates for one line: the closest day wins, as `pairMoves` says; a line is used once.
- A pair that is not sure is left alone. A line marked `unpaired` is never paired again.
- Removing the import of one side clears the other side's `pair`.
- The browser check (`scripts/check-app.ts`): one step that imports the two sides and reads the overview.

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`, `npm run test:server`, and
`SHOTS=<a folder outside the repo> npm run test:app`. Paste the outputs in the PR. Every sample is invented
(SEC-12). Don't merge, don't push to `main`, don't deploy.
