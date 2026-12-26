# changle 设计系统

主站、/eat 和以后的每个工具、游戏共用这一套。三样东西各管一件事：

- `site/src/styles/tokens.css`：所有的值，颜色、字号、间距、圆角、阴影、动效。只在这里定义。
- `site/src/ui/types.ts`：12 个组件的接口。组件已在 `site/src/ui/` 实现，预览在 `site/ui-preview.html`。
- 这份文件：规则，和为什么。

`site/DESIGN.md` 写的是现在线上的样子和创意方向：夜里的一个房间，每个游戏一盏色灯。这个方向不变。
例外：跟一单（`tools/tuan`）的页面从 2026-11-26 起是亮色的（Steve 定的：像 Uber Eats 那样干净明亮），只在它自己的 `styles.css` 里把语义颜色换成白底黑字，tokens 还是这一份。心里有数（`tools/moneylens`）从 2026-11-29 起也是亮色（Steve 定的：简洁明亮），做法一样，在它的 `web/app/styles.css` 里换。随便（`tools/suibian`）从 2026-12-02 起也是亮色（Steve 定的：白底、苹果的感觉），2026-12-21 整个重画成一张俯视的转盘桌子：白底加一点暖光（`--color-sun`），颜色留给菜，琥珀色只给往下走的那个主按钮，绿色是想吃和想去，红色是不要；菜是自己画的 SVG（`src/client/art/`），不用表情符号；骰子团子坐在桌头。语义颜色在它的 `src/client/styles.css` 里换，琥珀色当字和描边时调深（`--color-gel-ink`、`--color-gel-ring`）；字体用手机自己的（iPhone 上是 SF 和苹方，数字用 SF 圆体）。约时间（`tools/when`）从 2026-12-21 大升级起也是亮色：奶油色的底，琥珀色的圆桌从正上方看，字和唯一的主按钮是墨色，被选中的日子上有盘子，能来的人带着脸坐在桌边，定下以后整页变成桌子的琥珀色；颜色都从这份 tokens 调出来，在它的 `src/client/styles.css` 最上面换，菜和桌子是自己画的 SVG（`src/client/art/`）。哪个更划算（主站里的 `/tools/price`）从 2026-12-22 大升级起也是亮色，是主站里唯一一页：奶油色的墙，琥珀色的货架，玻璃罐里的颜色是几盏色灯，墨色只留给最划算的那张价签和唯一的主按钮；颜色都从这份 tokens 调出来，写在 `site/src/tools/price/price.css` 最上面，页面打开时 `<html>` 上有 `data-page="price"`，离开就拿掉（墙的颜色在 `global.css`，第一眼就对）。汇率和世界时间（`/tools/currency`、`/tools/clock`）从 2026-12-22 起也是亮的：奶油色的底，白的按键和卡片，颜色留给钞票和窗外的天，琥珀色只给选中的那张和往下走的那一个按钮；颜色写在 `site/src/styles/day.css`，页面打开时 `<html>` 上是 `data-page="day"`。玩什么（`tools/events`）从 2026-12-21 起跟着时间走：白天是暖白的纸色，天黑（城里亮灯）以后回到网站的夜色，由转盘转到几点决定（`<html data-sky="day|night">`）；两套语义颜色都写在它的 `src/view/style.ts` 里，值还是这一份 tokens。首屏是转盘上的小温哥华，盘边是钟点，拨一圈就是一天；分类用自己的 3D 玩具（`tools/events/art/`），不用图标；活动像一张票：上面海报，中间一条撕线，下面是时间、名字、地点。
迁移做完之前，看现状读它，写新东西按这份。旧值怎么换成新 token，见 [ui-inventory.md](ui-inventory.md)。
整体方案在 [ui-plan.md](ui-plan.md)。

## 三条标准

每个改动都要说得出它改善了哪一条。

- 一致：任何一页，一眼认出是 changle。
- 可读：3 米外的电视、灯光暗的客厅、390 宽的手机，都读得清。
- 可信：点了就有反应，错了有退路。

## 写法规则

1. token 只在 tokens.css 里定义；组件只引用 token；页面只用组件。
2. 审查时搜到裸写的 hex 颜色或 px 字号就打回。`site/tests/tokens.test.ts` 对 `src/ui/` 自动查。
3. 例外只有三种：
   - 游戏画面里的道具颜色（纸、血红、金、牌面）：在那个游戏样式文件的开头定义成局部变量，
     比如 `.dm { --dm-blood: #7a1428; }`，规则里只用变量。不进全站 token。
   - 色板数据和 SVG 插画（头像色、转盘色、演出角色）：写在 TS 里有名字的数组中，不散落在各处。
   - 二维码和牌面的纯白：`--color-paper`。
4. 新代码用语义名（`--color-*`、`--type-*`、`--text-*`、`--space-*`、`--shadow-*`、`--dur-*`），
   不直接用色板名（`--dusk-2`、`--gel-coral`）。色板只给 tokens.css 自己和游戏画面用。
5. 界面审查按 Vercel 的 Web Interface Guidelines
   （<https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md>）
   加上这份文件。

