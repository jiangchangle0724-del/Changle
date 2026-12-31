// 推广战报 (T183), on 今天: what came of what the shop promoted (热门 15, 类似商品: src/engine/top.ts), yesterday's as a whole or
// today's so far, and the way to put it there again. With nothing there for two weeks, that home has room, once a fortnight
// on a phone. Asked for once the page is drawn, by a script of its own (Today.tsx).
import { useEffect, useState } from "preact/hooks";
import type { PromoNews } from "../../api";
import { BASE } from "../../base";
import { dayAfter } from "../../engine/time";
import { getPromoNews, photoUrl } from "../api";
import { slotDayWords, t } from "../i18n";
import { useToday } from "./clock";
import { IconNext, useLang } from "./common";
import { signOf } from "./standin";

const ASKED = "tuan.promo.asked";
const ASK_AGAIN = 14;
/** The day each shop was last told there's room, and it said not now. */
function askedOn(slug: string): string {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(ASKED) ?? "{}");
    const day = kept && typeof kept === "object" ? (kept as Record<string, unknown>)[slug] : "";
    return typeof day === "string" ? day : "";
  } catch {
    return "";
  }
}
function notNow(slug: string, today: string): void {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(ASKED) ?? "{}");
    localStorage.setItem(ASKED, JSON.stringify({ ...(kept && typeof kept === "object" ? kept : {}), [slug]: today }));
  } catch {
    // (a phone that keeps nothing asks again)
  }
}

export function PromoNews({ slug }: { slug: string }) {
  useLang();
  const [news, setNews] = useState<PromoNews | null>(() => getPromoNews.kept(slug));
  const [quiet, setQuiet] = useState(false);
  const day = useToday();
  useEffect(() => {
    // (without it the page is whole: nothing's said of it)
    getPromoNews(slug).then(setNews, () => undefined);
  }, [day]);
  if (!news) return null;
  const page = (at: string, good = "") => `${BASE}/my/s/${slug}/top${at === "near" || good ? "?" : ""}${[at === "near" && "at=near", good && `good=${good}`].filter(Boolean).join("&")}`;
  if (news.goods.length)
    return (
      <section class="wb-part" aria-labelledby="wb-promo">
        <h2 class="wb-part-title" id="wb-promo">
          {t("pnTitle")}
          <a class="wb-all" href={page("home")}>
            {t("pnMore")}
            <IconNext size={16} />
          </a>
        </h2>
        <ul class="wb-lists">
          {news.goods.slice(0, 4).map((one) => {
            const over = one.until < news.today;
            return (
              <li key={`${one.place} ${one.offerId} ${one.name}`}>
                <a class="wb-list" href={page(one.place, over ? one.itemId : "")}>
                  <span class="wb-list-pic" aria-hidden="true">
                    {one.photo ? <img src={photoUrl(one.photo, true)} alt="" loading="lazy" decoding="async" /> : signOf(one.name)}
                  </span>
                  <span class="wb-list-words">
                    <strong>{one.name}</strong>
                    <span class="hint">
                      {t(one.whole ? "pnYesterday" : "pnToday")} · {t(one.place === "near" ? "pnNear" : "pnHome")}
                    </span>
                    <strong class="promo-numbers">{t("pnNumbers", { seen: one.seen, opened: one.opened, sold: one.sold })}</strong>
                    <span class={over ? "fresh" : "hint"}>{over ? t("pnAgain") : t("pnUntil", { day: slotDayWords(one.until, news.today).date })}</span>
                  </span>
                  <IconNext />
                </a>
              </li>
            );
          })}
        </ul>
        {news.sample && <p class="hint">{t("pnSample")}</p>}
      </section>
    );
  const asked = askedOn(slug);
  if (!news.left || quiet || (asked && news.today < dayAfter(asked, ASK_AGAIN))) return null;
  return (
    <section class="panel">
      <h2>{t("pnRoom")}</h2>
      <p class="hint">{t("pnRoomLine", { n: news.left })}</p>
      <div class="row">
        <a class="btn btn-primary btn-sm" href={page("home")}>
          {t("pnRoomGo")}
        </a>
        <button
          type="button"
          class="btn btn-quiet btn-sm"
          onClick={() => {
            notNow(slug, news.today);
            setQuiet(true);
          }}
        >
          {t("pnRoomNo")}
        </button>
      </div>
    </section>
  );
}
