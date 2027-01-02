/**
 * 已转, opened: who paid whom, how much, and when it was marked; and taking that back, for one marked by mistake
 * (Steve, 2026-12-22: it could only be done from the foot of 结清). From its row in 账目 or in 结清, and from its
 * amount in 结清's picture. Taken back, a toast says so, with the way to have it as it was. One that came to this phone's
 * owner says what became of its thank-you, or sends one (Mails.tsx, Thanked).
 */
import { CornerUpLeft, Undo2 } from "lucide-react";
import { useRef } from "react";
import type { Lang } from "../i18n";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { useSendBack, whyNot } from "./Carry";
import { endsOf } from "./carrying";
import type { Ledger, Transfer } from "./core";
import { money } from "./format";
import { whenText } from "./history";
import { aroundLine, partOf, paysLine, transferLine } from "./lines";
import { thankedFor } from "./mailbook";
import { Thanked } from "./Mails";
import { FromTo } from "./parts";
import { record } from "./syncing";
import { say } from "./words";
import { whoseSum } from "./worked";
import { WorkedOut } from "./Worked";

/** Take back a payment marked as made; the toast that says so can put it back. One that wasn't paid but taken to another ledger comes back from there (Carry.tsx). */
export function useTakeBack(ledger: Ledger | undefined, lang: Lang) {
  const toast = useToast();
  const back = useSendBack(ledger, lang);
  return (id: string) => {
    if (!ledger) return;
    const t = ledger.entries.find((e) => e.id === id);
    if (t?.kind === "transfer" && t.moved) return back(t);
    const mail = thankedFor(ledger.id, id);
    if (!record(ledger.id, { do: "out", entry: id, at: Date.now() })) return toast(say(lang, "notSaved"), { tone: "warning" });
    toast(say(lang, mail === "off" ? "paidUndoneNoMail" : mail === "sent" ? "paidUndoneMailed" : "paidUndone"), { action: { label: say(lang, "paidAfterAll"), onClick: () => record(ledger.id, { do: "back", entry: id }) } });
  };
}

export function PaidSheet({ ledger, id, me, lang, mayChange, onClose }: { ledger: Ledger; /** the payment open; null: none */ id: string | null; me: string | undefined; lang: Lang; /** not on a locked ledger, nor through a 查看链接 */ mayChange: boolean; onClose: () => void }) {
  const takeBack = useTakeBack(ledger, lang);
  const found = ledger.entries.find((e): e is Transfer => e.id === id && e.kind === "transfer");
  // (kept while the sheet slides away, so it doesn't empty on its way out)
  const last = useRef(found);
  if (found) last.current = found;
  const t = last.current;
  const around = t && !t.moved && aroundLine(ledger, t, me, lang);
  const both = !!t?.moved && typeof endsOf(t, ledger) !== "string";
  const whole = partOf(ledger, t?.id);
  return (
    <Sheet
      open={!!found}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={t ? (t.moved ? paysLine(ledger, t.from, t.to, me, lang) : transferLine(ledger, t, me, lang)) : ""}
      footer={
        t &&
        mayChange &&
        (!t.moved || both) && (
          <Button
            tone="quiet"
            size="lg"
            block
            icon={t.moved ? CornerUpLeft : Undo2}
            onClick={() => {
              onClose();
              takeBack(t.id);
            }}
          >
            {say(lang, t.moved ? "movedBack" : "undoPaid")}
          </Button>
        )
      }
    >
      {t && (
        <div className="split-step">
          <FromTo ledger={ledger} from={t.from} to={t.to} />
          <p className={`split-figure ${sizeClass(money(t.amount + (t.late ?? 0), ledger.currency, lang))}`}>{money(t.amount + (t.late ?? 0), ledger.currency, lang)}</p>
          {!!t.late && <p className="split-note">{say(lang, "latePaid", { amount: money(t.amount, ledger.currency, lang), late: money(t.late, ledger.currency, lang) })}</p>}
          {t.moved ? (
            <>
              <p className="split-note">{say(lang, "movedBody", { name: t.moved.name })}</p>
              {mayChange && <p className="split-note">{both ? say(lang, "movedBackWhy", { name: t.moved.name }) : whyNot(t, ledger, lang)}</p>}
            </>
          ) : (
            <>
              <p className="split-note">{say(lang, "paidWhen", { when: whenText(t.at, Date.now(), lang) })}</p>
              {whole && <p className="split-note">{say(lang, "paidPartBody", { name: whole })}</p>}
              {around && <p className="split-note">{around}</p>}
              {t.to === me && <Thanked key={t.id} ledger={ledger} t={t} lang={lang} />}
              {mayChange && <p className="split-note">{say(lang, "paidWrong")}</p>}
            </>
          )}
          {/* what it was for, and how it was come by: where whoever it was for stands, with this in it */}
          <WorkedOut key={`sum-${t.id}`} ledger={ledger} id={whoseSum(ledger, t)} me={me} lang={lang} on={{ step: t, of: [] }} folded={mayChange} />
        </div>
      )}
    </Sheet>
  );
}
