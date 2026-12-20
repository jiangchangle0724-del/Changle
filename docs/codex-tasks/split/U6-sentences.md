# U6: 一句话记账 understands how people really say it

**From:** Steve, 2026-12-19: 两清 is to be smarter than every app like it. 一句话记账
(`site/src/split/sentence.ts`, on the phone, no AI, no network) reads the sentences its tests were
written for; people say a lot more, and the phone's voice typing writes it in its own way.
**Files:** a new `site/tests/split/sentences.ts` (the corpus), `site/tests/split-sentence.test.ts`,
`site/src/split/sentence.ts`, and `SENTENCE_SAYS` in `site/src/split/words.ts` (the words it goes by).
**Command:** `npx tsx tests/split-sentence.test.ts`, then everything CI runs (README in this folder).

## How to work

1. **First the corpus, in its own commit, before any change to the parser.** At least 240 sentences
   as people type them or the keyboard's microphone writes them: half Chinese, a quarter mixing Chinese
   and English, a quarter English. Each with the parts it plainly says, as a `Said` (`sentence.ts`),
   for the roster the test already uses (Steve is "me") on a fixed weekday. A part a person could read
   two ways is left out of the expectation; a note is expected only when it's plain what's left.
   At least eight of each of these:
   - Chinese numerals and units: 一百八十六块, 两百五, 三千二, 一万二, 八块五, 五毛, 186 元, 30 刀, 加币;
   - per person: 每人 50, 一人三十, 人均 45 (the amount is the whole: per person times how many);
   - everyone: 大家平分, AA, 均摊, 一起分, split evenly;
   - all but someone: 除了 Jason, Jason 不算, 没有 Jason, everyone but Jason;
   - only some: 我和阿美分, 就我俩, 小王小李两个人分, me and Jason;
   - who paid: 小王付的, 小王买单, 小王掏的钱, 小王刷的卡, 我请客 (I paid, only I had a part),
     Jason's treat, paid by 阿美;
   - when: 昨天, 前天, 大前天, 上周五, 周六晚上, last night, yesterday, on Friday;
   - currencies: 日元3000, 300 人民币, US$20, €15, 港币 88;
   - voice typing: no punctuation, 逗号 written out, a word said twice, 嗯 and 那个 in it;
   - and sentences that say nothing useful (the result is empty, not a guess).
2. **Then make `readSentence` read them.** At least 95% of the corpus, all of the existing tests, and
   still quick enough for every key (under 2ms for a typical sentence; the test times 1,000 of them).
3. **When in doubt, a part stays out.** The test counts a wrong part as a failure and a missing part as
   half one: a wrong amount or payer is worse than none.

## Rules

- `sentence.ts` stays plain code on the phone: no AI, no network, no new dependency.
- Every Chinese character a person might see stays in `words.ts` (`SENTENCE_SAYS`), as today.
- Don't change `Said`'s shape or what 记一笔 does with it.

## When it's done

The command passes and CI is green. The PR says how many of the corpus pass, lists the ones that
don't and why, and keeps the corpus commit apart from the parser commits.
