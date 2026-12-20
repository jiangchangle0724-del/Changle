# Task cards for Codex: 玩什么 · What's On (`tools/events`)

(打碟 · DJ Booth's cards are in [`dj/`](dj/README.md).)
(戏精大赏 · Drama Queens' cards are in [`drama/`](drama/README.md).)
(跟一单 · Count Me In's cards are in [`tuan/`](tuan/README.md).)
(MoneyLens's cards are in [`moneylens/`](moneylens/README.md).)
(到此一游 · Been There, Bought That's cards are in [`trip/`](trip/README.md).)
(命运转盘 · Wheel of Fate's cards are in [`wheel/`](wheel/wheel-C1-streaks.md).)
(藏在人群里 · Hide in the Crowd's cards are in `hide-crowd/`: [the rooms under stress](hide-crowd/hc-C1-rooms-under-stress.md), [passers-by throw punches too](hide-crowd/hc-C2-passers-by-punch.md), [what a screen keeps too long](hide-crowd/hc-C3-what-a-screen-keeps.md).)

One card, one branch, one PR. Each card names the only files to change, the saved inputs
(fixtures, already in the repo), the output type, the test file, the command and when it's done.

Before any card: read `tools/events/CONTRACTS.md` and `tools/events/src/types.ts`. The plan behind
them is `docs/whats-on-v2.md`; you don't need it for a card.

Always:
- Node 22, in `tools/events`: `npm ci`, then `npx vitest run <your test file>`, then `npm run typecheck`
  and `npm test` (everything) before the PR. Paste the test output into the PR.
- Don't touch `wrangler.jsonc`, secrets, `migrations/`, `src/schema.ts`, `src/run.ts`,
  `src/publish.ts`, or another card's files. If a card seems to need one of them, say so in the PR.
- Tests never use the network. Fixtures are real responses saved on 2026-10-31 (or hand-made and
  marked so); never "fix" a fixture to make a test pass.
- B.C. has kept UTC-7 all year since 8 March 2026: there is no clock change on 1 November 2026.
  Times always come from the time-zone database (`src/time.ts`), never a fixed offset.
- A parser's CPU counts: a step has 10 ms in all on Cloudflare's free plan. Keep each parse of the
  biggest fixture under about 5 ms warm, and say in the PR what you measured.

| Card | What | Files |
| --- | --- | --- |
| [C1](C1-ical-parser.md) | iCal parser: recurrences, overrides, time zones | `src/parsers/ical.ts` |
| [C2](C2-jsonld.md) | Events from a page's JSON-LD (schema.org/Event) | `src/parsers/jsonld.ts` (new) |
| [C3](C3-ticketmaster.md) | Ticketmaster: categories, statuses, prices | `src/parsers/ticketmaster.ts` |
| [C4](C4-dedupe.md) | Titles: normalise, similarity, fingerprint | `src/dedupe.ts` (new) |
| [C5](C5-areas.md) | Which area a place is in | `src/area.ts` |
| [C6](C6-ics.md) | The calendar feed (.ics) | `src/ics.ts` |
| [C9](C9-golden-eval.md) | Score the pipeline against the golden set | `src/eval.ts`, `scripts/eval.ts` (new) |
| [C12](C12-burnaby.md) | Burnaby Public Library's own feed | `src/parsers/bpl.ts` (new) |

What to send Codex, one card at a time:

```
按 docs/codex-tasks/C1-ical-parser.md 做。先读 tools/events/CONTRACTS.md 和 src/types.ts。
只改卡上写的文件和测试，跑卡上的命令通过后再开 PR，PR 描述里贴测试输出。
```

---

# Task cards for Codex: the UI plan (`site/`)

The plan is `docs/ui-plan.md`; the rules every card follows are in `docs/DESIGN.md`. Read
`docs/DESIGN.md`, `site/src/styles/tokens.css` and `site/src/ui/types.ts` before any card.

Always:
- Node 22, in `site`: `npm ci`, then the card's command. `npx tsc --noEmit`, `npx tsx tests/tokens.test.ts`
  and `npm run build` pass before the PR. Paste the output into the PR, with the screenshots the card asks for.
- Colors, font sizes, spacing, corners, shadows and timings come from tokens.css (`var(--…)`), never
  written out. Everything a player reads exists in Chinese and English.
- Don't touch `games/`, `tools/`, `site/worker/`, secrets or another card's files. If a card seems to
  need one of them, say so in the PR.

| Card | What | When |
| --- | --- | --- |
| [ui-C1](ui-C1-components.md) | The 12 shared components in `site/src/ui/`, each with a preview page | done (#90, #92) |
| [ui-C4](ui-C4-chinese-type.md) | Chinese line height, pinch-zoom, 44px targets, contrast fixes | done (#93, #94) |
| [ui-C7](ui-C7-seo-pwa.md) | robots.txt, sitemap, caching, add to home screen (PWA), share images | done (#104) |
| [ui-C9](design/ui-C9-design-rules.md) | The design rules in AGENTS.md; docs/DESIGN.md and site/DESIGN.md say one thing | done (#126) |
| [ui-C6](design/ui-C6-visual-regression.md) | 40 reference screenshots and axe accessibility checks, in CI | done (#128) |
| [ui-C2](design/ui-C2-game-shell.md) | The other 13 one-phone games onto the shell's bottom buttons and people row, one PR per game | Done: all 13 merged (#136 #138 #139 #140 #142 #143 #145 #147 #148 #150 #167 #168 #170) |
| [ui-C10](design/ui-C10-resume.md) | The other 13 one-phone games keep their progress through a reload (这局还在，回来继续？), one PR per game | Done 2026-11-05: all 13 merged (#191 #192 #193 #194 #195 #196 #197 #198 #199 #200 #201 #206 #207); the shell part is #178, #180 |
| [ui-C5](design/ui-C5-states.md) | Empty, loading and error states across the site with the shared EmptyState, Skeleton and Toast, one PR per area; the words are signed off | Done 2026-11-05: all 7 merged (#218 #219 #220 #221 #222 #223 #224); the samples are #214 |
| [ui-C8](design/ui-C8-consistency.md) | The site's frame (home, accounts, online table, tools, shared parts) on tokens only: font sizes, colors, shadows, corners, short timings; `tests/tokens.test.ts` counts what's left | Done 2026-11-05: all 5 merged (#227 #228 #229 #230 #231), 586 down to 83 listed exceptions; the games' pictures, the TV and spacing wait |

New cards go in `docs/codex-tasks/design/` (one folder per chat, docs/briefs/README.md). The other Codex
cards in the plan (C3, C5, C8) are written when their turn comes.

What to send Codex, one card at a time:

```
按 docs/codex-tasks/ui-C1-components.md 做。先读 docs/DESIGN.md、site/src/ui/types.ts 和 site/src/styles/tokens.css。
只改卡上写的文件，跑卡上的命令通过后再开 PR，PR 里贴上截图和测试输出。
```
