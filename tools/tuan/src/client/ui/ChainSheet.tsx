// 贴名单 (T147, src/engine/chain-read.ts): the 接龙 of a group chat pasted whole, and an order written down for everybody in
// it. Each person is a row with what was read beside the words they wrote; what isn't clear is asked in the row, a tap to
// answer; any of them opens as 记一单 does, to be put right. Then they're sent one after another, in the roster's order,
// each under a key made of its own words: tapped again after the signal dropped, or pasted again tomorrow with more people
// in it, nobody is written down twice. The text is read on this phone.
import "../i18n-chain";
import "../i18n-owe";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { inAlready, readChain, readRoster, rowKeys, sameName, type Asked, type ChainRow, type InAlready } from "../../engine/chain-read";
import type { DeskOrder } from "../../engine/desk";
import { phoneText } from "../../engine/phone";
import { vancouverDay } from "../../engine/time";
import { fullName, weighed, WEIGHTS, type Item, type OfferBook } from "../../engine/types";
import { writeOrder, type WriteInput, type Written } from "../../engine/write";
import { ApiFail, copyText, getWhoIsIn, newKey, writeOrderDown } from "../api";
import { said, t } from "../i18n";
import { oweText } from "./owing";
import { IconCheck, IconCopy, IconNext, money, qtyText, Sheet } from "./common";
import { tick as felt } from "./haptic";
import { BLANK, comesTo, inputOf, placesOf, pretended, whyNot, WriteForm, type WriteDraft } from "./WriteOrder";

/** Somebody in the roster, on the way to an order. */
interface Entry {
  /** its place in the roster: which key is its own */
  at: number;
  row: ChainRow;
  /** what the same person wrote further down, put in with it */
  joined: string[];
  draft: WriteDraft;
  ask: readonly Asked[];
  /** theirs that's here already */
  had: { seq: number; same: boolean } | null;
  on: boolean;
  /** another key than its words make: it was ticked though there's one here already */
  key: string | null;
  done: { order: DeskOrder; again: boolean } | null;
  /** why the shop's list wouldn't take it */
  why: string | null;
}
const draftOf = (row: ChainRow): WriteDraft => ({
  ...BLANK,
  cart: Object.fromEntries(row.lines.map((line) => [line.itemId, line.qty])),
  name: Array.from(row.name).slice(0, 30).join(""),
  phone: row.phone,
  place: row.place ?? "",
  address: row.address,
  note: row.note,
  paid: row.paid,
});
const readIn = (text: string, book: OfferBook, there: readonly InAlready[]): Entry[] =>
  readChain(text, book.items, [...book.points.map((point) => ({ id: `p:${point.id}`, name: `${point.name} ${point.address}` })), ...book.rules.map((rule) => ({ id: `r:${rule.id}`, name: rule.label }))]).map((row, at) => {
    const had = inAlready(row, there);
    return { at, row, joined: [], draft: draftOf(row), ask: row.ask, had, on: !had && !row.off, key: null, done: null, why: null };
  });
/** How well a list's goods answer to what a roster says. */
const fits = (entries: readonly Entry[]): number => entries.reduce((sum, { row }) => sum + row.lines.length - row.ask.length / 2, 0);

