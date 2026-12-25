// 商家后台 (T81): what each of its places shares. The shop it's about across the top (several: a tap
// to change it), and the places along the bottom, as a phone app has them: 今天 (Today.tsx), 订单
// (MyOrders.tsx), 商品 (MyGoods.tsx), 店铺 (MyShopTab.tsx), and 站长 (SiteTab.tsx) for the site's
// owner; at a shop that takes bookings its floor too (台面, T106), which is a screen of its own (Board.tsx). All of them draw from the merchant's home, read once and kept, so going from one to the
// next draws at once. New orders come up by themselves on any of them, and ring.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { MyHome, MyShop } from "../../api";
import { BASE } from "../../base";
import type { BookingUnit } from "../../engine/booking";
import type { FloorNow } from "../../engine/floor";
import { can } from "../../engine/helpers";
import { dingOn, getMy, keepMyShop, photoUrl, savePlaces, savedPlaces, shopShown } from "../api";
import { t, type Key } from "../i18n";
import { clearPacking } from "../kept";
import { lookingAt } from "../look";
import { go, replaceAddress } from "../nav";
import { countOnIcon } from "../waiting";
import { brandStyle, IconCheck, IconDown, IconNext, LangSwitch, Sheet, Skeleton, svg, Toast, TopBar, useLang, useTitle } from "./common";
import { IconMade } from "./CustomCard";
import { ding } from "./ding";
import { IconChat } from "./icons-my";
import { offerState, onReturn, OwnerLocked, shutOut, stateLine, TroublePanel, useMerchant } from "./My";
import { useSoundReady } from "./sound";

export { useWide } from "./Frame";

export const PLACES = ["today", "floor", "orders", "goods", "shop", "site"] as const;
export type Place = (typeof PLACES)[number];
/** 台面 (T106): whose it is, what its places are called, and how much there waits for the shop. */
interface Floor {
  slug: string;
  unit: BookingUnit;
  n?: number;
}
export const floorOf = (shop: MyShop | null | undefined): Floor | undefined => (shop?.booking ? { slug: shop.slug, unit: shop.booking.unit, n: shop.booking.fresh + shop.booking.wants } : undefined);
/** The places as they were last on this phone, while the merchant's home is on its way: the floor with whose it is. */
export function placesWere(): { places: Place[]; floor?: Floor } {
  const saved = savedPlaces();
  const [slug, unit] = (saved.find((one) => one.startsWith("=")) ?? "").slice(1).split(":");
  return { places: saved.filter((one): one is Place => (PLACES as readonly string[]).includes(one) && (one !== "floor" || !!unit)), floor: unit ? { slug, unit: unit as BookingUnit } : undefined };
}
const AT: Record<Exclude<Place, "floor">, { href: string; word: Key }> = {
  today: { href: `${BASE}/my`, word: "wbToday" },
  orders: { href: `${BASE}/my/orders`, word: "wbOrders" },
  goods: { href: `${BASE}/my/goods`, word: "wbGoods" },
  shop: { href: `${BASE}/my/shop`, word: "wbShop" },
  site: { href: `${BASE}/my/owner`, word: "wbSite" },
};

/** It has put goods up (a draft, or a shelf only begun, isn't yet). */
export const sellsGoods = (shop: MyShop): boolean => shop.offers.some((offer) => offer.status !== "draft");
/** A shop that takes bookings and lists nothing (a hall, a salon): its orders are its board. */
export const booksOnly = (shop: MyShop): boolean => shop.booking?.on === true && !sellsGoods(shop);
/** Where an account may go, for the shop it's looking at. */
export function placesOf(owner: boolean, shop: MyShop | undefined): Place[] {
  const may = (...rights: Parameters<typeof can>[1][]) => !!shop && rights.some((right) => can(shop.rights, right));
  const open: Record<Place, boolean> = {
    today: true,
    floor: may("handle") && shop!.status !== "pending" && !!shop!.booking,
    orders: may("handle") && shop!.status !== "pending" && (!booksOnly(shop!) || makesNow(shop!)),
    goods: may("goods"),
    shop: may("page", "people", "talk", "customers", "numbers"),
    site: owner,
  };
  return PLACES.filter((place) => open[place]);
}
const freshAt = (shop: MyShop): number => shop.offers.reduce((n, offer) => n + offer.fresh, 0) + (shop.booking?.fresh ?? 0) + (shop.custom?.fresh ?? 0) + (shop.talks ?? 0);
/** What 订单 has for whoever works it: orders to confirm, the ones whose buyer wrote (订单留言), and what's asked for to order that waits for a price or an answer. */
export const ordersWait = (shop: MyShop | null | undefined): number => (shop && can(shop.rights, "handle") ? shop.pulse.todo.confirm + (shop.talks ?? 0) + (shop.custom?.fresh ?? 0) : 0);

