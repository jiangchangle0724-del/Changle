import { ChevronRight, Crown } from "lucide-react";
import type { CSSProperties } from "react";
import type { Lang } from "../i18n";
import { freeText, tierName, untilText } from "../member/words";
import { isOwner, type SelfUser } from "./AccountContext";

/** On your page: your membership and when it ends, or what's free and what members get; both lead to /member. */
export function MemberRow({ me, lang }: { me: SelfUser; lang: Lang }) {
  const zh = lang === "zh";
  const owner = isOwner(me);
  const title = me.member ? `${zh ? "会员" : "Member"} · ${tierName(me.member.tier, lang)}` : owner ? (zh ? "站长：全部不限次" : "Owner: everything without limit") : zh ? "开会员" : "Become a member";
  const sub = me.member
    ? untilText(me.member.until, lang)
    : owner
      ? zh
        ? "看会员页"
        : "See the member page"
      : freeText(lang);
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
