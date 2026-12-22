/*
 * 真心话大冒险's fair bottle: the spinning phone works out whom it may land on (games/TruthDare.tsx,
 * online/games/NetTruth.tsx), the rooms server keeps the count (engine/games/truth.ts).
 */

type Counts = Readonly<Record<string, number>>;

/**
 * Who a fair bottle may land on, after the open-source game Dare Me (whose spin skips anyone picked
 * more often than the table's average): never the one spinning, nobody away from the table, and
 * nobody picked two times more than whoever has been picked least. The one spinning is the one it
 * picked last time, so it never picks the same person twice in a row. It still surprises (someone
 * can come up again before everyone has had a turn), but nobody sits out all night. When that leaves
 * no one (a table of one, everyone away): anyone but the spinner.
 */
export function fairSeats(ids: readonly string[], o: { spinner?: string | null; picked?: Counts; head?: Counts; away?: (id: string) => boolean }): string[] {
  const times = (id: string) => (o.picked?.[id] ?? 0) + (o.head?.[id] ?? 0);
  const here = ids.filter((id) => id !== o.spinner && !o.away?.(id));
  if (here.length) {
    const least = Math.min(...here.map(times));
    return here.filter((id) => times(id) <= least + 1);
  }
  const others = ids.filter((id) => id !== o.spinner);
  return others.length ? others : [...ids];
}

/**
 * Whoever sits down in the middle of an evening, or comes back after a while, starts level with the one
 * who has had the fewest turns: otherwise the bottle would pick them every other round until they had
 * caught up. `head` is what each of `here` starts with; only fairSeats counts it.
 */
export function headStart(head: Counts, here: readonly string[], picked: Counts): Record<string, number> {
  const known = here.filter((id) => id in head);
  const least = known.length ? Math.min(...known.map((id) => (picked[id] ?? 0) + head[id])) : 0;
  return Object.fromEntries(here.map((id) => [id, id in head ? head[id] : Math.max(0, least - (picked[id] ?? 0))]));
}
