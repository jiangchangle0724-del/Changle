# 流氓十三张的录音

- `lady-zh.mp3`、`lady-en.mp3`，和它们的 `-more`：小姐的台词（Steve 2026-12-24：「声音还不够性感，多设几句台词」）。
  第一份是抽到 2 时的招呼和喊陪酒时的应声；`-more` 是有人喝的时候点「小姐」她说的，有人要喝了才下载。
  `site/scripts/rogue_lady.py` 用 Kokoro 生成（Apache-2.0，`LICENSES.md`），再放慢、压低、加气声、拖尾音；
  台词、动作和每句在哪一秒写在 `src/games/rogueLadyLines.ts`，也是它生成的，别手改。标了「说到喝酒」的句子，
  桌上有自定义惩罚时不说。改一句话：改脚本里的 `LINES`，重跑。播放在 `src/games/rogueLadyVoice.ts`。

- `hi.mp3`：（2026-12-24 起只在小姐的录音还没下载好时顶一下）陪酒牌的那声「hello」，一个女声，低低的、带气声（Steve 2026-11-21 要的「真人女声、妩媚一点」）。
  来源：freesound.org 的 sound 866789 “hello”，作者 annmariegerena，CC0 1.0（公有领域，不要求署名）。
  从原片 0.90 到 1.80 秒截的，单声道 44.1 kHz，峰值拉到 -3 dBFS，头尾各淡一下，MP3 -q:a 3。
  播放在 `src/games/rogueSounds.ts`（`sayHi`）；手机还没拿到这个文件时，那里合成的嗓音顶上。
  换声音：把新的 MP3 放成同名文件就行，一秒上下、单声道、峰值别顶满。

- `host-zh.mp3`、`host-en.mp3`：主持人报牌和喊话（2026-12-22）。`-pay` 是桌上自定义惩罚时的说法（不叫人喝酒），
  `-house` 是换了玩法的牌，`-cup` 是国王杯的四句（倒酒、最后一张，各有不叫人喝酒的说法）。`-cam` 是照相机看完照片说的三句（抓到一个、抓到两个、没人动），点「拍照」时才下载。`site/scripts/rogue_voice.py` 用 Kokoro 生成（Apache-2.0，`LICENSES.md`），
  每句在哪一秒写在 `src/games/rogueHostLines.ts`，也是它生成的，两样都别手改。
  改一句话：改脚本里的 `LINES`，重跑（只重做一份：`--only cup`，别的文件不动）；换个人说：改 `HOST`（`--try <声音>` 先听听看）。
  播放在 `src/games/rogueHost.ts`。