## 颜色

### 底色和文字

| token | 值 | 用在 |
| --- | --- | --- |
| `--color-bg` | night `#0e0c22` | 页面 |
| `--color-sheet` | dusk `#181633` | 弹层、输入框、轨道 |
| `--color-surface` | dusk-2 `#221f44` | 面板、卡片、芯片 |
| `--color-raised` | dusk-3 `#2c2955` | 静按钮、不能点的主按钮 |
| `--color-text` | moon `#f5f4fd` | 正文 |
| `--color-text-2` | haze `#b6b4d0` | 次要文字、双语标题里的第二种语言 |
| `--color-text-3` | fog `#7f7c9d` | 只给占位文字和不能点的状态 |
| `--color-line`，`--color-line-soft` | `#35325a`，半透明 | 描边、分隔线 |
| `--color-accent` | violet `#b072ff` | 主站的紫：首页的房间光、焦点、链接 |
| `--color-success` | mint `#4be38f` | 对、安全、确认 |
| `--color-warning` | amber `#ffb82e` | 注意 |
| `--color-danger` | stop `#ff4d6d` | 惩罚、倒计时最后 10 秒、错误。别处不用 |
| `--color-on-accent`，`--color-on-danger` | night | 亮色上的字一律用夜色 |

游戏进行中，房间的光和主按钮仍然是那个游戏的颜色（运行时的 `--gel` 和 `--light`，不变）。

### 类型色

| 类型 | token | 颜色 | 夜色字在上面的对比度 |
| --- | --- | --- | --- |
| 喝酒局 | `--type-drink` | coral `#ff6b5e` | 6.9:1 |
| 动脑 | `--type-brain` | violet `#b072ff` | 6.1:1 |
| 动身体 | `--type-body` | lime `#b6e83a` | 13.3:1 |
| 线上 | `--type-online` | aqua `#2ed3d9` | 10.5:1 |
| 工具 | `--type-tool` | amber `#ffb82e` | 11.1:1 |

同类同色。卡片整块用类型色，上面放夜色字。2026-11-01 Steve 定的：游戏卡和工具卡按这 5 类上色，
不再一个游戏一种颜色；进了游戏以后，房间的光还是那个游戏自己的颜色（上面那句）。每个游戏属于哪一类，
写在 `site/src/games/registry.ts` 的 `category` 字段，2026-11-02 Steve 定的：

- 喝酒局：真心话大冒险、流氓十三张、国王游戏、我从来没有、七八九、命运转盘
- 动脑：谁是卧底、最佳称号、戏精大赏、额头便利贴、尤克牌、猜歌名、你画我猜、接头暗号、接得上
- 动身体：林波舞、木头人蹦迪、打碟、端稳了、顶住了、憋住别笑
- 线上：神回复、到此一游
- 工具：随便、玩什么、汇率、单价、世界时钟

新游戏上首页时一起定它的类。分享图（`public/og/`）跟着这个颜色，改了分类就重跑 `site/scripts/og_images.py`。

有三处撞色，要守规则：

- 工具的 amber 和警告是同一个色：警告永远带图标和文字，不只靠颜色。
- 动脑的 violet 和主站的强调紫是同一个色：强调紫只用在房间光、焦点和链接上，不做卡片底色。
- 喝酒局的 coral 和 Stop Red 很近：Stop Red 只出现在惩罚和错误上。

### 对比度

正文要 4.5:1，大字（24 以上，或 19 以上的粗体）要 3:1。

| 字 \ 底 | 页面 | 弹层 | 面板 | 静按钮 |
| --- | --- | --- | --- | --- |
| moon | 17.6 | 16.0 | 14.3 | 12.4 |
| haze | 9.5 | 8.7 | 7.7 | 6.7 |
| fog | 4.8 | 4.4 不够 | 3.9 不够 | 3.4 不够 |

- fog 只放在页面底色上，或者只用于占位文字和不能点的状态。面板上的次要数字用 haze。
- 任何亮色（gel、类型色、成功、警告、危险）上的字用夜色，最低是 Stop Red 上的 6.0:1。
  Stop Red 上的白字只有 3.2:1，所以危险按钮的字用夜色。

## 字体

- 拉丁：Figtree 写正文，Unbounded 写标题。两个可变字体自带，共 71 KB。
- 中文：用每台设备自己的字体，不自带中文字体文件（一套就要几 MB）。`--font-zh` 的顺序：
  PingFang SC（苹果）、Hiragino Sans GB（老的苹果电脑）、Noto Sans SC / Noto Sans CJK SC /
  Source Han Sans SC（安卓、Linux、装了思源黑体的电脑）、Microsoft YaHei（Windows）。
  所以 iPhone、安卓、Windows 上的中文本来就长得不一样，这是有意的取舍。
- 中文标题：Unbounded 没有中文字，中文自动落到系统粗体（800）；英文副标用 Unbounded。
- 行高：中文正文 `--leading-zh` 1.65，英文正文 `--leading-en` 1.5，标题、比分、桌号 `--leading-tight` 1.1。
  正文直接写 `line-height: var(--leading)`，它跟着页面语言（`<html lang>`）在两个值之间切换。
