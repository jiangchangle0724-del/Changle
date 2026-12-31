/**
 * Two names, one person? (src/split/alike.ts): what is asked about when a ledger's people are written another way than in the
 * last one. Made-up people all of them: common names, and the ways they are commonly written. Run with
 * `npx tsx tests/split-alike.test.ts`.
 */
import { likeness, loadSounds, recall, remember } from "../src/split/alike";
import { ALIKE } from "../src/split/carry";

let failed = 0;
const ok = (cond: unknown, msg: string) => {
  if (!cond) failed++;
  console.log(cond ? "ok  " : "FAIL", msg);
};

/** each: a name, and other ways the same person is written */
const ONE = `
kevin kevn kevni 凯文 Kevin陈 KEVIN🎉
jason 杰森 贾森 jayson jasn
emma 艾玛 ema
amy 艾米 埃米
victor 维克多 victr vic
leo 里奥 利奥
lily 莉莉 lilly
lucy 露西
alex 亚历克斯 alexander 艾利克斯
michael mike 迈克尔 迈克 micheal
anthony tony 托尼
vivian 薇薇安 viv vivien
cindy 辛迪
jessica 杰西卡 jess jesica
peter 彼得 petr
eric 埃里克 艾瑞克 erik
ryan 瑞恩 瑞安
daniel 丹尼尔 dan danny
chris 克里斯
linda 琳达
anna 安娜 Anna姐
andrew 安德鲁 andy 安迪
angela 安吉拉
jenny 珍妮 jennie
sophie 苏菲
grace 格蕾丝
nancy 南希
helen 海伦
henry 亨利
frank 弗兰克
bruce 布鲁斯
eddie 艾迪
kelly 凯莉 kelley
tina 蒂娜
tiffany 蒂芙尼
vicky 薇琪 vicki
winnie 温妮
thomas 托马斯
simon 西蒙
nick 尼克
lucas 卢卡斯 lukas
oliver 奥利弗
ethan 伊森
noah 诺亚
liam 利亚姆
mia 米娅
olivia 奥利维亚
isabella 伊莎贝拉
diana 戴安娜
monica 莫妮卡
cathy 凯西 kathy 凯茜
sarah 莎拉 sara
laura 劳拉
lauren 劳伦
rose 罗丝
ruby 鲁比
ivy 艾薇
iris 艾瑞斯
kenneth 肯尼斯
martin 马丁
allen 艾伦 alan allan
albert 阿尔伯特
alice 爱丽丝
barbara 芭芭拉
bob 鲍勃 robert 罗伯特
brian 布莱恩 bryan
carol 卡罗尔
charles 查尔斯
claire 克莱尔 clare
dennis 丹尼斯 denis
donald 唐纳德
emily 艾米丽 emilie
felix 菲利克斯
gary 加里
jerry 杰瑞
jimmy 吉米 james 詹姆斯
john 约翰 jon
julia 朱莉娅
karen 卡伦
kate 凯特 katherine 凯瑟琳
lisa 丽莎
louis 路易斯
margaret 玛格丽特
nicole 妮可
patrick 帕特里克
philip 菲利普 phillip
richard 理查德
roger 罗杰
samuel 塞缪尔 sam
scott 斯科特
susan 苏珊
ted 泰德
tim 蒂姆
vincent 文森特
walter 沃尔特
william 威廉 bill will
geoffrey jeffrey jeff geoff
siyuan 思远 思源 思媛 SiYuan 张思远
xiaoming 小明 王小明 小名
李雷 李磊
佳佳 jiajia
娜娜 欧阳娜娜
丽华 lihua
张伟 zhangwei 张玮
`
  .trim()
  .split("\n")
  .map((line) => line.split(" "));
/** people who are not each other, however close they are written */
const TWO = `小美 小明|小李 小林|老王 老张|阿杰 阿强|tom tim|john jane|kevin kelly|mark mary|老王 老王老婆|anna Anna妹妹|kevin kevin's wife|kevin chen kevin li|Kevin 张 Kevin 李|小雨 小周|leo lily|emma ben`.split("|").map((x) => {
  const words = x.split(" ");
  return [words.slice(0, words.length / 2).join(" "), words.slice(words.length / 2).join(" ")];
});

const sounds = await loadSounds();
const like = (a: string, b: string) => likeness(a, b, sounds);

// ---------- 1. asked about ----------
{
  const pairs = ONE.flatMap((all) => all.slice(1).map((other) => [all[0], other]));
  const missed = pairs.filter(([a, b]) => like(a, b) < ALIKE);
  ok(!missed.length, `${pairs.length} ways of writing ${ONE.length} people: each is asked about${missed.length ? ` but ${missed.map(([a, b]) => `${a}, ${b} (${like(a, b).toFixed(2)})`).join("; ")}` : ""}`);
  const turned = pairs.filter(([a, b]) => like(a, b) !== like(b, a));
  ok(!turned.length, `whichever way round${turned.length ? `, but for ${turned.map(([a, b]) => `${a}, ${b} (${like(a, b)}, ${like(b, a)})`).join("; ")}` : ""}`);
  const same = [["Kevin", "KEVIN🎉"], ["zoë", "Zoe"], ["欧阳 娜娜", "欧阳娜娜"], ["Mary Ann", "maryann"]];
  ok(same.every(([a, b]) => like(a, b) === 1), "the same but for capitals, spaces and marks: the same");
}

// ---------- 2. not asked about ----------
{
  const wrong = TWO.filter(([a, b]) => like(a, b) >= ALIKE);
  ok(!wrong.length, `${TWO.length} pairs of two people: not asked about${wrong.length ? ` but ${wrong.map(([a, b]) => `${a}, ${b} (${like(a, b).toFixed(2)})`).join("; ")}` : ""}`);
  // everybody in the list with everybody who isn't them: the right one is asked about first, and hardly anybody else is at all
  let all = 0;
  let asked = 0;
  let beaten = 0;
  let first = "";
  for (const [i, group] of ONE.entries())
    for (const name of group.slice(1)) {
      const right = like(name, group[0]);
      for (const [j, others] of ONE.entries()) {
        if (i === j) continue;
        all++;
        const them = Math.max(...others.map((o) => like(name, o)));
        if (them < ALIKE) continue;
        asked++;
        if (them > right) {
          beaten++;
          first ||= `${name} is nearer to ${others[0]} (${them.toFixed(2)}) than to ${group[0]} (${right.toFixed(2)})`;
        }
      }
    }
  ok(asked < all * 0.015, `of ${all} pairs of a name and somebody else's, ${asked} would be asked about (${((100 * asked) / all).toFixed(1)}%)`);
  ok(beaten < all * 0.003, `and in ${beaten} somebody else comes before the right one${first ? ` (${first})` : ""}`);
  ok([["", "Kevin"], ["🎉", "🎉"], ["1", "2"], ["小", "大"], ["a", "b"]].every(([a, b]) => like(a, b) < ALIKE), "nothing to go by: nothing");
}

// ---------- 3. an answer is kept ----------
{
  const kept = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", { value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }, configurable: true });
  const recalled = (a: string, b: string) => recall()(a, b);
  ok(recalled("Kevin", "凯文") === undefined, "nothing said yet");
  remember("Kevin", "凯文", true);
  remember("Kevin", "kelvin", false);
  ok(recalled("凯文", "kevin ") === true && recalled("Kelvin", "KEVIN") === false && recalled("Kevin", "Ken") === undefined, "one person, or not: kept by the two names, whichever way round and however they are written");
  kept.set("changle.split.names", "{broken");
  ok(recalled("Kevin", "凯文") === undefined, "what can't be read back is as good as nothing");
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
