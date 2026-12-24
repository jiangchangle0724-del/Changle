/**
 * 上一本没转的带过来 (Steve, 2026-12-24; carry.ts says what it is). Three pieces:
 *  - CarryNudge, over a ledger's list: another ledger on this phone, there before this one, with some of the same people and
 *    something still to be paid. Dismissed, it doesn't ask about that one again.
 *  - CarrySheet, from there or from ⋯: who is owed and who owes, and one button. That ledger's latest is asked for first
 *    (somebody may have paid since this phone last looked), and with no signal it waits.
 *  - CarriedSheet: the entry opened, here or, as a transfer that went there, in the old ledger (Paid.tsx): what it is, and
 *    sending it back.
 */
import { Check, CornerUpLeft, RotateCcw, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "../i18n";
import type { FxState } from "../tools/fx";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { carriesTo, type Carry } from "./carry";
import { carryOver, endsOf, otherLedgers, sendBack } from "./carrying";
import { convert, paidBy, portionsOf, type Expense, type Ledger, type Transfer } from "./core";
import { decimalsOf, money } from "./format";
import { nameFor } from "./lines";
import { Face, TodaysRates } from "./parts";
import { todaysRate } from "./rates";
import { useSaved } from "./store";
import { hearNow } from "./syncing";
import { say } from "./words";
import { tiny } from "./worldart";
import { worldOf } from "./worldname";

/** As many of the phone's ledgers as are offered at once: the ones last used. */
const MOST = 4;

/** What could come to this ledger from the phone's others, the one last used first. `before`: only from those that were there before it. */
export function useCarries(ledger: Ledger | undefined, me: string | undefined, before = false): Carry[] {
  const saved = useSaved();
  return useMemo(() => (ledger ? carriesTo(ledger, otherLedgers(ledger.id), me, before) : []), [ledger, me, before, saved]);
}

const asked = (into: string, from: string) => `changle.split.carry.${into}.${from}`;
const wasAsked = (into: string, from: string) => {
  try {
    return localStorage.getItem(asked(into, from)) !== null;
  } catch {
    return false;
  }
};

/** 《上一本》还有 $120.50 没转完: over the list, for the last one that has. */
export function CarryNudge({ ledger, carries, lang, onSee }: { ledger: Ledger; carries: Carry[]; lang: Lang; onSee: (from: string) => void }) {
  const [, left] = useState(0);
  const c = carries.find((x) => !wasAsked(ledger.id, x.from.id));
  if (!c) return null;
  const leave = () => {
    try {
      localStorage.setItem(asked(ledger.id, c.from.id), "1");
    } catch {
      // This visit only, on a phone that can't keep it.
    }
    left((n) => n + 1);
  };
  return (
    <div className="split-settle-nudge">
      <p>
        <strong>{say(lang, "carryNudge", { name: c.from.name, amount: money(c.amount, c.from.currency, lang) })}</strong>
        <small>{say(lang, "carryNudgeWhy")}</small>
      </p>
      <Button size="sm" tone="quiet" onClick={() => onSee(c.from.id)}>{say(lang, "carrySee")}</Button>
      <Button tone="icon" icon={X} label={say(lang, "close")} onClick={leave} />
    </div>
  );
}

/** Who is owed and who owes, a line each: those who are owed first, the most first. */
function Sides({ nets, ledger, me, lang, currency }: { nets: Record<string, number>; ledger: Ledger; me: string | undefined; lang: Lang; currency: string }) {
  const sides = ledger.members.filter((m) => nets[m.id]).sort((a, b) => nets[b.id] - nets[a.id]);
  // (those who owe, the most first)
  const rows = [...sides.filter((m) => nets[m.id] > 0), ...sides.filter((m) => nets[m.id] < 0).reverse()];
  return (
    <ul className="split-carry-sides">
      {rows.map((m) => (
        <li key={m.id}>
          <Face name={m.name} ledger={ledger} id={m.id} />
          <strong>{nameFor(ledger, m.id, me, lang)}</strong>
          <span className={nets[m.id] > 0 ? "is-owed" : "is-owing"}>
            {say(lang, nets[m.id] > 0 ? "personGets" : "personOwes")} {money(Math.abs(nets[m.id]), currency, lang)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** 把没转的带过来. `from`: the ledger to begin with, null for the last one used. */
export function CarrySheet({ open, from, onClose, ledger, me, lang, onCarried }: { open: boolean; from: string | null; onClose: () => void; ledger: Ledger; me: string | undefined; lang: Lang; onCarried: (id: string) => void }) {
  const toast = useToast();
  const carries = useCarries(open ? ledger : undefined, me);
  const [picked, setPicked] = useState<string | null>(null);
  const now = carries.find((c) => c.from.id === (picked ?? from)) ?? carries[0];
  // (what it showed stays while the sheet slides away)
  const last = useRef<Carry | undefined>(undefined);
  if (now) last.current = now;
  const c = open ? now : last.current;
  const id = open ? c?.from.id : undefined;
  const [fx, setFx] = useState<FxState | null>(null);
  /** that ledger's latest: being asked for, heard, or nothing answered */
  const [heard, setHeard] = useState<"looking" | "heard" | "away">("looking");
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!open) setPicked(null);
  }, [open]);
  useEffect(() => {
    if (!id) return;
    let live = true;
    setHeard("looking");
    void hearNow(id).then((ok) => live && setHeard(ok ? "heard" : "away"));
    return () => {
      live = false;
    };
  }, [id, again]);

  const abroad = !!c && c.from.currency !== ledger.currency;
  const rate = abroad ? todaysRate(fx?.rates, c.from.currency, ledger.currency) : "";
  const across = abroad ? (n: number) => convert(n, decimalsOf(c.from.currency), rate, decimalsOf(ledger.currency)) ?? 0 : undefined;
  const ready = !!now && heard === "heard" && (!abroad || !!rate);
  const amount = c ? (across && rate ? across(c.amount) : c.amount) : 0;
  const gone = c ? [...new Set(c.stay.flatMap((s) => [s.from, s.to]))].filter((x) => !c.who.has(x)).map((x) => c.from.members.find((m) => m.id === x)?.name ?? "").filter(Boolean) : [];
  // (someone who wasn't at the last one is told of it by being here: said before, not after)
  const strangers = c ? ledger.members.filter((m) => m.id !== me && ![...c.who.values()].includes(m.id)).map((m) => nameFor(ledger, m.id, me, lang)) : [];
  const bring = () => {
    if (!now) return;
    const entry = carryOver(now, ledger, say(lang, "carriedTitle", { name: now.from.name }), across);
    if (!entry) return toast(say(lang, "notSaved"), { tone: "warning" });
    onClose();
    onCarried(entry);
  };
  return (
    <Sheet
      open={open && !!c}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "carryTitle")}
      footer={
        heard === "away" ? (
          <Button tone="quiet" size="lg" block icon={RotateCcw} onClick={() => setAgain((n) => n + 1)}>
            {say(lang, "retry")}
          </Button>
        ) : (
          <Button size="lg" block disabled={!ready} onClick={bring}>
            {say(lang, "carryDo", { amount: money(amount, abroad && !rate && c ? c.from.currency : ledger.currency, lang) })}
          </Button>
        )
      }
    >
      {abroad && <TodaysRates onChange={setFx} />}
      {c && (
        <div className="split-carry">
          {carries.length > 1 && (
            <ul className="split-hub-people" aria-label={say(lang, "carryWhich")}>
              {carries.slice(0, MOST).map((x) => {
                const on = x.from.id === c.from.id;
                return (
                  <li key={x.from.id}>
                    <button type="button" className={`split-hub-person${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => setPicked(x.from.id)}>
                      <img className="split-carry-world" src={tiny(worldOf(x.from))} alt="" draggable={false} />
                      <span className="split-hub-who">
                        <span className="split-hub-name">{x.from.name}</span>
                        <span className="split-hub-stands">{money(x.amount, x.from.currency, lang)}</span>
                      </span>
                      {on && <Check aria-hidden="true" className="split-hub-check" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="split-note">{say(lang, "carryBody", { name: c.from.name })}</p>
          <Sides nets={c.nets} ledger={ledger} me={me} lang={lang} currency={c.from.currency} />
          {c.late && <p className="split-note">{say(lang, "carryLate")}</p>}
          {gone.length > 0 && <p className="split-note">{say(lang, "carryStay", { who: gone.join(say(lang, "nameAnd")), n: c.stay.length })}</p>}
          {strangers.length > 0 && <p className="split-note">{say(lang, "carrySeen", { who: strangers.join(say(lang, "nameAnd")) })}</p>}
          {abroad && <p className="split-note">{rate ? say(lang, "carryRate", { from: c.from.currency, rate, to: ledger.currency }) : say(lang, "carryNoRate")}</p>}
          <p className="split-note" role="status">
            {heard === "looking" ? say(lang, "carryLooking") : heard === "away" ? say(lang, "carryAway") : ""}
          </p>
        </div>
      )}
    </Sheet>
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

/** Why it can't be sent back from this phone, and how it can. */
export function whyNot(e: Expense | Transfer, ledger: Ledger, lang: Lang): string {
  const locked = endsOf(e, ledger) === "locked";
  return e.kind === "expense" ? say(lang, locked ? "carriedLocked" : "carriedAway", { name: e.carried?.name ?? "" }) : say(lang, locked ? "movedLocked" : "movedElsewhere", { name: e.moved?.name ?? "" });
}

/**
 * What was brought over, opened: from which ledger, who is owed and who owes, and sending it back. On a phone without that
 * ledger it can only be taken out of this one (that one may be gone for good), and says what that does.
 */
export function CarriedSheet({ ledger, id, me, lang, mayChange, onRemove, onClose }: { ledger: Ledger; /** the entry open; null: none */ id: string | null; me: string | undefined; lang: Lang; mayChange: boolean; onRemove: (id: string) => void; onClose: () => void }) {
  const back = useSendBack(ledger, lang);
  const found = ledger.entries.find((e): e is Expense => e.id === id && e.kind === "expense" && !!e.carried && e.gone === undefined);
  const last = useRef(found);
  if (found) last.current = found;
  const e = last.current;
  const name = e?.carried?.name ?? "";
  const nets: Record<string, number> = {};
  if (e) {
    for (const [who, n] of Object.entries(paidBy(e))) nets[who] = (nets[who] ?? 0) + n;
    for (const [who, n] of Object.entries(portionsOf(e, ledger))) nets[who] = (nets[who] ?? 0) - n;
  }
  const ends = e ? endsOf(e, ledger) : "away";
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
        ends !== "locked" && (
          <Button
            tone="quiet"
            size="lg"
            block
            icon={ends === "away" ? Trash2 : CornerUpLeft}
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
          <p className={`split-figure ${sizeClass(money(e.amount, ledger.currency, lang))}`}>{money(e.amount, ledger.currency, lang)}</p>
          <Sides nets={nets} ledger={ledger} me={me} lang={lang} currency={ledger.currency} />
          <p className="split-note">{say(lang, "carriedBody", { name })}</p>
          {mayChange && <p className="split-note">{typeof ends === "string" ? whyNot(e, ledger, lang) : say(lang, "carriedBackWhy", { name })}</p>}
        </div>
      )}
    </Sheet>
  );
}
