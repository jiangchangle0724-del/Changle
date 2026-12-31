# 游戏 · 猜歌名（tune）

对话名「游戏 · 猜歌名」。网址 changle.ca/g/name-that-tune。档案建于 2026-11-02；2026-12-22 大升级后重写了一遍（之前的样子看 git 里这个文件的旧版本）。

## 它是什么

桌上一台唱片机。翻唱片架，挑一张唱片，点「放这张」。歌一响，谁听出来就拍自己的团子，唱片停下，10 秒内从四个歌名里点出对的。
唱针在外圈 3 分、中圈 2 分、里圈 1 分，越早越值钱；答错喝一口（自定义惩罚照旧），这首不能再抢。放完一张，颁奖台、歌单、海报和挑战链接。

1 到 20 人。三种玩法用同一套画面：
- 一部手机平放在桌子中间：没人拿手机，没人记分，没人当裁判。一个人也能玩，四个歌名一直在，点错一次少一分。
- 一桌每人用自己的手机：所有手机同一秒放同一首。「一起选」每人都答，「抢答」谁先拍谁答。
- 电视大屏：左边唱片机，右边四个歌名和倒计时，大家的 3D 团子站在台前。

3 个人起，人人会唱的左边多一张「一人一首」（2026-12-24 上线）：每人偷偷放一首自己的歌进去，题目一样，比如「今年单曲循环最多的一首」。照样先猜歌名；歌名出来以后，封面后面探出一个影子，再猜这首是谁放的。一部手机传一圈，或者每人用自己的手机。

放什么歌看手机是什么语言（2026-12-30）：中文手机打开是「人人会唱」，英文手机打开是 Everybody Knows（Queen、ABBA、Taylor Swift），K 歌、情歌、影视、刷屏、儿歌、千禧、圣诞、跨年也各有一套英文的。一桌里两种手机都有，自动放「中外都会」（Common Ground）：中国人和外国朋友从小都听过的英文歌。

歌是 Apple Music 的 30 秒试听。八音盒放机器自带的旋律，不用联网；「放你自己的歌」用你们的音乐 App 放，这里只管抢答和计分。

## 文件

- 规则（联机时在房间服务器上跑）：`site/src/shared/engine/games/tune.ts`
- 画面：`site/src/party/tune/`
  - 一部手机：`Tune.tsx`（整局的流程）、`Shelf.tsx` 和 `Crate.tsx`（唱片架）、`Table.tsx`（一首歌从响到揭晓）、`Own.tsx`（放自己的歌）、`Who.tsx`（几个人）
  - 联机的手机：`NetTune.tsx`、`useNetSong.ts`；电视：`TvTune.tsx`，样式在 `site/src/styles/tv-tune.css`
  - 三边共用：`Deck.tsx`（唱片机）、`Buzzers.tsx`（团子和抢答器）、`looks.ts`（谁什么颜色、戴什么）、`Four.tsx`（四个歌名）、`Bloom.tsx`（揭晓）、`Finale.tsx`（颁奖台和歌单）、`How.tsx`（怎么玩：按钮上面那一行，和别的游戏同一个样子）、`Share.tsx` 和 `poster.ts`（海报）
  - 选歌和朋友的挑战：`parts.tsx`（自己调一张）、`SingerSheet.tsx`、`ChallengeParts.tsx`，样式在 `parts.css`；分享是 `Share.tsx`（微信里不能存图也不能分享，只留「发挑战」，图长按就能存）
  - 一人一首：`Gather.tsx`（一部手机传一圈）、`NetGather.tsx`（联机收歌）、`Pick.tsx`（找歌的画面）、`find.ts`（怎么找：歌名、歌手、首字母 qt = 晴天；没有再问 Apple）、`whole.ts`（找到的歌去拿试听和封面）、`OurDisc.tsx`、`Question.tsx`、`whose.ts`、`asked.ts`（问过的题轮到最后）、`ourWords.ts` 和 `ourPoster.ts`（奖和海报），样式 `gather.css`。规则在 `site/src/shared/ours.ts` 和 `engine/games/tune.ts`；题目在 `site/src/data/ourThemes.ts`；找歌的清单 `site/src/data/find.ts` 是脚本生成的
  - 不带画面的：`tracks.ts`（发歌）、`daily.ts`（今日唱片）、`challenge.ts`（挑战链接）、`result.ts`、`tint.ts`（封面的颜色）、`deckSound.ts`
- 唱片：`site/src/data/records.ts`（37 张，名字、颜色、放什么；圣诞、跨年、新年到日子才上架）。28 张是挑出来的歌单，歌名写在 `site/scripts/records/*.txt`。
  名字带 `-en` 的是那张唱片的英文版（`hits-en` 之于 `hits`），`of` 写着这张是哪边人的歌，`shelf()` 按手机的语言排架子，`EN_SHELF` 是英文手机的顺序
