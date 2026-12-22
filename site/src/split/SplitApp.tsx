/**
 * 两清 · All Square, at changle.ca/split: who paid what on a trip, and the fewest transfers that
 * square it up. Its screens live inside the site (the site's own components, colours and words in
 * both languages), in a file of their own that loads when someone opens it.
 *
 * A ledger is kept on the server (tools/split), and every phone that has it keeps a copy with
 * whatever it has recorded and not yet sent (store.ts, syncing.ts), so it works with no signal.
 * Starting one needs a changle.ca sign-in, and then the account keeps its ledgers; joining one
 * from an invitation doesn't. It has no card on the Tools tab yet: its address is the only way in.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { back, go, mark } from "../router";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import "../ui/base.css";
import { ToastProvider } from "../ui/Toast";
import { viewKeyFrom } from "./invite";
import { settlement } from "./core";
import { SAMPLE, SAMPLE_ME, sampleLedger } from "./sample";
import { ExpenseList, ExpenseSearch, Hero, LedgerPage, useSearching, ViewTabs } from "./LedgerPage";
import { Ledgers } from "./Ledgers";
import { Bar } from "./parts";
import { Seats } from "./Seats";
import { SettleView } from "./SettleView";
import "./split.css";
import { useStartLedger } from "./Start";
import { heldOf } from "./store";
import { holdSheets } from "./sheetdrag";
import { setAccount, startSyncing, syncMine } from "./syncing";
import { Viewing } from "./ViewLink";
import { arrive, turn } from "./turns";
import { toolLight, useWorldLight } from "./World";
import { worldOf } from "./worldname";
import { say } from "./words";

export function SplitApp({ id, onBack }: { id?: string; onBack: () => void }) {
  // a tool's light is amber: the room takes it on the list; a ledger's page takes its world's (World.tsx)
  useEffect(() => {
    if (!id) toolLight();
  }, [id]);
  // what this phone recorded and couldn't send goes up while 两清 is open, whichever screen is showing
  useEffect(() => startSyncing(), []);
  // a page turning (turns.ts) goes on once the new page is in: a ledger opened, the list back; or 两清 closed
  useLayoutEffect(() => arrive(), [id]);
  useLayoutEffect(() => () => arrive(), []);
  // its sheets follow the finger: dragged down, thrown away, sprung back (sheetdrag.ts)
  useEffect(() => holdSheets(), []);
  // Signed in, the account's ledgers and this phone's are made one: now, when the sign-in changes,
  // and whenever the page comes back to the front (another of the account's phones may have
  // started one, or taken one off).
  const { me, status } = useAccount();
  const account = status === "in" && me ? me.id : null;
  useEffect(() => {
    setAccount(account);
    if (!account) return;
    const onFront = () => document.visibilityState === "visible" && void syncMine();
    document.addEventListener("visibilitychange", onFront);
    return () => document.removeEventListener("visibilitychange", onFront);
  }, [account]);
  return (
    <ToastProvider>
      {/* (a ledger's page starts afresh for each ledger: which view it was on belongs to that ledger) */}
      <div className="split ui-category-tool">
        {id === SAMPLE ? <SamplePage /> : id ? <OneLedger key={id} id={id} /> : <Ledgers onBack={onBack} />}
      </div>
    </ToastProvider>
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
          <ExpenseList ledger={ledger} me={SAMPLE_ME} lang={lang} landed={null} onLanded={() => {}} query={query} onSearch={searching || query ? undefined : openSearch} />
        </section>
      ) : (
        <section className="split-panel" id="split-settle" role="tabpanel" aria-labelledby="split-settle-tab">
          <SettleView ledger={ledger} me={SAMPLE_ME} lang={lang} plan={plan} graphPage={graphPage.current} viewing />
        </section>
      )}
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
