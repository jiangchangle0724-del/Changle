// 哪几天有 and 每天最多做几份 (T155, T156, src/engine/days.ts), as buyers see them: some of a shop's own goods are had on some
// days of the week only, the dish of each day at a home kitchen; of some there's only so much a day. Over its goods, the
// days side by side: a tap, and what can be had that day is what's there. At checkout, which of its goods aren't had every
// day, and which days have too little left of what; and, of goods that can't be had on any one day, which day's to order
// first: the rest wait in the cart for an order of their own.
import type { OfferPage, PublicItem } from "../../api";
import { useState } from "preact/hooks";
import { apart, daysText, hadOn, leftThen, shortOn, timesFor, type ADay, type OnDays } from "../../engine/days";
import { MILLI } from "../../engine/money";
import { weekdayOf, type SlotDay } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { fullName, type Unit } from "../../engine/types";
import { amountOf, getLang, pickupDayLabel, said, t } from "../i18n";
import { nowish } from "../now";
import { IconCheck, IconDown, IconNext, Sheet } from "./common";
import { onBody } from "./onbody";
import { tick } from "./haptic";

/** A good at checkout, and how much of it is `want`ed. */
type Good = ADay & { id: string; name: string; variant?: string; unit: Unit; want?: number };

/** "周二、周五有", "Tue, Fri only"; nothing for what's had every day. */
export const daysOf = (good: OnDays): string => (good.days?.length ? t("daysOnly", { days: daysText(good.days, getLang()) }) : "");
/** A day as its button says it: "明天", "周日 12/27". */
const dayName = (day: string): string => pickupDayLabel(day, Math.round((Date.parse(day) - Date.parse(vancouverDay(nowish()))) / 86_400_000));
const listed = (parts: readonly string[]): string => parts.join(getLang() === "zh" ? "、" : ", ");

/** The day picked on a shop's page: kept as its goods are looked at, and where its checkout starts. */
let asked: { slug: string; day: string } | null = null;
export const dayAsked = (slug: string): string | null => (asked?.slug === slug ? asked.day : null);
export const askDay = (slug: string, day: string | null): void => {
  asked = day ? { slug, day } : null;
};

/** Over a shop's goods: any day, or one of these (the one picked, tapped again, is let go). */
export function DayRow({ days, day, onDay }: { days: readonly string[]; day: string | undefined; onDay: (day: string | null) => void }) {
  const pick = (one: string | null) => {
    tick();
    onDay(one);
  };
  return (
    <div class="tabs home-kinds" role="group" aria-label={t("daysMenu")} data-scroll-row="menu-days">
      <button type="button" class="tab" aria-pressed={!day} onClick={() => pick(null)}>
        {t("anyDay")}
      </button>
      {days.map((one) => (
        <button type="button" key={one} class="tab" aria-pressed={day === one} onClick={() => pick(day === one ? null : one)}>
          {dayName(one)}
        </button>
      ))}
    </div>
  );
}

/** Goods named under a day, at most. */
const NAMED = 4;
/**
 * …over a menu in parts (T159), where the row of their names is there already: first in that row, the day picked, and
 * behind it the days, each with what's only had on some of them.
 */
