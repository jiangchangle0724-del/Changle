// 记一单 (T146): an order the shop got somewhere else, written down by its own people, over its list of orders. What's in it
// first, a tap a thing; then whose it is, how they get it and whether it's paid for. It's priced on the phone by the server's
// own rules (src/engine/write.ts), so what it says is what it comes to.
import "../i18n-write";
import { useMemo, useRef, useState } from "preact/hooks";
import type { WritePage } from "../../api";
import { deskOrder, type DeskOrder } from "../../engine/desk";
import { priceCart } from "../../engine/order";
import { priceAt } from "../../engine/sale";
import { asCompared } from "../../engine/text";
import { vancouverDay } from "../../engine/time";
import { fullName, type Item, type OfferBook } from "../../engine/types";
import { clockOf } from "../../engine/slots";
import { writeDays, writeOrder, type WriteInput, type Written } from "../../engine/write";
import { plainOf, useAlike } from "../alike";
import { ApiFail, getWritable, newKey, photoUrl, writeOrderDown } from "../api";
import { cents } from "../cents";
import { amountOf, said, slotDayWords, t, type Key } from "../i18n";
import { IconBack, IconPlus, IconSearch, money, priceText, qtyText, Sheet, Skeleton, Stepper } from "./common";
import { DealLines } from "./Deals";
import { tick as felt } from "./haptic";
import { IconBox } from "./icons-my";
import { TroublePanel, useMerchant } from "./My";

/** A list this long has a search over it. */
const FIND_FROM = 9;
type Bad = "name" | "phone" | "address" | "less";
type Why = ApiFail["code"];
const PROBLEM: Partial<Record<Why, Key>> = { full: "wrErrFull", limit: "wrErrMany", network: "netDown", price: "wrErrMoved", item: "wrErrMoved", how: "wrErrMoved", slot: "wrErrMoved", busy: "wrErrMoved" };