/** A row as it stands: what would be sent, what it comes to, and what's still wrong with it. */
interface Standing {
  entry: Entry;
  input: WriteInput;
  read: Written | null;
  wrong: string[];
}
/** All of them against what's on the shelf, one after another: what the first ones take, the rest can't have. */
function standings(entries: readonly Entry[], book: OfferBook, now: number, all: string): Standing[] {
  let items: readonly Item[] = book.items;
  return entries.map((entry) => {
    const { input, brought } = inputOf({ ...entry.draft, place: entry.draft.place || all }, book, now);
    const read = writeOrder({ ...input, name: input.name || "-", address: input.address || "-" }, { ...book, items: [...items] }, now);
    const wrong: string[] = [];
    if (!input.lines.length && !entry.ask.length) wrong.push(t("crNothing"));
    if (!input.name) wrong.push(t("crNobody"));
    if (brought && !input.address) wrong.push(t("crNoAddress"));
    if (!read.ok && input.lines.length) wrong.push(read.error === "phone" ? t("crBadPhone") : read.error === "qty" ? t("crBadQty") : whyNot(read.error, book, read.items));
    if (entry.why) wrong.push(entry.why);
    if (entry.done ? !entry.done.again : entry.on && !wrong.length && !entry.ask.length) {
      const takes = new Map(input.lines.map((line) => [line.itemId, line.qty]));
      items = items.map((item) => (takes.has(item.id) ? { ...item, sold: item.sold + takes.get(item.id)! } : item));
    }
    return { entry, input, read: read.ok ? read : null, wrong };
  });
}
/** So many of a good, asked about as a plain number, by its own unit and steps. */
function qtyOf(item: Item, asked: number): number {
  const many = weighed(item.unit) ? (asked / 1000) * WEIGHTS[item.unit].scale : asked;
  return Math.max(item.least, Math.round(many / item.step) * item.step);
}
/** A roster to see how it goes, of this list's own goods and nobody's names. */
function exampleOf(book: OfferBook): string {
  const [a, b = a] = book.items.filter((item) => item.stock === null || item.stock - item.sold >= item.least * 4);
  return a ? t("crExample", { a: fullName(a), b: fullName(b) }) : t("crHint");
}

/** What was being looked over, for a sheet closed by a slip: there when it's opened again, until all of it is in. */
let kept: { slug: string; list: string; text: string; entries: Entry[]; all: string } | null = null;

