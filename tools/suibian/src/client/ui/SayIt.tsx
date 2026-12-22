// The one line (2026-12-12; since 2026-12-21 it goes straight to the places: Steve, 「我点一下红圈出来的
// 按钮就直接抵达餐厅页面」). Say it, tap the arrow, and the restaurants are there: the day, the area, who
// with and the food are all read from it. Claude reads it where the server has a key and the account has
// uses left today; otherwise rules on the phone do (engine/intent-local.ts). The food in its own words is
// always read here: only that much of the line goes on, to be searched for.
import { ArrowUp, Sparkles } from "lucide-preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { INTENT_MAX, cleanIntent, readLine, type Intent } from "../../engine";
import { line as kept } from "../draft";
import { t } from "../i18n";
import { api } from "../net";

/** What a line came to: in words what was understood (none: nothing it could use), or why it can't be done. */
export type Heard = { words: string[]; no?: string };

/** `ask` applies what was understood, says it back, and goes. */
export function SayIt({ ask, ai, busy }: { ask: (i: Intent) => Heard; ai: boolean; busy: boolean }) {
  // Back from the places, the line is still there to change.
  const [text, setText] = useState(() => kept.get() ?? "");
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState("");
  const gone = useRef(false);
  useEffect(() => () => void (gone.current = true), []);
  const go = async () => {
    const line = text.trim();
    if (!line || reading || busy) return;
    setReading(true);
    setNote("");
    const here = readLine(line, Date.now());
    const res = ai ? await api<{ intent?: unknown }>("/api/intent", { method: "POST", body: JSON.stringify({ text: line }) }) : null;
    if (gone.current) return;
    const answer = res?.ok && res.data.intent && typeof res.data.intent === "object" && !Array.isArray(res.data.intent) ? cleanIntent(res.data.intent) : null;
    // No answer, or an empty one: the phone reads the line itself. What only it reads goes along either way.
    const intent = answer && Object.keys(answer).length ? cleanIntent({ ...answer, near: here.near, words: here.words, limits: here.limits, bans: here.bans, open: here.open, far: here.far, lost: here.lost, not: here.not, has: here.has, cant: here.cant }) : here;
    setReading(false);
    const { words, no } = ask(intent);
    if (words.length) {
      (document.activeElement as HTMLElement | null)?.blur();
      kept.set(line);
    }
    setNote(no ?? (words.length ? t("sayDone", { what: words.join(" · ") }) : t("sayNothing")));
  };
  const looking = reading || busy;
  return (
    <form
      class="say"
      onSubmit={(e) => {
        e.preventDefault();
        void go();
      }}
    >
      <div class={`say-row${text.trim() ? " typed" : ""}`}>
        <Sparkles aria-hidden="true" />
        <input
          type="text"
          enterKeyHint="search"
          maxLength={INTENT_MAX}
          value={text}
          placeholder={t("sayHint")}
          aria-label={t("sayLabel")}
          onInput={(e) => {
            const v = (e.target as HTMLInputElement).value;
            setText(v);
            setNote("");
            if (!v.trim()) kept.set(null);
          }}
        />
        <button type="submit" class={`say-go press${looking ? " busy" : ""}`} aria-label={t(looking ? "sayBusy" : "sayGo")} disabled={looking || !text.trim()}><ArrowUp aria-hidden="true" /></button>
      </div>
      <p class="say-note small" role="status">{note}</p>
    </form>
  );
}
