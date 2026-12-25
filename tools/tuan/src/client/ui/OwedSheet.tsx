// 催付款 (T148): who in a group buy still hasn't paid, how much and how to, written out for its group chat, from the shop's list of
// orders to be paid (MyOrders.tsx) and a group buy's own (MyOffer.tsx). Everybody can be in it instead, with what they want
// and who has paid. A list that keeps its names from buyers starts with only the first character of each. It's copied, and
// pasted by the merchant: nothing is sent from here. The sheet is a script of its own, with its words (i18n-owe.ts).
import { useRef, useState } from "preact/hooks";
import type { ShopCard } from "../../api";
import { BASE } from "../../base";
import { copyText } from "../api";
import { said, t, whenText } from "../i18n";
import "../i18n-owe";
import { lookingAt } from "../look";
import { oweText, payWords, unpaidIn, type Owes } from "./owing";
import { IconCheck, IconCopy, Sheet } from "./common";
import { tick as felt } from "./haptic";

/** One of the shop's lists: `title` "" for its own goods; `quiet`: its names aren't shown to buyers; `whole`: everybody in it is here, so everybody can be written out. */
export interface OwedList {
  id: string;
  title: string;
  quiet: boolean;
  whole: boolean;
  orders: Owes[];
}

/** When each list was last copied, on this phone: so nobody's asked twice in a day without its being seen. */
const KEPT = "tuan.asked";
const KEPT_MAX = 30;
function lastAsked(): Record<string, number> {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEPT) ?? "{}");
    return kept && typeof kept === "object" ? (kept as Record<string, number>) : {};
  } catch {
    return {};
  }
}
function keepAsked(id: string): void {
  try {
    const kept = Object.entries({ ...lastAsked(), [id]: Date.now() }).sort((a, b) => b[1] - a[1]);
    localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries(kept.slice(0, KEPT_MAX))));
  } catch {
    // (only a reminder)
  }
}

const unpaidOf = (list: OwedList): number => unpaidIn(list.orders);

export function OwedSheet({ shop, lists, onClose }: { shop: Pick<ShopCard, "slug" | "name" | "pay" | "pays">; lists: readonly OwedList[]; onClose: () => void }) {
  // (the one with the most to ask first)
  const several = lists.filter(unpaidOf).sort((a, b) => unpaidOf(b) - unpaidOf(a));
  const [id, setId] = useState(several[0]?.id);
  const list = several.find((one) => one.id === id) ?? several[0];
  const [all, setAll] = useState(false);
  const [names, setNames] = useState<boolean | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const [before] = useState(lastAsked);
  const field = useRef<HTMLTextAreaElement>(null);
  if (!list) return null;

  const everyone = all && list.whole;
  const full = names ?? !list.quiet;
  const text = oweText({ shop: shop.name, title: list.title, pay: shop.pay, pays: shop.pays }, list.orders, { unpaid: !everyone, full });
  const change = (to: () => void) => {
    felt();
    setCopied(null);
    to();
  };
  async function copy() {
    const ok = await copyText(text);
    setCopied(ok);
    if (ok && !lookingAt()) keepAsked(list.id);
    if (ok) return;
    field.current?.focus();
    field.current?.select();
  }
  return (
    <Sheet
      title={t("owTitle")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" aria-live="polite" onClick={() => void copy()}>
          {copied ? <IconCheck size={18} /> : <IconCopy size={18} />}
          {t(copied ? "owCopied" : "owCopy")}
        </button>
      }
    >
      <div class="stack">
        {several.length > 1 && (
          <fieldset class="made-ask">
            <legend class="field-label">{t("owWhich")}</legend>
            <div class="made-picks">
              {several.map((one) => (
                <button type="button" key={one.id} class="tab made-pick" aria-pressed={one === list} onClick={() => change(() => (setId(one.id), setNames(null)))}>
                  {one.title ? said(one.title) : t("shopGoods")} {unpaidOf(one)}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {list.whole && (
          <div class="seg" role="group" aria-label={t("owWho")}>
            <button type="button" class="seg-btn" aria-pressed={!everyone} onClick={() => change(() => setAll(false))}>
              {t("owUnpaid", { n: unpaidOf(list) })}
            </button>
            <button type="button" class="seg-btn" aria-pressed={everyone} onClick={() => change(() => setAll(true))}>
              {t("owAll")}
            </button>
          </div>
        )}
        <div class="field">
          <textarea class="owe-text" aria-label={t("owText")} ref={field} readOnly rows={Math.min(14, Math.max(6, text.split("\n").length + 1))} value={text} />
          {copied === false && <p role="alert">{t("owByHand")}</p>}
          {before[list.id] && !copied && <span class="hint">{t("owLast", { when: whenText(before[list.id]) })}</span>}
        </div>
        {!payWords(shop) && (
          <p class="hint">
            {t("owNoPay")}{" "}
            <a class="link-btn" href={`${BASE}/my/shop`}>
              {t("owNoPayGo")}
            </a>
          </p>
        )}
        <fieldset class="made-ask">
          <legend class="field-label">{t("owNames")}</legend>
          <div class="made-picks">
            {([true, false] as const).map((one) => (
              <button type="button" key={String(one)} class="tab made-pick" aria-pressed={full === one} onClick={() => change(() => setNames(one))}>
                {t(one ? "owNamesFull" : "owNamesFirst")}
              </button>
            ))}
          </div>
          {list.quiet && !full && <p class="hint">{t("owNamesWhy")}</p>}
        </fieldset>
      </div>
    </Sheet>
  );
}
