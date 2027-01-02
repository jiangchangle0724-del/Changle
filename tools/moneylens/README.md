# MoneyLens

A personal finance organizer for changle.ca: statement files exported from a bank's own website
are read in the browser, reconciled, de-duplicated and classified, and kept in a vault that is
encrypted before it leaves the device. The app runs at **money.changle.ca** (since 2026-11-27, open
to the owner's account alone). The main site's page changle.ca/tools/finance carries a signed-in
person over; an intro page and a card on the Tools tab are still to come.

The requirements are `docs/moneylens.md` (their IDs, like `ACC-2` and `T-10`, are used in the code
and tests). The decisions taken, where it stands and what is next: `docs/briefs/moneylens.md`.

## Three rules before touching anything

1. **No real financial data, anywhere but inside the product** (SEC-12). Not in fixtures, tests,
   screenshots, pull requests, logs, or any AI tool. Every sample in `tests/` is invented.
2. **Exposure is a gate on the server, not a held-back merge** (SEC-10). Merging deploys, as
   everywhere in this repository; MoneyLens stays behind its allowlist until the owner opens it.
3. **Sign-in, session, crypto, sync and authorization changes need a recorded review by someone
   who did not write them** (SEC-9), in the pull request, before merging.

## What is here

`src/core/`: the rules, with no browser and no Cloudflare in them, so tests import them directly.

| File | What it does |
| --- | --- |
| `money.ts` | Amounts as whole smallest units (ACC-1); reading and writing them as text, digit by digit |
| `dates.ts` | Calendar days as the statement wrote them (ACC-5); day arithmetic |
| `text.ts` | Bytes to text; tidying; account and card numbers cut to their last four digits (IMP-6); `swap`, for a pattern that minds what stands before it |
| `csv.ts` | A CSV reader with limits |
| `sniff.ts` | What a file is, from its bytes (IMP-4) |
| `ofx.ts` | The OFX/QFX parser, one for every bank (IMP-3) |
| `anycsv.ts` | A CSV file from any bank: the layout is worked out from the file, what the file leaves open is said, and the layout is kept with the account (IN-2 as amended) |
| `read.ts` | The front door for a file: sniff, hand it to the reader for its format, or refuse with a reason |
| `zip.ts`, `zippass.ts` | A zip's list and what is in it, and the two ways one is locked with a password |
| `xlsx.ts` | An Excel workbook's first sheet as CSV text |
| `xls.ts` | The same of an old Excel workbook, and of a web page's table given out as one |
| `qif.ts` | A QIF, which some credit unions still offer, as the CSV text any other bank's file is |
| `walletfile.ts` | The files Alipay and WeChat Pay export of a person's own payments |
| `walletpdf.ts` | The PDF the two apps make of the same payments for others to see: its ruled table put back in cells, then read as those files are |
| `reconcile.ts` | Opening balance plus lines equals closing balance, to the cent (ACC-2) |
| `dedupe.ts` | Duplicates across overlapping files of one account (ACC-3), two kinds of file that go by two days included |
| `transfers.ts` | Pairing moves between the user's own accounts and card payments (ACC-4), by what the two lines say of each other and what the person said of two like them; the vault's side is `src/app/moves.ts` |
| `sums.ts` | Words that only a sum of the lines has ("Closing totals", 合计): no transaction, whatever day stands before it. The readers of PDFs and tables ask it of every row |
| `how.ts` | A line's wording taken apart: how its money moved, and whom it went to or came from; whether that is an account of the user's own (`betweenOwn`) or a credit card (`paysACard`) |
| `currency.ts` | The currency a PDF statement says its amounts are in, by what its account is called or what it says of all of them |
| `kinds.ts` | What tells one kind of account from another where its statement does not say: what the lines of a bank account, of a savings account and of a card are called, and which way what is paid goes beside what is bought (`whoPays`) |
| `aft.ts` | What an automatic payment is for, by the national code or description it carries ("PAY/PAY", "Insurance") |
| `trade.ts` | What kind of merchant the bank itself says a line's is ("Grocery Stores, Supermarkets"), and the category that is |
| `packed.ts` | The merchants the app knows as it downloads them, taken apart (`scripts/pack.mjs` packs them at build time, a third of the size) |
| `classify.ts` | Categories, rules, merchant aliases, the dictionary, the words that say what kind of place one is, and their order (CLS-1 to CLS-3) |
| `places.ts` | What kind of place a shop is by its city's own list: a name as it is compared, its number, the file of them, and the look-up |
| `analytics.ts` | Income, spending and totals by category, per currency |
| `recurring.ts` | Subscriptions and regular bills found in past transactions |
| `rhythm.ts` | What comes round and on which day: every so many days, or on a day of the month (or two), and where a weekend or a holiday moves it; bills and pay go by the same |
| `pdftext.ts` | The text of a PDF as runs with where they sit on the page, and those runs gathered into lines (IMP-4) |
| `pdfcells.ts` | What such a statement is read from: the cells of a line, an amount and a day as printed, a row of column names |
| `pdfrows.ts` | A table set as a web page sets one (names over several lines, the amounts beside the middle of them) put back in rows of one line |
| `pdfstatement.ts` | A statement in PDF read into its lines and its balances, from those runs: the table found by its row of column names (IMP-3) |
| `model.ts`, `ids.ts` | The shapes kept in the vault; random 128-bit identifiers (ISO-3) |

`src/vault/`: the vault's cryptography (the browser's own WebCrypto and nothing else), and keeping
its records on a device and on the server. What it does and what it does not is in
`docs/moneylens/security-assessment.md`. **Changes here need a recorded
review by someone who did not write them before merging** (SEC-9).

| File | What it does |
| --- | --- |
| `crypto.ts` | Sealing and opening chunks with the vault key (VAULT-1 to VAULT-3). The key is made on the device (`draftAccount` in `src/app/door.ts`) and kept by the server sealed with its own key: the account way, D1′ (`docs/moneylens/account-key.md`, `src/server/ways.ts`) |
| `records.ts` | What is inside a chunk of records, and how two copies of one chunk are merged, record by record and field by field (VAULT-4) |
| `sync.ts` | `Store`: every record in memory while the vault is open, packed into sealed chunks; the cache on the device and the server as the store sees them; receiving, merging and sending (VAULT-4) |
| `memory.ts` | A server and a cache in memory. The server is the rule book for the real one, which is not written yet, and what the demo will run on |

`tests/golden-format.test.ts` keeps a chunk and an account way made once from invented keys (12 December 2026).
**Never make them again.** If one stops opening, the change that broke it would lock real users out of their vaults:
a stored format changes only with a new version that still reads the old one. (It replaces `tests/golden.ts`, a vault
made with a passphrase, which went with passphrases in C39.)

## The server's side, so far

When sync reports `server-older`, the home and syncing screens lead to **Privacy and data**.
Choose **Put this device's copy back** to merge and keep records from both copies; the confirmation
warns that records deleted on only one side may return. Or choose **Use the server's copy**:
transactions CSV and settings JSON exports are offered first, then a separate confirmation clears
only this device's cache and fetches the server's copy. Unsent local edits are lost on that path.
Successful recovery reloads the screen; an offline fetch can be retried after reconnecting.
The wire format and encryption are unchanged. See assessment 1.26 (C50; Claude SEC-9 review required).

同步报 `server-older` 时，首页和同步屏幕可进入**隐私和数据**。选**把这台设备的账送回服务器**，
合并保留两边记录，确认时说明单边删除可能回来；或选**改用服务器的账**，先提供交易 CSV 和设置 JSON
导出，再单独确认清除本机缓存，从服务器重新取账，此路会丢失未发送修改。成功后重载；断网拉取失败
可联网重试。传输格式和加密未改。见安全评估 1.26（C50，须 Claude 按 SEC-9 审查）。

`src/server/chunks.ts`: the two calls of sync (pull and push) as the server will run them, as
plain functions on one person's own SQLite database, which is what a Durable Object has. It is
the rule book in `src/vault/memory.ts` over again, and `npm test` runs every test of the store
against both (`tests/sync-sql.test.ts`, on Node's SQLite through `tests/sqlremote.ts`). What its
database holds, and why the digest is worked out and not kept, is in the assessment (1.6, "The
server's code").

`src/server/sessions.ts`: who is signed in, kept in the same database. Signing a device in,
recognizing its token (only the token's hash is kept), the two time limits (30 minutes quiet,
12 hours in all), ending one session or all of them, and the list a person sees.
`src/server/request.ts`: the two cookies as text, and whether a request came from a page of
ours (`Origin`, exactly). Both are in the assessment (1.7). For whoever writes the Worker:

- Hash first, then ask: `checkSession(db, await hashOf(token), Date.now())`. Nothing that waits
  may come between a function's first read and its last write.
- The account id in the cookie only picks the database. Never answer from it.
- Everything that reads or changes a person's data is a POST, refused unless `fromOurOrigin`
  says yes. A GET hands out pages and nothing else.
- `ctx.storage.transactionSync` goes behind `atomically`. No `BEGIN` in a Durable Object.

`src/server/worker.ts` is the Worker that serves them, with each person's Durable Object
(`VaultDO`), the registry of accounts (`Registry`) and the accounts service's way in
(`Internal`). It decides nothing itself: `gate.ts` reads the operator's settings (the origin,
the gate, the quotas), `account.ts` is everything one person's object does (signing in, and
every request that comes with a session), `registry.ts` notes which accounts have signed in,
and `wire.ts` is how a push and the answers to sync are written for HTTP (a frame, not JSON:
the reason is in the assessment, 1.8). `src/web/remote.ts` is the device's end of it.
`src/vault/protocol.ts` is what both ends go by; neither imports the other.

`flows.ts` is what is done across more than one object, and in which order: trading a code for
a session, and the accounts service's two notices (an account is gone; its address changed).
The order is a rule: a notice sets the registry's stamp before it does anything else, a sign-in
reads the stamp before it trades its code, and the account's own object reads it again, and
looks at its own count of notices, right before it opens the session. Whoever adds a step that
touches another object adds it there, and to `tests/flows.test.ts`, which runs a sign-in and a
notice in every order their steps can come in and checks, after every step, that the registry
knows of every database there is. In `VaultDO.signIn` nothing that waits may come after
`signInHere` has asked the registry; and a method that does a notice's work on an object counts
it first (`this.noticed++`) and only then does the work (`tests/objects.test.ts`).

`ways.ts` is the way into a vault as the server keeps it: since D1′ (`docs/moneylens/account-key.md`) one, the
account's, which is the vault key sealed with the server's own key, bound to the account and the vault. The
passphrase, the recovery code and passkeys were taken out in C39 (12 December 2026); older records still name them
(devices and records), and the `ways` table keeps its columns. For whoever writes the screens:

```ts
const { vault, ways, unlocked } = await post("vault"); // which vault, and its way in (kind "account"); nothing to open it with
const { key } = await post("vault/open", { vault });  // 200 { key } | 404 no-vault | 409 another-vault
```

- Making a vault: `draftAccount()` and `keep` in `src/app/door.ts`, which is `vault/start` with
  `{ vault, ways: [{ kind: "account", key }] }`. The server seals the key before anything else is done and keeps only
  that; the session that made it has the vault open. Before the first vault, what is to be agreed to comes first
  (428 `consent`, CON-1).
- Sync answers 423 until the session has opened the vault: `HttpRemote.locked`. Open it again (`vault/open`).
- When the vault locks (fifteen idle minutes, VAULT-3, or the person locks it): drop the key
  from memory, and tell the server (`vault/lock`). Never keep the key in storage.
- `sessions` answers each signed-in device with `unlocked` and `opened`. `unlocked` is the
  session's own word that it holds the vault open, and a session is a browser: any of its pages
  can say it locked while another holds the key. `opened` is what the server knows: the
  session has opened the vault since it signed in. A screen says "has opened" or "has not",
  and never "locked", of a device (assessment 1.9). `events` answers the newest 50 lines and,
  whatever came after them, the newest 30 wrong proofs, with `wrong`, their number in the last
  day. Read both with `src/app/devices.ts`, which takes them whole or not at all.

