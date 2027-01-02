/**
 * 两清 · All Square, at changle.ca/split: who paid what on a trip, and the fewest transfers that
 * square it up. Its screens live inside the site (the site's own components, colours and words in
 * both languages), in a file of their own that loads when someone opens it.
 *
 * A ledger is kept on the server (tools/split), and every phone that has it keeps a copy with
 * whatever it has recorded and not yet sent (store.ts, syncing.ts), so it works with no signal.
 * Nobody needs an account, to start one or to join one (Steve, 2026-12-22). Signed in to
 * changle.ca, the account keeps the ledgers, and every phone signed in to it has them.
 */
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { back, go, mark } from "../router";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import "../ui/base.css";
import { Skeleton } from "../ui/Skeleton";
import { ToastProvider } from "../ui/Toast";
import { viewKeyFrom } from "./invite";
import { settlement } from "./core";
import { FromTable } from "./FromTable";
import { heldCounts } from "./held";
import { GUIDE } from "./manualAt";
import { SAMPLE, SAMPLE_ME, sampleLedger } from "./sample";
import { ExpenseList, ExpenseSearch, Hero, LedgerPage, useSearching, ViewTabs } from "./LedgerPage";
import { Ledgers } from "./Ledgers";
import { LookSheet } from "./Look";
import { bookOf } from "./mailbook";
import { Bar } from "./parts";
import { Seats } from "./Seats";
import { SettleView } from "./SettleView";
import "./split.css";
import { useStartLedger } from "./Start";
import { heldOf } from "./store";
import { setAccount, startSyncing, syncMine } from "./syncing";
import { tableHere, tableTaken } from "./table";
import { tellTables } from "./tables";
import { Viewing } from "./ViewLink";
import { arrive, turn } from "./turns";
import { toolLight, useWorldLight } from "./World";
import { worldOf } from "./worldname";
import { say } from "./words";

export function SplitApp({ id, onBack }: { id?: string; onBack: () => void }) {
  // (an iPhone stuck where its keyboard had it: these pages then scroll by themselves)
  // a tool's light is amber: the room takes it on the list; a ledger's page takes its world's (World.tsx)
  useEffect(() => {
    if (!id) toolLight();
  }, [id]);
  // what this phone recorded and couldn't send goes up while 两清 is open, whichever screen is showing
  useEffect(() => startSyncing(), []);
  // (and a finger that stays down before it lifts has tapped all the same)
  useEffect(() => heldCounts(), []);
  // (and with it, where a table was handed over: its ticket hears which ledger it is, as soon as there is a signal)
  useEffect(() => {
    const tell = () => document.visibilityState === "visible" && void tellTables();
    tell();
    window.addEventListener("online", tell);
    document.addEventListener("visibilitychange", tell);
    return () => {
      window.removeEventListener("online", tell);
      document.removeEventListener("visibilitychange", tell);
    };
  }, []);
  // a table handed over by 约时间's ticket: 记一笔 for everyone who was there, in place of the list
  const [table, setTable] = useState(() => (id ? null : tableHere()));
  useEffect(() => tableTaken(), []);
  useEffect(() => {
    if (id) setTable(null);
  }, [id]);
  // a page turning (turns.ts) goes on once the new page is in: a ledger opened, the list back; or 两清 closed
  useLayoutEffect(() => arrive(), [id]);
  useLayoutEffect(() => () => arrive(), []);
  // Signed in, the account's ledgers and this phone's are made one: now, when the sign-in changes,
  // and whenever the page comes back to the front (another of the account's phones may have
  // started one, or taken one off). Nobody signed in, this phone's are gone over with their spare.
  const { me, status } = useAccount();
  const account = status === "in" && me ? me.id : null;
  const out = status === "out";
  useEffect(() => {
    setAccount(account, out);
    bookOf(account);
    if (!account) return;
    const onFront = () => document.visibilityState === "visible" && void syncMine();
    document.addEventListener("visibilitychange", onFront);
    return () => document.removeEventListener("visibilitychange", onFront);
  }, [account, out]);
  return (
    <ToastProvider>
      {/* (a ledger's page starts afresh for each ledger: which view it was on belongs to that ledger) */}
      <div className="split ui-category-tool">
        {id === GUIDE ? <GuidePage /> : id === SAMPLE ? <SamplePage /> : id ? <OneLedger key={id} id={id} /> : table ? <FromTable table={table} /> : <Ledgers onBack={onBack} />}
      </div>
    </ToastProvider>
  );
}

