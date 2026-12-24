/**
 * Online tables that exist only here, by their code: who is there, and where this phone ("me") sits. At DDDD
 * it has no name yet, so it stands at the door and asks who is there (`/info`).
 */
export const me = 'visual-phone';
const HATS = ['party', 'chef', 'cat', 'steamer', 'bunny', 'shades', 'egg', 'sprout', 'phones', 'flower', 'beanie', 'halo', 'horns', 'bow', 'party'];
const NAMES = ['小明', 'Ann', 'Ben', '小雨', 'Cathy', '阿May', 'Ken', '思琪', 'Leo', '大雄', 'Nina', '阿强', 'Sophie', '老王', 'Alexander'];
const COLORS = [4, 1, 9, 2, 10, 3, 5, 0, 6, 8, 11, 12, 13, 7, 14];
export const table = (n: number, mine: number, more: Record<number, object> = {}) =>
  Array.from({ length: n }, (_, i) => ({ id: i === mine ? me : `p${i}`, name: NAMES[i], on: true, c: COLORS[i], h: HATS[i], ...more[i] }));
const night = {
  games: [{ g: 'king', ms: 540000 }, { g: 'undercover', ms: 900000 }], last: null,
  people: table(6, 0).map((s, i) => ({ id: s.id, name: s.name, c: s.c, h: s.h, games: 2, won: [2, 0, 1, 0, 0, 0][i], pens: [1, 4, 0, 2, 1, 2][i], reacts: [0, 1, 6, 0, 2, 0][i], pokes: 0 })),
};
export const tables: Record<string, { seats: ReturnType<typeof table>; host?: string; front?: number; night?: object }> = {
  HHHH: { seats: table(6, 0, { 2: { want: 'king' }, 4: { want: 'king' }, 5: { on: false } }), night },
  GGGG: { seats: table(5, 3, { 1: { want: 'draw' } }), front: 4 },
  SSSS: { seats: table(1, 0) },
  FFFF: { seats: table(15, 6) },
  DDDD: { seats: table(4, -1) },
  // the host, this phone and one more sit there as their own 公仔 (tests/fixtures/seats: made-up ones)
  MMMM: { seats: table(6, 3, { 0: { uid: 'utoytoytoy2', fg: 2000001, av: 1 }, 2: { uid: 'utoytoytoy3', fg: 2000001, av: 1 }, 3: { uid: 'utoytoytoy1', fg: 2000001, av: 1 } }) },
};
