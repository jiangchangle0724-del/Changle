// The one-line start (see engine/intent.ts): Claude Haiku turns the line into the home page's
// choices. The key lives only in Cloudflare (ANTHROPIC_API_KEY); without it the box is not shown.
import { INTENT_MAX, INTENT_SCHEMA, cleanIntent, intentPrompt, type Intent } from "../engine";

export const INTENT_MODEL = "claude-haiku-5-5";
/** How many lines one account may send a day: plenty for people, a ceiling for a script. */
export const INTENTS_PER_DAY = 30;

/** One line in, its choices out. Throws on any failure (the page then says it didn't catch that). */
export async function askClaude(key: string, text: string, now: number, fetchFn: typeof fetch = fetch): Promise<Intent> {
  const line = text.trim().slice(0, INTENT_MAX);
  if (!line) return {};
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 10_000);
  try {
    const res = await fetchFn("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: stop.signal,
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2026-10-21" },
      body: JSON.stringify({
        model: INTENT_MODEL,
        max_tokens: 400,
        // A form to fill, not a problem to think through: quick and cheap.
        thinking: { type: "disabled" },
        output_config: { effort: "low", format: { type: "json_schema", schema: INTENT_SCHEMA } },
        system: intentPrompt(now),
        messages: [{ role: "user", content: line }],
      }),
    });
    if (!res.ok) throw new Error(`claude ${res.status}`);
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const block = data.content?.find((b) => b.type === "text" && typeof b.text === "string");
    if (!block?.text) throw new Error("claude: no answer");
    return cleanIntent(JSON.parse(block.text));
  } finally {
    clearTimeout(timer);
  }
}
