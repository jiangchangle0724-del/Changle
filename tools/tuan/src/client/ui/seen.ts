// What merchants put forward (推广), as it's counted for them: at the front of home's first row (Top.tsx), and under a good
// like theirs (Near.tsx). Seen: most of its tile on the screen for a second, once a visit. Opened: and remembered on this
// phone for a day, so an order with it in it is known to have come of it (src/client/api.ts `cameBy`).
import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";
import type { TopGood } from "../../api";
import type { AdPlace } from "../../engine/top";
import { openedFrom, openedKey, write } from "../api";
import { track } from "../track";

const AS = { home: { seen: "topsee", opened: "topopen", page: "home" }, near: { seen: "nearsee", opened: "nearopen", page: "good" } } as const;
type Counted = Pick<TopGood, "offerId" | "id" | "name"> & { shop: { slug: string } };
/** Who it's counted for: its shop, its list and itself, as its tile carries them (Good.tsx `mine`). */
export const countedAs = (good: Counted): string => `${good.shop.slug} ${good.offerId} ${good.id}`;
/** Opened from there: counted, and remembered on this phone for a day. */
export function openedAt(place: AdPlace, good: Counted): void {
  write(openedKey(place), JSON.stringify({ ...openedFrom(place), [`${good.offerId} ${good.name}`]: Date.now() }));
  track({ kind: AS[place].opened, page: AS[place].page, shop: good.shop.slug, offer: good.offerId, item: good.id });
}

/** How long a tile is looked at before it was seen, and how much of it. */
const SEEN_MS = 1000;
const SEEN_PART = 0.6;
/** Seen already on this visit. */
const seen = new Set<string>();
/** The tiles in `box` that are counted (`countedAs`), each once a visit: when most of it has been on the screen for a second. `goods`: what's in it now. */
export function useSeen(box: RefObject<HTMLElement>, place: AdPlace, goods: object, any: boolean): void {
  useEffect(() => {
    if (!any || !box.current || typeof IntersectionObserver === "undefined") return;
    const waiting = new Map<Element, ReturnType<typeof setTimeout>>();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio } of entries) {
          clearTimeout(waiting.get(target));
          waiting.delete(target);
          const [shop, offer, item] = (target as HTMLElement).dataset.top!.split(" ");
          const key = `${place} ${offer} ${item}`;
          if (intersectionRatio < SEEN_PART || seen.has(key)) continue;
          waiting.set(
            target,
            setTimeout(() => {
              seen.add(key);
              watch.unobserve(target);
              track({ kind: AS[place].seen, page: AS[place].page, shop, offer, item });
            }, SEEN_MS),
          );
        }
      },
      { threshold: [0, SEEN_PART] },
    );
    for (const tile of box.current.querySelectorAll("[data-top]")) watch.observe(tile);
    return () => {
      watch.disconnect();
      for (const timer of waiting.values()) clearTimeout(timer);
    };
  }, [goods]);
}
