// The one line (2026-12-12; since 2026-12-21 it goes straight to the places: Steve, 「我点一下红圈出来的
// 按钮就直接抵达餐厅页面」). Say it, tap the arrow, and the restaurants are there: the day, the area, who
// with and the food are all read from it. Claude reads it where the server has a key and the account has
// uses left today; otherwise rules on the phone do (engine/intent-local.ts). The food in its own words is
// always read here: only that much of the line goes on, to be searched for.
import { ArrowUp, Sparkles } from "lucide-preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { INTENT_MAX, cleanIntent, readLine, type CuisineId, type Intent, type OccasionId } from "../../engine";
import { t } from "../i18n";
import { api } from "../net";

const LINE = "suibian:line";
const LIKES = "suibian:likes";
const TABLE = "suibian:asked";
/** What's kept is for this visit: half an hour. */
const KEPT = 30 * 60_000;

function keep(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify({ value, at: Date.now() }));
  } catch {
    // Private mode or storage off: nothing to come back to, no harm.
  }
}
function kept<T>(key: string): T | null {
  try {
    const x = JSON.parse(sessionStorage.getItem(key) ?? "null") as { value?: T; at?: number } | null;
    return x && Date.now() - (x.at ?? 0) < KEPT ? (x.value ?? null) : null;
  } catch {
    return null;
  }
}

/** The table this phone's last line opened: the next line asks again there, while it's nobody else's. */
export const askedTable = {
  get: () => kept<string>(TABLE),
  set: (code: string | null) => keep(TABLE, code),
};

/** What the home page had when it went to the places, for coming back to it. */
export interface Draft {
  at: number | null;
  occasion: OccasionId;
  likes: CuisineId[];
}
const DRAFT = "suibian:draft";
export const draft = {
  get: () => kept<Draft>(DRAFT),
  set: (d: Draft) => keep(DRAFT, d),
};

/** `ask` applies what was understood, says it back in words (none: nothing it could use), and goes. */
export function SayIt({ ask, ai, busy }: { ask: (i: Intent) => string[]; ai: boolean; busy: boolean }) {
  // Back from the places, the line is still there to change.
  const [text, setText] = useState(() => kept<string>(LINE) ?? "");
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
    const intent = answer && Object.keys(answer).length ? cleanIntent({ ...answer, near: here.near, words: here.words, halal: here.halal, bans: here.bans }) : here;
    setReading(false);
    const words = ask(intent);
    if (words.length) {
      (document.activeElement as HTMLElement | null)?.blur();
      keep(LINE, line);
    }
    setNote(words.length ? t("sayDone", { what: words.join(" · ") }) : t("sayNothing"));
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
            if (!v.trim()) keep(LINE, null);
          }}
        />
        <button type="submit" class={`say-go press${looking ? " busy" : ""}`} aria-label={t(looking ? "sayBusy" : "sayGo")} disabled={looking || !text.trim()}><ArrowUp aria-hidden="true" /></button>
      </div>
      <p class="say-note small" role="status">{note}</p>
    </form>
  );
}

/** Foods picked on the home page's table, kept for this phone's own first round at the table it opens next. */
export const keepLikes = (likes: string[] | undefined) => keep(LIKES, likes?.length ? likes : null);

/** Takes them back once (within half an hour of opening the table), or none. */
export function takeLikes(): string[] {
  const likes = kept<unknown>(LIKES);
  keep(LIKES, null);
  return Array.isArray(likes) ? likes.filter((x): x is string => typeof x === "string") : [];
}
