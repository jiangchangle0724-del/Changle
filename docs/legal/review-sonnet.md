# Review of C32 (Antigravity): site data inventory, vendor list, Privacy Policy and Terms drafts

Branch: origin/antigravity/site-privacy-drafts, commit ba75695d. Reviewed in a detached worktree (/tmp/rv-c32), read-only. Files: docs/legal/privacy-policy-draft.md (181 lines), terms-draft.md (103), site-data-inventory.md (154), vendors.md (19). Docs only; no code changed (confirmed by `git diff --stat origin/main...HEAD`: 4 files, 457 insertions, all under docs/legal/).

VERDICT: CHANGES. These are good drafts for a lawyer to start from: most retention numbers and file:line citations check out against the code, the placeholders are marked, and the "items for Steve" list is useful. But there are factual errors against the code (age rule, "optional" profile fields, public profile, refund policy, analytics), promises the code does not keep, and a few statements of law that read as legal advice. They must not be published, and the items below should be fixed before they go to counsel so the lawyer does not start from wrong facts.

## Method and commands
- Read the card (docs/codex-tasks/moneylens/C32-site-privacy-drafts.md) and all four drafts in full.
- Spot-checked about 60 claims against the code with `sed -n`/`grep -n` on: site/worker/hub.ts, index.ts, emailChange.ts, membership.ts, stripe.ts, wrangler.jsonc; site/src/account/ProfileForm.tsx, SignIn.tsx; site/src/shared/member.ts; games/*/src; tools/*/src; docs/moneylens.md; docs/moneylens/data-inventory.md; docs/membership.md.
- No code was run. (Nothing to run: docs only.)

## Claims that check out (so the lawyer can trust them)
CODE_TTL 10 min, TICKET_TTL 60 min, SESSION_TTL 5 years (hub.ts:81, 83, 93); `cs` HttpOnly cookie 400 days on /api/auth (index.ts:100); Hub tables and the deleteUser list (hub.ts:1366 to 1401: sessions, devices, avatars, messages for both users, wishes/sf_reports user_id nulled, scenes and members deleted); IDLE_FORGET 8 h (index.ts:47); party 12 h, hang-on 6 h, hide-crowd 3 h and 30 min, been-there saves 90 days, when 60 days; Resend call (hub.ts:1254); Gemini avatar and split receipt reading; free uses 3, prices 5.20 / 52 / 520 and 5 lifetime slots (member.ts:14, 18; docs/membership.md:13); MoneyLens gate "owner" (tools/moneylens/wrangler.jsonc:53); email_history keeps old, new, ip, device (emailChange.ts:58); MASTER_EMAIL back office. Citations to docs/moneylens.md:40 (no Canada-only region, AES-256 at rest), :163 BAK-1 (30-day recovery) are right in substance (the vendors file says :169; the line is about 163, off by a few lines, harmless).

## Findings, by severity

