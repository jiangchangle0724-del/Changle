// 商品 (T81), of 商家后台's places (Desk.tsx): what the shop sells. The ways to sell, first (Lists.tsx SellWays): its own
// goods, ordered any day, and a group buy that closes at a time; 定制 and 预约 for one that hasn't tried them. Then every list it has, by how it
// stands (taking orders, to open, drafts, over), each the way to its orders and to its goods; and
// what's running low (库存, T126: a tap puts more of it there) and what sells best.
import type { MyOffer } from "../../api";
import { can } from "../../engine/helpers";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t, type Key } from "../i18n";
import { replaceAddress } from "../nav";
import { IconNext, IconPhoto } from "./common";
import { IconBox, IconCoins } from "./icons-my";
import { Columns, Desk, useWide, type DeskAt } from "./Desk";
import { offerState } from "./My";
import { OfferRow, SellWays, TopWay } from "./Lists";
import { useSoon } from "./soon";
import { useCosts } from "./Earned";
import { LowRows, useStock } from "./StockBar";

/** Those that are over are folded away once there are more than this many. */
const OVER_SHOWN = 2;

export function MyGoods() {
  // (sent here to add photos, from 推上首页 with nothing it can put there: opened once, the address its own again)
  const [asked] = useState(() => new URLSearchParams(location.search).get("open"));
  useEffect(() => {
    if (asked === null) return;
    const url = new URL(location.href);
    url.searchParams.delete("open");
    replaceAddress(url.pathname + url.search);
  }, []);
  return (
    <Desk at="goods" title={t("wbGoods")}>
      {(desk) => <GoodsAt key={desk.shop.slug} desk={desk} asked={asked === "pictures"} />}
    </Desk>
  );
}

function GoodsAt({ desk: { shop, now, came, looking, say, load }, asked }: { desk: DeskAt; /** for the photos to add */ asked: boolean }) {
  const wide = useWide();
  const stock = useStock({ shop, looking, say, load });
  const costs = useCosts({ likely: false, say, onSaved: () => undefined });
  // 一次加好照片 (T132): the goods that have none, while there are any
  const bare = !looking && can(shop.rights, "goods") ? (shop.bare ?? 0) : 0;
  const pictures = useSoon(() => import("./PictureSheet"), bare > 0);
  const [adding, setAdding] = useState<typeof import("./PictureSheet") | null>(null);
  const addPictures = () => pictures.get(setAdding, () => say(t("netDown")));
  useEffect(() => {
    if (asked && bare > 0) addPictures();
  }, []);
  const shelf = shop.offers.find((offer) => offer.kind === "store");
  const groups = shop.offers.filter((offer) => offer !== shelf);
  /** It sells by no way yet (a shelf begun with nothing on it is none). */
  const none = !groups.length && (!shelf || (shelf.status === "draft" && !shelf.goods)) && !shop.custom?.on && !shop.booking?.on;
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
      {/* (nothing yet: every way to sell, as 今天 has them) */}
      {!looking && <SellWays shop={shop} first={none} />}
      {/* 推广商品 (MyTop.tsx): once there's something to sell; at an example shop, how it works */}
      {(looking || (shop.status !== "pending" && can(shop.rights, "goods"))) && shop.offers.some((offer) => offerState(offer, now) === "open") && <TopWay slug={shop.slug} />}
      {bare > 0 && <Chore icon={<IconPhoto />} title={t("picWay", { n: bare })} line={t("picWayLine")} onClick={addPictures} busy={pictures.coming} />}
      {shelf && !none && (
        <section class="wb-part" aria-labelledby="wb-shelf">
          <h2 class="wb-part-title" id="wb-shelf">
            {t("firstShelf")}
          </h2>
          {list([shelf])}
          {stock.may && shelf.goods > 0 && <Chore icon={<IconBox />} title={t("stockTitle")} line={t("stockWay")} onClick={() => stock.show(shelf.id)} busy={stock.coming} />}
          {/* 成本 (T151): what it leaves is in 销售报表 */}
          {!looking && can(shop.rights, "numbers") && shelf.goods > 0 && <Chore icon={<IconCoins />} title={t("costWay")} line={t("costWayLine")} onClick={() => costs.show(shelf.id)} busy={costs.coming} />}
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
      {costs.sheet}
      {adding && (
        <adding.PictureSheet
          slug={shop.slug}
          onClose={() => setAdding(null)}
          onSaved={(n) => {
            setAdding(null);
            say(t("picSaved", { n }));
            void load();
          }}
        />
      )}
    </>
  );
}

/** What's done to all of a shop's goods in one place, a card of its own: 库存, what's there now of each; 加照片, for those without. */
function Chore({ icon, title, line, onClick, busy }: { icon: ComponentChildren; title: string; line: string; onClick: () => void; busy: boolean }) {
  return (
    <button type="button" class="wb-row wb-chore" aria-busy={busy ? "true" : undefined} onClick={onClick}>
      {icon}
      <span>
        {title}
        <span class="hint">{line}</span>
      </span>
      <IconNext size={16} />
    </button>
  );
}
