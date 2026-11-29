// The home's wallet (the app's signature): this month's card in front, and behind it each account as a card of its
// own, stacked. Pressed, the stack fans out and every account can be opened; an account's card opens its
// transactions. While it is fanned out, the rest of the home steps back (styles.css: `.dashboard:has(...)`).
import { useEffect, useRef } from "preact/hooks";
import type { Share } from "../../../src/app/overview";
import { getLang, t } from "../i18n";
import { categoryClass, monthText } from "./charts";
import { amountText, dateText, moneyText } from "./common";
import { kindText } from "./Import";
import { moveTo } from "./move";
import type { AccountKind } from "../../../src/core/model";

/** This month in one currency: what went out, against the same day of last month, and by category. */
export type MonthCard = { currency: string; spending: number; income: number; net: number; ahead: number | null; shares: Share[]; lines: number };
/** An account as its card shows it. `spent`: this month's spending on it, in its own currency, counted as the month's card counts it. */
export type AccountCard = { id: string; name: string; kind: AccountKind; currency: string; lines: number; last?: string; spent: number };
/** A card lifted out of the wallet: what the account's transactions show at their head while they are read. */
export type Lifted = { id: string; name: string; kind: AccountKind; currency: string; index: number };

/** The classes of the card in `index`: its colour, and (for the first ones) the name it moves under. */
const cardClass = (index: number): string => `acct-${index % CARD_COLOURS}${index < NAMED ? ` wc-${index}` : ""}`;

/** The cards' own colours, in turn: an account keeps its colour while the accounts before it stay. */
const CARD_COLOURS = 6;
/** The cards that move one by one when the stack fans out (styles.css names that many). */
const NAMED = 8;

function Front({ card, month, many, accounts, categoryText }: { card: MonthCard; month: string; many: boolean; accounts: number; categoryText: (id: string | null) => string }) {
  const drawn = card.shares.filter((s) => s.amount > 0);
  const whole = drawn.reduce((sum, s) => sum + s.amount, 0);
  let at = 0;
  const list = drawn.map((s) => `${categoryText(s.category)} ${amountText(s.amount, card.currency)}`).join(getLang() === "zh" ? "、" : ", ");
  return (
    <div class="wallet-front dashboard-month">
      <p class="wallet-head">
        <span>
          {monthText(month)}
          {many ? ` · ${card.currency}` : ""}
        </span>
        <span>{t("walletCounts", { n: accounts, m: card.lines })}</span>
      </p>
      <p class="wallet-label">{t("overviewOut")}</p>
      <p class="wallet-amount dashboard-amount">{amountText(card.spending, card.currency)}</p>
      {card.ahead !== null && (
        <p class={card.ahead > 0 ? "wallet-ahead is-up" : "wallet-ahead"}>
          {card.ahead === 0 ? t("walletEven") : t(card.ahead > 0 ? "walletAhead" : "walletBehind", { amount: amountText(Math.abs(card.ahead), card.currency) })}
        </p>
      )}
      <dl class="overview-totals wallet-totals">
        <div>
          <dt>{t("overviewIn")}</dt>
          <dd>{amountText(card.income, card.currency)}</dd>
        </div>
        <div>
          <dt>{t("overviewNet")}</dt>
          <dd>{moneyText(card.net, card.currency)}</dd>
        </div>
      </dl>
      {whole > 0 && (
        <svg class="wallet-strip" viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label={t("walletShares", { list })}>
          {drawn.map((s) => {
            const width = (s.amount / whole) * 100;
            const x = at;
            at += width;
            return <rect key={s.category ?? "unsorted"} class={categoryClass(s.category)} x={x} y={0} width={Math.max(0, width - 0.4)} height={6} />;
          })}
        </svg>
      )}
    </div>
  );
}

/**
 * `fanned` and `fan`: whether the stack is fanned out, held by the home, which sets the rest of itself aside meanwhile
 * (Dashboard.tsx). Fanned out, it folds again on Escape or a press anywhere outside it.
 */
export function Wallet({ month, cards, accounts, ledger, categoryText, fanned, fan }: { month: string; cards: MonthCard[]; accounts: AccountCard[]; ledger: (account: string, card: Lifted) => void; categoryText: (id: string | null) => string; fanned: boolean; fan: (open: boolean) => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!fanned) return;
    const away = (event: Event): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) moveTo(() => fan(false));
    };
    const key = (event: KeyboardEvent): void => {
      if (event.key === "Escape") moveTo(() => fan(false));
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [fanned, fan]);
  // (with no month to put in front, the accounts are laid out as they are)
  const open = fanned || cards.length === 0;
  const many = cards.length > 1;
  const toggle = (): void => moveTo(() => fan(!fanned));
  return (
    <section class="wallet" ref={ref} data-open={open ? "" : undefined} aria-label={t("dashMonth")}>
      {cards.map((card) => (
        <Front key={card.currency} card={card} month={month} many={many} accounts={accounts.length} categoryText={categoryText} />
      ))}
      {accounts.length > 0 && (
        <>
          {/* (folded, the stack is a picture of the accounts, opened with the button under it or by pressing it) */}
          <div class="wallet-stack" onClick={open ? undefined : toggle}>
            <ul class="wallet-cards" inert={!open}>
              {accounts.map((a, i) => (
                <li key={a.id} class={`wallet-card ${cardClass(i)}`}>
                  <button type="button" class="wallet-card-face" onClick={() => ledger(a.id, { id: a.id, name: a.name, kind: a.kind, currency: a.currency, index: i })}>
                    {/* (fanned out, each card shows this much of itself, and the last one all of it) */}
                    <span class="wallet-card-top">
                      <span class="wallet-card-name">{a.name}</span>
                      {a.spent > 0 && (
                        <span class="wallet-card-spent">
                          <span class="wallet-card-spent-label">{t("walletCardSpent")}</span>
                          <span class="wallet-card-spent-amount">{amountText(a.spent, a.currency)}</span>
                        </span>
                      )}
                    </span>
                    <span class="wallet-card-facts">
                      <span>
                        {kindText(a.kind)} · {a.currency}
                      </span>
                      <span>{t("homeAccountLines", { n: a.lines })}</span>
                      {a.last && <span>{t("homeAccountLast", { at: dateText(Date.parse(a.last)) })}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {cards.length > 0 && (
            <button type="button" class="wallet-toggle" aria-expanded={open} onClick={toggle}>
              {open ? t("walletClose") : t("walletOpen", { n: accounts.length })}
            </button>
          )}
        </>
      )}
    </section>
  );
}

/**
 * The card an account's transactions open under, when they were opened from it: the same card, so that it is seen to
 * lift out of the wallet and stay at their head (move.ts pairs the two by the name they move under).
 */
export function CardHead({ card }: { card: Lifted }) {
  return (
    <div class={`wallet-card ledger-card ${cardClass(card.index)}`}>
      <div class="wallet-card-face">
        <span class="wallet-card-top">
          <span class="wallet-card-name">{card.name}</span>
        </span>
        <span class="wallet-card-facts">
          <span>
            {kindText(card.kind)} · {card.currency}
          </span>
        </span>
      </div>
    </div>
  );
}
