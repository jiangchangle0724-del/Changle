import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { sfx } from "../lib/sfx";
import { Button } from "../ui/Button";

/** Copies `text`; `label` says what that is ("复制邮箱"). */
export function CopyKey({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(() => setDone(false), 1500);
    return () => window.clearTimeout(id);
  }, [done]);
  return (
    <Button
      tone="icon"
      icon={done ? Check : Copy}
      label={label}
      onClick={() => {
        void navigator.clipboard?.writeText(text).catch(() => {});
        sfx.pop();
        setDone(true);
      }}
    />
  );
}
