# 打碟的舞者：做她、做衣服、做舞

做出 `site/public/models/dancer/` 里的文件：打碟电视左边那位跳舞带气氛的女生（打碟对话管，档案 `docs/briefs/dj.md`）。
12 月 24 日起电视上先放提前画好的她：`film/README.md`。这份讲的是她本人（片子里的也是她），和片子放不了时页面自己画的那个。
只在换她的样子、加衣服或者加舞的时候跑，CI 不跑（`tests/dancer.test.ts` 查做出来的文件）。

2026 年 12 月 22 日晚起是这一版。Steve：「还是像一张纸一样，转身扭动，脸就会扭曲不像是3D捏出来的。模特还是要全面大改造」。
以前是设计图的照片贴在一个粗模型上；现在她是一样一样做出来的：头、眼睛、头发、身体、衣服、裙子各是各的，灯照上去各有各的样子。

## 里面是什么

- `fig/person.fig.gz`：她自己（头、眼睛、睫毛、牙、头发，约 0.8 MB），每套衣服共用。`fig/*.webp`：她的皮肤、眼睛、头发的图（共约 0.45 MB）
- `fig/<衣服>.fig.gz`：一套衣服，加上这套衣服露出来的皮肤（各约 0.2 MB）：`cloud` 云裳（白渐变冰蓝的落地纱裙、水袖、头上的花和珍珠，12 月 24 日）、`party` 亮片吊带裙、`sweet` 短纱裙、`gown` 缎面晚礼服、`club` 皮衣皮裙长靴、`qipao` 旗袍。
  手单独分三角形（`make.sh` 里的 `hands`），不然手指最先变方。
  **衣服一直盖着的皮肤不在文件里**：`wear.py` 的 `check()` 查到有就不写文件，测试再查一遍
- 页面怎么把它们拼起来：`site/src/party/dj/dancer/figure.ts`。哪首歌穿哪套、什么颜色、跳哪些舞：`dances.ts` 的 `lookOf`、`OUTFITS`、`COLOURS`
- `dance/<id>.bin.gz`：一支舞一个文件，是她骨架上的循环（整小节，在动作自己的拍子上剪），页面按音箱的拍子放：歌的一拍就是舞的一拍。
  文件里：头（JSON：id、每秒帧数、帧数、拍数、一拍几秒、bpm、能量、骨头的顺序）、每帧每根骨头的转动（4 个 16 位数）、胯的位置（毫米）
- 哪支舞什么时候跳：`site/src/party/dj/dancer/dances.ts`（按当晚这一段和歌的速度挑，8 小节换一支；没歌的时候站着轻轻晃；还没人点歌、DJ 在暖场时穿云裳跳古典、伦巴、芭蕾，慢一半）

| 文件 id | Mixamo 上的名字 |
| --- | --- |
| rumba | Rumba Dancing（Female Rumba Dancing - Loop） |
| belly_slow | Bellydancing（Bellydance Variation 2） |
| bodywave | Hip Hop Dancing（Female Hip Hop 'Body Wave' Dancing） |
| wave | Wave Hip Hop Dance（Waving The Arms Hip Hop Dance） |
| belly | Belly Dance（Belly Dancing Variation One） |
| booty | Booty Hip Hop Dance（Booty Step Hip Hop Dance） |
| hiphop | Hip Hop Dancing（下载时同名的文件互相盖了，是 9 个 hip hop 里最后下的那个） |
| house | House Dancing（House Dance Variation Two） |
| samba | Samba Dancing（Female Fast Samba Enredo Variation Two） |
| idle, idle2 | Catwalk Idle, Catwalk Idle Twist L（Female Standing Idle, Female Twist Left Idle） |
| timid | Hip Hop Dancing（Timid Dancing），11 月 20 日起，下同 |
| salsa_side | Salsa Dancing（Salsa Dancing Side To Side） |
| salsa | Salsa Dancing（Female Salsa Dancing） |
| ribpops | Hip Hop Dancing（Female Hip Hop 'Rib Pops' Dancing） |
| kickstep | Hip Hop Dancing（Female Hip Hop 'Kick Step' Dancing），11 月 21 日起不跳：她的脚比舞者自己滑得多 |
| shimmy | Hip Hop Dancing（Hip Hop Dancing Shimmy） |
| walk_soft, walk_cat, walk_sexy | 走路，11 月 20 日，In Place 下载：Walking（Feminine Walk Forward）、Catwalk Walk Forward（Female Walk Forward）、Walking（Female Sexy Walk） |

