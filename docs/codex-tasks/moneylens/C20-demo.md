# C20: the demo (UX-1): money.changle.ca/demo, an open vault of invented data, no sign-in, no server

**Who:** Codex (GPT) writes this slice. Claude (another model) reviews it and runs the browser and server checks
(SEC-9: it changes how the screens reach the server and what the Worker serves).
**Where:** the folder `work-c20` beside the instruction file you were given: a plain copy of the card's branch (no
git; do not run git). Its packages are in `work-c20/tools/moneylens/node_modules`; install nothing, use no network.
**Read first:** `work-c20/AGENTS.md`, `work-c20/docs/DESIGN.md`, `work-c20/tools/moneylens/README.md`, UX-1 and
SEC-12 in `work-c20/docs/moneylens.md`, and the code you build on: `web/app/main.tsx`, `web/app/index.html`,
`web/app/ui/App.tsx` (the open vault's home screen, `LAID`, `lay`), `web/app/ui/room.ts`, `web/app/ui/Ledger.tsx`,
`Overview.tsx`, `Privacy.tsx`, `Import.tsx`, `web/app/ui/common.tsx`, `src/vault/memory.ts` (`MemoryRemote`,
`MemoryCache`), `src/vault/sync.ts` (`Store`), `src/web/remote.ts` (`HttpRemote`), `tests/vaulthelp.ts`
(`testVault`), `scripts/build-app.mjs`, `src/server/worker.ts` (`page`), `tests/platform/server.test.ts`.
**Change only:** new `src/app/demo.ts`, new `web/demo/main.tsx`, new `web/app/ui/Demo.tsx`; `web/app/ui/room.ts`;
`web/app/ui/Ledger.tsx`, `Overview.tsx`, `Privacy.tsx`, `Import.tsx` (only: reach the server through `room.ts`, and
the demo's few differences below); `web/app/i18n.ts`; `web/app/styles.css`; `scripts/build-app.mjs` (the demo's page);
`src/server/worker.ts` (only: serve `/demo` as `/` is served); `tests/platform/server.test.ts` (a `/demo` test);
`scripts/check-app.ts` (new steps only); new `tests/demo.test.ts`; and a new `work-c20/CHANGES.md`. Nothing in
`src/vault`, `src/web`, `src/core`, the readers, `App.tsx`'s sign-in, unlock and erase paths, or `tests/golden.ts`. The
main site's page and card (changle.ca/tools/finance) are Claude's, not this card's.
**Run** in `work-c20/tools/moneylens`: `npx tsc --noEmit`, `npx tsc --noEmit -p src/server/tsconfig.json`,
`npx tsx --test tests/*.test.ts` (all must pass). Not `npm run test:server`, `test:app` or `test:page`: they need a
runtime that is not here. The reviewer runs them, so write their steps carefully.
**Data:** invented only (SEC-12): no real people, accounts, statements, keys or tokens. Merchant names invented too
(no real brands).

## 1. The invented vault (`src/app/demo.ts`)

```ts
/** A vault's worth of invented money for the demo: the same every time for the same `today`. */
export function fillDemo(store: Store, today: Day): void;
```

- Into an empty `Store`: three Canadian-dollar accounts (chequing, credit card, savings) and the four months up to
  `today`, with what makes every screen worth seeing: pay twice a month; rent; groceries; eating out; transit; a phone
  bill that varies; two monthly subscriptions and one yearly; a refund; the card paid from chequing and money moved to
  savings, each as a pair (`pair`, `pairKind`); one split line; a note; one rule and one merchant name (alias); and the
  same statement imported twice, so the transactions screen shows its copies. Each account's lines come in as imports
  (`ImportRecord`s that add up: `lines`, `from`, `to`, opening and closing balances that reconcile) and one line
  entered by hand. Nothing dated after `today`.
- Pure and deterministic: no `Math.random`, no clock but `today`; ids from a fixed sequence.

## 2. Reaching the server through one place (`web/app/ui/room.ts`)

- `room.ts` holds what the screens open and sync with: by default exactly today's behaviour (`openRoom` on this
  device's cache, `new HttpRemote()`), and a setter that only the demo's entry calls, once, before anything is drawn,
  which swaps in memory: every screen then opens the same in-memory `Store` (one `MemoryCache`, nothing in IndexedDB)
  and syncs with one `MemoryRemote` that answers as a server that is always there (never signed out, never locked).
- `Ledger.tsx`, `Overview.tsx`, `Privacy.tsx` and `Import.tsx` take their remote from `room.ts` instead of
  `new HttpRemote()`. `App.tsx` keeps its own, unchanged.
- In the real app nothing changes: the same requests, the same cache, the same screens (the browser check's 48 pictures
  must stay as they are).

## 3. The page (`web/demo/main.tsx`, `web/app/ui/Demo.tsx`)

- money.changle.ca/demo: its own page and script (`demo.html`, `assets/demo-<hash>.js`, built by
  `scripts/build-app.mjs` from the same template and styles), served by the Worker for the path `/demo` exactly as `/`
  is (the same `PAGE_POLICY`, the same gate: shut when the gate is closed). The real app's script holds none of the
  demo.
- On load it makes a vault key in the page (as `tests/vaulthelp.ts` does, without importing from `tests/`; no
  passphrase), fills it (`fillDemo`, today as the
  device's own day) and opens it: a home screen like the open vault's (the accounts with their counts, 导入账单, 流水,
  看板, 隐私和数据), each opening the real screen, closed by the phone's back button as in the app.
- On every screen, at the top, one line, word for word:
  - zh: 「这是演示：账都是编的，只存在这个页面里，关掉或刷新就没了，什么都不会送到服务器。」
  - en: "This is a demo: the money is invented and lives only in this page. Close or reload it and it is gone; nothing
    is sent to the server."
  and a link back to changle.ca/tools/finance (了解心里有数 · About MoneyLens).
- Left out of the demo: 锁上, 设备和记录, 退出登录, 清空保险库 (the privacy page's erase button too), the sync line
  (it would say the server has the vault), and the note about the browser not keeping a copy.
- The import page works as in the app, on a file the visitor picks (read on the device, kept in memory only), and
  offers one more button, 用示例账单试试 · Try a sample statement, which hands it an invented CSV file.
- The language switch works as in the app.
- The demo never asks anything of `/api/`, and writes nothing to IndexedDB.

## Tests

- `tests/demo.test.ts` (new): `fillDemo` gives the same vault for the same `today`, and moves with `today`; every
  account's imports reconcile; nothing after `today`; the transactions screen finds the copies (`twice`); the
  overview finds the subscriptions and the yearly one, and the moves are not spending (`overviewOf`); the split adds
  up; the export makes a file of every line (`transactionsCsv`).
- `tests/platform/server.test.ts`: `/demo` is served with the page's policy when the gate lets the owner in, and shut
  when it is closed; `/demo/` and `/demo.html` are not pages.
- Every rule must have a test that fails without it.
- `scripts/check-app.ts`, a part of its own at the end: open `/demo` in a new context; the line at the top; the home
  screen's accounts; 看板 shows the month and the charges that come back; 流水 shows its copies and a split line;
  隐私和数据 exports the CSV; the sample statement imports; English; a picture `demo` and one `demo-overview`; reload
  and see the invented vault as new; and count that no request went to `/api/` and nothing was written to IndexedDB.

## Hand back

`work-c20/CHANGES.md`: the files you changed, the choices you made that this card left open, the commands you ran and
what they said, and anything you could not do. Then reply with one line.
