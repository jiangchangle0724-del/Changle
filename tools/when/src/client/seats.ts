// Where everyone sits: the round table from above, in a box of 390 by 392 with its middle at 0,0.
// Whoever holds the phone sits nearest them, at the bottom; the others go round clockwise in the
// order they joined. With few people the table still shows six places, the free ones as stools,
// unless it's known how many there will be: then it is set for exactly those.

export const VIEW = { w: 390, h: 392 } as const;
/** The table's edge, and where the turntable's is. */
export const TABLE_R = 112;
export const SUSAN_R = 66;
/** The dish in the middle of it, on its plate. */
export const DISH_R = 37;
/** A table is set for at least this many. */
export const FEWEST = 6;

export type Seat = {
  /** sitting: the middle of the head */
  x: number;
  y: number;
  /** away from the table: the same direction, further out */
  awayX: number;
  awayY: number;
  /** their plate on the table */
  plateX: number;
  plateY: number;
  /** how far they're turned, in degrees: 0 at the top, facing down */
  turn: number;
  /** their name goes over the head on the far side of the table, under it on the near side */
  up: boolean;
  /** at the table's left or right, where whoever sits there has a shoulder right under the head */
  side: boolean;
};
export type SeatPlan = {
  seats: Seat[];
  /** the free places */
  stools: Seat[];
  /** heads, bodies and plates against their size at a table of eight */
  scale: number;
  /** room for names at all */
  names: boolean;
};

const RAD = Math.PI / 180;
const round = (n: number) => Math.round(n * 10) / 10;
/** The half of a head at a table of eight. */
export const HEAD_R = 21;

/** The order a small table fills up in: across from each other first. */
const FILL: readonly number[] = [0, 3, 1, 4, 5, 2];

/** `n` people; `mine`: the first of them is whoever holds the phone, and sits at the bottom. `exact`: places for those and no more. */
export function seatPlan(n: number, mine = false, exact = false): SeatPlan {
  const places = exact && n >= 2 ? n : Math.max(FEWEST, n);
  const start = mine ? 90 : -90;
  const place = (index: number): Seat => {
    const angle = start + (index * 360) / places;
    const [cos, sin] = [Math.cos(angle * RAD), Math.sin(angle * RAD)];
    const at = (r: number) => [round(r * cos), round(r * sin)] as const;
    const [x, y] = at(TABLE_R + 25);
    const [awayX, awayY] = at(TABLE_R + 41);
    const [plateX, plateY] = at(TABLE_R - 21);
    return { x, y, awayX, awayY, plateX, plateY, turn: round((((angle + 90) % 360) + 360) % 360), up: sin < -0.35, side: Math.abs(sin) <= 0.35 && places <= 9 };
  };
  // the widest a head can be and leave a gap to the next one
  const room = (2 * Math.PI * (TABLE_R + 25)) / places;
  const scale = Math.min(1, round((room - 5) / (HEAD_R * 2) * 100) / 100);
  const order = n >= places ? Array.from({ length: n }, (_, i) => i) : FILL.slice(0, n);
  const free = n >= places ? [] : FILL.slice(n);
  return { seats: order.map(place), stools: free.map(place), scale, names: places <= 12 };
}

/** Where the line of someone's name goes, from the middle of their head: clear of the shoulders of whoever sits. */
export const nameAt = (seat: Seat, sits: boolean, scale: number): number => (seat.up ? -30 : sits && seat.side ? 50 : 37) * (scale < 1 ? 0.5 + scale / 2 : 1);

/** The person nearest a point of the table's box, if they are near it at all. */
export function seatAt(plan: SeatPlan, x: number, y: number): number | null {
  let found: number | null = null;
  let near = 34 * 34;
  plan.seats.forEach((seat, i) => {
    for (const [sx, sy] of [
      [seat.x, seat.y],
      [seat.awayX, seat.awayY],
    ]) {
      const d = (sx - x) ** 2 + (sy - y) ** 2;
      if (d < near) {
        near = d;
        found = i;
      }
    }
  });
  return found;
}
