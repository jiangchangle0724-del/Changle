// 一般多久确认 (T188), said: how soon a shop usually answers (src/engine/answers.ts), before an order and while one waits.
import { type Pace, wakingAfter } from "../../engine/answers";
import { type Key, saidAt, t } from "../i18n";

const SAYS: Record<Pace, Key> = { 10: "pace10", 30: "pace30", 60: "pace60", 180: "pace180", 720: "pace720" };
export const paceText = (pace: Pace): string => t(SAYS[pace]);

const FIVE = 300_000;
/** What somebody waiting since then is told: until about when to expect the shop's word; past that, that it's taking longer than it does. `plain`: where the shop hasn't answered enough to say (nor is an example ever late: nobody's there to answer). */
export function waitText({ pace, demo }: { pace?: Pace; demo?: boolean }, since: number, now: number, plain: string): string {
  if (!pace) return plain;
  const by = Math.ceil(wakingAfter(since, pace) / FIVE) * FIVE;
  return now <= by ? t("paceBy", { pace: paceText(pace), when: saidAt(by, now) }) : demo ? plain : t("paceLate");
}
