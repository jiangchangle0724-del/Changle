// 送礼物 (T158) at checkout: who it's for, what the card says and the paper it comes in, and whether they choose when and where
// themselves (by a link: ui/Present.tsx) or its giver does. A script of its own with its words, fetched once somebody says
// it's a gift (Offer.tsx).
import "../i18n-present";
import { useEffect, useRef } from "preact/hooks";
import { CARDS, PRESENT_NAME, PRESENT_WORDS, readTo, WRAPS, type PresentRefusal, type Wrap } from "../../engine/present";
import { getLang, t, type Key } from "../i18n";
import { brandStyle, IconCheck, money } from "./common";
import { GiftBox } from "./GiftBox";
import { StepTitle } from "./SlotPicker";

/** A gift as it's being filled in. `ask`: they choose when and where; `door`: they may have it brought, the giver paying. */
export interface Gift {
  name: string;
  words: string;
  wrap: Wrap;
  phone: string;
  ask: boolean;
  door: boolean;
}
/** What's wrong with it as it stands, or null. */
export function giftTrouble(gift: Gift): PresentRefusal | null {
  const read = readTo({ ...gift, phone: gift.ask ? "" : gift.phone });
  return read.ok ? null : read.error;
}
export const NEW_GIFT: Gift = { name: "", words: "", wrap: WRAPS[0], phone: "", ask: true, door: true };

const WRAP_WORDS: Record<Wrap, Key> = { coral: "gfWrapCoral", amber: "gfWrapAmber", rose: "gfWrapRose", jade: "gfWrapJade", violet: "gfWrapViolet" };

/** `brought`: cents the dearest way to their door comes to, or null where it isn't brought at all. */
export function GiftPart({ gift, brought, problem, onChange }: { gift: Gift; brought: number | null; problem: PresentRefusal | null; onChange: (change: Partial<Gift>) => void }) {
  const lang = getLang();
  const name = useRef<HTMLInputElement>(null);
  // (just asked for: ready to type in, where a keyboard doesn't come up over the page for it)
  useEffect(() => {
    if (!gift.name && matchMedia("(hover: hover) and (pointer: fine)").matches) name.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section class="checkout-part" aria-labelledby="gift-title">
      <div class="gift-head">
        <StepTitle id="gift-title" done={!!gift.name.trim()}>
          {t("gfWho")}
        </StepTitle>
        <GiftBox wrap={gift.wrap} small />
      </div>
      <label class="field">
        <span class="field-label">{t("gfName")}</span>
        <input ref={name} type="text" name="gift-to" maxLength={PRESENT_NAME} autocomplete="off" placeholder={t("gfNamePlaceholder")} value={gift.name} aria-invalid={problem === "to" ? "true" : undefined} onInput={(event) => onChange({ name: event.currentTarget.value })} />
        {problem === "to" && <span class="problem">{t("gfNeedTo")}</span>}
      </label>
      <div class="field">
        <label class="field">
          <span class="field-label">{t("gfCard")}</span>
          <textarea name="gift-card" rows={2} maxLength={PRESENT_WORDS} placeholder={t("gfCardPlaceholder")} value={gift.words} aria-invalid={problem === "cardlink" ? "true" : undefined} onInput={(event) => onChange({ words: event.currentTarget.value })} />
          {problem === "cardlink" && <span class="problem">{t("gfNoLinks")}</span>}
        </label>
        <div class="gift-lines" role="group" aria-label={t("gfCardReady")} data-scroll-row="gift-lines">
          {CARDS.map((card) => (
            <button type="button" key={card.en} class="tab" aria-pressed={gift.words === card.zh || gift.words === card.en} onClick={() => onChange({ words: gift.words === card[lang] ? "" : card[lang] })}>
              {card[lang]}
            </button>
          ))}
        </div>
      </div>
      <div class="field" role="radiogroup" aria-label={t("gfWrap")}>
        <span class="field-label">{t("gfWrap")}</span>
        <div class="swatches">
          {WRAPS.map((wrap) => (
            <label key={wrap} class={gift.wrap === wrap ? "swatch swatch-on" : "swatch"} style={brandStyle(wrap)}>
              <input type="radio" name="gift-wrap" aria-label={t(WRAP_WORDS[wrap])} checked={gift.wrap === wrap} onChange={() => onChange({ wrap })} />
              {gift.wrap === wrap && <IconCheck size={18} />}
            </label>
          ))}
        </div>
      </div>
      <div class="field">
        <span class="field-label">{t("gfWays")}</span>
        <div class="seg" role="group" aria-label={t("gfWays")}>
          <button type="button" class="seg-btn" aria-pressed={gift.ask} onClick={() => onChange({ ask: true })}>
            {t("gfAsk")}
          </button>
          <button type="button" class="seg-btn" aria-pressed={!gift.ask} onClick={() => onChange({ ask: false })}>
            {t("gfSelf")}
          </button>
        </div>
        <p class="hint">{t(gift.ask ? "gfAskHint" : "gfSelfHint")}</p>
      </div>
      {gift.ask && brought !== null && (
        <label class="choice choice-tick">
          <input type="checkbox" name="gift-door" checked={gift.door} onChange={(event) => onChange({ door: event.currentTarget.checked })} />
          <span class="tick" aria-hidden="true">
            <IconCheck size={14} />
          </span>
          <span class="choice-what">
            <strong>{t("gfDoor")}</strong>
            {brought > 0 && <span class="hint">{t("gfDoorMost", { m: money(brought) })}</span>}
          </span>
        </label>
      )}
      {!gift.ask && (
        <label class="field">
          <span class="field-label">{t("gfPhone")}</span>
          <input type="tel" name="gift-phone" inputMode="tel" maxLength={24} autocomplete="off" value={gift.phone} aria-invalid={problem === "tophone" ? "true" : undefined} onInput={(event) => onChange({ phone: event.currentTarget.value })} />
          <span class={problem === "tophone" ? "problem" : "hint"}>{t(problem === "tophone" ? "gfNeedPhone" : "gfPhoneHint")}</span>
        </label>
      )}
    </section>
  );
}
