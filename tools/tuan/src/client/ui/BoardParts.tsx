// What the shop's board (Board.tsx) and the line on it (BoardLine.tsx) both say things with: which table,
// how long ago, and who it is.
import { labelOf, type Booking, type BookingPlan, type BookingUnit } from "../../engine/booking";
import { phoneText } from "../../engine/phone";
import { t, type Key } from "../i18n";
import { Facts } from "./BookCard";
import { IconPhone } from "./icons-my";

const PLACES: Record<BookingUnit, Key> = { table: "placeTable", desk: "placeDesk", room: "placeRoom", court: "placeCourt", seat: "placeSeat" };
/** One of a shop's places by the number that's on it: "3 号台", "Room 301" */
export const placeOf = (plan: BookingPlan, kind: string | null, place: number): string => t(PLACES[plan.unit], { n: labelOf(plan, kind, place) });
export const minutesPast = (since: number, now: number): number => Math.max(1, Math.round((now - since) / 60_000));

/** How long since, as a clock runs: "1:24" */
export const running = (ms: number): string => {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
};

/** Whoever has a table, booked one, or waits for one. */
export type Someone = Pick<Booking, "name" | "phone" | "people"> & Partial<Pick<Booking, "source">>;
export const whoOf = (one: Pick<Someone, "name" | "source">): string => one.name || t(one.source === "walkin" ? "bdWalkin" : "bdSomeone");

/** Who it is, and their number to call. `named`: the name is said over it already. */
export function Person({ one, named = false }: { one: Someone; named?: boolean }) {
  const digits = /^\d{10}$/.test(one.phone);
  const number = digits ? phoneText(one.phone) : one.phone;
  const people = one.people > 0 && t(one.people === 1 ? "bookPeopleOne" : "bookPeopleN", { n: one.people });
  return (
    <div class="who-card">
      <span class="who-mark" aria-hidden="true">
        {Array.from(whoOf(one))[0]}
      </span>
      <span class="who-what">
        <strong>{named ? number || people : whoOf(one)}</strong>
        <Facts parts={named ? [number && people] : [number, people]} />
      </span>
      {digits && (
        <a class="btn btn-quiet btn-sm" href={`tel:${one.phone}`}>
          <IconPhone />
          {t("bdCall")}
        </a>
      )}
    </div>
  );
}
