# 平台 · 账号与头像（accounts）

对话名「平台 · 账号与头像」。网址 changle.ca/me、/me/friends、/u/<id>、/chat/<id>、/admin。档案建于 2026-11-02，从仓库里的文档和提交记录整理；以后由这个对话维护。

## 它是什么

可选的账号：邮箱验证码登录、「我的」（公仔、好友、最近的局、玩具架）、好友和聊天、游戏记录，以及站长后台（踢人、拉黑、全站暂停、审剧本和一本正经的卡片）。每个登录的人有一个「公仔」（My Mini）：骰子团子的表亲，点图换装、会 25 个动作、是他在每一桌的头像（changle.ca/me/toy，不登录也能先捏）。另外，房间服务器代别的 changle.ca Worker 发信的入口也在这里（跟一单的新订单通知是第一个用它的）。以前的写实 3D 小人（changle.ca/me/figure）2026-12-22 起由公仔代替：页面还在，没有入口，文件等 Steve 说删再删。

## 文件

- 画面：`site/src/account/`（登录和注册 `SignIn.tsx`、「我的」`MePage.tsx`、别人的页 `UserPage.tsx`、好友页 `Friends.tsx`、聊天 `ChatPage.tsx`、AI 头像编辑器 `avatar/`、后台 `AdminPage.tsx`（最上面那块和五页）、`AdminPeople.tsx`（人和桌）、`AdminEvents.tsx`（数据）、`AdminScenes.tsx`；`AdminCards.tsx` 是一本正经那个对话的）。「我的」的零件在 `account/me/`：舞台 `ToyHero.tsx`、还没有公仔时的 `InviteHero.tsx`、好友一排 `FriendsRow.tsx`、加好友和名片 `AddFriend.tsx` + `card.ts`、最近的局 `Nights.tsx` + `nights.ts`（按晚分组，纯函数）、合照 `photo.ts`、名片和合照的「存、发」`Handover.tsx`、玩具架 `Cabinet.tsx`、编辑资料 `EditProfile.tsx`、账号与安全 `Safety.tsx`；样式 `styles/me.css`
- 公仔：`site/src/shared/toy.ts`（有哪些零件、`Toy` 这个样子、`checkToy`、`randomToy`，页面和服务器共用）；`site/src/account/toy/`（换装页 `ToyMaker.tsx`、React 的壳 `Toy3D.tsx`、舞台 `stage.ts`、动作 `moves.ts` 和不穿身体的 `rig.ts`、画脸 `face.ts`、头像图 `pictures.ts`、坐在桌边的那一张 `seat.ts`（十二种表情一张图，格子的规矩在 `src/shared/seat.ts`）、聊天贴纸 `Sticker.tsx` `StickerTray.tsx`，后台画小图的 `studio.ts`、会动的那一张 `theatre.ts`）；零件 `site/public/models/toy/` 由 `site/scripts/toy/` 算出来（怎么加一样东西看那里的 README）；服务器 `site/worker/toys.ts`（表 `toys`）；坐在联机的桌边：`site/src/online/table/`（`Sitter.tsx` 有公仔的画公仔、没有的画团子，`Mini.tsx`，`moods.ts` 把图抠成透明的），图在 `/figure/<id>/seat`
- 以前的写实 3D 小人（没有入口了，等 Steve 说删）：`site/src/account/figure/`（页面 `FigurePage.tsx`，动作和捏脸两页；React 的壳 `Figure3D.tsx`；three.js 的那一块 `FigureStage.ts`，和它一起懒加载的道具 `props.ts`、冒出来的东西 `fx.ts`；动作表和每个动作的表情 `moves.ts`；捏脸的滑杆、肤色、发型、存在手机上的那几十个数字 `look.ts`）、模型 `site/public/models/figure/`（男女各一个主文件，别的发型一款一个文件在 `hair/` 里，都 gzip 过，页面自己解压；来历和许可在 `LICENSES.md`）；`Figure3D.tsx` 借用打碟的 `party/dj/robot3d.ts` 里的 `glOf()`（有没有图形芯片）和 `ratioFor()`，没改那个文件
- 编动作：`site/src/account/figure/pose/`（`keys.ts` 写关键姿势，`anim.ts` 插值采样，`rig.ts` 解到骨头上，手和胳膊不穿身体）；页面拿到身体后现解，`body.ts` 从模型量出骨架和身体的形状，身材滑杆一动把骨架挪过去；`shape.ts` 在 CPU 上混滑杆的形状
- 别的眼睛颜色：`site/public/models/figure/eyes/<颜色>.webp`（一张 4 KB，选了才下载）
- 小人长什么样（`Look`，几十个数字）：`site/src/shared/figureLook.ts`（滑杆、颜色、发型的表，`checkLook` 检查，页面和服务器共用）；手机上存 `look.ts`（localStorage `figure.look`），账号上存 `useLookSync.ts` 和 hub 的 `looks` 表
- 做模型：`site/scripts/figure/`（自己的 package.json；`human.mjs` 把 MakeHuman 的人做成我们的小人，`build.mjs` 做出所有文件，`look.py`、`play.py` 看效果；要下载的两样素材和怎么用见那里的 README）
- 服务器：`site/worker/hub.ts` 里的账号、好友、聊天、记录、后台部分（3D 小人的样子：`looks` 表和 `GET`、`PUT /api/me/look`）；画头像 `site/worker/draw.ts`；代发信的入口 `site/worker/mail.ts`（具名入口 `Mail`）和它的规矩 `site/worker/notice.ts`
- 删号等 7 天：`site/worker/deleteWait.ts`，画面 `site/src/account/DeletePending.tsx`（/me 上的红框）和 `EmailCancelPage.tsx`（`what="delete"`，路由 `deleteCancel`）
- 主站挡人告诉 MoneyLens（第 5 件）：`site/worker/goneNotices.ts` 的 `noteHeld`（表 `money_held`），hub 的 `held()`
- 清空保险库发信（第 6 件）：`site/worker/eraseMail.ts`（表 `erase_mails`），hub 的 `mailErase` 和 `eraseNote`，入口 `handoff.ts` 的 `mailErase`
- 本地替身：`site/scripts/fake_mail.mjs`（假的 Resend）、`site/scripts/mail_door/`（绑着 Mail 入口的替身 Worker，只给检查用）
- Cloudflare 里的钥匙（只写名字）：`RESEND_API_KEY`（登录邮件和代发的信）、`GEMINI_API_KEY`（头像）
- 共用文件里我们的几行：`site/worker/index.ts` 的 `export { Mail }`；`.github/workflows/site.yml` 的 `tests/mail.test.ts`、`tests/figure.test.ts` 两行；`HANDOFF.md` 房间服务器那一行和 Settings 表里的 `DEV_MAIL_URL`；`site/src/router.ts` 和 `App.tsx` 里 `/me/toy`、`/me/figure` 的几行；`_headers` 里 `/models/toy/*`

- 登录和注册（2026-12-22，全站设计的对话做的）：单独一页 `/signin?next=`（`SignInPage.tsx`），和弹出来的 `SignIn.tsx` 共用步骤 `SignInSteps`；注册那一步 `SignUpForm.tsx`，年龄、性别、生日 `AboutYou.tsx`，会员有什么 `MemberPerks.tsx`；去 Google 和回来 `google.ts`；服务器 `site/worker/googleIn.ts`（表 `google_ids`、`google_codes`）和入口 `site/worker/signIn.ts`（`SignIn`）；两边共用 `site/src/shared/profile.ts`（年龄段、生日）和 `doors.ts`（工具的门）
- 站长后台的锁（通行密钥，2026-12-22）：`site/worker/passkeys.ts`、`site/src/account/passkey.ts`、`AdminSecurity.tsx`；`/api/me` 的 `owner` 是「这是站长的账号」，`master` 是「而且这部手机上开着权限」；测试 `tests/passkeys.test.ts`
- 隐私说明和使用规则：`LegalPage.tsx`（`/privacy`、`/terms`），中英文的白话版；律师看过的正式版来了就换掉

## 先读

- `HANDOFF.md` 的「Settings」
- `site/worker/notice.ts` 开头：别的 Worker 发信要给什么、拿回什么
- 跟一单的档案 `docs/briefs/tuan.md`「交给别的对话」：它靠 `GET /api/me` 回的 `user.id`、`user.email`、`user.name`、`user.master` 和没登录时的 401 认商家。改这几样之前先说一声。

## 测试

