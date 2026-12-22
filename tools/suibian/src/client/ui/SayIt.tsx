// The one-line start (2026-12-12): say it in a line, and the capsules above fill themselves in. Claude
// reads it where the server has a key and the account has uses left today; otherwise rules on the
// phone do (engine/intent-local.ts). Everything it filled in stays there to change.
import { ArrowUp, Sparkles } from "lucide-preact";
import { useState } from "preact/hooks";
import { INTENT_MAX, cleanIntent, readLine, type Intent } from "../../engine";
import { t } from "../i18n";
import { api } from "../net";

/** `fill` applies what was understood and says it back in words (none: nothing it could use). */
export function SayIt({ fill, ai }: { fill: (i: Intent) => string[]; ai: boolean }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const ask = async () => {
    const line = text.trim();
    if (!line || busy) return;
    setBusy(true);
    setNote("");
    const res = ai ? await api<{ intent?: unknown }>("/api/intent", { method: "POST", body: JSON.stringify({ text: line }) }) : null;
    const answer = res?.ok && res.data.intent && typeof res.data.intent === "object" && !Array.isArray(res.data.intent) ? cleanIntent(res.data.intent) : null;
    // No answer, or an empty one: the phone reads the line itself.
    const intent = answer && Object.keys(answer).length ? answer : readLine(line, Date.now());
    setBusy(false);
    const words = fill(intent);
    if (words.length) (document.activeElement as HTMLElement | null)?.blur();
    setNote(words.length ? t("sayDone", { what: words.join(" · ") }) : t("sayNothing"));
  };
  return (
    <form
      class="say"
      onSubmit={(e) => {
        e.preventDefault();
        void ask();
      }}
    >
      <div class={`say-row${text.trim() ? " typed" : ""}`}>
        <Sparkles aria-hidden="true" />
        <input
          type="text"
          enterKeyHint="go"
          maxLength={INTENT_MAX}
          value={text}
          placeholder={t("sayHint")}
          aria-label={t("sayLabel")}
          onInput={(e) => setText((e.target as HTMLInputElement).value)}
        />
        <button type="submit" class="say-go press" aria-label={t(busy ? "sayBusy" : "sayGo")} disabled={busy || !text.trim()}><ArrowUp aria-hidden="true" /></button>
      </div>
      <p class="say-note small" role="status">{note}</p>
    </form>
  );
}

const LIKES = "suibian:likes";

/** Foods picked on the home page (on the table, or in the line), kept for this phone's own first round at the table it opens next. */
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