/** 怎么用: its words and its pictures' list come only when somebody asks for it. (With no signal the site's own guard waits for it: components/ScreenGuard.tsx) */
const Manual = lazy(() => import("./Manual").then((m) => ({ default: m.Manual })));
function GuidePage() {
  const { lang } = useStore();
  const fromSite = useRef(!!mark()?.inSite && !mark()?.sheet);
  const onBack = () => turn("back", () => (fromSite.current ? back() : go({ kind: "split" }, true)), true);
  const coming = (
    <div className="split-page">
      <Bar lang={lang} title={say(lang, "guide")} onBack={onBack} />
      <Skeleton lang={lang} lines={4} slowText={say(lang, "slow")} />
    </div>
  );
  return (
    <Suspense fallback={coming}>
      <Manual onBack={onBack} />
    </Suspense>
  );
}

/** Like a view link, but built locally. Never join, watch, poll or hold this ledger. */
function SamplePage() {
  const { lang } = useStore();
  const { start, sheet } = useStartLedger(lang);
  const [now] = useState(Date.now);
  const ledger = useMemo(() => sampleLedger(lang, now), [lang, now]);
  const plan = useMemo(() => settlement(ledger), [ledger]);
  const [tab, setTab] = useState<"list" | "settle">("list");
  const [query, setQuery] = useState("");
  const { searching, setSearching, searchField, openSearch } = useSearching();
  /** an expense open to read */
  const [reading, setReading] = useState<string | null>(null);
  const graphPage = useRef({});
  const fromSite = useRef(!!mark()?.inSite && !mark()?.sheet);
  const toList = () => turn("back", () => (fromSite.current ? back() : go({ kind: "split" }, true)), true);

  const world = worldOf(ledger);
  const page = useWorldLight(world);

  return (
    <div className={`split-page split-viewing is-world-${world}`} ref={page}>
      <Bar lang={lang} title={ledger.name} onBack={toList} />
      <div className="split-sample-band">
        <span>{say(lang, "sampleBand")}</span>
        <Button size="sm" onClick={start}>{say(lang, "sampleStart")}</Button>
      </div>
      <ViewTabs lang={lang} view={tab} onChange={setTab} />
      {tab === "list" ? (
        <section className="split-panel" id="split-list" role="tabpanel" aria-labelledby="split-list-tab">
          <Hero ledger={ledger} me={SAMPLE_ME} lang={lang} rollFrom={null} />
          <Seats ledger={ledger} me={SAMPLE_ME} lang={lang} />
          {(searching || query) && <ExpenseSearch field={searchField} value={query} onChange={setQuery} onDone={() => setSearching(false)} lang={lang} />}
          <ExpenseList ledger={ledger} me={SAMPLE_ME} lang={lang} query={query} onOpen={setReading} onSearch={searching || query ? undefined : openSearch} />
        </section>
      ) : (
        <section className="split-panel" id="split-settle" role="tabpanel" aria-labelledby="split-settle-tab">
          <SettleView ledger={ledger} me={SAMPLE_ME} lang={lang} plan={plan} graphPage={graphPage.current} viewing />
        </section>
      )}
      <LookSheet ledger={ledger} id={reading} me={SAMPLE_ME} lang={lang} onClose={() => setReading(null)} />
      {sheet}
    </div>
  );
}

/**
 * One ledger's address. Opened by a 查看链接 (its key after the #, as `v=`), a phone that doesn't
 * hold the ledger shows it to look at (ViewLink.tsx). One that does is in the ledger already, so the
 * link opens the ledger's own page, and comes off the address.
 */
function OneLedger({ id }: { id: string }) {
  const [view, setView] = useState(() => viewKeyFrom(window.location.hash));
  // (an invitation pasted over it, in the same tab, is the ledger's own page: LedgerPage takes it from there)
  useEffect(() => {
    const onHash = () => setView(viewKeyFrom(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const looking = view !== null && !heldOf(id);
  useEffect(() => {
    if (view !== null && !looking) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  }, [view, looking]);
  return looking ? <Viewing id={id} view={view} /> : <LedgerPage id={id} />;
}
