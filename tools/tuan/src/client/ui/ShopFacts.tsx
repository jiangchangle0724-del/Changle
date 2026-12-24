// The ways to pay and permits, shared by shop settings and the application.
import { Fragment } from "preact";
import { useState } from "preact/hooks";
import type { ShopKind } from "../../engine/types";
import type { ShopCard } from "../../api";
import { NO_PAY, PAY_WAYS, readPayWays, type PayWays } from "../../engine/pay";
import { NO_TAX, type ShopTax } from "../../engine/tax";
import { PERMIT_GROUPS, permitChoices, readPermits, type Permit } from "../../engine/permits";
import { booksFirst } from "../../engine/shop";
import { cleanLine } from "../../engine/text";
import { cents } from "../cents";
import { t } from "../i18n";
import { IconCheck, IconNext, payLabels, permitLabels } from "./common";

export interface Facts {
  pay: string;
  pays: Omit<PayWays, "cardFee"> & { cardFee: string };
  permit: string;
  permits: Permit[];
  vouch: boolean;
}

export function factsOf({ pay = "", pays = NO_PAY, permit = "", permits }: Partial<ShopCard> = {}): Facts {
  return {
    pay,
    pays: { ...pays, cardFee: pays.cardFee ? String(pays.cardFee / 100) : "" },
    permit,
    permits: permits?.kinds ?? [],
    vouch: false,
  };
}

/** Like dollars and cents, a percent here has at most two decimal places. */
export function paymentOf({ pays }: Facts) {
  const fee = pays.ways.includes("card") ? pays.cardFee.trim() : "";
  const cardFee = fee ? cents(fee) : 0;
  if (cardFee === null || fee.includes("$")) return "bad";
  return readPayWays({ ...pays, cardFee });
}

export const payProblem = (error: "payemail" | "bad") => error === "payemail" ? t("shopErrPayEmail") : `${t("shopPayCardFee")} 0–10%`;

// Only the server dates a change. Here we check whether it needs the statement.
export function needsVouch(typed: Facts, saved?: ShopCard) {
  return readPermits(typed.permits, cleanLine(typed.permit, 200) ?? "", saved ?? { permit: "" }, false, 0) === "vouch";
}

type Props = { typed: Facts; onChange: (more: Partial<Facts>) => void };

export function PublicTag() {
  // (a space before it, not a margin: where it goes to a line of its own, it starts where the words do)
  return <>{" "}<span class="apply-tag">{t("applyVisible")}</span></>;
}

export function PayFields({ typed, onChange, applying }: Props & { applying?: boolean }) {
  const { pays } = typed;
  const set = (more: Partial<Facts["pays"]>) => onChange({ pays: { ...pays, ...more } });
  return (
    <div class="field" role="group" aria-label={t("shopPayWays")}>
      <span class="field-label">{t("shopPayWays")}</span>
      {PAY_WAYS.map((way) => {
        const on = pays.ways.includes(way);
        return (
          <Fragment key={way}>
            <label class="choice choice-tick">
              <input type="checkbox" name={`pay-${way}`} checked={on} onChange={() => set({ ways: on ? pays.ways.filter((one) => one !== way) : [...pays.ways, way] })} />
              <span class="tick" aria-hidden="true">
                <IconCheck size={14} />
              </span>
              <span class="choice-what">{t(payLabels[way])}</span>
            </label>
            {on && way === "etransfer" && (
              <label class="field">
                <span class="field-label">{t("shopPayEmail")} {applying && <PublicTag />}</span>
                <input type="email" name="pay-email" required autocomplete="off" value={pays.email} onInput={(event) => set({ email: event.currentTarget.value })} />
              </label>
            )}
            {on && way === "card" && (
              <label class="field">
                <span class="field-label">{t("shopPayCardFee")} {applying && <PublicTag />}</span>
                <input type="text" name="card-fee" inputMode="decimal" autocomplete="off" placeholder="0–10" value={pays.cardFee} onInput={(event) => set({ cardFee: event.currentTarget.value })} />
                <span class="hint">{t("shopPayCardFeeHint")}</span>
              </label>
            )}
          </Fragment>
        );
      })}
      {/* 税和小费 (T73): in the shop's settings, once it's open */}
      {!applying && <TaxFields tax={pays.tax ?? NO_TAX} onTax={(tax) => set({ tax })} />}
      <label class="field">
        <span class="field-label">{t("shopPayNote")} {applying && <PublicTag />}</span>
        <textarea name="pay" rows={2} maxLength={600} value={typed.pay} onInput={(event) => onChange({ pay: event.currentTarget.value })} />
        <span class="hint">{t("shopPayNoteHint")}</span>
      </label>
    </div>
  );
}

/**
 * 税和小费 (T73, src/engine/tax.ts): GST and PST, each with its number if the shop wants it on orders, and tips.
 * Prices stay as they are; the taxes come at checkout. Which goods charge which is set in the group buy's editor.
 */
