/** 接头暗号: the words its screens share (one phone, everyone's own, the big screen). */
import type { Lang } from "../../i18n";
import { FIRST, isZh, SECOND, type Owner, type Problem, type Team } from "../../shared/passphrase/rules";
import { RADIO, type Radio } from "./who";

/**
 * How wide a word is, in heights of its letters: a Chinese character is as wide as it is tall, a Latin letter is what it is
 * ("Mummy" isn't "Lilly"; Figtree's widths, rounded up). Of two words, each on its line, the longer one.
 */
export const wide = (word: string) =>
  isZh(word)
    ? [...word].length
    : Math.max(...word.split(" ").map((w) => [...w].reduce((sum, c) => sum + (/[mw]/i.test(c) ? 0.92 : /[ijlI]/.test(c) ? 0.3 : /[frt]/.test(c) ? 0.42 : /[A-Z]/.test(c) ? 0.72 : 0.6), 0)));

/** A whole line of it, for a button that has to have all of its words on one. */
export const wideLine = (line: string) => (isZh(line) ? [...line].length : wide(line.replace(/ /g, "i")));

/* (Unbounded's letters at 800, in hundredths of their height) */
const INK = Object.fromEntries(
  "a84 b83 c78 d85 e75 f61 g83 h80 i34 j34 k77 l34 m123 n81 o81 p83 q83 r57 s77 t62 u80 v79 w116 x75 y80 z71 A98 B90 C95 D94 E81 F79 G97 H95 I37 J82 K89 L78 M126 N99 O97 P83 Q98 R87 S86 T83 U89 V96 W138 X90 Y94 Z82"
    .split(" ")
    .map((s) => [s[0], +s.slice(1) / 100]),
);
/**
 * The same in the display face, all of it on one line. Its letters are wider, and not all by as much ("War" by half again,
 * "Zoo" by a quarter), so here each has its own width: what is set by this always has the room.
 */
