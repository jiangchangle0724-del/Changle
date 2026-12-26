// 店铺 (T81), of 商家后台's places (Desk.tsx): the shop itself. Its face and the ways to send people to
// it; then everything about running it, by what it's about: its buyers (what they say, who they are,
// a coupon for them), its business (payments, the report, bookings), and the shop (its badges, its
// people); and what this phone does when an order comes. ?open=<one> opens that sheet at once.
import type { ComponentChildren, VNode } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { MyShop } from "../../api";
import { BASE } from "../../base";
import { giveLink } from "../../engine/give";
import { can, type Right } from "../../engine/helpers";
import { photoUrl } from "../api";
import { t, type Key } from "../i18n";
import { replaceAddress } from "../nav";
import { awayWords, brandStyle, CopyButton, IconCalendar, IconMoon, IconNext, IconPeople, IconStar, IconTongues, kindWord } from "./common";
import { useAwaySheet } from "./AwayBar";
import { IconMade } from "./CustomCard";
import { booksOnly, Columns, Desk, Face, isTaking, shutWord, useWide, type DeskAt } from "./Desk";
import { DingRow } from "./ding";
import { GiftSheet } from "./Gifts";
import { IconChart, IconChat, IconCoins, IconEye, IconLink, IconPalette, IconPoster, IconTicket } from "./icons-my";
import { ShopBadges } from "./MyBadges";
import { Rating } from "./Reviews";
import { MomentsButton, shopPost, useMoments } from "./MomentsDoor";
import { shopLink, ShopPoster } from "./ShopPoster";
import { QuestionsDesk, ReviewsDesk } from "./Talk";
import { XhsButton, XhsSheet } from "./XhsSheet";

const SHEETS = ["reviews", "questions", "gifts", "poster", "xhs"] as const;
type SheetName = (typeof SHEETS)[number];

export function MyShopTab() {
  // (a link to one of its sheets, from 今天 or the owner's list: opened once, the address its own again)
  const [asked] = useState(() => new URLSearchParams(location.search).get("open"));
  useEffect(() => {
    if (asked === null) return;
    const url = new URL(location.href);
    url.searchParams.delete("open");
    replaceAddress(url.pathname + url.search);
  }, []);
  return (
    <Desk at="shop" title={t("wbShop")}>
      {(desk) => <ShopAt key={desk.shop.slug} desk={desk} asked={SHEETS.find((name) => name === asked) ?? null} />}
    </Desk>
  );
}

/** A row of a part: where it goes, or what it opens. */
function Row({ icon, children, href, onClick, busy }: { icon: VNode; children: ComponentChildren; href?: string; onClick?: () => void; busy?: boolean }) {
  const inside = (
    <>
      {icon}
      {children}
      <IconNext size={16} />
    </>
  );
  return href ? (
    <a class="wb-row" href={href}>
      {inside}
    </a>
  ) : (
    <button type="button" class="wb-row" aria-busy={busy ? "true" : undefined} onClick={onClick}>
      {inside}
    </button>
  );
}

function Part({ word, children }: { word: Key; children: ComponentChildren }) {
  return (
    <section class="wb-part" aria-labelledby={`part-${word}`}>
      <h2 class="wb-part-title" id={`part-${word}`}>
        {t(word)}
      </h2>
      <div class="wb-rows">{children}</div>
    </section>
  );
}

function statusOf(shop: MyShop, now: number): { word: Key; on: boolean } {
  const shut = shutWord(shop);
  if (shut) return { word: shut, on: false };
  return isTaking(shop, now) || shop.booking?.on || shop.custom?.on ? { word: "wbTaking", on: true } : { word: "wbNotTaking", on: false };
}