Erasing an open vault (`vault/erase`, naming its vault; `src/server/erase.ts`, assessment 1.27):
`src/app/erase.ts` reports the result. It erases immediately; `src/server/mail.ts` queues at most
three confirmation letters per account in any rolling 24 hours, counting delivered letters too.
A fourth erasure still erases normally without a letter; a slot returns after 24 hours. Queuing
and delivery failures never stop erasure. Mail the accounts service did not take is retried.
每个账号滚动 24 小时最多排三封确认信（已送达的也计数）；第四次仍照常清空，不排信，
24 小时后额度恢复。排信或发信失败都不会阻止清空。 The seven-day waiting erasure and its
cancellation were retired in C49 (merge no earlier than 20 December 2026). The legacy `erasing`
and `mail_asked` tables remain untouched and unread. `Internal.accountHeld` validates and
acknowledges the main site's notices without changing anything; the accounts service still calls it.
Erasing goes table by table: add any new vault data to `eraseVault`, `forgetChunks` or `forgetWays`.
Deleting a changle.ca account and the weekly sweep still erase its data as before.

The events log: every line is written by `note` (account.ts), which lets go of the lines too old
and of its own kind's past the 500 (openings: one line for each session, at its latest, and eight
sign-ins a day for a year), and keeps the label of the line's device. A line written another way would hold its kind to nothing.

**A new table in a database that already exists.** An account's tables are made at its first
sign-in (`signIn` in `account.ts`), and accounts exist. A table added after that is in none of
their databases. So whatever reads or writes a new table makes sure of it first, with `CREATE
TABLE IF NOT EXISTS` (`openedTable` in `ways.ts` is the pattern), and a test drops the table
before each of the things that touch it (`tests/ways.test.ts`). A change to a table that exists
(a column, a key) needs more than that: write the plan into the assessment first. It has been done
once, the events log's `label` (assessment 1.8): a column that may be null, added by `eventShape`
where SQLite says the table lacks it (`pragma_table_info`), and a test that drops it
(`tests/openings.test.ts`).

**Published since 2026-11-27.** Cloudflare builds the Worker `moneylens` from `main` whenever
something under `tools/moneylens` changes (Workers Builds: root directory `/tools/moneylens`, no
build command, deploy command `npx wrangler deploy`, production branch `main`, no builds for
other branches, build watch path `tools/moneylens/*`; the build image runs Node 24, CI runs
Node 22). A build Cloudflare leaves queued (it happened to #1490 on 2026-12-12: the suite stayed "queued" with no run) is started by the next push that changes `tools/moneylens`; check the live bundle's name after a merge. `wrangler.jsonc` is the Worker's settings; there are no secrets. The gate (`GATE`:
`closed`, `owner` or `list`) is open to the owner alone: the one account id in
`ALLOWED_ACCOUNTS`, and only while the accounts service calls it the site owner's. Letting
anyone else in is Steve's decision and waits for the conditions of Phase 3
(`docs/briefs/moneylens.md`). To shut it, set `GATE` to `closed` and merge: from the next
deploy every route answers "not open yet" and hands out nothing.