- 歌名写成看得懂的字母：`letters.ts`（哪儿显示歌名都用它的 `useSaid`），`site/src/data/sounds.ts`（`scripts/sounds.py` 生成）
- 歌：`site/src/data/songs.ts`（全部）；`site/src/data/records/`、`mates/`、`recordIds.ts`、`songPools.ts` 都是脚本生成的，不手改
- 3D 图：`site/scripts/art/deck.py`（唱片机、唱片、唱臂）、`records.py`（每张唱片封套上的玩具），图在 `site/public/art/v1/deck`、`record`、`label`；桌边的人用全站的 `guest`（`site/src/online/table/Guest.tsx`）。
  卡片上「看图就会」的三张和分享链接时的大图：开着 `npm run dev` 跑 `tune_shots.py` 拍游戏，再用 `how_tune.py` 画（Blender，一张两分钟）
- 宣传用的图和视频：`site/scripts/tune_film/`（README 里有用法）。在本地网站上拍真的游戏，视频带着游戏自己的声音：`tape.py` 让页面的钟、动画和声音一格一格一起走，别的页面也能用
- 首页卡片：`site/src/games/registry.ts` 里 id 是 `tune` 的那一项；上手三步在 `site/src/games/rules/frames.ts`
- 打开得快：卡片一打开就先下载游戏（`site/src/games/ahead.ts` → `site/src/party/tune/ahead.ts`）；挑战链接的地址 `/g/name-that-tune/play` 有自己的一页（`site/scripts/postbuild.ts`），聊天里的预览写着猜歌名，游戏的文件和首页的一起下载

## 加歌、改唱片

1. 在 `site/scripts/records/<唱片>.txt` 写「歌手: 歌名 | 歌名」。
2. `python3 scripts/song_records.py <唱片>` 去 Apple 找（一分钟约 20 首，找不到的会列出来；别的唱片不动），再加 `--write` 写进歌单。新加的老歌看一眼年份：Apple 写的是专辑的年份，揭晓时会显示出来，拿不准就不放。
   找到的是后来重录的，就写死是哪一个录音：`歌名 @苹果的编号`。
3. `python3 scripts/sounds.py`（歌名怎么念、歌手的英文名，要先装的几个包写在文件开头；加中文、日文、韩文歌才用跑），再 `npx tsx scripts/records.ts`、`npx tsx scripts/song-pools.ts`、`python3 scripts/find_index.py`（一人一首找歌用的清单，忘了跑 CI 会红），然后 `npx tsx tests/tune.test.ts`、`npx tsx tests/find.test.ts`。
4. 一人一首加一个题目：在 `site/src/data/ourThemes.ts` 加一行。中文前面能接上名字（「小美今年……」），`cut` 是标题分两行时在哪里断开。

## 测试

- `site/tests/tune.test.ts`（每张唱片的歌、手机和服务器给出同样的四个歌名、今日唱片、挑战链接、每人的样子）
- `site/tests/find.test.ts`（找歌）、`site/tests/ours.test.ts`（一人一首：发歌的顺序、四个歌名、题目、两个奖）
- `site/tests/engine.test.ts` 里名字以 `tune` 开头的测试（联机规则）
- `site/scripts/tune_quiz_check.py`（开浏览器真玩：`solo` `people` `race` `iphone` `reach` `online` `buzz` `stress` `levels` `snap` `specials` `challenge` `daily` `tongues` `own` `ours` `offline`，看报错和内存；`tongues` 是英文手机自己玩、和中文手机一桌玩；`ENGINE=webkit` 换成 WebKit，也就是 iPhone 的内核）
- `site/scripts/party_test.py`、`watch_test.py`、`watch_players_check.py` 里猜歌名的那几段
- `site/scripts/live_tune_check.py`（上线后在 changle.ca 上走一遍）
- 真手指：PR 正文写一行 `ios-touch: tune mixtape`（两张普通唱片；一人一首），贴标签 `ios-touch`，苹果自己的 iPhone 模拟器里真点、真出声地玩一遍，听得到歌才算过。已经上线的也能跑，不用 PR：`gh workflow run ios-touch.yml -f only=mixtape`；`-f mac=xcode-27`（PR 里写一行 `ios-mac: xcode-27`）是另一种 Mac，iOS 27，自己排一队，慢得多。先在 Linux 上走一遍，同一套手指，用 WebKit 当手机：`HAND=finger PLAYWRIGHT=<playwright 的位置> node scripts/ios_touch.mjs mixtape`。
  - 工具是 `site/scripts/ios_touch.mjs` 加 `ios_hand.mjs`，每个游戏的步骤在 `site/scripts/ios_touch/<游戏>.mjs`。2026-12-24 起按屏幕的是苹果自己的测试手指（`ios_touch/finger/`），网页自己告诉它按哪里；以前用 Safari 的驱动，在 GitHub 的 Mac 上十次有九次连不上（`HAND=driver` 能换回去）。
  - Mac 刚开机的那几分钟很忙：先等空白页画得动（日志里的 `an empty page: … pictures a second`），游戏页用 `hand.calm()` 等它静下来。按钮要停稳了才按。
  - 游戏只给十秒、手指要二十秒的时候，用 `hand.slow()`：从那时起，页面自己的钟走慢几倍。网页回话丢了会再问一次，Mac 卡半分钟也不算完。一人一首里每首歌用一声「嘟」代替：打开一首苹果的试听，那台 Mac 有时要好几分钟（真的歌听得到，`tune` 那一趟会听）。
  - Mac 卡住的时候，一下按下去要六七秒才传到网页。手指会多等一会儿，再按之前先看一眼那一下是不是到了（12-26；以前急着再按，第二下按在了新冒出来的按钮上）。
  - 手指按下去以后，网页说它收到了什么：抬得太慢的一下会被 iPhone 当成长按，那不算点，再按一次，日志里写着 `no tap on …`；按偏了（键盘把页面顶上去以后，iPhone 自己报的位置是错的）会重新摸一遍位置再按；哪一条没过，日志里跟着写最后三下按到了什么。图是手指拍的（几秒一张，`simctl` 要三四分钟）。录像默认不拍，`FILM=1` 才拍，拍了整台 Mac 就慢下来。`PATIENCE` 是所有等待乘几倍。

