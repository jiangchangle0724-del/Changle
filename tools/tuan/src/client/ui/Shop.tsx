// A shop's own page (/tuan/s/<shop>), for buyers, dressed as the shop chose (src/engine/look.ts,
// Steve 2026-11-29: each of 温村好物's shops decorates its own): its cover across the top (or its
// color), its logo on the cover's edge, its name, its line and buttons to reach it; then the parts it
// shows, in its order (its group buys taking orders, about it, its photos, its hours, how to reach and
// pay it); then its earlier group buys.
import type { JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { ShopPage } from "../../api";
import { BASE } from "../../base";
import type { Part } from "../../engine/look";
import { ApiFail, getShop, photoUrl } from "../api";
import { Good } from "./Good";
import { t, whenText } from "../i18n";
import { brandStyle, Copyable, CopyButton, emailIn, IconClock, IconNext, kindWord, Lines, Sheet, TopBar, useLang, useTitle } from "./common";

type Offer = ShopPage["offers"][number];

export function ShopView({ slug }: { slug: string }) {
  useLang();
  const [page, setPage] = useState<ShopPage | null>(null);
  const [problem, setProblem] = useState<"gone" | "network" | "failed" | null>(null);
  // a photo of its album, large
  const [seeing, setSeeing] = useState<number | null>(null);
  useTitle(problem === "gone" ? t("shopGoneTitle") : page ? page.shop.name : null);

  async function load() {
    try {
      setPage(await getShop(slug));
      setProblem(null);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(why === "notfound" ? "gone" : why === "network" ? "network" : "failed");
    }
  }
  useEffect(() => void load(), []);

  if (problem === "gone") {
    return (
      <div class="page">
        <TopBar />
        <div class="empty">
          <h1>{t("shopGoneTitle")}</h1>
          <p>{t("shopGoneBody")}</p>
          <a class="btn btn-quiet" href={`${BASE}/`}>
            {t("brand")}
          </a>
        </div>
      </div>
    );
  }
  if (!page) {
    return (
      <div class="page">
        <TopBar />
        {problem ? (
          <div class="empty">
            <p>{t(problem === "network" ? "netDown" : "failed")}</p>
            <button type="button" class="btn btn-quiet" onClick={() => void load()}>
              {t("retry")}
            </button>
          </div>
        ) : (
          <p class="loading">{t("loading")}</p>
        )}
      </div>
    );
  }

  const { shop } = page;
  const { look } = shop;
  // the one that closes soonest first; the earlier ones, the latest first (as they come)
  const open = page.offers.filter((offer) => offer.state === "open").sort((a, b) => a.closesAt - b.closesAt);
  const past = page.offers.filter((offer) => offer.state !== "open");
  const payee = emailIn(shop.pay);
  const reach = look.wechat || look.instagram || look.phone;

  const parts: Record<Part, () => JSX.Element | null> = {
    // its own goods, while they're taking orders: a grid, each to its details on their page
    goods: page.store?.goods.length
      ? () => (
          <section class="shop-part" key="goods">
            <h2 class="shop-part-title">{t("shopGoods")}</h2>
            <ul class="goods">
              {page.store?.goods.map((good) => (
                <Good key={good.id} good={good} offerId={page.store?.id ?? ""} />
              ))}
            </ul>
          </section>
        )
      : () => null,
    // (only while some are taking orders: most shops sell without them)
    buys: open.length
      ? () => (
          <section class="shop-part" key="buys">
            <h2 class="shop-part-title">{t("shopBuys")}</h2>
            <ul class="shop-buys">
              {open.map((offer) => (
                <Buy key={offer.id} offer={offer} />
              ))}
            </ul>
          </section>
        )
      : () => null,
    about: shop.about
      ? () => (
          <section class="shop-part" key="about">
            <h2 class="shop-part-title">{t("shopAbout")}</h2>
            <Lines text={shop.about} class="shop-about-text" />
          </section>
        )
      : () => null,
    gallery: look.gallery.length
      ? () => (
          <section class="shop-part" key="gallery">
            <h2 class="shop-part-title">{t("shopGallery")}</h2>
            <ul class="shop-gallery">
              {look.gallery.map((photo, at) => (
                <li key={photo}>
                  <button type="button" class="shop-pic" aria-label={t("shopPhotoOf", { shop: shop.name, n: at + 1 })} onClick={() => setSeeing(at)}>
                    <img src={photoUrl(photo, true)} alt="" loading="lazy" decoding="async" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      : () => null,
    hours: look.hours
      ? () => (
          <section class="shop-part" key="hours">
            <h2 class="shop-part-title">{t("shopHours")}</h2>
            <div class="shop-hours">
              <IconClock size={18} />
              <Lines text={look.hours} />
            </div>
          </section>
        )
      : () => null,
    contact:
      shop.contact || shop.pay
        ? () => (
            <section class="shop-part" key="contact">
              <h2 class="shop-part-title">{t("shopReach")}</h2>
              {shop.contact && (
                <div class="fact">
                  <h3>{t("contact")}</h3>
                  <Copyable text={shop.contact} label={t("copyContact")} />
                </div>
              )}
              {shop.pay && (
                <div class="fact">
                  <h3>{t("howToPay")}</h3>
                  <Copyable text={shop.pay} copy={payee ?? shop.pay} label={t(payee ? "copyEmail" : "copyPay")} />
                </div>
              )}
            </section>
          )
        : () => null,
  };
  const shown = look.parts.map((part) => parts[part]()).filter((part): part is JSX.Element => part !== null);

  return (
    <div class={`page page-cover shop-page ${look.theme === "warm" ? "theme-warm" : look.theme === "bold" ? "theme-bold" : "theme-clean"}${look.font === "serif" ? " font-serif" : ""}`} style={brandStyle(look.color)}>
      {/* its cover across the top, or its color where it has none */}
      <div class="cover" aria-hidden="true">
        {look.cover ? <img class="cover-img" src={photoUrl(look.cover, false)} alt="" decoding="async" /> : <span class="store-blank" />}
      </div>
      <TopBar />

      <section class="shop-head">
        <span class="shop-logo" aria-hidden="true">
          {look.logo ? <img src={photoUrl(look.logo, true)} alt="" decoding="async" /> : ([...shop.name.trim()][0] ?? "")}
        </span>
        <h1>{shop.name}</h1>
        {shop.tagline && <p class="shop-tagline">{shop.tagline}</p>}
        <p class="shop-kind">
          <span class="shop-kind-chip">{kindWord(shop.kind)}</span>
          {open.length > 0 && t("homeShopOpen", { n: open.length })}
        </p>
        {/* (its permit on the first screen, whatever order its parts are in) */}
        {shop.permit && (
          <p class="hint">
            {t("permit")} · {shop.permit}
          </p>
        )}
        {reach && (
          <div class="shop-reach">
            {look.wechat && <CopyButton text={look.wechat} label={`${t("shopWechat")} ${look.wechat}`} />}
            {look.instagram && (
              <a class="btn btn-quiet btn-sm" href={`https://instagram.com/${look.instagram}`} target="_blank" rel="noopener noreferrer">
                {t("shopInstagram")}
              </a>
            )}
            {look.phone && (
              <a class="btn btn-quiet btn-sm" href={`tel:${look.phone}`}>
                {t("shopCall")}
              </a>
            )}
          </div>
        )}
      </section>

      {shown.length ? shown : <p class="hint center">{t("shopNoParts")}</p>}

      {past.length > 0 && (
        <section class="shop-part">
          <h2 class="shop-part-title">{t("shopPast")}</h2>
          <ul class="mine">
            {past.map((offer) => (
              <li key={offer.id}>
                <a href={`${BASE}/t/${offer.id}`}>
                  <span class="mine-what">
                    <strong>{offer.title}</strong>
                    <span class="hint">{offer.state === "paused" ? t("paused") : t("closed")}</span>
                  </span>
                  <IconNext />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p class="foot">{t("footMoney")}</p>
      <a class="link-btn foot-link" href={`${BASE}/my`}>
        {t("footOpen")}
      </a>

      {seeing !== null && look.gallery[seeing] && (
        <Sheet title={t("shopPhotoOf", { shop: shop.name, n: seeing + 1 })} onClose={() => setSeeing(null)}>
          <div class="look-frame" style={{ "--look-bg": `url("${photoUrl(look.gallery[seeing], true)}")` }}>
            <img class="look-photo" src={photoUrl(look.gallery[seeing], false)} alt="" decoding="async" />
          </div>
        </Sheet>
      )}
    </div>
  );
}

/** A group buy taking orders, as a card: its first picture, its title, when it closes, its first goods. */
function Buy({ offer }: { offer: Offer }) {
  return (
    <li>
      <a class="buy" href={`${BASE}/t/${offer.id}`}>
        <span class="buy-pic">{offer.photo ? <img src={photoUrl(offer.photo, true)} alt="" loading="lazy" decoding="async" /> : <span class="store-blank" />}</span>
        <strong class="buy-title">{offer.title}</strong>
        <span class="hint">{t("closesAt", { when: whenText(offer.closesAt) })}</span>
        {offer.goods.length > 0 && <span class="buy-goods">{offer.goods.join(t("homeAnd"))}</span>}
      </a>
    </li>
  );
}