- 双语：标题两种语言同时出现，读者的语言在前、字大，另一种在后、小两档。正文跟着语言开关切换。
- `lang`：中文内容包在 `lang="zh-CN"` 里，英文在 `lang="en"` 里，行高和断行跟着它走。
  浏览器支持 `text-autospace` 就打开，中英文之间自动留一点空。（C4）
- 会跳的数字（秒数、分数、人数）用等宽数字：`font-variant-numeric: tabular-nums`。

## 字号

| token | 手机 | 桌面（1440 宽） | 用在 |
| --- | --- | --- | --- |
| `--text-xs` | 12 | 12 | 标签、小字。最小就是 12 |
| `--text-sm` | 14 | 14 | 提示、次要文字 |
| `--text-md` | 16 | 16 | 正文、按钮、输入框（输入框小于 16，iPhone 会放大页面） |
| `--text-lg` | 18 | 18 | 大按钮、引导句 |
| `--text-xl` | 22 | 26 | 弹层标题、题目 |
| `--text-2xl` | 28 | 34 | 页面标题、比分 |
| `--text-3xl` | 40 | 48 | 大标题、桌号 |
| `--text-4xl` | 64 | 64 | 电视画面（`/tv`）、巨型数字 |
| `--text-poster` | 88 到 156，跟屏宽 | 156 | 只给惩罚盖章和倒计时 |

- 后三档标题在 370 到 1440 宽之间平滑变大（`clamp`）。桌面最大是手机的 1.2 倍，这个倍数是我定的，可以调。
- 用 `rem` 写：客人把浏览器字号调大，页面的字跟着大。
- 现在的 49 种 px 值各落哪一档，见 ui-inventory.md 的字号映射。规则是落到最近的一档，正好在中间时，
  18 以下往大取（为了读得清），18 以上往小取（为了不撑破版面）。

## 间距

4 的倍数，名字里的数字乘 4 就是像素：`--space-1` 4、`--space-2` 8、`--space-3` 12、`--space-4` 16、
`--space-6` 24、`--space-8` 32、`--space-12` 48。

页面左右 `--gutter` 16，卡片里面 `--pad-card` 16，区块之间 `--gap-section` 24。

## 圆角

保留现在的五档：`--r-small` 10、`--r-field` 14、`--r-panel` 20、`--r-tile` 24、`--r-sheet` 28（只圆上面两个角），
再加 `--r-pill` 999，所有能按的东西都是胶囊形。

## 层次

- `--shadow-flat`：面板和芯片。一圈细描边，顶上一线高光。
- `--shadow-float`：离开页面浮起来的东西，比如拖着的牌、提示条。
- `--shadow-sheet`：弹层和对话框。
- `--glow`：这是光，不是影子。只给亮着的东西，颜色就是它自己的颜色（主按钮、惩罚按钮）。
- 描边（输入框、头像圈、轮到谁的圈）归组件自己管，不算阴影。
- 玻璃模糊：`--blur-scrim` 用在弹层后面，`--blur-glass` 用在顶栏。同一屏最多两处。
- 影子用 `box-shadow`，立着的玩具脚下用一层渐变；一屏里有好几个的东西别用 `filter: drop-shadow`，iPhone 的浏览器内核（WebKit）
  画它又慢又占内存：玩什么 13 张票各两层，占了 250 MB 内存，开头多花 4.7 秒 CPU（2026-12-22 在 WebKit 里量的，换掉就没了）。
  一直在动的小东西（飘的云）用 `steps()` 一格一格走，看不出来，停着的时候省九成的电。

## 动效

- 时长：进场 `--dur-enter` 200 毫秒，离场 `--dur-exit` 150，强调 `--dur-emphasis` 400。
- 缓动只用 `--ease-out`；`--ease-pop` 带一点回弹，只给新出现的小东西。
- 跟一单（`tools/tuan`）整页推进推出用它自己的 `--ease-page`（苹果那种起步柔和的曲线，Steve 2026-12-13），定义在它的 `styles.css`；别的地方还是只用 `--ease-out`。
- 每个动效要回答「它告诉用户什么」，答不上来就删。
- 惩罚盖章是全站最响的一刻，别的都安静。
- 减弱动效：系统打开「减弱动态效果」时，tokens.css 把 `--motion-shift` 变成 0，强调变成 200 毫秒。要整个关掉过渡就写 `transition-duration: 0s`，别写 1ms：再短也是一次过渡，每个元素都有，Safari 会在过渡的那一下给本来没有内容的 `::before`、`::after` 画出空格子，页面就错位（2026-12-23）。
  组件的滑入写成 `translateY(var(--motion-shift))`，减弱时自动只剩淡入淡出，不用每个组件单独判断。
- 实现以 CSS 动画为主。GSAP 只留给字标和结算页（A6 处理其余的）。
- 长过 600 毫秒的是游戏编排（倒计时、转盘、循环），留在游戏里，不用 token。

