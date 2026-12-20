# C59: a release method for the spending statistics that gives figures and protects people

C58 (#1587) collects the opt-in monthly category totals correctly. Its report rule keeps it from ever showing a figure:

- Every full seven-dimension cell needs at least 20 people, or the whole currency is withheld. With seven dimensions, most cells hold one or two people.
- A contributor who stops opening the app leaves an incomplete twelve-month window, and that also withholds the currency, for up to a year.

Steve wants figures he can use and later sell ("what employed people aged 25 to 34 spend eating out a month"). He also wants no one to be picked out of them.

This card replaces only the **report** side with the method statistical agencies and large analytics products use: a fixed monthly release, a minimum of 20 people per group, clipped values and random noise. Collection, consent, storage, deletion and the legal texts stay as C58 made them.

Read `AGENTS.md`, `docs/briefs/moneylens.md`, `tools/moneylens/README.md` and the C58 card first. This changes what leaves the registry, so it needs a non-author SEC-9 review: Claude reviews; don't merge.

## 1. One release a month

- A release belongs to a UTC month M. It is made from the rows stored at that moment, by the first owner report request on or after **day 8** of M; the weekly registry alarm may make it too. Before day 8, the latest earlier release is served. If there is none, the answer says when the first one comes ("the first figures come out on the 8th").
- Store it as one row, `research_releases(month TEXT PRIMARY KEY, made INTEGER, data TEXT)`. Keep only the newest: making one deletes the others. Nothing recomputes it within the month: not a new contribution, not a deletion, not another request. So repeated requests can't average the noise away, and there is no figure from earlier the same month to subtract.
- Drop `research_dirty` and the old `research_release` (`DROP TABLE IF EXISTS`). They exist only for the old rule and hold contributor ids with full demographic cells. `research_versions` and `research_revoked` stay.
- The release holds every table at once, for each currency and for both periods (3 months: M-3 to M-1; 12 months: M-12 to M-1):
  - 0, 1 or 2 of the seven dimensions: 1 + 7 + 21 = 29 groupings. "Not answered" (`null`) is a group like any other.
  - The owner's query only picks a grouping and a period out of it. The CSV holds exactly what is shown.

## 2. Who is counted

- For a period, a contributor counts only if they have a row for every month of its window, in that currency. Anyone with a gap is left out of that period. They no longer block anything.
- Within one release and period, every grouping uses the same people, so every group is a slice of the same population.

## 3. Clipping (top-coding)

- For each currency and category, the cap is the 95th percentile of all person-month values (complete contributors, 12-month window), with negative values counted as 0. Use the nearest-rank method. The cap is at least 100 minor units.
- Each person-month value is clipped to `[0, cap]` before anything else. Then each person's figure for a category is their monthly average over the window.
- The caps aren't released or shown. A margin lets one work out roughly what a cap is, which is fine: it is a statistic over everyone's months, not a person's.

## 4. The minimum and the noise

- A group is released only if it has **at least 20** counted people (`MIN_PEOPLE`, Steve's number). Smaller groups are left out of the release entirely; there is no "suppressed" placeholder.
- Each released average gets Laplace noise with scale `b = cap / (n₅ × ε)`. Here `ε = 1` (`RELEASE_EPSILON`, one constant), `n₅` is the group's count rounded down to a multiple of 5 (see Counts), and `cap` is that category's cap.
  - A person moves a group's average by at most `cap / n`. Since `n₅ ≤ n`, this puts noise of at least one person's largest possible contribution on every group sum.
  - Any subtraction between released figures that isolates someone then carries noise at least the size of what it would reveal.
  - Using `n₅` rather than the true `n` means the margin below can't reveal the true count.
- **Sampling.** Draw `u` uniform in (−½, ½) from 53 random bits of `crypto.getRandomValues`, and take `x = −b · sign(u) · ln(1 − 2|u|)`. Make the random source injectable for tests only. Never use `Math.random`, and never derive a seed from the data.
- **Rounding.** Round each noisy average to the nearest 100 minor units (a whole dollar). Rounding after noise also blunts the known floating-point weakness of naive Laplace sampling. A noisy average below 0 is shown as 0.
- **Margin.** With each figure, release its 95% noise margin, `b × ln 20`, rounded up to 100 minor units, so a buyer knows how precise it is.
- **Counts.** The released count is the true `n` rounded **down** to a multiple of 5 (20, 25, 30 …). The true count is used inside, never released, so a group gaining or losing one person doesn't show.

## 5. What the owner sees (`web/app/ui/Research.tsx`, owner part)

- The month of the release and when it was made, the period's window, then the groups at least 20 people strong: the group, category, people (rounded), the monthly average and "±" margin.
- One line under it: "少于 20 人的组不显示。每个数都加了一点随机误差，± 是 95% 的范围 / Groups under 20 people aren't shown. Every figure has a little random noise added; ± is its 95% range."
- The CSV gets `people_rounded`, `average_minor_units` and `margin_minor_units` columns, and the release month.
- zh and en, tokens only, 48px for close controls.

## 6. Records

- `docs/moneylens/security-assessment.md`: version **0.46**, a new section **1.30**, "Release method for the spending statistics (replaces the report rule in 1.29)". Explain the method and why each part is there. Say plainly what it does not do:
  - It is noise-based disclosure control with a per-figure ε of 1. It is not a formal differential-privacy guarantee over all releases: the same person appears in many figures and many months.
  - Averaging a unique person's isolated estimate over a year of releases narrows the noise by about √12.
  - A released figure already includes someone who later deletes, until the next release.
  - Small populations give few or no groups.

  C49 (#1494) will take the next free number when it merges (0.47 / 1.31).
- Update `data-inventory.md` (the new `research_releases`; `research_dirty` and `research_release` gone), `privacy-impact-assessment.md`, `threat-model.md`, the brief, the status file and this card index.
- The legal texts don't change: they promise averages over at least 20 people, and this is still that.

## Don't

- Don't change collection, consent, the wire format, storage of contributions, deletion, the survey or the C57 rules.
- Don't release any per-person or per-month figure, any cap, or any true count.
- Don't recompute a release within its month for any reason.
- No real data anywhere: invented contributors and amounts only.

## Tests (invented data only)

- **Minimum:** 19 people in a group: nothing released for it; 20: released. The 0-dimension total appears once 20 complete contributors exist.
- **Gaps:** a contributor with a missing month is left out of that period and blocks nothing.
- **Clipping:** one extreme value is clipped at the 95th percentile, and a negative month counts as 0.
- **Noise:** with an injected random source, the scale is `cap / (n₅ × ε)`, results are rounded to 100 minor units, and margins are `b × ln 20` rounded up. With the real source, 2,000 draws have a mean absolute value close to `b` (a loose tolerance).
- **Stability:** two requests in the same month return identical figures. A request on the 7th of the next month still returns the old release; on the 8th, a new one. A deletion doesn't change the current release; the next release excludes the person.
- **Counts:** rounded down to multiples of 5, and the true count appears nowhere in the response or the CSV.
- All 29 groupings answer, for both periods. An owner-only check remains on the platform. `scripts/check-app.ts` walks the owner report with invented contributors (at least 20) and sees figures with ±.
- `npm ci`, `npm run typecheck`, `npm test`, `npm run test:server`, `npx tsx --test tests/design.test.ts` and `npm run test:app` pass in `tools/moneylens` (Node 22). The PR shows the outputs.

Then open one PR on branch `codex/moneylens-c59-release-method` and leave it for Claude's SEC-9 review.
