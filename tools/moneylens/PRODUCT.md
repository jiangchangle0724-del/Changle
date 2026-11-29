# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Adults in Greater Vancouver (BC residents of 19 and over, by invitation while in beta, at most 25 at first),
Chinese-speaking and English-speaking. Once a month or so they download their bank and credit-card statements
(CSV, OFX, QFX or PDF) and bring them in, to see where the money went, keep monthly budgets per category and
save toward goals. They use it on the phone and on a computer about equally (Steve, 2026-11-29).

## Product Purpose

心里有数 · MoneyLens is a personal finance organizer: import statements, see the month at a glance, keep
budgets and savings goals, and a year report. 心里有数 means knowing where things stand. Success: a person
brings in a month's statements in a few minutes and can say, at a glance, where the money went.

## Positioning

Only the person can read their money. Statements are read on their own device; the server keeps only an
encrypted vault it cannot open, unlocked with the person's passphrase or recovery code. No AI sees the
transactions: merchants are named from a table built into the app. Everything is said plainly, in Chinese and
in English.

## Operating Context

- Signs in with the changle.ca account (an emailed code), then opens the vault with a passphrase or a recovery
  code. The vault locks itself when idle and on sign-out; several devices can hold it, and the records screen
  lists them.
- The monthly ritual: download statements from the bank's site, import (preview, duplicates, which account),
  fix a few categories in the transactions list, look at the month.
- A demo on made-up data, without signing in, at money.changle.ca/demo; the intro page and the Tools card at
  changle.ca/tools/finance.

## Capabilities and Constraints

- Screens: the door (sign-in handoff, making a vault, the recovery code, opening, locking), the home dashboard
  (this month's spending against last month, where it went by category, six months, accounts, insights,
  budgets and goals at a glance), import, transactions (search, change a category, split, note, add one by
  hand, rules, merchant names), overview, budgets, goals, year report (CSV), Privacy and Data (exports,
  deleting an import, erasing the vault), devices and records.
- Insights only describe the person's own spending; no investment advice.
- Everything a person reads exists in Chinese and English (UX-4); amounts and dates follow the language.
- WCAG 2.1 AA, checked in CI with axe on every screen (UX-5); tap targets at least 44px, 48 where several sit
  close together; motion off when the system asks for reduced motion; pages can be zoomed.
- Only text fields can be selected; anything to copy has a copy button.
- Preact, built with esbuild, served by a Cloudflare Worker with a strict content security policy: fonts and
  everything else from the app's own files. Chinese text uses each device's system face (a Chinese web font
  is too big). Colours, sizes, spacing, corners, shadows and timings come from tokens.
- The statement reader loads only when importing; the first page stays small.

## Brand Commitments

- The name: 心里有数 · MoneyLens.
- Bright, simple (简洁明亮), with a colour per category, and more charts (Steve, 2026-11-29). Bright is this
  app's exception to changle.ca's night palette, as for 跟一单.
- A complete visual redesign is approved (Steve, 2026-11-29): features and words stay as they are.
- Must not feel flashy or game-like, and must not be crowded (Steve, 2026-11-29).
- Words are plain and spoken, never officialese (Steve's copy rule, 2026-11-05; docs/DESIGN.md).

## Evidence on Hand

- The demo's made-up vault (`src/app/demo*`) and the browser check's fixtures: synthetic statements, accounts
  and categories. They are the only data any picture or test may show.
- No real person's financial data may enter the repository, screenshots, CI or any AI tool (SEC-12).
- No users, testimonials, figures or press exist yet; none may be invented.

## Product Principles

1. The money stays the person's: privacy shows in how the app behaves, not in claims.
2. One look answers where the money went this month.
3. Every automatic step can be explained and undone (UX-6).
4. Calm and roomy: one idea per block, nothing that plays games with money.
5. Plain words, both languages, equally finished.

## Accessibility & Inclusion

WCAG 2.1 AA (UX-5) in Chinese and English; Chinese running text at line height 1.65, English 1.5; reduced
motion honoured; zoom allowed; 44/48px targets.
