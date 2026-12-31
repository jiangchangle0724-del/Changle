// 有一样不够 (T200): over a group buy's sheet of goods in its shop's back office, and before everybody's told it's arrived. Which
// good, how much of it there is, and what's to be done for those it doesn't go round to; who they are, what each comes to
// then, each to be left as it is by a tap. They're changed one after another (src/engine/enough.ts says how), and there's a
// text for the group chat after. Those done want nothing more, so whatever didn't go through is what's still on the list.
import "../i18n-short";
import { useMemo, useRef, useState } from "preact/hooks";
import { dayOf, waitFor, without, type Without } from "../../engine/enough";
import type { MerchantOrder } from "../../engine/helpers";
import { MILLI } from "../../engine/money";
import { leftOf } from "../../engine/order";
import { priceAt } from "../../engine/sale";
import { SHORT_WORDS, standsIn, type Shelf } from "../../engine/short";
import { readLeft } from "../../engine/stock";
import { goodTaxes } from "../../engine/tax";
import { vancouverDay } from "../../engine/time";
import { fullName, type Item, type Order } from "../../engine/types";
import type { MyOfferPage } from "../../api";
import { BASE } from "../../base";
import { moveOrder } from "../api";
import { amountOf, said, slotDayWords, t } from "../i18n";
import { CopyButton, IconCheck, Lines, money, priceText, Sheet } from "./common";
import { tick as felt } from "./haptic";

