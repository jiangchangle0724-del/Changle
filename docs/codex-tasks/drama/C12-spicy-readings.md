# drama-C12: 朗读 · 辣 — 24 spicy pieces to read aloud, for the English and the shared sets

On Dec 2 Steve played 朗读 at a table that picked 微辣 and said "你的这个微辣一点感觉都没有". The choice
is now 全年龄 / 辣, and a 辣 table reads the spicy pieces first. But 朗读 has no spicy piece yet: all 105
were `level: "all"`. The Chinese set's 12 spicy pieces are written (Dec 2, at the end of
`dramaReadingsZh.ts`): read them first, they are the model for tone and length. This card writes 12
for the English set and 12 for the shared one.

## What 辣 is (the same on C12, C13 and C14)

Steve wants "辣一点、成人一点、狗血的剧情，让演出更刺激更好玩". The table chose 辣 on purpose: grown-ups,
a few drinks in.

- Yes: affairs and cheating, exes, love triangles, flirting, situationships, hookups and the morning
  after (implied: what happened that night is never described), drunk texts and confessions, dating
  apps, jealousy, 小三 / 绿茶 / 渣男 / 海王 / 凤凰男 / 妈宝男, rich families and wills, secret children and
  paternity tests, twins, amnesia, fake identities, contract marriages, revenge, gold-diggers,
  divorce settlements, palace schemes. Double meanings that make a table laugh and blush.
- 狗血: every piece has at least one twist a soap opera would be proud of.
- Never: sex or bodies described, anyone under 18 in anything romantic (every character is an
  adult; no school settings for this), sexual violence or coercion played for laughs, slurs or a
  group of people as the joke, real people (no real celebrity or reality-TV scandal), and nothing
  that makes the reader reveal or send something real (no texting a real ex, no real photos).
- Funny first: spicy is the flavour, the laugh is the point. It has to be fun to perform out loud.

## First: look at what's hot (Steve asked for this)

Search the web before writing: Google, and the Chinese sites (知乎, 微博, 小红书, 豆瓣, B站). For the
Chinese: 2025 and 2026 短剧 tropes (闪婚、替嫁、真假千金、带球跑、追妻火葬场、离婚冷静期、重生复仇…), the
狗血 stories people retell (婚礼抢婚, 亲子鉴定, 前任结婚请柬, 闺蜜和男友), the formats of the moment (发疯文
学, 渣男语录, 海王时间管理, 恋综旁白, 直播带货, 情感博主). For the English: soap-opera and telenovela tropes,
reality dating shows (Love Island, The Bachelor, reunion specials), Notes-app apologies, drunk
voicemails, LinkedIn posts about divorce. Use them as ideas. Never copy anyone's words. List the ten
ideas you used most in the PR.

## Files

- `site/src/data/dramaReadingsEn.ts` and `dramaReadingsBoth.ts`: in each, next to the `p` helper, add
  the same `hot` helper as in `dramaReadingsZh.ts`, and 12 `hot(...)` pieces at the end of the list,
  under the same comment.
- Nothing else.

## The pieces

Read the file's own pieces first and the top of `dramaReadings.ts` (the kinds, how each is read).

1. Each set gets one piece of each of the 11 kinds (`cry`, `deadpan`, `breakup`, `court`, `anchor`,
   `rant`, `melodrama`, `sell`, `sorry`, `voice`, `deep`) and a second `melodrama`: 12 a set.
2. The sets keep their own sources (the Chinese set's are done). `en`: the English internet (a LinkedIn post about the divorce as "growth", the Notes-app apology
   after being caught, a Love Island voice-over, a wedding objection, an infomercial for Ex-B-Gone).
   `both`: things everyone knows, written to work in either language (the 2 a.m. "you up?", the read
   receipt, the ex who views every story, the screenshot sent to the wrong group chat, the walk home
   in last night's clothes).
3. Each piece: `id` `<set>-<kind>-<slug>`, a title, `how` (this piece's own direction on top of its
   kind's: where to pause, what to do with the hands, which line to deliver to someone at the
   table), and 9 to 16 `lines`, one breath each, in order.
4. A minute and a half out loud: 180 to 360 Chinese characters, 110 to 210 English words (a test
   checks both). The last line lands the joke or the twist.
5. Written for two audiences, not translated: the Chinese is what a Chinese speaker would say, the
   English what an English speaker in Vancouver would (dollars, Canadian spelling: neighbour,
   colour). English: no dashes (— or –); a full stop, a comma or "..." instead.
6. Your own writing, every word (the files' header says so): nothing copied from posts, videos,
   scripts or shows, not even the famous meme lines.

## Check

In `site`: `npm ci`, then `npx tsc --noEmit`, `npx tsx tests/engine.test.ts` (its read-aloud tests
check every piece: the id, both languages, nine to sixteen lines, the length; and a 辣 table reading
a spicy piece first) and `npm run build`. Paste the output into the PR. Don't open a browser.

## Done when

24 spicy pieces (12 a set, every kind in both sets), the checks pass, and the PR lists the pieces
(id and title) and the ten ideas from the search.

## Send

```
先把本机的 Changle 仓库更新到最新的 main，再从 main 开分支 codex/drama-c12-spicy-readings。按 docs/codex-tasks/drama/C12-spicy-readings.md 做：先上网搜一搜卡上说的那些（中文网站和英文网站都要），再读 dramaReadingsZh.ts 末尾已经写好的 12 篇辣的，和英文、通用两个文件里的作品，照同样的写法，英文和通用各写 12 篇辣的。只改卡上写的两个文件，跑卡上的检查，通过后推分支、开 PR，PR 里用文字写加了哪些作品、用了哪些搜到的点子、检查结果。不用开浏览器看网站效果。不要合并，不要推 main，不要部署；代码和提交里都不能出现任何密钥。
```
