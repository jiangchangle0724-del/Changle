# 两清 · All Square — the first minute

**Fix the moving payment target first.** Tapping the same spot twice can mark the wrong person paid. Next, make the first screen answer both “Where am I?” and “What just happened?” A new arrival can land at the oldest bill, and a returning member can see a balance with no visible transaction.

**先修这三处**

结清时，原地再点一次可能跳过下一位，把另一笔标成已转。从邀请链接进入时，账本可能停在最早的一笔。小屏打开账本时，底部按钮挡住了第一行。

Ranked by likely effect in the first minute, weighing reach, consequence and ease of recovery. Confidence applies to the observation. **S** is a local copy, style or state change. **M** touches layout or state across components. **L** needs coordinated motion and interaction testing. File names are relative to `site/src/split/`. All tokens come from [tokens.css](../../../site/src/styles/tokens.css). Dimensions are CSS pixels. The [run notes](#run-notes) describe the local fixtures and the motion pass.

## First actions

### 1. A second tap can mark the wrong person paid

**Settle up · 结清 / four transfers left · High confidence · L**

| Jo at (28, 284) | Same point after one tap | Same point after two taps |
| --- | --- | --- |
| ![Jo is the first unpaid person](U8-shots/tap-first-en-320.jpg) | ![Ben now occupies Jo’s position](U8-shots/tap-after-en-320.jpg) | ![Annie and Lou remain unpaid](U8-shots/tap-again-en-320.jpg) |

On EN 320, centre Jo’s ring, tap, wait for the layout to settle and tap the same spot. When Jo’s row leaves and the graph shrinks from 279 to 214 px, Annie moves from y351 to y219 and **Ben’s $152.89** lands at y286, directly under the finger.

**Fix** In `SettleView.tsx` (`markPaid`, `useGraph`, the two row lists), record immediately and retain the checked row’s space through `--dur-emphasis`. Anchor the next unpaid row by measuring its top before and after reflow and compensating the scroll delta before paint. Keep the `--tap-crowded` ring with its row, including during Undo. Use `--dur-exit` and `--ease-out` for the departing path in `split.css`. With reduced motion apply the anchored layout immediately. Repeat at (28, 332) on ZH 390. After reflow the same spot should still be clear of any other unpaid ring.

### 2. Joining can open the ledger at its oldest expense

**Which one are you? · 你是哪一位？ / joining from a link · High confidence · S**

[EN 320 · before skipping](U8-shots/join-five-before-en-320.jpg) → [after](U8-shots/join-five-after-en-320.jpg) · [ZH 390 · before choosing member 30](U8-shots/join-thirty-before-zh-390.jpg) → [after](U8-shots/join-thirty-after-zh-390.jpg)

Scroll down to “Just have a look” on the five-person screen and the ledger inherits 135 px of scroll on EN 320 and 123 px on ZH 320, losing the title and both tabs. Choose the last of 30 and the oldest expenses fill the first frame on all four phones, unchanged after 1.15 s.

**Fix** In `LedgerPage.tsx` exclude `WhoStep` from the scroll listener that writes `left.current[view]`. When the identity step exits, initialise `left.current.list` and scroll to the top in a layout effect before paint. Preserve saved offsets for ordinary tab and draft returns. No animation or token change is needed.

### 3. The balance takes the entire first screen

**Expenses · 账目 / returning member · High confidence · M**

[EN 320](U8-shots/ledger-en-320.jpg) · [ZH 320](U8-shots/ledger-zh-320.jpg) · [EN 390 comparison](U8-shots/ledger-en-390.jpg) · [EN 320 · 30 people](U8-shots/ledger-large-en-320.jpg) · [EN 320 · one offline change](U8-shots/queued-en-320.jpg)

On EN 320 the first 64 px payment starts at y470, two pixels below the dock’s top. The next-payer suggestion uses 94 px and leaves a 32 px gap before search, while the $19 payment and its status fit at 390.

**Fix** Extend the existing short-height rules in `split.css`. Give `.split-next` and `.split-search` one shared `--space-2` gap, reduce the crew’s bottom margin to `--space-2` and set the suggestion’s vertical padding to `--space-1`. In `LedgerPage.tsx` let `NextPayer` use `--text-sm` for the name and `--text-xs` for the reason with `--leading`, dropping the repeated face first if it forces a wrap. Keep the amount, `--tap-crowded` target and offline status. Budget for one full row above the dock in the five-person case.

### 4. Done stays in sight when the split is wrong

**Paid by · 谁付的 / several payers · High confidence · S**

[EN 320](U8-shots/payers-over-en-320.jpg) · [ZH 320](U8-shots/payers-over-zh-320.jpg) → [after scrolling](U8-shots/payers-over-scrolled-zh-320.jpg) · [EN 390 comparison](U8-shots/payers-over-en-390.jpg)

Enter $83, select several payers and add $25 for Jo without clearing Lin. At 320 the footer starts at y485, cutting through “$25.00 too much” at y476–497 and completely covering “多了 $25.00” at y488–511.

**Fix** In `AddExpense.tsx` put the live `.split-note[role=status]` in the sheet footer directly above Done, as the items total already does. Use the same placement for the amount split, `--text-sm` with `--leading` and a `--space-2` gap. Scroll only the people list and retain the existing validation.

### 5. A resumed draft writes over the exchange rate

**Add expense · 记一笔 / close an unsaved US$100 entry and reopen · High confidence · S**

[EN 320](U8-shots/resumed-foreign-en-320.jpg) · [ZH 320](U8-shots/resumed-foreign-zh-320.jpg)

The restore row starts at y95 while the rate ends at y103. English prints two lines on top of each other, Chinese places 重新来 over the rate, and neither screen shows a usable Save button.

**Fix** Replace `.split-add-back`’s negative `--space-2` margin in `split.css` with `--space-1` above and zero below. In `AddExpense.tsx` use the suggestions slot for the restored-draft row at short heights. Shorten `draftBack` in `words.ts` to “Draft restored” / “已恢复草稿”. Keep Start over at `--tap` and the entire Save target visible.

### 6. Search reports matches without showing one

**Expenses · 账目 / active search · High confidence · S**

[EN 320 · ar](U8-shots/search-en-320.jpg) · [ZH 320 · 码头](U8-shots/search-zh-320.jpg)

The count reads “4 found” or “找到 2 笔” while the balance, faces and next-payer suggestion still dominate. The first English match starts at y503, 35 px inside the dock, even with no software keyboard.

**Fix** In `LedgerPage.tsx` use the existing nonempty `query.trim()` state to collapse `Standing`, `Crew` and `NextPayer` above `ExpenseSearch`. Keep the field focused and preserve its position when clearing. In `split.css` use `--space-2` between field, count and rows, and keep the clear button at `--tap`.

### 7. Link permissions appear after the share buttons

**Invite friends · 邀请朋友一起记 / four friends · High confidence · S**

[EN 320](U8-shots/invite-en-320.jpg) · [ZH 320](U8-shots/invite-zh-320.jpg)

Copy and Share are available immediately. The sentence explaining that anyone with the link can edit is below the QR at y784 in English and y774 in Chinese, beyond even the 390 phone’s footer at y581.

**Fix** In `Join.tsx` move the existing `inviteWho` line into the ready sheet footer above the pair or single copy button. Style `.split-invite-who` in `split.css` with `--text-sm`, `--color-text-2`, `--leading` and `--space-2` before the actions. Leave pending, offline and change-link messages intact.

### 8. “Follow the list” points to a list below the screen

**Settle up · 结清 / first visit · High confidence · M**

[EN 320](U8-shots/plan-en-320.jpg) · [ZH 390](U8-shots/plan-zh-390.jpg)

The first payment ring begins at y539 on EN 320 and y586 on ZH 390, behind docks starting at y468 and y564. At 320, Lou’s name disappears into the dock and the 320-unit SVG scales its 12 px names to 10.8 px.

**Fix** In `SettleView.tsx` use the dimensions from `graph.ts` to compare graph plus first row with the space above the dock. Where they cannot fit, lead with the actionable rows and place the graph below them. In `split.css` use `--text-sm` for `.split-graph-name` when the SVG renders below its natural width, `--space-3` between groups and `--tap-crowded` for rings. Keep the same order for the duration of a payment and Undo.

## Orientation and everyday use

### 9. An empty list says it has saved something

**All Square · 两清 / no local cards · High confidence · S**

[Signed out](U8-shots/empty-en-320.jpg) · [loading](U8-shots/loading-en-320.jpg) · [EN 320 failed](U8-shots/error-en-320.jpg) · [ZH 390 failed](U8-shots/error-zh-390.jpg)

“Saved online. Tap Invite to share.” / “账本云端同步，点「邀请」一起记。” reads like boilerplate under all three states. There is no Invite here, and on failure two glowing amber actions compete for recovery.

**Fix** In `Ledgers.tsx` guard `keptOnline` with a populated list and a successful load. Preserve the `notKept` alert. When `unfound` is true, use the existing quiet button tone for Start and leave Try again as the sole `--type-tool` primary action. Keep useful status text at `--text-sm` in `--color-text-2`.

### 10. Two titles occupy the same place during open

**Ledger list → ledger / 两清 → 账目 · High confidence · S**

[EN 390 at 90 ms](U8-shots/open90-en-390.jpg) · [ZH 320 at 90 ms](U8-shots/open90-zh-320.jpg)

At 90 ms of the 300 ms push, “All Square” and “Island weekend” overlap, as do the language pill and the new ellipsis. The body moves sideways while the bar stays in place and crossfades both sets of letters.

**Fix** In `split.css` give `::view-transition-old(split-bar)` and `::view-transition-new(split-bar)` separate opacity keyframes on forward and back. Fade the old contents out by 45% and start the new at 55% of the existing `calc(var(--dur-enter) * 1.5)` with `--ease-out`. Keep the back arrow stationary and retain the reduced-motion bypass.

### 11. Start hides the selected currency

**Start a ledger · 开一个账本 / untouched form · High confidence · S**

[EN 320](U8-shots/start-en-320.jpg) · [ZH 320](U8-shots/start-zh-320.jpg) · [ZH 390 comparison](U8-shots/start-zh-390.jpg)

Only 18 px of the selected CAD pill show above the 320 footer in English and 8 px in Chinese. Both hide its label before another name has even been added.

**Fix** Scope a short-height rule to `StartLedger` in `Ledgers.tsx` and `split.css`. Change the `.split-form` gap from `--space-4` to `--space-2`, tighten label and legend gaps to `--space-1` and keep the initial fields at least `--tap` high. Fit the complete first currency row above Start with an empty roster.

### 12. The receipt indicator gets cut off with the text

**Expenses · 账目 / scroll to Harbour dinner · High confidence · S**

[EN 320](U8-shots/rows-en-320.jpg) · [ZH 320](U8-shots/rows-zh-320.jpg)

The English metadata needs 186 px in a 142 px column, leaving “1 unc…” while tip and tax get a full line. Both languages lose the trailing receipt icon.

**Fix** In `LedgerPage.tsx` give `Paperclip` its own fixed slot beside the title and separate the unclaimed count from the payer. In `split.css` allow the status to wrap with `--text-xs` and `--leading` at narrow widths, retaining `--space-1` between lines. Keep the tabular, end-aligned `.split-row-value` column and the current category icon.

### 13. Receipt rows hide the reason a bill was left out

**Several receipts · 几张小票 / duplicate or storage full · High confidence · S**

[EN 320 duplicate](U8-shots/several-read-en-320.jpg) · [ZH 320 duplicate](U8-shots/several-read-zh-320.jpg) · [EN 390 full](U8-shots/batch-quota-en-390.jpg) · [ZH 320 full](U8-shots/batch-quota-zh-320.jpg)

A duplicate becomes zero, but the 140 px explanation gets 113 px and “One bill with re…” loses the matching receipt number. With both uploads rejected for quota, both languages hide the route to Photo storage and the button says Record 0.

**Fix** In `Receipts.tsx` and `split.css` keep ellipsis on merchant names alone. Wrap `.split-batch-what > small.is-twin` and the failed row’s `strong.is-quiet` with `--text-sm`, `--leading` and `--space-1` separation. Let the row grow around the full recovery message and keep the amount field at `--tap`.

### 14. A receipt opens with the first item’s status hidden

**Shared by → Items · 分给谁 → 按小票 / five diners, three lines · High confidence · M**

[EN 320](U8-shots/items-read-en-320.jpg) · [ZH 320](U8-shots/items-read-zh-320.jpg)

With two rows of people consuming 104 px, the sheet shows 42 of 108 px of the first card in English and 32 of 110 in Chinese. The title remains tappable, but the row showing who has claimed it sits behind the total.

**Fix** In `AddExpense.tsx`, `Claim.tsx` and `split.css` scope `.split-claim-whos` to one horizontal row in this sheet, with the active person in view, `--tap-crowded` chips and `--space-2` gaps. Give `itemsCount` in `words.ts` two lines at `--text-sm`, e.g. “{n} items. Tap to claim. Unclaimed items are shared for now.” / “共 {n} 样。点一下认领，没人认领的先平分。” Keep the live total visible.

## What the group receives

### 15. The final seal still asks for a replacement plan

**Settle up · 结清 / open the plan picture, then mark all four transfers paid · High confidence · S**

[EN 320](U8-shots/square-en-320.jpg) · [ZH 390](U8-shots/square-zh-390.jpg)

“The picture is out of date” / “结清图过期了” gets top billing above the completed seal. Its instruction to send a new plan conflicts with the only remaining picture action, Send All Square.

**Fix** In `SettleView.tsx` show `.split-stale` only when `!square && made && isStale(made, plan)`. Preserve the `--text-sm`, `--color-text-2` warning while money is outstanding, including after Undo. Give the seal the first position on completion.

### 16. The finished picture cannot be inspected whole

**All Square · 两清图 / preview after settlement · High confidence · M**

[EN 320 top](U8-shots/moment-en-320.jpg) → [bottom](U8-shots/moment-bottom-en-320.jpg) · [ZH 390 top](U8-shots/moment-zh-390.jpg)

The 4:5 preview measures 288 × 360 in a 301 px scroll area or 358 × 447 in 397 px, so scrolling to the dates cuts off the top of the seal at 320. The English footer also says “Nobody owed anybody” after seven recorded payments.

**Fix** In `MomentSheet.tsx`, `PosterSheet.tsx` and `split.css` fit the short poster inside the available body with `object-fit: contain`, reserving the hint, `--space-3` gap and `--tap` actions. Keep the exported dimensions and long plan scrolling unchanged. In `words.ts` make `momentNobody` describe the current balance, “No one owes anything” / “谁也不欠谁”, including its recap uses.

### 17. The same recipient has different names down the plan

**The plan · 结清图 / 30 members and long names · High confidence · M**

[EN 320 · 29 transfers](U8-shots/stress-poster-en-320.jpg) · [ZH 390 · four transfers](U8-shots/picture-zh-390.jpg)

The canvas prints Alexandra Richardson as “Alexandra…” on the first line and “Alexandra Richar…” on the next. Each shorter payer moves the arrow and gives the recipient a different cutoff, making the repeated destination harder to scan.

**Fix** In `paint.ts` measure payer and recipient columns once for the plan before `pair()` draws any row. Fix the arrow position across rows and use the same measured abbreviation for each repeated name. Keep `--font-text`, the current face colours, `--color-text` and right-aligned amounts. Leave short pairs fully spelled out.

### 18. A category is chopped off inside the saved recap

**Recap · 账本回顾 / Where it went · High confidence · M**

[EN 320](U8-shots/recap-en-320.jpg) · [ZH 390](U8-shots/recap-zh-390.jpg)

The English category row ends “Lodging 41% · Food & drink 27% · Tra…”. All three fit in Chinese, but the English cut happens in `paintReview` before the phone sizes the image, so enlarging it cannot recover “Transport 16%”.

**Fix** Carry the three category and percentage pairs from `reviewPicture` in `review.ts` to `paint.ts`. Measure each complete pair in `--font-text` and wrap between pairs, reserving the extra line before drawing the next rule. Use `--color-text` for values and `--color-text-2` for labels. Recheck all four sections and the footer at full export size.

## Small details that change trust

### 19. A name error appears under payment settings

**People · 成员 / rename Lin to Jo · High confidence · S**

[EN 320 · duplicate](U8-shots/people-error-en-320.jpg)

The input ends at y192 and “Someone already has that name” starts at y431. Payment details, a QR action and This is me sit between the field and the reason Save is disabled.

**Fix** In `Sheets.tsx` render `clash` immediately after the name field. Link it with `aria-describedby` and keep `stays` by the removal action. Give the live `.split-note` a `--space-1` gap, `--text-sm` and `--color-text` in `split.css`.

### 20. Two money fields clip the cents

**Amounts · 按金额 / Several receipts · 几张小票 · High confidence · S**

[ZH 390 · maximum split](U8-shots/amounts-huge-zh-390.jpg) · [EN 390 · manual receipt](U8-shots/several-manual-en-390.jpg)

Split $99,999,999.99 five ways and each field gives 115 px of digits 98 px of room. A manual receipt of 12500.45 already loses part of the final 5 in a 70 px slot.

**Fix** In `split.css` give `.split-person-field` a width of `calc(var(--space-12) * 3)`. Reserve 12 tabular digits at `--text-md` for `.split-batch-amount > input`, moving the field below the merchant where needed. Retain end alignment and `--tap` height. Verify the final cent with the field unfocused.

### 21. One more zero moves the keypad

**Add expense · 记一笔 / entering 99999.00 · High confidence · S**

[EN 390 · before](U8-shots/long-before-en-390.jpg) → [last zero](U8-shots/long-after-en-390.jpg)

On both 390 phones the `is-long` switch reduces the figure from about 40 to 28 px. The keypad top jumps from y350 to y336 and each key grows from about 46 to 49 px while the warning stays still.

**Fix** In `split.css` give the single-caption `.split-add-amount > .split-figure` a stable minimum block size of `calc(var(--text-3xl) * var(--leading-tight))` above the 660 px height breakpoint. Centre the long amount inside it and preserve the compact rules at 320.

### 22. The edit title loses half its words

**Edit · 改这一笔 / fuel in USD · High confidence · S**

[ZH 320 · edit](U8-shots/edit-zh-320.jpg)

Between Close, currency, copy and delete, the 64 px title has only 56 px. It reads “改这…”.

**Fix** In `words.ts` use “编辑” / “Edit” for `editExpense` in the `AddExpense.tsx` bar. Keep the `--text-md` title and `--tap` controls. Leave the item claim action’s longer label alone.

### 23. The sentence result looks disabled

**Say it in a line · 一句话记一笔 / before typing · High confidence · S**

[EN 320](U8-shots/sentence-empty-en-320.jpg) · [ZH 390](U8-shots/sentence-empty-zh-390.jpg)

“Nothing yet” / “还没读出什么” is a result status styled like the disabled action. At 14 px, `--color-text-3` over `--color-sheet` gives 4.39:1, below the 4.5:1 threshold for normal text.

**Fix** In `split.css` set `Sentence.tsx`’s `.split-sentence-none` to `--color-text-2` for 8.68:1 on the same sheet. Keep `--text-sm` and leave the placeholder and disabled action unchanged.

### 24. “This ledger” breaks across two alignments

**Photo storage · 照片空间 / two photos in one ledger · High confidence · S**

[EN 320 · storage](U8-shots/storage-en-320.jpg)

“This” trails Island weekend at the right of the name and “ledger” starts over at the left edge. It looks like a second ledger with no photo count.

**Fix** In `StorageSheet.tsx` and `split.css` make `.split-storage-ledgers > li > span:first-child > small` a block below the name, with zero inline margin and `--space-1` above. Set “This ledger” / “这个账本” in `--text-xs` and `--color-text-2`. Preserve the right edge of the count.

## Run notes

**Setup**

Audited `f7ca2dc1` in local touch-enabled Chromium at 1×, Chinese and English at 320 × 568 and 390 × 664. The production site ran against the Split server’s `LedgerRoom` and memory store in process. Local fixtures supplied sign-in, friends, rates, receipt reading, files, connectivity and failures. All names, dates and bills were invented. Native keyboards, OS pickers, actual sharing, live OCR and physical-device performance are outside this evidence.

**Repeat the weekend**

Island weekend / 海岛周末, Dec 11–13. Lin, Jo, Annie, Ben and Lou. Four expenses per day, CAD 1,539.10 total, including a US$120 kayak and US$60 fuel at 1.4. Photos on breakfast and dinner. One of two dinner items unclaimed. Ben paid Lin $42, Annie paid Jo $18.45 and Lou paid Lin $19. Start with Lin owed $433.46 and four transfers left. Separate runs added $7, completed payments or expanded to 30 people with 20-character names and a $99,999,999.99 expense.

| Walked in both languages at both sizes | States checked |
| --- | --- |
| Entry and ownership | Sign-in, list, loading, empty, offline, failure, start, friends, currency, invitation, identity, people, lock, change-link and removal prompts, expired and view-only links |
| Ledger | Balance, search and no matches, swipe, claim for self and others, menu, history, export sheet, storage and queued changes |
| Entry and editing | Keypad, suggestions, drafts, duplicate, refund, details, tax, currency, payer, split modes, sentence, photo reader, viewer and zoom, item claims, batch and failed uploads |
| Settlement and sharing | Plan, transfer, reminder, paid and undo, individual and group statements, summary, read-only view, graph, plan picture, failure, seal, final picture, seven recap panels and recap picture |

**Motion**

Stepped browser animations at the times below in each combination. These are animation timeline positions. The payment target in finding 1 was also tested with ordinary taps after motion finished.

| Action | Frames sampled (ms) | What to keep or change |
| --- | --- | --- |
| Open | 27, 90, 225 | Keep the 300 ms push. Separate the bar titles in finding 10. |
| Add and save $7 | 26, 100, 240 in · 30, 145, 270 out | The opposing vertical slides make the way back clear. Keep the new row visible as the form leaves. |
| Settle | 60, 260, 475, 700, 930 | Faces lead the paths. The first label starts at 500 ms and the fourth at 770 ms. Preserve the order when fitting the list. |
| Mark paid and undo | 40, 115 out · 30, 120, 275 back | The path exits over 150 ms. At [120 ms into Undo](U8-shots/undo-120ms-en-320.jpg) Jo’s row has returned and the line is drawing. The amount label starts at 200 ms. This run includes the extra $7. |

**Contrast and visual language**

Axe’s `color-contrast` rule reported no violations on the sampled screens, including the ledger, claim sheet, menu, history, export, storage, recap chart, plan, statement and final sheet. Some layered backgrounds were inconclusive. Finding 23 uses the token values and sRGB relative luminance directly. Axe cannot judge pixels inside a poster. Keep the ledger’s green and red amounts paired with “you lent” and “you borrowed”, the aligned numerals and the consistent stroke icons. The red bilingual seal reads as a stamp because it is isolated and labelled. The generic element worth removing is the context-free success message in finding 9.
