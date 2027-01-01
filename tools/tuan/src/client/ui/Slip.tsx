// 取货票 (T76): when and where the goods are to be had, as a pickup slip. Its stub has the day (or a pin,
// a van, a parcel, where no day is set), torn along a dotted line from the time and the place beside
// it. The one thing a buyer asks before anything else, so it says it itself (最早 14:00 可取 · 列治文 ·
// No. 3 Rd 附近 · 也送货) instead of counting the ways. The same slip on a shop's page, on a group buy's
// and on a good's; tapped, every way with its terms (HowSheet, Ways.tsx).
import { Fragment } from "preact";
import type { Slot, SlotDay } from "../../engine/slots";
import { isStretch } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import type { DeliveryRule, PickupPoint } from "../../engine/types";
import { clockText, said, slotDayWords, t } from "../i18n";
import { nowish } from "../now";
import { IconNext, IconPin, svg } from "./common";

/** A delivery van. */
export const IconVan = ({ size = 24 }: { size?: number }) =>
  svg(
    size,
    <>
      <path d="M3 7h11v9H3zM14 10h3.600l3.400 3.400V16h-7z" />
      <circle cx="7.500" cy="17.500" r="1.900" />
      <circle cx="17" cy="17.500" r="1.900" />
    </>,
    2,
  );

/** A parcel, taped. */
export const IconParcel = ({ size = 24 }: { size?: number }) => svg(size, <path d="M4 8.200L12 4l8 4.200v7.600L12 20l-8-4.200zM4 8.200l8 4.200 8-4.200M12 12.400V20M8 6.100l8 4.200" />, 2);

/** The first time still free in a plan's days: undefined with no plan, null when every one is taken. */
export function firstFree(days: readonly SlotDay[] | null | undefined): Slot | null | undefined {
  if (!days) return undefined;
  for (const day of days) {
    const free = day.slots.find((slot) => !slot.full);
    if (free) return free;
  }
  return null;
}

/** Few enough left to say so. */
const FEW = 5;

export function Slip({ points, rules, slot, now = nowish(), onOpen }: { points: readonly PickupPoint[]; rules: readonly DeliveryRule[]; /** the next time that can be booked; none: the shop's own words on when */ slot?: Slot | null; now?: number; onOpen: () => void }) {
  const doors = rules.filter((rule) => rule.kind !== "post");
  const posts = rules.filter((rule) => rule.kind === "post");
  const [first] = points;
  if (!first && !rules.length) return null;
  const day = slot ? slotDayWords(vancouverDay(slot.at), vancouverDay(now)) : null;
  const time = slot ? clockText(slot.at) : "";
  // when: the first time free; else the hours the shop wrote for its first place
  const when = slot ? (isStretch(slot) ? t(first ? "slipSpan" : "slipDoorSpan", { from: clockText(slot.from ?? slot.at), to: clockText(slot.end) }) : t(first ? "slipFrom" : "slipDoorFrom", { time })) : first ? first.hours || t("askTimes") : doors.length ? doors[0].hours || t("delivery") : t("post");
  // where: the first place (and how many more), and the other ways, each of these whole on its line
  const more = (name: string, n: number) => (n > 1 ? `${said(name)} ${t("slipMore", { n: n - 1 })}` : name);
  const where = first ? more(first.name, points.length) : doors.length ? more(doors[0].label, doors.length) : posts[0].label;
  const also = [first && doors.length ? t("slipDoorToo") : "", (first || doors.length) && posts.length ? t("postCount") : ""].filter(Boolean);
  return (
    <button type="button" class="slip" onClick={onOpen}>
      <span class="slip-stub">
        {day ? (
          <>
            <strong class="slip-day" data-long={day.top.length > 5 ? "" : undefined}>
              {day.top}
            </strong>
            <span class="slip-date">{day.date}</span>
          </>
        ) : first ? (
          <IconPin size={24} />
        ) : doors.length ? (
          <IconVan />
        ) : (
          <IconParcel />
        )}
      </span>
      <span class="slip-body">
        <span class="slip-top">
          <strong class="slip-when">{when}</strong>
          {slot?.left != null && slot.left <= FEW && <span class="slip-few">{t("spotsLeft", { n: slot.left })}</span>}
        </span>
        <span class="slip-where">
          {where}
          {also.map((one) => (
            <Fragment key={one}>
              {"\u00a0· "}
              <span class="phrase">{one}</span>
            </Fragment>
          ))}
        </span>
      </span>
      <IconNext size={16} />
    </button>
  );
}
