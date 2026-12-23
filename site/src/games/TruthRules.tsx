import { Armchair, Dices, Ear, Hand, ImageDown, Layers, RefreshCw, ShieldCheck, Thermometer, type LucideIcon } from "lucide-react";
import type { Lang } from "../i18n";
import "./TruthDare.css";

type Rule = { icon: LucideIcon; zh: [string, string]; en: [string, string] };

/** The rules as they're needed: a word for each and one line, on one phone and online (`net`). */
const rulesFor = (net: boolean): Rule[] => [
  {
    icon: Dices,
    zh: ["转瓶子", net ? "轮到谁，谁在自己手机上拨，所有手机一起转。指到谁，谁上，TA 接着转下一轮。" : "手机放桌子中间，用手拨或点按钮。指到谁，谁上，TA 接着转下一轮。"],
    en: ["Spin", net ? "Whoever's turn it is flicks the bottle on their phone and every phone spins. The one it picks is up, and spins next." : "Phone in the middle of the table: flick the bottle or tap the button. The one it picks is up, and spins next."],
  },
  {
    icon: Armchair,
    zh: [
      "坐到真实的位置",
      net
        ? "每个人都在自己手机的最下面。桌主按住小人，拖到 TA 真实坐的地方，每部手机上的瓶子就真的指着那个人，题卡也会写出「左边的人」是谁。"
        : "按住桌边的小人，拖到 TA 坐的地方，瓶子就真的指着那个人，题卡也会写出「左边的人」是谁。有人来了、有人先走了，在右上角菜单的「这桌的人」里改。",
    ],
    en: [
      "Match your real seats",
      net
        ? "You're at the bottom of your own phone. The host holds someone and drags them to where they really sit; then the bottle points right at them on every phone, and a card says who is on your left."
        : "Hold someone at the table and drag them to where they really sit; then the bottle points at them, and a card says who is on your left. Someone comes or goes? The menu at the top right, People.",
    ],
  },
  {
    icon: Layers,
    zh: ["选一张", "真心话老实答，大冒险照着做。选不出来就听天由命。"],
    en: ["Pick a card", "Truth: answer honestly. Dare: do it. Can't decide? Surprise me."],
  },
  {
    icon: RefreshCw,
    zh: ["做到，或认罚", "卡片往右滑是做到了，往左滑是认罚，按钮也一样。每人每局能换一次题。"],
    en: ["Do it, or pay up", "Swipe the card right when it's done, left to take the penalty, or use the buttons. One swap each a game."],
  },
  {
    icon: Hand,
    zh: ["碰到别人的题", "对方可以不愿意，那就问左边下一个。都不愿意，抽到的人认罚。"],
    en: ["Dares that touch someone", "They can say no; ask the next person on your left. If everyone says no, whoever drew it pays."],
  },
  {
    icon: Ear,
    zh: ["悄悄话", "按住看题，只给自己看。大声说一个在座的名字，再抛硬币：正面公开问题，反面保密，被点名的人认罚才能看。"],
    en: ["Whisper", "Hold to read it, just you. Say one name at the table out loud, then toss a coin: heads, everyone sees the question; tails, only the one named can, for a penalty."],
  },
  {
    icon: ImageDown,
    zh: ["存图", "哪张题好笑，点卡片上的「存图」，做成图片发给朋友或者小红书，还能加一张现场照片。这一轮玩完，刚才那张还在大按钮上面。图片和照片都只在你手机上，你发了才会出去。"],
    en: ["Save", "A card worth sharing? Save makes it a picture to send, with a photo of the moment if you like. After the round it's still there, just above the main button. It all stays on your phone until you send it."],
  },
  {
    icon: Thermometer,
    zh: ["尺度", net ? "桌主定：温和、辣、特辣，每档只抽自己这档的题。" : "温和、辣、特辣，每档只抽自己这档的题。"],
    en: ["Heat", `${net ? "The host sets it: mild" : "Mild"}, spicy or extreme. Each deals only its own cards.`],
  },
  {
    icon: ShieldCheck,
    zh: [net ? "我的底线" : "每人底线", net ? "不想碰的题在自己手机上关掉，抽到你时会跳过，别人看不到。" : "谁有不想碰的题，在「这桌的人」里替 TA 关掉，抽到 TA 时会跳过。"],
    en: [net ? "My limits" : "Limits", net ? "Switch off what you'd rather skip on your own phone. Your cards steer clear, and nobody else sees." : "Under People, switch off what someone would rather skip. Their cards steer clear."],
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
