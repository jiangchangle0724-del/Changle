/** Whether a CSV file is laid out like one an account has had before. Apart from whose.ts: the home asks it of the accounts it lists, and needs nothing else of an import. */
import { headerMark } from "../core/marks";
import type { CsvLayout } from "../core/model";

/** Same column names in the same order and the same delimiter; older layouts kept the words instead of marks. */
export function sameLayout(kept: unknown, layout: Pick<CsvLayout, "delimiter" | "width" | "header" | "names">): kept is CsvLayout {
  if (!kept || typeof kept !== "object") return false;
  const other = kept as CsvLayout;
  const mark = (name: string) => name.startsWith("~") ? name : headerMark(name);
  return other.delimiter === layout.delimiter && other.width === layout.width && other.header === layout.header
    && Array.isArray(other.names) && Array.isArray(layout.names) && other.names.length === layout.width
    && other.names.length === layout.names.length && other.names.every((name, i) => typeof name === "string" && mark(name) === mark(layout.names![i]!));
}
