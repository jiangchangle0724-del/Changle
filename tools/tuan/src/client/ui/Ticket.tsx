// 取货票, whole (T78): an order as the slip its shop's page promised (Slip.tsx). Its head in the shop's
// color; the day on the stub, the time, the place; and under the tear, what's shown at the pickup point:
// its QR code and its number, its foot cut like a receipt's. The same ticket from the moment it's placed,
// when it comes out as if printed, until it's in its buyer's hands and stamped 已取货. On 我的 and in the cart (T113),
// the orders still to come are the same ticket, smaller, each the way to its own (MineTicket).
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { MineCard, OrderPage } from "../../api";
import { BASE } from "../../base";
import { mapUrl, whereTo } from "../../engine/place";
import { vancouverDay } from "../../engine/time";
import { fetched } from "../again";
import { photoUrl } from "../api";
import { orderGoing } from "../going";
import { clockSpan, dayText, inWeChat, type Key, pickupStage, slotDayWords, t } from "../i18n";
import { nowish } from "../now";
import { Copyable, CopyButton, IconCalendar, IconNext, IconPin, IconTalk, Lines, brandStyle, initial, money, svg } from "./common";
import { QR_OPTIONS, qrPath } from "./qr";
import { IconParcel, IconVan } from "./Slip";

type How = "pickup" | "delivery" | "post";
type Booked = { at: number; end: number } | null | undefined;

/** On the stub: the day booked, else how it comes (a pin, a van, a parcel). */
function Stub({ slot, how, now }: { slot: Booked; how: How; now: number }) {
  if (!slot) return <span class="ticket-day">{how === "pickup" ? <IconPin size={26} /> : how === "post" ? <IconParcel size={26} /> : <IconVan size={26} />}</span>;
  return <StubDay day={vancouverDay(slot.at)} now={now} />;
}
/** A day on a ticket's stub: 今天, 明天 or its weekday (a long word, Tomorrow, smaller), over its date. */
export function StubDay({ day, now }: { day: string; now: number }) {
  const { top, date } = slotDayWords(day, vancouverDay(now));
  return (
    <span class="ticket-day">
      <strong data-long={top.length > 5 ? "" : undefined}>{top}</strong>
      <span>{date}</span>
    </span>
  );
}

const span = (slot: NonNullable<Booked>): string => clockSpan(slot.at, slot.end);

/** Whose it is: the shop's logo (or its first character) on its color, its name; `end`, at the other end. */
export function TicketHead({ name, logo, end }: { name: string; logo?: string | null; end?: ComponentChildren }) {
  return (
    <>
      <span class="store-logo ticket-logo" aria-hidden="true">
        {logo ? <img src={photoUrl(logo, true)} alt="" decoding="async" /> : initial(name)}
      </span>
      <strong class="ticket-shop">{name}</strong>
      {end}
    </>
  );
}

/** What became of it, stamped over the ticket: 已取货 with its day, 已取消. */
export function Stamp({ word, at, bad = false }: { word: string; at?: number | null; bad?: boolean }) {
  return (
    <span class={bad ? "ticket-stamp ticket-stamp-bad" : "ticket-stamp"}>
      <strong>{word}</strong>
      {at ? <span>{dayText(at)}</span> : null}
    </span>
  );
}

