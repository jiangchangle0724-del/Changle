import type { T } from "../i18n";

/*
 * 戏精大赏 · 不 NG 挑战: its words. (Light: the rules and every screen have it. The rules are engine/games/dramaNg.ts.)
 */
const t = (zh: string, en: string): T => ({ zh, en });

export const NG_NAME = t("不 NG 挑战", "One-take challenge");

/** The teams, in the order they're dealt. `gel`: their colour's token. */
export const NG_SIDES: { name: T; who: T; gel: string }[] = [
  { name: t("红队", "Red team"), who: t("红队", "the Reds"), gel: "--gel-coral" },
  { name: t("蓝队", "Blue team"), who: t("蓝队", "the Blues"), gel: "--gel-cyan" },
  { name: t("绿队", "Green team"), who: t("绿队", "the Greens"), gel: "--gel-mint" },
  { name: t("黄队", "Yellow team"), who: t("黄队", "the Yellows"), gel: "--gel-lemon" },
];
export const ngSide = (k: number) => NG_SIDES[k] ?? NG_SIDES[0];

/** What an NG was for (`DramaNgRow.whys`): a judge's tap once it has been called. */
export const NG_WHYS: T[] = [t("笑场了", "Laughing"), t("忘词了", "Forgot a line"), t("词不对", "Wrong words"), t("表情不像", "Wrong face")];
/** The same in a word, where all four are side by side. */
export const NG_WHYS_SHORT: T[] = [t("笑场", "Laugh"), t("忘词", "Forgot"), t("词错", "Words"), t("表情", "Face")];

/** A time on the board: 48.3 秒, and past a minute 1 分 12.4 秒. */
export function ngTime(ms: number, zh: boolean): string {
  const all = Math.round(ms / 100) / 10;
  const m = Math.floor(all / 60);
  const s = (all - m * 60).toFixed(1);
  if (!m) return zh ? `${s} 秒` : `${s} s`;
  return zh ? `${m} 分 ${s} 秒` : `${m}:${s.padStart(4, "0")}`;
}
/** A clock that's going: 0:37.4 */
export function ngClock(ms: number): string {
  const all = Math.max(0, Math.floor(ms / 100)) / 10;
  const m = Math.floor(all / 60);
  return `${m}:${(all - m * 60).toFixed(1).padStart(4, "0")}`;
}
