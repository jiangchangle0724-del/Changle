import { spot } from "../../home/round";

/**
 * A place round the table, from the hub in px of a 390px phone: where (x, y), how big whoever sits there
 * looks (k), what is in front of what (z, all of it behind the table), how far to the next one (w, the
 * room their name has), and whether they stand in the second row (`back`: their name goes over their head).
 */
export type Place = { x: number; y: number; k: number; z: number; w: number; back?: boolean };

const DEG = Math.PI / 180;
/** how much lower than the table's top they sit: its rim hides their feet, never their faces */
const SUNK = -9;
/** the second row stands on something: their eyes come up over the heads in front */
const TIPTOE = 24;
/** an empty stool is offered until this many people are here */
export const STOOL_UNTIL = 8;

/** How far round each row goes at most, from its middle (degrees): any further and its ends are off the sides of a phone. */
const ROUND = [71.75, 55];
/** How close together they sit (degrees) and how big they are, by how many there are; past nine, two rows. */
function plan(n: number): { step: number; size: number; two?: boolean } {
  if (n <= 3) return { step: 31, size: 1.06 };
  if (n <= 5) return { step: 28, size: 1.02 };
  if (n <= 7) return { step: 24, size: 0.92 };
  if (n <= 8) return { step: 20.5, size: 0.8 };
  if (n <= 9) return { step: 18, size: 0.72 };
  // (past fifteen both rows are full, and everyone moves up)
  return { step: n <= 12 ? 24 : 20.5, size: n <= 16 ? 0.74 : n <= 18 ? 0.7 : 0.66, two: true };
}

function row(n: number, step: number, r: number, size: number, back = false, shift = 0): Place[] {
  return Array.from({ length: n }, (_, i) => {
    const from = (i - (n - 1) / 2 + shift) * step * DEG;
    const s = spot(Math.PI - from, r);
    const next = spot(Math.PI - from - (from < 0 ? -1 : 1) * step * DEG, r);
    return { x: s.x, y: s.y + SUNK * s.k - (back ? TIPTOE : 0), k: s.k * size, z: Math.round(-45 - r * Math.cos(from) * 20), w: Math.min(120, Math.abs(next.x - s.x) + 2.4 * Math.abs(next.y - s.y)), ...(back ? { back } : {}) };
  });
}

/** From the middle of a row out: the middle place, then one to its right, one to its left, and so on. */
function outward(list: Place[]) {
  const across = [...list].sort((a, b) => a.x - b.x);
  const middle = Math.floor((across.length - 1) / 2);
  return across.map((_, i) => across[i % 2 ? middle + (i + 1) / 2 : middle - i / 2]);
}

/**
 * Everyone round the far side of the table, facing us. The first place is 主位, the middle of the far
 * side (half a place off it when they are an even number), where the host sits; the next ones go out
 * from there to the right and the left in turn, so someone new sits at an end and nobody changes sides.
 */
export function places(n: number): Place[] {
  if (n <= 0) return [];
  const { step, size, two } = plan(n);
  if (!two) return outward(row(n, step, 1.66, size));
  const front = n <= 15 ? Math.ceil((n + 1) / 2) : Math.ceil(n / 2);
  const back = n - front;
  const [near, far] = [Math.min(step, (2 * ROUND[0]) / (front - 1)), Math.min(step * 0.86, (2 * ROUND[1]) / (back - 1))];
  // the second row looks over the shoulders of the first
  return [...outward(row(front, near, 1.6, size)), ...outward(row(back, far, 2.2, size * 1.04, true, (front - back) % 2 ? 0 : 0.5))];
}

/** Who sits where: the host first, then everyone in the order they sat down, then the empty stool. */
export function seating<S extends { id: string }>(seats: readonly S[], host: string, stool: boolean) {
  const order = [...seats.filter((s) => s.id === host), ...seats.filter((s) => s.id !== host)];
  const spots = places(order.length + (stool ? 1 : 0));
  return { order, at: new Map(order.map((s, i) => [s.id, spots[i]])), stool: stool ? spots[order.length] : null };
}

/** Which way someone there looks to see the dish at the front, or a person at `x`. */
export const toward = (from: number, x = 0) => (from < x - 40 ? "right" : from > x + 40 ? "left" : "down");
