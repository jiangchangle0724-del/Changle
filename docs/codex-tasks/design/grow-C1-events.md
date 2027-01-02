# grow-C1: count what people do (visits, starts, again, joins, shares, payments), with no personal data

**Why:** the upgrade plan (2026-12-12, Claude doc "changle.ca 升级方案") needs one number every week:
how many tables actually start a game, where those people came from, and how many play again. Cloudflare's
visitor statistics only count page views. This card adds our own small counter: daily totals, no people.

**Files (the only ones to change):**
- `site/worker/events.ts` (new): the table, recording, the report.
- `site/worker/hub.ts`: one line in the table setup, one route `POST /ev` near the top of `route()`, one
  admin route `GET /admin/events` inside `admin()`. Nothing else in hub.ts.
- `site/src/lib/track.ts` (new): `track()` and the visit's source.
- `site/src/account/AdminEvents.tsx` (new) and one line in `site/src/account/AdminPage.tsx` to show it.
- The call sites listed under "Where to call track()", one or two lines each.
- `site/worker/tests/` (or wherever the hub tests live: look for the membership tests): a new
  `events.test.ts`, following how those tests build a hub.

Not `wrangler.jsonc`, secrets, `site/src/config.ts`, `site/src/router.ts`, `site/scripts/budget.ts`,
`games/`, `tools/`, or another chat's files beyond the one-line call sites.

**Branch:** `codex/grow-c1-events`, from main.

**Command:** in `site/`: `npm ci`, `npx tsc --noEmit`, the new test, every test `.github/workflows/site.yml`
runs, `npm run build` and `npx tsx scripts/budget.ts` (the home page's first download must not grow: the
budget stays as it is). Paste the output into the PR.

## The events

| `e` | When | `i` (item) |
| --- | --- | --- |
| `visit` | the first page of a visit (once per browser tab session) | the first path's top segment: `home`, `g`, `tools`, `eat`, `when`, `split`, `tuan`, `go`, `member`, `t` (a table link), else `other` |
| `start` | a game begins: a one-phone game's screen opens, or the host starts a game at an online table, or a big screen (`/tv`) starts one | the game id from `site/src/games/registry.ts`; a way to play that is counted by itself: `prompts-who` (谁干的, each round's first card read out, 2026-12-24, beside `prompts` for the game it's in), `dj-relay` (禁词接歌 in the DJ booth, 2026-12-24), `draw-pass` (传画 in 你画我猜, each round's words, 2026-12-31; its next rounds are `again`) |
| `again` | someone taps 再来一局 / play again in a game's summary, or goes on to another game from 下一道 (2026-12-22) | the game id; `next` for 下一道 |
| `join` | someone sits down at an online table | `scan` (from the scan sheet), `code` (typed), `link` (opened a /t/ link) |
| `share` | a share button is used (`navigator.share`, a poster saved, an invite copied) | where: the game id, or `invite` |
| `open` | (tools, 2026-12-22) a friend's phone has the shared link open for the first time | the tool's id: `when`, `eat`, `split`, `tuan`, `wish` |
| `fill` | (tools) that friend does their part for the first time: fills in, votes, orders. Counted as well as `join`, which doesn't say where | the tool's id |
| `set` | (tools) it's decided: the time is set, the place chosen | the tool's id |
| `open`, `fill`, `set` with `split-try` and `split-lesson` | 两清's three examples (2027-01-02): one opened, changed, left for a ledger of one's own; and the lesson given on one of them: begun, gone through to its end, a ledger of one's own after it. Each once a visit | `split-try`, `split-lesson` |
| `open`, `fill` with `third` | the third and the tenth visit somebody makes by themselves (2026-12-26): it was asked whether they'd like an account, and they went to sign up | `third` |
| `open`, `fill`, `set`, `share` with `draw-friend` | 你画我猜's 画给朋友猜 (2026-12-23): a friend opened a drawing for the first time, guessed it or gave up, drew one (to begin with, or to send back), sent it on | `draw-friend` |
| `step` | how far people get inside a tool on its own address. Only through the rooms server's door for tools (`site/worker/tool.ts`); a page that sends it is not counted | `<tool>-<step>`, which the tool's own server checks |
| `pay` | back from Stripe's Checkout with a confirmed payment (the member page's `paid` state turns into "in") | the plan: `month`, `year`, `life` |

