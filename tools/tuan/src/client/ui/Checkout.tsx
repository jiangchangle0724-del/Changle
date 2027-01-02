// Checkout on one screen, over a group buy or a shop's own goods (Offer.tsx): how to get it, when, who you are, what it comes to.
// A script of its own (T189): the goods are there without it, and it's fetched as soon as the cart has something in it. A
// page opened at checkout comes with both (src/engine/routes.ts buyerScript).
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { CodeCheck, GiftView, OfferPage, OrderInput, OrderPage, PublicItem, StampView } from "../../api";
import { BASE } from "../../base";
import { timesFor } from "../../engine/days";
import { bestCoupon, type Applied, type Coupon } from "../../engine/deals";
import { GIFT_CODE } from "../../engine/gifts";
import { lineAmount, plainDollars } from "../../engine/money";
import { centsOf, multiKey } from "../../engine/multi";
import { deliveryFee, ORDERS_PER_PHONE, POSTCODE_RE, priceCart, type Quote, quoteOf } from "../../engine/order";
import { phoneDigits, phoneText, tailOf as lastFour } from "../../engine/phone";
import type { Gift, PresentRefusal } from "../../engine/present";
import type { IfOut } from "../../engine/short";
import { STAMP_CODE } from "../../engine/stamps";
import { ratesOf, taxesOf, TIP_CHOICES, TIP_MAX, tipOf } from "../../engine/tax";
import { vancouverDay } from "../../engine/time";
import { fullName, weighed, type How } from "../../engine/types";
import { fetched } from "../again";
import { ApiFail, changeOrder, claimCoupon, claimedCoupons, fromOf, lookMine, myOrders, newKey, photoUrl, placeOrder, savedMe, saveMe, sourceOf, tailOf, cameBy } from "../api";
import { came } from "../came";
import { clockSpan, getLang, type Key, slotDayWords, slotWords, t } from "../i18n";
import { address } from "../nav";
import { Apart, dayAsked, LeftOut, SomeDays } from "./Days";
import { CodeField, codeTrouble, DealLines, SpendNudge } from "./Deals";
import { CheckoutHeader, lineLimit, type Together } from "./Offer";
import { Extra, extrasOf, useFresh } from "./Extra";
import { SlotPicker, StepTitle, timeToPick } from "./SlotPicker";
import { IconPresent } from "./Stamps";
import { TicketHead } from "./Ticket";
import { ruleText } from "./How";
import { brandStyle, Ghosts, IconCheck, IconPlus, initial, MealNote, money, PayHow, priceText, qtyText, TaxLines, useUnsaid, useWide } from "./common";
import { tick as felt } from "./haptic";
import { paceText } from "./pace";

type Problems = Partial<Record<"name" | "phone" | "where" | "slot" | "address" | "code" | "form" | "pending", string>> & { /** 送礼物: what's wrong with who it's for, or its card */ gift?: PresentRefusal };
/** 送礼物 (T158): its part of checkout, a script of its own, once it's here. */
let giftPart: typeof import("./GiftPart") | null = null;
const NEW_GIFT: Gift = { name: "", words: "", wrap: "coral", phone: "", ask: true, door: true };
const giftPartComes = () => fetched(() => import("./GiftPart")).then((part) => (giftPart = part));

/** What a code takes off so much goods (none under its minimum). */
const worth = (check: CodeCheck | null, goods: number): number => (!check || goods < check.min ? 0 : check.percent ? Math.floor((goods * check.percent) / 100) : Math.min(check.off, goods));
/** Of two codes, the one that takes more off so much goods (the first where they're alike); null when neither takes anything. */
const better = (a: CodeCheck | null, b: CodeCheck | null, goods: number): CodeCheck | null => {
  const best = worth(b, goods) > worth(a, goods) ? b : a;
  return worth(best, goods) > 0 ? best : null;
};

/** A coupon as checkout holds a code. */
const couponCheck = (coupon: Coupon | null): CodeCheck | null => coupon && { code: coupon.code, off: coupon.off, percent: coupon.percent, min: coupon.min };

/** The code an order had, as checkout holds one (its terms as they were given). */
const codeOf = (deals: readonly Applied[]): CodeCheck | null => {
  const had = deals.find((deal) => deal.kind === "code");
  return had ? { code: had.code, off: had.off, percent: had.percent, min: had.min } : null;
};

/** 小费 (T73): none, a share of the goods after what comes off, or an amount of one's own; all of it goes to the shop. */
function TipPick({ base, pick, own, onPick, onOwn }: { base: number; pick: number | "own"; own: string; onPick: (pick: number | "own") => void; onOwn: (typed: string) => void }) {
  const choices: (number | "own")[] = [0, ...TIP_CHOICES, "own"];
  return (
    <fieldset class="tip-pick">
      <legend class="field-label">{t("tipTitle")}</legend>
      <div class="seg">
        {choices.map((choice) => (
          <button type="button" key={String(choice)} class="seg-btn tip-btn" aria-pressed={pick === choice} onClick={() => {
            onPick(choice);
            felt();
          }}>
            {choice === 0 ? t("tipNone") : choice === "own" ? t("tipOwn") : <>{choice}%<small>{money(tipOf(base, choice))}</small></>}
          </button>
        ))}
      </div>
      {pick === "own" && (
        <label class="field">
          <span class="field-label">{t("tipAmount")}</span>
          <input type="text" name="tip" inputMode="decimal" autocomplete="off" placeholder="0.00" value={own} onInput={(event) => onOwn(event.currentTarget.value)} />
        </label>
      )}
      <p class="hint">{t("tipHint")}</p>
    </fieldset>
  );
}
/** 小费: dollars as typed, in cents, no more than the goods; nothing for what isn't an amount. */
function ownTip(typed: string, base: number): number {
  const dollars = Number(typed.trim().replace(/^\$/, ""));
  return Number.isFinite(dollars) && dollars > 0 ? Math.min(Math.round(dollars * 100), base, TIP_MAX) : 0;
}

/** What a buyer fills in at checkout. */
/** How the goods come, as the buyer chooses: picked up, delivered to an area, or by post (sent as a delivery). */
type Way = How | "post";

