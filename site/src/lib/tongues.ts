import { API } from "../config";
import { tongueOf, unnamed } from "../shared/tongue";
import { api } from "./api";

/**
 * What a table writes for itself, in the other language too, so that everybody reads it in their own: a card of 真心话大冒险
 * somebody wrote, a penalty the host typed (Steve, 2027-01-01: 「你好像有一些没有翻译成英文的」). The site's AI puts it into
 * the other language (worker/aiGloss.ts), for every table, as it does 神回复's answers (Steve, 2026-12-23: 「翻译放开」).
 *
 * Only the words go to it, with P1, P2… for whoever they name: nobody's name, and not who wrote them.
 */
export type Typed = { kind: "truth" | "dare" | "penalty"; text: string };

/** how long one call has (the server gives it 8 s) */
const WAIT_MS = 9500;
/** (one that didn't come is asked for once more, a moment later) */
const TRIES = 2;
const AGAIN_MS = 1500;
/** how many go at once: few enough that they are back in time (a card is a sentence or two in each language) */
const AT_ONCE = 3;

/** Every phone may ask. (A preview on this computer has to point at a test server before it may spend anything, as the site's other AI.) */
export const mayGloss = (): boolean => !(["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && new URL(API).hostname === "rooms.changle.ca");

/** what this phone has had already, and whether there is no more to be had today */
const had = new Map<string, string>();
let shut = false;
/** one call at a time: the server answers a phone's next one only when it is done with the last */
let line: Promise<unknown> = Promise.resolve();

const keyOf = (t: Typed) => `${t.kind} ${t.text}`;
const rest = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

async function call(typed: readonly Typed[]): Promise<(string | null)[]> {
  const ctl = new AbortController();
  const late = window.setTimeout(() => ctl.abort(), WAIT_MS);
  try {
    const r = await api<{ lines: (string | null)[] } | { off: string }>("/ai/gloss", { body: { cards: typed }, signal: ctl.signal });
    if ("lines" in r && Array.isArray(r.lines) && r.lines.length === typed.length) return r.lines;
    // (no AI here, or what it may cost is spent: no use asking again)
    if ("off" in r && ["key", "cap", "limit"].includes(r.off)) shut = true;
  } catch {
    /* no connection, or too slow: it stays as it was typed */
  } finally {
    window.clearTimeout(late);
  }
  return typed.map(() => null);
}

async function ask(typed: readonly Typed[], names: readonly string[]): Promise<(string | null)[]> {
  const out = typed.map((t) => (tongueOf(t.text, names) ? (had.get(keyOf(t)) ?? null) : ""));
  const sent = typed.map((t) => unnamed(t.text, names));
  for (let tries = 0; tries < TRIES && !shut && mayGloss(); tries++) {
    const left = typed.flatMap((_, i) => (out[i] === null ? [i] : []));
    if (!left.length) break;
    if (tries) await rest(AGAIN_MS);
    for (let at = 0; at < left.length && !shut; at += AT_ONCE) {
      const now = left.slice(at, at + AT_ONCE);
      const got = await call(now.map((i) => ({ kind: typed[i].kind, text: sent[i].text })));
      for (const [k, i] of now.entries()) {
        const said = got[k];
        out[i] = typeof said === "string" ? sent[i].back(said) : null;
        if (out[i] !== null) had.set(keyOf(typed[i]), out[i]!);
      }
    }
  }
  return out;
}

/** The other half of each: "" when it has none, null when it couldn't be had (now). `names`: everybody at the table. */
export function otherHalves(typed: readonly Typed[], names: readonly string[] = []): Promise<(string | null)[]> {
  const mine = line.then(() => ask(typed, names));
  line = mine.catch(() => {});
  return mine;
}
