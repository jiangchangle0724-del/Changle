// 要备的货 (T152, src/engine/prep.ts): what the orders still to be handed over need, a day at a time: how much of each thing,
// ticked off as it's made; the 套餐 to put together; and what people asked for. A tick remembers how much there was, so
// what's ordered after it says so rather than being missed. Kept on this phone alone. A script of its own, with its words
// (i18n-prep.ts).
import "../i18n-prep";
import { useState } from "preact/hooks";
import type { MyShop } from "../../api";
import type { DeskOrder } from "../../engine/desk";
import { mealText } from "../../engine/meal";
import { prepOf, readiness, type PrepBatch, type PrepDone, type PrepThing } from "../../engine/prep";
import { quantity } from "../../engine/types";
import { amountOf, said, t } from "../i18n";
import { lookingAt } from "../look";
import { CopyButton, IconCheck, Sheet } from "./common";
import { tick as felt } from "./haptic";
import { PrintButton } from "./Paper";
import { dayWords } from "./PrepDoor";

const KEPT = "tuan.prep";
/** Ticks of so many batches are kept, the latest touched. */
const KEPT_MAX = 40;
type Kept = Record<string, { at: number; done: PrepDone }>;
function readKept(): Kept {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEPT) ?? "{}");
    return kept && typeof kept === "object" && !Array.isArray(kept) ? (kept as Kept) : {};
  } catch {
    return {};
  }
}
function keep(key: string, done: PrepDone): void {
  if (lookingAt()) return;
  try {
    const all = Object.entries({ ...readKept(), [key]: { at: Date.now(), done } }).sort((a, b) => b[1].at - a[1].at);
    localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries(all.slice(0, KEPT_MAX))));
  } catch {
    // (nowhere to keep them: they stand while the sheet's open)
  }
}

/** So much of it, as it's said: "12 袋"; "×12" of what only a 套餐 names, with no unit. */
const muchOf = ({ unit }: Pick<PrepThing, "unit">, qty: number): string => (unit ? amountOf(unit, qty) : `×${quantity("each", qty)}`);
const whoOf = (order: DeskOrder): string => said(order.name) || (order.tail ? `···· ${order.tail}` : "");

