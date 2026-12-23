// 商品 (T81), of 商家后台's places (Desk.tsx): what the shop sells. The two ways to sell, first: its own
// goods, ordered any day, and a group buy that closes at a time. Then every list it has, by how it
// stands (taking orders, to open, drafts, over), each the way to its orders and to its goods; and
// what's running low and what sells best.
import type { MyOffer } from "../../api";
import { BASE } from "../../base";
import { can } from "../../engine/helpers";
import { savedDraft } from "../api";
import { amountOf, t, type Key } from "../i18n";
import { Columns, Desk, useWide, type DeskAt } from "./Desk";
import { IconBox, IconHourglass, IconPodium } from "./icons-my";
import { offerState } from "./My";
import { OfferRow, StoreWay } from "./Lists";

/** Those that are over are folded away once there are more than this many. */
const OVER_SHOWN = 2;

export function MyGoods() {
  return (
    <Desk at="goods" title={t("wbGoods")}>
      {(desk) => <GoodsAt key={desk.shop.slug} desk={desk} />}
    </Desk>
  );
}

function GoodsAt({ desk: { shop, now, came, looking } }: { desk: DeskAt }) {
  const wide = useWide();
  const shelf = shop.offers.find((offer) => offer.kind === "store");
  const groups = shop.offers.filter((offer) => offer !== shelf);
  const by = (state: ReturnType<typeof offerState>) => groups.filter((offer) => offerState(offer, now) === state);
  const over = by("closed");
  const asking = shop.status === "pending";
  const list = (offers: MyOffer[]) => (
    <ul class="wb-lists">
      {offers.map((offer) => (
        <OfferRow key={offer.id} offer={offer} now={now} came={came} edit={!looking} />
      ))}
    </ul>
  );
  const parts: { word: Key; offers: MyOffer[] }[] = [
    { word: "stateOpen", offers: by("open") },
    { word: "stateSoon", offers: by("soon") },
    { word: "stateDraft", offers: by("draft") },
  ];
  const { low, best } = can(shop.rights, "numbers") ? shop.pulse : { low: [], best: [] };
  const lists = (
    <>
      {!looking && (
        <div class="wb-ways">
          <a class="wb-way" data-way="group" href={`${BASE}/my/new/${shop.slug}`}>
            <span class="wb-way-icon" aria-hidden="true">
              <IconHourglass />
            </span>
            <strong>{t(savedDraft(shop.slug) ? "resumeGroup" : "editNew")}</strong>
            <span class="hint">{t("wbGroupLine")}</span>
          </a>
          {shelf ? (
            <a class="wb-way" data-way="shelf" href={`${BASE}/my/t/${shelf.id}/edit`}>
              <span class="wb-way-icon" aria-hidden="true">
                <IconBox />
              </span>
              <strong>{t("wbShelfAdd")}</strong>
              <span class="hint">{t("wbShelfLine")}</span>
            </a>
          ) : (
            !asking && <StoreWay slug={shop.slug} />
          )}
          {/* 推上热门 (MyTop.tsx): once there's something to sell */}
          {!asking && shop.offers.some((offer) => offerState(offer, now) === "open") && can(shop.rights, "goods") && (
            <a class="wb-way wb-way-wide" data-way="top" href={`${BASE}/my/s/${shop.slug}/top`}>
              <span class="wb-way-icon" aria-hidden="true">
                <IconPodium />
              </span>
              <span class="wb-way-said">
                <strong>{t("wbTop")}</strong>
                <span class="hint">{t("wbTopLine")}</span>
              </span>
            </a>
          )}
        </div>
      )}
      {shelf && (
        <section class="wb-part" aria-labelledby="wb-shelf">
          <h2 class="wb-part-title" id="wb-shelf">
            {t("firstShelf")}
          </h2>
          {list([shelf])}
        </section>
      )}
      {parts.map(
        ({ word, offers }) =>
          offers.length > 0 && (
            <section key={word} class="wb-part" aria-labelledby={`part-${word}`}>
              <h2 class="wb-part-title" id={`part-${word}`}>
                {t(word)} <span class="wb-part-n">{offers.length}</span>
              </h2>
              {list(offers)}
            </section>
          ),
      )}
      {over.length > 0 && (
        <section class="wb-part" aria-labelledby="wb-over">
          <h2 class="wb-part-title" id="wb-over">
            {t("stateClosed")} <span class="wb-part-n">{over.length}</span>
          </h2>
          {list(over.slice(0, OVER_SHOWN))}
          {over.length > OVER_SHOWN && (
            <details class="wb-more">
              <summary>{t("wbOverMore", { n: over.length - OVER_SHOWN })}</summary>
              {list(over.slice(OVER_SHOWN))}
            </details>
          )}
        </section>
      )}
      {!shelf && !groups.length && <p class="hint">{t("noOffers")}</p>}
    </>
  );
  const numbers = (
    <>
      {low.length > 0 && (
        <section class="wb-part" aria-labelledby="wb-low">
          <h2 class="wb-part-title" id="wb-low">
            {t("pulseLow")}
          </h2>
          <ul class="wb-facts">
            {low.map((good) => (
              <li key={good.name}>
                <span>{good.name}</span>
                <strong class={good.out ? "wb-row-out" : "wb-row-low"}>{good.out ? t("soldOut") : t("left", { n: amountOf(good.unit, good.left) })}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
      {best.length > 0 && (
        <section class="wb-part" aria-labelledby="wb-best">
          <h2 class="wb-part-title" id="wb-best">
            {t("pulseBest")}
          </h2>
          <ol class="wb-facts wb-ranked">
            {best.map((good) => (
              <li key={good.name}>
                <span>{good.name}</span>
                <span class="hint">{t("pulseOrders", { n: good.orders })}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
  return <>{wide && (low.length > 0 || best.length > 0) ? <Columns main={lists} side={numbers} /> : [lists, numbers]}</>;
}