- `npx tsx tests/mail.test.ts`：代发信的规矩（CI 里也跑）
- `npx tsx tests/delete-wait.test.ts`：删号等 7 天的规矩；hub 里的那部分在 `tests/hub.test.ts`（都在 CI 里跑）
- `npx tsx tests/calls.test.ts`：什么算叫好友；`npx tsx tests/toy.test.ts`：公仔的零件都在、每个动作手不穿头和身体、存的样子查得住；`npx tsx tests/nights.test.ts`：按晚分组（都在 CI 里跑）；坐在桌边的公仔：`tests/hub.test.ts` 里存取那几条，截图 `table-toys`（三个编的公仔 `tests/fixtures/seats/`）
- `npx tsx tests/figure.test.ts`：以前的写实小人，每个动作在男女两个身体上现解一遍，手和胳膊进身体最多 2.5 厘米（CI 里也跑）
- `npx tsx tests/draw.test.ts`、`npx tsx tests/cutout.test.ts`：头像的提示词和抠图
- `npx tsx --import ./tests/support/cloudflare.mjs tests/google-in.test.ts`：Google 登录、年龄和生日、生日月的会员、工具的门；`tests/passkeys.test.ts`：站长后台的锁（都在 CI 里跑）
- 手机尺寸的浏览器（要房间服务器和网站都在跑，`site/README.md`「自己跑起来」；Python 的几个注册那几步都在 `scripts/sign_up.py`）：`npx tsx scripts/account_check.ts`（两部手机：不登录捏公仔再注册、名片的二维码、扫码加好友、聊天和贴纸、合照、换脸、屏蔽、删号，三十多条，带截图）、`python3 scripts/admin_check.py`（后台：踢人、拉黑、暂停、画头像只给会员、保持登录）、`python3 scripts/perk_check.py`（许愿的奖励）、`python3 scripts/stage_check.py`（头像上猜歌名的台）
- `python3 scripts/mail_door_check.py`：代发信从头到尾（怎么跑在它开头）
- `python3 scripts/figure_check.py`：3D 小人的小样，83 条（最后几条要房间服务器：存进账号、另一部手机登录拿到）（要网站的开发服务器，`VITE_ROOMS_URL=ws://127.0.0.1:8787 npm run dev`；最后一步站长的入口要房间服务器，不开它页面会报连不上的错，最后一条就不过）。这台机器没有图形芯片，脚本用 `window.__figAnyGl`（只在开发构建里认）让页面照画；`__figSeek`、`__figCam`、`__figHeld`、`__figFloaters`、`__figFlashes`、`__figFace`、`__figBlinks`、`__figView`、`__figHair`、`__figSex`、`__figSkin`、`__figShapeSum` 也只在开发构建里有
- 这几个浏览器脚本最后都有一条「页面里没有抛出错误」：页面报了错（哪怕被「这里出了点问题」接住了）就算失败。

## 定过的事

- 不登录也能玩所有游戏。
- 登录一次保持五年；Safari 一周不用会清本地存储，所以登录也放在只发给 `/api/auth` 的 cookie 里。
- AI 头像：以前每人每月一张，12-22 起只给会员（见下）。
- 许的愿上线后，许愿的人得到金色头像框和限量服饰。
- 本地不发邮件：`site/worker/.dev.vars` 里写 `DEV_SHOW_CODES=1`；画头像不用钥匙：`DEV_FAKE_DRAW=1`；要看发出去的信：跑 `node scripts/fake_mail.mjs`，写 `DEV_MAIL_URL=http://127.0.0.1:8791/emails`。
- 2026-12-22 Steve 说「用最新的模型对这个小程序进行完整的扫描，找出问题以及可以优化的地方，进行迭代大升级……设计美观，触摸交互，用户体验，是否使用简单轻松易懂……我希望这是你见过世面的最惊艳的产品」。扫完最大的问题是写实小人（像真人又不像，和首页的玩具不是一家），其次是「我的」只有一串一样的记录、没有好友可加、注册要填手机号。这个对话定的：
  - 每个人是一个「公仔」（英文 My Mini），不是一张脸。只点图，没有滑杆；摇骰子换一整身；点它、拨它会有反应，连点三下演一个动作；转太快会晕。
  - 公仔是登录后的头像：保存时手机画三张图（圆的、整个的、抠好的），走以前动漫头像那几条路，所以各游戏的舞台不用改就看得到。照片、动漫、只写名字还能选，在「编辑资料」里一点就换，换掉的都留着。
  - 注册照 Steve 12-21 定的来（昵称、年龄、性别，生日选填；见下面那一条）。手机号、城市、简介注册时不问，在「编辑资料」里选填；编辑资料分两截：主页上看得到的，和「只有你自己看得到」的（年龄、生日、手机号）。
  - 「我的」从上到下：公仔和名字、名片和换装、好友一排（谁发了消息谁在前）、最近的局（一晚一张票，点开看每局）、玩具架（每个游戏一个玩具，玩过才亮）、一张清单（会员、设置、账号与安全、打赏、后台）。退出登录、删号这些收进「账号与安全」。
  - 加好友只有一个地方：名片（自己的公仔加二维码，可扫可发）、刚同桌过的人、输好友码。名片的链接是 `changle.ca/u/<id>?from=friend`，没登录的人打开看得到名字和公仔。
  - 一晚的合照：「最近的局」点开就能拍，那一晚同桌、有账号的人的公仔和自己站一起（屏蔽了的不出现），没账号的客人是一颗写着名字的骰子团子，矮的站前排；手机上画好，不经过服务器，二维码是 `?from=poster`。
  - 聊天贴纸：自己的公仔演 25 个动作里的一个。发出去的是一行字 `[toy:动作:样子]`，所以贴纸永远是发的那天的打扮；刚发、刚收到的演一遍，别的是静止的图；老版本的页面看到的就是那行字。
  - 联机的桌边也是公仔：有公仔又正用它当头像的人，坐在转桌边的就是他的公仔（上半身，会眨眼、左右看、举手欢呼、挥手、被拍晕、趴着睡），大厅、电视、门口、上菜那一下、喊话、今晚战绩和战绩图、放烟花和它的图、投到电视都一样；喊「干杯」举起一大杯，「喝」闭着眼喝，「哈哈」捧着肚子笑，「好」比心，干杯和跨年的烟花下面全桌举杯（12-22 加的四格；以前画的只有三排，主人下次打开「我的」会自己重画，在那之前用老表情）；联机游戏里也是（尤克牌四把椅子和战报、神回复和我从来没有的那一排人、最佳称号的台上和得奖卡、大屏上所有的脸）。自己画人的几个游戏还没跟上：国王游戏的大殿、谁是卧底、额头便利贴、流氓十三张、木头人的舞厅。没登录的、用照片或动漫的还是骰子团子，颜色和主人的皇冠照旧。桌上不下 3D：保存公仔时手机画好十二个表情拼成一张 JPEG（Safari 只会存这一种小图，下半张是黑白的抠图），约 120 KB 一个人。以前存的公仔，本人打开一次「我的」就补上。
  - 叫好友来坐（`online/table/CallFriends.tsx`）：在桌上，自己一个人时的桌子下面和「叫人」里有一排好友，点一下就叫。叫就是发一条只写着 `[table:桌号]` 的聊天（`src/shared/calls.ts`），聊天里是一张卡片（`TableCall.tsx`：现在谁在、去坐、散了没有）；对方只要开着这个网站，不管在哪一页，上面掉下来一条「谁叫你去坐」（`Called.tsx`，25 秒），点「去坐」直接用账号的名字坐下，不再问。聊天里也能叫：自己有一桌开着时输入框上面多一个「叫 TA 来」。同一个好友十分钟最多叫三次（服务器管），点了 × 的那桌不再弹。网站关着的人收不到，要等做了推送（见「还剩什么」）。
  - AI 画动漫头像只给会员（Steve 12-22：「所有 AI 做的都是 VIP 才有的功能」；别的 AI 功能由「命运转盘」那个对话改）。会员一个月最多 20 张，防的是费用；站长和管理员不限。许的愿上线了的人也能画，因为答应过他们限量服饰。以前画好的那张一直是自己的，随时能换回去。
  - 后台分成五页（以前十几块排成一长条）：现在、数据、内容、会员、设置，网址 `/admin?desk=`；电脑上在左边一列。最上面是全站的开关和四个数，下面「等你处理」只列真要他做的（等审的剧本、被报的卡、等着的删号和换邮箱、后台没上锁、付款还没开），点了就到那一块；数在 `/admin/overview` 的 `todo` 里。踢出、拉黑不再摆在每一行上，点人才出来，各写着会怎样。新加一块就放到它该在的那一页，要他处理的就给 `todo` 加一个数。
  - 库里 `users.av`（头像图的编号）只涨不回头：不用头像时变成负的，不会再撞上手机里存着的旧图。
