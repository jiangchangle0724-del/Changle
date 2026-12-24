/** 暗号上菜: the words its screens share (one phone, everyone's own, the big screen). */
import type { Lang } from "../../i18n";
import { COOP_ROUNDS, FIRST, SECOND, type Owner, type Team, type Trouble } from "../../shared/orderup/rules";

export const teamName = (team: Team, zh: boolean) => (team === "red" ? (zh ? "红汤队" : "Red broth") : zh ? "清汤队" : "Clear broth");
/** On the dish itself, so that it isn't told by colour alone. */
export const mark = (o: Owner, zh: boolean) => (o === "red" ? (zh ? "红" : "R") : o === "clear" ? (zh ? "清" : "C") : o === "chili" ? "!" : "–");
export const ownerName = (o: Owner, zh: boolean) => (o === "plain" ? (zh ? "路人菜" : "nobody's") : o === "chili" ? (zh ? "魔鬼椒" : "the devil pepper") : teamName(o, zh));

export const troubleSays = (what: Trouble, word: string | undefined, zh: boolean) => {
  switch (what) {
    case "empty":
      return zh ? "先写一个词" : "Write a word first";
    case "words":
      return zh ? "只能是一个词" : "One word only";
    case "same":
      return zh ? `「${word}」就在桌上，换一个` : `"${word}" is on the table. Pick another`;
    case "letter":
      return zh ? `和桌上的「${word}」有相同的字，换一个` : `It shares a character with "${word}" on the table. Pick another`;
    case "inside":
      return zh ? `和桌上的「${word}」太像了，换一个` : `Too close to "${word}" on the table. Pick another`;
  }
};

export const whySays = (o: { coop: boolean; winner: Team | null; why: "served" | "chili" | "rounds" | null }, zh: boolean) => {
  if (o.coop) return o.winner ? (zh ? "九道菜都上齐了" : "All nine are served") : o.why === "chili" ? (zh ? "掀到了魔鬼椒，锅翻了" : "That was the devil pepper. Over goes the pot") : zh ? "九个回合用完了，菜没上齐" : "Nine rounds gone, and dishes still waiting";
  const lost: Team = o.winner === "red" ? "clear" : "red";
  if (o.why === "chili") return zh ? `${teamName(lost, true)}掀到了魔鬼椒` : `${teamName(lost, false)} lifted the devil pepper`;
  return zh ? `${teamName(o.winner!, true)}的菜先上齐了` : `${teamName(o.winner!, false)} had all its dishes first`;
};

export function rulesText(lang: Lang, custom: boolean): string[] {
  return lang === "zh"
    ? [
        `桌上 25 道盖着的菜：先手队 ${FIRST} 道，后手队 ${SECOND} 道，路人菜 7 道，魔鬼椒 1 道。`,
        "分两队，每队一个传菜员。只有两个传菜员看得到底牌：哪道菜是哪队的。",
        "轮到哪队，传菜员说一个词加一个数字。「海边，3」就是有 3 道菜跟海边有关。除此之外什么都不能说，表情也收一收。",
        "队友商量好就掀盖子。掀到自己队的可以接着掀，最多「数字加 1」道，至少掀一道，想停就停。",
        "掀到路人菜或者对面的菜，换对面。掀到魔鬼椒，这队当场输。",
        "先把自己的菜上齐的队赢，对面替你掀出最后一道也算。",
        "暗号只能是一个词，不能是桌上还盖着的词，不能包含它，也不能跟它有相同的字。犯规就换对面，还要替对面上一道菜。",
        `2 到 3 个人就一起玩：一个人传菜，其他人掀，${COOP_ROUNDS} 个回合里上齐 ${FIRST} 道。`,
        custom ? "输的那队受罚；输在魔鬼椒上，罚两次。" : "输的那队喝一口；输在魔鬼椒上，喝两口。",
      ]
    : [
        `Twenty-five covered dishes: ${FIRST} belong to the team that starts, ${SECOND} to the other, 7 to nobody, and one is the devil pepper.`,
        "Two teams, each with a caller. Only the two callers can see whose dish is whose.",
        'On your team\'s turn, the caller says one word and one number. "Beach, 3" means three dishes have to do with the beach. Nothing else: no hints, no faces.',
        "The team talks it over and lifts lids. Find your own and you may go on, up to the number plus one. Lift at least one, and stop whenever you like.",
        "Somebody else's dish, or nobody's: the turn goes over. The devil pepper: your team loses on the spot.",
        "The first team with all its dishes served wins, even if the other side lifted the last one for you.",
        "A clue is a single word. It can't be a covered word on the table, or part of one, or have one inside it. Break that and the turn goes over, with one of the other side's dishes served for free.",
        `With two or three of you, play together: one calls, the rest lift, and you have ${COOP_ROUNDS} rounds to serve all ${FIRST}.`,
        custom ? "The losing team takes the penalty, twice if it was the devil pepper." : "The losing team drinks, twice if it was the devil pepper.",
      ];
}
