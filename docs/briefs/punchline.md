# 游戏 · 神回复（punchline）

对话名「游戏 · 神回复」。网址 changle.ca/g/punchline。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

每个题目两个人各写一个答案，其他人投票。票少的喝，全票通过就是「神回复」，有加分。最后一轮大家写同一题，每人投三票。

3 到 15 人，最多 8 人写，其他人当观众投票，再来一局时先写。单机：手机传一圈，拉上幕布偷偷写，写完手机放中间开演，举手投票，点答案或者拖中间的线来数。联机：每人用自己的手机。有大屏时大屏演整场，手机当遥控器。

2.0（2026-12-22）的样子：两个答案各占半个屏幕，一粉一蓝，字有多大写多大；中间那条线就是票数，投一票推一下，全票就占满。台上是两个对话气泡喜剧演员，输的被拐杖钩下台。写答案像聊天，想不出来掷骰子拿三句现成的。结尾颁金话筒、放今晚最佳神回复、每人一个称号，能存成海报。

单机还能选「开口说」：不打字，手机放中间，轮到谁，谁的名字占满屏幕，十五秒里当场说一句，说完点一下换下一个，两个人都说完大家举手。想不出来点骰子，念它给的那句（分数减半）。结尾的海报会先问「某某那句是怎么说的」。

联机开局时，主人的手机上有一行「偷偷写 · 三轮 · 什么题都有」，点开能换：偷偷写还是开口说、题目、几轮、要不要点名题。换了全桌从头来；第一题演完就定了，再来一局照旧。联机的开口说：大屏出题，轮到谁，谁的手机亮起来，说完自己点一下；其他人在手机上投票。没有大屏就每人手机上同步演。

## 文件

- 规则（联机和大屏时在房间服务器上跑）：`site/src/shared/engine/games/punchline.ts`
- 计分、每一步的时长、今晚最佳和称号怎么算（规则和画面共用）：`site/src/shared/punchline.ts`
- 画面：`site/src/party/punchline/`
  - 单机 `Punchline.tsx`，联机的手机 `NetPunch.tsx`，大屏 `TvPunch.tsx`
  - 写答案的聊天、骰子、幕布 `parts.tsx`；这局怎么玩的那几个选项 `HowForm.tsx`（单机和联机共用）；这台手机记住的选择和出过的题 `piles.ts`；主按钮 `ShellActions.tsx`
  - 海报 `Keepsake.tsx`（弹出来的那页）、`poster.ts`（画图，用到才下载）
  - 舞台 `show/`（单机、联机、大屏共用）：入口 `Stage.tsx`；两个答案对决 `Duel.tsx`；最后一轮 `Final.tsx`；等大家写 `Backstage.tsx`；比分 `Race.tsx`；颁奖 `Ending.tsx`；小零件 `pieces.tsx`；字号和舞台大小 `fit.ts`；中文在哪里能换行 `words.ts`；跟着房间的钟走的动画 `clock.ts`；举手数票 `hands.ts`；念题 `voice.ts`；开口说的倒计时和提示 `Turn.tsx`；桌上有人点「哈哈」`laughs.ts`；名字和头像 `who.tsx`
  - 开发时的预览页 `show/Preview.tsx`：`/dev/show?scene=result&mode=tv&t=5&hold=1`，`scene` 有 write、write2、present、vote、result、sweep、fpresent、fvote、fresult、scores、end，加 `&worst=1` 是最长的字、最长的名字、写满八个人，`&votes=2,2` 是平局
- 样式：`site/src/styles/show.css`（`.pn-` 开头，整套）；手机横拿时的几条在 `landscape.css`（共用文件，只改 `.pn` 那几段）。`party.css` 里 `.pl-` 开头的几段现在是别的游戏在用
- 内容：`site/src/data/punchline.ts`：对决题 224 道（每道属于一个题包：脑洞、网上冲浪、打工人、谈恋爱、家里人、温哥华、过年、圣诞跨年），点名题 38 道（`{A}` 换成在座的人），决赛题 18 道，骰子的现成答案 90 句，主持人的写作提示，称号。加题只往每组最后加，不改原来的顺序，开着的桌发到一半的牌才不会乱
- 图：`site/public/art/v1/show/`（两个演员各 5 个表情、金话筒、王冠、拐杖、幕布、VS、「神回复」和三轮的立体字），用 `site/scripts/art/show.py` 画（docs/ART.md）
- 首页卡片：`site/src/games/registry.ts` 里 id 是 `punchline` 的那一项（共用文件，只改这一项）

## 测试

