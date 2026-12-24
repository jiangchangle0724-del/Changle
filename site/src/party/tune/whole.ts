import { API } from "../../config";
import { checkRow, fromRow, type Song } from "../../shared/songs";
import type { Found } from "./find";

const whole = new Map<number, Song>();
/**
 * The songs someone found, whole: one from Apple's search already is; ours come from the rooms server, those
 * few and no more, or, when it can't be asked, out of the big list.
 */
export async function wholeOf(found: Found[]): Promise<Song[]> {
  for (const f of found) if (f.row && !whole.has(f.id)) whole.set(f.id, fromRow(f.row));
  const missing = [...new Set(found.map((f) => f.id))].filter((id) => !whole.has(id));
  if (missing.length) {
    try {
      const r = await fetch(`${API}/songs?ids=${missing.join(",")}`, { signal: AbortSignal.timeout?.(6000) });
      const { rows } = (await r.json()) as { rows?: unknown[] };
      for (const x of rows ?? []) {
        const s = checkRow(x);
        if (s) whole.set(s.id, s);
      }
    } catch {
      /* no connection to it: the big list, below */
    }
    if (missing.some((id) => !whole.has(id))) {
      const { SONG_ROWS } = await import("../../data/songs");
      for (const r of SONG_ROWS) if (missing.includes(r[0])) whole.set(r[0], fromRow(r));
    }
  }
  return found.map((f) => whole.get(f.id)).filter((s): s is Song => !!s);
}
