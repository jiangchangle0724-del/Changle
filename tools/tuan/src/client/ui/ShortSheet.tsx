// 有一样没货了 (T198): over an order in its shop's back office. What ran out is tapped; it goes, or there's so many of it still,
// or something else of the shop's goes in its place; what the order comes to then is said before it's sent. It's worked out
// on the phone by the server's own rules (src/engine/short.ts), so what it says is what it comes to.
import "../i18n-short";
import { useMemo, useState } from "preact/hooks";
import { asMuch } from "../../engine/enough";
import { MILLI } from "../../engine/money";
import { leftOf } from "../../engine/order";
import { priceAt } from "../../engine/sale";
import { SHORT_WORDS, shorten, standsIn, type IfOut, type Shelf, type ShortAsk } from "../../engine/short";
import { dueOf } from "../../engine/summary";
import { goodTaxes } from "../../engine/tax";
import { fullName, weighed, type Item, type Order, type OrderLine, type Shop } from "../../engine/types";
import { photoUrl } from "../api";
import { amountOf, type Key, said, t } from "../i18n";
import { IconCheck, initial, money, priceText, qtyText, Sheet, Stepper } from "./common";
import { tick as felt } from "./haptic";

const SAID: Partial<Record<IfOut, Key>> = { drop: "soSaidDrop", swap: "soSaidSwap", cancel: "soSaidCancel" };
/** What's said of one good: how much of it there still is, and what goes in its place. */
interface Out {
  qty: number;
  swap: boolean;
  put?: { itemId: string; qty: number };
}

