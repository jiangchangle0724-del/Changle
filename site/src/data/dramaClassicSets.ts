import type { T } from "../i18n";

/* 戏精大赏 · 名场面: the two sets and the tips. The scenes themselves are in `dramaClassics.ts`, for whoever deals them; a screen imports from here. */

export type ClassicSet = "zh" | "en";

const t = (zh: string, en: string): T => ({ zh, en });

/** The two sets, as the host and the playbill name them. */
export const CSET_NAME: Record<ClassicSet, T> = {
  zh: t("中文影视", "Chinese film & TV"),
  en: t("英文影视", "English film & TV"),
};

/** For someone who has never acted, before a famous scene: five things that get the laugh. */
export const CLASSIC_TIPS: T[] = [
  t("不用一字不差：记住那句最有名的台词，其他的用自己的话说。", "No need to be word-perfect: nail the one famous line and say the rest your own way."),
  t("先学一个大家一眼认得出的东西：一个手势、一个眼神、一种走路的样子。", "Copy one thing everyone recognizes first: a gesture, a look, a way of walking."),
  t("演得夸张比演得像更好笑。声音放大，动作放慢。", "Bigger beats accurate. Louder voice, slower moves."),
  t("没看过原片？先点「看原片」看半分钟再上。", "Never seen it? Tap “Watch the original” for thirty seconds first."),
  t("忘词了，就看着对方把上一句重复一遍，观众会以为你是故意的。", "Lost your line? Repeat the other person's last line back at them. It'll look deliberate."),
];