export const wideInk = (word: string) => [...word].reduce((sum, c) => sum + (INK[c] ?? (c > "\u2e80" ? 1 : /[\s'’.,!:-]/.test(c) ? 0.4 : 1)), 0);

export const teamName = (team: Team, zh: boolean) => (team === "red" ? (zh ? "红队" : "Red team") : zh ? "蓝队" : "Blue team");
/** (in its own colour, on a phone) */
export const teamShort = (team: Team, zh: boolean) => (zh ? teamName(team, true) : team === "red" ? "Red" : "Blue");
/** On the card itself, so that it isn't told by colour alone. */
export const mark = (o: Owner, zh: boolean) => (o === "red" ? (zh ? "红" : "R") : o === "blue" ? (zh ? "蓝" : "B") : o === "killer" ? "!" : "–");
export const ownerName = (o: Owner, zh: boolean) => (o === "civil" ? (zh ? "住户" : "a neighbour") : o === "killer" ? (zh ? "刺客" : "the assassin") : o === "red" ? (zh ? "红队特工" : "a red agent") : zh ? "蓝队特工" : "a blue agent");
/** a clue's number: 0 and "as many as you like" too */
export const numberSays = (n: number) => (n < 0 ? "∞" : String(n));

/** So many found in one go, shouted over the building. */
export const streakSays = (n: number, zh: boolean) => (zh ? ["二连敲!", "三连敲!", "四连敲!!", "神仙队长!!"] : ["Two in a row!", "Three in a row!", "Four in a row!!", "Unbelievable!!"])[Math.min(n, 5) - 2];

/** Somebody takes their time, and after so many seconds headquarters has something to say about it. `eve`: it is the last day of the year. */
const SLOW = {
  call: [[20, "slow-1"], [45, "slow-2"], [75, "slow-3"], [110, "slow-4"], [150, "slow-5"]],
  pick: [[40, "argue-1"], [75, "argue-2"], [110, "argue-3"]],
} as const satisfies Record<string, readonly (readonly [number, Radio])[]>;
export function slowSays(phase: keyof typeof SLOW, seconds: number, eve: boolean): Radio | null {
  const line = [...SLOW[phase]].reverse().find(([from]) => seconds >= from)?.[1] ?? null;
  return eve && line === "slow-3" ? "slow-eve" : line;
}
export const radioSays = (line: Radio, zh: boolean) => `${zh ? "总部：" : "HQ: "}${RADIO[line][zh ? "zh" : "en"].replace(/。$/, "")}`;
/** Who has turned the sand-glass over (headquarters only says that somebody has). `just`: a moment ago. */
export const glassOn = (who: string, zh: boolean, just = true) => `${who}${zh ? " 翻了沙漏" : " turned the sand\u2060-\u2060glass"}${just ? (zh ? "，还有一分钟" : ": one minute") : ""}`;

export const troubleSays = ({ what, word }: Problem, zh: boolean) => {
  switch (what) {
    case "empty":
      return zh ? "先写一个词" : "Write a word first";
    case "words":
      return zh ? "只能是一个词" : "One word only";
    case "same":
      return zh ? `「${word}」就在窗上，换一个` : `"${word}" is on a blind. Pick another`;
    case "letter":
      return zh ? `和窗上的「${word}」有相同的字，换一个` : `It shares a character with "${word}" on a blind. Pick another`;
    case "talk":
      return zh ? `这就是「${word}」换了种语言，换一个` : `That's "${word}" in the other language. Pick another`;
    case "inside":
      return zh ? `和窗上的「${word}」太像了` : `Very close to "${word}" on a blind`;
    case "sound":
      return zh ? `听起来像窗上的「${word}」` : `It sounds like "${word}" on a blind`;
    case "long":
      return zh ? "有点长，像一句话" : "A bit long for one word";
  }
};
/** A clue the phone isn't sure about goes to the other captain. */
export const doubtSays = (p: Problem, zh: boolean) => `${troubleSays(p, zh)}${zh ? "，要对方队长点头" : ". The other captain decides"}`;

export const wonSays = (o: { coop: boolean; winner: Team | null }, zh: boolean) => (o.coop ? (o.winner === "red" ? (zh ? "全员接上头了！" : "Every agent found!") : zh ? "行动失败" : "Mission failed") : zh ? `${teamName(o.winner!, true)}赢了` : `${teamName(o.winner!, false)} wins`);

export const whySays = (o: { coop: boolean; winner: Team | null; why: "found" | "killer" | null }, zh: boolean, enemies: number) => {
  if (o.coop) {
    if (o.winner === "red") return zh ? `对方还有 ${enemies} 个特工没露面，越多越厉害` : `${enemies} enemy agents never showed. The more, the better`;
    return o.why === "killer" ? (zh ? "撞上了刺客" : "You walked into the assassin") : zh ? "对方的特工先走光了" : "All of theirs got away first";
  }
  const lost: Team = o.winner === "red" ? "blue" : "red";
  if (o.why === "killer") return zh ? `${teamName(lost, true)}撞上了刺客` : `${teamName(lost, false)} walked into the assassin`;
  return zh ? `${teamName(o.winner!, true)}的特工先找齐了` : `${teamName(o.winner!, false)} found all its agents first`;
};

export function rulesText(lang: Lang, custom: boolean): string[] {
  return lang === "zh"
    ? [
        `一栋楼 25 扇窗，窗帘上写着词，帘子后面藏着人：先手队的特工 ${FIRST} 个，后手队 ${SECOND} 个，住户 7 个，刺客 1 个。谁是谁，只有两个队长看得到，底牌在他们自己的手机上。`,
        "分红蓝两队，每队一个队长。轮到哪队，队长说一个词加一个数字：「海边，3」就是有 3 个词跟海边有关。除此之外什么都不能说，表情也收一收。",
        "队员商量好就去敲窗，至少敲一扇，最多敲「数字加 1」扇。敲到自己人，他跳伞下楼上你们的车，你们可以接着敲，想停就停。",
        "敲到住户或对方的特工，换对方。敲到刺客，这队当场输。",
        "先找齐自己特工的队赢，对方替你敲出最后一个也算。",
        "高手的数字：0 是「一扇都不沾边」，∞ 是「不限」。这两种想敲几扇敲几扇，至少敲一扇。",
        "暗号只能是一个词，按意思来，不能提示位置、字数和写法。中文：不能有窗上词里的任何一个字，不能用谐音，也不能只提示偏旁笔画，最好不超过四个字，成语可以。英文：不能是窗上词的变形，也不能是带着它的复合词。中英混着玩，还不能直接说窗上词的翻译。",
        "拿不准的，由对方队长说「同意」还是「犯规」。犯规就换对方，对方队长还可以先接走自己队的一个特工。",
        "各用手机玩：队长想了一分钟还没报，或者半分钟没人敲窗，等着的人就能翻沙漏。翻过来只给一分钟，时间到就换对方。",
        "2 个人合作：一个当队长，一个敲窗，每轮之后队长替对方放走一个特工，对方走光就输。3 个人可以一起合作，也可以两个队长对决，中间那个人两边都帮。",
        custom ? "输的那队受罚；撞上刺客输的，罚两次。" : "输的那队喝一口；撞上刺客输的，喝两口。",
      ]
    : [
        `A building with twenty-five windows, a word on every blind, and somebody behind it: ${FIRST} agents of the team that starts, ${SECOND} of the other, 7 neighbours and 1 assassin. Only the two captains can see who is who: the key is on their own phones.`,
        'Two teams, a captain each. On your turn the captain says one word and one number: "Beach, 3" means three of the words have to do with the beach. Nothing else, and mind your face.',
        "The team talks it over and knocks: on at least one window, at most the number plus one. Find your own agent, who takes a parachute down to your van, and you may go on, or stop whenever you like.",
        "A neighbour or one of theirs, and the turn goes over. The assassin, and you lose on the spot.",
        "The first team with all its agents found wins, even if the other side knocked on the last one.",
        "Two numbers for experts: 0 means none of ours fit, ∞ means as many as you like. With either you may knock on any number of windows, but at least one.",
        "A clue is one word and works by its meaning, not by where a window is or how a word is spelled. In English: no form of a word on a blind, and no compound with one inside. In Chinese: no character that is on a blind, nothing that only sounds like it. With both languages out, no translating a word either.",
        "When it's a close call, the other captain allows it or calls a foul. A foul ends the turn, and that captain may first get one of their own agents out.",
        "With a phone each: once a captain has thought for a minute, or nobody has knocked for half a minute, whoever is waiting can turn the sand-glass. One minute, and then the turn goes over.",
        "Two people play together: one is captain, one knocks, and after every turn the captain lets one enemy agent get away. If they all get away, you lose. Three can do the same, or be two captains with one agent guessing for both.",
        custom ? "The losing team takes the penalty, twice if it met the assassin." : "The losing team drinks, twice if it met the assassin.",
      ];
}
