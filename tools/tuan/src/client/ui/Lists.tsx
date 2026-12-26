// A shop's lists of goods (its own shelf, its group buys) as 商家后台 shows them, on 今天 (Today.tsx)
// and 商品 (MyGoods.tsx): one in a line, and the ways to start one.
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import type { MyOffer, MyShop } from "../../api";
import { BASE } from "../../base";
import { isAway, type Away } from "../../engine/away";
import { can } from "../../engine/helpers";
import type { ShopKind } from "../../engine/types";
import { ApiFail, photoUrl, savedDraft, startStore } from "../api";
import { t, type Key } from "../i18n";
import { listWaits } from "../list";
import { go } from "../nav";
import { awayWords, IconCalendar, IconCheck, IconCopy, IconNext, IconPlus, money } from "./common";
import { IconMade } from "./CustomCard";
import { IconBox, IconEdit, IconHourglass, IconPodium } from "./icons-my";
import { offerState, stateWord, whenLine } from "./My";

/** Between two parts of a line: it stays with the first, and the next goes to a new line whole. */
const DOT = "\u00a0· ";
/** A group buy (or the shop's own goods) in a line: what it is, how it stands, what's come in, what waits; the way to its orders. `edit`: and to its goods. */
export function OfferRow({ offer, now, came, away, edit = false }: { offer: MyOffer; now: number; came: ReadonlySet<string>; /** 休息几天 (T112): its shop's days off */ away?: Away; edit?: boolean }) {
  const state = offerState(offer, now);
  // (a shop's own goods keep to its days off; a group buy goes by its own times)
  const rests = offer.kind === "store" && state === "open" && isAway(away, now);
  const name = offer.kind === "store" ? t("shopGoods") : offer.title;
  return (
    <li data-came={came.has(offer.id) && offer.fresh > 0 ? "" : undefined}>
      <a class="wb-list" href={state === "draft" ? `${BASE}/my/t/${offer.id}/edit` : `${BASE}/my/t/${offer.id}`}>
        <span class="wb-list-pic" aria-hidden="true">
          {offer.photo ? <img src={photoUrl(offer.photo, true)} alt="" loading="lazy" decoding="async" /> : <IconBox />}
        </span>
        <span class="wb-list-words">
          <strong>{name}</strong>
          <span class="hint">
            <span class={state === "open" && !rests ? "mine-dot mine-on" : "mine-dot"} />
            {rests ? awayWords(away!, now) : offer.kind === "store" ? (state === "open" ? t("storeOpen") : stateWord(state)) : whenLine(offer, state)}
            {offer.weekly && state !== "closed" && (
              <>
                {DOT}
                <span class="whole">{t("weeklyTag")}</span>
              </>
            )}
          </span>
          <span class="hint">
            {state === "draft" || (!offer.orders && state !== "closed") ? t("wbGoodsN", { n: offer.goods }) : t(offer.unweighed ? "offerEstimate" : "offerRow", { n: offer.orders, m: money(offer.total) })}
            {offer.fresh > 0 && (
              <>
                {DOT}
                <strong class="fresh whole">{t("offerFresh", { n: offer.fresh })}</strong>
              </>
            )}
            {offer.issues > 0 && (
              <>
                {DOT}
                <strong class="fresh whole">{t("offerIssues", { n: offer.issues })}</strong>
              </>
            )}
          </span>
        </span>
        {!(edit && state !== "draft") && <IconNext />}
      </a>
      {edit && state !== "draft" && (
        <a class="wb-edit" href={`${BASE}/my/t/${offer.id}/edit`}>
          <IconEdit />
          <span class="hidden-words">{t("wbEditOf", { name })}</span>
        </a>
      )}
    </li>
  );
}

/** A group buy begun on this phone, or on the server, to go on with; else a new one. A local draft opens in the new-offer editor, a saved one has its own edit address. */
function draftOf(shop: MyShop): { href: string; begun: boolean } {
  const local = savedDraft(shop.slug);
  const draft = !local && shop.offers.find((offer) => offer.kind === "group" && offer.status === "draft");
  return { href: draft ? `${BASE}/my/t/${draft.id}/edit` : `${BASE}/my/new/${shop.slug}`, begun: !!local || !!draft };
}

type Way = "shelf" | "group" | "custom" | "book";
/** What a shop of each kind most likely sells by (T108): all of them can be had, these come first. */
const LIKELY: Record<ShopKind, readonly Way[]> = {
  kitchen: ["group", "shelf", "custom", "book"],
  bakery: ["shelf", "custom", "group", "book"],
  handmade: ["shelf", "custom", "group", "book"],
  care: ["shelf", "custom", "group", "book"],
  farm: ["shelf", "group", "book", "custom"],
  leader: ["group", "shelf", "custom", "book"],
  play: ["book", "shelf", "group", "custom"],
  salon: ["book", "shelf", "custom", "group"],
  other: ["shelf", "group", "custom", "book"],
};

/**
 * 几种卖法 (T108): every way a shop may take orders, a tile each, with what it's for; one that's on says so, and is the
 * way to change it. `first`: nothing's going yet, so all of them, the likely ones first (今天's first steps, and a shop
 * still waiting for the site's owner, which gets one ready meanwhile). Else its goods and group buys and what else is
 * on, as 商品 has them, with what it hasn't tried in a line under them.
 */
