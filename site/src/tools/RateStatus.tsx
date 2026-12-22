/** How old the rates on show are: 刚刚更新, 3 分钟前更新 */
export function updatedText(at: number, lang: "zh" | "en") {
  const mins = Math.round((Date.now() - at) / 60000);
  if (mins < 1) return lang === "zh" ? "刚刚更新" : "Updated just now";
  const rtf = new Intl.RelativeTimeFormat(lang === "zh" ? "zh-CN" : "en", { numeric: "auto" });
  const when = mins < 60 ? rtf.format(-mins, "minute") : mins < 60 * 48 ? rtf.format(-Math.round(mins / 60), "hour") : rtf.format(-Math.round(mins / 1440), "day");
  return lang === "zh" ? `${when}更新` : `Updated ${when}`;
}
