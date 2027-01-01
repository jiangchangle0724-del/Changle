/**
 * Recurring charges: subscriptions and regular bills, found in the user's own past transactions.
 * A subscription shows as the same merchant charging about the same amount at a steady interval;
 * a bill (power, a phone plan with usage) as the same merchant charging a varying amount every
 * month, or every two, three, four or six.
 *
 * This describes what has happened. `next` is the date the pattern points to, not a promise that
 * the merchant will charge, and nothing here advises what to cancel.
 *
 * How it decides, for one merchant in one currency:
 *
 * 1. Charges are sorted into price groups: amounts within 5% of the group's lowest. One merchant
 *    often bills two things (cloud storage and music from the same store), and their dates only
 *    make sense apart.
 * 2. A price group is a subscription when its dates keep a rhythm: at least three charges (two for
 *    a yearly one), and at least three quarters of the gaps between them inside one rhythm's range.
 * 3. What is left over is looked at once more as a whole, for a bill whose amount varies and that
 *    comes every month or less often, as long as no charge is under a third or over three times the
 *    usual one, or none is far from the one before it (a power bill swings with the seasons, slowly;
 *    a monthly shopping trip swings far more).
 *    Weekly and fortnightly rhythms are only taken at a steady price: buying groceries every
 *    Saturday is a habit, not a subscription.
 * 4. A bill whose amount goes up and down by a little falls into several price groups, and one of
 *    them can keep a rhythm by itself. When all of a merchant's charges together keep one, and
 *    their prices don't go in steps, they are that one bill.
 */
import { daysBetween, type Day } from "./dates";
import { following, rhythmOf, SHAPES, type Kept } from "./rhythm";
import { fold } from "./text";

export type { Rhythm } from "./rhythm";

/** One charge to look at: money that left an account. `merchant` is the name the caller groups by: the user's alias or the dictionary's name for it, or the first guess (`guessMerchant`). */
export type Charge = {
  id: string; posted: Day; amount: number; currency: string; merchant: string;
  /** What it is filed under, null for nothing: what a budget goes by (src/app/budgets.ts). Left out for a line in parts. */
  category?: string | null;
  /** The person says that what this is one of was cancelled after it (src/app/cancelled.ts). */
  over?: true;
};

export type Recurring = Kept & {
  merchant: string;
  currency: string;
  /** The usual charge, as a positive amount in smallest units: the middle one of those found. */
  typical: number;
  /** The amounts differ from the usual one by more than 5%: a bill, not a fixed price. */
  varies: boolean;
  count: number;
  first: Day;
  last: Day;
  /** The day the rhythm points to next. */
  next: Day;
  /** Still going as of the day asked about: the last charge is no older than a period and a half. */
  active: boolean;
  /** Cancelled, as the person says, since the last of them: no longer active, and nothing to wonder about. */
  over?: true;
  /** A year of it at the usual charge. */
  yearly: number;
  /** The charges it was found in, oldest first. */
  ids: string[];
};

const sized = (c: Charge): number => -c.amount;
/** More than this many things that one merchant takes, each in a rhythm of its own, are none. */
const MANY = 8;

/** Charges by their amount, to the cent. */
function samePriced(charges: readonly Charge[]): Charge[][] {
  const by = new Map<number, Charge[]>();
  for (const c of charges) by.set(c.amount, [...(by.get(c.amount) ?? []), c]);
  return [...by.values()];
}

function describe(merchant: string, currency: string, charges: readonly Charge[], kept: Kept, asOf: Day): Recurring {
  const sizes = charges.map(sized).sort((a, b) => a - b);
  const typical = sizes[Math.floor((sizes.length - 1) / 2)]!;
  const last = charges[charges.length - 1]!.posted, { days, perYear } = SHAPES[kept.rhythm];
  return {
    merchant,
    currency,
    ...kept,
    typical,
    // (whole-number arithmetic: |size - typical| > 5% of typical)
    varies: sizes.some((s) => Math.abs(s - typical) * 20 > typical),
    count: charges.length,
    first: charges[0]!.posted,
    last,
    next: following(last, kept),
    active: daysBetween(last, asOf) <= Math.floor(days * 1.5),
    yearly: typical * perYear,
    ids: charges.map((c) => c.id),
  };
}

