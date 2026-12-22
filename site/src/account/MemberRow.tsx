import { useEffect, useState } from "react";
import type { Lang } from "../i18n";
import { api } from "../lib/api";
import { leftText, tierName, untilText } from "../member/words";
import { AI_LIVE, type Standing } from "../shared/member";
import { isOwner, type SelfUser } from "./AccountContext";

/** What /me says about membership: yours and when it ends, or (once an AI feature is out) the free AI uses left today, or what one is. */
export function useMemberWords(me: SelfUser | null, lang: Lang): { title: string; line: string } {
  const zh = lang === "zh";
  const owner = isOwner(me);
  const [standing, setStanding] = useState<Standing | null>(null);
  const counted = !!me && !me.member && !owner && AI_LIVE;
  useEffect(() => {
    if (!counted) return;
    const stop = new AbortController();
    api<{ standing: Standing }>("/me/member", { signal: stop.signal })
      .then((r) => setStanding(r.standing))
      .catch(() => {});
    return () => stop.abort();
  }, [counted]);
  const free = zh ? "游戏和工具都免费；会员 AI 不限次" : "Games and tools are free; members get unlimited AI";
  if (!me) return { title: zh ? "会员" : "Membership", line: free };
  if (me.member) return { title: `${zh ? "会员" : "Member"} · ${tierName(me.member.tier, lang)}`, line: untilText(me.member.until, lang) };
  if (owner) return { title: zh ? "站长：全部不限次" : "Owner: everything without limit", line: zh ? "看会员页" : "See the member page" };
  return { title: zh ? "开会员" : "Become a member", line: standing ? leftText(standing.left, lang) : free };
}
