// 热门 15 (Steve, 2026-12-21; the rules: src/engine/top.ts), at the top of home. 卖得最好: what the most different people
// bought in the last thirty days, three of them, the first a little taller. 今天推荐: what merchants put there, a row to
// swipe, each marked 推广, in an order of this phone's own, a new one each day. Until a shop has put anything there the
// example shops' goods stand in the row, marked as what they are, with the way in for a merchant.
// What's seen for a moment and what's opened is counted for its merchant (src/client/track.ts), and a good opened from
// here is remembered for a day: an order with it in it came of it.
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { HomeTop, ShopGood, TopGood } from "../../api";
import { BASE } from "../../base";
import { BEST, SPOTS, shuffled } from "../../engine/top";
import { vancouverDay } from "../../engine/time";
import type { PickupMatch } from "../../engine/areas";
import { cameByTop, topSeed } from "../api";
import { t } from "../i18n";
import { track } from "../track";
import { tilesOf } from "./Good";
import { TimedGood } from "./Ways";

type Tile = { good: TopGood; options: TopGood[] | null };
const whole = (goods: TopGood[]): Tile[] => tilesOf(goods, (good) => `${good.offerId}\n${good.name}`);
/** How long a tile is looked at before it was seen, and how much of it. */
const SEEN_MS = 1000;
const SEEN_PART = 0.6;
/** Seen already on this visit. */
const seen = new Set<string>();

/** The row's tiles as this phone shows them. `examples`: the example shops' goods, for while there's nothing real. */
export function useTop(top: HomeTop | undefined, examples: TopGood[], now: number) {
  const day = vancouverDay(now);
  return useMemo(() => {
    const best = whole(top?.best ?? []).slice(0, BEST);
    const picks = shuffled(whole(top?.picks ?? []), `${day} ${topSeed()}`).slice(0, SPOTS);
    const real = best.length + picks.length > 0;
    return { best, picks: real ? picks : shuffled(whole(examples), `${day} ${topSeed()}`).slice(0, SPOTS), real };
  }, [top, examples, day]);
}

export function Top({ best, picks, real, timeOf, eager }: ReturnType<typeof useTop> & { timeOf: (good: ShopGood & { offerId: string }) => PickupMatch | undefined; /** its pictures are the first home shows */ eager: boolean }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!real || !box.current || typeof IntersectionObserver === "undefined") return;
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
  }, [best, picks, real]);

  const opened = (good: TopGood) => {
    if (!real) return;
    cameByTop(good.offerId, good.name);
    track({ kind: "topopen", page: "home", shop: good.shop.slug, offer: good.offerId, item: good.id });
  };
  const tile = ({ good, options }: Tile, at: number, badge: preact.ComponentChildren) => (
    <TimedGood
      filtered={false}
      pickup={timeOf(good)}
      key={`${good.offerId}:${good.id}`}
      good={good}
      options={options}
      offerId={good.offerId}
      shop={good.shop.name}
      first={eager && at < 3}
      badge={badge}
      mine={real ? `${good.shop.slug} ${good.offerId} ${good.id}` : undefined}
      onOpen={() => opened(good)}
    />
  );
  // (one or two best sellers have no podium to stand on: they lead the row)
  const podium = best.length === BEST;
  const medal = (at: number, buyers: number) => (
    <>
      <span class="top-place" data-place={at + 1}>
        <span class="hidden-words">{t("topPlace", { n: at + 1 })}</span>
        <span aria-hidden="true">{at + 1}</span>
      </span>
      <span class="good-tag top-bought">{t("topBought", { n: buyers })}</span>
    </>
  );
  const row = [...(podium ? [] : best.map((one, at) => ({ one, badge: medal(at, one.good.buyers ?? 0) }))), ...picks.map((one) => ({ one, badge: <span class="good-tag top-ad">{t(real ? "topAd" : "topExample")}</span> }))];
  return (
    <section class="home-block top" aria-labelledby="home-top" ref={box}>
      <h2 class="home-title" id="home-top">
        {t("topTitle")}
      </h2>
      {podium && (
        <>
          <p class="top-part">
            <strong>{t("topBest")}</strong>
            <span class="hint">{t("topBestLine")}</span>
          </p>
          <ol class="goods top-podium">{best.map((one, at) => tile(one, at, medal(at, one.good.buyers ?? 0)))}</ol>
        </>
      )}
      {row.length > 0 && (
        <>
          {real ? (
            <p class="top-part">
              <strong>{t("topPicks")}</strong>
            </p>
          ) : (
            <p class="top-part top-part-examples">
              <span class="hint">{t("topExampleLine")}</span>
              <a class="link-btn" href={`${BASE}/my/goods`}>
                {t("topExampleGo")}
              </a>
            </p>
          )}
          <ul data-scroll-row="top" class={row.length > 2 ? "goods goods-row" : "goods"}>
            {row.map(({ one, badge }, at) => tile(one, podium ? at + BEST : at, badge))}
          </ul>
        </>
      )}
    </section>
  );
}
