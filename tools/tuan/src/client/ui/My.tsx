// What the merchant's pages share: reading one of them for whoever is signed in and saying why it
// can't be shown (Trouble), the way back from it, and how a group buy stands. The merchant's home is
// Desk.tsx and its places: Today.tsx, MyOrders.tsx, MyGoods.tsx, MyShopTab.tsx, SiteTab.tsx.
import { useCallback, useEffect, useState } from "preact/hooks";
import type { MyHome, MyOffer } from "../../api";
import { BASE } from "../../base";
import { weighed, type Unit } from "../../engine/types";
import { answeredAll, ApiFail, session } from "../api";
import { said, t, whenText, type Key } from "../i18n";
import { cameMy } from "../came-my";
import { kept } from "../kept";
import { ApplyAsk } from "./Apply";
import { IconBack, money, qtyText, useKept, useLang, useOnline } from "./common";
export { onReturn } from "../back";
import { onHomeScreen } from "./install";
import { SignInForm } from "./SignIn";

/** Why a merchant's page can't show what it's for. `signin`: nobody is signed in on this phone; `stale`: the sign-in it has is no longer good. */
export type Trouble = "signin" | "stale" | "forbidden" | "notfound" | "down" | "limit" | "network" | "failed";
export function troubleOf(e: unknown): Trouble {
  const code = e instanceof ApiFail ? e.code : "failed";
  return code === "signin" ? "stale" : code === "forbidden" || code === "notfound" || code === "down" || code === "limit" || code === "network" ? code : "failed";
}
/** Is this trouble about who's asking (so nothing they were shown should stay on the screen)? */
export const shutOut = (trouble: Trouble): boolean => trouble === "signin" || trouble === "stale" || trouble === "forbidden" || trouble === "notfound";

/** Keep a first reading through a brief outage, but never after access is refused.
 * Signing in from the trouble panel starts a first read even if the page opened signed out. */
export function useMerchant<T>(path: string | null, read: () => Promise<T>) {
  const [signedIn, setSignedIn] = useState(() => !!session());
  const { data, setData, error, reload, loading } = useKept(signedIn ? path : null, read);
  const why = !path ? null : !signedIn ? "signin" : error ? troubleOf(error) : null;
  const trouble = why && (!data || shutOut(why)) ? why : null;
  useEffect(() => {
    if (trouble && shutOut(trouble)) setData(null);
  }, [trouble]);
  // (收款 tapped, and the next page opened at once: what this one has just read may be from before that arrived)
  useEffect(() => {
    let here = true;
    void (async () => {
      let late = false;
      for (let all = answeredAll(); all && here; all = answeredAll()) {
        late = true;
        await all;
        // (one move can be two, one after the other: 收款, then 交货)
        await new Promise((done) => setTimeout(done, 50));
      }
      if (late && here) void reload();
    })();
    return () => void (here = false);
  }, [path]);
  const load = useCallback(() => {
    if (signedIn !== !!session()) return setSignedIn(!signedIn);
    if (signedIn) return reload();
  }, [signedIn, reload]);
  return { page: trouble ? null : data, setPage: setData, trouble, load, loading, error };
}

/** The shop's name over a page's title. Till the page has it, what 商家后台 read last says it (`slug`); not known there either, its line is left
 *  for it, or the title would move down as it comes. `none`: there's no page to wait for. */
export function ShopName({ slug, name, none = false }: { slug: string | null; name: string | undefined; none?: boolean }) {
  const known = name ?? kept<MyHome>("/my")?.shops.find((one) => one.slug === slug)?.name;
  return known || !none ? <p class="shop-name" data-coming={known ? undefined : ""}>{known ?? "\u00a0"}</p> : null;
}

/** What a merchant's page says in place of its content. `home`: it's the merchant's home, where a shop is asked for. */
export function TroublePanel({ trouble, onRetry, home = false }: { trouble: Trouble; onRetry: () => void; home?: boolean }) {
  useOnline(() => trouble === "network" && onRetry());
  if (trouble === "signin" || trouble === "stale") {
    return (
      <>
        <section class="panel">
          <h2 class="panel-title">{t("signInTitle")}</h2>
          {trouble === "stale" && (
            <p class="problem" role="alert">
              {t("signInStale")}
            </p>
          )}
          {/* (T116: an iPhone keeps nothing of Safari's in the app put on its home screen, not even who's signed in) */}
          <p>{t(onHomeScreen() ? "signInApp" : "signInHere")}</p>
          <SignInForm onIn={onRetry} />
          <a class="link-btn" href="/login">
            {t("signInElsewhere")}
          </a>
        </section>
        {home && <ApplyAsk />}
      </>
    );
  }
  return (
    <div class="empty">
      <p>{t(trouble === "forbidden" ? "troubleForbidden" : trouble === "notfound" ? "troubleMissing" : trouble === "down" ? "troubleDown" : trouble === "limit" ? "limit" : trouble === "network" ? "netDown" : "failed")}</p>
      {trouble === "forbidden" || trouble === "notfound" ? (
        <a class="btn btn-quiet" href={`${BASE}/my`}>
          {t("myTitle")}
        </a>
      ) : (
        <button type="button" class="btn btn-quiet" onClick={onRetry}>
          {t("retry")}
        </button>
      )}
    </div>
  );
}