## 触控、图标、布局

- 能按的东西最小 `--tap` 44×44；几个挨得很近的地方用 `--tap-crowded` 48。
- 图标用 lucide 线稿，`--icon-sm` 24 和 `--icon-lg` 48 两档。不用 emoji 当图标。
- 一个游戏、一个工具、一件喜事的样子是它自己的 3D 玩具图（[ART.md](ART.md)，`<Art name="king" />`），不是线稿图标；
  线稿只给按钮上的动作。自己建模渲染的，不用网上的图。
- 首页（2026-12-21）：一张从桌边看过去的圆桌（`home/Table.tsx`，手指拨得动，随时能接住），每个游戏是桌上一道菜，
  转到面前的就是「要玩的」。下面两个小按钮，随便转和怎么玩；再往下全部游戏。开局只有一个，在底下那条栏的正中间（见下一条）。
  开局用不到的（设置、会员、打赏）都在「我的」里，不回首页。桌面的灯光跟着面前这个游戏的 gel 走，格子的底色才是类型色。
- 四个地方（聚会、工具、心愿、我的）底下是同一条栏（`home/Dock.tsx`），中间金色的「开局」（Steve 2026-12-26）是全站唯一的开始：
  点开（`online/StartSheet.tsx`）一次只问一句。先问怎么玩，两张大图：多人用一部手机玩（再选玩什么、几个人、写名字），大家用自己的手机玩
  （再问有没有电视：没有就马上开桌；把这台投上去；电视自己打开 changle.ca/tv）。朋友的桌号和扫码在两张图下面。
  游戏卡上也是这两张图（`home/Ways.tsx`），点了接着往下问。新加的开始方式放进这里，不在别处另开一个按钮。
  900 宽以上和横着拿的手机，这条栏在顶上，离手远，所以游戏名下面多一个大「开局」，打开的是同一张。弹层里不出现这条栏。
- 从一张图点进去，那张图飞到弹层边上站着（`lib/flight.ts`），返回时原路缩回。同一样东西在两处，就让它自己走过去，不要一处消失、一处冒出来。
- 手机一栏，最宽 `--page-max` 560，游戏 3 列。720 以上（平板）4 列；900 以上两栏：左边转桌，右边游戏 4 列；1200 以上 5 列。
  横着拿的手机（`orientation: landscape` 且高不过 520）：左边转桌，右边字和按钮，往下 6 列。
  断点没法写成 CSS 变量，统一用 `@media (min-width: 720px)`、`900px`、`1200px`。
- 游戏壳（`site/src/games/GameShell.tsx`，A5；2026-12-21 重做）：顶栏 `--bar-h` 56 加顶部安全区，底部动作区加底部安全区，
  中间是舞台：东西摆在剩下的地方的正中，不留半屏空白。
  - 一进来就能玩：什么都有默认值，主按钮就是开始。能选的东西收成按钮上面一行字（`setup`：「温和 · 也能自己出题　换」），
    点开一张弹层慢慢挑（零件在 `games/Setup.tsx`：`Choice` `Toggle` `Stepper` `Ways` `More`）。不许再用一整屏设置开场。
  - 还没有东西可摆的游戏，开场放它自己的玩具（`<GameToy id="undercover">一句话</GameToy>`），它从首页的转桌上飞过来。
    有道具的游戏直接摆道具：瓶子、转盘、骰子、签筒、牌。
  - 道具是 3D 图（`ui/props.ts` 的 `prop("bottle")`，docs/ART.md），手机、联机、电视用同一个组件。
  - 每个人整晚一个颜色、一顶帽子，跟着人走（`lib/crowd.ts`；`lib/people.ts` 的 `personColor(第几个)`）：首页的人数栏、玩家条、瓶子边上、选人、投票都是它，脸也是它。
  - 选人一律是一排排脸（`components/PlayerPicker.tsx`），四个人一排，五个三加二，八个四加四。
  - 一屏里同一件事只说一次：有选人的脸就收起玩家条，有大字结果就收起说明。东西出现、消失时，别的东西不跳
    （按钮、结果的位置先留好）。
  - 顶栏：左上角「大厅」（见下面「回大厅」）、两种语言的游戏名、轮次或剩余秒数（用字写：第 3 轮、还剩 12 秒）、中 | EN、声音、玩法，最多再加一个游戏自己的按钮（图标加名字）。
    中 | EN（`LangSwitch`，正在用的那个亮着）一直在栏里，点一下换这台手机的语言，玩到一半也能换，不收进「⋯」。
    手机上声音、玩法和那个按钮收进「⋯」，菜单里每项都写名字；720 宽以上全摆在栏里。
    游戏名放得下就在正中；放不下时两边各留够自己的按钮，名字用剩下的地方，太长就省略。
    联机游戏和等人的桌子（`site/src/online/NetFrame.tsx`）也一样：左边大厅和中 | EN，中间游戏名或桌号，右边这桌的人数和玩法。
  - 玩家条：今晚的人，脸在上名字在下。轮到谁谁有圈、大一点，并滚到中间；出局的变淡；受罚几次写在脸的右上角。八个人正好一排。
  - 底部动作区：这一刻的一到两个按钮，主按钮在右边，就在拇指下。游戏正文里不再放这些按钮。
  - 横屏：顶栏变矮，只写一种语言；左边有大画面（瓶子、转盘、骰子……）时，玩家条和按钮在右边一栏。
    新的大画面加上 `side-picture` 这个 class 就会自己站到左边（`styles/landscape.css`）。
    横着拿能玩，但不叫人横过来：本站的游戏都是竖着拿最好。要横过来的只有到此一游、藏在人群里、抓紧了，它们自己说（Steve 2026-12-24）。
  - 画面更大（`components/BiggerSheet.tsx`，Steve 2026-12-24）：怎么藏起浏览器的工具栏、怎么放到桌面，写在同一张单子里，按他用的浏览器说（`lib/toolbar.ts`、
    `lib/install.ts`），旁边一部小手机演一遍。从每个游戏的 ⋯、桌上的「这桌」进去；第一次进游戏或入座，顶栏下面有一条提一句（`ui/ScreenHints.tsx`），
    一次来访一次，最多三次，点 × 再也不提。微信里藏不了，就说怎么换到 Safari。
  - 小结（`GameTally.tsx`，结束页）：游戏开始以后（有人轮到、有轮次或受过罚），点「大厅」或按手机的返回键，先出这局小结：
    谁喝得最多，每人受罚几次，接着玩的三个游戏，三个按钮：继续这局（主按钮，误触不丢局）、回大厅、再来一局。小结开着时再按一次返回键就回大厅。
    还没开始就直接回大厅。
    受罚盖章时按手机的返回键，等于点「继续」。
  - 加载（`GameLoading.tsx`）：游戏的文件还在下载时，先出游戏壳的样子：顶栏写好游戏名、能返回，玩家、舞台和按钮闪着占位；
    超过 2 秒加一句「网有点慢，马上就好」。不出现空白页。
  - 接着玩（`Resume.tsx`、`saved.ts`）：游戏进行中把进度存在手机上，刷新、关掉网页再打开，先问「这局还在，回来继续？」，
    两个按钮：重新开始、继续这局（主按钮）。只给同一桌人、12 小时内的那一局；受罚次数跟着一起回来。
    从小结里换个游戏、再来一局，或者一局打完，存的进度就清掉。每个游戏自己决定存什么（ui-C10 的卡）。

