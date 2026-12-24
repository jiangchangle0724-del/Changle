// What a link to a gathering says in a chat before anyone opens it: WeChat reads the page's title,
// the others the tags the server fills in (src/server/worker.ts). Before the time is set it asks,
// and says how many have answered once a few have; afterwards it's the answer, and once somebody has
// said what it cost (算账), the bill. One that is every week is that: no date is in it, so the link in the
// chat is right for as long as they go on; and its bill is news for a few days.
import { dishOf, type Activity } from "./activity";
import { callSaid } from "./call";
import { everyoneIn, leftOf } from "./invited";
import { everyWhen, whenLabel } from "./minutes";
import { capital } from "./text";
import type { EventState, Lang } from "./types";
import { turnBefore, turnOf } from "./weekly";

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

type Said = Pick<EventState, "title" | "settled"> & Partial<Pick<EventState, "ledger" | "people" | "invited" | "seats" | "grain" | "places" | "hours" | "weekly" | "weeks" | "once">>;
/** For so long after one of a gathering that is every week, its bill is what there is to say. */
const BILL_NEWS_MS = 3 * 86_400_000;
export function linkCard({ title, settled, ledger = null, people = [], invited = [], seats = 0, ...asked }: Said, lang: Lang = langOf(title), now: number = Date.now()): LinkCard {
  const picture = dishOf({ title, places: asked.places });
  const zh = lang === "zh";
  // a call between places says when it is in every one of them
  const call = !!asked.places?.length;
  if (settled) {
    const state = { grain: "periods" as const, ...asked, settled };
    const { n, set } = turnOf(state, now)!;
    const last = turnBefore(state, now);
    // (its bill: the one the ticket is for has one, or the one before it does and that is fresh)
    if (ledger && ((ledger.n ?? 0) === n || (last?.n === (ledger.n ?? 0) && now - last.ends < BILL_NEWS_MS)))
      return { title: `${title} · ${zh ? "账单出来了" : "The bill's in"}`, line: zh ? "点开看看你该给谁多少。" : "Open it to see what you owe, and whom.", picture };
    const said = call ? callSaid(state, lang, set.day, set.part, set.from, set.to, asked.weekly) : null;
    if (said) return { title: `${title} · ${capital(said.when)}`, line: [...said.others, zh ? "点开加到日历" : "Open it for your calendar"].join(" · "), picture };
    const when = (asked.weekly ? everyWhen : whenLabel)(set.day, set.part, lang, set.from, set.to);
    const line = asked.weekly ? (zh ? "点开看这次谁来。来不了的，点一下就行。" : "Open it to see who's coming, or to say you can't this time.") : zh ? "时间定了。点开加到日历，看看都有谁来。" : "It's set. Open it for your calendar and who's coming.";
    return { title: `${title} · ${capital(when)}`, line, picture };
  }
  // nobody who was asked is missing: the link goes to the host now
  if (everyoneIn({ invited, seats }, people)) return { title: `${title} · ${zh ? "大家都填好了" : "Everyone has answered"}`, line: zh ? "点开看哪个时间最合适，定下来。" : "Open it to see which time suits best, and set it.", picture };
  // one answer is most often the host's own: it says nothing yet
  const n = people.length;
  const left = leftOf({ invited, seats }, people).n;
  const ask = n < 2 ? (zh ? "你什么时候有空？" : "When are you free?") : left > 0 ? (zh ? `${n} 个人填好了，还差 ${left} 个` : `${n} have answered, ${left} to go`) : zh ? `${n} 个人填好了，你呢？` : `${n} have answered. You?`;
  return { title: `${title} · ${ask}`, line: call ? (zh ? "看到的是你那边的时间，点有空的就行，不用登录。" : "It's all in your own time. Tap what suits you. No sign-in.") : zh ? "点一下你有空的时间就行，不用登录。" : "Tap the times that suit you. No sign-in.", picture };
}
