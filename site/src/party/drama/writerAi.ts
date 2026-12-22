import { useCallback, useEffect, useRef, useState } from "react";
import { API } from "../../config";
import type { T } from "../../i18n";
import { api, sessionToken } from "../../lib/api";
import { phoneId } from "../../online/phone";
import type { DramaView } from "../../shared/protocol";

/*
 * 现编一出, on the host's phone: it asks the server for a scene made of the table's ideas
 * (worker/aiScene.ts), passes on to the table how far it has got, and hands the finished scene over,
 * which the rules put straight on stage.
 */

/** Why there's no scene. `words`: an idea that can't be used; `stopped`: called off by the host. */
export type WriterOff = "key" | "cap" | "limit" | "timeout" | "error" | "words";
type Line = { title?: T; role?: { name: T; dress: string }; lines?: number; again?: boolean; scene?: unknown; left?: number | null; off?: WriterOff };
type Send = (x: string, data?: Record<string, unknown>) => void;

/** The last line's been typed: a breath to see it finished before the curtain. */
const DONE_MS = 900;

/** How many go on in a scene that's written for this table: the volunteers, or as many as usual, five at most. */
export const castFor = (v: Pick<DramaView, "next">) => Math.max(1, Math.min(5, v.next ? (v.next.auto ? Math.min(4, v.next.hi) : v.next.lo) : 2));

/** `only`: everyone who will read it reads this phone's language, so it's written in that alone, in about half the time. */
export function useSceneWriter({ v, send, zh, family, on, only }: { v: DramaView; send: Send; zh: boolean; family: boolean; on: boolean; only: boolean }) {
  const [off, setOff] = useState<WriterOff | null>(null);
  /** uses left today: null for no limit, undefined until the server says */
  const [left, setLeft] = useState<number | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const call = useRef<AbortController | null>(null);
  const tell = useRef(send);
  tell.current = send;

  // how many are left today, once this is what's on
  useEffect(() => {
    if (!on) return;
    const ctl = new AbortController();
    api<{ on: boolean; left: number | null }>("/ai/status", { signal: ctl.signal })
      .then((s) => {
        if (ctl.signal.aborted) return;
        setLeft(s.left);
        setOff(!s.on ? "key" : s.left === 0 ? "limit" : null);
      })
      .catch(() => {});
    return () => ctl.abort();
  }, [on]);

  const stop = useCallback(() => {
    call.current?.abort();
    call.current = null;
    setBusy(false);
    tell.current("writing", { on: false });
  }, []);
  // (leaving the page stops it; the table finds out by itself soon after, or when the page is back)
  useEffect(() => {
    if (on && v.own?.writing) tell.current("writing", { on: false });
    return () => call.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const write = async () => {
    if (call.current) return;
    const ctl = new AbortController();
    call.current = ctl;
    setBusy(true);
    setOff(null);
    const cast = castFor(v);
    const so: { title: T | null; roles: { name: T; dress: string }[]; lines: number } = { title: null, roles: [], lines: 0 };
    const pass = () => tell.current("writing", { on: true, ...so, of: cast * 4 });
    pass();
    let end: WriterOff | null = "error";
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json", "X-Device": phoneId() };
      const token = sessionToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API}/ai/scene`, {
        method: "POST",
        headers,
        signal: ctl.signal,
        body: JSON.stringify({ ideas: (v.own?.ideas ?? []).map((x) => x.text), cast, level: family ? "all" : v.level, family, lang: zh ? "zh" : "en", ...(only ? { only } : {}) }),
      });
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const read = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      for (;;) {
        const { done, value } = await read.read();
        rest += value ?? "";
        const parts = rest.split("\n");
        rest = parts.pop() ?? "";
        let grew = false;
        for (const p of parts) {
          if (!p.trim()) continue;
          const x = JSON.parse(p) as Line;
          if (x.again) Object.assign(so, { title: null, roles: [], lines: 0 });
          if (x.title) so.title = x.title;
          if (x.role) so.roles = [...so.roles, x.role];
          if (x.lines) so.lines = x.lines;
          grew = true;
          if (x.off) {
            end = x.off;
            if (x.off === "limit") setLeft(0);
          }
          if (x.scene) {
            end = null;
            setLeft(x.left ?? null);
            await new Promise((r) => setTimeout(r, DONE_MS));
            if (ctl.signal.aborted) return;
            tell.current("write", { ai: true, go: true, scene: x.scene });
          }
        }
        if (done || end === null) break;
        if (grew) pass();
      }
    } catch {
      if (ctl.signal.aborted) return;
      end = "error";
    } finally {
      if (call.current === ctl) {
        call.current = null;
        setBusy(false);
      }
    }
    if (end) {
      setOff(end);
      tell.current("writing", { on: false });
    }
  };

  /** Nothing more to be had from it today, or this month. */
  const shut = off === "key" || off === "cap" || off === "limit";
  return { write, stop, off, left, busy, shut, clear: () => setOff(null) };
}
export type SceneWriterAi = ReturnType<typeof useSceneWriter>;
