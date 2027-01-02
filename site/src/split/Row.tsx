/** An expense as its row in the list says it, there and wherever one is about to be recorded (SayIt.tsx). */
import { CornerDownRight, Diff, HandCoins, Paperclip } from "lucide-react";
import type { Lang } from "../i18n";
import { comesTo, movesOf, passing } from "./carry";
import { coveredBy, coverOf, type Entry, type Expense, type Ledger } from "./core";
import { money, signedMoney } from "./format";
import { rowPart } from "./glance";
import { categoryOf } from "./kinds";
import { calledOf, carriedLine, CATEGORY_WORD, extrasText, offsetLine, paidBy, sharedHow } from "./lines";
import { KindMark } from "./parts";
import { paidInOf } from "./rates";
import { say } from "./words";

/** 代付 (cover.ts): what somebody has to pay in somebody else's place so far (below nothing: to get); nothing by a line that another took the place of. */
const comesOf = (e: Expense, l: Ledger): number => (coverOf(l, e.payer)?.id === e.id ? coveredBy(l, e) : 0);

/** What an expense's row (or a payment's) says at its end: the sum, and what it leaves you owed or owing. */
export function RowValue({ e, ledger, me, lang }: { e: Entry; ledger: Ledger; me: string | undefined; lang: Lang }) {
  const part = rowPart(e, ledger, me);
  const refund = e.kind === "expense" && e.refund;
  // (代付: what it comes to so far)
  const amount = e.kind === "expense" && e.covers ? comesOf(e, ledger) : e.amount;
  const paid = e.kind === "expense" && paidInOf(e, ledger);
  const tone = part?.word === "rowLent" ? "is-owed"
    : part?.word === "rowBorrowed" ? "is-owing"
    : part?.word === "rowOwn" ? "is-quiet"
    : part?.word === "rowNone" ? "is-quiet is-none" : "";
  return (
    <span className="split-row-value">
      <span className="split-row-amount">
        {refund && <span className="ui-visually-hidden">{say(lang, "refund")} </span>}
        {/* (a payment: with the interest paid on it, and how much that was) */}
        {signedMoney(refund ? -amount : Math.abs(amount) + (e.kind === "transfer" ? (e.late ?? 0) : 0), ledger.currency, lang)}
        {e.kind === "transfer" && !!e.late && <small>{say(lang, "lateIn", { amount: money(e.late, ledger.currency, lang) })}</small>}
        {paid && <small>{signedMoney(refund ? -paid.amount : paid.amount, paid.currency, lang)}</small>}
      </span>
      {part && (
        <span className={`split-row-part ${tone}`}>
          {part.word === "rowLent" || part.word === "rowBorrowed" ? say(lang, part.word, { amount: money(part.amount, ledger.currency, lang) }) : say(lang, part.word)}
        </span>
      )}
    </span>
  );
}

/** Of what was brought from another ledger, once some of it has been paid by itself: what is left, or that none is. (Where money goes through somebody, how many of the transfers: Carry.tsx says why.) */
function leftOver(e: Expense, ledger: Ledger, lang: Lang): string {
  const moves = movesOf(ledger, e);
  if (!moves.some((m) => m.paid)) return "";
  const open = moves.filter((m) => !m.paid && !m.squared);
  const line = !open.length ? say(lang, "partAll") : passing(moves).amount ? say(lang, "partCount", { n: moves.length, paid: moves.length - open.length }) : say(lang, "partRow", { amount: money(comesTo(open), ledger.currency, lang) });
  return ` · ${line}`;
}

/** All an expense's row says. `day`: the day it was spent, where no heading over it says so (SayIt.tsx). */
export function ExpenseRow({ e, ledger, me, lang, day }: { e: Expense; ledger: Ledger; me: string | undefined; lang: Lang; day?: string }) {
  const extras = extrasText(e.tip, e.tax, e.paidIn?.currency ?? ledger.currency, lang);
  const kind = categoryOf(e);
  // (brought from another ledger, an amount changed between two people, or one paying for the other: nothing bought, so no kind; who is owed and who owes)
  if (e.carried || e.offset)
    return (
      <>
        <span className="split-kind-mark is-neutral" aria-hidden="true">{e.carried ? <CornerDownRight /> : e.covers ? <HandCoins /> : <Diff />}</span>
        <span className="split-row-text">
          <strong>{calledOf(e, lang)}</strong>
          <span>
            {e.carried ? carriedLine(e, ledger, me, lang) : offsetLine(e, ledger, me, lang, e.covers ? comesOf(e, ledger) : 0)}
            {e.carried && leftOver(e, ledger, lang)}
          </span>
        </span>
        <RowValue e={e} ledger={ledger} me={me} lang={lang} />
      </>
    );
  return (
    <>
      {/* its kind of spending: picked, read off its receipt, or what its words say (kinds.ts) */}
      <KindMark key={kind} kind={kind} />
      <span className="split-row-text">
        {/* (what it was for; with no note, where: the business its receipt named; or its kind) */}
        <span className="split-row-title">
          <strong className={calledOf(e, lang) ? undefined : "is-quiet"}>{calledOf(e, lang) ?? say(lang, "noNote")}</strong>
          {/* with receipt photos: a clip, which opening the expense shows */}
          {!!e.files?.length && (
            <>
              <Paperclip aria-hidden="true" />
              <span className="ui-visually-hidden"> {say(lang, "photoMark")}</span>
            </>
          )}
        </span>
        <span>
          {day && <>{day} · </>}
          {paidBy(e, ledger, me, lang)}
          {!e.items && <> · {sharedHow(e, ledger, me, lang)}</>}
          <span className="ui-visually-hidden"> · {say(lang, CATEGORY_WORD[kind])}</span>
        </span>
        {e.items && <span className="split-row-status">{sharedHow(e, ledger, me, lang)}</span>}
        {/* the tip and tax its receipt said, in the currency it was paid in */}
        {extras && <span className="split-row-extras">{extras}</span>}
      </span>
      <RowValue e={e} ledger={ledger} me={me} lang={lang} />
    </>
  );
}
