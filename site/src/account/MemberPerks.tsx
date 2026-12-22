import { CalendarHeart, Crown, Megaphone, Paintbrush, Sparkles } from "lucide-react";
import { PERKS } from "../member/perks";

const ICONS = { ai: Sparkles, crown: Crown, draw: Paintbrush, birthday: CalendarHeart, front: Megaphone } as Record<string, typeof Crown>;

/** What a member gets (member/perks.ts), where people sign up: known before anything is asked (Steve, 2026-12-21). */
export function MemberPerks({ zh }: { zh: boolean }) {
  return (
    <details className="perks">
      <summary>
        <Crown size={18} aria-hidden="true" />
        <span>
          <strong>{zh ? "注册免费。会员多了什么？" : "Signing up is free. What do members get?"}</strong>
          <small>{zh ? "游戏和工具本来就都免费" : "Every game and tool is free anyway"}</small>
        </span>
      </summary>
      <ul>
        {PERKS.map((p) => {
          const Icon = ICONS[p.id] ?? Sparkles;
          const [title, line] = zh ? p.zh : p.en;
          return (
            <li key={p.id} className={p.soon ? "is-soon" : ""}>
              <Icon size={16} aria-hidden="true" />
              <span>
                <b>{p.soon ? (zh ? `快来了：${title}` : `Soon: ${title}`) : title}</b>
                {zh ? "。" : ". "}
                {line}
              </span>
            </li>
          );
        })}
      </ul>
      <a href="/member">{zh ? "价钱和细节" : "Prices and details"}</a>
    </details>
  );
}
