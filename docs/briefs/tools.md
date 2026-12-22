# 工具 · 生活小工具（tools）

对话名「工具 · 生活小工具」。网址 changle.ca/tools。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

工具页签，和里面两个没有自己 Worker 的小工具：

- **世界时间**（/tools/clock）：每个城市一扇窗，画着那边此刻的天：太阳和月亮在真的位置，月相也是真的，天黑了楼里亮灯，人睡了灯灭。左右拖任何一扇，所有城市一起转；松手停在一刻钟上，甩出去会自己滑。「找个都醒着的时间」给出几段大家都醒着的时间，换一个再看下一段。点时间能准确设到几点几分。城市能排序、改名（「中国」改成「爸妈家」）、最多 12 个。
- **汇率**（/tools/currency）：一叠玩具钞票，亮边的那张是正在输入的，点另一张就换它输入。自己的大键盘，能打 12.99 + 3 × 2。税和小费是一张撕边的小票。走势是加拿大央行的一年历史。
- 两个都能分享：一句话加链接，或者一张 1080 × 1440 的图（带二维码）。
- **哪个更划算**（以前叫单价换算）有自己的对话和档案 [price.md](price.md)。

汇率从房间服务器的 `/api/fx` 取（Coinbase，每分钟一次，服务器 60 秒缓存），服务器连不上时浏览器直接问 open.er-api.com（每日汇率）。

## 文件（都在 `site/`）

- 工具页：`src/tools/ToolsTab.tsx`；卡片上的那句话是此刻的（100 加元等于多少、爸妈家现在几点）：`glance.ts`。每个工具的页面框：`ToolPage.tsx`（每个工具一个文件，工具页停稳后先取好）。
- 亮的颜色：`src/styles/day.css`（`<html data-page="day">`，`scripts/postbuild.ts` 写进那两页自己的 HTML，第一眼就是亮的）；两页的样式：`src/styles/tools-day.css`。
- 世界时间：`src/tools/WorldClock.tsx`（画面和手势）；`src/tools/clock/`：`sky.ts`（太阳高度、月相、天色，纯算术）、`scenes.ts`（44 个城市的画）、`paint.ts`（画一扇窗）、`panes.ts`（页面上的画布）、`reel.ts`（拖、甩、停）、`meet.ts`（大家都醒着的时间）、`link.ts`、`list.ts`、`words.ts`、`poster.ts`。
- 时区：`src/tools/tz.ts`（BC、Alberta、Manitoba 永久夏令时的纠正表 `PERMANENT_TIME`）。
- 汇率：`src/tools/Currency.tsx`；`src/tools/notes/`：`note.ts`（画钞票）、`extras.ts`（税和小费）、`Till.tsx`、`trend.ts` 和 `Trend.tsx`（走势）、`words.ts`、`poster.ts`；`Keypad.tsx`、`sum.ts`（键盘的规矩）、`Roll.tsx`（滚动的数字）；`fx.ts`（取汇率、缓存、超时）；`money.ts`（11 种货币和算术，哪个更划算和两清也用）。
- 两个共用的：`Arrange.tsx`（排序、改名、加减的弹层）、`ShareSheet.tsx`、`posterKit.ts`。
- 链接在聊天里的图：`public/og/clock.jpg`、`currency.jpg`，用 `scripts/tools_og.mjs` 重画。
- 服务器端的汇率：`worker/index.ts` 里的 `fx()`（房间服务器对话的地盘，只加自己那一行）。

## 先读

- `HANDOFF.md` 的「A tool」
- `docs/DESIGN.md`（字号、颜色都用 token；工具卡片的灯光是 amber，这两页是亮的例外）

## 测试和看图

- `tests/clock.test.ts`：日出日落和历书差一两分钟以内、44 个城市白天黑夜接得上、月相、字压在天色上的对比度、都醒着的时间、链接、文字、拖和甩。`tests/money.test.ts`：键盘、税和小费、走势、链接。`tests/tools.test.ts`：换算、时区纠正。CI 都跑。
- 截图和 axe：`clock-*` 五张、`currency-*` 三张、`tools-zh`、`tools-en`（`tests/visual/screens.spec.ts`）。
- 真 iPhone：PR 加 `ios-look` 标签，场景在 `scripts/ios_scenes.mjs` 的 `clock*`、`currency*`。
- 改了画或天色：量一遍字和背景的对比度（每个城市、一天 24 个钟头），平均不低于 4，最亮的角落不低于 3；字下面还有一层阴影。

## 定过的事

