/**
 * 算账, tapped on 约时间's ticket once a gathering has begun (table.ts): 记一笔 at once, with everyone who
 * was there in it. Nobody types a name; the amount is all there is to say. The ledger starts with that
 * expense (syncing.ts, readyLedger): closed before then, there is nothing to clear away.
 *
 * Recorded, it goes back to the ticket, which prints what was spent and who owes what, and where the
 * others come in. With no signal, or with another ledger on the ticket already, it stays here instead,
 * on the ledger's own page, which says how it stands.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import type { Lang } from "../i18n";
import { track } from "../lib/track";
import { savedName, saveName } from "../online/config";
import { go } from "../router";
import { useStore } from "../store";
import { AddExpense } from "./AddExpense";
import { expensesOf, type Ledger } from "./core";
import { blankDraft } from "./draft";
import { money } from "./format";
import { categoryOf } from "./kinds";
import { startLedger } from "./ops";
import { useSpoken } from "./spoken";
import { newId, useSaved } from "./store";
import { readyLedger, sentAll, undoLedger } from "./syncing";
import type { Table } from "./table";
import { oweTable, tellTable } from "./tables";
import { say } from "./words";
import { useWorldLight, WorldPicture } from "./World";
import { worldOf } from "./worldname";

/** What the ledger is settled in until someone changes it: the one Start.tsx offers. */
const CURRENCY = "CAD";
/** How long the ticket is waited for. Most of the time it takes under a second. */
export const PATIENCE = 5_000;

/** On the way back to the ticket: what was recorded, for the moment that takes. */
export function ToTicket({ ledger, amount, lang }: { ledger: Ledger; amount: number | undefined; lang: Lang }) {
  const world = worldOf(ledger);
  const page = useWorldLight(world);
  return (
    <div className={`split-page split-to-ticket is-world-${world}`} ref={page}>
      <WorldPicture world={world} big />
      <p className="split-figure">{amount === undefined ? "" : money(amount, ledger.currency, lang)}</p>
      <p role="status">{say(lang, "tableToTicket")}</p>
    </div>
  );
}

export function FromTable({ table }: { table: Table }) {
  const { lang } = useStore();
  useSpoken(table.lang);
  const { me: user } = useAccount();
  const saved = useSaved();
  const [again] = useState(saved.held.length > 0);
  const [started] = useState(() => startLedger(newId(), table.name, CURRENCY, table.people));
  useLayoutEffect(() => readyLedger(started, table.me), [started, table.me]);
  const ledger = saved.ledgers.find((l) => l.id === started.id) ?? started;
  const world = worldOf(ledger);
  const page = useWorldLight(world);
  const [told] = useState(() => ({
    ...blankDraft(started, table.me, Date.now()),
    date: table.day,
    // (a dinner's bill is the dinner: its name says what it was for. A weekend away has many)
    ...(categoryOf({ note: table.name }) === "food" ? { note: started.name } : {}),
  }));
  const [done, setDone] = useState(false);

  /** Back to the ticket: the page before this one. */
  const leave = () => {
    window.history.back();
    // (nothing to go back to, for whatever reason; a page that is only slow to come is given its time)
    window.setTimeout(() => window.location.replace(`/when/${table.code}`), 4000);
  };
  useEffect(() => {
    // the phone's own back, or the tab closed, with nothing recorded
    const left = () => undoLedger(started.id);
    // come back to from the ticket, by the phone's forward: there is nothing more to do here
    const again = (e: PageTransitionEvent) => e.persisted && window.location.replace("/split");
    window.addEventListener("pagehide", left);
    window.addEventListener("pageshow", again);
    return () => {
      window.removeEventListener("pagehide", left);
      window.removeEventListener("pageshow", again);
    };
  }, [started.id]);

  const finish = async () => {
    setDone(true);
    // (begun with its first expense: counted as any other that is started here, Start.tsx)
    track(again ? "again" : "start", "split");
    // (nobody signed in, and no name on this phone yet: this is it, as when a ledger is started here)
    const mine = table.people.find((p) => p.id === table.me)!.name;
    if (!user && !savedName().trim()) saveName(mine);
    oweTable(started.id, table);
    if ((await tellTable(started.id, PATIENCE)) === "told") return leave();
    go({ kind: "split", id: started.id }, true);
  };

  if (done) return <ToTicket ledger={ledger} amount={expensesOf(ledger)[0]?.amount} lang={lang} />;
  return (
    <>
      {/* (记一笔 is the whole page: the room's light is read off this) */}
      <div className={`is-world-${world}`} ref={page} hidden />
      <AddExpense
        ledger={ledger}
        me={table.me}
        told={told}
        title={ledger.name}
        lang={lang}
        onClose={() => {
          undoLedger(started.id);
          leave();
        }}
        onSaved={() => void finish()}
        onDeleted={() => undefined}
      />
    </>
  );
}

/**
 * 再记一笔, tapped on a ticket whose bill is in: whoever paid for what came after dinner says how much, and
 * nothing else (LedgerPage.tsx shows this in place of the ledger). Then it is the ticket again. `onStay`:
 * there is no going back there now, or the server hasn't got it yet: it is the ledger's own page.
 */
export function OneMore({ ledger, me, day, lang, onStay }: { ledger: Ledger; me: string | undefined; day: string | undefined; lang: Lang; onStay: (saved?: string) => void }) {
  const [told] = useState(() => ({ ...blankDraft(ledger, me, Date.now()), ...(day ? { date: day } : {}) }));
  /** what was recorded, on the way back */
  const [saved, setSaved] = useState<string>();
  const stay = useRef(onStay);
  stay.current = onStay;
  const leave = () => {
    window.history.back();
    window.setTimeout(() => stay.current(), 4000);
  };
  // come back to from the ticket, by the phone's forward: there is nothing more to do here
  useEffect(() => {
    const again = (e: PageTransitionEvent) => e.persisted && stay.current();
    window.addEventListener("pageshow", again);
    return () => window.removeEventListener("pageshow", again);
  }, []);
  if (saved) return <ToTicket ledger={ledger} amount={expensesOf(ledger).find((e) => e.id === saved)?.amount} lang={lang} />;
  return (
    <AddExpense
      ledger={ledger}
      me={me}
      told={told}
      title={ledger.name}
      lang={lang}
      onClose={leave}
      onSaved={async (id) => {
        setSaved(id);
        // (the ticket asks the server what it comes to)
        if (await sentAll(ledger.id, PATIENCE)) leave();
        else stay.current(id);
      }}
      onDeleted={() => undefined}
    />
  );
}