function ShopAt({ desk, asked }: { desk: DeskAt; asked: SheetName | null }) {
  const { home, shop, now, owner, looking, load, say } = desk;
  const wide = useWide();
  const [sheet, setSheet] = useState<SheetName | null>(asked);
  const close = () => setSheet(null);
  const rest = useAwaySheet({ shop, now, say, load });
  const may = (right: Right) => can(shop.rights, right);
  // (a shop still asking has no page yet, and what it says is changed in the asking itself)
  // (帮人开店, T122: one the site's owner is getting ready for somebody is set up as an open one is, but nobody comes to it yet)
  const live = !!shop.give || (shop.status !== "pending" && (owner || !shop.application));
  const open = live && !shop.give;
  const at = `${BASE}/my/s/${shop.slug}`;
  const status = statusOf(shop, now);
  const moments = useMoments(() => shopPost(shop.slug), open && may("page"), say);
  // its face and its buyers; its business and its people
  const front = (
    <>
      <section class="wb-card" style={brandStyle(shop.look.color)}>
        <div class="wb-cover">{shop.look.cover && <img src={photoUrl(shop.look.cover, "m")} alt="" decoding="async" />}</div>
        <div class="wb-card-words">
          <Face shop={shop} />
          <h2 class="wb-card-name">{shop.name}</h2>
          <p class="hint">
            <span class={status.on ? "mine-dot mine-on" : "mine-dot"} />
            {t(status.word)} · {kindWord(shop.kind)}
          </p>
          {may("talk") && shop.reviews.count > 0 && <Rating stars={shop.reviews.stars} count={shop.reviews.count} />}
          {live && may("page") && !shop.dressed && <p class="hint">{t("firstDressLine")}</p>}
        </div>
        {/* what its page is: looked at, and dressed up; then the ways to send people to it */}
        {live && (
          <div class="row">
            <a class="btn btn-quiet grow" href={shop.give ? `${giveLink(shop.slug, shop.give.key)}&own` : `${BASE}/s/${shop.slug}`}>
              <IconEye />
              {t("shopViewPublic")}
            </a>
            {may("page") && (
              <a class="btn btn-quiet grow" href={at}>
                <IconPalette />
                {t("shopEditTitle")}
              </a>
            )}
          </div>
        )}
        {open && (
          <div class="acts">
            {may("page") && <MomentsButton busy={moments.coming} onClick={moments.show} />}
            {may("page") && (
              <button type="button" class="act" onClick={() => setSheet("poster")}>
                <IconPoster />
                <span>{t("shopPoster")}</span>
              </button>
            )}
            {may("page") && <XhsButton onClick={() => setSheet("xhs")} />}
            <CopyButton text={shopLink(shop.slug)} label={t("copyLink")} icon={<IconLink />} />
          </div>
        )}
      </section>

      {open && (may("talk") || may("customers")) && (
        <Part word="wbBuyers">
          {may("talk") && (
            <Row icon={<IconStar filled={false} />} onClick={() => setSheet("reviews")}>
              <span>{shop.reviews.waiting ? t("deskTileWaiting", { n: shop.reviews.waiting }) : t("deskTile")}</span>
            </Row>
          )}
          {may("talk") && (
            <Row icon={<IconChat />} onClick={() => setSheet("questions")}>
              <span>{shop.questions.waiting ? t("askTileWaiting", { n: shop.questions.waiting }) : t("askTile")}</span>
            </Row>
          )}
          {may("customers") && (
            <Row icon={<IconPeople />} href={`${at}/customers`}>
              <span>{t("custTile")}</span>
            </Row>
          )}
          {/* (a coupon is for goods) */}
          {may("customers") && shop.status === "live" && !booksOnly(shop) && (
            <Row icon={<IconTicket />} onClick={() => setSheet("gifts")}>
              <span>{t("giftTile")}</span>
            </Row>
          )}
        </Part>
      )}
    </>
  );
  const back = (
    <>
      {live && (may("handle") || may("numbers") || may("page")) && (
        <Part word="wbBusiness">
          {open && may("handle") && (
            <Row icon={<IconCoins />} href={`${at}/pay`}>
              <span>{shop.pulse.todo.pay ? t("reconTileWaiting", { n: shop.pulse.todo.pay }) : t("reconTile")}</span>
            </Row>
          )}
          {open && may("numbers") && (
            <Row icon={<IconChart />} href={`${at}/report`}>
              <span>{t("reportTile")}</span>
            </Row>
          )}
          {/* 休息几天 (T112) */}
          {may("page") && shop.status === "live" && (
            <Row icon={<IconMoon size={20} />} busy={rest.coming} onClick={() => rest.show()}>
              <span>{shop.away ? awayWords(shop.away, now) : t("awayTitle")}</span>
            </Row>
          )}
          {/* 在线预约 (T80): what can be booked at it */}
          {may("page") && (
            <Row icon={<IconCalendar size={20} />} href={`${at}/booking`}>
              <span>{t(shop.booking ? "doorSet" : "doorTile")}</span>
            </Row>
          )}
          {/* 定制 (T83): what it's been asked to make; where it never said what it makes, the way to say so */}
          {(shop.custom || may("page")) && (
            <Row icon={<IconMade size={20} />} href={shop.custom ? `${at}/customs` : `${at}/custom`}>
              <span>{shop.custom?.fresh ? t("madeTileFresh", { n: shop.custom.fresh }) : t(shop.custom ? "madeDoor" : "madeTile")}</span>
            </Row>
          )}
        </Part>
      )}

      {live && (shop.badges || may("people") || may("page") || may("goods")) && (
        <Part word="wbTheShop">
          <ShopBadges shop={shop} owner={owner} quiet={false} />
          {/* 中英对照 (T82): what the shop wrote, and how it reads in the other language */}
          {(may("page") || may("goods")) && (
            <Row icon={<IconTongues size={20} />} href={`${at}/words`}>
              <span>{t("wordsTitle")}</span>
            </Row>
          )}
          {open && may("people") && (
            <Row icon={<IconPeople />} href={`${at}?helpers=1`}>
              <span>{t("helpersTitle")}</span>
            </Row>
          )}
        </Part>
      )}

      {!looking && (
        <section class="wb-part" aria-labelledby="wb-phone">
          <h2 class="wb-part-title" id="wb-phone">
            {t(wide ? "wbDevice" : "wbPhone")}
          </h2>
          {open && may("handle") && <DingRow books={booksOnly(shop)} mornings say={say} />}
          <p class="hint">{t("signedInAs", { name: home.me.name, email: home.me.email })}</p>
        </section>
      )}
    </>
  );
  return (
    <>
      {wide ? <Columns main={front} side={back} /> : [front, back]}
      {rest.sheet}
      {moments.sheet}
      {sheet === "xhs" && <XhsSheet slug={shop.slug} onClose={close} />}
      {sheet === "poster" && <ShopPoster slug={shop.slug} name={shop.name} onClose={close} />}
      {sheet === "gifts" && may("customers") && <GiftSheet slug={shop.slug} name={shop.name} onClose={close} />}
      {sheet === "questions" && may("talk") && <QuestionsDesk slug={shop.slug} name={shop.name} onClose={close} onChange={() => void load()} />}
      {sheet === "reviews" && may("talk") && <ReviewsDesk slug={shop.slug} name={shop.name} owner={owner} onClose={close} onChange={() => void load()} />}
    </>
  );
}
