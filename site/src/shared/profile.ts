/**
 * What someone tells the site about themselves (Steve, 2026-12-21: 昵称、年龄、性别、选填的生日), checked
 * the same way by the page and the rooms server. Age is a band and the birthday has no year: enough to
 * know who comes and to say happy birthday, and nothing more is kept.
 */
export const AGES = ["19-24", "25-34", "35-44", "45-54", "55+", "private"] as const;
export type Age = (typeof AGES)[number];
export const isAge = (a: unknown): a is Age => typeof a === "string" && (AGES as readonly string[]).includes(a);
export const ageWords = (a: Age, zh: boolean): string => (a === "private" ? (zh ? "不想说" : "Rather not say") : a === "55+" ? (zh ? "55 以上" : "55+") : a.replace("-", zh ? " 到 " : " to "));

const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const daysIn = (month: number): number => DAYS[month - 1] ?? 31;
/** "03-07" for March 7: a day that exists, Feb 29 included. */
export function isBirthday(s: unknown): s is string {
  const m = typeof s === "string" ? /^(\d\d)-(\d\d)$/.exec(s) : null;
  return !!m && Number(m[1]) >= 1 && Number(m[1]) <= 12 && Number(m[2]) >= 1 && Number(m[2]) <= daysIn(Number(m[1]));
}
export const birthday = (month: number, day: number): string => `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
export const birthdayWords = (b: string, zh: boolean): string => {
  const [m, d] = b.split("-").map(Number);
  return zh ? `${m} 月 ${d} 日` : new Intl.DateTimeFormat("en-CA", { month: "long", day: "numeric", timeZone: "UTC" }).format(Date.UTC(2024, m - 1, d));
};

const monthThere = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver", year: "numeric", month: "2-digit" });
/** the year and month it is in Vancouver: ["2026", "12"] */
export const monthNow = (now: number): [year: string, month: string] => monthThere.format(now).split("-") as [string, string];
/** Whether it's their birthday month, Vancouver time. */
export const isBirthMonth = (b: string, now: number): boolean => isBirthday(b) && b.slice(0, 2) === monthNow(now)[1];
/** A birthday told this lately waits for its next year's gift: else every new account's birthday would be this month. */
export const GIFT_AFTER = 30 * 86_400_000;
