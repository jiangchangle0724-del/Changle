// 顾客名单 (Steve's "继续", 2026-12-04; /tuan/my/s/<shop>/customers), for a shop's people, as a
// store's own customer list (Shopify's Customers): each phone number once, with the latest name, how
// to reach them, what they've had there and what it came to, when they last did, the friends they
// brought (拼单) and the shop's coupons they hold. (Since T101 a time booked and something made to
// order count as an order does, so a hall and a bakery that only makes to order have a list too.) Found by a name, a number or a WeChat ID; sorted by
// the latest, the most orders or the most spent, or by one of the shop's tags; some picked, then a
// coupon for just them (商家发券, Gifts.tsx). A tap on one opens their note and tags (CustomerNote.tsx).
// Only the merchant's pages download it.
import { useEffect, useLayoutEffect, useMemo, useState } from "preact/hooks";
import type { Customer } from "../../api";
import { BASE } from "../../base";
import { tagsInUse, type CustomerNote } from "../../engine/customers";
import { plainOf, useAlike } from "../alike";
import { getMyCustomers } from "../api";
import { dayText, t, type Key } from "../i18n";
import { IconCheck, money, Sheet, Skeleton, useLang, useTitle } from "./common";
import { About, NoteForm, SaveNote } from "./CustomerNote";
import { GiftSheet } from "./Gifts";
import { IconPhone } from "./icons-my";
import { BackLink, ShopName, useMerchant, onReturn, TroublePanel } from "./My";
import { phoneLink, phoneText } from "./sheets";
import { useSome } from "./some";

type Sort = "last" | "orders" | "spent";
const SORTS: readonly Sort[] = ["last", "orders", "spent"];
const SORT_WORDS: Record<Sort, Key> = { last: "custSortLast", orders: "custSortOrders", spent: "custSortSpent" };
/** How often they've had something there: orders, visits (在线预约) and things made for them (定制). */
const timesOf = (one: Customer): number => one.orders + one.visits + one.made;
const ORDER_BY: Record<Sort, (a: Customer, b: Customer) => number> = {
  last: (a, b) => b.last - a.last,
  orders: (a, b) => timesOf(b) - timesOf(a) || b.last - a.last,
  spent: (a, b) => b.spent - a.spent || b.last - a.last,
};

/** What they've had, in a line: 2 单 · 来过 5 次 · $76.00 · 最近 12月20日. */
const hadParts = (one: Customer): string[] =>
  [one.orders && t("custOrders", { n: one.orders }), one.visits && t("custVisits", { n: one.visits }), one.made && t("custMade", { n: one.made }), !timesOf(one) && t(one.coming ? "custSoon" : "custAsked"), one.spent > 0 && money(one.spent), t("custLatest", { when: dayText(one.last) })].filter((part): part is string => !!part);
const hadText = (one: Customer): string => hadParts(one).join(" · ");

