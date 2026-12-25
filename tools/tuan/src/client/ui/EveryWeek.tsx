// 每周都开 (T154, src/engine/rolls.ts), for a merchant: the tick in the editor, with when the next one takes orders and what it'll
// be; and on a group buy's own page, the next one that's up, why it waits, or what's to come, with a week left out or
// no more of them a tap away. The words come with it (i18n-week.ts).
import "../i18n-week";
import type { MyOfferPage } from "../../api";
import { BASE } from "../../base";
import { heldOf, nextTimes, nextTitle, opensOf, opensParts, weeklyOut, type Weekly } from "../../engine/rolls";
import { t, whenText } from "../i18n";
import { IconCheck, IconNext } from "./common";

/** The week as a merchant's: from Monday. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
/** Where the hour starts when a day is chosen: ten in the morning. */
const HOUR = "10:00";

/** When the next one opens (none said: as it's put up) and closes, in a line. `after`: when the one before it closes, which may be when it opens. */
const timesOf = (one: { opensAt: number | null; closesAt: number }, after?: number): string =>
  one.opensAt === null ? t("closesAt", { when: whenText(one.closesAt) }) : t(one.opensAt === after ? "wkTimesOnce" : "wkTimes", { open: whenText(one.opensAt), close: whenText(one.closesAt) });

export function WeeklyPart({ weekly, onChange, title, goods, closesAt, now }: { weekly: Weekly | null; onChange: (weekly: Weekly | null) => void; title: string; goods: readonly string[]; /** when this one closes, as typed (null: not a time) */ closesAt: number | null; now: number }) {
  const on = weekly?.opens == null ? null : opensParts(weekly.opens);
  const next = weekly && closesAt !== null && closesAt > now ? nextTimes(closesAt, weekly, now) : null;
  const week = t("editSlotsWeek").split(" ");
  const set = (day: number, clock: string) => {
    const opens = opensOf(day, clock);
    if (opens !== null) onChange({ ...weekly, opens });
  };
  return (
    <>
      <label class="choice choice-tick">
        <input type="checkbox" name="weekly" checked={!!weekly} onChange={(event) => onChange(event.currentTarget.checked ? { opens: null } : null)} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="choice-what">
          {t("wkTick")}
          <span class="hint">{t("wkTickLine")}</span>
        </span>
      </label>
      {weekly && (
        <>
          <div class={on ? "fields-two" : undefined}>
            <label class="field">
              <span class="field-label">{t("wkWhen")}</span>
              <select name="weekly-day" value={on ? String(on.day) : ""} onChange={(event) => (event.currentTarget.value === "" ? onChange({ ...weekly, opens: null }) : set(Number(event.currentTarget.value), on?.clock ?? HOUR))}>
                <option value="">{t("wkAtOnce")}</option>
                {WEEK.map((day) => (
                  <option key={day} value={String(day)}>
                    {week[day]}
                  </option>
                ))}
              </select>
            </label>
            {on && (
              <label class="field">
                <span class="field-label">{t("wkHour")}</span>
                <input type="time" name="weekly-hour" value={on.clock} onChange={(event) => set(on.day, event.currentTarget.value)} />
              </label>
            )}
          </div>
          {next && closesAt !== null && (
            <p class="week-next">
              <span class="hint">{t("wkNext")}</span>
              <strong>{nextTitle(title, goods, closesAt, next.closesAt)}</strong>
              <span class="hint">{timesOf(next, closesAt)}</span>
            </p>
          )}
        </>
      )}
    </>
  );
}

/** On a group buy's page: `may`: for somebody who may change it. `full`: with what's still to come, where the page shows its tools. */
export function WeeklyStrip({ page, may, full, busy, onSet }: { page: MyOfferPage; may: boolean; full: boolean; busy: boolean; onSet: (weekly: Weekly | null) => void }) {
  const { offer, next, coming, now } = page;
  const weekly = weeklyOut(offer.weekly);
  const again = `${BASE}/my/new/${page.shop.slug}?from=${offer.id}`;
  if (next)
    return (
      <a class="wb-owed" href={`${BASE}/my/t/${next.id}`}>
        <span>
          <strong>{t(next.closesAt > now ? "wkUp" : "wkAfter")}</strong>
          <span class="hint">{`${next.title} · ${timesOf({ ...next, opensAt: next.opensAt !== null && next.opensAt > now ? next.opensAt : null })}`}</span>
        </span>
        <IconNext />
      </a>
    );
  if (!coming || !weekly) return null;
  // (from the orders as they stand here: the first one looked at, and it waits no more)
  const held = now < offer.closesAt ? null : heldOf(page.orders, offer.weekly!);
  if (held) {
    const words = (
      <span>
        <strong>{t(held === "quiet" ? "editAgain" : "wkHeld")}</strong>
        <span class="hint">{t(held === "quiet" ? "wkQuiet" : "wkUnseen")}</span>
      </span>
    );
    return held === "quiet" && may ? (
      <a class="wb-owed" href={again}>
        {words}
        <IconNext />
      </a>
    ) : (
      <div class="wb-owed">{words}</div>
    );
  }
  if (!full) return null;
  return (
    <section class="panel">
      <h2 class="panel-title">{t("weeklyTag")}</h2>
      <p class="week-next">
        <span class="hint">{t("wkNext")}</span>
        <strong>{coming.title}</strong>
        <span class="hint">{timesOf(coming, offer.closesAt)}</span>
      </p>
      {may && (
        <div class="row">
          <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => onSet(weekly.skip ? { opens: weekly.opens } : { ...weekly, skip: true })}>
            {t(weekly.skip ? "wkSkipUndo" : "wkSkip")}
          </button>
          <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => onSet(null)}>
            {t("wkStop")}
          </button>
        </div>
      )}
    </section>
  );
}

/** What the toast says of a change to it. `on`: it came every week before. */
export const weekToast = (page: MyOfferPage, on: boolean): string => (page.coming ? t(on ? "wkMovedToast" : "wkOnToast", { close: whenText(page.coming.closesAt) }) : t("wkOffToast"));
