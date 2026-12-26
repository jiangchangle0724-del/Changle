import type { Lang } from "../../i18n";
import type { Kind, Side } from "../../shared/saynext/rules";

/** 接得上's words (docs/briefs/saynext.md): each language its own. */
export const sideName = (s: Side, zh: boolean) => (s === "left" ? (zh ? "橙队" : "Orange") : zh ? "紫队" : "Violet");
/** 橙 and 紫, wherever a team is seen */
export const SIDE_COLOR: Record<Side, string> = { left: "var(--gel-tangerine)", right: "var(--gel-violet)" };
export const KIND: Record<Kind, { zh: string; en: string; short?: { zh: string; en: string }; /** the rule, in one line under the card */ rule: { zh: string; en: string } }> = {
  idiom: { zh: "成语接龙", en: "Idiom chain", short: { zh: "成语", en: "Idioms" }, rule: { zh: "最后一个字，接着开头", en: "Start with the last character" } },
  shape: { zh: "叠词轮着说", en: "Doubled words", short: { zh: "叠词", en: "Doubled" }, rule: { zh: "一人一个，说过的不算", en: "One each, no repeats" } },
  letters: { zh: "首字母造句", en: "Pinyin initials", short: { zh: "首字母", en: "Initials" }, rule: { zh: "按拼音首字母，说一句话", en: "A sentence from the pinyin initials" } },
  last: { zh: "尾字母接词", en: "Last Letter", short: { zh: "尾字母", en: "Last Letter" }, rule: { zh: "最后一个字母，接着开头", en: "Start with the last letter" } },
  chain: { zh: "英文词接龙", en: "Word Chain", short: { zh: "接词", en: "Word Chain" }, rule: { zh: "后半个词，接着开头", en: "Start with the last half: rainbow, bow tie" } },
  initials: { zh: "英文首字母造句", en: "Initials", short: { zh: "造句", en: "Initials" }, rule: { zh: "按首字母，说一句英文", en: "Make a sentence from the letters" } },
};
export const kindName = (k: Kind, zh: boolean) => KIND[k][zh ? "zh" : "en"];

export function rulesText(lang: Lang, custom: boolean): string[] {
  return lang === "zh"
    ? [
        "分两队，手机放中间当话筒。屏幕上是一根烧着的引线，在谁那边谁就得接。",
        "大声说出答案，拍一下手机，引线就到对面。每次 10 秒，越接越快，最短 4 秒。造句多给一倍时间。",
        "点对面一个人的名字再拍过去，就只能由那个人接。",
        "三种题：成语接龙，最后一个字接着开头；叠词，像「绿油油」，轮着说；首字母造句，s t y d s，上堂要抖擞。",
        "说过的不能再说。觉得对方说的不算，点「不算」，引线停住，大家来定。不算就退回去重说。每局每队能喊错两次。",
        `引线烧完在谁手里，谁输这局。三局两胜，输的队${custom ? "全队受罚" : "一人一口"}。`,
      ]
    : [
        "Two teams, one phone in the middle. The fuse on it is burning, and whoever's side it's on has to answer.",
        "Say your answer out loud and slap the phone: the fuse goes over. You get 10 seconds, then less every time, down to 4. Sentences get twice as long.",
        "Slap a name instead and only that person may answer.",
        "Three kinds. Last Letter: tiger, rabbit, turtle. Word Chain: rainbow, bow tie, tie break. Initials: make a sentence from the letters.",
        "No repeats. If theirs doesn't count, tap Doesn't count: the fuse waits while everybody decides. A bad answer goes back to be said again. Each team gets two wrong objections a round.",
        `If it burns out on your side, you lose the round. Best of three, and the losing team ${custom ? "takes the penalty" : "takes a sip each"}.`,
      ];
}
