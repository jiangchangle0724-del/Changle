// What stands at the front of 为你推荐, home's first row (Home.tsx ForYou; Steve, 2026-12-21 to 23; the rules: src/engine/
// top.ts). First what the most different people bought in the last thirty days, three at the most, each with its place on
// a medal and how many bought it; then what merchants put there today (推上首页, MyTop.tsx), each marked 推广, in an order
// of this phone's own, a new one each day. What this phone may like comes after them (src/engine/foryou.ts homeRow).
// What's seen for a moment and what's opened is counted for its merchant (src/client/track.ts), and a good opened from
// here is remembered for a day: an order with it in it came of it.
import type { RefObject } from "preact";
import { useEffect, useMemo } from "preact/hooks";
import type { HomeTop, TopGood } from "../../api";
import { BASE } from "../../base";
import { BEST, SPOTS, shuffled } from "../../engine/top";
import { vancouverDay } from "../../engine/time";
import { cameByTop, topSeed } from "../api-home";
import { t } from "../i18n";
import { track } from "../track";
import { IconPlus } from "./common";
import { tilesOf } from "./Good";

/** One good, whatever its options: its list and its name. */
const keyOf = (good: { offerId: string; name: string }): string => `${good.offerId}\n${good.name}`;
/** What's said of one at the front: its place among the best sellers and how many bought it, or that it's put there (推广). */
type Said = { place: number; buyers: number } | "ad";
export interface Front {
  goods: TopGood[];
  said: ReadonlyMap<string, Said>;
}
export const saidOf = (front: Front, good: { offerId: string; name: string }): Said | undefined => front.said.get(keyOf(good));

/** The front as this phone shows it: the best sellers in their order, then the promoted ones in its own. */
export function useFront(top: HomeTop | undefined, now: number): Front {
  const day = vancouverDay(now);
  return useMemo(() => {
    const said = new Map<string, Said>();
    const goods: TopGood[] = [];
    const put = ({ good, options }: { good: TopGood; options: TopGood[] | null }, what: Said) => {
      said.set(keyOf(good), what);
      goods.push(...(options ?? [good]));
    };
    tilesOf(top?.best ?? [], keyOf).slice(0, BEST).forEach((tile, at) => put(tile, { place: at + 1, buyers: tile.good.buyers ?? 0 }));
    const picks = tilesOf(top?.picks ?? [], keyOf);
    if (picks.length) for (const tile of shuffled(picks, `${day} ${topSeed()}`).slice(0, SPOTS)) put(tile, "ad");
    return { goods, said };
  }, [top, day]);
}

/** What's said beside a tile's shop: 推广, or (an example shop's) 示例. (On its picture they ran into what's off it, T161: "Every 2nd half price" lay over "Example".) */
export const asideOf = (said: Said | undefined, demo: boolean): string | undefined => (said === "ad" ? t("topAd") : demo && !said ? t("topExample") : undefined);

/** What stands on a tile's picture: a best seller's medal and its buyers. */
export function TileMark({ said }: { said: Said | undefined }) {
  if (!said || said === "ad") return null;
  return (
    <>
      <span class="medal-place" data-place={said.place}>
        <span class="hidden-words">{t("topPlace", { n: said.place })}</span>
        <span aria-hidden="true">{said.place}</span>
      </span>
      <span class="good-tag good-tag-said">{t("topBought", { n: said.buyers })}</span>
    </>
  );
}

/** The row's last tile: the way there for a merchant. */
export function YoursTile() {
  return (
    <li class="good-cell">
      <a class="good good-yours" href={`${BASE}/sell`}>
        <span class="good-pic">
          <IconPlus size={28} />
        </span>
        <span class="good-name">{t("topYours")}</span>
        <span class="good-shop">{t("topYoursLine")}</span>
      </a>
    </li>
  );
}

type Counted = Pick<TopGood, "offerId" | "id" | "name"> & { shop: { slug: string } };
/** Who it's counted for: its shop, its list and itself, as its tile carries them (Good.tsx `mine`). */
export const countedAs = (good: Counted): string => `${good.shop.slug} ${good.offerId} ${good.id}`;
/** Opened from here: counted, and remembered on this phone for a day. */
export function openedTop(good: Counted): void {
  cameByTop(good.offerId, good.name);
  track({ kind: "topopen", page: "home", shop: good.shop.slug, offer: good.offerId, item: good.id });
}

/** How long a tile is looked at before it was seen, and how much of it. */
const SEEN_MS = 1000;
const SEEN_PART = 0.6;
/** Seen already on this visit. */
const seen = new Set<string>();
/** The tiles in `box` that are counted (`countedAs`), each once a visit: when most of it has been on the screen for a second. */
export function useSeen(box: RefObject<HTMLElement>, front: Front): void {
  useEffect(() => {
    if (!front.goods.length || !box.current || typeof IntersectionObserver === "undefined") return;
    const waiting = new Map<Element, ReturnType<typeof setTimeout>>();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio } of entries) {
          clearTimeout(waiting.get(target));
          waiting.delete(target);
          const [shop, offer, item] = (target as HTMLElement).dataset.top!.split(" ");
          if (intersectionRatio < SEEN_PART || seen.has(`${offer} ${item}`)) continue;
          waiting.set(
            target,
            setTimeout(() => {
              seen.add(`${offer} ${item}`);
              watch.unobserve(target);
              track({ kind: "topsee", page: "home", shop, offer, item });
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
  }, [front]);
}
