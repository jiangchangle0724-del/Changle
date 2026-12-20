# R1: 温村好物 Van Finds 行业对标审查: what would make it the best in its class

**A read-only review.** Change no code. The one file to write: `docs/audit/tuan-codex-review-2026-12-13/README.md`, in a
docs-only PR. No keys, no real people's data (made-up examples only).

**Asked by Steve (2026-12-13):** read the whole program and propose how to make it industry-leading. Claude (who
runs this area) will review your proposals, discuss them with you, and turn the agreed ones into task cards like
T1–T27.

## Read first

- `AGENTS.md` (how this repo works), `docs/DESIGN.md` (the design rules)
- `docs/briefs/tuan.md`: what was built and decided, records 1–110 (start at the end), and `docs/status/tuan.md`
- `docs/audit/tuan-2026-12-13/README.md` (the flow audit, taps per task) and `docs/codex-tasks/tuan/README.md` (T1–T27)
- The code: `tools/tuan` (`src/client` the pages, `src/server` the Cloudflare Worker with D1 and KV, `src/engine` the
  rules, `tests`)

## What it is

A bilingual (中文 / English) web app at changle.ca/tuan for Greater Vancouver's micro merchants (home kitchens,
bakeries, farms, handmade goods), most of them Chinese-speaking, selling to neighbours. A shop dresses its own page;
it sells from an always-open store and from group buys (团购, the WeChat 接龙 habit) with pickup points, local
delivery or post; buyers order without an account and pay the shop offline (cash, e-Transfer, WeChat Pay, Alipay,
card; Stripe later). Steve runs the site (站长); money is planned as free to open, a membership for the time-saving
tools, the first 50 shops free for a year. AI (Claude Haiku): 写商品 is live; 小红书文案 (T26) and 聪明搜索 (T27)
are being built now, don't propose them again. Phones first: iPhone Safari and WeChat's browser.

## Compare it with

Uber Eats, DoorDash, Instacart, Shopify (and the Shop app), Square Online, Taobao and Pinduoduo (拼单), and the ones its
buyers use around Vancouver: Weee!, HungryPanda, 饭团 Fantuan, Facebook Marketplace, WeChat group 接龙. Say what they do
that we lack, what we already do as well or better, and what they do that a small-shop tool should NOT copy.

## Write (in Chinese; English terms are fine)

1. **一页总结**: the 10 changes most worth making, in order of impact for the effort, one line each.
2. **分领域差距** (each short): buyers, merchants, 站长's running of the site, growth and sharing, trust and safety,
   payments and settling up, speed and reliability, accessibility and the two languages, AI, data and statistics,
   making money.
3. **Each proposal**: what exactly (pages, routes, tables, by name), why (whom it matches, what it changes for a
   merchant or a buyer), the files it would touch, effort S/M/L, risks and what it depends on, how we'd know it worked.
4. **Bugs, security and privacy problems you found while reading**, first: file:line, how to reproduce, the fix.
5. **Not worth doing**, and why.
6. **Decisions only Steve can make** (money, direction, law), each as a short question with the options.

Be concrete and honest; rank ruthlessly; say so where something is already best in class. Done when the file is in a
docs-only PR whose description lists the top 10.
