// 商家发券 (src/engine/gifts.ts), for a shop's people, from 店铺 (MyShopTab.tsx): who gets it (each
// choice with how many buyers it reaches), what it takes off and from how much, for how long, a line
// to say with it; the ticket as buyers will see it on 我的券; then the sendings so far, each with how
// many were used. Only the merchant's pages download it.
import { useEffect, useState } from "preact/hooks";
import type { GiftsPage } from "../../api";
import { GIFT_DAYS, GIFT_NOTE_MAX, GIFT_WHO, giftUntil, type GiftWho } from "../../engine/gifts";
import { ApiFail, getMyGifts, sendMyGifts } from "../api";
import { cents } from "../cents";
import { dayText, t, type Key } from "../i18n";
import { nowish } from "../now";
import { submitOnce } from "./Editor";
import { GiftTicket } from "./Deals";
import { IconCheck, money, Sheet } from "./common";

const WHO_WORDS: Record<GiftWho, Key> = { all: "giftAll", again: "giftAgain", recent: "giftRecent" };

/** A coupon for some of a shop's buyers: chosen, written, seen as they'll see it, sent. */
export function GiftSheet({ slug, name, picked = null, onClose, onSent }: { slug: string; name: string; picked?: string[] | null; onClose: () => void; onSent?: () => void }) {
  const [page, setPage] = useState<GiftsPage | null>(null);
  const [who, setWho] = useState<GiftWho>("all");
  const [off, setOff] = useState("5");
  const [min, setMin] = useState("");
  const [days, setDays] = useState<number>(14);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  // (what was just sent: the button rests until something's changed, so a second tap doesn't send it again)
  const [sentAs, setSentAs] = useState<string | null>(null);
  useEffect(() => {
    getMyGifts(slug).then(setPage, () => setSaid({ ok: false, text: t("editErrFailed") }));
  }, []);
  // what's typed, as it holds: something off, less than its minimum
  const offCents = cents(off);
  const minCents = min.trim() ? cents(min) : 0;
  const holds = offCents !== null && offCents > 0 && minCents !== null && (minCents === 0 || minCents > offCents);
  // (顾客名单: to the ones picked there, rather than a choice of who)
  const reach = picked ? picked.length : (page?.buyers[who] ?? 0);
  const asNow = JSON.stringify([who, off, min, days, note.trim()]);
  const done = sentAs === asNow;
  async function send() {
    if (!holds || busy || !reach || !page?.left || done) return;
    setBusy(true);
    setSaid(null);
    try {
      const terms = { ...(picked ? { who: "picked" as const, phones: [...picked].sort() } : { who, phones: [] }), off: offCents!, min: minCents!, days, note: note.trim() };
      const sent = await submitOnce(slug + ".gifts", terms, (body) => sendMyGifts(slug, body));
      setPage(sent);
      setSentAs(asNow);
      setSaid({ ok: true, text: t("giftSent", { n: sent.batches[0]?.sent ?? reach }) });
      onSent?.();
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setSaid({ ok: false, text: t(why === "giftlimit" ? "giftLimit" : why === "giftnone" ? "giftNone" : why === "gift" ? "giftErr" : why === "network" ? "netDown" : "editErrFailed") });
    }
    setBusy(false);
  }
  return (
    <Sheet title={t("giftTitle")} onClose={onClose}>
      <div class="stack">
        {picked ? (
          <p class="field-label">{t("giftPicked", { n: picked.length })}</p>
        ) : (
          <fieldset class="choices">
            <legend class="field-label">{t("giftWho")}</legend>
            {GIFT_WHO.map((one) => (
              <label key={one} class="choice">
                <input type="radio" name="gift-who" checked={who === one} onChange={() => setWho(one)} />
                <span class="choice-what">
                  <span class="row-between">
                    <strong>{t(WHO_WORDS[one])}</strong>
                    <span class="hint">{page ? t("giftCount", { n: page.buyers[one] }) : "…"}</span>
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <div class="fields-two">
          <label class="field">
            <span class="field-label">{t("giftOff")}</span>
            <input type="text" name="gift-off" inputMode="decimal" maxLength={9} autocomplete="off" value={off} aria-invalid={!holds && !(offCents ?? 0) ? "true" : undefined} onInput={(event) => setOff(event.currentTarget.value)} />
          </label>
          <label class="field">
            <span class="field-label">{t("giftDays")}</span>
            <select name="gift-days" value={days} onChange={(event) => setDays(Number(event.currentTarget.value))}>
              {GIFT_DAYS.map((one) => (
                <option key={one} value={one}>
                  {t("giftDaysN", { n: one })}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label class="field">
          <span class="field-label">{t("giftMin")}</span>
          <input type="text" name="gift-min" inputMode="decimal" maxLength={9} autocomplete="off" value={min} onInput={(event) => setMin(event.currentTarget.value)} />
          <span class="hint">{t("giftMinHint")}</span>
        </label>
        <label class="field">
          <span class="field-label">{t("giftNote")}</span>
          <input type="text" name="gift-note" maxLength={GIFT_NOTE_MAX} autocomplete="off" placeholder={t("giftNotePlaceholder")} value={note} onInput={(event) => setNote(event.currentTarget.value)} />
        </label>
        {holds ? (
          <div class="stack">
            <span class="field-label">{t("giftPreview")}</span>
            <ul class="me-coupons">
              <GiftTicket gift={{ id: "preview", shop: { slug, name }, off: offCents!, min: minCents!, until: giftUntil(nowish(), days), note: note.trim(), tail: "", proof: "" }} />
            </ul>
          </div>
        ) : (
          <p class="problem">{t("giftErr")}</p>
        )}
        {said && (
          <p class={said.ok ? "gift-sent" : "problem"} role="status">
            {said.ok && <IconCheck size={16} />}
            {said.text}
          </p>
        )}
        <button type="button" class="btn btn-primary btn-block" disabled={busy || !holds || !reach || !page?.left || done} onClick={() => void send()}>
          {done ? t("giftDone") : reach ? t("giftSend", { n: reach }) : t("giftNone")}
        </button>
        <p class="hint">{page && (page.left ? t("giftHow", { n: page.left }) : t("giftLimit"))}</p>
        {/* (邀请有礼's coupons, apart from these sendings) */}
        {page?.invites?.sent ? <p class="hint">{t("giftInvites", { n: page.invites.sent, used: page.invites.used })}</p> : null}
        {page && page.batches.length > 0 && (
          <>
            <h3 class="field-label">{t("giftBatches")}</h3>
            <ul class="gift-batches">
              {page.batches.map((batch) => (
                <li key={batch.at}>
                  <strong>
                    {t("giftBatchTerms", { off: money(batch.off) })}
                    {batch.min > 0 && ` · ${t("giftBatchMin", { m: money(batch.min) })}`}
                  </strong>
                  <span class="hint">{t("giftBatchRow", { when: dayText(batch.at), until: dayText(batch.until), n: batch.sent, used: batch.used })}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Sheet>
  );
}
