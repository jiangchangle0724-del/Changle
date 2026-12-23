import { CODE_RE } from "./protocol";

/**
 * A friend called over to a table: a chat message that says only this. The chat shows it as a card
 * (account/TableCall.tsx), and it pops up on whatever page of the site they have open (account/Called.tsx).
 */
export const callTo = (code: string) => `[table:${code}]`;
export function tableIn(body: string): string | null {
  const code = body.startsWith("[table:") && body.endsWith("]") ? body.slice(7, -1) : "";
  return CODE_RE.test(code) ? code : null;
}
/** A table is open for an evening: a call from longer ago isn't one any more. */
export const CALL_LASTS = 6 * 3600_000;
