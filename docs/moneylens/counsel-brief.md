# MoneyLens (心里有数): brief for counsel

## 给 Steve：怎么约律师（最便宜的路）

- **BC 法律转介服务**（Access Pro Bono 的 Legal Referral Service）：网上自己约 https://bclegal.help（预约费 $25），或打电话 604-687-3221（周一到周五 8:30–4:30；家庭年收入 $100,000 以下打电话约不收预约费）。
- 约的时候说：找**隐私法 / 科技公司**方面的律师，可以要求会说中文的。第一次谈 15–30 分钟不收费。
- 谈的时候把这份说明发给律师，请他报一个**固定价格**：审一遍三份文字（隐私说明、条款、统计说明）和统计办法，写一张要改的清单。

---

## For counsel

**MoneyLens (心里有数)** is a personal-finance web app at https://money.changle.ca, in Chinese and English, used mostly in Metro Vancouver.

- People import the bank and card statements they download themselves. Each person's records are encrypted for them.
- The terms still name the operator as a placeholder: Steve Jiang has not yet decided whether to run it himself or through a company (question 3).
- The code and all texts are public: https://github.com/jiangchangle0724-del/Changle (folder `tools/moneylens`).

### What we want to do

We want to sell monthly group averages of spending by category to companies and researchers, for example "what employed people aged 25 to 34 spend eating out a month".

Collection started on 13 December 2026, as an opt-in. Nothing has been sold, and there is no buyer yet. We want your review before any sale.

### What is collected, and how

- **Consent.** Joining is a separate switch, off by default, with its own confirmation and the full research text. People can leave at any time. Leaving, or deleting the account, deletes what they contributed.
- **What leaves the device.** For each ended month: spending in each of 18 fixed categories, worked out on the person's own device. It goes with whichever of seven optional survey answers they gave: age band, work, household size, home (rented, owned …), city, income band and gender.
- **What never leaves.** Transactions, merchants, notes, accounts or balances.
- **Storage.** Contributions are stored apart from the account, under a random contributor id. The account keeps that id only so the contributions can be deleted. Contributions are kept 13 months.
- **Where.** The service runs on Cloudflare, whose servers may be in the United States and other countries; the privacy notice says so.

### What would be released (and sold)

The release method below is being finished now (C59); until it is live, the app releases nothing in practice. We release one set of tables a month. Each table groups people by 0, 1 or 2 of the survey answers.

- A group is released only if it holds at least 20 people.
- Each person's monthly values are capped at the 95th percentile before averaging, so no one dominates a figure.
- Random noise is added to every figure, and the figure carries its ± range.
- People counts are rounded down to multiples of 5.
- No figure for one person or one person's month is ever released.

This is the method statistical agencies use for tables (minimum group size, top-coding, noise). It is not a formal differential-privacy guarantee. The security assessment, sections 1.29 and 1.30, sets out the remaining risks.

### Documents

- Privacy notice: [privacy.en.md](../../tools/moneylens/legal/privacy.en.md)
- Terms: [terms.en.md](../../tools/moneylens/legal/terms.en.md)
- Research text, the consent for this: [research.en.md](../../tools/moneylens/legal/research.en.md)
- Privacy impact assessment: [privacy-impact-assessment.md](privacy-impact-assessment.md)
- Data inventory: [data-inventory.md](data-inventory.md)
- Security assessment, 1.29 and 1.30: [security-assessment.md](security-assessment.md)

All of these texts are drafts and say they have not been reviewed by a lawyer.

### Questions

1. **Consent.** Under BC's PIPA (and PIPEDA where it applies), is the opt-in and its research text meaningful consent to collect these totals and use them to make statistics for sale? What should it add, such as the kinds of buyers and purposes?
2. **Anonymous or not.** Are the released tables information about identifiable individuals? Would they count as "anonymized" rather than "de-identified" under Bill C-36 (introduced June 2026) if it passes? Is our method a reasonable standard, or what would you require (larger minimum, fewer dimensions, an outside expert's opinion)?
3. **Who runs it.** Should a company, rather than Steve personally, operate MoneyLens and sell the data? What does that change in the texts?
4. **Outside Canada.** The data is stored with Cloudflare (US and elsewhere), and buyers may be outside Canada. What must the notice and the contracts say?
5. **The sale contract.** What must it contain? For example: no re-identification or linking with other data, use limits, no onward sale, deletion at the end, audit.
6. **Consent records.** How long should we keep a person's consent and withdrawal records after they leave or delete their account? They are deleted with the account today.
7. **The rest of the texts.** Do the privacy notice, terms and research text need anything else, for example a named person responsible for privacy?
8. **Other provinces.** If people outside BC join, especially in Quebec (Law 25), is there anything extra?
9. **Wording.** May we call the statistics "anonymous" in the app and to buyers?

What we'd like from you is a fixed-fee review of the three texts and the method, with a written list of changes.
