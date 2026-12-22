import { CalendarHeart, Crown, Megaphone, Sparkles } from "lucide-react";
import { FREE_AI_A_DAY } from "../shared/member";

/**
 * What a member gets, in a few lines: where people sign up, so they know before they're asked
 * (Steve, 2026-12-21). Only what's there; what's coming says so. The whole of it: /member.
 */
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
        <li>
          <Sparkles size={16} aria-hidden="true" />
          {zh ? `AI 不限次：出题、写剧本、点评、配歌。不是会员每天 ${FREE_AI_A_DAY} 次。` : `Unlimited AI: questions, scenes, comments, playlists. Everyone else has ${FREE_AI_A_DAY} a day.`}
        </li>
        <li>
          <Crown size={16} aria-hidden="true" />
          {zh ? "名字旁边一个小皇冠，朋友打开你的主页看得见。" : "A little crown by your name, on your page."}
        </li>
        <li>
          <CalendarHeart size={16} aria-hidden="true" />
          {zh ? "填了生日，生日那个月送你一个月会员，不要钱。" : "Tell us your birthday and that month's membership is on us."}
        </li>
        <li className="is-soon">
          <Megaphone size={16} aria-hidden="true" />
          {zh ? "快来了：开店的会员，每个月有 3 天把商品放上温村好物首页。" : "Soon: members with a shop get 3 days a month on the front page of Van Finds."}
        </li>
      </ul>
      <a href="/member">{zh ? "价钱和细节" : "Prices and details"}</a>
    </details>
  );
}