- 2026-11-13 Steve 定的（跟一单的档案）：订单邮件由房间服务器代发，新 Worker 上不再放钥匙。
- 2026-11-13 Steve 定的：头像「画成」的第三个选项就叫「中性」（10-30 他写的是「双性别」，今天确认用「中性」）；屏蔽要能解除，做成好友页里的「已屏蔽」名单。
- 2026-11-13 Steve 提的 3D 小人（原话：生成 3D 版本的人的模型，要更真实拟人一些，人物会动，可以摆酷、照相、睡觉、挥刀……再多设计一些动作，玩家可以自己选；最后还能捏脸；这样在 DJ、跳舞、戏精里能有更完美的呈现）。当天给他讲了三条路（自己用 three.js 建并捏脸、AI 把现有头像转 3D、现成网页捏人服务已基本没了），他定「先做小样」。小样的规矩：不花钱、不开 R2、首页不碰（three.js 只在这一页懒加载）、模型 1 MB 以内。
- 3D 小人小样的取舍（这个对话定的）：替身人模用 Ready Player Me 的样例男模加他们动作库的 17 段动作（许可只许配 RPM 的人模，不能挪到别的模型上，详见 `LICENSES.md`）；走路、跑步把髋骨的位移去掉，原地动；慢动作的关键帧减半（每秒 15 帧，中间插值），快的（跳舞、蹦迪、跑、走）保持 30；旋转量化成 16 位、meshopt 压缩；衣服上的 RPM 标志抹掉了。页面上的动作名是我起的中英文（站着、挥手、敬礼、鼓掌、点赞、欢呼、鞠躬、摊手、思考、眺望、秀肌肉、伸懒腰、看表、跳舞、蹦迪、走路、跑步）。
- 2026-11-14 Steve 看完小样回「可以」。按「效果和流畅度行」往下做：他点名的摆酷、照相、睡觉、挥刀和我加的干杯、比心、打碟、大哭、抱拳，都是这个对话自己编的（`site/scripts/figure/moves.mjs`），不用别人的动作，所以不管以后走哪条路、换什么人模，只要骨头名是 Mixamo 那套（Hips、Spine、LeftArm……，AI 转 3D 的自动绑骨也是这套）都能用。这个对话定的：
  - 动作写成关键姿势（手、脚、身子、视线），`rig.mjs` 解到骨头上：两节骨头的伸手（IK）、肘和膝的朝向、手心手指的朝向、十种手型、前臂分走一半手腕的扭转；姿势之间按缓动插值，叠呼吸和抽泣。
  - 照相是自拍（举手机、比耶，然后一手叉腰，两次闪光，最后低头看照片）；睡觉先打哈欠伸懒腰、蹲下、侧身倒下，再蜷着睡，头枕在手上，冒 Zzz；挥刀是双手握刀、举到右肩、斜劈、收势，有刀光；干杯是举杯、碰杯、喝、擦嘴；比心是头顶比大心左右晃，冒爱心；打碟戴耳机、一手按耳机一手搓碟、踩点点头，冒音符；大哭是两个拳头揉眼睛、仰天大哭，眼泪往两边飞；抱拳是右拳左掌、拱两下、鞠躬。英文名：Cool、Selfie、Sleep、Sword、Cheers、Heart、DJ、Cry、Fist salute。
  - 道具（刀、粉色手机、啤酒、墨镜、耳机）用代码拼的简单形状，挂在模型里的三个空节点上（两手手心、头），换动作时长出来、缩回去；Zzz、爱心、音符、眼泪是画出来的小贴片，颜色取设计 tokens。
  - 页面上动作分两组：「我们编的」9 个在前，「借来的，以后换掉」17 个在后。默认还是站着。
  - 模型 gzip 后放上去（`figure.glb.gz`）：Cloudflare 不压 .glb，而模型里一半是动作的 JSON，压完 858 KB 变 331 KB，比原来的 687 KB 还小。页面用浏览器自带的 DecompressionStream 解压，旧 Safari 用 three.js 自带的 fflate。
- 2026-11-14 Steve 选了捏脸的第 1 条路（原话「1」）：自己建，用 MakeHuman 免费的写实人模（CC0），滑杆捏脸型、眼睛、鼻子、嘴、肤色、发型，不花钱，每人只存几十个数字，不开 R2。这个对话定的：
  - 人模男女各一个（年轻成人、普通身材），玩家在「捏脸」里选「男 / 女」。默认的脸偏东亚一点（MakeHuman 的亚洲 0.6、欧洲 0.3、非洲 0.1 混合，女的眼睛稍大、鼻子稍窄、下巴稍尖，男的脸稍方）；页面上没有任何按种族分的选项，像谁靠自己捏。
  - 穿的：男的白 T 恤牛仔裤蓝运动鞋，女的蓝 T 恤牛仔裤白运动鞋；T 恤上 MakeHuman 的标志抹掉了。衣服先不能换。
  - 30 根滑杆分四组：脸型 11（脸宽、脸长、圆脸、方脸、瓜子脸、颧骨、脸颊、下巴宽、下巴长、下巴前翘、耳朵）、眼睛 8（大小、眼距、高低、眼角、眼皮、睁大、眉毛高低、眉毛角度）、鼻子 6（宽窄、长短、鼻梁高、驼峰、鼻翼、鼻尖）、嘴 5（宽窄、上唇、下唇、高低、嘴角）。肤色 9 种，发型 11 款（10 款头发加寸头），发色 11 种（7 种自然色加酒红、粉、蓝、紫）。还有「随机」和「还原」。
  - 捏脸时小人站着，镜头推到脸上（选发型时退到头和肩膀），先转回正面；手机上小人停在屏幕上方，滑杆在下面滚。
  - 先存在这台手机上（localStorage 的 `figure.look`），没进账号；等小人进游戏时再存到账号里。
  - 发型除了每个人自己那款，别的点了才下载（每款 70 到 240 KB），主文件男 562 KB、女 546 KB，都在 1 MB 以内。
  - 小人会眨眼，每个动作带表情：照相、干杯、比心笑，挥刀皱眉，大哭八字眉、嘴角下垂，睡觉闭眼。表情是 MakeHuman 的表情单元。
  - 借来的 17 个 Ready Player Me 动作和替身人模都拿掉了（许可只许配他们的人模）。站着也换成自己编的（呼吸、重心左右换、看看四周）。
- 2026-11-14 Steve 看了捏脸版说「动作上还可以优化很多，比如 sleep 的时候手会穿过身体，不符合真实的物理逻辑，继续优化，补常用动作、存进账号、衣服或眼睛颜色、身材高矮胖瘦」。这个对话定的：
  - 动作不再做进模型文件，页面拿到身体后现解（`site/src/account/figure/pose/`）：一段几毫秒到两百毫秒，打开页面后在后台每帧解 3 毫秒，点到还没解的就当场解。这样身体一变（高矮胖瘦），动作跟着这个身体走。
  - 不穿身体：身体按骨头量成几段椭圆柱（髋、肚子、肋、胸、脖子、大小腿、上臂前臂）和头的椭球；手、手腕、前臂、手肘、上臂各放一个小球，碰到了先把手肘绕着肩到手腕的轴转开，转不开再把手往外推，也不进地板。CI 里每个动作在男女两个身体上都解一遍，进身体超过 2.5 厘米就不过（这些形状比皮肤稍胖，一两厘米算贴着）。
  - 衣服的权重改成跟最近的皮肤走、再抹匀（以前 T 恤肩膀一抬就裂开），袖子下面的皮肤删掉（以前胳膊一动就从袖子里戳出来）。
  - 补了 11 个动作：挥手、鼓掌、点赞（眨一只眼）、欢呼、跳舞（冒音符）、晕倒（晃两下倒下，再躺着，闭眼）、鞠躬、敬礼、叉腰、摊手、思考，一共 21 个。英文 Wave、Clap、Thumbs up、Cheer、Dance、Faint、Bow、Salute、Hands on hips、Shrug、Think。摆酷的抱胳膊、睡觉、挥刀重编过：胳膊不再插进胸口，睡觉时下面那只手放在身前地上，挥刀举起时从身前绕过去。
  - 身材 3 根滑杆：身高（最多矮或高约 12%）、胖瘦、肌肉，用 MakeHuman 年轻成人的 macro target。骨架跟着挪（滑杆一停就挪，动作重解），镜头不跟着拉远，所以高矮看得出来（为此全身的镜头留了最高那档的空，默认的小人比以前小 6%）。「随机」只换脸、肤色、眼睛和头发，不动身材和衣服。
  - 衣服颜色：上衣 12 种（白、蓝、黑、灰、藏青、红、粉、黄、绿、卡其、紫、橙），裤子 6 种（牛仔蓝、深蓝、黑、灰、卡其、白），衣服贴图做成灰的再上色，第一种是原来的颜色。眼睛 7 种（深棕、浅棕、灰、蓝、蓝绿、绿、紫），MakeHuman 自己的眼睛贴图。
  - 捏脸分 7 块，两行：脸型、眼睛（下面是眼睛颜色）、鼻子、嘴、发型、身材（下面是肤色）、衣服（上衣、裤子）。身材和衣服看全身。换男女时身材、肤色、发色、眼睛、裤子都带过去，上衣回到那个身体自己的（男白女蓝）。
  - 存进账号：登录了，小人存在账号上（`looks` 表，一个账号一行 JSON，`src/shared/figureLook.ts` 的 `checkLook` 检查，最长 4000 字，一小时最多存 300 次；删账号时一起删）。打开页面先从账号取，账号上的为准（换手机登录就是你的小人）；账号上还没有，或者取的时候你已经改了，就把手机上的存上去。之后每次改完 1.2 秒存一次，关页面时没存的那次也发出去。没登录只存在手机上，捏脸下面一行字说存在哪，没登录的旁边有「登录」。
  - 各种身材都不穿身体：CI 里每个动作在 10 种身材上解（高、矮、胖、瘦、壮、软，和高胖壮、矮胖软、高瘦），都在 2.5 厘米以内。为此改了三处：身体各段按它那些点的长度量（以前胖的人胸口那段的圆头一直伸到下巴）；写在胸、髋、头上的点也按身体大小缩放；手臂卡在身体里时再找一圈（手肘绕一整圈，手往外、往前、往上挪一点），挑最浅的、离写的最近的、和上一帧最接近的。鞠躬的手改成写在大腿上。