export interface Typed {
  how: Way;
  pickupId: string;
  ruleId: string;
  address: string;
  name: string;
  phone: string;
  wechat: string;
  note: string;
  /** a code the server said this group buy has (src/client/ui/Deals.tsx CodeField); `codeSet`: the buyer chose it (or took it out), so no claimed coupon takes its place */
  code: CodeCheck | null;
  codeSet: boolean;
  /** 预约时间: the start of the time picked, or null */
  slot: number | null;
  /** 小费 (T73): a share of the goods in percent, "own" for an amount typed in (`tipOwn`, dollars), 0 for none; absent in what older pages kept */
  tip?: number | "own";
  tipOwn?: string;
  /** 送礼物 (T158): it's for somebody else, and what's said of that; null or absent: it isn't */
  gift?: Gift | null;
  /** 万一没货 (T199): what they'd like then */
  ifOut?: IfOut;
}
/** …and what there is to choose from, as it's said. */
const IF_OUTS: readonly [IfOut, Key][] = [["", "ifOutAsk"], ["drop", "ifOutLeave"], ["swap", "ifOutAlike"], ["cancel", "ifOutNone"]];

/** Keep both versions on screen until the buyer accepts this exact replacement or edits the draft. */
function QuoteReview({ before, after }: { before: Quote; after: Quote }) {
  return (
    <section class="checkout-part" role="alert">
      <h2 class="panel-title problem">{t("quoteChanged")}</h2>
      {[before, after].map((q, index) => {
        const estimate = q.lines.some((line) => weighed(line.unit));
        return (
          <div key={index}>
            <h3>{t(index ? "quoteAfter" : "quoteBefore")}</h3>
            {q.point && <p>{[q.point.name, q.point.address, q.point.hours].filter(Boolean).join(" · ")}</p>}
            {q.rule && <p>{q.rule.label} · {ruleText(q.rule)}</p>}
            {q.slot && <p>{slotWords(q.slot)}</p>}
            <dl class="sums">
              {q.lines.map((line) => (
                <div key={line.itemId}>
                  <dt>
                    {line.name} · {priceText(line.price, line.unit)} × {qtyText(line.unit, line.qty)}
                    <MealNote meal={line.meal} />
                  </dt>
                  <dd>{money(lineAmount(line.price, line.qty))}</dd>
                </div>
              ))}
              <DealLines deals={q.deals} />
              {q.rule && <div><dt>{t(q.rule.kind === "post" ? "postFee" : "fee")}</dt><dd>{money(q.fee)}</dd></div>}
              <TaxLines gst={q.gst} pst={q.pst} tip={q.tip} />
              <div class="sums-total">
                <dt>{t(estimate ? "totalEstimate" : "total")}</dt>
                <dd>{money(q.total)}</dd>
              </div>
            </dl>
            {estimate && <p class="hint">{t("weighNote")}</p>}
          </div>
        );
      })}
    </section>
  );
}

// Focus without letting the browser scroll the heading away or hide the choice behind the dock.
function focusNext(form: HTMLFormElement, selector: string) {
  const next = form.querySelector<HTMLElement>(selector) ?? form.querySelector<HTMLElement>('.slot-day[aria-pressed="true"]');
  if (!next) return;
  next.focus({ preventScroll: true });
  const heading = next.closest('[aria-labelledby="slot-title"]')?.querySelector("h2");
  const box = next.getBoundingClientRect();
  const top = heading?.getBoundingClientRect().top ?? box.top;
  const bottom = Math.min(innerHeight - (form.querySelector<HTMLElement>(".dock")?.offsetHeight ?? 0),
    form.querySelector(".toast")?.getBoundingClientRect().top ?? innerHeight);
  if (top < 0 || box.bottom > bottom) {
    const start = box.bottom - top <= bottom ? top : box.top;
    window.scrollBy({ top: (start + box.bottom - bottom) / 2, behavior: "instant" });
  }
}

/**
 * One screen, one sheet of paper (T79): the order's ticket being filled in, under its shop's head. How
 * to get it, when, who you are, each numbered and ticked once it's done; what it comes to; and the
 * button, with when and where over it. Sent, it's printed as the order's own (Ticket.tsx).
 */
