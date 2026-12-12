// The one-line start: Claude when available, local rules otherwise; choices stay editable.
import { Check, Sparkles } from "lucide-preact";
import { useState } from "preact/hooks";
import { INTENT_MAX, cleanIntent, readLine, type Intent } from "../../engine";
import { t } from "../i18n";
import { api } from "../net";
import { Btn, Message } from "./common";

/** `fill` applies what was understood and says it back in words (none: nothing it could use). */
export function SayIt({ fill, ai }: { fill: (i: Intent) => string[]; ai: boolean }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ error: boolean; text: string } | null>(null);
  const [got, setGot] = useState<string[]>([]);
  const ask = async () => {
    const line = text.trim();
    if (!line || busy) return;
    setBusy(true);
    setNote(null);
    setGot([]);
    const res = ai ? await api<{ intent?: unknown }>("/api/intent", { method: "POST", body: JSON.stringify({ text: line }) }) : null;
    const answer = res?.data?.intent;
    const intent = res?.ok && answer && typeof answer === "object" && !Array.isArray(answer)
      ? cleanIntent(answer) : readLine(line, Date.now());
    setBusy(false);
    const words = fill(intent);
    setGot(words);
    if (!words.length && res?.status === 429) return setNote({ error: true, text: t("sayQuota") });
    setNote({ error: false, text: words.length ? t("sayDone") : t("sayNothing") });
  };
  return (
    <form
      class="say"
      onSubmit={(e) => {
        e.preventDefault();
        void ask();
      }}
    >
      <div class="field">
        <span><Sparkles aria-hidden="true" />{t("sayLabel")}</span>
        <div class="say-row">
          <input
            type="text"
            enterKeyHint="go"
            maxLength={INTENT_MAX}
            value={text}
            placeholder={t("sayHint")}
            aria-label={t("sayLabel")}
            onInput={(e) => setText((e.target as HTMLInputElement).value)}
          />
          <Btn kind="primary" disabled={busy || !text.trim()} onClick={() => void ask()}>{busy ? t("sayBusy") : t("sayGo")}</Btn>
        </div>
      </div>
      {got.length > 0 && (
        <ul class="say-got" aria-label={t("sayDone")}>
          {got.map((w, i) => <li key={`${i}${w}`} style={{ "--i": i }}>{w}</li>)}
        </ul>
      )}
      {note && (note.error ? <Message error>{note.text}</Message> : <p class="say-note">{got.length > 0 && <Check aria-hidden="true" />}{note.text}</p>)}
    </form>
  );
}

const LIKES = "suibian:likes";

/** Foods the line asked for, kept for this phone's own first round at the table it opens next. */
export function keepLikes(likes: string[] | undefined) {
  try {
    if (likes?.length) sessionStorage.setItem(LIKES, JSON.stringify({ likes, at: Date.now() }));
    else sessionStorage.removeItem(LIKES);
  } catch {
    // Private mode or storage off: the first round just starts empty.
  }
}

/** Takes them back once (within half an hour of opening the table), or none. */
export function takeLikes(): string[] {
  try {
    const raw = sessionStorage.getItem(LIKES);
    sessionStorage.removeItem(LIKES);
    const kept = raw ? (JSON.parse(raw) as { likes?: unknown; at?: number }) : null;
    if (!kept || !Array.isArray(kept.likes) || Date.now() - (kept.at ?? 0) > 30 * 60_000) return [];
    return kept.likes.filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}