Belly Dancing Variation Three 和 Jazz 'Around The World' 也下了，但胯走得太远（出画面），没用。11 月 20 日的 Ballet Dance Variation One（跳起来、走 1 米）、Jazz 'Around The World' - Loop 和 Dance Swing Charleston（胯走出半米多）、Snake Hip Hop Dance（蹲得太低，裙子的骨头扎进腿里）也没用，测试不让过。

## 做她（`body/`、`head/`）

```sh
pip install numpy scipy scikit-learn opencv-python-headless cairocffi pillow numba
git clone --filter=blob:none https://github.com/makehumancommunity/mpfb2 <哪里都行>   # MakeHuman 的底子，CC0；MPFB=<那里>
cd head && bash make.sh                      # 她的头（一次就好，见 head/README.md）；之后 HEAD_WORK=<head/work>
cd ../body && python3 fit.py                 # 身体：MakeHuman 的捏成她，套到她的骨架上（舞都是给这副骨架的）
bash remake.sh                               # 妆、头发、她自己
bash make.sh cloud party sweet gown club qipao   # 衣服
```

| 脚本 | 做什么 |
| --- | --- |
| `mh`、`fit` | MakeHuman 的身体（亚洲人、瘦、匀称，`HER` 里写着腰、臀、胸、腿各改多少）按她的骨架一段一段转、放长、收细，脚放进十厘米的高跟鞋；一直被衣服盖着的地方抹平。骨架在 `joints-her.json` |
| `throat` | 脖子、锁骨、肩膀那一片的网格先分细四倍，再雕：颈窝、锁骨、锁骨上面的凹、耳后到颈窝的两条肌肉。每样多深在 `G`（`trap` 是脖子到肩头那一段放低多少，肩线才平），线条在 `COLLAR`、`MUSCLE`。身体和头的脖子用同一个函数雕，接缝才对得上 |
| `neck`、`head` | 头放到脖子上（多大、多高：`neck.py` 的 `HS`、`HO`，脖子长短就在这里和 `joints-her.json`），头的脖子从下巴底下慢慢落到身体上（`head.py` 的 `settle`），落稳了的地方身体自己的皮肤才开始（`wear.py` 的 `necked`），接缝两边一个颜色、一样的明暗。改了头的角度（`SEAT`）一定要把头发藏起来从侧面看一眼脖子 |
| `tube`、`wear` | 做衣服的工具：身上任何一段当成一根管子，衣服就是离皮肤几毫米的另一层；直接从身体上裁一块（夹克、靴子、旗袍）；带子；裙子的网；衣服下面的皮肤去掉；每个点跟着哪几根骨头走 |
| `outfits`、`shoes` | 每套衣服一个函数；凉鞋和靴子 |
| `flesh` | 指甲；身上每一处能照到多少光（`sky`、`light`：下巴底下、胳膊窝、裙子里面暗一点，存在每个点的颜色里。胳膊只给自己挡光，不然抬起手背上还留着影子；透的纱不挡光） |
| `jewels` | 珠子、花、头饰：耳后的一枝花和垂下来的珍珠（跟着头发的骨头走），分缝上垂到额头的水滴 |
| `person` | 头、眼睛、牙、睫毛、头发拼在一起；头发就是 16 个大卷（`grow.py` 的 `curl` 分的，每个要么全在胸前要么全在背后），每个 6 节，页面上自己垂、自己甩（`springs.ts`）；她胸、背、肩膀的形状量成一格一格的给头发躺（`field`） |
| `makeup` | 妆，画在皮肤图上：平一点的眉、细眼线、淡眼影、卧蚕、腮红、唇色 |
| `hair/grow`、`hair/cards` | 头发从头皮一缕一缕长出来（`grow`），偏分；再收成 16 个大卷，每卷的头发一起弯（`curl`，以前每缕自己弯，到肩膀就揉成一团黑的），弯只往外弯，不会压进身体；前面的几卷从下巴边上往前，垂到胸前（她左边三卷、右边一卷，`split`），其余到背后；切成一片一片，每片画六十来根。里面两层（`under`）只画一遍，外面的（`hair`）多画一遍柔边 |
| `pics` | 图缩小成 WebP |
| `../settle.mts`、`../pack.mts` | 裙子和水袖先在她身上落好；三角形减少、压缩成页面读的文件 |

