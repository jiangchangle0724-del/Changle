import type { T } from "../i18n";

/*
 * What a screen reader says for the drawing plate's tools (你画我猜, one phone and online), in both
 * languages. The inks are INK_COLORS (shared/protocol.ts), in that order.
 */
export const INK_NAMES: T[] = [
  { zh: "白色", en: "White" },
  { zh: "红色", en: "Red" },
  { zh: "橙色", en: "Orange" },
  { zh: "黄色", en: "Yellow" },
  { zh: "绿色", en: "Green" },
  { zh: "蓝色", en: "Blue" },
  { zh: "紫色", en: "Purple" },
];

/** Brush widths as a fraction of the plate, so a line looks the same on every screen size. */
export const BRUSHES = [0.012, 0.024, 0.042];
export const BRUSH_NAMES: T[] = [
  { zh: "细", en: "Thin" },
  { zh: "中", en: "Medium" },
  { zh: "粗", en: "Thick" },
];

export const PLATE_LABELS = {
  inks: { zh: "颜色", en: "Ink" },
  brushes: { zh: "粗细", en: "Brush" },
  thicker: { zh: "笔的粗细：{n}，点一下换", en: "Brush: {n}. Tap to change" },
  board: { zh: "画板", en: "Drawing board" },
  undo: { zh: "撤销一笔", en: "Undo" },
  eraser: { zh: "橡皮", en: "Eraser" },
  clear: { zh: "全部擦掉", en: "Clear the board" },
} satisfies Record<string, T>;
