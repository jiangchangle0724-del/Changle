/**
 * A jar's worth of stars, laid by the page's own physics, for the pictures that aren't live (wishjar.py,
 * whole): x, y, z, size, the four of its turn, and its colour, one line a star.
 *
 *     npx tsx scripts/art/wishpile.ts > scripts/art/out/wishpile.json
 */
import { Pile, anyTurn, sizeFor } from "../../src/home/wish/jar/pile";

const COLORS = ["lemon", "amber", "pink", "aqua", "lime", "violet", "coral"];
const N = 22;
let seed = 1;
const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const pile = new Pile();
const size = sizeFor(N);
for (let k = 0; k < N; k++) pile.add(k, size * (0.85 + rnd() * 0.3), Pile.above(k, size, rnd), anyTurn(rnd));
pile.settle(rnd);
const stars = Array.from({ length: pile.n }, (_, i) => [...pile.x.slice(i * 3, i * 3 + 3), pile.size[i], ...pile.q.slice(i * 4, i * 4 + 4)].map((v) => Number(v.toFixed(4)) as number | string).concat(COLORS[pile.who[i] % 7]));
console.log(`[\n${stars.map((s) => JSON.stringify(s)).join(",\n")}\n]`);