- 2026-11-13 代发信入口的规矩，这个对话定的，Steve 可以改（都在 `site/worker/notice.ts` 和 `hub.ts` 的 `notice()`，改起来都小）：
  - 只有具名入口 `Mail`（`WorkerEntrypoint`），从 Service Binding 调 `env.MAIL.send(notice)`。rooms.changle.ca 上没有对应的地址。
  - 给什么：`{ app, to, subject, text, link?, lang }`。`app` 先只认 `"tuan"`；`to` 必须是 changle.ca 注册过、没被拉黑的账号的登录邮箱，别人一律不发；标题一行、120 字以内；正文纯文字 2000 字以内，换行保留；链接只能是 https://changle.ca 下面的（本地跑可以是 localhost）；`lang` 是 zh 或 en。
  - 拿回什么，只有三种：`{ status: "sent" }`、`{ status: "full" }`（今天满了，当天别再试）、`{ status: "failed", why }`（why 是 app、to、subject、text、link、lang、no-mail、mail、down 之一，给调用方记日志用）。
  - 每天的上限按 app 算，UTC 日：跟一单 60 封（Resend 免费版一天 100 封，剩下的留给登录验证码）。计数存在 hub 的 `mails` 表里，服务器重启也不清零；先计数再发，没发成就退回。
  - 信的样子和验证码邮件同一个框：正文、一个「打开 / Open」按钮带链接、一句「由 changle.ca 代「跟一单」发出」。发信人还是 `MAIL_FROM`。
  - 代发的信和验证码走同一个 `deliver()`；没有 `RESEND_API_KEY` 时回 failed / no-mail（本地没钥匙就用 `DEV_MAIL_URL`）。

- 2026-12-21 Steve 定的登录和注册（全站设计的对话做）：先用 Google 登录，邮箱验证码留着（微信、小红书里打不开 Google，那里只出邮箱）；注册要昵称、年龄、性别，年龄和性别都有「不想说」；生日选填，填过不能改，生日那个月送一个月会员；手机号和城市、简介以后再填。这个对话定的：
  - 年龄问的是年龄段，不是生日那年；有「19 岁以上」的确认。
  - 同一个网络一天最多注册 60 个新账号；生日会员一个邮箱一年一次（删号重来也算，留的是看不出邮箱的记号，过了年就清）。
  - Google 帮人认账号的规矩：以前绑过的 Google 账号优先；不然看邮箱，而且只有 gmail.com 才算数，别的邮箱（公司的也是，员工走了邮箱会给下一个人）先往那个邮箱发一次验证码，以后就不用了。一个账号只绑一个 Google 账号，一个 Google 账号只开一个账号，都不会悄悄换。换邮箱、点「退出其他手机」，绑定就断开。
  - `next` 只认本站的地址，别的一律去 `/me`。
  - 随便、玩什么、温村好物进门要不要登录，后台「进门先登录」里一个一个开关（MoneyLens 本来就一直要登录），不用发新版；朋友发的桌号链接、扫码进来的不拦。
  - Google 的按钮规矩要放它自己的 G 标志：现在是只有字的按钮，谁来做可以从 Google 品牌页下官方图放进去。

## 现在

2026-12-22：公仔、新的「我的」、名片、合照、聊天贴纸，见「定过的事」。以下是以前的。

2026-11-14：账号这块都在线上。代发信的入口上线了（#457），等跟一单那边接上。3D 小人的小样在 changle.ca/me/figure（站长 /me 名字下面有一行入口，别人只能靠网址）。3D 小人是 MakeHuman 的写实人模：21 个动作（手和胳膊不穿身体），捏脸、身材、衣服和眼睛颜色，登录了存进账号（#545、#551、#554），等 Steve 看。

- 3D 小人的小样：男女两个写实人模、21 个自己编的动作（页面现解，手和胳膊不穿身体；带道具、特效、表情，会眨眼）、左右拖动转圈，「捏脸」一页 33 根滑杆（脸 30 根、身材 3 根）、9 种肤色、7 种眼睛颜色、11 款发型、11 种发色、上衣 12 种和裤子 6 种颜色、随机和还原；存在手机上，登录了也存进账号，换手机登录还在。页面底下一行数字（模型 KB、面数、帧率、引擎 KB）。主文件男 686 KB、女 639 KB（gzip，动作不在里面了，身材的 target 加了 150 KB 上下），别的发型点了才下，three.js 那块 131 KB gzip（和打碟共用一份缓存），这一页自己的代码 FigureStage 和 FigurePage 合起来约 22 KB gzip；首页的首次下载 JS 122.3 KB（多了 0.1 KB，是懒加载那一页的依赖名单），CSS 21.1 KB（多了捏脸那页的样式 0.2 KB），都在预算里。本地 figure_check 66 条全过。

- 登录、个人页、照片或 AI 头像、好友、聊天、战绩、后台，都有。11 月 13 日本地四个检查脚本全过（admin 40 条、account 24 条、perk 10 条、stage 10 条）。
- 2026-11-20，MoneyLens 要的三件（`docs/moneylens/accounts-requests.md`）：
  - 交接码：`POST /api/handoff` 发码，`Handoff` 入口（`worker/handoff.ts`）给 MoneyLens 兑换、问账号还在不在。码 256 位、60 秒、用一次，库里只存 SHA-256。退出、被踢、被封、删号时没兑换的码作废。兑换成功记进 `handoff_apps`（这个账号用过哪个 app）。
  - 通行条（2026-12-23）：别的域名上的工具只想让会员用 Claude、不用知道是谁的时候，用交接码换一张条（`handoffCodes.ts` 的 `passFor`、`passHolder`，表 `passes`，也只存 SHA-256，一天有效），经 `Tool.aiPass` 给它，只在 `Tool.aiOpen` 管用，当不了登录。工具问「现在能不能问」拿到的 `turn` 只有它自己带来的东西，结账时原样交回，账号编号始终不给它；这种工具的码拿到 MoneyLens 那个入口也换不出账号。发码的限量每个 app 各算各的（`handoffs_given.aud`），见山用完不挡 MoneyLens。退出、被踢、被封、换邮箱、删号时一起作废。不记进 `handoff_apps`：这种工具不存账号的东西，删号时没什么要告诉它。第一个用的是见山，主站那一页是 `src/tools/Jian.tsx`（/tools/jian）。同一扇门还收工具页面自己报的出错（`Tool.oops`，后台「出错」里看）。测试在 `tests/handoff.test.ts`、`tests/tool-door.test.ts`、`tests/jian.test.ts` 和 `tests/visual/jian.spec.ts`。
  - 删号通知重试到成功：`gone_notices` 表加 Durable Object 的 alarm。发之前先定闹钟、先把这一行往后挪，几行一起发，每行最多等 30 秒。Worker 重启时，有没发完的又没闹钟，就补一个。用过 MoneyLens 的账号删号时一定记下 MoneyLens 那一行，`MONEY` 没绑也记。
  - 前两件在线上（#690）。
  - 换邮箱（#704）：Steve 11-21 定了「更稳」，审了 5 轮，11-21 合并上线。
    - 在 /me 的编辑主页最上面：「登录邮箱 … 换邮箱」。新邮箱和现在的邮箱各收一个 6 位码，都填回来就马上换好。
    - 现在的邮箱收不到了：只填新邮箱的码，等 3 天才换。现在的邮箱马上收到一封带取消链接的信（链接打开 /me/email-cancel，不用登录），账号的任何一部手机也能取消，期间不能再发起新的。到了那天在 alarm 上再检查一遍才换。
    - 换好时，除了提出换邮箱的那部手机，账号的别的手机全部退出（会话删掉，实时连接用 4006 断开）。
    - /me 底下多了「退出其他手机」：只退出比这部手机更早登录的（重新登录要邮箱，所以主人重新登录后总能把偷来的会话踢掉，偷来的会话踢不掉主人新登录的）。从被退出的手机发起的等待中的换邮箱一起取消。
    - 网站暂停时：取消的接口和取消页照常能用，到期的不换（每次往后推一小时），重新开放后至少再给一天。
    - 发给现在邮箱的信（验证码、3 天提醒带取消链接、换好了）中英文都写，因为语言是发起的人选的。
    - 发码时不说这个邮箱有没有人用，码填回来才说（已有账号、被封、是管理员的邮箱，都不用）。
    - 每个账号、每个邮箱 45 秒一个码，一小时最多 5 个、6 个，记在 `email_sent`。
    - 旧邮箱收到一封通知，新邮箱打码显示，回信到站长（`CONTACT_EMAIL`，没设就是 `ADMIN_EMAILS` 第一个）。这封信放在 `mail_out` 里，发不出去就随 alarm 重试，一周后放弃。
    - 每次换都记进 `email_history`：旧邮箱、新邮箱、时间、IP、手机。
    - 用过 MoneyLens 的账号会通知它（`accountChanged`，走同一条重试路）。
    - 管理员没有这个按钮，服务器也拒绝，因为后台权限跟着设置里的邮箱走。
  - 写在 `worker/handoffCodes.ts`、`goneNotices.ts`、`emailChange.ts`、`mailOut.ts`，页面在 `src/account/EmailChange.tsx`。
