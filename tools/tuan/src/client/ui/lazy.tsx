// A buyer's pages, each a script of its own (T93): home, 商家 (T129), a shop, a group buy, its checkout (T189), a good's own page
// (T158: what draws it, over the group buy's, whose cart and checkout it has), an order, 我的 with the carts; and those few people ever open, with their words: 在线预约's (T80, ui/Book.tsx), 排队等位's
// (T85, ui/Line.tsx), 定制's (T83, ui/Custom.tsx) and a table's own (桌码, T91, ui/TableTop.tsx). The page opened first
// comes with its script and its styles: the server puts them in before the app's own (src/server/worker.ts shell), so
// it's drawn whole with the first frame. The other usual ones are fetched after that, while the phone has nothing else
// to do (`restOfPages`), so by the time a page turns it's here; the rest as a link to one is pressed (main.tsx warms it
// with the page's answer). Else its shape shows while it comes.
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { USUAL_PAGES } from "../../engine/routes";
import { fetched, reopened } from "../again";
import { script, type AppPage, type PageScripts } from "../came";
import { hasPages } from "../has";
import { t } from "../i18n";
import { Ghosts, type Place, TabBar, TopBar } from "./common";

interface Pages<T> {
  (): Promise<T>;
  /** what has come already, or null */
  ready: () => T | null;
}

// The styles come in three sizes, each the same rules in the same order, the next with more of them: the first page's
// own; the usual pages'; every page's ("other"). A larger one goes in after the ones before it, and nothing looks
// different for it. Never the other way round: a rule said again later on would win over one that's meant to follow it.
type Sheet = "usual" | "other";
const RARE: readonly string[] = ["book", "line", "custom", "table", "present", "party"];
/** The page whose own styles came with it ("": the usual ones did); undefined where they're all in one sheet (npm run dev). */
const own = document.querySelector<HTMLElement>('link[rel="stylesheet"][data-for]')?.dataset.for;
const asked: Partial<Record<Sheet, Promise<void>>> = {};
const worn = new Set<Sheet>();
/** The pages each has the styles of besides its own: what it's made with. */
const WITH: Partial<Record<string, readonly AppPage[]>> = { good: ["offer"], checkout: ["offer"], party: ["offer", "checkout"] };
const dressed = (name: AppPage): boolean => own === undefined || own === name || WITH[own]?.includes(name) || worn.has("other") || (!RARE.includes(name) && (own === "" || worn.has("usual")));
function wear(name: AppPage | "usual"): Promise<void> {
  const sheet: Sheet = RARE.includes(name) || asked.other || RARE.includes(own ?? "") ? "other" : "usual";
  return (asked[sheet] ??= new Promise<void>((done, fail) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = document.querySelector<HTMLMetaElement>(`meta[name="${sheet}-styles"]`)!.content;
    link.onload = () => {
      worn.add(sheet);
      done();
    };
    link.onerror = () => {
      // (no network just then: asked for again next time)
      link.remove();
      delete asked[sheet];
      fail(new Error("styles"));
    };
    document.head.append(link);
  }));
}

interface Wait {
  /** one of the places along the bottom: the bar stays, with this one lit */
  at?: Place;
  /** a group buy at its checkout: grey, and no picture across the top */
  paying?: boolean;
}
/** A page till its script is here looks as it does itself till its answer is: on its own ground (home and 商家 are white,
 *  我的 grey), with what goes across its top, so nothing changes color or moves when it comes (2026-12-31). */
const COVERS: Partial<Record<AppPage, "shop" | "offer">> = { shop: "shop", offer: "offer", good: "offer" };

