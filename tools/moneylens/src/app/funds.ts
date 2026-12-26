/**
 * What only puts money into a payment app (Steve, 24 December 2026). A payment by Alipay or WeChat Pay out of a bank card
 * is on two bills: the app's own says the shop, the card's says the app ("ALIPAY *…"). With both in the vault it would
 * count twice. The app's says what it was for, so that one counts; the card's line is money that went into the app, as
 * cash from a machine goes into the wallet.
 *
 * Told only with something to tell it by: the line's own words name the app, and the app's bill has a payment (or money
 * put in, or taken out, or paid back) of about that much, within days of it. Each payment there answers for one line. A
 * card's line for a month whose bill was never brought in stays what it was: all there is to see of what was bought.
 */
import { haystack } from "../core/classify";
import { daysBetween, isDay, type Day } from "../core/dates";
import type { Txn, Wallet } from "../core/model";
import { accounts, txns } from "./ledger";
import { inOne, rawOf, tellingOf } from "./onemoney";
import { onceFor } from "./once";
import type { Store } from "../vault/sync";

/** The two apps as a bank's or a card's lines name them. */
const NAMED: readonly (readonly [Wallet, RegExp])[] = [
  ["alipay", / (?:ALIPAY\w*|ZHIFUBAO|TAOBAO\w*|TMALL\w*) |支付宝|淘宝|天猫/],
  ["wechat", / (?:WECHAT\w*|WEIXIN\w*|TENPAY\w*|WXPAY\w*) |微信|财付通/],
];
/** A card says it from two days before (the app goes by the day in China) to six days after. */
const BEFORE = 2, AFTER = 6;
/** What a card asks for against the day's average rate: a little less, or up to a tenth more (its own fee, and the app's for a card from abroad). And two cents either way, for the smallest. */
const LEAST = 0.95, MOST = 1.1, CENTS = 2;
/** The app's own word for money that only moves (shots.ts): put in from a card, or taken out to one. */
const MOVES = "账户存取";

const dayOf = (t: Txn): Day => (t.date !== undefined && isDay(t.date) ? t.date : t.posted);

/** The lines that only put money into an app (or took it back out), and which app: by their id. */
export function fundsOf(store: Store): ReadonlyMap<string, Wallet> {
  const raw = rawOf(store);
  // (told in one currency, since a card's dollars are the app's yuan at the day's rate: worked out again when rates come)
  return onceFor(raw, `funds ${tellingOf(raw)}`, () => {
    const found = new Map<string, Wallet>(), held = new Map(accounts(raw).map((a) => [a.id, a]));
    const apps = new Set<Wallet>([...held.values()].flatMap((a) => (a.wallet === "alipay" || a.wallet === "wechat" ? [a.wallet] : [])));
    if (!apps.size) return found;
    const told = inOne(raw), currency = new Map(accounts(told).map((a) => [a.id, a.currency])), all = txns(told);
    const paid = new Map([...apps].map((app) => [app, all.filter((t) => held.get(t.account)?.wallet === app)]));
    const fits: { id: string; by: string; app: Wallet; off: number }[] = [];
    for (const t of all) {
      if (!t.amount || held.get(t.account)?.wallet) continue;
      const hay = haystack(t), app = NAMED.find(([name, words]) => apps.has(name) && words.test(hay))?.[0], size = Math.abs(t.amount);
      if (!app) continue;
      const same = held.get(t.account)?.currency;
      for (const p of paid.get(app)!) {
        if (currency.get(p.account) !== currency.get(t.account) || !p.amount || (p.amount < 0 !== t.amount < 0 && p.trade !== MOVES)) continue;
        const days = daysBetween(dayOf(p), dayOf(t)), much = Math.abs(p.amount);
        if (days < -BEFORE || days > AFTER || (held.get(p.account)?.currency === same ? much !== size : size < much * LEAST - CENTS || size > much * MOST + CENTS)) continue;
        fits.push({ id: t.id, by: p.id, app, off: Math.abs(size / much - 1.02) + Math.abs(days) * 0.02 });
      }
    }
    // (the closest first, each payment for one line)
    const used = new Set<string>();
    for (const { id, by, app } of fits.sort((a, b) => a.off - b.off || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || (a.by < b.by ? -1 : 1))) if (!found.has(id) && !used.has(by)) (found.set(id, app), used.add(by));
    return found;
  });
}
