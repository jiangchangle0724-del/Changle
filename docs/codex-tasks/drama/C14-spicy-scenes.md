# drama-C14: 演戏猜坏人 · 辣 — 16 soap-opera scenes, 8 duel styles and 14 forfeits

On Dec 2 Steve said the old 微辣 had no bite at all ("一点感觉都没有"). The choice is now 全年龄 / 辣, and a
辣 table plays every spicy scene before an all-ages one, deals two spicy styles in a duel and only the
spicy forfeits. The 47 spicy scenes there are cheat and scandal stories, but tame ones. This card adds
16 that live up to the name, and more spicy styles and forfeits, since a 辣 table now uses only those.

## What 辣 is (the same on C12, C13 and C14)

Steve wants "辣一点、成人一点、狗血的剧情，让演出更刺激更好玩". The table chose 辣 on purpose: grown-ups,
a few drinks in.

- Yes: affairs and cheating, exes, love triangles, flirting, situationships, hookups and the morning
  after (implied: what happened that night is never described), drunk texts and confessions, dating
  apps, jealousy, 小三 / 绿茶 / 渣男 / 海王 / 凤凰男 / 妈宝男, rich families and wills, secret children and
  paternity tests, twins, amnesia, fake identities, contract marriages, revenge, gold-diggers,
  divorce settlements, palace schemes. Double meanings that make a table laugh and blush.
- 狗血: every scene has a twist a soap opera would be proud of (the baby's eyes are the best man's
  colour, the bride is the groom's ex-wife, the will leaves everything to the 保姆).
- Never: sex or bodies described, anyone under 18 in anything romantic (every character is an
  adult; no school settings for this), sexual violence or coercion played for laughs, slurs or a
  group of people as the joke, real people, and nothing that makes a player reveal or send
  something real (no texting a real ex, no real photos, no touching anyone who hasn't said yes).
- Funny first: spicy is the flavour, the laugh is the point. It has to be fun to act out.

## First: look at what's hot (Steve asked for this)

Search the web before writing: Google, and the Chinese sites (知乎, 微博, 小红书, 豆瓣, B站) for 2025 and
2026 短剧 tropes (闪婚、替嫁、真假千金、带球跑、追妻火葬场、离婚冷静期、重生复仇、豪门认亲), the 狗血 stories
people retell (婚礼抢婚, 亲子鉴定, 前任的请柬, 闺蜜和男友, 婆媳, 分家产), and for the English soap-opera
and telenovela tropes (the evil twin, back from the dead, the paternity reveal at the wedding, the
affair with the contractor) and reality dating shows (the villa, the final rose, the reunion). Use
them as ideas. Never copy anyone's words. List the ten ideas you used most in the PR.

## Files

- `site/src/data/drama.ts`:
  - 16 new scenes in `SCENES`, `level: "spicy"`, after the existing spicy ones, under a comment
    `// ---- 辣 (Dec 2): soap-opera scandal`.
  - 8 new `style("spicy", ...)` entries in `PK_STYLES`, after the spicy ones there.
  - `PENALTIES.prank.spicy`: 14 forfeits in place of the 7 there (keep 对右边的人深情告白一句 and 用最
    妖娆的姿势走一圈 if you like them; the wallet, the will and the expense claim aren't spicy).
- `site/src/data/dramaGuide.ts`: a guide in `GUIDES` for each new scene (a test checks every scene
  has one, with a guide for each role).
- Nothing else.

## The scenes

Read the top note of `drama.ts` (how a scene works: anyone can turn out to be the culprit, every
innocent's `alibi` is a little secret of its own, the twist lands halfway), the spicy scenes there
and their guides first. Then:

1. 12 scenes for a cast and 4 monologues (one role with three `secrets`, the real one first). The
   12: three for 2 actors, three for 3, three for 4, three for 5 or 6 (with `min` 4: the roles after
   the fourth join when there are more actors, and nothing in the set-up, the culprit's card, the
   twist or the guide depends on them). Half `easy`, half `hard`. Kinds: love 3, family 3 (豪门, 婆媳,
   遗产, 认亲), show 2 (恋综, 直播), office 2, palace 1, crime 1; the monologues any kind.
2. Ideas to start from (take, change or replace): 婚礼上亲子鉴定的信封送错了桌; 前任来参加婚礼还当了伴
   娘; 恋综最后一晚有人和两个人都牵了手; 豪门认亲来了两个「亲生女儿」; 离婚冷静期的最后一天两个人在同一家
   酒店退房; the bachelorette weekend where the stripper turns out to be the groom's brother (clothes
   stay on: he's the DJ now); the will reading where the late husband's "business partner" sits in
   the front row; the office party where the boss's wife finds two names on one hotel receipt.
3. The `culprit` is who did the spicy thing (the 小三, the one who slept with the best man, the one
   who switched the paternity results); `culpritCard` says what they did and how to hide it, written
   to fit whichever role gets it; `ask` is the audience's question; the `twist` turns it up for
   everyone.
4. Each guide: three to five `beats` (the scene step by step) and for each role `play` (voice, face,
   hands) and `first` (an opening line).
5. Written for two audiences, not translated: the Chinese is what a Chinese speaker would say, the
   English what an English speaker in Vancouver would (dollars, Canadian spelling, local places).
   English: no dashes (— or –).
6. `id`: kebab-case, `<kind>-…`, new.

## The duel styles

A style is how to say one everyday sentence (外面下雨了 / It's raining) and two actors get one each.
Eight new spicy ones in the same shape as the ones there (`s` the name, `how` what to do, `demo` the
sentence said that way, `see` a video search): 霸总壁咚式表白, 捉奸在床式震惊 (the line, not the bed),
婚礼上说「我反对」, 酒后给前任打电话, 恋综里的心动独白, 绿茶式示弱… Your own, or better ones.

## The forfeits

14 a 辣 table plays for: flirty, embarrassing, done in the room and over in 30 seconds. E.g. 用撩人的
语气念一遍外卖菜单, 给左边的人写一句土味情话并当众念出来, 演 15 秒「被前任撞见和新欢约会」. Nothing that
makes anyone show their phone, message anyone or touch anyone.

## Check

In `site`: `npm ci`, then `npx tsc --noEmit`, `npx tsx tests/engine.test.ts` (it checks every scene
and its guide: both languages, the roles, `min`, a monologue's secrets; a scene for every number of
actors at every table; the duel styles; and that a 辣 table gets spicy ones first) and
`npm run build`. Paste the output into the PR. Don't open a browser.

## Done when

16 scenes with their guides, 8 styles and 14 forfeits, the checks pass, and the PR lists them and
the ten ideas from the search.

## Send

```
先把本机的 Changle 仓库更新到最新的 main，再从 main 开分支 codex/drama-c14-spicy-scenes。按 docs/codex-tasks/drama/C14-spicy-scenes.md 做：先上网搜一搜卡上说的那些狗血剧情（中文网站和英文网站都要），再读 drama.ts 里已经写好的辣剧本和 dramaGuide.ts 里它们的演法，照同样的写法加 16 个辣剧本和它们的演法、8 个辣的演技 PK 演法、14 个辣的整蛊。只改卡上写的两个文件，跑卡上的检查，通过后推分支、开 PR，PR 里用文字写加了什么、用了哪些搜到的点子、检查结果。不用开浏览器看网站效果。不要合并，不要推 main，不要部署；代码和提交里都不能出现任何密钥。
```