一套衣服可以有几块会动的布（12 月 24 日起，`cloth.ts`）：裙子挂在胯上，水袖（`wear.py` 的 `sleeve()`）挂在上臂上。布不穿过她的腿和脚，离多远是 `clear`（网眼粗的裙子要大一点，不然膝盖从两个点中间露出来）。
透的布按从里到外的顺序画（`figure.ts` 的 `renderOrder`）：看着少了一层，先查这里。她身上最亮的地方会溢出一点柔光（`glow.ts`），电视慢的时候第一个关掉。

想改样子：

- 脸：眼睛、脸瘦、下巴、鼻翼、头抬多少在 `head/py/beauty.py` 开头；眼睛睁多开在 `head/py/export.py` 的 `WIDE`；妆在 `body/makeup.py`（粉底、眉毛一根一根画、眼线、唇）。改完 `bash remake.sh`
- 头发：长短、卷不卷、分缝、多少放到前面在 `hair/grow.py`（`WAVE` 弯多大、`LONG` 一个弯多长、`TURN` 每卷从哪儿开始弯、`PART` 分缝在哪、`split` 哪几卷在前面）；颜色在 `figure.ts` 的 `tone`。改完 `bash remake.sh hair`
- 身材：`mh.py` 的 `HER`（腰、臀、胸、大腿……）和 `shape`，`fit.py` 的 `girth`、`arm`、`leg`，骨架 `joints-her.json`。`python3 size.py` 量给你看。改完全部重做一遍；胸的位置变了，领口（`outfits.py` 里每套衣服的高度）要跟着挪，不然 `check()` 不让写文件
- 加一套衣服：`outfits.py` 加一个函数（照着 `party` 抄），`bash make.sh <名字>`，`dances.ts` 的 `OUTFITS` 写上
- 只加一个颜色：`dances.ts` 的 `COLOURS` 加一行，不用重做文件
- 看一眼：没有现成的页面，本地开着网站，电视页的控制台里 `__djOutfit = "gown/emerald"`、`__djDance = "rumba"`（只在开发时有）

她的文件或者舞换了，`dances.ts` 的 `MADE` 也要换（跑 `tests/dancer.test.ts`，它会说写什么）：地址里带着它，浏览器才不会拿旧的头发配新的页面。

别把 `fit.npz`（衣服下面的身体）和 `web/` 放进仓库，`.gitignore` 里写了。

## 做舞（`mocap/`）

在 `site` 里跑。Mixamo 的 X Bot，FBX、不带皮、每秒 30 帧。

```sh
npx tsx scripts/dj-dancer/mocap/retarget.ts public/models/dancer/fig/party.fig.gz /tmp/rt a.fbx b.fbx …   # 套到她的骨架上，脚踩在舞者踩的地方
npx tsx scripts/dj-dancer/mocap/loop.ts --travel /tmp/rt /tmp/loops a@<bpm> b …                     # 剪成整小节的循环，首尾接得上
npx tsx scripts/dj-dancer/mocap/srcfacts.ts /tmp/rt /tmp/loops a.fbx b.fbx …                        # 真人动捕自己在这段里脚滑多少
npx tsx scripts/dj-dancer/mocap/pack.ts /tmp/loops public/models/dancer/dance a=<id> …              # 打包成页面读的文件
```

11 月 21 日起（Steve：「舞蹈动作…一定要…检查没有常见的的AI生成错误，要符合现实物理逻辑」）：

