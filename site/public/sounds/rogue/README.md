# 流氓十三张的录音

- `lady2-zh.mp3`、`lady2-en.mp3`，和它们的 `-more`：小姐的台词（Steve 2026-12-24：「声音还不够性感，多设几句台词」）。
  第一份是抽到 2 时的招呼和喊陪酒时的应声；`-more` 是别人喝的时候点「小姐」她说的，有人拿到 2 了就下载。
  声音是 MiniMax `speech-2.8-hd`，用 Steve 的账号录的（中文 `wumei_yujie` 妩媚御姐，英文 `English_AttractiveGirl`）：
  每句怎么停、在哪笑写在 `site/scripts/rogue_lady_voices.ts`，在 GitHub 的「rogue lady voices」里跑，**要花他的余额**
  （一种语言全部重录大约 0.05 到 0.09 美元），先问他。录好以后 `site/scripts/rogue_lady.py --from` 剪齐、调响度、
  拼成这四个文件，同时写 `src/games/rogueLadyLines.ts`（台词、动作、每句在哪一秒，别手改）；这一步不花钱。
  标了「说到喝酒」的句子，桌上有自定义惩罚时不说。不带 `--from` 是免费的 Kokoro。重录要换名字（脚本里的 `TAKE` 加一）：手机会把声音留四个小时，旧录音配新的秒数会说错话。
  没有数字的 `lady-*.mp3` 是 12-24 下午的第一版（Kokoro），没人用了，要删先问 Steve。
  播放在 `src/games/rogueLadyVoice.ts`。

- `hi.mp3`：（2026-12-24 起只在小姐的录音还没下载好时顶一下）陪酒牌的那声「hello」，一个女声，低低的、带气声（Steve 2026-11-21 要的「真人女声、妩媚一点」）。
  来源：freesound.org 的 sound 866789 “hello”，作者 annmariegerena，CC0 1.0（公有领域，不要求署名）。
  从原片 0.90 到 1.80 秒截的，单声道 44.1 kHz，峰值拉到 -3 dBFS，头尾各淡一下，MP3 -q:a 3。
  播放在 `src/games/rogueSounds.ts`（`sayHi`）；手机还没拿到这个文件时，那里合成的嗓音顶上。
  换声音：把新的 MP3 放成同名文件就行，一秒上下、单声道、峰值别顶满。

- `host-zh.mp3`、`host-en.mp3`：主持人报牌和喊话（2026-12-22）。`-pay` 是桌上自定义惩罚时的说法（不叫人喝酒），
  `-house` 是换了玩法的牌，`-cup` 是国王杯的四句（倒酒、最后一张，各有不叫人喝酒的说法）。`-cam` 是照相机看完照片说的三句（抓到一个、抓到两个、没人动），点「拍照」时才下载。`-wc` 是抢票的四句（能被抢的 WC 票、有人来抢、票换人了、守住了，2026-12-31）。
  `-turn` 是上家、下家、上下家（2027-01-01，替掉 `host-zh.mp3` 里的左边、右边），`-line` 是报数：开始、坐好了、一号到二十号，要报数时才下载；等待页和别的游戏报数也是它（`src/games/countVoice.ts`），所以一句都不提牌。中文的 01-02 起是 `host-zh-line2.mp3`（「开抽」改成「开玩」），没有 2 的那份没人用了，要删先问 Steve。`site/scripts/rogue_voice.py` 用 Kokoro 生成（Apache-2.0，`LICENSES.md`），
  每句在哪一秒写在 `src/games/rogueHostLines.ts`，也是它生成的，两样都别手改。
  改一句话：改脚本里的 `LINES`，重跑（只重做一份：`--only cup`，别的文件不动）；换个人说：改 `HOST`（`--try <声音>` 先听听看）。
  播放在 `src/games/rogueHost.ts`。
