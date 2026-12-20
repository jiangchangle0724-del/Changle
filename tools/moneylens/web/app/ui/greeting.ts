// C74: the home's heading is the month and a hello by the time of day (and the demo's word, in the demo), not a
// status: that the records are open and saved is the sync chip's to say.
import { greetingOf } from "../../../src/app/greeting";
import { getLang, t } from "../first-words";

/** "12 月，晚上好" or "December · Good evening": `month` is YYYY-MM, `hour` the browser's own. */
export function homeHeading(month: string, hour = new Date().getHours()): string {
  const lang = getLang();
  const name = lang === "zh" ? `${Number(month.slice(5, 7))} 月`
    : new Intl.DateTimeFormat("en-CA", { month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  return t("homeHeading", { month: name, greeting: t(greetingOf(hour, lang)) });
}
