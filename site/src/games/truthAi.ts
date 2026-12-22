import { useCallback, useEffect, useRef, useState } from "react";
import { API } from "../config";
import type { Heat } from "../data/truthDare";
import { api } from "../lib/api";

type Card = { kind: "truth" | "dare"; zh: string; en: string };
export type AiCard = Card & { heat: Heat; family: boolean };
type Status = { on: boolean; left: number | null };
export type AiOff = "key" | "cap" | "limit" | "timeout" | "error";
type Deal = { cards: Card[]; left: number | null } | { off: AiOff };

/** Only this game holds these cards. They never go into the saved piles or the phone's seen list. */
export function useTruthAi(family: boolean) {
  const pile = useRef<AiCard[]>([]);
  /** how many of them are still to come */
  const [waiting, setWaiting] = useState(0);
  const [status, setStatus] = useState<Status | null>(null);
  const [open, setOpen] = useState(false);
  const [off, setOff] = useState<AiOff | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);

  const checking = useRef<AbortController | null>(null);
  const refresh = useCallback(() => {
    checking.current?.abort();
    // Local previews must opt into a test Worker via VITE_ROOMS_URL before offering paid calls.
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    if (local && new URL(API).hostname === "rooms.changle.ca") return;
    const check = new AbortController();
    checking.current = check;
    api<Status>("/ai/status", { signal: check.signal })
      .then((value) => { if (!check.signal.aborted && typeof value?.on === "boolean") setStatus(value); })
      .catch(() => {}); // The ordinary game needs no connection.
  }, []);

  useEffect(() => {
    refresh();
    return () => {
      checking.current?.abort();
      pending.current?.abort();
    };
  }, [refresh]);

  const show = () => {
    setOff(null);
    setOpen(true);
    // The account can play on another phone or cross Vancouver midnight.
    if (!pending.current) refresh();
  };

  const deal = async (heat: Heat, theme: string, players: number) => {
    if (pending.current || !status?.on || status.left === 0) return;
    checking.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setBusy(true);
    setOff(null);
    const timeout = window.setTimeout(() => request.abort(), 8000);
    const level = family ? 1 : heat;
    try {
      const result = await api<Deal>("/ai/cards", {
        body: { heat: level, family, theme: theme.trim(), players },
        signal: request.signal,
      });
      if ("off" in result) {
        setOff(result.off);
        if (result.off === "limit") setStatus({ on: true, left: 0 });
        if (result.off === "cap" || result.off === "key") setStatus({ ...status, on: false });
        return;
      }
      pile.current.unshift(...result.cards.map((card) => ({ ...card, heat: level, family })));
      setWaiting(pile.current.length);
      setStatus({ on: true, left: result.left });
      setOpen(false);
    } catch {
      setOff(request.signal.aborted ? "timeout" : "error");
    } finally {
      window.clearTimeout(timeout);
      pending.current = null;
      setBusy(false);
    }
  };

  const take = (kind: Card["kind"], heat: Heat, clear: (text: string) => boolean) => {
    const at = pile.current.findIndex((c) => c.kind === kind && c.heat === heat && c.family === family && clear(c.zh) && clear(c.en));
    if (at < 0) return null;
    const [card] = pile.current.splice(at, 1);
    setWaiting(pile.current.length);
    return card;
  };

  const report = ({ zh, en }: Card) => {
    // Even offline, remove any duplicates and let this player draw again for free.
    pile.current = pile.current.filter((c) => c.zh !== zh && c.en !== en);
    setWaiting(pile.current.length);
    void api("/ai/flag", { body: { zh, en }, keepalive: true }).catch(() => {});
  };

  return { status, open, show, close: () => setOpen(false), off, busy, waiting, deal, take, report };
}