- 三个工具合在一个对话里，哪个变大了再拆出去。
- 汇率先问房间服务器，7 秒没回就问 open.er-api.com，再 8 秒没回才算失败；失败时缓存的汇率照常能用，上面显示「没连上」和「再试一次」（Codex #223 的提示，这次加的超时）。
- 金额大了旁边写「107.5 万」。大金额不截断：几张钞票用同一个字号，最长的那个超过 9 个字符缩一级、超过 12 个再缩一级（`money.ts` 的 `sizeClass`）；320 到 360 宽的手机整体再小一级。汇率最多输 12 位数，单价最多 9 位。
- 温哥华、卡尔加里和温尼伯从 2026-11-01 起不再调回冬令时（BC 在 tz 数据库 2026b，Alberta 在 2026c，Manitoba 在 2026e）。手机的时区表要是还把冬天的温哥华算成 −8、卡尔加里算成 −7、温尼伯算成 −6，时钟按 −7、−6、−5 纠正；表已经对的手机不动。纠正只到 2030 年初，之后相信浏览器。
- 世界时间：两分钟一个像素，一小时 30 像素；最多前后 7 天；离现在不到 8 分钟就算现在；松手停在一刻钟上。醒着算 6 点到 23 点，找时间先挑大家都舒服的。键盘的左右键一次一刻钟。
- 手机开了「减少动态效果」：窗不自己转，时间直接到位。第一次来会自己转一小下给人看，之后不再转。
- 斤按中国大陆的 500 克算。
- 汇率默认 4 张（加元、人民币、美元、港元），「货币」里自己排序、加减，挑过的存在手机里（`changle.fx.codes`）。货币表和服务器 `/api/fx` 返回的 11 种一致，新货币两边一起加。日元和韩元不带小数。移除正在输入的那张时，金额按汇率换到剩下的第一张，别的不跳。换一张输入也一样，页面上的数都不动。哪个更划算的货币也是这 11 种。
- 单价换算从 2026-11-26 起有自己的对话「工具 · 单位换算」，2026-12-22 改名「哪个更划算 · Better Buy」、整个重做，档案搬到 [price.md](price.md)。

- 税率（2026-12-22 核对 gov.bc.ca 和 canada.ca）：买东西 5% GST 加 7% PST，餐馆的饭菜免 PST 只收 5%，酒另算（PST 10%，没做按钮）。小费按税前算。
- 走势用加拿大央行的 Valet API（免费，要注明来源，允许浏览器直接取），点开才取（电脑上窗口够大时直接摆在键盘下面，打开页面就取），存在手机里当天不再取。它一个工作日一个数，和实时汇率不是一个来源，所以只画历史，最后一点接上现在的汇率。只说过去，不预测。
- 键盘的按键手指一落下就算，长按删除会连着删；iPhone 上每个键盖着一个看不见的开关，按下去手机会轻轻震一下（和两清的键盘一样）。窗、钞票和键盘带 `data-copy-off`：主账号按住不会弹出改字。

## 还剩什么

- 没用上的旧文件没有。想法写在 `docs/status/tools.md`。

## 交给别的对话

- 约时间：主站打开 /when 时的过场板（`src/lib/launch.ts`）换成亮的了，和页面一个颜色。以后「找个都醒着的时间」想直接交给约时间发起投票，要那边给一个带时间的入口。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-11-11 tools: every currency the server quotes, added and removed like the clock's cities
- 2026-11-11 tools: two packs, which is the better buy
- 2026-11-11 tools: Seattle in the world clock
- 2026-11-11 Merge pull request #304: 工具 · 生活小工具, big amounts, BC/Alberta permanent time, rate timeout, the ruler, tests
- 2026-11-05 style(tools): migrate utility styles to design tokens (ui-C8) (#230)
- 2026-11-05 fix(tools): expose rate failures without dropping cached values (#223)
- 2026-11-04 fix(a11y): the accessibility exceptions on the home, game card, tools and roster chips, fixed (#169)
- 2026-11-01 Small fixes from the play-test: unit price, the wheel's editor, sign-in and profile forms
- 2026-10-29 site: 随便 · Whatever's Fine in the Tools tab, at /eat

## 记录

- 2026-11-02 建档案。
- 2026-11-04 盘点线上版（手机尺寸、中英文、320 到 430 宽）：大金额截断、BC/Alberta 时区风险、服务器卡住不换源、时间尺的三个小毛病、没有测试。时区计算另外核对了 50 多万次，没有算错的。
- 2026-11-11 #304 修掉 11-04 列的问题，加 `tests/tools.test.ts` 进 CI，更新 HANDOFF 里工具那一段（汇率其实走房间服务器）；CI 第一轮 tools-zh 截图差 450 像素（汇率小字对齐），改回居中后全绿，合并上线。Steve 用安卓微信看过，温哥华的时间对。
- 2026-11-11 时钟的城市表加了西雅图（和洛杉矶同一时区，冬天比温哥华慢一小时）。
- 2026-11-11 单价卡片加了「两个包装，哪个划算」。
- 2026-11-11 汇率加到 11 种货币，默认还是 4 行，加减像时钟（Steve 说按我的想法来）。
- 2026-11-26 单价换算每一格都能输入、各单位联动（重量和容量），小单价多显示几位；以后单价换算记在 `docs/status/price.md`。
- 2026-11-26 「几个包装，哪个划算」：最多 6 个、多件装、每个包装的单价、打勾和省多少、清空可撤销（借鉴开源单价工具）。
- 2026-12-22 单价换算改名「哪个更划算」，整个重做，档案分到 price.md；`site/src/styles/tools.css` 里它的旧样式删了。
- 2026-12-22 大升级（Steve：完整扫一遍，做成见过世面的最惊艳的产品）。扫出来的问题：三个工具长得一样、没有一样看得出是什么；手机键盘挡住半屏结果；时间尺又窄又小，看不出谁在睡觉；汇率只能一个数一个数地换。世界时间改成窗，汇率改成钞票和键盘，都亮起来；加了找时间、改名、排序、税和小费、走势、分享图和带内容的链接。电脑和横过来的手机上窗两扇并排，自己的城市横跨整行；钞票在左，键盘在右。