/** `offerId`: the list it's opened from; `example`: an example shop's, where nothing of it is sent. */
export function WriteOrder({ slug, offerId, example, onClose, onWrote }: { slug: string; offerId?: string; example: boolean; onClose: () => void; onWrote: (order: DeskOrder, written: Written, book: OfferBook) => void }) {
  const { page, trouble, load } = useMerchant<WritePage>(`/my/shops/${slug}/write`, () => getWritable(slug));
  const [chosen, setChosen] = useState(offerId ?? "");
  const [cart, setCart] = useState<Readonly<Record<string, number>>>({});
  const [who, setWho] = useState(false);
  const [typed, setTyped] = useState("");
  const alike = useAlike(typed);
  const [form, setForm] = useState({ name: "", phone: "", wechat: "", place: "", address: "", slot: "", note: "", less: "", paid: false, handed: false });
  const [bad, setBad] = useState<ReadonlySet<Bad>>(new Set());
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState<string | null>(null);
  // (sent twice, it's written down once)
  const key = useRef(newKey());
  const box = useRef<HTMLDivElement>(null);

  const now = page?.now ?? Date.now();
  const book = page?.books.find((one) => one.offer.id === chosen) ?? page?.books[0];
  const goods = useMemo(() => {
    if (!book) return [];
    const wanted = plainOf(typed.trim());
    return book.items.filter((item) => !wanted || plainOf(fullName(item)).includes(wanted) || asCompared(fullName(item)).includes(asCompared(typed)));
  }, [book, typed, alike]);
  const days = useMemo(() => (book ? writeDays(book, now) : null), [book, now]);

  if (!page || !book)
    return (
      <Sheet title={t("writeGo")} onClose={onClose}>
        {trouble ? <TroublePanel trouble={trouble} onRetry={() => void load()} /> : !page ? <Skeleton /> : <p class="hint">{t("wrNoList")}</p>}
      </Sheet>
    );

  const set = (more: Partial<typeof form>, ...fixed: Bad[]) => {
    setForm((was) => ({ ...was, ...more }));
    setSays(null);
    if (fixed.length) setBad((was) => new Set([...was].filter((one) => !fixed.includes(one))));
  };
  const put = (item: Item, qty: number) => {
    felt();
    setSays(null);
    setCart((had) => ({ ...had, [item.id]: qty }));
  };
  const priced = priceCart(book.items.map((item) => ({ ...item, price: priceAt(item, now) })), cart, book.deals.filter((deal) => deal.kind === "spend"));
  const places = [...book.points.map((point) => ({ id: `p:${point.id}`, words: said(point.name) })), ...book.rules.map((rule) => ({ id: `r:${rule.id}`, words: `${t(rule.kind === "post" ? "post" : "delivery")} · ${said(rule.label)}` }))];
  const place = places.find((one) => one.id === form.place)?.id ?? places[0]?.id ?? "";
  const brought = place.startsWith("r:");
  const less = form.less.trim() ? cents(form.less) : 0;
  const input: WriteInput = {
    lines: priced.lines.map(({ item, qty }) => ({ itemId: item.id, qty })),
    name: form.name.trim(),
    phone: form.phone.trim(),
    wechat: form.wechat.trim(),
    how: brought ? "delivery" : "pickup",
    ...(brought ? { ruleId: place.slice(2) } : { pickupId: place.slice(2) }),
    address: brought ? form.address.trim() : "",
    slot: form.slot ? Number(form.slot) : null,
    note: form.note.trim(),
    less: less ?? 0,
    paid: form.paid,
    handed: form.handed,
  };
  // (what it comes to, before whose it is has been said)
  const shown = writeOrder({ ...input, name: input.name || "-", phone: "", address: input.address || "-" }, book, now);
  const owed = shown.ok ? shown.taken.goods + shown.taken.fee - shown.taken.off + shown.taken.gst + shown.taken.pst : priced.total;
  // (something in it goes on the scale first)
  const about = (amount: number) => `${priced.estimate ? "≈ " : ""}${money(amount)}`;

  async function save() {
    const read = writeOrder(input, book!, now);
    const wrong = new Set<Bad>();
    if (!input.name) wrong.add("name");
    if (less === null || (!read.ok && read.error === "less")) wrong.add("less");
    if (!read.ok && read.error === "phone") wrong.add("phone");
    if (brought && !input.address) wrong.add("address");
    setBad(wrong);
    if (wrong.size) {
      setTimeout(() => box.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    if (!read.ok) return refuse(read.error, read.items);
    felt();
    if (example) return onWrote(pretended(read, book!), read, book!);
    setBusy(true);
    try {
      onWrote((await writeOrderDown(book!.offer.id, { ...input, key: key.current })).order, read, book!);
    } catch (e) {
      if (e instanceof ApiFail) refuse(e.code, e.detail.items);
      else setSays(t("failed"));
      setBusy(false);
      void load();
    }
  }
  function refuse(why: Why, items?: readonly { id: string; left: number }[]) {
    const gone = items?.[0] && book!.items.find((item) => item.id === items[0].id);
    setSays(why === "soldout" && gone ? t("wrErrGone", { name: fullName(gone), q: amountOf(gone.unit, items![0].left) }) : t(PROBLEM[why] ?? "failed"));
  }
  /** An example shop's, on this phone's list alone. */
  function pretended({ taken, paid, handed }: Written, { offer }: OfferBook): DeskOrder {
    const at = Date.now();
    return deskOrder(
      {
        code: key.current, offerId: offer.id, seq: 0, rev: 0, name: taken.name, phone: taken.phone, wechat: taken.wechat, how: taken.how, pickupId: taken.pickupId, ruleId: taken.ruleId, address: taken.address, note: taken.note,
        status: "confirmed", paidAt: paid ? at : null, pickedAt: handed ? at : null, track: "", goods: taken.goods, fee: taken.fee, final: taken.final, refunded: 0, off: taken.off, deals: taken.deals, dealCode: "", pieces: taken.pieces,
        createdAt: at, updatedAt: at, lines: taken.lines.map((line) => ({ ...line, actual: null })), slotAt: taken.slot?.at ?? null, slotEnd: taken.slot?.end ?? null, gst: taken.gst, pst: taken.pst, point: taken.point, rule: taken.rule,
      },
      taken.name,
      false,
    );
  }

  const problem = (which: Bad, words: Key) => bad.has(which) && <span class="problem">{t(words)}</span>;
  const pick = (label: Key, on: boolean, onPick: () => void) => (
    <button type="button" class="tab made-pick" aria-pressed={on} onClick={() => (felt(), onPick())}>
      {t(label)}
    </button>
  );
  const n = priced.lines.length;
  return (
    <Sheet
      title={t("writeGo")}
      onClose={onClose}
      footer={
        <>
          {says && (
            <p class="problem" role="alert">
              {says}
            </p>
          )}
          {who ? (
            <button type="button" class="btn btn-primary btn-block" disabled={busy} aria-busy={busy} onClick={() => void save()}>
              {busy ? t("wrSaving") : t("wrSave", { m: about(owed) })}
            </button>
          ) : (
            <button
              type="button"
              class="btn btn-primary btn-block"
              disabled={!n}
              onClick={() => {
                felt();
                setWho(true);
                setTimeout(() => box.current?.closest(".sheet-body")?.scrollTo({ top: 0 }), 0);
              }}
            >
              {n ? t("wrNext", { m: about(owed) }) : t("wrPick")}
            </button>
          )}
        </>
      }
    >
      <div class="stack" ref={box}>
        {who ? (
          <>
            <button type="button" class="write-got" onClick={() => setWho(false)}>
              <IconBack size={18} />
              <span>{priced.lines.map(({ item, qty }) => `${said(fullName(item))} ×${qtyText(item.unit, qty)}`).join("、")}</span>
              <span class="link-btn">{t("wrBack")}</span>
            </button>
            <label class="field">
              <span class="field-label">{t("wrName")}</span>
              <input type="text" name="who" maxLength={30} autocomplete="off" placeholder={t("wrNameHint")} value={form.name} aria-invalid={bad.has("name") ? "true" : undefined} onInput={(event) => set({ name: event.currentTarget.value }, "name")} />
              {problem("name", "wrErrName")}
            </label>
            <div class="write-two">
              <label class="field">
                <span class="field-label">{t("wrPhone")}</span>
                <input type="tel" name="number" inputMode="tel" maxLength={24} autocomplete="off" value={form.phone} aria-invalid={bad.has("phone") ? "true" : undefined} onInput={(event) => set({ phone: event.currentTarget.value }, "phone")} />
              </label>
              <label class="field">
                <span class="field-label">{t("wrWechat")}</span>
                <input type="text" name="wechat" maxLength={40} autocomplete="off" autocapitalize="off" value={form.wechat} onInput={(event) => set({ wechat: event.currentTarget.value })} />
              </label>
            </div>
            {problem("phone", "wrErrPhone") || <p class="hint">{t("wrPhoneHint")}</p>}
            <fieldset class="made-ask">
              <legend class="field-label">{t("wrHow")}</legend>
              <div class="made-picks">
                {places.map((one) => (
                  <button type="button" key={one.id} class="tab made-pick" aria-pressed={one.id === place} onClick={() => (felt(), set({ place: one.id }, "address"))}>
                    {one.words}
                  </button>
                ))}
              </div>
            </fieldset>
            {brought && (
              <label class="field">
                <span class="field-label">{t("wrAddress")}</span>
                <textarea name="address" rows={2} maxLength={200} value={form.address} aria-invalid={bad.has("address") ? "true" : undefined} onInput={(event) => set({ address: event.currentTarget.value }, "address")} />
                {problem("address", "wrErrAddress")}
              </label>
            )}
            {days && days.length > 0 && !form.handed && (
              <label class="field">
                <span class="field-label">{t("wrSlot")}</span>
                <select name="slot" value={form.slot} onChange={(event) => set({ slot: event.currentTarget.value })}>
                  <option value="">{t("wrSlotNone")}</option>
                  {days.map(({ day, slots }) => {
                    const { top, date } = slotDayWords(day, vancouverDay(now));
                    return (
                      <optgroup key={day} label={`${date} ${top}`}>
                        {slots.map((slot) => (
                          <option key={slot.at} value={slot.at}>
                            {`${top} ${clockOf(slot.at)}–${clockOf(slot.end)}`}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </label>
            )}
            <div class="write-two">
              <fieldset class="made-ask">
                <legend class="field-label">{t("wrMoney")}</legend>
                <div class="made-picks">
                  {pick("wrOwed", !form.paid, () => set({ paid: false }))}
                  {pick("wrPaid", form.paid, () => set({ paid: true }))}
                </div>
              </fieldset>
              <fieldset class="made-ask">
                <legend class="field-label">{t("wrGoods")}</legend>
                <div class="made-picks">
                  {pick(brought ? "wrToSend" : "wrHere", !form.handed, () => set({ handed: false }))}
                  {pick(brought ? "wrSent" : "wrGone", form.handed, () => set({ handed: true, slot: "" }))}
                </div>
              </fieldset>
            </div>
            <label class="field">
              <span class="field-label">{t("wrLess")}</span>
              <input type="text" name="less" inputMode="decimal" maxLength={8} autocomplete="off" placeholder="$" value={form.less} aria-invalid={bad.has("less") ? "true" : undefined} onInput={(event) => set({ less: event.currentTarget.value }, "less")} />
              {problem("less", "wrErrLess") || <span class="hint">{t("wrLessHint")}</span>}
            </label>
            <label class="field">
              <span class="field-label">{t("wrNote")}</span>
              <textarea name="note" rows={2} maxLength={300} value={form.note} onInput={(event) => set({ note: event.currentTarget.value })} />
            </label>
            {shown.ok && (shown.taken.off > 0 || shown.taken.fee > 0 || shown.taken.gst + shown.taken.pst > 0) && (
              <dl class="sums">
                <div>
                  <dt>{t("goods")}</dt>
                  <dd>{money(shown.taken.goods)}</dd>
                </div>
                <DealLines deals={shown.taken.deals} />
                {shown.taken.fee > 0 && (
                  <div>
                    <dt>{t("delivery")}</dt>
                    <dd>{money(shown.taken.fee)}</dd>
                  </div>
                )}
                {shown.taken.gst > 0 && (
                  <div>
                    <dt>GST</dt>
                    <dd>{money(shown.taken.gst)}</dd>
                  </div>
                )}
                {shown.taken.pst > 0 && (
                  <div>
                    <dt>PST</dt>
                    <dd>{money(shown.taken.pst)}</dd>
                  </div>
                )}
                <div class="sums-total">
                  <dt>{t("wrTotal")}</dt>
                  <dd>{about(owed)}</dd>
                </div>
              </dl>
            )}
          </>
        ) : (
          <>
            <p class="hint">{t("wrLead")}</p>
            {page.books.length > 1 && (
              <fieldset class="made-ask">
                <legend class="field-label">{t("wrWhich")}</legend>
                <div class="made-picks">
                  {page.books.map(({ offer }) => (
                    <button
                      type="button"
                      key={offer.id}
                      class="tab made-pick"
                      aria-pressed={offer.id === book.offer.id}
                      onClick={() => {
                        felt();
                        setChosen(offer.id);
                        setCart({});
                        set({ place: "", slot: "" });
                      }}
                    >
                      {offer.kind === "store" ? t("shopGoods") : said(offer.title)}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            {book.items.length >= FIND_FROM && (
              <label class="search">
                <IconSearch />
                <span class="hidden-words">{t("wrFind")}</span>
                <input type="search" value={typed} placeholder={t("wrFind")} autocomplete="off" enterkeyhint="search" onInput={(event) => setTyped(event.currentTarget.value)} />
              </label>
            )}
            {goods.length ? (
              <ul>
                {goods.map((item) => (
                  <WriteRow key={item.id} item={item} now={now} qty={cart[item.id] ?? 0} onQty={(qty) => put(item, qty)} />
                ))}
              </ul>
            ) : (
              <p class="hint">{t("wrFindNone")}</p>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}

/** A good to put in: what it is, what it costs and how much is left; a tap puts one in. */
function WriteRow({ item, now, qty, onQty }: { item: Item; now: number; qty: number; onQty: (qty: number) => void }) {
  const name = said(fullName(item));
  const left = item.stock === null ? null : Math.max(0, item.stock - item.sold);
  const more = left === null || qty + (qty ? item.step : item.least) <= left;
  return (
    <li class="write-row" data-in={qty ? "" : undefined}>
      <span class="stock-pic" aria-hidden="true">
        {item.photo ? <img src={photoUrl(item.photo, true)} alt="" loading="lazy" decoding="async" /> : <IconBox />}
      </span>
      <span class="stock-what">
        <strong>{name}</strong>
        <span class="hint">
          {priceText(priceAt(item, now), item.unit)}
          {left !== null && ` · ${left < item.least ? t("soldOut") : t("wrLeft", { q: amountOf(item.unit, left) })}`}
        </span>
      </span>
      {qty ? (
        <Stepper text={qtyText(item.unit, qty)} lessLabel={t("less", { name })} moreLabel={t("more", { name })} onLess={() => onQty(qty - item.step < item.least ? 0 : qty - item.step)} onMore={() => onQty(qty + item.step)} canMore={more} arrives />
      ) : (
        <button type="button" class="write-add" aria-label={t("more", { name })} disabled={!more} onClick={() => onQty(item.least)}>
          <IconPlus size={20} />
        </button>
      )}
    </li>
  );
}
