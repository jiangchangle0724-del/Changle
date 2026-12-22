// Choosing a category, the same way in the transactions and in the quick sort: a tile for each, its sign over its name.
// The ones used most come first and never change places while the screen is open, so that a thumb learns where they
// are; the last tile opens the rest, by kind.
import { useState } from "preact/hooks";
import type { Category, CategoryKind } from "../../../src/core/classify";
import { getLang, t, type Key } from "../i18n";
import { categoryClass } from "./category";
import { Glyph } from "./glyphs";

const KIND: Record<CategoryKind, Key> = { expense: "sortKindExpense", income: "sortKindIncome", transfer: "sortKindTransfer" };
const MORE = "M5 12h.01M12 12h.01M19 12h.01", FEWER = "M6.5 14.5 12 9l5.5 5.5";

/** How many are in sight at first: with the tile that opens the rest, two rows of four in Chinese, three of three in English. */
export const inSight = (): number => getLang() === "zh" ? 7 : 8;

/** `usual`: ids, the likeliest first (src/app/usual.ts). `groups`: all there are to choose from. `current`: the one it is in now. */
export function CategoryPick({ usual, groups, current, legend, pick }: {
  usual: readonly string[]; groups: readonly { kind: CategoryKind; categories: readonly Category[] }[]; current?: string | null; legend: string; pick: (category: string) => void;
}) {
  const [all, setAll] = useState(false);
  const every = groups.flatMap((g) => g.categories);
  const first = usual.flatMap((id) => every.find((c) => c.id === id) ?? []).slice(0, inSight());
  // (the one it is in now is always in sight)
  const now = every.find((c) => c.id === current);
  if (now && !first.includes(now)) first.splice(Math.max(0, inSight() - 1), 1, now);
  const tile = (c: Category) => (
    <button type="button" key={c.id} class="tile" aria-pressed={current === undefined ? undefined : c.id === current} onClick={() => pick(c.id)}>
      <span class={`tile-sign ${categoryClass(c.id)}`} aria-hidden="true"><Glyph category={c.id} /></span>
      <span>{getLang() === "zh" ? c.zh : c.en}</span>
    </button>
  );
  return (
    <fieldset class="choices tile-choices">
      <legend class="field-label">{legend}</legend>
      <div class="tiles">
        {first.map(tile)}
        {every.length > first.length && (
          <button type="button" class="tile" aria-expanded={all} aria-label={t(all ? "tilesFewerName" : "tilesMoreName")} onClick={() => setAll(!all)}>
            <span class="tile-sign tile-more" aria-hidden="true"><svg class="glyph" viewBox="0 0 24 24" focusable="false"><path d={all ? FEWER : MORE} /></svg></span>
            <span>{t(all ? "tilesFewer" : "tilesMore")}</span>
          </button>
        )}
      </div>
      {all && groups.map((g) => {
        const rest = g.categories.filter((c) => !first.includes(c));
        return rest.length > 0 && (
          <div class="tile-group" role="group" aria-label={t(KIND[g.kind])} key={g.kind}>
            <p class="tile-kind" aria-hidden="true">{t(KIND[g.kind])}</p>
            <div class="tiles">{rest.map(tile)}</div>
          </div>
        );
      })}
    </fieldset>
  );
}
