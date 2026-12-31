import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { copyText } from "../../lib/clipboard";
import { Button } from "../../ui";
import { asWords, type Inside } from "./oursLines";

/**
 * What is in the envelope, for the site's owner alone: whether it is any good can only be told from what it writes, and
 * the instructions (worker/aiAwards.ts) are put right from that. The names are added here; what he copies has letters.
 */
export default function Opened({ wrote, people, zh }: { wrote: Inside; people: readonly { id: string; name: string }[]; zh: boolean }) {
  const [copied, setCopied] = useState(false);
  const name = (who: string) => people.find((p) => p.id === wrote.ids[who])?.name ?? (zh ? "谁都可能" : "anybody");
  return (
    <details className="ours-in">
      <summary>
        <span>{zh ? "拆开看看" : "Look inside"}</span>
        <small>{zh ? "只有站长能拆" : "Only the owner can"}</small>
      </summary>
      <Button tone="quiet" block icon={copied ? Check : Copy} onClick={() => void copyText(asWords(wrote)).then(setCopied)}>
        {copied ? (zh ? "复制好了" : "Copied") : zh ? "全部复制" : "Copy them all"}
      </Button>
      <ol>
        {wrote.lines.map((l, i) => (
          <li key={i} className={l.out ? "is-out" : undefined}>
            <b>{l.zh.replace(/[|｜]/g, "")}</b>
            <span>{l.en}</span>
            <small>{[l.out && (zh ? "没用上" : "left out"), name(l.who), l.seen].filter(Boolean).join(" · ")}</small>
          </li>
        ))}
      </ol>
    </details>
  );
}
