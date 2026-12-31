/**
 * AI 写你们的奖, asked for (worker/aiAwards.ts). The lines are kept nowhere; of the titles, only their words are, on this
 * phone, so that the next ones are others. What an AI does is the members' (docs/membership.md): for anybody else
 * `left` is 0, and they are shown the way in.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount } from "../../account/AccountContext";
import { API } from "../../config";
import type { T } from "../../i18n";
import { api } from "../../lib/api";
import { AWARDS_AI, BREAK } from "../../shared/awardsAi";
import type { Made } from "../../shared/engine/games/superlatives";
import { dealOut, inside, lettered, type Inside, type Off, type Spoken, type Written } from "./oursLines";

type Status = { on: boolean; left: number | null };
/** how long it has: a moment more than the server gives it */
const WAIT_MS = AWARDS_AI.ms + 1500;

const GIVEN = "changle.superlatives.ours";
/** What it has written for this phone, the latest last (`more`: and now these). */
function given(more: readonly Written[] = []): string[] {
  try {
    const old: unknown = JSON.parse(localStorage.getItem(GIVEN) ?? "[]");
    const all = [...(Array.isArray(old) ? old.filter((x): x is string => typeof x === "string" && x.length <= AWARDS_AI.zh * 2) : []), ...more.map((t) => t.zh.replace(BREAK, ""))].slice(-AWARDS_AI.had);
    if (more.length) localStorage.setItem(GIVEN, JSON.stringify(all));
    return all;
  } catch {
    return []; // no storage: it may say something twice
  }
}

/** `wanted`: online only the host's phone asks. */
export function useOursAi(wanted = true) {
  const { me } = useAccount();
  const who = me?.id;
  const [status, setStatus] = useState<Status | null>(null);
  const [off, setOff] = useState<Off | null>(null);
  /** the owner's account: what it wrote, before anybody has seen it on the sign */
  const [wrote, setWrote] = useState<Inside | null>(null);
  const [busy, setBusy] = useState(false);
  const checking = useRef<AbortController | null>(null);
  const call = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    checking.current?.abort();
    // a preview on this computer has to point at a test server before it may spend anything, as the site's other AI
    if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && new URL(API).hostname === "rooms.changle.ca") return;
    const check = new AbortController();
    checking.current = check;
    api<Status>("/ai/status", { signal: check.signal })
      .then((s) => !check.signal.aborted && typeof s?.on === "boolean" && setStatus(s))
      .catch(() => {}); // the packs need no connection
  }, []);
  // (asked again when somebody signs in: they may be a member)
  useEffect(() => {
    if (wanted) refresh();
    return () => checking.current?.abort();
  }, [refresh, wanted, who]);
  useEffect(() => () => call.current?.abort("gone"), []);

  /** The night's titles about these people, in the order they come; or null, and `off` says why. */
  const write = async (people: readonly Spoken[], o: { family: boolean; spicy: boolean }): Promise<Made[] | null> => {
    if (call.current) return null;
    const { sent, ids } = lettered(people);
    if (sent.length < AWARDS_AI.people) return null;
    checking.current?.abort();
    const ctl = new AbortController();
    call.current = ctl;
    setBusy(true);
    setOff(null);
    setWrote(null);
    const began = performance.now();
    const late = window.setTimeout(() => ctl.abort("late"), WAIT_MS);
    try {
      const r = await api<({ titles: Written[]; left: number | null } | { off: Off }) & { said?: unknown }>("/ai/awards", { body: { ...o, people: sent, had: given() }, signal: ctl.signal });
      if (r.said) setWrote({ sent, ids, ...o, ms: performance.now() - began, lines: inside(r.said, "off" in r ? [] : r.titles) });
      if ("off" in r) {
        setOff(r.off);
        if (r.off === "limit") setStatus({ on: true, left: 0 });
        return null;
      }
      setStatus({ on: true, left: r.left });
      given(r.titles);
      return dealOut(r.titles, ids);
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
    /** it is there to be used, or to be shown the way to */
    on: !!status?.on,
    members: status?.left === 0,
    busy,
    off,
    wrote,
    write,
    refresh,
    clear: () => (setOff(null), setWrote(null)),
    /** This one shouldn't have been written: say so (only the title's words go). */
    report: (t: T) => void api("/ai/flag", { body: { zh: t.zh.replace(BREAK, ""), en: t.en }, keepalive: true }).catch(() => {}),
  };
}
export type OursAi = ReturnType<typeof useOursAi>;
