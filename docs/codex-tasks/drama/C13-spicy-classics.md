# drama-C13: 名场面 · 辣 — 20 famous scenes for a spicy table

On Dec 2 Steve said the old 微辣 had no bite at all ("一点感觉都没有"). The choice is now 全年龄 / 辣, and a
辣 table plays the spicy famous scenes first. But all 29 famous scenes are `level: "all"`. This card
adds 10 spicy ones to each set: the 狗血, flirty, jealous, cheated-on moments people quote at parties.

## What 辣 is (the same on C12, C13 and C14)

Steve wants "辣一点、成人一点、狗血的剧情，让演出更刺激更好玩". The table chose 辣 on purpose: grown-ups,
a few drinks in.

- Yes: affairs and cheating, exes, love triangles, flirting, the morning after (implied, never
  described), drunk confessions, jealousy, 小三 / 绿茶 / 渣男, rich families and wills, secret children
  and paternity tests, twins, amnesia, revenge, palace schemes. Double meanings that make a table
  laugh and blush.
- Never: sex or bodies described (a famous scene that is only about sex stays out), anyone under 18
  in anything romantic, sexual violence or coercion, slurs, real people (reality TV is real people:
  leave it out; a film or a show names itself, never gossip about its actors).
- Funny first: the table acts it out and gives stars. It has to be fun to play, not only to watch.

## First: find the moments (Steve asked for this)

Search the web (Google, and for the Chinese set 知乎, 豆瓣, B站, 微博) for the 狗血 and flirty scenes
people still quote and remake: check that the moment is real, the year, the names of the show in
both languages, who is in the scene and the one famous short line, if it has one. Some to start
from, keep the ones that check out and fit, and add your own:

- Chinese film and TV: 《甄嬛传》 滴血验亲; 《还珠格格》 「你无情、你残忍、你无理取闹」; 《回家的诱惑》 品如的衣
  服; 《流星花园》 道明寺; 《蜗居》; 《三十而已》 顾佳和林有有; 《我的前半生》 罗子君和凌玲; 《夏洛特烦恼》 婚礼上
  闹场; 《延禧攻略》; 《金枝欲孽》; 《双面胶》 婆媳; 《中国式离婚》; 《恶作剧之吻》.
- English: The Graduate ("Mrs. Robinson, you're trying to seduce me"); Dirty Dancing (Baby in a
  corner, the lift); Friends (the break, and Phoebe flirting Chandler into confessing); Grey's
  Anatomy ("Pick me, choose me, love me"); Titanic, the drawing (it has one scene already: the bow);
  Fatal Attraction ("I'm not going to be ignored"); Bridget Jones's Diary, the fight; Pretty Woman's
  shop ("Big mistake. Huge."); Mamma Mia! (three possible dads); Crazy, Stupid, Love; Mr. & Mrs. Smith;
  The Notebook; Dynasty's lily pond; Jane the Virgin; Sex and the City, the wedding.

Already in the sets (don't repeat the moment): 大话西游 一万年, 喜剧之王 我养你啊, 无间道, 武林外传 我错
了, 卖拐, 白云黑土, 让子弹飞, 女儿国, 西湖借伞, 亮剑, 唐伯虎点秋香 对对子, 甄嬛传 倚梅园, 情深深雨濛濛 开门
啊, 流浪地球; Titanic's bow, Empire Strikes Back, Friends' "Pivot", A Few Good Men, Jerry Maguire's
"Show me the money", Forrest Gump, Home Alone, The Lion King, Mean Girls, Harry Potter, Love
Actually's cards, Back to the Future, E.T., Schitt's Creek, The Princess Bride.

## Files

- `site/src/data/dramaClassics.ts`: 10 new scenes at the end of each set's part of `CLASSICS`, each
  `level: "spicy"`, under a comment `// ---- 辣 (Dec 2)`.
- `site/src/data/dramaMusic.ts`: each new scene's mood in `CLASSIC_MOOD` (a test checks every famous
  scene has one; pick from the moods there, `heartbreak`, `sneaky`, `palace`, `cinema`...).
- Nothing else.

## Every scene

Read the file's top note and its 29 scenes first, and write the new ones the same way:

1. `show` (both languages, with the other language's title where it helps a search), `year`, the
   moment as `title`, `setup` in our own words, three to five `beats`, one to four `roles` (the parts
   it can't do without first, `min` if more can join), each with `play` (voice, face, hands) and
   `first` (the opening line: the famous one where the part has it; at most 40 Chinese characters,
   90 English).
2. Only the famous short line is quoted; everything else is described in our own words.
3. `see`: what to search for, Bilibili for the Chinese set, YouTube for the English one.
4. `id`: `zh-…` or `en-…`, kebab-case, after the show and the moment.
5. Both languages are first-class: the English reads as a native would say it, Canadian spelling,
   no dashes (— or –).

## Check

In `site`: `npm ci`, then `npx tsc --noEmit`, `npx tsx tests/engine.test.ts` (it checks every famous
scene: both languages, the parts, the steps, the search, the mood; and that a 辣 table plays a
spicy one first) and `npm run build`. Paste the output into the PR. Don't open a browser.

## Done when

10 spicy famous scenes in each set, each one checked against the search (the PR lists them with the
year and the page that confirms it), and the checks pass.

## Send

```
先把本机的 Changle 仓库更新到最新的 main，再从 main 开分支 codex/drama-c13-spicy-classics。按 docs/codex-tasks/drama/C13-spicy-classics.md 做：先上网搜卡上的名场面，确认是真的、年份和台词都对，再读 dramaClassics.ts 里已经写好的 29 个，照同样的写法，中文和英文各加 10 个辣的。只改卡上写的两个文件，跑卡上的检查，通过后推分支、开 PR，PR 里用文字写加了哪些名场面、每个用哪个网页核对的、检查结果。不用开浏览器看网站效果。不要合并，不要推 main，不要部署；代码和提交里都不能出现任何密钥。
```