function TaxFields({ tax, onTax }: { tax: ShopTax; onTax: (tax: ShopTax) => void }) {
  const tick = (name: string, on: boolean, words: string, change: (on: boolean) => void) => (
    <label class="choice choice-tick">
      <input type="checkbox" name={name} checked={on} onChange={() => change(!on)} />
      <span class="tick" aria-hidden="true">
        <IconCheck size={14} />
      </span>
      <span class="choice-what">{words}</span>
    </label>
  );
  return (
    <div class="field" role="group" aria-label={t("shopTaxTitle")}>
      <span class="field-label">{t("shopTaxTitle")}</span>
      {tick("tax-gst", tax.gst, t("shopTaxGst"), (on) => onTax({ ...tax, gst: on }))}
      {tax.gst && (
        <label class="field">
          <span class="field-label">{t("shopTaxGstNo")}</span>
          <input type="text" name="gst-no" autocomplete="off" maxLength={24} placeholder="123456789RT0001" value={tax.gstNo} onInput={(event) => onTax({ ...tax, gstNo: event.currentTarget.value })} />
        </label>
      )}
      {tick("tax-pst", tax.pst, t("shopTaxPst"), (on) => onTax({ ...tax, pst: on }))}
      {tax.pst && (
        <label class="field">
          <span class="field-label">{t("shopTaxPstNo")}</span>
          <input type="text" name="pst-no" autocomplete="off" maxLength={24} placeholder="PST-1234-5678" value={tax.pstNo} onInput={(event) => onTax({ ...tax, pstNo: event.currentTarget.value })} />
        </label>
      )}
      {tick("tax-tips", tax.tips, t("shopTaxTips"), (on) => onTax({ ...tax, tips: on }))}
      <span class="hint">{t("shopTaxHint")}</span>
    </div>
  );
}

const headings = { food: "permitGroupFood", farm: "permitGroupFarm", other: "permitGroupOther" } as const;

function PermitChoices({ kind, typed, onChange }: Props & { kind?: ShopKind }) {
  const [expanded, setExpanded] = useState(false);
  const { permits } = typed;
  function options(kinds: readonly Permit[]) {
    return (
      <div class="cust-tag-row permit-options">
        {kinds.map(permit => {
          const on = permits.includes(permit);
          const toggle = () => onChange({ permits: on ? permits.filter(one => one !== permit) : [...permits, permit], vouch: false });
          return <button type="button" key={permit} class="tab" aria-pressed={on} onClick={toggle}>{t(permitLabels[permit])}</button>;
        })}
      </div>
    );
  }
  if (!kind) return (
    <>
      {(Object.keys(headings) as (keyof typeof headings)[]).map(group => (
        <div key={group} class="field">
          <strong class="hint">{t(headings[group])}</strong>
          {options(PERMIT_GROUPS[group])}
        </div>
      ))}
    </>
  );
  const { group, visible, more } = permitChoices(kind, permits);
  // Keep the focused buttons in place during multi-selection. When collapsed,
  // selections outside the primary group stay alongside the primary choices.
  const all = permitChoices(kind, []);
  return (
    <>
      <div class="field-label">
        <strong>{t(group === "food" ? "applyFoodPermits" : group === "farm" ? "applyFarmPermits" : "applyPermits")}</strong>
        <PublicTag />
      </div>
      <span class="hint">{t("shopPermitsHint")}</span>
      {options(expanded ? all.visible : visible)}
      {(expanded || more.length > 0) && (
        <button class="link-btn permit-more" type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {t("applyOtherPermits", { n: more.length })}<IconNext />
        </button>
      )}
      {expanded && <div class="permit-extra">{options(all.more)}</div>}
    </>
  );
}

export function PermitFields({ typed, onChange, required, foodHint, kind }: Props & { required: boolean; foodHint?: boolean; kind?: ShopKind }) {
  // (in the asking there's the declaration to tick as well: this one comes once there's something to vouch for)
  const vouching = !kind || typed.vouch || typed.permits.length > 0 || typed.permit.trim() !== "";
  return (
    <div class="field" role="group" aria-label={t("shopPermitField")}>
      {!kind && <>
        <span class="field-label">{t("shopPermits")}</span>
        <span class="hint">{t("shopPermitsHint")}</span>
      </>}
      <PermitChoices kind={kind} typed={typed} onChange={onChange} />
      <label class="field">
        <span class="field-label">{t("shopPermitNumbers")} {kind && <PublicTag />}</span>
        <input type="text" name="permit" maxLength={200} autocomplete="off" value={typed.permit} onInput={(event) => onChange({ permit: event.currentTarget.value, vouch: false })} />
        <span class="hint">{t(kind && booksFirst(kind) ? "shopPermitNumbersPlace" : "shopPermitNumbersHint")}</span>
        {foodHint && <span class="hint">{t("shopPermitHint")}</span>}
        {/* (勋章 T75: what a health permit with its number earns the shop; a hall hasn't got one to show off, unless it serves food) */}
        {(kind !== "play" || typed.permits.includes("health")) && <span class="hint">{t("shopPermitBadge")}</span>}
      </label>
      {vouching && <label class="choice choice-tick permit-vouch">
        <input type="checkbox" name="vouch" checked={typed.vouch} required={required} onChange={(event) => onChange({ vouch: event.currentTarget.checked })} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="choice-what">{t("shopVouch")}</span>
      </label>}
    </div>
  );
}
