# C63: what you have, account by account and over time (net worth)

Every leading money app shows what you own minus what you owe, and how it moves. MoneyLens has the pieces: statement balances (`opening`, `closing` and `to` on import records) and every line in between. It never shows them together.

Read `AGENTS.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first. Four other cards (C62 to C66) run at the same time: put new i18n keys next to the related keys and new CSS next to the related rules, never at the end of `i18n.ts` or `styles.css`, and merge `origin/main` before opening the PR. One PR on branch `codex/moneylens-c63-net-worth`.

## 1. Balances (`src/app/balances.ts`, new)

- **Sign.** An account's balance follows its own lines' sign, so a credit card that is owed shows below zero, as `reconcile` already treats it.
- **Anchor.** Use the latest statement `closing` with its `to` day. If the person typed one (section 2), use the newer of the two.
- **Any day.** Work it out from the anchor:
  - backwards: anchor minus the lines after that day up to the anchor;
  - forwards: plus the lines after the anchor.
- **Gaps.** A day inside a gap counts as unknown, never a guess. A gap is a stretch with no import, and no typed line, covering it.
- **Totals.** Per currency, never mixing currencies. Leave out closed accounts and accounts the person excluded from totals.
- **Outputs.**
  - today's balance per account, with its source ("账单 2026-11-30" or "你填的 12-19");
  - the net total per currency;
  - month-end totals for the last 12 months, with unknown months marked.

## 2. Accounts with no statement balance

- A CSV with no balance gives nothing to anchor on. Such an account shows "还不知道余额 / Balance not known yet", with "填现在的余额 / Enter today's balance".
- The typed amount and its day are stored on the account as an optional field (`balance: { amount, on }`).
  - Add it the way other optional fields were added: the record check, export JSON and restore.
  - Old vaults read as before. Don't touch `tests/golden-format.test.ts`.

## 3. Where it shows

- **Home card "你有多少 / What you have"** (`Dashboard.tsx`, below the month card):
  - the net total per currency;
  - change since last month;
  - a 12-month line, broken where unknown.
- **The card opens a screen** listing accounts:
  - grouped as cash and savings, then credit and loans;
  - each with balance, source and day;
  - tapping an account opens its lines (the existing ledger filter).
- **Charts** use the existing chart primitives and tokens (night text only where the design rules say so).
- **When nothing is known,** the card invites the person to import a statement with balances or type one, and is never empty or zero.

zh and en, tokens, 48px.

## Tests (invented data only)

- **Anchoring.** Backwards and forwards from a statement; the newer of a statement and a typed balance wins.
- **Credit cards.** One owed shows below zero, and net worth subtracts it.
- **Gaps** become unknown months; currencies are never mixed; excluded and closed accounts are left out.
- **Typed balance.** It is stored and synced, passes the record check, export and restore, and an old vault without it still opens.
- **Browser walk.** `scripts/check-app.ts` walks the home card and the screen in the demo (give the demo accounts balances), in zh and en.
- **Checks.** The usual ones in `tools/moneylens`.
- **Records.** Brief, status and this card index. Not SEC-9 (no new data leaves the device); Claude reviews.