export function ChainSheet({ slug, books, first, now, example, onClose, onWrote }: { slug: string; books: readonly OfferBook[]; /** the list it goes into, unless the roster is another's */ first: string; now: number; example: boolean; onClose: () => void; onWrote: (orders: DeskOrder[]) => void }) {
  const was = kept?.slug === slug && books.some((one) => one.offer.id === kept!.list) ? kept : null;
  const [list, setList] = useState(was?.list ?? first);
  const [text, setText] = useState(was?.text ?? "");
  const [entries, setEntries] = useState<Entry[]>(was?.entries ?? []);
  const [all, setAll] = useState(was?.all ?? "");
  const [there, setThere] = useState<{ list: string; in: InAlready[] }>({ list: "", in: [] });
  const [keys, setKeys] = useState<string[]>([]);
  const [says, setSays] = useState<string | null>(null);
  /** what's just happened, that nothing is wrong with */
  const [news, setNews] = useState<string | null>(null);
  const [fixing, setFixing] = useState<number | null>(null);
  const [sending, setSending] = useState<{ n: number; of: number } | null>(null);
  const [told, setTold] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const book = books.find((one) => one.offer.id === list) ?? books[0];
  const looking = entries.length > 0;
  useEffect(() => void (kept = text.trim() ? { slug, list, text, entries, all } : null), [slug, list, text, entries, all]);
  // (who's in it already: the ones among them are left out until they're ticked)
  useEffect(() => {
    if (example) return;
    let current = true;
    getWhoIsIn(book.offer.id).then(({ in: got }) => current && setThere({ list: book.offer.id, in: got }), () => undefined);
    return () => void (current = false);
  }, [book.offer.id]);
  useEffect(() => {
    if (there.list !== book.offer.id || !there.in.length) return;
    setEntries((had) => had.map((entry) => {
      const mine = entry.had || entry.done ? null : inAlready(entry.row, there.in);
      return mine ? { ...entry, had: mine, on: false } : entry;
    }));
  }, [there]);
  useEffect(() => {
    if (!looking) return;
    let current = true;
    // (a shop's own goods are sold for ever: next week's line is another order)
    void rowKeys(book.offer.id, readChain(text, book.items, []), book.offer.kind === "store" ? vancouverDay(now) : "").then((made) => current && setKeys(made));
    return () => void (current = false);
  }, [looking, book.offer.id, text]);

  const rows = useMemo(() => standings(entries, book, now, all), [entries, book, now, all]);
  /** the lines that say how many of something, and are in nobody's row */
  const left = useMemo(() => (looking ? readRoster(text, book.items, []).left : []), [looking, text, book]);
  const change = (at: number, more: Partial<Entry>) => {
    setSays(null);
    setEntries((had) => had.map((entry) => (entry.at === at ? { ...entry, ...more } : entry)));
  };

  /** Read, into the list it fits best: a shop's 周六家宴 pasted from its page of dumplings is still 周六家宴's. */
  function look(from: string, chosen?: string) {
    const known = (one: OfferBook) => (there.list === one.offer.id ? there.in : []);
    const mine = books.find((one) => one.offer.id === (chosen ?? list)) ?? books[0];
    let best = { book: mine, entries: readIn(from, mine, known(mine)) };
    if (!chosen) for (const one of books) {
      const other = one === mine ? best : { book: one, entries: readIn(from, one, known(one)) };
      if (fits(other.entries) > fits(best.entries)) best = other;
    }
    if (!best.entries.length) return setSays(t("crNone"));
    felt();
    setList(best.book.offer.id);
    setEntries(best.entries);
    setSays(null);
    setNews(best.book === mine ? null : t("crMoved", { name: nameOf(best.book) }));
  }
  async function paste() {
    try {
      const copied = await navigator.clipboard.readText();
      if (!copied.trim()) throw new Error("empty");
      setText(copied);
      look(copied);
    } catch {
      // (it wasn't allowed, or this browser can't: by hand)
      setSays(t("crNoPaste"));
      field.current?.focus();
    }
  }

  const asking = rows.filter(({ entry, wrong }) => entry.on && !entry.done && (entry.ask.length > 0 || wrong.length > 0));
  const going = rows.filter(({ entry, wrong }) => entry.on && !entry.done && !entry.ask.length && !wrong.length);
  const sum = going.reduce((total, { read }) => total + comesTo(read!.taken), 0);
  async function save() {
    felt();
    setSays(null);
    setNews(null);
    const made: DeskOrder[] = [];
    let n = 0, stopped = false;
    for (const { entry, input, read } of going) {
      if (!alive.current) break;
      setSending({ n: ++n, of: going.length });
      try {
        const key = entry.key ?? keys[entry.at] ?? newKey();
        const got: { order: DeskOrder; again?: true } = example ? { order: pretended(read!, book, newKey()) } : await writeOrderDown(book.offer.id, { ...input, key });
        if (!got.again) made.push(got.order);
        change(entry.at, { done: { order: got.order, again: !!got.again }, why: null });
      } catch (e) {
        const code = e instanceof ApiFail ? e.code : "failed";
        if (code !== "soldout" && code !== "price" && code !== "item" && code !== "how") {
          setSays(code === "network" ? t("crStopped", { n: n - 1 }) : whyNot(code as ApiFail["code"], book));
          stopped = true;
          break;
        }
        change(entry.at, { why: whyNot(code, book, (e as ApiFail).detail.items) });
      }
    }
    setSending(null);
    if (made.length) onWrote(made);
    if (!stopped && asking.length) {
      setNews(t("crLeft", { n: made.length, m: asking.length }));
      top.current?.closest(".sheet-body")?.scrollTo({ top: 0 });
    }
  }

  const done = entries.filter((entry) => entry.done);
  const finished = done.length > 0 && !sending && !going.length && !asking.length;
  useEffect(() => void (finished && (kept = null)), [finished]);

  if (finished) return <Finished book={book} done={done} told={told} onTell={async (words) => ((await copyText(words)) ? setTold(true) : setSays(t("failed")))} onClose={onClose} />;

  if (!looking)
    return (
      <Sheet
        title={t("crTitle")}
        onClose={onClose}
        footer={
          <>
            {says && (
              <p class="problem" role="alert">
                {says}
              </p>
            )}
            <button type="button" class="btn btn-primary btn-block" disabled={!text.trim()} onClick={() => look(text)}>
              {text.trim() ? t("crRead") : t("crFirst")}
            </button>
          </>
        }
      >
        <div class="stack">
          <p class="hint">{t("crLead")}</p>
          <label class="field">
            <span class="field-label">{t("crText")}</span>
            <textarea
              ref={field}
              class="paste-text"
              name="roster"
              rows={9}
              placeholder={t("crHint")}
              value={text}
              spellcheck={false}
              onInput={(event) => {
                setText(event.currentTarget.value);
                setSays(null);
              }}
              onPaste={() => {
                // (a whole roster pasted into an empty box: straight on to who's in it)
                if (!text.trim()) requestAnimationFrame(() => field.current?.value.trim() && look(field.current.value));
              }}
            />
          </label>
          <div class="row">
            <button type="button" class="btn btn-quiet btn-sm" onClick={() => void paste()}>
              <IconCopy size={16} />
              {t("crPaste")}
            </button>
            {!text.trim() && (
              <button type="button" class="btn btn-quiet btn-sm" onClick={() => setText(exampleOf(book))}>
                {t("crShow")}
              </button>
            )}
          </div>
          <p class="hint">{t("crOnPhone")}</p>
        </div>
      </Sheet>
    );

  const out = rows.filter(({ entry, wrong }) => !entry.on && !entry.done && (entry.had || entry.row.off || entry.ask.length > 0 || wrong.length > 0));
  const ready = rows.filter((row) => !asking.includes(row) && !out.includes(row));
  const places = placesOf(book);
  const unsaid = entries.filter((entry) => !entry.draft.place && !entry.done).length;
  const fix = fixing === null ? undefined : entries.find((entry) => entry.at === fixing);
  const part = (title: string, some: readonly Standing[]) =>
    some.length > 0 && (
      <section class="chain-part">
        <h3>
          {title} <span class="wb-part-n">{some.length}</span>
        </h3>
        <ul>
          {some.map((row) => (
            <Person
              key={row.entry.at}
              row={row}
              book={book}
              busy={!!sending}
              where={places.find((one) => one.id === (row.entry.draft.place || all || places[0]?.id))?.words ?? ""}
              twin={row.entry.done ? undefined : entries.find((other) => other.at < row.entry.at && !other.done && other.on && sameName(other.draft.name, row.entry.draft.name))}
              onChange={(more) => change(row.entry.at, more)}
              onFix={() => setFixing(row.entry.at)}
              onJoin={(into) => {
                felt();
                setEntries((had) =>
                  had.flatMap((entry) => (entry.at === row.entry.at ? [] : entry.at === into.at ? [together(entry, row.entry)] : [entry])),
                );
              }}
            />
          ))}
        </ul>
      </section>
    );
  return (
    <>
      <Sheet
        title={t("crTitle")}
        onClose={onClose}
        footer={
          <>
            {says && (
              <p class="problem" role="alert">
                {says}
              </p>
            )}
            {done.length > 0 && !going.length && !sending ? (
              <button type="button" class="btn btn-primary btn-block" onClick={() => (felt(), setEntries((had) => had.map((entry) => (entry.done ? entry : { ...entry, on: false }))))}>
                {t("crRest")}
              </button>
            ) : (
              <button type="button" class="btn btn-primary btn-block" disabled={!!sending || !going.length} aria-busy={!!sending} onClick={() => void save()}>
                {sending ? t("crSaving", sending) : going.length ? t("crSave", { n: going.length, m: money(sum) }) : t("crNoneOn")}
              </button>
            )}
          </>
        }
      >
        <div class="stack" ref={top}>
          <div class="paste-head">
            {news ? <strong role="status">{news}</strong> : <p class="hint">{t("crLook")}</p>}
            <button type="button" class="link-btn" disabled={!!sending} onClick={() => setEntries([])}>
              {t("crEditText")}
            </button>
          </div>
          {books.length > 1 && (
            <fieldset class="made-ask">
              <legend class="field-label">{t("wrWhich")}</legend>
              <div class="made-picks">
                {books.map((one) => (
                  <button type="button" key={one.offer.id} class="tab made-pick" aria-pressed={one === book} disabled={!!sending || done.length > 0} onClick={() => look(text, one.offer.id)}>
                    {nameOf(one)}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {places.length > 1 && unsaid > 0 && (
            <fieldset class="made-ask">
              <legend class="field-label">{t("crHow", { n: unsaid })}</legend>
              <div class="made-picks">
                {places.map((one) => (
                  <button type="button" key={one.id} class="tab made-pick" aria-pressed={one.id === (all || places[0].id)} disabled={!!sending} onClick={() => (felt(), setAll(one.id))}>
                    {one.words}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {left.length > 0 && (
            <details class="paste-left">
              <summary>{t("crRestLines", { n: left.length })}</summary>
              <p class="hint">{t("crRestWhy")}</p>
              <ul>
                {left.map((line, n) => (
                  <li key={n} translate={false}>
                    {line}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {part(t("crAsk"), asking)}
          {part(t("crReady"), ready)}
          {part(t("crSkip"), out)}
        </div>
      </Sheet>
      {fix && (
        <WriteForm
          title={t("crFix")}
          books={[book]}
          book={book}
          now={now}
          start={{ ...fix.draft, place: fix.draft.place || all }}
          above={<p class="chain-raw">{[fix.row.raw, ...fix.joined].join("\n")}</p>}
          word={(m) => t("crFixed", { m })}
          onClose={() => setFixing(null)}
          onSave={(_input, _read, draft) => {
            change(fix.at, { draft, ask: [], on: true, why: null, ...(fix.had && !fix.on && { key: newKey() }) });
            setFixing(null);
          }}
        />
      )}
    </>
  );
}

const nameOf = ({ offer }: OfferBook): string => (offer.kind === "store" ? t("shopGoods") : said(offer.title));
/** Two rows of one person's, as one order: what they added further down goes in with the first. */
function together(first: Entry, more: Entry): Entry {
  const cart = { ...first.draft.cart };
  for (const [id, qty] of Object.entries(more.draft.cart)) cart[id] = (cart[id] ?? 0) + qty;
  return {
    ...first,
    joined: [...first.joined, more.row.raw, ...more.joined],
    ask: [...first.ask, ...more.ask],
    draft: {
      ...first.draft,
      cart,
      phone: first.draft.phone || more.draft.phone,
      place: first.draft.place || more.draft.place,
      address: first.draft.address || more.draft.address,
      note: [first.draft.note, more.draft.note].filter(Boolean).join(" "),
      paid: first.draft.paid && more.draft.paid,
    },
  };
}

/** Somebody's row: a tick, what was read and what it comes to, the words it was read from, and what's still to be asked. */
function Person({ row: { entry, read, wrong, input }, book, busy, where, twin, onChange, onFix, onJoin }: {
  row: Standing;
  book: OfferBook;
  busy: boolean;
  where: string;
  /** the same person, further up */
  twin?: Entry;
  onChange: (more: Partial<Entry>) => void;
  onFix: () => void;
  onJoin: (into: Entry) => void;
}) {
  const { draft, ask, had, done } = entry;
  const name = draft.name.trim() || t("crNobody");
  const goods = input.lines.flatMap((line) => {
    const item = book.items.find((one) => one.id === line.itemId);
    return item ? [`${said(fullName(item))} ×${qtyText(item.unit, line.qty)}`] : [];
  });
  const answer = (nth: number, item?: Item) => {
    felt();
    const asked = ask[nth];
    const note = [draft.note, asked.said].filter(Boolean).join(" ").slice(0, 200);
    onChange({ ask: ask.filter((_, n) => n !== nth), ...(item && { draft: { ...draft, note, cart: { ...draft.cart, [item.id]: (draft.cart[item.id] ?? 0) + qtyOf(item, asked.qty) } } }) });
  };
  const state = done ? (done.order.status === "cancelled" ? t("crGone") : done.again ? t("crBefore") : null) : had ? t(had.same ? "crHad" : "crHadOther", { n: had.seq }) : entry.row.off && !entry.on ? t("crOff") : entry.row.bare && entry.on ? t("crOnlyName") : null;
  return (
    <li class="chain-row" data-off={entry.on || done ? undefined : ""} data-done={done ? "" : undefined}>
      <label class="cust-pick">
        <input
          type="checkbox"
          checked={entry.on || !!done}
          disabled={busy || !!done}
          aria-label={t("crTake", { name })}
          onChange={(event) => {
            felt();
            const on = event.currentTarget.checked;
            // (ticked though there's one of theirs already: another order, so it goes under another key)
            onChange({ on, key: on && had ? newKey() : null });
          }}
        />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
      </label>
      <div class="chain-what">
        <button type="button" class="chain-open" disabled={busy || !!done} onClick={onFix}>
          <span class="chain-top">
            <strong>{name}</strong>
            {done ? <span>{money(done.order.due)}</span> : read && <span>{money(comesTo(read.taken))}</span>}
            {!done && <IconNext size={16} />}
          </span>
          {goods.length > 0 && <span class="chain-goods">{goods.join(t("homeAnd"))}</span>}
          <span class="hint">{[goods.length > 0 && where, draft.paid && t("wrPaid"), draft.phone && !done && phoneText(draft.phone.replace(/\D/g, "")), draft.note].filter(Boolean).join(" · ")}</span>
          <span class="chain-raw">{[entry.row.raw, ...entry.joined].join("\n")}</span>
        </button>
        {state && <p class="chain-state">{state}</p>}
        {!done && entry.on && wrong.map((words) => (
          <p key={words} class="problem">
            {words}
          </p>
        ))}
        {!done && entry.on && twin && (
          <div class="chain-ask">
            <p>{t("crTwice", { name })}</p>
            <div class="made-picks">
              <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => onJoin(twin)}>
                {t("crJoin")}
              </button>
            </div>
          </div>
        )}
        {!done && entry.on && ask.map((one, nth) => {
          const among = one.among.flatMap((id) => book.items.find((item) => item.id === id) ?? []);
          return (
            <div key={`${one.word} ${nth}`} class="chain-ask">
              <p>{t(among.length ? "crWhich" : "crWhat", { word: one.word })}</p>
              <div class="made-picks">
                {among.map((item) => (
                  <button type="button" key={item.id} class="btn btn-quiet btn-sm" disabled={busy} onClick={() => answer(nth, item)}>
                    {said(fullName(item))} ×{qtyText(item.unit, qtyOf(item, one.qty))}
                  </button>
                ))}
                {!among.length && (
                  <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={onFix}>
                    {t("crPick")}
                  </button>
                )}
                <button type="button" class="link-btn" disabled={busy} onClick={() => answer(nth)}>
                  {t("crDrop")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </li>
  );
}

/** All of them in: how many, what they come to, what there is to get ready, and who owes what, to send back to the group. */
function Finished({ book, done, told, onTell, onClose }: { book: OfferBook; done: readonly Entry[]; told: boolean; onTell: (words: string) => void; onClose: () => void }) {
  const fresh = done.filter((entry) => !entry.done!.again);
  const standing = done.filter((entry) => entry.done!.order.status !== "cancelled");
  const sum = fresh.reduce((total, entry) => total + entry.done!.order.due, 0);
  const make = book.items.flatMap((item) => {
    const qty = fresh.reduce((total, entry) => total + (entry.draft.cart[item.id] ?? 0), 0);
    return qty ? [{ item, qty }] : [];
  });
  // (numbered as they stand in the roster, which is how its group knows them)
  const words = oweText(
    { shop: book.shop.name, title: book.offer.kind === "store" ? "" : book.offer.title, pay: book.shop.pay, pays: book.shop.pays },
    standing.map(({ draft, done: put }, at) => ({ n: at + 1, name: draft.name, due: put!.order.due, weigh: put!.order.weigh, paid: put!.order.paidAt !== null, lines: put!.order.lines })),
    { unpaid: false },
  );
  return (
    <Sheet
      title={t("crTitle")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" onClick={onClose}>
          {t("crBack")}
        </button>
      }
    >
      <div class="stack">
        <div class="wb-done chain-done">
          <span class="wb-done-tick" aria-hidden="true">
            <IconCheck size={40} />
          </span>
          <h2 role="status">{t("crDone", { n: fresh.length })}</h2>
          <p class="hint">{t("crDoneSum", { m: money(sum) })}</p>
          {done.length > fresh.length && <p class="hint">{t("crOld", { n: done.length - fresh.length })}</p>}
        </div>
        {standing.length > 0 && (
          <button type="button" class="btn btn-quiet btn-block" onClick={() => onTell(words)}>
            {told ? <IconCheck size={18} /> : <IconCopy size={18} />}
            {t(told ? "crTold" : "crTell")}
          </button>
        )}
        {make.length > 0 && (
          <section class="chain-part">
            <h3>{t("crMake")}</h3>
            <ul class="sum-lines">
              {make.map(({ item, qty }) => (
                <li key={item.id}>
                  <span>{said(fullName(item))}</span>
                  <strong>×{qtyText(item.unit, qty)}</strong>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}
