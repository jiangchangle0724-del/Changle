/**
 * 上一本没转的带过来 (Steve, 2026-12-24; carry.ts says what it is), in the ledger it came to. Choosing what to bring is
 * Import.tsx; here are:
 *  - CarryNudge, over a ledger's list: another ledger on this phone, there before this one, with some of the same people and
 *    something still to be paid. Dismissed, it doesn't speak of them again.
 *  - CarriedSheet: the entry opened, here or, as a transfer that went there, in the old ledger (Paid.tsx): what it is, who
 *    has paid their part of it by itself, and undoing it.
 */
import { Trash2, Undo2, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { comesTo, movesOf, passing, type Carry, type MoveNow } from "./carry";
import { endsOf, payPart, sendBack, withMoves } from "./carrying";
import { lateOn, type Expense, type Ledger, type Transfer } from "./core";
import { money } from "./format";
import { useDay } from "./Late";
import { inList, paysLine } from "./lines";
import { tonesOf } from "./people";
import { Pick, Picks } from "./Picks";
import { record } from "./syncing";
import { say } from "./words";

/** 《上一本》还有 $120.50 没转完: over the list, for the last one that has, where the sheet doesn't come up by itself (Import.tsx, useImports). */
export function CarryNudge({ carries, lang, onSee, onLeave }: { carries: Carry[]; lang: Lang; onSee: (from: string) => void; onLeave: () => void }) {
  const [c] = carries;
  if (!c) return null;
  return (
    <div className="split-settle-nudge">
      <p>
        <strong>{say(lang, "carryNudge", { name: c.from.name, amount: money(c.may.amount, c.from.currency, lang) })}</strong>
        <small>{say(lang, "carryNudgeWhy")}</small>
      </p>
      <Button size="sm" tone="quiet" onClick={() => onSee(c.from.id)}>{say(lang, "carrySee")}</Button>
      <Button tone="icon" icon={X} label={say(lang, "close")} onClick={onLeave} />
    </div>
  );
}

/** Sending it back, from either end, and saying so. */
export function useSendBack(ledger: Ledger | undefined, lang: Lang) {
  const toast = useToast();
  return (e: Parameters<typeof sendBack>[0]) => {
    if (ledger && sendBack(e, ledger)) return toast(say(lang, e.kind === "expense" ? "carriedSentBack" : "movedCameBack"));
    if (ledger) toast(whyNot(e, ledger, lang), { tone: "warning" });
  };
}

/** Why it can't be undone from this phone, and how it can. */
export function whyNot(e: Expense | Transfer, ledger: Ledger, lang: Lang): string {
  const why = endsOf(e, ledger);
  return e.kind === "expense"
    ? say(lang, why === "locked" ? "carriedLocked" : why === "paid" ? "carriedPaid" : "carriedAway", { name: e.carried?.name ?? "" })
    : say(lang, why === "locked" ? "movedLocked" : why === "paid" ? "movedPaid" : "movedElsewhere", { name: e.moved?.name ?? "" });
}

/** One of the transfers brought over can be marked as paid by itself: once the server knows such a payment (it learns of it a minute after the page does). */
const PARTS: boolean = true;

/** Another tap on a row this soon after the one that ticked it is the same finger again. */
const AGAIN_MS = 1000;

/** 有 $30.00 是先给你、再转给别人的，总数里只算一次: why some transfers come to less than their lines added up, where they do (都转给一个人: whoever collects passes it on). */
export function PassedOn({ moves, ledger, me, currency = ledger.currency, lang }: { moves: Parameters<typeof passing>[0]; /** whose people they are between */ ledger: Ledger; me: string | undefined; currency?: string; lang: Lang }) {
  const { who, amount } = passing(moves);
  if (!amount) return null;
  return <p className="split-note">{say(lang, "passedOn", { who: who.map((id) => inList(ledger, id, me, lang)).join(say(lang, "nameAnd")), amount: money(amount, currency, lang) })}</p>;
}

/**
 * What was brought over, opened: from which ledger, and each transfer it stands for, as that ledger has them. Somebody may
 * pay theirs by itself after it was brought (Steve, 2026-12-25: 我导入了上一份账单，这个人临时给我转了上一份的钱): a tap on it marks it paid, another takes
 * that back, and 结清 has them that much less to pay. And undoing it all. On a phone without that ledger it can only be
 * taken out of this one (that one may be gone for good), and says what that does.
 */
export function CarriedSheet({ ledger, id, me, lang, mayChange, onRemove, onPaid, onClose }: { ledger: Ledger; /** the entry open; null: none */ id: string | null; me: string | undefined; lang: Lang; mayChange: boolean; onRemove: (id: string) => void; /** a transfer marked as paid by itself: its payment. What the row then says of it, if there is anything to say */ onPaid?: (t: { id: string; from: string; to: string }) => string | undefined; onClose: () => void }) {
  const back = useSendBack(ledger, lang);
  const toast = useToast();
  const now = useDay();
  const found = ledger.entries.find((e): e is Expense => e.id === id && e.kind === "expense" && !!e.carried && e.gone === undefined);
  const last = useRef(found);
  if (found) last.current = found;
  // (one from before it kept its transfers is told them as the page opens, carrying.ts; in a locked ledger, that takes nothing, only here)
  const e = useMemo(() => last.current && withMoves(last.current, ledger), [last.current, ledger]);
  const name = e?.carried?.name ?? "";
  const moves = useMemo(() => (e ? movesOf(ledger, e) : []), [ledger, e]);
  const ends = e ? endsOf(e, ledger) : "away";
  const just = useRef<{ id: string; at: number } | null>(null);
  const [told, setTold] = useState<{ id: string; line: string } | null>(null);
  const sum = (n: number) => money(n, ledger.currency, lang);
  const tones = tonesOf(ledger.members);
  const open = moves.filter((m) => !m.paid && !m.squared);
  const paid = moves.filter((m) => m.paid);
  const tap = (m: MoveNow) => {
    if (!e) return;
    if (m.paid) {
      if (just.current?.id === m.paid.id && performance.now() - just.current.at < AGAIN_MS) return;
      haptic(6);
      if (!record(ledger.id, { do: "out", entry: m.paid.id, at: Date.now() })) toast(say(lang, "notSaved"), { tone: "warning" });
      return;
    }
    const made = payPart(ledger, e, m, lateOn(ledger, { amount: m.amount }, now));
    if (!made) return toast(say(lang, "notSaved"), { tone: "warning" });
    haptic(12);
    just.current = { id: made, at: performance.now() };
    const line = onPaid?.({ id: made, from: m.from, to: m.to });
    setTold(line ? { id: made, line } : null);
  };
  return (
    <Sheet
      open={!!found}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "carriedTitle", { name })}
      footer={
        e &&
        mayChange &&
        ends !== "locked" &&
        ends !== "paid" && (
          <Button
            tone="quiet"
            size="lg"
            block
            icon={ends === "away" ? Trash2 : Undo2}
            onClick={() => {
              onClose();
              if (ends === "away") onRemove(e.id);
              else back(e);
            }}
          >
            {say(lang, ends === "away" ? "deleteExpense" : "carriedBack")}
          </Button>
        )
      }
    >
      {e && (
        <div className="split-carry">
          <div>
            <p className={`split-figure ${sizeClass(sum(open.length ? comesTo(open) : e.amount))}`}>{sum(open.length ? comesTo(open) : e.amount)}</p>
            {/* (said as it changes: the figure over it is what is left) */}
            <p className="split-note" role="status">
              {/* (where money goes through somebody, what was paid and what is left don't add up to all of it: the transfers are counted) */}
              {!open.length ? say(lang, "partAll") : !paid.length ? "" : passing(moves).amount ? say(lang, "partCount", { n: moves.length, paid: moves.length - open.length }) : say(lang, "partSome", { all: sum(e.amount), paid: sum(comesTo(paid)) })}
            </p>
          </div>
          <Picks label={say(lang, "carriedTitle", { name })}>
            {moves.map((m) => {
              const line = paysLine(ledger, m.from, m.to, me, lang);
              const amount = sum(m.amount + lateOn(ledger, { amount: m.amount, paid: m.paid?.id, late: m.paid?.late }, now));
              return (
                <Pick
                  key={`${m.from}>${m.to}`}
                  on={!!m.paid || m.squared}
                  fresh={!!m.paid && just.current?.id === m.paid.id}
                  tone={tones[m.from]}
                  line={line}
                  small={m.paid ? (told?.id === m.paid.id ? told.line : say(lang, "paid")) : m.squared ? say(lang, "partSquared") : undefined}
                  amount={amount}
                  way={m.paid || m.squared || !me ? "" : m.to === me ? "is-owed" : m.from === me ? "is-owing" : ""}
                  onTap={PARTS && mayChange && !m.squared ? () => tap(m) : undefined}
                />
              );
            })}
          </Picks>
          <PassedOn moves={open} ledger={ledger} me={me} lang={lang} />
          {PARTS && mayChange && open.length > 0 && <p className="split-note">{say(lang, "partHint")}</p>}
          <p className="split-note">{say(lang, "carriedBody", { name })}</p>
          {mayChange && <p className="split-note">{typeof ends === "string" ? whyNot(e, ledger, lang) : `${say(lang, "carriedBackWhy", { name })}${paid.length ? `${lang === "en" ? " " : ""}${say(lang, "carriedBackPaid")}` : ""}`}</p>}
        </div>
      )}
    </Sheet>
  );
}