/** An order's ticket on its own page. `fresh`: just placed, so it's printed as it's looked at; `children`: under its code (我到了). */
export function Ticket({ page, fresh, children }: { page: OrderPage; fresh: boolean; children?: ComponentChildren }) {
  const { order, offer, shop, point, rule } = page;
  const how: How = order.how === "pickup" ? "pickup" : rule?.kind === "post" ? "post" : "delivery";
  const gone = order.status === "cancelled";
  const got = !gone && order.picked && (how !== "post" || !!order.receivedAt);
  const toShow = how === "pickup" && !gone && !order.picked;
  const { slot } = order;
  // (no time booked: the hours its shop wrote; for a pickup with neither, that it's to be asked)
  const hours = how === "pickup" ? point?.hours || t("askTimes") : how === "delivery" ? (rule?.hours ?? "") : "";
  const place = how === "pickup" ? `${t("pickup")} · ${point?.name ?? ""}` : `${t(how)} · ${rule?.label ?? ""}`;
  const address = how === "pickup" ? point?.address : order.address;
  // (a person placed it, so it's printed: a script's picture of the page needn't wait for it)
  const [printing] = useState(() => fresh && !gone && !navigator.webdriver);
  return (
    <div class="ticket-out" data-new={printing ? "" : undefined}>
      <section class={`ticket${gone || got ? " ticket-over" : ""}`} style={brandStyle(shop.color ?? "amber")} aria-label={t("ticketLabel", { code: order.code })}>
        <div class="ticket-top">
          <a class="ticket-head" href={`${BASE}/s/${shop.slug}`}>
            <TicketHead name={shop.name} logo={shop.logo} end={!gone && <span class="ticket-seq">{t("seq", { n: order.seq })}</span>} />
          </a>
          <div class="ticket-when">
            <Stub slot={slot} how={how} now={page.now} />
            <div class="ticket-facts fact">
              {slot ? <strong class="ticket-time order-time">{span(slot)}</strong> : hours && <strong class="ticket-time">{hours}</strong>}
              <h2 class="ticket-place">{place}</h2>
              {address && <Lines text={address} class="ticket-address" />}
            </div>
          </div>
          <Door door={page.door} place={whereTo(page.door, point?.address)} soon="doorSoon" />
          {toShow && offer.arrived?.note && <Lines text={offer.arrived.note} class="ticket-note" />}
          {order.track && (
            <div class="ticket-track fact">
              <h3>{t("trackLabel")}</h3>
              <Copyable text={order.track} label={t("trackCopy")} />
            </div>
          )}
        </div>
        <div class="ticket-foot">
          {toShow && (
            <>
              <h2 class="ticket-show" id="pickup-heading" tabIndex={-1}>
                {t("showAtPickup")}
              </h2>
              <QrCode text={`${location.origin}${BASE}/my/t/${offer.id}?pick=${order.code}`} label={t("pickupCodeTitle")} />
            </>
          )}
          <strong class="code ticket-code">{order.code}</strong>
          {toShow && <p class="hint ticket-hint">{t("pickupCodeLine")}</p>}
          {children}
          <p class="ticket-who">
            {order.name} · ···· {order.tail}
            {order.wechat ? ` · ${order.wechat}` : ""}
          </p>
          {order.note && <Lines text={order.note} class="ticket-who" />}
          {got && <Stamp word={t(how === "pickup" ? "stampPicked" : "stampGot")} at={order.receivedAt ?? order.pickedAt} />}
          {gone && <Stamp word={t("statusCancelled")} bad />}
        </div>
      </section>
    </div>
  );
}

/** The map with a place on it, in the phone's map app or the browser. */
const Directions = ({ place, small }: { place: string; small?: boolean }) => (
  <a class={small ? "btn btn-quiet btn-sm" : "btn btn-quiet"} href={mapUrl(place)} target="_blank" rel="noopener noreferrer">
    <IconPin size={18} />
    {t("directions")}
  </a>
);

/**
 * 门牌 (T111), on a ticket: where exactly, for whoever the shop said yes to, to copy or to go to; until it has, that it
 * comes (`soon`). Nothing where the shop gave none, or it's over.
 */
export function Door({ door, place, soon }: { door: string | undefined; /** what a map can be asked for, or "" */ place: string; soon: Key }) {
  if (door === undefined) return null;
  if (!door)
    return (
      <p class="ticket-door ticket-door-soon">
        <IconPin size={16} />
        {t(soon)}
      </p>
    );
  return (
    <div class="ticket-door fact">
      <h3>{t("doorLabel")}</h3>
      <Lines text={door} />
      <div class="ticket-door-acts">
        <CopyButton text={door} label={t("doorCopy")} short />
        {place && <Directions place={place} small />}
      </div>
    </div>
  );
}

/**
 * 怎么去、加到日历 (T110), under a ticket still to be used: the map, where its place is an address, and its time on the
 * phone's calendar (WeChat's own browser can't take a calendar file). `bell`: being told as it moves (push.tsx, T159), first.
 * `children`: another button beside them (订单留言, T144). None of them: nothing.
 */
export function ThereAndThen({ place, ics, bell, children }: { /** what a map can be asked for; "" for none, or where its 门牌 leads there */ place: string; ics: string | null; bell?: ComponentChildren; children?: ComponentChildren }) {
  const then = ics !== null && !inWeChat();
  const n = [place, then, bell, children].filter(Boolean).length;
  if (!n) return null;
  return (
    <div class="book-acts" data-n={n}>
      {bell}
      {then && (
        <a class="btn btn-quiet" href={ics}>
          <IconCalendar />
          {t("opensCalendar")}
        </a>
      )}
      {place && <Directions place={place} />}
      {children}
    </div>
  );
}

/** Doors on the road before a home, drawn one by one up to so many: more are only the road. */
const DOORS_SHOWN = 8;
/**
 * 送货路线 (T115), as whoever waits sees it: the road from the shop to their door, a dot for every door before it, and the van
 * between the last one it's been to and the next. It moves on as they're done.
 */
