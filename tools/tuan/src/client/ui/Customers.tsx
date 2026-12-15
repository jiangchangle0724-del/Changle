// 顾客名单 (Steve's "继续", 2026-12-04; /tuan/my/s/<shop>/customers), for a shop's people, as a
// store's own customer list (Shopify's Customers): each phone number once, with the latest name, how
// to reach them, how many orders and what they came to, when they last ordered, the friends they
// brought (拼单) and the shop's coupons they hold. Found by a name, a number or a WeChat ID; sorted by
// the latest, the most orders or the most spent, or by one of the shop's tags; some picked, then a
// coupon for just them (商家发券, Gifts.tsx). A tap on one opens their note and tags (顾客备注和标签).
// Only the merchant's pages download it.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Customer } from "../../api";
import { BASE } from "../../base";
import { CUSTOMER_NOTE_MAX, TAG_MAX, TAGS_MAX, tagsInUse, type CustomerNote } from "../../engine/customers";
import { ApiFail, getMyCustomers, noteCustomer } from "../api";
import { dayText, t, type Key } from "../i18n";
import { IconBack, IconCheck, money, Sheet, Skeleton, Toast, useLang, useTitle } from "./common";
import { GiftSheet } from "./Gifts";
import { IconPhone } from "./icons-my";
import { useMerchant, onReturn, TroublePanel } from "./My";
import { phoneLink, phoneText } from "./sheets";

type Sort = "last" | "orders" | "spent";
const SORTS: readonly Sort[] = ["last", "orders", "spent"];
const SORT_WORDS: Record<Sort, Key> = { last: "custSortLast", orders: "custSortOrders", spent: "custSortSpent" };
const ORDER_BY: Record<Sort, (a: Customer, b: Customer) => number> = {
  last: (a, b) => b.last - a.last,
  orders: (a, b) => b.orders - a.orders || b.last - a.last,
  spent: (a, b) => b.spent - a.spent || b.last - a.last,
};

/** What's typed, as a list is searched: case and width set aside, and a number by its digits. */
const plain = (text: string): string => text.normalize("NFKC").toLowerCase().trim();

export function Customers({ slug }: { slug: string }) {
  useLang();
  useTitle(t("custTitle"));
  const { page, setPage, trouble, load } = useMerchant(`/my/shops/${slug}/customers`, () => getMyCustomers(slug));
  const [typed, setTyped] = useState("");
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
    const wanted = plain(typed);
    const digits = wanted.replace(/\D/g, "");
    const found = (page?.customers ?? []).filter((one) => (!tag || one.tags.includes(tag)) && (!wanted || plain(one.name).includes(wanted) || plain(one.wechat).includes(wanted) || plain(one.note).includes(wanted) || (digits.length >= 3 && one.phone.includes(digits))));
    return [...found].sort(ORDER_BY[sort]);
  }, [page, typed, sort, tag]);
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
  const allShown = shown.length > 0 && shown.every((one) => picked.has(one.key));

  return (
    <div class={picked.size ? "page page-grouped page-with-dock" : "page page-grouped"}>
      <header class="bar">
        <a class="bar-back" href={`${BASE}/my`}>
          <IconBack />
          {t("myTitle")}
        </a>
      </header>
      <section class="hero">
        <h1>{page ? t("custOf", { shop: page.name }) : t("custTitle")}</h1>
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
            <button type="button" class="link-btn" onClick={() => setPicked(allShown ? new Set() : new Set([...picked, ...shown.map((one) => one.key)]))}>
              {t(allShown ? "custPickNone" : "custPickAll")}
            </button>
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
              {shown.map((one) => (
                <CustomerRow key={one.key} customer={one} picked={picked.has(one.key)} onPick={(on) => pick(one.key, on)} onOpen={() => setEditing(one.key)} />
              ))}
            </ul>
          ) : (
            <p class="hint">{t("custNoneFound")}</p>
          )}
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

/** One customer: a box to pick them, who they are and what they've had (a tap opens their note), and a call. */
function CustomerRow({ customer: one, picked, onPick, onOpen }: { customer: Customer; picked: boolean; onPick: (on: boolean) => void; onOpen: () => void }) {
  return (
    <li class="customer">
      <label class="cust-pick">
        <input type="checkbox" checked={picked} aria-label={t("custPick", { name: one.name })} onChange={(event) => onPick(event.currentTarget.checked)} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
      </label>
      <button type="button" class="customer-who" aria-label={t("custEdit", { name: one.name })} onClick={onOpen}>
        <strong>{one.name}</strong>
        {one.tags.length > 0 && (
          <span class="cust-tags">
            {one.tags.map((tag) => (
              <span key={tag} class="cust-tag">
                {tag}
              </span>
            ))}
          </span>
        )}
        {(one.orders > 1 || one.brought > 0 || one.coupons > 0) && (
          <span class="customer-tags">
            {one.orders > 1 && <span class="order-again">{t("custAgain")}</span>}
            {one.brought > 0 && <span class="order-again">{t("brought", { n: one.brought })}</span>}
            {one.coupons > 0 && <span class="order-again">{t("custCoupons", { n: one.coupons })}</span>}
          </span>
        )}
        <span class="hint">{t("custLine", { n: one.orders, spent: money(one.spent), when: dayText(one.last) })}</span>
        <span class="hint">
          {phoneText(one.phone)}
          {one.wechat ? ` · ${t("custWechat", { id: one.wechat })}` : ""}
        </span>
        {one.note && <span class="cust-note">{one.note}</span>}
      </button>
      <a class="icon-btn customer-call" href={phoneLink(one.phone)} aria-label={t("callPhone", { name: one.name, phone: phoneText(one.phone) })}>
        <IconPhone />
      </a>
    </li>
  );
}

