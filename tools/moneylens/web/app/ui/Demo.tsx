import { useEffect, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store } from "../../../src/vault/sync";
import { t } from "../demo-words";
import { type CalendarAt, Shell, Title, TopBar, todayHere, useLang, WaysTo } from "./common";
import { homeDay, homeHeading } from "./greeting";
import { parted } from "./sentence";
import type { BudgetPosition } from "./Budgets";
import type { ReportPosition } from "./Report";
import { Dashboard, HomeWays, Year, Tour } from "./Dashboard";
import { netWorth } from "../../../src/app/balances";
import { WorthInfo } from "./Worth";
import { Nav, type Place } from "./Nav";
import { toTop } from "./motion";
import { moveTo } from "./move";
import type { Lifted } from "./Accounts";
import { askedLast, ledgerPositionIn, lineSheetStep, type LedgerPick, type LedgerPosition } from "./ledger-shared";
import { useBrought, warmTabs } from "./screen";
import { ALL, Budgets, Coming, Goals, Import, Ledger, More, Overview, Privacy, Report, Review, RulesNames, Sort, Trips, Worth } from "./screens";
import { LicenceLink } from "./MonthCard";

const LAID = ["import", "worth", "coming", "ledger", "sort", "review", "overview", "privacy", "budgets", "goals", "trips", "rules", "report", "more"] as const;
/** The demo's places: those of an open vault but its devices, which it has none of. */
const PLACES: readonly Place[] = ["home", "ledger", "import", "budgets", "goals", "trips", "rules", "overview", "report", "privacy"];
type Laid = typeof LAID[number];
const laidOf = (): Laid | null => LAID.includes(history.state?.moneylensDemo) ? history.state.moneylensDemo as Laid : null;
/** How many of the demo's steps the browser stands on (its navigation's home goes back over them all). */
const depthOf = (): number => !laidOf() ? 0 : typeof history.state?.depth === "number" && history.state.depth > 0 ? history.state.depth : 1;
// A guard for the unused door prop: a future import change must not quietly introduce HTTP into the demo.
const noServer: Ask = async () => { throw new Error("demo has no server"); };
const stay = (): void => {};

