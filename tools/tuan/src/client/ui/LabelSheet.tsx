// 袋子标签 (T142): one label for each order of a pickup point or a delivery area, or of all of them, to stick on its bag. On
// the paper this merchant has (kept on this phone): a sheet of ten labels, plain paper to cut apart, or a label printer's
// 4 by 6 inches. Drawn here (ui/labels.ts), so nobody's name goes anywhere; only the end of a phone number is on it.
// A script of its own, fetched when it's asked for (MyOffer.tsx).
import "../i18n-labels";
import { useState } from "preact/hooks";
import { PAPERS, PAPER_KINDS, pagesOf, type PaperKind, perPage } from "../../engine/labels";
import { MILLI, plainDollars } from "../../engine/money";
import type { BookedOrder } from "../../engine/order";
import { tailOf } from "../../engine/phone";
import { bagsOf } from "../../engine/party";
import { askedOf, comesFor } from "../../engine/present";
import { slotOf } from "../../engine/slots";
import { dueOf, type PlaceTotal } from "../../engine/summary";
import { fetched } from "../again";
import { amountOf, slotWords, t, type Key } from "../i18n";
import { Sheet, Stepper, useLang } from "./common";
import { tick } from "./haptic";
import type { Label } from "./labels";
import { PrintPages } from "./PosterView";
import { type MyOfferPage, ordersAt, wayOf } from "./sheets";

const KEPT = "tuan.labels";
const PAPER_WORDS: Record<PaperKind, [Key, Key]> = { sheet: ["lbSheet", "lbSheetHint"], plain: ["lbPlain", "lbPlainHint"], roll: ["lbRoll", "lbRollHint"] };
function keptPaper(): PaperKind {
  try {
    const kept = localStorage.getItem(KEPT) as PaperKind | null;
    return kept && PAPER_KINDS.includes(kept) ? kept : "sheet";
  } catch {
    return "sheet";
  }
}

/** Orders still to hand over; where all of them have been, all of them. */
const toHand = (orders: readonly BookedOrder[]): BookedOrder[] => {
  const left = orders.filter((order) => order.pickedAt === null);
  return left.length ? left : [...orders];
};
const line = (text: string): string => text.replace(/\s*\n\s*/g, " ").trim();

function labelOf(page: MyOfferPage, order: BookedOrder): Label {
  const point = order.point ?? page.points.find((one) => one.id === order.pickupId);
  const rule = order.rule ?? page.rules.find((one) => one.id === order.ruleId);
  const who = comesFor(order);
  const note = askedOf(order);
  const slot = slotOf(order);
  const when = slot ? slotWords(slot) : (point ?? rule)?.hours ?? "";
  const place = order.how === "pickup" ? point?.name ?? "" : line(order.address) || rule?.label || "";
  return {
    no: String(order.seq),
    // (送礼物, T158: whose bag it is, and nothing on it of what it cost)
    name: who.name,
    tail: tailOf(who.phone),
    code: order.code,
    where: [t(wayOf(page, order.how, order.ruleId)), place, line(when)].filter(Boolean).join(" · "),
    // (a 套餐, with each thing in it under it: that's what goes in the bag)
    goods: order.lines.flatMap((one) => [{ name: one.name, qty: `× ${amountOf(one.unit, one.actual ?? one.qty)}` }, ...(one.meal ?? []).map((part) => ({ name: `· ${part.name}`, qty: `× ${(part.qty * one.qty) / MILLI}` }))]),
    note: [order.to?.words && line(t("giftCard", { words: order.to.words })), note && line(t("orderNote", { note }))].filter(Boolean).join(" · "),
    pay: order.to ? t("giftHid") : order.paidAt !== null ? t("lbPaid") : order.final === null ? t("lbWeigh") : t("lbDue", { m: plainDollars(dueOf(order)) }),
    owed: !order.to && order.paidAt === null && order.final !== null,
  };
}

