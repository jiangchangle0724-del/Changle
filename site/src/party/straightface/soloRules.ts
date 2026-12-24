/**
 * 一个人当裁判 (SoloStraightFace.tsx), without a screen: how many words, whose day it is, and what five verdicts make
 * of somebody. Which words, and who says what about them, is soloDeal.ts.
 */
import type { T } from "../../i18n";
import type { Level } from "../../shared/straightface/types";

export const WORDS = 5;

/** A word as somebody alone needs it, in one language: what the dictionary has, and what the three may say it is (scripts/serious_words.ts). */
export type SoloCard = { id: string; pack: string; level: Level; term: T; means: string; fact: string; honest: string; lies: string[] };
/** What one of the three says it is, and whether that is what is in the dictionary. */
export type Claim = { says: string; honest: boolean };
export type Hearing = { card: SoloCard; claims: readonly [Claim, Claim, Claim] };

/** The day as a number, in this phone's own time: one more every midnight. */
export const dayOf = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

/** What somebody is who believed the right one this often out of five: their entry in the dictionary. */
export type Self = { kind: T; means: T; use: T };
const t = (zh: string, en: string): T => ({ zh, en });
export const SELVES: readonly [Self, Self, Self, Self, Self, Self] = [
  { kind: t("名", "n."), means: t("理想的听众。谁都想坐在旁边编。", "The perfect audience. Every liar wants the next seat."), use: t("这位来不来？来的话，我再练两段。", "Is this one coming? Then I’ll practise two more.") },
  { kind: t("动", "v."), means: t("先点头，后动脑子。", "To nod first and think later."), use: t("别光点头，你倒是问一句啊。", "Stop nodding and ask him something.") },
  { kind: t("名", "n."), means: t("耳根子软的人。见了正经脸就弯。", "A soft touch. Bends at the first straight face."), use: t("让耳根子软的那位坐我对面。", "Put the soft touch across from me.") },
  { kind: t("动", "v."), means: t("半信半疑。信的那半还常常不对。", "To half believe. Not always the right half."), use: t("他半信半疑地点了头，点错了。", "I half believed her. It was the other half.") },
  { kind: t("形", "adj."), means: t("不好骗。最多骗得了一回。", "Hard to fool. Once, maybe. Never twice."), use: t("换个人骗吧，这位不好骗。", "Try somebody else. This one is hard to fool.") },
  { kind: t("名", "n."), means: t("测谎仪。不用插电，从不出错。", "A lie detector. No batteries, no mistakes."), use: t("别编了，测谎仪在这儿坐着呢。", "Don’t even try. They brought the lie detector.") },
];
