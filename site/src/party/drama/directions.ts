import { ASK_GAP_MS, bitsMs, bitsOf, type LiveCue } from "./cues";

/*
 * 台词里的动作 (Dec 24): a line's own stage directions, in brackets, have their sounds too: （举杯） and two glasses
 * touch, （打哈欠） and somebody yawns, just as the words get there. Which sound is told from the Chinese; when, from
 * the words as this screen shows them (cues.ts keeps the pace).
 */
const HEARD: [RegExp, string][] = [
  [/跪|磕头/, "kneel"],
  [/举杯|敲杯子|碰杯/, "clink"],
  [/哈欠/, "yawn"],
  // (才艺秀的音效全放错了: this one is the scene's whole joke)
  [/^噗/, "fart"],
  [/打嗝/, "burp"],
  [/^打电话|按手机|按计算器/, "beeps"],
  [/接电话|捂着电话/, "phone"],
  [/按掉手机|发语音/, "ding"],
  [/对讲机/, "radio"],
  [/打字|打开电脑/, "typing"],
  [/打印机/, "printer"],
  [/捂住话筒/, "mictap"],
  [/掌声|鼓掌/, "applause"],
  [/切蛋糕/, "knife"],
  [/倒.*茶/, "teapour"],
  [/放下茶|放下杯子/, "cup"],
  [/尝一口面|卷意面/, "slurp"],
  [/喝|抿茶|^咽/, "gulp"],
  [/松一口气|叹气/, "sigh"],
  [/咳嗽/, "cough"],
  [/清嗓/, "throat"],
  [/眼泪|哭/, "sob"],
  [/擦泪|擦眼睛/, "sniff"],
  [/尖叫/, "scream"],
  [/拆箱/, "tape"],
  [/箱子倒过来|趴下找|翻出/, "rummage"],
  [/放下箱子/, "thud"],
  [/撕稿子/, "paperrip"],
  [/念信|掏出稿子|翻纸|展开餐巾/, "paper"],
  [/翻二十页/, "page"],
  [/写字|画两笔/, "pencil"],
  [/拍桌/, "slam"],
  [/^啪/, "slap"],
  [/快门|咔嚓|合影|摆姿势/, "camera"],
  [/颁奖/, "fanfare"],
  [/绊一跤/, "bodyfall"],
  [/甩披风/, "whoosh"],
  [/进来了/, "dooropen"],
  [/翻肉|蛋粘住/, "sizzle"],
  [/嘎/, "duck"],
  [/捂口袋/, "pocket"],
  [/烟灰缸/, "ceramic"],
  [/拍鞋尖/, "clap"],
];
export const DIRECTED = HEARD.map(([, x]) => x);

const inBrackets = (s: string) => [...s.matchAll(/（([^）]*)）|\(([^)]*)\)/g)].map((m) => m[1] ?? m[2]);
/** What one direction sounds like (most only happen). */
export const soundOf = (zh: string) => HEARD.find(([rx]) => rx.test(zh))?.[1] ?? null;

/** The sounds in a line and its question, and how long after its first word each comes, ms. */
export function heardIn(c: Pick<LiveCue, "say" | "ask">, zh: boolean): { name: string; at: number }[] {
  const out: { name: string; at: number }[] = [];
  let from = 0;
  for (const words of [c.say, c.ask]) {
    if (!words) continue;
    const bits = bitsOf(zh ? words.zh : words.en, zh);
    const dirs = inBrackets(words.zh);
    let k = 0;
    let at = from;
    for (const b of bits) {
      if (b.dir) {
        const name = dirs[k++] ? soundOf(dirs[k - 1]) : null;
        if (name) out.push({ name, at });
      }
      at += b.ms;
    }
    from += bitsMs(bits) + ASK_GAP_MS;
  }
  return out;
}
