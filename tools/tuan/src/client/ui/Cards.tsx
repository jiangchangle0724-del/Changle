// What home (Home.tsx) and 商家 (Shops.tsx) share (T129): the box to search in, which stays at the top; the kinds of shop, a
// tap each; what's typed found in a name however it's written; what's picked and typed kept in the page's address; a
// card's picture; and shops as small cards, a row to slide.
import type { ComponentChildren, RefObject } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { HomeShop } from "../../api";
import { BASE } from "../../base";
import { calledAreas } from "../../engine/areas";
import { vancouverDay } from "../../engine/time";
import { SHOP_KINDS, type ShopKind } from "../../engine/types";
import { otherNames, plainOf } from "../alike";
import { photoUrl } from "../api";
import { clockText, getLang, said, slotDayWords, t } from "../i18n";
import { replaceAddress } from "../nav";
import { seen, whenNear } from "../pictures";
import { brandStyle, IconSearch, initial, KindIcon, kindWord } from "./common";

export const DAY = 24 * 60 * 60 * 1000;
/** Between a name and its tag: a space goes when the line breaks there, where a margin would push the tag in. */
export const GAP = "\u2002";

/** The areas (src/engine/areas.ts) as people call them here, in the reader's language. */
export const areaNames = (ids: readonly string[]): string[] => calledAreas(ids, getLang());

/** A moment as short as it can be said: 今天 20:00, 周五 20:00 within the week; further on, its date. */
export function shortWhen(at: number, now: number): string {
  const day = vancouverDay(at);
  const { top, date } = slotDayWords(day, vancouverDay(now));
  return at - now < 6.5 * DAY ? `${top} ${clockText(at)}` : date;
}

/** What's typed finds a name as its merchant wrote it, and as it's read here. */
export const both = (text: string): string[] => [text, said(text)];
/** What's typed, as it's looked for. */
export const typed = (text: string): string => text.normalize("NFKC").trim().toLowerCase();

/** As in findGoods, show full matches first, then Chinese names that omit 子 or 儿, and the same thing by another name; however either is written (T127). */
export function matchingQuery<T>(rows: T[], query: string, fields: (row: T) => string[]): T[] {
  if (!query) return rows;
  const wanted = plainOf(query);
  const near = otherNames(wanted);
  if (/^\p{Script=Han}+[子儿]$/u.test(wanted)) near.push(wanted.slice(0, -1));
  const exact: T[] = [], others: T[] = [];
  for (const row of rows) {
    const words = fields(row).map(plainOf);
    if (words.some(word => word.includes(wanted))) exact.push(row);
    else if (near.some(one => words.some(word => word.includes(one)))) others.push(row);
  }
  return exact.concat(others);
}

/** What a shop is found by: its name, its line and its words, and what it makes to order. */
export const shopSays = (shop: HomeShop): string[] => [shop.name, shop.tagline, shop.about, ...(shop.makes ? [...shop.makes, t("customChip")] : [])].flatMap(both);

/** What's picked and typed on a page of lists stands in its address (`path`), so coming back to it, or reloading it, finds it as it was. */
export function useAddress(path: string, search: URLSearchParams, picked: Record<string, string>): void {
  useLayoutEffect(() => {
    const url = new URL(BASE + path, location.origin);
    url.search = search.toString();
    url.hash = location.hash;
    for (const [name, value] of Object.entries(picked)) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    replaceAddress(url);
  }, Object.values(picked));
}
/** The kind of shop an address asks for, if any. */
export const kindIn = (search: URLSearchParams): ShopKind | null => SHOP_KINDS.find((kind) => kind === search.get("kind")) ?? null;

