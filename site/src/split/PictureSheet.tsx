/**
 * 结清图: the settle plan as a picture, from the settle tab's button (picture.ts says what is on it,
 * paint.ts draws it, PosterSheet.tsx shows and sends it). It is made afresh each time the sheet
 * opens, and again if the plan changes while it is open, and the phone keeps when it was made, so
 * the settle tab can say once it is out of date. The plan can still be copied as text, the way it
 * was before the picture.
 */
import { Check, ClipboardCopy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Lang } from "../i18n";
import { track } from "../lib/track";
import { Button } from "../ui/Button";
import type { Ledger, Settlement } from "./core";
import { planText } from "./lines";
import { lookOf, paint } from "./paint";
import { copyText } from "./parts";
import { pictureOf, stepsPrint } from "./picture";
import { PosterSheet } from "./PosterSheet";
import { keepPicture } from "./store";
import { say } from "./words";

export function PictureSheet({ open, onClose, ledger, plan, lang }: { open: boolean; onClose: () => void; ledger: Ledger; plan: Settlement; lang: Lang }) {
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  useEffect(() => setCopied(null), [open]);
  // what is on the picture, but for when it was made: a new picture only when that changes
  const content = useMemo(() => JSON.stringify(pictureOf(ledger, plan, lang, 0)), [ledger, plan, lang]);
  return (
    <PosterSheet
      open={open}
      onClose={onClose}
      lang={lang}
      title={say(lang, "picture")}
      failed="pictureFailed"
      content={content}
      make={async (at) => {
        const p = pictureOf(ledger, plan, lang, at);
        return { canvas: await paint(p, lookOf(p.world)), text: p.text };
      }}
      onMade={(at) => keepPicture(ledger.id, { at, print: stepsPrint(plan, ledger.late) })}
    >
      <Button
        tone="quiet"
        block
        icon={copied === "done" ? Check : ClipboardCopy}
        onClick={async () => {
          const done = await copyText(planText(ledger, plan, lang));
          if (done) track("share", "split");
          setCopied(done ? "done" : "failed");
        }}
      >
        {say(lang, copied === "done" ? "copied" : copied === "failed" ? "copyFailed" : "copyAsText")}
      </Button>
      {/* said aloud once; the button keeps a name of its own */}
      <span className="ui-visually-hidden" role="status">
        {copied ? say(lang, copied === "done" ? "copied" : "copyFailed") : ""}
      </span>
    </PosterSheet>
  );
}