Each event also carries `m` (mode: `one` one phone, `net` online table, `tv` big screen, `-` when it doesn't
apply) and `s` (the visit's source, below).

## The source of a visit (`site/src/lib/track.ts`)

On the first call in a tab, work out the source once and keep it in `sessionStorage` (`changle.src`):

1. `?from=` on the landing address, if it is one of `xhs`, `wx`, `qr`, `poster`, `venue`, `friend` (we will
   print these on our links and posters).
2. else `?utm_source=` mapped the same way (`xiaohongshu`/`xhs` to `xhs`, `wechat`/`weixin` to `wx`).
3. else `document.referrer`'s host: `xiaohongshu.com`, `xhslink.com` to `xhs`; `weixin.qq.com`,
   `wx.qq.com`, `mp.weixin.qq.com` to `wx`; `google.`, `bing.com`, `baidu.com`, `duckduckgo.com` to `search`;
   `changle.ca` and its subdomains to `internal`; anything else to `other`.
4. else `direct`. A page opened inside WeChat with no referrer (`MicroMessenger` in the user agent) is `wx`.

Sending: `fetch(`${API}/ev`, { method: "POST", body: JSON.stringify({ e, i, m, s }), keepalive: true })` with
no custom headers (a simple request, no preflight; the body is plain text and the worker reads it as JSON).
Never throws, never awaits in the caller's way, never sends anything else: no device id, no account, no
names, no address beyond the top segment. Skip sending when `navigator.webdriver` is true (our own test
robots, see AGENTS.md "Checking the live site").

`track.ts` must stay out of the home page's first download: import it from the call sites below (which
already load later), or `import("../lib/track")` where a home file needs it. `scripts/budget.ts` proves it.

## The server (`site/worker/events.ts`)

- Table `events (day TEXT NOT NULL, e TEXT NOT NULL, i TEXT NOT NULL, m TEXT NOT NULL, s TEXT NOT NULL,
  n INTEGER NOT NULL, PRIMARY KEY (day, e, i, m, s))`, created in hub.ts's setup with the other tables.
- `day` is the date in Vancouver (`Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver" })`).
- Record = `INSERT ... ON CONFLICT DO UPDATE SET n = n + 1`.
- Check every field against its fixed list (the tables above; game ids: `^[a-z0-9-]{1,32}$`); anything else
  is dropped (`e`, `m`) or becomes `other` (`i`, `s`). Answer 204 with no body either way.
- At most 60 events a minute from one IP: count in memory in the hub (a `Map` cleared each minute), never
  store the IP. Over the limit: drop silently (204).
- Once a day (on the first write of a new day), delete rows older than 400 days.
- `GET /admin/events?days=N` (admin only, like `/admin/members`; N from 1 to 120, default 28): the rows of
  those days, plus totals per event per day. Plain JSON.

## The back office (`site/src/account/AdminEvents.tsx`)

A section 数据 · Numbers in the admin page, in Chinese and English, built from `site/src/ui/` parts and
tokens only:

- The last 7 days next to the 7 before: visits, starts, again (and again ÷ starts as a percentage), joins,
  shares, payments.
- Starts by game, top 10, last 7 days, with mode split (one phone, online, big screen).
- Visits by source, last 7 days.
- (2026-12-22) A tool that counts any of `open`, `fill` and `set`: its steps, last 7 days: made (`start` and
  `again`), opened, filled in (and its share of opened), settled (and its share of made), passed on. 约时间
  does, and 两清 since 2026-12-23 (`fill` is a friend saying which one they are, `set` the last transfer
  marked); another tool only has to send them. A tool that isn't in `GAMES` gets its name in `tools`. One whose steps go by
  other words says them in `own`: 许愿罐 (`wish`, 2026-12-23) has visits that began on its page in the place of
  `start`, a friend's link to a star, a first star lit (`fill`), a wish made (`set`), passed on.
- (2026-12-22) `step`: a table for each tool that counts them, the last 7 days beside the whole count (kept for
  400 days). It isn't there until a tool has counted one. Since 2026-12-23 the steps stand in order and by name:
  give yours one in `inner` (`site/src/account/AdminEvents.tsx`), or it shows its id, last.
- A note in small type: counted without names or devices; our own test robots are left out.

## Where to call track()

Find each place; add one line; don't restructure anything:

- `visit`: once at app start in `site/src/main.tsx` through a dynamic `import("./lib/track")` after the first
  paint (`requestIdleCallback` or a `setTimeout`), so the home page's download doesn't grow.
- `start`, one phone: where `site/src/games/GameShell.tsx` mounts a game (the game id is known there).
- `again`: the shell's summary button that starts another round (`site/src/games/GameTally.tsx` or wherever
  再来一局 lives).
- `start`, online: where the host starts a game at a table (`site/src/online/`, the start button's handler).
- `start`, big screen: where `site/src/tv/TvApp.tsx` starts a game.
- `join`: `site/src/online/ScanSheet.tsx` on a scanned table, the code entry's submit, and opening a `/t/` link.
- `share`: next to each `navigator.share` call in `site/src/online/Invite.tsx` and `site/src/party/*/` (only
  the line after a successful share).
- `pay`: `site/src/member/MemberPage.tsx`, when a `paid` return is confirmed as in.

## Done when

- The test covers: an event is counted; a bad event is dropped; the 61st event in a minute from one IP is
  dropped; two days are separate rows; rows older than 400 days go; `/admin/events` refuses a non-admin and
  returns the totals for an admin.
- In `npm run dev` (390x844, Chinese and English): open the home page, start 真心话大冒险 on one phone,
  tap 再来一局, open an online table; the admin's 数据 section shows the visit, the start, the again and the
  join for today. Screenshot of the section in the PR.
- The home page's first download is the same size as before (budget output in the PR).