- `site/tests/engine.test.ts` 里名字以 `punchline` 开头的测试
- `site/tests/punchline.test.ts`：大字只在词和词之间换行（全部题目和现成答案都过一遍）
- `site/scripts/party_test.py punchline`（单机和联机）
- `site/scripts/tv_test.py`（大屏上的整局神回复）
- `site/scripts/watch_test.py zh punchline`（两台大屏和一部只看的手机，再来一局）
- CI 的截图对比里有单机首屏一张：`site/tests/visual/__screenshots__/game-punchline.png`
- Safari 的内核云端就能装：`python3 -m playwright install webkit`，把检查脚本里的 `p.chromium.launch` 换成 `p.webkit.launch`。iPhone 的 Safari 顶上底下两条栏都在时，390×844 的手机只剩 390×664，SE 只剩 375×553，要按这两个尺寸看

## 定过的事

- 很长的答案不收起来（Steve 11-02 定的）：2.0 里字会自己缩到放得下，最后一轮排名靠后的只留一行。
- 有大屏时，大屏整场演出（开场、对决、投票揭晓、比分、颁奖），手机变成遥控器，而且从不比大屏先说出结果。
- 超过 8 人的当观众。再来一局时，上一局当观众的人先写，剩下的位子给写得最少的人，再按座位（Steve 11-05 定的）。单机和联机一样。
- 联机写答案一次只出一题，交过的能改（Steve 11-05 看图说行）。
- 联机和大屏的「再来一局」接着从同一副题里发，最近两局的题压在最底下（Steve 11-05 同意修）。单机的手机自己记住出过的题，隔天再玩也不重复。
- 加中文网上比较火、大家都能 relate 的题（Steve 11-11）。写题的规矩：不点真人的名字，不碰政治，英文要让不懂这个梗的人也能玩。
- 2.0（Steve 12-22 说「迭代大升级」，做法这个对话定）：
  - 点名题：三道里大概一道写到在座的人，不会让本人写，轮着来。单机可以关。
  - 单机五个人以上默认玩两轮（一轮对决加决赛），三轮要传太久。
  - 主持人念题：用浏览器自己的声音，只有一台设备出声（大屏；没有大屏就是主人的手机；单机就是那台手机）。
  - 罚酒章等演完再盖；主人提前点「下一题」，先把揭晓一次放完、章盖在这一题上，再自己往下走，不会盖到下一题上。
  - 现成答案（骰子）分数减半，不进「今晚最佳」。
  - 开口说：十五秒到了只响一声，不会自动换人，桌上的人说了算；最多 8 个人上台，和写的一样轮流。联机时台上的人自己点「说完了」，主人也能点下一个；四十秒没人点（手机放下了、掉线了）才自己往下走。
  - 大字只在词和词之间换行（「购物车」「拍照」不会断开），行尾是逗号时那一行往右挪半个字，看着才居中。浏览器不认识的词在 `show/words.ts` 的 `WHOLE` 里加。题目还是一整段文字，后台「改字」照样能改。题目里有引号时，连不能换行的地方也标上（看不见的 `U+2060`，`soft`）：iPhone 的 Safari 用 `word-break: keep-all` 会把「 单独留在行尾，逗号跑到下一行开头。长引号前面可以换行（老板说｜「我们是一家人」）。
  - 过节：12 月 12 日到 1 月 2 日是「圣诞跨年」，1 月 18 日到 2 月 28 日是「过年」（`seasonPack`，按温哥华的日子）。没挑题包的桌，每一轮有一道是应景的，发完为止；选题包时应景的那个排第一。
  - 大字的粗细：安卓的字体本来就有最粗的一档，不描边；苹果的只到半粗，描 0.014em（`show.css` 的 `--pn-heft`，海报也一样）。
  - 联机的玩法不另开一页让主人先设置：开局马上能写，想换的主人点那一行（多一步，全桌都要等）。

## 现在

