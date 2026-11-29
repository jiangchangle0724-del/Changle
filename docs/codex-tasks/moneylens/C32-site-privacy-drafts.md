# C32: the site's data inventory, vendor list, Privacy Policy and Terms, as drafts for counsel (PRIV-4, PRIV-5)

**Who:** Antigravity (Gemini, which reads the whole repository at once). Claude checks every statement against the
code before it is merged. Docs only: no code changes.
**Where:** a new folder `C:\Users\OWNER\Documents\Antigravity\moneylens-c32`, a clone of
`https://github.com/jiangchangle0724-del/Changle.git`, branch `antigravity/site-privacy-drafts` from `origin/main`;
push that branch. No pull request, no merge, never `main`, no keys.
**Why:** changle.ca has accounts, avatars, chat, online rooms and many tools, and no site-wide Privacy Policy or Terms
(`docs/moneylens.md`, section 2 "Legal pages", PRIV-4, PRIV-5). Before anyone but the owner uses MoneyLens, the whole
site needs a baseline, and MoneyLens's own documents are supplements to it. A lawyer will review the drafts (D3): these
are the drafts that lawyer starts from.
**Read first:** `AGENTS.md`, `HANDOFF.md` (what runs where), `docs/moneylens.md` section 6 (privacy and legal),
`docs/moneylens/data-inventory.md` (MoneyLens's own inventory: the model to follow), `docs/membership.md`, and then
every part of the repository that handles a person's data: `site/` (accounts and sign-in, avatars, chat, the back
office, the online rooms server `site/worker/`), `games/`, `tools/` (each tool, its Worker if it has one, its README),
their `wrangler.jsonc` files (bindings: D1, KV, Durable Objects, R2, queues, secrets by NAME only), and any page that
already has legal text (the /eat tool's).

## Write

1. `docs/legal/site-data-inventory.md`: for each area (sign-in and accounts, avatars, chat, online rooms, the back
   office, each game and each tool, MoneyLens by reference to its own inventory): what personal data it collects or
   keeps; where (the browser's storage, which Cloudflare store, which third party), each with the file and line that
   shows it; how long it is kept (or "not limited in the code"); who can see it (the person, other players, the
   operator in the back office, nobody); what leaves for a third party. Mark anything the code does not settle
   "to confirm with Steve".
2. `docs/legal/vendors.md` (PRIV-4): each processor the site uses (Cloudflare and which of its services, the email
   service for sign-in codes, Google services if any tool uses them, GitHub for code, anything else the code calls):
   purpose, data categories, where it processes them if the code or config says, retention, and "data-processing
   terms: to confirm".
3. `docs/legal/privacy-policy-draft.md` and `docs/legal/terms-draft.md`: plain language, for people in British
   Columbia (BC's PIPA; Canada's PIPEDA where it applies), English first and then Chinese (简体), each saying at its top
   「草稿，未经律师审阅 / Draft, not reviewed by counsel」. Every claim must follow from the inventory: no promise the code
   does not keep, nothing it does that goes unsaid. Where a fact is not decided yet (the operator's legal entity, D3;
   the address for privacy requests, `privacy@changle.ca` is planned but not set up), write a marked placeholder, never
   an invented answer. The Terms include ADM-5 (60 days' notice and a working export before a service is wound down).
4. A list, at the end of the inventory, of what the code does that the drafts had to state and might surprise a reader
   (for example a tool that keeps something forever), for Steve to decide on.

## Rules

- No real people's data, no keys or secrets (name a secret by its binding name only), no personal email addresses.
- Do not change any code or settings.
- Cite files as `path:line`. Write "not found in the code" rather than guess.

## Hand back

Push the branch. Reply with the commit hash, the files written, and the list in point 4.