export function Road({ gone, ahead }: { gone: number; ahead: number }) {
  const doors = gone + ahead;
  // (the shop is 0, theirs is 1; the van is half way to the door it's going to)
  const spot = (at: number) => at / (doors + 1);
  return (
    <div class="road" aria-hidden="true">
      <div class="road-way">
        <span class="road-line" />
        <span class="road-gone" style={{ "--at": spot(gone + 0.5) }} />
        {doors <= DOORS_SHOWN && Array.from({ length: doors }, (_, at) => <span key={at} class={at < gone ? "road-door road-door-done" : "road-door"} style={{ "--at": spot(at + 1) }} />)}
        <span class="road-lane" style={{ "--at": spot(gone + 0.5) }}>
          <span class="road-van">
            <IconVan size={22} />
          </span>
        </span>
      </div>
      <span class="road-home">
        <IconDoor />
      </span>
    </div>
  );
}
/** A front door. */
const IconDoor = () => svg(20, <path d="M4.500 11L12 4.500l7.500 6.500M6.500 9.500V19.500h11V9.500M10.500 19.500v-5h3v5" />, 2.2);

export type Stage = "cancelled" | "going" | "review" | "done";
export const stageOf = (card: MineCard): Stage => (card.status === "cancelled" ? "cancelled" : orderGoing(card) ? "going" : card.mayReview ? "review" : "done");

/** Where an order stands, in a word, as its buyer would put it. */
export function standing(card: MineCard): string {
  if (card.run && !card.picked) return card.run.ahead ? t("cardOut", { n: card.run.ahead }) : t("stageNext");
  const stage = stageOf(card);
  if (stage === "cancelled") return t("statusCancelled");
  if (stage === "review") return t("stateReview");
  if (stage === "done") return t("stateDone");
  if (card.how === "pickup") return t(pickupStage(card.status, card.arrived));
  if (card.status === "new") return t("stateNew");
  return t(card.how === "post" ? "statePost" : "stateDelivery");
}

/** The orders still to come: what can be picked up now first, then the soonest booked, then the latest placed. */
export const toCome = (cards: readonly MineCard[]): MineCard[] =>
  cards
    .filter((card) => stageOf(card) === "going")
    .sort((a, b) => Number(!!b.run) - Number(!!a.run) || Number(b.arrived) - Number(a.arrived) || (a.slot?.at ?? Infinity) - (b.slot?.at ?? Infinity) || b.createdAt - a.createdAt);

/** An order still to come, on 我的 and in the cart: the same ticket, one line high, the way to its own page. */
export function MineTicket({ card, now = nowish() }: { card: MineCard; now?: number }) {
  const what = [card.slot ? span(card.slot) : "", card.place].filter(Boolean).join(" · ");
  return (
    <a class="ticket mine-ticket" style={brandStyle(card.shop.color)} href={`${BASE}/o/${card.code}`}>
      <Stub slot={card.slot} how={card.how} now={now} />
      <span class="mine-ticket-words">
        <span class="mine-ticket-top">
          <strong class="mine-ticket-shop">{card.shop.name}</strong>
          <span class="mine-ticket-due">{money(card.due)}</span>
        </span>
        <span class="mine-ticket-what">{what || (card.store ? t("shopGoods") : card.title)}</span>
        <span class="mine-ticket-end">
          {/* (订单留言, T144: a word from the shop comes before where it stands) */}
          {card.told ? (
            <span class="chip chip-new">
              <IconTalk size={14} />
              {t("talkNew")}
            </span>
          ) : (
            <span class={card.arrived || card.run ? "chip chip-good" : card.status === "new" ? "chip chip-new" : "chip"}>{standing(card)}</span>
          )}
          {card.short && !card.told && <span class="chip chip-new">{t("shortChip")}</span>}
          {/* (on its way: how many doors are before theirs takes the room, and nobody asks for the code) */}
          {!card.run && <span class="code">{card.code}</span>}
        </span>
      </span>
      <IconNext size={16} />
    </a>
  );
}

/** A QR code of `text`, drawn once the code that makes it has come: it's fetched only for this (uqr, as the poster's). */
export function QrCode({ text, label }: { text: string; label: string }) {
  const [drawn, setDrawn] = useState<{ size: number; path: string } | null>(null);
  useEffect(() => {
    let live = true;
    void fetched(() => import("uqr")).then(({ encode }) => {
      if (!live) return;
      const qr = encode(text, QR_OPTIONS);
      setDrawn({ size: qr.size, path: qrPath(qr.data) });
    });
    return () => {
      live = false;
    };
  }, [text]);
  return (
    <div class="qr" role="img" aria-label={label}>
      {drawn && (
        <svg viewBox={`0 0 ${drawn.size} ${drawn.size}`} shape-rendering="crispEdges" aria-hidden="true">
          <path d={drawn.path} />
        </svg>
      )}
    </div>
  );
}
