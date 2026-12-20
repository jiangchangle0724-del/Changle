import { Sparkles } from "lucide-react";
import { useId, useState } from "react";
import type { Lang } from "../i18n";
import { Button, Sheet } from "../ui";
import type { AiOff } from "./truthAi";

const notices: Record<AiOff, { zh: string; en: string }> = {
  key: { zh: "AI 暂时没开，接着用题库", en: "AI cards are off for now. Keep playing with the deck." },
  cap: { zh: "这个月的 AI 额度用完了，接着用题库", en: "No AI cards left this month. Keep playing with the deck." },
  limit: { zh: "AI 今天用完了，接着用题库", en: "No AI cards left today; the deck carries on" },
  timeout: { zh: "这次等得有点久，先用题库吧", en: "That took too long. Keep playing with the deck." },
  error: { zh: "这次没出成题，先用题库吧", en: "Couldn't deal AI cards. Keep playing with the deck." },
};

export function TruthAiSheet({
  open, onClose, lang, left, off, busy, onDeal,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  left: number | null;
  off: AiOff | null;
  busy: boolean;
  onDeal: (theme: string) => void;
}) {
  const zh = lang === "zh";
  const [theme, setTheme] = useState("");
  const field = useId();
  const remaining = left === null
    ? (zh ? "会员不限次" : "Unlimited for members")
    : (zh ? `今天还剩 ${left} 次` : `${left} left today`);
  const reason = off ?? (left === 0 ? "limit" : null);

  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "AI 出题" : "AI cards"}>
      <form className="own-form" onSubmit={(event) => {
        event.preventDefault();
        onDeal(theme);
      }}>
        <label htmlFor={field}>
          {zh ? "今晚是什么局？" : "What's tonight?"} <span className="own-lead">{zh ? "选填" : "Optional"}</span>
        </label>
        <div className="field">
          <input
            id={field}
            maxLength={40}
            autoComplete="off"
            enterKeyHint="done"
            placeholder={zh ? "同学聚会、公司年会、家庭聚会" : "reunion, office party, family"}
            value={theme}
            onChange={(event) => setTheme(event.target.value)}
            disabled={busy}
          />
        </div>
        <p className="own-count" role="status">
          {reason ? notices[reason][lang] : busy ? (zh ? "正在出题…" : "Dealing…") : remaining}
        </p>
        <Button type="submit" block icon={Sparkles} busy={busy} disabled={reason === "limit" || reason === "cap" || reason === "key"}>
          {zh ? "出 10 张" : "Deal 10"}
        </Button>
      </form>
    </Sheet>
  );
}
