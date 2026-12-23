/**
 * 算账, tapped on 约时间's ticket once a gathering has begun (table.ts): 记一笔 at once, with everyone who
 * was there in it. Nobody types a name; the amount is all there is to say. The ledger starts with that
 * expense (syncing.ts, readyLedger): closed before then, there is nothing to clear away.
 *
 * Recorded, it goes back to the ticket, which prints what was spent and who owes what, and where the
 * others come in. With no signal, or with another ledger on the ticket already, it stays here instead,
 * on the ledger's own page, which says how it stands.
 */
import { useEffect, useLayoutEffect, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { track } from "../lib/track";
import { savedName, saveName } from "../online/config";
import { go } from "../router";
import { useStore } from "../store";
import { AddExpense } from "./AddExpense";
import { expensesOf } from "./core";
import { blankDraft } from "./draft";
import { money } from "./format";
import { categoryOf } from "./kinds";
import { startLedger } from "./ops";
import { useSpoken } from "./spoken";
import { newId, useSaved } from "./store";
import { readyLedger, undoLedger } from "./syncing";
import type { Table } from "./table";
import { oweTable, tellTable } from "./tables";
import { say } from "./words";
import { useWorldLight, WorldPicture } from "./World";
import { worldOf } from "./worldname";

/** What the ledger is settled in until someone changes it: the one Start.tsx offers. */
const CURRENCY = "CAD";
/** How long the ticket is waited for. Most of the time it takes under a second. */
const PATIENCE = 5_000;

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

  if (done) {
    const [first] = expensesOf(ledger);
    return (
      <div className={`split-page split-to-ticket is-world-${world}`} ref={page}>
        <WorldPicture world={world} big />
        <p className="split-figure">{first ? money(first.amount, ledger.currency, lang) : ""}</p>
        <p role="status">{say(lang, "tableToTicket")}</p>
      </div>
    );
  }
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
