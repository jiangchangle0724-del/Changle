import { useEffect, useState } from "react";
import { useTableNow } from "../now";
import type { SeatView } from "../../shared/protocol";
import type { Feel } from "../../shared/loud";
import type { SeatMood } from "../../shared/seat";

/**
 * How somebody feels (shared/loud.ts, FEELS), on their 团子 and their 公仔 wherever the table's people are drawn (Guest.tsx,
 * Mini.tsx): another face, for some another body, and something that comes off them (Bits.tsx, feel.css). The pictures:
 * scripts/art/feels.py.
 */

/** bodies that aren't the seat's own colour any more */
export const CHANGED: Feel[] = ["rage", "rich", "frozen", "stone", "ghost"];
/** What a 公仔 does, which only has the moods its owner's phone drew (shared/seat.ts), and the light that is laid over it. */
export const ACTS: Record<Feel, { as: SeatMood; tint?: [colour: string, much: number] }> = {
  rage: { as: "squeeze", tint: ["#ff1230", 0.78] },
  cry: { as: "squeeze", tint: ["#4aa8ff", 0.22] },
  love: { as: "love", tint: ["#ff5fa2", 0.22] },
  shy: { as: "down", tint: ["#ff7fb0", 0.3] },
  smug: { as: "happy" },
  rich: { as: "cheer", tint: ["#ffc62e", 0.7] },
  drunk: { as: "dizzy", tint: ["#ff6a5e", 0.28] },
  hyped: { as: "cheer", tint: ["#ffb82e", 0.18] },
  frozen: { as: "wow", tint: ["#7fd2ff", 0.85] },
  stone: { as: "idle", tint: ["#8a889c", 1] },
  ghost: { as: "dizzy", tint: ["#dcd4ff", 0.8] },
  sleepy: { as: "sleep" },
};

/** The mood somebody has on now: it goes by itself when its time is up. */
export function useFeel(feel: SeatView["feel"]): Feel | undefined {
  const now = useTableNow();
  const [, look] = useState(0);
  const left = feel ? feel.until - now() : 0;
  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => look((n) => n + 1), Math.min(left + 50, 2 ** 31 - 1));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feel?.until]);
  return feel && left > 0 ? feel.f : undefined;
}
