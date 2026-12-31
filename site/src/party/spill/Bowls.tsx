import type { Mood } from "../../online/table/Guest";
import type { SpillView } from "../../shared/protocol";
import type { Wear } from "../stand/Stand";

export const SIDE_COLOR = { red: "var(--gel-coral)", clear: "var(--gel-cyan)" } as const;

/** Somebody's bowl as it is now, and how they feel about it: held up full, over their head the wrong way up, or gold. */
export function bowlOf(v: SpillView, pid: string, fast = false): { wear?: Wear; mood: Mood } {
  const full = { wear: "bowl", mood: fast ? "wow" : "cheer" } as const;
  const over = { wear: "bowl-over", mood: "dizzy" } as const;
  const gold = { wear: "bowl-gold", mood: "cheer" } as const;
  if (v.phase === "ready") return v.sensors.includes(pid) ? full : { mood: "idle" };
  if (v.phase === "play") return v.fell.some((f) => f.pid === pid) ? over : v.in.includes(pid) ? full : { mood: "idle" };
  if (v.phase === "end") return v.champions.includes(pid) ? gold : { mood: "idle" };
  const last = v.log[v.log.length - 1];
  return last?.winners.includes(pid) ? gold : last?.fell.some((f) => f.pid === pid) ? over : last?.in.includes(pid) ? full : { mood: "idle" };
}
