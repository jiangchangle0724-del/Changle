// One of a shop's own goods as a tile (a shop's page, Shop.tsx; home, Home.tsx; the foot of another
// good's page, GoodPage.tsx): its picture, its name and price, and its shop on home; the tile opens
// the good's own page. A good with
// options is one tile (tilesOf): its lowest price, "起" where they differ. On the shop's page it also
// goes into the cart from its picture's corner, as on the goods' page: a paper +, then a pill of ink
// with − and + (goods sold by weight, and goods with options: the + opens their details, where the
// weight or the option is chosen).
import type { ShopGood } from "../../api";
import { BASE } from "../../base";
import { SOLD_SHOWN } from "../../engine/hot";
import { multiKey } from "../../engine/multi";
import { priceUnit, weighed } from "../../engine/types";
import { photoUrl } from "../api";
import { soldWords, t, unitName } from "../i18n";
import { IconPlus, Price, priceSuffix, qtyText, Stepper, useDrawn, Was } from "./common";
import { multiText } from "./Deals";
import { SaleTag } from "./Sale";

// The tile tapped: its picture is the one that grows into the good's page (a cross-document view
// transition, styles.css: the good's page names its pictures the same). One tile at a time.
let carried: HTMLElement | null = null;
function carryPicture(pic: Element | null) {
  if (carried) carried.style.viewTransitionName = "";
  carried = pic instanceof HTMLElement ? pic : null;
  if (!carried) return;
  // (from a good's own page, its tiles of the shop's other goods: the page's own pictures stay put, one name at a time)
  document.querySelector<HTMLElement>(".page-good .detail-media")?.style.setProperty("view-transition-name", "none");
  carried.style.viewTransitionName = "good-pic";
}

/** Goods as tiles: one alone, or every one of a name that is one of its options, where the first of them stands (`key`: which goods are one good). */
export function tilesOf<T extends ShopGood>(goods: T[], key: (good: T) => string = (good) => good.name): { good: T; options: T[] | null }[] {
  const tiles: { good: T; options: T[] | null }[] = [];
  const named = new Map<string, T[]>();
  for (const good of goods) {
    const options = good.variant ? named.get(key(good)) : undefined;
    if (options) options.push(good);
    else {
      const fresh = good.variant ? [good] : null;
      tiles.push({ good, options: fresh });
      if (fresh) named.set(key(good), fresh);
    }
  }
  // (a good with options shows the first of them that can be had)
  return tiles.map((tile) => (tile.options ? { good: tile.options.find((one) => one.left) ?? tile.good, options: tile.options } : tile));
}

/** A name with what was searched for marked, where it is in it (the longest of its words that is; `words` as typed, set in lower case). */
function marked(name: string, words: string[]) {
  const lower = name.toLowerCase();
  const word = [...words].sort((a, b) => b.length - a.length).find((one) => one && lower.includes(one));
  if (!word) return name;
  const at = lower.indexOf(word);
  return (
    <>
      {name.slice(0, at)}
      <mark class="good-mark">{name.slice(at, at + word.length)}</mark>
      {name.slice(at + word.length)}
    </>
  );
}

export function Good({ good, options = null, offerId, shop, qty = 0, onMore, onLess, mark = [], note, noteBack = false }: { good: ShopGood; options?: ShopGood[] | null; offerId: string; shop?: string; qty?: number; mark?: string[]; note?: string; noteBack?: boolean; onMore?: (from: Element | null) => void; onLess?: () => void }) {
  const drawn = useDrawn();
  // (its own page: src/client/ui/GoodPage.tsx)
  const details = `${BASE}/t/${offerId}/${good.id}`;
  const canMore = Math.max(good.least, qty + good.step) <= good.most;
  const all = options ?? [good];
  const low = Math.min(...all.map((one) => one.price));
  const photo = all.find((one) => one.photo)?.photo ?? null;
  const left = all.some((one) => one.left);
  return (
    <li class="good-cell">
      <a class={left ? "good" : "good good-out"} href={details} onClick={(event) => carryPicture(event.currentTarget.querySelector(".good-pic"))}>
        <span class="good-pic">
          {photo ? <img src={photoUrl(photo, true)} alt="" loading="lazy" decoding="async" /> : <span class="good-initial">{[...good.name.trim()][0] ?? ""}</span>}
          {!left && <span class="good-tag">{t("goodSoldOut")}</span>}
          {left && <SaleTag sale={all.find((one) => one.price === low)?.sale ?? null} tile />}
        </span>
        <span class="good-name">{mark.length ? marked(good.name, mark) : good.name}</span>
        <span class="good-price">
          {/* (where its options cost differently, its lowest: "$12.00 起 / 个", "From $12.00 / each", the price set out in its place) */}
          {(([before, after]) => (
            <>
              {before}
              <strong class="good-amount">
                <Price cents={low} />
              </strong>
              <span class="good-unit">{after}</span>
            </>
          ))(all.some((one) => one.price !== low) ? t("priceFrom", { m: "\u0000", unit: weighed(good.unit) ? priceUnit(good.unit) : unitName(good.unit) }).split("\u0000") : ["", priceSuffix(good.unit)])}
          {/* (its price before, where its options cost the same) */}
          {all.every((one) => one.price === low) && <Was price={low} compareAt={good.compareAt} />}
        </span>
        {/* (已售: once enough orders have had it, rounded as a shop window rounds it) */}
        {(good.ordered ?? 0) >= SOLD_SHOWN && <span class="good-sold">{t("soldTile", { n: soldWords(good.ordered ?? 0) })}</span>}
        {shop && <span class="good-shop">{shop}</span>}
        {/* (what's said of it: cheaper since it was kept; else its 多件优惠, where it can be had and its options share one) */}
        {(note ?? (left && good.multi && all.every((one) => multiKey(one.multi) === multiKey(good.multi)) ? multiText(good.multi) : null)) && <span class={noteBack ? "item-tag item-tag-back good-note" : "item-tag item-tag-deal good-note"}>{note ?? multiText(good.multi!)}</span>}
      </a>
      {onMore && onLess && left && good.most >= good.least && (
        <div class="good-buy">
          {options || weighed(good.unit) ? (
            <a class={qty ? "add add-has" : "add"} href={details} aria-label={t(options ? "optsLabel" : "choose", { name: good.name })}>
              {qty ? qtyText(good.unit, qty) : <IconPlus />}
            </a>
          ) : qty ? (
            // (the number alone: the tile is narrow, and its price says what it's counted in)
            <Stepper text={qtyText(good.unit, qty)} lessLabel={t("less", { name: good.name })} moreLabel={t("more", { name: good.name })} onLess={onLess} onMore={() => onMore(null)} canMore={canMore} arrives={drawn.current} />
          ) : (
            <button type="button" class="add" aria-label={t("add", { name: good.name })} onClick={(event) => onMore(event.currentTarget)}>
              <IconPlus />
            </button>
          )}
        </div>
      )}
    </li>
  );
}