export function Demo({ vault, store }: { vault: OpenVault; store: Store }) {
  useLang();
  // (whoever looks round the demo opens one screen after another: they all come once the home stands)
  useEffect(() => warmTabs(ALL), []);
  const [laid, setLaid] = useState<Laid | null>(laidOf);
  const [, redraw] = useState(0);
  const [account, setAccount] = useState<string | null>(null);
  const [card, setCard] = useState<Lifted | null>(null);
  const [month, setMonth] = useState<string | undefined>(undefined);
  const [trip, setTrip] = useState<string>();
  // (a figure's lines, opened as in the app: a category's month, or a merchant's charges; and where the screens they
  // were opened from stood, so that Back finds them as they were. Not kept past a reload: the demo starts afresh then)
  const [share, setShare] = useState<LedgerPick | null>(null);
  const [overviewMonth, setOverviewMonth] = useState<string | undefined>(undefined);
  const [budgetPosition, setBudgetPosition] = useState<BudgetPosition>();
  const [reportPosition, setReportPosition] = useState<ReportPosition>();
  useEffect(() => {
    const changed = (): void => {
      if (lineSheetStep()) return; // (the line action sheet's own step: nothing on the screen changes)
      setLaid(laidOf());
      if (laidOf() === "ledger") { setShare(history.state?.share ?? null); setLedgerPosition(ledgerPositionIn(history.state)); setAccount(null); setCard(null); }
    };
    addEventListener("popstate", changed);
    return () => removeEventListener("popstate", changed);
  }, []);
  const lay = (what: Laid, kept?: { share: LedgerPick } | { coming: CalendarAt }): void => {
    askedLast.laid();
    history.pushState({ moneylensDemo: what, depth: depthOf() + 1, ...kept }, "");
    setLaid(what);
  };
  // (as the app's own: a place takes the place of the screen laid now, and the home goes back over them all)
  const go = (place: Place): void => {
    askedLast.drop();
    const depth = depthOf();
    if (place === "home") return depth > 0 ? history.go(-depth) : setLaid(null);
    if (place === "ledger") (setLedgerPosition(undefined), setAccount(null), setCard(null), setShare(null));
    // (a place opened afresh starts afresh, as in the app: only Back finds a screen as it was left)
    if (place === "overview") setOverviewMonth(undefined);
    if (place === "report") setReportPosition(undefined);
    if (place === "budgets") setBudgetPosition(undefined);
    if (laidOf()) history.replaceState({ moneylensDemo: place, depth }, "");
    else history.pushState({ moneylensDemo: place, depth: 1 }, "");
    setLaid(place as Laid);
  };
  // (the place one is at: its top, or the whole of what it shows a part of)
  const part = (): boolean => laid === "ledger" ? !!(account || card || share) : laid === "overview" ? overviewMonth !== undefined : laid === "trips" && trip !== undefined;
  const moving = (place: Place): void => place === (laid ?? "home") && !part() ? toTop() : moveTo(() => { go(place); if (place === laid) scrollTo(0, 0); });
  useBrought(() => { if (laid !== "import") moving("import"); });
  const back = (): void => history.back();
  const props = { vault, back, locked: stay, gone: stay, signedOut: stay };
  const [ledgerPosition, setLedgerPosition] = useState<LedgerPosition>();
  const keepLedger = (position: LedgerPosition): void => {
    setLedgerPosition(position);
    // (as in the app: Safari refuses too many in a short while, and a refusal only leaves the step as it last was)
    try {
      if (laidOf() === "ledger") history.replaceState({ ...history.state, ledger: position }, "");
    } catch { /* (the step keeps its last place) */ }
  };
  const spent = (pick: LedgerPick): void => moveTo(() => { setLedgerPosition(undefined); setAccount(null); setCard(null); setShare(pick); lay("ledger", { share: pick }); });
  const balances = laid === "worth" ? netWorth(store, todayHere()) : null;
  const [touring, setTouring] = useState(false);
  const taxes = (year: string): void => (setReportPosition({ year, top: 0, left: {}, tax: true, asked: true }), lay("report"));
  return <WaysTo.Provider value={(place, coming) => { if (place === "tour") return setTouring(true); if (typeof place === "object") return "trip" in place ? (setTrip(place.trip), lay("trips")) : taxes(place.tax); if (place === "budgets") setBudgetPosition(undefined); lay(place, coming && { coming }); }}><div class="page page-nav" data-at={laid ?? "home"}>
    <TopBar backToApp={document.documentElement.hasAttribute("data-standalone")} />
    <Nav at={laid === "worth" || laid === "coming" ? "home" : laid === "sort" ? "ledger" : laid === "review" ? "overview" : laid ?? "home"} go={moving} places={PLACES} />
    <main class="main">
      <aside class="demo-notice" aria-label={t("demoTag")}>
        <span class="demo-tag" aria-hidden="true">{t("demoTag")}</span>
        <p>{parted(t("demoNotice"))}</p>
        <a href="https://changle.ca/tools/finance"><span class="wide-only">{t("demoAbout")}</span><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h13M13 6.5 18.5 12 13 17.5" /></svg></a>
      </aside>
      {laid === "import" ? <Import {...props} ask={noServer} sort={() => { history.replaceState({ ...history.state, moneylensDemo: "sort", depth: depthOf() }, ""); setLaid("sort"); }} />
        : laid === "ledger" ? <Ledger key={JSON.stringify(share)} at={ledgerPosition} remember={keepLedger} spent={spent} {...props} account={account} card={card} share={share} all={(position) => { setLedgerPosition(position); history.replaceState({ ...history.state, share: undefined }, ""); setShare(null); }} sort={() => lay("sort")} />
        : laid === "sort" ? <Sort {...props} />
        : laid === "budgets" ? <Budgets {...props} at={budgetPosition} remember={setBudgetPosition} spent={spent} />
        : laid === "goals" ? <Goals {...props} importing={() => lay("import")} />
        : laid === "coming" ? <Shell back={back} heading="comingTitle"><Coming store={store} open={(merchant, currency) => spent({ merchant, currency })} /></Shell>
        : laid === "worth" && balances ? <Shell back={back} heading="worthTitle" aside={<WorthInfo data={balances} />}>
          <Worth data={balances} store={store} importing={() => lay("import")} changed={() => { redraw((n) => n + 1); void store.flush(); }}
            ledger={(id) => moveTo(() => { setLedgerPosition(undefined); setShare(null); setAccount(id); setCard(null); lay("ledger"); })} />
        </Shell>
        : laid === "trips" ? <Trips {...props} trip={trip} picked={setTrip} spent={spent} />
        : laid === "rules" ? <RulesNames {...props} />
        : laid === "report" ? <Report {...props} Year={Year} at={reportPosition} remember={setReportPosition} spent={spent} review={(m) => (setMonth(m), lay("review"))} />
        : laid === "review" ? <Review {...props} month={month} picked={setMonth} spent={spent} />
        : laid === "overview" ? <Overview {...props} at={overviewMonth} chosen={setOverviewMonth} spent={spent} report={() => (setReportPosition(undefined), lay("report"))} review={(m) => (setMonth(m), lay("review"))} />
        : laid === "privacy" ? <Privacy {...props} erase={stay} />
        : laid === "more" ? <More back={back} go={moving} places={PLACES} />
        : <section class="hero">
          <div class="home-head">
            <div class="home-hello"><Title quiet home>{homeHeading()}</Title><p class="hint">{homeDay()}</p></div>
            <HomeWays store={store} vault={vault} spent={spent} changed={() => { redraw((n) => n + 1); void store.flush(); }} />
          </div>
          <Dashboard vault={vault} worth={() => lay("worth")} store={store} importing={() => moving("import")} ledger={(id, lifted) => moveTo(() => { go("ledger"); setAccount(id); setCard(lifted ?? null); })} overview={(m) => (setOverviewMonth(m), lay("overview"))} privacy={() => lay("privacy")} budgets={() => (setBudgetPosition(undefined), lay("budgets"))} goals={() => lay("goals")} sort={() => lay("sort")} review={(m) => (setMonth(m), lay("review"))} spent={spent} calendar={() => lay("coming")} taxes={taxes} />
        </section>}
    </main>
    <footer class="foot"><LicenceLink>{t("licences")}</LicenceLink></footer>
    {touring && <Tour done={() => setTouring(false)} />}
  </div></WaysTo.Provider>;
}