* `retarget.ts`：她的腿和舞者的腿长短不一样，同样的转法脚会落在别处，站着的脚就在地上滑。现在每一帧她的脚踝放到舞者脚踝的位置（按身高缩放），膝盖朝舞者膝盖的方向弯，脚的朝向照舞者。输出里的 feet off by 是够不着的最大距离
* `retarget.ts` 只把胳膊和腿按骨头的方向对齐；脊椎、脖子、胯、头不对齐，只搬「离站着转了多少」（12 月 23 日前对齐了，她的脖子在每支舞里都往后仰 21 度）。以前做的 20 支用 `trunk.ts` 改过：改过的文件头里有 `mm: 0.1`，别再改第二遍。
* `loop.ts --travel`：她跳到哪儿就在哪儿（以前每小节把胯走的路去掉，脚就跟着滑）。页面让她的画布跟着她在舞台上走，人留在画布中间（`Dancer3D.tsx`），胳膊不会被画布边切掉。选循环：首尾的姿势最接近、走出去的路最少、整段在画面里的那一段，接缝那半拍一直过渡到开头前一帧。`@bpm` 是 `dances.ts` 里定好的拍子，重剪不会变
* `srcfacts.ts`：真人自己的动捕在每段循环里脚滑多少，写进 `tests/support/captured.ts`。跳 house、桑巴的人脚本来就擦着地走，这个数就是她的上限（多 0.1，最少 0.15）

然后在 `site` 里跑 `npx tsx tests/dancer.test.ts`：除了文件、拍子和画面，每支舞还量一遍常见的毛病（`tests/support/motion.ts`）：站着的脚在地上滑、脚陷进地里、两只脚都离地太久、膝盖往后折、手插进身体或头里、单脚站着重心离脚太远、关节抖、循环接缝跳一下。`MOTION_TABLE=1` 打出每支舞的数。看效果：`real/preview.py`（转一圈的图）、`real/posetest.py`（摆几个姿势）、
`real/dancesheet.py`（一支舞的几个瞬间）都是在本机画图，不用浏览器。

走路（`dances.ts` 的 `WALKS`，一种风格一个）：`stride` 是她走一步移动多远，量的是着地那只脚一拍往后滑多远（原地走，所以这就是一步），`tests/dancer.test.ts` 会再量一遍对不对。量法也可以自己跑：`loop.ts` 之后看 `stride` 那条测试的输出。

## 真人的舞，整段搬过来（12 月 31 日起，片子用的）

Steve：「感觉她的舞步不够真实，可以学一些kpop 或者其他舞蹈的真实舞步，目前看起来还有点像ai」。以前的舞没有手指（一直同一个手型），头几乎不动，劲儿被抹平了，两三秒转一圈。
现在用真人舞者的动作捕捉，一整段几十秒，手指、头、锁骨、脚全搬过来，什么都不抹平：

