import { useEffect, useRef, useState } from "react";
import { API } from "../config";
import type { T } from "../i18n";
import { api } from "../lib/api";
import { GAME_BY_ID, type GameId } from "./registry";

type Status = { on: boolean; left: number | null };
export type LineOff = "key" | "cap" | "limit" | "timeout" | "error";
type Reply = { line: T; left: number | null } | { off: LineOff };

const SLOTS = "ABCDEFGH";

/** Put the table's names back into a line written with slots ({A} is the one who took the most). */
export const fillLine = (line: string, names: readonly string[]) =>
  line.replace(/\{([A-H])\}/g, (_, slot: string) => names[SLOTS.indexOf(slot)] ?? "");

/**
 * The recap poster's AI line (grow-C12): whether it can run now, and one request at a time. Only the
 * game, the penalty counts in order and the table's settings leave the phone, never a name.
 */
export function useRecapLine(active: boolean) {
  const [status, setStatus] = useState<Status | null>(null);
  const [line, setLine] = useState<T | null>(null);
  const [off, setOff] = useState<LineOff | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    // a line belongs to the counts it was written for: a new look at the tally starts without one
    setLine(null);
    setOff(null);
    if (!active) return;
    // Local previews must opt into a test Worker via VITE_ROOMS_URL before offering paid calls.
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    if (local && new URL(API).hostname === "rooms.changle.ca") return;
    const check = new AbortController();
    api<Status>("/ai/status", { signal: check.signal })
      .then((value) => {
        if (!check.signal.aborted && typeof value?.on === "boolean") setStatus(value);
      })
      .catch(() => {});
    return () => {
      check.abort();
      pending.current?.abort();
    };
  }, [active]);

  const write = async (game: GameId, counts: number[], drinks: boolean, family: boolean) => {
    if (pending.current || !status?.on || status.left === 0) return;
    const request = new AbortController();
    pending.current = request;
    setBusy(true);
    setOff(null);
    const timeout = window.setTimeout(() => request.abort(), 9000);
    const { zh, en } = GAME_BY_ID[game].name;
    try {
      const result = await api<Reply>("/ai/line", {
        body: { game: { zh, en }, drinks, family, counts: counts.slice(0, SLOTS.length) },
        signal: request.signal,
      });
      if ("off" in result) {
        setOff(result.off);
        if (result.off === "limit") setStatus({ on: true, left: 0 });
        if (result.off === "cap" || result.off === "key") setStatus({ on: false, left: status.left });
        return;
      }
      setLine(result.line);
      setStatus({ on: true, left: result.left });
    } catch {
      setOff(request.signal.aborted ? "timeout" : "error");
    } finally {
      window.clearTimeout(timeout);
      pending.current = null;
      setBusy(false);
    }
  };

  return { status, line, off, busy, write };
}
