# 游戏 · 七八九（dice）

对话名「游戏 · 七八九」。网址 changle.ca/g/seven-eight-nine。档案建于 2026-11-02；2026-12-22 大升级时重写。现状和待办的短版在 `docs/status/dice.md`。

## 它是什么

一张 3D 漆桌，一只曜变碗，两颗骰子，一个公杯。2 到 15 人，单机传一部手机，联机每人一部，大屏同步。

- 7：按住往公杯里倒酒，倒多少掷的人说了算。松手以后泡沫还会再涨一点，过了杯口就自己喝光。
- 8 喝一半，9 全喝。两个 1：点一个人喝光（不能点自己；两个人玩自动就是对方）。
- 其他对子：反转（两个人玩就再掷一次）。4+4 算 8。
- 谁喝了谁接着掷。
- 开局前可以换成「只玩七八九」：7 加固定的一点，对子不算，掷完就传。

杯子是屏幕上的，满杯算 6 口，每次都说「约几口」，大家照着喝自己杯里的。桌上换了自定义惩罚（含全家模式）时，杯里是糖：几颗糖惩罚就做几次，最多装 6 颗，第 7 颗装不下就全归放的人；受罚时那几颗糖从杯里一颗颗跳出来；一个「喝」字都不出现。

## 文件

规则一份，单机、联机、大屏都用它：

- `site/src/shared/engine/games/dice.ts`：规则和时间（联机时在房间服务器上跑）。`site/src/games/dice/local.ts` 是单机的「小服务器」，跑的就是这份。

画面一份，三个地方套不同的框：

- `site/src/games/dice/useDice.tsx`：轮到谁、点数说了什么、底下那条说明、按钮、按住喝的按钮。样式 `table.css`。
- `site/src/games/dice/useTable.ts`：游戏发生了什么，就让桌子演什么（连声音和震动）。
- `site/src/games/dice/table.ts`：桌子此刻的样子（骰子在哪、酒多少、镜头在哪、灯怎么跑），不认识 React 和 three.js。
- `site/src/games/dice/throw.ts`：骰子的物理。自己写的刚体，出手前整段算好，点数先定、再把点子贴到会朝上的那面；只用加减乘除和开方，所以每部手机算出来是同一掷。
- `site/src/games/dice/world.ts`：3D（three.js，全部用代码做，不下载模型）。`Stage.tsx`：画布、手指；画得慢、着色器建不起来、或者画着画着整页被浏览器收走的手机，都退回照片版。`stage.css`（`container-type` 不能放在 `.dc-box` 上：iOS 18.4 以前会把全屏的画框在里面）。
- `site/src/games/dice/sound.ts`：声音全是合成的。碰碗的每一声在出手时就排进音频时钟，和画面同一帧。
- `site/src/games/dice/words.ts`：所有的字，大屏也用。
- 套框：`site/src/games/Dice789.tsx`（单机）、`site/src/online/games/NetDice.tsx`（联机）、`site/src/online/games/TvDice.tsx` + `styles/tv-dice.css`（大屏）。
- `site/src/online/ownStamp.ts`：游戏自己演惩罚（手机就是酒杯，糖跳出来）时，告诉印章让出背景和按钮。别的游戏也能用。
- 图：`site/public/art/v1/dice/table.webp`（没有 3D 时的桌子）和 `how/dice-*.webp`（卡片上怎么玩），都是 `site/scripts/dice_still.py` 从 3D 里拍的；改了桌子就重跑一次。

## 测试

- `npx tsx tests/dice.test.ts`：规则、字、物理（400 掷都落在定好的点数上、平躺、不出碗、按时停）。
- `tests/engine.test.ts` 里的 `dice + wheel`、`seven eight nine`、`turns pass over…`。
- `python3 scripts/dice_check.py [--3d] [one] [online] [custom] [leave]`：真的走一遍单机、四部手机加大屏、自定义惩罚、有人中途走。
- `python3 scripts/watch_test.py dice`：大屏。
- 开发模式里 `window.__diceGl = true` 强制画 3D（测试的浏览器是软件画图，平时走照片版），`window.__dice` 是那张桌子。

## 定过的事

- 2026-12-22 规矩改成桌上真玩的那套（查了六处中文玩法说明，互相对得上）。
- 每一下手势都有按钮能代替：掷有「掷骰子」，喝点一下就自己喝完。没有手势、没有声音、没有体感、减弱动效都能玩完。
- 安全、反转、倒完自己往下走，不用点「下一个」；喝要等喝的人自己说喝完。
- 老规矩没变：自定义惩罚的桌子不出现「喝」；印章写 ×次数。

## 还剩什么

- 见 `docs/status/dice.md` 的待办。

## 交给别的对话

- 联机：`ownStamp.ts` 可以给转盘、国王这类也想自己演惩罚的游戏用。

## 记录

- 2026-11-02 建档案。
- 2026-12-22 大升级：真规矩、真物理、3D 酒桌、按住倒酒、手机变酒杯、单机联机大屏同一份规则和画面。
