import type { Lang } from "../../i18n";
import { nyeNow } from "../../router";
import { CNY, seasonOf } from "../../shared/season";

/** Is tonight one of the nights a party keeps, by this phone's clock? (While developing: ?now=2027-02-05T20:00) */
export const tonight = () => seasonOf(nyeNow().getTime());

const NTH = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二", "十三", "十四"];

/**
 * What such a night is called on the picture people keep of it: 「2026年跨年夜」, "New Year’s Eve 2026". Any other has its
 * date. A party goes on after midnight, so until five in the morning it is still the evening it began.
 */
export function nightName(now: Date, lang: Lang): string | undefined {
  const d = new Date(now.getTime() - 5 * 3600_000);
  const y = d.getFullYear();
  const say = (zh: string, en: string) => (lang === "zh" ? `${y}年${zh}` : en.replace("*", `${y}`));
  const date = (d.getMonth() + 1) * 100 + d.getDate();
  if (date === 1231) return say("跨年夜", "New Year’s Eve *");
  if (date === 101) return say("元旦", "New Year’s Day *");
  const day = Date.UTC(y, d.getMonth(), d.getDate()) / 864e5;
  const n = CNY.map((first) => day - first).find((k) => k >= -1 && k <= 14);
  if (n === undefined) return undefined;
  if (n < 0) return say("除夕", "Lunar New Year’s Eve *");
  if (!n) return say("大年初一", "Lunar New Year’s Day *");
  if (n === 14) return say("元宵节", "Lantern Festival *");
  return say(`正月${n < 10 ? "初" : ""}${NTH[n]}`, `Lunar New Year *, day ${n + 1}`);
}
