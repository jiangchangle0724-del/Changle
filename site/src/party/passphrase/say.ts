/** 接头暗号: the words its screens share (one phone, everyone's own, the big screen). */
import type { Lang } from "../../i18n";
import { FIRST, SECOND, type Owner, type Problem, type Team } from "../../shared/passphrase/rules";

export const teamName = (team: Team, zh: boolean) => (team === "red" ? (zh ? "红队" : "Red team") : zh ? "蓝队" : "Blue team");
/** (in its own colour, on a phone) */
export const teamShort = (team: Team, zh: boolean) => (zh ? teamName(team, true) : team === "red" ? "Red" : "Blue");
/** On the card itself, so that it isn't told by colour alone. */
export const mark = (o: Owner, zh: boolean) => (o === "red" ? (zh ? "红" : "R") : o === "blue" ? (zh ? "蓝" : "B") : o === "killer" ? "!" : "–");
export const ownerName = (o: Owner, zh: boolean) => (o === "civil" ? (zh ? "平民" : "a civilian") : o === "killer" ? (zh ? "刺客" : "the assassin") : o === "red" ? (zh ? "红队特工" : "a red agent") : zh ? "蓝队特工" : "a blue agent");
/** a clue's number: 0 and "as many as you like" too */
export const numberSays = (n: number) => (n < 0 ? "∞" : String(n));

export const troubleSays = ({ what, word }: Problem, zh: boolean) => {
  switch (what) {
    case "empty":
      return zh ? "先写一个词" : "Write a word first";
    case "words":
      return zh ? "只能是一个词" : "One word only";
    case "same":
      return zh ? `「${word}」就在桌上，换一个` : `"${word}" is on the table. Pick another`;
    case "letter":
      return zh ? `和桌上的「${word}」有相同的字，换一个` : `It shares a character with "${word}" on the table. Pick another`;
    case "talk":
      return zh ? `这就是「${word}」换了种语言，换一个` : `That's "${word}" in the other language. Pick another`;
    case "inside":
      return zh ? `和桌上的「${word}」太像了` : `Very close to "${word}" on the table`;
    case "sound":
      return zh ? `听起来像桌上的「${word}」` : `It sounds like "${word}" on the table`;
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
    return o.why === "killer" ? (zh ? "撞上了刺客" : "You walked into the assassin") : zh ? "对方的特工先到齐了" : "The other side got there first";
  }
  const lost: Team = o.winner === "red" ? "blue" : "red";
  if (o.why === "killer") return zh ? `${teamName(lost, true)}撞上了刺客` : `${teamName(lost, false)} walked into the assassin`;
  return zh ? `${teamName(o.winner!, true)}的特工先找齐了` : `${teamName(o.winner!, false)} found all its agents first`;
};

export function rulesText(lang: Lang, custom: boolean): string[] {
  return lang === "zh"
    ? [
        `桌上 25 个词，每个词后面藏着一个人：先手队的特工 ${FIRST} 个，后手队 ${SECOND} 个，平民 7 个，刺客 1 个。谁是谁，只有两个队长看得到，底牌在他们自己的手机上。`,
        "分红蓝两队，每队一个队长。轮到哪队，队长说一个词加一个数字：「海边，3」就是有 3 个词跟海边有关。除此之外什么都不能说，表情也收一收。",
        "队员商量好就翻牌，至少翻一张，最多翻「数字加 1」张。翻到自己人可以接着翻，想停就停。",
        "翻到平民或对方的特工，换对方。翻到刺客，这队当场输。",
        "先找齐自己特工的队赢，对方替你翻出最后一个也算。",
        "高手的数字：0 是「一张都不沾边」，∞ 是「不限」。这两种想翻几张翻几张，至少翻一张。",
        "暗号只能是一个词，按意思来，不能提示位置、字数和写法。中文：不能有桌上词里的任何一个字，不能用谐音，也不能只提示偏旁笔画，最好不超过四个字，成语可以。英文：不能是桌上词的变形，也不能是带着它的复合词。中英混着玩，还不能直接说桌上词的翻译。",
        "拿不准的，由对方队长说「同意」还是「犯规」。犯规就换对方，对方队长还可以先盖掉自己队的一个特工。",
        "2 个人合作：一个当队长，一个翻牌，每轮之后队长替对方盖掉一个特工，对方到齐就输。3 个人可以一起合作，也可以两个队长对决，中间那个人两边都帮。",
        custom ? "输的那队受罚；撞上刺客输的，罚两次。" : "输的那队喝一口；撞上刺客输的，喝两口。",
      ]
    : [
        `Twenty-five words, and somebody behind every one: ${FIRST} agents of the team that starts, ${SECOND} of the other, 7 civilians and 1 assassin. Only the two captains can see who is who: the key is on their own phones.`,
        'Two teams, a captain each. On your turn the captain says one word and one number: "Beach, 3" means three of the words have to do with the beach. Nothing else, and mind your face.',
        "The team talks it over and turns cards: at least one, at most the number plus one. Find your own agent and you may go on, or stop whenever you like.",
        "A civilian or one of theirs, and the turn goes over. The assassin, and you lose on the spot.",
        "The first team with all its agents found wins, even if the other side turned over the last one.",
        "Two numbers for experts: 0 means none of ours fit, ∞ means as many as you like. With either you may turn any number of cards, but at least one.",
        "A clue is one word and works by its meaning, not by where a card lies or how a word is spelled. In English: no form of a word on the table, and no compound with one inside. In Chinese: no character that is on the table, nothing that only sounds like it. With both languages out, no translating a card either.",
        "When it's a close call, the other captain allows it or calls a foul. A foul ends the turn, and that captain may first cover one of their own agents.",
        "Two people play together: one is captain, one guesses, and after every turn the captain covers one enemy agent. If they are all covered, you lose. Three can do the same, or be two captains with one agent guessing for both.",
        custom ? "The losing team takes the penalty, twice if it met the assassin." : "The losing team drinks, twice if it met the assassin.",
      ];
}
