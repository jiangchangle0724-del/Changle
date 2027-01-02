import { Armchair, Dices, Ear, Hand, Heart, ImageDown, Layers, Music2, Plane, RefreshCw, ShieldCheck, Thermometer, type LucideIcon } from "lucide-react";
import type { Lang } from "../i18n";
import { LAND_COUNT } from "./TruthFrom";
import "./TruthDare.css";

type Rule = { icon: LucideIcon; zh: [string, string]; en: [string, string] };

/** The rules as they're needed: a word for each and one line, on one phone and online (`net`). */
const rulesFor = (net: boolean): Rule[] => [
  {
    icon: Dices,
    zh: ["转瓶子", net ? "轮到谁，谁在自己手机上拨，所有手机一起转。指到谁，谁上，TA 接着转下一轮。" : "手机放桌子中间，用手拨或点按钮。指到谁，谁上，TA 接着转下一轮。"],
    en: ["Spin", net ? "On your turn, flick the bottle on your phone. It spins on every phone. The person it points to plays, and then spins next." : "Put the phone in the middle of the table. Flick the bottle or tap the button. The person it points to plays, and then spins next."],
  },
  {
    icon: Armchair,
    zh: [
      "坐到真实的位置",
      net
        ? "每个人都在自己手机的最下面。人多就报数，每人在自己手机上按一下就排好了；人少，桌主按住小人，拖到 TA 真实坐的地方。瓶子就真的指着那个人，题卡也会写出「左边的人」是谁。"
        : "按住桌边的小人，拖到 TA 坐的地方，瓶子就真的指着那个人，题卡也会写出「左边的人」是谁。有人来了、有人先走了，在右上角菜单的「这桌的人」里改。",
    ],
    en: [
      "Put everyone in their real seat",
      net
        ? "You are always at the bottom of your own phone. When there are many of you, count off: everyone taps once on their own phone. Or the host holds a person and drags them to where they really sit. Then the bottle points at the real person, and cards say who is on your left."
        : "Hold a person at the table and drag them to where they really sit. Then the bottle points at the real person, and cards say who is on your left. When someone comes or leaves, open the menu at the top right and tap People.",
    ],
  },
  {
    icon: Layers,
    zh: ["选一张", "真心话老实答，大冒险照着做。选不出来就听天由命。"],
    en: ["Pick a card", "Truth: answer honestly. Dare: do what it says. Can't decide? Tap “Surprise me.”"],
  },
  {
    icon: RefreshCw,
    zh: ["做到，或认罚", "卡片往右滑是做到了，往左滑是认罚，按钮也一样。每人每局能换一次题。"],
    en: ["Do it, or take the penalty", "Did it? Swipe the card right. Don't want to? Swipe it left and take the penalty. The buttons do the same. Everyone can swap one card per game."],
  },
  {
    icon: Hand,
    zh: ["碰到别人的题", "对方可以不愿意，那就问左边下一个。都不愿意，抽到的人认罚。"],
    en: ["Dares that touch someone", "The other person can say no. Then ask the next person on your left. If everyone says no, you take the penalty."],
  },
  {
    icon: Ear,
    zh: ["悄悄话", "按住看题，只给自己看。大声说一个在座的名字，再抛硬币：正面公开问题，反面保密，被点名的人认罚才能看。"],
    en: ["Whisper", "Hold the button to read the question. Only you can see it. Say one person's name out loud. Then a coin is tossed. Heads: everyone sees the question. Tails: it stays secret, but the person you named can take the penalty to see it."],
  },
  {
    icon: Heart,
    zh: ["走心的题", `名字旁边有颗爱心的题，是让大家更亲近的：谢谢谁，夸夸谁，约好下次一起做什么。做完会飘起爱心。想只玩这种，${net ? "桌主" : ""}点最上面的「走心」，再点一下就变回来。`],
    en: ["From the heart", `A card with a heart next to the name brings people closer. You thank someone, praise them, or plan something together. When it's done, hearts fly up. Want only these? ${net ? "The host taps" : "Tap"} the heart at the top. Tap it again to go back.`],
  },
  {
    icon: Plane,
    zh: ["世界各地的玩法", `有些题来自别的国家，一共 ${LAND_COUNT} 个：卡片边上是红白蓝条纹，上面写着哪个国家、叫什么、当地人怎么玩，虚线下面是你要做的。写着「网上很火」的，是大家在网上玩的。`],
    en: ["From around the world", `Some cards come from other countries, ${LAND_COUNT} in all. They have red, white and blue stripes. The top says which country it is, what it's called and what people do there. What you have to do is under the dashed line. “Popular online” means people play it on the internet.`],
  },
  {
    icon: Music2,
    zh: [
      "串场",
      `有些大冒险要借别的游戏来玩，卡片边上有一圈灯泡：跟着老师跳一支舞，画给全桌猜，照着台词演一小段戏，听前奏猜歌名。按下面的按钮就开始，玩完回到这张卡。${net ? "有电视就一起看电视。桌主也能随时放一支舞：" : "不用等抽到，随时能跳一支："}点大按钮上面那一行，选「全桌来一段」。`,
    ],
    en: [
      "Guest games",
      `Some dares are played with another game. They have light bulbs around the card. You dance with a coach, draw for everyone to guess, act out a short scene, or name songs from the first few seconds. Tap the button under the card to start. After that, you are back at your card. ${net ? "If there is a big screen, everyone watches it there. The host can also start a dance at any time:" : "You can also start a dance at any time:"} tap the line above the big button and choose “Dance break.”`,
    ],
  },
  {
    icon: ImageDown,
    zh: ["存图", "哪张题好笑，点卡片上的「存图」，做成图片发给朋友或者小红书，还能加一张现场照片。这一轮玩完，刚才那张还在大按钮上面。图片和照片都只在你手机上，你发了才会出去。"],
    en: ["Save", "Is a card funny? Tap “Save” on it to make a picture for your friends. You can add a photo too. After the round, the last card is still above the big button. Everything stays on your phone until you send it."],
  },
  {
    icon: Thermometer,
    zh: ["尺度", net ? "桌主定：温和、辣、特辣，每档只抽自己这档的题。" : "温和、辣、特辣，每档只抽自己这档的题。"],
    en: ["Level", `${net ? "The host chooses: Mild" : "Mild"}, Spicy or Extreme. Each level has its own cards.`],
  },
  {
    icon: ShieldCheck,
    zh: [net ? "我的底线" : "每人底线", net ? "不想碰的题在自己手机上关掉，抽到你时会跳过，别人看不到。" : "谁有不想碰的题，在「这桌的人」里替 TA 关掉，抽到 TA 时会跳过。"],
    en: [net ? "My limits" : "Limits", net ? "On your own phone, turn off the kinds of cards you don't want. You will never get them, and nobody else can see this." : "If someone doesn't want some kinds of cards, open People and turn them off. That person will never get them."],
  },
];

export function TruthRules({ lang, net = false }: { lang: Lang; net?: boolean }) {
  return (
    <ul className="td-rules">
      {rulesFor(net).map((r) => {
        const [name, says] = r[lang];
        return (
          <li key={name}>
            <r.icon aria-hidden="true" />
            <div>
              <strong>{name}</strong>
              <p>{says}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
