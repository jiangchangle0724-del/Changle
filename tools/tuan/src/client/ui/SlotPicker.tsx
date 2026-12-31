// 预约时间 at checkout, and as a gift is taken (送礼物, T158): the day, then the time; and the head of each part to fill in.
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { type SlotDay } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { clockSpan, clockText, slotDayWords, slotWords, t } from "../i18n";
import { IconCheck } from "./common";

/** A part of checkout to fill in: its number (styles.css counts them), or a tick once it is. */
export function StepTitle({ id, done, children }: { id?: string; done: boolean; children: string }) {
  return (
    <h2 class="panel-title step-title" id={id} data-done={done ? "" : undefined}>
      {done && <IconCheck size={14} />}
      {children}
    </h2>
  );
}

/**
 * 预约时间 at checkout: the days that have times, sideways (today, tomorrow, then weekdays), and the
 * picked day's times in a grid; a full one can't be picked, nor one found taken up a moment ago. An
 * order being changed keeps its own time, even one too soon to book now. No days: it says so.
 */
export function SlotPicker({ door, days, now, first, none, picked, kept, takenUp, problem, onPick, children }: { /** it's brought, not picked up */ door: boolean; days: readonly SlotDay[]; now: number; /** the day to start at, where it's one of them */ first: string | null; /** in place of the words for no days */ none: ComponentChildren; picked: number | null; kept: { at: number; end: number } | null; takenUp: ReadonlySet<number>; problem: string | null; onPick: (at: number) => void; children: ComponentChildren }) {
  const today = vancouverDay(now);
  const keptShown = kept && !days.some((day) => day.slots.some((slot) => slot.at === kept.at)) ? kept : null;
  const [day, setDay] = useState(() => days.find((one) => one.slots.some((slot) => slot.at === picked))?.day ?? first ?? "");
  const shown = days.find((one) => one.day === day) ?? days[0];
  const isFull = (slot: SlotDay["slots"][number]) => (slot.full && slot.at !== kept?.at) || takenUp.has(slot.at);
  // 只选哪天 (T157): with one time a day, its day is all there is to pick
  const single = days.length > 0 && days.every((one) => one.slots.length === 1);
  // (none picked yet: the hours any day has, not what's left of today's)
  const [open] = (days.find((one) => one.slots[0]?.at === picked) ?? days.find((one) => one.slots[0]?.from === undefined) ?? days[0])?.slots ?? [];
  const title = t(single ? (door ? "slotDeliveryDay" : "slotPickupDay") : door ? "slotDelivery" : "slotPickup");
  return (
    <section class="checkout-part" aria-labelledby="slot-title">
      <StepTitle id="slot-title" done={picked !== null}>
        {title}
      </StepTitle>
      {children}
      {keptShown && (
        <button type="button" class="slot slot-kept" aria-pressed={picked === keptShown.at} onClick={() => onPick(keptShown.at)}>
          {t("slotKept", { when: slotWords(keptShown) })}
        </button>
      )}
      {days.length === 0 && !keptShown ? (
        none || <p class="problem">{t("slotNone")}</p>
      ) : (
        days.length > 0 && (
          <>
            <div class="slot-days" role="group" aria-label={t("slotDays")}>
              {days.map((one) => {
                const words = slotDayWords(one.day, today);
                const [only] = one.slots;
                const full = single && isFull(only) && picked !== only.at;
                return (
                  <button
                    type="button"
                    key={one.day}
                    class="slot-day"
                    aria-pressed={single ? picked === only.at : one.day === shown?.day}
                    disabled={full}
                    onClick={() => {
                      setDay(one.day);
                      if (single) onPick(only.at);
                    }}
                  >
                    <strong>{words.top}</strong>
                    <span>{full ? t("slotFull") : words.date}</span>
                  </button>
                );
              })}
            </div>
            {single && (
              <p class="hint" role="status">
                {days.every((one) => isFull(one.slots[0])) && picked === null ? t("slotNone") : t(door ? "slotAnyDoor" : "slotAnyTime", { from: clockText(open.from ?? open.at), to: clockText(open.end) })}
              </p>
            )}
            {!single && shown?.slots.every(isFull) && <p role="status" class="hint">{t("slotDayFull")}</p>}
            {!single && <div class="slot-times" role="group" aria-label={title}>
              {shown?.slots.map((time) => {
                // (an order being changed holds its own time: that one's never full for it)
                const slot = time.at === kept?.at ? { ...time, end: kept.end } : time;
                const full = isFull(slot);
                return (
                  <button type="button" key={slot.at} class="slot" aria-pressed={picked === slot.at} disabled={full && picked !== slot.at} aria-label={`${slotWords(slot)}${full ? ` · ${t("slotFull")}` : ""}`} onClick={() => onPick(slot.at)}>
                    <span class="slot-time">
                      {clockSpan(slot.at, slot.end)}
                    </span>
                    {full && <span class="slot-full">{t("slotFull")}</span>}
                  </button>
                );
              })}
            </div>}
          </>
        )
      )}
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}

/** The first time to pick; with one a day (只选哪天), the first day. */
export const timeToPick = (form: HTMLFormElement): string => (form.querySelector(".slot-times") ? ".slot:enabled" : ".slot-day:enabled");
