// 有位告诉我 (T128; the server's side is src/server/seats.ts): a time that's full, tapped. Under the times: what else is free
// near it, and a button to hear of it if somebody calls off. The phone is told where it can be (its own notification), and
// 我的 says how it stands either way. Nothing is held for anybody, and the shop sees how many wait, not who.
import "../i18n-book";
import { useState } from "preact/hooks";
import type { BookPage } from "../../api";
import { startTimes, usualLength, lengthsOf, type BookingKind, type Held, type StartTime } from "../../engine/booking";
import { nearestFree, type SeatWanted } from "../../engine/seats";
import { clockOf } from "../../engine/slots";
import { ApiFail, askSeat, leaveSeats, noteSeat, seatsHere } from "../api";
import { getLang, t } from "../i18n";
import { longText } from "./clock";
import { IconBell, IconCheck } from "./common";
import { tick as felt } from "./haptic";
import { useGuide } from "./install";
import { phoneFrom, pushCan } from "./push";

const same = (one: SeatWanted, other: SeatWanted): boolean => one.kind === other.kind && one.day === other.day && one.at === other.at && one.minutes === other.minutes;

/** The button: on, this phone waits. `onFree`: it turned out to be free after all (what's taken is read again). */
export function SeatButton({ page, wanted, say, onFree }: { page: BookPage; wanted: SeatWanted; say: (text: string) => void; onFree: () => void }) {
  const { shop, plan } = page;
  const [busy, setBusy] = useState(false);
  // (an example hall's is only shown)
  const [shown, setShown] = useState<SeatWanted | null>(null);
  const on = (shown !== null && same(shown, wanted)) || seatsHere().some((one) => one.slug === shop.slug && same(one, wanted));
  const install = pushCan() === "install";
  const { guide, teach, coming } = useGuide("push", say, on && install);

  async function press() {
    if (busy) return;
    if (on) {
      setShown(null);
      leaveSeats((one) => one.slug === shop.slug && same(one, wanted));
      return say(t("waitOffSaid"));
    }
    felt();
    setBusy(true);
    // (as for a good that's sold out, ui/Wait.tsx: the phone's permission asked for straight from the tap, and the wait noted without it)
    const phone = phoneFrom().catch(() => null);
    try {
      const got = await askSeat(shop.slug, { do: "on", ...wanted, lang: getLang() });
      setBusy(false);
      if (got.here) {
        say(t("seatHere"));
        return onFree();
      }
      if (got.demo || !got.token) {
        setShown(wanted);
        return say(t("seatDemo"));
      }
      const token = got.token;
      noteSeat({ ...wanted, token, slug: shop.slug, shop: shop.name, color: shop.look.color, what: plan.kinds.find((one) => one.id === wanted.kind)?.name ?? "" });
      setShown(wanted);
      const sub = await phone;
      // (taken back meanwhile)
      if (!seatsHere().some((one) => one.token === token)) return;
      const rings = sub !== null && (await askSeat(shop.slug, { do: "on", token, sub, lang: getLang() }).then((wired) => wired.on, () => false));
      say(t(rings ? "seatSaidPhone" : "seatSaidHere"));
    } catch (e) {
      setBusy(false);
      say(t(e instanceof ApiFail && e.code === "network" ? "netDown" : e instanceof ApiFail && e.code === "limit" ? "limit" : "failed"));
    }
  }
  return (
    <div class="wait">
      <button type="button" class={on ? "btn btn-quiet btn-block" : "btn btn-primary btn-block"} aria-pressed={on} aria-busy={busy ? "true" : undefined} onClick={() => void press()}>
        {on ? <IconCheck size={18} /> : <IconBell />}
        {t(on ? "seatOn" : wanted.at === null ? "seatAskDay" : "seatAsk")}
      </button>
      {on && install ? (
        <button type="button" class="link-btn" aria-busy={coming ? "true" : undefined} onClick={teach}>
          {t("waitRing")}
        </button>
      ) : (
        !on && <p class="hint">{t("seatHow")}</p>
      )}
      {guide}
    </div>
  );
}

/** Under a day's times, for one of them that's full: what's still free (the nearest times, that time for a shorter stay, or for another kind), and the button. */
export function FullTime({ page, kind, day, at, minutes, times, held, now, onPick, say, onFree }: { page: BookPage; kind: BookingKind; day: string; at: number; minutes: number; times: readonly StartTime[]; held: readonly Held[]; now: number; onPick: (next: { kind?: string; minutes?: number; at: number }) => void; say: (text: string) => void; onFree: () => void }) {
  const { plan } = page;
  const freeFor = (one: BookingKind, long: number): boolean => startTimes(plan, one, day, long, held, now).some((time) => time.at === at && time.free > 0);
  const longFor = (one: BookingKind): number => (lengthsOf(plan, one).includes(minutes) ? minutes : usualLength(plan, one));
  const near = nearestFree(times, at);
  const short = lengthsOf(plan, kind).reverse().find((long) => long < minutes && freeFor(kind, long));
  const others = plan.kinds.filter((one) => one.id !== kind.id && freeFor(one, longFor(one))).slice(0, 2);
  return (
    <div class="book-full" role="group" aria-label={t("seatFull", { time: clockOf(at) })}>
      <p>
        <strong>{t("seatFull", { time: clockOf(at) })}</strong>
      </p>
      {(near.length > 0 || short !== undefined || others.length > 0) && (
        <div class="book-near">
          <span class="hint">{t("seatNear")}</span>
          {near.map((time) => (
            <button type="button" class="slot book-time" key={time.at} onClick={() => onPick({ at: time.at })}>
              {clockOf(time.at)}
            </button>
          ))}
          {short !== undefined && (
            <button type="button" class="slot book-time" onClick={() => onPick({ minutes: short, at })}>
              {t("seatShort", { long: longText(short) })}
            </button>
          )}
          {others.map((one) => (
            <button type="button" class="slot book-time" key={one.id} onClick={() => onPick({ kind: one.id, minutes: longFor(one), at })}>
              {one.name}
            </button>
          ))}
        </div>
      )}
      <SeatButton page={page} wanted={{ kind: kind.id, day, at, minutes }} say={say} onFree={onFree} />
    </div>
  );
}