### HIGH: wrong against the code
1. Age rule. Terms section 2 (terms-draft.md, "Eligibility & Accounts", first bullet; Chinese 2nd bullet of 使用资格与账号) says you need only be "legally able to form a binding agreement ... or use the site with a parent or guardian's supervision". The code requires a "19+" box at sign-up (site/src/account/ProfileForm.tsx:122, SignIn.tsx:75, and the server refuses without it: site/worker/hub.ts:1328 `if (b.adult !== true) return err(400, "adult")`). docs/moneylens.md D4/CON-5 (lines 23, 260) also say age of majority 19, no minors, and AI-4 (line 150) notes the Gemini paid tier forbids services directed at under-18s. The draft contradicts all three and invites minors. Must say 19 or older (BC age of majority), or be marked as a decision for Steve and counsel.
2. Profile fields are not "optional". privacy-policy-draft.md section 2.1 ("optional profile fields you provide (phone number, city, gender, short bio)") and the Chinese 自愿填写. In the code, phone (at least 7 digits), city, gender and, at sign-up, a bio are all required to create an account (ProfileForm.tsx:116 to 123; hub.ts users table has them NOT NULL, hub.ts:185). The Policy must say they are collected at sign-up, not optional. This also matters for the purpose-limitation wording ("we only collect what is needed").
3. Who can see the profile. site-data-inventory.md section 1 row 1 says other users see "name, handle, avatar, figure, member badge". The code's `publicView` (hub.ts:956 to 962) also returns city, gender and bio, and the profile form says as much ("name, avatar, city, gender and bio show on your profile page", ProfileForm.tsx:249). Avatars and figures are fetchable by anyone who has the user id, with CORS `*` (index.ts:64, 71; the inventory itself says so in section 2). The Policy (2.1 "display your profile and avatar at game tables and to friends") understates this: it is public, not friends-only.
4. Refund policy is invented. terms-draft.md section 5, "Refund Policy": "Monthly memberships are non-refundable. Annual and Lifetime ... full refund within 7 days". Nothing in the code, docs/membership.md or docs/moneylens.md says this. The code only refunds by the owner's decision in Stripe (stripe.ts:507 "no refund: that's the owner's call"). This is a commercial term the owner has not decided; replace with a placeholder (D-item) and flag consumer-law refund and auto-renewal rules (docs/moneylens.md:223 cites the BC rules) for counsel.
5. Promise the code does not keep: the working export. terms-draft.md section 7 (ADM-5) promises "at least 60 days' notice ... and provide a working export tool" for "changle.ca or a major paid/hosted tool". ADM-5 in docs/moneylens.md:314 is a MoneyLens requirement, and the only exports in code are MoneyLens's (BAK-2, in the browser). The site, chat, avatars, ledgers and group buys have no export. The card did say the Terms include ADM-5, so keep it, but scope it to MoneyLens as the requirement does, or mark "export of other data not built" in the inventory's list for Steve. As written it promises more than the code does.
6. "No third-party analytics or tracking pixels" (Policy section 4, last paragraph; Chinese same) versus the code. tools/when/src/server/worker.ts:72 to 80 and tools/tuan/src/server/worker.ts:593 to 600 say Cloudflare adds "the visitor statistics ... (Web Analytics)" to every page of changle.ca, loaded from static.cloudflareinsights.com and reporting to /cdn-cgi/rum or cloudflareinsights.com, and allow it in their CSP. The inventory and vendor list never mention Web Analytics (they only say "network/observability logs"). Either confirm with Steve whether it is switched on and list it (visitor IP, page, browser data), or soften the sentence. This is the clearest "nothing it does that goes unsaid" failure.

### MEDIUM: omitted or unsupported
7. Google Fonts. games/hang-on/index.html:8 loads a stylesheet from fonts.googleapis.com, so a player's browser sends its IP to Google (and fonts.gstatic.com). Not in vendors.md or the inventory. (MoneyLens's own rule OBS-2 forbids fonts; the other pages I checked do not load external fonts, so this appears to be one game.) Add it, or fix the game.
8. "Respond within 30 business days as required by BC PIPA" (Policy section 7; Chinese 30 个工作日). This states a statutory period in the drafter's words; I believe the PIPA period is 30 days, not business days, and the drafts must not assert law. Mark for counsel. Also "Under BC PIPA, you have the right to ... deletion/ask how data is handled" and the consent paragraph in section 3 ("By creating an account ... you consent") are legal conclusions; consent under PIPA is a design question for the lawyer, and "use implies consent" may be insufficient for sensitive data (cf. docs/moneylens.md:221 on express consent).
9. "We have designated a Privacy Officer" (Policy section 1) is written as fact while the name is a placeholder. No privacy officer exists in the repository. Make the sentence conditional or a placeholder paragraph. Same for "We will verify your identity and respond ..." (a process that does not exist; privacy@changle.ca is "planned but not set up").
10. Safeguards (Policy section 6): "Cloudflare's platform encryption at rest" is supported by docs/moneylens.md:40 (not by site code) and "HTTPS in transit" is a platform behaviour; the sentence reads as an assurance. Keep, but cite the source, and do not add promises beyond it.
11. Tax note (terms 5, placeholder text): "currently no separate GST/PST added while below registration thresholds; Stripe Tax will be enabled if registered". The code has `automatic_tax` behind an option (stripe.ts:266) and a tax code (stripe.ts:39); whether the owner is registered is unknown. The text inside the placeholder states a fact; make it a pure placeholder.
12. Cancellation: terms 5 "cancellation takes effect at the end of the current billing period" is Stripe portal behaviour, not found in the code. Mark "to confirm".
13. Section 5 Retention: "Cloudflare ... point-in-time recovery may retain deleted rows for up to 30 days" is from docs/moneylens.md (BAK-1, BAK-3 says "confirm with Cloudflare before stating a number"). It is stated plainly in the Policy; the confirm-note belongs there too.
14. Terms 3 "Game rooms ... expire automatically after inactivity" and Policy section 5's list of room times mix the rooms server (8 h) and per-game servers; correct, but the Policy's "3 days (/eat tables)" is `roomTtl` after lastActive, fine. One miss: /when gatherings are "deleted 60 days after creation" (correct), but the "Daily creation rate limits per network (IP)" kept 2 days and tuan `gates` (not pruned) are not in the Policy at all (the inventory has them). The Policy says nothing about IP addresses beyond email changes and a hashed IP in /go; /tuan gates and the Cloudflare logs hold IPs too.
15. Missing from the Policy though in the inventory or code: admin alerts/emails to the owner; bans keyed by email and device (hub.ts:221); /tuan merchants' and owners' emails; wish text and name remain public after account deletion (the Policy says wishes are "anonymized", but the text and `name` stay: inventory says so, Policy section 3 says "anonymized" which overstates); 随便 (/eat) cookie 60 days is stated, good. The Policy's statement "public wishlist entries (which are anonymized)" should read "the user id is removed; the text and the name you typed stay".
16. Operator can read chat? Inventory (section 3) says "no chat viewer in /admin routes" and "Operator has SQLite/DO access in principle". That is correct as far as the code goes but the Policy says nothing about operator access to messages; a lawyer will want it said plainly.

