import type { T } from "../i18n";

/** 戏精大赏 · how to act, whatever the scene (each scene's own guide is in `dramaGuide.ts`). */
const t = (zh: string, en: string): T => ({ zh, en });

/** How any scene can go, when it has no guide of its own. */
export const GENERIC_BEATS: T[] = [
  t("开场：一个人发现出事了，把大家叫过来。", "Someone discovers what's happened and calls everyone over."),
  t("每个人说自己当时在干什么，别人追问一个细节。", "Each person says where they were; the others press for one detail."),
  t("剧情反转弹出来以后，大家重新解释一次。", "When the twist pops up, everyone explains themselves again."),
  t("最后每人说一句话，让观众相信你。", "To finish, one line each to convince the audience."),
];

/** On a 新手 table the first tip says to read the script, not to make it up. */
export const STARTER_TIP: T = t("台词本上的话照着念就行，念错了也没关系；念完了想多说一句，就用自己的话。", "Just read your script out; stumbles are fine. Once you've read a line, add one of your own if you like.");

/** Five things that make anyone's scene work, for a first-timer. */
export const FIRST_TIME_TIPS: T[] = [
  t("不用背台词，用自己的话说，说错了也没关系。", "No lines to learn. Say it your own way; nobody minds a stumble."),
  t("一开口先说清楚你是谁、你在干什么，比如「我是奶奶，我刚包完饺子」。", "Open by saying who you are and what you're doing: “I'm Grandma, and I just finished the dumplings.”"),
  t("声音大一点、说慢一点，说话时看着对方，别看手机。", "Louder and slower than feels natural. Look at the others, not your phone."),
  t("别人说完，你接一句「等一下，你刚才说……」，戏就接下去了。", "When someone finishes, jump in with “Hold on, you just said...” and the scene keeps rolling."),
  t("每个人都有秘密：好人也要藏，坏人别承认。被问住了，就反问回去。", "Everyone has a secret. The innocent hide theirs too; the culprit never confesses. Stuck? Answer with a question."),
];
