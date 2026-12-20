// How the goods get to the buyer: a line that sums it up (2 个自提点 · 送 3 个区 · 可邮寄) and the
// sheet it opens with every pickup point, delivery area and way by post, with their terms. A group
// buy's page shows it under its title (Offer.tsx); a shop's page under its name, for its own goods
// (Shop.tsx), the way a delivery app's store says its fee and where it delivers before its menu.
import type { DeliveryRule, PickupPoint } from "../../engine/types";
import { cloneElement } from "preact";
import { createPortal } from "preact/compat";
import { getLang, pickupDayLabel, shortWeekday, slotDayWords, slotWords, t } from "../i18n";
import { useEffect, useState } from "preact/hooks";
import { vancouverDay } from "../../engine/time";
import { Good } from "./Good";
import { areas, isArea, pickupMatch, type PickupWindow, type PickupFilter, type PickupMatch } from "../../engine/areas";
import { clockOf, momentText, pickupDays } from "../../engine/slots";
import { STORE_CLOSES } from "../../engine/offer";
import { IconCheck, IconNext, IconPin, Lines, money, Sheet } from "./common";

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
  // Keep the sheet on the page, even when the filter moves the chips to a different section.
  const [open, setOpen] = useState<keyof PickupFilter | null>(null);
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
  return { filter, change, open, setOpen, active: !!(filter.day || filter.area || filter.method) };
}

interface PickupChoices {
  days?: string[];
  areas?: string[];
  methods?: ("pickup" | "delivery")[];
}

type PickupProps = ReturnType<typeof usePickup> & { choices?: PickupChoices };

function pickupFields(choices?: PickupChoices) {
  const dates = pickupDays(Date.now());
  const fields = {
    day: {
      title: t("findDay"),
      options: [{ value: "", label: t("anyDay") }, ...dates.map((value, offset) => ({ value, label: pickupDayLabel(value, offset) }))],
    },
    area: {
      title: t("findArea"),
      options: [{ value: "", label: t("anyArea") }, ...areas.map(one => ({ value: one.id, label: one[getLang()] }))],
    },
    method: {
      title: t("findMethod"),
      options: [{ value: "", label: t("eitherWay") }, { value: "pickup", label: t("pickup") }, { value: "delivery", label: t("delivery") }],
    },
  };
  const allowed: Record<keyof PickupFilter, string[] | undefined> = {
    day: choices?.days, area: choices?.areas, method: choices?.methods,
  };
  return { fields, allowed };
}

export function PickupLine({ filter, change, active, choices, open, setOpen }: PickupProps) {
  // Resolve the pressed label from the full list, even if this shop cannot fulfil it.
  const { fields, allowed } = pickupFields(choices);
  const visible = (["day", "area", "method"] as const).filter(field =>
    filter[field] || !allowed[field] || allowed[field].length >= 2
  );
  if (!visible.length) return null;

  return (
    <div class="tabs home-kinds" style={{ paddingBlock: "var(--space-1)" }}>
      {visible.map(field => {
        const { options } = fields[field];
        const selected = options.find(one => one.value === filter[field]) ?? options[0];
        return (
          <button key={field} type="button" class="tab" style={{ paddingInline: "var(--space-3)" }} aria-pressed={!!selected.value}
            aria-haspopup="dialog" aria-expanded={open === field} onClick={() => setOpen(field)}>
            {selected.label} <span aria-hidden="true">▾</span>
          </button>
        );
      })}
      {active && <button type="button" class="link-btn" style={{ flexShrink: 0 }} onClick={() => change({})}>{t("clearFind")}</button>}
    </div>
  );
}

export function PickupSheet({ filter, change, choices, open, setOpen }: PickupProps) {
  if (!open) return null;
  const { fields, allowed } = pickupFields(choices);
  const values = allowed[open];
  const options = fields[open].options.filter(({ value }) => !value || !values || values.includes(value));
  function pick(field: keyof PickupFilter, value: string) {
    const next = { ...filter, [field]: value || undefined };
    // Delivery has no structured area yet. The latest choice wins.
    if (field === "method" && value === "delivery") delete next.area;
    if (field === "area" && value && next.method === "delivery") delete next.method;
    change(next);
    setOpen(null);
  }
  return createPortal(
    <Sheet title={fields[open].title} onClose={() => setOpen(null)}>
      <ul class="mine">
        {options.map(({ value, label }) => {
          const selected = (filter[open] ?? "") === value;
          return (
            <li key={value}>
              <button type="button" class="row-btn" aria-pressed={selected} onClick={() => pick(open, value)}>
                <span class="mine-what">{selected ? <strong>{label}</strong> : label}</span>
                {selected && <IconCheck />}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>, document.body,
  );
}

function capacity(n: number) {
  const [before, after] = t("spotsLeft", { n }).split(String(n));
  return <> · {before}<span class="slot-left" key={n}>{n}</span>{after}</>;
}

export function pickupText({ closesAt, slot }: PickupMatch, cutoff = true, compact = false) {
  const when = slot && (compact ? `${shortWeekday(vancouverDay(slot.at))} ${clockOf(slot.at)}` : slotWords(slot));
  return (
    <>
      {cutoff && closesAt < STORE_CLOSES && `${t("orderBefore", { when: momentText(closesAt, getLang()) })} · `}
      {when ? t("pickupAt", { when }) : t("askTimes")}
      {slot?.left != null && capacity(slot.left)}
    </>
  );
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

/** Keep the original good-cell, including its price, offer badges and cart controls. */
export function TimedGood({ pickup, filtered, ...props }: Parameters<typeof Good>[0] & { pickup?: PickupMatch; filtered: boolean }) {
  const cell = Good(props);
  if (!pickup) return cell;
  const { closesAt } = pickup;
  const now = Date.now();
  const soon = closesAt > now && closesAt - now <= 86_400_000;
  const day = slotDayWords(vancouverDay(closesAt), vancouverDay(now)).top;
  return cloneElement(cell, {}, cell.props.children,
    <p class="hint">{pickupText(pickup, false, true)}</p>,
    soon && <p class="hint">{t("orderBefore", { when: `${day} ${clockOf(closesAt)}` })}</p>,
  );
}
