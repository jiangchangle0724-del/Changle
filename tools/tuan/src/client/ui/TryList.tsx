// 先试试 (T121), on the 开店 page: whoever sells in a group chat already pastes the list, and sees the shop it would make,
// before any sign-up: its goods as buyers would see them, when it closes, where it's picked up. The same rules as in the
// merchant's own pages (src/engine/paste.ts, terms.ts), on this phone; nothing is sent. Comes when the box is touched
// (Sell.tsx), so the page itself stays as light as it was.
import { useEffect, useMemo, useState } from "preact/hooks";
import { areas } from "../../engine/areas";
import { asItem, listName, readList, unmarked, type PastedGood } from "../../engine/paste";
import { termsOf } from "../../engine/terms";
import { getLang, packPrice, t, whenText } from "../i18n";
import { nowish } from "../now";
import { IconPlus, money, priceText } from "./common";
import { glance } from "./photos";
import { firstOf, signOf } from "./standin";

/** So many are shown; the rest are counted. */
const SHOWN = 6;
const short = (cents: number): string => money(cents).replace(/\.00$/, "");

/** How many goods there are in it. */
export function tried(text: string): number {
  return new Set(readList(text).goods.map((good) => good.name)).size;
}

/** `pictures`: those of the file the text is from (T191), by number from 1. */
export function TryList({ text, pictures }: { text: string; pictures: readonly Blob[] }) {
  const { goods, name, notes } = useMemo(() => {
    const read = readList(text);
    const byName = new Map<string, PastedGood[]>();
    for (const good of read.goods) byName.set(good.name, [...(byName.get(good.name) ?? []), good]);
    const { closesAt, points, delivery } = termsOf(unmarked(text), nowish());
    const free = delivery.find((one) => one.freeFrom);
    const notes = [
      closesAt === null ? "" : t("sellTryCloses", { when: whenText(closesAt) }),
      ...points.map((point) => t("sellTryPick", { where: areas.find((area) => area.id === point.area)?.[getLang()] ?? point.name })),
      free ? t("sellTryFree", { m: short(free.freeFrom!) }) : "",
    ].filter(Boolean);
    return { goods: [...byName.values()], name: listName(text) || t("sellTryName"), notes: [...new Set(notes)] };
  }, [text]);
  const rest = goods.length - SHOWN;
  /** the first ones' own, small */
  const [seen, setSeen] = useState<readonly (string | null)[]>([]);
  useEffect(() => {
    let here = true;
    const own = goods.slice(0, SHOWN).map((options) => pictures[(options.find((one) => one.picture)?.picture ?? 0) - 1]);
    void Promise.all(own.map((one) => (one ? glance(one) : null))).then((all) => here && setSeen(all));
    return () => void (here = false);
  }, [goods, pictures]);
  return (
    <div class="try-shop" role="img" aria-label={t("sellTryAlt", { name, n: goods.length })}>
      <div class="try-top" aria-hidden="true">
        <span class="try-logo">{firstOf(name)}</span>
      </div>
      <div class="try-body" aria-hidden="true">
        <strong class="try-name">{name}</strong>
        {notes.length > 0 && (
          <span class="try-notes">
            {notes.map((note) => (
              <span key={note}>{note}</span>
            ))}
          </span>
        )}
        <div class="try-goods">
          {goods.slice(0, SHOWN).map((options, at) => {
            const least = options.reduce((a, b) => (b.price < a.price ? b : a));
            const { unit, pack } = asItem(least, "kitchen");
            return (
              <div key={options[0].name} class="try-good" data-tint={at % 6} style={{ "--at": at }}>
                <span class="try-pic">
                  {seen[at] ? <img src={seen[at]} alt="" /> : signOf(options[0].name)}
                  <span class="try-plus">
                    <IconPlus size={16} />
                  </span>
                </span>
                <strong>{options[0].name}</strong>
                <span class="try-price">
                  {options.some((one) => one.price !== least.price) ? t("customFrom", { m: short(least.price) })
                    : pack ? short(least.price) + packPrice(unit, pack)
                    : priceText(least.price, unit).replace(/\.00(?!\d)/, "")}
                  {options.length === 1 && least.compareAt !== null && <s>{short(least.compareAt)}</s>}
                </span>
              </div>
            );
          })}
        </div>
        {rest > 0 && <span class="try-more">{t("sellTryMore", { n: rest })}</span>}
      </div>
    </div>
  );
}
