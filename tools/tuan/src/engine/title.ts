// 团名 (T138): what a group buy is called when its merchant didn't say: what's in it and the day it closes,
// "红烧狮子头等 3 样 · 12月31日截单". A new one started from it is called by its own goods and day again.
import { vancouverDay } from "./time";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The first good's name has this much of the title (offer.ts, TITLE_MAX) at most. */
const NAME_MAX = 30;

export function autoTitle(goods: readonly string[], closesAt: number | null, lang: "zh" | "en"): string {
  // (a good's options are one good)
  const names = [...new Set(goods.map((name) => name.trim()).filter(Boolean))];
  if (!names.length) return "";
  const name = Array.from(names[0]);
  const first = name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1).join("").trim()}…` : names[0];
  const what = names.length === 1 ? first : lang === "zh" ? `${first}等 ${names.length} 样` : `${first} and ${names.length - 1} more`;
  if (closesAt === null) return what;
  const [, month, day] = vancouverDay(closesAt).split("-").map(Number);
  return lang === "zh" ? `${what} · ${month}月${day}日截单` : `${what} · order by ${MONTHS[month - 1]} ${day}`;
}
/** Whether a title is one of these, in either language: nobody wrote it. */
export const isAutoTitle = (title: string, goods: readonly string[], closesAt: number): boolean => (["zh", "en"] as const).some((lang) => title === autoTitle(goods, closesAt, lang));
