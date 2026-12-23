/**
 * 一句话记账 on 记一笔 (sentence.ts reads; draft.ts, withSaid, fills in): a field for one sentence,
 * typed or said with the keyboard's microphone, and under it what was read so far, a part a pill,
 * exactly as it will be filled in. 填上 puts it into 记一笔, where it is looked over and saved as
 * any other; nothing is kept from here.
 */
import { MessageSquareText } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import type { Lang } from "../i18n";
import type { Rates } from "../tools/money";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import type { Ledger } from "./core";
import { withSaid, type Draft } from "./draft";
import { localDay } from "./format";
import { saidParts } from "./lines";
import { readSentence } from "./sentence";
import { say } from "./words";

/** The sheet: the sentence, what it says, and 填上. `onFill` gets the draft with it all put in. */
export function SentenceSheet({ open, onClose, ledger, me, lang, draft, rates, onFill }: { open: boolean; onClose: () => void; ledger: Ledger; me: string | undefined; lang: Lang; draft: Draft; rates: Rates | null | undefined; onFill: (d: Draft) => void }) {
  const [text, setText] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  // each time it opens: empty, and ready to type (or speak) into
  useEffect(() => {
    if (!open) return;
    setText("");
    field.current?.focus();
  }, [open]);
  const now = Date.now();
  const said = readSentence(text, ledger.members, me, new Date(now).getDay(), localDay(now));
  const parts = saidParts(draft, said, ledger, me, lang, rates, now);
  const fill = () => {
    if (!parts.length) return;
    onFill(withSaid(draft, said, ledger, rates, now));
  };
  // (Enter fills it in, as the keyboard's 完成 says; a sentence is one line)
  const onKey = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    fill();
  };
  // (the example says someone of this ledger's, whoever isn't you)
  const other = ledger.members.find((m) => m.id !== me) ?? ledger.members[0];
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "sentenceOpen")}
      footer={
        <Button block icon={MessageSquareText} disabled={!parts.length} onClick={fill}>
          {say(lang, "sentenceFill")}
        </Button>
      }
    >
      <p className="split-note">{say(lang, "sentenceHow")}</p>
      <label className="field split-sentence-field">
        <span className="ui-visually-hidden">{say(lang, "sentenceField")}</span>
        <textarea
          ref={field}
          rows={2}
          value={text}
          maxLength={400}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          placeholder={say(lang, "sentenceExample", { who: other?.name ?? "" })}
          enterKeyHint="done"
          autoComplete="off"
          autoCapitalize="sentences"
        />
      </label>
      <div className="split-sentence-read" role="status">
        <span className="split-sentence-label">{say(lang, "sentenceRead")}</span>
        {parts.length ? (
          <ul className="split-sentence-parts">
            {parts.map((p) => (
              <li key={p.part}>{p.text}</li>
            ))}
          </ul>
        ) : (
          <span className="split-sentence-none">{say(lang, "sentenceNothing")}</span>
        )}
      </div>
    </Sheet>
  );
}
