# U8: every screen of 两清, looked at as the best designer in the business would

**Files:** `docs/codex-tasks/split/U8-look-audit-report.md` (new), and the screenshots it points to
in `docs/codex-tasks/split/U8-shots/` (new; JPEG, phone size, at most 60 of them, 200 KB each at most).
Nothing else: this card changes no code.
**Command:** none to pass. Before the PR, look at every screenshot you cite again and make sure it
shows what you say.

Steve, 2026-12-19: the screens, motion and look of 两清 (changle.ca/split) are to beat every app like
it (Splitwise, Tricount, Settle Up, Splid, Tab) and Apple's own apps. Rounds U1 to U6 are merged
(see this folder's README). Run the site locally (`site/README.md`; the 两清 server in `tools/split`,
its README), make up a ledger like a weekend trip (five people, a dozen expenses over three days, two
currencies, receipts, a few payments), and look at every screen at 390x664 and 320x568, in Chinese
and in English, still and while it moves (record or step through frames: open, add, settle, undo).

Report what keeps each screen from being the best in its class, ranked by how much fixing it would
change what a person feels in the first minute. For each finding:

- the screen and the state (with its screenshot);
- what's wrong, in one or two sentences, measured where you can (sizes, spacing, contrast, timing);
- the fix, concrete enough to build: which element, which tokens from `site/src/styles/tokens.css`,
  which file;
- how sure you are, and how big the change is (S, M, L).

Look at: hierarchy (what the eye lands on first, and whether that's what matters), typography (sizes,
weights, line lengths, numerals lining up, Chinese and English side by side), spacing and alignment
(the grid, the rhythm down the page, things that almost line up), colour (contrast with axe's rules,
the meaning of each colour staying the same everywhere), icons (one family, one weight, one size per
place), density (too much at once on 320px, too little on the list), motion (what moves, how far, how
long, whether it says something, whether anything jumps or flashes), states (empty, loading, failed,
offline, long names, huge amounts, many people), and the details people screenshot and share (the
结清图, the 两清 moment). Also note anything that reads as generic or "made by AI".

Rules: night colours only, tokens only, Chinese and English for everything (AGENTS.md); don't propose
new features, new colours outside the tokens, or changes to the arithmetic. Leave out anything you
aren't sure of: Claude turns the findings into the next cards, and a finding that can't be found again
costs more than it gives.
