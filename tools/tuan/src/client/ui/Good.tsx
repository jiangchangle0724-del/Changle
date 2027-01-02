// One of a shop's own goods (a shop's page, Shop.tsx; home, Home.tsx; the foot of another good's page,
// GoodPage.tsx), in one of three shapes: a tile (its picture square, its words under it), a row (as on
// a menu: its words on the left with a line of what it is, its picture on the right) or large (the
// first shelf of a shop's page: a wide picture). A tap opens the good's own page. A good with options
// is one of them (tilesOf): its lowest price, "起" where they differ.
// On the shop's page it also goes into the cart, the same way in every shape: a round + on the
// picture's corner, which opens into − how many + along the picture's foot (goods sold by weight, and
// goods with options: the + asks how much or which one in a sheet over the page, choose.tsx).
import type { ComponentChildren } from "preact";
import type { ShopGood } from "../../api";
import { BASE } from "../../base";
import { SOLD_SHOWN } from "../../engine/hot";
import { maskOf } from "../../engine/days";
import type { Color } from "../../engine/look";
import { MILLI } from "../../engine/money";
import { multiKey } from "../../engine/multi";
import { fullName, priceUnit, weighed } from "../../engine/types";
import { inPlace } from "../alike";
import { photoUrl } from "../api";
import { getLang, packPrice, said, soldWords, t, unitName } from "../i18n";
import { brandStyle, IconPlus, initial, lineIn, mealSaid, Price, priceSuffix, qtyText, SmallPicture, useDrawn, Was } from "./common";
import { daysOf } from "./Days";
import { multiText } from "./Deals";
import { tick } from "./haptic";
import { PicStepper } from "./PicStepper";
import { SaleTag } from "./Sale";

/** Goods as tiles: one alone, or every one of a name that is one of its options, where the first of them stands (`key`: which goods are one good). The only one of its options here is a good by itself: there's nothing to choose. */
export function tilesOf<T extends Pick<ShopGood, "name" | "variant" | "left">>(goods: T[], key: (good: T) => string = (good) => good.name): { good: T; options: T[] | null }[] {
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
  return tiles.map(({ good, options }) => (options && options.length > 1 ? { good: options.find((one) => one.left) ?? good, options } : { good, options: null }));
}