/** The ideas a tag may start from: the shop's own first, then a few of the page's (熟客, VIP, 忌口). */
const ideasOf = (shop: readonly string[]): string[] => [...new Set([...shop, ...t("custTagIdeas").split(/[、,]\s*/)])].filter(Boolean);

/**
 * 顾客备注和标签: a customer's tags (each taken off with a tap; one typed, or one of the ideas, added)
 * and a note, kept for the shop's people only.
 */
function CustomerSheet({ slug, customer, ideas, onClose, onSaved }: { slug: string; customer: Customer; ideas: string[]; onClose: () => void; onSaved: (note: CustomerNote) => void }) {
  const [tags, setTags] = useState<string[]>(customer.tags);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState(customer.note);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 3500);
    return () => clearTimeout(timer);
  }, [said]);
  const editedSinceSave = useRef(false);
  function edited() {
    editedSinceSave.current = true;
    setSaid(null);
  }
  const full = tags.length >= TAGS_MAX;
  const add = (tag: string) => {
    const one = Array.from(tag.trim().replace(/\s+/g, " ")).slice(0, TAG_MAX).join("");
    if (!one || full || tags.some((had) => had.toLowerCase() === one.toLowerCase())) return;
    setTags([...tags, one]);
    setTyped("");
    edited();
  };
  async function save() {
    if (busy) return;
    editedSinceSave.current = false;
    setBusy(true);
    setSaid(null);
    try {
      const saved = await noteCustomer(slug, customer.key, { note, tags });
      onSaved(saved);
      if (!editedSinceSave.current) {
        setTags(saved.tags);
        setNote(saved.note);
        setSaid(t("custSaved"));
      }
    } catch (e) {
      setSaid(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "editErrFailed"));
    }
    setBusy(false);
  }
  return (
    <Sheet
      title={customer.name}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" aria-busy={busy} disabled={busy} onClick={() => void save()}>
          {t("custSave")}
        </button>
      }
    >
      <div class="stack">
        <p class="hint">
          {phoneText(customer.phone)} · {t("custLine", { n: customer.orders, spent: money(customer.spent), when: dayText(customer.last) })}
        </p>
        <div class="field">
          <span class="field-label">{t("custTags")}</span>
          {tags.length > 0 && (
            <div class="cust-tag-row">
              {tags.map((tag) => (
                <button key={tag} type="button" class="tab" aria-pressed="true" aria-label={t("custTagDrop", { tag })} onClick={() => {
                  setTags(tags.filter((one) => one !== tag));
                  edited();
                }}>
                  {tag} ×
                </button>
              ))}
            </div>
          )}
          <div class="cust-tag-add">
            <input type="text" name="tag" maxLength={TAG_MAX} autocomplete="off" enterkeyhint="done" placeholder={t("custTagPlaceholder")} value={typed} disabled={full} onInput={(event) => setTyped(event.currentTarget.value)} onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add(typed);
              }
            }} />
            <button type="button" class="btn btn-quiet" disabled={full || !typed.trim()} onClick={() => add(typed)}>
              {t("custTagAdd")}
            </button>
          </div>
          {!full && (
            <div class="cust-tag-row">
              {ideasOf(ideas)
                .filter((idea) => !tags.some((tag) => tag.toLowerCase() === idea.toLowerCase()))
                .slice(0, 8)
                .map((idea) => (
                  <button key={idea} type="button" class="tab" onClick={() => add(idea)}>
                    + {idea}
                  </button>
                ))}
            </div>
          )}
          <span class="hint">{t("custTagsHint", { n: TAGS_MAX })}</span>
        </div>
        <label class="field">
          <span class="field-label">{t("custNote")}</span>
          <textarea name="note" rows={3} maxLength={CUSTOMER_NOTE_MAX} placeholder={t("custNotePlaceholder")} value={note} onInput={(event) => {
            setNote(event.currentTarget.value);
            edited();
          }} />
          <span class="hint">{t("custNoteHint")}</span>
        </label>
        <Toast text={said} />
      </div>
    </Sheet>
  );
}
