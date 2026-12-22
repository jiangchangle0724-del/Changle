// Who sits where around the table, apart from the drawing so it can be tested. Angles go clockwise
// from three o'clock, as on a screen: 90 is nearest to you, 270 across the table.

/** Your own seat, always the one nearest you; 骰子团子 sits across. */
export const MINE = 90;
export const HEAD = 270;

/**
 * Seats for the others, the first ones beside you, right hand then left, and so on round; and the
 * empty ones still left. The table grows (six places, eight, ten…) as people come, always even, so
 * your seat and the one across stay where they are.
 */
export function seating(others: number, least = 6): { taken: number[]; empty: number[] } {
  const all = Math.max(least, Math.ceil((others + 2) / 2) * 2);
  const step = 360 / all;
  const order: number[] = [];
  for (let k = 1; k < all / 2; k++) order.push(MINE - step * k, MINE + step * k);
  return { taken: order.slice(0, others), empty: order.slice(others) };
}
