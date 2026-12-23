/**
 * Which star comes out when nobody pointed at one: one that hasn't been out yet, by luck; once they all have, one of the
 * half that was out the longest ago. `seen`: what has been out, the latest last.
 */
export function nextOut(there: readonly number[], seen: readonly number[], luck: () => number = Math.random): number | null {
  const fresh = there.filter((id) => !seen.includes(id));
  const from = fresh.length ? fresh : [...there].sort((a, b) => seen.lastIndexOf(a) - seen.lastIndexOf(b)).slice(0, Math.ceil(there.length / 2));
  return from[Math.floor(luck() * from.length)] ?? null;
}