- 2026-11-29，MoneyLens 的第 4 件：删号等 7 天（Steve 11-28 定的；MoneyLens 对话催的：`MONEY` 已经接上，不做的话删号会马上清空保险库）。
  - 用过 MoneyLens 的账号（兑换过交接码，`appsUsed` 里有 `money`）点删除：先不删，等 7 天（`worker/deleteWait.ts`，`delete_pending` 表）。其他账号照旧马上删、退出登录。
  - 这 7 天：每部登录着的手机在 /me 最上面看到红框「这个账号会在 哪天 删除」和「取消删除」（`DeletePending.tsx`），首页头像上一个红色「!」；发起的那部手机不退出。账号的邮箱马上收到中英文的信，带取消链接 `/me/delete-cancel#<钥匙>`（只存钥匙的 sha256，用一次），取消页和换邮箱的共用 `EmailCancelPage.tsx`，不用登录。
  - 最近 30 天换走的旧邮箱也收到同一封信（多一句「这个账号最近把登录邮箱从这个邮箱换走了」，让他回信告诉我们），`emailChange.ts` 的 `recentOld`。这是审查查出来的：拿着邮箱的人先换邮箱再删号，旧邮箱以前什么都收不到。
  - 发起删除时，那部手机要还登录着（`askDelete` 在 await 之后再查一次会话）；被踢或被「退出其他手机」的那一刻正在点删除，就什么都不记。不存 IP 和手机名。
  - 再点一次删除不改日子、不再发信；/me 底下的「删除账号」在等着的时候不显示。
  - 会取消它的：任何一部手机点取消、信里的链接、发起它的那部手机被「退出其他手机」或被换邮箱退出（和等着的换邮箱一样）、被踢或被封。
  - 7 天到了（闹钟）才真删 `deleteUser`，再照第 2 条通知 MoneyLens 重试到成功；一个删失败了一小时后再试，不连累别的；暂停时不删，每次往后推一小时，重新开放后至少再等一天；取消的接口暂停时照常能用。
  - 取消链接（删号和换邮箱共用）每个 IP 每小时 20 次，只数对不上的链接；超了取消页说「这个网络试得太多了」，不再说连不上。取消页不再写「3 天后、7 天后生效」（页面不知道还剩几天，日子在信里）。
  - 换邮箱把发起删除的那部手机退掉时，回话里多 `deleteCancelled`，页面的提示多一句。删除请求没发成时，手机不再退出登录，提示「没删成，再试一次」。
  - 非作者审查（11-29，和之前几次同一个审查者）：没找到能马上删掉 MoneyLens 账号的路；上面三条和几处注释位置是按它改的，结果贴在 PR 上。
  - 首页第一次下载因为新路由和头像上的记号多了 0.1 KB，预算 124 改 125（`scripts/budget.ts` 里写了原因）。
- 2026-11-30，MoneyLens 的第 5 件：主站挡人时告诉 MoneyLens（Steve 11-30 说开始做）。
  - 为什么：MoneyLens 清空保险库要等「连着 7 天没人被挡」，但主站的挡法它看不见，拿着邮箱的人可以在主站把真主人挡 7 天，保险库照样被清。
  - 用过 MoneyLens 的账号被挡时，经 `MONEY.accountHeld(id, until)` 告诉它（走 `gone_notices` 的重试，app 叫 `money-held`）：邮箱一小时 6 个验证码用完（until 是窗口结束）、验证码被输错 5 次作废、交接码一分钟 5 个或一天 100 个用完（`giveHandoff` 的 429 带 until）、「退出其他手机」真退掉了手机、换邮箱做成、被踢或被封（都是那一刻）。不算：手机自己退出、Steve 暂停整站。
  - `money_held` 记已经送过的最晚 until，只有更晚的才再送：同一小时里验证码被拒一百次也只送一次，不会把 MoneyLens 打爆。删号时一起删。
  - MoneyLens 那边要加 `Internal.accountHeld`（调它的 `holdErase`）才算接通；在那之前每次送都失败、每天重试，什么都不丢。
  - MoneyLens 12-02 回话：`accountHeld` 接上了（`until` 比现在晚两天以上的按两天算）。它们定了代价：打得开保险库的主人清空照样马上清，只有口令、恢复码都丢了的人要的「7 天后清空」会被拖住。它们建议的根治在我们这边：让不认识的人用不光一个邮箱的验证码（比如按要码的人另算），不急。
  - 非作者审查（Sonnet，11-30）：只是通知，不改谁能登录；不能被拿来打爆 MoneyLens 或把表撑大；看不出邮箱有没有账号。按它改了：记 hold 出错也不影响回话；账号删了就不再送 hold。顺手修了一个老毛病：同时发很多个错码，以前每个都会拿去对（不止 5 次），现在等完哈希再读一次，最多对 5 次（有测试）。代价：只知道邮箱的人可以一直把清空往后推，写进了给 MoneyLens 的回复。
- 2026-12-02，后台（`/admin`，`AdminPage.tsx`）多了三样，给账号被人拿走时帮忙用：
  - 「等着的删号和换邮箱」：谁、哪天，各一个取消按钮（`/admin/delete/cancel`、`/admin/email/cancel`）。
  - 「最近 30 天换过邮箱」：谁、从哪个换到哪个、什么时候。还在生效的那次可以「改回去」（`/admin/email/revert`，确认后才做）：只能改回这个账号 30 天里用过、现在没别人用的邮箱；所有手机退出（照踢人的路，等着的删号和换邮箱一起取消，MoneyLens 收到 held）；两个邮箱都收到中英文的信；MoneyLens 收到 `accountChanged`；历史里记一条 `device = "admin"`，这条不再给「改回去」。站长自己的不能改。服务器自己也查（不光靠页面）：只能撤销把账号带到现在这个邮箱的最近那次、不是后台改的那次；被拉黑或会变成管理员的邮箱不给（非作者审查 Sonnet 12-02 指出的两条，已改）。
  - 一行「今天替各个工具发的信」（`mails` 表，按工具）。
- 2026-12-02，MoneyLens 的第 6 件：有人要求清空保险库、清空了的时候发信（VAULT-7）。
  - MoneyLens 故意不知道任何人的邮箱，所以由我们发：`Handoff.mailErase(account, "asked" | "erased", { asked, due, device })`。
  - 信：中英文一封，温哥华时间，发到账号现在的邮箱和最近 30 天换走的旧邮箱（和删号等 7 天那封一样）。信里没有取消链接，也没有按钮：取消必须用口令、恢复码或通行密钥打开保险库，不然拿着邮箱的人就能拦住真主人的重置。
  - 同一个账号、同一种、同一个 `asked` 只发一次（表 `erase_mails`，留 90 天，删号时删）；一个账号一天最多 10 封，多了抛错让 MoneyLens 稍后再试。设备名只收字母数字空格，别的不放进信里。
  - 不认识的账号回 false；参数不对抛错。用过没用过 MoneyLens 都照发（MoneyLens 只会为有保险库的账号调，宁可不漏）。
  - 没做单独的非作者审查：这次不改登录、会话、加密、同步、权限，只是一个固定内容的通知，限额和去重有测试。
- 代发信：本地从替身 Worker 经 Service Binding 调过，61 封里 60 封到了假 Resend，第 61 封回 full；拒绝的、被拉黑的、Resend 报错的都对；验证码邮件改走 `deliver()` 以后也发了一遍。线上还没有谁调过它。

## 还剩什么

后台看换邮箱记录、帮人改回去、看今天代发了几封：12-02 做了（见「现在」）。

根治 MoneyLens 第 5 件的代价（只知道邮箱的人能把验证码要光、把清空往后拖）：12-02 想过，先不做。能根治的做法是「验证码只在要码的那台手机上能用，认识的手机单独算次数」，但这样在微信里要的码到 Safari 里就用不了，影响所有人登录；而被拖住的只有口令、恢复码都丢了还要重置的人，MoneyLens 也说不急。等用的人多了、真有人被拖再做。