- 2026-12-22 上线 2.0：单机、联机、大屏都换成新舞台。规则测试、`party_test.py punchline`、`tv_test.py`、`watch_test.py zh punchline` 都过；单机在 390×664、375×547、320×568、390×844、横屏 844×350、电脑 1280×720 上从头玩到海报，中英文、减少动态、自定义惩罚、写满 80 个字都走过，开口说也在这几种屏幕上走过（3 到 9 人）；联机走过 3、4、10 人，有大屏和没大屏，有人交白卷。
- 2026-12-22 又用 Safari 的内核从头玩了一遍（单机、五人和七人联机、大屏，中英文，390×664、375×553、320×568），横着拿的 844×340、667×331 和 iPad 也走了，修了只有在 iPhone 那么矮的画面上才看得出的几处：中间那块「数完了」压住字、等大家写的人挤到幕布底下、输的那句太小、名字压住贴纸、横过来时贴纸和「平局」压住答案。
- 2026-12-22 全部题目（对决、点名、决赛）在写答案的那页、对决、决赛、大屏一共 22 种画面上，用 Safari 和 Chrome 的内核各排了一遍：没有一行以「 结尾、以逗号开头，或者从词中间断开。
- 要在真手机上看的（云端试不了）：iPhone 上幕布拉开时键盘跟不跟着出来、念题的声音好不好听、拖那条线的手感。

## 还剩什么

- 网上的梗过一阵就旧了，隔几个月换一批。

## 交给别的对话

- 一本正经、真心话大冒险、我从来没有、国王游戏、心愿单、跨年夜和年夜饭的页面：iPhone 的 Safari（26.6 的内核量的）对 `word-break: keep-all` 有毛病，句子里有引号或括号时，会在「 后面换行，也会让 」、逗号、句号跑到下一行开头。拿一本正经的 200 句带引号的词义试，14 个字宽的一栏里有 86 句这样断。不写 `keep-all` 就没事；想让词不断开，照神回复的 `show/words.ts` 的 `soft` 做：词里面每两个字之间放 `U+2060`，词和词之间放 `U+200B`，样式里不写 `keep-all`。`copyPatch.ts` 比较文字时两种记号都不看了，「改字」照样对得上。
- 平台 · 全站设计：「把手机交给」卡片（`party/common.tsx` 的 `PassCurtain`，`party.css` 的 `.pass-name`，字号写死 34px）。320 宽的手机竖着拿，Christopher、Maximiliano 这种长英文名会从词中间断成两行，四个传手机的游戏都这样。建议名字长时字号跟着缩小（用 token）。神回复横屏那一列已经在 `landscape.css` 自己那段改了。
- 平台 · 房间与联机：联机反应栏的按钮（干杯、好、哈哈、喝，`online.css` 的 `.react-btn`）只有 42px 高，规矩是至少 44、挨在一起的 48；顶上的桌号按钮（`NetFrame.tsx` 的 `.table-btn`）axe 报 label-content-name-mismatch：看得到的字不在它的 aria-label 里。11-20 神回复全面检查时量到的，每个联机游戏都一样。

## 最近的改动

