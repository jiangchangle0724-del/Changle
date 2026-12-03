# C34: the passkeys page when there are none; a month of the year's report opens its review

Written by Claude Code for Codex, 2026-12-02. One branch, one PR: `codex/moneylens-c34-polish`.
Read `docs/codex-tasks/moneylens/README.md` first, and `AGENTS.md` ("Design").

## What

1. **Passkeys, none yet** (`web/app/ui/Passkeys.tsx`). Today an open vault with no passkey shows
   one plain line (`passkeysNone`) between the lead and the add button. Make it an empty state worth
   looking at, like the rest of the app's redesign (see `first.tsx`, `art.tsx`, `glyphs.tsx`):
   - a small drawing made from what the app already has (a key or a fingerprint in the style of
     `glyphs.tsx`; no new image file, no new dependency), `aria-hidden`;
   - one short line that says what a passkey gives (open the vault with Face ID, a fingerprint or
     Windows Hello on this device), and one that the passphrase and the recovery code are still
     what opens it on a new device;
   - the existing add button stays where it is and does what it does. With `here === "no"` (this
     device cannot make one) the empty state says so instead of offering it, as now.
   Every word in Chinese and English in `web/app/i18n.ts` (same placeholders in both). Running text
   uses `--leading`.
2. **A month of the year's report opens its review** (`web/app/ui/Report.tsx`, `App.tsx`). In the
   year's table each month's column heading becomes a button (keep the `<th scope="col">`, put a
   `<button>` inside it) that opens that month's review, the way `Overview.tsx` line ~92 does
   (`review(month)`, month as "YYYY-MM"). Only months that have something in that year's report and
   are before this month are buttons; the others stay plain text. `Report` gets an optional
   `review?: (month: string) => void`; `App.tsx` passes `review` (the function at line ~195);
   `Demo.tsx` passes nothing, so the demo's months stay plain. The button's accessible name names
   the month and what it does (for example 「看 11 月的小结」 / "See November's review"; a new key in
   `i18n.ts`, or `reviewOpen` if it fits), and it is at least 44px tall in the table's row, or the
   heading row is tall enough for it. Printing (`@media print`) shows the months as text.

## Only these files

`web/app/ui/Passkeys.tsx`, `web/app/ui/Report.tsx`, `web/app/ui/App.tsx` (one prop),
`web/app/i18n.ts`, `web/app/styles.css`, `scripts/check-app.ts`, and this card and its row in the
README's table. Nothing under `src/server/` or `src/vault/`.

## Tests and when it's done

In `tools/moneylens` (Node 22): `npm ci`, then

- `npx tsx --test tests/design.test.ts` (tokens only: `var(--…)` for colors, sizes, spacing,
  corners, timings; no `style=`; no text written in JSX; every animated selector listed in the
  closing reduced-motion block);
- `npm run typecheck` and `npm test`;
- `SHOTS=<a folder> npm run test:app` (runs the real Worker locally with wrangler and a real
  Chrome; axe on every picture). The existing `passkeys-none` picture shows the new empty state;
  add one picture after a month's button is pressed: the review screen open on that month (assert
  its title names the month), and back to the report.

Paste the output of each command into the PR, as text. No real financial data anywhere: the app
check's data is invented. Don't merge, don't push to `main`, don't deploy.
