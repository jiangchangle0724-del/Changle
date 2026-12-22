import { useMemo } from "react";
import { pack, unpack } from "../party/draw/pack";
import type { Ink } from "../party/draw/Replay";

type Kept = { code: string; lap: number; art: Record<string, string> };
const KEY = "changle.draw.lap";

function read(): Kept | null {
  try {
    const k = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Kept | null;
    return k && typeof k.code === "string" && typeof k.lap === "number" && k.art && typeof k.art === "object" ? k : null;
  } catch {
    return null;
  }
}

/**
 * This lap's drawings, kept on this phone as each round ends (你画我猜 online: the table itself only has
 * the one being drawn). In this tab's own storage too, so a phone that reloads in the middle of a lap
 * still has them for the street at its end.
 */
export function useLapArt(code: string, lap: number) {
  return useMemo(() => {
    const was = read();
    const art: Record<string, string> = was?.code === code && was.lap === lap ? was.art : {};
    const drawn = new Map<number, readonly Ink[]>();
    return {
      keep(round: number, ink: readonly Ink[]) {
        // (a phone that has just come back hasn't been sent the drawing yet: what it kept is better)
        if (!ink.length && art[round]) return;
        drawn.set(round, ink);
        art[round] = pack(ink);
        try {
          sessionStorage.setItem(KEY, JSON.stringify({ code, lap, art } satisfies Kept));
        } catch {
          /* (full, or not allowed: it is still here until the page goes) */
        }
      },
      get(round: number): readonly Ink[] | null {
        const has = drawn.get(round);
        if (has) return has;
        const ink = unpack(art[round]);
        if (!ink) return null;
        // (the same one each time it is asked for: the street hangs a drawing once)
        drawn.set(round, ink);
        return ink;
      },
    };
  }, [code, lap]);
}
