// The ways to pay and permits, shared by shop settings and the application.
import { Fragment } from "preact";
import type { ShopCard } from "../../api";
import { NO_PAY, PAY_WAYS, readPayWays, type PayWays } from "../../engine/pay";
import { PERMIT_GROUPS, readPermits, type Permit } from "../../engine/permits";
import { cleanLine } from "../../engine/text";
import { t } from "../i18n";
import { IconCheck, payLabels, permitLabels } from "./common";
import { cents } from "./Editor";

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

export function PayFields({ typed, onChange }: Props) {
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
                <span class="field-label">{t("shopPayEmail")}</span>
                <input type="email" name="pay-email" required autocomplete="off" value={pays.email} onInput={(event) => set({ email: event.currentTarget.value })} />
              </label>
            )}
            {on && way === "card" && (
              <label class="field">
                <span class="field-label">{t("shopPayCardFee")}</span>
                <input type="text" name="card-fee" inputMode="decimal" autocomplete="off" placeholder="0–10" value={pays.cardFee} onInput={(event) => set({ cardFee: event.currentTarget.value })} />
                <span class="hint">{t("shopPayCardFeeHint")}</span>
              </label>
            )}
          </Fragment>
        );
      })}
      <label class="field">
        <span class="field-label">{t("shopPayNote")}</span>
        <textarea name="pay" rows={2} maxLength={600} value={typed.pay} onInput={(event) => onChange({ pay: event.currentTarget.value })} />
        <span class="hint">{t("shopPayNoteHint")}</span>
      </label>
    </div>
  );
}

const headings = { food: "permitGroupFood", farm: "permitGroupFarm", other: "permitGroupOther" } as const;

export function PermitFields({ typed, onChange, required, foodHint }: Props & { required: boolean; foodHint?: boolean }) {
  const { permits } = typed;
  return (
    <div class="field" role="group" aria-label={t("shopPermitField")}>
      <span class="field-label">{t("shopPermits")}</span>
      <span class="hint">{t("shopPermitsHint")}</span>
      {(Object.keys(headings) as (keyof typeof headings)[]).map((group) => (
        <div key={group} class="field">
          <strong class="hint">{t(headings[group])}</strong>
          <div class="cust-tag-row permit-options">
            {PERMIT_GROUPS[group].map((kind) => {
              const on = permits.includes(kind);
              const toggle = () => onChange({ permits: on ? permits.filter((one) => one !== kind) : [...permits, kind], vouch: false });
              return (
                <button type="button" key={kind} class="tab" aria-pressed={on} onClick={toggle}>
                  {t(permitLabels[kind])}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <label class="field">
        <span class="field-label">{t("shopPermitNumbers")}</span>
        <input type="text" name="permit" maxLength={200} autocomplete="off" value={typed.permit} onInput={(event) => onChange({ permit: event.currentTarget.value, vouch: false })} />
        <span class="hint">{t("shopPermitNumbersHint")}</span>
        {foodHint && <span class="hint">{t("shopPermitHint")}</span>}
      </label>
      <label class="choice choice-tick">
        <input type="checkbox" name="vouch" checked={typed.vouch} required={required} onChange={(event) => onChange({ vouch: event.currentTarget.checked })} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="choice-what">{t("shopVouch")}</span>
      </label>
    </div>
  );
}
