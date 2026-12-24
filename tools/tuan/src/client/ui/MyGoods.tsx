// 商品 (T81), of 商家后台's places (Desk.tsx): what the shop sells. The ways to sell, first (Lists.tsx SellWays): its own
// goods, ordered any day, and a group buy that closes at a time; 定制 and 预约 for one that hasn't tried them. Then every list it has, by how it
// stands (taking orders, to open, drafts, over), each the way to its orders and to its goods; and
// what's running low (库存, T126: a tap puts more of it there) and what sells best.
import type { MyOffer } from "../../api";
import { can } from "../../engine/helpers";
import { t, type Key } from "../i18n";
import { IconNext } from "./common";
import { IconBox } from "./icons-my";
import { Columns, Desk, useWide, type DeskAt } from "./Desk";
import { offerState } from "./My";
import { OfferRow, SellWays, TopWay } from "./Lists";
import { LowRows, useStock } from "./StockBar";

/** Those that are over are folded away once there are more than this many. */
const OVER_SHOWN = 2;

export function MyGoods() {
  return (
    <Desk at="goods" title={t("wbGoods")}>
      {(desk) => <GoodsAt key={desk.shop.slug} desk={desk} />}
    </Desk>
  );
}

function GoodsAt({ desk: { shop, now, came, looking, say, load } }: { desk: DeskAt }) {
  const wide = useWide();
  const stock = useStock({ shop, looking, say, load });
  const shelf = shop.offers.find((offer) => offer.kind === "store");
  const groups = shop.offers.filter((offer) => offer !== shelf);
  const by = (state: ReturnType<typeof offerState>) => groups.filter((offer) => offerState(offer, now) === state);
  const over = by("closed");
  const list = (offers: MyOffer[]) => (
    <ul class="wb-lists">
      {offers.map((offer) => (
        <OfferRow key={offer.id} offer={offer} now={now} came={came} away={shop.away} edit={!looking} />
      ))}
    </ul>
  );
  const parts: { word: Key; offers: MyOffer[] }[] = [
    { word: "stateOpen", offers: by("open") },
    { word: "stateSoon", offers: by("soon") },
    { word: "stateDraft", offers: by("draft") },
  ];
  const { low, best } = shop.pulse;
  const lists = (
    <>
      {!looking && <SellWays shop={shop} />}
      {/* 推上首页 (MyTop.tsx): once there's something to sell */}
      {!looking && shop.status !== "pending" && can(shop.rights, "goods") && shop.offers.some((offer) => offerState(offer, now) === "open") && <TopWay slug={shop.slug} />}
      {shelf && (
        <section class="wb-part" aria-labelledby="wb-shelf">
          <h2 class="wb-part-title" id="wb-shelf">
            {t("firstShelf")}
          </h2>
          {list([shelf])}
          {stock.may && shelf.goods > 0 && <StockWay onClick={() => stock.show(shelf.id)} busy={stock.coming} />}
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
          <div class="wb-rows">
            <LowRows low={low} stock={stock} />
          </div>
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
  return (
    <>
      {wide && (low.length > 0 || best.length > 0) ? <Columns main={lists} side={numbers} /> : [lists, numbers]}
      {stock.sheet}
    </>
  );
}

/** 库存: what's there now of all the shop sells any day, counted in one place. */
function StockWay({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <button type="button" class="wb-row wb-stock" aria-busy={busy ? "true" : undefined} onClick={onClick}>
      <IconBox />
      <span>
        {t("stockTitle")}
        <span class="hint">{t("stockWay")}</span>
      </span>
      <IconNext size={16} />
    </button>
  );
}
