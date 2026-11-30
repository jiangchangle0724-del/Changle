// A merchant's home: their shops and the group buys in each, with what's waiting. Signed in with
// their changle.ca account (the site keeps the sign-in on the phone; these pages share its
// storage). Not signed in: a button to the site's sign-in, and the page looks again on return.
// An account that runs no shop asks for one here (Apply.tsx); a shop it asked for says where the
// asking stands. The site's owner answers the applications at the top (Review.tsx), and also gets
// the panel that sets shops up and starts group buys by hand (Owner.tsx).
import { useEffect, useState } from "preact/hooks";
import type { Application, MyHome, MyOffer, MyShop } from "../../api";
import { BASE } from "../../base";
import { ApiFail, getMy, getShop, session, startStore } from "../api";
import { dayText, t, whenText, type Key } from "../i18n";
import { ApplyPanel, Asked } from "./Apply";
import { BRAND_TOKENS, CopyButton, IconNext, IconPlus, kindWord, money, priceText, TopBar, useLang, useTitle } from "./common";
import { IconEye, IconLink, IconPalette, IconPoster } from "./icons-my";
import { PosterView } from "./PosterView";
import { OwnerPanel } from "./Owner";
import { Review } from "./Review";
import { SignInForm } from "./SignIn";

/** Why a merchant's page can't show what it's for. `signin`: nobody is signed in on this phone; `stale`: the sign-in it has is no longer good. */
export type Trouble = "signin" | "stale" | "forbidden" | "notfound" | "down" | "limit" | "network" | "failed";
export function troubleOf(e: unknown): Trouble {
  const code = e instanceof ApiFail ? e.code : "failed";
  return code === "signin" ? "stale" : code === "forbidden" || code === "notfound" || code === "down" || code === "limit" || code === "network" ? code : "failed";
}
/** Is this trouble about who's asking (so nothing they were shown should stay on the screen)? */
export const shutOut = (trouble: Trouble): boolean => trouble === "signin" || trouble === "stale" || trouble === "forbidden" || trouble === "notfound";

/** Run `again` whenever this page is looked at again: back from signing in, back from another app. Returns how to stop. */
export function onReturn(again: () => void): () => void {
  const seen = () => document.visibilityState === "visible" && again();
  const shown = (event: PageTransitionEvent) => event.persisted && again();
  document.addEventListener("visibilitychange", seen);
  window.addEventListener("pageshow", shown);
  return () => {
    document.removeEventListener("visibilitychange", seen);
    window.removeEventListener("pageshow", shown);
  };
}

