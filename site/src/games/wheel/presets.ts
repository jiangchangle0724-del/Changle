import type { Heat } from "../../data/truthDare";
import { IDEAS, widthOf, type Slice } from "../../data/wheel";
import { PRESETS, readyOf, refresh, SEASONS, type Ready, type ReadyId } from "../../data/wheelReady";
import type { T } from "../../i18n";
import { homeSeason } from "../../router";
import type { Toy } from "./looks";

export { IDEAS, PRESETS, refresh, SEASONS };

/**
 * 命运转盘 · the wheels a table can put on, on this phone: the ready-made ones that are out today (what is on them:
 * data/wheelReady.ts), and the ones this phone keeps. (A wheel as a link or a code to scan: code.ts.)
 */

/** Which of the seasons' are out today, on this phone's clock. (New Year's Eve and 过年 come and go with the home page's own.) */
export function seasonWheels(today: Date): Ready[] {
  const at = homeSeason(today);
  const xmas = today.getMonth() === 11 && today.getDate() >= 15 && today.getDate() <= 26;
  return SEASONS.filter((p) => (p.id === "xmas" ? xmas : p.id === at));
}

let made = 0;
/** A slice of the table's own: a thing to do, with its toy. */
export const ownSlice = (toy: Toy, label: T, w?: number): Slice => ({ id: `own-${toy}-${(made = (made + 1) % 1000).toString(36)}`, kind: "custom", label: { ...label }, ...(w && w !== 1 ? { w } : {}) });

const same = (a: readonly Slice[], b: readonly Slice[]) => a.length === b.length && a.every((x, i) => x.id === b[i].id && x.kind === b[i].kind && x.label.zh === b[i].label.zh && x.label.en === b[i].label.en && widthOf(x) === widthOf(b[i]));
export const isSame = same;

/** Which ready-made wheel a list of slices is, slice by slice, if any. */
export const presetOf = (list: readonly Slice[]) => [...PRESETS, ...SEASONS].find((p) => same(p.slices, list)) ?? null;

/** What the wheel on the screen is called: one the table `wrote`, a `ready`-made one, one this phone keeps, or just the table's own. */
export function wheelName(list: readonly Slice[], wrote = false, ready?: ReadyId | null): T {
  if (wrote) return { zh: "大家写的转盘", en: "Everyone's wheel" };
  const p = readyOf(ready) ?? presetOf(list);
  if (p) return { zh: `${p.name.zh}转盘`, en: `${p.name.en} wheel` };
  const mine = loadMine().find((w) => same(w.slices, list));
  return mine ? { zh: mine.name, en: mine.name } : { zh: "我们的转盘", en: "Our own wheel" };
}

/* ---------- the ones this phone keeps ---------- */

/** What a wheel may be called, and how many slices the maker puts on one. */
export const NAME_MAX = 16;
export const SLICES_MAX = 20;

export type SavedWheel = { id: string; name: string; slices: Slice[]; heat: Heat };
const MINE_KEY = "lazysusan.wheel.mine.v1";
export const MAX_SAVED = 12;

/** Newest first. */
export function loadMine(): SavedWheel[] {
  try {
    const list = JSON.parse(localStorage.getItem(MINE_KEY) ?? "[]") as SavedWheel[];
    return Array.isArray(list) ? list.filter((w) => w && typeof w.name === "string" && Array.isArray(w.slices) && w.slices.length >= 2) : [];
  } catch {
    return [];
  }
}

export function storeMine(list: SavedWheel[]) {
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify(list.slice(0, MAX_SAVED)));
  } catch {
    /* fine */
  }
}
