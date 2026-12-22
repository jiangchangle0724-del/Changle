// The places' files (tools/places builds them), and fetching them ahead: while everyone's in the lobby or
// looking at the results, so the next round opens on its place already there. The browser keeps them for
// good (their addresses change with what's in them), so each comes over the air once.
import { useEffect } from "preact/hooks";
import { ARENAS, type ArenaId } from "../engine";
import { art } from "./base";

/** `picture`: the place from the air with nobody in it (tools/places/maps.mjs), for 闯关's map and while the place itself comes in */
export const PLACE_FILES: Record<ArenaId, { set: string; floor: string; picture: string }> = {
  plaza: { set: art("seawall.glb.gz"), floor: art("seawall-floor.webp"), picture: art("map-plaza.webp") },
  metro: { set: art("transit.glb.gz"), floor: art("transit-floor.webp"), picture: art("map-metro.webp") },
  gallery: { set: art("courtyard.glb.gz"), floor: art("courtyard-floor.webp"), picture: art("map-gallery.webp") },
  market: { set: art("market.glb.gz"), floor: art("market-floor.webp"), picture: art("map-market.webp") }
};

const here = new Set<ArenaId>();

async function fetchAhead(arena: ArenaId): Promise<void> {
  if (here.has(arena)) return;
  here.add(arena);
  try {
    for (const file of Object.values(PLACE_FILES[arena])) await (await fetch(file)).arrayBuffer();
  } catch {
    // (offline for a moment: the round asks for it itself)
    here.delete(arena);
  }
}

/**
 * Which place to have ready first: the one most have picked, or the next of a match; then the rest, one
 * at a time (not on a phone that asks to save its data). `idle`: nobody's playing now.
 */
export function usePlacesAhead(idle: boolean, first: readonly ArenaId[]): void {
  const key = first.join();
  useEffect(() => {
    if (!idle || new URLSearchParams(location.search).get("flat") === "1") return;
    let stop = false;
    const saving = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    // (after the page's own first files)
    const timer = window.setTimeout(async () => {
      for (const arena of [...new Set([...first, ...(saving ? [] : ARENAS)])]) {
        if (stop) return;
        await fetchAhead(arena);
      }
    }, 900);
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [idle, key]);
}