export const IconFloor = () => svg(24, <path class="tab-fill" d="M5.500 4h4a1.500 1.500 0 0 1 1.500 1.500v4A1.500 1.500 0 0 1 9.500 11h-4A1.500 1.500 0 0 1 4 9.500v-4A1.500 1.500 0 0 1 5.500 4zM14.500 4h4A1.500 1.500 0 0 1 20 5.500v4a1.500 1.500 0 0 1-1.500 1.500h-4A1.500 1.500 0 0 1 13 9.500v-4A1.500 1.500 0 0 1 14.500 4zM5.500 13h4a1.500 1.500 0 0 1 1.500 1.500v4A1.500 1.500 0 0 1 9.500 20h-4A1.500 1.500 0 0 1 4 18.500v-4A1.500 1.500 0 0 1 5.500 13zM14.500 13h4a1.500 1.500 0 0 1 1.500 1.500v4a1.500 1.500 0 0 1-1.500 1.500h-4a1.500 1.500 0 0 1-1.500-1.500v-4a1.500 1.500 0 0 1 1.500-1.500z" />, 2);
// (drawn like the buyer's tab bar: lines at rest, the shape filled in where you are)
const ICONS: Record<Place, () => ReturnType<typeof svg>> = {
  today: () =>
    svg(
      24,
      <>
        <circle class="tab-fill" cx="12" cy="12" r="4.200" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400" />
      </>,
      2,
    ),
  // (its tables seen from above, as the board shows them)
  floor: () => <IconFloor />,
  orders: () =>
    svg(
      24,
      <>
        <path class="tab-fill" d="M6 3.500h12v17l-3-2-3 2-3-2-3 2z" />
        <path class="tab-line" d="M9.500 8.500h5M9.500 12.500h5" />
      </>,
      2,
    ),
  goods: () =>
    svg(
      24,
      <>
        <path class="tab-fill" d="M12 3.500l7.500 4v9l-7.500 4-7.500-4v-9z" />
        <path class="tab-line" d="M4.500 7.500l7.500 4 7.500-4M12 11.500v9" />
      </>,
      2,
    ),
  shop: () =>
    svg(
      24,
      <>
        <path class="tab-fill" d="M4.500 11v9h15v-9M3.500 9.500l2-5.500h13l2 5.500a2.800 2.800 0 0 1-5.600 0 2.850 2.850 0 0 1-5.800 0 2.800 2.800 0 0 1-5.600 0z" />
        <path class="tab-line" d="M10 20v-4.500h4V20" />
      </>,
      2,
    ),
  site: () => svg(24, <path class="tab-fill" d="M4.500 18.500L3 7.500l5 4 4-6.500 4 6.500 5-4-1.500 11z" />, 2),
};

/** The places along the bottom; how many orders wait to be confirmed, over 订单, and what waits at the tables, over 台面. */
export function Places({ at, places, floor, fresh = 0, asking = 0 }: { at: Place; places: readonly Place[]; floor?: Floor; fresh?: number; asking?: number }) {
  if (places.length < 2) return null;
  const counts: Partial<Record<Place, number>> = { floor: floor?.n, orders: fresh, site: asking };
  return (
    <nav class="tabbar" style={{ "--tabs": places.length }} aria-label={t("myTitle")}>
      {places.map((place) => {
        const Icon = ICONS[place];
        const n = counts[place] ?? 0;
        const { href, word } = place === "floor" ? { href: `${BASE}/my/s/${floor?.slug}/bookings`, word: floor?.unit === "seat" ? t("floorBook") : floorWord(floor?.unit ?? "table") } : { href: AT[place].href, word: t(AT[place].word) };
        return (
          <a key={place} class="tabbar-tab" href={href} aria-current={at === place ? "page" : undefined}>
            <span class="tabbar-icon">
              <Icon />
              {n > 0 && (
                <span class="tabbar-badge" key={n} aria-hidden="true">
                  {n > 99 ? "99+" : n}
                </span>
              )}
            </span>
            <span>{word}</span>
            {n > 0 && <span class="hidden-words">{t(place === "site" ? "wbAsking" : place === "floor" ? "floorWaits" : "offerFresh", { n })}</span>}
          </a>
        );
      })}
    </nav>
  );
}

