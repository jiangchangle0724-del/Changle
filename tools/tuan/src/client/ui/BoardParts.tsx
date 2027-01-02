// What the shop's board (Board.tsx) and the line on it (BoardLine.tsx) both say things with: which table,
// how long ago, and who it is.
import { labelOf, type Booking, type BookingPlan, type BookingUnit, type Past } from "../../engine/booking";
import type { CustomerNote } from "../../engine/customers";
import { dialled, phoneText } from "../../engine/phone";
import { vancouverDay } from "../../engine/time";
import { slotDayWords, t, type Key } from "../i18n";
import { Facts } from "./BookCard";
import { Known } from "./CustomerNote";
import { IconPhone } from "./icons-my";

const PLACES: Record<BookingUnit, Key> = { table: "placeTable", desk: "placeDesk", room: "placeRoom", court: "placeCourt", seat: "placeSeat" };
/** One of a shop's places by the number that's on it: "3 号台", "Room 301" */
export const placeOf = (plan: BookingPlan, kind: string | null, place: number): string => t(PLACES[plan.unit], { n: labelOf(plan, kind, place) });
export const minutesPast = (since: number, now: number): number => Math.max(1, Math.round((now - since) / 60_000));

/** How long since, as a clock runs: "1:24"; "4 天", of a table nobody closed for that long */
export const running = (ms: number): string => {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes >= 6000) return t("days", { n: Math.floor(minutes / 1440) });
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
};

/** Whoever has a table, booked one, or waits for one. */
export type Someone = Pick<Booking, "name" | "phone" | "people"> & Partial<Pick<Booking, "source">>;
export const whoOf = (one: Pick<Someone, "name" | "source">): string => one.name || t(one.source === "walkin" ? "bdWalkin" : "bdSomeone");

/** Who's been before (T92), in a few words: that they didn't come, else how often they have; null where they gave no number. */
export const pastText = (past: Past | undefined): string | null => (!past ? null : past.missed ? t("pastMissed", { n: past.missed }) : past.came ? t("pastCame", { n: past.came }) : t("pastFirst"));

/** Who it is, and their number to call; whether they've been before; and what the shop knows about them (顾客备注和标签), with `onNote` to change it. `named`: the name is said over it already. */
export function Person({ one, named = false, past, now = 0, about, onNote }: { one: Someone; named?: boolean; past?: Past; now?: number; about?: CustomerNote; onNote?: () => void }) {
  const digits = /^\d{10,15}$/.test(one.phone);
  const number = digits ? phoneText(one.phone) : one.phone;
  const people = one.people > 0 && t(one.people === 1 ? "bookPeopleOne" : "bookPeopleN", { n: one.people });
  return (
    <div class="person">
      <div class="who-card">
        <span class="who-mark" aria-hidden="true">
          {Array.from(whoOf(one))[0]}
        </span>
        <span class="who-what">
          <strong>{named ? number || people : whoOf(one)}</strong>
          <Facts parts={named ? [number && people] : [number, people]} />
        </span>
        {digits && (
          <a class="btn btn-quiet btn-sm" href={`tel:${dialled(one.phone)}`}>
            <IconPhone />
            {t("bdCall")}
          </a>
        )}
      </div>
      {past && (
        <p class="who-past">
          {(past.came > 0 || !past.missed) && <span class={past.came ? "chip chip-good" : "chip"}>{[past.came ? t("pastCame", { n: past.came }) : t("pastFirst"), past.last !== null && t("pastLast", { day: slotDayWords(vancouverDay(past.last), vancouverDay(now)).date })].filter(Boolean).join(" · ")}</span>}
          {past.missed > 0 && <span class="chip chip-bad">{t("pastMissed", { n: past.missed })}</span>}
        </p>
      )}
      <Known note={about} onEdit={digits ? onNote : undefined} />
    </div>
  );
}