function apart<K extends AppPage>(name: K, load: () => Promise<unknown>): { pages: Pages<PageScripts[K]>; Lazy: (props: Wait & { render: (pages: PageScripts[K]) => ComponentChildren }) => ComponentChildren } {
  type T = PageScripts[K];
  let coming: Promise<T> | null = null;
  const ready = (): T | null => (dressed(name) ? script(name) : null);
  const pages: Pages<T> = Object.assign(
    () => {
      const here = ready();
      return here
        ? Promise.resolve(here)
        : (coming ??= Promise.all([fetched(load, true), dressed(name) || wear(name)]).then(
            () => script(name)!,
            (e) => {
              coming = null;
              throw e;
            },
          ));
    },
    { ready },
  );
  function Lazy({ render, at, paying }: Wait & { render: (pages: T) => ComponentChildren }) {
    const [got, setGot] = useState<{ pages: T } | null>(() => {
      const here = ready();
      return here && { pages: here };
    });
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      if (!got) pages().then((came) => setGot({ pages: came }), async () => (await reopened()) || setFailed(true));
    }, []);
    if (got) return <>{render(got.pages)}</>;
    const cover = failed || paying ? undefined : COVERS[name];
    return (
      <div class={cover ? "page page-cover page-room" : at === "home" || at === "shops" ? "page page-home page-tabs page-room" : at ? "page page-home page-tabs page-grouped page-room page-mid" : "page page-grouped page-room page-mid"} data-waiting={failed ? undefined : ""}>
        <TopBar at={at} />
        {failed ? (
          <div class="empty">
            <p>{t("netDown")}</p>
            <button type="button" class="btn btn-quiet" onClick={() => location.reload()}>
              {t("retry")}
            </button>
          </div>
        ) : (
          <Ghosts kind={cover ?? "list"} />
        )}
        {at && <TabBar at={at} />}
      </div>
    );
  }
  return { pages, Lazy };
}

export const { pages: homePages, Lazy: LazyHome } = apart("home", () => import("./Home"));
export const { pages: shopsPages, Lazy: LazyShops } = apart("shops", () => import("./Shops"));
export const { pages: shopPages, Lazy: LazyShop } = apart("shop", () => import("./Shop"));
export const { pages: offerPages, Lazy: LazyOffer } = apart("offer", () => import("./Offer"));
export const { pages: checkoutPages } = apart("checkout", () => import("./Checkout"));
export const { pages: goodPages, Lazy: LazyGood } = apart("good", () => import("./GoodPage"));
export const { pages: orderPages, Lazy: LazyOrder } = apart("order", () => import("./Order"));
export const { pages: mePages, Lazy: LazyMe } = apart("me", () => import("./Me"));
export const { pages: privacyPages, Lazy: LazyPrivacy } = apart("privacy", () => import("./Privacy"));
export const { pages: bookPages, Lazy: LazyBook } = apart("book", () => import("./Book"));
export const { pages: linePages, Lazy: LazyLine } = apart("line", () => import("./Line"));
export const { pages: customPages, Lazy: LazyCustom } = apart("custom", () => import("./Custom"));
export const { pages: tablePages, Lazy: LazyTable } = apart("table", () => import("./TableTop"));
export const { pages: presentPages, Lazy: LazyPresent } = apart("present", () => import("./Present"));
export const { pages: partyPages, Lazy: LazyParty } = apart("party", () => import("./Party"));

const PAGES: { [K in AppPage]: Pages<PageScripts[K]> } = { home: homePages, shops: shopsPages, shop: shopPages, offer: offerPages, checkout: checkoutPages, good: goodPages, order: orderPages, me: mePages, privacy: privacyPages, book: bookPages, line: linePages, custom: customPages, table: tablePages, present: presentPages, party: partyPages };
export const pagesOf = (name: AppPage): Pages<unknown> => PAGES[name];

/** Which pages' scripts and styles are here, said to the server (src/engine/has.ts): it has those hold their first frame. The usual ones need the styles they share. */
function tell(): void {
  const usual = own === "" || worn.has("usual") || worn.has("other");
  hasPages((Object.keys(PAGES) as AppPage[]).filter((name) => PAGES[name].ready() && (usual || !USUAL_PAGES.includes(name))));
}

/** The usual pages' scripts, one after another once the phone has nothing else to do; not where it's asked to save data. `then`: once they're all here. */
export function restOfPages(then: () => void = () => {}): void {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  if (connection?.saveData || connection?.effectiveType?.includes("2g")) return;
  const rest: (() => Promise<unknown>)[] = [...(own ? [() => wear("usual")] : []), ...(own === "shop" || own === "offer" || own === "good" ? [checkoutPages] : []), offerPages, goodPages, shopPages, checkoutPages, homePages, shopsPages, orderPages, mePages];
  const next = () => {
    const one = rest.shift();
    tell();
    idle(one ? () => void one().then(next, () => undefined) : then);
  };
  // (iPhone Safari has no requestIdleCallback)
  const idle = (run: () => void) => void (typeof requestIdleCallback === "function" ? requestIdleCallback(run, { timeout: 3_000 }) : setTimeout(run, 400));
  if (document.readyState === "complete") next();
  else addEventListener("load", next, { once: true });
}