/** A place's parts beside each other on a wide screen. (On a phone they follow one another: whoever draws them says in which order.) */
export const Columns = ({ main, side }: { main: ComponentChildren; side: ComponentChildren }) => (
  <div class="wb-cols">
    <div class="wb-col">{main}</div>
    <div class="wb-col">{side}</div>
  </div>
);

/** What a shop's places are, by what one of them is: 台面, 房间, 场地, 服务. */
export const floorWord = (unit: BookingUnit): string => t(unit === "room" ? "floorRoom" : unit === "court" ? "floorCourt" : unit === "seat" ? "floorSeat" : "floorTable");
/** "14 台次" */
export const timesText = (unit: BookingUnit, n: number): string => t(unit === "desk" ? "timesDesk" : unit === "room" ? "timesRoom" : unit === "court" ? "timesCourt" : unit === "seat" ? "timesSeat" : "timesTable", { n });
/** …and the word alone, for that many: "台次" */
export const timesWord = (unit: BookingUnit, n: number): string => timesText(unit, n).replace(String(n), "").trim();
/** How a floor stands: free, expected, in use, as one bar and in words (the board, and 今天). */
export function FloorBar({ now: { free, soon, busy } }: { now: FloorNow }) {
  return (
    <>
      <span class="board-mix" aria-hidden="true">
        <i data-state="free" data-none={free ? undefined : ""} style={{ flexGrow: free }} />
        <i data-state="soon" data-none={soon ? undefined : ""} style={{ flexGrow: soon }} />
        <i data-state="busy" data-none={busy ? undefined : ""} style={{ flexGrow: busy }} />
      </span>
      <span class="board-key">
        <span data-state="free">{t("bdKeyFree", { n: free })}</span>
        {soon > 0 && <span data-state="soon">{t("bdKeyDue", { n: soon })}</span>}
        <span data-state="busy">{t("bdKeyBusy", { n: busy })}</span>
      </span>
    </>
  );
}

/** It makes things to order (or still has some to finish), and this account works them. */
export const makesNow = (shop: MyShop): boolean => !!shop.custom && (shop.custom.on || shop.custom.open > 0) && can(shop.rights, "handle");
/** Whoever waits for a word, and whoever says they've paid (T150), in a line. */
const saidLine = ({ talks = 0, claims = 0 }: MyShop): string => [talks > claims && t("saidDoorLine", { n: talks - claims }), claims > 0 && t("claimDoorLine", { n: claims })].filter(Boolean).join(" · ");
/** 订单留言 (T144), on 今天: the way to the orders whose buyer wrote and waits for a word, or for their payment to be found. */
export const SaidDoor = ({ shop }: { shop: MyShop }) => (
  <a class="book-door" data-fresh="" href={`${BASE}/my/orders`}>
    <span class="book-door-n" aria-hidden="true">
      {shop.talks}
    </span>
    <span class="book-door-what">
      <strong>{t(shop.talks === shop.claims ? "claimDoor" : "saidDoor")}</strong>
      <span class="hint">{shop.talks === shop.claims ? t("claimDoorCheck") : saidLine(shop)}</span>
    </span>
    <IconNext size={18} />
  </a>
);
const SENT = "tuan.rolled";
function sentOf(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(SENT) ?? "[]");
    return Array.isArray(kept) ? kept.filter((one): one is string => typeof one === "string") : [];
  } catch {
    return [];
  }
}
/** 每周都开 (T154), on 今天: a group buy that put itself up has nobody in it yet: the way to send it to its group chat, till this phone has been there. */
export function RolledDoor({ shop, now }: { shop: MyShop; now: number }) {
  const [sent, setSent] = useState(sentOf);
  const offer = can(shop.rights, "goods") ? shop.offers.find((one) => one.rolled && !one.orders && !sent.includes(one.id) && ["open", "soon"].includes(offerState(one, now))) : undefined;
  if (!offer) return null;
  const going = () => {
    const kept = [offer.id, ...sent].slice(0, 20);
    setSent(kept);
    try {
      localStorage.setItem(SENT, JSON.stringify(kept));
    } catch {
      // (a phone that keeps nothing: it's said again)
    }
  };
  return (
    <a class="book-door" data-fresh="" href={`${BASE}/my/t/${offer.id}?new`} onClick={going}>
      <span class="book-door-n" aria-hidden="true">
        <IconChat />
      </span>
      <span class="book-door-what">
        <strong>{t("rolledDoor")}</strong>
        <span class="hint">{`${offer.title} · ${stateLine(offer, offerState(offer, now))}`}</span>
      </span>
      <IconNext size={18} />
    </a>
  );
}

