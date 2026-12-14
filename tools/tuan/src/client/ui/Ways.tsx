// How the goods get to the buyer: a line that sums it up (2 个自提点 · 送 3 个区 · 可邮寄) and the
// sheet it opens with every pickup point, delivery area and way by post, with their terms. A group
// buy's page shows it under its title (Offer.tsx); a shop's page under its name, for its own goods
// (Shop.tsx), the way a delivery app's store says its fee and where it delivers before its menu.
import type { DeliveryRule, PickupPoint } from "../../engine/types";
import { getLang, slotDayWords, slotWords, t } from "../i18n";
import { useEffect, useState } from "preact/hooks";
import { vancouverDay } from "../../engine/time";
import { Good } from "./Good";
import { areas, isArea, pickupMatch, type PickupWindow, type PickupFilter, type PickupMatch } from "../../engine/areas";
import { momentText, pickupDays, weekdayOf } from "../../engine/slots";
import { STORE_CLOSES } from "../../engine/offer";
import { IconNext, IconPin, Lines, money, Sheet } from "./common";

/** A delivery rule's terms in a line (by post in its own words: 邮费, 包邮). */
export const ruleText = (rule: DeliveryRule): string => {
  const post = rule.kind === "post";
  return [
    rule.min > 0 ? t("minLine", { m: money(rule.min) }) : "",
    rule.fee > 0 ? t(post ? "postFeeLine" : "feeLine", { m: money(rule.fee) }) : t(post ? "postFreeLine" : "freeLine"),
    rule.fee > 0 && rule.freeFrom !== null ? t(post ? "postFreeFromLine" : "freeFromLine", { m: money(rule.freeFrom) }) : "",
    rule.hours,
  ]
    .filter(Boolean)
    .join(" · ");
};

/** The ways in a line; tapped, all of them (HowSheet). */
export function HowChip({ points, rules, onOpen }: { points: PickupPoint[]; rules: DeliveryRule[]; onOpen: () => void }) {
  const areas = rules.filter((rule) => rule.kind !== "post").length;
  const post = rules.some((rule) => rule.kind === "post");
  return (
    <button type="button" class="how-chip" onClick={onOpen}>
      <IconPin />
      <span>{[points.length ? t("pickupCount", { n: points.length }) : "", areas ? t("deliveryCount", { n: areas }) : "", post ? t("postCount") : ""].filter(Boolean).join(" · ")}</span>
      <IconNext size={16} />
    </button>
  );
}

