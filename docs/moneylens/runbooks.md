# MoneyLens runbooks (ADM-3)

Written 2 December 2026. For the operator (Steve) and the second person he names (ADM-5). Each
runbook is a list of steps that need no knowledge of the code. Where a step needs a developer, it
says so. Where the repository has not decided something, the step says so too, and the list at
the end collects those points.

These runbooks point to what is already written instead of repeating it:

- Shutting MoneyLens at once, and closing it with notice: [`server-shell.md`](server-shell.md),
  "The gate" and "Closing, or shutting at once". The reasons are in
  [`security-assessment.md`](security-assessment.md) 1.23.
- A breach of personal information: [`breach-runbook.md`](breach-runbook.md) (PRIV-9). It is
  another task's file.
- The monthly cost check: [`cost-sheet.md`](cost-sheet.md).

## Before you start: where things are

- **Cloudflare dashboard**, Workers and Pages → `moneylens`. The Worker that serves
  `money.changle.ca`. Its pages:
  - Metrics: requests, errors and CPU time for this Worker.
  - Logs: only what the code itself writes, which is the kind of an error and never its words
    (OBS-1). There is no line for each request (`invocation_logs: false` in
    `tools/moneylens/wrangler.jsonc`), so the logs never hold a person's address, cookie or data.
  - Settings → Variables: `GATE`, `ALLOWED_ACCOUNTS`, `CLOSING` and the quotas. Changing them
    needs a Cloudflare login. Never change or show a secret.
  - Deployments: which version is live, and when it went out.
- **Cloudflare dashboard**, Workers and Pages → Durable Objects. The two object classes,
  `VaultDO` (one per account) and `Registry` (one in all). Requests, rows read and written, and
  storage.
- **GitHub**, repository `jiangchangle0724-del/Changle`. Every merge into `main` that touches
  `tools/moneylens` deploys the Worker. Each Cloudflare build shows as a check on the merge
  commit ("Workers Builds: ..."). Recent merges are under Pull requests → Closed.
- **The brief**, [`docs/briefs/moneylens.md`](../briefs/moneylens.md). Every decision and every
  incident is written there with its date. Never write real people's data, keys or tokens there.
- **What the operator cannot do.** Nobody can open a person's vault, read their transactions, or
  recover a lost passphrase together with a lost recovery code (VAULT-5). The operator sees
  ciphertext, sizes and times only.

## 1. Incident response

Use this when something looks wrong: errors, a page that does not answer, a change nobody
expected, a report from a user, a letter about an erasing nobody asked for.

1. Write down the time (with the time zone), what was seen, and who saw it. Use the brief, not a
   chat with another AI, and leave out anyone's address, statements or amounts (SEC-12).
2. Decide whether people's data or keys may be at risk. Signs that they may: a merge into `main`
   that nobody asked for, a login to GitHub or Cloudflare that was not yours, settings or secrets
   changed in Cloudflare, code on `money.changle.ca` that looks different, a report that someone
   else read or changed a vault.
3. If they may be at risk, shut MoneyLens at once: set `GATE` to `closed`, as in
   [`server-shell.md`](server-shell.md), "Closing, or shutting at once". Nothing is erased. Then
   go to step 7.
