import { daysTogether, type OnDays } from "./days";
import { fillOrder } from "./deals";
import { lineAmount } from "./money";

/** What's asked of a good, in the cart or on the shelf. */
interface Shelved extends OnDays {
  name: string;
  section: string;
  price: number;
  /** how many orders had it */
  ordered?: number;
}

/**
 * 再加点什么 (T242): what goes with a cart, from the rest of its shop. First what's of another part than what's in it (a
 * soup or a side, with the dumplings) and costs no more than the dearest of that, which is how Uber Eats' "Complete your
 * order" goes; then what most people have had; then as the shop lists them. One of each good, whatever its options; none
 * that can't be had on a day all of the cart can, and what's had on only some of those days last: it leaves fewer to choose
 * from (T249).
 */
export function goesWith<T extends Shelved>(cart: readonly Shelved[], shelf: readonly T[], most: number): T[] {
  const parts = new Set(cart.map((good) => good.section));
  const dearest = Math.max(0, ...cart.map((good) => good.price));
  const names = new Set(cart.map((good) => good.name));
  const days = daysTogether(cart).length;
  const worth = (good: T) => (daysTogether([...cart, good]).length < days ? 0 : 4) + (parts.has(good.section) ? 0 : 2) + (good.price <= dearest ? 1 : 0);
  return shelf
    .filter((good) => !names.has(good.name) && names.add(good.name) && daysTogether([...cart, good]).length > 0)
    .sort((a, b) => worth(b) - worth(a) || (b.ordered ?? 0) - (a.ordered ?? 0))
    .slice(0, most);
}

/** What a tap puts in: how much of it an order takes at least. */
interface Sold {
  least: number;
  step: number;
}

/**
 * What's worth adding to a cart, most so first. A little short of what comes off next (`need`, deals.ts `fillGoal`): the
 * goods that fill it up (凑单); else what goes with it. None that can't be had on a day all of the cart can.
 */
export function worthAdding<T extends Shelved & Sold>(cart: readonly Shelved[], shelf: readonly T[], need: number | null, most: number): T[] {
  if (need === null) return goesWith(cart, shelf, most);
  const had = shelf.filter((good) => daysTogether([...cart, good]).length > 0);
  return fillOrder(had.map((item) => ({ item, adds: lineAmount(item.price, Math.max(item.least, item.step)) })), need, most);
}

/** 结算前再看看 is a page of pictures: so many, two abreast on a phone and three on a computer; one alone isn't worth a page. */
const [EXTRA_MAX, EXTRA_MIN] = [6, 2];
/** What's on it (T249): what's worth adding that has a picture, one of each good, and none that's in the cart by another of its options. Empty: no such page. */
export function extrasFor<T extends Shelved & Sold & { photo: string | null }>(cart: readonly Shelved[], shelf: readonly T[], need: number | null): T[] {
  const names = new Set(cart.map((good) => good.name));
  const some = worthAdding(cart, shelf.filter((good) => good.photo && !names.has(good.name) && names.add(good.name)), need, EXTRA_MAX);
  return some.length < EXTRA_MIN ? [] : some;
}