export function ShortSheet({ order, items, shop, now, busy, others, onAll, onClose, onSave, onCancel }: {
  order: Order;
  items: readonly Item[];
  shop: Pick<Shop, "kind" | "pays">;
  now: number;
  busy: boolean;
  /** 有一样不够 (T200): how many other orders still wait for a good of it, and all of them changed at once */
  others: (itemId: string) => number;
  onAll: (itemId: string) => void;
  onClose: () => void;
  /** what's to be changed; it answers why it couldn't be, where that's something to put right here */
  onSave: (ask: ShortAsk) => Promise<"gone" | null>;
  onCancel: () => void;
}) {
  const [outs, setOuts] = useState<Record<string, Out>>({});
  const [words, setWords] = useState("");
  const [soldOut, setSoldOut] = useState(true);
  const [wrong, setWrong] = useState(false);
  const goods = useMemo(() => new Map<string, Shelf>(items.map((item) => [item.id, { ...item, price: priceAt(item, now), taxed: goodTaxes(item.taxed, shop.pays?.tax, shop.kind) }])), [items, now]);
  const askOf = (all: Record<string, Out>): ShortAsk => ({ lines: Object.entries(all).map(([itemId, { qty, swap, put }]) => ({ itemId, qty, ...(swap && put ? { put } : {}) })), words: words.trim(), out: soldOut });
  const got = Object.keys(outs).length ? shorten(order, askOf(outs), goods, now) : null;
  const was = dueOf(order);
  const set = (itemId: string, change: Partial<Out> | null) => {
    felt();
    setWrong(false);
    setOuts((had) => {
      const { [itemId]: one, ...others } = had;
      // (what was to go in another's place ran out itself: something else, then)
      const rest = Object.fromEntries(Object.entries(others).map(([id, out]) => [id, change && out.put?.itemId === itemId ? { ...out, put: undefined } : out]));
      return change ? { ...rest, [itemId]: { ...(one ?? { qty: 0, swap: false }), ...change } } : rest;
    });
  };
  /** What can go in its place: there to be had, and at no more than it cost. */
  const instead = (line: OrderLine, out: Out) =>
    items.filter((item) => {
      const qty = asMuch(line, item, out.qty, leftOf(item));
      return standsIn(line, item) && qty > 0 && !outs[item.id] && shorten(order, { lines: [{ itemId: line.itemId, qty: out.qty, put: { itemId: item.id, qty } }], words: "", out: true }, goods, now).ok;
    });
  const waits = Object.values(outs).some((one) => one.swap && !one.put);
  const ready = got?.ok === true && !waits;
  const note = order.ifOut ? SAID[order.ifOut] : undefined;
  return (
    <Sheet
      title={t("soTitle")}
      onClose={onClose}
      footer={
        <>
          {got?.ok && !waits && (
            <dl class="sums">
              <div class="sums-total">
                <dt>{t("soSum")}</dt>
                <dd>
                  <s class="hint">{money(was)}</s> {order.final !== null && got.sums.final === null && "≈ "}
                  {money(got.short.now)}
                </dd>
              </div>
            </dl>
          )}
          {got?.ok && !waits && order.paidAt !== null && was > got.short.now && <p class="hint">{t("soBack", { was: money(was), m: money(was - got.short.now) })}</p>}
          {(wrong || (got && !got.ok && got.why === "all")) && (
            <p class="problem" role="alert">
              {t(wrong ? "soGone" : "soAll")}
            </p>
          )}
          {got && !got.ok && got.why === "all" ? (
            <button type="button" class="btn btn-danger btn-block" disabled={busy} onClick={onCancel}>
              {t("cancel")}
            </button>
          ) : (
            <button type="button" class="btn btn-primary btn-block" disabled={busy || !ready} aria-busy={busy} onClick={() => void onSave(askOf(outs)).then((why) => setWrong(why === "gone"))}>
              {t(!got ? "soPick" : waits ? "soPickPut" : order.status === "new" ? "soSaveNew" : "soSave")}
            </button>
          )}
        </>
      }
    >
      <div class="stack">
        <p class="hint">{t(note ?? "soLead")}</p>
        {order.ifOut === "cancel" && (
          <button type="button" class="btn btn-quiet btn-block" disabled={busy} onClick={onCancel}>
            {t("cancel")}
          </button>
        )}
        <ul>
          {order.lines.map((line) => {
            const out = outs[line.itemId];
            const name = said(line.name);
            const photo = items.find((item) => item.id === line.itemId)?.photo;
            const picks = out?.swap ? instead(line, out) : [];
            const put = out?.swap && out.put ? items.find((item) => item.id === out.put!.itemId) : undefined;
            const least = put ? (weighed(put.unit) ? put.step : MILLI) : MILLI;
            const most = put ? Math.min(leftOf(put) ?? Infinity, weighed(put.unit) ? line.qty : 99 * MILLI) : 0;
            return (
              <li key={line.itemId} class="stock-row short-row" data-out={out && !out.qty ? "" : undefined}>
                <div class="stock-line">
                  {photo ? <img class="sum-pic" src={photoUrl(photo, true)} alt="" width={44} height={44} decoding="async" /> : <span class="sum-pic sum-pic-none" aria-hidden="true">{initial(name)}</span>}
                  <span class="stock-what">
                    <strong>{name}</strong>
                    <span class="hint">
                      × {amountOf(line.unit, line.qty)} · {priceText(line.price, line.unit)}
                    </span>
                  </span>
                  <button type="button" class="tab made-pick" aria-pressed={!!out} aria-label={t("soOutOf", { name })} onClick={() => set(line.itemId, out ? null : { swap: order.ifOut === "swap" })}>
                    {t("soOut")}
                  </button>
                </div>
                {out && (
                  <div class="short-how">
                    {!weighed(line.unit) && line.qty > MILLI && (
                      <div class="row-between">
                        <span>{t("soStill")}</span>
                        <Stepper
                          text={out.qty ? qtyText(line.unit, out.qty) : t("soStillNone")}
                          lessLabel={t("less", { name })}
                          moreLabel={t("more", { name })}
                          canLess={out.qty > 0}
                          canMore={out.qty + MILLI < line.qty}
                          onLess={() => set(line.itemId, { qty: out.qty - MILLI, put: undefined })}
                          onMore={() => set(line.itemId, { qty: out.qty + MILLI, put: undefined })}
                        />
                      </div>
                    )}
                    <div class="made-picks" role="group" aria-label={t("soInstead")}>
                      <button type="button" class="tab made-pick" aria-pressed={!out.swap} onClick={() => set(line.itemId, { swap: false, put: undefined })}>
                        {t("soDrop")}
                      </button>
                      <button type="button" class="tab made-pick" aria-pressed={out.swap} onClick={() => set(line.itemId, { swap: true })}>
                        {t("soSwap")}
                      </button>
                    </div>
                    {out.swap && (picks.length || out.put ? (
                      <>
                        <label class="field">
                          <span class="field-label">{t("soSwapFor")}</span>
                          <select
                            name="put"
                            value={out.put?.itemId ?? ""}
                            onChange={(event) => {
                              const item = items.find((one) => one.id === event.currentTarget.value);
                              set(line.itemId, { put: item && { itemId: item.id, qty: asMuch(line, item, out.qty, leftOf(item)) } });
                            }}
                          >
                            <option value="">{t("soSwapPick")}</option>
                            {picks.map((item) => (
                              <option key={item.id} value={item.id}>
                                {said(fullName(item))} · {priceText(priceAt(item, now), item.unit)}
                              </option>
                            ))}
                          </select>
                          <span class="hint">{t("soSwapLine")}</span>
                        </label>
                        {put && out.put && most > least && (
                          <div class="row-between">
                            <span>{said(fullName(put))}</span>
                            <Stepper
                              text={qtyText(put.unit, out.put.qty)}
                              lessLabel={t("less", { name: said(fullName(put)) })}
                              moreLabel={t("more", { name: said(fullName(put)) })}
                              canLess={out.put.qty > least}
                              canMore={out.put.qty + least <= most}
                              onLess={() => set(line.itemId, { put: { itemId: put.id, qty: out.put!.qty - least } })}
                              onMore={() => set(line.itemId, { put: { itemId: put.id, qty: out.put!.qty + least } })}
                            />
                          </div>
                        )}
                      </>
                    ) : (
                      <p class="hint">{t("soSwapNone")}</p>
                    ))}
                    {others(line.itemId) > 0 && (
                      <button type="button" class="link-btn" onClick={() => onAll(line.itemId)}>
                        {t("soOthers", { n: others(line.itemId) })}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <label class="field">
          <span class="field-label">{t("soWords")}</span>
          <textarea name="short-words" rows={2} maxLength={SHORT_WORDS} placeholder={t("soWordsHint")} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
        </label>
        <label class="choice choice-tick">
          <input type="checkbox" name="short-out" checked={soldOut} onChange={(event) => setSoldOut(event.currentTarget.checked)} />
          <span class="tick" aria-hidden="true">
            <IconCheck size={14} />
          </span>
          <span class="choice-what">
            <strong>{t("soSoldOut")}</strong>
            <span class="hint">{t("soSoldOutHint")}</span>
          </span>
        </label>
      </div>
    </Sheet>
  );
}
