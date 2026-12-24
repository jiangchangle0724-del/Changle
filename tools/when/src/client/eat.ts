// The table in 随便 (changle.ca/eat) where a ticket's people choose where to eat, as the ticket sees it:
// still choosing, or what they chose. Only the table knows (engine/spot.ts says why), so the page asks
// it, and goes on asking while it's open. What it answers: `info` in tools/suibian/src/server/worker.ts.
import { useEffect, useState } from "preact/hooks";
import type { AtTable } from "../engine";

type Info = { exists?: boolean; born?: number; phase?: string; /** what was chosen */ winner?: string; /** and Google's number for it; not there for a made-up one */ place?: string };
export type TableSays = { at: "choosing" } | { at: "chosen"; name: string; place: string | null } | { at: "gone" };

/** Votes come in while they choose; once it's chosen it seldom changes. */
const AGAIN_MS = { choosing: 10_000, chosen: 60_000 };

async function ask({ table, born }: AtTable): Promise<TableSays | null> {
  try {
    const res = await fetch(`/eat/api/rooms/${table}`, { cache: "no-store", credentials: "omit" });
    if (!res.ok) return null;
    const said = (await res.json()) as Info;
    // (somebody else's table has these digits now)
    if (!said.exists || said.born !== born) return { at: "gone" };
    return said.phase === "result" && said.winner ? { at: "chosen", name: said.winner, place: said.place ?? null } : { at: "choosing" };
  } catch {
    return null;
  }
}

/** Null until it has answered. A miss leaves what it said last. */
export function useTable(spot: AtTable | null): TableSays | null {
  const [says, setSays] = useState<TableSays | null>(null);
  useEffect(() => {
    setSays(null);
    if (!spot) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last: TableSays | null = null;
    let over = false;
    const look = async () => {
      clearTimeout(timer);
      const now = await ask(spot);
      if (over) return;
      if (now && JSON.stringify(now) !== JSON.stringify(last)) setSays((last = now));
      // (nothing heard yet, and there may be no signal: the way to the table is there all the same)
      else if (!last) setSays((before) => before ?? { at: "choosing" });
      if (last?.at === "gone" || document.hidden) return;
      clearTimeout(timer);
      timer = setTimeout(() => void look(), AGAIN_MS[last?.at === "chosen" ? "chosen" : "choosing"]);
    };
    // back from the table, or from another app: what has happened there since
    const back = () => !document.hidden && last?.at !== "gone" && void look();
    void look();
    document.addEventListener("visibilitychange", back);
    addEventListener("pageshow", back);
    return () => {
      over = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
      removeEventListener("pageshow", back);
    };
  }, [spot?.table, spot?.born]);
  return says;
}
