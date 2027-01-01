// Starting a group buy, and changing one, for its merchant. A new one is written in three short steps: its
// name and goods, when it closes and where the goods go, and a last look. Changing one is a single page: what
// changes most, the goods, first, and the rest folded to a row each that says what's set in it (T95). Each item,
// pickup point and delivery area is a row; tapping one opens a sheet to write it in. Money is typed in dollars and
// amounts in the item's unit, and kept the way the server keeps them (cents; thousandths of the unit).
//
// A new group buy can start from the shop's last one (its goods and places copied, its closing
// time moved on by whole weeks), and what's typed is kept on the phone until it's sent, changes to one that's up
// too. Changing one sends the whole document back, each part that stays under its id (src/engine/edit.ts): a
// part an order names can change, but it can't go.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { areaOf } from "../../engine/area-of";
import { areas } from "../../engine/areas";
import { replayFields, replayParts } from "../../engine/edit";
import { contactHint, type AiBulkEvent, type AiItem, type MyOfferDoc } from "../../api";
import { fetched } from "../again";
import { cents, centsText } from "../cents";
import { listWaits } from "../list";
import { replaceAddress } from "../nav";
import { pushStep, stays } from "../step";
import { BASE } from "../../base";
import { CODE_RE, DEALS_MAX, PERCENT_MAX, typedCode, USES_MAX, type CodeDeal, type Deal, type SpendDeal } from "../../engine/deals";
import { lineAmount, MILLI, QTY_MAX } from "../../engine/money";
import { ITEMS_MAX, MONEY_MAX, OFFER_NOTE_MAX, OPEN_FOR_MAX_MS, PHOTOS_MORE, PLACES_MAX, STOCK_MAX, TITLE_MAX, VARIANT_MAX, WEIGHED_STEPS } from "../../engine/offer";
import { MULTI_CHOICES, multiKey, type Multi } from "../../engine/multi";
import { aloneCents, MEAL_LINES_MAX, MEAL_NAME_MAX, MEAL_QTY_MAX, type MealLine, sameName } from "../../engine/meal";
import { SALE_MAX_MS, type Sale } from "../../engine/sale";
import type { Weekly } from "../../engine/rolls";
import { daysText, perDay } from "../../engine/days";
import { oneADay, readSlotPlan, SLOT_LENGTHS, slotDays, type SlotPlan } from "../../engine/slots";
import { fromField, toField } from "../../engine/time";
import { autoTitle, isAutoTitle } from "../../engine/title";
import { percentIn, raised } from "../../engine/raise";
import { leftText, nowOf, readLeft, totalOf } from "../../engine/stock";
import { fullName, priceUnit, quantity, UNITS, weighed, WEIGHTS, type WeightUnit, type OfferStatus, type Roster, type RuleKind, type ShopKind, type ShopStatus, type Unit } from "../../engine/types";
import { goodTaxes, sellsFood, TAX_GST, TAX_PST, type ShopTax } from "../../engine/tax";
import { typedNumber } from "../../engine/text";
import { ApiFail, dropDraft, getMy, getMyDoc, newKey, photoUrl, saveDraft, savedDraft, saveMyDoc, session, startOffer, writeItem } from "../api";
import { amountOf, getLang, minuteText, slotWords, t, unitName, whenText, type Key } from "../i18n";
import { nowish } from "../now";
import { soldBy } from "../i18n-my";
import { shopLink } from "./ShopPoster";
import { IconBell, IconCheck, IconClose, IconCopy, IconNext, IconPhoto, IconPlus, money, priceText, qtyText, Sheet, Skeleton, svg, Toast, useLang, useTitle } from "./common";
import { DailyTick } from "./Daily";
import { daysOf } from "./Days";
import { codeTerms, multiText, spendText } from "./Deals";
import { DoorField } from "./DoorField";
import { WeeklyPart } from "./EveryWeek";
import { LitLine } from "./PhotoLight";
import { tick as felt } from "./haptic";
import { sendPhoto } from "./photos";
import { photoProblem, sendGood } from "./photos-my";
import { useSoon } from "./soon";
import { useLeaving } from "./Unsaved";
import { IconEye } from "./icons-my";
import { listAsKept } from "../nav-my";
import { BackLink, ShopName, useMerchant, onReturn, shutOut, troubleOf, TroublePanel, type Trouble } from "./My";
import { OpenedWhat } from "./Opened";
import { Step as StepRow } from "./Step";

// Like checkout, remember only a digest and a random key across remounts.
// No customer numbers or imported documents go into the retry record.
export async function submitOnce<T extends object, R>(slot: string, data: T, send: (body: T & { key: string }) => Promise<R>): Promise<R> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(data)));
  const fingerprint = btoa(String.fromCharCode(...new Uint8Array(digest)));
  const pending = savedDraft<{ fingerprint: string; key: string }>(slot);
  const key = pending?.fingerprint === fingerprint && /^[A-Za-z0-9_-]{24}$/.test(pending.key) ? pending.key : newKey();
  saveDraft(slot, { fingerprint, key });
  const answer = await send({ ...data, key });
  if (savedDraft<{ key: string }>(slot)?.key === key) dropDraft(slot);
  return answer;
}

export function startOnce(slug: string, doc: object) {
  return submitOnce(slug + ".offer", doc, (body) => startOffer(slug, body));
}

interface ItemDraft {
  id?: string;
  /** Local identity until the item has a server id. Never sent in the offer. */
  aiKey?: string;
  /** an order names it: it can't go, and how it's sold can't change */
  used?: boolean;
  sold?: number;
  section: string;
  name: string;
  /** one of the good's options ("45cm"), or "": goods of one name with options are one good with a choice for buyers */
  variant?: string;
  pack?: string;
  detail: string;
  /** a picture sent from this phone (src/client/ui/photos.ts), by its name */
  photo?: string | null;
  /** its other pictures, after the first */
  photos?: string[];
  price: number;
  /** its price before, struck through for buyers (above the price), or none */
  compareAt?: number | null;
  /** 限时特价 (src/engine/sale.ts), or none */
  sale?: Sale | null;
  /** 多件优惠 (src/engine/multi.ts), or none */
  multi?: Multi | null;
  unit: Unit;
  step: number;
  least: number;
  stock: number | null;
  perBuyer: number | null;
  case: number | null;
  allergens: string;
  /** 套餐 (src/engine/meal.ts): what's in it; none or empty for a plain good */
  meal?: MealLine[];
  /** 税 (T73): GST 1, PST 2 as ticked; null or none: the shop's usual way */
  taxed?: number | null;
  /** 哪几天有 (T155, src/engine/days.ts): of a shop's own goods; none or empty: every day */
  days?: number[];
  /** 每天自动补 (T126): as much of it again every morning (a shop's own goods only), or null */
  daily?: number | null;
}
interface PointDraft {
  area?: string;
  id?: string;
  used?: boolean;
  name: string;
  address: string;
  /** 门牌 (T111): where exactly, told only on the ticket of an order that's confirmed */
  door?: string;
  hours: string;
}
interface RuleDraft {
  id?: string;
  used?: boolean;
  /** brought to the door in an area, or by post (none: an area) */
  kind?: RuleKind;
  label: string;
  min: number;
  fee: number;
  freeFrom: number | null;
  hours: string;
}
/** The group buy as it is on the page. `closes`: as the date-and-time field holds it (Vancouver's clock); `opens` the same, 定时开团 ("" or none: as soon as it's put up). */
interface Draft {
  title: string;
  note: string;
  closes: string;
  opens?: string;
  roster: Roster;
  items: ItemDraft[];
  points: PointDraft[];
  rules: RuleDraft[];
  /** 满减 and codes (src/engine/deals.ts) */
  deals: Deal[];
  /** 预约时间 (src/engine/slots.ts): whether buyers book a time; the plan stays while it's off, for turning it on again */
  slotsOn?: boolean;
  slotPlan?: SlotPlan;
  /** 每周都开 (T154, src/engine/rolls.ts), or none; and the one it was started from (再开一团), whose page leads to it */
  weekly?: Weekly | null;
  from?: string;
}

function changeName(field: string): string {
  if (field === "title") return t("editTitle");
  if (field === "note") return t("editNote");
  if (field === "items.price" || field === "items.sale" || field === "items.compareAt") return t("editPrice");
  if (field === "items.stock") return t("editInventory");
  return t(/^(items|points|rules)/.test(field) ? "editParts" : "editSettings");
}

const DAY = 86_400_000;
/** 预约时间 as it starts: every day, 10:00 to 20:00, an hour each, no limit, an hour's notice, a week ahead. */
const SLOT_START: SlotPlan = { days: [0, 1, 2, 3, 4, 5, 6], from: 600, to: 1200, length: 60, cap: 0, lead: 60, ahead: 7 };
const planOf = (draft: Draft): SlotPlan => draft.slotPlan ?? SLOT_START;
const blank = (now: number): Draft => ({ title: "", note: "", closes: `${toField(now + 7 * DAY).slice(0, 11)}20:00`, roster: "names", items: [], points: [], rules: [], deals: [] });

/** What it's called: what its merchant wrote, else by what's in it and the day it closes (T138, src/engine/title.ts). */
const ownTitle = (draft: Draft): string => autoTitle(draft.items.map((one) => one.name), fromField(draft.closes), getLang());
const titleOf = (draft: Draft): string => draft.title.trim() || ownTitle(draft);

/** What the server read out, as the page holds it. `fresh`: for a new group buy, so no part carries an id, and the closing time moves on a week at a time until it is ahead. */
function draftFrom(doc: MyOfferDoc, fresh: boolean): Draft {
  let closesAt = doc.offer.closesAt;
  if (fresh) while (closesAt < doc.now + DAY) closesAt += 7 * DAY;
  return {
    // (nobody wrote it: the new one is called by its own goods and day)
    title: fresh && isAutoTitle(doc.offer.title, doc.items.map((one) => one.name), doc.offer.closesAt) ? "" : doc.offer.title,
    note: doc.offer.note,
    closes: toField(closesAt),
    // (定时开团: a time still ahead; a new one from an old one starts with none)
    opens: !fresh && doc.offer.opensAt != null && doc.offer.opensAt > doc.now ? toField(doc.offer.opensAt) : "",
    roster: doc.offer.roster,
    items: doc.items.map(({ id, used, sold, ...item }) => (fresh ? item : { ...item, id, used, sold })),
    points: doc.points.map(({ id, used, ...point }) => (fresh ? point : { ...point, id, used })),
    rules: doc.rules.map(({ id, used, ...rule }) => (fresh ? rule : { ...rule, id, used })),
    // (a new group buy from an old one has its deals too: each code's uses start again there)
    deals: doc.deals,
    slotsOn: doc.offer.slots != null,
    slotPlan: doc.offer.slots ?? undefined,
    // (a week left out was left out after that one)
    weekly: doc.offer.weekly && fresh ? { opens: doc.offer.weekly.opens } : doc.offer.weekly ?? null,
    ...(fresh && doc.offer.kind === "group" ? { from: doc.offer.id } : {}),
  };
}

/** Nothing said, however it's written: left out, null, "" or none of them. */
const unsaid = (value: unknown): boolean => value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
/** All a draft says, whatever order its parts' fields came in: a sheet opened and closed again with nothing touched is no change. */
const wordsOf = (draft: Draft | null): string =>
  JSON.stringify(draft, (_key, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).filter(([, one]) => !unsaid(one)).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  );

const written = (draft: Draft): boolean => draft.title.trim() !== "" || draft.note.trim() !== "" || draft.items.length + draft.points.length + draft.rules.length > 0 ||
  !!draft.opens || !!draft.slotsOn || !!draft.weekly || !!draft.deals?.length || draft.roster !== "names";
/** What this phone kept of a group buy that wasn't sent, if it still looks like one. */
function kept(slug: string): Draft | null {
  const draft = savedDraft<Draft>(slug);
  return draft && typeof draft.title === "string" && typeof draft.note === "string" && typeof draft.closes === "string" && Array.isArray(draft.items) && Array.isArray(draft.points) && Array.isArray(draft.rules) && written(draft) ? draft : null;
}

const WEIGHT_LABEL: Record<WeightUnit, Key> = { lb: "unitLb", kg: "unitKg", g: "unitG", oz: "unitOz" };

/** "2", "1.5": thousandths of the unit. Null when it isn't an amount. */
function amount(text: string): number | null {
  const m = /^(\d{1,6})(?:\.(\d{1,3}))?$/.exec(typedNumber(text).replace(",", "."));
  return m ? Number(m[1]) * MILLI + Number((m[2] ?? "").padEnd(3, "0")) : null;
}

/** A field with its label (`said`: only read out, where a row's name over it says the same), and under it what's wrong with it, or a word of help. */
function Field({ label, said, problem, hint, children }: { label: string; said?: boolean; problem?: string | null; hint?: string; children: ComponentChildren }) {
  return (
    <label class="field">
      <span class={said ? "hidden-words" : "field-label"}>{label}</span>
      {children}
      {problem ? <span class="problem">{problem}</span> : hint && <span class="hint">{hint}</span>}
    </label>
  );
}

/**
 * A part folded to one row: its name, and what's set in it (or what it's for), so nothing set is out of sight. It
 * opens by itself when something in it is wrong.
 */
function Fold({ title, says, wrong, open, children }: { title: string; says: string; wrong?: boolean; open?: boolean; children: ComponentChildren }) {
  const at = useRef<HTMLDetailsElement>(null);
  useLayoutEffect(() => {
    if (wrong && at.current) at.current.open = true;
  }, [wrong]);
  return (
    <details ref={at} class="fold" open={open}>
      <summary>
        <span>
          <strong>{title}</strong>
          <span class="hint">{says}</span>
        </span>
        {svg(20, <path d="M6.5 9.5L12 15l5.5-5.5" />)}
      </summary>
      <div class="stack">{children}</div>
    </details>
  );
}