## 定过的事

- 2026-11-05 Steve 定：继续用 Apple 试听，揭晓和歌单附 Apple Music 的链接。LICENSES.md 记着 Apple 的条款是用试听推广卖歌，他知道，照用。
- 2026-12-21 Steve 要大升级（「我希望这是你见过世面的最惊艳的产品」），自己判断，做完再汇报。那次定的：
  - 一打开就能玩：唱片架停在「人人会唱」（英文手机是它自己的 Everybody Knows），两下就开始。以前设置页有 36 个以上的按钮。
  - 歌要是一桌人都听过的。以前从一万首里随机抽，48 次里只有四分之一大家认识；现在 17 张唱片一共两千多首，都是挑过的。想要整个歌库，还有「自己调一张」「歌手专场」「今日全球榜」。
  - 抢答不要裁判：拍自己的团子就停歌，点歌名就知道对错。
  - 难度只有三档：轻松（写歌手）、难（只写歌名，常常四首都是同一个歌手的）、一秒猜歌（一秒、三秒、一直放）。
  - 今日唱片：每天五首，所有人一样，一个人答，一天一次，记连续几天。日子按手机的当地时间，不存到服务器。
  - 几个人、什么屏幕，每个团子都站在自己的格子里：大小看格子的宽和高，取小的那个（`buzzers.css` 的 `--bd-most`）。平板竖着放在桌上，格子比手机大一倍，唱片机让出地方。
  - 颜色跟着唱片走：房间的灯、「第几轮」、按钮和按钮下面的光，都是眼前这张唱片的颜色（一部手机是 `GameShell` 的 `gel`，联机写在 `.shf`、`.tb`、`.nt-acts` 上）。
  - 团子就是首页上的那几个人：颜色和帽子用全站「谁来了」给的（`lib/crowd.ts` 的 `c` 和 `h`），从首页、唱片架、抢答器到颁奖台都一样。少几个人再加回来，还是原来的团子、原来的名字。
  - 手机横着放：左边唱片机，右边别的。按钮那一条不能盖到唱片机上（12-22 上线后发现下面三分之一和歌名被盖住过），高度按 Safari 的地址栏还在时算（844×340、667×331）。联机时主人的「下一首」站在「看答案」的位置。颁奖台留在左边不动，歌单和「下一道」在右边往下翻。`tune_quiz_check.py` 的 `race` 和 `online` 守着。
  - 放着唱片的时候手机不熄屏（`lib/wakeLock.ts` 的 `useStaysLit`）：手机躺在桌子中间，一首歌 30 秒没人碰，iPhone 默认 30 秒就黑屏，歌也跟着停。十分钟没人碰才让它睡；颁奖台亮两分钟。
  - 唱片架上，看得见的封套都要点得到，点哪张转到哪张（12-25）。中间那张唱片的图是方的，转起来四个看不见的角会伸到右边那张上，以前往右边按十下有五到八下按到中间那张，游戏直接开始。`tune_quiz_check.py` 的 `reach` 守着：每个按钮按十五个地方，看手指落在谁身上。转着的、斜着的东西都要想到它看不见的角：外面套一层圆的，里面 `pointer-events: none`。
  - iPhone 上拍团子、点歌名、点几个人、下一首，手里都轻轻一震（全站的 `lib/tick.tsx`，手指抬起来那一下）。Safari 有两条规矩：抬手时团子还得在；手指按下到抬起之间，屏幕上不能冒出新的、能按的东西（按钮、链接、里面有开关的 `<label>`），不然这一下不算点，震也没有。所以拍下去以后由手指说了算（`party/tune/lifting.ts`，12-25）：团子留在原地，看不见，盖在歌名上面，歌名按不动，等这一下点完再让开；抬手后最多等 0.4 秒，按着不放最多 1.2 秒。一部手机的抢答、每人一部手机的抢答、猜是谁放的，都走这一套。`tune_quiz_check.py` 的 `iphone` 守着，别改回写死的时间。
  - 拍下去 0.45 秒以内，谁的手点到歌名都不算（`lifting.ts` 的 `HANDS_OFF`，所有手机）：一部手机上别人的手还在往下落；每人一部手机时，激动的人会连拍两下，第二下正好落在刚冒出来的歌名上，多半是错的，白喝一口（12-25 修）。
  - 唱片架划过去的「哒」，只在声音已经开着的时候响（`Crate.tsx`，12-25）。iPhone 上划一下开不了声音，硬要响，就会冒出「声音还没出来」，把架子推下去。
  - 「放你自己的歌」：歌可能就在这部 iPhone 的音乐 App 里放着。以前我们一出声，它就停了；现在进了这个玩法，声音改成和别的 App 一起放（`lib/audio/core.ts` 的 `soundAs("ambient")`），出来再改回去。代价是手机开着静音时听不到抢答声。
  - 一张放完，最下面是全站的「下一道」（`NextUp`，同一桌人接着玩别的）；联机只有主人有，用的是「换个游戏」（`NextDish`），它会带大家回桌上，转到那一道。
  - 联机时罚酒不盖住揭晓：谁喝一口写在各自团子头上，次数照样记；整局的最后一名才盖章。新开的桌子默认「人人会唱 + 一起选」（桌上有英文手机时不是，见 12-30）。
  - 老的舞台没有地方用了：`stage.tsx` `old-stage.css` `crew.tsx`、`scripts/stage_check.py`、`proto/stage-lab.*`。不进网页，留着不碍事，要删先问 Steve。会跳舞的小人（`performer.ts` `moves.ts`、`tests/performer.test.ts`）不能删：打碟的电视上还在用（`party/dj/Coach.tsx`）。
