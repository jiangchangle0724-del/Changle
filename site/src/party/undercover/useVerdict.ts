import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { UndercoverView } from "../../shared/protocol";
import type { StageEngine } from "./engine";
import { ucSfx } from "./sounds";
import { useTruth, type Act } from "./useTruth";
import { threadStep, threadsTime, type Thread } from "./Yarn";

/** count: the threads fly over; then the truth about whoever they took (told at once when nobody was) */
export type Step = "count" | Act;
const NONE: Thread[] = [];

/**
 * Online, a vote is counted out in the open before the lamp goes out: every voter's thread flies to
 * whom they named. The order keeps it close: everyone's first vote, then their second, so that the
 * one who goes gets the last. A phone that opens onto a reveal already under way sees how it ended.
 */
export function useVerdict(v: UndercoverView, engine: RefObject<StageEngine | null>, quiet = false): { step: Step | null; threads: Thread[]; landed: Record<string, number>; skip: () => void } {
  const on = v.phase === "reveal" || v.phase === "guess";
  const key = on ? `${v.round}:${v.said.length}:${v.out?.pid ?? "-"}` : null;
  const joined = useRef(on);
  const [counted, setCounted] = useState<string | null>(on ? key : null);
  // 快局: the votes are counted once, and then everyone they took goes under the lamp in turn
  const counting = on && counted !== key && !(v.quick && (v.nth ?? 1) > 1);

  const votes = JSON.stringify(v.votes ?? {});
  const threads = useMemo(() => {
    const nth: Record<string, number> = {};
    return Object.entries(JSON.parse(votes) as Record<string, string>)
      .map(([from, to]) => ({ from, to, k: (nth[to] = (nth[to] ?? 0) + 1) }))
      .sort((a, b) => a.k - b.k || (nth[a.to] ?? 0) - (nth[b.to] ?? 0))
      .map(({ from, to }) => ({ from, to }));
  }, [votes]);

  /** how many threads have landed, so the numbers go up with them */
  const [n, setN] = useState(0);
  const [flying, setFlying] = useState(false);
  useEffect(() => {
    if (!counting || !key) return;
    setN(0);
    setFlying(false);
    const ts: number[] = [];
    // people walk to their places in the line first
    const wait = 520;
    ts.push(window.setTimeout(() => setFlying(true), wait));
    threads.forEach((_, i) => ts.push(window.setTimeout(() => setN(i + 1), wait + i * threadStep(threads.length) + 270)));
    ts.push(window.setTimeout(() => setCounted(key), wait + threadsTime(threads.length) + (threads.length ? 1300 : 200)));
    return () => ts.forEach((t) => window.clearTimeout(t));
    // once for each count
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counting, key]);

  const landed = useMemo(() => {
    const out: Record<string, number> = {};
    for (const t of counting ? threads.slice(0, n) : threads) out[t.to] = (out[t.to] ?? 0) + 1;
    return out;
  }, [counting, n, threads]);

  const truth = useTruth(on && !counting && v.out ? key : null, v.out?.role ?? null, engine, { quiet, played: joined.current });
  // nobody out: the count was all there is to it
  const tied = on && !counting && !v.out;
  useEffect(() => {
    if (tied && !joined.current && !quiet) ucSfx.oops();
  }, [tied, quiet]);
  useEffect(() => {
    if (!on) joined.current = false;
  }, [on]);
  return {
    step: !on ? null : counting ? "count" : v.out ? truth.act : "told",
    threads: counting && flying ? threads : NONE,
    landed,
    skip: () => (counting ? setCounted(key) : truth.skip()),
  };
}