/** What 商家后台's places along the bottom are called, by their addresses (Desk.tsx). */
const PLACE_WORDS: Record<string, Key> = { [`${BASE}/my`]: "wbToday", [`${BASE}/my/orders`]: "wbOrders", [`${BASE}/my/goods`]: "wbGoods", [`${BASE}/my/shop`]: "wbShop", [`${BASE}/my/owner`]: "wbSite" };
/**
 * The way back from one of the merchant's pages, at the top: to the place along the bottom it was
 * opened from, the list there as it was left (nav.ts goes back a step); opened by its address, to
 * `or` (`word`: what that's called, when it isn't one of those places).
 */
export function BackLink({ or, word }: { or: string; word?: Key }) {
  useLang();
  const [from] = useState(() => {
    const previous: unknown = history.state?.previous;
    return typeof previous === "string" && previous.split("?")[0] in PLACE_WORDS ? previous : null;
  });
  const to = from ?? or;
  return (
    <a class="bar-back" href={to}>
      <IconBack />
      {t(PLACE_WORDS[to.split("?")[0]] ?? word ?? "myTitle")}
    </a>
  );
}

// (a page whose script is still to come has its way back already: my.tsx)
cameMy("My", { BackLink });

/** 称重后金额变了 (T204): what they had paid, what it comes to now, and which way the difference goes; not known what they had paid, that it's to be looked at. */
export function changedBy(had: number | undefined, due: number): string {
  if (had === undefined) return t("amountToCheck");
  return t(had > due ? "stillBack" : had < due ? "stillMore" : "stillEven", { had: money(had), due: money(due), d: money(Math.abs(had - due)) });
}

/** What's in an order, in a line: 土鸡蛋 ×2、豆浆 */
export const goodsSaid = (lines: readonly { name: string; unit: Unit; qty: number }[]): string => lines.map(({ name, unit, qty }) => (!weighed(unit) && qty === 1000 ? said(name) : `${said(name)} ×${qtyText(unit, qty)}`)).join(t("homeAnd"));

/** Draft, taking orders, or closed (by the merchant or by the clock); soon: 定时开团, put up and still to open (src/engine/opens.ts). */
export const offerState = (offer: Pick<MyOffer, "status" | "closesAt"> & { opensAt?: number | null }, now: number): "draft" | "soon" | "open" | "closed" =>
  offer.status === "draft" ? "draft" : offer.status === "open" && now < offer.closesAt ? (offer.opensAt != null && now < offer.opensAt ? "soon" : "open") : "closed";
/** …and in a line: "接单中 · 截单 12月12日 周六 20:00", "即将开团 · 12月12日 周六 10:00 开团". */
export const stateLine = (offer: Pick<MyOffer, "closesAt"> & { opensAt?: number | null }, state: "draft" | "soon" | "open" | "closed"): string =>
  `${stateWord(state)} · ${state === "soon" && offer.opensAt != null ? t("opensAt", { when: whenText(offer.opensAt) }) : t("closesAt", { when: whenText(offer.closesAt) })}`;
/** …in a list, where the dot beside it says whether it takes orders: when it closes (or did), or opens. */
export const whenLine = (offer: Parameters<typeof stateLine>[0], state: Parameters<typeof stateLine>[1]): string =>
  state === "open" || state === "closed" ? t("closesAt", { when: whenText(offer.closesAt) }) : state === "soon" && offer.opensAt != null ? t("opensAt", { when: whenText(offer.opensAt) }) : stateLine(offer, state);
export const stateWord = (state: "draft" | "soon" | "open" | "closed"): string => t(state === "draft" ? "stateDraft" : state === "soon" ? "stateSoon" : state === "open" ? "stateOpen" : "stateClosed");

/** The site's owner on a phone his key hasn't opened (Me.locked): the main site's back office opens it, and leads back here. */
export function OwnerLocked() {
  return (
    <p class="hint">
      {t("ownerLocked")}{" "}
      <a class="btn btn-quiet btn-sm" href={`/admin?next=${location.pathname}`}>
        {t("ownerUnlock")}
      </a>
    </p>
  );
}