`npm run test:server` runs the Worker on Cloudflare's own runtime on this machine (`wrangler
dev`) with a stand-in for the accounts service (`tests/accounts`), which is also the door the
tests come in by. It is not part of `npm test`. The Worker's own files are type-checked against
Cloudflare's types by `src/server/tsconfig.json` (`npm run typecheck` runs both).

## The app's pages

`web/app/` is the app a person sees at money.changle.ca, as far as it goes yet: the door
(signing in, making a vault, opening it, locking, signing out), the devices that are signed
in with what has happened on the account, importing a statement (`Import.tsx`), and erasing the
vault (at once with it open: `Erase.tsx`). Preact, built by
`scripts/build-app.mjs` into
`dist/app`, which the Worker hands out (`src/server/worker.ts`, `page`; `assets` in
`wrangler.jsonc`). What each step does is `src/app/door.ts`, plain functions over one way of
asking the server, tested without a page; `src/app/idle.ts` is the fifteen minutes;
`src/app/devices.ts` reads the list of devices and the events, and says what came of signing a
device out; `src/app/erase.ts` asks for immediate erasure; `src/app/importing.ts` is what
the import screen asks of the readers, `src/app/answers.ts` what it asks of the person (the
questions a file leaves open, the columns the person names), `src/app/saving.ts` what it says
once a statement is saved and sent, over `src/app/incoming.ts`. Assessments 1.10 to 1.12 have the
reasons.

The readers are not in the app's script, and neither is PDF.js (UX-7). The readers run in a
worker of their own, `assets/reader-<hash>.js` (`web/app/reader.ts`, doing
`src/app/readerjob.ts`), started when a file is first read and given 30 seconds a reading
(`src/web/readerload.ts`). PDF.js is two scripts of its own, `assets/pdf-<hash>.js` and its
worker `assets/pdf-worker-<hash>.js`, loaded only when a PDF is chosen (`src/web/pdfload.ts`;
`web/app/pdfjs.ts` puts it on `globalThis.MoneyLensPdf`). All three are built beside the app's
script, which carries their names. The page's policy allows a worker from the page's own origin
(`worker-src 'self'`) and nothing more: never start a worker from a blob or a data URL here. The
import screen imports nothing from the readers but types: import a reader into the app and it
is back in the app's script (the browser check looks).

The merchants the app knows (`src/app/dictionary.ts`, `dictionary-zh.ts`, `placewords.ts`) are not in its script either: they come as a
file of their own, `assets/shops-<hash>.txt`, fetched while a vault is being opened (`src/web/shopsload.ts`), and no
vault is shown before they are here (`App.tsx`, `shown`). Anything that files or names a line takes them from
`src/app/shops.ts`, which the build swaps for that; import a list itself into the app and it is back in the first
download (the budget looks). So the lists can grow: only an open vault pays for them, once. The shops in the cities' own
lists are a file by themselves, fetched later still ("Shops that none of these has", below).

**Phones that are not the newest** open it too, from about Safari 15.4 and Chrome 93 on (by what the code uses; no
such phone was at hand). A test and the browser check hold it to that (`tests/older-phones.test.ts`; the check opens the
demo with what such a phone lacks taken away, in its workers too, and reads a CSV and a PDF). Two things would
leave one with an empty page or white words on white, and are easily written without noticing:

- A pattern that looks behind itself (`(?<!…)`, `(?<=…)`; Safari has it since 16.4). Use `swap` (`src/core/text.ts`),
  which asks what stands before a match in a function of its own.
- `color-mix` (Safari since 16.2). Go on writing the styles with it: the build works out every mix of colours that
  never change (`scripts/mix.mjs`), and puts the nearest plain colour behind one that is known only on the page
  (`currentColor`, an account's `--card`).

PDF.js is built for such a phone as well (`scripts/build-app.mjs`): it takes `Promise.withResolvers` for granted, which
an iPhone has since iOS 17.4 (`web/app/older.ts` fills it in, for the page and for the worker), and is written with static
blocks, which stop a whole script before 16.4. Until both were seen to, every PDF was called damaged there.

Where the app cannot start at all, `index.html` says so by itself after twelve seconds: no script is needed for it.

**Safari does some things its own way** (where a line ends, most of all), and the browser check runs in Chrome. Two ways
to see the demo as an iPhone shows it, both by the same tour of every screen (`scripts/ios/tour.js`), which notes an
amount cut in two, a mark at the start of a line, words past their box, a field the phone would zoom into:

- `node scripts/ios/webkit.mjs OUT` (its head says what it needs once): Safari's engine on this machine, a minute for
  each language and width, without the iPhone's fonts and bars.
- The label `ios-moneylens` on a pull request: Apple's iPhone simulator on GitHub's Mac, with a picture of every screen, and how long each picture of a flower took it (`pace` in the notes: 17 to 36 ms on 26 December 2026).
  An hour or so. Do it after a change to how screens look.
- The label `ios-moneylens-hand`: the same simulator with a real finger on the glass and the phone's own keyboard up
  (`scripts/ios/plays`; the finger is the main site's, `site/scripts/ios_touch.mjs`), the better part of an hour for all of
  them; a line `ios-moneylens: tour app` in the pull request's text plays just those. `keys`: what is
  typed into, and what is pressed next, is in sight above the keyboard. `first`: every press counts, from the moment the home
  is there. `touch`: what is done by touch, the months run along, a sheet pulled down, a line swiped and held, the calendar
  turned, and the page scrolled by under all of it. `letters`: the phone's own letters made larger. `tour`: the
  look round somebody gets the first time, light by light. `app`: the app itself and
  not the demo, with its own server behind the page (`scripts/ios/behind.ts`: the tests' server, and a door that keeps the
  cookies for a page on plain `http`): signed in to in Safari and given a statement, then opened by its icon on the home screen,
  signed in to there, pulled down to sync, shown round once more (`scripts/ios/round.mjs`: the page scrolls in a box there),
  led back by a finger from the edge (`web/app/ui/motion.ts`), which the demo has not, and asked for an export. Anything typed
  into or done by touch belongs in a play there: nothing else has a keyboard, or Safari's own mind about a finger. (Tried here
  first, without a phone: `HAND=finger` and `PLAYWRIGHT`, as that script's head says. A mouse plays the finger then, so what
  a finger scrolls does not move.)

A sheet with a field in it stands on the phone's keyboard, no taller than what is left of the screen (`web/app/ui/keys.ts`,
since 1 January 2027; `data-keys` and `data-typing` in its styles). It asks the browser how much the keyboard covers only while
somebody types: an iPhone can go on saying so after it has gone.

Every press counts (`web/app/ui/press.ts`, since 1 January 2027). When something that can be pressed comes into sight while a
finger is down, a panel that fades in, a list that arrives, Safari takes the tap for a mouse that only passes over: the page
feels the pointer come, and never a click. In the first two seconds of the home much comes in, and a quick finger on 记一笔
could be lost. Such a tap is given to what it was on, once. Safari says so itself: it moves the pointer there once for a tap
that will be a click, and twice for one it keeps, so the tap is given at the second move and never before (its own click is the
better one: no other opens the phone's list of files). Style sheets that arrive under a finger, and a busy page, take
no click away (fifty presses tried on the phone). And while one screen gives way to the next, pictures of both lie over the
page, and a press finds only the page's root under it: it ends the move, and a place in the bar or the rail that was under it
is opened all the same.

Opened from the home screen, a finger from the left edge leads back (`edgeBack` in `web/app/ui/motion.ts`), with the last screen
under it. An iPhone asks a page about a finger's moves only where the page was listening for them, and not passively, before
the finger came down, and goes by its answer to the first: a listener added on `touchstart` is told of every move and can keep
none. Chrome does not mind, so the walk passed for a month while nothing happened on a phone (2 January 2027). And a browser tells
the rest of a touch to what the finger lay on, and to nobody else once that has been taken out of the page (an empty place, when
what belongs there comes): who waits for `touchend` higher up waits for it there too. Outside an installed app the edge is the
browser's: it has moved the page by itself when the app hears of it (`hasUAVisualTransition`), which is then not moved again.

A file made here (an export, a table for the taxes) is given by `giveFile` (`web/app/ui/aside.tsx`): a download, except in an
iPhone's app on the home screen, which has none and would leave the page for one that shows the file's name; there the phone's
own sheet takes it, over the page. An export is noted only once the person has it. A page of this address in a window of its own
(`target="_blank"`) has nothing round it there, and no way back: the licences come in a sheet (`LicenceLink`,
`web/app/ui/MonthCard.tsx`). And it is signed in to apart from Safari, as its door says: signing in leads over changle.ca, which
the phone shows in a window of its own over the app, and back into it. (All of it seen on an iPhone, 2 January 2027. The door used to
send people to Safari, which does nothing for the app.)

With the phone's letters made larger (`web/app/ui/letters.ts`) the page carries `data-large` from a fifth larger on: where a
name would end in dots it takes another line then, so that the English beside it can still be read.

`npx tsx scripts/ios/moves.ts OUT` films what moves when one screen gives way to the next, slowed down, in the real app
(signed in to an invented vault) and in the same engine; with `old`, as an iPhone before iOS 18 shows it. Do it after a
change to `web/app/ui/motion.ts`, `sheet.ts` or what the styles say of a view transition.

`CHROME_PATH=… node scripts/link-picture.mjs` draws the picture a chat shows with a link to the app, its demo or its page on
changle.ca (`site/public/og/finance.jpg`): made-up months, in the app's own flowers and colours. What it says beside that is
in `web/app/index.html` and `site/scripts/postbuild.ts`.

| File | What it does |
| --- | --- |
| `web/app/index.html`, `main.tsx` | The one page, and its start |
| `web/app/ui/App.tsx` | The screens: signed out, agreeing first, a new vault, the open vault and its accounts |
| `web/app/ui/Devices.tsx` | The devices that are signed in, what has happened (older records can name a wrong passphrase, shown apart), and signing another device out |
| `web/app/ui/Erase.tsx` | Erasing the vault at once (with it open), and the notice shown while an erasing asked for before C39 still waits |
| `web/app/ui/Consent.tsx` | Before first use: the five things agreed to, each a box of its own, the documents a tap away, "not for me" for whoever is not in BC or under 19 (CON-1 to CON-6). The texts are `legal/*.md` (drafts for counsel, English authoritative), taken in whole by the build (`web/app/legal.ts`); their hashes are `src/core/consent.ts`, checked against the files by `tests/consent.test.ts`; the record is `src/server/consent.ts`, and `vault/start` waits for it where `CONSENT` is "required" (wrangler.jsonc; assessment 1.22) |
| `web/app/ui/Ledger.tsx` | The transactions: an account's lines, or every account's, searched; a category chosen for one, a rule made from one and taken back, a note (`src/app/transactions.ts`). Opened from a line of "where the money went" (the overview, the home, a month's review, a budget: `share`), only that category's lines of that month, under its total; a line filed elsewhere there stays in view (`listed`'s `share` and `keep`, `spentOn`). The category and the overview's month are kept with their steps of the browser's history, so a reload keeps them (`App.tsx`, `shareIn`, `monthIn`) |
| `web/app/ui/Import.tsx` | Importing statements: the file, what it leaves open, the columns of a table two readings fit, the preview, the account, saving and sending |
| `web/app/ui/Statements.tsx` | Each account's statements by their months, and which are missing (`src/app/statements.ts`): under the place a file is chosen, and, of those still to come, where one has just been saved. With them the one day a month on which all are there (`src/app/sitting.ts`), which a press puts in the person's own calendar (`src/app/ics.ts`); the vault keeps only which day that is (a `notice`), and no server knows of it. An iPhone puts its calendar's own sheet up for the file |
| `web/app/ui/Many.tsx` | Several statements at once (C80): the list, under their accounts; which go in with one press and which are looked at first is `src/app/batch.ts`; which files that name no account are one account's is `src/app/kin.ts` |
| `web/app/ui/Ask.tsx`, `Answer.tsx`, `asked.ts`, `ask-ways.ts` | Ask: a question in the person's own words, its answer as a card, and what is worth asking next. What a question says is read by `src/app/asked.ts` (with `when.ts` for times, `feasts.ts` for festivals, seasons, long weekends and parts of a month by their names, and `simplified.ts` for traditional characters), and worked out by `src/app/ask.ts` from the open ledger, on the device: no model, no request. A new way of saying something is a pattern in `asked.ts` (or, where it is another question said shortly, a line of `SHORT` in `ask.ts`) and a line in `tests/ask-everyday.test.ts` or `tests/ask-said.test.ts`, which holds nine hundred more to what each of them asks for; every question the page offers must be one it understands (the same test asks them all, in both languages). A word it does not know is named and never left out in silence: what is offered then is the question without it, or with its spelling put right, and the closest of `ask-ways.ts`, one question for each thing Ask can answer |
| `web/app/ui/TaxTime.tsx`, `tax-words.ts` | On a year's report: what of it may matter for the tax return (ACC-9), each kind with its lines to tick, and as a table. What is found, and what of it is beyond doubt, is `src/app/taxtime.ts`; the home says so from February to the end of April (`taxseason.ts`). **Every January**: that year's figures into `MEDICAL_FROM` and `RENTER_TO`, from the CRA's page on lines 33099 and 33199 and the province's on the renter's tax credit; a year that has none is told without them |
| `web/app/ui/Enter.tsx` | 记一笔: a line written down by hand, in a sheet over the home, the transactions or the import page. Cash first, in any currency; what its words would file it under; what was written down before, a tap away (`src/app/entry.ts`) |
| `web/app/ui/Money.tsx`, `rates.ts` | What of the home's month was in other currencies, how it is told in one, and the rates that is done by: asked of this server, kept on the device |
| `web/app/ui/Round.tsx` | On a merchant's own lines: what of it keeps coming round, and that it is cancelled, as the person says (ACC-12). What that leaves out is `src/app/cancelled.ts` (`Charge.over`, which `comingRound` goes by); what was charged all the same, `cancelling.ts` |
| `web/app/ui/PaidBack.tsx` | What friends pay back (ACC-10), and what is still to come back of a payment (ACC-11: by how many it was shared, all of it, or a sum, with the words to send the others): the line that money which came was for, among the likeliest; in the quick sort, where one is likely, and in a line's own panel, from either side. Which they are, how likely, and what was the person's own is `src/app/paidback.ts`; that the money is filed where that line is, `classify` (`Txn.back`) |
| `web/app/ui/Trips.tsx`, `TripMap.tsx`, `tripname.ts` | Where the person has been (ACC-13; "Where somebody has been", below): the year's trips in flower, the one in sight on its map, its days, and what may have been paid for it beforehand. The map is in the year's story and in an answer too |
| `src/app/cardpaid.ts` | A payment to a credit card, in the list's opened line and over the lines (Ledger.tsx): found on the card, still to come, on none of them, or with no card here to tell. Only where no card's lines reach that day, or by the person's word, does it count as spent (`CARD_BILL` in classify.ts, which goes by the payment's own name and is never offered); `cardwords.ts` has the words the next one is told by |
| `web/app/ui/CardBill.tsx` | What a card's last statement asks for: on the card's transactions, and where its statement was just saved (several are one list). How much is left of it, and what has been paid since, is `src/app/dues.ts`, which the home, the month's calendar and Ask go by too; the day for the phone's calendar is `src/app/ics.ts` |
| `web/app/ui/Coming.tsx` | The month's calendar of pay and bills: the account's balance on each day, known then expected (`monthPlan` in `src/app/calendar.ts`), the days, and the list of what comes next. `thenOf` is the same for one day ahead: what Ask says of the month's end, of a bill, or of the lowest day in between |
| `web/app/ui/line.ts`, `run.ts`, `pace.tsx` | What the line charts share: a smooth line and an element's size, a finger or the pointer running along it, and the month's own line and its days by depth |
| `web/app/ui/flower3d.ts` | The flowers: petals, seeds, stems and their shadows, on WebGL 2 with no library. `Flower` is what one looks like and how far it has come to it (a spring for every number), `Garden` draws them |
| `web/app/ui/stagecraft.ts`, `bloomstage.ts`, `yearstage.ts`, `goalstage.ts` | A canvas and its clock, which runs only while something moves; the home's months and the one risen out of them; the year's scenes; the goals' plants (`Goals.tsx`) |
| `web/app/ui/Bloom.tsx`, `Year.tsx`, `Keep.tsx`, `TripKeep.tsx`, `poster.ts`, `petals.ts` | The home's flowers (or bars, where they cannot be drawn) and a month's by itself, the year's story, the picture to take along (a year's, a month's, or a trip's under its map), and the petals' colours |
| `web/app/ui/First.tsx` | The home with nothing in it yet: the three steps, and for the first, where a statement is (the bank's website or app, 支付宝 and 微信, paper) and how it is got at there |
| `web/app/ui/Tour.tsx` | Once there is something to see: a light from one thing to the next, and what each is for in a sentence. It starts by itself, once for a vault (`Dashboard.tsx`; a `notice` with `toured` keeps that it did), and from 更多 or the rail at any time (`WaysTo`, `"tour"`); the demo does so at `/demo#tour`. Each `Stop` names what it lights by its class and is left out where that is not there; it goes from page to page by the navigation's own buttons. Something new that everybody should find is one more `Stop`, and a word with it: six are as many as anybody reads |
| `web/app/ui/Empty.tsx` | A page with nothing on it yet: a flower that has not opened, in the page's own colour, what will be here, and the way to the import (the transactions, budgets, trips, the overview, the year's report) |
| `web/app/ui/art.tsx`, `DoorArt.tsx`, `LoneFlower.tsx` | Nobody's flowers, for the signed-out page and an empty vault; and one by itself, for the eye only: what was just imported, and the lines of a quick sort |
| `src/app/bloom.ts`, `yearstory.ts`, `storyyear.ts` | What a petal is worth, how many there are and how they are shared; what the year's story says and when it is offered |
| `web/app/ui/Survey.tsx`, `Owner.tsx`, `Research.tsx`, `bars.tsx` | The optional survey (answered with a tap) and what the owner sees: how much the app is used, what people wrote, the survey's and the statistics' totals, as named bars (`BarList`) |
| `web/app/ui/brought.ts` | What a computer or a tablet brings to any page, and a phone to the import page: a file let go of over it, and what was copied and is pasted ("What is copied off a bank's page", below) |
| `web/app/ui/reading.ts` | A chosen file read whole, in the readers' worker, with its clock: the one place a file's bytes are read |
| `web/app/ui/Receipt.tsx` | A receipt's picture in 记一笔, while it is read and once it is |
| `web/app/ui/Say.tsx` | 「说一句」 in 记一笔: what was said, as the lines it will be |
| `web/app/ui/pictures.ts`, `Shots.tsx` | Pictures of a payment app's bill or of a bank's statement: opened and read one after the other, shown as they are read; then what the preview says of them, and each line beside its part of the picture |
| `web/app/ui/room.ts` | This device's copy of the vault, opened, for the open vault and the import screen (one tab at a time) |
| `web/app/ui/later.ts` | What some books are told by and others are not, in one piece that loads late: the exchange rates (`rates.ts`) and the cities' lists of shops (`places.ts`) |
| `web/demo/main.tsx`, `nowhere.ts` | The demo: the same screens over a made-up book (`src/app/demo.ts`), held in memory until the page is closed. What keeps a vault on the device and what talks to the server is not built into it: `nowhere.ts` stands in their place, and the build refuses a demo that carries either |
| `web/app/ui/HomeNotices.tsx` | The invitation to the survey at the home's foot, fetched once the home stands: it is the last thing there, and whether to ask is the server's word. And the words for an end that was not done (`Erase.tsx`) |
| `web/app/ui/Same.tsx` | What the home asks over the wallet when it comes upon it: are these two lines the same money (`unsureMoves`), are these cards one account (`sameAccounts`)? Most people never see either, so it is fetched only when there is something to ask, and the home waits for it (`App.tsx`, `asksSame`) |
| `web/app/ui/screen.tsx`, `screens.ts` | How a screen that loads when it is opened waits, fails and is tried again; and those of an open vault, for the app and the demo alike. What only they use stays out of the files the first screen needs (`aside.tsx`, `rings.tsx`, `src/core/amounts.ts`): `scripts/budget.mjs` holds both first downloads to a limit |
| `web/app/ui/motion.ts`, `move.ts`, `edge.ts` | One screen giving way to the next, and back with a finger from the edge. The place the person is at already, pressed again, goes to its top (`toTop`), and a screen whose work is done hears "again" and begins anew (a statement is saved: the next one) |
| `web/app/ui/common.tsx` | The bar at the top, a field for a secret, the copy button, a note |
| `web/app/i18n.ts` | Every word a person reads, in Chinese and English; those of the first download are in `first-words.ts`, those of the door in `door-words.ts`, those of the screen with the terms in `consent-words.ts`, what the demo says over its screens in `demo-words.ts` |
| `web/app/ui/Door.tsx` | What somebody sees who is not signed in: what this is, and the way in. It is fetched while the server is asked whether they are (`arrive` in `App.tsx`): nobody else needs it |
| `web/app/styles.css`, `tokens.css`, `fonts/` | Its styles; changle.ca's tokens and fonts, copied (a test keeps `tokens.css` the same as the site's) |

Rules for whoever adds a screen, each held by `tests/design.test.ts`:

- The page's policy lets nothing written into the page run or style it. So: no `style=` on an
  element, no markup made from a string, no script or style from anywhere but this origin.
- Every word goes in `i18n.ts`, in both languages. No screen says anything of its own.
- Colors, type sizes, corners, shadows and timings come from `tokens.css`.
- The page keeps four things in the browser: the language, how the offer to install the app stands, public
  exchange rates for accounts in more than one currency (all `localStorage`), and the cache of
  sealed chunks. Anything more has to be written into the assessment first.
- What may be said about the encryption is VAULT-6's wording and nothing stronger.

Two more, held by the browser check:

- A screen laid over another (the devices, erasing, starting over: `LAID` in `App.tsx` says over
  which screens each may lie) is one step of the browser's history
  at the same address, shown exactly while the browser stands on that step: "back" closes it,
  and a page loaded afresh on the step shows it again (`App.tsx`, `listing`). The screen behind
  it stays as it was; an open vault stays open.
- What the server sends for a screen is taken whole or shown as trouble, never as part of a
  list (`src/app/devices.ts` says why).

`npm run test:app` builds the pages, starts the Worker on the local runtime over HTTPS, and goes
the whole way in with the Chrome already on the machine (`scripts/check-app.ts`): the main
site's page is the stand-in's, the browser is told that `money.changle.test` is this machine.
`SHOTS=/tmp/shots npm run test:app` also saves a picture of each screen. In that script, wait
with `until`, never with the browser's own `waitForFunction`: it asks again from inside the
page by making a script out of text, which the page's policy forbids, and it takes a promise
for a yes. To look at the pages
by hand: `node scripts/build-app.mjs --watch` and, beside it, `npx wrangler dev -c
tests/accounts/wrangler.jsonc -c wrangler.jsonc` with `GATE` set to `owner` in a copy of the
settings.

The main site's part of signing in is one page of the site, `site/src/tools/Finance.tsx`
(changle.ca/tools/finance), with its plain half in `financeDoor.ts` and its tests in
`site/tests/finance.test.ts`.

## Where somebody has been

A card's slip names the town its shop is in. `src/app/whereabouts.ts` reads it off a line (`VELVETSPOON MEAL TOFINO BC`,
`KOMOREBI NOODLES TOKYO JPN`, or only the money that was paid in), by the list in `src/app/towns.ts`: three hundred places
people here go to, each with its name in Chinese and English and the towns that count as it. `src/app/trips.ts` makes trips of
them, for the whole book at once (`tripsOf`), and keeps none of it:

- **Home** is the Canadian place with the most days of lines within eleven weeks of a day, so somebody who moved has two.
- **Away** is days of lines elsewhere with none at home between them. Each part of the world is looked at by itself (`ZONES`),
  and what is there is **weighed**: a place to eat, to fill up or to buy groceries is one, another shop half, a till's mark a
  little more. Two make a trip; in a town where web shops have their offices (`OFFICES`), two and a half.
- **No sign** of being anywhere: websites, apps, airlines and hotel sites (`ONLINE`), what is charged from one far town month
  after month, a place gone to six times in four months, and days on which lunch goes on being bought at home.
- **In China** everything is paid with Alipay or WeChat Pay, whose lines name no town, and half of Vancouver's noodle shops take
  them too. Somebody is there (`inAnApp`) who eats and rides on them on four days or more, while nothing is eaten at home by
  the card they usually eat with, and that card's statements of those days are here to say so. The cities are told by their
  metros (「北京地铁」). Where a card says Tokyo on those days, it was Tokyo.
- **What a trip took** is what was spent in its towns, rides and meals with no town on those days, and the ferry or the airport
  on its first and last day; not the phone or the gym, which go on wherever somebody is. A room in the very place counts
  whenever it was paid for; any other room or flight is offered (`offered`) and counts when the person says so (`countFor`).

**A place is missing**, or is called something else: a line in `towns.ts` (province, state or country; Chinese; English; the
towns), then the map again, which wants the place's position:

    npm i --prefix /tmp/geo --ignore-scripts world-atlas topojson-client cities.json
    npx tsx scripts/earth/build.ts /tmp/geo

That writes `src/app/earth.ts`: the land as dots in three sizes (the coast here, North America, the world) and every place's
latitude and longitude. `src/app/map.ts` chooses the finest that has all of a trip, and draws the ways. Where the data is from
is in `web/app/licences/earth.txt`, which ends up in `/licences.txt`.

`tests/trips.test.ts` has an invented year with six trips in it (`tests/triphelp.ts`) and what is no trip; `tests/map.test.ts`
has every place on the map; a new way of asking goes into `src/app/asktrips.ts` with a line in `tests/ask-trips.test.ts`.

## The store: where records are kept

Everything the app keeps (accounts, transactions, imports, rules, budgets) is a record: an id, a
kind, and fields. `Store` (`src/vault/sync.ts`) holds them all in memory while the vault is open.
How it packs, merges and sends them, and what the server can and cannot do to them, is in the
assessment (1.6). What a screen needs to know:

```ts
const store = await Store.open(vault, cache);          // from this device's cache; then:
const result = await store.sync(remote);               // receive, merge, send
store.add("txn", `t/${account.id}`, txn);              // kind, group, the record (with its id)
store.change(txn.id, { category: "groceries" });       // only the fields named; `undefined` takes one out
store.remove(txn.id);
store.get(id); store.list("txn");                      // what comes back is frozen: change it through the store
await store.flush();                                   // seal what changed and write it to the cache
```

- **The cache.** In a page: `holdCache()` from `src/web/idbcache.ts`. It answers with the cache,
  or `"taken"` (MoneyLens is open in another tab of this browser: say so, and do nothing else),
  or `"unavailable"` (a private window, storage switched off, a browser that refuses locks, or
  storage left by a later version of the app: run on `new MemoryCache()` and say that nothing is
  kept on this device). Never open storage with `openCache` in a page: that skips the lock. Let go of it (`release()`) when the vault locks.
- **Groups.** `"book"` for accounts, imports, categories, rules, aliases, budgets and settings;
  `"t/<account id>"` for an account's transactions. A group only decides which records share a
  chunk. One import is then one request that is saved whole or not at all.
- **Flush often, send seldom.** A change is in memory only until `flush`. Flush within about a
  second of a change, and when the page is hidden. Send (`sync`) when the page opens, after an
  import, and otherwise no more than about once a minute while the person is working: every send
  that changes a chunk counts against the 300 writes a day (LIM-2).
- **Show what is not on the server yet.** `store.status().pending` is how many chunks have
  changes that only this device holds. Safari empties a site's storage after seven days without
  a visit, so "saved on this device, not yet on the server" has to be visible.
- **`sync` says what happened.** `ok`, with `clashes`: changes the merge could not keep (a field
  both devices changed: the later change won; a record changed here and removed there), and two
  that should never come up (`kind`, `doubled`). Worth a line to the person, not a dialog. Or not `ok`, with why:

  | `why` | What to do |
  | --- | --- |
  | `offline` | Nothing. Try again later; whatever was sent is sorted out then |
  | `quota-bytes`, `quota-writes` | Say the vault is full, or that today's saves are used up. Changes stay on the device |
  | `newer` | Another device runs a later version of the app: ask to reload the page |
  | `wrong-vault` | The vault was reset on another device: lock, empty the cache, start again |
  | `server-older` | The server's copy is behind what this device saw (a restore). Offer an export, then "use the server's copy": empty the cache and open again |
  | `unreadable`, `malformed`, `too-big`, `bad-reply`, `bad-request` | Something is wrong that the person cannot fix: say so, keep working on the device, report it (no contents in the report, OBS-1) |
  | `busy` | Other devices kept writing: try again shortly |

- **Ids are random, always.** Every record gets `newId()`. Never a fixed or worked-out id (not
  for "the" settings record either: two devices would each make one, in different chunks). If an
  id does turn up in more than one chunk, the store reads the copies as one record, says so once
  (`doubled`), and makes the copies alike at the next sync; it never moves or drops a copy on its
  own, so a removal, or a field taken out, can come back and may need doing again (assessment
  1.6, "What this cannot do").
- **A request that gets no answer** is given up after two minutes (`Store.open(…, { patience })`
  sets another time, in milliseconds) and counts as `offline`. The code that talks to the server
  should give up sooner than that itself.
- **After a merge, two records can disagree** (a transfer paired with different transactions on
  two devices; a transaction whose account was removed elsewhere). Treat a pair as a pair only
  when both sides name each other, and a missing account or category as none.
- **Limits a screen can hit:** a record is at most 4,096 bytes as JSON (`too-big`), so notes and
  splits need their own limits in the form; `full` means the chunk a record lives in cannot grow
  (it takes hundreds of records at their largest).
- `store.changes` goes up whenever anything in the store changes, from here or from the server:
  a view that remembers what it showed compares it.

## A statement's way into the vault

`src/app/ledger.ts` is the typed side of the store (`accounts`, `txns`, `imports`, `bookOf`), and
`src/app/incoming.ts` the one way a statement is saved; it loads with the screens that bring one in.
Two steps, because the person has to see it first (IMP-6):

```ts
const shown = preview(store, statement);               // changes nothing
// shown.account         the account it belongs to; null: the person picks (shown.candidates) or makes one
// shown.reconciliation  whether the lines add up to the balances the file states (ACC-2)
// shown.rows            every line: fresh, exact (the account holds it) or likely (it probably does: ask)
// shown.rows[i].classified  what a new line would be filed under, and why (CLS-1, CLS-2)
const saved = save(store, shown, { account: shown.account.id, alsoNew: [3] });
await store.flush();
await store.sync(remote);
```

- **Another account than the preview's?** Make the preview again, `preview(store, statement, id)`:
  which lines count as held depends on the account, and `save` refuses a preview made for another
  one (`another-account`). A new account is `{ account: { name, kind } }`, with a preview that
  found none.
- **All of it or none.** `save` adds the account if it is new, the new lines and a record of the
  import, or nothing (`nothing-new`, `too-big`). They go to the server as one batch, so the same
  holds there.
- **`likely` lines are left out** unless the person says they are new (`alsoNew`, by their place
  in `rows`). `exact` ones are always left out.
- **A file that states only its closing balance** is checked against the balance the account's
  last import ended on, when the file carries on from that import. A line missing in between
  then shows as a mismatch.
- **What comes out of the store is checked.** A record that is not what its kind says (written
  by another version, or merged from two devices) is left out, not trusted.
- A CSV layout the person confirmed is kept with the account (`layout`), for the next file.

## Payments written down as they are made

An iPhone can pass a notice of a payment on the moment it is shown (IMP-11, assessment 1.39): a Shortcut of the person's
own posts it to `/inbox/note`. What happens to one, in order:

1. **The server** (`notePost` in `src/server/worker.ts`, `src/server/inbox.ts`) asks `readNotice` whether it is of a
   payment. If not, it is gone. If so, it is sealed to the inbox's key and waits.
2. **The home** (`web/app/ui/Heard.tsx`) fetches what waits, opens it and gives it to `writeDown` (`src/app/heard.ts`),
   which makes the lines, or says what has to be asked: whose a card is (once for each), or what an unclear notice was.
   The server forgets a notice only after its line has been synced.
3. **The statement** (`src/app/settle.ts`, used by `preview` and `save`) takes the place of those lines. It is right, always.

What to know before changing any of it:

- **`src/core/notice.ts` is used at both ends**, so that the server keeps what the device can read and nothing else. It
  goes by what such sentences have in common and by no bank's name. Which way the money went has to be said in so many
  words; if it is not, the person is asked. When you add a wording, put it into `tests/notice.test.ts` with an invented
  shop, and one that looks like it and is no payment beside it.
- **A line of the phone's** has `heard` and no `importId` (`unconfirmed` in `src/core/model.ts`). One that a statement
  has taken the place of keeps `heard`, with what it was before (`was`), so that taking the import back leaves it as the
  phone wrote it.
- **Nothing that says how far an account is known, or what it holds, may count such a line** (`reach.ts`, `balances.ts`):
  a phone misses a notice now and then, and some payments have none. An account that has only ever been heard of is the
  exception: it is known by what was heard.
- **One payment, told of twice, is one line:** the wallet's notice and the bank's, a Shortcut that ran again, a second
  device (a line has its notice's own id).

## Several currencies, told in one

A line, a balance and a budget are kept in their own currency, always. For a sum each is told in the currency the person
lives in, at the Bank of Canada's rate of its own day (Steve, 24 December 2026):

- `src/app/onemoney.ts`: `inOne(store)` is the same book with every amount told so. **Whatever adds up lines reads the
  store through it**, at its own entry (`homeOf`, `overviewOf`, `reportOf`, `ask`…), and needs to know of nothing else.
  With one currency, no rates at hand, or when the person wants them apart, it is the store itself. Whatever writes, or
  shows one line, uses the store as it is (`rawOf`).
- A result kept for later (`onceFor`) that depends on it has `tellingOf(store)` in its key: rates can come while a
  screen is up (`useRates` in `web/app/ui/room.ts` draws it again).
- `src/core/rates.ts` is the table (a weekend goes by the last rate before it), `src/server/rates.ts` asks the Bank and
  `GET /rates/2026` hands a year out. `moneyOf` and `setMoney` say which currency, and whether at all.

**Cash** is an account like any other with `wallet: "cash"` on it (older versions read a chequing account), made when
the first line is paid with it (`src/app/entry.ts`). It has no statement, so it is known to today, never late, and never
holds back what is left to spend; until the person says how much is in the wallet it is left out of what they have. Once
there is one, a withdrawal from a machine is a move to it (`takesCash` in `src/core/classify.ts`), not spent twice.

**A payment app** out of a bank card is on two bills: the app's says the shop, the card's says "ALIPAY *…". `src/app/funds.ts`
finds the pairs (the app named in the card's own words, about the same amount, days apart), and the card's line is a move.
It goes by the rates, so it is worked out again when they come (`turnAll` in `src/app/once.ts`).

**Chinese names and words** (`src/core/han.ts`) are filed by the longest word found anywhere in them, after the kind a
statement gives; what people file apart (理发, 宠物, 转账) is left out on purpose.

**English names** are filed by the merchants the app knows, some 2,300 phrases (`src/app/dictionary.ts`), and where none is
found, by a word that leaves no doubt what kind of place it is ("SUSHI", "PARKADE", "DENTAL": `src/app/placewords.ts`).
When you add to them:

- **A name that is a word or a person's name too** ("TARGET", "JOEY", "A W") gets `whole: true`: it is the merchant's only
  where the line names nothing else but where the shop is, and never in money sent to someone (`wholeFor`,
  `src/core/classify.ts`). Everything else is found anywhere in a line, so it must be no person's name: think of an
  e-Transfer to them.
- **A shop people file each their own way** (a liquor store, the post office) has the category `"-"`: only its name is
  known. The quick sort asks.
- **A word goes into `placewords.ts`** only if it has no second meaning in a merchant's name. One that usually means one
  kind of place ("BAKERY", "SCHOOL") is a guess, offered and never filed: `src/app/hints.ts`.
- A shop within a shop needs no entry: "COSTCO OPTICAL" and "RICHMOND HOSPITAL PARKADE" are told by the word that ends
  the name (`partOf`).
- A Chinese name that is an everyday word (「全家」) would be taken for the shop in a question: write it out (「全家便利店」), and put
  an English one that a question has as a word into `ORDINARY` (`src/app/asked.ts`).

**Shops that none of these has** ("THE ACORN", "JETHRO'S FINE GRUB") are looked up in what seven cities publish, as open data, of
the businesses they license: Vancouver, Burnaby, New Westminster, Langley, Kelowna, Calgary and Toronto (`src/core/places.ts`).
The app downloads one file for it, `assets/places-<hash>.bin` (`src/app/places.bin`: some 31,000 names in 79 KB, each as a number, and
no name in it), and only for a book with a line in it that nothing files, or when the import is opened
(`src/app/local.ts`, `web/app/ui/places.ts`). It is looked up on the device. The home waits for it a third of a second at most, and
a screen that is up by then is drawn again.

- **All of the name or nothing**: "NOOK VANCOUVER BC" is the restaurant, and "NOOK AND CRANNY STORAGE" is not. A name that a slip
  cut short is found by its first thirteen letters. The province has to fit, and a line from over the border is no shop of ours.
- **It comes last**: after the person's rules, names and choices, the merchants and the words above. It files only where the city's
  own word is plain ("Restaurant"). A "Retail Dealer" is a guess for the quick sort, and so is one word with nothing that says where
  it is, and what was paid through PayPal. On the tax list, what it calls a clinic is offered and not counted.
- **A shop that a city has wrong** goes into `dictionary.ts`, which comes first.
- **Making it again**, once or twice a year: `npx tsx scripts/places/build.ts /tmp/places` in this folder, three minutes or so. It asks
  the cities for names and kinds of business and nothing else, keeps what it got in that folder (never in the repository), says how
  often two cities' lists agree about a name (97 to 99 times in a hundred), and writes the file. Where each list is, what its
  words come to here and its licence: `scripts/places/sources.ts`. One more city is a line there, its sentence in
  `web/app/licences/places.txt` and its name in `placesNote`; a test holds the three together.
- **The licences**: each city's Open Government Licence, free to use, by a business too, as long as the city is named: on the page of
  rules and names, and in `/licences.txt` in the words it asks for. (On 1 January 2027 Langley's own page of its licence did not
  answer; the notes with its data name it.) Edmonton and Victoria publish such lists too, under terms of their own: left out.

## How far each account is known

Statements end on days of their own: on almost any day one account's last statement is weeks old
and another's is new. So "nothing has come" is only ever said as far as the account itself is known:

- `src/app/reach.ts`: `reachOf(store, today)` gives each account's `to` (the later of its last line
  and the last day its files tell of) and `seen` (the day up to which a line that is not there has
  not come: `to`, or today for an account kept by hand). A PDF statement says its own period; a
  download's rows only say when money last moved, so it is taken to go on to the day it was
  imported, or to the end of a month that was over by then (`toldTo`).
- `src/app/series.ts`: what keeps coming round, for every screen that says so (the calendar, the
  overview, the findings, Ask). Each series is judged as far as its own account is known
  (`seriesOf`), and the first charge or two at a new price belong to the series they carry on
  (`comingRound`). A new price is what it takes next from then on; one more than twice the usual,
  or less than half of it, only once it has come twice. A bill that varies is told at its usual, its
  last or what it was a year before, whichever has been the nearest so far (`costOf`). A next day
  that a statement not in yet may hold is never told as a day gone by (`nextOf`). Lines are read
  fourteen months back, and twenty-six for what is seldom charged (`seldomBefore` in
  `overview.ts`): a yearly bill has to have come twice before it is due again.
- `tests/coming-books.test.ts` makes up sixty households, paid and billed in every way it is done
  in Canada, and asks that nearly all of what is due is told, near its day, and next to nothing else.
- Setting one time against another is like for like: each account over the days of the later time
  that it is known for, and the same days of the earlier (`standingOf` in `src/app/month.ts`,
  `alike` in `src/app/ask.ts`). The home and Ask must give the same difference.
- `tests/statements-apart.test.ts` has three accounts whose statements end on different days, and
  asks all of it. A new figure that compares, forecasts or says something is missing belongs there.

## Any bank's file

There is no list of banks: people upload the statement their own bank gives them (the operator's
decision of 19 November 2026, recorded at IN-2). The readers are by format. An OFX file (QFX, QBO and
ASO are the same under the names of the programs it was made for) says what it holds. A QIF, older than
that, says its kind of account and which way the money went (`qif.ts`), and goes on as a CSV. A CSV file doesn't, so `anycsv.ts` works its layout out of the file: where
the table is, which column is the day and in which order its numbers are written, where the money
is and which way it went, and which column is the balance after each line. A balance that follows
from the amounts is the strongest evidence a file gives. Nothing is saved before the person has
seen the preview (IMP-6) and the import has been reconciled (ACC-2).

**Which kind of account a CSV is of** (`kindOfCsv`, `src/app/whose.ts`) goes by the best evidence
there is. A balance after each line comes first: a bank account's goes down with most of its lines,
what is owed on a card goes up. Then the words the two have to themselves ("payroll", "e-transfer",
"ATM"; "payment - thank you", "cash advance"). Then a column of card numbers, or a bare "payment".
Counting how many lines go each way comes last: a chequing account has mostly money out too, and by
that alone its pay became spending and its shopping income.

**Whose a statement is** (`whose`, the same file) goes by the last four digits it names, where one open
account of its kind goes by them; then by those of a file the person put into an account before (`number`
on the import: undone, it is forgotten); a CSV without a number, by its layout; and then by its balance. A
statement that opens on exactly what an account's last one closed on, the day after or soon after, is
that account's, and so is one that leads up to it (`carriesOn`; nothing, or a round sum, tells nothing).
What none of these settle is a new account, and it is asked, once for all the statements with that
number, where the person has one it may be: a bank account kept without a number, or with this number as the
other kind of bank account, or a card whose balance this one carries on under a new number (`maybe`, `askedOnce`, `web/app/ui/MaybeHeld.tsx`). A
second account made on the quiet counts the same money twice; a question is one press.

**How a line's money moved is told apart from whom it went to** (`said`, `src/core/how.ts`). Many
banks begin with the first: "Contactless Interac purchase - 4821 PEARBELL GROCER", or "Point of sale
purchase" with the name under it or in the next column. `whoOf(line)` gives the part that names
somebody, and everything that groups, names, searches, teaches or guesses by merchant goes through
it; `lineTitle(line)` is what a screen calls the line. A move between people keeps its word
("e-Transfer to Mira"), pay goes by its employer, and a line that names nobody is called by how it
moved ("ATM withdrawal"). A category chosen for a line teaches its name, never how it was paid. What a payment is *for* is often
said too, by the transaction type every automatic one carries in Canada ("PAY/PAY", "INS/ASS", or
"Insurance" with the name under it): `purposeOf` (`src/core/aft.ts`) files by it, before the dictionary,
so that a grocer's staff are paid and not refunded. Some cards also print what kind of merchant each is,
in a column of its own: that is kept with the line (`trade`), and files it where the dictionary knows
nothing (`tradeOf`, `src/core/trade.ts`). A file brought in again fills it in for lines saved before it was
read (`fills` in `preview`). The
bank's words are always kept, and shown under the name (The One Name Rule, DESIGN.md). What is
worked out hangs on the line itself, never on its text, so it goes when the vault locks.

What a screen that imports a file has to do:

- Pass the account's `kind` whenever it is known. A card's file reads the other way round. Without
  the kind a file is read as a bank account's, and the statement comes back with no kind: when the
  person then says it is a card, read the file again from the start.
- Treat `date-order-guessed` and `sign-guessed` on a statement as questions for the person. The
  answer changes one field of the layout, and the file is read again with it (`readCsvAs`). (A card's
  lines that nearly all go one way are its purchases: nothing is asked then.)
- On `layout-unclear`, show the table (`csvPreview`) and let the person say which column is which.
  The reader refuses rather than pick between two readings.
- Keep the confirmed layout with the account and pass it with that account's next file. A layout
  that no longer fits (other column names, another width) is not forced on the file. It keeps a
  mark of each column name (`headerMark`), not the words: a header may name its holder (IMP-6);
  a layout kept before marks still matches by its words.

Limits, known and left for now:

- A statement in PDF is read by `pdfstatement.ts`, which has rules and limits of its own (below).
- A row whose width differs from the table's is not read as a line. It is counted and said, and a
  file with many such rows (one that drops the empty cells at the end of its lines) is refused.
- A date with a two-digit year first ("26/10/05") is refused.
- Without column names, a column of account numbers is only told from a column of references when
  each number recurs over many lines.
- A card file that lists two card numbers comes back as two statements.
- In a file of several accounts, one rule for the signs is applied to all of them.
- A card that is in credit for most of a file, with what is owed as its balance, reads the wrong
  way round.
- A card's file with no balances and no line that names a payment has its signs guessed
  (`sign-guessed`), and the person is asked.

Each of these shows in the preview or refuses the file. `tests/statement-layouts.test.ts` sets one
invented month out in 14 ways chequing exports and 11 ways card exports are publicly known to be laid
out, and reads each, also as another program would save it (other line ends, letters, quotes, signs, a
sum under the lines): a new way of laying a file out belongs there. Checking against real exports is
Phase 2, with the operator's own statements, through the fixture tool (IMP-9). The first one came on
25 November 2026, a card's, and was read the wrong way round: with no balances in the file, the
reader takes a card's signs from its payments (a payment is money in), and it looked for the word
in every column of text. That export gives each merchant's trade in a column of its own, and a
trade can be a "payment service". Now the reader looks where the lines are described, when the
file names that column, and a line that thanks for a payment ("PAYMENT - THANK YOU", "PAIEMENT -
MERCI") settles it before a bare "payment" is gone by, which can be a shop's name or a bill paid
with the card.

The PDF reader met its second layout on 20 December 2026, a bank's statement of a chequing and a
savings account, sent in through the inbox (IMP-10). It named its columns over two lines ("Amounts
deducted" over "from your account ($)"), which the reader did not know as money out and in, so
every line was left unread. Now a column's name is read with the line above it, and each account
under a heading with its number ("Chequing Account # …") comes back as a statement of its own
(`tests/pdfsamples.ts`, invented, with the layout's words).

An account need not have a "#" either: a name with a number or without ("Everyday Chequing 1234567",
"SAVINGS") heads an account over a table of its own (`headOver`), or between the lines of one where the
next of them opens a balance (`opensNext`); a credit union's statement of a member's accounts is set so.
Two kinds under one member's number are two. A card's holders, each with a table, stay one account.

The number a PDF gives is what follows its label and nothing else of that row (`printedAfter`): read
with the page's number or the statement's date beside it, a card had another number every month, or two
cards had one. (On twelve thousand invented first pages with such things about, the reader before 31
December 2026 gave another number for three in ten; this one gives the right one or, for two in a
thousand, none.) A bank account's is also read where it is said more loosely ("Everyday Chequing
1234567", "Transit 00123 Account no. 1234567"), and its kind from the name beside the number, or from
a page that calls itself chequing and speaks of no savings. Both only from what stands over the
table: further down, a number or a name can be anybody's.

Its two balances are read beside their names, in one piece with them, or under them, in a box whose
names stand over their amounts and may take two lines ("Previous" over "balance"); never the amount of
another name ("Credit limit"), nor a sentence's. The period is what its own words say, whatever other
day the row has. The names are known in English and French, with French months and "1er".
`tests/pdf-summary.test.ts` has 2,500 invented first pages with all of these, and each is read as it says.

A parser for one bank can still be registered in `CSV_PARSERS` (`read.ts`), and is tried first,
for a bank whose export the general reader gets wrong. It is written from a synthetic sample
(IMP-9), with its fixtures and a reconciliation test.

## The statement check, and fixtures from real statements

`npm run build` writes `dist/moneylens-check.html`: one page, with everything inside it, that the
operator opens from his own disk. He picks a statement file (CSV, OFX, QFX or PDF) and sees what
the readers made of it: the transactions, whether the sums agree, and what the reader had to
assume. The file is handled in that browser only. The page's policy forbids the network: nothing
can be loaded and nothing can be sent (`web/check/page.html`; `scripts/check-page.ts` tries).

It is also the fixture tool of IMP-9. From a real statement it offers two things to share, and the
statement itself stays where it is (SEC-12):

- **The invented copy** (`src/fixture/`). A CSV file comes back with the same lines, fields,
  delimiter, quotes and line endings, the row of column names as it was, and every word and number
  under it invented (`invent.ts`): letters become other letters and digits other digits, a month
  stays a month and a day a day, moved, so the lines keep their order. A PDF comes back as its
  layout (`pdftext.ts`): every run of text where it sat on the page, with invented contents. The
  words statements are built from ("Balance", "Withdrawals", "Solde", "余额") are kept, because a
  reader looks for them. A number that names an account is invented once for each real number,
  through the whole file: what stands behind a mask ("****1234", "XXXX 1234"; the mask stays), and
  what stands in the column the reader takes the account from. One card in is one card out, and
  two are two, because a reader tells the accounts in a file apart by that number. Every digit of
  such a number is drawn again, the zeros and what looks like a year too (`renamed`).
- **Balances that follow** (`csv.ts`, `followed`). When `readAnyCsv` understood a CSV file and
  found a column of balances, the copy's balances follow from its invented amounts, so the copy
  can test reconciliation (ACC-2). The first balance is invented; each next one is the one
  before plus that line's amount, in the order the reader read the lines (oldest first or newest
  first) and with the sign it read them with (one amount column, money out and money in apart, a
  card's balance owed). Which row became which line, with which amount, is the reader's own
  answer: each row is tagged with a word of its own and read again with the layout. A row that
  only states a balance gets one too. An original that does not reconcile gives a copy off by
  the same sum, at the same step. Each balance is written as the original's cell wrote its own:
  the same decimal mark and cents, grouping, minus or parentheses, currency sign and its place,
  "CR" or "DR" (turned where the balance turns) and quotes. The amounts are invented as before,
  digit for digit. Of a few invented first balances the one that keeps the balances on the same
  side of zero is taken (a card that turned from owing to credit would read the other way round),
  and none whose balances would be one of the original's amounts or balances. The copy is then
  read back: unless it has the original's layout and its sums come out as the original's did,
  its balances are invented one by one, as before. So are those of a file the reader did not
  settle, or that has no balances, and, often, those of a file that writes its numbers without
  cents (a copy's balance may need cents such a cell does not show). No balance of the copy is a
  number of the original, nor holds one of six characters or more. An amount of the copy can
  still be one of the original's by chance, as before (each is invented on its own): the
  operator's look over the copy (IMP-9) is what catches that.
- **The summary** (`summary.ts`): which reader took the file, the layout it worked out, how many
  lines it read, whether the sums agreed, and the shape of the first rows (9 for a digit, A for a
  letter). Nothing that was in the file.

The operator looks both over before sharing (IMP-9); the page shows the one line it kept as it was,
the row of column names, by itself.

Not yet: a PDF's layout is still invented one number at a time, so its balances don't follow
from its amounts. The layouts of PDF statements collected this way are what the PDF reader is
built from (next section).

## A statement in PDF

Most people's "bank statement" is a PDF. A PDF has no columns, only text at places, so
`pdfstatement.ts` reads one by rules, from the runs of text PDF.js gives (`src/web/pdf.ts`,
`pdftext.ts`):

- The table of transactions is found by its row of column names ("DATE", "DESCRIPTION", "AMOUNT
  ($)", "Withdrawals", "Deposits", "Funds out", "Balance", and the French and Chinese for them). A
  second row above it may finish the names ("POSTING" over "DATE"). A statement whose table has no
  such row is refused (`layout-unclear`); it is not guessed at.
- A line of the table starts with a date where the date column is, and ends with an amount where a
  column of money is (an amount has its cents). What stands between is its description. Up to
  three lines right under it, starting where descriptions start and ending with no amount, are
  more of its wording (`memo`): a town that did not fit, a purchase's foreign currency.
- A column that numbers the lines may stand before the dates, and the dates may stand after the
  amounts. A column beside the wording (what kind of shop it is) and any after the amounts are left
  out, also where a long name runs up to one.
- A bank account's table may print a day once, for all that is on it: a line there with an amount
  and no date has the day of the line above it. Its wording may take two lines, with the amounts on
  the first (the name comes under them) or on the last (the name comes with them): the statement's
  own lines show which. The line of the closing balance ends the table.
- Money: a column of withdrawals or debits is money out, one of deposits or credits money in.
  With one column for both, "CR" is money in and "DR" money out; a plain number is money out on a
  card's statement and money in on a bank account's; a minus or brackets turn it round. A card's
  payments under a heading of their own are money in though they are plain numbers. Where a
  balance stands after each line, amounts printed without any sign take theirs from the balances.
- Whether the statement is a card's or a bank account's is what the person said, or else what only
  one of the two can be. First the balances: what is bought takes an account's down, and what is
  owed on a card up (`byBalances`); that also tells a card's page that prints what was bought with a
  minus. Then what the account is called, what only a card's page has ("credit limit", "minimum
  payment"), what the columns are called ("Withdrawals", "Charges"), what the lines are
  (`kinds.ts`: pay, fees and transfers are an account's, "thank you" is a card's), and the way what
  was bought is printed to have gone. A card named in a line ("Visa Debit purchase", a card paid) or
  offered beside is none: taken for one, a bank account's statement had all its signs the wrong way.
- The amounts are in Canadian dollars unless the statement says otherwise: in its account's name ("U.S.
  Dollar Chequing Account"), beside "Currency", in the names of its columns or in a line about all of
  them (`currency.ts`). A purchase abroad, a rate and an offer say one too, and are not asked. A file
  that says none goes to the account with its number, whatever that one is in (`whose.ts`).
- Which kind of bank account it is, is what it is called there: beside its number, by a name that ends
  in "account" or stands over the number, or beside "Account type". A bank can have "savings" in
  its own name, and offers some.
- The balances are read where the statement names them, a label and the amount beside it
  ("Previous balance", "New balance", "Total balance", "Opening balance"; a label, not a sentence
  that happens to start with one). A card's balance is what is owed: a balance below zero here,
  unless it says "CR". With no such labels, a balance after every line says both; where only the
  opening one has a label, the last balance printed is the closing one.
- When a card has to be paid, and the least that has to be, is read beside them (`cardbill.ts`): under every name for it, in a
  list, in a box, in one piece or in a sentence, in English, French and Chinese. Other days of the page (the next statement's, an
  offer's end, when points are lost) are none of it, and a day that cannot be it is none at all. A box of such names
  ("Payment due date", "Minimum payment", "Credit limit") is no table of lines, also where they take two lines each.
- The columns are found by their names, and by the other names some tables have for them ("Out", "DR", "Posted", "Sum":
  `OTHER_NAMES`) only where the usual ones make no table, or one with a column of money less. "Debit/Credit" is one
  column for both ways. A column of its own for one way, in which most amounts have a minus, says it twice: a
  withdrawal printed "-45.10" under "Withdrawals" went out.
- A day is read as it is printed ("Dec 5", "DEC05", "05-Dec-26", "2026 Dec 05", "20261205", "12/05", "12 05"…:
  `DATE_FORMS`). Two bare numbers ("7-11", "24 07") are a line's second day only where its first is written so too.
- Which of two numbers is the month ("05/12"), where every line leaves it open, is what the page calls it
  ("MM/DD", "J M"), what another day of the first page can only be ("31/12/2026"), the way that puts them all in the
  statement's period, or, where it has none, the way that makes one statement of them and not half a year
  (`orderOf`). Where both do, the month is taken to stand first and the person is asked, as they are for a CSV;
  the pages are then read again with the answer (`PdfHints.days`; `turned` for amounts with no sign and no balance).
- A date without a year takes the statement's: the latest year that does not put the line more
  than a week past the statement's date or the end of its period. Where that would leave some of them a year back
  (a page that gives the period's first day on a line of its own), or the page says no period, the day that makes one
  statement of the lines is looked for among the others of the first page (`yearOf`): the latest not to come, one
  that a month begins with, a month it names, and last the day it is to be paid. A statement that gives none has
  those lines counted as not read.
- A line that starts like a transaction and could not be read is counted (`unread`,
  `lines-left-out`), never dropped silently, and the first few are kept as words (`unreadWords`,
  numbers masked): the preview shows them, for the person to look up on the statement itself. Of
  several files, one with such lines waits to be looked at, unless its sums agree without them
  (`lookOf`). The same holds for a CSV or OFX file.
- What only stands beside the table is none of it: a mark or a code in the margin, a panel to its
  right, the foot of the page. Text that does not read the way most of its page does (a code up the
  margin, a stamp across) is left out as the text is taken from the file (`src/web/pdf.ts`), and a page
  set on its side is turned upright. Before that, a code in the margin beside a line, or a stamp over
  two, lost them.
- How the file sets the words makes no difference: letter by letter, in pieces, in any order, or
  twice a hair apart for what is bold; nor which dash, space or joined letter it prints.
- Many statements are web pages printed to a file. A long name goes on under itself in its own
  column there, and so may a day, with the amounts beside the first of its lines, the last or the
  middle; the names of the columns take several lines too, and may stand at the other edge of their
  column than its amounts; the end of a page can cut a row in two. Read line by line such a table
  falls apart, so `pdfrows.ts` puts it back in rows first: it measures where the days, the wording
  and the amounts stand, and how much closer the lines of one cell are than two rows, and gives each
  row back as one line. A statement is read both ways, as its lines lie and in rows, and the reading
  its own sums bear out is kept (`worth`, in `pdfstatement.ts`); in doubt, the plain one.
- Other programs print web pages too, each untidy in its own way where a page ends: cells of one row a
  few points up or down from each other, a row pushed apart, a line that the page's end cuts through
  printed on both pages. `pdfrows.ts` puts the first two together again and has the third once (by the
  balance after it: two purchases alike have two). Two days or two amounts that touch are two.
- A browser prints the minus and the figures of some fonts as glyphs no letter stands for, and says
  beside each what it reads as (`ActualText`). PDF.js passes over that, and "−$12.34" lost its minus:
  its worker is built with one property more (`scripts/spelled.mjs`; the build stops if PDF.js is
  written another way), and `src/web/pdf.ts` puts the letter in the glyph's place.
- A page that names a font, a picture or a look the file does not have is read on
  (`stopAtErrors: false`): stopping there lost what else it says, or the whole file.

What comes back is a `ReadResult` like any other reader's, and goes through the same check:
opening balance plus lines against closing balance (ACC-2). That check matters more here than for
any other kind of file: a table that was misread shows there, and almost nowhere else. The screen
that imports a PDF has to make an unreconciled one hard to save by accident.

Built from the operator's own statements, passed on as invented copies (IMP-9). The first was a
credit card's (25 November 2026): a summary page with the balances and the period, and a table
with two dates, a description, and one column of amounts. `tests/pdfsamples.ts` is a made-up
statement in that layout, through PDF.js in the tests and through the built page in
`scripts/check-page.ts`. `tests/pdflayouts.ts` (23 December 2026) sets one invented month out in six
more ways bank statements and three more ways card statements are publicly known to be laid out;
`tests/pdf-layouts.test.ts` reads each, the same page set and surrounded in every way above, and 300
random months broken over pages anywhere. A new layout belongs there. `tests/webtable.ts` sets a table
as a web page does, without a browser, and `tests/pdfrows.test.ts` reads 160 of them, every option at
random; `npm run test:app` has the browser itself print a statement, and imports it. (On 24 December
2026, 2,000 fresh statements printed by Chrome with type, size, alignment, spacing and width at random
were read back: 1,995 right, two saying that lines were not read, three with a word of a name out of
place, all five with columns so narrow that one prints over the next. Two programs that servers print
web pages with, WeasyPrint and wkhtmltopdf, 400 each: 398 and 400. No amount or day was read wrong. The
reader before it got one in five right.) Known limits, left for when a real statement shows them:

- A statement in French, or one with dates in numbers only, is read by the same rules and has not
  met a real one yet.
- Accounts in one file are told apart by a heading with the number of each; without one they come
  back as one statement, which will not reconcile. A card with a second cardholder is one account
  and reads as one.
- Interest and fees that a statement states only in its summary, and not as lines of the table,
  are not made into lines: the sums will differ by them, and the page says by how much.
- One with a password is asked for it on the page a zip's is (`Locked` in `web/app/ui/Unzip.tsx`), and PDF.js opens it,
  in its worker, on this device. What opened one is tried on the next of the same import before the person is asked
  again (`Keys` in `web/app/ui/reading.ts`), and goes with the screen. One that only its maker may change opens as it is.
- A scan has no text at all and is refused (IN-1). Text set in a font the PDF does not map to
  Unicode, and does not spell out either, comes out as other characters: such a statement is not
  recognised, or does not reconcile.
- `readStatementFile` still answers `pdf-not-yet` for a PDF's bytes: it has no PDF.js. A screen
  calls `pdfPages` (in a worker) and then `readPdfStatement`.

`src/web/pdf.ts` is PDF.js used for one thing, text and where it sits (IMP-4): version 6.5.438
(4.2.67 or later is required), `isEvalSupported: false`, no fonts loaded into the page, nothing
drawn, nothing fetched, in a Web Worker in the browser, within 10 MB, 100 pages and 30 seconds.
The page uses PDF.js's `legacy` build, the one for browsers that are not the newest, for the page
and for the worker alike. The worker says when all of its script has run, and only then is it
handed to PDF.js; a worker that ran past the 30 seconds is ended, and the next file gets a new one.

When the page stops, it says where and with what kind of error, in words a person can act on and
with a code for whoever is asked about it: the step (`open`, `sort`, `reader`, `pdf`, `read`,
`summary`, `copy`) and the error's name ("reader · SecurityError"). Never the error's message,
which can quote the file (OBS-1). The summary carries the same, and the page's revision (`PAGE` in
`web/check/main.ts`: raise it whenever the page changes what it does, so that a summary says which
copy of the page it came from). Three stops have their own advice. A file the browser cannot open
(moved, held by another program, not yet down from a cloud folder): copy it to the desktop. A
reader that cannot start (a preview inside another program can forbid workers, and PDF.js parses in
one: IMP-4, so there is no reading without it): open the page's file in a browser directly. A PDF
that PDF.js cannot open at all ("InvalidPDFException") is called damaged; any other error of the
reader's is said to be the reader's, since another program may open the same file without
complaint. Shown inside another page, the page says so before a file is chosen.

## A payment app's bill, from pictures of it

Screenshots of Alipay's or WeChat Pay's list of bills, or of one payment's page, chosen together on the import page
(Steve, 24 December 2026). Nothing of a picture leaves the device (assessment 1.35).

1. **What is written, and where**: `src/ocr/reader.ts`, with two small networks (`models/find.onnx` finds the lines,
   `models/read.onnx` reads each; PaddleOCR's PP-OCRv4 mobile, how they were made is in `scripts/ocr/halve.py`). It
   knows nothing of what runs them, so the tests hand it stand-ins. A long picture goes in parts; a line with a digit
   it is not sure of is looked at twice more.
2. **The worker**: `web/app/ocr.ts`, started by `src/web/ocrload.ts` when a picture is first chosen. It is the only
   script that runs WebAssembly (ONNX Runtime 1.18.0: the last version that has a build for one thread, without memory
   shared between threads, which a page can only have under headers this one does not send), by a policy of its own
   (`ocrPolicy` in `src/server/worker.ts`). About eleven megabytes are fetched the first time, and kept by the browser.
3. **What it means**: `src/core/shots.ts`, from pieces of text at places to payments. A row is a time, with the name and
   the amount across from it over that. The two apps are told apart by the words and the way of writing a day only one of
   them has. A payment is known by its minute and its amount, so a list scrolled past in several pictures gives each once;
   the same goes for `ref` (`@2026-12-22 16:48 2550`), by which the next picture's lines are known to be here already
   (`dedupe.ts`). What an edge cuts is said and left out; what was paid back whole is left out with its refund.
4. **The check**: the app prints what each month came to (`months`), and `missingOf` compares the account's lines with
   it. There is no balance to go by.

Kinds the apps file under become categories through `src/core/han.ts`; money that only moves (零钱提现, 花呗还款) is a move.

To try it on more than the two pictures in `tests/pictures/` (drawn by `scripts/ocr/pictures.mjs`): draw your own. **Never
a real one**, yours or anyone's, in the repository, an issue or a chat (SEC-12): try those in the app itself.

## A bank's statement, from pictures of it

A photograph of the paper, a scan, a screenshot of the PDF or of the bank's own page (31 December 2026). `readPictures`
(`web/app/ui/pictures.ts`) tells each picture from the apps' bills (`readShots` finds none of their words on it) and gives
what was read on it to the readers' worker (`op: "pictures"`), where `src/core/scans.ts` makes pages of it for the PDF
reader. There is no second set of rules for what a statement is.

1. **A page that leans** is not turned: `fallOf` (`src/ocr/reader.ts`) measures how much its lines fall for every dot
   across, by its long lines first and then by what stands on one row (a day at one edge, an amount at the other), and how
   that changes down the page; each line is cut out along its own lean (`straight`). `leafOf` then puts each piece where it
   would stand were the page level, and its columns upright: on a sheet that lies a little turned, or was taken from above or
   below its middle, they go across as they go down, which `slantOf` tells by the lean that brings most of what begins or
   ends at one place into line. A sheet or a computer's screen has smaller text for its width than a phone's screen has, and
   is looked over wider, for the same number of dots (`SCREEN`).
2. **What the reading leaves out** is put back where the way a statement writes tells (`mended`): the spaces between words
   and in days, a digit taken for a letter, the marks of an amount. What was found twice is there once (`onceEach`), and an
   amount without its point has it again where its column's others have theirs.
3. **Several pictures**: one page gone down by hand is one page again (`joined`: rows both pictures have say how far it was
   moved, in whatever order they were chosen); pages go with the statement they are of, by its number and its period.
4. **What the balances say** (`reckonedOn`): where the lines do not come to what lies between the two balances, and one
   amount explains it, because a balance beside it says so, because it can be a misreading of what is missing, or because a
   row has a day and words and no amount, it is put there and marked. Where several could be it they are marked and stay.
   A bank's own page names no first and last balance, but has one beside every line: those say which amount was misread, or
   which of them. A row that is missing is never made up for by the amount of the next one.
5. **Where each line stands** (`where`): the PDF reader says it to whoever asks (`PdfHints.places`). On a sheet as wide as
   paper only the parts of the row with something on them are shown, side by side (`cuts`).
6. **What is of no line and has an amount** is counted and said, never passed over. A day is in no sum: a line without one
   where the others have theirs, or with one out of turn, is marked for a look (`daysDoubted`).
7. **A bank's own app** shows a list, not a table (`src/core/applist.ts`): a name with its amount across from it, the day
   over all the lines of that day, under each name or at the left edge, what was left under the amount, what is not posted
   yet under a heading of its own. `tabled` sets it out as the table it could be, one line for each, and everything after
   goes as for a statement. A shop's receipt is set the same way and is none: its words say so.

8. **A scanned PDF** has no text, or a line the scanner put there. `readWhole` (`web/app/ui/reading.ts`) has its pages drawn
   (`src/web/pdfdraw.ts`) and they are read as chosen pictures are. One with words of its own (what a scanner took each page
   to say) is read by those first, and by its pictures where they do not agree with its balances; the better of the two is
   shown (`better`). What scanners write is opened in a worker of its own, `web/app/pdfscans.ts`, asked for only then.
9. **On its side or its head**: a phone held over a table cannot tell which way up a sheet is. `readPicture` says so before it
   reads any of it (nearly all lines run down the picture; or the longest read a good deal better the other way up), and the
   page turns it (`turned` in `pictures.ts`) and asks again.

Days with no year on the page are the last such days there have been; a PDF that says no year is still refused.

## What is copied off a bank's page

Some banks' pages offer no file, or hide it well. On a computer the transactions are there to be selected, copied, and pasted on
whichever page of the app is open (1 January 2027; `web/app/ui/brought.ts`, which also takes a file let go of over any page, and
keeps the browser from opening it in the app's place). `src/core/pasted.ts`, in the readers' worker (`op: "pasted"`), makes of it
what a reader knows already:

* a table, as the page is built (`<table>`, or what it calls a row and a cell to who listens: `gridText`), or words with tabs
  between them: a CSV file's text, for the reader of any bank's;
* each thing a line of its own (`pastedList`): a day, over its lines, beside each, under it, or as a leaf of a calendar; a name;
  what it is filed under; an amount, its column's name over it or not; what was left. Buttons, headings and what the page says
  of every line alike are told from names, and a shop that is called what a button is keeps its name. It is set out as the table
  it was (`tableOf`, which a bank app's list off a screenshot is, too), for the PDF reader.

What waits to be posted is left out and said, and what is still to come is left out. The account's last four figures are taken
from what stands over the list. A new way for a page to lay its transactions out is a line of `WAYS` in `tests/pasted.test.ts`,
which holds every way to the same transactions, with six ways to write a day, with balances and without, signed and not.

## A shop's receipt, for a line entered by hand

「拍小票」 in 记一笔 (1 January 2027). The picture is read as those above are (`readReceipt` in `pictures.ts`; it is turned
where it lies on its side), and `src/core/receipt.ts` says what the fields ask for:

1. **What it came to** stands after the words receipts use for it (`TOTALS`, the surest first), not after those that only look
   like them (`NO_TOTAL`: a subtotal, the tax, the change). With a tip there are two totals, and the later one was paid. It is
   sure where the receipt's own sums say the same: what was bought and the tax, or the cash and the change. (Cash is paid to the
   nearest five cents: then it is what was handed over, less the change.)
2. **The day** is every day the figures can mean, whichever way round, and of those the last there has been by the day of the
   picture.
3. **Whose it is** stands over its address and number, and is the largest there; a Chinese name has the English one under it.
4. **How it was paid** chooses cash, the card whose last four digits are on it, or a payment app's account.
   **In which money**: Canada's own taxes say so first, then a code or a sign, then an address here. Most only say "$", or
   nothing: that is what cash was in within ten days of it (someone is away), else what is usual here (`cashThen`).
5. **A till's type** sets each letter as far from the next however thin it is, so a thin one has as much room about it as a word
   has in other types. `typedOf` (`src/ocr/reader.ts`) tells such a line by the grid its letters stand on, and there a word
   begins only after a whole letter's room. Statements set so are read better by it too.

`heldAlready` (`src/app/entry.ts`) finds a line that is the same purchase. To try more receipts, draw them as
`scripts/ocr/pictures.mjs` does `slip.jpg`; never a real one (SEC-12).

## What was spent, said in one breath

「说一句」 in 记一笔 (1 January 2027): 「昨天火锅 86.5，奶茶 6，打车 23」, "lunch 24 and coffee 5.25 yesterday, cash". `linesSaid`
(`src/app/say.ts`) reads it, in both languages, on every keystroke; `Say.tsx` shows the lines it will be.

1. **What stands in the text** is marked first, each thing once: days (`when.ts` has most; the last few days' other names are
   here), how it was paid, times of the day, and numbers. A number is an amount where it says so (a sign, 「块」), else where it
   has cents, else where words lead up to it; not where it counts something ("3 beers", 「8kg」) or is part of a name
   ("iPhone 15", 「坐 99 路」, 「101 大厦」).
2. **Things are told apart** by a stop, a new line, or "and" between two amounts. What each was stands before its amount, or
   after it where nothing does (「5 块咖啡 12 块午饭」). What is left of its words, without those that only carry the amount, is
   its name, as the person wrote it.
3. **A day said first** goes for all that comes after it; said last, for everything that has none. How it was paid is of the
   thing it stands with, or of all of them where it says 「都」, "all", or stands first with a colon.
4. **What it is filed under** is what the name says to the merchants' rules, and after those `everyday.ts`: words people use
   and shops' names don't ("lunch", 「喝酒」). Only offered: the person sees it before it is kept.

`telling` is the same for what is typed into Ask: only where it asks nothing. The sentences in `tests/say.test.ts` are the
specification: put one there before changing what is understood.

## The payment apps' own files, Excel and zips

For months at once the two apps email a file for "用于个人对账": Alipay a CSV in GB 18030, WeChat Pay an .xlsx (a CSV
before 2025), each in a zip with a password that the app sends the person in a message. The zip is chosen as it is.

1. **The zip** (`src/core/zip.ts`; `web/app/ui/Unzip.tsx` asks for the password): the statements in it take its place
   among the files chosen, so everything after goes as if they had been chosen themselves. `.csv`, `.xlsx`, `.ofx`,
   `.qfx`, `.pdf`, `.txt` and the names below are taken out of one, nothing else. Both kinds of lock are opened (`zippass.ts`; assessment 1.36).
2. **A workbook** (`src/core/xlsx.ts`) becomes the CSV text of its first sheet, days and times written out, and is then
   read as any bank's CSV is: `textOf` in `read.ts` is where the two meet. An old `.xls`
   (`src/core/xls.ts`: records in a small file system of its own, Excel 95 to 2003) becomes the same, and so do a web page's
   table and Excel 2003's XML, which some banks give out under that name; a page with no day and amount in a row is none.
3. **The apps' tables** (`src/core/walletfile.ts`) have a reader of their own, tried before the general one: which way the
   money went is a word in a column, some rows only move money, and what was paid back whole is left out with its
   refund. The totals at the top of the file are what the lines are checked against (`off`: 0 when they agree).
4. **The PDF for others to see** ("用于材料证明") is chosen as easily as the file for one's own books, and is read as well
   (`src/core/walletpdf.ts`, 31 December 2026). Its table is ruled and its columns are narrow: an order number takes two or
   three lines, the time stands under the day. The columns are found by the empty strips between their names, the rows by
   the widest gap between one day and the next, whichever way the cells are set; the rows are then read as the other file's.
   It says neither what became of a payment nor of what sort it is: a whole refund is known by what came back. One that
   cannot be read is refused with a word on which to choose instead.
5. **The same payment in a picture, in the file and in the PDF is one**, by its minute and amount (`ref`). The two can differ by a few
   minutes, or by whole hours where the phone is not on Beijing's clock: such a pair is shown as a likely repeat and the
   person says (`mayBeOne` in `dedupe.ts`).

`tests/walletsamples.ts` makes both files, and `tests/workbook.ts` the workbook, the zip and the GBK, out of invented rows;
`tests/walletpdf.test.ts` sets the PDF's table 300 ways.
Their columns are as public descriptions of the files have them; no real one was seen here (SEC-12).

## Run it

Node 22, in this folder:

```
npm ci
npm run typecheck
npm test
npm run test:page
npm run test:server
npm run test:app
```

`npm run test:page` builds the statement check and opens it in the Chrome already on the machine,
then tries the store's cache in that browser's own storage (`scripts/check-cache.ts`).
`test:server` and `test:app` are described above; both start `wrangler dev`, and a run that is
cut short can leave one behind (`pkill -f "wrangler dev"`; the next run says so if a port is
taken).

CI is `.github/workflows/moneylens.yml`: the same six, plus an audit of what ships.

The random run of the store's tests (three devices on a bad network) runs eight times in CI.
More: `MONEYLENS_SEEDS=500 npx tsx --test tests/sync.test.ts`. One of them again:
`MONEYLENS_SEED=37 npx tsx --test tests/sync.test.ts`.

What ships is small on purpose: PDF.js (`pdfjs-dist`, Apache 2.0) in the statement check and the app,
ONNX Runtime (`onnxruntime-web`, MIT) with PaddleOCR's two networks (Apache 2.0) for pictures, and
Preact (MIT) in the app's pages. The others (`esbuild`, `playwright-core`,
`@axe-core/playwright`, `tsx`, `typescript`, `wrangler`) build and test.

## Bright: the wallet

Bright, unlike the rest of changle.ca (Steve's call on 2026-11-29: plain and bright), the way 跟一单 is. Since Steve's
redesign of 2026-11-29 the world is a wallet (`PRODUCT.md`; the direction in `.impeccable/surfaces/`):
`web/app/styles.css` maps the site's tokens on `:root` to a cool grey ground with white sheets and near-black ink, one
cobalt accent (focus, the current place, this month's line), each account a card in a deep colour of its own (`.acct-0`
to `.acct-5`), and a colour per category from the site's gels, mixed toward ink for signs and words and at its brightest
for areas. The home is the wallet (`web/app/ui/Wallet.tsx`): this month's card in front, the accounts stacked behind,
fanned out on press while the rest steps back. An open vault has its navigation (`web/app/ui/Nav.tsx`): a bar along a
phone's bottom, a rail down a computer's side (from 900px), and a "more" screen for the phone. Changes of screen and the
fanning move with the View Transitions API where the browser has it (`web/app/ui/move.ts`), and never under reduced
motion.

### The flowers (2026-12-25)

「花」 is to spend, and a flower; 心里有数: there is a number in the heart. A petal is so much spent, in its category's
colour, and a seed so much kept, always a round amount and the same for every month that stands beside: a chart that can
be counted. The rules they keep:

* The petals come to the month and add up; a category too small for one has none. With no pay in the records the heart is
  shut, and nothing is said of what was kept. More petals are not praised, and fewer are not either.
* In the quick sort a petal is a line, all of them pale until they are filed: from the heart out they take their
  category's colour in the order they were filed, and one that is undone pales again (`linePetals`).
* A goal is a plant of its own, two colours it keeps, and grown as far as it has come: a bud, half open, in full flower
  when it is reached. It opens and closes with the amount while that is being chosen.
* Largest category outside, smallest in. What is not asked about pales and keeps its hue: never a white flower, and
  never a flower of thin white or yellow petals (they are for funerals).
* `--petal` (styles.css) is each category's hue at its brightest, for areas: petals, bars, rings, a key's ground. Signs
  and words keep the darker ink.
* Nothing moves by itself for long: a flower sways for five seconds after the last touch, then the clock stops. Reduced
  motion puts everything where it is going at once. A machine that cannot keep up draws fewer points, then stops swaying;
  its moves take as long as anywhere, in fewer pictures, and at rest there is one as sharp as the screen.
* One canvas goes from screen to screen (`onStage`), ready to draw, so that the home has its flower from the first moment
  one comes back to it. A phone may take its memory back from a page it has put away, and gives it again hours later: what
  is put on it then is what there is at that moment, so `start` asks for it and keeps nothing of the day it was written.
* What the light sees is kept as a colour and compared in our own shader, not by the graphics chip (`sampler2DShadow`):
  in Apple's simulator that found everything in the dark.
* No picture is loaded and no library: `flower3d.ts` comes after the first paint, into a room kept for it.

To look at them without a graphics card: Chrome with `--use-angle=swiftshader --enable-unsafe-swiftshader`; a few frames
a second is right there. `data-moving` on the canvas goes when everything has come to rest. On an iPhone: the label
`ios-moneylens` on a pull request (`scripts/ios/tour.js` goes through the year's story and a month's picture too).

### The map (2027-01-01)

Under a trip, in the year's story and in an answer (`TripMap.tsx`; `src/app/map.ts` has the geometry):

* Land is dots, smaller towards the edges, as a printed picture fades out. No borders, no names and no roads: what a place is
  called stands beside the map, in both languages.
* It comes as near as the trip in sight allows, home and all of its places well inside. All of a year's trips together are on
  one map only where all of them are asked about.
* Home is an ink disc with a house. The way there and between the places bows upwards and draws itself once, in the order of
  the days; where most of them were spent a flower of five petals opens, in the colours of what it took (never five yellow
  ones). Other places are cobalt dots, other trips' pale ones, and a tap chooses the nearest.
* Nothing is fetched for it, ever: who asks for a map of a place tells somebody where they are or were.

## Optional spending statistics (group averages only), C58–C60

Privacy and data offers a separate initially-off switch, the full bilingual `legal/research.*.md` text, and confirmation. Privacy 4 / Terms 3 require agreement again. Nothing sends without that agreement and the optional recorded consent. `src/app/research.ts` uses `summarize` after successful home sync or joining: ended months, twelve before joining, then latest thirteen; integer category net expenses per currency, custom categories as other, transfers/income omitted. Only changed month/currency totals/answers send (at most thirteen rows per request); random encrypted-vault digest records remember them. Up to eight currencies per pass, otherwise fail closed. Every category/month includes zeros for a common denominator.

`src/server/research.ts` keeps the consent/deletion link in own VaultDO and contributions in separate Registry research tables, with no account/session/device/IP/time beyond month. The server attaches only the seven fixed survey demographics. Leaving stops sends immediately, deletes contributions, then forgets the link/digests; uncertain deletion retries hourly and never falsely confirms. Account deletion and the weekly sweep delete contributions first. Survey profile edits/deletion use a separate retry outbox with monotone revisions; they never block saved answers. Opaque revoked ids reject late contributions. Existing C57 five-answer totals and best-effort count deletion are preserved.

Owner → Spending statistics (group averages only) chooses at most two dimensions and three/twelve ended months, and downloads only shown figures as CSV. C59 replaces the report rule: one fixed UTC monthly release from day 8, all 29 groupings and both periods saved together. Only complete contributors count per period; groups under twenty are omitted. Nonnegative monthly amounts are clipped at the selected period’s complete-cohort nearest-rank 95th percentile (minimum 100 minor units), then averaged per person. Each figure gets crypto Laplace noise, scale cap/(n5 × ε=1), averages round to 100, 95% noise margins round up to 100, and people round down to five. New contributions/deletions never change that month’s release; the next replaces it. This is noise-based disclosure control, not formal differential privacy over all figures/releases; annual averaging narrows isolated noise by about √12. Small populations may yield no figures. Assessment **0.46 / 1.30**, inventory, threat model and PIA explain them. C60 supersedes the old counsel-before-sale promise with the disclosed Claude AI legal review, not lawyer review; each buyer signs the licence. Claude's independent SEC-9 code review before merge. No buyer delivery, gate, sign-in, encryption or sync-format change.

中文：隐私页单独开关，默认关闭，先读说明再确认；条款 3、隐私 4 重新同意。设备只交已结束月份的分类净支出和七项已答人口选项，随机编号与账号分开放；退出/删号/每周删号核对先删贡献，失败保留关联重试。C59 改为每月 UTC 8 日起固定发布，29 种分组和两段期间一起生成，期间记录完整才计入，每组至少二十人，95% 截顶、随机误差和 ±、人数按 5 向下取；当月不因增删改重算，CSV 只出响应里的数。仍有重新识别和串通风险，C60 改为如实披露 Claude AI 法律审阅、没有律师审阅，买家先签合同；合并之前 Claude 按 SEC-9 审。示例全是编的。

C60 (assessment **0.47 / 1.31**) names Steve Jiang as operator/privacy officer, jiangchangle0724@gmail.com (agreed 2026-12-13). Research text 2 describes buyers, prohibited uses and C59. Version 1 participants see the open text and explicit agree-again / leave-delete choices; sends get 428 research-consent until agreement. Their contributions are retained under the existing retention rules and excluded from releases. A durable own-account consent-version outbox delivers to Registry research_consent; absent/old consent excludes all rows before caps/cohorts. Retries survive restart; revocations reject late delivery. Legacy frozen releases are tagged version 1 and withheld until the next scheduled replacement, never recomputed that month. Terms 3/privacy 4 use appended correction hashes. C57/C58/C59 rules otherwise remain; no buyer delivery. Risk analysis annually and on method change; signed licence and private delivery record required. C49 takes 0.48 / 1.32.

中文：功能叫「消费统计（只卖群体平均数）」。存着的是可对回个人的去识别个人信息；只卖发布后的匿名群体表。第 1 版暂停发送、不计入发布，用户可同意第 2 版继续或退出删除；不会因为文字更新删贡献。版本队列按小时重试，登记处缺当前版本就不出数。旧发布隐藏到下次正常月度发布；不重算当月。隐私负责人和运营方 Steve Jiang，jiangchangle0724@gmail.com。待 Claude 按 SEC-9 审查。
