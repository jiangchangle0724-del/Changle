import { ChevronRight, Crown } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import type { Lang } from "../i18n";
import { api } from "../lib/api";
import { leftText, tierName, untilText } from "../member/words";
import { AI_LIVE, type Standing } from "../shared/member";
import { isOwner, type SelfUser } from "./AccountContext";

/** On your page: your membership and when it ends, or (once an AI feature is out) the free AI uses left today; both lead to /member. */
export function MemberRow({ me, lang }: { me: SelfUser; lang: Lang }) {
  const zh = lang === "zh";
  const owner = isOwner(me);
  const [standing, setStanding] = useState<Standing | null>(null);
  useEffect(() => {
    if (me.member || owner || !AI_LIVE) return;
    const stop = new AbortController();
    api<{ standing: Standing }>("/me/member", { signal: stop.signal })
      .then((r) => setStanding(r.standing))
      .catch(() => {});
    return () => stop.abort();
  }, [me.member, owner]);
  const title = me.member ? `${zh ? "会员" : "Member"} · ${tierName(me.member.tier, lang)}` : owner ? (zh ? "站长：全部不限次" : "Owner: everything without limit") : zh ? "开会员" : "Become a member";
  const sub = me.member
    ? untilText(me.member.until, lang)
    : owner
      ? zh
        ? "看会员页"
        : "See the member page"
      : standing
        ? leftText(standing.left, lang)
        : zh
          ? "游戏和工具都免费；会员 AI 不限次"
          : "Games and tools are free; members get unlimited AI";
  return (
    <a className="me-3d me-member" href="/member" style={{ "--gel": "var(--gel-amber)" } as CSSProperties}>
      <span className="me-3d-icon" aria-hidden="true">
        <Crown size={20} />
      </span>
      <span className="me-3d-text">
        <strong>{title}</strong>
        <small>{sub}</small>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </a>
  );
}
