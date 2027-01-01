// What of a year may matter for its tax return (src/app/taxtime.ts; ACC-9), on the year's report: each kind with what it
// is asked about, its lines to tick, and what to have ready. A list to take to the return: no return, and no advice.
import { useEffect, useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { ownNames } from "../../../src/app/names";
import { countIt, fileBy, MEDICAL_FROM, RENTER_TO, rrspBy, rrspFrom, TAX_LINE, type Slip, type TaxGroup, type TaxKind, type TaxTime } from "../../../src/app/taxtime";
import { monthOf } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { amountText, todayHere } from "./common";
import { Chevron, Swatch } from "./glyphs";
import { asWorded, heldName, MerchantName, merchantText } from "./MerchantName";
import { dayText } from "./meters";
import { coverText } from "./MonthCard";
import { parted } from "./sentence";

/** What each kind is called, what it is asked about, and the category whose colour it has. */
export const TAX_NAME: Readonly<Record<TaxKind, Key>> = {
  rent: "taxRent", medical: "taxMedical", childcare: "taxChildcare", tuition: "taxTuition", donations: "taxDonations", rrsp: "taxRrsp", fhsa: "taxFhsa", moving: "taxMoving", dues: "taxDues", interest: "taxInterest", paid: "taxPaid",
};
const WHY: Readonly<Record<TaxKind, Key>> = {
  rent: "taxRentWhy", medical: "taxMedicalWhy", childcare: "taxChildcareWhy", tuition: "taxTuitionWhy", donations: "taxDonationsWhy", rrsp: "taxRrspWhy", fhsa: "taxFhsaWhy", moving: "taxMovingWhy", dues: "taxDuesWhy", interest: "taxInterestWhy", paid: "taxPaidWhy",
};
const COLOUR: Readonly<Record<TaxKind, string>> = {
  rent: "housing", medical: "health", childcare: "family", tuition: "education", donations: "gifts", rrsp: "investing", fhsa: "investing", moving: "transport", dues: "fees", interest: "interest", paid: "taxes",
};
/** These are written on the return whether they help or not. */
const TOLD: ReadonlySet<TaxKind> = new Set(["interest", "paid"]);
const SLIP: Readonly<Record<Slip["slip"], readonly [string | Key, Key]>> = {
  T4: ["T4", "slipPay"], T4E: ["T4E", "slipEi"], "T4A(P)": ["T4A(P)", "slipCpp"], "T4A(OAS)": ["T4A(OAS)", "slipOas"], T5: ["T5", "slipInterest"], T2202: ["T2202", "slipTuition"], T4FHSA: ["T4FHSA", "slipFhsa"],
  rrsp: ["RRSP", "slipRrsp"], donations: ["slipReceipt", "slipDonations"], childcare: ["slipReceipt", "slipChildcare"], landlord: ["BC479", "slipLandlord"],
};
const dollars = (cents: number): string => `$${(cents / 100).toLocaleString("en-CA")}`;
/** So many lines are shown at once. */
const FEW = 12;

const sumText = (group: TaxGroup): string => group.sums.filter((s) => s.amount !== 0).map((s) => amountText(s.amount, s.currency)).join(" + ") || "–";

function Kind({ store, year, group, open, toggle, changed }: { store: Store; year: string; group: TaxGroup; open: boolean; toggle: () => void; changed: () => void }) {
  const id = useId(), { kind, lines, n, offered } = group, today = todayHere(), own = ownNames(store);
  const [every, setEvery] = useState(false);
  const months = new Set(lines.filter((l) => l.counted && l.amount > 0).map((l) => monthOf(l.day))).size;
  const why = [t(WHY[kind], { year, from: dayText(rrspFrom(year), today), to: dayText(rrspBy(year), today) }),
    ...(kind === "rent" && months > 0 ? [t("taxRentMonths", { n: months })] : []),
    ...(kind === "rent" && RENTER_TO[year] ? [t("taxRentTo", { to: dollars(RENTER_TO[year]!) })] : []),
    ...(kind === "medical" ? [MEDICAL_FROM[year] ? t("taxMedicalFrom", { from: dollars(MEDICAL_FROM[year]!) }) : t("taxMedicalOver")] : [])].join(getLang() === "zh" ? "" : " ");
  const shown = every || lines.length <= FEW + 1 ? lines : lines.slice(0, FEW);
  return <li class="spend-item">
    <button type="button" class="share-pick spend-row spend-pick year-line" aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle}>
      <Swatch category={COLOUR[kind]} />
      <span class="spend-name">{t(TAX_NAME[kind])}</span>
      <span class="spend-amount">{sumText(group)}</span>
      <span class="tax-sub facts">{n > 0 && <span>{t("taxCounted", { n })}</span>}{offered > 0 && <span class="tax-look">{t("taxOffered", { n: offered })}</span>}</span>
      <Chevron />
    </button>
    {open && <div class="tax-open" id={id}>
      <p class="hint">{parted(why)}</p>
      <p class="tax-where">{t(kind === "rent" ? "taxForm" : "taxLine", { line: TAX_LINE[kind] })}</p>
      <ul class="tax-lines">
        {shown.map((line) => <li key={line.txn.id}>
          <label class="check tax-check">
            <input type="checkbox" checked={line.counted} onChange={(e) => { if (countIt(store, line, kind, e.currentTarget.checked)) changed(); }} />
            <span class="tax-who"><MerchantName name={line.who} own={own} /></span>
            <span class="tax-amount">{amountText(line.amount, line.currency)}</span>
            {/* (the year goes without saying, but for what went into an RRSP early in the next) */}
            <span class="tax-sub">{dayText(line.day, `${year}-06-30`)}{line.txn.note ? ` · ${heldName(line.txn.note)}` : ""}</span>
          </label>
        </li>)}
      </ul>
      {shown.length < lines.length && <button type="button" class="btn btn-quiet btn-small" onClick={() => setEvery(true)}>{t("taxMore", { n: lines.length - shown.length })}</button>}
    </div>}
  </li>;
}