export function Customers({ slug }: { slug: string }) {
  useLang();
  useTitle(t("custTitle"));
  const { page, setPage, trouble, load } = useMerchant(`/my/shops/${slug}/customers`, () => getMyCustomers(slug));
  const [typed, setTyped] = useState("");
  const alike = useAlike(typed);
  const [sort, setSort] = useState<Sort>("last");
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [gifting, setGifting] = useState(false);
  // 顾客备注和标签: one of the shop's tags to see, and the customer whose note is open
  const [tag, setTag] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => onReturn(load), [load]);

  // The last customer with the selected tag may have lost it here or on another phone.
  useLayoutEffect(() => {
    if (tag && page && !page.tags.some((one) => one.tag === tag)) setTag(null);
  }, [page, tag]);

  const shown = useMemo(() => {
    // (a name, however it's written: 陈 finds 陳小姐; a number by its digits)
    const wanted = plainOf(typed).trim();
    const digits = wanted.replace(/\D/g, "");
    const found = (page?.customers ?? []).filter((one) => (!tag || one.tags.includes(tag)) && (!wanted || [one.name, one.wechat, one.note].some((text) => plainOf(text).includes(wanted)) || (digits.length >= 3 && one.phone.includes(digits))));
    return [...found].sort(ORDER_BY[sort]);
  }, [page, typed, sort, tag, alike]);
  // (hundreds of them are drawn a part at a time)
  const { some: drawn, end } = useSome<HTMLSpanElement>(typed.trim() ? "" : `${slug} customers ${sort} ${tag ?? ""}`, shown.length);
  const open = page?.customers.find((one) => one.key === editing) ?? null;
  /** A customer's note kept: on their row, and the shop's tags counted again. */
  const kept = (key: string, note: CustomerNote) =>
    setPage((was) => {
      if (!was) return was;
      const customers = was.customers.map((one) => (one.key === key ? { ...one, ...note } : one));
      return { ...was, customers, tags: tagsInUse(customers) };
    });
  const pick = (key: string, on: boolean) =>
    setPicked((had) => {
      const next = new Set(had);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  // (a coupon is for goods, and goes to a phone with an order: whoever only booked or had something made can't be picked)
  const pickable = shown.filter((one) => one.orders > 0);
  const some = page?.customers.some((one) => one.orders > 0) === true;
  const allShown = pickable.length > 0 && pickable.every((one) => picked.has(one.key));

  return (
    <div class={picked.size ? "page page-grouped page-wide page-with-dock" : "page page-grouped page-wide"}>
      <header class="bar">
        <BackLink or={`${BASE}/my/shop`} />
      </header>
      <section class="hero">
        <ShopName slug={slug} name={page?.name} none={!!trouble} />
        <h1>{t("custTitle")}</h1>
        <p>{t("custLead")}</p>
      </section>
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page ? (
        <Skeleton />
      ) : !page.customers.length ? (
        <div class="empty">
          <p>{t("custNone")}</p>
        </div>
      ) : (
        <section class="panel">
          <div class="row-between">
            <p class="hint">{t("custCount", { n: page.total, again: page.again })}</p>
            {pickable.length > 0 && (
              <button type="button" class="link-btn" onClick={() => setPicked(allShown ? new Set() : new Set([...picked, ...pickable.map((one) => one.key)]))}>
                {t(allShown ? "custPickNone" : "custPickAll")}
              </button>
            )}
          </div>
          <label class="field">
            <span class="hidden-words">{t("custFind")}</span>
            <input type="search" name="find" autocomplete="off" enterkeyhint="search" placeholder={t("custFind")} value={typed} onInput={(event) => setTyped(event.currentTarget.value)} />
          </label>
          {/* 顾客备注和标签: the shop's tags, each to see who has it */}
          {page.tags.length > 0 && (
            <div class="tabs cust-sort cust-tag-row" role="group" aria-label={t("custTags")}>
              <button type="button" class="tab" aria-pressed={tag === null} onClick={() => setTag(null)}>
                {t("custTagsAll")}
              </button>
              {page.tags.map((one) => (
                <button key={one.tag} type="button" class="tab" aria-pressed={tag === one.tag} onClick={() => setTag(tag === one.tag ? null : one.tag)}>
                  {one.tag} · {one.n}
                </button>
              ))}
            </div>
          )}
          <div class="tabs cust-sort" role="group" aria-label={t("custSort")}>
            {SORTS.map((one) => (
              <button key={one} type="button" class="tab" aria-pressed={sort === one} onClick={() => setSort(one)}>
                {t(SORT_WORDS[one])}
              </button>
            ))}
          </div>
          {shown.length ? (
            <ul class="customers">
              {shown.slice(0, drawn).map((one) => (
                <CustomerRow key={one.key} customer={one} picked={picked.has(one.key)} onPick={!some ? null : one.orders > 0 ? (on) => pick(one.key, on) : false} onOpen={() => setEditing(one.key)} />
              ))}
            </ul>
          ) : (
            <p class="hint">{t("custNoneFound")}</p>
          )}
          {drawn < shown.length && <span ref={end} aria-hidden="true" />}
          {page.total > page.customers.length && <p class="hint">{t("custMore", { n: page.customers.length })}</p>}
        </section>
      )}
      {/* some picked: how many, and a coupon for just them */}
      {picked.size > 0 && (
        <div class="dock">
          <span class="cust-picked">{t("custPicked", { n: picked.size })}</span>
          <button type="button" class="link-btn" onClick={() => setPicked(new Set())}>
            {t("custPickNone")}
          </button>
          <button type="button" class="btn btn-primary" onClick={() => setGifting(true)}>
            {t("custGift")}
          </button>
        </div>
      )}
      {open && page && <CustomerSheet slug={slug} customer={open} ideas={page.tags.map((one) => one.tag)} onClose={() => setEditing(null)} onSaved={(note) => kept(open.key, note)} />}
      {gifting && page && <GiftSheet slug={slug} name={page.name} picked={[...picked]} onClose={() => setGifting(false)} onSent={load} />}
    </div>
  );
}

