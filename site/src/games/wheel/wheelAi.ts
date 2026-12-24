import { useEffect, useRef, useState } from "react";
import { API } from "../../config";
import type { Slice } from "../../data/wheel";
import type { T } from "../../i18n";
import { api } from "../../lib/api";

/**
 * 说一句，AI 来做: the rooms server's AI makes a wheel from one line (worker/aiWheel.ts). What an AI does
 * is the members' (docs/membership.md): `left` is 0 for anyone else, who is shown the way in instead.
 */
export type WheelAiOff = "key" | "cap" | "limit" | "timeout" | "error";
export type Made = { name: T | null; slices: Slice[] };
type Status = { on: boolean; left: number | null };
type Reply = (Made & { left: number | null }) | { off: WheelAiOff };

/** How long it has (the server gives it 8 s). */
const WAIT_MS = 9500;

export function useWheelAi(open: boolean) {
  const [status, setStatus] = useState<Status | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [off, setOff] = useState<WheelAiOff | null>(null);
  const [busy, setBusy] = useState(false);
  /** what was said, kept while the shelf is up: another one needs no saying it again */
  const [words, setWords] = useState("");
  const call = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setMade(null);
    setOff(null);
    // (a preview on this computer has to ask for a test server before it may spend anything, as the site's other AI)
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    if (local && new URL(API).hostname === "rooms.changle.ca") return;
    const check = new AbortController();
    api<Status>("/ai/status", { signal: check.signal })
      .then((s) => !check.signal.aborted && typeof s?.on === "boolean" && setStatus(s))
      .catch(() => {}); // the shelf needs no connection
    return () => {
      check.abort();
      call.current?.abort();
    };
  }, [open]);

  const make = async (line: string, table: { drinks: boolean; family: boolean }) => {
    setWords(line);
    if (call.current || line.trim().length < 2) return;
    const ctl = new AbortController();
    call.current = ctl;
    setBusy(true);
    setOff(null);
    const late = window.setTimeout(() => ctl.abort(), WAIT_MS);
    try {
      const r = await api<Reply>("/ai/wheel", { body: { words: line.trim(), ...table }, signal: ctl.signal });
      if ("off" in r) {
        setOff(r.off);
        if (r.off === "limit") setStatus({ on: true, left: 0 });
      } else {
        setMade({ name: r.name, slices: r.slices });
        setStatus({ on: true, left: r.left });
      }
    } catch {
      setOff(ctl.signal.aborted ? "timeout" : "error");
    } finally {
      window.clearTimeout(late);
      call.current = null;
      setBusy(false);
    }
  };
  /** on: it's there to be used, or (left 0) to be shown the way to */
  return { on: !!status?.on, members: status?.left === 0 || off === "limit", busy, off, made, words, setWords, make };
}
