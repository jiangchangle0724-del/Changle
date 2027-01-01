// 把接龙搬过来 (T120, src/engine/paste.ts): a merchant who already sells in a group chat pastes the list as it is, and
// every good in it stands in a row with its price, how it's sold, its options. A look over them, the photos picked all at
// once (one each, in the order of the list; two change places with a tap on each), and they go into what's being written
// (Editor.tsx), to be saved there with the rest. One the shop has already changes its price and nothing else. The text is
// read on this phone and sent nowhere. So is a price list that's a file (T190, table-text.ts): it becomes the text its
// rows would be, and goes on from there; the pictures in it go to their goods (T191), sent as the ones picked here are.
import { useEffect, useRef, useState } from "preact/hooks";
import { asItem, listName, readList, unmarked, type Pasted, type PastedGood } from "../../engine/paste";
import { ITEMS_MAX, VARIANT_MAX } from "../../engine/offer";
import { termsOf, type Terms, type TermsDelivery, type TermsPoint } from "../../engine/terms";
import { areas } from "../../engine/areas";
import { fullName, UNITS, type ShopKind, type Unit } from "../../engine/types";
import { fetched } from "../again";
import { dropList, keptList, keptPictures, sawList, TABLE_FILES } from "../list";
import { cents, centsText } from "../cents";
import { getLang, t, unitName, whenText, type Key } from "../i18n";
import { nowish } from "../now";
import { soldBy } from "../i18n-my";
import "../i18n-paste";
import { IconCheck, IconClose, IconCopy, IconPhoto, money, Sheet } from "./common";
import { multiText } from "./Deals";
import { tick as felt } from "./haptic";
import { IconNote } from "./icons-my";
import { PicCell, picked, PicMove } from "./PhotoCells";
import { LitLine } from "./PhotoLight";
import { glance, photoProblem, sendGood, sideOf } from "./photos-my";

/** One the shop has, as far as telling whether it's the same good, and what it costs there. */
interface Had {
  name: string;
  variant?: string;
  price: number;
}
export type PastedItem = ReturnType<typeof asItem>;
/** What else goes in with the goods: as the page it goes into keeps them. */
export interface PastedTerms {
  title: string | null;
  closesAt: number | null;
  /** `door`: where exactly, kept for the ones whose order is confirmed (T111) */
  points: (TermsPoint & { door?: string })[];
  rules: { label: string; min: number; fee: number; freeFrom: number | null }[];
}
/** What the page can still take: a title or a closing time where a group buy is being written, places where it has none by that name. */
export interface Wants {
  title: boolean;
  closes: boolean;
  points: readonly string[];
  rules: readonly string[];
}

interface Option {
  read: PastedGood;
  variant: string;
  price: string;
  /** the shop's own, by its place in the list there, or null for a new one */
  had: number | null;
}
/** A good as a row: its options under one name share its photo and how it's sold. */
interface Row {
  on: boolean;
  name: string;
  /** null: as the list says, or as this kind of shop usually sells */
  unit: Unit | null;
  photo: string | null;
  /** a small picture of what's on its way */
  coming: string | null;
  options: Option[];
}

const same = (one: { name: string; variant?: string }): string => `${one.name}\n${one.variant ?? ""}`.toLowerCase().replace(/[\s·()（）]+/g, "");

function rowsOf(read: Pasted, had: readonly Had[]): Row[] {
  const known = new Map(had.map((one, at) => [same(one), at]));
  const rows = new Map<string, Row>();
  for (const good of read.goods) {
    const at = known.get(same(good)) ?? null;
    const option: Option = { read: good, variant: good.variant, price: centsText(good.price), had: at };
    const row = rows.get(good.name);
    if (row) row.options.push(option);
    else rows.set(good.name, { on: true, name: good.name, unit: null, photo: null, coming: null, options: [option] });
  }
  // (one that's there already at the same price has nothing to add)
  return [...rows.values()].map((row) => ({ ...row, on: row.options.some((one) => one.had === null || had[one.had].price !== one.read.price) }));
}

