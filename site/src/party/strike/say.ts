/** 趁热打铁: every word on the screen, in both languages. What the smith says aloud is in lines.ts. */
import type { Lang, T } from "../../i18n";
import { winsAt, type Best, type StrikeMode, type StrikeSide } from "../../shared/strike/rules";
import type { Tip } from "./scene";

/** Cast in metal over the table (stage.ts, `word`). In Chinese only what type/brush.woff2 can write: scripts/strike_font.py. */
export const BIG: Record<Lang, Record<"start" | "yes" | "ouch" | "win" | "lose" | "gold" | "jade" | "slain" | "ring" | "five", string[]>> = {
  zh: {
    start: ["开炉"],
    yes: ["好"],
    ouch: ["烫"],
    win: ["赢了"],
    lose: ["再来"],
    gold: ["金炉赢"],
    jade: ["青炉赢"],
    slain: ["过年了"],
    ring: ["归位"],
    five: ["成了"],
  },
  en: {
    start: ["LIGHT UP"],
    yes: ["HOT!"],
    ouch: ["BURNED"],
    win: ["YOU WIN"],
    lose: ["AGAIN"],
    gold: ["GOLD", "WINS"],
    jade: ["JADE", "WINS"],
    slain: ["IT'S GONE"],
    ring: ["HOME"],
    five: ["DONE"],
  },
};
/** The game's name, as it is cast over the menu: in one line, in two, in three. */
export const TITLE: Record<Lang, string[][]> = {
  zh: [["趁热打铁"], ["趁热", "打铁"]],
  en: [["STRIKE WHILE HOT"], ["STRIKE", "WHILE HOT"], ["STRIKE", "WHILE", "HOT"]],
};

export const MODE_NAME: Record<StrikeMode, T> = {
  duel: { zh: "抢天地", en: "Duel" },
  mill: { zh: "推磨", en: "Mill" },
  lamp: { zh: "点灯", en: "Lamps" },
  nian: { zh: "打年兽", en: "Nian" },
  five: { zh: "五行", en: "Five" },
};
/** One line on how it is won, with so many at each end. */
export function modeLine(mode: StrikeMode, n: number, zh: boolean): string {
  const w = winsAt(n);
  return {
    duel: zh ? `把圆的「天」和方的「地」撞进对面的炉子，先进 ${w} 个赢` : `Knock Heaven (round) and Earth (square) into the other fire. First to ${w}`,
    mill: zh ? "一块大磨盘，两边对着推，推进对面两次就赢" : "One big millstone, pushed from both ends. Get it into their fire twice",
    lamp: zh ? "烧红的珠子碰到灯就归你，一颗点一盏，60 秒后灯多的赢" : "A glowing bead lights the lantern it hits, one each. Most lanterns after 60 seconds",
    nian: zh ? "两边一起上。它冲谁，谁就顶住，对面打它的背" : "Everyone against the Nian. If it charges you, hold it. If not, hit its back",
    five: zh ? "两边一起，把五块石头推回自己的圈。轻点，会过头" : "Both ends together: push five stones home to their own rings. Gently",
  }[mode];
}
export const sideName = (side: StrikeSide, zh: boolean) => (side === "gold" ? (zh ? "金炉" : "Gold") : zh ? "青炉" : "Jade");
export const SIDE_COLOR: Record<StrikeSide, string> = { gold: "var(--gel-tangerine)", jade: "var(--gel-jade)" };
export const HOUSE: T[] = [
  { zh: "学徒", en: "Apprentice" },
  { zh: "师傅", en: "Smith" },
  { zh: "宗师", en: "Master" },
];
export const sizeName = (n: number, together: boolean, zh: boolean) =>
  together ? (zh ? `${2 * n} 个人一起` : `${2 * n} together`) : zh ? `${n} 对 ${n}` : `${n} v ${n}`;
/** More people than spouts: who looks on this time (`you`: the one whose phone it is). */
export const lookOn = (names: readonly string[], you: boolean, zh: boolean) =>
  you ? (zh ? "这局你先看，下一局就有你" : "You're looking on this time. You're in the next one") : zh ? `这局先看：${names.join("、")}，下一局上` : `Looking on, then in the next one: ${names.join(", ")}`;

export const TIPS: Record<Tip, T> = {
  hold: { zh: "按住发射，手指到哪就打到哪", en: "Hold to fire. It goes where your finger is" },
  tilt: { zh: "按住发射，左右倾斜手机来瞄准", en: "Hold to fire. Tilt the phone left and right to aim" },
  mouse: { zh: "按住鼠标发射，指到哪就打到哪", en: "Hold the mouse button to fire. It goes where you point" },
  scoop: { zh: "打空了会自己舀，松手舀得更快", en: "Empty: it scoops by itself. Let go and it is quicker" },
  white: { zh: "等珠子烧白了再舀，又快又重", en: "Wait until they glow white: they hit harder" },
  side: { zh: "按住自己这半边发射，松手舀珠子", en: "Hold your half to fire. Let go to scoop" },
  mine: { zh: "亮着白圈的炉口是你的", en: "The spout with the white light is yours" },
  back: { zh: "停着呢，按一下接着打", en: "Paused. Touch the table to go on" },
};