- 2026-12-23 Steve 说「继续」，做了「一人一首」，12-24 上线。那次定的：
  - 3 个人才有（两个人没有谁好猜的）。3 个人默认每人 2 首，再多每人 1 首，可以自己改（1 到 3）；一张最多 20 首。
  - 自己放的那首自己赢不了：一部手机上拍了算露馅，喝一口；联机时手机会告诉他「你放的，随便点一个」，点了不算分。
  - 猜中是谁放的 +1；没人猜中，放歌的人 +1；整桌没人听出歌名，放歌的人喝一口。
  - 联机时，说出是谁之前，谁得分、谁喝都不显示（电视上也不显示）：别人都答对了，剩下的那个就是他。喝酒的次数也等说出来才记。
  - 放好的歌不写在屏幕上（手机躺在桌上谁都看得到），只写「你的放好了」，可以换一首。
  - 找歌先在手机里的清单找（一万多首，进找歌才下载，180 KB），打首字母就行；不到 3 首、停手 0.9 秒，才自己去问 Apple，歌名对上了就不问。Apple 一个家一分钟只让问二十次左右，一屋子人用的是同一个网。搜索的地址里不能写 `media=music`：iPhone 上会被它转去音乐 App，网页什么也拿不到。
  - iPhone 自带的拼音键盘，字没选定以前会把字母拆开写：打 `qt`，框里是 `q t`（窄空格 U+2006，iOS 18 起有时是 U+2004）。`find.ts` 把它当一个词认，别拿「按空格分开」的老办法去改它；还在拼字（`isComposing`）的时候不问 Apple。12-24 上线后才发现，那之前 300 首熟歌只有 20 首找得到。
  - 点进搜索框，题目和搜索框一起停在最上面，打什么都不动（`.pk.is-up` 给页面留够长度）。以前歌一变少页面就变短，整页掉回来。
  - 打的字会送到 Apple，隐私页和 `docs/legal/` 三个文件都写了。
  - 三个错的歌名从唱片上的歌里挑，不出现这张里别人放的歌；圣诞、过年、儿歌各归各的。
  - 一样的歌两个人都放了：只放一次，算两个人的，猜哪个都对。大家放的全是同一首：放不了，换一首。
  - 题目 23 个，应季的先问，问过的轮到最后；开着「全家模式」不问失恋。
  - 没写名字的人（1号、2号）轮到手机时，可以当场写上名字（`Gather.tsx` 的 `NameIt`）：后面要猜是谁放的，「3号」没法猜。写的名字全站都认，下次还在。
  - 封套右上角贴着「新玩法」，到 2027-01-22 自己揭掉（`data/records.ts` 的 `newUntil`，以后哪张唱片是新的，写上日子就行）。从第一张往左看，正好露出这个角。
  - 英文的题目要短（「must-hear song」），「most-played」这样的词不拆成两行（`ourThemes.ts` 的 `unbroken`）。长的歌名换行，不写省略号：歌单是大家带走的东西。
- 2026-12-30 按语言给歌，12-31 上线（#2718；Steve 12-26 说：不是中国人的人点了 Everybody Knows，进去都是中文歌，听不懂）。那次定的：
  - 名字要老实。以前「人人会唱」的英文名就叫 Everybody Knows，里面六成是中文歌。现在中文唱片的英文名都说清楚（C-Pop Hits、Cantopop、Chinese Oldies），Everybody Knows 是英文手机自己的 189 首。
  - 英文手机的架子上，前面没有一首中文歌；中文的排在最后（会听周杰伦的人也找得到），手机的第二语言是中文、韩文、日文、越南文的，那一张提到前面。`tests/tune.test.ts` 守着。
  - 一桌人开局放什么，看每部手机的语言：每部手机进来说一声自己看不看中文（联机动作 `reads`），主人还没翻过架子之前，都是中文放「人人会唱」，都不是放 Everybody Knows，两种都有放「中外都会」。主人翻过了就不再动，只在他挑了一边听不懂的唱片时，架子下面提醒一句，点一下换。
  - 中文、日文歌名在英文手机上写成念出来的样子（告白气球：Gao Bai Qi Qiu），下面小字是原来的字和歌手的英文名：听得见副歌里唱的那几个字，就能选对。粤语歌写粤语的音，日文歌用苹果美国区的叫法。歌手的英文名补了三千六百多处，以前一半写的是繁体中文，一半没有。
  - 八音盒里只有中国学校教的两首（茉莉花、送别），桌上有英文手机时不出。
  - 手挑的唱片上，每首歌机会一样。以前各种语言轮流来：「人人会唱」里唯一一首标成韩语的 Poker Face，第一局十次有九次会放到；三首 Beyond 十次有七次。错的歌名也不再因为语言少而露馅。
