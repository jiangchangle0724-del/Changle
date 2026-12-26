# 演示视频

三段手机竖屏的演示视频（1080×1920，30 帧），给一对一带商家和小红书用，开店页（`/tuan/sell`）上放的也是它们：

| 文件 | 讲什么 | 长度 |
| --- | --- | --- |
| `一分钟开团.mp4` | 商家把群里的接龙贴进来，照片一次选好，截单和取货也读好了，开始接单；发朋友圈的九张图一起画好 | 约 21 秒 |
| `卖出第一单.mp4` | 顾客点开链接下单、下单成功；商家首页自己刷新，第一单的庆祝和店铺海报 | 约 22 秒 |
| `收款对账.mp4` | 贴进银行的到账邮件，对一对，对上的自己打勾（带成交声），一起标记已收款 | 约 16 秒 |

## 怎么重拍

```sh
npm run build           # (wrangler dev 自己也会打包)
npm run demo -- dry     # 先走一遍：不录、不编码，每一段最后一眼存成 out/dry-*.jpg，一两分钟；页面改了，哪一步走不通马上知道
npm run demo            # 中文版，约 4 分钟；本机有 Chrome、没下 Playwright 的浏览器时：PW_CHROME=1 npm run demo
npm run demo -- en      # 英文版：open-a-group-buy.mp4、first-sale.mp4、match-payments.mp4（`-- dry en` 也行）
```

要本机有 `ffmpeg`。拍好的在 `demo/out/`（不进仓库）。

- 店（阿梅的家常菜）、顾客、银行邮件都是编的；账号是 `rooms/worker.ts` 里两个编的（example.com）。
- 商品照片是 Codex 画的（`photos/`，#1492；另外几道菜和店铺封面用示例店的，`src/client/demo/`）。
- 每次从空的数据库开始（`demo/.state`，不进仓库），按 A 开团 → C 第一单 → B 收款的顺序拍，后一段用前一段留下的东西。
- 手机打开的是 `http://changle.ca`，浏览器把它指到本机的服务，所以链接和海报上写的是 changle.ca。什么都不会发到线上。
- 怎么拍的（`film.mjs`）：页面的时钟停住，一帧一帧往前走（定时器用 Playwright 的 clock，CSS 和 Web Animations 手动走），每帧截 JPEG 送进 ffmpeg，叠上背景、手机外框和这一段的字幕。点按的地方有一个圆圈。声音是页面本来会响的那几声（收款的成交声、新订单的叮），照 `src/client/ui/ding.tsx` 合成。
- 按钮和标题上的字是从 `src/client/i18n*.ts` 里读的（`say`），改了字不用改脚本；店、商品、顾客的字在 `videos.mjs` 开头的 `D` 里，中英各一份。改了页面以后重拍，多半要改的是找按钮和输入框的写法，跟 e2e 测试一样。

## 放到开店页上

页上放的是小一号的（720×1280，一兆左右），文件在 `src/client/media/`，每段中英各一份，加一张播放前看到的图：

```sh
npm run demo -- small      # 把 out/ 里拍好的做成小的，连图一起放进 src/client/media/（英文：-- small en）
```

播放前看到的是哪一眼，写在 `videos.mjs` 的 `STILLS`；长度写在 `ui/Sell.tsx` 的 `FILMS` 里。

「发朋友圈的图」那张（`media/post-zh.jpg`、`post-en.jpg`）是示例店「阿婆私房菜」真的九张图拼在一起：线上打开 `/tuan/my/shop?look=demo-granny`，点「发朋友圈」，九张存下来，拼成 1000×1000。中间的码扫得开。