4. If not, look:
   - Cloudflare, `moneylens` → Metrics: is the error rate up, are requests far above normal,
     does every request fail?
   - Cloudflare, `moneylens` → Logs: which kinds of error, since when. Lines worth knowing:
     "the sweep did not believe the accounts service" and "the sweep found every account
     missing" (security assessment 1.8, the weekly sweep); `moneylens: closed: N erased, none
     left` (a closing has finished).
   - A monitor email (the four under "Set up outside the repository" below): first split the
     counted requests by `requestSource` (Cloudflare's SQL, dataset `events.httpRequests`). Only
     `eyeball` requests are visitors. `earlyHintsCache` is Cloudflare looking up its own Early
     Hints: a miss is logged as a 504 that nobody sees. On 4 December 2026 five of those in five
     minutes set off "server errors" while the Worker answered every request, so that monitor
     leaves them out since then. `edgeWorkerFetch` is a request from a Worker, ours or someone
     else's.
   - Error 1027 on `money.changle.ca` means the site's daily Worker requests are used up
     (server-shell.md, "What the platform allows"). Go to [`cost-sheet.md`](cost-sheet.md).
   - The status pages of Cloudflare and GitHub, and whether `changle.ca` signs in. If one of
     them is down, go to runbook 4.
   - GitHub: the latest merges into `main` under `tools/moneylens`, and whether their
     Cloudflare build passed.
5. If a merge broke something, revert that pull request on GitHub (the "Revert" button opens a
   new pull request) and merge the revert once CI is green. The merge deploys the old code.
   Cloudflare also keeps earlier versions of the Worker under Deployments; rolling back there is
   not described in this repository (to confirm before relying on it).
6. If an account was taken over, go to runbook 3. If data was lost, go to runbook 2.
7. If personal information may have been seen, changed or lost by someone who should not have
   it, follow [`breach-runbook.md`](breach-runbook.md). That file decides whom to tell and when.
8. What to tell users:
   - Today the gate is open to the owner's account alone, so the only user is Steve.
   - With the gate shut, every screen says "closed" and nothing more.
   - Later, with more users: MoneyLens has no email of its own. Security notices go through the
     accounts service's mail entry (LIM-3, PRIV-9), which today carries only the erasing letters.
     How to tell every user of an incident is not decided (see the list at the end).
9. It is over when: the cause is known, the fix is merged and deployed, the gate is where Steve
   wants it, and a dated line in the brief says what happened, what was done and what is left.

## 2. Restore from recovery history

Cloudflare keeps 30 days of history for each SQLite-backed Durable Object, so one account's
database can be put back to an earlier time (BAK-1; security assessment 1.12, "The recovery
window").

1. Use it when an account's data on the server was lost or damaged: a bug, a platform fault, or
   a vault erased that its owner did not want erased (security assessment 1.11, limits). It does
   not help someone who lost both the passphrase and the recovery code: the restored vault is
   still locked with them.
2. Check the time. Only the last 30 days can be restored. Write down the account and the time to
   go back to, just before the loss.
3. Confirm that the person asking controls the account (PRIV-7). For now that is Steve's own
   account.
4. Tell the person what a restore does: the whole database goes back, the vault, its ways in,
   the sessions and the events log with it. Anything written after that time is gone from the
   server. A device that still holds newer data will stop syncing and say the server's copy went
   back (security assessment 1.6); the person should export from it first (Privacy and data →
   Export).
5. Take the account off `ALLOWED_ACCOUNTS` (Cloudflare, `moneylens` → Settings → Variables, or
   `wrangler.jsonc` and a merge), so that no request writes to it during the restore. This takes
   effect at once. While the account is kept out, a waiting erasing is put off, not done
   (security assessment 1.11, limits).
6. The restore itself needs a developer. There is no button for it: code in the account's object
   asks for the earlier point (`getBookmarkForTime`, `onNextSessionRestoreBookmark`). That code
   does not exist yet, and the restore drill on a synthetic user (T-17) is still to be done
   before Phase 2 ends. Ask for it as a reviewed change (SEC-9), with the account and the time.
7. After the restore, end every session of that account. A restored database can bring back
   sessions that had been ended, and the decision is that the restore runbook ends them all with
   `accountChanged` (server-shell.md, "Decided here"; security assessment 1.8). `accountChanged`
   is reachable only from the accounts service, so the developer doing step 6 must also do this.
   (A fallback that needs no code: keep the account off the list for 12 hours, the longest a
   session can live, ARCH-4. Not decided as the way; see the list at the end.)
8. Put the account back on `ALLOWED_ACCOUNTS`.
9. Ask the person to sign in, open the vault and check the data. On a device that says the
   server's copy went back: export, then take the server's copy (security assessment 1.6).
10. It is over when the person confirms the data, every device syncs again, and a dated line in
    the brief records the account (by "the owner's account" or a made-up label, never the id or
    address), the time restored to, and why.

Not known yet: whether an account emptied by deletion (`deleteAll`, `Internal.accountGone`) can
be restored the same way (security assessment 1.12). And the history also holds an erased vault's
wrappers for 30 days (security assessment 1.11, limits).

## 3. Account takeover

Someone else has the account's mailbox, or a signed-in device. Signs: a device on "Devices and
activity" that is not the owner's, or one that opened the vault; a vault erased that the owner did
not erase, or a letter saying so in the account's mailbox (security assessment 1.11, "Letters to
the account's mailbox", and 1.32; the letter goes to the account's address and to one it changed
from in the last 30 days). Wrong tries at a passphrase, listed at the end of that screen, are only
what versions before the account key recorded.

1. Take the mailbox back first, outside changle.ca: change its password and sign out its other
   sessions. Whoever holds the mailbox can sign in to changle.ca again.
2. At changle.ca, sign the account's other phones out. Signing out of MoneyLens and signing out of
   changle.ca are two things: a browser still signed in at the main site comes back with one
   press (security assessment 1.10, limits).
3. If the mailbox cannot be taken back, change the account's address at changle.ca to a new
   mailbox. The accounts service then calls `accountChanged`, which ends every MoneyLens session
   of the account (server-shell.md, "The other way in").
4. In MoneyLens, Devices and activity → "Sign out all other devices".
5. On the same screen, read what happened. If a device that is not the owner's opened the vault,
   someone else knows the passphrase or the recovery code and has had the key. Then:
   - in Privacy and data, change the passphrase and make a new recovery code (security
     assessment 1.20);
   - treat what that device could read as exposed, and follow
     [`breach-runbook.md`](breach-runbook.md).
6. Since D1′ (3 December 2026, `account-key.md`) whoever signed in to the account could open the
   vault, export it and erase it: look in devices and records for `unlocked`, `exported` and
   `vault-erased` from the session. An erasing waiting on an old vault (one made with a
   passphrase) is still called off by opening it with the passphrase or the recovery code.
7. If the operator needs to stop everything for that account at once, take its id off
   `ALLOWED_ACCOUNTS`. Nothing reaches the account's database from the next request, and a
   waiting erasing is put off while it stays off. Put it back once steps 1 to 4 are done.
8. If the vault was erased already, go to runbook 2 (within 30 days).
9. What to tell the person: what was seen (which devices, when), what was done, and that whoever
   signed in could read the vault (D1′), so the mailbox's security is the vault's.
10. It is over when: only the owner's devices are listed, no erasing is waiting, the mailbox is
    secure, and the brief has a dated line.

## 4. Vendor outage

What still works when each one is down. Check the vendor's status page first, then
`money.changle.ca` and `changle.ca` yourself.

**Cloudflare down.** It hosts the Worker, the databases and `changle.ca`, so nothing of
MoneyLens works. Opening a vault needs the server each time (security assessment 1.9, "What the
device must not do"), so nobody can open one, even with the sealed copy in their browser. Data
is not lost by an outage: the server's copy is the durable one (VAULT-4). Exports people already
made are their own files. There is nothing to do but wait. Afterwards, look at `moneylens` →
Logs and Metrics for errors since then.

**The accounts service down** (`changle-rooms`, which serves sign-in at `changle.ca`):

- Nobody can sign in to MoneyLens: a sign-in trades its code with the accounts service.
- A session already open keeps working until it idles out (30 minutes) or reaches 12 hours
  (ARCH-4). Other requests do not ask the accounts service.
- The weekly sweep gets no answer, writes nothing, and tries again a day later (security
  assessment 1.8, "The weekly sweep").
- Letters about an erasing wait: the account's object tries again every hour until the service
  takes them (1.11).
- Holds from the main site (codes used up, phones signed out) cannot reach MoneyLens, so they do
  not put a waiting erasing off. This case is "still not seen" on the platform (1.11, limits).
  If an erasing is due during a long outage and its owner may be kept out, take the account off
  `ALLOWED_ACCOUNTS` until the service is back: that puts the erasing off.
- Sign-in codes are sent by Resend through the accounts service. If Resend is down, nobody gets
  a code, with the same effect as above.
- Tell users: nothing is lost; sign in again later.

**GitHub down.** Users notice nothing: the Worker runs from Cloudflare. What stops: merges, and
so deploys. To shut the gate while GitHub is down, change `GATE` in Cloudflare (`moneylens` →
Settings → Variables). When GitHub is back, make `wrangler.jsonc` say the same and merge at once:
every deploy from `main` puts the variables back to what `wrangler.jsonc` says (`keep_vars` is not
set), so the next merged change under `tools/moneylens` would open the gate again.

It is over when the vendor's status page says resolved, a sign-in and an opening work, and the
brief has a dated line if anything had to be done.

## 5. Monthly cost check

The steps and the table are in [`cost-sheet.md`](cost-sheet.md). Do it in the first week of each
month, for the month before. In the same sitting: `/.well-known/security.txt` says when it expires
(`Expires`, in `src/server/disclosure.ts`); when that is less than two months away, move it a year
on in a pull request.

## Set up outside the repository (3 December 2026)

- `security@changle.ca` and `privacy@changle.ca` forward to the operator's mailbox (Cloudflare Email Routing; every
  other address at changle.ca is dropped). `/.well-known/security.txt` and its policy name them (SEC-14).
- Four Cloudflare monitors (Notifications, Monitors) email the operator when money.changle.ca has more than usual of:
  5xx answers ("server errors", from 3 in five minutes); 401, 403 and 422 answers ("refused sign-ins and wrong
  proofs", from 10); 429 answers ("limits reached", from 3); requests to `/api/` ("unusual request volume", from 300)
  (SEC-16). They look at counts only, never at a request's contents. "Server errors" leaves out Cloudflare's own
  Early Hints lookups (`requestSource` `earlyHintsCache`) since 4 December 2026 (runbook 1, step 4).
- A configuration rule ("MoneyLens: nothing added to its pages") keeps Cloudflare's Web Analytics beacon, Zaraz,
  email obfuscation and Rocket Loader off money.changle.ca. Bot fight mode and continuous script monitoring can only
  be switched for all of changle.ca on the free plan and are left on: the bot script is blocked by MoneyLens's CSP,
  and the script monitor's reports (addresses only) go to Cloudflare.
- Rate limits are the Worker's own (`TRADES`, `ASKS` in `wrangler.jsonc`): the zone's one free rate-limiting rule is
  Cloudflare's leaked-credentials rule.

## The inbox's email (20 December 2026)

Statements emailed to MoneyLens (IMP-10, security assessment 1.33) go to `money+<secret>@changle.ca`. changle.ca
already routes email (above), so no DNS record changes. In the Cloudflare dashboard, changle.ca, Email, Email Routing:

1. Settings: turn on **Subaddressing**, so that `money+<anything>@changle.ca` follows the rule for `money@changle.ca`.
2. Routing rules, Custom addresses, **Create address**: `money@changle.ca`, action **Send to a Worker**, destination
   `moneylens`. The catch-all stays as it is (drop).
3. Check: in MoneyLens, turn the inbox on (Import), mail an invented PDF, and an invented zip, to the address shown, and see them listed.

To stop all email to the inbox at once: disable or delete that rule (the Shortcut way keeps working). One person's
address is stopped by that person making a new one, or turning the inbox off. A message turned away is rejected with a
plain reason, which the sender's mail server reports to the sender. Email Routing's activity log (Cloudflare) lists
messages with sender, recipient and subject: it is Cloudflare's record, said in the privacy notice; do not export it.

## Not decided in the repository

Steve, or the chat that owns MoneyLens, should settle these. Until then the steps above say what
to do instead.

- The second person (ADM-5): not named. Who it is, and whether they get merge rights on GitHub or
  the right to change the Worker's settings in Cloudflare, is Steve's (brief, "等 Steve 的事" 5).
- Telling every user of an incident or an outage: no channel is decided.
- Restoring a database: no code, and the drill (T-17) is not done. How the operator calls
  `accountChanged` for one account after a restore is not built; the 12-hour fallback in runbook
  2 is not decided.
- Whether an account emptied with `deleteAll` can be restored (BAK-3; security assessment 1.12).
- Rolling back a deploy in Cloudflare instead of reverting on GitHub: not described.