export function NotEnough({ page, first, now, label, onMoved, onMissed, onClose }: {
  page: MyOfferPage<Order>;
  /** the good it's opened for, where that's known */
  first?: string;
  now: number;
  /** whose an order is, as this account may see it */
  label: (order: Order) => string;
  onMoved: (order: MerchantOrder) => void;
  /** some of them didn't go through: the orders are to be read again */
  onMissed: () => void;
  onClose: () => void;
}) {
  const wanted = useMemo(
    () => page.items.map((item) => ({ item, wait: waitFor(page.orders, item.id) })).filter(({ wait }) => wait.length).map(({ item, wait }) => ({ item, wait, days: [...new Set(wait.map(dayOf))].sort() })),
    [page.items, page.orders],
  );
  const [itemId, setItemId] = useState(() => (wanted.some(({ item }) => item.id === first) ? first! : wanted.length === 1 ? wanted[0].item.id : ""));
  const [day, setDay] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [swap, setSwap] = useState(false);
  const [put, setPut] = useState("");
  const [words, setWords] = useState("");
  const [soldOut, setSoldOut] = useState(true);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [doing, setDoing] = useState<{ n: number; done: number } | null>(null);
  const [failed, setFailed] = useState(0);
  const [over, setOver] = useState<{ have: number; item: Item } | null>(null);
  /** those changed so far, as they were */
  const changed = useRef<Without[]>([]);

  const one = wanted.find(({ item }) => item.id === itemId);
  const today = vancouverDay(now);
  const which = one && (one.days.includes(day ?? "\0") ? day! : one.days[0]);
  const wait = one ? one.wait.filter((order) => dayOf(order) === which) : [];
  const total = wait.reduce((sum, order) => sum + order.lines.find((line) => line.itemId === itemId)!.qty, 0);
  const have = one ? readLeft(typed, one.item.unit, one.item.unit === "g" ? 1 : MILLI / 1000) : undefined;
  const goods = useMemo(() => new Map<string, Shelf & { left: number | null }>(page.items.map((item) => [item.id, { ...item, price: priceAt(item, now), taxed: goodTaxes(item.taxed, page.shop.pays?.tax, page.shop.kind), left: leftOf(item) }])), [page.items, now]);
  const others = one ? page.items.filter((item) => leftOf(item) !== 0 && standsIn({ itemId, unit: one.item.unit }, item)) : [];
  const short = one && typeof have === "number" ? without(wait, itemId, have, { put: swap && put ? put : null, words: words.trim(), out: soldOut }, goods, now) : [];
  const all = short.filter(({ order }) => !left.has(order.code));
  const sum = (of: readonly Without[], what: "less" | "back") => of.reduce((cents, one) => cents + one[what], 0);
  const waits = swap && !put;

  async function send(item: Item, have: number) {
    felt();
    setFailed(0);
    let missed = 0;
    // (who gets it is settled as it begins: each that's changed leaves the list behind it)
    for (const [done, each] of all.entries()) {
      setDoing({ n: all.length, done });
      try {
        onMoved((await moveOrder(each.order.code, each.ask ? { do: "short", ...each.ask } : { do: "cancel" })).order);
        changed.current.push(each);
      } catch {
        missed += 1;
      }
    }
    setDoing(null);
    if (!missed) return setOver({ have, item });
    setFailed(missed);
    onMissed();
  }

  if (over) {
    const done = [...changed.current].sort((a, b) => a.order.seq - b.order.seq);
    const name = said(fullName(over.item));
    const seqs = done.map(({ order }) => order.seq).join(t("neSeqs"));
    const text = t(over.have ? "neTell" : "neTellNone", { shop: page.shop.name, name, q: amountOf(over.item.unit, over.have), seqs });
    const back = done.filter((one) => one.back > 0).length;
    return (
      <Sheet title={t("neDone", { n: done.length })} onClose={onClose}>
        <div class="stack">
          <p>{t("neDoneTold")}</p>
          <Lines class="give-text" text={text} />
          <CopyButton text={text} label={t("neTellGo")} />
          {back > 0 && (
            <a class="btn btn-quiet btn-block" href={`${BASE}/my/orders`}>
              {t("wbPartOwes")}
            </a>
          )}
          {back > 0 && <p class="hint">{t("neDoneBack", { n: back })}</p>}
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      title={t("neTitle")}
      onClose={() => doing || onClose()}
      footer={
        <>
          {!!all.length && !waits && (
            <dl class="sums">
              <div class="sums-total">
                <dt>{t("neLess")}</dt>
                <dd>{money(sum(all, "less"))}</dd>
              </div>
            </dl>
          )}
          {sum(all, "back") > 0 && !waits && <p class="hint">{t("neLessBack", { m: money(sum(all, "back")) })}</p>}
          {failed > 0 && (
            <p class="problem" role="alert">
              {t("neFailed", { n: failed })}
            </p>
          )}
          <button type="button" class="btn btn-primary btn-block" disabled={!!doing || !all.length || waits} aria-busy={!!doing} onClick={() => void send(one!.item, have as number)}>
            {doing ? t("neGoing", { i: doing.done, n: doing.n }) : !one ? t("soSwapPick") : typeof have !== "number" ? t("neFirst") : !short.length ? t("neEnough") : waits ? t("soPickPut") : !all.length ? t("neNobody") : t("neGo", { n: all.length })}
          </button>
        </>
      }
    >
      <div class="stack">
        <p class="hint">{t("neLead")}</p>
        <label class="field">
          <span class="field-label">{t("neWhich")}</span>
          <select
            name="which"
            value={itemId}
            onChange={(event) => {
              setItemId(event.currentTarget.value);
              setPut("");
              setLeft(new Set());
            }}
          >
            {!itemId && <option value="">{t("soSwapPick")}</option>}
            {wanted.map(({ item, wait: its }) => (
              <option key={item.id} value={item.id}>
                {t("neWhichOf", { name: said(fullName(item)), q: amountOf(item.unit, its.reduce((qty, order) => qty + order.lines.find((line) => line.itemId === item.id)!.qty, 0)), n: its.length })}
              </option>
            ))}
          </select>
        </label>
        {one && one.days.length > 1 && (
          <label class="field">
            <span class="field-label">{t("neDay")}</span>
            <select name="day" value={which} onChange={(event) => (setDay(event.currentTarget.value), setLeft(new Set()))}>
              {one.days.map((each) => {
                const words = each ? slotDayWords(each, today) : null;
                return (
                  <option key={each} value={each}>
                    {words ? `${words.top} · ${words.date}` : t("neAnyDay")}
                  </option>
                );
              })}
            </select>
          </label>
        )}
        {one && (
          <label class="field">
            <span class="field-label">{t("neHave")}</span>
            <input type="text" name="have" inputMode="decimal" maxLength={8} autocomplete="off" value={typed} aria-invalid={have === undefined ? "true" : undefined} onInput={(event) => setTyped(event.currentTarget.value)} />
            <span class={have === undefined ? "problem" : "hint"}>{have === undefined ? t("neHaveBad") : t("neHaveHint", { n: wait.length, q: amountOf(one.item.unit, total) })}</span>
          </label>
        )}
        {short.length > 0 && one && (
          <>
            <fieldset class="made-ask">
              <legend class="field-label">{t("neThen")}</legend>
              <div class="made-picks">
                {[false, true].map((on) => (
                  <button type="button" key={String(on)} class="tab made-pick" aria-pressed={swap === on} onClick={() => (felt(), setSwap(on))}>
                    {t(on ? "soSwap" : "soDrop")}
                  </button>
                ))}
              </div>
            </fieldset>
            {swap &&
              (others.length ? (
                <label class="field">
                  <span class="field-label">{t("soSwapFor")}</span>
                  <select name="put" value={put} onChange={(event) => setPut(event.currentTarget.value)}>
                    <option value="">{t("soSwapPick")}</option>
                    {others.map((item) => (
                      <option key={item.id} value={item.id}>
                        {said(fullName(item))} · {priceText(priceAt(item, now), item.unit)}
                      </option>
                    ))}
                  </select>
                  <span class="hint">{t("soSwapLine")}</span>
                </label>
              ) : (
                <p class="hint">{t("soSwapNone")}</p>
              ))}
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
            <h3 class="field-label">{t("neList", { n: all.length })}</h3>
            <ul>
              {short.map((each) => {
                const { order, unit, was, now: gets, ask, less, back } = each;
                const name = label(order);
                const given = ask?.lines[0].put;
                const notes = [
                  ask ? "" : order.ifOut === "cancel" && !gets && order.lines.length > 1 ? t("neWished") : t("neAllGone"),
                  given ? t("nePut", { name: said(fullName(page.items.find((item) => item.id === given.itemId)!)), q: amountOf(goods.get(given.itemId)!.unit, given.qty) }) : swap && put && ask && order.ifOut === "drop" ? t("neLeave") : "",
                  back > 0 ? t("neBack", { m: money(back) }) : "",
                ].filter(Boolean);
                return (
                  <li key={order.code}>
                    <label class="ne-row">
                      <input
                        type="checkbox"
                        aria-label={t("nePick", { name })}
                        checked={!left.has(order.code)}
                        disabled={!!doing}
                        onChange={(event) => {
                          const on = event.currentTarget.checked;
                          setLeft((had) => new Set(on ? [...had].filter((code) => code !== order.code) : [...had, order.code]));
                        }}
                      />
                      <span class="tick" aria-hidden="true">
                        <IconCheck size={14} />
                      </span>
                      <span class="stock-what">
                        <strong translate={false}>
                          #{order.seq} {name}
                        </strong>
                        <span class="hint">{[`${amountOf(unit, was)} → ${gets ? amountOf(unit, gets) : t("neGone")}`, ...notes].join(" · ")}</span>
                      </span>
                      {less > 0 && <span class="ne-less">−{money(less)}</span>}
                    </label>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </Sheet>
  );
}