export function Checkout({
  children,
  together,
  direct,
  repeat,
  onSubmitOrder,
  page,
  basket,
  later,
  onLater,
  onPrivacy,
  changing,
  typed,
  onTyped,
  onBack,
  onAdjust,
  onClosed,
  onSignIn,
  onLook,
  onWrapped,
  onDone,
}: {
  page: OfferPage;
  children: ComponentChildren;
  together?: Together;
  direct: boolean;
  repeat: boolean;
  onSubmitOrder: () => void;
  basket: ReturnType<typeof priceCart<PublicItem>>;
  /** 哪几天有 (T155): the goods of the cart left for another order; leaving these for one (an order being changed can't) */
  later: readonly PublicItem[];
  onLater?: (ids: readonly string[]) => void;
  onPrivacy: (form: Typed) => void;
  changing: OrderPage | null;
  typed: Typed | null;
  onTyped: (typed: Typed) => void;
  onBack: () => void;
  onAdjust: (items: { id: string; left: number }[], text: string) => Promise<void>;
  onClosed: () => Promise<void>;
  /** the sign-in on this phone is no longer good, or one is asked for since the page opened */
  onSignIn: () => void;
  /** the page is read again: something ran out for the day picked (每天最多做几份) */
  onLook: () => Promise<unknown>;
  /** 送礼物: wrapped, to be sent by its link (nothing's ordered yet) */
  onWrapped: (token: string, lines: { itemId: string; qty: number }[]) => void;
  onDone: (order: OrderPage) => void;
}) {
  const { lines, goods, left, estimate } = basket;
  const me = useMemo(savedMe, []);
  const was = changing?.order;
  const [review, setReview] = useState<{ before: Quote; after: Quote } | null>(null);
  const rulesOf = (way: Way) => page.rules.filter((rule) => (rule.kind === "post") === (way === "post"));
  const ways: Way[] = [...(page.points.length ? (["pickup"] as const) : []), ...(rulesOf("delivery").length ? (["delivery"] as const) : []), ...(rulesOf("post").length ? (["post"] as const) : [])];
  // (a delivery that's by post is chosen as post)
  const wasWay: Way | undefined = was ? (was.how === "delivery" && changing?.rule?.kind === "post" ? "post" : was.how) : undefined;
  const firstWay: Way = wasWay ?? (me.how && ways.includes(me.how) ? me.how : ways[0]);
  // It starts as it was left a moment ago; else as the order being changed has it; else as this
  // phone last ordered (its pickup point too, where this group buy has one by that name). A place
  // is chosen already otherwise only where there's just one to choose.
  const [form, setForm] = useState<Typed>(
    () => {
      const fresh: Typed = {
        how: firstWay,
        pickupId: changing?.point?.id ?? (page.points.length === 1 ? page.points[0].id : (page.points.find((point) => me.pickup && point.name === me.pickup)?.id ?? "")),
        ruleId: changing?.rule?.id ?? (rulesOf(firstWay).length === 1 ? rulesOf(firstWay)[0].id : ""),
        address: was?.address || me.address,
        name: was?.name ?? me.name,
        phone: was ? "" : me.phone,
        wechat: was?.wechat ?? me.wechat,
        note: was?.note ?? "",
        // (an order being changed keeps its code, as it was given; and its time)
        code: was ? codeOf(was.deals) : null,
        codeSet: false,
        slot: was?.slot?.at ?? null,
        // (an order being changed keeps its tip, as an amount)
        tip: was?.tip ? "own" : 0,
        tipOwn: was?.tip ? (was.tip / 100).toFixed(2) : "",
        ifOut: was?.ifOut ?? "",
      };
      // (left a day ago, the way they picked may be one this shop hasn't any more)
      return !typed || ways.includes(typed.how) ? (typed ?? fresh) : { ...typed, how: fresh.how, pickupId: fresh.pickupId, ruleId: fresh.ruleId };
    },
  );
  const { how, pickupId, ruleId, address, name, phone, wechat, note } = form;
  // 送礼物 (T158): `asks`: whoever it's for says when and where, from its link
  const [, giftCame] = useState(0);
  const gifted = was ? null : (form.gift ?? null);
  const asks = !!gifted?.ask;
  const giftSoon = () => (giftPart ? Promise.resolve(giftPart) : giftPartComes().then((part) => (giftCame((n) => n + 1), part)));
  useEffect(() => {
    if (gifted) void giftSoon().catch(() => undefined);
  }, []);
  /** Said to be a gift, or not any more, at once: what's asked of one comes a moment after. (Whose door it goes to isn't its giver's.) */
  const giftIs = (on: boolean) => {
    felt();
    set(on ? { gift: NEW_GIFT, address: "" } : { gift: null, address: address || me.address });
    if (on)
      giftSoon().catch(() => {
        set({ gift: null, address: me.address });
        setProblems({ form: t("netDown") });
      });
  };
  // 预约时间: this group buy has times to book, and they're not for what's mailed
  const samePlace = wasWay === how && (how === "pickup" ? pickupId === changing?.point?.id : ruleId === changing?.rule?.id);
  const kept = samePlace ? was?.slot ?? null : null;
  const keeping = samePlace && form.slot === (kept?.at ?? null);
  const booking = !asks && (page.slots !== null || kept !== null) && how !== "post";
  const points = keeping && changing?.point ? page.points.map((point) => point.id === pickupId ? changing.point! : point) : page.points;
  const areas = rulesOf(how).map((area) => keeping && area.id === ruleId && changing?.rule
    ? { ...area, label: changing.rule.label, hours: changing.rule.hours, kind: changing.rule.kind } : area);
  const [takenUp, setTakenUp] = useState<ReadonlySet<number>>(new Set());
  // who's ordering, as this phone last ordered: a card to check at a glance, opened to change
  // (an order being changed shows its fields, its number fixed); the extras, folded until wanted
  const digitsKnown = !was && phoneDigits(me.phone);
  const [whoOpen, setWhoOpen] = useState(() => was !== undefined || !me.name.trim() || !digitsKnown || (typed !== null && (typed.name !== me.name || typed.phone !== me.phone)));
  const [extras, setExtras] = useState(() => !!(form.wechat.trim() || form.note.trim()));
  const [noteOpen, setNoteOpen] = useState(() => !!form.note.trim());
  // 集点卡: this phone's cards at the shop (one for each number it ordered with), and the one for the number now, with a coupon to use
  // (and 店铺券: the coupons the shop sent those numbers)
  const [stampCards, setStampCards] = useState<StampView[]>([]);
  const [gifts, setGifts] = useState<GiftView[]>([]);
  useEffect(() => {
    const held = myOrders();
    if (!held.length) return;
    lookMine(held.map(({ code, tail }) => ({ code, tail }))).then(
      (got) => {
        setStampCards(got.stamps.filter((card) => card.shop.slug === page.shop.slug));
        setGifts(got.gifts.filter((gift) => gift.shop.slug === page.shop.slug));
      },
      () => undefined,
    );
  }, []);
  const tailNow = was ? was.tail : lastFour(phoneDigits(phone) ?? "");
  const stampCard = stampCards.find((card) => card.rewards > 0 && card.tail === tailNow) ?? null;
  const stamp: CodeCheck | null = stampCard && { code: STAMP_CODE, off: stampCard.off, percent: 0, min: stampCard.min };
  // (of the shop's coupons for this number, the one that takes most off now)
  const giftCard = gifts.filter((gift) => gift.tail === tailNow && left >= gift.min).sort((a, b) => b.off - a.off)[0] ?? null;
  const gift: CodeCheck | null = giftCard && { code: GIFT_CODE, off: giftCard.off, percent: 0, min: giftCard.min };
  // what goes on by itself: the claimed coupon, the card's or the shop's, whichever takes most off now
  const auto = was || form.codeSet ? null : better(better(couponCheck(bestCoupon(page.coupons, claimedCoupons(page.offer.id), left)), stamp, left), gift, left);
  const code = was || form.codeSet ? form.code : auto;
  const [problems, setProblems] = useState<Problems>({});
  useUnsaid(() => setProblems({}));
  /** how many times sending it has been turned back */
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const wide = useWide();
  const sheet = useRef<HTMLFormElement>(null);
  const fresh = useFresh();
  const set = (change: Partial<Typed>) => {
    if ("how" in change || "pickupId" in change || "ruleId" in change || "slot" in change || "phone" in change || "code" in change) setReview(null);
    const next = { ...form, ...change };
    setForm(next);
    onTyped(next);
    // what was wrong with something stops being said once it's touched
    const still = { ...problems };
    if ("how" in change || "pickupId" in change || "ruleId" in change) delete still.where;
    for (const field of ["name", "phone", "address", "code", "slot"] as const) if (field in change) delete still[field];
    if ("gift" in change) delete still.gift;
    delete still.form;
    delete still.pending;
    if (Object.keys(still).length !== Object.keys(problems).length) setProblems(still);
  };
  const [folded, setFolded] = useState(false);
  const choosePlace = (choice: Pick<Typed, "pickupId"> | Pick<Typed, "ruleId">) => {
    set(choice);
    felt();
    setFolded(true);
  };
  useLayoutEffect(() => {
    if (!folded || !sheet.current) return;
    const times = how === "pickup" && booking && sheet.current.querySelector(".slot, .slot-day");
    focusNext(sheet.current, times ? timeToPick(sheet.current) : whoOpen ? ".checkout-name" : 'button[type="submit"]');
  }, [folded]);

  const turnBack = (found: Problems) => {
    // (something wrong with who: the card opens, so it can be fixed)
    if (found.name || found.phone) setWhoOpen(true);
    setProblems(found);
    setTries((n) => n + 1);
  };

  // turned back: what's wrong is brought into view, and the first field to fix is ready to type in
  useEffect(() => {
    if (!tries) return;
    const field = sheet.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (field) field.focus({ preventScroll: true });
    (field ?? sheet.current?.querySelector('[role="alert"]') ?? sheet.current?.querySelector(".problem"))?.scrollIntoView({ block: "center" });
  }, [tries]);

  // (delivery and post are both delivered: the rule chosen, of the way chosen)
  const rule = asks || how === "pickup" ? null : (areas.find((r) => r.id === ruleId) ?? null);
  const point = !asks && how === "pickup" ? points.find((p) => p.id === pickupId) ?? null : null;
  // (what bringing a gift comes to, the dearest way there is for so much; null: it isn't brought)
  const doors = page.rules.filter((one) => goods >= one.min).map((one) => deliveryFee(one, goods));
  const brought = doors.length ? Math.max(...doors) : null;
  const chosen = point?.name ?? rule?.label;
  useLayoutEffect(() => {
    if (!repeat || !sheet.current) return;
    const target = !chosen ? 'input[type="radio"]'
      : how !== "pickup" && !address.trim() ? "textarea"
      : booking ? timeToPick(sheet.current)
      : whoOpen ? ".checkout-name" : ".who-card";
    focusNext(sheet.current, target);
  }, [repeat]);
  const singlePickup = page.points.length === 1 && !page.rules.length;
  const summary = folded && chosen && (
    <button type="button" class="btn btn-quiet btn-block row-between" onClick={() => setFolded(false)}>
      <strong>{[chosen, point?.address, point?.hours ?? rule?.hours].filter(Boolean).join(" · ")}</strong>
      <span>{t("changePoint")}</span>
    </button>
  );
  const short = rule && goods < rule.min ? rule.min - goods : 0;
  const fee = rule ? deliveryFee(rule, goods) : 0;
  // (what each way costs at these goods, where it's chosen: nothing said where none costs anything)
  const costsOf = (way: Way) => (way === "pickup" ? [0] : rulesOf(way).map((one) => deliveryFee(one, goods)));
  const costs = ways.some((way) => costsOf(way).some(Boolean));
  const costOf = (way: Way): string => {
    const all = costsOf(way);
    const least = Math.min(...all);
    if (Math.max(...all) > least) return least ? t("wayFrom", { m: plainDollars(least) }) : t("wayArea");
    return least ? `+${plainDollars(least)}` : t("free");
  };
  const toFree = rule && fee > 0 && rule.freeFrom !== null ? rule.freeFrom - goods : 0;
  // what comes off, as the server will reckon it: each good's 多件优惠 (above), then on what's left the 满减 it reaches and the code (from its minimum)
  const discounts = basket.discounts(code ? { kind: "code", ...code, uses: null, once: false, shown: false } : null);
  // (哪几天有 and 每天最多做几份, T155, T156: the times all of it can be had at)
  const items = lines.map(({ item, qty }) => ({ ...item, want: qty }));
  const times = timesFor(page.slots ?? [], items);
  const selected = times.flatMap((day) => day.slots).find((slot) => slot.at === form.slot);
  const slot = keeping ? kept : booking && selected ? { at: selected.at, end: selected.end } : null;
  // 税和小费 (T73): as the server will reckon them, on the goods after what comes off
  const shopTax = page.shop.pays?.tax;
  const off = centsOf(discounts);
  const taxes = taxesOf(lines.map(({ item, qty }) => ({ amount: lineAmount(item.price, qty), taxed: item.taxed ?? 0 })), off, fee, ratesOf(shopTax));
  const tipBase = Math.max(0, goods - off);
  const tipPick = shopTax?.tips ? form.tip ?? 0 : 0;
  const tip = tipPick === "own" ? ownTip(form.tipOwn ?? "", tipBase) : tipOf(tipBase, tipPick);
  const quote = review?.after ?? quoteOf({
    lines: lines.map(({ item, qty }) => ({ itemId: item.id, name: fullName(item), unit: item.unit, price: item.price, qty, ...(item.meal?.length ? { meal: item.meal } : {}), ...(item.taxed ? { taxed: item.taxed } : {}) })),
    deals: discounts, goods, fee, point, rule, slot, gst: taxes.gst, pst: taxes.pst, tip,
  });
  const { total } = quote;
  // what the goods' prices before come to over their prices (an estimate for what's weighed)
  const saved = lines.reduce((sum, { item, qty }) => sum + (item.compareAt !== null && item.compareAt > item.price ? lineAmount(item.compareAt, qty) - lineAmount(item.price, qty) : 0), 0);

  async function submit(event: Event) {
    event.preventDefault();
    if (busy) return;
    const found: Problems = {};
    if (!name.trim()) found.name = t("needName");
    const digits = was ? "" : phoneDigits(phone);
    if (!was && !digits) found.phone = t("needPhone");
    if (code && left < code.min) found.code = t("dealCodeMin", { m: money(code.min) });
    const wrong = gifted && giftPart?.giftTrouble(gifted);
    if (wrong) found.gift = wrong;
    if (asks) {
      // (brought only, and not enough of it for that yet)
      if (!page.points.length && brought === null) found.form = t("short", { m: money(Math.min(...page.rules.map((one) => one.min)) - goods) });
      return Object.keys(found).length ? turnBack(found) : void wrapIt();
    }
    if (how === "pickup" && !page.points.some((point) => point.id === pickupId)) found.where = t("needWhere");
    if (how !== "pickup" && !rule) found.where = t(how === "post" ? "needPost" : "needArea");
    if (how !== "pickup" && rule && short > 0) found.where = t("short", { m: money(short) });
    if (how !== "pickup" && !address.trim()) found.address = t("needAddress");
    else if (how === "post" && !POSTCODE_RE.test(address)) found.address = t("needPostcode");
    if (booking && !keeping && !slot && !review) found.slot = t(times.length && times.every((day) => day.slots.length === 1) ? "needDay" : "needSlot");
    if (Object.keys(found).length) return turnBack(found);
    setProblems({});

    // (拼单: from a friend's link, it says whose)
    const from = was ? null : fromOf(page.offer.id);
    const order: OrderInput = {
      key: newKey(), quote, name, phone: was ? "" : phone, wechat, note,
      how: how === "pickup" ? "pickup" : "delivery",
      ...(how === "pickup" ? { pickupId } : { ruleId, address }),
      lines: quote.lines.map(({ itemId, qty, price }) => ({ itemId, qty, price, multi: multiKey(page.items.find((item) => item.id === itemId)?.multi ?? null) })),
      code: code?.code ?? "",
      ...(quote.slot ? { slot: quote.slot.at } : {}),
      ...(quote.tip ? { tip: quote.tip } : {}),
      ...(form.ifOut && lines.length > 1 ? { ifOut: form.ifOut } : {}),
      ...(code?.code === STAMP_CODE && stampCard ? { proof: stampCard.proof } : {}),
      ...(code?.code === GIFT_CODE && giftCard && !was ? { gift: giftCard.id, proof: giftCard.proof } : {}),
      ...(from ? { from } : {}),
      ...(was ? {} : { source: sourceOf(page.offer.id) ?? undefined, ...cameBy(page.offer.id, lines.map(({ item }) => item)) }),
      ...(gifted ? { to: { name: gifted.name, words: gifted.words, phone: gifted.phone } } : {}),
      ...(together?.order ? { party: together.order } : {}),
    };
    onSubmitOrder();
    setBusy(true);
    // (kept on this phone for next time, whether or not this order goes through; a gift's place isn't its giver's)
    if (gifted) saveMe({ ...me, name: name.trim(), phone, wechat: wechat.trim() });
    else if (!was) saveMe({ name: name.trim(), phone, wechat: wechat.trim(), how, address: how !== "pickup" ? address.trim() : me.address, pickup: how === "pickup" ? (page.points.find((point) => point.id === pickupId)?.name ?? me.pickup) : me.pickup });
    try {
      const got = was ? await changeOrder(was.code, tailOf(was.code) ?? was.tail, order) : await placeOrder(page.offer.id, order);
      // (a claimed coupon is used up on this phone once an order has it)
      const used = got.order.deals.find((deal) => deal.kind === "code")?.code;
      if (used && claimedCoupons(page.offer.id).includes(used)) claimCoupon(page.offer.id, used, false);
      onDone(got);
    } catch (e) {
      await failed(e);
    }
  }

  /** 送礼物 (T158): wrapped, for its giver to send; when, where and what bringing it comes to are said by whoever it's for. */
  async function wrapIt() {
    if (!gifted) return;
    onSubmitOrder();
    setBusy(true);
    setProblems({});
    saveMe({ ...me, name: name.trim(), phone, wechat: wechat.trim() });
    const by = cameBy(page.offer.id, lines.map(({ item }) => item));
    try {
      const { wrapPresent } = await giftSoon();
      const wrapped = await wrapPresent(page.offer.id, {
        key: newKey(), name, phone, wechat, note,
        lines: lines.map(({ item, qty }) => ({ itemId: item.id, qty, price: item.price, multi: multiKey(item.multi) })),
        code: code?.code ?? "",
        ...(tip ? { tip } : {}),
        ...(code?.code === STAMP_CODE && stampCard ? { proof: stampCard.proof } : {}),
        ...(code?.code === GIFT_CODE && giftCard ? { gift: giftCard.id, proof: giftCard.proof } : {}),
        source: sourceOf(page.offer.id) ?? undefined, ...by,
        to: { name: gifted.name, words: gifted.words, wrap: gifted.wrap }, door: gifted.door || !page.points.length,
      });
      if (code && claimedCoupons(page.offer.id).includes(code.code)) claimCoupon(page.offer.id, code.code, false);
      onWrapped(wrapped.token, lines.map(({ item, qty }) => ({ itemId: item.id, qty })));
    } catch (e) {
      await failed(e);
    }
  }

  /** It didn't go through: why, said where it's to be put right. */
  async function failed(e: unknown) {
      const why = e instanceof ApiFail ? e.code : "failed";
      const detail = e instanceof ApiFail ? e.detail : {};
      setBusy(false);
      if (why === "to" || why === "cardlink" || why === "tophone") return turnBack({ gift: why });
      if (why === "quote" && detail.newQuote) {
        setReview({ before: quote, after: detail.newQuote });
        return turnBack({});
      }
      if (why === "how" || why === "min" || why === "address" || why === "postcode") setReview(null);
      if (!was && why === "inuse") return turnBack({ pending: t("orderPending") });
      if ((why === "soldout" || why === "perbuyer") && detail.items) return void onAdjust(detail.items, t(why === "soldout" ? "errSoldout" : page.offer.kind === "store" ? "errPerbuyerDay" : "errPerbuyer"));
      if (why === "closed") return void onClosed();
      if (why === "signin") return onSignIn();
      if (why === "lines") return turnBack({ form: lineLimit() });
      if (why === "item" || why === "qty" || why === "empty") return void onAdjust([], t("errGone"));
      // (a price that moved since the page was read: a sale started or over, or the merchant's change; read again, and said)
      if (why === "price") return void onAdjust([], t("errPrice"));
      // (预约时间: a time gone or filled meanwhile: marked so here, and another to pick)
      if (why === "slot" || why === "slotfull") {
        if (form.slot !== null) setTakenUp((had) => new Set([...had, form.slot as number]));
        set({ slot: null });
        return turnBack({ slot: t(why === "slotfull" ? "errSlotFull" : "errSlot") });
      }
      if (why === "dayfull") {
        await onLook();
        set({ slot: null });
        return turnBack({ slot: t("errDayFull") });
      }
      // (a code it can't have: said by it, and taken back unless it only needs more goods)
      if (why === "code" || why === "codeused" || why === "codeonce" || why === "codemin") {
        if (why !== "codemin") set({ code: null, codeSet: true });
        return turnBack({ code: why === "codemin" ? t("dealCodeMin", { m: money(detail.min ?? 0) }) : code?.code === STAMP_CODE ? t("stampGone") : code?.code === GIFT_CODE ? t("giftGone") : codeTrouble(why) });
      }
      const words: Problems =
        why === "name"
          ? { name: t("needName") }
          : why === "phone"
            ? { phone: t("needPhone") }
            : why === "address" || why === "postcode"
              ? { address: t(why === "postcode" ? "needPostcode" : "needAddress") }
              : why === "min"
                ? { where: t("short", { m: money((detail.min ?? goods) - goods) }) }
                : why === "how"
                  ? { where: t(how === "pickup" ? "needWhere" : how === "post" ? "needPost" : "needArea") }
                  : { form: why === "many" && asks && giftPart ? giftPart.tooMany() : why === "many" && page.offer.kind === "store" ? t("errManyStore", { n: ORDERS_PER_PHONE }) : t(why === "many" ? "errMany" : why === "full" ? "errFull" : why === "paid" ? "errPaid" : why === "cancelled" ? "errCancelled" : why === "busy" ? "errBusy" : why === "limit" ? "limit" : why === "network" ? "netDown" : "failed") };
      turnBack(words);
  }

  // on a computer the button is under what it comes to, beside the rest (T99); a price that changed is looked at first
  const aside = wide && !review;
  const wrong = (
    <>
      {problems.pending && (
        <p class="problem center" role="alert">
          {problems.pending} <a href={`${BASE}/me#me-orders`}>{t("myOrders")}</a>
        </p>
      )}
      {problems.form && (
        <p class="problem center" role="alert">
          {problems.form}
        </p>
      )}
    </>
  );
  const dock = (
      <div class="dock" data-fresh={fresh}>
        {/* (when and where, as picked: the parts that say it have scrolled away by now) */}
        {!review && (slot || chosen) && (
          <p class="dock-when">
            {slot && <strong>{`${slotDayWords(vancouverDay(slot.at), vancouverDay(page.now)).top} ${clockSpan(keeping ? slot.at : (selected?.from ?? slot.at), slot.end)}`}</strong>}
            {chosen && <span>{chosen}</span>}
          </p>
        )}
        <button type="submit" class="btn btn-primary btn-block" disabled={busy || lines.length === 0}>
          {asks ? t(busy ? "presentGoing" : "presentGo") : busy ? t("placing") : t(review ? (was ? "quoteSave" : "quotePlace") : was ? "saveChange" : "place", { m: `${quote.lines.some((line) => weighed(line.unit)) ? `${t("estimate")} ` : ""}${money(total)}` })}
        </button>
      </div>
  );
  return (
    <form class="page page-with-dock page-grouped page-room page-form" data-direct={direct || undefined} onSubmit={submit} noValidate ref={sheet}>
      <CheckoutHeader title={was ? t("changeTitle", { code: was.code }) : t("checkoutTitle")} onBack={onBack} />

      <div class="checkout-ticket" style={brandStyle(page.shop.look.color)}>
      <div class="ticket-head">
        <TicketHead
          name={page.shop.name}
          logo={page.shop.look.logo}
          end={
            // 送礼物 (T158): it may be for somebody else. (Most aren't: a small button at the top, T159, and nothing to read past)
            !was && !review && !together ? (
              <label class="gift-pick" onPointerDown={() => void giftSoon().catch(() => undefined)}>
                <input type="checkbox" name="gift" checked={!!gifted} onChange={(event) => giftIs(event.currentTarget.checked)} />
                <span class="gift-pick-in">
                  {gifted ? <IconCheck size={14} /> : <IconPresent size={16} />}
                  {t("presentToggle")}
                </span>
              </label>
            ) : (
              <span class="ticket-seq">{t("cartCount", { n: basket.pieces })}</span>
            )
          }
        />
      </div>
      {gifted && !review && !giftPart && (
        <div class="checkout-part">
          <Ghosts kind="list" />
        </div>
      )}
      {gifted && !review && giftPart && <giftPart.GiftPart gift={gifted} brought={page.points.length ? brought : null} problem={problems.gift ?? null} onChange={(change) => set({ gift: { ...gifted, ...change } })} />}

      {!review && !asks && <section class="checkout-part">
        <StepTitle done={how === "pickup" ? point !== null : rule !== null && short <= 0 && (how === "post" ? POSTCODE_RE.test(address) : !!address.trim())}>{t(gifted ? "howTheirs" : "howLabel")}</StepTitle>
        {ways.length > 1 && (
          <div class="seg" role="group" aria-label={t(gifted ? "howTheirs" : "howLabel")}>
            {ways.map((way) => (
              <button type="button" key={way} class={costs ? "seg-btn tip-btn" : "seg-btn"} aria-pressed={how === way} onClick={() => {
                setFolded(false);
                set({ how: way, ...(rulesOf(way).some((r) => r.id === ruleId) ? {} : { ruleId: rulesOf(way).length === 1 ? rulesOf(way)[0].id : "" }) });
              }}>
                {t(way)}
                {costs && <small>{costOf(way)}</small>}
              </button>
            ))}
          </div>
        )}
        {how === "pickup" ? (
          <fieldset class="choices">
            <legend class="field-label">{t("whereLabel")}</legend>
            {singlePickup ? <span class="choice-what">
              <strong>{chosen}</strong>
              <span class="hint">{[point?.address, point?.hours].filter(Boolean).join(" · ")}</span>
              {point?.exact && <span class="hint">{t("doorLater")}</span>}
            </span> : summary || points.map((point) => (
              <label key={point.id} class="choice">
                <input type="radio" name="pickup" checked={pickupId === point.id} onClick={() => choosePlace({ pickupId: point.id })} />
                <span class="choice-what">
                  <strong>{point.name}</strong>
                  {point.address && <span class="hint">{point.address}</span>}
                  {point.hours && <span class="hint">{point.hours}</span>}
                  {point.exact && pickupId === point.id && <span class="hint">{t("doorLater")}</span>}
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <>
            <fieldset class="choices">
              <legend class="field-label">{t(how === "post" ? "postLabel" : "areaLabel")}</legend>
              {summary || areas.map((r) => (
                <label key={r.id} class="choice">
                  <input type="radio" name="area" checked={ruleId === r.id} onClick={() => choosePlace({ ruleId: r.id })} />
                  <span class="choice-what">
                    <strong>{r.label}</strong>
                    <span class="hint">{ruleText(r)}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {rule && short <= 0 && toFree > 0 && <p class="hint">{t(how === "post" ? "postToFree" : "toFree", { m: money(toFree) })}</p>}
            <label class="field">
              <span class="field-label">{t(how === "post" ? "postAddressLabel" : "addressLabel")}</span>
              <textarea name="address" rows={how === "post" ? 3 : 2} maxLength={200} autocomplete="street-address" placeholder={t(how === "post" ? "postAddressPlaceholder" : "addressPlaceholder")} value={address} aria-invalid={problems.address ? "true" : undefined} onInput={(event) => set({ address: event.currentTarget.value })} />
              {problems.address && <span class="problem">{problems.address}</span>}
            </label>
          </>
        )}
        {problems.where && (
          <p class="problem" role="alert">
            {problems.where}
          </p>
        )}
        {how !== "pickup" && rule && short > 0 && !problems.where && <p class="problem">{t("short", { m: money(short) })}</p>}
        {/* (no times to book here: which days, to go by when they settle one) */}
        {!booking && how !== "post" && <SomeDays goods={items} />}
      </section>}

      {/* 预约时间: a day, then a time (full ones can't be picked); what's mailed books none */}
      {!review && booking && (
        <SlotPicker
          door={how !== "pickup"}
          days={times}
          now={page.now}
          first={dayAsked(page.shop.slug)}
          none={page.slots?.length && !times.length ? <Apart days={page.slots.filter((day) => day.slots.some((slot) => !slot.full))} goods={items} onLeave={onLater} /> : null}
          picked={selected || kept ? form.slot : null}
          kept={kept}
          takenUp={takenUp}
          problem={problems.slot ?? null}
          onPick={(at) => {
            set({ slot: at });
            felt();
            if (how === "pickup" && sheet.current) focusNext(sheet.current, ".checkout-name, .who-card");
          }}
        >
          <SomeDays goods={items} days={page.slots ?? []} />
          <LeftOut goods={later} onBack={() => onLater?.([])} />
        </SlotPicker>
      )}

      <section class="checkout-part">
        <StepTitle done={!!name.trim() && (!!was || !!phoneDigits(phone))}>{t(gifted ? "presentYou" : "contactLabel")}</StepTitle>
        {/* 示例店 (T72): the order is only a demo, and nobody's real name or number belongs in it: made-up ones at a tap */}
        {page.shop.demo && (
          <p class="demo-note" role="note">
            {t("demoCheckout")}{" "}
            {whoOpen && !was && (
              <button type="button" class="link-btn" onClick={() => set({ name: t("demoName"), phone: `604555${String(100 + Math.floor(Math.random() * 100)).padStart(4, "0")}` })}>
                {t("demoFill")}
              </button>
            )}
          </p>
        )}
        {whoOpen ? (
          <>
            <label class="field">
              <span class="field-label">{t("name")}</span>
              <input class="checkout-name" type="text" name="name" maxLength={30} autocomplete="name" placeholder={t("namePlaceholder")} value={name} aria-invalid={problems.name ? "true" : undefined} onInput={(event) => set({ name: event.currentTarget.value })} />
              {problems.name ? <span class="problem">{problems.name}</span> : page.offer.roster === "names" && <span class="hint">{t("nameShown")}</span>}
            </label>
            <label class="field">
              <span class="field-label">{t("phone")}</span>
              <input type="tel" name="phone" inputMode="tel" maxLength={24} autocomplete="tel" placeholder={t("phonePlaceholder")} value={was ? `···· ${was.tail}` : phone} readOnly={!!was} aria-invalid={problems.phone ? "true" : undefined} onInput={(event) => set({ phone: event.currentTarget.value })} />
              {problems.phone ? <span class="problem">{problems.phone}</span> : was && <span class="hint">{t("phoneFixed")}</span>}
            </label>
          </>
        ) : (
          <div class="who-card" tabIndex={-1}>
            <span class="who-mark" aria-hidden="true">
              {initial(name)}
            </span>
            <span class="who-what">
              <strong>{name.trim()}</strong>
              <span class="hint">
                {phoneText(phoneDigits(phone) ?? "")}
                {wechat.trim() && ` · ${t("wechatShort")} ${wechat.trim()}`}
              </span>
              {page.offer.roster === "names" && <span class="hint">{t("nameShown")}</span>}
            </span>
            <button type="button" class="link-btn" aria-label={t("whoChangeLabel")} onClick={() => setWhoOpen(true)}>
              {t("whoChange")}
            </button>
          </div>
        )}
        {/* the extras: a WeChat ID (kept with who, so it's on the card once there is one) and a note for this order */}
        {whoOpen && (extras ? (
          <label class="field">
            <span class="field-label">{t("wechat")}</span>
            <input type="text" name="wechat" maxLength={40} autocomplete="off" autocapitalize="off" placeholder={t("wechatPlaceholder")} value={wechat} onInput={(event) => set({ wechat: event.currentTarget.value })} />
          </label>
        ) : (
          <button type="button" class="link-btn more-btn" onClick={() => setExtras(true)}>
            <IconPlus size={16} />
            {t("addExtras")}
          </button>
        ))}
        {(whoOpen ? extras : noteOpen) ? (
          <label class="field">
            <span class="field-label">{t("note")}</span>
            <textarea name="note" rows={2} maxLength={300} placeholder={t("notePlaceholder")} value={note} onInput={(event) => set({ note: event.currentTarget.value })} />
          </label>
        ) : (
          !whoOpen && (
            <button type="button" class="link-btn more-btn" onClick={() => setNoteOpen(true)}>
              <IconPlus size={16} />
              {t("addNote")}
            </button>
          )
        )}
      </section>

      {review ? (
        <>
          {review.after.rule && <p class="hint">{address}</p>}
          <QuoteReview {...review} />
          <button type="button" class="link-btn" onClick={() => setReview(null)}>{t("quoteEdit")}</button>
        </>
      ) : <section class="checkout-part">
        <h2 class="panel-title">{t("goods")}</h2>
        {together?.said}
        <ul class="sum-lines sum-lines-pics">
          {lines.map(({ item, qty, amount }) => (
            <li key={item.id}>
              <span class="sum-what">
                {item.photo ? (
                  <img class="sum-pic" src={photoUrl(item.photo, true)} alt="" width={44} height={44} decoding="async" />
                ) : (
                  <span class="sum-pic sum-pic-none" aria-hidden="true">
                    {initial(item.name)}
                  </span>
                )}
                <span>
                  {fullName(item)} <span class="hint">{`×\u00a0${qtyText(item.unit, qty)}`}</span>
                  <MealNote meal={item.meal} />
                </span>
              </span>
              <span>{money(amount)}</span>
            </li>
          ))}
        </ul>
        {/* 万一没货 (T199): with one good, its shop asks anyway; one that's wrapped has nobody to say when yet */}
        {lines.length > 1 && !asks && (
          <label class="field if-out">
            <span class="field-label">{t("ifOut")}</span>
            <select name="if-out" value={form.ifOut ?? ""} onChange={(event) => set({ ifOut: event.currentTarget.value as IfOut })}>
              {IF_OUTS.map(([value, word]) => (
                <option key={value} value={value}>
                  {t(word)}
                </option>
              ))}
            </select>
          </label>
        )}
        {/* a code, where the group buy has codes (or the order being changed has one) */}
        {(page.codes || code) && <CodeField offerId={page.offer.id} phone={was ? "" : phone} goods={left} applied={code} auto={auto !== null} problem={problems.code ?? null} onApplied={(check) => set({ code: check, codeSet: true })} />}
        <SpendNudge deals={page.deals} goods={left} />
        {shopTax?.tips && <TipPick base={tipBase} pick={tipPick} own={form.tipOwn ?? ""} onPick={(pick) => set({ tip: pick })} onOwn={(typed) => set({ tip: "own", tipOwn: typed })} />}
        <dl class="sums">
          {/* (nothing taken off or put on: the total says it) */}
          {(saved > 0 || discounts.length > 0 || (how !== "pickup" && !!rule) || !!(quote.gst || quote.pst || quote.tip)) && (
            <div>
              <dt>{t(estimate ? "goodsEstimate" : "goods")}</dt>
              {/* (at the prices before, where the next line takes off what they save: the lines add up to the total) */}
              <dd>{money(goods + saved)}</dd>
            </div>
          )}
          {/* what its prices before save (src/client/ui/common.tsx Was) */}
          {saved > 0 && (
            <div class="sums-saved">
              <dt>{t("savedLine")}</dt>
              <dd>−{money(saved)}</dd>
            </div>
          )}
          <DealLines deals={discounts} />
          {how !== "pickup" && rule && (
            <div>
              <dt>{t(how === "post" ? "postFee" : "fee")}</dt>
              <dd>{fee ? money(fee) : t("free")}</dd>
            </div>
          )}
          <TaxLines gst={quote.gst} pst={quote.pst} tip={quote.tip} rates={ratesOf(shopTax)} />
          <div class="sums-total">
            <dt>
              {t(estimate ? "totalEstimate" : "total")}
              {/* (all that came off, in a word: T245) */}
              {saved + off > 0 && <span class="sums-off">{t("sumsOff", { m: money(saved + off) })}</span>}
            </dt>
            <dd>{money(total)}</dd>
          </div>
        </dl>
        {estimate && <p class="hint">{t("weighNote")}</p>}
        {/* (with how long the shop's word on it usually takes, T188, and until when it's still the buyer's to change: src/engine/order.ts buyerMayChange) */}
        <p class="hint">
          {asks ? t("presentLater") : page.shop.pace ? t("payNowPace", { pace: paceText(page.shop.pace) }) : t("payNow")}
          {!asks && !together && `${getLang() === "zh" ? "" : " "}${t(page.offer.kind === "store" ? "mayStill" : "mayStillGroup")}`}
        </p>
        <PayHow shop={page.shop} heading={null} />
        {aside && wrong}
        {aside && dock}
      </section>}
      </div>

      {!aside && wrong}

      <a class="link-btn foot-link" href={`${BASE}/privacy`} onClick={() => onPrivacy(form)}>{t("privacyLink")}</a>
      {!aside && dock}
      {children}
    </form>
  );
}

export { Extra, extrasOf };
came("checkout", { Checkout, Extra, extrasOf });
