/**
 * 打碟 · DJ 配歌 on a phone (Dec 21): a few words about tonight, and the DJ's list for it. The rooms
 * server's AI picks (worker/aiSongs.ts); when it can't, or takes too long, the rules do it here
 * (shared/dj/plan.ts), so a list always comes back. Only what was typed or tapped goes out, and which
 * videos the table heard tonight.
 */
import { api } from "../../../lib/api";
import { PLAN, planName, planOf, planSay, type Plan } from "../../../shared/dj/plan";
import type { DjView } from "../../../shared/protocol";

export type Picked = {
  name: Plan["name"];
  /** what the DJ says as it starts (none from a rooms server that doesn't yet) */
  say?: Plan["say"];
  songs: Plan["songs"];
  /** the AI picked it: how many of today's free uses are left (null: a member's, without limit) */
  left?: number | null;
  /** the rules picked it: today's free uses of the AI are gone, or it didn't answer */
  why?: "limit" | "off";
};
type Answer = { songs: Plan["songs"]; name: Plan["name"]; say?: Plan["say"]; left: number | null } | { off: string };

/** how long the AI has (the server gives it 8 s) */
const WAIT_MS = 9500;

export async function pickPlan(v: DjView, words: string, zh: boolean, signal: AbortSignal): Promise<Picked> {
  const d = v.deck;
  const played = [...new Set([...d.heard, ...d.reqs, ...(d.up ? [d.up] : [])].flatMap((r) => (r.yt ? [r.yt] : [])))].slice(-PLAN.played);
  const stop = new AbortController();
  const end = () => stop.abort();
  signal.addEventListener("abort", end);
  const timer = window.setTimeout(end, WAIT_MS);
  let why: Picked["why"] = "off";
  try {
    const r = await api<Answer>("/ai/songs", { body: { words, played }, signal: stop.signal });
    if ("songs" in r && r.songs.length >= PLAN.least) return { name: r.name, say: r.say, songs: r.songs, left: r.left };
    if ("off" in r && r.off === "limit") why = "limit";
  } catch {
    // (no connection, or a rooms server without it yet: the rules below)
  } finally {
    window.clearTimeout(timer);
    signal.removeEventListener("abort", end);
  }
  const { DJ_SONGS } = await import("../../../data/djSongs");
  return { name: planName(words), say: planSay(words), songs: planOf(DJ_SONGS, words, zh, new Set(played)).map(([yt, t, a]) => [yt, t, a]), why };
}
