# C60: the legal texts after the review, and asking participants again

Start only after C59 (the release method) is merged, on a branch from the latest `origin/main`. Read `docs/moneylens/legal-review-2026-12.md` first: it is why this card exists. Steve decided on 2026-12-13 to rely on that review (by Claude, an AI) instead of a lawyer for now.

Version 1 of the research text promised two things that are no longer true:
- "the operator must obtain counsel's review before any sale";
- the old report rule.

So nobody's contributions may go into a sold release until they agree to version 2.

## 1. The research text, version 2 (`legal/research.zh.md`, `legal/research.en.md`)

- **New title:** "消费统计（只卖群体平均数）/ Spending statistics (group averages only)". The word "anonymous" describes only the released tables ("anonymous group tables"), never the feature or the stored contributions.
- **The release method (C59), in plain words:** one release a month; groups of at least 20 people; values capped so no one dominates; random noise on every figure, with its ± range; people counts rounded down to 5s.
- **Who buys, and what for:** companies such as retailers, banks and market research firms, and researchers, for market research, product planning and research. Every buyer signs a licence that forbids:
  - trying to identify anyone;
  - combining the tables with other data to do so;
  - using them to make any decision about a particular person (credit, insurance, jobs, housing, prices offered to a person);
  - passing the tables on.
- **Plain statement:** while stored, contributions can be traced back by the operator (the deletion link). They are protected as personal information and never sold or shown as they are.
- **Replace the counsel sentence** with: "These texts and the statistics method were reviewed against British Columbia's privacy law by Claude, an AI, on 13 December 2026, not by a lawyer." Say the same in zh.
- **Contact:** the privacy officer from section 3.
- Keep everything else that is still true: leaving, deletion, retention, recovery history, no effect on ordinary use, BC residents aged 19+ during the beta.

## 2. Asking again

- `RESEARCH_VERSION = 2`, with new hashes.
- Someone whose latest research consent is version 1:
  - `research` answers `{again: true}`, and `research/send` answers 428 `research-consent`, until they agree to version 2;
  - Privacy and data shows: "统计说明更新了（第 2 版）/ The statistics text changed (version 2)", the full text, and two buttons, "同意第 2 版，继续参加 / Agree to version 2 and stay in" and "退出并删除我的贡献 / Leave and delete my contributions". The second is the existing leave path.
- **The registry records each contributor's consent version** (`research_consent(id TEXT PRIMARY KEY, version INTEGER)`):
  - it is set over the same kind of outbox as the C57 profile, when someone joins or agrees again;
  - it is deleted with the contributions;
  - a release (C59) counts only contributors whose recorded version is the current one.
  So version 1 contributions stay out of every release, and nothing is deleted without the person's choice.

## 3. Privacy notice and terms

- **Privacy notice:** replace the `[privacy contact …]` placeholder with: privacy officer `{{PRIVACY_OFFICER}}`, `{{PRIVACY_EMAIL}}`.
  - Requests to see or correct one's information, and complaints, go there.
  - One can also complain to the Office of the Information and Privacy Commissioner for British Columbia (oipc.bc.ca).
  - Add: "If a breach of our security could seriously harm you, we will tell you and say what we are doing about it."
- **Terms:** replace `[operator, decision D3]` with `{{OPERATOR}}`.
- Claude fills the `{{…}}` values from Steve's answer before sending this card.
- If the consent code supports a correction that doesn't ask everyone again, use it for these two. Otherwise bump their versions, and everyone agrees once more.

## 4. Records

- **Rename the feature** in every place a person reads it (i18n zh and en, Privacy and data, the survey's link, the owner page). Then update the PIA and the data inventory.
- **Security assessment:** version 0.47, section 1.31: research consent version 2, and releases counting current-version contributors only. C49 then takes the next free numbers.
- Brief, status file and the card index.

## Tests (invented data only)

- **Version 1 participant:** cannot send, sees the new text, and can agree (sending resumes) or leave (contributions deleted).
- **Releases:** they count only current-version contributors. A version 1 contributor's rows never reach a release, and nothing about them changes in the release until they agree.
- **New joiners:** they get version 2 directly.
- **Hashes and the rest:** hashes match the bytes; the renamed strings appear in zh and en; no "anonymous" is left in the feature's name.
- **Checks:** the usual commands in `tools/moneylens`, including `npm run test:app`.

One PR, branch `codex/moneylens-c60-legal-texts`, left for Claude's review (SEC-9: consent and data flows).