/** Every pickup point (where, when), then delivery to the door, then by post, each with its terms. */
export function HowSheet({ points, rules, onClose }: { points: PickupPoint[]; rules: DeliveryRule[]; onClose: () => void }) {
  const areas = rules.filter((rule) => rule.kind !== "post");
  const posts = rules.filter((rule) => rule.kind === "post");
  return (
    <Sheet title={t("howToGet")} onClose={onClose}>
      {points.length > 0 && (
        <div class="fact">
          <h3>{t("pickup")}</h3>
          <ul class="places">
            {points.map((point) => (
              <li key={point.id}>
                <strong>{point.name}</strong>
                {point.address && <Lines text={point.address} class="hint" />}
                {point.hours && <span class="hint">{point.hours}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {[areas, posts].map(
        (some, at) =>
          some.length > 0 && (
            <div class="fact" key={at}>
              <h3>{t(at ? "post" : "delivery")}</h3>
              <ul class="places">
                {some.map((rule) => (
                  <li key={rule.id}>
                    <strong>{rule.label}</strong>
                    <span class="hint">{ruleText(rule)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ),
      )}
    </Sheet>
  );
}

const key = "tuan.pickup";
let remembered: PickupFilter = {};

export function pickupHere(): PickupFilter {
  let saved = remembered;
  try {
    saved = JSON.parse(localStorage.getItem(key) ?? "{}") ?? {};
  } catch {
    // Private browsing can limit storage to this document.
  }
  const { day, area, method } = saved;
  return {
    ...(day && pickupDays(Date.now()).includes(day) ? { day } : {}),
    ...(isArea(area) && method !== "delivery" ? { area } : {}),
    ...(method === "pickup" || method === "delivery" ? { method } : {}),
  };
}

export function usePickup() {
  const [filter, setFilter] = useState(pickupHere);
  function change(next: PickupFilter) {
    remembered = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // The next page in this app still has it.
    }
    setFilter(next);
  }
  useEffect(() => {
    const refresh = () => setFilter(pickupHere());
    window.addEventListener("pageshow", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return { filter, change, active: !!(filter.day || filter.area || filter.method) };
}

function weekday(day: string) {
  const index = weekdayOf(day);
  return getLang() === "zh" ? `周${"日一二三四五六"[index]}` : ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][index];
}

export function PickupLine({ filter, change, active }: ReturnType<typeof usePickup>) {
  const [expanded, expand] = useState(false);
  const dates = pickupDays(Date.now());
  const { day, area, method } = filter;
  const summary = [day ? weekday(day) : t("anyDay"), areas.find(one => one.id === area)?.[getLang()] ?? t("anyArea"), method ? t(method) : t("eitherWay")];
  return (
    <div class="stack">
      <button type="button" class="btn btn-quiet btn-block btn-sm" aria-expanded={expanded} aria-label={t("changeFind")} onClick={() => expand(!expanded)}>
        <IconPin />
        <span>{summary.join(" · ")}</span>
        <strong>{t("changeFind")}</strong>
      </button>
      {expanded && (
        <>
          <label class="field">
            <span class="field-label">{t("findDay")}</span>
            <select value={day ?? ""} onChange={e => change({ ...filter, day: e.currentTarget.value || undefined })}>
              <option value="">{t("anyDay")}</option>
              {dates.map(date => <option key={date} value={date}>{weekday(date)} · {slotDayWords(date, dates[0]).date}</option>)}
            </select>
          </label>
          <label class="field">
            <span class="field-label">{t("findArea")}</span>
            <select value={area ?? ""} disabled={method === "delivery"} onChange={e => change({ ...filter, area: e.currentTarget.value || undefined })}>
              <option value="">{t("anyArea")}</option>
              {areas.map(one => <option key={one.id} value={one.id}>{one[getLang()]}</option>)}
            </select>
          </label>
          <label class="field">
            <span class="field-label">{t("findMethod")}</span>
            <select value={method ?? ""} onChange={e => {
              const way = e.currentTarget.value;
              change({ ...filter, method: way === "pickup" || way === "delivery" ? way : undefined, area: way === "delivery" ? undefined : area });
            }}>
              <option value="">{t("eitherWay")}</option>
              <option value="pickup">{t("pickup")}</option>
              <option value="delivery">{t("delivery")}</option>
            </select>
          </label>
          {active && <button type="button" class="link-btn" onClick={() => change({})}>{t("clearFind")}</button>}
        </>
      )}
    </div>
  );
}

export function pickupText({ closesAt, slot }: PickupMatch, cutoff = true) {
  return [
    cutoff && closesAt < STORE_CLOSES && t("orderBefore", { when: momentText(closesAt, getLang()) }),
    slot ? slotWords(slot) : t("askTimes"),
    slot?.left != null && t("spotsLeft", { n: slot.left }),
  ].filter(Boolean).join(" · ");
}

/** Reuse the buyerRead response when changing a filter, including on Back. */
export function matchesFor(windows: Record<string, PickupWindow> | undefined, filter: PickupFilter, now: number) {
  const offers = new Map<string, PickupMatch>();
  const shops = new Map<string, PickupMatch>();
  for (const [id, entry] of Object.entries(windows ?? {})) {
    const match = pickupMatch({
      state: "open", inStock: true, closesAt: entry.closesAt,
      points: entry.areas.map(area => ({ area })),
      rules: entry.delivery ? [{ kind: "area" }] : [],
      slots: entry.times?.map(slot => ({ day: vancouverDay(slot.at), slots: [slot] })) ?? null,
    }, filter, now);
    if (!match) continue;
    offers.set(id, match);
    const previous = shops.get(entry.shop);
    if (!previous || (match.slot && (!previous.slot || match.slot.at < previous.slot.at))) shops.set(entry.shop, match);
  }
  return { offers, shops };
}

/** Keep the time outside the tile's single-line price and deal labels. */
export function TimedGood({ pickup, ...props }: Parameters<typeof Good>[0] & { pickup?: PickupMatch }) {
  if (!pickup) return <Good {...props} />;
  return (
    <li>
      <ul><Good {...props} /></ul>
      <p class="hint">{pickupText(pickup)}</p>
    </li>
  );
}
