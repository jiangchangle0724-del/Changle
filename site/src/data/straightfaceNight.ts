/**
 * 一本正经: tonight's dictionary. At the end of a game everyone at the table is an entry in it: what
 * kind of word their name has become, what it means, and how to use it. Two of each, so a table that
 * plays twice doesn't read the same page twice. `{name}` is theirs. Teasing, never unkind, nothing
 * about drinking (a family's table reads it too).
 */
import type { T } from "../i18n";
import type { Trait } from "../shared/straightface/night";

const t = (zh: string, en: string): T => ({ zh, en });
export type Sense = { kind: T; means: T; use: T };
const VERB = t("动", "v.");
const NOUN = t("名", "n.");
const ADJ = t("形", "adj.");

export const SENSES: Record<Trait, [Sense, Sense]> = {
  fooled: [
    { kind: VERB, means: t("面不改色地瞎编，还有人信。", "to make things up without blinking, and be believed."), use: t("别跟我{name}，说实话。", "“Don’t you {name} me. Tell the truth.”") },
    { kind: NOUN, means: t("看起来最靠得住的那句瞎话。", "the lie that sounds the most like the truth."), use: t("差点信了，原来是一句{name}。", "“I nearly fell for it. Pure {name}.”") },
  ],
  sawThrough: [
    { kind: NOUN, means: t("测谎仪的一种，不用插电。", "a lie detector that needs no batteries."), use: t("这话你敢当着{name}说吗？", "“Would you say that in front of {name}?”") },
    { kind: VERB, means: t("看你一眼，就知道你在编。", "to look at you once and know you are making it up."), use: t("别编了，他已经{name}你了。", "“Give it up. You’ve been {name}’d.”") },
  ],
  believed: [
    { kind: ADJ, means: t("说什么别人都信的。", "so honest that people simply believe you."), use: t("他长了一张很{name}的脸。", "“What a {name} sort of face.”") },
    { kind: NOUN, means: t("真话，而且有人信。今晚少见。", "the truth, and somebody believing it. Rare tonight."), use: t("难得听到一句{name}。", "“At last, a bit of {name}.”") },
  ],
  doubted: [
    { kind: ADJ, means: t("说了真话，没人信的。", "telling the truth and not being believed."), use: t("我这回真的很{name}。", "“I feel so {name} right now.”") },
    { kind: VERB, means: t("把真的讲得像假的。", "to tell the truth so that it sounds made up."), use: t("本来是真的，让他一{name}就没人信了。", "“It was true until he {name}’d it.”") },
  ],
  caught: [
    { kind: VERB, means: t("编到一半，脸上多了个问号。", "to get a question mark stuck on you mid-story."), use: t("慢点说，小心{name}了。", "“Slow down, or you’ll {name}.”") },
    { kind: NOUN, means: t("故事里最先露出来的那条马脚。", "the part of a story that gives it away."), use: t("你这个解释，{name}太明显了。", "“Your {name} is showing.”") },
  ],
  misled: [
    { kind: VERB, means: t("真心诚意地相信一句瞎话。", "to believe a lie with all one’s heart."), use: t("我差点又{name}了。", "“I nearly did a {name} again.”") },
    { kind: ADJ, means: t("心地善良，听什么都点头的。", "kind-hearted, and nodding at everything."), use: t("他人很{name}，说什么都信。", "“He’s very {name}. Tell him anything.”") },
  ],
  spotted: [
    { kind: NOUN, means: t("指南针的一种，专指老实人。", "a compass that points at honest people."), use: t("跟着{name}指，准没错。", "“Just follow {name}’s finger.”") },
    { kind: VERB, means: t("一伸手就指对。", "to point, and be right."), use: t("别猜了，让他{name}一下。", "“Stop guessing. Have him {name} it.”") },
  ],
  unheard: [
    { kind: VERB, means: t("编得很用心，可惜没人信。", "to make things up with great care, and no result."), use: t("他{name}了半天，没人理。", "“A whole minute of {name}, and nobody bought it.”") },
    { kind: NOUN, means: t("一个没人相信的好故事。", "a perfectly good story nobody believed."), use: t("又是一个{name}，可惜了。", "“Another {name}. What a waste.”") },
  ],
  came: [
    { kind: NOUN, means: t("今晚坐在这桌的人。", "someone who sat at this table tonight."), use: t("下回还叫上{name}。", "“Let’s have {name} along next time.”") },
    { kind: NOUN, means: t("最会听别人编的人。", "one who listens best while others make things up."), use: t("说吧，有{name}听着。", "“Go on. {name} is listening.”") },
  ],
};