/** One customer: a box to pick them (`false`: the others have one, not them), who they are and what they've had (a tap opens their note), and a call. */
function CustomerRow({ customer: one, picked, onPick, onOpen }: { customer: Customer; picked: boolean; onPick: ((on: boolean) => void) | false | null; onOpen: () => void }) {
  const name = one.name || phoneText(one.phone);
  return (
    <li class="customer">
      {onPick === false && <span class="cust-pick" />}
      {onPick && (
        <label class="cust-pick">
          <input type="checkbox" checked={picked} aria-label={t("custPick", { name })} onChange={(event) => onPick(event.currentTarget.checked)} />
          <span class="tick" aria-hidden="true">
            <IconCheck size={14} />
          </span>
        </label>
      )}
      <button type="button" class="customer-who" onClick={onOpen}>
        <strong>{name}</strong>
        {/* (what a tap opens, for whoever hears it: the rest of the row is read out too) */}
        <span class="hidden-words">{t("custEdit")}</span>
        <About note={{ tags: one.tags, note: "" }} />
        {(timesOf(one) > 1 || one.brought > 0 || one.coupons > 0) && (
          <span class="customer-tags">
            {timesOf(one) > 1 && <span class="order-again">{t("custAgain")}</span>}
            {one.brought > 0 && <span class="order-again">{t("brought", { n: one.brought })}</span>}
            {one.coupons > 0 && <span class="order-again">{t("custCoupons", { n: one.coupons })}</span>}
          </span>
        )}
        {/* (a narrow phone breaks the line before a date, not inside it) */}
        <span class="hint">{hadParts(one).map((part, n) => [n ? " · " : "", <span class="whole" key={part}>{part}</span>])}</span>
        <span class="hint">
          {phoneText(one.phone)}
          {one.wechat ? ` · ${t("custWechat", { id: one.wechat })}` : ""}
        </span>
        {one.note && <span class="cust-note">{one.note}</span>}
      </button>
      <a class="icon-btn customer-call" href={phoneLink(one.phone)} aria-label={t("callPhone", { name, phone: phoneText(one.phone) })}>
        <IconPhone />
      </a>
    </li>
  );
}

/** 顾客备注和标签: a customer's, in a sheet. */
function CustomerSheet({ slug, customer, ideas, onClose, onSaved }: { slug: string; customer: Customer; ideas: string[]; onClose: () => void; onSaved: (note: CustomerNote) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title={customer.name || phoneText(customer.phone)} onClose={onClose} footer={<SaveNote busy={busy} />}>
      <NoteForm slug={slug} number={customer.key} note={customer} line={`${phoneText(customer.phone)} · ${hadText(customer)}`} ideas={ideas} visits={(customer.visits > 0 || customer.coming) && !customer.orders && !customer.made} onBusy={setBusy} onSaved={onSaved} />
    </Sheet>
  );
}
