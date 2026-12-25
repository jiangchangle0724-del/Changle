// 哪几天有 (T155, src/engine/days.ts), as buyers see it: some of a shop's own goods are had on some days of the week only,
// the dish of each day at a home kitchen. Over its goods, the days side by side: a tap, and what can be had that day is
// what's there. At checkout, which of its goods aren't had every day; and, of goods that are never had on the same day,
// which day's to order first: the rest wait in the cart for an order of their own.
import { apart, daysText, type OnDays } from "../../engine/days";
import type { SlotDay } from "../../engine/slots";
import { fullName } from "../../engine/types";
import { vancouverDay } from "../../engine/time";
import { getLang, pickupDayLabel, said, t } from "../i18n";
import { IconNext } from "./common";
import { tick } from "./haptic";

type Good = OnDays & { id: string; name: string; variant?: string };

/** "周二、周五有", "Tue, Fri only"; nothing for what's had every day. */
export const daysOf = (good: OnDays): string => (good.days?.length ? t("daysOnly", { days: daysText(good.days, getLang()) }) : "");

/** The day picked on a shop's page: kept as its goods are looked at, and where its checkout starts. */
let asked: { slug: string; day: string } | null = null;
export const dayAsked = (slug: string): string | null => (asked?.slug === slug ? asked.day : null);
export const askDay = (slug: string, day: string | null): void => {
  asked = day ? { slug, day } : null;
};

/** Over a shop's goods: any day, or one of these (the one picked, tapped again, is let go). */
export function DayRow({ days, day, onDay }: { days: readonly string[]; day: string | undefined; onDay: (day: string | null) => void }) {
  const today = Date.parse(vancouverDay(Date.now()));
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
          {pickupDayLabel(one, Math.round((Date.parse(one) - today) / 86_400_000))}
        </button>
      ))}
    </div>
  );
}

const names = (goods: readonly Good[]): string => goods.map((good) => said(fullName({ name: good.name, variant: good.variant ?? "" }))).join(getLang() === "zh" ? "、" : ", ");

/** At checkout: the ones of these that aren't had every day, each with its days. */
export function SomeDays({ goods }: { goods: readonly Good[] }) {
  const some = goods.filter((good) => good.days);
  if (!some.length) return null;
  return <p class="hint">{t("daysSome", { goods: some.map((good) => t("daysGood", { name: names([good]), days: daysText(good.days!, getLang()) })).join(getLang() === "zh" ? "、" : ", ") })}</p>;
}

/**
 * In the place of the times, where no day that can be booked now has all of these: what can go together, to pick from; or,
 * where none of these is had on any of those days, that.
 */
export function Apart({ days, goods, onLeave }: { /** the days with times */ days: readonly SlotDay[]; goods: readonly Good[]; /** these are left in the cart; none: they can't be (an order being changed) */ onLeave?: (ids: string[]) => void }) {
  const parts = apart(days, goods);
  if (!parts.length || !onLeave) return <p class="problem">{t(parts.length ? "daysApartChange" : "daysNotYet")}</p>;
  return (
    <div class="stack">
      <p role="status">{t("daysApart")}</p>
      {parts.map((part) => (
        <button type="button" key={part.goods.map((good) => good.id).join()} class="choice" onClick={() => onLeave(part.rest.map((good) => good.id))}>
          <span class="choice-what">
            <strong>{daysText(part.days, getLang())}</strong>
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
