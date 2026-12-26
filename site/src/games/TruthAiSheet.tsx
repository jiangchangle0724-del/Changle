import { Sparkles } from "lucide-react";
import { useId, useState } from "react";
import type { Lang } from "../i18n";
import { MembersAi } from "../member/MembersAi";
import { Button } from "../ui";
import type { AiOff } from "./truthAi";

const notices: Record<Exclude<AiOff, "limit">, { zh: string; en: string }> = {
  key: { zh: "AI 暂时没开，接着用题库", en: "AI cards are off right now. The normal cards still work." },
  cap: { zh: "这个月的 AI 额度用完了，接着用题库", en: "No AI cards left this month. The normal cards still work." },
  timeout: { zh: "这次等得有点久，先用题库吧", en: "That took too long. Use the normal cards for now." },
  error: { zh: "这次没出成题，先用题库吧", en: "The AI couldn't write cards this time. Use the normal cards for now." },
};

export type AiDeal = {
  left: number | null;
  off: AiOff | null;
  busy: boolean;
  onDeal: (theme: string) => void;
};

/**
 * AI 出题, one half of the 加题 sheet (TruthOwn.tsx): what tonight is, if they care to say, and ten
 * cards at the table's heat. The members' (docs/membership.md): anyone else sees what it is and the way in.
 */
export function TruthAiForm({ lang, left, off, busy, onDeal }: AiDeal & { lang: Lang }) {
  const zh = lang === "zh";
  const [theme, setTheme] = useState("");
  const field = useId();
  const remaining = left === null
    ? (zh ? "会员不限次" : "Unlimited for members")
    : (zh ? `今天还剩 ${left} 次` : `${left} left today`);
  const reason = off ?? (left === 0 ? "limit" : null);
  if (reason === "limit")
    return (
      <MembersAi
        lang={lang}
        title={{ zh: "AI 出题，会员专用", en: "AI cards are for members" }}
        line={{ zh: "说一句今晚是什么局，AI 当场出 10 张新题", en: "Tell the AI what kind of night it is. It writes 10 new cards right away" }}
      />
    );

  return (
    <form className="own-form" onSubmit={(event) => {
      event.preventDefault();
      onDeal(theme);
    }}>
      <label htmlFor={field}>
        {zh ? "今晚是什么局？" : "What kind of night is it?"} <span className="own-lead">{zh ? "选填" : "Optional"}</span>
      </label>
      <div className="field">
        <input
          id={field}
          maxLength={40}
          autoComplete="off"
          enterKeyHint="done"
          placeholder={zh ? "同学聚会、公司年会、家庭聚会" : "class reunion, work party, family dinner"}
          value={theme}
          onChange={(event) => setTheme(event.target.value)}
          disabled={busy}
        />
      </div>
      <p className="own-count" role="status">
        {reason ? notices[reason][lang] : busy ? (zh ? "正在出题…" : "Writing…") : remaining}
      </p>
      <Button type="submit" block icon={Sparkles} busy={busy} disabled={reason === "cap" || reason === "key"}>
        {zh ? "出 10 张" : "Write 10 cards"}
      </Button>
    </form>
  );
}
