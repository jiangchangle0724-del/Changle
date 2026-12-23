// What a link to a gathering says in a chat before anyone opens it: WeChat reads the page's title,
// the others the tags the server fills in (src/server/worker.ts). Before the time is set it asks,
// and says how many have answered once a few have; afterwards it's the answer, and once somebody has
// said what it cost (算账), the bill.
import { activityOf, type Activity } from "./activity";
import { everyoneIn, leftOf } from "./invited";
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

export function linkCard({ title, settled, ledger = null, people = [], invited = [], seats = 0 }: Pick<EventState, "title" | "settled"> & Partial<Pick<EventState, "ledger" | "people" | "invited" | "seats">>, lang: Lang = langOf(title)): LinkCard {
  const picture = activityOf(title);
  const zh = lang === "zh";
  if (settled && ledger) return { title: `${title} · ${zh ? "账单出来了" : "The bill's in"}`, line: zh ? "点开看看你该给谁多少。" : "Open it to see what you owe, and whom.", picture };
  if (settled) {
    const when = whenLabel(settled.day, settled.part, lang, settled.from, settled.to);
    return { title: `${title} · ${when}`, line: zh ? "时间定了。点开加到日历，看看都有谁来。" : "It's set. Open it for your calendar and who's coming.", picture };
  }
  // nobody who was asked is missing: the link goes to the host now
  if (everyoneIn({ invited, seats }, people)) return { title: `${title} · ${zh ? "大家都填好了" : "Everyone has answered"}`, line: zh ? "点开看哪个时间最合适，定下来。" : "Open it to see which time suits best, and set it.", picture };
  // one answer is most often the host's own: it says nothing yet
  const n = people.length;
  const left = leftOf({ invited, seats }, people).n;
  const ask = n < 2 ? (zh ? "你什么时候有空？" : "When are you free?") : left > 0 ? (zh ? `${n} 个人填好了，还差 ${left} 个` : `${n} have answered, ${left} to go`) : zh ? `${n} 个人填好了，你呢？` : `${n} have answered. You?`;
  return { title: `${title} · ${ask}`, line: zh ? "点一下你有空的时间就行，不用登录。" : "Tap the times that suit you. No sign-in.", picture };
}
