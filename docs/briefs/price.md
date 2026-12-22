# 工具 · 单位换算（哪个更划算 · Better Buy）

对话名「工具 · 单位换算」。网址 changle.ca/tools/price。2026-12-22 大升级时从 [tools.md](tools.md) 里分出来，以后由这个对话维护。简短状态在 `docs/status/price.md`。

## 它是什么

站在超市货架前问的那一句：这两个，买哪个？琥珀色的货架上摆着玻璃罐，同样的钱买到越多，罐子越满：按容量的是晃动的饮料，按重量的是倒进来的糖豆，按个数的是鸡蛋。价签就是输入框，骰子团子跳进最划算的那一罐。最多六个一起比。旁边一页是「换单位」：一个价钱在每种单位下是多少，每一格都能直接打字、互相联动，加上整包多少钱。

## 文件（都在 `site/`）

- 页面的框、两个页签、页面变亮：`src/tools/UnitPrice.tsx`；接上网站（语言、汇率、拍照、分享、最近比过的）：`src/tools/price/PricePage.tsx`。
- 比一比：`src/tools/PackCompare.tsx`（画面和手势）；`src/tools/price/shelf.ts`（每按一下发生什么，纯函数）；`compare.ts`（谁划算、差多少、罐子多满）；`keys.ts`（数字键盘的规矩）；`Keypad.tsx`。
- 画：`src/tools/price/jars.ts`（一张画布，自己的时钟：液面、糖豆、团子、键盘的升降），颜色全部来自 tokens。
- 换单位：`src/tools/price/Convert.tsx`。单位表和换算：`src/tools/units.ts`。
- 所有的字：`src/tools/price/words.ts`。样式：`src/tools/price/price.css`（页面打开时 `<html data-page="price">`）。
- 拍价签：`src/tools/price/scan.ts`（手机里缩小、去掉拍摄信息）→ `worker/aiTag.ts`（`POST /api/ai/tag`，Claude Haiku 5.5），两边共用的规矩在 `src/shared/priceTag.ts`。
- 分享图：`src/tools/price/poster.ts`、`ShareSheet.tsx`。链接在聊天里的图：`public/og/price.png`，用 `scripts/price_og.mjs` 重画。
- 小红书小工具：`src/xhs/price.tsx`、`xhs/price/`、`xhs.vite.config.ts`（muse 对话管打包上传）。它用的是同一个 `UnitPrice`，没有汇率、拍照、分享和存储。

## 定过的事

- 2026-12-22 Steve 要「见过世面的最惊艳的产品」，怎么做由 Claude 定。名字从「单价换算 Unit Price」改成「哪个更划算 Better Buy」（小红书版已经叫这个名）。
- 先回答，再给数字：最上面一句大字说买哪个，下一行说同样买这么多省多少钱。
- 最后一个数字还没打完时不下结论（打 1 升，先按 1 那一下会算错人），按「看谁划算」或者点一下单位才说；改已经有答案的数字时跟着变，停 0.6 秒才换结论。
- 价签上的数字点了就打，旧数字标着底色，新数字直接替换；⌫ 长按清空；`.99` 一下补零头；`×` 是多件装（12 × 355 毫升）。点单位就是「每一个这种单位」（$12.99 点磅 = 每磅），克和毫升除外。
- 货币跟着每个价签走，两种钱按当天汇率换；没有汇率时所有价签一起换货币。
- 差不到 0.5% 算一样；便宜百分之几向下取整；更大更贵的那个赢了，要说「用掉几成以上才真的省」。
- 「每 100 克」那行点一下换单位（磅、斤、公斤）。
- 30 分钟内回来，货架还是原样；更久就收进「最近比过的」（最多 5 次，只在手机里）。
- 拍价签算 AI 次数（[membership.md](../membership.md)，和别的 AI 功能合起来每天 3 次）；照片不存，读完就丢；没读出价签不算次数。一张照片最多读 4 个。
- 页面是亮的（奶油色墙、琥珀色货架），是全站「只有夜色」的又一个例外，写在 `docs/DESIGN.md`。
- 斤按中国大陆的 500 克算。

## 测试和看图

- `npx tsx tests/price.test.ts`（键盘、货架、算法、话术）、`tests/tools.test.ts`（换算）、`npx tsx --import ./tests/support/cloudflare.mjs tests/ai-tag.test.ts`（读照片的服务器），CI 都跑。
- 截图和 axe：七张 `price-*`（`tests/visual/screens.spec.ts`）；CI 开着「减少动态效果」，画布直接是最后的样子。
- 真 iPhone：PR 加 `ios-look` 标签，场景在 `scripts/ios_scenes.mjs` 的 `price-*`。
- 本机也能用 Safari 的内核看：`npx playwright install webkit`，再用 `devices["iPhone 15"]` 打开（2026-12-22 用它找到了空价签点不动、弹层多一圈线、下拉框长得不一样三处，都修了）。
- 本机读照片不花钱：`site/worker/.dev.vars` 写 `DEV_FAKE_TAG=1`，前端用 `VITE_ROOMS_URL` 指到本机服务器。

## 还剩什么

- 拍价签和别的 AI 功能共用每天 3 次，逛一次超市就用完了。建议单独给每天 20 次（等 Steve 定，花钱的事）。
- 记价本：记住每样东西的好价钱，下次看到就知道是不是真便宜（下一步的想法，没做）。

## 交给别的对话

- 生活小工具：#1966（世界时间和汇率重做）合并以后，工具页上「哪个更划算」的卡片可以加「新」到 2027-01-21（`ToolsTab.tsx` 正被 #1966 改，这边就没动）。
- muse：小红书的包要重新打、重新上传（画面全换了）。
- 全站设计：Safari 里点开共用弹层（`src/ui/Sheet.tsx`）时，焦点落在最上面的拉手上，Safari 会给它画一圈线（Chrome 不画）。哪个更划算在 `price.css` 里自己改成了把手变深；要不要全站一起改由那边定。
- 约时间：`/when` 的页面已经是亮的，主站打开它时那块过场板（`site/src/lib/launch.ts`）还是夜色，可以像 price 那样换成亮的。

## 历史

- 2026-12-22 #1920 上线后在 changle.ca 走过一遍：两页、分享图、中英文、从工具页进出都对；拍价签用三张做出来的货架照片真读了三次（每次约 1 秒）：12×355 毫升、$3.99/lb（旁边还印着每公斤价和原价）、2/$11.00（旁边印着会员价）全读对，第四次按规矩说今天用完了。苹果模拟器（`ios-look`）那天排队太长没跑成，用 Safari 的内核（WebKit 27.2，iPhone 15 的尺寸）看过。
- 2026-12-22 大升级（#1920）：货架版。以前的问题：最常问的「哪个划算」折在最底下，一页 27 个能点的东西，比两样要填 8 格、手机键盘挡住半屏，没有一句话的结论。
- 2026-11-26、27：每一格都能输入（#891）；最多 6 个包装、多件装（#892）；按个数比（#893）；每多少单位（#894）；最近比过的（#895）。
- 2026-11-11：两个包装哪个划算。更早的在 tools.md。