/** One more thing the list says, to tick: what it is in words, and what it fills in. */
interface Also {
  on: boolean;
  what: string;
  more: string;
  fills: Partial<PastedTerms>;
}
/** An area's fee as a rule says it: free from so much, and no fee said, is brought from that much on. */
function ruleOf({ areas: where, fee, min, freeFrom }: TermsDelivery): PastedTerms["rules"][number] {
  const names = where.map((id) => (id === "vancouver" ? t("psCity") : areas.find((area) => area.id === id)![getLang()]));
  return { label: names.join(getLang() === "zh" ? "、" : ", ").slice(0, 60) || t("psMetro"), fee, min: fee ? min : Math.max(min, freeFrom ?? 0), freeFrom: fee ? freeFrom : null };
}
/** A shop that's likely someone's home. */
const AT_HOME: readonly ShopKind[] = ["kitchen", "bakery"];
function alsoOf(title: string, terms: Terms, wants: Wants, kind: ShopKind): Also[] {
  const list: Also[] = [];
  if (title && wants.title) list.push({ on: true, what: t("psAlsoTitle", { name: title }), more: "", fills: { title } });
  if (terms.closesAt !== null && wants.closes) list.push({ on: true, what: t("psAlsoCloses", { when: whenText(terms.closesAt) }), more: "", fills: { closesAt: terms.closesAt } });
  // (one that has its places already is offered them, and nothing's put in unasked)
  for (const point of terms.points) {
    if (wants.points.includes(point.name)) continue;
    // (a home's street and number isn't put on a public page: it goes where only confirmed customers read it)
    const home = point.address !== "" && AT_HOME.includes(kind);
    list.push({ on: !wants.points.length, what: t("psAlsoPoint", { name: point.name }), more: [point.address, point.hours, home ? t("psAlsoDoor") : ""].filter(Boolean).join(" · "), fills: { points: [home ? { ...point, address: "", door: point.address } : point] } });
  }
  for (const one of terms.delivery) {
    const rule = ruleOf(one);
    if (wants.rules.includes(rule.label)) continue;
    list.push({ on: !wants.rules.length, what: t("psAlsoBring", { where: rule.label }), more: [rule.min ? t("editRowMin", { m: money(rule.min) }) : "", rule.fee ? t("editRowFee", { m: money(rule.fee) }) : t("editRowNoFee"), rule.freeFrom ? t("editRowFree", { m: money(rule.freeFrom) }) : ""].filter(Boolean).join(" · "), fills: { rules: [rule] } });
  }
  return list;
}

/** "周六自提", "本周末团购": a day, and what's done on it. */
const WHEN = /^(?:[本这下]?(?:周|星期|礼拜)[一二三四五六日天末]?)?(?:自提|自取|取货|到货|发货|送货|开团|团购|接龙)*$/;

interface Into {
  shop: string;
  kind: ShopKind;
  had: readonly Had[];
  wants: Wants;
}
/** A list as it's looked over: its goods in rows, what else it says, and the lines that are neither. */
interface Looked {
  rows: Row[];
  also: Also[];
  left: string[];
  /** a table's columns that weren't taken */
  unused: string[];
}
function lookedOver(list: Pasted, whole: string, { shop, kind, had, wants }: Into): Looked {
  const at = nowish();
  const text = unmarked(whole);
  // (its name on a line of its own, or in the brackets a list in a group chat starts with: "【周末小厨房】周六自取")
  const own = list.title || listName(text);
  const title = own.startsWith(shop) ? own.slice(shop.length).trim() : own;
  const terms = termsOf(text, at);
  return {
    rows: rowsOf(list, had),
    also: alsoOf(title || list.title, terms, wants, kind),
    unused: list.unused ?? [],
    // (a line that became one of those isn't left out)
    left: list.left.filter((line) => {
      const { closesAt, points, delivery } = termsOf(line, at);
      // (nor the one with its name, where the rest of it only says the day it's picked up, which is in there too)
      const rest = own && wants.title && line.includes(`【${own}】`) ? line.replace(`【${own}】`, "").replace(/[^\p{L}\p{N}]/gu, "") : null;
      return !((closesAt !== null && wants.closes) || points.length || delivery.length || rest === "" || (rest !== null && terms.points.length && WHEN.test(rest)));
    }),
  };
}
/** The list kept from before the shop was open, looked over at once; or nothing yet. */
function first({ slug, ...into }: Into & { slug: string }): typeof kept {
  const text = keptList();
  const list = text ? readList(text) : null;
  sawList();
  return list?.goods.length ? { slug, text, ...lookedOver(list, text, into), looking: true } : null;
}

