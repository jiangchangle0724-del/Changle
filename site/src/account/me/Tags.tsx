import { Check, Copy } from "lucide-react";
import { useState } from "react";
import type { Lang } from "../../i18n";
import { sfx } from "../../lib/sfx";
import type { PublicUser } from "../AccountContext";

export const GENDER_LABEL: Record<string, [string, string]> = { female: ["女", "Female"], male: ["男", "Male"], nonbinary: ["非二元", "Non-binary"], private: ["", ""] };

/** The small facts under a name. On your own page your friend code too, one tap to copy. */
export function Tags({ user, code, lang }: { user: PublicUser; code?: string; lang: Lang }) {
  const zh = lang === "zh";
  const [copied, setCopied] = useState(false);
  const gender = GENDER_LABEL[user.gender]?.[zh ? 0 : 1];
  if (!user.city && !gender && !code) return null;
  return (
    <p className="hero-tags">
      {user.city && <span className="tag">{user.city}</span>}
      {gender && <span className="tag">{gender}</span>}
      {code && (
        <button
          type="button"
          className="tag tag-code"
          onClick={() => {
            void navigator.clipboard?.writeText(code).catch(() => {});
            setCopied(true);
            sfx.pop();
            window.setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? (zh ? "复制好了" : "Copied") : `${zh ? "好友码" : "Code"} ${code}`}
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        </button>
      )}
    </p>
  );
}