/** A name with what was searched for marked, where it is in it (the longest of these words that is, as plainOf gives them: src/client/alike.ts). */
function marked(name: string, words: string[]) {
  const lower = inPlace(name);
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

/** The best sellers a shop's page numbers. */
const RANKED = 3;

interface GoodProps {
  good: ShopGood;
  options?: ShopGood[] | null;
  offerId: string;
  as?: "tile" | "row" | "large";
  shop?: string;
  qty?: number;
  mark?: string[];
  note?: string;
  noteBack?: boolean;
  /** when it can be had, a line each (TimedGood, Ways.tsx) */
  when?: string[];
  onMore?: (from: Element | null) => void;
  onLess?: () => void;
  /** one with options, or by the pound: asked for in place (choose.tsx), by the button tapped; `choosing`: that's on its way */
  onChoose?: (from: Element) => void;
  choosing?: boolean;
  /** among the first a page shows (T61): asked for at once and first, not when the browser gets near */
  first?: boolean;
  /** its shop's color, for one with no picture (else the site's) */
  color?: Color;
  /** a tile half the screen wide (全部商品, what a search found): its picture's medium copy, the small one is too soft there */
  wide?: boolean;
  /** a word beside its shop's name: 示例, 推广 (Top.tsx `asideOf`) */
  aside?: string;
  /** 热门 15 (Top.tsx): what stands on its picture, what it's counted by, and what opening it does besides */
  badge?: ComponentChildren;
  mine?: string;
  onOpen?: () => void;
}

export function Good({ good, options = null, offerId, as = "tile", shop, qty = 0, onMore, onLess, onChoose, choosing = false, mark = [], note, noteBack = false, when = [], first = false, color, wide = false, aside, badge, mine, onOpen }: GoodProps) {
  const drawn = useDrawn();
  // (its own page: src/client/ui/GoodPage.tsx)
  const details = `${BASE}/t/${offerId}/${good.id}`;
  const addUnit = onMore && !options && !weighed(good.unit) && good.unit !== "each" && good.least === MILLI ? t("addUnit", { unit: unitName(good.unit) }) : null;
  const canMore = Math.max(good.least, qty + good.step) <= good.most;
  const all = options ?? [good];
  // (the only one of its options here says which it is)
  const name = options ? good.name : fullName(good);
  const available = all.filter((one) => one.left);
  const left = available.length > 0;
  // Sold-out tiles keep their own price. A starting price and its unit come from one available option.
  const lowest = left ? available.reduce((a, b) => (b.price < a.price ? b : a)) : good;
  const varies = available.some((one) => one.price !== lowest.price);
  const [before, after] = varies
    ? (lowest.pack ? packPrice(lowest.unit, lowest.pack, true) :
        t("priceFrom", { m: "\u0000", unit: weighed(lowest.unit) ? priceUnit(lowest.unit) : unitName(lowest.unit) })).split("\u0000")
    : // (a tile is narrow: how it's packed is said on its shop's page and its own)
      ["", lowest.pack && as !== "tile" ? packPrice(lowest.unit, lowest.pack) : priceSuffix(lowest.unit)];
  const photo = all.find((one) => one.photo)?.photo ?? null;
  const row = as === "row";
  const medium = wide || as === "large";
  // (what's said of it: cheaper since it was kept; else its 多件优惠, where it can be had and its options share one)
  const deal = note ?? (left && good.multi && all.every((one) => multiKey(one.multi) === multiKey(good.multi)) ? multiText(good.multi) : null);
  const rank = all.reduce((best, one) => (one.hot && (!best || one.hot < best) ? one.hot : best), 0);
  const about = as !== "tile" && good.detail ? lineIn(said(good.detail), getLang()) : "";
  return (
    <li class={`good-cell${row ? " good-row" : as === "large" ? " good-large" : ""}${photo ? "" : " good-plain"}`} data-top={mine} style={color && !photo ? brandStyle(color) : undefined}>
      <a class={left ? "good" : "good good-out"} href={details} onClick={onOpen}>
        {/* (a row without a picture is its words alone, as on a menu) */}
        {(photo || !row) && (
          <span class="good-pic">
            {photo && medium && <SmallPicture id={photo} under="m" />}
            {photo ? <img src={photoUrl(photo, medium ? "m" : true)} alt="" loading={first ? undefined : "lazy"} fetchpriority={first ? "high" : undefined} decoding="async" /> : <span class="good-initial">{initial(good.name)}</span>}
            {!left && <span class="good-tag">{t("goodSoldOut")}</span>}
            {left && <SaleTag sale={lowest.sale} price={lowest.price} compareAt={lowest.compareAt} tile />}
            {badge}
          </span>
        )}
        <span class="good-name">{mark.length ? marked(said(name), mark) : name}</span>
        {/* 套餐: what's in it, on one line (src/engine/meal.ts) */}
        {good.meal?.length ? (
          <span class="good-meal">
            <span class="meal-tag">{t("mealTag")}</span>
            <span class="meal-said">{mealSaid(good.meal)}</span>
          </span>
        ) : null}
        <span class="good-price">
          {/* (where its options cost differently, its lowest: "$12.00 起 / 个", "From $12.00 / each", the price set out in its place) */}
          {before}
          <strong class="good-amount">
            <Price cents={lowest.price} />
          </strong>
          {/* (the slash stays with its word) */}
          <span class="good-unit">{after.replace("/ ", "/\u00a0")}</span>
          {/* (its price before, where its options cost the same) */}
          {!varies && <Was price={lowest.price} compareAt={lowest.compareAt} />}
        </span>
        {about && <span class="good-about">{about}</span>}
        {row && !photo && !left && <span class="good-sold">{t("goodSoldOut")}</span>}
        {/* (no picture for its 限时特价 to sit on: under its price) */}
        {row && !photo && left && <SaleTag sale={lowest.sale} price={lowest.price} compareAt={lowest.compareAt} />}
        {rank > 0 && rank <= RANKED && left && <span class="good-rank">{t("hotRank", { n: rank })}</span>}
        {/* (已售: once enough orders have had it, rounded as a shop window rounds it) */}
        {(good.ordered ?? 0) >= SOLD_SHOWN && <span class="good-sold">{t("soldTile", { n: soldWords(good.ordered ?? 0) })}</span>}
        {shop &&
          (aside ? (
            <span class="good-shop good-shop-said">
              <span>{shop}</span> <span class="good-aside">{aside}</span>
            </span>
          ) : (
            <span class="good-shop">{shop}</span>
          ))}
        {/* (哪几天有, T155: where every option of it is had on the same days) */}
        {good.days && all.every((one) => maskOf(one.days) === maskOf(good.days)) && <span class="hint good-when">{daysOf(good)}</span>}
        {when.map((line) => (
          <span key={line} class="hint good-when">
            {line}
          </span>
        ))}
        {deal && <span class={noteBack ? "item-tag item-tag-back good-note" : "item-tag item-tag-deal good-note"}>{deal}</span>}
      </a>
      {onMore && onLess && left && good.most >= good.least && (
        <div class="good-buy">
          {options || weighed(good.unit) ? (
            <button type="button" class={qty ? "add add-has" : "add"} aria-haspopup="dialog" aria-busy={choosing || undefined} aria-label={[qty && qtyText(good.unit, qty), t(options ? "optsLabel" : "choose", { name })].filter(Boolean).join(" · ")} onClick={(event) => onChoose?.(event.currentTarget)}>
              {qty ? qtyText(good.unit, qty) : <IconPlus />}
            </button>
          ) : qty ? (
            // (the number alone: the picture is narrow, and its price says what it's counted in)
            <PicStepper
              text={qtyText(good.unit, qty)}
              name={name}
              last={qty <= good.least}
              onLess={() => {
                onLess();
                tick();
              }}
              onMore={() => {
                onMore(null);
                tick();
              }}
              canMore={canMore}
              arrives={drawn.current}
            />
          ) : (
            <button
              type="button"
              class="add"
              aria-label={addUnit ? `${addUnit} ${said(name)}` : t("add", { name })}
              onClick={(event) => {
                onMore(event.currentTarget);
                tick();
              }}
            >
              <IconPlus />
            </button>
          )}
        </div>
      )}
    </li>
  );
}