/** What was being looked over, for a sheet closed by a slip: there again when it's opened again, until it's added. */
let kept: ({ slug: string; text: string; looking: boolean } & Looked) | null = null;
/** The pictures in the last file chosen (T191), which the text says the places of; and where each is on the server, once it's been sent. */
let pictures: readonly Blob[] = [];
const went = new WeakMap<Blob, string>();
/** Shorter than this, a photo is blurry across a phone. */
const SHORT = 400;

export function PasteSheet({ slug, shop, kind, had, wants, room, onAdd, onClose }: {
  slug: string;
  /** its name, which a group buy's title needn't say again */
  shop: string;
  kind: ShopKind;
  /** the goods there already */
  had: readonly Had[];
  wants: Wants;
  /** how many more fit */
  room: number;
  /** the new ones, those whose price changes by their place in the list, and the rest that was ticked; `said`: what was done, in words */
  onAdd: (items: PastedItem[], prices: { at: number; price: number; compareAt: number | null }[], terms: PastedTerms, said: string) => void;
  onClose: () => void;
}) {
  // (the one pasted before there was a shop, on the 开店 page, is what it opens with: list.ts)
  const own = kept?.slug === slug;
  const was = own ? kept : first({ slug, shop, kind, had, wants });
  const [text, setText] = useState(was?.text ?? "");
  const [rows, setRowsNow] = useState<Row[]>(was?.rows ?? []);
  const [also, setAlso] = useState<Also[]>(was?.also ?? []);
  const [left, setLeft] = useState<string[]>(was?.left ?? []);
  const [unused, setUnused] = useState<string[]>(was?.unused ?? []);
  const [looking, setLooking] = useState(was?.looking ?? false);
  /** the row whose photo was tapped, to change places with another */
  const [moving, setMoving] = useState<number | null>(null);
  const [sending, setSending] = useState<{ n: number; of: number } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [wrong, setWrong] = useState<Key | null>(null);
  const [helped, setHelped] = useState(false);
  const [reading, setReading] = useState(false);
  /** why a file couldn't be read, in words */
  const [unread, setUnread] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  /** the rows as they are now, for what comes back later */
  const now = useRef(rows);
  now.current = rows;
  const read = looking ? null : readList(text);
  const found = read ? new Set(read.goods.map((good) => good.name)).size : 0;

  const keep = (more: Partial<NonNullable<typeof kept>>) => {
    kept = { slug, text, rows: now.current, also, left, unused, looking, ...more };
  };
  const setRows = (next: Row[]) => {
    now.current = next;
    setRowsNow(next);
    keep({ rows: next });
  };
  const set = (at: number, more: Partial<Row>) => setRows(now.current.map((row, n) => (n === at ? { ...row, ...more } : row)));
  const setOption = (at: number, option: number, more: Partial<Option>) => set(at, { options: now.current[at].options.map((one, n) => (n === option ? { ...one, ...more } : one)) });

  /** On to the goods, where the text has any. */
  function look(from: string) {
    const list = readList(from);
    if (!list.goods.length) return;
    const next = lookedOver(list, from, { shop, kind, had, wants });
    setRows(next.rows);
    setAlso(next.also);
    setLeft(next.left);
    setUnused(next.unused);
    setLooking(true);
    setWrong(null);
    setSaid(null);
    keep({ text: from, ...next, looking: true });
    felt();
    void sendTheirs();
  }
  /** The pictures the file has of them (T191), sent as the ones picked here are. */
  async function sendTheirs() {
    const theirs = now.current.flatMap((row, at) => {
      const file = pictures[(row.options.find((one) => one.read.picture)?.read.picture ?? 0) - 1];
      return file && row.on && !row.photo ? [{ at, file }] : [];
    });
    if (!theirs.length) return;
    await send(theirs);
    const n = (await Promise.all(theirs.map(({ file }) => sideOf(file)))).filter((side) => side < SHORT).length;
    if (n) setSaid((one) => one ?? t("psSmall", { n }));
  }
  // (a file tried on the 开店 page: its pictures have waited on this phone, as its list has)
  useEffect(() => {
    if (!own && was?.rows.some((row) => row.options.some((one) => one.read.picture)))
      void keptPictures().then((list) => {
        pictures = list;
        void sendTheirs();
      });
  }, []);
  function write(next: string) {
    setText(next);
    setUnread("");
    keep({ text: next });
  }
  /** A price list that's a file: what reads it comes now. */
  async function take(file: File | undefined) {
    if (!file || reading) return;
    setReading(true);
    setUnread("");
    const got = await fetched(() => import("./table-text")).then(({ textOf }) => textOf(file)).catch(() => ({ wrong: t("netDown") }));
    setReading(false);
    if ("wrong" in got) return setUnread(got.wrong);
    pictures = got.pictures;
    write(got.text);
    look(got.text);
  }
  async function paste() {
    try {
      const copied = await navigator.clipboard.readText();
      if (!copied.trim()) throw new Error("empty");
      write(copied);
      look(copied);
    } catch {
      // (it wasn't allowed, or this browser can't: by hand)
      setHelped(true);
      field.current?.focus();
    }
  }
  function back() {
    setLooking(false);
    setMoving(null);
    keep({ looking: false });
  }

  /** Photos picked together go to the goods that have none, from the top; one picked for a row goes there. */
  async function pick(files: File[], only?: number) {
    if (!files.length || sending) return;
    setSaid(null);
    setMoving(null);
    const free = only === undefined ? now.current.flatMap((row, at) => (row.on && !row.photo && !row.coming ? [at] : [])) : [only];
    await send(files.slice(0, free.length).map((file, n) => ({ at: free[n], file })));
    if (files.length > free.length) setSaid((one) => one ?? t("psTooMany", { n: files.length - free.length }));
  }
  /** Each to its good, one after another. */
  async function send(shots: readonly { at: number; file: Blob }[]) {
    setSending({ n: 1, of: shots.length });
    // (what's picked shows at once, small)
    await Promise.all(shots.map(async ({ at, file }) => set(at, { coming: (await glance(file)) ?? "" })));
    for (const [n, { at, file }] of shots.entries()) {
      setSending({ n: n + 1, of: shots.length });
      try {
        const photo = went.get(file) ?? (await sendGood(slug, file));
        went.set(file, photo);
        set(at, { photo, coming: null });
      } catch (e) {
        for (const one of shots.slice(n)) set(one.at, { coming: null });
        setSaid(photoProblem(e));
        break;
      }
    }
    setSending(null);
  }
  /** The two rows' photos change places. */
  function swap(from: number, to: number) {
    const { photo } = now.current[from];
    const other = now.current[to].photo;
    setRows(now.current.map((row, n) => (n === from ? { ...row, photo: other } : n === to ? { ...row, photo } : row)));
    setMoving(null);
    felt();
  }

  const going = rows.filter((row) => row.on);
  const adding = going.reduce((n, row) => n + row.options.filter((one) => one.had === null).length, 0);
  function add() {
    const bad: Key | null = going.some((row) => !row.name.trim()) ? "psNoName" : going.some((row) => row.options.some((one) => cents(one.price) === null)) ? "psNoPrice" : null;
    if (bad) {
      setWrong(bad);
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.paste-row [aria-invalid="true"]')?.focus());
      return;
    }
    if (adding > room) return setWrong("psFull");
    const items: PastedItem[] = [];
    const prices: { at: number; price: number; compareAt: number | null }[] = [];
    for (const row of going) {
      // (its options share one picture: the first new one has it)
      let photo = row.photo;
      for (const one of row.options) {
        const price = cents(one.price)!;
        if (one.had !== null) {
          if (had[one.had].price !== price) prices.push({ at: one.had, price, compareAt: one.read.compareAt });
          continue;
        }
        items.push({ ...asItem({ ...one.read, name: row.name.trim(), variant: one.variant.trim(), price, unit: row.unit ?? one.read.unit }, kind), photo });
        photo = null;
      }
    }
    kept = null;
    pictures = [];
    dropList();
    // (counted as the rows are: a good with three sizes is one)
    const n = going.filter((row) => row.options.some((one) => one.had === null)).length;
    const m = going.length - n;
    const fills = also.filter((one) => one.on).map((one) => one.fills);
    const terms: PastedTerms = { title: fills.find((one) => one.title)?.title ?? null, closesAt: fills.find((one) => one.closesAt)?.closesAt ?? null, points: fills.flatMap((one) => one.points ?? []), rules: fills.flatMap((one) => one.rules ?? []) };
    onAdd(items, prices, terms, n && !m && fills.length ? t("psAddedAll", { n }) : n && m ? t("psBoth", { n, m }) : n ? t("psAdded", { n }) : t("psRepriced", { n: m }));
  }

  if (!looking) {
    return (
      <Sheet
        title={t("psTitle")}
        onClose={onClose}
        footer={
          <>
            {/* (over the button, in sight however long the list is) */}
            {read?.uneven ? (
              <p class="problem" role="status">
                {t("psUneven", { n: read.uneven.names, m: read.uneven.prices })}
              </p>
            ) : text.trim() && !found ? (
              <p class="hint" role="status">
                {t("psNone")}
              </p>
            ) : null}
            <button type="button" class="btn btn-primary btn-block" disabled={!found} onClick={() => look(text)}>
              {found ? t("psNext", { n: found }) : t("psFirst")}
            </button>
          </>
        }
      >
        <p class="hint">{t("psLead")}</p>
        <label class="field">
          <span class="field-label">{t("psList")}</span>
          <textarea
            ref={field}
            class="paste-text"
            name="paste"
            rows={text.trim() ? 9 : 5}
            placeholder={t("psHint")}
            value={text}
            spellcheck={false}
            onInput={(event) => write(event.currentTarget.value)}
            onDragOver={(event) => event.dataTransfer?.types.includes("Files") && event.preventDefault()}
            onDrop={(event) => {
              const file = event.dataTransfer?.files[0];
              if (!file) return;
              event.preventDefault();
              void take(file);
            }}
            onPaste={() => {
              // (a whole list pasted into an empty box: straight on to what's in it)
              if (!text.trim()) requestAnimationFrame(() => field.current && look(field.current.value));
            }}
          />
        </label>
        <div class="row">
          <button type="button" class="btn btn-quiet btn-sm" onClick={() => void paste()}>
            <IconCopy size={16} />
            {t("psPaste")}
          </button>
          <label class="btn btn-quiet btn-sm photo-pick" aria-busy={reading ? "true" : undefined}>
            <input type="file" name="paste-file" accept={TABLE_FILES} disabled={reading} onChange={(event) => void take(picked(event)[0])} />
            <IconNote size={16} />
            {t(reading ? "psReading" : "psFile")}
          </label>
          {!text.trim() && (
            <button type="button" class="btn btn-quiet btn-sm" onClick={() => write(t("psExample"))}>
              {t("psShow")}
            </button>
          )}
          {found > 0 && (
            <span class="paste-found" role="status">
              {t("psFound", { n: found })}
            </span>
          )}
        </div>
        {helped && !text.trim() && <p class="hint" role="status">{t("psNoPaste")}</p>}
        {unread ? (
          <p class="problem" role="alert">
            {unread}
          </p>
        ) : (
          !text.trim() && <p class="hint">{t("psFileLine")}</p>
        )}
        {/* (a menu that's a picture, T160: the phone takes the words off it, and they go in here as any list does) */}
        {!text.trim() && (
          <details class="paste-left" onToggle={(event) => event.currentTarget.open && event.currentTarget.lastElementChild!.scrollIntoView({ block: "nearest" })}>
            <summary>{t("psPicture")}</summary>
            <ul>
              <li>{t("psPictureChat")}</li>
              <li>{t("psPicturePhone")}</li>
              <li>{t("psPicturePaper")}</li>
            </ul>
            <p>{t("psPictureThen")}</p>
          </details>
        )}
      </Sheet>
    );
  }

  const none = !going.length || (!adding && !going.some((row) => row.options.some((one) => one.had !== null && had[one.had].price !== cents(one.price))));
  return (
    <Sheet
      title={t("psFound", { n: rows.length })}
      onClose={onClose}
      footer={
        <>
          {wrong && (
            <p class="problem" role="alert">
              {t(wrong, { n: ITEMS_MAX })}
            </p>
          )}
          {moving !== null && rows[moving]?.photo ? (
            <PicMove name={rows[moving].name} onPick={(files) => void pick(files, moving)} onOut={() => { set(moving, { photo: null }); setMoving(null); }} onStay={() => setMoving(null)} />
          ) : (
            <button type="button" class="btn btn-primary btn-block" disabled={none || sending !== null} aria-busy={sending ? "true" : undefined} onClick={add}>
              {sending ? t("psSending", { n: sending.n, of: sending.of }) : none ? t("psNothing") : t("psAdd", { n: going.length })}
            </button>
          )}
        </>
      }
    >
      <div class="paste-head">
        <p class="hint">{t("psLook")}</p>
        <button type="button" class="link-btn" disabled={sending !== null} onClick={back}>
          {t("psText")}
        </button>
      </div>
      {unused.length > 0 && <p class="hint">{t("psUnused", { list: unused.join(getLang() === "zh" ? "、" : ", ") })}</p>}
      <label class="setup-step paste-pics photo-pick" aria-busy={sending ? "true" : undefined}>
        <input type="file" accept="image/*" multiple name="paste-photos" disabled={sending !== null} onChange={(event) => void pick(picked(event))} />
        <span class="setup-icon" aria-hidden="true">
          <IconPhoto />
        </span>
        <span class="setup-words">
          <strong>{t("psPics")}</strong>
          <span class="hint">{t("psPicsLine")}</span>
        </span>
      </label>
      {!sending && <LitLine slug={slug} photos={rows.flatMap((row) => (row.on && row.photo ? [row.photo] : []))} onSwap={(to) => setRows(now.current.map((row) => ({ ...row, photo: to.get(row.photo ?? "") ?? row.photo })))} />}
      {said && (
        <p class="problem" role="alert">
          {said}
        </p>
      )}
      <ul class="paste-rows">
        {rows.map((row, at) => (
          <PasteRow
            key={at}
            row={row}
            kind={kind}
            had={had}
            tried={wrong !== null}
            moving={moving}
            at={at}
            onSet={(more) => { setWrong(null); set(at, more); }}
            onOption={(option, more) => { setWrong(null); setOption(at, option, more); }}
            onPick={(files) => void pick(files, at)}
            onPhoto={() => (moving === null ? setMoving(at) : moving === at ? setMoving(null) : swap(moving, at))}
          />
        ))}
      </ul>
      {also.length > 0 && (
        <section class="paste-also" aria-labelledby="paste-also">
          <h3 id="paste-also">{t("psAlso")}</h3>
          {also.map((one, at) => (
            <label key={at} class="choice choice-tick">
              <input
                type="checkbox"
                name={`paste-also-${at}`}
                checked={one.on}
                onChange={(event) => {
                  const next = also.map((other, n) => (n === at ? { ...other, on: event.currentTarget.checked } : other));
                  setAlso(next);
                  keep({ also: next });
                }}
              />
              <span class="tick" aria-hidden="true">
                <IconCheck size={14} />
              </span>
              <span class="choice-what">
                {one.what}
                {one.more && <span class="hint">{one.more}</span>}
              </span>
            </label>
          ))}
        </section>
      )}
      {left.length > 0 && (
        <details class="paste-left">
          <summary>{t("psRest", { n: left.length })}</summary>
          <p class="hint">{t("psRestLine")}</p>
          <ul>
            {left.map((line, n) => (
              <li key={n}>{line}</li>
            ))}
          </ul>
        </details>
      )}
    </Sheet>
  );
}

