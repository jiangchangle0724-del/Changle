import { Hand, Mic, Star, VenetianMask, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { T } from "../../i18n";
import { useStore } from "../../store";
import { FirstTimeTips } from "./parts";

/*
 * How to play (Dec 21: it was fourteen long paragraphs, which nobody reads at a party). Four lines are
 * the game; everything else is folded under what someone would come looking for.
 */

const STEPS: { icon: LucideIcon; title: T; text: T }[] = [
  {
    icon: VenetianMask,
    title: { zh: "偷看身份牌", en: "Peek at your card" },
    text: { zh: "几个人上台，每人一张只有自己能看的牌。其中一个偷偷是坏人。", en: "A few go on stage, each with a card only they can see. One of them is secretly the culprit." },
  },
  {
    icon: Mic,
    title: { zh: "跟着念", en: "Read it out" },
    text: { zh: "轮到谁，谁的手机就亮出那句词。念完点一下，轮到下一个。", en: "When it's your turn your line lights up. Say it, tap, and it's the next one's turn." },
  },
  {
    icon: Hand,
    title: { zh: "一起指", en: "Point" },
    text: { zh: "数到三，大家一起指出坏人，再给演技打星。", en: "On three, everyone points at the culprit. Then stars for the acting." },
  },
  {
    icon: Star,
    title: { zh: "揭开面具", en: "Off comes the mask" },
    text: { zh: "坏人被认出来，罚坏人；没认出来，罚被骗的人。星最少的也要罚。", en: "Caught, the culprit pays. Not caught, whoever they fooled pays. So does the actor with the fewest stars." },
  },
];

const MORE: { title: T; lines: T[] }[] = [
  {
    title: { zh: "五种玩法", en: "Five ways to play" },
    lines: [
      { zh: "现编一出：每个人丢一个点子，AI 当场写成一出戏，台词都写好，照着念就行。点子会发给 AI，别写真人的名字。会员专用，不限次。", en: "Made to order: everyone throws in an idea and AI writes the play on the spot, every line of it. The ideas go to the AI, so leave out real names. For members, as often as they like." },
      { zh: "揪出坏人：演一出狗血剧，猜谁在撒谎。一个人上台就是独角戏，大家猜 TA 藏着哪个秘密。", en: "Find the culprit: act out a soap opera and guess who's lying. With one on stage it's a monologue: guess which secret they're hiding." },
      { zh: "演技 PK：两个人用不同的状态说同一句台词，比谁更会演。", en: "Acting duel: two people say the same line in two different states." },
      { zh: "名场面：重演有名的电影和电视剧片段。可以先看原片：连着电视就在电视上放，手机能暂停、倒回 10 秒、调音量、关掉。每一步的提示会自动念出来，不想听随时关。", en: "Famous scenes: replay a moment from a film or a show. You can watch the original first: with a TV it plays there, and your phones pause it, take it back ten seconds, turn it up or close it. Each step is read out loud; switch that off whenever you like." },
      { zh: "名场面里还有「不 NG 挑战」：4 个人起，分 2 到 4 队。先看原片，看到哪儿就演到哪儿；每队照着演一遍，台词、表情都要一样。别的队是裁判，过半的人按 NG，就从头再来，钟不停。每队最多 NG 三次，第四条怎么演都算。最快的队每人 +3，拍完的 +1，最慢的受罚。", en: "Famous scenes also has the one-take challenge, for four people or more in two to four teams. Watch the original, and stop it when you've seen enough: that's your scene. Each team does it again, same words, same faces. The other teams are the judges: when more than half of them press Cut, it's from the top, with the clock still running. Three cuts a team at the most; the fourth take counts, however it goes. Fastest team +3 each, +1 for finishing, and the slowest pays." },
      { zh: "朗读：哭着读、憋着笑读、用大臣腔读。自己滑着读，或者让手机听着你走，读到哪，音效就响到哪。平均不到 3 星要受罚。", en: "Read aloud: in tears, with a straight face, as a courtier. Scroll as you read, or let the phone follow your voice; the effects come with the words. Under three stars on average pays." },
    ],
  },
  {
    title: { zh: "不上台的人做什么", en: "If you're not on stage" },
    lines: [
      { zh: "演得好送玫瑰，演砸了扔番茄：点一下，或者往上一甩。点台上的人，可以换个目标。", en: "Roses for the good bits, tomatoes for the rest: tap, or flick one up. Tap someone on the stage to aim at them." },
      { zh: "喊「换个说法」，刚才那句就要换个说法再来一遍；喊「换个情绪」，TA 接下来 20 秒都得那样演。每一幕能喊两次。", en: "Call “New choice!” and the last line is said again, another way. Change someone's mood and they play the next 20 seconds that way. Two calls an act." },
      { zh: "已经看出是谁了？点「我看出来了」锁定，猜对多得 1 分，不能改。", en: "Already know who it is? Lock it in: right, and it's one more point. No changing it." },
    ],
  },
  {
    title: { zh: "怎么算分", en: "Points" },
    lines: [
      { zh: "猜对 +1，提前锁定的再 +1。没被认出来的坏人 +3。演员按平均星数加分。", en: "A right guess +1, and +1 more if you locked it in early. A culprit who gets away with it +3. Actors get their average stars." },
      { zh: "演完最后一幕有颁奖典礼，每个人都能存一张今晚的战报。", en: "After the last act come the awards, and a poster of the night for everyone to save." },
    ],
  },
  {
    title: { zh: "现场声和布景", en: "Live sound and the set" },
    lines: [
      { zh: "每个故事都有自己的环境音、音效和配乐，灯光、天气和道具也跟着剧情变。连着电视时声音从电视出来。不想要，开演前在设置里关，演到一半点台上左上角也能关。", en: "Every story has its own background sound, effects and music, and the lights, the weather and the props follow the story. With a TV the sound comes from there. Switch it off in the setup, or tap the top left of the stage in the middle of an act." },
      { zh: "配乐：Kevin MacLeod（incompetech.com），CC BY 4.0，我们剪短过。音效：Freesound 上不要求署名的录音（CC0），还有一些是我们自己做的。", en: "Music: Kevin MacLeod (incompetech.com), CC BY 4.0, cut shorter by us. Effects: recordings from Freesound given away for any use (CC0), and some of our own." },
    ],
  },
  {
    title: { zh: "用大屏幕玩", en: "On a big screen" },
    lines: [
      { zh: "在电视或电脑上打开 changle.ca/tv，手机扫码加入。大屏放舞台和字幕，每个人的手机是自己的台词。", en: "Open changle.ca/tv on a TV or a computer and scan to join. The big screen has the stage and the subtitles; your phone has your lines." },
      { zh: "那台设备有摄像头的话，可以录下名场面，投票时回放。录像只在那台设备上，不上传。", en: "If that device has a camera, it can film the best moments and play them back during the vote. They stay on that device." },
    ],
  },
  {
    title: { zh: "人少也能玩", en: "Just a few of you" },
    lines: [
      { zh: "两个人：一个演独角戏，一个猜。一个人：独角戏或朗读，屋里的人一起喊答案。没人当观众时，演员互相指。", en: "Two: one acts a monologue, the other guesses. One: a monologue or a reading, and the room shouts its guesses. With nobody watching, the actors judge each other." },
    ],
  },
];

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="dm-fold">
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  );
}

export function Rules() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  return (
    <div className="dm-rules">
      <ol>
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={i}>
            <span aria-hidden="true">
              <Icon size={26} strokeWidth={2} />
            </span>
            <div>
              <strong>{tx(title)}</strong>
              <p>{tx(text)}</p>
            </div>
          </li>
        ))}
      </ol>
      {MORE.map((m, i) => (
        <Fold key={i} title={tx(m.title)}>
          {m.lines.map((l, j) => (
            <p key={j}>{tx(l)}</p>
          ))}
        </Fold>
      ))}
      <FirstTimeTips starter />
    </div>
  );
}
