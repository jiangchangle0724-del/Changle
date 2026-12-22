import type { Lang } from "../i18n";
import { freeText, tierName, untilText } from "../member/words";
import { isOwner, type SelfUser } from "./AccountContext";

/** What /me says about membership, in a title and a line: yours and when it ends, or what's free and what members get. */
export function memberWords(me: SelfUser | null, lang: Lang): { title: string; line: string } {
  const zh = lang === "zh";
  if (!me) return { title: zh ? "会员" : "Membership", line: freeText(lang) };
  if (me.member) return { title: `${zh ? "会员" : "Member"} · ${tierName(me.member.tier, lang)}`, line: untilText(me.member.until, lang) };
  if (isOwner(me)) return { title: zh ? "站长：全部不限次" : "Owner: everything without limit", line: zh ? "看会员页" : "See the member page" };
  return { title: zh ? "开会员" : "Become a member", line: freeText(lang) };
}
