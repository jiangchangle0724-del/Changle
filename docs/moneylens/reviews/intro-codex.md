# MoneyLens on the main site: the Tools tab's card and the intro page (reviews by Codex and Sonnet 5.5)

**Author:** Claude Opus 5.5 (`site/src/tools/FinanceCard.tsx`, `FinanceIntro.tsx`, the no-nonce branch of
`Finance.tsx`, `site/tests/finance.test.ts` part 4, `site/scripts/postbuild.ts`, `site/src/styles/tools.css`).
**Reviewers:** Codex (GPT), rounds 1 and 2; then, with Steve's computer locked and Codex out of reach, Claude Sonnet
5.5, rounds 3 to 5. Both models other than the author's (SEC-9: `Finance.tsx` is the sign-in door's file).

## Verdict

**APPROVE** (Sonnet 5.5, round 5), for the code merged.

## Rounds

1. **Codex, CHANGES.** The door is unchanged: with a nonce the page makes the same request and leaves for the same one
   address; the intro's two links are fixed and carry no code or nonce. Findings: (1) the test did not hold the intro
   to links only (an extra literal link, a request or a handler would pass); (2) "what subscriptions and bills cost a
   year" said more than the assessment did. Fixed: the test read every link and a list of forbidden spellings, with
   failing cases; the sentence says "about … at their usual amounts", which is what the overview shows (per charge and
   in total).
2. **Codex, CHANGES.** A list of forbidden spellings can be got round (an aliased request, a spread that overrides a
   destination, an import run for its effect). Fixed: the test parses the source with the TypeScript compiler and holds
   it to an allowlist.
3. **Sonnet 5.5, CHANGES.** Holes in the allowlist: `HREF=`, a local `MONEY`, `ping`, `style` with `url()`, a function
   built through `map`, a parameter named `location`. Fixed: exact lists of the names declared and used, the one call
   (`points.map` with an arrow), the attributes per element.
4. **Sonnet 5.5, CHANGES.** Assignments through `prototype` or `__proto__`, `delete`, loops and throws in a function, a
   top-level `points`, a default export. Fixed: one `return` per function, no assignment or `delete`, the only property
   read `points.map`, the top level held to the type, the two lists, the two functions.
5. **Sonnet 5.5, APPROVE.** Nothing found that reads the address or storage, makes a request, adds or redirects a
   link, or runs code. An icon given as a string (inert) is now a failing case too.

The page itself did not change after round 1 but for the one sentence; the rounds after were about the test that keeps
it that way (23 failing cases now, each a way round found by a reviewer).