接下来（12-22 排的，按这个顺序）：

1. 写实小人删不删，等 Steve 说：`src/account/figure/`、`public/models/figure/`、`scripts/figure/`、`shared/figureLook.ts`、hub 的 `looks` 表和 `/me/look`、路由 `/me/figure`、`tests/figure.test.ts`。
2. 公仔进 3D 的场子（打碟的舞池、一起跳、戏精大赏）：`stage.ts` 的零件和动作能单独用；现在这些地方用的是抠好的图。先和那几个对话说好谁来接。
3. 自己画人的几个游戏也用上公仔：国王游戏的大殿、谁是卧底、额头便利贴、流氓十三张、木头人的舞厅（那几个对话接，画的时候用 `Sitter` 或 `sitter()`）。
4. 一晚结束的战报页直接给合照（现在要到「我的」里拍）。
5. 玩过一个游戏送公仔一样东西（要 Steve 定：现在什么都是开着的）。
6. 推送：网站关着也能收到「谁叫你去坐」和新消息。iPhone 要先把网站加到主屏幕才给推送（iOS 16.4 起），安卓直接能开；要一对 VAPID 钥匙放 Cloudflare（要 Steve 点头）。

修掉的（留着备查）：

- 屏蔽解不开（11 月 13 日 Steve 定了「加上」，当天做）：`DELETE /blocks/<id>` 解除；`GET /friends` 多回 `blocked`（我屏蔽的人）；`GET /users/<id>` 在是我屏蔽的人时多回 `blockedByMe: true`。好友页底部多一节「已屏蔽」（有人才显示），每人一个「解除」；对方的主页上是一句说明加「解除屏蔽」。解除后两人是陌生人，要重新加好友。被屏蔽的一方什么都看不出来（和以前一样）。account_check 加了四步。
- 单机战绩关网页就记不上（11 月 13 日修）：`App.tsx` 的 `useSoloHistory` 在页面走的时候发的那条请求没带 keepalive，关标签页或在地址栏换个网址就丢了，只有点游戏里的返回键才记得上。`api()` 多了一个 `keepalive` 选项，这条请求带上它。三种走法（返回键、关页面、换网址）都记上了；account_check 的 `--solo` 那步改成真的换网址，顺便给手机加上三个人（没人的手机打开的是游戏卡片，不是游戏，所以那步以前一直过不了）。
- 未读数字消不掉（11 月 13 日修）：`unread()` 只数还是好友的那些对话；删好友或屏蔽时两边的手机都收到 `friends` 和 `unread`，角标当场更新。account_check 里加了一步。
- AI 头像编辑器在 Chrome、Edge 150 起（2026 年 6 月底，含安卓）会把整页变成「这里出了点问题」：换过一次分类再换或关掉就崩，已经有头像的人打开再关也崩，画到一半的图没了、这个月的次数不退。原因是 `Maker.tsx` 里 `useLayoutEffect(() => panel.current?.scrollTo({ top: 0 }), [tab])` 把 `scrollTo` 的返回值交给了 React 当清理函数，而这些浏览器的 `scrollTo` 现在返回 Promise（[scroll method promises](https://web-platform-dx.github.io/web-features-explorer/features/scroll-promises/)）；React 下次清理时调用它就抛错。改成带大括号的函数体，11 月 13 日修了。仓库里其它地方没有同样的写法（到此一游有一处 `useEffect(() => window.scrollTo(0, 0))`，但它用的是 Preact，Preact 只调用函数类型的清理，不会崩）。

## 交给别的对话

- 「工具 · MoneyLens」：第 4 件做了（11-29）。第 5 件主站这边做了（11-30）：请在 `Internal` 加 `accountHeld(account, until)`，调你们的 `holdErase(db, until)`，细节在 `docs/moneylens/accounts-requests.md` 最后。你们说以后要一个「清空保险库时发邮件」的接口，等你们写好需求再做。
- 管隐私政策的对话：`docs/legal/privacy-policy-draft.md` 说删号就删，要补一句：用过 MoneyLens 的账号删号等 7 天，期间每部登录着的手机看得到、能取消，邮箱也收到能取消的信，7 天后账号和 MoneyLens 里的记录一起删。
- 「工具 · MoneyLens」：三件都做了，回复写在 `docs/moneylens/accounts-requests.md` 最后。要你们知道的有三条。一，`accountGone` 和 `accountChanged` 失败时要抛错，回了值（哪怕 `{ ok: false }`）这边就当送到了。二，`exists` 有一个 id 样子不对就整个报错。三，你们第一次部署后在档案里写「可以加了」，这边在 `site/worker/wrangler.jsonc` 加 `MONEY`，之前删号或换邮箱的通知会在绑上后的一天内送到。
- 「工具 · 心里有数」（不急）：在 /tools/finance 等交接码的那一下按「大厅」，码一到还是会被带去 MoneyLens。见山那一页（`site/src/tools/Jian.tsx` 的 `left`）改了，`Finance.tsx` 没动。
- 「工具 · 跟一单」：代发信的入口有了（`site/worker/mail.ts`，合并上线即生效）。接法：`tools/tuan/wrangler.jsonc` 的 `services` 里加 `{ "binding": "MAIL", "service": "changle-rooms", "entrypoint": "Mail" }`，调 `await env.MAIL.send({ app: "tuan", to: 商家登录邮箱, subject, text, link: "https://changle.ca/tuan/…", lang })`，回话和限制见上面「定过的事」。测试里的替身照 `site/scripts/mail_door/index.ts` 反过来写一个 `export class Mail extends WorkerEntrypoint { send() {} }` 就行。合并通知（每家店第一单马上发，之后最多半小时一封）在跟一单那边做。
- 「平台 · 首页与上线」知道一下：11 月 13 日这个对话在 `site/src/App.tsx` 的 `useSoloHistory` 里加了一个 `keepalive: true`，`site/src/lib/api.ts` 的 `api()` 多了 `keepalive` 这个选项（透传给 fetch），别的没动。
- 打碟那个对话，供参考（不急）：Cloudflare 不压 .glb，`site/public/models/robot.glb` 线上是 453 KB，gzip 以后 130 KB。想省的话可以照 3D 小人的做法：放 `robot.glb.gz`，用 `site/src/account/figure/FigureStage.ts` 里 `fetchModel()` 那样解压（DecompressionStream，旧 Safari 用 three.js 自带的 fflate）。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-12-23 账号：别的域名上的工具（见山，jian.changle.ca）让会员用 Claude：交接码换一天的通行条，工具不知道是谁的；主站加一页 /tools/jian
- 2026-12-22 账号：每个人一个公仔（换装页 /me/toy，25 个动作，当头像），「我的」重做（舞台、好友一排、最近的局、玩具架），名片和扫码加好友；一晚的合照，聊天里发自己公仔的贴纸；AI 画动漫头像只给会员
- 2026-12-22 账号：登录单独一页（/signin）、注册改成昵称、年龄、性别、选填生日，生日月送会员，隐私说明和使用规则，后台「进门先登录」；Google 登录的服务器这一半（按钮等随便那边接好再开）
- 2026-12-22 账号：站长后台加锁（通行密钥）和「这里做过的事」（#1904）
- 2026-12-02 账号：后台看等着的删号和换邮箱（能取消）、最近 30 天换过的邮箱（能改回去）、今天代发的信
- 2026-12-02 账号：MoneyLens 要求清空保险库、清空了的时候，经 `Handoff.mailErase` 给账号的邮箱（和最近 30 天换走的旧邮箱）发中英文的信，信里不放取消链接（MoneyLens 的第 6 件）
- 2026-11-30 账号：用过 MoneyLens 的账号在主站被挡时（验证码、交接码用完，手机被别的手机退出，换邮箱，被踢或封），经 `accountHeld` 告诉 MoneyLens（MoneyLens 的第 5 件）
- 2026-11-29 账号：用过 MoneyLens 的账号删号等 7 天，每部手机看得到、能取消，邮箱收到取消链接；到期才删、才通知 MoneyLens（MoneyLens 的第 4 件；按非作者审查加了旧邮箱也收信） (#1017)
- 2026-11-27 账号：rooms 绑上 `MONEY`（moneylens 的 `Internal`），删号和换邮箱的通知送到 MoneyLens
- 2026-11-21 账号：换邮箱（更稳：新旧邮箱各一个码马上换，旧邮箱收不到就等 3 天、可以取消；换好时别的手机退出）和「退出其他手机」，MoneyLens 的第三件 (#704)
- 2026-11-20 账号：交接码给自己域名上的 app（MoneyLens），删号通知重试到成功；按非作者审查（三轮）改了闹钟、`exists`、没绑也记、退出时作废码、通知带版本，加 hub 的测试台 (#690，已上线)
- 2026-11-18 账号：站长 /me 上 3D 小人的入口从最底下挪到名字下面（一整行，写着摆动作、捏脸、换衣服）
- 2026-11-14 账号：3D 小人存进账号（登录了就存，换手机登录拿得到） (#554)
- 2026-11-14 账号：3D 小人的身材（身高、胖瘦、肌肉，骨架跟着动，动作重解）、上衣和裤子的颜色、眼睛颜色；各种身材上都不穿身体（CI 查 10 种） (#551)
- 2026-11-14 账号：3D 小人的动作在页面上现解，手和胳膊不穿身体（CI 查）；补 11 个常用动作，一共 21 个；衣服肩膀不裂、皮肤不从袖子里戳出来 (#545)
- 2026-11-14 账号：3D 小人换成 MakeHuman 的写实人模，能捏脸（男女、30 根滑杆、肤色、11 款发型和发色，存在手机上），会眨眼、有表情；借来的 RPM 人模和动作拿掉 (#539)
- 2026-11-14 账号：3D 小人自己编的 9 个动作（摆酷、照相、睡觉、挥刀、干杯、比心、打碟、大哭、抱拳），道具和特效，模型 gzip 后 331 KB；做模型的工具进仓库（site/scripts/figure/） (#522)
- 2026-11-13 账号：3D 小人的小样（/me/figure：替身人模、17 个动作、拖动转圈、大小和帧率；figure_check.py） (#503)
- 2026-11-13 账号：屏蔽可以解除（好友页的「已屏蔽」名单、对方主页上的「解除屏蔽」）
- 2026-11-13 账号：单机战绩在页面走的时候也记得上（keepalive）；account_check 的单机那步修好 (#468)
- 2026-11-13 账号：未读角标只数还是好友的对话；删好友、屏蔽时两边当场更新 (#464)
- 2026-11-13 账号：AI 头像编辑器在 Chrome、Edge 150 起崩页面（scrollTo 的 Promise 被当成了清理函数）；四个检查脚本遇到页面报错就算失败；stage_check 认得新的桌面格子 (#461)
- 2026-11-13 账号：房间服务器给内部 Worker 的发信入口（Mail 入口） (#457)
- 2026-11-05 一本正经：战绩和卡片反馈（升级 4）
- 2026-11-05 fix(admin): show search and review failures (#219)
- 2026-11-05 ui-C5 accounts：加载、空、失败与操作反馈 (#218)
- 2026-11-05 ui(C5): no blank page while its file loads, and the wishlist's empty, loading and error states (#214)
- 2026-11-03 perf(site): GSAP leaves the home page: its first download 147.7 → 115.6 KB gzip (UI plan A6, step 2) (#144)
- 2026-11-01 fix(ui): improve Chinese reading, zoom and touch accessibility (#93)
- 2026-11-01 Every page has its own address; the back button closes sheets (UI plan A3) (#87)
- 2026-11-01 Small fixes from the play-test: unit price, the wheel's editor, sign-in and profile forms
- 2026-10-31 戏精大赏: players write scenes, a public library the owner approves, 26 more scenes
- 2026-10-31 The wishlist's reward: a gold frame and limited outfits when your wish goes live
- 2026-10-31 Players on Name That Tune's stage, and a seat that just watches

## 记录

- 2026-11-02 建档案。
- 2026-11-02 从总对话的聊天记录查出漏掉的事，补进「还剩什么」。
- 2026-11-04 开场盘点：读了档案、代码和四个检查脚本，本地跑了一遍，查出「还剩什么」的 1 到 4 条并逐条复现。那时仓库刚改名（changle-ca → Changle），这个对话推不了分支，没动代码，也没能更新档案；今天补上。
- 2026-11-13 按跟一单档案的「交给别的对话」做了代发信的入口：`notice.ts`（规矩和信）、`mail.ts`（具名入口）、`hub.ts` 的 `notice()` 和 `mails` 表、`index.ts` 一行、假 Resend、替身 Worker、`tests/mail.test.ts`（CI）和 `scripts/mail_door_check.py`。本地三个进程一起跑，检查全过；验证码邮件也重跑了一遍。开工时看了 main 上 9 天的提交，账号这块只有别的对话加进来的几行（一本正经的表挂进 hub、加载和失败状态），没有碰 `mail`。
- 2026-11-13 修头像编辑器崩页面的那一行。本地用生产构建在 Chromium 153 上把三种崩法各走一遍，都不再崩，图也存上了；四个检查脚本全过，admin_check 以前卡在头像那一步，现在 40 条走完。stage_check 点桌面格子的那一句过时了（格子改成 `src/ui/Tile` 以后没有 aria-label），顺手改了。
- 2026-11-13 修了未读角标（#464）和单机战绩两件。account_check 里「切回动漫头像只要一步」那条偶尔会错，是脚本在表单还没刷出「真照片」时就点了下去（那时点「动漫头像」等于重画），改成先等表单。
- 2026-11-13 Steve 定了「中性」留着、屏蔽要能解除。做了解除：服务器一条路由、好友页一节、对方主页一个按钮，account_check 32 条全过。
- 2026-11-13 Steve 提了 3D 小人，定「先做小样」。找免费人模和动作：three.js 示例里的 Xbot、Soldier、Michelle、readyplayer.me 都能用，Ready Player Me 在 GitHub 的动作库（200 多段真人动捕、GLB 不走 LFS）许可只配 RPM 的人模，于是用它自带的样例男模（`Masculine_TPose.glb`）配它的动作。动作是看着每段的预览和自己渲染的分镜认出来的，17 段挑好后合进一个文件（gltf-transform：把动作的通道按骨头名搬到人模上、重采样、量化、meshopt；衣服上的 RPM 标志用 OpenCV 补掉）。页面照打碟 Coach3D 的做法：three.js 懒加载，没图形芯片就说明，不下载引擎。第一版相机把 T 字形姿势的臂展当宽度，人太小，改成按身高算。本地 figure_check 29 条、account_check 32 条全过。
- 2026-11-14 Steve 回「可以」。做了自己编动作的这一套：`rig.mjs`（按关键姿势解骨头）、`anim.mjs`（插值、缓动、采样）、`moves.mjs`（9 个动作 10 段）、`bake.mjs`（写进 glTF，加三个挂道具的空节点）、`build.mjs`（从 RPM 动作库的原文件一路做到 `figure.glb.gz`，两次做出来的文件一样）。页面那边把 three.js 的部分搬进 `FigureStage.ts`，加了道具、Zzz 爱心音符眼泪、自拍闪光、刀光，睡觉先播一次躺下再循环。每个动作都在页面里停帧看过正面、侧面、过渡，也实时播过。发现模型里一半是动作的 JSON（309 KB），而 Cloudflare 不压 .glb，就改成 gzip 后上传。本地 figure_check 44 条全过，生产构建、首页预算、路由和 tokens 测试都过。
- 2026-11-14 Steve 回「1」，走自己建捏脸。读了 MakeHuman 的格式（base.obj、target、mhclo 贴合、mhmat、表情单元、MPFB2 的 Mixamo 骨架和权重），自己写了转换（`human.mjs`：塑形、贴合衣服头发眼睛眉毛睫毛、删掉衣服下的身体、30 根滑杆和 9 个表情做成 morph target、骨架、权重、贴图去标志和做成可上色的灰色）。动作照旧在 `rig.mjs` 里解：手肘的转轴改成从静止的 A 字姿势算，胸、头、髋三个坐标系按身体挪（不然男的抱胳膊会插进胸口），脚踝高度按这个身体。页面那边：滑杆的 morph 在 CPU 上混再重算法线（发现一个两字节的属性在文件里被补成四字节，按数组直接读会错位，满身条纹，改成一个个读），头发从单独的文件挂到同一副骨架上，镜头三档（全身、脸、头和肩），表情和眨眼，换身体时原地换人。修了一个老问题：换到照相时会凭空闪一下（上一个动作的时间没清）。figure_check 改写，66 条全过，生产构建、首页预算、tsc、tokens、routes 都过。
- 2026-11-14 Steve 要动作更真实（睡觉时手穿过身体）、补常用动作、存进账号、衣服或眼睛颜色、高矮胖瘦。先做动作：把解姿势的代码从做模型的脚本搬到页面上（`pose/`），加了身体的形状和不穿身体的解法，查出原来的问题有三处（抱胳膊插进胸口 5 厘米、睡觉下面那只手穿过胸口、挥刀举起时左前臂扫过胸口），都重编了；衣服权重和袖子下的皮肤顺手修了。补了 11 个动作，每个都停帧看过正面和侧面。新加 `tests/figure.test.ts`（CI 里跑，两秒）。模型男女重做，动作不在里面，各小了 40 KB。figure_check 全过。
- 2026-11-14 动作那块合并上线（#545）。接着做身材、衣服和眼睛颜色：身材的 target 和每根滑杆挪关节的量做进模型，页面上骨架跟着挪、每块网格重新绑、身体形状重量、动作重解；一套衣服拆成上衣和裤子，贴图做灰；眼睛换贴图。CI 的测试加上 10 种身材，一开始有 36 处穿身体（胖的鞠躬、矮的睡觉、软的躺下最多 12 厘米），改了身体的量法、点的缩放、卡住时的搜索和鞠躬，全过。捏脸那排 7 个字挤成竖排，改成两行。figure_check 全过。
- 2026-11-14 身材和颜色合并上线（#551）。做存进账号：hub 加 `looks` 表和两条路由，`Look` 的表和检查搬到 `src/shared/figureLook.ts` 给服务器用（`look.ts` 只剩手机上存取），页面加 `useLookSync`。本地两部「手机」（两个浏览器）登录同一个账号走了一遍：一部改身高和上衣，一秒多后账号里有了，另一部打开就是那个样子。figure_check 83 条全过，房间服务器的 tsc 也过。
- 2026-11-14 存进账号合并上线（#554）。Steve 那条要的五样（动作更真实、补常用动作、存进账号、衣服或眼睛颜色、身材高矮胖瘦）都在线上了。
- 2026-11-18 Steve 说「入口放到上面一点，下面根本看不到」：/me 上 3D 小人的入口从最底下（退出登录旁边）挪到名字和简介下面，做成一整行（图标、3D 小人、摆动作捏脸换衣服、箭头），和「最常玩」那行一个样子。原来那个按钮还撞了头像全身像的样式名（`.me-figure`），改叫 `.me-3d`。figure_check 加一条：这一行在手机一屏之内。
- 2026-11-20 Steve 转来 MoneyLens 对话的话，要读 `docs/moneylens/accounts-requests.md`。三件都做了。
  - 交接码和删号重试（#690）：本地用一个绑了 `ACCOUNTS` 的替身 Worker 走过整个来回。另起一个对话做了非作者审查，查出两个中等、两个小的、两个细节，都改了。
  - 改的地方：闹钟在发之前就定，挪行防止重发，每行 30 秒超时；`exists` 遇到样子不对的 id 报错；用过 MoneyLens 就记，不看绑没绑；退出、被踢、被封时作废没兑换的码。
  - 为了测 hub 本身，加了 `tests/support/`：`cloudflare:workers` 的替身，加一个 Node 的模块钩子。`tests/hub.test.ts` 用 Node 的 SQLite 跑真的 `Hub` 类。
  - 换邮箱（#704）：逻辑拆到 `emailChange.ts` 好测。每次试先记一次再算哈希，四十个同时猜也只算五个。问「这个邮箱有没有人用」先算进每小时的限额，防止一个个查谁有账号。
  - 通知旧邮箱时，本来想写站长的邮箱，被这台机器的隐私插件挡了（不让把账号邮箱写进代码）。改成回信地址（reply_to）读设置：`CONTACT_EMAIL`，没设就用 `ADMIN_EMAILS` 第一个。
  - 本地验证：`wrangler dev` 加假 Resend 走了 20 条；手机大小的浏览器中英文各走了一遍。
  - #690 又审了两轮。第二轮确认六条都改好，提了三个细节（启动时闹钟要提前、同一条通知再记一次时不能丢、MoneyLens 对不认识的 id 要照常回话），都改了。第三轮确认，没有新问题。审查记录贴在 PR 上，合并上线。
  - #704 第一轮审查：没有高的，两个中等，五个小的，几个细节。
    - 中等一：换邮箱后别的手机还登录着。
    - 中等二：只凭一部登录着的手机就能永远换走账号。
    - 两个中等要 Steve 定，见「还剩什么」。其余的都改了。
  - #704 其余改动：
    - 发码时不再说邮箱有没有人用；同一个邮箱不管谁要，45 秒一个码，一小时 6 个。
    - 不能换成管理员名单里的邮箱；被封的邮箱改回 400 `unusable`，不会让整个页面以为手机被封。
    - 给旧邮箱的信放进 `mail_out` 重试；加 `email_history`；删号时把这些一起删。
    - 两个请求同时来只给一个码；页面防连按。
  - #704 第二轮审查：第一轮的小问题和细节都确认改好。新查出一个小的：删号会把这个账号发过的码的记录一起删掉，同一个邮箱的间隔和上限就跟着清零了。改成删号时只断开和账号的关系，记录留到满一小时。审查记录都贴在 PR 上。
  - 审查提醒：删号时 `email_history` 也删，抢号的人删号就能抹掉自己的 IP 和手机记录。定「更稳」那条路时可以考虑留一阵。
- 2026-11-21 Steve 选了「更稳」。做了：
  - 发码时新旧邮箱各一个码（两个码互相不能顶替）。
  - 都填回来马上换；只填新的就等 3 天（`email_pending`，取消链接只存哈希，打开后从地址栏去掉）。
  - 账号任何一部手机能取消；到期在 alarm 上再查一遍才换。
  - 换好时只留提出的那部手机，别的退出（实时连接里记了会话哈希）。
  - 新邮箱收到「换好了」，旧邮箱收到「换了」。
  - 页面用 `src/ui` 的 OTPInput 和 Button，加了 /me/email-cancel 页（懒加载）。
  - 测试：email-change 22 组、hub 26 组；本地 wrangler 加假 Resend 29 条；手机大小浏览器中英文都走过（两码、收不到、等待中取消、取消页好链接和坏链接）。
- 2026-11-21 #704 又审了三轮（第 3 到 5 轮），没有高的和中等的。
  - 第 3 轮的三个小问题：拿着偷来会话的人能拖住主人；网站暂停时取消不了；提醒信只用发起人的语言。
  - 改法：加「退出其他手机」（只退出更早登录的），取消路线和取消页不受暂停影响，给现在邮箱的信中英都写。
  - 第 4 轮补了两处：被退出的会话发起的换邮箱一起取消；重新开放后至少给一天。
  - 第 5 轮确认都好了，提的两个提示语细节也改了。审查记录贴在 PR 上，CI 全过，合并上线。
- 2026-11-27 Steve 转告「MONEY 可以加了」（MoneyLens 11-27 上线，档案里也写了）。
  - 加之前查了三样：MoneyLens 的 Worker 叫 `moneylens`，main 上部署成功；`Internal` 有 `accountGone` 和 `accountChanged`，失败抛错，不认识的账号照常回话；账号 id 的规则和这边一样（`u` 加 6 到 24 个小写字母或数字）。
  - 加了 `site/worker/wrangler.jsonc` 的 `MONEY` 绑定。
  - 本地用 `wrangler dev` 同时跑 rooms、替身 probe 和真的 MoneyLens Worker（要在 tools/moneylens 里启动，它的打包脚本按那个文件夹找）。一个账号兑换交接码、换邮箱、删号，MoneyLens 两次都收到，`gone_notices` 里 MoneyLens 那几行都清空了，只剩本地没跑的两清在重试。
  - 绑之前排队的 MoneyLens 通知（缺绑定每天试一次），一天之内送到。
- 2026-11-28 Steve 有了 Google Antigravity 年费会员，说可以随意调用 Codex、Antigravity、WorkBuddy、DeepSeek、豆包、Kimi，按各自强项分活、省 token，要写进总的说明文件。写进了 `AGENTS.md` 的「Other AIs」一节（Claude 通过 CLAUDE.md 读到，Codex 和 Antigravity 自己会读 `AGENTS.md`），每个对话以后都按这个来。
- 2026-12-23 见山那个对话加了通行条（别的域名上的工具让会员用 Claude，见上面「交接码」下面一条）。另起一个对话做了非作者审查，没有能从外面利用的问题。查出两个真的：工具其实拿得到账号编号；没带登录来问的人听到的是「出错」，不是「会员专用」。还有五个小的。都改了：`turn` 里没有编号，发码限量按 app 分开，给码之前再看一眼登录还在不在，工具的码在 `Handoff` 入口换不出账号，页面上按了大厅就不再被带走。故意弄坏 13 处，测试每处都发现。
- 2026-12-24 见山那个对话给「让 Claude 写」开了免费的口子（Steve 点头的例外，写在 `docs/membership.md`）：`Tool.aiOpen` 多了第三个参数，说是哪个工具、从哪个网络来。没有会员次数的人先用免费的，上限在 `worker/aiFree.ts`；会员的路没有变，不带这个参数的工具也和以前一样。`aiAsk` 也多了两样：`think`（先想再写）和 `ms`（最多等多久）；没写完就超时的，按最多能花的算进这个月。同一天另起一个 Claude 从头审了一遍：钱算得对，会员的路没有变。查出两个真的：网络的次数只在内存里，房间服务器闲下来一睡就忘，一家十几分钟就能写光一个月的 5 美元；同时在写的没有上限，人一多，会员会听到「出错」。都改了：不是会员的人合起来一天最多花 0.5 美元（记在 `ai_spend`，睡了也不忘，不存网络地址），同时在写的最多十个。前后故意弄坏 47 处，测试每处都发现。
