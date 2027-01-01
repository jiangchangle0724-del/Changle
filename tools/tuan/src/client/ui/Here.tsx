// 我到了 (src/engine/here.ts), on a pickup's own page once its goods can be picked up: one big button
// that tells the shop its buyer is at the pickup point, with a line on how to find them if they like.
// The shop's phones ring at once. Pressed, it says so (a dot that pings out, still with reduced
// motion), with how long ago, and lets them say it again after two minutes.
import { useEffect, useRef, useState } from "preact/hooks";
import type { OrderPage } from "../../api";
import { HERE_AGAIN_MS, HERE_NOTE_MAX } from "../../engine/here";
import { ApiFail } from "../api";
import { sayHere } from "../api-order";
import { t } from "../i18n";

/** A time booked counts as near from two hours before it starts to two hours after it ends. */
const NEAR_MS = 2 * 3_600_000;

/**
 * Whether its page offers 我到了: a pickup that stands and isn't in its buyer's hands, once its goods
 * can be picked up (a group buy's goods are in; an order from a shop's own goods is confirmed, and
 * the time it booked, if any, isn't still far off), or while a time it booked is near.
 */
export function mayHere(page: OrderPage, now: number): boolean {
  const { order, offer } = page;
  if (order.how !== "pickup" || order.status === "cancelled" || order.picked) return false;
  if (order.here != null) return true;
  if (order.slot && now > order.slot.at - NEAR_MS && now < order.slot.end + NEAR_MS) return true;
  if (offer.kind !== "store") return offer.arrived !== null;
  return order.status === "confirmed" && !(order.slot && now < order.slot.at - NEAR_MS);
}

export function hereState(order: Pick<OrderPage["order"], "picked" | "hereSeen">) {
  return order.picked ? "hereDone" : order.hereSeen ? "hereSeen" : "hereSaid";
}

export function HerePanel({ page, code, tail, onPage, say }: { page: OrderPage; code: string; tail: string; onPage: (page: OrderPage) => void; say: (text: string) => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // (just pressed: the dot pings out)
  const [pinged, setPinged] = useState(false);
  // the server's clock, as the page last heard it, for how long ago and when it may ring again
  const skew = useRef(page.now - Date.now());
  useEffect(() => {
    skew.current = page.now - Date.now();
  }, [page.now]);
  const [now, setNow] = useState(() => Date.now() + skew.current);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() + skew.current), 10_000);
    return () => clearInterval(timer);
  }, []);
  const here = page.order.here;
  const clock = Math.max(now, Date.now() + skew.current);

  async function send() {
    setBusy(true);
    try {
      const got = await sayHere(code, tail, note.trim());
      skew.current = got.now - Date.now();
      setNow(got.now);
      onPage(got);
      setPinged(true);
      say(t("hereSent"));
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      say(t(why === "network" ? "netDown" : why === "paid" ? "hereHanded" : "failed"));
    }
    setBusy(false);
  }

  if (here === null) {
    return (
      <section class="here">
        <h2 class="here-title">{t("hereTitle")}</h2>
        <label class="field">
          <span class="hidden-words">{t("hereNoteLabel")}</span>
          <input type="text" name="here-note" maxLength={HERE_NOTE_MAX} autocomplete="off" enterKeyHint="send" placeholder={t("hereNoteHint")} value={note} onInput={(event) => setNote(event.currentTarget.value)} onKeyDown={(event) => event.key === "Enter" && !event.isComposing && event.keyCode !== 229 && !busy && void send()} />
        </label>
        <button type="button" class="btn btn-primary here-btn" disabled={busy} onClick={() => void send()}>
          <IconPin />
          <span>{t("hereButton")}</span>
        </button>
        <p class="hint">{t("hereLine")}</p>
      </section>
    );
  }
  const ago = Math.max(0, Math.floor((clock - here) / 60_000));
  return (
    <section class="here-done" data-pinged={pinged ? "" : undefined} aria-live="polite">
      <span class="here-dot" aria-hidden="true" />
      <div class="here-said">
        <strong>{t(hereState(page.order))}</strong>
        <span class="hint">{ago < 1 ? t("hereJust") : t("hereAgo", { n: ago })}</span>
      </div>
      <button type="button" class="btn btn-quiet" disabled={busy || clock - here < HERE_AGAIN_MS} onClick={() => void send()}>
        {t("hereAgain")}
      </button>
    </section>
  );
}

function IconPin() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}