## 组件

15 个组件已实现，接口在 `site/src/ui/types.ts`，一个组件一个文件。`site/ui-preview.html` 展示全部组件，
每个组件的预览在 `site/src/ui/preview/<Name>.tsx`；迁移旧页面时逐步换用它们。

| 组件 | 用途 | 现在对应的代码 |
| --- | --- | --- |
| Button | 所有「点了会发生事」的东西；一屏一个主按钮 | `site/src/ui/Button.tsx` |
| Tile | 网格里的一个游戏（`grid`，图在上字在下），或列表里的一个工具（`wide`，字在左图在右） | `site/src/ui/Tile.tsx` |
| Art | 一个游戏或工具的 3D 图（docs/ART.md） | `site/src/ui/Art.tsx` |
| Switch | 开和关：声音、音乐、全家模式 | `site/src/ui/Switch.tsx` |
| Sheet | 从底下升起的弹层：菜单、玩家、设置、玩法、游戏介绍。跟着手指走（`ui/sheetdrag.ts`），里面自己要拖的部件写 `data-no-drag` | `site/src/ui/Sheet.tsx` |
| Tabs | 同一页里切换视图，或者胶囊形的单选 | `site/src/ui/Tabs.tsx` |
| Pill | 小标签（新、2 到 8 人），或能开关的筛选芯片 | `site/src/ui/Pill.tsx` |
| RosterChip | 今晚在场的一个人：头像加名字 | `site/src/ui/RosterChip.tsx` |
| Sitter | 联机桌上的一个人，在哪儿画都用它：有公仔就是他自己的公仔，没有就是他颜色的骰子团子，十二种表情一样写法。画布上用 `sitterPicture.ts` 的 `sitter()`；只要一个小头像用 `SeatFace` | `site/src/online/table/Sitter.tsx` |
| OTPInput | 6 位邮箱验证码，或 4 位桌号 | `site/src/ui/OTPInput.tsx` |
| Toast | 自己出现、自己消失的一句话 | `site/src/ui/Toast.tsx` |
| EmptyState | 什么都还没有、或者没加载出来时说的话，带一个动作 | `site/src/ui/EmptyState.tsx` |
| Skeleton | 加载时的灰色占位，不让屏幕空着 | `site/src/ui/Skeleton.tsx` |
| HallButton | 左上角的「⌂ 大厅」，回有全部游戏、工具和底部导航的那一页 | `site/src/ui/HallButton.tsx` |
| GameHeader | 每个游戏顶上 56 高的栏：大厅、名字、轮次或倒计时、中 \| EN、声音、电视 | `site/src/ui/GameHeader.tsx` |
| LangSwitch | 游戏栏里的中 \| EN：两个都写，正在用的亮着，点一下换另一种 | `site/src/ui/LangSwitch.tsx` |
| PenaltyCard | 所有游戏共用的惩罚：喝一口、5 个俯卧撑、表演 | `site/src/ui/PenaltyCard.tsx` |