/** What a merchant's page says in place of its content. `home`: it's the merchant's home, where a shop is asked for. */
export function TroublePanel({ trouble, onRetry, home = false }: { trouble: Trouble; onRetry: () => void; home?: boolean }) {
  if (trouble === "signin" || trouble === "stale") {
    return (
      <section class="panel">
        <h2 class="panel-title">{t("signInTitle")}</h2>
        {trouble === "stale" && (
          <p class="problem" role="alert">
            {t("signInStale")}
          </p>
        )}
        <p>{t("signInHere")}</p>
        {home && <p class="hint">{t("signInApply")}</p>}
        <SignInForm onIn={onRetry} />
        <a class="link-btn" href="/login">
          {t("signInElsewhere")}
        </a>
      </section>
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

/** Draft, taking orders, or closed (by the merchant or by the clock). */
export const offerState = (offer: Pick<MyOffer, "status" | "closesAt">, now: number): "draft" | "open" | "closed" => (offer.status === "draft" ? "draft" : offer.status === "open" && now < offer.closesAt ? "open" : "closed");
export const stateWord = (state: "draft" | "open" | "closed"): string => t(state === "draft" ? "stateDraft" : state === "open" ? "stateOpen" : "stateClosed");

/** The chip on a shop that isn't taking orders: paused, or still asking (waiting, sent back, turned down). */
function chipOf(shop: MyShop, asked: Application | undefined): Key | null {
  if (shop.status === "live") return null;
  if (shop.status === "paused") return "shopPaused";
  if (asked?.state === "returned") return "applyChipReturned";
  if (asked?.state === "declined") return "applyChipDeclined";
  return "shopPending";
}

/** One shop on the merchant's home: where its asking stands, if it asked; its group buys; starting one; what it says. */
function ShopPanel({ shop, asked, email, now, onChange }: { shop: MyShop; asked: Application | undefined; email: string; now: number; onChange: () => void }) {
  const [poster, setPoster] = useState(false);
  const chip = chipOf(shop, asked);
  const declined = asked?.state === "declined";
  return (
    <section class="panel">
      <div class="row-between">
        <h2 class="panel-title">{shop.name}</h2>
        {chip && <span class="chip chip-bad">{t(chip)}</span>}
      </div>
      {asked && <Asked application={asked} email={email} onSent={onChange} />}
      {declined ? null : shop.offers.length === 0 ? (
        <p class="hint">{t("noOffers")}</p>
      ) : (
        <ul class="mine">
          {shop.offers.map((offer) => {
            const state = offerState(offer, now);
            return (
              <li key={offer.id}>
                <a href={`${BASE}/my/t/${offer.id}`}>
                  <span class="mine-what">
                    <strong>{offer.kind === "store" ? t("shopGoods") : offer.title}</strong>
                    <span class="hint">
                      <span class={state === "open" ? "mine-dot mine-on" : "mine-dot"} />
                      {offer.kind === "store" ? (state === "open" ? t("storeOpen") : stateWord(state)) : `${stateWord(state)} · ${t("closesAt", { when: whenText(offer.closesAt) })}`}
                    </span>
                    <span class="hint">
                      {t("offerRow", { n: offer.orders, m: money(offer.total) })}
                      {offer.fresh > 0 && <strong class="fresh"> · {t("offerFresh", { n: offer.fresh })}</strong>}
                    </span>
                  </span>
                  <IconNext />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {!declined && !asked && shop.status !== "pending" && !shop.offers.some((offer) => offer.kind === "store") && <StoreStart slug={shop.slug} />}
      {!declined && (
        <a class="btn btn-add btn-block" href={`${BASE}/my/new/${shop.slug}`}>
          <IconPlus size={18} />
          {t("editNew")}
        </a>
      )}
      {/* (a shop still asking has no page yet, and what it says is changed in the asking itself) */}
      {!asked && (
        // dressing it, and sending it on: its page, its link, a poster with a code to scan
        <div class="acts">
          <a class="act" href={`${BASE}/my/s/${shop.slug}`}>
            <IconPalette />
            <span>{t("shopEditTitle")}</span>
          </a>
          {shop.status !== "pending" && (
            <a class="act" href={`${BASE}/s/${shop.slug}`}>
              <IconEye />
              <span>{t("shopViewPublic")}</span>
            </a>
          )}
          {shop.status !== "pending" && <CopyButton text={shopLink(shop.slug)} label={t("copyLink")} icon={<IconLink />} />}
          {shop.status !== "pending" && (
            <button type="button" class="act" onClick={() => setPoster(true)}>
              <IconPoster />
              <span>{t("shopPoster")}</span>
            </button>
          )}
        </div>
      )}
      {poster && <ShopPoster slug={shop.slug} name={shop.name} onClose={() => setPoster(false)} />}
    </section>
  );
}

/** A shop's address to send on. */
const shopLink = (slug: string) => `${location.origin}${BASE}/s/${slug}`;

/** A shop as a poster to send on, in its own colour: its cover and logo, its kind, name and line, a
    few of its own goods (the ones with a picture first) or else its group buys taking orders, and a
    code to scan to its page. */
function ShopPoster({ slug, name, onClose }: { slug: string; name: string; onClose: () => void }) {
  return (
    <PosterView
      name={name}
      onClose={onClose}
      draw={async () => {
        const [{ drawPoster }, page] = await Promise.all([import("./poster"), getShop(slug)]);
        const { shop } = page;
        const accent = getComputedStyle(document.documentElement).getPropertyValue(BRAND_TOKENS[shop.look.color] ?? BRAND_TOKENS.amber).trim();
        const goods = (page.store?.goods ?? []).filter((good) => good.left).sort((a, b) => Number(b.photo !== null) - Number(a.photo !== null));
        const buys = page.offers.filter((offer) => offer.state === "open");
        const items = goods.length
          ? goods.map((good) => ({ name: good.name, price: priceText(good.price, good.unit), photo: good.photo }))
          : buys.map((offer) => ({ name: offer.title, price: t("posterCloses", { when: dayText(offer.closesAt) }), photo: offer.photo }));
        // its line; or the first thing it says about itself, to the end of a sentence (and the rest, where there's room)
        const about = shop.about.trim();
        const first = shop.tagline ? "" : (/^[^。！？!?\n]*[。！？!?]?/.exec(about)?.[0] ?? "").trim();
        return drawPoster({
          shop: kindWord(shop.kind),
          title: shop.name,
          closes: shop.tagline || first || (page.store ? t("storeOpen") : ""),
          story: about.slice(first.length).trim(),
          items,
          more: (n) => t("posterMore", { n }),
          link: shopLink(slug),
          scan: t("posterScanShop"),
          brand: t("posterBrand"),
          cover: shop.look.cover,
          logo: shop.look.logo,
          accent,
          tiles: true,
        });
      }}
    />
  );
}

/** Listing a shop's own goods, to order any day: made empty on the server, then filled in the editor. */
function StoreStart({ slug }: { slug: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function start() {
    setBusy(true);
    setProblem(null);
    try {
      const made = await startStore(slug);
      location.assign(`${BASE}/my/t/${made.id}/edit`);
    } catch (e) {
      setProblem(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "editErrFailed"));
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" class="btn btn-primary btn-block" disabled={busy} onClick={() => void start()}>
        <IconPlus size={18} />
        {t("storeStart")}
      </button>
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

export function My() {
  useLang();
  useTitle(t("myTitle"));
  const [home, setHome] = useState<MyHome | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);

  async function load() {
    if (!session()) {
      setHome(null);
      setTrouble("signin");
      return;
    }
    try {
      setHome(await getMy());
      setTrouble(null);
    } catch (e) {
      const why = troubleOf(e);
      if (shutOut(why)) setHome(null);
      setTrouble(why);
    }
  }
  useEffect(() => {
    void load();
    return onReturn(() => void load());
  }, []);

  return (
    <div class="page">
      <TopBar />
      <section class="hero">
        <h1>{t("myTitle")}</h1>
        {home && <p class="hint">{t("signedInAs", { name: home.me.name, email: home.me.email })}</p>}
      </section>

      {trouble && (!home || shutOut(trouble)) ? <TroublePanel trouble={trouble} onRetry={() => void load()} home /> : !home && <p class="loading">{t("loading")}</p>}

      {home?.applications && home.applications.length > 0 && <Review applications={home.applications} onChange={() => void load()} />}
      {home && home.shops.length === 0 && (home.me.owner ? <p class="hint">{t("noShops", { email: home.me.email })}</p> : <ApplyPanel onSent={() => void load()} />)}
      {home?.shops.map((shop) => (
        // (the asking, as the merchant who sent it sees it: the owner answers it in the list above)
        <ShopPanel key={shop.slug} shop={shop} asked={home.me.owner ? undefined : shop.application} email={home.me.email} now={home.now} onChange={() => void load()} />
      ))}

      {home?.me.owner && <OwnerPanel home={home} onChange={() => void load()} />}
      <p class="foot">{t("footMoney")}</p>
    </div>
  );
}
