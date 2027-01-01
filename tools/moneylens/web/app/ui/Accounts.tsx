// The person's accounts on the home: what they come to, and each as a small card of its own colour, with what it holds
// (or what went out of it in the last month it is known in) and how far it is known. A card opens its transactions and lifts to their head.
import type { Net } from "../../../src/app/balances";
import type { HomeAccount } from "../../../src/app/home";
import type { AccountKind, Wallet } from "../../../src/core/model";
import type { Day } from "../../../src/core/dates";
import { t } from "../first-words";
import { monthName } from "./charts";
import { amountText, kindText, moneyText } from "./common";
import { Chevron } from "./glyphs";
import { heldName } from "./MerchantName";
import { dayText } from "./meters";
import { parted } from "./sentence";

/** A card lifted out of the row: what the account's transactions show at their head while they are read. */
export type Lifted = { id: string; name: string; kind: AccountKind; wallet?: Wallet; currency: string; index: number; figure?: string; said?: string };

/** The cards' own colours, in turn: an account keeps its colour while the accounts before it stay. */
const CARD_COLOURS = 6;
/** The cards that move by themselves when one is opened (styles.css names that many). */
const NAMED = 8;
/** The colour of the account in `index`, wherever it is shown. */
export const accountColour = (index: number): string => `acct-${index % CARD_COLOURS}`;
/** The classes of its card: the colour, and (for the first ones) the name it moves under. One on a screen, no more. */
export const cardClass = (index: number): string => `${accountColour(index)}${index < NAMED ? ` wc-${index}` : ""}`;

/** What stands under an account's balance: what has to be paid on it and by when, when its next statement can come in, how far it is known, or what it is. */
export const standsUnder = (a: Pick<HomeAccount, "kind" | "wallet" | "asOf" | "due" | "pay">, today: Day): string =>
  a.pay ? t("cardPay", { day: dayText(a.pay.by, today), amount: amountText(a.pay.left, a.pay.currency) })
    : a.due?.next ? t("cardNext", { day: dayText(a.due.next.ready, today) }) : a.asOf ? t("cardKnown", { day: dayText(a.asOf, today) }) : kindText(a.kind, a.wallet);

/** An account of the home's, in its place there, as the card it is drawn as. */
export function cardOf(a: HomeAccount, index: number, today: Day): Lifted & { figure: string; said: string } {
  // (with no balance known, what went out this month; or came back, where that was more)
  const figure = a.balance === null && a.spent < 0 ? moneyText(-a.spent, a.currency) : amountText(a.balance ?? a.spent, a.currency);
  return { id: a.id, name: heldName(a.name), kind: a.kind, ...(a.wallet ? { wallet: a.wallet } : {}), currency: a.currency, index, figure,
    said: a.balance === null && !a.pay ? t(a.spent < 0 ? "monthReturned" : "monthSpent", { month: monthName(a.month) }) : standsUnder(a, today) };
}

export function Accounts({ accounts, worth, today, open, go }: { accounts: HomeAccount[]; worth: Net[]; today: Day; open: (id: string, card: Lifted) => void; go: () => void }) {
  const known = worth.filter((net) => net.today !== null), only = known.length === 1 ? known[0]! : null, missing = worth.reduce((n, net) => n + (net.missing ?? 0), 0);
  // (with nothing but cards here it is what is owed on them, not what the person has)
  const owed = accounts.every((a) => a.kind === "credit"), way = owed ? -1 : 1;
  // (what to say under the heading: how far it has moved, how old it is, or what is missing)
  const said = !worth.length ? t("worthNone")
    : missing && accounts.some((a) => a.balance !== null) ? t("worthMissing", { n: missing })
    : missing ? t("worthInvite")
    : only ? only.asOf ? t("worthAsOf", { day: dayText(only.asOf, today) }) : only.change === null ? null : t("worthChange", { change: moneyText(way * only.change, only.currency) }) : null;
  return <section class="accounts worth-card" aria-labelledby="dash-worth">
    <h2 class="panel-head">
      <button type="button" class="panel-go" onClick={go}>
        <span class="sub"><span id="dash-worth">{t(owed ? "worthCards" : "worthTitle")}</span></span>
        <span class="accounts-total">{known.map((net) => <span key={net.currency}>{amountText(way * net.today!, net.currency)}</span>)}</span>
        <Chevron />
      </button>
    </h2>
    {said && <p class="hint accounts-said">{parted(said)}</p>}
    <ul class="wallet-cards">{accounts.map((a, i) => {
      const card = cardOf(a, i, today), due = a.due && (a.due.missing.length > 0 || a.due.behind);
      return <li key={a.id} class={`wallet-card ${cardClass(i)}`}>
        <button type="button" class="wallet-card-face" onClick={() => open(a.id, card)}>
          <span class="wallet-card-name">{card.name}</span>
          <span class="wallet-card-figure">{card.figure}</span>
          <span class="wallet-card-facts">{due && !a.pay ? <span class="wallet-card-due">{t("cardDue")}</span> : card.said}</span>
          <span class="sr-only">{t("homeAccountLines", { n: a.lines })}</span>
        </button>
      </li>;
    })}</ul>
  </section>;
}

/**
 * The card an account's transactions open under, when they were opened from it: the same card, so that it is seen to
 * lift out of the home and stay at their head (move.ts pairs the two by the name they move under).
 */
export function CardHead({ card }: { card: Lifted }) {
  return <div class={`wallet-card ledger-card ${cardClass(card.index)}`}>
    <div class="wallet-card-face">
      <span class="wallet-card-name">{card.name}</span>
      {card.figure && <span class="wallet-card-figure">{card.figure}</span>}
      <span class="wallet-card-facts">{[...new Set([kindText(card.kind, card.wallet), card.said])].filter((x) => x && x !== card.name).join(" · ")}</span>
    </div>
  </div>;
}
