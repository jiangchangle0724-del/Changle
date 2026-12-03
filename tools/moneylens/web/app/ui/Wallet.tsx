// The home's wallet (the app's signature): this month's card in front, and behind it each account as a card of its
// own, stacked. Pressed, the stack fans out and every account can be opened; an account's card opens its
// transactions. While it is fanned out, the rest of the home steps back (styles.css: `.dashboard:has(...)`).
import { useEffect, useId, useRef, useState } from "preact/hooks";
import type { Share } from "../../../src/app/overview";
import { getLang, t } from "../i18n";
import { categoryClass, monthText } from "./charts";
import { amountText, dateText, moneyText } from "./common";
import { kindText } from "./Import";
import { moveTo } from "./move";
import { Figure } from "./figure";
import { dayText } from "./meters";
import { byThen, MonthLine } from "./pace";
import type { AccountKind } from "../../../src/core/model";

/**
 * This month in one currency: what went out, against the same day of last month, and by category. `current`: what had
 * gone out by the end of each day so far; `previous`: the same for each day of last month; `compare`: whether last
 * month had anything to set this one against.
 */
export type MonthCard = { currency: string; spending: number; income: number; net: number; compare: boolean; current: number[]; previous: number[]; shares: Share[]; lines: number };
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

/** Where the month's categories shine on the front card, the largest first: round its right side, clear of the figure. */
const SPOTS: readonly (readonly [number, number])[] = [[94, 12], [68, -2], [104, 58], [82, 36]];

/**
 * The front card's light: the month's largest categories, each a soft glow in its own ink, as large as its share, so
 * that the card takes the colour of where the money went. With nothing sorted yet, a plain cool light.
 */
export function Light({ shares }: { shares: Share[] }) {
  const id = useId();
  const lit = shares.filter((s) => s.amount > 0 && s.category !== null).slice(0, SPOTS.length);
  const whole = lit.reduce((sum, s) => sum + s.amount, 0);
  return (
    <svg class="wallet-light" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <filter id={id} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="11" />
        </filter>
      </defs>
      <g filter={`url(#${id})`}>
        {lit.length === 0 ? (
          <circle class="wallet-light-plain" cx={88} cy={86} r={40} />
        ) : (
          lit.map((s, i) => <circle key={s.category} class={categoryClass(s.category)} cx={SPOTS[i]![0]} cy={SPOTS[i]![1]} r={10 + 38 * Math.sqrt(s.amount / whole)} />)
        )}
      </g>
    </svg>
  );
}

/** Up, down, or level: which way the month stands against the last one, said with a sign beside the words. */
function Way({ ahead }: { ahead: number }) {
  if (ahead === 0) return null;
  return (
    <svg class="wallet-ahead-sign" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ahead > 0 ? "M12 19V5M5.5 11.5 12 5l6.5 6.5" : "M12 5v14M5.5 12.5 12 19l6.5-6.5"} />
    </svg>
  );
}

function Front({ card, month, many, accounts, categoryText }: { card: MonthCard; month: string; many: boolean; accounts: number; categoryText: (id: string | null) => string }) {
  // the day the line has been run to (an index into `current`), or none: today
  const [at, setAt] = useState<number | null>(null);
  const drawn = card.shares.filter((s) => s.amount > 0);
  const whole = drawn.reduce((sum, s) => sum + s.amount, 0);
  let left = 0;
  const list = drawn.map((s) => `${categoryText(s.category)} ${amountText(s.amount, card.currency)}`).join(getLang() === "zh" ? "、" : ", ");
  const last = card.current.length - 1;
  const index = at ?? last;
  const spent = at === null ? card.spending : (card.current[at] ?? 0);
  const then = byThen(card.previous, index);
  const ahead = card.compare && last >= 0 && then !== undefined ? (card.current[index] ?? 0) - then : null;
  const day = (i: number): string => `${month}-${String(i + 1).padStart(2, "0")}`;
  const way = ahead === null || ahead === 0 ? "is-even" : ahead > 0 ? "is-up" : "is-down";
  return (
    <div class={`wallet-front dashboard-month${at === null ? "" : " is-running"}`}>
      <Light shares={card.shares} />
      <p class="wallet-head">
        <span>
          {monthText(month)}
          {many ? ` · ${card.currency}` : ""}
        </span>
        <span>{t("walletCounts", { n: accounts, m: card.lines })}</span>
      </p>
      <p class="wallet-label">{at === null ? t("overviewOut") : t("walletThrough", { day: dayText(day(at), day(last)) })}</p>
      <p class="wallet-amount">
        <Figure text={amountText(spent, card.currency)} value={spent} read="dashboard-amount" minor />
      </p>
      {ahead !== null && (
        <p class={`wallet-ahead ${way}`}>
          <Way ahead={ahead} />
          <span>{ahead === 0 ? t("walletEven") : t(ahead > 0 ? "walletAhead" : "walletBehind", { amount: amountText(Math.abs(ahead), card.currency) })}</span>
        </p>
      )}
      {last >= 0 && <MonthLine current={card.current} previous={card.previous} month={month} currency={card.currency} at={at} onAt={setAt} />}
      {last >= 0 && card.previous.length > 0 && (
        <p class="month-line-key">
          <span class="month-line-key-now">{t("chartCurrent")}</span>
          <span class="month-line-key-then">{t("chartPrevious")}</span>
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
            const x = left;
            left += width;
            return <rect key={s.category ?? "unsorted"} class={categoryClass(s.category)} x={x} y={0} width={Math.max(0, width - 0.6)} height={6} />;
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