组件之间的约定：

- 玩家读到的字都从 props 进来，已经是读者的语言。双语标题传 `{ zh, en }` 加 `lang`。
  组件自带的几个字（关闭、返回、加载中）两种语言都写好，按 `lang` 选。
- 能按的东西都是真的 `<button>`，键盘和读屏软件才能用。最小 44。
- 对话框必须有名字：给标题，或者给 `label`。
- 回大厅：每个游戏、每个工具的左上角都是同一个「⌂ 大厅」（英文 Home），字和图标都不换说法；自己有 Worker 的游戏和工具照样做一个。箭头「‹」只表示里面的上一步。「大厅」只指 changle.ca 这一页；联机时那张桌子叫「桌上」。名字长、屏幕窄时只留房子（`ui/useTight.ts`）。按手机的返回键，最多两下也要能回到大厅，不许有一层暗下来却没有东西可点（Steve 2026-12-22，林波舞）。
- 弹层开着时，手机的返回键先关弹层，不离开页面（`router.ts` 的 `useBackCloses`）。页面地址本身就代表这个弹层的（游戏卡 `/g/<slug>`），传 `history={false}`。
- 出错时说人话，给一个能做的动作，不出现错误码。

### 空的、在加载、出错了（UI 计划 C5，文案 Steve 2026-11-05 定稿）

- 空的：`EmptyState`，说缺什么、下一步做什么，最多一个动作。
- 在加载：先出内容的样子，不留白屏。列表和卡片用 `Skeleton`；整页用 `PageLoading`（`games/GameLoading.tsx`，和游戏的加载样子在同一个按需下载的小文件里），能返回。2 秒后说「网有点慢，马上就好」。按钮上正在做的事（发送中、保存中）照旧写在按钮上。
- 出错了：`EmptyState` 加 `tone="error"`。标题说哪里没出来，正文说为什么，按钮写「再试一次」。断网和「没有」分开说：断网时不说「找不到」「还没有」「没搜到」。
- 点了没成功（加好友、点赞、审核）：`Toast` 说一句。`ToastProvider` 放在按需下载的那一块里，不进首页的第一次下载。
- 样板：心愿单的列表（`home/WishlistTab.tsx`），整页加载（`App.tsx`、`account/` 四个页面）。

全站通用的话：

| 什么时候 | 中文 | English |
| --- | --- | --- |
| 加载超过 2 秒 | 网有点慢，马上就好 | Slow connection, nearly there |
| 拿数据失败 | 没连上，检查一下网络 | Couldn't connect. Check your connection |
| 搜索失败 | 没搜成，检查一下网络 | The search didn't go through. Check your connection |
| 点了没成功 | 没成功，再试一次 | That didn't go through. Try again |
| 出错时的按钮 | 再试一次 | Try again |

## 已经落地的规则