function PasteRow({ row, kind, had, tried, moving, at, onSet, onOption, onPick, onPhoto }: {
  row: Row;
  kind: ShopKind;
  had: readonly Had[];
  tried: boolean;
  moving: number | null;
  at: number;
  onSet: (more: Partial<Row>) => void;
  onOption: (option: number, more: Partial<Option>) => void;
  onPick: (files: File[]) => void;
  onPhoto: () => void;
}) {
  const { name, options } = row;
  if (!row.on) {
    return (
      <li class="paste-row" data-off="">
        <span class="paste-gone">
          <s>{name}</s>
          <span class="hint">{options.every((one) => one.had !== null) ? t("psHave") : t("psLeft")}</span>
        </span>
        <button type="button" class="btn btn-quiet btn-sm" aria-label={`${t("psBack")} ${name}`} onClick={() => onSet({ on: true })}>
          {t("psBack")}
        </button>
      </li>
    );
  }
  const first = options[0].read;
  const unit = row.unit ?? first.unit ?? asItem(first, kind).unit;
  const facts = (one: PastedGood): string[] => [
    options.length > 1 ? "" : one.variant,
    one.pack,
    one.compareAt !== null ? t("psWas", { m: money(one.compareAt).replace(/\.00$/, "") }) : "",
    one.multi ? multiText(one.multi) : "",
    one.out ? t("soldOut") : one.stock !== null ? t("psStock", { n: one.stock }) : "",
    one.perBuyer !== null ? t("psEach", { n: one.perBuyer }) : "",
    one.section,
  ].filter(Boolean);
  const known = options.filter((one) => one.had !== null);
  const changes = known.filter((one) => cents(one.price) !== null && had[one.had!].price !== cents(one.price));
  const all = known.length === options.length;
  const price = (one: Option, n: number) => (
    <span class="paste-price">
      <span aria-hidden="true">$</span>
      <input
        type="text"
        name={`paste-price-${at}-${n}`}
        inputMode="decimal"
        maxLength={9}
        autocomplete="off"
        aria-label={t("psPrice", { name: fullName({ name, variant: one.variant }) })}
        aria-invalid={tried && cents(one.price) === null ? "true" : undefined}
        value={one.price}
        onInput={(event) => onOption(n, { price: event.currentTarget.value })}
      />
    </span>
  );
  const sold = !all && (
    <select name={`paste-unit-${at}`} aria-label={t("psSoldBy", { name })} value={unit} onChange={(event) => onSet({ unit: event.currentTarget.value as Unit })}>
      {UNITS.map((one) => (
        <option key={one} value={one}>
          {one === "each" ? soldBy(one) : unitName(one)}
        </option>
      ))}
    </select>
  );
  return (
    <li class="paste-row" data-moving={moving === at ? "" : undefined} style={{ "--at": Math.min(at, 8) }}>
      {!all && <PicCell name={name} id={String(at)} photo={row.photo} coming={row.coming} moving={moving !== null} lifted={moving === at} onPick={onPick} onTap={onPhoto} />}
      <div class="paste-what">
        <div class="paste-line">
          {all ? (
            <strong class="paste-known">{name}</strong>
          ) : (
            <input type="text" class="paste-name" name={`paste-name-${at}`} maxLength={60} autocomplete="off" aria-label={t("psName")} aria-invalid={tried && !name.trim() ? "true" : undefined} value={name} onInput={(event) => onSet({ name: event.currentTarget.value })} />
          )}
          <button type="button" class="icon-btn paste-out" aria-label={t("psLeave", { name })} onClick={() => onSet({ on: false })}>
            <IconClose size={18} />
          </button>
        </div>
        {options.length === 1 ? (
          <div class="paste-sell">
            {price(options[0], 0)}
            {sold}
          </div>
        ) : (
          <>
            {options.map((one, n) => (
              <div key={n} class="paste-sell">
                <input type="text" class="paste-option" name={`paste-option-${at}-${n}`} maxLength={VARIANT_MAX} autocomplete="off" aria-label={t("psOption")} readOnly={one.had !== null} value={one.variant} onInput={(event) => onOption(n, { variant: event.currentTarget.value })} />
                {price(one, n)}
              </div>
            ))}
            {sold && <div class="paste-sell">{sold}</div>}
          </>
        )}
        {facts(first).length > 0 && <p class="hint">{facts(first).join(" · ")}</p>}
        {first.detail && <p class="hint paste-said">{first.detail}</p>}
        {known.length > 0 && <p class="paste-had">{changes.length === 1 ? t("psHaveNew", { was: money(had[changes[0].had!].price), now: money(cents(changes[0].price)!) }) : t("psHave")}</p>}
      </div>
    </li>
  );
}
