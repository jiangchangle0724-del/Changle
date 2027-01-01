// How the goods get to the buyer: every pickup point, delivery area and way by post, with their terms,
// in the sheet the pickup slip opens (Slip.tsx); and home's choice of a day, an area and a way.
import type { DeliveryRule, PickupPoint } from "../../engine/types";

import { clockText, getLang, pickupDayLabel, shortWeekday, slotDayWords, slotWords, t } from "../i18n";
import { nowish } from "../now";
import { useEffect, useRef, useState } from "preact/hooks";
import { vancouverDay } from "../../engine/time";
import { Good } from "./Good";
import { onBody } from "./onbody";
import { areas, isArea, pickupMatch, type PickupWindow, type PickupFilter, type PickupMatch } from "../../engine/areas";
import { momentText, pickupDays } from "../../engine/slots";
import { STORE_CLOSES } from "../../engine/offer";
import { IconCheck, IconDown, Lines, money, Sheet } from "./common";
import { tick } from "./haptic";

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
                {point.exact && <span class="hint">{t("doorLater")}</span>}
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
    ...(day && pickupDays(nowish()).includes(day) ? { day } : {}),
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
    // (chosen on another page meanwhile; the same choice is the same one, and nothing is asked for again)
    const refresh = () => setFilter((was) => {
      const now = pickupHere();
      return was.day === now.day && was.area === now.area && was.method === now.method ? was : now;
    });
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
  const dates = pickupDays(nowish());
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

/** The days with a time still free, of those these offers let buyers book. */
export function freeDays(windows: Record<string, PickupWindow> | undefined): Set<string> {
  return new Set(Object.values(windows ?? {}).flatMap((entry) => entry.times?.filter((slot) => !slot.full).map((slot) => vancouverDay(slot.at)) ?? []));
}

/**
 * 哪天取 on home (T77): the days ahead side by side, as on a calendar, a dot under each with something
 * free to book, one tap to keep only what can be had that day. The area and the way open in a sheet,
 * beside the question.
 */
export function DayStrip({ filter, change, open, setOpen, free }: PickupProps & { free: Set<string> }) {
  const { fields } = pickupFields();
  const now = nowish();
  const days = pickupDays(now);
  const strip = useRef<HTMLDivElement>(null);
  // (a day remembered from last time is in sight)
  useEffect(() => {
    const on = strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on && strip.current) strip.current.scrollLeft = on.offsetLeft - (strip.current.clientWidth - on.offsetWidth) / 2;
  }, []);
  const pick = (day?: string) => {
    tick();
    change({ ...filter, day });
  };
  return (
    <section class="when" aria-labelledby="when-title">
      <div class="when-head">
        <h2 class="when-title" id="when-title">
          {t("homeWhen")}
        </h2>
        {(["area", "method"] as const).map((field) => {
          const { options } = fields[field];
          const selected = options.find((one) => one.value === filter[field]) ?? options[0];
          return (
            <button key={field} type="button" class="when-more" aria-pressed={!!selected.value} aria-haspopup="dialog" aria-expanded={open === field} onClick={() => setOpen(field)}>
              {selected.label}
              <IconDown />
            </button>
          );
        })}
        {(filter.area || filter.method) && (
          <button type="button" class="link-btn" onClick={() => change({})}>
            {t("clearFind")}
          </button>
        )}
      </div>
      <div class="when-days" role="group" aria-labelledby="when-title" data-scroll-row="days" ref={strip}>
        <button type="button" class="when-day when-any" aria-pressed={!filter.day} onClick={() => pick()}>
          {t("dayAny")}
        </button>
        {days.map((day) => {
          const { top, date } = slotDayWords(day, vancouverDay(now));
          return (
            <button key={day} type="button" class={free.has(day) ? "when-day when-free" : "when-day"} aria-pressed={filter.day === day} aria-label={`${top} ${Number(day.slice(8))} · ${date}`} onClick={() => pick(filter.day === day ? undefined : day)}>
              {/* (what's read begins with what's seen: so a voice can ask for it too) */}
              <span class="when-week">{top}</span>{" "}
              <strong class="when-n">{Number(day.slice(8))}</strong>
            </button>
          );
        })}
      </div>
    </section>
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
  return onBody(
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
    </Sheet>,
  );
}

function capacity(n: number) {
  const [before, after] = t("spotsLeft", { n }).split(String(n));
  return <> · {before}<span class="slot-left" key={n}>{n}</span>{after}</>;
}

export function pickupText({ closesAt, slot }: PickupMatch, cutoff = true, compact = false) {
  const when = slot && (compact ? `${shortWeekday(vancouverDay(slot.at))} ${clockText(slot.from ?? slot.at)}` : slotWords(slot));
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
  if (!pickup) return Good(props);
  const { closesAt } = pickup;
  const now = nowish();
  const soon = closesAt > now && closesAt - now <= 86_400_000;
  const day = slotDayWords(vancouverDay(closesAt), vancouverDay(now)).top;
  // (its first time free, in a few words; where the shop sets none, nothing: the good's own page says to ask. One that's had
  // on some days only says which, T155)
  const when = [
    pickup.slot && !props.good.days && t("pickupAt", { when: `${shortWeekday(vancouverDay(pickup.slot.at))} ${clockText(pickup.slot.from ?? pickup.slot.at)}` }),
    soon && t("orderBefore", { when: `${day} ${clockText(closesAt)}` }),
  ].filter((line): line is string => !!line);
  return Good({ ...props, when });
}
