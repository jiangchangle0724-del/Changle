// 定制 on a shop's page (T83): what it makes to order, in pictures of what it made before, and the way to say
// what you'd like. And one asked for as a ticket one line high, for 我的 and home, saying where it stands. The
// page to ask on, and a request's own, are ui/Custom.tsx, which comes only when it's wanted.
import { useEffect, useState } from "preact/hooks";
import type { CustomCard as Card } from "../../api";
import { BASE } from "../../base";
import type { CustomPlan, CustomStatus } from "../../engine/custom";
import { plainDollars } from "../../engine/money";
import { keepCustoms, lookCustoms, myCustoms, photoUrl } from "../api";
import { customGoing } from "../going";
import { said, t, type Key } from "../i18n";
import { nowish } from "../now";
import { brandStyle, IconNext, money, svg } from "./common";
import { StubDay } from "./Ticket";

/** A wand over something made: what's made to order. */
export const IconMade = ({ size = 18 }: { size?: number }) => svg(size, <path d="M4 20l9.500-9.500M15 4.500v3M15 13v3M9.500 9h3M18 9h3M19 4.500l-1.500 1.500M11 4.500l1.500 1.500M19 13.500L17.500 12" />, 2);

/** What it costs from, as its card says it; "" where the shop doesn't. */
export const fromText = (from: number | null): string => (from === null ? "" : t("customFrom", { m: plainDollars(from) }));

/** What it makes to order and from how much, for the shop's picture (flyers.ts). */
export const makes = (plan: CustomPlan) => plan.kinds.map((kind) => ({ name: said(kind.name), price: fromText(kind.from), photo: kind.photos[0] ?? null }));
/** The least any of what it makes costs from; null where it says none. */
export const leastFrom = (plan: CustomPlan): number | null => plan.kinds.reduce<number | null>((least, kind) => (kind.from === null ? least : Math.min(least ?? kind.from, kind.from)), null);

/** `small`: beside goods to sell, a door one line high; else what it makes, whole. */
export function CustomCard({ slug, plan, small }: { slug: string; plan: CustomPlan; small: boolean }) {
  const ask = `${BASE}/s/${slug}/custom`;
  const shots = plan.kinds.flatMap((kind) => kind.photos.map((id) => ({ id, kind: kind.id, name: kind.name })));
  if (small) {
    const from = leastFrom(plan);
    return (
      <a class="made-door" href={ask}>
        <span class="made-door-pics" aria-hidden="true">
          {shots.length ? shots.slice(0, 2).map((shot) => <img key={shot.id} src={photoUrl(shot.id, true)} alt="" decoding="async" />) : <span class="made-door-icon"><IconMade size={24} /></span>}
        </span>
        <span class="made-door-what">
          <span class="made-door-top">
            <strong>{plan.kinds.length === 1 ? plan.kinds[0].name : t("customTitle")}</strong>
            {from !== null && <span class="made-from">{fromText(from)}</span>}
          </span>
          <span class="hint">{t("customDoor")}</span>
        </span>
        <IconNext size={18} />
      </a>
    );
  }
  return (
    <section class="shop-part" aria-labelledby="made-title">
      <div class="book-head">
        <h2 class="shop-part-title" id="made-title">
          {t("customTitle")}
        </h2>
        {plan.lead > 0 && <span class="book-hours">{t("customDays", { n: plan.lead })}</span>}
      </div>
      <div class="panel made-panel">
        {shots.length > 0 && (
          <div class="made-shots" data-n={Math.min(shots.length, 3)} data-scroll-row="made">
            {shots.slice(0, 9).map((shot) => (
              <a key={`${shot.kind}/${shot.id}`} class="made-shot" href={`${ask}?kind=${shot.kind}&like=${shot.id}`} aria-label={shot.name}>
                <img src={photoUrl(shot.id, "m")} alt="" loading="lazy" decoding="async" />
              </a>
            ))}
          </div>
        )}
        <ul class="book-has">
          {plan.kinds.map((kind) => (
            <li key={kind.id}>
              <span class="book-has-what">
                <strong>{kind.name}</strong>
                {kind.note && <span class="hint">{kind.note}</span>}
              </span>
              {kind.from !== null && <strong class="made-from">{fromText(kind.from)}</strong>}
            </li>
          ))}
        </ul>
        <p class="hint">{t("customLine")}</p>
        <a class="btn btn-primary btn-block" href={ask}>
          <IconMade />
          {t("customGo")}
        </a>
      </div>
    </section>
  );
}

// ---------- on 我的 and in the cart ----------

export const STATUS_WORDS: Record<CustomStatus, Key> = { new: "cuNew", quoted: "cuQuoted", agreed: "cuAgreed", making: "cuMaking", ready: "cuReady", done: "cuDone", declined: "cuDeclined", cancelled: "cuCancelled" };
/** One still going, as the smaller tickets of orders are: the day it's for on its stub, the way to its own page. */
function MadeTicket({ card, now }: { card: Card; now: number }) {
  const yours = card.status === "quoted";
  return (
    <a class="ticket mine-ticket" style={brandStyle(card.shop.color)} href={`${BASE}/c/${card.code}`}>
      <StubDay day={card.day} now={now} />
      <span class="mine-ticket-words">
        <span class="mine-ticket-top">
          <strong class="mine-ticket-shop">{card.shop.name}</strong>
          {card.price !== null && <span class="mine-ticket-due">{money(card.price)}</span>}
        </span>
        <span class="mine-ticket-what">{card.what}</span>
        <span class="mine-ticket-end">
          <span class={yours ? "chip chip-new" : card.run || card.status === "ready" || card.status === "agreed" ? "chip chip-good" : "chip"}>{card.run ? (card.run.ahead ? t("cardOut", { n: card.run.ahead }) : t("stageNext")) : t(STATUS_WORDS[card.status])}</span>
          {card.fresh && !yours && <span class="chip chip-new">{t("cuFresh")}</span>}
          {!card.run && <span class="code">{card.code}</span>}
        </span>
      </span>
      <IconNext size={16} />
    </a>
  );
}

/** This phone's still going, drawn from what it remembers and then as they stand; nothing where it has none. */
export function MyCustoms() {
  const [cards, setCards] = useState(() => myCustoms().map((one) => one.card));
  useEffect(() => {
    const held = myCustoms();
    if (!held.some((one) => customGoing(one.card))) return;
    lookCustoms(held.map(({ code, tail }) => ({ code, tail }))).then(
      ({ customs }) => {
        keepCustoms(customs);
        setCards(myCustoms().map((one) => one.card));
      },
      () => undefined,
    );
  }, []);
  const going = cards.filter(customGoing).sort((a, b) => Number(!!b.run) - Number(!!a.run) || Number(b.status === "quoted") - Number(a.status === "quoted") || a.day.localeCompare(b.day));
  if (!going.length) return null;
  const now = nowish();
  return (
    <section class="home-block" aria-labelledby="my-customs">
      <h2 class="home-title" id="my-customs">
        {t("meCustoms")}
      </h2>
      <ul class="mine-tickets">
        {going.map((card) => (
          <li key={card.code}>
            <MadeTicket card={card} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}