export function DayPick({ days, day, goods, onDay }: { days: readonly string[]; day: string | undefined; goods: readonly (OnDays & { name: string; variant?: string; full?: readonly string[] })[]; onDay: (day: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const pick = (one: string | null) => {
    tick();
    onDay(one);
    setOpen(false);
  };
  const row = (one: string | null, name: string, line = "") => {
    const on = (day ?? null) === one;
    return (
      <li key={one ?? ""}>
        <button type="button" class="row-btn" aria-pressed={on} onClick={() => pick(one)}>
          <span class="mine-what">
            {on ? <strong>{name}</strong> : name}
            {line && <span class="hint">{line}</span>}
          </span>
          {on && <IconCheck />}
        </button>
      </li>
    );
  };
  return (
    <>
      <button type="button" class="day-pick" aria-haspopup="dialog" aria-expanded={open} aria-pressed={!!day} onClick={() => setOpen(true)}>
        <span class="hidden-words">{t("daysMenu")} </span>
        <span class="day-pick-in">
          {day ? dayName(day) : t("anyDay")}
          <IconDown size={14} />
        </span>
      </button>
      {open &&
        onBody(
          <Sheet title={t("daysMenu")} onClose={() => setOpen(false)}>
            <ul class="mine">
              {row(null, t("anyDay"))}
              {days.map((one) => row(one, dayName(one), listed([...new Set(goods.filter((good) => good.days?.length && hadOn(good, weekdayOf(one)) && !good.full?.includes(one)).map((good) => said(good.name)))].slice(0, NAMED))))}
            </ul>
          </Sheet>,
        )}
    </>
  );
}

const names = (goods: readonly Good[]): string => listed(goods.map((good) => said(fullName({ name: good.name, variant: good.variant ?? "" }))));

/** So few left for a day that it's said. */
const FEW = 5 * MILLI;
/** Days said of a good at once, the soonest. */
const SAID = 3;
// (a date's figures and the words after them stand apart: "周日 12/27 只剩 2 份", but "明天只剩 2 份")
const leftWords = ({ day, left }: { day: string; left: number }, unit: Unit): string => t(left ? "dayLeft" : "dayFull", { day: getLang() === "zh" ? dayName(day).replace(/\d$/, "$& ") : dayName(day), n: amountOf(unit, left) });
/** On a good's page: the days that can be booked (`days`) with few of it left, or none; nothing where there's plenty. */
export function daysLeft(days: readonly SlotDay[], good: Good): string {
  return timesFor(days, [{ days: good.days }])
    .flatMap(({ day }) => {
      const left = leftThen(good, day);
      return left !== null && left < (good.daily ?? 0) && left <= FEW ? [leftWords({ day, left }, good.unit)] : [];
    })
    .slice(0, SAID)
    .join(" · ");
}

/** No day that can be booked has this good: every one of its days is full (每天最多做几份), or none of them is open yet (哪几天有). Null where one has, and where it needs no day (by post). */
export function dayless(page: Pick<OfferPage, "slots" | "rules">, item: PublicItem): "full" | "later" | null {
  if (!page.slots?.length || page.rules.some((rule) => rule.kind === "post")) return null;
  const open = page.slots.filter((day) => day.slots.some((slot) => !slot.full));
  const least = { ...item, want: item.least };
  if (timesFor(open, [least]).length) return null;
  return shortOn(open, least).length ? "full" : item.days ? "later" : null;
}

/** At checkout: the ones of these that aren't had every day, each with its days; and, of the days that can be booked, those with less left of one than is wanted. */
export function SomeDays({ goods, days = [] }: { goods: readonly Good[]; days?: readonly SlotDay[] }) {
  const some = goods.filter((good) => good.days);
  const short = goods.flatMap((good) => {
    const list = shortOn(days, good).slice(0, SAID);
    return list.length ? [t("daysShort", { name: names([good]), list: listed(list.map((one) => leftWords(one, good.unit))) })] : [];
  });
  return (
    <>
      {some.length > 0 && <p class="hint">{t("daysSome", { goods: listed(some.map((good) => t("daysGood", { name: names([good]), days: daysText(good.days!, getLang()) }))) })}</p>}
      {short.map((line) => (
        <p class="hint" key={line}>
          {line}
        </p>
      ))}
    </>
  );
}

/** Few enough days are said one by one, more by their names in the week. */
const partDays = (days: readonly string[]): string => (days.length > SAID ? daysText([...new Set(days.map(weekdayOf))], getLang()) : listed(days.map(dayName)));
/**
 * In the place of the times, where no day that can be booked now has all of these: what can go together, to pick from; or,
 * where none of these is had on any of those days, that.
 */
export function Apart({ days, goods, onLeave }: { /** the days with times */ days: readonly SlotDay[]; goods: readonly Good[]; /** these are left in the cart; none: they can't be (an order being changed) */ onLeave?: (ids: string[]) => void }) {
  const parts = apart(days, goods);
  // (one good alone, or none of them on any day: there's nothing to order first)
  if (!parts.length || !onLeave) return <p class="problem">{t(parts.length ? "daysApartChange" : goods.some((good) => shortOn(days, good).length) ? "daysTooMany" : "daysNotYet")}</p>;
  return (
    <div class="stack">
      <p role="status">{t("daysApart")}</p>
      {parts.map((part) => (
        <button type="button" key={part.goods.map((good) => good.id).join()} class="choice" onClick={() => onLeave(part.rest.map((good) => good.id))}>
          <span class="choice-what">
            <strong>{partDays(part.days)}</strong>
            <span class="hint">{names(part.goods)}</span>
          </span>
          <IconNext size={16} />
        </button>
      ))}
    </div>
  );
}

/** The ones left in the cart for another order, and the way to have them back in this one. */
export function LeftOut({ goods, onBack }: { goods: readonly Good[]; onBack: () => void }) {
  if (!goods.length) return null;
  return (
    <div class="known">
      <span class="hint">{t("daysLeft", { goods: names(goods) })}</span>
      <button type="button" class="link-btn" onClick={onBack}>
        {t("daysBack")}
      </button>
    </div>
  );
}