- 首页游戏卡的舞台光按类型上色；共用 Tile 支持工具的 amber 类型色。游戏房间、转桌面前那盘、游戏卡弹层用游戏自己的 gel。
- 工具页每个工具一张 amber 的 Tile（Steve 2026-11-13：都像随便那样）。有自己 Worker 的（约时间、随便）点了去它的网址；汇率、世界时间、单价换算点了进站内自己的页 /tools/<id>，顶上是和游戏一样的 GameHeader（大厅、中英文名），房间灯是工具的 amber（`site/src/tools/ToolPage.tsx`）。单价换算 2026-12-22 改成「哪个更划算」，有自己的顶栏（大厅、三个页签、中EN）和亮的货架。汇率和世界时间的卡片写的是此刻的一句话（100 加元等于多少，爸妈家现在几点）。
- 两清的账本各有一个小世界（2026-12-21）：转盘上的一个 3D 场景（16 个，Blender 做的，做法和源文件在 `tools/split/worlds/README.md`），看账本名挑，也能自己换。账本里的房间灯是它转盘那圈光的颜色（`site/src/split/split.css` 的 `.is-world-…`），按钮和选中的东西还是工具的 amber；账本列表和第一页还是 amber。它站的真是转盘：手指横着拨能转（`TurningWorld.tsx`，绕一圈的 48 张图），松手自己转回正面，记好一笔和全部两清时自己转一圈；少动的时候只跟手。
- 中文正文行高 1.65、英文 1.5，正文跟着 `--leading`；页面允许双指缩放。只有大屏的画面不行（电视页 `.tv-fit`、只看的手机 `.watch`）：1600x900 的舞台缩小了放，iPhone 的 Safari 放大它时按原尺寸乘倍数去画，内存不够就崩（Steve 2026-11-21）。已经放大了的页面还能两指缩回来（`tv.css`、`Frame.tsx` 的 `useNoPinch`）。
- 大屏不都是 16:9：iPad 是 4:3，MacBook 是 16:10，横过来的手机更宽。一局里舞台会长成屏幕的形状；大厅和打碟的舞台还是 16:9，屏幕在它外面还有地方。所以要盖满整个屏幕的东西（烟花、压暗、彩纸、天空、地板）别只写 `inset: 0`，写 `inset: calc(-1 * var(--out-y)) calc(-1 * var(--out-x))`；站在地上的东西 `bottom: calc(-1 * var(--out-y))`。两个值是 `site/src/tv/stageOf.ts` 给的：屏幕比舞台多出来多少。`tests/visual/tv-shapes.spec.ts` 在五种形状上查。
- iPhone 屏幕外面的两条（2026-12-24；照 WebKit 的源代码，在苹果的模拟器里看过）。iOS 26 起 Safari 自己的栏是透的：时钟后面那 62 点、底栏后面那 98 点（缩小时 58 点）不算网页的屏幕，`fixed`、`sticky` 的东西到边就断，网页在那里又露出来。
  - 底下：站在屏幕最底下的东西，里面放一个 `<i className="foot-edge" />`（`global.css`）。它自己什么也不画，只告诉 Safari 那一条涂什么颜色：平常是页面的底色，弹层里是弹层的颜色，要别的就给它写 `background-color`。
    Safari 是这样挑的：底边正中间、往里 4 点，最上面的那个元素；`fixed` 或 `sticky`、和屏幕一样宽、高过 10 点、有 `background-color` 才算（`::before`、`::after` 和渐变都不算）。没有颜色它就拍一条照片，亮按钮脚下的光就成了一大块棕色。
    首页的底栏、游戏的底部（`.game-foot`）、联机桌的「干杯」那一排、两种弹层已经有了，新的弹层和按钮行用它们就行；自己另做一个贴着屏幕底的，记得放。
    两样会坏事（iOS 27 上量到的）。一，盖满全屏的一层（`fixed`、`inset: 0`）压在它上面，Safari 就认那一层，头一回拍张照片，以后一直不换：彩纸的画布只在飞的时候才在（`lib/confetti.ts`），
    自己做全屏的一层，用不着时写 `visibility: hidden`。二，东西只是走了，Safari 不会再看一眼，弹层的颜色就留在页面上：两种弹层收走、换页、联机桌上菜的时候会告诉它（`ui/footEdge.ts` 的 `pageAgain()`），自己另做一层盖住页面的，收走时也叫它一声。
  - 顶上：弹层后面的暗幕往上多画 160 点（`.sheet-backdrop` 的 `--beyond`），时钟后面也一样暗、一样糊。它在 iPhone 上是铺在页面里的，画得出去；`fixed` 的不行。
  - 键盘收起以后（2026-12-22 打碟、12-25 两清两次、当晚首页的底栏）：iPhone 有时还当键盘在（WebKit 297779），往下滑的时候 `fixed`、`sticky` 的东西都高出一个键盘，按钮和底栏跑到页面中间。网页改不了 Safari 的数，但窗口不动它就没东西可以算错，所以整页装在 `<body>` 这个框里滚（`lib/ownScroll.ts`，`html.is-boxed`）：从主屏幕打开的，一开始就在框里；在 Safari 或聊天软件里的，`lib/unstick.ts` 发现卡住（推三下还不好）就放进去，这个标签页以后开的每一页也是。别的手机照旧是窗口在滚。新页面什么都不用做：`scrollY`、`scrollTo`、`"scroll"` 在框里就是框的，手机的返回照样回到原来的位置。只有两条：手指在哪儿用 `clientY`，不用 `pageY`；自己按数字摆进 `<dialog>` 顶层的东西看 `ui/screenAnchor.ts` 怎么摆。「屏幕短了」不等于键盘开着：没人在打字就不算。CI 装成这样的 iPhone 把每一页都拉一遍（`tests/visual/pinned.spec.ts`，新的游戏和工具自己进名单），钉着的东西动一点就不过；真手指：`gh workflow run ios-touch.yml --ref <分支> -f only=pinned`。（进框之前那一秒，`--screen-off` 告诉 `ui/Toast.css` 和两清底下的按钮差多少，新东西不用管它。）
  - 看一遍：`ios-touch: edges`（`site/scripts/ios_touch/edges.mjs`），它自己看照片上的颜色对不对。CI 里 `tests/visual/foot-edge.spec.ts` 看着最上面的那个是不是 `foot-edge`。