最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-12-22 带引号的题目在 iPhone 上换行换错了（12-22 白天那一版带进来的），改好；「平局」「有人交了白卷」站到中间那条线上，小手机上不再压住答案；横着拿写答案时题目的字小一号；英文的那一行选项在小手机上放得下
- 2026-12-22 看了 iPhone 模拟器里的真样子（`ios-look`），改了两处：大字的描边减半，只在苹果的字体上描（以前「想」「赢」糊成一团）；这个游戏竖着玩，不再弹「横过来玩，画面更大」（`games/registry.ts` 里的 `upright`），那张卡会盖住「开始」
- 2026-12-22 题包「圣诞跨年」24 道，点名题和决赛题各加 2 道；过节那几天每一轮自动有一道应景的，单机联机一样
- 2026-12-22 Safari 的内核里整场看过一遍：大字按词换行；数票的手柄不压字；等大家写时人排得整齐；小屏上输的那句看得清；大屏的「点一下进入全屏」在神回复里挪到角上，不挡题目（`show.css`，只管 `.pn-stage` 在的时候）
- 2026-12-22 联机：主人能换玩法（题包、两轮三轮、点名题），联机也能「开口说」，有没有大屏都行；手机横过来写答案时题目不再被顶上的栏挡住
- 2026-12-22 神回复 2.0：新舞台、聊天一样写答案、幕布、开口说、点名题和题包、念题、颁奖和海报；最后一轮并列第一的都戴王冠；iPhone 上数一只手震一下（`lib/tick.tsx`）
- 2026-11-20 Punchline: the write button says how many are left and takes you to the empty box; names fit beside the club on a phone on its side
- 2026-11-11 Punchline: 50 more prompts from life and memes on the Chinese internet, 6 finals, 6 stock answers
- 2026-11-05 Punchline online: your prompts one at a time, so a small phone shows the box, its buttons and the host's button (#280)
- 2026-11-05 Punchline: past eight at the table, whoever watched a game writes the next one (#270)
- 2026-11-05 Punchline online: 再来一局 deals on from the same piles, so a table doesn't get its prompts again (#262)
- 2026-11-05 ui(C10): keep Punchline answers drafts and votes (#207)
- 2026-11-04 ui-C2：神回复迁移游戏壳，横屏舞台待壳支持 (#170)
- 2026-11-02 Watching: every game's own big-screen view, starting with four games（#149，11-04 合并）
- 2026-11-02 Punchline on one phone: a loser's stamp no longer lands on the next prompt
- 2026-11-02 perf(site): the home page's first download 166 → 145 KB gzip, with a budget in CI (UI plan A6, step 1) (#117)
- 2026-11-01 Every page has its own address; the back button closes sheets (UI plan A3) (#87)
- 2026-11-01 Online: keep the move you have to make clear of the reactions bar
- 2026-11-01 Custom penalty: no game line or button tells anyone to drink
- 2026-10-31 Players' figures in the last games: whose turn it is, toasts, champions

## 记录

- 2026-11-02 建档案。
- 2026-11-02 从总对话的聊天记录查出漏掉的事，补进「还剩什么」。
- 2026-11-02 记下 Steve 11-02 的回答。
- 2026-11-04 这个对话第一次开工：读档案和文件，在当时的 main 上跑了全部测试（都过），查出联机「再来一局」撞题、超过 8 人总是同样 8 个人写、小屏写答案要往下划，告诉 Steve。
- 2026-11-05 Steve 说继续：修联机「再来一局」撞题，加了规则测试（8 人连玩 6 局、5 人连玩 9 局，不和上一局撞题，一副题里不重复）；补齐档案的文件、测试、现在和最近的改动。
- 2026-11-05 Steve 同意合并：#262 合并上线，房间服务器和网站的部署检查都过了。在 changle.ca 上开一桌三个人连玩 5 局，30 道对决题、5 道决赛题没有重复。
- 2026-11-05 Steve 同意超过 8 人轮流写：规则（联机和大屏）和单机都改了，加了规则测试（11 人连玩 5 局，看过的下一局都写，4 局里每人当观众的局数最多差一局；改之前开着的桌也能接着轮）。本地 9 部手机联机、10 人单机（中途刷新）都试过。
- 2026-11-05 Steve 同意合并：#270 合并上线（合并前在最新的 main 上又跑了一遍规则测试），部署检查都过了。在 changle.ca 上 9 部手机试过轮流写。
- 2026-11-05 Steve 看了写答案的对比图说行：开 PR，接在最新的 main 后面；`party_test.py punchline` 改成一题一题地答。
- 2026-11-11 Steve 同意合并：#280 合并上线（合并前在最新的 main 上又跑了规则测试、打包、`party_test.py punchline` 和小屏测量），部署检查都过了；在 changle.ca 上用 iPhone SE 大小的手机试过。
- 2026-11-11 Steve 要加中文网上比较火、大家能 relate 的题：查了 2025 年度十大网络流行语和 2026 年的热梗盘点，写了 50 道对决题、6 道决赛题、6 个「给我一个」，都只往后加。规则测试改成按题库大小算要连玩几局；`party_test.py punchline`、`tv_test.py` 和打包都过了，最长的新题在大屏和小屏手机上看过。
- 2026-11-20 Steve 说检查还有什么没做的、有没有 bug、好不好用（他不在家，可以用他的电脑）。在云端开了本地房间服务器和网站，写了走完整局的检查脚本（单机三种屏幕中英文、联机中英文，每个画面截图、axe、量点按和溢出），加上刷新续玩；`party_test.py punchline`、`tv_test.py`、`watch_test.py zh punchline`、规则测试、打包都过了。修了神回复自己的三处，共用部分的两处写进「交给别的对话」，升级想法写进「还剩什么」等 Steve 定。没用到他的电脑。
- 2026-12-22 Steve 要对神回复「完整的扫描…迭代大升级」。扫描查出的主要问题：单机的演出缩在一个小框里，答案隔着桌子看不清，也没人念；数票要点很多次加减号，还挡住第二个答案；写答案像填表，别人干等；结尾没有今晚最好笑的一句，分享藏得深；大屏上答案只有 38px、写的 90 秒没东西看；联机手机大半是空的；换一晚再玩会撞题。做法见上面的 2.0。
- 2026-12-22 首页对话把卡片上「怎么玩」的三张（以前是线条图标）和分享图（以前是老的平面标志）换成了这个游戏自己的两个演员和舞台：`site/scripts/art/punchline_how.py`、`link_pictures.py`。题目和两个回答写在里面，想换就改那里再跑一遍，正在用的图要换新名字（docs/ART.md）。