- 一局里同一个歌名只放一次。池子里的歌比这局少，就每首放一次然后结束。联机同一桌连玩，池子不够时可以再放前几局放过的。
- 歌手专场：至少 15 首不同的歌、其中 10 首是自己唱的才有专场，现在 201 位，`scripts/song-pools.ts` 生成。
- 年份按歌第一次发行算（苹果按专辑算，老歌会写成新年份）：`scripts/fix-songs.mjs` 用 MusicBrainz 核过，只往早改。以后加的老歌要再跑一次。
- 挑战链接：里面是这局的歌、玩法和这桌最高分，什么都在链接里（`?c=`，带校验），不存在任何地方。四个歌名按这局的种子出，手机和服务器用同一个函数（`shared/songs.ts` 的 `fourTitles`）。当天榜单上的歌发不出去，算分也不算它们。老链接照样能打开。
- 一秒猜歌从哪儿放：一部手机自己分析试听（第一次有人声的拍子，15 秒以内）；联机由主人的手机算好发给服务器。
- 手机没网：歌放不出来会重试一次，再换一首；连着两首都放不出来，说「网络断了」，分数还在，可以再试或者放八音盒。网络没断、可是一点动静都没有（手机站在 Wi-Fi 边上），6 秒就当它卡住了，照样重试、换歌（`lib/preview.ts`，12-25；以前要干等一分钟）。慢慢在下的不算卡。

## 还剩什么

- 拿在手里的真 iPhone 还没有人试过这一版：声音、震动、横过来、连玩两张唱片。以前报的「选择题偶尔闪退」也要靠真机确认，浏览器里内存一直是平的。
- 苹果的 iPhone 模拟器（iPhone 18 Pro，iOS 27，真的 Safari）：一人一首 12-26 凌晨从头走到尾，66 项全过。打开、划架子、四个人收歌、四首歌都出声（那台 Mac 太慢，用的是代替的「嘟」；真的歌 12-25 那趟听到过）、颁奖台、海报；拍团子、点歌名、猜是谁放的，十二下都震了。改了触摸或弹键盘的地方再跑一次：`gh workflow run ios-touch.yml -f only=mixtape -f mac=xcode-27`（开机四五分钟；日志写 `not acquired by Runner` 就再排一次，凌晨好排）。横着拿和联机还没在上面走过。
- 歌单还可以继续挑：`scripts/records/*.txt` 里有些歌 Apple 上没有能用的版本，会列在脚本的输出里。
- 下一步可以做的（等 Steve 选）：Apple Music 的推广链接（要他自己开户）、节日唱片（情人节、中秋）、一人一首的歌单一键存进 Apple Music（要苹果开发者账号，一年 99 美元）。

## 交给别的对话