### LOW / form
17. The inventory (section 1) cites "MoneyLens notified via MONEY service binding (hub.ts:43)": correct (wrangler.jsonc has the MONEY binding).
18. vendors.md section "Google OAuth & Places": retention and location "not found", which is honest. GitHub row "AGENTS.md:52-53" is the right place for the synthetic-data rule.
19. 随便's own privacy page names the owner personally and a personal Gmail address (tools/suibian/src/client/privacy.html:21, 50); the inventory flags it (item 6 of its list). Make sure the new Policy does not repeat that address (it does not) and that the old page is replaced when the Policy goes live. Also, hub.ts and wrangler.jsonc carry personal addresses (ADMIN_EMAILS, MASTER_EMAIL): the drafts correctly do not repeat them.
20. Chinese text: matches the English in the sections I compared (2.1, 4, 5, 7), apart from the two items above that are wrong in both. Heading `Terms 8 "Disclaimers & Limitation of Liability (DOC-2)"` has no actual limitation of liability, only the "as is" sentence and the consumer-rights sentence. Fine for a draft, but the heading promises more than the text.
21. Both policy and terms start with the required 「草稿，未经律师审阅 / Draft, not reviewed by counsel」 line. Good.

## Statements that read as legal advice or assert law (for the lawyer, not for Steve to keep)
- "required by BC PIPA ... 30 business days" (finding 8).
- "Nothing in these Terms requires mandatory private arbitration, waives your right to participate in a class action, or restricts you from posting honest reviews" (terms 8): it is a statement about the BC Business Practices and Consumer Protection Act (docs/moneylens.md:223), which the drafter turned into a promise. Keep as a design rule, but mark "counsel to confirm".
- "may be subject to access by courts, law enforcement, and national security authorities" (Policy 4): standard cross-border wording; counsel's call.
- "Consumer Rights Preserved", "governed by the laws of British Columbia": counsel's call.
- Consent by use (finding 8).

## Placeholders: what must stay placeholders until Steve decides (D3)
All present and correctly marked: operator name and legal form (Policy section 1, Terms section 1, both languages), Effective Date, Privacy Officer name, privacy@changle.ca (planned, not set up), OIPC BC contact details, Cloudflare Free-plan log retention, tax registration note, support contact email (Terms 5 and 9). Add to the list of placeholders: refund terms (finding 4), the age limit (finding 1) if Steve wants to change 19, the Web Analytics statement (finding 6), and any export scope beyond MoneyLens (finding 5). Do not let anyone fill the operator or address with a real name or address. The drafts do not contain any real person's data or key: good (they do mention the owner's /eat page contact only as a finding).