- 网页上的字不能选、不能复制，双击不放大（Steve 2026-11-05）；输入框里的字照常能选、能粘贴，双指照常能放大。写在 `global.css` 最后的 `@layer page-defaults`：每个元素都带 `touch-action: manipulation`（iPhone 的 Safari 进了能滚动的框就不认外面的设置），别处写了 `touch-action` 或 `user-select` 的照样算数。iPhone 的 Safari 只在点到「有人听点击」的东西附近时才看 touch-action，所以 `main.tsx` 让整页（`<html>`）听着点击（Steve 2026-11-20：哪儿都不许双击放大）。独立应用（/trip /hide /eat /when /tuan /go /party /hang-on）也是这两样：每个元素 `touch-action: manipulation`，再加这一行监听；新应用照做。要复制的东西（邀请链接、打赏邮箱、个人页的 ID）给一个复制按钮。
- 站长账号（MASTER_EMAIL）可以长按网站上的任何字直接改，所有人一分钟内看到（Steve 2026-11-21，`src/shared/copy.ts`、`account/CopyEditor.tsx`，后台「改字」能逐条恢复）。按原文一模一样地替换，中英文页面都算；代码里的字是原文，线上可能不一样，所以别靠读页面上的字做判断。站长自己的说明和后台的改字列表不跟着换（`data-copy-off`）。
- 共用的小按钮、芯片和语言开关至少 44，挨得近的分段按钮用 48。
- 过节的皮肤（Steve 2026-12-24）：按卑诗的日期自己穿上、自己脱下，不用谁去开关。圣诞 12 月 17 到 29 日，新年 12 月 30 日到 1 月 20 日（`shared/season.ts` 的
  `skinOf`，`index.html` 里有同样的日子，`tests/feasts.test.ts` 看着两边一样）。`index.html` 在画出第一笔之前给 `<html>` 写上 `data-skin`，再要那一套的样式
  （平时的首次下载里没有它，`scripts/skins.ts`），所以不会先紫后绿。穿它的是游戏外面的地方：首页和几个页签、联机桌、我的、登录、会员、大屏的包厢；游戏里面还是游戏自己的灯。
  - 怎么穿写在 `styles/skin.css`（顶上的彩带和两层灯、转桌、按钮上沿落的东西、站名的帽子、许愿罐），每一套只写自己的颜色和图：`styles/xmas.css`（冷杉绿，红「开局」，雪）、
    `styles/newyear.css`（墨蓝，香槟金「开局」，彩纸；每天第一次打开，年份的气球从桌前升过去）。夜色换成一样深的颜色，字和按钮的对比度不变。
  - 音乐跟着同一段日子（`lib/feasts.ts`，录音在 `scripts/feast_songs`）。落下来的东西和转桌时一道菜一个音的歌在 `season/Falling.tsx`、`season/tune.ts`，顶栏那句问候在 `season/Greeting.tsx`。
  - 任何一天看它：网址后面加 `?skin=xmas`、`?skin=newyear`，不看加 `?skin=none`。再做一套：照 `newyear.css` 写一份，`Skin`、`index.html`、`scripts/skins.ts` 各加一项，图放 `art/` 下自己的文件夹（一张对一张，画框一样大）。
- 皮肤是看的和听的一整套，每块屏幕都一样（Steve 2026-12-25：「昨天电视投屏的声音还是老的背景音乐不是新设计的圣诞音乐」「保证以后也不要犯同样的错误」）。那几天
  凡是放背景音乐的屏幕只放这一季的歌：手机、电视（`/tv`）、投屏的手机（`tv/Watch.tsx`，和电视用同一个 `tv/roomMusic.ts`）、神回复写答案和结算的时候（`seasonBed`）。
  歌一时下不来就安静几秒再要，平常的音乐不顶替，不然一屋子放两样。自己带配乐的游戏（林波舞、猜歌名、戏精大赏、木头人蹦迪、打碟这些）照旧。
  再做一套皮肤：歌写进 `lib/feasts.ts` 的 `FEASTS`（少了编译不过），日子写进 `tests/visual/season-sound.spec.ts`（少了测试不过，它把每块屏幕都听一遍）；上线以后
  `scripts/patrol.mjs` 每天在线上的电视页听，对不上就给 Steve 发信。新做一块会放背景音乐的屏幕，用 `useRoomMusic` 或 `startBackground`，别自己放。
- 危险按钮已用夜色字，对比度从 3.2:1 到 6.0:1。
- 面板、弹层和静按钮里的 `.muted` 已从 fog 换成 haze。

## 和现在不一样的地方

- 间距换成 4 的倍数，6 和 10 不再用（现在 6px 用了 144 次）。
- 字号从 49 种收成 7 档，加电视、海报两档。
- 阴影收成 3 级加光晕；玻璃模糊同屏最多两处。
- 动效以 CSS 为主；共用组件已用 CSS，GSAP 只在游戏里用。

## 维护

- 改 token：只改 tokens.css，同时改这份文件里对应的表。
- `site/tests/tokens.test.ts` 在 CI 的构建前检查：tokens.css 里和 global.css 同名的变量值完全一样；
  `src/ui/` 里没有裸写的颜色和字号；字号和间距的刻度没被改动。主站已载入 tokens.css，旧样式仍保留重复定义。
- 一个类名只写在一份样式里（同一个测试查）：载入过的样式一直都在，两份里的同名规则会互相改。要在别处改它的样子，写成 `.你的 .它的`。
- 迁移做完（C8 的清单归零）之后：global.css 改成引用 tokens.css，删掉重复的定义。
  `site/DESIGN.md` 保留已实现的灯光和外观记录；规则以这份为准（C9）。