- 来自 游戏 · 国王游戏（2026-12-31，知会，PR #2778）：国王能借猜歌名放三首，放完回到国王游戏。用的就是你们的规则和画面，只加了一个开关：`TuneView.once`（只有借走的时候有）。有它的时候 `party/tune/NetTune.tsx` 揭晓停 7 秒（平时 9.5 秒），最后一首的按钮写「回大殿」，也会自己走，不上颁奖台；没被点到的人那里写「听着就好，别说出来」。单机的 `party/tune/Table.tsx` 多一个 `back`（最后一首的按钮叫什么，写了就自己走），`games/Resume.tsx` 多一个 `Unkept`（借去的时候不存进度）。你们自己的牌局没变。服务器上 `engine/games/tune.ts` 没动。国王点节目那张纸上放的是你们的歌单和封套（`data/records.ts`），加了歌单那边自动就有。以后改规则或者画面，跑一下 `tests/engine.test.ts` 里 `king: a turn of…` 和 `ONLY=tune python3 scripts/king_play_check.py tv`。
- 来自 游戏 · 你画我猜（2026-12-25，知会）：挑战的链接（`Share.tsx`）在 iPhone 上只给链接，话当标题（`lib/passOn.ts` 的 `withLink`）。以前一起给，苹果的模拟器里试出来，分享面板的「拷贝」只拷走话，链接没了。
- 平台 · 房间与联机说的 `.stage` 撞名（12-22）：修了。大升级后没人用的旧零件（一步几分的小牌子、旧的抢答键、旧唱片、旧选择题）连样式一起拿掉了，`styles/party.css` 里不再有猜歌名的东西，少了一半；猜歌名自己的在 `party/tune/*.css`。
- 挑战链接让 `site/src/router.ts` 给游戏地址留下 `?c=`，`site/src/App.tsx` 打开带 `?c=` 的游戏不再先跳到卡片加人。测试在 `site/tests/routes.test.ts`。
- 平台（首页）：`site/src/games/ahead.ts` 让一个游戏在卡片打开时就先下载，别的游戏想要，加一行就行。
- 所有游戏（12-24，在苹果的 iPhone 模拟器里抓到的，#2393）：直接打开一个游戏的页面，第一次碰屏幕的那一瞬间，「声音还没出来：点一下屏幕就有」会冒出来半秒，把整页往下推 70 个点，这一下就丢了。改在 `components/SoundNudge.tsx`：声音真的卡住 0.7 秒才出来，走也晚 0.4 秒。规矩是 Safari 的：**手指按下到抬起之间，屏幕上不能冒出新的、能按的东西**（按钮、链接、`<label>`），不然它当成「看看」，不发 click。在 `pointerdown` 里换画面的游戏都要留意，`tune_quiz_check.py` 的 `iphone` 里有一段现成的检查（`__new`），抄过去就能用。
- 平台（12-25）：「藏起工具栏，画面更大」那一行（`ui/ScreenHints`）在 iPhone 第一次打开时，压在三个游戏的字上：流氓十三张（「轮到 1号」「牌谱」）、我从来没有（上面三个玩法）、你画我猜（「只有 1号 能看」）。猜歌名里它和唱片叠在一起，已经在自己的样式里关掉。用 iPhone 的名字、把 `navigator.webdriver` 藏起来，从卡片点「马上开始」就看得到。
- 平台 / 额头便利贴（12-25，#2521）：「声音还没出来」以前会乱报，两处都在 `lib/audio/core.ts` 修了：每个游戏在 iPhone 上打开时会把声音停一下再开，撞上「它在不在响」的那一眼就当它坏了；第一下是划不是点，也去开声音，开不了就报。便利贴自己样式里把那行字藏起来的那段，可以去掉了。
- 全站设计：Safari 底栏的颜色，心愿瓶的对话已经在全站做好（`.foot-edge`，`ui/footEdge.ts`），猜歌名自己那段（`parts.css` 的 `.game-foot::after`）留着，只是让按钮的光收得柔一点。
- 平台（`lib/tick.tsx`，12-26，在模拟器里量的）：手指抬起来以后，普通按钮 23 到 49 毫秒收到点击（看了 3 下），带震的按钮要 47 到 183 毫秒（12 下）。Safari 见手指下面是 `<button>` 就马上算点；是盖在上面的 `<label>`，就先等 32 毫秒看有没有冒出新东西，按下时定的小闹钟（0.4 秒以内的）也要等完。给那个 `<label>` 加 `role="button"` 应该就走快的那条（WebKit 的 `WebPageCocoa.mm` 里的 `nodeTriggersFastPath`），它本来就 `aria-hidden`，读屏的人听不到。全站的按钮都用它，所以没动，留给你定；改完在模拟器上量一次：`said.log` 里「the hand feels it」的 `click +` 减 `pointerup +`。
- 一本正经：`tests/visual/openings.spec.ts` 里「一个人当裁判」那条偶尔不过（页面有一瞬间两种语言都在），别的对话的合并也被它拦过两次；改成按列表比，就稳了（#2393）。
- 来自 游戏 · 真心话大冒险（2026-12-31，知会）：大冒险也借你们玩三首（和国王游戏同一条路，`engine/games/kingPlay.ts`）。`TuneView` 多了 `free`：答错不罚，也不写「喝一口」（`NetTune.tsx` 两句话、`whose.ts` 的 `drinksTo`）；最后一首的按钮写回哪里由借的那边说（`Within` 的 `back`）。你们改了规则或画面，跑一下 `site/tests/engine.test.ts` 里 `truth: 串场, three songs…` 和 `site/scripts/truth_check.py songs`。看到一处你们的，没动：320 宽的手机、声音关着、又是能点「看答案」的那个人，「点这里开声音」和「看答案」会叠一点。
- 要在 iPhone 模拟器里真点的对话：`ios-touch` 换成了苹果自己的手指（#2385），写法在上面「测试」里。真心话加的「先停一停再拉、从旁边抓、甩」也在里面。
- 打碟（dj）：想让人打首字母找歌的话，`site/src/data/find.ts` 是一万多首的清单（歌名、歌手、年份），180 KB，比整个歌库（990 KB）小得多，`party/tune/find.ts` 的 `loadFinder` 拿来就能用。
- 打碟（dj）：`Floor3D.tsx` 多了两个可以不写的参数，`wear`（每人头上戴什么）和 `stagger`（两排错开站）；大屏的 `TvShow` 多了一个可以不写的 `gel`。
- 共用的：`games/GameShell.tsx` 多了一个可以不写的 `gel`（游戏临时换一种颜色，按钮的光也跟着换）。
- 联机桌（rooms）：从某个游戏的卡片开的桌，那个游戏在服务器上已经是选中的，可主人自己的桌子可能还在转。这时打开它的卡，按钮写着「开始」，按下去开的却是桌上转到的那个。改了一行：两边都是它才写「开始」（`Lobby.tsx` 的 `choice`）。
- 平台（首页）：别的一部手机玩的游戏也可能半路黑屏（联机桌早就不会）。`lib/wakeLock.ts` 新加了 `useStaysLit(开着吗, 几分钟没人碰就让它睡)`，一行就行；要不要放进 `GameShell` 给所有游戏，你们定。
- 平台（首页）：跨年夜那页的「大人局」（`site/src/season/nyeText.ts` 的 `tonight`）可以加上猜歌名。12-26 到 1-01，一人一首的第二个题目就是「跨年零点最想听的一首」。
- 共用的：两种弹层叠着开会出事。`ui/Sheet` 是系统的弹窗（最上层），`components/Sheet` 不是，从前者里直接打开后者（比如「谁来了」），它会藏在后面，看不见也点不到。先关自己，等 `--dur-exit` 过了再开下一个（见 `Who.tsx`）。
- 共用的：罚酒事件多了 `quiet`（只记数，不盖章，`shared/protocol.ts`）；横过来的手机上，房间的灯光底下不再有一条硬边（`styles/landscape.css`）；`ui/Sheet` 打开时 iPhone 不再在最上面画一圈白线（焦点改成把小横条点亮，`ui/Sheet.css`）。