/**
 * The recurring charges among `charges`, as of the day `asOf` (the user's today; it only decides
 * `active`). Money in, and anything the caller left out (moves between the user's own accounts),
 * is not looked at. Still-going ones come first, then the most expensive over a year.
 */
export function findRecurring(charges: readonly Charge[], asOf: Day): Recurring[] {
  const groups = new Map<string, Charge[]>();
  for (const c of charges) {
    if (!(c.amount < 0) || fold(c.merchant) === "") continue;
    const key = `${c.currency}|${fold(c.merchant)}`;
    const list = groups.get(key);
    if (list) list.push(c);
    else groups.set(key, [c]);
  }
  const byDay = (a: Charge, b: Charge): number => (a.posted < b.posted ? -1 : a.posted > b.posted ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const found: Recurring[] = [];
  for (const group of groups.values()) {
    const { merchant, currency } = group[0]!, own: Recurring[] = [];
    // 1. price groups: amounts within 5% of the group's lowest
    const bySize = [...group].sort((a, b) => sized(a) - sized(b) || byDay(a, b)), price = new Map<Charge, number>();
    const left: Charge[] = [];
    for (let i = 0; i < bySize.length; ) {
      const lowest = sized(bySize[i]!);
      let j = i;
      while (j < bySize.length && sized(bySize[j]!) * 20 <= lowest * 21) j++;
      const priced = bySize.slice(i, j).sort(byDay);
      for (const c of priced) price.set(c, i);
      // a shop often gone to has something at about any price, any time apart: there, only the very same price tells, and
      // on its very day (what a shop of apps takes every month). And not twice: at a café the same price is there again a
      // year later.
      const between = group.filter((c) => c.posted >= priced[0]!.posted && c.posted <= priced.at(-1)!.posted).length, busy = between > (priced.length > 2 ? priced.length * 2 : 2);
      for (const some of busy ? samePriced(priced) : [priced]) {
        const rhythm = busy && some.length < 4 ? undefined : rhythmOf(some.map((c) => c.posted), { steady: true, ...(busy && { loose: false, spare: 0, give: 2 }) });
        if (rhythm) own.push(describe(merchant, currency, some, rhythm, asOf));
        else left.push(...some);
      }
      i = j;
    }
    // 2. one bill whose amount varies: what is left, or all of them where the prices went up and down
    const bill = (charges: Charge[]): Recurring | null => {
      const rhythm = rhythmOf(charges.map((c) => c.posted), { steady: false }), found = rhythm && describe(merchant, currency, charges, rhythm, asOf);
      // (gas in January is many times what it is in July, but never many times what it was the month before)
      const within = (a: number, b: number, times: number): boolean => a * times >= b && a <= b * times;
      return found && (charges.every((c) => within(sized(c), found.typical, 3)) || charges.every((c, i) => i === 0 || within(sized(c), sized(charges[i - 1]!), 2.5))) ? found : null;
    };
    // (the same lunches at the same prices on the same days of every month are no dozen subscriptions)
    if (own.length > MANY) left.push(...own.splice(0).flatMap((r) => r.ids.map((id) => group.find((c) => c.id === id)!)));
    const all = [...group].sort(byDay), turns = all.filter((c, i) => i > 0 && price.get(c) !== price.get(all[i - 1]!)).length;
    const whole = own.length && turns >= new Set(price.values()).size && (own.length > 1 || left.length * 4 > all.length) ? bill(all) : null;
    const rest = whole ?? bill(left.sort(byDay));
    found.push(...(whole ? [] : own), ...(rest ? [rest] : []));
  }
  return found.sort((a, b) => Number(b.active) - Number(a.active) || b.yearly - a.yearly || (a.merchant < b.merchant ? -1 : a.merchant > b.merchant ? 1 : 0) || (a.first < b.first ? -1 : 1));
}
