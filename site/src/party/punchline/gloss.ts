import { useEffect, useRef, useState } from "react";
import { API } from "../../config";
import { otherTongue, stockGloss } from "../../data/punchline";
import type { T } from "../../i18n";
import { api } from "../../lib/api";

/**
 * 回答配翻译: what an answer says in the other language, in small type under it, as the prompts have always had
 * (Steve, 2026-12-22: 「在中文回答下面有英文翻译，反之亦然」). The stock answers come with both. What somebody typed is
 * put into the other language by the site's AI (worker/aiGloss.ts), for every table (Steve, 2026-12-23: 「翻译放开」,
 * the one thing the AI does that isn't the members'): the shared phone asks, or one phone of an online table.
 *
 * Only the answers go to it, each with its prompt, and nobody's name: not whose it is, nor whoever the prompt is about.
 */
export type Line = { text: string; ask: T };

/** how long it has (the server gives it 8 s): after that the show does without */
const WAIT_MS = 9500;
/** (one that came back without a line is asked for once more: the next time there mostly is one) */
const TRIES = 2;
/** How many go at once, two prompts' worth: back before the show gets to them, and the fewer, the better they are. */
const AT_ONCE = 4;

/** Every phone may ask for them. (A preview on this computer has to point at a test server before it may spend anything, as the site's other AI.) */
export const mayGloss = (): boolean => !(["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && new URL(API).hostname === "rooms.changle.ca");

/** The prompt an answer is to, in the answer's own language and in the other, without the names of whoever is here. */
function promptOf({ text, ask }: Line, names: readonly string[]): { ask: string; asked: string } {
  const without = (lang: "zh" | "en") => names.reduce((s, n) => (n ? s.split(n).join(lang === "zh" ? "某人" : "somebody") : s), ask[lang]).slice(0, 200);
  return otherTongue(text) === "en" ? { ask: without("zh"), asked: without("en") } : { ask: without("en"), asked: without("zh") };
}

/** Each line in the other language ("" when it has none, null when that one didn't come), or null when they couldn't be had. */
async function translate(lines: Line[], names: readonly string[]): Promise<(string | null)[] | null> {
  const ctl = new AbortController();
  const late = window.setTimeout(() => ctl.abort(), WAIT_MS);
  try {
    const r = await api<{ lines: (string | null)[] } | { off: string }>("/ai/gloss", { body: { lines: lines.map((l) => ({ text: l.text, ...promptOf(l, names) })) }, signal: ctl.signal });
    return "lines" in r && r.lines.length === lines.length ? r.lines : null;
  } catch {
    return null; // no connection, or too slow: the show goes on without
  } finally {
    window.clearTimeout(late);
  }
}

/**
 * Has what was typed put into the other language, each line once, and gives back what came. `lines`: what is wanted
 * now, all a table has written or the few on the stage.
 */
export function useGloss(on: boolean, lines: Line[], names: readonly string[], give: (got: Record<string, string>) => void) {
  /** what this phone has had already (a table that plays again types the same things again) */
  const had = useRef(new Map<string, string>());
  const tries = useRef(new Map<string, number>());
  const busy = useRef(false);
  const last = useRef({ names, give });
  last.current = { names, give };
  const [again, setAgain] = useState(0);
  const want = on ? lines.filter((l) => l.text && otherTongue(l.text) && !stockGloss(l.text)) : [];
  const key = want.map((l) => l.text).join("\n");
  useEffect(() => {
    const kept = Object.fromEntries(want.flatMap((l) => (had.current.has(l.text) ? [[l.text, had.current.get(l.text)!] as const] : [])));
    if (Object.keys(kept).length) last.current.give(kept);
    const now = want.filter((l) => !had.current.has(l.text) && (tries.current.get(l.text) ?? 0) < TRIES).slice(0, AT_ONCE);
    // (one call at a time: when it is back, whatever is wanted by then goes next)
    if (!now.length || busy.current) return;
    busy.current = true;
    for (const l of now) tries.current.set(l.text, (tries.current.get(l.text) ?? 0) + 1);
    void translate(now, last.current.names).then((got) => {
      busy.current = false;
      const has: Record<string, string> = {};
      for (const [i, l] of now.entries()) {
        const line = got?.[i];
        if (!line) continue;
        had.current.set(l.text, line);
        has[l.text] = line;
      }
      // (it is given even when the show has moved on: it still belongs under the night's best line)
      if (Object.keys(has).length) last.current.give(has);
      window.setTimeout(() => setAgain((n) => n + 1), got ? 0 : 1200);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, again]);
}
