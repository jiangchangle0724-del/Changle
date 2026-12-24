import { useEffect, useRef, useState } from "react";
import { isOwner, useAccount } from "../../account/AccountContext";
import { API } from "../../config";
import { otherTongue, stockGloss } from "../../data/punchline";
import type { T } from "../../i18n";
import { api } from "../../lib/api";

/**
 * 回答配翻译: what an answer says in the other language, in small type under it, as the prompts have always had
 * (Steve, 2026-12-22: 「在中文回答下面有英文翻译，反之亦然」). The stock answers come with both. What somebody typed is
 * put into the other language by the site's AI (worker/aiGloss.ts), and that is the members' (docs/membership.md):
 * one of them at the table is enough, on the shared phone or any phone of an online table, and everybody reads along.
 * A table without one has no such lines at all: under the stock answers alone they would give those away.
 *
 * Only the answers go to it, each with its prompt, and nobody's name: not whose it is, nor whoever the prompt is about.
 */
export type Line = { text: string; ask: T };

/** how long it has (the server gives it 8 s): after that the show does without */
const WAIT_MS = 9500;
/** (one that didn't come is asked for once more) */
const TRIES = 2;

/** May this phone ask for them: somebody is signed in on it whom the site's AI is for. */
export function useMayGloss(): boolean {
  const { me } = useAccount();
  // (a preview on this computer has to point at a test server before it may spend anything, as the site's other AI)
  if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && new URL(API).hostname === "rooms.changle.ca") return false;
  return !!me && (isOwner(me) || !!me.member);
}

/** The prompt an answer is to, in the answer's own language, without the names of whoever is here. */
function promptOf({ text, ask }: Line, names: readonly string[]): string {
  const zh = otherTongue(text) === "en";
  return names.reduce((s, n) => (n ? s.split(n).join(zh ? "某人" : "somebody") : s), zh ? ask.zh : ask.en).slice(0, 200);
}

/** Each line in the other language ("" when it has none), or null when it couldn't be had. */
async function translate(lines: Line[], names: readonly string[]): Promise<string[] | null> {
  const ctl = new AbortController();
  const late = window.setTimeout(() => ctl.abort(), WAIT_MS);
  try {
    const r = await api<{ lines: string[] } | { off: string }>("/ai/gloss", { body: { lines: lines.map((l) => ({ text: l.text, ask: promptOf(l, names) })) }, signal: ctl.signal });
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
  const last = useRef({ names, give });
  last.current = { names, give };
  const [again, setAgain] = useState(0);
  const want = on ? lines.filter((l) => l.text && otherTongue(l.text) && !stockGloss(l.text)) : [];
  const key = want.map((l) => l.text).join("\n");
  useEffect(() => {
    const kept = Object.fromEntries(want.flatMap((l) => (had.current.has(l.text) ? [[l.text, had.current.get(l.text)!] as const] : [])));
    if (Object.keys(kept).length) last.current.give(kept);
    const now = want.filter((l) => !had.current.has(l.text) && (tries.current.get(l.text) ?? 0) < TRIES).slice(0, 16);
    if (!now.length) return;
    for (const l of now) tries.current.set(l.text, (tries.current.get(l.text) ?? 0) + 1);
    let retry = 0;
    void translate(now, last.current.names).then((got) => {
      if (!got) {
        retry = window.setTimeout(() => setAgain((n) => n + 1), 1200);
        return;
      }
      for (const [i, l] of now.entries()) {
        tries.current.set(l.text, TRIES);
        if (got[i]) had.current.set(l.text, got[i]);
      }
      const has = Object.fromEntries(now.flatMap((l, i) => (got[i] ? [[l.text, got[i]] as const] : [])));
      // (it is given even when the show has moved on: it still belongs under the night's best line)
      if (Object.keys(has).length) last.current.give(has);
    });
    return () => window.clearTimeout(retry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, again]);
}