export function SellWays({ shop, first = false }: { shop: MyShop; first?: boolean }) {
  const at = `${BASE}/my/s/${shop.slug}`;
  const page = can(shop.rights, "page");
  const on = t(shop.status === "pending" ? "wayReady" : "wayOn");
  const shelf = shop.offers.find((offer) => offer.kind === "store");
  const group = draftOf(shop);
  const tiles: Record<Way, ComponentChildren> = {
    shelf: shelf ? (
      <WayTile key="shelf" way="shelf" href={`${BASE}/my/t/${shelf.id}/edit`} on={first && shelf.goods > 0} name={first ? "firstShelf" : "wbShelfAdd"} line={first && shelf.goods > 0 ? t(shop.status === "pending" ? "wayShelfReady" : "wayShelfHeld", { n: shelf.goods }) : t("wbShelfLine")} />
    ) : (
      <StoreWay key="shelf" slug={shop.slug} />
    ),
    group: <WayTile key="group" way="group" href={group.href} name={group.begun ? "resumeGroup" : first ? "firstGroup" : "editNew"} line={t("wbGroupLine")} />,
    custom: page && <WayTile key="custom" way="custom" href={`${at}/custom`} {...(shop.custom?.on ? ({ on: true, name: "wayCustomOn", line: on } as const) : ({ name: "wayCustom", line: t("wayCustomLine") } as const))} />,
    book: page && <WayTile key="book" way="book" href={`${at}/booking`} {...(shop.booking?.on ? ({ on: true, name: "wayBookOn", line: on } as const) : ({ name: "wayBook", line: t("wayBookLine") } as const))} />,
  };
  if (first)
    return (
      <>
        {/* (the list pasted on the 开店 page, before there was a shop: whichever is picked opens with it) */}
        {listWaits() && <p class="ways-list"><IconCopy size={16} />{t("pasteWays")}</p>}
        <div class="wb-ways">{LIKELY[shop.kind].map((way) => tiles[way])}</div>
      </>
    );
  const taken = (way: Way) => (way === "custom" ? shop.custom?.on : way === "book" ? shop.booking?.on : true);
  const more = page ? LIKELY[shop.kind].filter((way) => !taken(way)) : [];
  return (
    <>
      <div class="wb-ways">{(["group", "shelf", "custom", "book"] as const).filter(taken).map((way) => tiles[way])}</div>
      {more.length > 0 && (
        <p class="wb-ways-more">
          <span class="hint">{t("waysMore")}</span>
          {more.map((way) => (
            <a key={way} class="btn btn-quiet btn-sm" href={way === "custom" ? `${at}/custom` : `${at}/booking`}>
              {WAY_ICONS[way](18)}
              {t(way === "custom" ? "wayCustom" : "wayBook")}
            </a>
          ))}
        </p>
      )}
    </>
  );
}
const WAY_ICONS: Record<Way, (size?: number) => ComponentChildren> = {
  shelf: () => <IconBox />,
  group: () => <IconHourglass />,
  custom: (size = 22) => <IconMade size={size} />,
  book: (size = 22) => <IconCalendar size={size} />,
};
const WayTile = ({ way, href, on = false, name, line }: { way: Way; href: string; on?: boolean; name: Key; line: string }) => (
  <a class="wb-way" data-way={way} href={href}>
    <span class="wb-way-icon" aria-hidden="true">
      {WAY_ICONS[way]()}
    </span>
    <strong>{t(name)}</strong>
    <span class="hint">{line}</span>
    {on && (
      <span class="wb-way-on" aria-hidden="true">
        <IconCheck size={14} />
      </span>
    )}
  </a>
);

/** 推广商品 (MyTop.tsx): one of its goods at the front of home's first row, or under goods like it, for some days. */
export const TopWay = ({ slug }: { slug: string }) => (
  <a class="wb-way wb-way-wide" data-way="top" href={`${BASE}/my/s/${slug}/top`}>
    <span class="wb-way-icon" aria-hidden="true">
      <IconPodium />
    </span>
    <span class="wb-way-said">
      <strong>{t("wbTop")}</strong>
      <span class="hint">{t("wbTopLine")}</span>
    </span>
    <IconNext />
  </a>
);

/** Listing a shop's own goods, to order any day: made empty on the server, then filled in the editor. */
function StoreWay({ slug }: { slug: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  async function start() {
    setBusy(true);
    setProblem(null);
    try {
      const made = await startStore(slug);
      go(`${BASE}/my/t/${made.id}/edit`);
    } catch (e) {
      setProblem(e instanceof ApiFail && e.code === "network" ? "netDown" : "editErrFailed");
      setBusy(false);
    }
  }
  return (
    <button type="button" class="wb-way" data-way="shelf" disabled={busy} onClick={() => void start()}>
      <span class="wb-way-icon" aria-hidden="true">
        <IconPlus size={22} />
      </span>
      <strong>{t("firstShelf")}</strong>
      <span class="hint">{t("wbShelfLine")}</span>
      {problem && (
        <span class="problem" role="alert">
          {t(problem)}
        </span>
      )}
    </button>
  );
}
