/**
 * What the night's host says (host.ts plays it; scripts/superlatives_voices.ts records it, and every title,
 * once), and what each recording is called. Nothing of the page in here: a script reads it too.
 */
import { isHotTitle, TITLES } from "../../data/superlatives";
import type { T } from "../../i18n";

export type Tongue = "zh" | "en";
const t = (zh: string, en: string): T => ({ zh, en });

/** What the host says besides the titles; several ways, where a night would hear it again and again. */
export const HOST = {
  welcome: [t("欢迎来到颁奖夜！", "Welcome to awards night!")],
  year: [t("欢迎来到年度颁奖夜！", "Welcome to the awards of the year!")],
  next: [t("下一个奖！", "Next award!"), t("接下来这个奖！", "And now, this one!"), t("坐稳了，下一个奖！", "Hold on to your seats!"), t("重头戏来了！", "Here comes a big one!")],
  last: [t("今晚最后一个奖！", "The last award of the night!")],
  goes: [t("得奖的是……", "And the award goes to..."), t("这个奖，颁给……", "And the winner is..."), t("信封里的名字是……", "And the name in the envelope is...")],
  won: [
    t("恭喜！实至名归！", "Congratulations! Well deserved!"),
    t("掌声在哪里？", "Come on, let's hear it!"),
    t("来，说两句！", "Speech! Speech!"),
    t("不意外，一点都不意外！", "No surprise there!"),
    t("这个奖，没人跟你抢！", "Nobody else even came close!"),
    t("众望所归！", "The people have spoken!"),
  ],
  tie: [t("平手！一起上台！", "It's a tie! Come on up, all of you!")],
  three: [t("三！", "Three!")],
  two: [t("二！", "Two!")],
  one: [t("一！", "One!")],
  point: [t("指！", "Point!")],
  photo: [t("来，全场大合照！", "Group photo, everybody!")],
} satisfies Record<string, T[]>;
export type Cue = keyof typeof HOST;

/** The titles are recorded up to here, by place: the 18+ ones of 2026-12-24 after it are not (tests/superlatives-host.test.ts looks). */
export const RECORDED = 232;
/** How the host puts a title: read out; or (an 18+ one without a recording) bleeped, as television would; or nothing. */
export function saidHow(t: T): "read" | "bleep" | null {
  const at = TITLES.findIndex((x) => x.zh === t.zh);
  return at >= 0 && at < RECORDED ? "read" : isHotTitle(t) ? "bleep" : null;
}

/** A recording's name: its words, as a number in letters (the script names what it makes by this too). */
export function nameOf(line: string): string {
  let h = 2166136261;
  for (const c of new TextEncoder().encode(line)) h = Math.imul(h ^ c, 16777619) >>> 0;
  return h.toString(36).padStart(7, "0");
}

/** How a title is announced: the night's first with a welcome, the last as the last; one swapped for another in the same round (`again`) just read. */
export const leadIn = (o: { round: number; total: number; year: boolean; again: boolean }): Cue | null => (o.again ? null : o.round === 1 ? (o.year ? "year" : "welcome") : o.round >= o.total ? "last" : "next");