/** 定制 (T83), on 今天: the way to what the shop's been asked to make (订单's other list): how many wait for its price or an answer, how many are due by tomorrow. */
export function CustomDoor({ shop }: { shop: MyShop }) {
  const { custom } = shop;
  if (!custom || !makesNow(shop)) return null;
  const n = custom.fresh || custom.due;
  return (
    <a class="book-door" data-fresh={custom.fresh > 0 ? "" : undefined} href={`${BASE}/my/orders?of=made`}>
      <span class="book-door-n" aria-hidden="true">
        {n || <IconMade size={22} />}
      </span>
      <span class="book-door-what">
        <strong>{t("madeDoor")}</strong>
        <span class="hint">{custom.fresh > 0 ? t("madeDoorFresh", { n: custom.fresh }) : custom.due > 0 ? t("madeDoorDue", { n: custom.due }) : custom.open > 0 ? t("madeDoorOpen", { n: custom.open }) : t("madeDoorNone")}</span>
      </span>
      <IconNext size={18} />
    </a>
  );
}

/** A shop's face: its logo, or its name's first letter on its color. */
export const Face = ({ shop }: { shop: Pick<MyShop, "name" | "look"> }) => (
  <span class="wb-face" style={brandStyle(shop.look.color)} aria-hidden="true">
    {shop.look.logo ? <img src={photoUrl(shop.look.logo, true)} alt="" decoding="async" /> : ([...shop.name.trim()][0] ?? "")}
  </span>
);

/** What's said of a shop that isn't open: paused, or still asking (waiting, sent back, turned down). null: it is. */
export function shutWord(shop: MyShop): Key | null {
  if (shop.status === "live") return null;
  if (shop.status === "paused") return "shopPaused";
  return shop.give ? "giveWaits" : shop.application?.state === "returned" ? "applyChipReturned" : shop.application?.state === "declined" ? "applyChipDeclined" : "shopPending";
}
function shopLine(shop: MyShop): string {
  const fresh = shop.offers.reduce((n, offer) => n + offer.fresh, 0);
  const shut = shutWord(shop);
  if (shut) return t(shut);
  if (fresh) return t("offerFresh", { n: fresh });
  if (shop.talks) return saidLine(shop);
  if (shop.booking?.wants) return t("doorWants", { n: shop.booking.wants });
  if (shop.booking?.fresh) return t("doorFresh", { n: shop.booking.fresh });
  if (shop.booking?.waiting) return t("doorWaiting", { n: shop.booking.waiting });
  if (shop.custom?.fresh) return `${t("madeDoor")} · ${t("madeDoorFresh", { n: shop.custom.fresh })}`;
  return t("wbNoneWaiting");
}

