# C76: 问一问 / Ask, answered on the phone

## Why

Copilot Money, Monarch and Rocket Money now answer questions with an AI service, which means sending the person's transactions to it. MoneyLens can answer most real questions on the device: the questions people ask about their money are few in kind, and the answers are sums, counts and comparisons over their own lines. Private, free and instant: that is the edge.

## When

After C71 (its `src/app/query.ts` parses time, amount, category, account, kind and merchant) and C69 (insights, the month-end forecast).

## Before you start

Read `AGENTS.md`, `docs/DESIGN.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first.

One PR on branch `codex/moneylens-c76-ask`.

## 1. The engine (`src/app/ask.ts`, new, pure)

`ask(question, store, today)` returns either an answer or "not understood".

**Filters.** Use `query.ts` for the filters, and add the question's intent:
- **total:** 多少, 花了多少, how much, spent;
- **count:** 几笔, 几次, how many;
- **average:** 平均, 每个月, average, per month;
- **compare:** 比…, 和…比, vs, compared with, more than last;
- **extreme:** 最多, 最少, 最大, 哪个月, which month, biggest;
- **list:** 哪些, 有什么, which, show;
- **trend:** 趋势, 这几个月, over time;
- **forecast:** 月底, 这个月会, by the end of the month (C69);
- **yearly cost of a recurring charge:** 一年, a year.

**An answer** has:
- one sentence with the number and its context ("上个月外食花了 $412.50，比前三个月平均多 18%");
- the filters it understood, as chips that can be removed or changed;
- a small chart when it helps (months as bars, or the top merchants);
- the `LinePick` or filters that open exactly those lines.

**Language.** zh, en and mixed ("上个月 Costco 花了多少"). Numbers in the question are amounts or dates, never guessed silently: an ambiguous one ("11") asks which.

**Limits.**
- Moves and excluded accounts are left out as everywhere, and currencies stay separate.
- No network and no randomness; deterministic.

## 2. Where (`web/app/ui/Ask.tsx`, new; one entry on the home and one in Transactions' search)

- **The box.** A "问一问 / Ask" field opens a sheet with:
  - the box;
  - recent questions, on this device only;
  - five suggested questions built from the person's own data (their top category last month, their biggest merchant, their subscriptions, this month's forecast).
- **The answer.**
  - The answer card animates in (C67 tokens).
  - "看这些流水 / See these lines" opens Transactions with the same filters.
- **Not understood.** It says so in one line and offers the three closest suggestions. It never invents an answer.
- **Privacy.** A small "只在你的手机上算 / Worked out on your phone" line, true by construction. The question is never sent, logged or counted. Only "ask" counts as an event through `track` (C1), with no text.

zh and en, tokens, 48px, reduced motion.

## Tests (invented data only)

- **Phrasings.** At least 80 phrasings, half Chinese, half English, some mixed, each with its expected intent, filters and answer on a fixed ledger. Include near-misses that must be "not understood", and merchant names that contain filter words.
- **Data.** Currencies separate; moves excluded; the answer's lines add up to the answer's number.
- **Browser walk.** In the demo: ask "上个月外食花了多少", see the number and its chips, open the lines; ask in English; ask nonsense and get the suggestions.
- **Checks.** The usual ones and the budget: the engine loads with the sheet, not on first paint.
- **Records.** Leave the brief, status and card index to Claude.
