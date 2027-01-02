import { daysTogether, type OnDays } from "./days";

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
 * that can't be had on a day all of the cart can.
 */
export function goesWith<T extends Shelved>(cart: readonly Shelved[], shelf: readonly T[], most: number): T[] {
  const parts = new Set(cart.map((good) => good.section));
  const dearest = Math.max(0, ...cart.map((good) => good.price));
  const names = new Set(cart.map((good) => good.name));
  const worth = (good: T) => (parts.has(good.section) ? 0 : 2) + (good.price <= dearest ? 1 : 0);
  return shelf
    .filter((good) => !names.has(good.name) && names.add(good.name) && daysTogether([...cart, good]).length > 0)
    .sort((a, b) => worth(b) - worth(a) || (b.ordered ?? 0) - (a.ordered ?? 0))
    .slice(0, most);
}
