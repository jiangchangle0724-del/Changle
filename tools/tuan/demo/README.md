# 演示视频

三段手机竖屏的演示视频（1080×1920，30 帧），给一对一带商家和小红书用：

| 文件 | 讲什么 | 长度 |
| --- | --- | --- |
| `开团三步.mp4` | 商家从零开一个团：商品（带照片）、截单和取货、看一眼开始接单，发到群里和海报 | 约 34 秒 |
| `卖出第一单.mp4` | 顾客点开链接下单、下单成功；商家首页自己刷新，第一单的庆祝和店铺海报 | 约 21 秒 |
| `收款对账.mp4` | 贴进银行的到账邮件，对一对，对上的自己打勾（带成交声），一起标记已收款 | 约 16 秒 |

## 怎么重拍

```sh
npm run build        # (wrangler dev 自己也会打包)
npm run demo         # 中文版；本机有 Chrome、没下 Playwright 的浏览器时：PW_CHROME=1 npm run demo
npm run demo -- en   # 英文版：open-a-group-buy.mp4、first-sale.mp4、match-payments.mp4
```

要本机有 `ffmpeg`。拍好的在 `demo/out/`（不进仓库），大约 7 分钟。

- 店（阿梅家的饺子）、顾客、银行邮件都是编的；账号是 `rooms/worker.ts` 里两个编的（example.com）。
- 商品照片是 Codex 画的（`photos/`，#1492），只用在演示里。
- 每次从空的数据库开始（`demo/.state`，不进仓库），按 A 开团 → C 第一单 → B 收款的顺序拍，后一段用前一段留下的东西。
- 手机打开的是 `http://changle.ca`，浏览器把它指到本机的服务，所以链接和海报上写的是 changle.ca。
- 怎么拍的（`film.mjs`）：页面的时钟停住，一帧一帧往前走（定时器用 Playwright 的 clock，CSS 和 Web Animations 手动走），每帧截 JPEG 送进 ffmpeg，叠上背景、手机外框和这一段的字幕。点按的地方有一个圆圈。声音是页面本来会响的那几声（收款的成交声、新订单的叮），照 `src/client/ui/ding.tsx` 合成。
- 按钮和标题上的字是从 `src/client/i18n.ts`、`i18n-my.ts` 里读的（`say`），改了字不用改脚本；店、商品、顾客的字在 `videos.mjs` 开头的 `D` 里，中英各一份。改了页面以后重拍，多半要改的是找按钮和输入框的写法，跟 e2e 测试一样。
