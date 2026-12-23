import { useEffect, useRef, useState } from "react";
import { useAccount } from "../../account/AccountContext";
import { API } from "../../config";
import type { T } from "../../i18n";
import { api } from "../../lib/api";

/**
 * AI 写一本: somebody names a theme and the rooms server's AI writes thirty words for it (worker/aiWords.ts).
 * They lie face down, so nobody has read them and everybody can guess. Only the theme is sent, never a word
 * people wrote themselves. What an AI does is the members' (docs/membership.md): `left` is 0 for anybody
 * else, who is shown the way in, with writing by hand beside it.
 */
/** (`same`: it wrote nothing that isn't on the pad already) */
type Off = "key" | "cap" | "limit" | "timeout" | "error" | "same";
type Status = { on: boolean; left: number | null };
type Reply = { words: string[]; left: number | null } | { off: Off };

/** how long it has (the server gives it 8 s) */
const WAIT_MS = 9500;
export const THEME = 40;
/** words to a pad (worker/aiWords.ts) */
export const MANY = 30;

export const WHY: Record<Exclude<Off, "limit">, T> = {
  key: { zh: "AI 暂时没开，先自己写", en: "The AI is off. Write your own" },
  cap: { zh: "这个月的 AI 额度用完了，先自己写", en: "No AI left this month. Write your own" },
  timeout: { zh: "等得有点久，再试一次？", en: "Too slow this time. Once more?" },
  error: { zh: "这次没写成，换个说法再试一次？", en: "That didn't work. Other words, maybe?" },
  same: { zh: "写来写去都是这本里有的，换个主题？", en: "Nothing new came. Another theme?" },
};

/** One tap says it (none of these is a pad of the game's own). */
export const THEMES: T[] = [
  { zh: "港片", en: "Hong Kong films" },
  { zh: "武侠", en: "Wuxia heroes" },
  { zh: "动漫", en: "Anime" },
  { zh: "韩剧", en: "K-dramas" },
  { zh: "留学生", en: "Student life abroad" },
  { zh: "健身房", en: "The gym" },
  { zh: "露营", en: "Camping" },
  { zh: "带娃", en: "New parents" },
];

/**
 * What it has written on this phone, the latest last, so that it writes something else the next time, tomorrow
 * too. They are its own words: only these go back to it.
 */
const GIVEN = "changle.postit.given";
const HAD = 120;
function given(more: readonly string[] = []): string[] {
  try {
    const old = JSON.parse(localStorage.getItem(GIVEN) ?? "[]") as unknown;
    const all = [...(Array.isArray(old) ? old.filter((w): w is string => typeof w === "string" && w.length <= 60) : []), ...more].slice(-HAD);
    if (more.length) localStorage.setItem(GIVEN, JSON.stringify(all));
    return all;
  } catch {
    return [...more]; // no storage: it may say something twice
  }
}

/** `wanted`: a pad of one's own is in the middle of the shelf, or being written. */
export function usePadAi(wanted: boolean) {
  const { me } = useAccount();
  const who = me?.id;
  const [status, setStatus] = useState<Status | null>(null);
  const [off, setOff] = useState<Off | null>(null);
  const [busy, setBusy] = useState(false);
  const call = useRef<AbortController | null>(null);

  // (asked again when somebody signs in: they may be a member)
  useEffect(() => {
    if (!wanted) return;
    // a preview on this computer has to point at a test server before it may spend anything, as the site's other AI
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    if (local && new URL(API).hostname === "rooms.changle.ca") return;
    const check = new AbortController();
    api<Status>("/ai/status", { signal: check.signal })
      .then((s) => !check.signal.aborted && typeof s?.on === "boolean" && setStatus(s))
      .catch(() => {}); // the shelf needs no connection
    return () => check.abort();
  }, [wanted, who]);
  useEffect(() => () => call.current?.abort(), []);

  /** Thirty words as a pad has them (中文=English), or null, and `off` says why. */
  const write = async (theme: string, family: boolean): Promise<string[] | null> => {
    if (call.current || !theme.trim()) return null;
    const ctl = new AbortController();
    call.current = ctl;
    setBusy(true);
    setOff(null);
    const late = window.setTimeout(() => ctl.abort("late"), WAIT_MS);
    try {
      const r = await api<Reply>("/ai/words", { body: { theme: theme.trim(), family, had: given() }, signal: ctl.signal });
      if ("off" in r) {
        setOff(r.off);
        if (r.off === "limit") setStatus({ on: true, left: 0 });
        return null;
      }
      setStatus({ on: true, left: r.left });
      given(r.words);
      return r.words;
    } catch {
      if (ctl.signal.reason !== "gone") setOff(ctl.signal.aborted ? "timeout" : "error");
      return null;
    } finally {
      window.clearTimeout(late);
      call.current = null;
      setBusy(false);
    }
  };
  return {
    /** it's there to be used, or to be shown the way to */
    on: !!status?.on,
    members: status?.left === 0,
    busy,
    off,
    write,
    /** nobody is waiting for it any more */
    drop: () => call.current?.abort("gone"),
    clear: () => setOff(null),
    nothingNew: () => setOff("same"),
  };
}
export type PadAi = ReturnType<typeof usePadAi>;
