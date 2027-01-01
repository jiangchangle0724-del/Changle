// 全部商品, the last part of home (T129; Steve, 2026-12-24: "这样首页就只有各种商品"): every good that can be had now, two
// across, one of each shop's in turn (src/server/store.ts goodsInTurn). It goes on as it's scrolled: the next page is
// asked for well before the end is in sight, its tiles' places kept meanwhile. What has come stays on this phone, so back
// from a good the list is as long as it was, and the page stands where it stood.
import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { GoodsPage } from "../../api";
import { BASE } from "../../base";
import type { Color } from "../../engine/look";
import { getGoods, goodsRead } from "../api-home";
import { t } from "../i18n";
import { tilesOf } from "./Good";
import { QuickGood } from "./Quick";
import { asideOf } from "./Top";

type OneGood = GoodsPage["goods"][number];
/** How long a page that came is good for when home is opened again: its prices, what's left. */
const GOOD_FOR = 10 * 60_000;
/** The next page is asked for this far before its place is in sight: about a screen and a half. */
const AHEAD = "1200px 0px";
const idOf = (good: OneGood): string => `${good.offerId}:${good.id}`;
/** One good, whichever of its shop's lists it's in. */
export const nameOf = (good: { name: string; shop: { slug: string } }): string => `${good.shop.slug}\n${good.name}`;

/** The first page, and the ones after it that this phone has (`since`: read after that). */
function pagesHere(first: GoodsPage, query: (from: number) => string, since: number): GoodsPage[] {
  const pages = [first];
  for (let next = first.next; next !== undefined; next = pages[pages.length - 1].next) {
    const page = goodsRead(query(next)) > since ? getGoods.kept(query(next)) : null;
    if (!page) break;
    pages.push(page);
  }
  return pages;
}

interface AllGoodsProps {
  /** null while it's on its way */
  first: GoodsPage | null;
  /** what there is of it already, before the server has said the whole of it (another kind or day just picked) */
  coming: boolean;
  failed: boolean;
  onRetry: () => void;
  /** a page's address, from its start */
  query: (from: number) => string;
  /** goods that stand in a row above: after the others of the first page, so what's seen first here is something new */
  above: ReadonlySet<string>;
  /** a day, an area or a way is picked */
  timed: boolean;
  timeOf: (good: OneGood) => OneGood["pickup"];
  demo: ReadonlySet<string>;
  /** each shop's color */
  colors: ReadonlyMap<string, Color>;
  /** looked at again after a while: the pages that came later are read again too */
  round: number;
  at: RefObject<HTMLElement>;
}
export function AllGoods({ first, coming, failed, onRetry, query, above, timed, timeOf, demo, colors, round, at }: AllGoodsProps) {
  const [since] = useState(() => Date.now() - GOOD_FOR);
  // (how many pages have come while this one is open: each is looked up where it's kept)
  const [came, setCame] = useState(0);
  const [stuck, setStuck] = useState(false);
  const pages = useMemo(() => (first ? pagesHere(first, query, since) : []), [first, query, came]);
  const next = coming ? undefined : pages[pages.length - 1]?.next;
  const end = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => setStuck(false), [query]);
  useEffect(() => {
    if (next === undefined || !end.current || stuck) return;
    let current = true;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      getGoods(query(next)).then(() => current && setCame((n) => n + 1), () => current && setStuck(true));
    }, { rootMargin: AHEAD });
    watch.observe(end.current);
    return () => {
      current = false;
      watch.disconnect();
    };
  }, [next, query, stuck]);
  useEffect(() => {
    if (!round || pages.length < 2) return;
    let current = true;
    void Promise.all(pages.slice(0, -1).map((page) => getGoods(query(page.next!)))).then(() => current && setCame((n) => n + 1), () => undefined);
    return () => {
      current = false;
    };
  }, [round]);

  const tiles = useMemo(() => {
    const had = new Set<string>();
    const goods = pages.flatMap((page, n) => {
      const fresh = page.goods.filter((good) => !had.has(idOf(good)) && had.add(idOf(good)));
      return n ? fresh : [...fresh.filter((good) => !above.has(nameOf(good))), ...fresh.filter((good) => above.has(nameOf(good)))];
    });
    return tilesOf(goods, (good) => `${good.offerId}\n${good.name}`);
  }, [pages, above]);
  const waiting = coming || !first || (next !== undefined && !stuck);
  if (!waiting && !failed && !tiles.length) return null;
  const total = coming || !first ? 0 : first.total;
  return (
    // (busy while the first of them come. Not till the last have: some screen readers pass over what's busy, and that was all of them)
    <section class="home-block home-all" aria-labelledby="home-all" aria-busy={coming || !first} ref={at}>
      <h2 class="home-title" id="home-all">
        {t("homeAllGoods")}
        {total > 0 && <span class="home-count">{total}</span>}
      </h2>
      <ul class="goods">
        {tiles.map(({ good, options }) => (
          <QuickGood
            key={idOf(good)}
            slug={good.shop.slug}
            filtered={timed}
            pickup={timeOf(good)}
            good={good}
            options={options}
            offerId={good.offerId}
            shop={good.store ? good.shop.name : `${good.shop.name} · ${t("searchGroup")}`}
            aside={asideOf(undefined, demo.has(good.shop.slug))}
            color={colors.get(good.shop.slug)}
            wide
          />
        ))}
        {waiting &&
          !failed &&
          [0, 1, 2, 3].map((n) => (
            <li key={`next-${n}`} ref={n ? undefined : end} class="good-cell good-ghost" aria-hidden="true">
              <span class="ghost ghost-pic" />
              <span class="ghost ghost-line" />
              <span class="ghost ghost-short" />
            </li>
          ))}
      </ul>
      {failed || stuck ? (
        <div class="row center" role="alert">
          <p class="problem">{t("netDown")}</p>
          <button
            type="button"
            class="btn btn-quiet"
            onClick={() => {
              setStuck(false);
              if (failed) onRetry();
            }}
          >
            {t("retry")}
          </button>
        </div>
      ) : (
        !waiting && (
          <div class="all-end">
            <p class="hint">{t("allSeen")}</p>
            <a class="btn btn-quiet btn-sm" href={`${BASE}/shops`}>
              {t("allToShops")}
            </a>
          </div>
        )
      )}
    </section>
  );
}