| 舞 | 从哪来 | 能怎么用 |
| --- | --- | --- |
| `idol`、`idolb`、`idolc` | Unity 日本的 Unity-Chan 舞台秀「Candy Rock Star」（偶像团舞，140 拍，三个舞者各四分钟）：[unity3d-jp/unitychan-crs](https://github.com/unity3d-jp/unitychan-crs)，用的是 `C86unitychan_001_SAK01_Final.fbx` 和手指的 `Hand_expression.fbx` | 套到别的人物身上，只按 Asset Store 的条款：做进自己的作品可以，**动作文件本身不能传出去**。所以 FBX、`own-*.bin.gz`、`*.take.npz` 都不进仓库、不进 GitHub 的附件，仓库里只有画好的片子 |
| `sway`、`silly`、`cool`、`fierce`、`calm`、`tender` | 微软 [Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox)（MIT）的 `f_dancing_affective`、`silly`、`cool`、`aggressive`、`neutral`，`tender` 是 `m_dancing_sexy` 的前十六拍 | MIT，随便用（许可放在 `film/dances/LICENSE`，跟着文件走） |
| `tease`、`melt`、`strut`、`closer`（1 月 1 日） | 还是 Rocketbox：一支舞或几段走路、转身、撩头发接起来（`act.py`），手、手指、往哪看由我们按拍子摆（`gest.py`） | 同上 |

```sh
export FILM_WORK=~/dj-film MOTION=$FILM_WORK/motion                       # 都在仓库外面
npx tsx scripts/dj-dancer/mocap/read.ts $MOTION a.fbx b.fbx …              # FBX → 每一帧每根骨头在哪、怎么转
python3 scripts/dj-dancer/mocap/onto.py '{"dancer": "C86unitychan_001_SAK01_Final", "hands": "Hand_expression", "id": "own-idol", "from": 29.6843, "bpm": 140, "take": 128, "shoe": "club"}'
python3 scripts/dj-dancer/film/watch.py look.jpg '{"outfit": "club", "dance": "own-idol", "fps": 24, "secs": 54.8333}' 0:1316:10   # 先看一遍，十几秒；满意了再画片子（film/README.md）
```

- `onto.py`：胳膊腿指的方向和舞者一样；肘和膝盖按各自的铰链弯（铰链的方向从舞者自己的动作里量，站直的姿势看不出来）；锁骨只搬「离垂着手时动了多少」；脚踩在舞者踩的地方，按腿的长短缩放，鞋底贴着地、不进地（`shoes.json`：每双鞋最低的那些点）；够不着的时候胯低一点。
- 舞者在台上慢慢走开的那部分去掉（`home`），每一步落在哪就在落地的时候挪好，所以站着的脚不滑：站着的时间里每秒动 1.8 厘米（以前的莎莎舞是 52）。
- 她自己的拍子（`beats.py`，12 月 31 日下午）：真人跳舞不是节拍器，这一步拖一点，那一步赶一点。以前把每支舞当成从第一张起匀速的，`sway` 连速度都填错了（写的 100 拍，她左右摆其实是 115 拍），胯永远落不在鼓点上。现在从动作里把每一拍找出来（胯最低、脚落地、整个人一停；摇摆的舞看胯摆到最边上），写进 `src/party/dj/film/beats.ts`，页面让歌的每一拍正好碰上她的一拍，两拍之间快慢差一点看不出来。
  准不准，拿有音乐的那场舞台秀验过：`MOTION=… python3 scripts/dj-dancer/mocap/beats.py --check 音乐.mp3`，三个舞者里 `003_NOT01` 正好踩在音乐上，只看动作找出来的拍子和音乐差不到 25 毫秒；我们用的 `001_SAK01` 在文件里整个早了 133 毫秒（三分之一拍），`beats.ts` 的 `EARLY` 补回来。换了舞或者重新剪过，跑一遍 `beats.py`，把它打出来的抄进去。
- **自己编的几支（2027 年 1 月 1 日起）**，Steve：「和相衬的新舞蹈…可以让人物前进后退类似的，感觉人物像是能走出屏幕撩你的感觉」。`act.py` 把几段 Rocketbox 接成一段长的（每段对准上一段停下的地方，快慢、转向都能改）；`gest.py` 在上面摆手势：手去她自己头上、胸前、腰上的哪个点，手指什么形状（`point`、`hook` 是勾手指，`flat`、`give` 是飞吻，`bye`），什么时候回去；没摆的还是真人原来的动作。
  - `tease.py`：慢摇（真人的 `sway` 左右反过来），手从锁骨滑到腰、撩起头发、勾手指、食指放唇上，都踩在拍子上；`melt` 是更慢的一支；`strut.py`：走台步过来，停在一步之外跳，再退回去；`closer.py`：走到屏幕前（`film/README.md`）。
- 剪的时候用的拍子：舞台秀的音乐在动作开始后 2.0167 秒才响，第一拍再晚 0.239 秒，所以拍子在 2.256 + 0.42857 × n 秒。哪几段不会走出她那块地方、也不会背对大家太久：29.7 到 84.5 秒、115.4 到 142.8 秒、177 到 218 秒。
- 哪首 K-pop 歌自己的编舞不照搬（那是人家的作品）；AIST、AIST++、Motorica、LAFAN1、FineDance 这些数据集不许商用，不用。

## 从视频学一支舞（11 月 21 日起）

Steve：「我给你youtube舞蹈你可以照着学吗」。视频要一个人跳、全身在画面里、镜头不动（翻跳视频最好）。

```sh
# 1. 在 Steve 电脑上下载（云端连不上 YouTube）：yt-dlp，H.264 的 mp4（AV1 的先用 ffmpeg 转成 H.264）
# 2. 每一帧她的身体（MediaPipe 人体关键点，heavy 模型，Apache 2.0，本机跑）和歌的拍子
python3 scripts/dj-dancer/mocap/pose.py video.mp4 marks.json pose_landmarker_heavy.task
python3 scripts/dj-dancer/mocap/tempo.py video.mp4                       # 例：143.6
# 3. 套到她身上，一段一段切（每段 16 秒左右），剪循环，打包
npx tsx scripts/dj-dancer/mocap/fromvideo.ts public/models/dancer/fig/party.fig.gz marks.json /tmp/rt name1 8 24
npx tsx scripts/dj-dancer/mocap/loop.ts --travel /tmp/rt /tmp/loops name1@143.6 …
npx tsx scripts/dj-dancer/mocap/pack.ts /tmp/loops public/models/dancer/dance name1=name1 …
```

`fromvideo.ts`：胯、胸、头按视频里的转，胳膊腿按视频里的方向、她自己的长度，肘和膝盖往视频里的那边弯（膝盖只往前弯：视频里往后弯的多半是直腿读歪了，从背后拍、长裙挡着时常见，改成往前弯同样多、最多 20 度），手脚的朝向照视频。站在哪：画面里不动的那只脚（比另一只低）在地上钉住，胯跟着它走；最后站着的脚用腿的 IK 钉在原地，脚不进地板。然后每段都过 `tests/dancer.test.ts` 的动作检查（视频里学的没有真人动捕可比，脚滑上限 0.15），过不了的那段不要。11 月 21 日：ILLIT「It's Me」切 8 段过了 4 段（itsme1、3、4、5），KATSEYE「Gnarly」切 10 段留了 4 段（gnarly1、4、5、7；3 和 8 只有一小节，9、10 是片尾不动）。同一天自己找的三个：华尔兹（KAEFOWT5MF8）、探戈（xq418tlO1JE，都是 Ballroom with Anna 的教学，老师多半背对镜头走步）、古典舞（14SkwYL8ZSc，长裙盖住脚）切了 24 段，过检查的只有 3 段，看着像在站着、走步，不像跳舞，没上。古典舞要找穿练功服、正对镜头、镜头不动的。后来找到一个：古典舞身韵「摇臂组合」正面教学示范（N2yDRrqMOmM，黑色练功服、正对镜头、镜头不动，107.7 bpm），切 8 段过了 2 段（shenyun4、5），抒情的歌跳。芭蕾：一个老师的 centre adagio 课堂示范（kluF9swNZsk，92.3 bpm），切 7 段过了 2 段（ballet2、3）；老师背对镜头的段落学出来她也背对观众，就把那两段整支转了 180 度（只转胯的朝向和位置，别的骨头不动），再循环、打包。

视频学来的舞，`loop.ts` 之前要再顺一遍（11 月 23 日，Steve「跳舞的动作太多问题了」：视频舞的抖动 jerk 550–730，动捕的舞只有 80–230）：`python3 mocap/smooth_rt.py <rt> <out rt> 2.2 <名字>…`（每根骨头的转动、胯的位置按时间做高斯平滑，2.2 帧；手穿进身体的那支用小一点，比如 1.5，或者不用）。平滑后十支舞 jerk 都在 50–210。

## 加一支舞

1. 在 Mixamo（Steve 的 Adobe 账号）挑一支，FBX、Without Skin、30 fps 下载
2. 跑 `retarget.ts`、`loop.ts`、`pack.ts`（上面）
3. 在 `site/src/party/dj/dancer/dances.ts` 的 `DANCES` 加一项：id、`loop.ts` 打出来的 bpm、配哪几段（暖场、推高、顶点、收尾、慢歌）
4. 跑 `srcfacts.ts` 更新 `tests/support/captured.ts`，再跑测试：文件在、速度对得上、胯不走出画面、动作像真人

## 以前的做法

11 月 18 日到 12 月 22 日的她：ChatGPT 的设计图做成 TRELLIS.2 模型，照片烤在上面，`real/` 里的脚本绑骨头、换脸、换衣服（怎么跑在 git 历史里这份文件的旧版本）。
那 11 个文件（`her*.glb.gz`）页面不再用了。
