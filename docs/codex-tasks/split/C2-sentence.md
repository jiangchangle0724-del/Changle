# C2: 一句话记账, reading an expense out of one sentence

**Files:** `site/src/split/sentence.ts` (new), `site/tests/split-sentence.test.ts` (new), one new
export at the end of `site/src/split/words.ts` (after `KIND_SAYS`, nothing else in that file), and
one line in `.github/workflows/site.yml` to run the new test (after `tests/split-phone.test.ts`).
**Command:** `npx tsx tests/split-sentence.test.ts` (plain tsx, like `tests/split.test.ts`: print
`ok` lines, exit 1 on a failure).

People type (or say, with the phone keyboard's microphone) one sentence, "晚饭 186 小王付的 大家平分"
or "Uber $23.50, Steve paid, split with 小王", and 记一笔 fills in the amount, who paid, who it is
for, the day and the note. This card is only the reading: a pure function, no screens, no network,
no AI. Claude Code puts it on the screen afterwards; the person always sees what was read and can
change it before saving, so when in doubt, leave a part out rather than guess.

## The function

```ts
/** What one sentence says about an expense: each part only when the sentence says it. */
export type Said = {
  /** The amount as the keypad holds it: digits, at most one point and two decimals, no thousands
   *  commas, no zeros in front ("186", "23.5", "0.99", "1200"), or several joined by "+" ("45+23.5"). */
  amount?: string;
  /** A currency the sentence names: a code from CURRENCIES in site/src/tools/money.ts ("USD"). */
  currency?: string;
  /** Who paid: one of `people`'s ids. */
  payer?: string;
  /** Who it is for, shared evenly: ids from `people`, in `people`'s order, at least one. */
  among?: string[];
  /** Which day: 0 today, 1 yesterday, 2 the day before, and so on back. */
  daysAgo?: number;
  /** What is left of the sentence once the parts above are taken out: what it was ("晚饭",
   *  "Dinner at Miku"). Never empty when present. */
  note?: string;
};

/**
 * `people` is the ledger's roster, in its order. `me` is the id of the person typing (undefined
 * when this phone doesn't know which of them it is). `weekday` is today's day of the week, 0 for
 * Sunday to 6 for Saturday (as Date.getDay()).
 */
export function readSentence(text: string, people: { id: string; name: string }[], me: string | undefined, weekday: number): Said;
```

It runs on every key the person presses, so it is plain code (regular expressions and loops), quick
on a sentence of a few hundred characters, and it never throws, whatever it is given.

## Where the words go

The site keeps every Chinese character a person might see in `site/src/split/words.ts`, and a test
fails on Chinese anywhere else in `site/src/split` (comments are fine). So the vocabulary (both
languages) is data in a new export at the end of `words.ts`, the way `KIND_SAYS` is just above it:

```ts
/** Not lines to show: the words 一句话记账 (sentence.ts) reads an expense by, in both languages. */
export const SENTENCE_SAYS = { ... };
```

Shape it as you like (lists of words, or regular expressions). `sentence.ts` imports it and has no
Chinese outside its comments. Don't add anything to `W` (the table of lines) and don't change
anything else in `words.ts`.

## The rules

The sentence may be Chinese, English or both, with spaces or without, in any order: "小王付的 晚饭
186" says the same as "186 晚饭 小王付的". Commas, full stops and the Chinese ones (，。、；！) only
separate.

**People.** A name in `people` (trimmed; Latin letters in any case) is that person. A name in Latin
letters, and an English word, counts only as a whole word: "Al" is not in "Alice" or "all". A
Chinese name counts wherever it is, and where two names overlap the longer one wins ("小王" over
"王"). 我, and I, me, my, myself as whole words, are `me` (nothing when `me` is undefined), but the 我
in 我们 (we) and 自我 is not anyone. If someone in `people` is actually named 我 or I, it is them.

**The amount.**
- Digits: `186`, `23.50`, `23.5`, `.99` (0.99), `1,234.56` (a comma between groups of three is a
  thousands separator; any other comma separates).
- Chinese numerals: 零 〇 一 二 两 三 四 五 六 七 八 九 with 十 百 千 万: 十二 is 12, 二十 is 20,
  一百八十六 is 186, 一百零五 is 105, 两百五 is 250 (a digit right after 百 is tens, after 千 is
  hundreds, after 万 is thousands: 一千二 is 1200, 三万五 is 35000). Digits with 千 and 万 too: 3千 is
  3000, 2万 is 20000.
- Money units after a number: 块, 元, 圆 (whole), 毛, 角 (tenths), 分 (hundredths, only after 毛 or
  角). A digit right after 块 or 元 is tenths: 23块5 is 23.5, 3块2毛5 is 3.25, 5毛 is 0.5. 块钱 is 块.
  English: dollars, dollar, bucks.
- A sign or code before it: `$`, `US$`, `C$`, `CA$`, `HK$`, `NT$`, `S$`, `A$`, `JP¥`, `¥`, `€`, `£`,
  `₩`, or `USD 20`.
- Not money: a number with a count after it: 个, 个人, 人, 位, 份, 次, 天, 晚, 夜, 点, 号, 月, 年, 岁,
  %, people, persons, guys, ways, nights, days, times, pm, am; a time (7:30); a date (12/25, 12月25号).
- Which: the first number with a sign, a unit, a currency or a code next to it; failing that, the
  first number that is not a count. A sum is numbers joined by + or 加 ("45+23.5", "45 加 23"): the
  amount is them joined by "+", each as the keypad holds it.
- As the keypad holds it: at most two decimals (23.456 is "23.45"), no thousands commas, no zeros in
  front, and nothing when it comes to zero.

**The currency.** Named anywhere in the sentence, by a word, a code (any case: usd), or a sign:
USD 美元 美金 美刀 US$ "US dollars"; CAD 加元 加币 加拿大元 C$ CA$ "Canadian dollars"; CNY 人民币 RMB
"yuan"; HKD 港币 港元 港纸 HK$; EUR 欧元 € euro euros; GBP 英镑 £ pound pounds; JPY 日元 日币 円 JP¥ yen;
KRW 韩元 韩币 ₩; TWD 新台币 台币 NT$; SGD 新加坡元 新币 S$; AUD 澳元 澳币 A$. The plain ones say no
currency (the ledger's own): `$`, 块, 元, dollars, bucks, and `¥` alone (yen or yuan). Two different
currencies named: none.

**Who paid.** Someone right before a paying word, with 先 or 已经 allowed between: 付, 付了, 付的,
付款, 买单, 买的单, 结账, 结的账, 请客, 请的, 出, 出的, 垫, 垫了, 垫的, 刷卡, 刷的卡 (小王付的, 我垫了,
阿美买单, 小王先垫的, 小王请客). English: "{name} paid", "{name} paid for it", "{name} got it",
"{name} covered it", "paid by {name}", "on {name}" ("dinner on Steve", "on me"). The first one in the
sentence counts.

**Who it is for, evenly.**
- Everyone: 大家, 所有人, 全部人, 全体, 每个人, 都有份, AA (in any case, as a word), everyone,
  everybody, "all of us", "us all", "the whole group". Also a sharing word on its own with no names
  next to it (平分, 均分, 平摊, AA): everyone.
- Some: two or more people joined by 和, 跟, 与, 同, 还有, 、, a comma, and, &, next to a sharing word
  (平分, 分, 均分, 平摊, 分摊, AA, 一起, split, share, shared, between): 我和小王平分, 小王跟阿美AA,
  "split between me and 阿美", "Steve, 小王 and Jason split". "split with {names}" and "{names}
  和我一起" is `me` with them. "for {names}" is them.
- All but some: 除了, 不算, 不含, 不包括, 没有 before names, or 没吃, 没去, 不算, 不参加 after them;
  "except {names}", "everyone but {names}", "not {names}", "without {names}", "{name} didn't eat",
  "{name} wasn't there": everyone else.
- Whoever paid is not added unless named. Anything else (names on their own, "4个人", "split 3
  ways"): nothing, since it doesn't say who.

**The day.** 今天 今晚 今早 today tonight "this morning": 0. 昨天 昨晚 昨日 yesterday "last night": 1.
前天 "the day before yesterday": 2. A weekday (周一 to 周日, 星期一 to 星期日 and 星期天, 礼拜一 to 礼拜天,
Monday to Sunday and Mon to Sun as whole words): days back to the latest one, 0 when it is today;
with 上 before it (上周五) or "last" (last Friday): the latest one before today, 1 to 7 days back.

**The note.** Take out every part used above, with the words that only joined them (的, 了, 是, 一共,
总共, 花了, 共, total, for, on, by, with, and, of, paid, split between leftovers), and tidy what is
left: separators and spaces inside become one space, none at either end. Words nobody used stay
(names that weren't part of anything, "4个人"). Nothing left: no note.

## The test

`site/tests/split-sentence.test.ts`. People `[{ id: "s", name: "Steve" }, { id: "w", name: "小王" },
{ id: "m", name: "阿美" }, { id: "j", name: "Jason" }]`, `me` "s", weekday 3 (Wednesday), unless a
case says otherwise. Every case below, exactly (`eq` on the whole result, parts in this order
don't matter), and at least 40 more of your own covering every rule above in both languages:

| Sentence | Said |
| --- | --- |
| 晚饭 186 小王付的 大家平分 | amount "186", payer "w", among s w m j, note "晚饭" |
| 昨天打车 23.5 我付的 我和阿美平分 | amount "23.5", payer "s", among s m, daysAgo 1, note "打车" |
| Uber $23.50 Steve paid, split with 小王 | amount "23.50", payer "s", among s w, note "Uber" |
| 酒店 420 美元 小王垫的 除了Jason | amount "420", currency "USD", payer "w", among s w m, note "酒店" |
| 火锅一百八十六块 阿美请客 | amount "186", payer "m", note "火锅" |
| 咖啡 5块5 | amount "5.5", note "咖啡" |
| 超市 45+23.5 我付 | amount "45+23.5", payer "s", note "超市" |
| 4个人吃饭 两百五 小王付了 | amount "250", payer "w", note "4个人吃饭" |
| Dinner at Miku 186 yesterday, Jason paid, split between Steve, 小王 and Jason | amount "186", payer "j", among s w j, daysAgo 1, note "Dinner at Miku" |
| 门票 ¥300 上周五 | amount "300", daysAgo 5, note "门票" |
| lunch 12.99 USD on me | amount "12.99", currency "USD", payer "s", note "lunch" |
| 我们吃饭 300 | amount "300", note "我们吃饭" |
| Alice 20 | amount "20", note "Alice" |
| 3晚 酒店 1,200 | amount "1200", note "3晚 酒店" |
| 停车 8块 小王和阿美AA | amount "8", among w m, note "停车" |
| 早饭 30 Jason没吃 | amount "30", among s w m, note "早饭" |
| 两千日元 拉面 我付的 | amount "2000", currency "JPY", payer "s", note "拉面" |
| (empty) | nothing |
| Thanks | note "Thanks" |

The amount keeps its decimals as typed, up to two ("$23.50" is "23.50", not "23.5"). With people `[{ id: "a", name: "Al" }, { id: "b",
name: "Bo" }]` and `me` "b": "all of us 50 Al paid" is amount "50", payer "a", among a b; "Alice
paid 20" is amount "20", note "Alice paid"; "I paid 9" is amount "9", payer "b". With `me`
undefined, "我付的 30" is amount "30" and nothing else.

And 2,000 random strings (letters, Chinese characters, digits, signs, the people's names, the
vocabulary, all mixed): it never throws; an amount always matches
`/^(0|[1-9]\d*)(\.\d{1,2})?(\+(0|[1-9]\d*)(\.\d{1,2})?)*$/` and isn't zero; a payer is an id; among
is ids, in `people`'s order, none twice, at least one; a currency is a code from CURRENCIES;
daysAgo is a whole number 0 to 7; a note is trimmed and not empty. And each of the 2,000 is read
in under 1 ms on average (print the average).

## Done when

The command passes, and so do the steps CI runs (`.github/workflows/site.yml`: `npx tsc
--noEmit`, each `tests/*.test.ts` it lists, in particular `tests/split-screens.test.ts`, which
checks that no Chinese sits outside `words.ts`, `npm run build`, `npx tsx scripts/budget.ts`).
Paste the outputs into the PR. Where a rule above seemed unclear or wrong, say what you did in the
PR rather than asking.