## 最近的改动

提交记录原文，最新的在上面。代码 2026-10-29 搬进这个仓库，更早的历史不在 git 里。

- 2026-12-26 The iPhone's finger: a press that is seconds on its way isn't pressed twice (#2665)
- 2026-12-25 猜歌名 at a table: a second slap, to be sure, no longer picks a title (#2533)
- 2026-12-25 猜歌名: a song that's stuck on its way no longer stops the table; three covers that were missing (#2530)
- 2026-12-25 猜歌名 on an iPhone: the pad ticks at a table too, however long the finger rests; a swipe asks for no sound (#2527)
- 2026-12-25 The iPhone's finger: a Mac that stalls no longer ends the walk (#2525)
- 2026-12-25 猜歌名: a tap on the record beside the middle one turns to it, and doesn't start the one in the middle (#2522)
- 2026-12-25 A first visit on an iPhone: the sound isn't taken for lost, nor by a swipe; and no line over 猜歌名's records (#2521)
- 2026-12-24 猜歌名: a slapped pad ticks in an iPhone's hand by Safari's own rule (#2404)
- 2026-12-24 猜歌名: "qt" is 晴天 on an iPhone's own Chinese keyboard too (#2400)
- 2026-12-24 猜歌名 on an iPhone: the first touch counts, the page stands still while you type, no brown slab under Safari's bar (#2393)
- 2026-12-24 ios-touch: a real finger by Apple's own test runner, and a run that says what it pressed (#2385)
- 2026-12-24 猜歌名: 一人一首: a sticker on its sleeve, names for the numbered, English that fits, its own rules in the sheet (#2363)
- 2026-12-24 猜歌名: 一人一首, everyone sneaks a song in, then it's the title, and whose it was (#2333)
- 2026-12-22 猜歌名: the phone in the middle of the table stays lit, and an iPhone's slap is felt (#2202)
- 2026-12-22 猜歌名: a phone on its side shows the whole record and everyone's points, and another game at the end (#2070)
- 2026-12-22 猜歌名: a 跨年 record, on the shelf from Dec 20 to Jan 3 (#2142)
- 2026-12-22 猜歌名 made over: a crate of records, a record player, your own dumpling as the buzzer, on one phone, on everyone's and on the TV (#1984)
- 2026-11-20 tune: a challenge sent from a phone that didn't win names the winner (#719)
- 2026-11-20 tune: an online game can be sent on as a challenge; the check runs in WebKit too (#714)
- 2026-11-06 Name That Tune: challenges count the songs this phone has, and never break on a repeat (#314)
- 2026-11-06 Name That Tune: challenge links (挑战链接) (#314)
- 2026-11-06 Name That Tune: a game never plays a title twice, and a small pool's game is as long as its songs (#312)
- 2026-11-06 Name That Tune: songs' years from their first release (MusicBrainz) (#312)
- 2026-11-05 Name That Tune: decades and singer specials (年代歌单、歌手专场) (#312)
- 2026-11-05 Name That Tune: one second (一秒猜歌): a snippet, then three seconds, then the rest (#286)
- 2026-11-05 Name That Tune: hard titles: no singers on them, the wrong ones by the same singer (#281)
- 2026-11-05 Name That Tune: the stage's lights stop growing the page's memory song after song (#278)
- 2026-11-05 Name That Tune: one phone, multiple choice: a wrong title locks only itself, the table guesses on (#273)
- 2026-11-05 ui(C10): resume songs melodies and buzzers (#206，Codex)
- 2026-11-04 ui-C2：猜歌名三种模式接入游戏壳动作区、玩家条与轮次 (#168，Codex)
- 2026-11-01 Custom penalty: no game line or button tells anyone to drink
- 2026-10-31 Name That Tune: each song loaded once, less memory, no blank screen from the music
- 2026-10-31 Name That Tune: the performers' arms bend like arms
- 2026-10-31 Name That Tune: a unique key for the winner's confetti
- 2026-10-31 Players' figures in the lobby, King's Game, Superlatives and Undercover
- 2026-10-31 Players on Name That Tune's stage, and a seat that just watches

## 记录

- 2026-11-02 建档案。
- 2026-11-02 从总对话的聊天记录查出漏掉的事，补进「还剩什么」。
- 2026-11-05 仓库改名 Changle。Steve 定了 Apple 试听照用，参考 Soundle 的四条都做。修了单机选择题猜错一次就全锁。
- 2026-11-11 Steve 同意，#273、#278 合并上线；同意歌手专场这个 PR 换设置页的参考截图（`update-screenshots`）。另一个对话复查了歌手专场和挑战链接，找出的问题都修了。
- 2026-11-11 Steve 同意，#281、#286、#312、#314 按顺序合并上线，参考 Soundle 的四条都上线了。
- 2026-11-20 Steve 说没做完的接着做（他不在家）。用 WebKit 查了 iPhone 闪退，联机也能发起挑战了；按新的项目规则，CI 过了自己合并（#714）。建了 `docs/status/tune.md`。在 changle.ca 上两部手机实玩了一局联机再发出挑战，发现没赢的人发出时话里写成「我拿了 3 分」，改成写赢的人的名字（#719）。
- 2026-12-21 Steve 要全面扫描加大升级。扫出 15 个问题（设置太多、歌太冷门、抢答要裁判、第四个歌名在屏幕外、揭晓被罚酒盖住、一首歌加载不出来就没声音……），整个重做，12-22 上线。 12-22 下午 #1984 合并上线，上线后在 changle.ca 上三部手机加电视走了一遍。合并前又找出三处看不见的错：「写上名字」打开的弹层藏在后面、微信里「发挑战」没有任何反应、唱片换了颜色按钮还是紫的，一起修了。
- 2026-12-22 晚上：接上全站的「下一道」时把横屏重新看了一遍，用 Safari 真正剩下的高度（340）。修了：唱片机下面三分之一和歌名被按钮的底盖住；颁奖台露不全；联机的主人看不到大家的分；十五个人时名字只剩一个字；答题时把手机转过来，「3 分」的牌子掉在原地。苹果的 iPhone 模拟器又没排到机器，改成不用 PR 也能跑，深夜再试。接着又补了三处：放歌时手机会自己黑屏；iPhone 上拍下去手里没有感觉；「放你自己的歌」一拍，音乐 App 就停了。
- 2026-12-22 夜里：做了小红书的四张图和一段 18 秒的竖屏视频，建议 12-28（周一）晚上发（12-27 是戏精大赏的），文字在 Project 文档 `claude/name-that-tune-2026-12.md`。视频里的歌是八音盒的《友谊地久天长》，不用苹果的试听。
- 2026-12-23 晚上 Steve 说「继续」。做了「一人一首」（#2333）：一部手机传一圈，或者每人用自己的手机加电视，三种都走了一遍，3 到 15 个人、竖着横着、中英文、Chrome 和 WebKit 都看过。小红书 12-28 那条改成讲这个，视频和封面重新做了，文字在 Project 文档 `claude/name-that-tune-2026-12.md`。
- 2026-12-24 凌晨：#2333 上线，在 changle.ca 上一部手机、三部手机加电视各走了一遍，全过。上线后又从头当一次新来的人，补了 #2363：封套上贴「新玩法」、没写名字的人当场写、长歌名不再截断、英文在小手机上不出界、「玩法」里以前没讲一人一首。
- 2026-12-24 早上：苹果的 iPhone 模拟器终于能用了（测试手指 #2385），一上去就看到电脑上看不见的事，当天都修了上线（在 Chrome 和 WebKit 里照着 Safari 的规矩验过，修完以后的 iPhone 还没排到）：打开后的第一下会丢（所有游戏）、打字时页面上下跳、Safari 底栏变棕色（#2393）；iPhone 拼音键盘打 `qt` 找不到《晴天》（#2400）；拍团子时手里不震（#2404）。
- 2026-12-25 凌晨到上午：苹果的 iPhone 模拟器里，打开后的第一下点到了（#2393 有用）。接着那只手指点不到右边那张唱片，一查是真的：中间那张转着的唱片，看不见的角盖住了它（#2522）。又用 iPhone 的名字从卡片走进去，看到「声音还没出来」乱报、和新加的提示叠在唱片上（#2521）。第三趟走到了放歌，又看到两件：第一下是划唱片架，「声音还没出来」还是会冒；拍团子没有震，因为手指还没抬，歌名已经能按了（#2527，联机的抢答也一样）。歌卡在路上的时候桌子一直干等，也改了，顺手把没封面的三首补上、一万一千多首的试听全问了一遍都还在（#2530）。联机连拍两下会误选歌名（#2533）。
- 2026-12-26 凌晨：Mac 排到了，一人一首在 iPhone 模拟器里从头走到尾，66 项全过，没有找到新毛病。拍团子手里真的震了（12-25 的 #2527 有用）。只修了模拟器的手指自己（#2665）。
