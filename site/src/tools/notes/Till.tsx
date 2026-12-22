import { useEffect, useRef } from "react";
import { Sheet } from "../../components/Sheet";
import type { Lang } from "../../i18n";
import { haptic, sfx } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { convert, type Code, type Rates } from "../money";
import { Roll } from "../Roll";
import { bill, TAXES, TIPS, type Extras } from "./extras";
import { money, nameOf } from "./words";

const TAX_WORDS = { 0: { zh: "不加税", en: "No tax" }, 5: { zh: "餐馆 5%", en: "Meal 5%" }, 12: { zh: "买东西 12%", en: "Goods 12%" } } as const;

/** 税和小费: what a price tag here comes to at the till, as the receipt you'd get. */
export function TillSheet({ open, onClose, lang, price, extras, onChange, also, rates }: { open: boolean; onClose: () => void; lang: Lang; price: number; extras: Extras; onChange: (e: Extras) => void; also: Code; rates: Rates | null }) {
  const zh = lang === "zh";
  // opened the first time with nothing chosen: the usual shop's tax is already on
  const began = useRef(false);
  useEffect(() => {
    if (!open || began.current) return;
    began.current = true;
    if (!extras.tax && !extras.tip) onChange({ tax: 12, tip: 0 });
  }, [open, extras, onChange]);
  const b = bill(price, extras);
  const other = rates ? convert(rates, b.total, "CAD", also) : NaN;
  const set = (e: Partial<Extras>) => {
    onChange({ ...extras, ...e });
    haptic(8);
    sfx.tap();
  };
  const row = (name: string, v: number) => (
    <div className="till-row">
      <span>{name}</span>
      <Roll text={money(v, "CAD")} />
    </div>
  );
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "税和小费" : "Tax and tip"}>
      <div className="till">
        <div className="till-lift">
          <div className="till-paper">
            {row(zh ? "标价" : "Price", b.price)}
            {extras.tax > 0 && row(zh ? `税 ${extras.tax}%` : `Tax ${extras.tax}%`, b.tax)}
            {extras.tip > 0 && row(zh ? `小费 ${extras.tip}%` : `Tip ${extras.tip}%`, b.tip)}
            <div className="till-row till-total">
              <span>{zh ? "实付" : "You pay"}</span>
              <span>
                <Roll text={money(b.total, "CAD")} /> <small>{zh ? nameOf("CAD", lang) : "CAD"}</small>
              </span>
            </div>
            {Number.isFinite(other) && (
              <p className="till-also tabular">
                = {money(other, also)} {zh ? nameOf(also, lang) : also}
              </p>
            )}
          </div>
        </div>
        <div className="till-pick" role="group" aria-label={zh ? "税" : "Tax"}>
          {TAXES.map((t) => (
            <button key={t} type="button" className="day-chip" aria-pressed={extras.tax === t} onClick={() => set({ tax: t })}>
              {TAX_WORDS[t][lang]}
              <Tick />
            </button>
          ))}
        </div>
        <div className="till-pick" role="group" aria-label={zh ? "小费" : "Tip"}>
          {TIPS.map((t) => (
            <button key={t} type="button" className="day-chip" aria-pressed={extras.tip === t} onClick={() => set({ tip: t })}>
              {t ? `${zh ? "小费 " : "Tip "}${t}%` : zh ? "不给小费" : "No tip"}
              <Tick />
            </button>
          ))}
        </div>
        <p className="till-note">
          {zh
            ? "按 BC 省算：买东西一般是 5% GST 加 7% PST，餐馆的饭菜只收 5% GST，酒另算。小费按税前的价钱算。"
            : "For British Columbia: most goods carry 5% GST and 7% PST. Restaurant meals carry the 5% only, and liquor has a rate of its own. The tip is worked out before tax."}
        </p>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onClose}>
          {zh ? "按这个换算" : "Convert this"}
        </button>
      </div>
    </Sheet>
  );
}
