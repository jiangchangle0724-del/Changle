/**
 * 已转, opened: who paid whom, how much, and when it was marked; and taking that back, for one marked by mistake
 * (Steve, 2026-12-22: it could only be done from the foot of 结清). From its row in 账目 or in 结清, and from its
 * amount in 结清's picture. Taken back, a toast says so, with the way to have it as it was.
 */
import { Undo2 } from "lucide-react";
import { useRef } from "react";
import type { Lang } from "../i18n";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import type { Ledger, Transfer } from "./core";
import { money } from "./format";
import { whenText } from "./history";
import { aroundLine, transferLine } from "./lines";
import { FromTo } from "./parts";
import { record } from "./syncing";
import { say } from "./words";

/** Take back a payment marked as made; the toast that says so can put it back. */
export function useTakeBack(ledger: string, lang: Lang) {
  const toast = useToast();
  return (id: string) => {
    if (!record(ledger, { do: "out", entry: id, at: Date.now() })) return toast(say(lang, "notSaved"), { tone: "warning" });
    toast(say(lang, "paidUndone"), { action: { label: say(lang, "paidAfterAll"), onClick: () => record(ledger, { do: "back", entry: id }) } });
  };
}

export function PaidSheet({ ledger, id, me, lang, mayChange, onClose }: { ledger: Ledger; /** the payment open; null: none */ id: string | null; me: string | undefined; lang: Lang; /** not on a locked ledger, nor through a 查看链接 */ mayChange: boolean; onClose: () => void }) {
  const takeBack = useTakeBack(ledger.id, lang);
  const found = ledger.entries.find((e): e is Transfer => e.id === id && e.kind === "transfer");
  // (kept while the sheet slides away, so it doesn't empty on its way out)
  const last = useRef(found);
  if (found) last.current = found;
  const t = last.current;
  const around = t && aroundLine(ledger, t, me, lang);
  return (
    <Sheet
      open={!!found}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={t ? transferLine(ledger, t, me, lang) : ""}
      footer={
        t &&
        mayChange && (
          <Button
            tone="quiet"
            size="lg"
            block
            icon={Undo2}
            onClick={() => {
              onClose();
              takeBack(t.id);
            }}
          >
            {say(lang, "undoPaid")}
          </Button>
        )
      }
    >
      {t && (
        <div className="split-step">
          <FromTo ledger={ledger} from={t.from} to={t.to} />
          <p className={`split-figure ${sizeClass(money(t.amount, ledger.currency, lang))}`}>{money(t.amount, ledger.currency, lang)}</p>
          <p className="split-note">{say(lang, "paidWhen", { when: whenText(t.at, Date.now(), lang) })}</p>
          {around && <p className="split-note">{around}</p>}
          {mayChange && <p className="split-note">{say(lang, "paidWrong")}</p>}
        </div>
      )}
    </Sheet>
  );
}
