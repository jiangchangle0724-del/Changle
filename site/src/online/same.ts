/**
 * What the table says now, put together out of what it said before: every part that says the same as last time is the very
 * object it was. The server sends the whole table on every change; with twenty people at it nearly all of that is old news,
 * and whatever draws a part of it (memo, useMemo) can now see so. Nothing here is ever written to.
 *
 * `count`: a key that only counts, at the top: by itself it is no news either.
 */
export function keep<T>(was: unknown, now: T, count?: string): T {
  if (Object.is(was, now) || typeof was !== "object" || typeof now !== "object" || !was || !now) return now;
  if (Array.isArray(now)) {
    if (!Array.isArray(was)) return now;
    let same = was.length === now.length;
    const out = now.map((x, i) => {
      const k = i < was.length ? keep(was[i], x) : x;
      if (!Object.is(k, was[i])) same = false;
      return k;
    });
    return (same ? was : out) as T;
  }
  if (Array.isArray(was)) return now;
  const [old, fresh] = [was as Record<string, unknown>, now as Record<string, unknown>];
  const keys = Object.keys(fresh);
  let same = Object.keys(old).length === keys.length;
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    out[k] = k in old ? keep(old[k], fresh[k]) : fresh[k];
    if (k !== count && !(k in old && Object.is(out[k], old[k]))) same = false;
  }
  return (same ? was : out) as T;
}