/** Several shops: which one it's about, and the way to another. One: just whose it is. */
function Head({ shops, shop, came, onPick }: { shops: MyShop[]; shop: MyShop; came: ReadonlySet<string>; onPick: (slug: string) => void }) {
  const [open, setOpen] = useState(false);
  const waiting = shops.reduce((n, one) => n + (one === shop ? 0 : freshAt(one)), 0);
  const rang = shops.some((one) => one !== shop && one.offers.some((offer) => came.has(offer.id) && offer.fresh > 0));
  const face = (
    <>
      <Face shop={shop} />
      <span class="wb-name">{shop.name}</span>
    </>
  );
  return (
    <header class="bar wb-head">
      {shops.length > 1 ? (
        <button type="button" class="wb-shop" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {face}
          <IconDown size={18} />
          {waiting > 0 && (
            <span class="wb-others" data-came={rang ? "" : undefined}>
              {waiting}
              <span class="hidden-words">{t("wbOthers", { n: waiting })}</span>
            </span>
          )}
          <span class="hidden-words">{t("wbSwitch")}</span>
        </button>
      ) : (
        <p class="wb-shop">{face}</p>
      )}
      <LangSwitch />
      {open && (
        <Sheet title={t("wbSwitch")} onClose={() => setOpen(false)}>
          <ul class="wb-shops" aria-label={t("myShops")}>
            {shops.map((one) => (
              <li key={one.slug}>
                <button
                  type="button"
                  class="wb-pick"
                  aria-pressed={one === shop}
                  onClick={() => {
                    setOpen(false);
                    onPick(one.slug);
                  }}
                >
                  <Face shop={one} />
                  <span class="wb-pick-words">
                    <strong>{one.name}</strong>
                    <span class={freshAt(one) ? "hint fresh" : "hint"}>{shopLine(one)}</span>
                  </span>
                  {one === shop && <IconCheck size={20} />}
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </header>
  );
}

// Which orders (and what else waits for its word) were there at the last look, and the group buys new ones came to since: kept while the
// document lives, so an order that comes in while going from one place to another still rings.
let counted: Map<string, number> | null = null;
let rung: ReadonlySet<string> = new Set();
/** 记一单 (T146): what this phone has just written into a list isn't news to it. */
export const notNews = (orders: readonly { offerId: string }[]): void => orders.forEach(({ offerId }) => counted?.set(offerId, (counted.get(offerId) ?? 0) + 1));

export interface DeskAt {
  home: MyHome;
  shop: MyShop;
  now: number;
  owner: boolean;
  /** only looking around an example shop's (src/client/look.ts) */
  looking: boolean;
  /** the group buys new orders came to while it was open */
  came: ReadonlySet<string>;
  loading: boolean;
  load: () => Promise<void>;
  say: (text: string | null, act?: { word: string; go: () => void }) => void;
}

/** How often it looks for new orders by itself. */
const LOOK_MS = 60_000;

/**
 * One of 商家后台's places. `title`: its heading (`line` under it); `children`: what it shows of the
 * shop; `without`: what it shows when the account has none.
 */
export function Desk({ at, title, line, children, without }: { at: Place; title: string; line?: (desk: DeskAt) => ComponentChildren; children: (desk: DeskAt) => ComponentChildren; without?: (home: MyHome, load: () => Promise<void>, loading: boolean) => ComponentChildren }) {
  useLang();
  const [toast, setToast] = useState<{ text: string; act?: { word: string; go: () => void } } | null>(null);
  const [came, setCame] = useState(rung);
  // an account that runs several shops sees one at a time, as a takeaway app's store picker does:
  // the one asked for (?shop=), else the one shown last on this phone, else the newest
  const [chosen, setChosen] = useState(() => new URLSearchParams(location.search).get("shop") ?? "");
  useEffect(() => {
    const url = new URL(location.href);
    const asked = url.searchParams.get("shop");
    if (asked === null) return;
    keepMyShop(asked);
    url.searchParams.delete("shop");
    replaceAddress(url.pathname + url.search);
  }, []);
  const pick = (slug: string) => {
    keepMyShop(slug);
    // (打包: another shop's ticks aren't kept)
    clearPacking(slug);
    setChosen(slug);
    scrollTo({ top: 0 });
  };
  useSoundReady();

  const { page: home, trouble, load: read, loading } = useMerchant("/my", getMy);
  const load = async () => {
    await read();
  };
  const say: DeskAt["say"] = (text, act) => setToast(text === null ? null : { text, act });
  // (T117: on the app's icon too, for all of their shops; none, once nobody's signed in here)
  const onIcon = trouble && shutOut(trouble) ? 0 : !home || lookingAt() ? null : home.shops.reduce((n, one) => n + ordersWait(one) + (can(one.rights, "handle") ? (one.booking?.fresh ?? 0) : 0), 0);
  useEffect(() => {
    if (onIcon !== null) void countOnIcon(onIcon);
  }, [onIcon, loading]);
  useEffect(() => {
    if (!home || loading) return;
    const offers = home.shops.flatMap((shop) => shop.offers);
    const was = counted;
    const more = offers.filter((offer) => was?.has(offer.id) && offer.orders > (was.get(offer.id) ?? 0));
    const n = more.reduce((sum, offer) => sum + offer.orders - (was?.get(offer.id) ?? 0), 0);
    // (T108: and what's asked for to order, or written about it; and the bookings that wait for a yes. T144: what buyers write on their orders)
    const waits = home.shops.flatMap((shop) => [
      { key: `claim:${shop.slug}`, n: shop.claims ?? 0, word: "dingClaim", href: `${BASE}/my/orders?shop=${shop.slug}` } as const,
      { key: `said:${shop.slug}`, n: (shop.talks ?? 0) - (shop.claims ?? 0), word: "dingSaid", href: `${BASE}/my/orders?shop=${shop.slug}` } as const,
      { key: `custom:${shop.slug}`, n: shop.custom?.fresh ?? 0, word: "dingMade", href: `${BASE}/my/s/${shop.slug}/customs` } as const,
      { key: `book:${shop.slug}`, n: shop.booking?.fresh ?? 0, word: "dingBooked", href: `${BASE}/my/s/${shop.slug}/bookings` } as const,
    ]);
    const asks = waits.find((one) => was?.has(one.key) && one.n > (was.get(one.key) ?? 0));
    counted = new Map([...offers.map((offer) => [offer.id, offer.orders] as const), ...waits.map((one) => [one.key, one.n] as const)]);
    if (n <= 0) {
      if (!asks) return;
      say(t(asks.word), { word: t("dingSee"), go: () => go(asks.href) });
      ding(1);
      return;
    }
    rung = new Set([...rung, ...more.map((offer) => offer.id)]);
    setCame(rung);
    const its = home.shops.find((shop) => shop.offers.some((offer) => offer.id === more[0].id));
    // (at a shop not shown: a tap goes to it)
    say(t(n === 1 ? "dingOne" : "dingMany", { n }), its && its !== shopShown(home.shops, chosen) ? { word: t("dingSee"), go: () => { pick(its.slug); setToast(null); } } : undefined);
    ding(n);
  }, [home, loading]);
  const again = useRef(read);
  again.current = read;
  useLayoutEffect(() => {
    const stop = onReturn(() => void again.current());
    // new orders come up by themselves while it's looked at (and in a tab out of sight, with the sound on)
    const timer = setInterval(() => (document.visibilityState === "visible" || dingOn()) && !document.querySelector(".sheet") && void again.current(), LOOK_MS);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.act ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const shop = home ? shopShown(home.shops, chosen) : undefined;
  const { places, floor } = home ? { places: placesOf(home.me.owner, shop), floor: floorOf(shop) } : placesWere();
  const known = [...places, floor ? `=${floor.slug}:${floor.unit}` : ""].join();
  useEffect(() => {
    if (home) savePlaces(known.split(","));
  }, [!!home, known]);
  const desk = home && shop ? { home, shop, now: home.now, owner: home.me.owner, looking: !!lookingAt(), came, loading, load, say } : null;
  // (a place this account can't go to for this shop: 今天 can be, always)
  const shut = !!home && !places.includes(at);
  // (nobody signed in, or no shop yet: it's 商家后台 as a whole, not one of its places)
  const heading = trouble || (home && !desk && at === "today") ? t("myTitle") : title;
  useTitle(heading === t("myTitle") ? heading : `${heading} · ${t("myTitle")}`);
  return (
    <div class="page page-grouped page-desk">
      {desk ? <Head shops={home!.shops} shop={shop!} came={came} onPick={pick} /> : <TopBar />}
      {/* (on a phone it isn't there: its parts are the page's own) */}
      <div class="wb-body">
        <section class="wb-title">
          <h1>{heading}</h1>
          {desk && !shut && line?.(desk)}
          {home?.me.locked && (at === "today" || at === "site") && <OwnerLocked />}
        </section>
        {trouble ? <TroublePanel trouble={trouble} onRetry={() => void load()} home={at === "today"} /> : !home && <Skeleton />}
        {shut && at === "orders" && shop && booksOnly(shop) && can(shop.rights, "handle") ? (
          <div class="empty">
            <p>{t("ordersOnBoard")}</p>
            <a class="btn btn-primary" href={`${BASE}/my/s/${shop.slug}/bookings`}>
              {t("doorTitle")}
            </a>
          </div>
        ) : shut ? (
          <div class="empty">
            {!(home.me.locked && at === "site") && <p>{t("troubleForbidden")}</p>}
            <a class="btn btn-quiet" href={AT.today.href}>
              {t("wbToday")}
            </a>
          </div>
        ) : desk ? (
          children(desk)
        ) : (
          home && without?.(home, load, loading)
        )}
      </div>
      <Toast text={toast?.text ?? null} action={toast?.act?.word} onAction={toast?.act?.go} />
      {!trouble && <Places at={at} places={places} floor={floor} fresh={ordersWait(shop)} asking={home?.applications?.length ?? 0} />}
    </div>
  );
}

/** Is any of a shop's lists taking orders? */
export const isTaking = (shop: MyShop, now: number): boolean => shop.offers.some((offer) => offer.orderable && offerState(offer, now) === "open");
