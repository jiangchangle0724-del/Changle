import { ORDER_RE } from "./ids";

/** Keep the whole query out of history, analytics and AI if any part looks private. */
export function looksPersonal(text: string): boolean {
  const q = text.normalize("NFKC");
  if (/\d(?:[\s.()[\]{}+\p{Pd}]*\d){3}/u.test(q)) return true;
  if (/[a-z]\d[a-z]\s*\d[a-z]\d/i.test(q)) return true;
  if (/@|https?:|www\.|[\p{L}\d-]+\.[a-z]{2,}\b/iu.test(q)) return true;
  return q.toUpperCase().split(/[^A-Z0-9]+/).some(word => /\d/.test(word) && ORDER_RE.test(word));
}