/**
 * `time`: null where nothing was found (said only when it was asked for: `asked`, from the home). `changed`: a tick was
 * set or taken off. `save`: makes the table.
 */
export function TaxPanel({ store, year, time, open, asked, onOpen, changed, save }: { store: Store; year: string; time: TaxTime | null; open: boolean; asked: boolean; onOpen: (open: boolean) => void; changed: () => void; save: () => void }) {
  const id = useId(), root = useRef<HTMLElement>(null), today = todayHere();
  const [at, setAt] = useState<TaxKind | null>(null);
  useEffect(() => setAt(null), [year]);
  useLayoutEffect(() => { if (asked) requestAnimationFrame(() => root.current?.scrollIntoView({ block: "start" })); }, []);
  if (!time) return asked ? <section class="panel report-whole" ref={root}><h2 class="sub">{t("taxTitle")}</h2><p class="hint">{t("taxNone", { year })}</p></section> : null;
  const { groups, slips, cover } = time, zh = getLang() === "zh";
  const list = (those: TaxGroup[], heading: Key) => those.length > 0 && <>
    <h3 class="tax-head">{t(heading)}</h3>
    <ul class="spend-list">{those.map((g) => <Kind key={g.kind} store={store} year={year} group={g} open={at === g.kind} toggle={() => setAt(at === g.kind ? null : g.kind)} changed={changed} />)}</ul>
  </>;
  return <section class="panel report-whole tax" ref={root} aria-labelledby={`${id}-title`}>
    <h2><button type="button" class="report-fold" aria-expanded={open} aria-controls={id} onClick={() => onOpen(!open)}>
      <span><span id={`${id}-title`}>{t("taxTitle")}</span>{!open && <small>{groups.length ? t("taxFolded", { n: groups.length, kinds: groups.map((g) => t(TAX_NAME[g.kind])).join(zh ? "、" : ", ") }) : t("taxFoldedSlips")}</small>}</span><Chevron />
    </button></h2>
    {open && <div class="tax-body" id={id}>
      <ul class="year-months">
        {([["taxByRrsp", rrspBy(year)], ["taxByApril", fileBy(year)], ["taxByJune", fileBy(year, true)]] as const).map(([what, day]) => <li key={what}>
          <span class={day < today ? "is-none" : undefined}><span>{t(what)}</span><strong>{dayText(day, today)}</strong></span>
        </li>)}
      </ul>
      <p class="hint">{parted(t("taxHint"))}</p>
      {cover && <p class="hint">{parted(coverText(cover))}{parted(t("taxCover"))}</p>}
      {list(groups.filter((g) => !TOLD.has(g.kind)), "taxLower")}
      {list(groups.filter((g) => TOLD.has(g.kind)), "taxTell")}
      {slips.length > 0 && <>
        <h3 class="tax-head">{t("taxSlips")}</h3>
        <p class="hint">{parted(t("taxSlipsWhen"))}</p>
        <ul class="tax-slips">{slips.map(({ slip, from }) => {
          const [name, words] = SLIP[slip], who = from.slice(0, 4).map((one) => (slip === "T5" ? heldName(one) : asWorded(merchantText(one)))).join(zh ? "、" : ", ");
          return <li key={slip}><strong>{name.startsWith("slip") ? t(name as Key) : name}</strong><span>{t(words, { from: from.length > 4 ? t("slipMore", { from: who, n: from.length - 4 }) : who })}</span></li>;
        })}</ul>
      </>}
      {groups.some((g) => g.n > 0) && <button type="button" class="btn btn-quiet tax-save" onClick={save}>{t("taxSave")}</button>}
    </div>}
  </section>;
}
