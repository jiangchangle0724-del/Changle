// 闯关: what this phone has got through (hc.levels), the hat won there that its 团子 has on (hc.hat), and
// what a level's goals are called. A star once earned stays, whichever try it came in; a level opens once
// the one before it is through, or has been lost three times (nobody is stuck for good). Nothing breaks
// without storage: the next visit starts from the first.
import type { Level } from "../room/computers";
import { dayIn } from "../room/daily";
import { CHAPTER, isLimit, LEVELS, wanted, type GoalNow, type LevelSpec } from "../room/levels";
import { asHat, HATS, type Hat } from "./dango";
import { currentLang, t, type Key } from "./i18n";

const KEPT = "hc.levels";
const HAT_KEPT = "hc.hat";
/** lost this often, the next one opens all the same */
export const LET_BY = 3;

/** a level so far: its stars, one bit each, and how often it was lost before it was got through */
export interface LevelRecord {
  stars: number;
  lost: number;
}
export type Records = readonly LevelRecord[];

const whole = (value: unknown, most: number) => (Number.isInteger(value) && (value as number) >= 0 ? Math.min(value as number, most) : 0);

export function loadLevels(): Records {
  let kept: unknown = null;
  try {
    kept = JSON.parse(localStorage.getItem(KEPT) ?? "null");
  } catch {
    // private mode, or something else wrote there: from the start
  }
  const list = Array.isArray(kept) ? kept : [];
  return LEVELS.map((_, index) => {
    const [stars, lost] = Array.isArray(list[index]) ? (list[index] as unknown[]) : [];
    const known = whole(stars, 7);
    // (no star without the first)
    return { stars: known & 1 ? known : 0, lost: whole(lost, 99) };
  });
}

function keep(records: Records): void {
  try {
    localStorage.setItem(KEPT, JSON.stringify(records.map(({ stars, lost }) => [stars, lost])));
  } catch {
    // private mode: forgotten next time
  }
}

/** One try at a level is over: its stars join the ones there, or it's one more time lost. */
export function afterTry(records: Records, id: number, end: { passed: boolean; stars: readonly boolean[] }): Records {
  const bits = end.stars.reduce((sum, star, index) => sum | (star ? 1 << index : 0), 0);
  const next = records.map((record, index) => (index !== id - 1 ? record : end.passed ? { ...record, stars: record.stars | bits } : { ...record, lost: record.stars ? record.lost : record.lost + 1 }));
  keep(next);
  return next;
}

/** a star, on a 24 grid */
export const STAR = "M12 2.8l2.75 5.75 6.3.85-4.6 4.4 1.13 6.25L12 17l-5.58 3.05 1.13-6.25-4.6-4.4 6.3-.85z";
export const starCount = (record: LevelRecord): number => (record.stars & 1) + ((record.stars >> 1) & 1) + ((record.stars >> 2) & 1);
export const allStars = (records: Records): number => records.reduce((sum, record) => sum + starCount(record), 0);
/** may it be played: the first, one already through, or one whose last is through (or lost often enough) */
export const isOpen = (records: Records, id: number): boolean => {
  if (id === 1) return true;
  if (!records[id - 1]) return false;
  const before = records[id - 2];
  return records[id - 1].stars > 0 || before.stars > 0 || before.lost >= LET_BY;
};
/**
 * Where you are: the furthest one open that isn't through yet (one skipped on the way stays behind, still
 * open); all of them through, the first that's short of a star, or the last.
 */
export function whereNow(records: Records): number {
  for (let id = records.length; id > 0; id--) if (!records[id - 1].stars && isOpen(records, id)) return id;
  const short = records.findIndex((record) => record.stars < 7);
  return short >= 0 ? short + 1 : records.length;
}

/** A chapter's hat (dango.ts draws them) is yours once all eight of its levels are through: how many are still to go. */
export const toHat = (records: Records, hat: Hat): number => (hat ? records.slice((hat - 1) * CHAPTER, hat * CHAPTER).filter((record) => !record.stars).length : 0);
export const hatsWon = (records: Records): Hat[] => HATS.filter((hat) => toHat(records, hat) === 0);
export const hatName = (hat: Hat): string => t(`hat${hat}` as Key);

/** the one this phone's 团子 has on (0: none), in every room it goes to */
export function savedHat(): Hat {
  try {
    const hat = asHat(Number(localStorage.getItem(HAT_KEPT)));
    return hat && toHat(loadLevels(), hat) === 0 ? hat : 0;
  } catch {
    return 0;
  }
}
export function saveHat(hat: Hat): void {
  try {
    localStorage.setItem(HAT_KEPT, String(hat));
  } catch {
    // private mode: forgotten next time
  }
}

/** a level's own name */
export const levelName = (id: number): string => t(`lv${id}` as Key);
/**
 * A day (room/daily.ts counts them) in the parts it's said in: the month (12, Dec), the date and the weekday (周四, Thu).
 * A day's number counts whole days from 1970's first: that many on from it, whatever the phone thinks of the time here.
 */
