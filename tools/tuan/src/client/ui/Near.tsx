// 类似商品 · 为你推荐 (Steve, 2026-12-25), at the foot of a good's page (GoodPage.tsx): six of other shops' goods, two by two.
// First what merchants promote there (推广, MyTop.tsx), each marked, those really like this one before the rest; then what's
// like it and nobody promotes (the rules: src/engine/near.ts). A script of its own, fetched as somebody gets near it.
import { useEffect, useRef, useState } from "preact/hooks";
import type { NearPage, TopGood } from "../../api";
import { ask, buyerRead } from "../api";
import { said, t } from "../i18n";
import { useLang } from "./common";
import { Good, tilesOf } from "./Good";
import { countedAs, openedAt, useSeen } from "./seen";

/** (kept while the page lives: come back to, it's the six that were there) */
const getNear = buyerRead((offerId: string, itemId: string): Promise<NearPage> => ask(`/offers/${offerId}/goods/${itemId}/near`));
const keyOf = (good: TopGood): string => `${good.offerId}\n${good.name}`;

export function Near({ offerId, itemId }: { offerId: string; itemId: string }) {
  useLang();
  const [page, setPage] = useState<NearPage | null>(() => getNear.kept(offerId, itemId));
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // (without it the page is whole: nothing's said of it)
    if (!page) getNear(offerId, itemId).then(setPage, () => undefined);
  }, []);
  useSeen(row, "near", page ?? row, !!page?.ads.length && !page.example);
  const tiles = (list: TopGood[] | undefined, ad: boolean) => tilesOf(list ?? [], keyOf).map((tile) => ({ ...tile, ad }));
  const all = [...tiles(page?.ads, true), ...tiles(page?.rest, false)];
  if (!page || all.length < 2) return null;
  return (
    <section class="detail-more" aria-labelledby="near-title">
      <h2 class="section-title" id="near-title">
        {t(page.alike ? "nearTitle" : "nearForYou")}
      </h2>
      {page.example && <p class="hint">{t(page.alike ? "nearExample" : "nearExampleFew")}</p>}
      <ul class="goods goods-near" ref={row}>
        {all.map(({ good, options, ad }) => (
          <Good key={keyOf(good)} good={good} options={options} offerId={good.offerId} shop={said(good.shop.name)} wide {...(ad ? { aside: t("topAd"), mine: countedAs(good), onOpen: () => openedAt("near", good) } : {})} />
        ))}
      </ul>
    </section>
  );
}