// 预约时间's choices: the week from Monday, how much notice, how far ahead, how many orders a time takes
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const LEADS = [0, 30, 60, 120, 240, 720, 1440, 2880];
const AHEADS = [1, 2, 3, 7, 14];
const CAPS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 50];
/** What a field takes, "11:00", from minutes into the day (the day's end, 24:00, is shown as 00:00); and back, to the quarter hour (00:00 as an end is midnight). */
const fieldTime = (minutes: number): string => `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
function minutesOf(text: string, end: boolean): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(text);
  if (!m) return null;
  const minutes = Math.round((Number(m[1]) * 60 + Number(m[2])) / 15) * 15;
  return end && minutes === 0 ? 24 * 60 : Math.min(minutes, 24 * 60);
}
/** A span of time as the choices say it: 30 分钟, 2 小时, 1 天. */
const spanText = (minutes: number): string => (minutes < 60 ? t("editSlotsMin", { n: minutes }) : minutes < 1440 ? t("editSlotsHr", { n: minutes / 60 }) : t(minutes === 1440 ? "editSlotsDay" : "editSlotsDays", { n: minutes / 1440 }));

/**
 * 预约时间: whether buyers book the time they pick up or get their order, and when they may. Days of
 * the week as toggles, the hours, then how long a time is, how many orders it takes, how much notice
 * and how far ahead; under them, the soonest time a buyer could book with what's set.
 */
const weekName = (day: number) => t("editSlotsWeek").split(" ")[day];
/** 预约时间 in a line: its days, its hours. */
function slotsLine(on: boolean, plan: SlotPlan): string {
  if (!on) return t("fdSlotsOff");
  const days = WEEK.filter((day) => plan.days.includes(day));
  return `${days.length === 7 ? t("fdEveryDay") : days.map(weekName).join(" ")} · ${minuteText(plan.from)}–${minuteText(plan.to)}`;
}
function SlotsPart({ on, plan, onChange }: { on: boolean; plan: SlotPlan; onChange: (on: boolean, plan: SlotPlan) => void }) {
  // 只选哪天 (T157): one time a day, as long as the hours are, however they're changed
  const [single, setSingle] = useState(() => oneADay(plan) && !(SLOT_LENGTHS as readonly number[]).includes(plan.length));
  const set = (change: Partial<SlotPlan>, whole = single) => {
    const next = { ...plan, ...change };
    onChange(on, whole ? { ...next, length: next.to - next.from } : next);
  };
  const held = readSlotPlan(plan);
  const soon = held === "bad" || held === null ? null : (slotDays(held, nowish(), new Map())[0]?.slots[0] ?? null);
  const perDay = Math.max(0, Math.floor((plan.to - plan.from) / plan.length));
  return (
      <>
        <label class="choice choice-tick">
          <input type="checkbox" name="slots-on" checked={on} onChange={(event) => onChange(event.currentTarget.checked, plan)} />
          <span class="tick" aria-hidden="true">
            <IconCheck size={14} />
          </span>
          <span class="choice-what">
            {t("editSlotsOn")}
            <span class="hint">{t("editSlotsOnHint")}</span>
          </span>
        </label>
        {on && (
          <>
            <fieldset class="choices">
              <legend class="field-label">{t("editSlotsWhichDays")}</legend>
              <div class="week">
                {WEEK.map((day) => (
                  <button type="button" key={day} class="week-day" aria-pressed={plan.days.includes(day)} onClick={() => set({ days: plan.days.includes(day) ? plan.days.filter((one) => one !== day) : [...plan.days, day].sort((a, b) => a - b) })}>
                    {weekName(day)}
                  </button>
                ))}
              </div>
            </fieldset>
            <div class="fields-two">
              <Field label={t("editSlotsFrom")}>
                <input type="time" name="slots-from" step={900} value={fieldTime(plan.from)} onChange={(event) => set({ from: minutesOf(event.currentTarget.value, false) ?? plan.from })} />
              </Field>
              <Field label={t("editSlotsTo")}>
                <input type="time" name="slots-to" step={900} value={fieldTime(plan.to)} onChange={(event) => set({ to: minutesOf(event.currentTarget.value, true) ?? plan.to })} />
              </Field>
            </div>
            <div class="fields-two">
              <Field label={t("editSlotsLength")}>
                <select
                  name="slots-length"
                  value={single ? 0 : plan.length}
                  onChange={(event) => {
                    const length = Number(event.currentTarget.value);
                    setSingle(length === 0);
                    set(length ? { length } : {}, length === 0);
                  }}
                >
                  <option value={0}>{t("editSlotsWhole")}</option>
                  {SLOT_LENGTHS.map((length) => (
                    <option key={length} value={length}>
                      {spanText(length)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t(single ? "editSlotsCapDay" : "editSlotsCap")}>
                <select name="slots-cap" value={plan.cap} onChange={(event) => set({ cap: Number(event.currentTarget.value) })}>
                  {(CAPS.includes(plan.cap) ? CAPS : [...CAPS, plan.cap].sort((a, b) => a - b)).map((cap) => (
                    <option key={cap} value={cap}>
                      {cap === 0 ? t("editSlotsCapAny") : t("editSlotsCapN", { n: cap })}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div class="fields-two">
              <Field label={t("editSlotsLead")}>
                <select name="slots-lead" value={plan.lead} onChange={(event) => set({ lead: Number(event.currentTarget.value) })}>
                  {(LEADS.includes(plan.lead) ? LEADS : [...LEADS, plan.lead].sort((a, b) => a - b)).map((lead) => (
                    <option key={lead} value={lead}>
                      {lead === 0 ? t("editSlotsLeadNone") : spanText(lead)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("editSlotsAhead")}>
                <select name="slots-ahead" value={plan.ahead} onChange={(event) => set({ ahead: Number(event.currentTarget.value) })}>
                  {(AHEADS.includes(plan.ahead) ? AHEADS : [...AHEADS, plan.ahead].sort((a, b) => a - b)).map((ahead) => (
                    <option key={ahead} value={ahead}>
                      {ahead === 1 ? t("editSlotsAheadToday") : ahead === 2 ? t("editSlotsAheadTomorrow") : t("editSlotsAheadDays", { n: ahead })}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {held === "bad" ? (
              <p class="problem">{t("editErrSlots")}</p>
            ) : (
              <p class="hint">
                {single ? t("editSlotsWholeSays", { from: minuteText(plan.from), to: minuteText(plan.to) }) : t("editSlotsPerDay", { n: perDay })}
                {" · "}
                {soon ? t("editSlotsSoonest", { when: slotWords(soon) }) : t("editSlotsNoneSoon")}
              </p>
            )}
          </>
        )}
      </>
  );
}

/** The foot of a part's sheet: take it out of the list (when it may go), and keep what was typed. */
/** 一起涨价或降价 (T194): all of them, or one part of the shop at a time; the same again puts them back as they were. */
function Raise({ parts, by, onRaise }: { parts: readonly string[]; by: Readonly<Record<string, number>>; onRaise: (part: string, percent: number) => void }) {
  const [part, setPart] = useState("");
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);
  const now = by[part] ?? by[""] ?? 0;
  const choices = [-10, -5, 5, 10];
  return (
    <fieldset class="bulk-raise">
      <legend class="field-label">{t("raiseTitle")}</legend>
      {parts.length > 1 && (
        <label class="field">
          <span class="field-label">{t("raiseWhich")}</span>
          <select name="raise-part" value={part} onChange={(event) => {
            setPart(event.currentTarget.value);
            setOpen(false);
          }}>
            <option value="">{t("raiseAll")}</option>
            {parts.map((one) => (
              <option key={one} value={one}>
                {one}
              </option>
            ))}
          </select>
        </label>
      )}
      <div class="seg">
        {choices.map((choice) => (
          <button type="button" key={choice} class="seg-btn" aria-pressed={!open && now === choice} onClick={() => {
            setOpen(false);
            onRaise(part, !open && now === choice ? 0 : choice);
            felt();
          }}>
            {`${choice > 0 ? "+" : "−"}${Math.abs(choice)}%`}
          </button>
        ))}
        <button type="button" class="seg-btn" aria-pressed={open || (now !== 0 && !choices.includes(now))} aria-expanded={open} onClick={() => {
            setTyped(now ? String(now) : "");
            setOpen(!open);
          }}>
          {t("raiseOwn")}
        </button>
      </div>
      {open && (
        <label class="field">
          <span class="field-label">{t("raiseOwnLabel")}</span>
          <input type="text" name="raise-own" inputMode="text" maxLength={6} autocomplete="off" placeholder="7" value={typed} onInput={(event) => {
            setTyped(event.currentTarget.value);
            onRaise(part, percentIn(event.currentTarget.value) ?? 0);
          }} />
        </label>
      )}
      <p class="hint">{t("raiseHint")}</p>
    </fieldset>
  );
}

/**
 * Every good's price and how much there is, in one list, as a shop admin's bulk editor: changed here
 * together, kept with the rest when the group buy is saved. A price before (划线价) the new price has
 * reached goes; how much there is can't go under what's ordered.
 */
function BulkSheet({ items, onSave, onClose }: { items: ItemDraft[]; onSave: (items: ItemDraft[]) => void; onClose: () => void }) {
  // (one there's only so much of a day, T156: its number is for each day)
  const [typed, setTyped] = useState(() => items.map((item) => ({ price: centsText(item.price), stock: leftText(item.unit, perDay(item) ? item.daily! : nowOf(item.stock, item.sold ?? 0)) })));
  const [tried, setTried] = useState(false);
  /** 一起涨价或降价 (T194): by how much each part goes up or down ("": all of them), and the prices typed by hand, which stay as typed */
  const [by, setBy] = useState<Readonly<Record<string, number>>>({});
  const [own, setOwn] = useState<ReadonlySet<number>>(new Set());
  function raise(part: string, percent: number) {
    const next: Record<string, number> = part ? { ...by, [part]: percent } : { "": percent };
    setBy(next);
    setTyped(typed.map((one, at) => (own.has(at) ? one : { ...one, price: centsText(raised(items[at].price, next[items[at].section] ?? next[""] ?? 0)) })));
  }
  const rows = items.map((item, at) => {
    const price = cents(typed[at].price);
    const { unit } = item;
    // (what's there now: src/engine/stock.ts)
    const left = readLeft(typed[at].stock, unit, item.step);
    const per = weighed(unit) ? priceUnit(unit).replace(unit, unitName(unit)) : unitName(unit);
    const aDay = perDay(item);
    const sold = aDay ? 0 : (item.sold ?? 0);
    const problem =
      price === null
        ? t("editErrPrice")
        : left === undefined || (left !== null && left + sold > STOCK_MAX)
          ? t(weighed(item.unit) ? "editErrSteps" : "editErrWhole", { step: quantity(item.unit, item.step) })
          : null;
    // (none a day is none there is; without a count there's nothing to put back in the mornings)
    const stock = aDay ? (left === 0 ? (item.sold ?? 0) : null) : totalOf(sold, left ?? null);
    return { price, stock, daily: aDay ? left || null : stock === null ? null : (item.daily ?? null), problem, per, aDay };
  });
  const set = (at: number, more: Partial<(typeof typed)[number]>) => setTyped(typed.map((one, n) => (n === at ? { ...one, ...more } : one)));
  function done() {
    if (rows.some((row) => row.problem)) return setTried(true);
    onSave(items.map((item, at) => {
      const price = rows[at].price ?? item.price;
      const compareAt = item.compareAt != null && item.compareAt > price ? item.compareAt : null;
      const sale = item.sale && item.sale.price < price ? item.sale : null;
      return { ...item, price, compareAt, sale, stock: rows[at].stock, daily: rows[at].daily };
    }));
  }
  return (
    <Sheet title={t("bulkTitle")} onClose={onClose} footer={<SheetFoot canRemove={false} onRemove={onClose} onDone={done} />}>
      <p class="hint">{t("bulkHint")}</p>
      <Raise parts={[...new Set(items.map((item) => item.section).filter(Boolean))]} by={by} onRaise={raise} />
      <ul class="bulk">
        {items.map((item, at) => (
          <li key={item.id ?? `new-${at}`} class="bulk-row">
            <div class="bulk-head">
              <strong>{fullName({ name: item.name, variant: item.variant ?? "" })}</strong>
              {rows[at].price !== null && rows[at].price !== item.price && <span class="hint">{t("raiseWas", { m: money(item.price) })}</span>}
            </div>
            <div class="bulk-fields">
              <label class="field">
                <span class="field-label">{t("bulkPrice", { unit: getLang() === "zh" && /^\d/.test(rows[at].per) ? ` ${rows[at].per}` : rows[at].per })}</span>
                <input type="text" name={`bulk-price-${at}`} inputMode="decimal" maxLength={9} autocomplete="off" value={typed[at].price} aria-invalid={tried && rows[at].problem ? "true" : undefined} onInput={(event) => {
                  set(at, { price: event.currentTarget.value });
                  setOwn(new Set([...own, at]));
                }} />
              </label>
              <label class="field">
                <span class="field-label">{t(rows[at].aDay ? "perDayStock" : "bulkStock", { unit: unitName(item.unit) })}</span>
                <input type="text" name={`bulk-stock-${at}`} inputMode="decimal" maxLength={9} autocomplete="off" placeholder={t("bulkNoLimit")} value={typed[at].stock} aria-invalid={tried && rows[at].problem ? "true" : undefined} onInput={(event) => set(at, { stock: event.currentTarget.value })} />
              </label>
            </div>
            {tried && rows[at].problem && <p class="problem">{rows[at].problem}</p>}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function SheetFoot({ canRemove, onRemove, onDone, onNext }: { canRemove: boolean; onRemove: () => void; onDone: () => void; onNext?: () => void }) {
  return (
    <div class="row">
      {canRemove && (
        <button type="button" class="btn btn-quiet" onClick={onRemove}>
          {t("editRemove")}
        </button>
      )}
      {onNext && (
        <button type="button" class="btn btn-quiet" onClick={onNext}>
          {t("itemSaveNext")}
        </button>
      )}
      <button type="button" class="btn btn-primary grow" onClick={onDone}>
        {t("editDone")}
      </button>
    </div>
  );
}

/**
 * Pictures in a row (a shop's album, ShopEdit.tsx; a good's other pictures): each to take out, and
 * more from the phone, several picked at once (Steve, 2026-12-13), sent one after another, each in
 * the row as it's in. More picked than there's room for: as many as fit, and it says so.
 */
export function PhotoAlbum({ slug, photos, max, name, onChange }: { slug: string; photos: string[]; max: number; name: string; onChange: (photos: string[]) => void }) {
  /** which picture of how many is being sent, or null */
  const [sending, setSending] = useState<{ n: number; of: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  async function add(files: File[]) {
    if (!files.length) return;
    const room = Math.max(0, max - photos.length);
    const taken = files.slice(0, room);
    setProblem(null);
    let now = photos;
    for (const [at, file] of taken.entries()) {
      setSending({ n: at + 1, of: taken.length });
      try {
        const id = await sendGood(slug, file);
        if (!now.includes(id)) {
          now = [...now, id].slice(0, max);
          onChange(now);
        }
      } catch (e) {
        setProblem(photoProblem(e));
        break;
      }
    }
    setSending(null);
    if (files.length > taken.length) setProblem((said) => said ?? t("lookGalleryTooMany", { max, n: files.length - taken.length }));
  }
  const busy = sending !== null;
  return (
    <>
      <ul class="album">
        {photos.map((photo, at) => (
          <li key={photo} class="album-pic">
            <img src={photoUrl(photo, true)} alt="" />
            <button type="button" class="icon-btn album-out" aria-label={t("lookGalleryRemove", { n: at + 1 })} onClick={() => onChange(photos.filter((one) => one !== photo))}>
              <IconClose size={18} />
            </button>
          </li>
        ))}
        {photos.length < max && (
          <li>
            <label class="album-add" aria-busy={busy ? "true" : undefined}>
              <input
                type="file"
                accept="image/*"
                multiple
                name={name}
                disabled={busy}
                onChange={(event) => {
                  const files = [...(event.currentTarget.files ?? [])];
                  event.currentTarget.value = "";
                  void add(files);
                }}
              />
              <IconPlus />
              {sending ? (sending.of > 1 ? t("lookGallerySending", { n: sending.n, of: sending.of }) : t("editPhotoBusy")) : t("lookGalleryAdd")}
            </label>
          </li>
        )}
      </ul>
      <LitLine slug={slug} photos={photos} onSwap={(to) => onChange(photos.map((one) => to.get(one) ?? one))} />
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

/**
 * A picture: what it is now, and choosing another from the phone, sent at once (an item's picture,
 * and a shop's cover and logo, ShopEdit.tsx: `label`, the field's `name`, and `wide` for a cover).
 * `good`: an item's: a dark one is made lighter, and 调一下 frames, turns and lightens it (T178).
 */
export function PhotoField({ slug, photo, onChange, cover, children, label = "editPhoto", name = "item-photo", wide = false, good = false }: { slug: string; photo: string | null; onChange: (photo: string | null) => void; label?: Key; name?: string; wide?: boolean; good?: boolean; cover?: string; children?: ComponentChildren }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [retouch, setRetouch] = useState<typeof import("./Retouch") | null>(null);
  const { coming, get } = useSoon(() => import("./Retouch"), good && photo !== null);
  const adjust = () => {
    setProblem(null);
    get(setRetouch, () => setProblem(t("netDown")));
  };
  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setProblem(null);
    try {
      onChange(await (good ? sendGood : sendPhoto)(slug, file));
    } catch (e) {
      setProblem(photoProblem(e));
    }
    setBusy(false);
  }
  return (
    <div class="field">
      <span class="field-label">{t(label)}</span>
      <div class={children ? "photo-field item-intro" : "photo-field"}>
        {photo ? (
          <img class={wide ? "photo-preview photo-wide" : "photo-preview"} src={photoUrl(photo, !wide)} alt="" width={wide ? 128 : 72} height={72} onClick={good && !busy ? adjust : undefined} />
        ) : (
          <span class={wide ? "photo-preview photo-wide photo-empty" : "photo-preview photo-empty"} aria-hidden="true">
            <IconPhoto />
          </span>
        )}
        {children}
        <div class="row">
          <label class="btn btn-quiet btn-sm photo-pick" aria-busy={busy ? "true" : undefined}>
            <input
              type="file"
              accept="image/*"
              name={name}
              disabled={busy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                void pick(file);
              }}
            />
            {t(busy ? "editPhotoBusy" : photo ? "editPhotoChange" : "editPhotoAdd")}
          </label>
          {good && photo && !busy && (
            <button type="button" class="btn btn-quiet btn-sm" aria-haspopup="dialog" aria-busy={coming ? "true" : undefined} onClick={adjust}>
              {t("retouch")}
            </button>
          )}
          {cover && cover !== photo && !busy && (
            <button type="button" class="btn btn-quiet btn-sm" onClick={() => { setProblem(null); onChange(cover); }}>
              {t("editUseCover")}
            </button>
          )}
          {photo && !busy && (
            <button type="button" class="btn btn-quiet btn-sm" onClick={() => onChange(null)}>
              {t("editPhotoRemove")}
            </button>
          )}
        </div>
      </div>
      {good && !photo && <p class="hint">{t("photoTip")}</p>}
      {good && photo && !busy && <LitLine slug={slug} photos={[photo]} onSwap={(to) => onChange(to.get(photo) ?? photo)} />}
      {retouch && photo && <retouch.Retouch slug={slug} photo={photo} onClose={() => setRetouch(null)} onDone={onChange} />}
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

// Best effort only. No merchant cache invalidation and no dependency on a successful save.
async function bulkEvent(slug: string, input: AiBulkEvent): Promise<boolean> {
  try {
    const response = await fetch(`${BASE}/api/my/shops/${slug}/ai-bulk`, {
      method: "POST", keepalive: true,
      headers: { "content-type": "application/json", authorization: `Bearer ${session()}` },
      body: JSON.stringify(input),
    });
    return response.ok && (await response.json()).ask === true;
  } catch {
    return false;
  }
}

/** What a kind of shop mostly sells by (T138): dishes by the portion, cakes, soap and beads by the piece; its first good starts with it, a tap away from the others. */
const usualUnit = (kind: ShopKind): "each" | "box" | "portion" => (kind === "kitchen" ? "portion" : kind === "leader" || kind === "farm" ? "box" : "each");
const USUAL_WORDS = { each: "sellEach", box: "sellBox", portion: "sellPortion" } as const satisfies Record<ReturnType<typeof usualUnit>, Key>;

/**
 * One item. `from`: a new one written from another (its next option): everything but the option and
 * what its orders hold. `onAgain`: keep this one, and write the next option of the same good.
 */
function ItemSheet({ slug, tax, kind, ai, cover, daily, plan, item, from, previous, sections, goods, canUp, canDown, onSave, onAgain, onNext, onRemove, onMove, onClose }: {
  slug: string;
  /** what's sold any day: as much of it may be there again every morning (T126), or it's had on some days only (T155) */
  daily: boolean;
  /** …and the times buyers book, null where they book none */
  plan: SlotPlan | null;
  /** 税 (T73): what the shop charges, and its kind for its usual way */
  tax?: ShopTax;
  kind: ShopKind;
  ai?: boolean;
  cover?: string;
  item: ItemDraft | null;
  from?: ItemDraft;
  previous?: ItemDraft;
  sections: string[];
  /** the offer's goods, to pick a 套餐's lines from */
  goods: ItemDraft[];
  canUp: boolean;
  canDown: boolean;
  onSave: (item: ItemDraft) => void;
  onAgain: (item: ItemDraft) => void;
  onNext?: (item: ItemDraft) => void;
  onRemove: () => void;
  onMove: (by: -1 | 1) => void;
  onClose: () => void;
}) {
  const was = item ?? from ?? null;
  // (the picture comes back after the typing may have moved on: kept apart, so neither undoes the other)
  const [photo, setPhoto] = useState<string | null>(was?.photo ?? null);
  const [more, setMore] = useState<string[]>(was?.photos ?? []);
  const [typed, setTyped] = useState(() => ({
    variant: item?.variant ?? "",
    pack: item?.pack ?? "",
    name: was?.name ?? "",
    section: was?.section ?? previous?.section ?? sections[sections.length - 1] ?? "",
    detail: was?.detail ?? "",
    price: was ? centsText(was.price) : "",
    compareAt: was?.compareAt == null ? "" : centsText(was.compareAt),
    // (a sale that's over starts empty here: kept, the good goes without it)
    ...(was?.sale && was.sale.until > nowish() ? { salePrice: centsText(was.sale.price), saleFrom: toField(was.sale.from), saleUntil: toField(was.sale.until) } : { salePrice: "", saleFrom: "", saleUntil: "" }),
    multi: multiKey(was?.multi ?? null),
    unit: was?.unit ?? previous?.unit ?? usualUnit(kind),
    step: was?.step ?? previous?.step ?? WEIGHED_STEPS.lb[0],
    least: was && weighed(was.unit) && was.least !== was.step ? quantity(was.unit, was.least) : "",
    // (what's there now: what's ordered of it is off already)
    // (or, where buyers book a time, how much there is for each day: 每天最多做几份, T156)
    stock: was ? leftText(was.unit, plan && was.daily != null ? was.daily : nowOf(was.stock, was.sold ?? 0)) : "",
    daily: was?.daily == null ? "" : quantity(was.unit, was.daily),
    perBuyer: was?.perBuyer == null ? "" : quantity(was.unit, was.perBuyer),
    case: was?.case == null ? "" : quantity(was.unit, was.case),
    allergens: was?.allergens ?? "",
  }));
  // 套餐: its lines as typed (the amounts as text while typed), shown once it's ticked
  const [meal, setMeal] = useState(() => (was?.meal ?? []).map((line) => ({ name: line.name, qty: String(line.qty) })));
  const [mealOn, setMealOn] = useState(() => !!was?.meal?.length);
  // 税 (T73): as the merchant ticks it here, or null for the shop's usual way
  const [taxed, setTaxed] = useState<number | null>(() => was?.taxed ?? null);
  // 每天自动补 (T126), for what the shop sells any day
  const [dailyOn, setDailyOn] = useState(() => was?.daily != null);
  // 哪几天有 (T155): the days tapped; none (or all): every day
  const [onDays, setOnDays] = useState<number[]>(() => was?.days ?? []);
  const someDays = onDays.length > 0 && onDays.length < 7;
  const shutDays = plan ? onDays.filter((day) => !plan.days.includes(day)) : [];
  const taxBits = goodTaxes(taxed, tax, kind);
  // asked for the next option while this one has none: it needs one first
  const [noOption, setNoOption] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (more: Partial<typeof typed>) => setTyped({ ...typed, ...more });

  const firstPhoto = photo ?? more[0];
  const home = useMerchant(ai === undefined ? "/my" : null, getMy);
  const shopCover = cover ?? home.page?.shops.find(one => one.slug === slug)?.cover;
  const canWrite = (ai ?? home.page?.ai) && firstPhoto;
  const lang = useLang();
  const [writing, setWriting] = useState(false);
  const [writeProblem, setWriteProblem] = useState<Key | null>(null);
  const [suggestions, setSuggestions] = useState<AiItem | null>(null);
  const [undo, setUndo] = useState<Partial<AiItem> | null>(null);
  const [interest, setInterest] = useState<"ask" | "noted" | null>(null);
  const aiKey = useRef(item?.id ?? item?.aiKey);
  const reported = useRef(false);
  const fills = useRef(0);
  const request = useRef(0);
  useLayoutEffect(() => {
    setWriting(false);
    setInterest(null);
    setSuggestions(null);
    setWriteProblem(null);
    setUndo(null);
    return () => { request.current++; };
  }, [firstPhoto, lang]);

  async function write() {
    if (!canWrite || writing) return;
    if (contactHint(typed.name)) return setWriteProblem("editAiContact");
    const id = ++request.current;
    setWriting(true);
    setInterest(null);
    setWriteProblem(null);
    setSuggestions(null);
    setUndo(null);
    try {
      const answer = await writeItem(slug, { photo: firstPhoto, note: typed.name, lang });
      if (id === request.current) setSuggestions(answer);
    } catch {
      if (id === request.current) setWriteProblem("editAiManual");
    } finally {
      if (id === request.current) setWriting(false);
    }
  }

  const fields = ["name", "detail", "section"] as const;
  const labels = { name: "editName", detail: "editDetail", section: "editSection" } as const;
  function fill(only?: keyof AiItem) {
    if (!suggestions) return;
    const before: Partial<AiItem> = {};
    const patch: Partial<AiItem> = {};
    for (const key of fields) {
      if (only ? key !== only : typed[key].trim()) continue;
      if (!suggestions[key] || typed[key] === suggestions[key]) continue;
      before[key] = typed[key];
      patch[key] = suggestions[key];
    }
    if (Object.keys(patch).length) {
      setUndo(before);
      set(patch);
      fills.current++;
      if (!reported.current) {
        reported.current = true;
        aiKey.current ??= newKey();
        const id = request.current;
        void bulkEvent(slug, { event: "used", item: aiKey.current }).then(ask => {
          if (!ask || id !== request.current) return;
          setInterest("ask");
          void bulkEvent(slug, { event: "shown" });
        });
      }
    }
  }

  function answer(event: "yes" | "no") {
    setInterest("noted");
    void bulkEvent(slug, { event });
  }

  function undoFill() {
    if (!undo || !suggestions) return;
    const patch: Partial<AiItem> = {};
    for (const key of fields) {
      if (undo[key] !== undefined && typed[key] === suggestions[key]) patch[key] = undo[key];
    }
    set(patch);
    fills.current--;
    setUndo(null);
  }

  const unit = typed.unit;
  const usual = usualUnit(kind);
  const byWeight = weighed(unit);
  function chooseUnit(next: Unit) {
    if (item?.used || next === unit) return;
    // (by the piece whatever it comes in, the price typed holds; by weight it's another price)
    set({ unit: next, ...(byWeight || weighed(next) ? { price: "" } : {}), step: weighed(next) ? WEIGHED_STEPS[next][0] : MILLI, least: "" });
  }
  const readAmount = (text: string) => {
    const value = amount(text);
    if (value === null || !byWeight) return value;
    const qty = (value * WEIGHTS[unit].scale) / MILLI;
    return Number.isInteger(qty) ? qty : null;
  };
  const step = byWeight ? typed.step : MILLI;
  const sold = item?.sold ?? 0;
  const price = cents(typed.price);
  const compareAt = typed.compareAt.trim() ? cents(typed.compareAt) : null;
  // 限时特价: its price, under the price, from a time to a later one not yet past, a month at most
  const selling = typed.salePrice.trim() !== "";
  const salePrice = selling ? cents(typed.salePrice) : null;
  // (a field says a time to the minute: one still saying what was kept is that very time)
  const [saleFrom, saleUntil] = ([["saleFrom", item?.sale?.from], ["saleUntil", item?.sale?.until]] as const).map(([field, was]) => (was !== undefined && toField(was) === typed[field] ? was : fromField(typed[field])));
  // counted things come one at a time; a counted item that was made needing more keeps that
  const least = byWeight ? (typed.least.trim() ? readAmount(typed.least) : step) : item && !weighed(item.unit) ? item.least : MILLI;
  const left = readLeft(typed.stock, unit, step);
  const everyDay = daily && dailyOn && left != null;
  // (每天最多做几份, T156: what's written is for each day, by the day it's picked up; it isn't counted down)
  const aDay = everyDay && plan !== null;
  const stock = aDay ? null : totalOf(sold, left ?? null);
  const each = aDay ? left : everyDay ? readLeft(typed.daily, unit, step) : null;
  const perBuyer = typed.perBuyer.trim() ? readAmount(typed.perBuyer) : null;
  const size = typed.case.trim() ? readAmount(typed.case) : null;
  const inSteps = t(byWeight ? "editErrSteps" : "editErrWhole", { step: quantity(unit, step) });
  // 套餐: at least one line, each named, each a whole 1–99
  const mealLines: MealLine[] | null = (() => {
    const lines = meal.map((line) => ({ name: line.name.trim(), qty: Number(line.qty.trim()) }));
    return lines.length && lines.every((line) => line.name && Number.isInteger(line.qty) && line.qty >= 1 && line.qty <= MEAL_QTY_MAX) ? lines : null;
  })();
  // (单买共: the goods of this offer the lines name, priced as they are)
  const alone = mealOn && mealLines ? aloneCents(mealLines, goods.filter((one) => one.id !== item?.id && !one.meal?.length).map((one) => ({ ...one, variant: one.variant ?? "" }))) : null;
  // 套餐的照片 (T182): made of what's in it, where two of them at least have a photo
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);
  const [joinFailed, setJoinFailed] = useState<string | null>(null);
  const inside = mealOn ? [...new Set(meal.flatMap((line) => goods.find((one) => one.id !== item?.id && one.photo && sameName(fullName({ name: one.name, variant: one.variant ?? "" }), line.name))?.photo ?? []))] : [];
  async function join() {
    setJoining(true);
    setJoinFailed(null);
    try {
      const made = await (await fetched(() => import("./mosaic"))).sendMosaic(slug, inside);
      setJoined(made);
      setPhoto(made);
    } catch (e) {
      setJoinFailed(photoProblem(e));
    }
    setJoining(false);
  }
  const wrong = {
    name: typed.name.trim() ? null : tried ? t("editErrName") : "",
    price: price !== null ? null : typed.price.trim() || tried ? t("editErrPrice") : "",
    compareAt: !typed.compareAt.trim() || (compareAt !== null && price !== null && compareAt > price) ? null : compareAt === null ? t("editErrPrice") : t("editErrCompareAt"),
    salePrice: !selling ? null : salePrice === null || salePrice < 1 ? t("editErrPrice") : price !== null && salePrice >= price ? t("editErrSale") : null,
    saleTimes: !selling ? null : saleFrom === null || saleUntil === null ? t("editErrSaleTimes") : saleUntil <= saleFrom ? t("editErrSaleOrder") : saleUntil - saleFrom > SALE_MAX_MS ? t("editErrSaleLong") : saleUntil <= nowish() ? t("editErrSalePast") : null,
    least: least !== null && least >= step && least <= QTY_MAX && least % step === 0 ? null : inSteps,
    stock: left === undefined || (aDay && !left) || (stock !== null && stock > STOCK_MAX) ? inSteps : null,
    daily: !everyDay || aDay || (each && each >= step) ? null : inSteps,
    perBuyer: !typed.perBuyer.trim() ? null : perBuyer === null || perBuyer > QTY_MAX || perBuyer % step !== 0 ? inSteps : least !== null && perBuyer < least ? t("editErrPerBuyerLow") : null,
    case: !typed.case.trim() ? null : size === null || size > STOCK_MAX || size % step !== 0 ? inSteps : size <= step ? t("editErrCaseSmall") : null,
    meal: !mealOn || byWeight || mealLines !== null ? null : t("editErrMeal"),
  };
  const good = Object.values(wrong).every((one) => one === null);

  // 先不卖: there's none of it now, nor again in the morning, so buyers see it sold out; what was typed comes back with it
  const paused = !!item?.id && left === 0 && !everyDay;
  const before = useRef({ stock: typed.stock, daily: dailyOn });
  function pause() {
    if (!paused) before.current = { stock: typed.stock, daily: dailyOn };
    // (none there now but more in the morning is as it was; none and no more is what 先不卖 means, so it comes back without a limit)
    const back = before.current.daily || readLeft(before.current.stock, unit, step);
    setDailyOn(paused && before.current.daily);
    set({ stock: !paused ? "0" : back ? before.current.stock : "" });
  }
  // what's set in each folded part, or what the part is for
  const food = sellsFood(kind);
  const list = (parts: (string | false | null | undefined)[], none: Key) => parts.filter(Boolean).join(" · ") || t(none);
  const says = {
    info: list([typed.pack.trim(), typed.section.trim(), !food && typed.allergens.trim(), more.length > 0 && t("gdPhotos", { n: more.length })], "gdInfoNone"),
    kinds: list([typed.variant.trim()], "gdKindsNone"),
    deals: list([compareAt !== null && t("editRowCompare", { m: money(compareAt) }), salePrice !== null && t("editRowSale", { m: money(salePrice) }), MULTI_CHOICES.some((one) => multiKey(one) === typed.multi) && multiText(MULTI_CHOICES.find((one) => multiKey(one) === typed.multi)!)], "gdDealsNone"),
    meal: mealOn && mealLines ? t("gdMealOf", { n: mealLines.length }) : t("gdMealNone"),
    limits: list([byWeight && least !== null && least !== step && t("gdLeast", { n: `${quantity(unit, least)} ${unit}` }), perBuyer !== null && t("gdMost", { n: qtyText(unit, perBuyer) }), size !== null && t("editRowCase", { n: qtyText(unit, size) }), !!(tax?.gst && taxBits & TAX_GST) && "GST", !!(tax?.pst && taxBits & TAX_PST) && "PST"], "gdLimitsNone"),
  };
  const folds = useRef<HTMLDivElement>(null);
  const target = unit === "lb" || unit === "kg" ? 1500 : 2000;
  const example = Math.min(perBuyer ?? QTY_MAX, Math.max(least ?? step, Math.ceil(target / step) * step));

  /** What's written, as an item; null (and what's wrong shown) when it can't be kept. */
  function kept(): ItemDraft | null {
    if (!good || price === null || least === null) {
      setTried(true);
      requestAnimationFrame(() => {
        const bad = folds.current?.closest(".sheet")?.querySelector<HTMLElement>('[aria-invalid="true"]');
        const fold = bad?.closest("details");
        if (fold) fold.open = true;
        bad?.focus();
      });
      return null;
    }
    return { ...(item?.id ? { id: item.id, used: item.used, sold: item.sold } : {}), section: typed.section.trim(), name: typed.name.trim(), variant: typed.variant.trim(), pack: typed.pack.trim(), detail: typed.detail.trim(), photo, photos: more, price, compareAt, sale: selling && salePrice !== null && saleFrom !== null && saleUntil !== null ? { price: salePrice, from: saleFrom, until: saleUntil } : null, multi: byWeight ? null : (MULTI_CHOICES.find((one) => multiKey(one) === typed.multi) ?? (typed.multi === multiKey(was?.multi ?? null) ? (was?.multi ?? null) : null)), unit: typed.unit, step, least, stock, perBuyer, case: size, allergens: typed.allergens.trim(), meal: mealOn && !byWeight && mealLines ? mealLines : [], taxed, daily: each ?? null, days: someDays ? onDays : [] };
  }
  function saveItem(one: ItemDraft, save: (item: ItemDraft) => void) {
    if (!one.id && aiKey.current) one.aiKey = aiKey.current;
    save(one);
    if (fills.current > 0) void bulkEvent(slug, { event: "saved" });
  }
  function done(save: (item: ItemDraft) => void) {
    const one = kept();
    if (one) saveItem(one, save);
  }
  function again() {
    const one = kept();
    if (!one) return;
    if (!one.variant) return setNoOption(true);
    saveItem(one, onAgain);
  }

  const allergens = (
    <Field label={t("editAllergens")} hint={t("editAllergensHint")}>
      <input type="text" name="item-allergens" maxLength={120} autocomplete="off" value={typed.allergens} onInput={(event) => set({ allergens: event.currentTarget.value })} />
    </Field>
  );
  return (
    <Sheet title={t(item ? "editItem" : "editAddItem")} onClose={onClose} footer={<SheetFoot canRemove={item !== null && !item.used} onRemove={onRemove} onDone={() => done(onSave)} onNext={onNext && (() => done(onNext))} />}>
      {item?.used && <p class="hint">{t("editUsedItem", { sold: quantity(unit, sold) })}</p>}
      <PhotoField good slug={slug} photo={photo} cover={shopCover} onChange={next => {
        setPhoto(next);
        if (next) setMore(current => current.filter(one => one !== next));
      }}>
        <Field label={t("editName")} problem={wrong.name}>
          <input type="text" name="item-name" maxLength={60} autocomplete="off" data-autofocus={item || from ? undefined : ""} value={typed.name} aria-invalid={wrong.name ? "true" : undefined} onInput={(event) => set({ name: event.currentTarget.value })} />
        </Field>
      </PhotoField>
      {/* (once it's ordered, how it's sold stays: nothing to choose) */}
      {!item?.used && (
        <>
          <fieldset class="choices">
            <legend class="field-label">{t("soldHow")}</legend>
            <div class="sell-modes">
              <button type="button" class="btn btn-quiet" aria-pressed={unit === usual} onClick={() => chooseUnit(usual)}>{t(USUAL_WORDS[usual])}</button>
              <button type="button" class="btn btn-quiet" aria-pressed={byWeight} onClick={() => !byWeight && chooseUnit("lb")}>{t("sellWeight")}</button>
              <button type="button" class="btn btn-quiet" aria-pressed={!byWeight && unit !== usual} onClick={() => (byWeight || unit === usual) && chooseUnit(usual === "each" ? "box" : "each")}>{t("sellOther")}</button>
            </div>
          </fieldset>
          {!byWeight && unit !== usual && (
            <Field label={t("editUnit")}>
              <select name="item-unit" value={unit} onChange={(event) => chooseUnit(event.currentTarget.value as Unit)}>
                {UNITS.map(one => !weighed(one) && one !== usual && <option key={one} value={one}>{soldBy(one)}</option>)}
              </select>
            </Field>
          )}
          {byWeight && (
            <fieldset class="choices sell-weights">
              <legend class="field-label">{t("weightUnit")}</legend>
              {UNITS.filter(weighed).map((one) => (
                <label class="choice" key={one}>
                  <input type="radio" name="weight-unit" value={one} checked={unit === one} onChange={() => chooseUnit(one)} />
                  <span>{t(WEIGHT_LABEL[one])}</span>
                </label>
              ))}
            </fieldset>
          )}
        </>
      )}
      <div class="fields-two">
        <Field label={unit === "g" ? t("priceGrams") : unit === "each" ? t("priceEach") : t("pricePer", { per: unitName(unit) })} problem={wrong.price}>
          <input type="text" name="item-price" inputMode="decimal" maxLength={9} autocomplete="off" placeholder="12.50" value={typed.price} aria-invalid={wrong.price ? "true" : undefined} onInput={(event) => set({ price: event.currentTarget.value })} />
        </Field>
        <Field label={aDay ? t("perDayStock", { unit: unitName(unit) }) : unit === "each" ? t("gdStock") : t("editStock", { unit: unitName(unit) })} problem={wrong.stock} hint={aDay ? undefined : sold > 0 ? t("editStockSold", { sold: amountOf(unit, sold) }) : t("editStockHint")}>
          <input type="text" name="item-stock" inputMode="decimal" maxLength={10} autocomplete="off" value={typed.stock} aria-invalid={wrong.stock ? "true" : undefined} onInput={(event) => set({ stock: event.currentTarget.value })} />
        </Field>
      </div>
      {price !== null && !wrong.least && !wrong.perBuyer && (
        <p class="hint sell-example" key={unit} aria-live="polite">
          {t(byWeight ? "weighExample" : "sellExample", { qty: quantity(unit, example), unit: unitName(unit), m: money(lineAmount(price, example)).replace(/\.00$/, "") })}
        </p>
      )}
      {/* 每天自动补 (T126): once how much there is has been written, and only of what's sold any day */}
      {daily && left != null && !paused && (
        <DailyTick unit={unit} times={plan !== null} on={dailyOn} typed={typed.daily} problem={wrong.daily} onTick={(on) => {
          setDailyOn(on);
          if (on && !typed.daily.trim()) set({ daily: left ? typed.stock.trim() : "" });
        }} onType={(text) => set({ daily: text })} />
      )}
      {/* 先不卖, and on sale again: how a good is taken off the shelf without taking it out */}
      {item?.id && (
        <label class="choice choice-tick">
          <input type="checkbox" name="item-paused" checked={paused} onChange={pause} />
          <span class="tick" aria-hidden="true">
            <IconCheck size={14} />
          </span>
          <span class="choice-what">
            {t("gdPause")}
            <span class="hint">{t("gdPauseHint")}</span>
          </span>
        </label>
      )}
      {byWeight && <p class="hint">{t("editUnitWeighed")}</p>}
      {byWeight && (
        <Field label={t("editStep")}>
          <select name="item-step" value={String(typed.step)} onChange={(event) => set({ step: Number(event.currentTarget.value) })}>
            {WEIGHED_STEPS[unit].map((one) => (
              <option key={one} value={String(one)}>
                {quantity(unit, one)} {unit}
              </option>
            ))}
          </select>
        </Field>
      )}
      {canWrite && (
        <div class="field">
          <button type="button" class="btn btn-quiet btn-block" aria-busy={writing} disabled={writing} onClick={() => void write()}>
            {t("editAi")}
          </button>
          <p class="hint">{t("editAiPrivacy")}</p>
          {suggestions && (
            <div class="ai-review">
              <p class="hint" role="status">{t("editAiCheck")}</p>
              <div class="ai-columns"><strong>{t("editAiMine")}</strong><strong>{t("editAiSuggestion")}</strong></div>
              {fields.map(key => suggestions[key] && (
                <div class="field" key={key}>
                  <strong class="field-label">{t(labels[key])}</strong>
                  <div class="ai-columns">
                    <span>{typed[key]}</span>
                    <div class="field">
                      <span>{suggestions[key]}</span>
                      {typed[key] !== suggestions[key] && <button type="button" class="btn btn-quiet btn-sm" onClick={() => fill(key)}>{t("editAiUse")}</button>}
                    </div>
                  </div>
                </div>
              ))}
              <button type="button" class="btn btn-primary" disabled={!fields.some(key => suggestions[key] && !typed[key].trim())} onClick={() => fill()}>{t("editAiFill")}</button>
              {undo && <button type="button" class="btn btn-quiet" onClick={undoFill}>{t("editAiUndo")}</button>}
              {interest === "ask" && (
                <div class="ai-bulk">
                  <p>{t("editBulkAsk")}</p>
                  <div class="row">
                    <button type="button" class="btn btn-primary" onClick={() => answer("yes")}>{t("editBulkYes")}</button>
                    <button type="button" class="btn btn-quiet" onClick={() => answer("no")}>{t("editBulkNo")}</button>
                  </div>
                </div>
              )}
              {interest === "noted" && <p class="ai-bulk" role="status">{t("editBulkNoted")}</p>}
            </div>
          )}
          {writeProblem && <p class="problem" role="alert">{t(writeProblem)}</p>}
        </div>
      )}
      <Field label={t("editDetail")}>
        <textarea name="item-detail" rows={2} maxLength={300} value={typed.detail} onInput={(event) => set({ detail: event.currentTarget.value })} />
      </Field>
      {food && allergens}
      {/* the rest, a row each: what's set in it, or what it's for */}
      <div ref={folds} class="folds">
        <Fold title={t("gdInfo")} says={says.info}>
          <Field label={t("editPack")}>
            <input type="text" name="item-pack" placeholder={t("packExample")} value={typed.pack} onInput={event => {
              const pack = [...event.currentTarget.value].slice(0, 20).join("");
              if (pack !== event.currentTarget.value) event.currentTarget.value = pack;
              set({ pack });
            }} />
          </Field>
          <Field label={t("editSection")} hint={t("editSectionHint")}>
            <input type="text" name="item-section" maxLength={30} autocomplete="off" list="edit-sections" value={typed.section} onInput={(event) => set({ section: event.currentTarget.value })} />
            <datalist id="edit-sections">
              {sections.map((one) => (
                <option key={one} value={one} />
              ))}
            </datalist>
          </Field>
          {!food && allergens}
          {/* its other pictures: buyers swipe through them all in its details */}
          {photo && (
            <div class="field">
              <span class="field-label">{t("editMorePhotos", { n: PHOTOS_MORE })}</span>
              <PhotoAlbum slug={slug} photos={more} max={PHOTOS_MORE} name="item-more-photo" onChange={setMore} />
            </div>
          )}
        </Fold>
        <Fold title={t("gdKinds")} says={says.kinds} open={!!from} wrong={noOption && !typed.variant.trim()}>
          {/* its option: goods of one name with options are one good with a choice for buyers */}
          <Field label={t("editVariant")} problem={noOption && !typed.variant.trim() ? t("editErrVariant") : null} hint={t("editVariantHint")}>
            <input type="text" name="item-variant" maxLength={VARIANT_MAX} autocomplete="off" data-autofocus={from ? "" : undefined} value={typed.variant} aria-invalid={noOption && !typed.variant.trim() ? "true" : undefined} onInput={(event) => set({ variant: event.currentTarget.value })} />
          </Field>
          <button type="button" class="btn btn-quiet btn-block" onClick={again}>
            <IconPlus />
            {t("editAgainOption")}
          </button>
        </Fold>
        {/* 哪几天有 (T155): what's made on some days only, of what's sold any day */}
        {daily && (
          <Fold title={t("gdDays")} says={someDays ? daysText(onDays, getLang()) : t("gdDaysAll")}>
            <div class="week" role="group" aria-label={t("gdDays")}>
              {WEEK.map((day) => (
                <button type="button" key={day} class="week-day" aria-pressed={onDays.includes(day)} onClick={() => setOnDays(onDays.includes(day) ? onDays.filter((one) => one !== day) : [...onDays, day].sort((a, b) => a - b))}>
                  {weekName(day)}
                </button>
              ))}
            </div>
            <p class="hint">{t("gdDaysHint")}</p>
            {someDays && !plan && <p class="hint">{t("gdDaysNoTimes")}</p>}
            {someDays && plan && shutDays.length > 0 && <p class="problem">{t("gdDaysShut", { days: daysText(shutDays, getLang()) })}</p>}
            {someDays && plan && !shutDays.length && plan.ahead < 7 && <p class="hint">{t("gdDaysAhead", { n: plan.ahead })}</p>}
          </Fold>
        )}
        <Fold title={t("gdDeals")} says={says.deals} wrong={!!(wrong.compareAt || wrong.salePrice || wrong.saleTimes)}>
          {/* its price before (划线价): buyers see it struck through, and what they save */}
          <Field label={t("editCompareAt")} problem={wrong.compareAt} hint={t("editCompareAtHint")}>
            <input type="text" name="item-compare" inputMode="decimal" maxLength={9} autocomplete="off" value={typed.compareAt} aria-invalid={wrong.compareAt ? "true" : undefined} onInput={(event) => set({ compareAt: event.currentTarget.value })} />
          </Field>
          {/* 限时特价: between its start and its end buyers order at it, the price struck through, the time left counting down (a day from now, to start with) */}
          <Field label={t("editSale")} problem={wrong.salePrice} hint={t("editSaleHint")}>
            <input
              type="text"
              name="item-sale"
              inputMode="decimal"
              maxLength={9}
              autocomplete="off"
              value={typed.salePrice}
              aria-invalid={wrong.salePrice ? "true" : undefined}
              onInput={(event) => {
                const value = event.currentTarget.value;
                const now = nowish();
                set({ salePrice: value, ...(value.trim() && !typed.saleFrom && !typed.saleUntil ? { saleFrom: toField(now), saleUntil: toField(now + DAY) } : {}) });
              }}
            />
          </Field>
          {selling && (
            <>
              <Field label={t("editSaleFrom")}>
                <input type="datetime-local" name="item-sale-from" value={typed.saleFrom} aria-invalid={wrong.saleTimes ? "true" : undefined} onInput={(event) => set({ saleFrom: event.currentTarget.value })} />
              </Field>
              <Field label={t("editSaleUntil")} problem={wrong.saleTimes}>
                <input type="datetime-local" name="item-sale-until" value={typed.saleUntil} aria-invalid={wrong.saleTimes ? "true" : undefined} onInput={(event) => set({ saleUntil: event.currentTarget.value })} />
              </Field>
            </>
          )}
          {/* 多件优惠: whole things only; buyers see it on the good and in the cart, and it comes off by itself */}
          {!byWeight && (
            <Field label={t("editMulti")} hint={t("editMultiHint")}>
              <select name="item-multi" value={typed.multi} onChange={(event) => set({ multi: event.currentTarget.value })}>
                <option value="">{t("editMultiNone")}</option>
                {/* (one set before that isn't among the choices stays one) */}
                {[...MULTI_CHOICES, ...(was?.multi && !MULTI_CHOICES.some((one) => multiKey(one) === multiKey(was.multi!)) ? [was.multi] : [])].map((one) => (
                  <option key={multiKey(one)} value={multiKey(one)}>
                    {multiText(one)}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </Fold>
        {/* 套餐: what's in it, each a name and how many; whole things only (src/engine/meal.ts) */}
        {!byWeight && (
          <Fold title={t("gdMeal")} says={says.meal} wrong={!!wrong.meal && tried}>
            <div class="field meal-field">
              <label class="choice choice-tick">
                <input type="checkbox" name="item-meal" checked={mealOn} onChange={(event) => {
                  const on = event.currentTarget.checked;
                  setMealOn(on);
                  if (on && !meal.length) setMeal([{ name: "", qty: "1" }]);
                }} />
                <span class="tick" aria-hidden="true">
                  <IconCheck size={14} />
                </span>
                <span class="choice-what">
                  {t("editMeal")}
                  <span class="hint">{t("editMealHint")}</span>
                </span>
              </label>
              {mealOn && (
                <>
                  <ul class="meal-lines">
                    {meal.map((line, at) => (
                      <li key={at} class="meal-line">
                        <input type="text" name={`meal-name-${at}`} maxLength={MEAL_NAME_MAX} autocomplete="off" aria-label={t("editMealName", { n: at + 1 })} placeholder={t("editMealName", { n: at + 1 })} value={line.name} aria-invalid={wrong.meal && !line.name.trim() ? "true" : undefined}
                          onInput={(event) => setMeal(meal.map((one, i) => (i === at ? { ...one, name: event.currentTarget.value } : one)))} />
                        <input type="text" class="meal-qty-field" name={`meal-qty-${at}`} inputMode="numeric" maxLength={2} autocomplete="off" aria-label={t("editMealQty", { name: line.name.trim() || t("editMealName", { n: at + 1 }) })} value={line.qty}
                          onInput={(event) => setMeal(meal.map((one, i) => (i === at ? { ...one, qty: event.currentTarget.value } : one)))} />
                        <button type="button" class="icon-btn" aria-label={t("editMealRemove", { name: line.name.trim() || t("editMealName", { n: at + 1 }) })} onClick={() => setMeal(meal.filter((_, i) => i !== at))}>
                          <IconClose />
                        </button>
                      </li>
                    ))}
                  </ul>
                  {wrong.meal && tried && <span class="problem">{wrong.meal}</span>}
                  {meal.length < MEAL_LINES_MAX && (
                    <div class="meal-add">
                      <button type="button" class="btn btn-quiet" onClick={() => setMeal([...meal, { name: "", qty: "1" }])}>
                        <IconPlus />
                        {t("editMealAdd")}
                      </button>
                      {goods.some((one) => one.id !== item?.id && !one.meal?.length) && (
                        <select name="meal-pick" aria-label={t("editMealPick")} value="" onChange={(event) => {
                          const name = event.currentTarget.value;
                          if (!name) return;
                          const empty = meal.findIndex((one) => !one.name.trim());
                          setMeal(empty >= 0 ? meal.map((one, i) => (i === empty ? { ...one, name } : one)) : [...meal, { name, qty: "1" }]);
                        }}>
                          <option value="">{t("editMealPick")}</option>
                          {[...new Set(goods.filter((one) => one.id !== item?.id && !one.meal?.length).map((one) => fullName({ name: one.name, variant: one.variant ?? "" })))].map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                  {/* (单买共: offered as the 划线价, never filled in by itself) */}
                  {alone !== null && price !== null && alone > price && cents(typed.compareAt) !== alone && (
                    <button type="button" class="btn btn-quiet btn-block" onClick={() => set({ compareAt: centsText(alone) })}>
                      {t("editMealAlone", { m: money(alone) })}
                    </button>
                  )}
                  {!photo && inside.length > 1 && (
                    <button type="button" class="btn btn-quiet btn-block" disabled={joining} aria-busy={joining ? "true" : undefined} onClick={() => void join()}>
                      {t(joining ? "editPhotoBusy" : "editMealPhoto")}
                    </button>
                  )}
                  {joinFailed && (
                    <p class="problem" role="alert">
                      {joinFailed}
                    </p>
                  )}
                  {joined !== null && photo === joined && (
                    <p class="meal-photo" role="status">
                      <img class="photo-preview" src={photoUrl(joined, true)} alt="" width={72} height={72} />
                      {t("editMealPhotoDone")}
                    </p>
                  )}
                </>
              )}
            </div>
          </Fold>
        )}
        <Fold title={t("gdLimits")} says={says.limits} wrong={!!(wrong.least || wrong.perBuyer || wrong.case)}>
          {byWeight && (
            <Field label={t("editLeast", { unit })} problem={wrong.least} hint={t("editOptional")}>
              <input type="text" name="item-least" inputMode="decimal" maxLength={7} autocomplete="off" placeholder={quantity(unit, step)} value={typed.least} aria-invalid={wrong.least ? "true" : undefined} onInput={(event) => set({ least: event.currentTarget.value })} />
            </Field>
          )}
          <Field label={t("editPerBuyer", { unit: unitName(typed.unit) })} problem={wrong.perBuyer} hint={t("editOptional")}>
            <input type="text" name="item-perbuyer" inputMode="decimal" maxLength={7} autocomplete="off" value={typed.perBuyer} aria-invalid={wrong.perBuyer ? "true" : undefined} onInput={(event) => set({ perBuyer: event.currentTarget.value })} />
          </Field>
          <Field label={t("editCase", { unit: unitName(typed.unit) })} problem={wrong.case} hint={t("editCaseHint")}>
            <input type="text" name="item-case" inputMode="decimal" maxLength={10} autocomplete="off" value={typed.case} aria-invalid={wrong.case ? "true" : undefined} onInput={(event) => set({ case: event.currentTarget.value })} />
          </Field>
          {/* 税 (T73): the taxes the shop charges, each ticked for this good or not (src/engine/tax.ts) */}
          {(tax?.gst || tax?.pst) && (
            <div class="field" role="group" aria-label={t("itemTaxes")}>
              <span class="field-label">{t("itemTaxes")}</span>
              {([[TAX_GST, tax.gst, "itemTaxGst", "item-gst"], [TAX_PST, tax.pst, "itemTaxPst", "item-pst"]] as const).map(([bit, charged, words, name]) => charged && (
                <label key={name} class="choice choice-tick">
                  <input type="checkbox" name={name} checked={!!(taxBits & bit)} onChange={() => setTaxed(taxBits ^ bit)} />
                  <span class="tick" aria-hidden="true">
                    <IconCheck size={14} />
                  </span>
                  <span class="choice-what">{t(words)}</span>
                </label>
              ))}
              {taxed !== null && <button type="button" class="link-btn" onClick={() => setTaxed(null)}>{t("itemTaxShop")}</button>}
            </div>
          )}
        </Fold>
      </div>
      {item && (canUp || canDown) && (
        <div class="row">
          <button type="button" class="btn btn-quiet btn-sm" disabled={!canUp} onClick={() => onMove(-1)}>
            {t("editMoveUp")}
          </button>
          <button type="button" class="btn btn-quiet btn-sm" disabled={!canDown} onClick={() => onMove(1)}>
            {t("editMoveDown")}
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** A pickup window is the merchant's own text. The closing clock never supplies one. */
function PickupReview({ draft, edit }: { draft: Draft; edit: (at: number) => void }) {
  const [expanded, setExpanded] = useState(false);
  const returnTo = useRef<HTMLElement | null>(null);
  useEffect(() => {
    returnTo.current?.focus();
    returnTo.current = null;
  }, [draft.points]);
  const extra = draft.points.length - 1;
  const row = (point: PointDraft, at: number) => {
    const hours = point.hours.trim();
    const missing = !draft.slotsOn && !hours;
    return (
      <div class="row-between pickup-review" key={at}>
        <span class="mine-what" tabIndex={-1}>
          {draft.slotsOn ? `${point.name} · ${t("wizSlots")}` : missing ? point.name : t("wizPickup", { place: point.name, hours })}
          {missing && <span class="hint">{t("wizMissing")}</span>}
        </span>
        {missing && <button type="button" class="btn btn-quiet btn-sm" onClick={(event) => { returnTo.current = event.currentTarget.parentElement?.querySelector(".mine-what") ?? null; edit(at); }}>{t("wizAddTime")}</button>}
      </div>
    );
  };
  const hiddenMissing = !draft.slotsOn && draft.points.slice(1).some(point => !point.hours.trim());
  return (
    <div class="field">
      {row(draft.points[0], 0)}
      {extra > 0 && (
        <button type="button" class="link-btn" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {t(extra === 1 ? "wizOtherStop" : "wizOtherStops", { n: extra })}
          {!expanded && hiddenMissing && <span class="hint"> · {t("wizMissing")}</span>}
        </button>
      )}
      {expanded && draft.points.slice(1).map((point, index) => row(point, index + 1))}
    </div>
  );
}

const emptyPoint: PointDraft = { name: "", address: "", hours: "" };
const whereIs = (point: PointDraft) => areaOf(`${point.address}\n${point.name}`);

function PointFields({ typed, setTyped, focus, hoursFocus, invalid }: { typed: PointDraft; setTyped: (point: PointDraft) => void; focus?: boolean; hoursFocus?: boolean; invalid: boolean }) {
  const lang = useLang();
  // the name and the address say which area it's in ("本拿比 Metrotown", T138), until one is picked by hand
  const say = (change: Partial<PointDraft>) => {
    const next = { ...typed, ...change };
    setTyped(!typed.area || typed.area === whereIs(typed) ? { ...next, area: whereIs(next) } : next);
  };
  return (
    <>
      <Field label={t("editName")} problem={invalid ? t("editErrName") : null} hint={t("editPointHint")}>
        <input type="text" name="point-name" maxLength={40} autocomplete="off" data-autofocus={focus ? "" : undefined} value={typed.name} aria-invalid={invalid ? "true" : undefined} onInput={(event) => say({ name: event.currentTarget.value })} />
      </Field>
      <Field label={t("pickupArea")}>
        <select name="point-area" value={typed.area ?? ""} onChange={(event) => setTyped({ ...typed, area: event.currentTarget.value || undefined })}>
          <option value="">{t("areaUnset")}</option>
          {areas.map((area) => <option key={area.id} value={area.id}>{area[lang]}</option>)}
        </select>
      </Field>
      <Field label={t("editAddress")}>
        <textarea name="point-address" rows={2} maxLength={200} value={typed.address} onInput={(event) => say({ address: event.currentTarget.value })} />
      </Field>
      <DoorField door={typed.door ?? ""} onDoor={(door) => setTyped({ ...typed, door })} />
      <Field label={t("editHours")} hint={t("editHoursHint")}>
        <input type="text" name="point-hours" data-autofocus={hoursFocus ? "" : undefined} maxLength={120} autocomplete="off" value={typed.hours} onInput={(event) => setTyped({ ...typed, hours: event.currentTarget.value })} />
      </Field>
    </>
  );
}

function PointSheet({ point, hoursFocus, onSave, onRemove, onClose }: { point: PointDraft | null; hoursFocus?: boolean; onSave: (point: PointDraft) => void; onRemove: () => void; onClose: () => void }) {
  const [typed, setTyped] = useState(point ?? emptyPoint);
  const [tried, setTried] = useState(false);
  const noName = !typed.name.trim();
  const done = () => (noName ? setTried(true) : onSave({ ...(point?.id ? { id: point.id, used: point.used } : {}), name: typed.name.trim(), area: typed.area, address: typed.address.trim(), door: typed.door?.trim() ?? "", hours: typed.hours.trim() }));
  return (
    <Sheet title={t(point ? "editPoint" : "editAddPoint")} onClose={onClose} footer={<SheetFoot canRemove={point !== null && !point.used} onRemove={onRemove} onDone={done} />}>
      {point?.used && <p class="hint">{t("editUsedPlace")}</p>}
      <PointFields typed={typed} setTyped={setTyped} focus={!point} hoursFocus={hoursFocus} invalid={noName && tried} />
    </Sheet>
  );
}

/** A delivery area, or a way of sending by post (`post`, for a new one): the same parts, in their own words. */
function RuleSheet({ rule, post, onSave, onRemove, onClose }: { rule: RuleDraft | null; post: boolean; onSave: (rule: RuleDraft) => void; onRemove: () => void; onClose: () => void }) {
  const kind: RuleKind = rule?.kind ?? (post ? "post" : "area");
  const [typed, setTyped] = useState({ label: rule?.label ?? "", min: rule?.min ? centsText(rule.min) : "", fee: rule?.fee ? centsText(rule.fee) : "", freeFrom: rule?.freeFrom ? centsText(rule.freeFrom) : "", hours: rule?.hours ?? "" });
  const [tried, setTried] = useState(false);
  const set = (more: Partial<typeof typed>) => setTyped({ ...typed, ...more });
  const noLabel = !typed.label.trim();
  // (empty is nothing: no minimum, no fee, the fee always applies)
  const min = typed.min.trim() ? cents(typed.min) : 0;
  const fee = typed.fee.trim() ? cents(typed.fee) : 0;
  const freeFrom = typed.freeFrom.trim() ? cents(typed.freeFrom) : null;
  const badFree = typed.freeFrom.trim() !== "" && (freeFrom === null || freeFrom === 0);
  function done() {
    if (noLabel || min === null || fee === null || badFree) return setTried(true);
    onSave({ ...(rule?.id ? { id: rule.id, used: rule.used } : {}), kind, label: typed.label.trim(), min, fee, freeFrom: fee > 0 ? freeFrom : null, hours: typed.hours.trim() });
  }
  return (
    <Sheet title={t(kind === "post" ? (rule ? "editPost" : "editAddPost") : rule ? "editRule" : "editAddRule")} onClose={onClose} footer={<SheetFoot canRemove={rule !== null && !rule.used} onRemove={onRemove} onDone={done} />}>
      {rule?.used && <p class="hint">{t("editUsedPlace")}</p>}
      {kind === "post" && <p class="hint">{t("editPostAbout")}</p>}
      <Field label={t(kind === "post" ? "editPostWhere" : "editArea")} problem={noLabel && tried ? t("editErrName") : null} hint={t(kind === "post" ? "editPostHint" : "editAreaHint")}>
        <input type="text" name="rule-label" maxLength={60} autocomplete="off" data-autofocus={rule ? undefined : ""} value={typed.label} aria-invalid={noLabel && tried ? "true" : undefined} onInput={(event) => set({ label: event.currentTarget.value })} />
      </Field>
      <Field label={t("editMin")} problem={min === null ? t("editErrPrice") : null} hint={t("editMinHint")}>
        <input type="text" name="rule-min" inputMode="decimal" maxLength={9} autocomplete="off" placeholder="0" value={typed.min} aria-invalid={min === null ? "true" : undefined} onInput={(event) => set({ min: event.currentTarget.value })} />
      </Field>
      <Field label={t("editFee")} problem={fee === null ? t("editErrPrice") : null} hint={t("editFeeHint")}>
        <input type="text" name="rule-fee" inputMode="decimal" maxLength={9} autocomplete="off" placeholder="0" value={typed.fee} aria-invalid={fee === null ? "true" : undefined} onInput={(event) => set({ fee: event.currentTarget.value })} />
      </Field>
      {fee !== null && fee > 0 && (
        <Field label={t("editFreeFrom")} problem={badFree ? t("editErrPrice") : null} hint={t("editOptional")}>
          <input type="text" name="rule-free" inputMode="decimal" maxLength={9} autocomplete="off" value={typed.freeFrom} aria-invalid={badFree ? "true" : undefined} onInput={(event) => set({ freeFrom: event.currentTarget.value })} />
        </Field>
      )}
      <Field label={t(kind === "post" ? "editPostHours" : "editHours")} hint={t(kind === "post" ? "editPostHoursHint" : "editHoursHint")}>
        <input type="text" name="rule-hours" maxLength={120} autocomplete="off" value={typed.hours} onInput={(event) => set({ hours: event.currentTarget.value })} />
      </Field>
    </Sheet>
  );
}

/** A 满减: from so much goods, so much off. `taken`: the other 满减's minimums (one a minimum). */
function SpendSheet({ deal, taken, onSave, onRemove, onClose }: { deal: SpendDeal | null; taken: number[]; onSave: (deal: SpendDeal) => void; onRemove: () => void; onClose: () => void }) {
  const [typed, setTyped] = useState({ min: deal ? centsText(deal.min) : "", off: deal ? centsText(deal.off) : "" });
  const [tried, setTried] = useState(false);
  const set = (more: Partial<typeof typed>) => setTyped({ ...typed, ...more });
  const min = cents(typed.min);
  const off = cents(typed.off);
  const badMin = min === null || min < 2 || taken.includes(min);
  const badOff = off === null || off < 1 || (min !== null && off >= min);
  function done() {
    if (badMin || badOff) return setTried(true);
    onSave({ kind: "spend", min: min!, off: off! });
  }
  return (
    <Sheet title={t(deal ? "editSpend" : "editAddSpend")} onClose={onClose} footer={<SheetFoot canRemove={deal !== null} onRemove={onRemove} onDone={done} />}>
      <p class="hint">{t("editSpendAbout")}</p>
      <Field label={t("editSpendMin")} problem={tried && badMin ? t(min !== null && taken.includes(min) ? "editErrSpendTwice" : "editErrPrice") : null}>
        <input type="text" name="spend-min" inputMode="decimal" maxLength={9} autocomplete="off" data-autofocus={deal ? undefined : ""} value={typed.min} aria-invalid={tried && badMin ? "true" : undefined} onInput={(event) => set({ min: event.currentTarget.value })} />
      </Field>
      <Field label={t("editSpendOff")} problem={tried && badOff ? t("editErrSpendOff") : null}>
        <input type="text" name="spend-off" inputMode="decimal" maxLength={9} autocomplete="off" value={typed.off} aria-invalid={tried && badOff ? "true" : undefined} onInput={(event) => set({ off: event.currentTarget.value })} />
      </Field>
    </Sheet>
  );
}

/** A code: its name, what it takes off (so much, or a share), from how much goods, how many times, once a number or not. `taken`: the other codes. */
function CodeSheet({ deal, used, taken, onSave, onRemove, onClose }: { deal: CodeDeal | null; used: number; taken: string[]; onSave: (deal: CodeDeal) => void; onRemove: () => void; onClose: () => void }) {
  const [typed, setTyped] = useState({ code: deal?.code ?? "", share: (deal?.percent ?? 0) > 0, off: deal?.off ? centsText(deal.off) : "", percent: deal?.percent ? String(deal.percent) : "", min: deal?.min ? centsText(deal.min) : "", uses: deal?.uses ? String(deal.uses) : "", once: deal?.once ?? false, shown: deal?.shown ?? false });
  const [tried, setTried] = useState(false);
  const set = (more: Partial<typeof typed>) => setTyped({ ...typed, ...more });
  const code = typedCode(typed.code) ?? "";
  const badCode = !CODE_RE.test(code) || taken.includes(code);
  const off = typed.share ? 0 : cents(typed.off);
  const percent = typed.share ? (/^\d{1,2}$/.test(typed.percent.trim()) ? Number(typed.percent.trim()) : null) : 0;
  const badOff = !typed.share && (off === null || off < 1);
  const badPercent = typed.share && (percent === null || percent < 1 || percent > PERCENT_MAX);
  const min = typed.min.trim() ? cents(typed.min) : 0;
  const uses = typed.uses.trim() ? (/^\d{1,4}$/.test(typed.uses.trim()) ? Number(typed.uses.trim()) : null) : undefined;
  const badUses = uses === null || (uses !== undefined && (uses < 1 || uses > USES_MAX));
  function done() {
    if (badCode || badOff || badPercent || min === null || badUses) return setTried(true);
    onSave({ kind: "code", code, off: off ?? 0, percent: percent ?? 0, min, uses: uses ?? null, once: typed.once, shown: typed.shown });
  }
  return (
    <Sheet title={t(deal ? "editCode" : "editAddCode")} onClose={onClose} footer={<SheetFoot canRemove={deal !== null} onRemove={onRemove} onDone={done} />}>
      {used > 0 && <p class="hint">{t("editCodeUsed", { n: used })}</p>}
      <Field label={t("editCodeName")} problem={tried && badCode ? t("editErrCode") : null} hint={t("editCodeHint")}>
        <input type="text" name="code" maxLength={24} autocomplete="off" autocapitalize="characters" spellcheck={false} data-autofocus={deal ? undefined : ""} value={typed.code} aria-invalid={tried && badCode ? "true" : undefined} onInput={(event) => set({ code: event.currentTarget.value })} />
      </Field>
      <Field label={t("editCodeBy")}>
        <select name="code-by" value={typed.share ? "share" : "cents"} onChange={(event) => set({ share: event.currentTarget.value === "share" })}>
          <option value="cents">{t("editCodeCents")}</option>
          <option value="share">{t("editCodePercent")}</option>
        </select>
      </Field>
      {typed.share ? (
        <Field label={t("editCodeShare")} problem={tried && badPercent ? t("editErrShare") : null} hint={t("editCodeShareHint")}>
          <input type="text" name="code-percent" inputMode="numeric" maxLength={2} autocomplete="off" value={typed.percent} aria-invalid={tried && badPercent ? "true" : undefined} onInput={(event) => set({ percent: event.currentTarget.value })} />
        </Field>
      ) : (
        <Field label={t("editCodeOff")} problem={tried && badOff ? t("editErrPrice") : null}>
          <input type="text" name="code-off" inputMode="decimal" maxLength={9} autocomplete="off" value={typed.off} aria-invalid={tried && badOff ? "true" : undefined} onInput={(event) => set({ off: event.currentTarget.value })} />
        </Field>
      )}
      <Field label={t("editCodeMin")} problem={tried && min === null ? t("editErrPrice") : null} hint={t("editOptional")}>
        <input type="text" name="code-min" inputMode="decimal" maxLength={9} autocomplete="off" value={typed.min} aria-invalid={tried && min === null ? "true" : undefined} onInput={(event) => set({ min: event.currentTarget.value })} />
      </Field>
      <Field label={t("editCodeUses")} problem={tried && badUses ? t("editErrUses") : null} hint={t("editCodeUsesHint")}>
        <input type="text" name="code-uses" inputMode="numeric" maxLength={4} autocomplete="off" value={typed.uses} aria-invalid={tried && badUses ? "true" : undefined} onInput={(event) => set({ uses: event.currentTarget.value })} />
      </Field>
      <label class="choice choice-tick">
        <input type="checkbox" name="code-once" checked={typed.once} onChange={(event) => set({ once: event.currentTarget.checked })} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="choice-what">{t("editCodeOnce")}</span>
      </label>
      {/* (公开领券: on the group buy's page as a coupon to claim with a tap; checkout uses it by itself) */}
      <label class="choice choice-tick">
        <input type="checkbox" name="code-shown" checked={typed.shown} onChange={(event) => set({ shown: event.currentTarget.checked })} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="choice-what">
          {t("editCodeShown")}
          <span class="hint">{t("editCodeShownHint")}</span>
        </span>
      </label>
    </Sheet>
  );
}

/** A list of parts, one a row, each opening its sheet; and the button that adds one. `empty`: what's said while there's none (without it, adding one is what the page is waiting for: that's its button). */
function Rows<T>({ list, what, more, photo, empty, add, full, onOpen }: { list: T[]; what: (one: T) => string; more: (one: T) => string; photo?: (one: T) => string | null | undefined; empty?: string; add: string; full: boolean; onOpen: (at: number | null) => void }) {
  const main = !empty && !list.length;
  return (
    <>
      {list.length === 0 ? (
        empty && <p class="hint">{empty}</p>
      ) : (
        <ul class="mine">
          {list.map((one, at) => (
            <li key={at}>
              <button type="button" class="row-btn" onClick={() => onOpen(at)}>
                {photo?.(one) && <img class="row-photo" src={photoUrl(photo(one) ?? "", true)} alt="" width={44} height={44} loading="lazy" decoding="async" />}
                <span class="mine-what">
                  <strong>{what(one)}</strong>
                  <span class="hint">{more(one)}</span>
                </span>
                <IconNext />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" class={main ? "btn btn-primary btn-block" : "btn btn-quiet btn-block"} disabled={full} onClick={() => onOpen(null)}>
        <IconPlus size={18} />
        {add}
      </button>
    </>
  );
}

/** 开团三步: a new group buy is written a step at a time (the goods; when and where; one last look and put it up). */
type Step = 1 | 2 | 3;
/** The step each of the server's reasons for refusing a group buy belongs to (whyNot's codes). */
const ROSTER_WORDS: Record<Roster, Key> = { names: "editRosterNames", anon: "editRosterAnon", off: "editRosterOff" };
const STEP_OF: Partial<Record<string, Step>> = { title: 1, items: 1, item: 1, sold: 1, closes: 2, opens: 2, places: 2, place: 2, slots: 2, deal: 3 };
const STEP_WORDS: Record<Step, Key> = { 1: "wizGoodsStep", 2: "wizTimeStep", 3: "wizSendStep" };
/** The folded part of the single page that what's wrong is in, by what it's called there or by the server's answer. */
type Part = "places" | "slots" | "deals";
const PART_OF: Partial<Record<string, Part>> = { editErrPlaces: "places", editErrPlace: "places", editErrSlots: "slots", places: "places", place: "places", slots: "slots", deal: "deals" };
/** Changes to one that's up, kept on this phone until they're saved: over which version of it. */
interface KeptChange {
  revision: number;
  draft: Draft;
}
/** Those changes over the same version read again: what's ordered since then is as it is now. */
function changesOver(change: KeptChange, now: Draft): Draft {
  const at = <T extends { id?: string }>(list: T[], id?: string) => (id ? list.find((one) => one.id === id) : undefined);
  return {
    ...change.draft,
    items: change.draft.items.map((item) => ({ ...item, used: at(now.items, item.id)?.used, sold: at(now.items, item.id)?.sold })),
    points: change.draft.points.map((point) => ({ ...point, used: at(now.points, point.id)?.used })),
    rules: change.draft.rules.map((rule) => ({ ...rule, used: at(now.rules, rule.id)?.used })),
  };
}

/** Where a new one stands: its three steps across the top, the one being written lit, those before it ticked; each a tap away. */
function StepBar({ step, busy, onGo }: { step: Step; busy: boolean; onGo: (to: Step) => void }) {
  return (
    <ol class="wiz" aria-label={t("wizLabel")}>
      {([1, 2, 3] as const).map((n) => (
        <li key={n}>
          <button type="button" class="wiz-step" disabled={busy} aria-current={n === step ? "step" : undefined} data-done={n < step ? "" : undefined} onClick={() => onGo(n)}>
            <span class="wiz-n" aria-hidden="true">
              {n < step ? <IconCheck size={14} /> : n}
            </span>
            <span class="wiz-word">{t(STEP_WORDS[n])}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Why it didn't go, in words. */
function whyNot(e: unknown, draft: Draft): string {
  if (!(e instanceof ApiFail)) return t("editErrFailed");
  const at = e.detail.at ?? 0;
  switch (e.code) {
    case "title":
      return t("editErrTitle");
    case "closes":
      return t("editErrCloses");
    case "opens":
      return t("editErrOpens");
    case "items":
      return t("editErrItems");
    case "places":
      return t("editErrPlaces");
    case "item":
      return t("editErrItem", { n: at + 1, name: draft.items[at]?.name ?? "" });
    case "place":
      return t("editErrPlace");
    case "deal":
      return t("editErrDeal", { n: at + 1 });
    case "slots":
      return t("editErrSlots");
    case "sold":
      return t("editErrSold", { name: draft.items[at]?.name ?? "" });
    case "inuse":
    case "busy":
      return t("editErrBusy");
    case "network":
      return t("netDown");
    default:
      return t("editErrFailed");
  }
}

/** `slug`: start a group buy in this shop (`from`: like this earlier one). `offerId`: change this one. */
export function Editor({ slug, from, offerId }: { slug: string | null; from: string | null; offerId: string | null }) {
  useLang();
  const fresh = offerId === null;
  const [shop, setShop] = useState<{ slug: string; name: string; kind?: ShopKind; status?: ShopStatus; tax?: ShopTax } | null>(null);
  const waits = shop?.status === "pending";
  /** the shop's latest group buy, to start from */
  const [last, setLast] = useState<{ id: string; title: string } | null>(null);
  const [status, setStatus] = useState<OfferStatus | null>(null);
  /** changing one: when it closed as it was read */
  const [originalClose, setClosedAt] = useState<number | null>(null);
  /** 定时开团: its opening time as it was read (null: none) */
  const [originalOpen, setOpenedAt] = useState<number | null>(null);
  /** changing a shop's own goods (to order any day): no name to give, no closing time, no list of who's in */
  const [listed, setListed] = useState(false);
  // (as 商家后台 was read last, till it's read itself: a shop's own list was headed 改这个团 for a moment, T220)
  const [asKept] = useState(() => listAsKept(offerId));
  const [store, setStore] = useState(asKept?.store ?? false);
  useTitle(t(store ? "shopGoods" : fresh ? "editNew" : "editChange"));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [other, setOther] = useState<Draft | null>(null);
  const [picked, setPicked] = useState(false);
  /** changing one: the changes left here last time are on the page again */
  const [again, setAgain] = useState(false);
  /** the folded part what's wrong is in */
  const [fault, setFault] = useState<Part | null>(null);
  const [saveTrouble, setTrouble] = useState<Trouble | null>(null);
  // (`after`, `from`: a new item written from another, its next option, goes right after it)
  const [sheet, setSheet] = useState<{ kind: "item" | "point" | "rule" | "bulk" | "paste" | "spend" | "code"; at: number | null; after?: number; from?: ItemDraft; post?: boolean } | null>(null);
  // how many orders that stand have each code (as the server read them)
  const [uses, setUses] = useState<Record<string, number>>({});
  const [pending, setPending] = useState<"copy" | "open" | "save" | null>(null);
  const busy = pending !== null;
  const [said, setSaid] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  // 开团三步: a new one is written a step at a time; one put up already (or a draft) is one page, every part of it there
  const guided = fresh;
  const [step, setStep] = useState<Step>(1);
  const saidAt = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (said) saidAt.current?.scrollIntoView({ block: "center" });
    else setFault(null);
  }, [said]);
  // the phone's back button takes a step back, as an app's would: one step in the page's history
  // stands for every step past the first (a sheet over it adds its own, and back closes the sheet)
  const at = useRef(step);
  at.current = step;
  const leavingStep = useRef(false);
  const saving = useRef(false);
  saving.current = busy;
  useEffect(() => {
    if (!guided) return;
    const onBack = () => {
      if (leavingStep.current) {
        leavingStep.current = false;
        return;
      }
      // (still on its step: a sheet over it went)
      if (history.state?.wiz || at.current === 1) return;
      if (saving.current) {
        pushStep({ ...history.state, wiz: true });
        return;
      }
      const to = (at.current - 1) as Step;
      setStep(to);
      setSaid(null);
      scrollTo(0, 0);
      stays();
      if (to > 1) pushStep({ ...history.state, wiz: true });
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  /** To a step: its top, and nothing said about another (past the first, the page's history holds one step for the back button). */
  function go(to: Step) {
    if (at.current === 1 && to > 1 && !history.state?.wiz) pushStep({ ...history.state, wiz: true });
    if (to === 1 && at.current > 1 && history.state?.wiz) {
      leavingStep.current = true;
      history.back();
    }
    setStep(to);
    setSaid(null);
    // (what was said of the step before would sit over this one)
    setToast(null);
    scrollTo(0, 0);
  }

  const home = useMerchant(fresh ? "/my" : null, getMy);
  const source = offerId ?? from;
  const doc = useMerchant(source ? `/my/offers/${source}/doc` : null, () => getMyDoc(source!));
  const trouble = saveTrouble ?? home.trouble ?? doc.trouble;
  const mine = home.page?.shops.find((one) => one.slug === slug);
  const noShop = fresh && home.page && !home.loading && !mine;
  const load = () => {
    setTrouble(null);
    if (fresh) void home.load();
    if (source) void doc.load();
  };
  useEffect(() => {
    if (trouble) return onReturn(load);
  }, [trouble]);

  // Refresh an untouched document, never one the merchant has already started changing.
  const first = useRef<Draft | null>(null);
  const revision = useRef(0);
  /** (nowhere to pick up or bring to yet: that part starts open) */
  const bare = useRef(false);
  const changed = useMemo(() => !fresh && draft !== null && draft !== first.current && wordsOf(draft) !== wordsOf(first.current), [draft]);
  const [conflict, setConflict] = useState<{ current: MyOfferDoc; changes: string[]; open: boolean } | null>(null);
  useLayoutEffect(() => {
    if (offerId) {
      const got = doc.page;
      if (!got || first.current !== draft || sheet) return;
      setShop(got.shop);
      setStatus(got.offer.status);
      setClosedAt(got.offer.closesAt);
      setOpenedAt(got.offer.opensAt ?? null);
      setStore(got.offer.kind === "store");
      setUses(got.uses);
      revision.current = got.revision;
      const now = (first.current = draftFrom(got, false));
      bare.current = now.points.length + now.rules.length === 0;
      const left = savedDraft<KeptChange>(`${offerId}.edit`);
      const mine = left && left.revision === got.revision && Array.isArray(left.draft?.items) ? changesOver(left, now) : null;
      setAgain(mine !== null);
      setDraft(mine ?? now);
      return;
    }
    if (!mine) return;
    setShop({ slug: mine.slug, name: mine.name, kind: mine.kind, status: mine.status, tax: mine.tax });
    const latest = mine.offers.find((offer) => offer.kind === "group");
    setLast(latest ? { id: latest.id, title: latest.title } : null);
    if (draft || (from && !doc.page)) return;
    const before = kept(mine.slug);
    const aside = kept(mine.slug + ".aside");
    if (from && doc.page) {
      if (before && !aside) saveDraft(mine.slug + ".aside", before);
      setOther(aside ?? before);
      setDraft(draftFrom(doc.page, true));
      const url = new URL(location.href);
      url.searchParams.delete("from");
      replaceAddress(url);
    } else {
      setOther(aside);
      setPicked(before !== null);
      setDraft(before ?? blank(nowish()));
    }
  }, [mine, doc.page]);
  // a new one is kept on the phone as it's typed: by the time a change shows, it is kept (a layout
  // effect), so closing the page the moment after loses nothing
  useLayoutEffect(() => {
    if (!draft || !shop) return;
    if (!fresh) {
      if (changed) saveDraft(`${offerId}.edit`, { revision: revision.current, draft } satisfies KeptChange);
      else dropDraft(`${offerId}.edit`);
    } else if (written(draft)) saveDraft(shop.slug, draft);
    else dropDraft(shop.slug);
  }, [draft]);
  /** 不要了: as it was read. */
  function discard() {
    setDraft(first.current);
    setAgain(false);
    setSaid(null);
    setConflict(null);
  }
  // (saved on the way: `send` goes on to where they were going itself)
  const leaving = useLeaving(changed && pending === null, (to) => send(false, undefined, to), () => dropDraft(`${offerId}.edit`));

  async function likeLast() {
    if (!last) return;
    setPending("copy");
    try {
      setDraft(draftFrom(await getMyDoc(last.id), true));
      setPicked(false);
      setSaid(null);
    } catch (e) {
      setToast(whyNot(e, blank(0)));
    }
    setPending(null);
  }
  function restoreOther() {
    if (!other || !shop) return;
    saveDraft(shop.slug, other);
    dropDraft(shop.slug + ".aside");
    setDraft(other);
    setOther(null);
    setPicked(true);
    setSaid(null);
    go(1);
  }

  function startOver() {
    if (shop) dropDraft(shop.slug);
    setDraft(blank(nowish()));
    setPicked(false);
    setSaid(null);
  }

  /** 定时开团: whether its opening time can still be set: a new one, a draft, or one put up and still to open. */
  const mayTime = (now: number): boolean => fresh || status === "draft" || (originalOpen !== null && originalOpen > now);
  /** The time the field starts at when it's turned on: tomorrow at ten, or the next hour when it closes before that. */
  function opensStart(closes: string): string {
    const now = nowish();
    const tomorrow = `${toField(now + DAY).slice(0, 11)}10:00`;
    return (fromField(tomorrow) ?? 0) < (fromField(closes) ?? 0) ? tomorrow : toField(Math.ceil((now + 30 * 60_000) / 3_600_000) * 3_600_000);
  }

  /** What would go: the group buy as the server takes it, or the first thing missing, in the steps' order, with its step. */
  function check(draft: Draft, now: number, open: boolean, current?: MyOfferDoc): { problem: [Step, Key] } | { doc: object } {
    // left as it was read, it goes back exactly as it was (it may have passed)
    const closedAt = current?.offer.closesAt ?? originalClose;
    const openedAt = current ? current.offer.opensAt ?? null : originalOpen;
    const closesAt = closedAt !== null && draft.closes === toField(closedAt) ? closedAt : fromField(draft.closes);
    const ahead = closesAt !== null && (closesAt === closedAt || (closesAt > now && closesAt <= now + OPEN_FOR_MAX_MS));
    const slots = draft.slotsOn ? readSlotPlan(planOf(draft)) : null;
    // 定时开团: none, or a time ahead of now and before it closes (left as it was read, it goes back as it was; one that has opened keeps its own)
    const timed = current ? current.offer.status === "draft" || (openedAt !== null && openedAt > now) : mayTime(now);
    const opensAt = !timed ? openedAt : !draft.opens ? null : openedAt !== null && draft.opens === toField(openedAt) ? openedAt : fromField(draft.opens);
    const opensOk = !timed || !draft.opens || (opensAt !== null && opensAt > now && closesAt !== null && opensAt < closesAt);
    const missing: [Step, Key] | null = draft.items.length === 0 ? [1, "editErrItems"] : !titleOf(draft) ? [1, "editErrTitle"] : !ahead || closesAt === null ? [2, "editErrCloses"] : !opensOk ? [2, "editErrOpens"] : draft.points.length + draft.rules.length === 0 ? [2, "editErrPlaces"] : slots === "bad" ? [2, "editErrSlots"] : null;
    if (missing || closesAt === null || slots === "bad") return { problem: missing ?? [2, "editErrCloses"] };
    if (draft.points.some((point) => !point.name.trim())) return { problem: [2, "editErrPlace"] };
    const doc = {
      title: titleOf(draft),
      note: draft.note,
      closesAt,
      opensAt,
      roster: draft.roster,
      open,
      items: draft.items.map(({ used: _used, sold: _sold, aiKey: _aiKey, ...item }) => item),
      points: draft.points.map(({ used: _used, ...point }) => ({ ...point, name: point.name.trim(), address: point.address.trim(), door: point.door?.trim(), hours: point.hours.trim() })),
      rules: draft.rules.map(({ used: _used, ...rule }) => rule),
      deals: draft.deals,
      slots,
      weekly: draft.weekly ?? null,
      ...(draft.from && { from: draft.from }),
    };
    return { doc };
  }

  /** 下一步: on, once nothing this step (or one before it) needs is missing. */
  function next() {
    if (!draft) return;
    const checked = check(draft, nowish(), true);
    if ("problem" in checked && checked.problem[0] <= step) {
      if (checked.problem[0] !== step) go(checked.problem[0]);
      return setSaid(t(checked.problem[1]));
    }
    go((step + 1) as Step);
  }

  /** Kept, or put up, and on to its page (or `to`); false where it says why not. */
  async function send(open: boolean, current?: MyOfferDoc, to?: string): Promise<false | void> {
    if (!draft || !shop) return false;
    let next = draft;
    const base = first.current;
    if (current && base) {
      const latest = draftFrom(current, false);
      next = replayFields(base, draft, latest);
      next.items = replayParts(base.items, draft.items, latest.items);
      next.points = replayParts(base.points, draft.points, latest.points);
      next.rules = replayParts(base.rules, draft.rules, latest.rules);
    }
    const checked = check(next, nowish(), open, current);
    if ("problem" in checked) {
      if (guided && checked.problem[0] !== step) go(checked.problem[0]);
      setFault(PART_OF[checked.problem[1]] ?? null);
      setSaid(t(checked.problem[1]));
      return false;
    }
    setPending(open ? "open" : "save");
    setSaid(null);
    try {
      const saved = offerId ? await saveMyDoc(offerId, { ...checked.doc, revision: current?.revision ?? revision.current }) : null;
      if (saved) dropDraft(`${offerId}.edit`);
      if (saved && store && status === "draft" && open && saved.offer.status === "open" &&
          saved.items.some((item) => item.price > 0 && (item.stock === null || item.stock - item.sold >= item.least)) && (saved.points.length || saved.rules.length)) {
        setListed(true);
        window.scrollTo(0, 0);
        return;
      }
      const id = saved ? saved.offer.id : (await startOnce(shop.slug, checked.doc)).id;
      if (!offerId) {
        if (other) {
          saveDraft(shop.slug, other);
          dropDraft(shop.slug + ".aside");
        } else dropDraft(shop.slug);
      }
      // (T108: at a shop still waiting for the site's owner there's nothing to send round yet: it's said that it's ready)
      if (waits && open && !to) {
        setListed(true);
        window.scrollTo(0, 0);
        return;
      }
      // 开团三步: put up, its page opens on sending it to the group chats (MyOffer.tsx)
      location.assign(to ?? `${BASE}/my/t/${id}${!offerId && open ? "?new" : ""}`);
    } catch (e) {
      if (e instanceof ApiFail && e.detail.current) {
        setConflict({ current: e.detail.current, changes: e.detail.changes ?? [], open });
        setPending(null);
        return false;
      }
      const why = troubleOf(e);
      if (shutOut(why)) setTrouble(why);
      else {
        const at = e instanceof ApiFail ? STEP_OF[e.code] : undefined;
        if (guided && at && at !== step) go(at);
        if (why === "network" || why === "down" || why === "limit") setToast(whyNot(e, draft));
        else {
          setFault((e instanceof ApiFail && PART_OF[e.code]) || null);
          setSaid(whyNot(e, draft));
        }
      }
      setPending(null);
      return false;
    }
  }

  /** Put a part where the open sheet's part was (or at the end), take it out, or move it; then close the sheet, or follow the part. */
  function put<K extends "items" | "points" | "rules" | "deals">(list: K, one: Draft[K][number] | null, by: -1 | 0 | 1 = 0) {
    if (!draft || !sheet) return;
    const now = [...draft[list]] as Draft[K][number][];
    const at = sheet.at;
    if (by !== 0 && at !== null) {
      [now[at], now[at + by]] = [now[at + by], now[at]];
      setSheet({ ...sheet, at: at + by });
    } else {
      if (one === null) now.splice(at ?? now.length, 1);
      else if (at === null) now.splice(sheet.after === undefined ? now.length : sheet.after + 1, 0, one);
      else now[at] = one;
      setSheet(null);
    }
    setDraft({ ...draft, [list]: now });
    setSaid(null);
  }

  /** The next option copies the good. A different good starts with just the section and selling unit. */
  function keepAndAgain(one: ItemDraft, next: "option" | "good") {
    if (!draft || !sheet) return;
    const now = [...draft.items];
    let at = sheet.at;
    if (at === null) {
      at = sheet.after === undefined ? now.length : sheet.after + 1;
      now.splice(at, 0, one);
    } else now[at] = one;
    setDraft({ ...draft, items: now });
    setSaid(null);
    if (next === "good") {
      setToast(t("itemAdded", { name: one.name }));
      setSheet({ kind: "item", at: null, after: at });
      return;
    }
    const { id: _id, used: _used, sold: _sold, variant: _variant, ...rest } = one;
    setSheet({ kind: "item", at: null, after: at, from: rest });
  }

  const sections = draft ? [...new Set(draft.items.map((item) => item.section).filter(Boolean))] : [];
  const shows = (n: Step) => guided && step === n;
  // the parts, each written once: a new one shows them a step at a time, one put up already on one page
  const titleField = draft && (
    <Field label={t("editTitle")} hint={draft.title.trim() ? undefined : t("editTitleAuto")}>
      <input type="text" name="title" maxLength={TITLE_MAX} autocomplete="off" placeholder={ownTitle(draft) || t("editTitleHint")} value={draft.title} onInput={(event) => setDraft({ ...draft, title: event.currentTarget.value })} />
    </Field>
  );
  const note = draft && (
    <Fold title={t("fdNote")} says={draft.note.trim() || t("fdNoteNone")}>
      <Field said label={t("editNote")} hint={t("editNoteHint")}>
        <textarea name="note" rows={3} maxLength={OFFER_NOTE_MAX} value={draft.note} onInput={(event) => setDraft({ ...draft, note: event.currentTarget.value })} />
      </Field>
    </Fold>
  );
  /** 把接龙搬过来 (T120, PasteSheet.tsx): it comes when it's asked for. */
  const [pasting, setPasting] = useState<typeof import("./PasteSheet") | null>(null);
  const empty = draft !== null && draft.items.length === 0;
  const { coming: pasteComing, get: getPaste } = useSoon(() => import("./PasteSheet"), empty);
  const openPaste = () =>
    getPaste(
      (mod) => {
        setPasting(mod);
        setSheet({ kind: "paste", at: null });
      },
      () => setToast(t("netDown")),
    );
  // a list that's in a group chat already comes over whole: the quickest way to a first shelf, and to a group buy with its times and places
  // (for those who have one: under the way to add a good)
  const pasteWay = draft && draft.items.length === 0 && <StepRow step={{ name: "pasteOpen", line: guided ? "pasteGroupLine" : "pasteOpenLine", icon: <IconCopy />, onClick: openPaste, busy: pasteComing }} />;
  // (one pasted on the 开店 page before there was a shop is put in as soon as there's somewhere to put it: list.ts)
  useEffect(() => {
    if (empty && listWaits()) openPaste();
  }, [empty]);
  const goods = draft && (
    <>
      <Rows
        list={draft.items}
        what={(item) => fullName({ name: item.name, variant: item.variant ?? "" })}
        more={(item) => [priceText(item.price, item.unit), item.compareAt ? t("editRowCompare", { m: money(item.compareAt) }) : "", item.sale && item.sale.until > nowish() ? t("editRowSale", { m: money(item.sale.price) }) : "", item.multi ? multiText(item.multi) : "", item.section, item.stock === null ? "" : t("editRowStock", { n: amountOf(item.unit, nowOf(item.stock, item.sold ?? 0) ?? 0) }), item.daily ? t("dailyEach", { n: amountOf(item.unit, item.daily) }) : "", daysOf(item), item.case == null ? "" : t("editRowCase", { n: qtyText(item.unit, item.case) })].filter(Boolean).join(" · ")}
        photo={(item) => item.photo}
        add={t("editAddItem")}
        full={draft.items.length >= ITEMS_MAX}
        onOpen={(at) => setSheet({ kind: "item", at })}
      />
      {pasteWay}
      {/* every price and how much there is, in one list */}
      {draft.items.length >= 2 && (
        <button type="button" class="btn btn-quiet btn-block" onClick={() => setSheet({ kind: "bulk", at: null })}>
          {t("bulkOpen")}
        </button>
      )}
      {draft.items.length > 0 && draft.items.length < ITEMS_MAX && (
        <button type="button" class="btn btn-quiet btn-block" aria-busy={pasteComing ? "true" : undefined} onClick={openPaste}>
          <IconCopy />
          {t("pasteMore")}
        </button>
      )}
    </>
  );
  const timing = draft && (
    <>
      <Field label={t("ownerCloses")}>
        <input type="datetime-local" name="closes" value={draft.closes} onInput={(event) => setDraft({ ...draft, closes: event.currentTarget.value })} />
      </Field>
      {/* 定时开团: put up now, taking orders from a set time (src/engine/opens.ts); once it has opened, the time stays */}
      {mayTime(nowish()) && (
        <>
          <label class="choice choice-tick">
            <input type="checkbox" name="opens-on" checked={!!draft.opens} onChange={(event) => setDraft({ ...draft, opens: event.currentTarget.checked ? opensStart(draft.closes) : "" })} />
            <span class="tick" aria-hidden="true">
              <IconCheck size={14} />
            </span>
            <span class="choice-what">
              {t("opensSet")}
              <span class="hint">{t("opensSetLine")}</span>
            </span>
          </label>
          {draft.opens && (
            <Field label={t("ownerOpensAt")}>
              <input type="datetime-local" name="opens" value={draft.opens} onInput={(event) => setDraft({ ...draft, opens: event.currentTarget.value })} />
            </Field>
          )}
        </>
      )}
      {!mayTime(nowish()) && originalOpen !== null && <p class="hint">{t("opensOpened", { when: whenText(originalOpen) })}</p>}
      {/* 每周都开 (T154); one that has closed has had its next, or gets it from its own page */}
      {(fresh || status === "draft" || (originalClose ?? 0) > nowish()) && (
        <WeeklyPart weekly={draft.weekly ?? null} onChange={(weekly) => setDraft({ ...draft, weekly })} title={titleOf(draft)} goods={draft.items.map((item) => item.name)} closesAt={fromField(draft.closes)} now={nowish()} />
      )}
    </>
  );
  const places = draft && (
    <>
      <h3 class="field-label">{t("editPoints")}</h3>
      {draft.points.length <= 1 && !draft.points[0]?.id && sheet?.kind !== "point" ? (
        <>
          <PointFields
            typed={draft.points[0] ?? emptyPoint}
            invalid={!!draft.points.length && !draft.points[0].name.trim()}
            setTyped={(point) => {
              const started = point.name.trim() || point.address.trim() || point.door?.trim() || point.hours.trim() || point.area;
              setDraft({ ...draft, points: started ? [point] : [] });
              setSaid(null);
            }}
          />
          {draft.points[0]?.name.trim() && (
            <button type="button" class="btn btn-quiet btn-block" onClick={() => setSheet({ kind: "point", at: null })}>
              <IconPlus size={18} />
              {t("editAddPoint")}
            </button>
          )}
        </>
      ) : (
        <Rows
          list={draft.points}
          what={(point) => point.name}
          more={(point) => [point.hours, point.address, point.door && t("editDoorSet")].filter(Boolean).join(" · ")}
          empty={t("editNoPoints")}
          add={t("editAddPoint")}
          full={draft.points.length >= PLACES_MAX}
          onOpen={(at) => setSheet({ kind: "point", at })}
        />
      )}
      <h3 class="field-label">{t("editRules")}</h3>
      <Rows
        list={draft.rules}
        what={(rule) => (rule.kind === "post" ? `${t("post")} · ${rule.label}` : rule.label)}
        more={(rule) => [rule.min ? t("editRowMin", { m: money(rule.min) }) : "", rule.fee ? t("editRowFee", { m: money(rule.fee) }) : t("editRowNoFee"), rule.freeFrom ? t("editRowFree", { m: money(rule.freeFrom) }) : "", rule.hours].filter(Boolean).join(" · ")}
        empty={t("editNoRules")}
        add={t("editAddRule")}
        full={draft.rules.length >= PLACES_MAX}
        onOpen={(at) => setSheet({ kind: "rule", at })}
      />
      {/* (mailed rather than brought: to a whole address, anywhere the merchant says) */}
      <button type="button" class="btn btn-quiet btn-block" disabled={draft.rules.length >= PLACES_MAX} onClick={() => setSheet({ kind: "rule", at: null, post: true })}>
        <IconPlus size={18} />
        {t("editAddPost")}
      </button>
    </>
  );
  const slots = draft && <SlotsPart on={draft.slotsOn ?? false} plan={planOf(draft)} onChange={(on, plan) => setDraft({ ...draft, slotsOn: on, slotPlan: plan })} />;
  /** 满减 and codes (src/engine/deals.ts) */
  const deals = draft && (
    <>
      <p class="hint">{t("editDealsAbout")}</p>
      <Rows
        list={draft.deals}
        what={(deal) => (deal.kind === "spend" ? spendText(deal) : deal.code)}
        more={(deal) =>
          deal.kind === "spend"
            ? t("editSpend")
            : [codeTerms(deal), deal.min ? t("editDealFrom", { m: money(deal.min) }) : "", deal.uses !== null ? t("editDealUses", { used: uses[deal.code] ?? 0, n: deal.uses }) : t("editDealUsed", { n: uses[deal.code] ?? 0 }), deal.once ? t("editDealOnce") : "", deal.shown ? t("editDealShown") : ""].filter(Boolean).join(" · ")
        }
        empty={t("editNoDeals")}
        add={t("editAddSpend")}
        full={draft.deals.length >= DEALS_MAX}
        onOpen={(at) => setSheet({ kind: at === null ? "spend" : draft.deals[at].kind, at })}
      />
      <button type="button" class="btn btn-quiet btn-block" disabled={draft.deals.length >= DEALS_MAX} onClick={() => setSheet({ kind: "code", at: null })}>
        <IconPlus size={18} />
        {t("editAddCode")}
      </button>
    </>
  );
  const rosterField = draft && (
    <Field said={!guided} label={t("roster")} hint={t("editRosterHint")}>
      <select name="roster" value={draft.roster} onChange={(event) => setDraft({ ...draft, roster: event.currentTarget.value as Roster })}>
        {(["names", "anon", "off"] as const).map((one) => (
          <option key={one} value={one}>
            {t(ROSTER_WORDS[one])}
          </option>
        ))}
      </select>
    </Field>
  );
  if (listed && shop) {
    const link = shopLink(shop.slug);
    // (T108: a shop still waiting for the site's owner has got it ready, and it goes on sale with the shop)
    return (
      <div class="page opened-page">
        <OpenedWhat
          title={!waits ? "firstListed" : store ? "firstShelved" : "firstGrouped"}
          line={waits ? "firstShelvedLine" : "openedNext"}
          steps={
            waits
              ? []
              : [
                  { name: "firstCopy", line: "firstCopyLine", copy: link },
                  { icon: <IconEye />, name: "firstView", line: "firstViewLine", href: `${link}?preview` },
                  { icon: <IconBell />, name: "openedHome", line: "openedHomeLine", href: `${BASE}/my` },
                ]
          }
        />
      </div>
    );
  }
  /** the one thing to do next is under the thumb: always for one still to put up, once something's changed for one that's up */
  const docked = guided || (draft !== null && (status === "draft" || changed));
  const ways = draft && [
    draft.points.length > 0 && t("fdPickAt", { names: draft.points.map((point) => point.name).join(", ") }),
    draft.rules.length > 0 && t("fdBringTo", { names: draft.rules.map((rule) => (rule.kind === "post" ? `${t("post")} ${rule.label}` : rule.label)).join(", ") }),
  ].filter(Boolean).join(" · ");
  return (
    <div inert={guided && busy} class={guided ? "page page-grouped page-with-dock" : docked ? "page page-grouped page-wide page-with-dock" : "page page-grouped page-wide"}>
      <header class="bar">
        {/* (one still to put up has no orders to go back to) */}
        <BackLink or={offerId && !(status ? status === "draft" : asKept?.draft) ? `${BASE}/my/t/${offerId}` : `${BASE}/my/goods`} word="wbOrders" />
      </header>
      <section class="hero">
        <ShopName slug={slug} name={shop?.name ?? asKept?.shop} none={!!trouble || !!noShop} />
        <h1>{store ? t("shopGoods") : t(fresh ? "editNew" : "editChange")}</h1>
      </section>

      <Toast text={toast} />
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={() => void load()} />
      ) : noShop ? (
        <div class="empty">
          <p>{t("editNoShop")}</p>
          <a class="btn btn-quiet" href={`${BASE}/my`}>
            {t("myTitle")}
          </a>
        </div>
      ) : !draft ? (
        <Skeleton />
      ) : (
        <>
          {other && (
            <p class="hint">
              {t("editOtherDraft", { title: other.title.trim() || t("wizNoTitle") })}{" "}
              <button type="button" class="link-btn" onClick={restoreOther}>
                {t("editOtherDraftBack")}
              </button>
            </p>
          )}
          {guided && <StepBar step={step} busy={busy} onGo={go} />}
          {again && changed && <p class="hint">{t("editStillHere")}</p>}

          {/* one put up already (or a draft), on one page: what changes most first, the rest a row each that says what's set in it */}
          {!guided && (
            <div class="beside">
              <div>
              {!store && (
                <section class="panel">
                  <div class="stack">
                    {titleField}
                    {timing}
                  </div>
                </section>
              )}
              <section class="panel">
                <div class="stack">
                  <h2 class="panel-title">{t("wizGoodsStep")}</h2>
                  {goods}
                </div>
              </section>
              </div>
              <div>
              <section class="panel folds">
                <Fold title={t("fdPlaces")} says={ways || t("fdPlacesNone")} open={bare.current} wrong={fault === "places"}>
                  {places}
                </Fold>
                <Fold title={t("editSlots")} says={slotsLine(draft.slotsOn ?? false, planOf(draft))} wrong={fault === "slots"}>
                  {slots}
                </Fold>
                <Fold title={t("editDeals")} says={draft.deals.map((deal) => (deal.kind === "spend" ? spendText(deal) : `${deal.code} ${codeTerms(deal)}`)).join(" · ") || t("editNoDeals")} wrong={fault === "deals"}>
                  {deals}
                </Fold>
                {note}
                {!store && (
                  <Fold title={t("roster")} says={t(ROSTER_WORDS[draft.roster])}>
                    {rosterField}
                  </Fold>
                )}
              </section>
              </div>
            </div>
          )}

          {shows(1) && (
          <>
          {fresh && last && !from && draft.items.length === 0 && (
            <section class="panel">
              <div class="stack">
                <p class="hint">{t("editLikeLastHint")}</p>
                <button type="button" class="btn btn-quiet btn-block" aria-busy={pending === "copy"} disabled={busy} onClick={() => void likeLast()}>
                  {t("editLikeLast", { title: last.title })}
                </button>
              </div>
            </section>
          )}
          {fresh && picked && (
            <p class="hint">
              {t("editPicked")}{" "}
              <button type="button" class="link-btn" onClick={startOver}>
                {t("editStartOver")}
              </button>
            </p>
          )}

          {/* (what it sells first; its name may be left out: the goods' and the day's are taken) */}
          <section class="panel">
            <div class="stack">
              <h2 class="panel-title">{t("wizGoodsStep")}</h2>
              {goods}
            </div>
          </section>
          <section class="panel">
            <div class="stack">
              {titleField}
              {note}
            </div>
          </section>
          </>
          )}

          {shows(2) && (
          <>
          <section class="panel">
            <div class="stack">
              <h2 class="panel-title">{t("wizWhenPanel")}</h2>
              {timing}
              {places}
            </div>
          </section>
          <section class="panel" aria-labelledby="slots-title">
            <div class="stack">
              <h2 class="panel-title" id="slots-title">
                {t("editSlots")}
              </h2>
              {slots}
            </div>
          </section>
          </>
          )}

          {/* 开团三步, the last: one look at what it comes to, each line back to its step */}
          {guided && step === 3 && (
            <section class="panel">
              <div class="stack">
                <h2 class="panel-title">{t("wizCheck")}</h2>
                <ul class="mine">
                  <li>
                    <button type="button" class="row-btn" onClick={() => go(1)}>
                      <span class="mine-what">
                        <strong>{titleOf(draft) || t("wizNoTitle")}</strong>
                        <span class="hint">{t("wizGoods", { n: new Set(draft.items.map((item) => item.name.trim())).size })}</span>
                      </span>
                      <IconNext />
                    </button>
                  </li>
                  <li>
                    <button type="button" class="row-btn" onClick={() => go(2)}>
                      <span class="mine-what">
                        <strong>{[draft.opens && fromField(draft.opens) !== null ? t("wizOpens", { when: whenText(fromField(draft.opens)!) }) : "", fromField(draft.closes) !== null ? t("wizCloses", { when: whenText(fromField(draft.closes)!) }) : t("wizNoCloses"), draft.weekly ? t("weeklyTag") : ""].filter(Boolean).join(" · ")}</strong>
                        <span class="hint">{[draft.points.length && t("wizPoints", { n: draft.points.length }), draft.rules.length && t("wizAreas", { n: draft.rules.length })].filter(Boolean).join(" · ")}</span>
                      </span>
                      <IconNext />
                    </button>
                  </li>
                </ul>
                {draft.points.length > 0 && <PickupReview draft={draft} edit={(at) => setSheet({ kind: "point", at })} />}
              </div>
            </section>
          )}

          {/* 满减 and codes, and who's in: none of it is needed */}
          {shows(3) && (
            <details class="panel wiz-more">
              <summary>{t("wizMore")}</summary>
              <div class="stack">
                {rosterField}
                {deals}
              </div>
            </details>
          )}

          {guided ? (
            <>
              {said && (
                <p class="problem" role="alert" ref={saidAt}>
                  {said}
                </p>
              )}
              {step === 3 && (
                <button type="button" class="btn btn-quiet btn-block" aria-busy={pending === "save"} disabled={busy} onClick={() => void send(false)}>
                  {t("editKeepDraft")}
                </button>
              )}
              {/* the one thing to do next, under the thumb */}
              <div class="dock">
                {step > 1 && (
                  <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => go((step - 1) as Step)}>
                    {t("wizBack")}
                  </button>
                )}
                {step < 3 ? (
                  <button type="button" class={draft.items.length ? "btn btn-primary grow" : "btn btn-quiet grow"} disabled={busy} onClick={next}>
                    {t("wizNext")}
                  </button>
                ) : (
                  <button type="button" class="btn btn-primary grow" aria-busy={pending === "open"} disabled={busy} onClick={() => void send(true)}>
                    {t(!draft.slotsOn && draft.points.some(point => !point.hours.trim()) ? "wizAnyway" : draft.opens ? "editAnnounce" : waits ? "openWhenIn" : "openDraft")}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              {said && (
                <p class="problem" role="alert" ref={saidAt}>
                  {said}
                </p>
              )}
              {conflict && (
                <section class="panel">
                  <div class="stack">
                    <p class="problem" role="alert">
                      {t("editConflict", { fields: [...new Set(conflict.changes.map(changeName))].join(" / ") || t("editSettings") })}
                    </p>
                    <button type="button" class="btn btn-primary btn-block btn-lg" disabled={busy} onClick={() => void send(conflict.open, conflict.current)}>
                      {t("editReplay")}
                    </button>
                  </div>
                </section>
              )}
              {status === "draft" && !conflict && (
                <button type="button" class="btn btn-quiet btn-block" aria-busy={pending === "save"} disabled={busy} onClick={() => void send(false)}>
                  {t("editKeepDraft")}
                </button>
              )}
              {docked && !conflict && (
                <div class="dock">
                  {/* (nothing on it yet: adding something is what the page asks for) */}
                  {status === "draft" ? (
                    <button type="button" class={draft.items.length ? "btn btn-primary grow" : "btn btn-quiet grow"} aria-busy={pending === "open"} disabled={busy} onClick={() => void send(true)}>
                      {t(draft.opens ? "editAnnounce" : waits ? "openWhenIn" : "openDraft")}
                    </button>
                  ) : (
                    <>
                      <button type="button" class="btn btn-quiet" disabled={busy} onClick={discard}>
                        {t("editDiscard")}
                      </button>
                      <button type="button" class="btn btn-primary grow" aria-busy={pending === "save"} disabled={busy} onClick={() => void send(false)}>
                        {t("editSave")}
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {leaving}
          {sheet?.kind === "item" && shop && (
            <ItemSheet
              slug={shop.slug}
              tax={shop.tax}
              kind={shop.kind ?? mine?.kind ?? "other"}
              ai={home.page?.ai}
              cover={mine?.cover}
              daily={store}
              plan={draft.slotsOn ? planOf(draft) : null}
              key={`${sheet.at}:${sheet.after}`}
              item={sheet.at === null ? null : draft.items[sheet.at]}
              from={sheet.from}
              previous={sheet.after !== undefined && !sheet.from ? draft.items[sheet.after] : undefined}
              sections={sections}
              goods={draft.items}
              canUp={sheet.at !== null && sheet.at > 0}
              canDown={sheet.at !== null && sheet.at < draft.items.length - 1}
              onSave={(item) => put("items", item)}
              onAgain={(item) => keepAndAgain(item, "option")}
              onNext={sheet.at === null && draft.items.length + 1 < ITEMS_MAX ? (item) => keepAndAgain(item, "good") : undefined}
              onRemove={() => put("items", null)}
              onMove={(by) => put("items", null, by)}
              onClose={() => setSheet(null)}
            />
          )}
          {sheet?.kind === "paste" && pasting && shop && (
            <pasting.PasteSheet
              slug={shop.slug}
              shop={shop.name}
              kind={shop.kind ?? mine?.kind ?? "other"}
              had={draft.items}
              wants={{ title: !store && !draft.title.trim(), closes: !store && status !== "open", points: draft.points.map((one) => one.name).filter(Boolean), rules: draft.rules.map((one) => one.label) }}
              room={ITEMS_MAX - draft.items.length}
              onAdd={(items, prices, terms, said) => {
                const now = [...draft.items];
                // (a good that's there keeps everything but its price: a sale or a price before it that no longer holds goes, as in 一起改)
                for (const { at, price, compareAt } of prices) {
                  const one = now[at];
                  now[at] = { ...one, price, compareAt: compareAt ?? (one.compareAt != null && one.compareAt > price ? one.compareAt : null), sale: one.sale && one.sale.price < price ? one.sale : null };
                }
                for (const item of items) {
                  // (another size of a good that's there stands by the ones it has)
                  const by = now.map((one) => one.name).lastIndexOf(item.name);
                  now.splice(by < 0 ? now.length : by + 1, 0, item);
                }
                // (a place with no name yet, as the page starts with, makes room for one that has)
                const points = [...draft.points.filter((one) => one.id || one.name.trim() || one.address.trim()), ...terms.points];
                setDraft({
                  ...draft,
                  items: now,
                  title: terms.title ?? draft.title,
                  closes: terms.closesAt === null ? draft.closes : toField(terms.closesAt),
                  points: terms.points.length ? points.slice(0, PLACES_MAX) : draft.points,
                  rules: terms.rules.length ? [...draft.rules, ...terms.rules.map((rule) => ({ kind: "area" as const, hours: "", ...rule }))].slice(0, PLACES_MAX) : draft.rules,
                });
                setSheet(null);
                setSaid(null);
                setToast(said);
              }}
              onClose={() => setSheet(null)}
            />
          )}
          {sheet?.kind === "bulk" && (
            <BulkSheet
              items={draft.items}
              onSave={(items) => {
                setDraft({ ...draft, items });
                setSheet(null);
              }}
              onClose={() => setSheet(null)}
            />
          )}
          {sheet?.kind === "point" && <PointSheet hoursFocus={guided && step === 3} point={sheet.at === null ? null : draft.points[sheet.at]} onSave={(point) => put("points", point)} onRemove={() => put("points", null)} onClose={() => setSheet(null)} />}
          {sheet?.kind === "rule" && <RuleSheet rule={sheet.at === null ? null : draft.rules[sheet.at]} post={sheet.post === true} onSave={(rule) => put("rules", rule)} onRemove={() => put("rules", null)} onClose={() => setSheet(null)} />}
          {sheet?.kind === "spend" && (
            <SpendSheet deal={sheet.at === null ? null : (draft.deals[sheet.at] as SpendDeal)} taken={draft.deals.filter((one, at): one is SpendDeal => one.kind === "spend" && at !== sheet.at).map((one) => one.min)} onSave={(deal) => put("deals", deal)} onRemove={() => put("deals", null)} onClose={() => setSheet(null)} />
          )}
          {sheet?.kind === "code" && (
            <CodeSheet deal={sheet.at === null ? null : (draft.deals[sheet.at] as CodeDeal)} used={sheet.at === null ? 0 : (uses[(draft.deals[sheet.at] as CodeDeal).code] ?? 0)} taken={draft.deals.filter((one, at): one is CodeDeal => one.kind === "code" && at !== sheet.at).map((one) => one.code)} onSave={(deal) => put("deals", deal)} onRemove={() => put("deals", null)} onClose={() => setSheet(null)} />
          )}
        </>
      )}
    </div>
  );
}