export function dayParts(day: number): { m: string; d: number; weekday: string } {
  const date = new Date(day * 86_400_000);
  const said = (options: Intl.DateTimeFormatOptions, lang: string) => date.toLocaleDateString(lang, { ...options, timeZone: "UTC" });
  const zh = currentLang() === "zh";
  return { m: zh ? String(date.getUTCMonth() + 1) : said({ month: "short" }, "en-US"), d: date.getUTCDate(), weekday: said({ weekday: "short" }, zh ? "zh-CN" : "en-US") };
}
/** 12 月 24 日, Dec 24 */
export const dayDate = (day: number): string => t("dayDate", { m: dayParts(day).m, d: dayParts(day).d });
/** What a level goes by, wherever it's named: its number and its name, or 今日一关 and its date. */
export function levelHead(id: number): [string, string] {
  const day = dayIn(id);
  return day === null ? [t("levelNo", { n: id }), levelName(id)] : [t("today"), dayDate(day)];
}

/** A goal in words. */
export function goalText(spec: LevelSpec, { k, n }: Pick<GoalNow, "k" | "n">): string {
  switch (k) {
    case "tags":
      return t("goalTags", { n });
    case "quest":
      return t(n === 1 ? "goalQuest" : "goalQuests", { n });
    case "passes":
      return t("goalPasses", { n });
    case "worn":
      return t("goalWorn", { n });
    case "win":
      return spec.play === "gauntlet" ? t("goalChampion") : spec.play === "hot" ? t("goalLastIn") : spec.play === "crown" ? t("goalCrownWin", { n: spec.crown ?? 30 }) : t("goalRace", { n: spec.first ?? 0 });
    case "top":
      return t(spec.play === "statues" ? (n === 1 ? "goalFirstHome" : "goalHome") : spec.play === "gauntlet" ? "goalPlace" : "goalLast", { n });
    case "clean":
      return t(n === 0 ? "goalClean" : "goalCleanN", { n });
    case "hidden":
      return t(n === 0 ? "goalHidden" : "goalHiddenN", { n });
    case "still":
      return t(n === 0 ? "goalStill" : "goalStillN", { n });
    case "burnt":
      return t(n === 0 ? "goalBurnt" : "goalBurntN", { n });
    case "fists":
      return t(n === 0 ? "goalFists" : "goalFistsN", { n });
    case "fast":
      return t("goalFast", { n });
  }
}

/** What's odd about a level, in a word or two and in a line (its hearts and its punches count too). */
export function twistsOf(spec: LevelSpec): { key: string; name: string; why: string }[] {
  const list = (spec.twists ?? []).map((twist) => {
    const key = `twist${twist[0].toUpperCase()}${twist.slice(1)}`;
    return { key: twist as string, name: t(key as Key, { n: twist === "hold" ? spec.seconds ?? 0 : spec.fists ?? 0 }), why: t(`${key}Why` as Key) };
  });
  if (spec.hearts) list.push({ key: "hearts", name: t("twistHearts", { n: spec.hearts }), why: t("twistHeartsWhy", { n: spec.hearts }) });
  return list;
}

/** Who's against you, the sharpest last: how many of each kind. */
const RIVAL: Record<Level, Key> = { [-1]: "rivalsClueless", 0: "rivalsEasy", 1: "rivalsFair", 2: "rivalsSharp" };
export const rivalsOf = (spec: LevelSpec): { level: Level; n: number; text: string }[] =>
  ([-1, 0, 1, 2] as const).map((level) => ({ level, n: spec.rivals.filter((rival) => rival === level).length })).filter(({ n }) => n > 0).map(({ level, n }) => ({ level, n, text: t(RIVAL[level], { n }) }));

/** Lost: what to try next time, by what it was lost to. */
export function hintFor(spec: LevelSpec, left: { hearts?: number; fists?: number }): Key {
  if (spec.play === "gauntlet") return "hintGauntlet";
  if (spec.play === "hot") return "hintHot";
  if (spec.play === "crown") return "hintCrown";
  if (spec.play === "statues") return "hintStatues";
  if (isLimit(spec.goals[0].k)) return "hintHold";
  return left.hearts === 0 ? "hintHidden" : left.fists === 0 ? "hintFists" : "hintClassic";
}

/** How far along a goal is, beside its words during a round (nothing for one that's simply kept or broken). */
export function goalCount(spec: LevelSpec, goal: GoalNow): string {
  if (goal.state === "done") return "";
  const most = wanted(goal);
  if (["tags", "quest", "passes", "worn"].includes(goal.k)) return most === 1 ? "" : `${Math.min(goal.have, most)}/${most}`;
  if (goal.state === "lost") return "";
  // (so many allowed: how many it's been)
  if (["clean", "hidden", "still", "burnt", "fists"].includes(goal.k)) return goal.n === 0 ? "" : `${goal.have}/${goal.n}`;
  return "";
}
