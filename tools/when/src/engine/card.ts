// What a link to a gathering says in a chat before anyone opens it: WeChat reads the page's title,
// the others the tags the server fills in (src/server/worker.ts). Before the time is set it asks;
// afterwards it's the answer.
import { activityOf, type Activity } from "./activity";
import { whenLabel } from "./minutes";
import type { EventState, Lang } from "./types";

const HAN = /\p{Script=Han}/u;
/** The language a title is written in, for the server, which doesn't know who will read the link. */
export const langOf = (title: string): Lang => (HAN.test(title) ? "zh" : "en");

export interface LinkCard {
  title: string;
  /** the line under it */
  line: string;
  /** which of the pictures in src/client/share */
  picture: Activity;
}

export function linkCard({ title, settled }: Pick<EventState, "title" | "settled">, lang: Lang = langOf(title)): LinkCard {
  const picture = activityOf(title);
  if (settled) {
    const when = whenLabel(settled.day, settled.part, lang, settled.from, settled.to);
    return { title: `${title} · ${when}`, line: lang === "zh" ? "时间定了。点开加到日历，看看都有谁来。" : "It's set. Open it for your calendar and who's coming.", picture };
  }
  return { title: `${title} · ${lang === "zh" ? "你什么时候有空？" : "When are you free?"}`, line: lang === "zh" ? "点一下你有空的时间就行，不用登录。" : "Tap the times that suit you. No sign-in.", picture };
}
