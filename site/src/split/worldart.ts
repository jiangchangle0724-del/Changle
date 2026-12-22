/**
 * Where each little world's pictures are (worlds.ts has their names, tools/split/worlds what makes
 * them): 560 pixels across for the page, 280 for a row of them, 1000 for one that stands large and
 * for the pictures people send (paint.ts).
 */
import type { World } from "./worlds";

export const small = (world: World) => new URL(`./worlds/${world}.webp`, import.meta.url).href;
export const tiny = (world: World) => new URL(`./worlds/${world}-sm.webp`, import.meta.url).href;
export const large = (world: World) => new URL(`./worlds/${world}-lg.webp`, import.meta.url).href;
