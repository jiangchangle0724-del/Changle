// Named amounts, one under another, each with a bar of its part of the largest: how the owner's page says its totals.
import type { ComponentChildren } from "preact";
import { categoryClass } from "./category";
import { Swatch } from "./glyphs";

/** `said`: the amount in words; `n`: how long its bar is; `category`: its swatch and its ink, where it is one. */
export type BarRow = { key: string; name: ComponentChildren; said: string; n: number; category?: string | null };

export function BarList({ rows }: { rows: readonly BarRow[] }) {
  const top = Math.max(1, ...rows.map((r) => r.n));
  return <ul class="spend-list">{rows.map((r) => <li class="spend-item" key={r.key}>
    <div class={r.category === undefined ? "spend-row owner-bar" : `spend-row owner-bar has-key ${categoryClass(r.category)}`}>
      {r.category !== undefined && <Swatch category={r.category} />}
      <span class="spend-name">{r.name}</span>
      <span class="spend-amount">{r.said}</span>
      <svg class="spend-bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <rect class="spend-track" width={100} height={4} />
        {r.n > 0 && <rect class="spend-fill" width={Math.max(1.5, (r.n / top) * 100)} height={4} />}
      </svg>
    </div>
  </li>)}</ul>;
}
