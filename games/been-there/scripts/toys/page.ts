// What faces.cjs runs in the browser: the six faces' sheets.
// @ts-expect-error (plain JavaScript, with no types of its own)
import { CAST } from "./cast.mjs";
import { drawSheet, type Own } from "./faces";

(window as unknown as { sheets: (size: number, q: number) => Record<string, string> }).sheets = (size, q) =>
  Object.fromEntries((CAST as { key: string; face: Own; paint: { skin: string; hair: string } }[]).map((w) => [w.key, drawSheet(w.face, w.paint, size).toDataURL("image/webp", q)]));