/** The box to search in: it stays at the top while the list goes by. `children`: what hangs under it. */
export function Finder({ label, value, onType, onFocus, onComposing, onDone, children }: { label: string; value: string; onType: (value: string) => void; onFocus?: (here: boolean) => void; onComposing?: (composing: boolean) => void; onDone?: () => void; children?: ComponentChildren }) {
  return (
    <div class="finder">
      <label class="search">
        <IconSearch />
        <input
          type="search"
          name="q"
          enterKeyHint="search"
          autocomplete="off"
          aria-label={label}
          placeholder={label}
          value={value}
          onInput={(event) => onType(event.currentTarget.value)}
          onFocus={() => onFocus?.(true)}
          onBlur={() => onFocus?.(false)}
          onCompositionStart={() => onComposing?.(true)}
          onCompositionEnd={() => onComposing?.(false)}
          // (the keyboard's search key puts the keyboard away: what's found is already there)
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            onDone?.();
            event.currentTarget.blur();
          }}
        />
      </label>
      {children}
    </div>
  );
}

/** The kinds of shop as tiles, a picture over a word, "all" first; the one picked, tapped again, is let go. */
export function Kinds({ kinds, kind, onPick, at }: { kinds: ShopKind[]; kind: ShopKind | null; onPick: (kind: ShopKind | null) => void; at?: RefObject<HTMLDivElement> }) {
  if (kinds.length < 2) return null;
  return (
    <div class="tabs home-kinds" role="group" aria-label={t("homeKinds")} ref={at}>
      {[null, ...kinds].map((each) => (
        <button key={each ?? "all"} type="button" class="tab cat" data-kind={each ?? undefined} aria-pressed={kind === each} onClick={() => onPick(kind === each ? null : each)}>
          <span class="cat-icon" aria-hidden="true">
            <KindIcon kind={each ?? "all"} />
          </span>
          {each ? kindWord(each) : t("homeAll")}
        </button>
      ))}
    </div>
  );
}

/** …and its place while they're on their way (T220): as many as a phone's width has room for. */
export const KindsComing = () => (
  <div class="tabs home-kinds" aria-hidden="true">
    {[0, 1, 2, 3, 4].map((at) => (
      <span key={at} class="tab cat">
        <span class="ghost ghost-kind" />
        {"\u00a0"}
      </span>
    ))}
  </div>
);

/** A card's picture (T61, 09): the medium copy, asked for once the card comes near the screen (its box keeps its size and
 * color meanwhile, so nothing moves) and faded in as it comes (main.tsx); one this page has shown already, at once. */
export function CardPicture({ id, first = false }: { id: string; /** among the first the page shows: asked for at once */ first?: boolean }) {
  const src = photoUrl(id, "m");
  const img = useRef<HTMLImageElement>(null);
  const [come, setCome] = useState(() => first || seen(src));
  useEffect(() => {
    const el = img.current;
    if (come || !el) return;
    return whenNear(el, () => setCome(true));
  }, [come]);
  return <img ref={img} src={come ? src : undefined} alt="" decoding="async" fetchpriority={first ? "high" : undefined} />;
}

/** Shops as small cards, a row to slide: the ones kept on this phone (商家), the ones a search on home found. */
export function SmallShops({ shops, id, title, count = false }: { shops: HomeShop[]; id: string; title: string; count?: boolean }) {
  if (!shops.length) return null;
  return (
    <section class="home-block" aria-labelledby={id}>
      <h2 class="home-title" id={id}>
        {title}
        {count && <span class="home-count">{shops.length}</span>}
      </h2>
      <ul class="again" data-scroll-row={id}>
        {shops.map((shop) => (
          <li key={shop.slug}>
            <a class="kept-card" href={`${BASE}/s/${shop.slug}`} style={brandStyle(shop.color)}>
              <span class="store-logo kept-logo" aria-hidden="true">
                {shop.logo ? <img src={photoUrl(shop.logo, true)} alt="" decoding="async" /> : initial(shop.name)}
              </span>
              <strong class="kept-name">{shop.name}</strong>
              <span class="hint">{kindWord(shop.kind)}</span>
              {shop.demo && <span class="demo-chip">{t("demoChip")}</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