## Things the card asked for, and what is missing
- Inventory section 8 (the "items for Steve") exists with 9 items, as asked. Add: Google Fonts in hang-on (7), Cloudflare Web Analytics (6), the public profile fields and CORS-open avatars (3), required phone/city/gender/bio (2), and that sign-up needs the 19+ box.
- Cards asked "each with the file and line that shows it": mostly done; a few rows give only a file or a directory (e.g. "tools/events ... `follows.ts:27`, `sources.ts:456`" are ok; "Browser preferences" rows use ranges that I did not verify one by one).
- The vendors file says every service is "called by the repository code or configured in wrangler.jsonc"; Google Fonts and Cloudflare Web Analytics are two that are not listed.

Verdict again: CHANGES. Fix findings 1 to 6 (facts and promises) before the lawyer sees these; 7 to 16 can go to the lawyer as a "to confirm" list if Steve prefers.

## What was done about it

Each finding was checked against the code it cites before any change. All four documents keep their first line (draft, not reviewed by counsel). Every Policy and Terms change was made in English and Chinese.

1. Age: Terms section 2 now says 19 or older (BC age of majority), sign-up requires the box (`hub.ts:1328`), no parent route. Also in the inventory list and the counsel list.
2. Profile fields: the Policy now says phone, city, gender and bio are required at sign-up, and that the 19+ box is required. Inventory row updated.
3. Public profile: the Policy says name, city, gender and bio are on the public profile and avatars/figures can be fetched by anyone with the user id; inventory rows corrected (`publicView`, `hub.ts:956-962`).
4. Refunds: the invented terms were removed and replaced with a marked placeholder for Steve. BC refund and automatic-renewal rules are marked for counsel.
5. Export: the Terms' 60-day notice and export promise is scoped to MoneyLens (ADM-5). "No export for the rest of the site" is in the items for Steve.
6. Analytics: the "no third-party analytics" sentence is gone. The Policy says Cloudflare Web Analytics may be on (to be confirmed by Steve) and what it collects in general terms. Added to vendors.md and the inventory (new section 7.8).
7. Google Fonts: added to the Policy, vendors.md, the inventory (hang-on) and the items for Steve. The game itself was not changed (docs only).
8. PIPA period, consent by use, rights wording: made placeholders and listed under "To confirm with counsel" in the Policy.
9. Privacy Officer and request process: now conditional placeholders. No identity-check or reply process is claimed.
10. Safeguards: kept, with the source (`docs/moneylens.md:40`) and a note that it is a platform feature.
11. Tax note: now a pure placeholder.
12. Cancellation timing: marked "to confirm" and listed for counsel.
13. 30-day recovery figure: marked "to confirm with Cloudflare (BAK-3)" and listed for counsel.
14. IP addresses and per-network limits: the /when 2-day limit and Google Fonts IP exposure are now in the Policy. Not added: the /tuan `gates` and Cloudflare log IPs beyond what the Policy already says about logs; they stay in the inventory only.
15. Wishes: wording fixed to what the code does (user id removed; text and typed name stay). Admin alerts, bans by email and device, and operator access were added to the Policy. Not added: /tuan merchant and owner emails beyond the existing mention; they are in the inventory.
16. Operator access to chat: said plainly in the Policy (no viewer, but technical access).
17 to 19. No change needed. The personal address on the old /eat page is still item 6 for Steve; the new documents do not repeat it.
20. Heading "Limitation of Liability" renamed "Disclaimers" because the text has no limitation of liability.
21. No change needed.
Also: review's extra items were added to the inventory's list of items for Steve (items 10 to 18). Not verified: the file:line ranges of browser-preference rows that the review did not verify either.

## Correction and decisions (Claude, 2026-11-29)

- Finding 4 was wrong to call the refund terms invented: Steve set them on 2026-11-26 (`docs/membership.md`, "退款":
  monthly none; annual and lifetime in full within 7 days), and the first draft followed them. The tax note was his
  decision too (no GST or PST added while below the thresholds). Both are back in the Terms, as decided.
- The same day Steve changed the refunds to follow BC's subscription rules in force since 2026-08-01 (monthly
  cancellable at any time and refunded when cancelled after a renewal; annual with a notice 30 to 60 days before each
  renewal; lifetime in full within 7 days). The amounts after a renewal are on the list for counsel. The membership code
  has to send the notice and handle these refunds before real payments start (`docs/membership.md`).
- Finding 6: Cloudflare Web Analytics is on (its script is in changle.ca's pages, checked with curl). Steve keeps it on
  for changle.ca; MoneyLens's answers now say `no-transform`, which keeps it off `money.changle.ca`. The drafts say so.