/** One's bag each, of an order several people filled (一起点, T169): its own things and its own name, and which of how many it is; what's owed is on the first. */
function labelsOf(page: MyOfferPage, order: BookedOrder): Label[] {
  const whole = labelOf(page, order);
  const bags = bagsOf(order);
  if (bags.length < 2) return [whole];
  return bags.map(({ name, lines }, n) => ({
    ...whole,
    name,
    tail: n ? "" : whole.tail,
    goods: order.lines.flatMap((one) => {
      const theirs = lines.find((line) => line.itemId === one.itemId && line.name === one.name);
      if (!theirs) return [];
      // (weighed, and only theirs: what the scale said)
      const qty = one.actual !== null && theirs.qty === one.qty ? one.actual : theirs.qty;
      return [{ name: one.name, qty: `× ${amountOf(one.unit, qty)}` }, ...(one.meal ?? []).map((part) => ({ name: `· ${part.name}`, qty: `× ${(part.qty * theirs.qty) / MILLI}` }))];
    }),
    note: [t("lbWith", { name: whole.name || `#${whole.no}`, all: bags.length, n: n + 1 }), !n && whole.note].filter(Boolean).join(" · "),
    pay: n ? "" : whole.pay,
    owed: !n && whole.owed,
  }));
}

/** `place`: the one it was asked for from, whose orders are offered first; left out, all of them. */
export function LabelSheet({ page, place, onClose }: { page: MyOfferPage; place?: PlaceTotal; onClose: () => void }) {
  useLang();
  const { places } = page.summary;
  const [all, setAll] = useState(!place);
  const [kind, setKind] = useState(keptPaper);
  const [used, setUsed] = useState(0);
  const bags = (some: readonly BookedOrder[]) => some.flatMap((order) => labelsOf(page, order).map((label) => ({ order, label })));
  const here = bags(place ? toHand(ordersAt(page, place.how, place.id)) : []);
  const every = bags(toHand(places.flatMap((one) => ordersAt(page, one.how, one.id))));
  const orders = (all ? every : here).map(({ order }) => order);
  const gone = kind === "sheet" ? used : 0;
  const labels = (all ? every : here).map(({ label }) => label);
  const pages = pagesOf(kind, labels.length, gone);
  const paper = PAPERS[kind].page;
  const name = `${page.offer.kind === "store" ? page.shop.name : page.offer.title} ${t("lbFile")}`;
  const which = (on: boolean, words: string, pick: () => void) => (
    <button type="button" class="seg-btn" aria-pressed={on} onClick={pick}>
      {words}
    </button>
  );
  return (
    <Sheet title={t("lbTitle")} onClose={onClose}>
      <p class="hint">{t("lbLead")}</p>
      {place && places.length > 1 && (
        <div class="seg" role="group" aria-label={t("lbWhich")}>
          {which(!all, t("lbHere", { n: here.length }), () => setAll(false))}
          {which(all, t("lbAll", { n: every.length }), () => setAll(true))}
        </div>
      )}
      <fieldset class="choices">
        <legend class="field-label">{t("lbPaper")}</legend>
        {PAPER_KINDS.map((one) => (
          <label key={one} class="choice">
            <input
              type="radio"
              name="paper"
              checked={kind === one}
              onChange={() => {
                setKind(one);
                try {
                  localStorage.setItem(KEPT, one);
                } catch {
                  // (asked again next time)
                }
              }}
            />
            <span class="choice-what">
              <strong>{t(PAPER_WORDS[one][0])}</strong>
              <span class="hint">{t(PAPER_WORDS[one][1])}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {kind === "sheet" && (
        <div class="row-between">
          <span class="choice-what">
            <span class="field-label">{t("lbUsed")}</span>
            <span class="hint">{t("lbUsedHint")}</span>
          </span>
          <Stepper
            text={String(used)}
            lessLabel={t("lbUsedLess")}
            moreLabel={t("lbUsedMore")}
            onLess={() => (setUsed(Math.max(0, used - 1)), tick())}
            onMore={() => (setUsed(Math.min(perPage(kind) - 1, used + 1)), tick())}
            canMore={used < perPage(kind) - 1}
          />
        </div>
      )}
      {kind !== "plain" && <p class="hint">{t("lbScale")}</p>}
      <PrintPages
        name={name}
        pages={pages}
        printed={`${kind}/${gone}/${all}/${orders.map((order) => `${order.code}${order.rev}${order.paidAt ?? ""}`).join()}`}
        size={[Math.round(paper[0] * 150), Math.round(paper[1] * 150)]}
        paper={paper}
        draw={async (n, fine) => (await fetched(() => import("./labels"))).drawLabels({ kind, labels, page: n, used: gone, shop: page.shop.name, more: (left) => t("lbMore", { n: left }), fine })}
      />
    </Sheet>
  );
}