export function PrepSheet({ shop, batches, lists, counted, now, onClose }: { shop: Pick<MyShop, "slug" | "name">; batches: readonly PrepBatch[]; lists: Readonly<Record<string, string>>; counted: number | null; now: number; onClose: () => void }) {
  const [key, setKey] = useState(batches[0].key);
  const batch = batches.find((one) => one.key === key) ?? batches[0];
  const at = `${shop.slug}/${batch.key}`;
  const [kept, setKept] = useState(readKept);
  const done = kept[at]?.done ?? {};
  const { things, meals, asked } = prepOf(batch.orders);
  const nameOf = (one: PrepBatch): string => (one.day ? dayWords(one.day, now) : one.offerId ? said(lists[one.offerId] ?? "") || t("shopGoods") : t("ppLate"));
  const unsure = batch.orders.filter((order) => order.status === "new").length;
  const ready = things.filter((thing) => readiness(done, thing)?.ready).length;
  const toggle = (thing: PrepThing) => {
    felt();
    const { [thing.key]: _, ...rest } = done;
    const next = readiness(done, thing)?.ready ? rest : { ...rest, [thing.key]: thing.qty };
    setKept((was) => ({ ...was, [at]: { at: Date.now(), done: next } }));
    keep(at, next);
  };
  const inSets = (thing: PrepThing): string => (!thing.inMeals ? "" : thing.inMeals === thing.qty ? t("ppOnlySets") : t("ppInSets", { m: muchOf(thing, thing.inMeals) }));
  const text = [
    t("ppHead", { shop: shop.name, when: nameOf(batch), n: batch.orders.length }),
    ...things.map((thing) => [`${said(thing.name)} ${muchOf(thing, thing.qty)}`, inSets(thing)].filter(Boolean).join(" · ")),
    ...(meals.length ? ["", t("ppSets"), ...meals.map((one) => `${said(one.name)} ${amountOf(one.unit, one.qty)}: ${mealText(one.meal)}`)] : []),
    ...(asked.length ? ["", t("ppAsked"), ...asked.map((order) => t("ppNote", { seq: order.seq, name: whoOf(order), note: order.note!.replace(/\s*\n\s*/g, " ") }))] : []),
  ].join("\n");
  return (
    <Sheet
      title={t("ppTitle")}
      onClose={onClose}
      footer={
        <div class="row">
          <div class="grow">
            <CopyButton class="btn btn-quiet btn-block" text={text} label={t("ppCopy")} />
          </div>
          <PrintButton
            block
            of={() => ({
              title: `${t("ppTitle")} · ${nameOf(batch)}`,
              line: `${shop.name} · ${t("placeOrders", { n: batch.orders.length })}`,
              parts: [
                { ticks: true, rows: things.map((thing) => ({ key: thing.key, what: thing.name, more: inSets(thing), much: muchOf(thing, thing.qty) })) },
                { title: t("ppSets"), rows: meals.map((one, n) => ({ key: String(n), what: one.name, more: mealText(one.meal), much: amountOf(one.unit, one.qty) })) },
                { title: t("ppAsked"), rows: asked.map((order) => ({ key: order.code, what: `#${order.seq} ${whoOf(order)}`, more: order.note })) },
              ],
            })}
          />
        </div>
      }
    >
      <div class="stack">
        {batches.length > 1 && (
          <fieldset class="made-ask">
            <legend class="hidden-words">{t("ppWhich")}</legend>
            <div class="made-picks">
              {batches.map((one) => (
                <button type="button" key={one.key} class="tab made-pick" aria-pressed={one === batch} onClick={() => (felt(), setKey(one.key))}>
                  {nameOf(one)} <span class="wb-view-n">{one.orders.length}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <p class="prep-top" aria-live="polite">
          <strong>{ready === things.length ? t("ppAll") : t("ppCount", { n: ready, of: things.length })}</strong>
          <span class="hint">{unsure > 0 ? t("ppUnsure", { n: unsure }) : t("ppKept")}</span>
        </p>
        <ul>
          {things.map((thing) => {
            const stands = readiness(done, thing);
            const sets = inSets(thing);
            return (
              <li key={thing.key}>
                <button type="button" class="prep-thing" aria-pressed={!!stands?.ready} onClick={() => toggle(thing)}>
                  <span class="tick" aria-hidden="true">
                    <IconCheck size={16} />
                  </span>
                  <span class="prep-what">
                    <strong>{thing.name}</strong>
                    {stands && stands.more > 0 ? <span class="prep-more">{t("ppMore", { m: muchOf(thing, stands.more) })}</span> : sets && <span class="hint">{sets}</span>}
                  </span>
                  <span class="prep-n">{muchOf(thing, thing.qty)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {meals.length > 0 && (
          <section class="prep-part">
            <h3>{t("ppSets")}</h3>
            <ul>
              {meals.map((one) => (
                <li key={`${one.name} ${mealText(one.meal)}`} class="prep-set">
                  <span class="prep-what">
                    <strong>{one.name}</strong>
                    <span class="hint">{mealText(one.meal)}</span>
                  </span>
                  <span class="prep-n">{amountOf(one.unit, one.qty)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {asked.length > 0 && (
          <section class="prep-part">
            <h3>{t("ppAsked")}</h3>
            <ul>
              {asked.map((order) => (
                <li key={order.code} class="prep-asked">
                  <span class="hint">
                    #{order.seq} {whoOf(order)}
                  </span>
                  <span class="lines">{order.note}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {counted !== null && <p class="hint">{t("ppRecent", { n: counted })}</p>}
      </div>
    </Sheet>
  );
}