export const BEST: Record<Best, { name: T; say: (v: number, zh: boolean) => string }> = {
  goals: { name: { zh: "进得最多", en: "Top scorer" }, say: (v, zh) => (zh ? `${v} 个` : v > 1 ? `${v} goals` : "1 goal") },
  saves: { name: { zh: "守得最稳", en: "Best keeper" }, say: (v, zh) => (zh ? `救 ${v} 次` : v > 1 ? `${v} saves` : "1 save") },
  lit: { name: { zh: "点灯最多", en: "Most lanterns" }, say: (v, zh) => (zh ? `${v} 盏` : `${v} lit`) },
  hot: { name: { zh: "火候最准", en: "Hottest hands" }, say: (v, zh) => (zh ? `${v}% 是白的` : `${v}% white-hot`) },
  shots: { name: { zh: "手速最快", en: "Fastest finger" }, say: (v, zh) => (zh ? `${v} 发` : `${v} shots`) },
  hits: { name: { zh: "打得最准", en: "Best aim" }, say: (v, zh) => (zh ? `中 ${v} 次` : `${v} hits`) },
};
/** One person against the house: what it has to say about it. */
export const VERDICT: Record<"win" | "lose", T[]> = {
  win: [
    { zh: "学徒服了，师傅想见见你", en: "The apprentice gives up. The smith wants a word" },
    { zh: "师傅服了，宗师在里屋等你", en: "The smith gives up. The master is in the back room" },
    { zh: "宗师把炉子让给你了", en: "The master has handed you the forge" },
  ],
  lose: [
    { zh: "火候还差一点，再来", en: "Not quite hot enough. Again" },
    { zh: "师傅手快，等珠子烧白了再打", en: "The smith is quick. Wait until the beads are white" },
    { zh: "宗师没让过人，你也别客气", en: "The master has never let anyone win" },
  ],
};
/** How a match ended, in a line. `won`: the side this phone is on (undefined: nobody's in particular). */
export function endLine(o: { over: number; rounds: number }, zh: boolean, won?: boolean): string {
  if (o.over === 2) return zh ? "年兽跑了，明年它还来" : "The Nian has run off. It will be back next year";
  if (o.over === 3) return zh ? "差一点。一边顶住，一边打背，别都打脸" : "So close. One end holds it, the other hits its back";
  if (o.over === 4)
    return o.rounds
      ? zh
        ? `拼好了 ${o.rounds} 圈`
        : `${o.rounds} ${o.rounds > 1 ? "rings" : "ring"} finished`
      : zh
        ? "一圈还没拼完。一个推，一个在对面刹住"
        : "Not one ring yet. One end pushes, the other brakes";
  if (won === undefined) return zh ? "换个边，再来一局？" : "Swap ends and go again?";
  return won ? (zh ? "你们这边赢了" : "Your side takes it") : zh ? "这局归他们，换个打法再来" : "That one is theirs. Try it another way";
}
/** Who won, large. */
export function endTitle(o: { over: number; rounds: number }, zh: boolean): string {
  if (o.over < 2) return o.over ? (zh ? "青炉赢了" : "Jade wins") : zh ? "金炉赢了" : "Gold wins";
  if (o.over === 2) return zh ? "年兽被打跑了" : "The Nian is gone";
  if (o.over === 3) return zh ? "年兽赢了" : "The Nian wins";
  return o.rounds ? (zh ? `五行归位，${o.rounds} 圈` : `${o.rounds} ${o.rounds > 1 ? "rings" : "ring"} home`) : zh ? "时间到了" : "Time's up";
}

/** The rules sheet. `custom`: the table's own penalty instead of drinks. */
export function rulesText(lang: Lang, custom: boolean): string[] {
  const pay = custom
    ? { zh: "输的那边按这桌的规矩罚", en: "The side that loses pays this table's penalty" }
    : { zh: "输的那边每人一口", en: "The side that loses takes a sip each" };
  return lang === "zh"
    ? [
        "一条石道，两头各一座炉子。按住屏幕，从你的炉口往外打烧红的铁珠；手指到哪，就打到哪。",
        "珠子打空了，炉口会自己到火里舀；松手舀得更快。等它烧白了再舀，打出去又快又重；凉了的软绵绵。",
        "抢天地：把圆的「天」和方的「地」撞进对面的炉子。推磨：一块大磨盘，两边对着推。点灯：烧红的珠子碰到灯就归你，一颗点一盏，凉了的点不着；60 秒后灯多的赢。",
        "打年兽和五行，两边是一伙的。年兽冲谁，谁就顶住，对面打它的背；五块石头要推回各自的圈，太快会冲过头。",
        "两边人数随意，最多 8 对 8，空着的炉口由铁匠铺的人补上。",
        pay.zh + "。",
      ]
    : [
        "A stone lane with a forge at each end. Hold the screen to fire red-hot iron beads from your spout; they go where your finger is.",
        "Out of beads? The spout scoops some out of the fire by itself; let go and it is quicker. Wait until they glow white: they fly faster and hit harder. Cold ones barely push.",
        "Duel: knock Heaven (round) and Earth (square) into the other fire. Mill: one big stone, pushed from both ends. Lamps: a glowing bead lights the lantern it hits and it is yours, one bead, one lantern; most after 60 seconds wins.",
        "In Nian and Five both ends are on the same side. Whoever the Nian charges holds it while the others hit its back; five stones each go home to their own ring, and too fast slides past.",
        "Any number at each end, up to 8 v 8. The house plays the spouts nobody stands at.",
        pay.en + ".",
      ];
}
