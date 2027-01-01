import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { askOver, codeIn, draftAccount, enter, keep, leave, open, standing, type Ask, type AccountDraft, type Entered } from "../../../src/app/door";
import { CONSENT_ITEMS, type ConsentItem } from "../../../src/core/consent";
import { DoorArt } from "./art";
import type { OpenVault } from "../../../src/vault/crypto";
import { accounts, imports, sameAccounts, txns } from "../../../src/app/ledger";
import { unsureMoves } from "../../../src/app/moves";
import { shopsHere } from "../../../src/app/shops";
import type { AccountKind } from "../../../src/core/model";
import type { Store } from "../../../src/vault/sync";
import { forgetCache } from "../../../src/web/idbcache";
import { HttpRemote } from "../../../src/web/remote";
import { t, type Key } from "../first-words";
import { amountText, type CalendarAt, Note, Shell, SyncLine, SyncRecovery, Title, todayHere, TopBar, useLang, WaysTo } from "./common";
import { MARK, Sign, signOf } from "./glyphs";
import { homeDay, homeHeading } from "./greeting";
import { dayText } from "./meters";
import { Nav, type Place } from "./Nav";
import type { Lifted } from "./Accounts";
import { askedLast, ledgerPositionIn, lineSheetStep, type LedgerPosition, type LedgerPick } from "./ledger-shared";
import { openRoom } from "./room";
import { beginUsage, countUsage, rememberSource } from "./usage";
import { Dashboard, HomeWays, Year } from "./Dashboard";
import { netWorth } from "../../../src/app/balances";
import { WorthInfo } from "./Worth";
import { onIPhone, standalone } from "./install";
import { AppNotices } from "./AppNotices";
import type { BudgetPosition } from "./Budgets";
import type { ReportPosition } from "./Report";
import { SurveyInvite } from "./HomeNotices";
import { checkBuild, screen, useNavigation, warmTabs } from "./screen";
import { Budgets, Coming, Goals, Import, Ledger, More, Overview, Privacy, Report, Review, RulesNames, Sort, TABS, Trips, Worth } from "./screens";

const Devices = screen(() => import("./Devices"), "Devices", (m) => m.Devices, "devices");
const Feedback = screen(() => import("./Feedback"), "Feedback", (m) => m.Feedback, "feedbackTitle");
const Survey = screen(() => import("./Survey"), "Survey", (m) => m.Survey, "surveyTitle");
const Owner = screen(() => import("./Owner"), "Owner", (m) => m.Owner, "ownerTitle");
const EraseNow = screen(() => import("./Erase"), "Erase", (m) => m.EraseNow, "eraseTitle");
const LegalDoc = screen(() => import("./Consent"), "Consent", (m) => m.LegalDoc, "legalTitle");
const Heard = screen(() => import("./Heard"), "Heard", (m) => m.Heard, null, () => null);
const ClosingNoNew = screen(() => import("./Closing"), "Closing", (m) => m.ClosingNoNew, "closingNewTitle");
const ClosingNotice = screen(() => import("./Closing"), "Closing", (m) => m.ClosingNotice, null);
const Consent = screen(() => import("./Consent"), "Consent", (m) => m.Consent, (props) => props.needed.length === CONSENT_ITEMS.length ? "consentTitle" : "consentTitleAgain");

type View =
  | { at: "starting" }
  | { at: "signed-out"; note?: Key }
  | { at: "trouble"; why: "offline" | "server" | "busy" }
  | { at: "new"; note?: Key }
  | { at: "open"; vault: OpenVault; note?: Key }
  /** What the account has still to agree to (CON-1, 1.22), before making a vault or, for one already made, opening it. */
  | { at: "consent"; needed: ConsentItem[]; then: { at: "new" } | { at: "account"; vault: string } };

const ENTERED: Partial<Record<Entered, Key>> = { code: "outCode", "not-admitted": "outNotAdmitted", closed: "outClosed", "too-many": "outTooMany", "slow-down": "busy", "try-again": "outTryAgain" };

/**
 * A vault is shown once the merchants the app knows are here (shops.ts): its lines are filed and named by them. Where
 * they do not come there is no connection, or their file went with an older build than the one that is live now.
 */
async function shown(vault: OpenVault): Promise<View> {
  if (await shopsHere()) return { at: "open", vault };
  if ((await checkBuild()) === "changed") location.reload();
  return { at: "trouble", why: "offline" };
}

/**
 * Where the page stands when it opens: a handoff code in the address is traded first, and taken out of the address
 * before anything else. `closing`: told whether MoneyLens is closing, and from when (ADM-5), as the server said.
 */
async function arrive(ask: Ask, closing: (at: number | null) => void): Promise<View> {
  const code = codeIn(location.hash);
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  if (code) {
    const entered = await enter(ask, code);
    if (entered === "offline" || entered === "server") return { at: "trouble", why: entered };
    if (entered !== "ok") return { at: "signed-out", note: ENTERED[entered] };
  }
  const stands = await standing(ask);
  if (stands.at === "no-vault" || stands.at === "vault") {
    closing(stands.closing);
    // (fetched while the vault is still being opened, or made)
    void shopsHere();
  }
  if (stands.at === "trouble") return stands;
  if (stands.at === "signed-out") return { at: "signed-out", note: stands.why === "not-admitted" ? "outNotAdmitted" : stands.why === "closed" ? "outClosed" : undefined };
  const then = stands.at === "no-vault" ? ({ at: "new" } as const) : ({ at: "account", vault: stands.vault } as const);
  // (while MoneyLens is closing no vault is begun, so there is nothing to agree to before one: ADM-5)
  if (stands.at === "no-vault" && stands.closing !== null) return { at: "new" };
  if (stands.consent.length > 0) return { at: "consent", needed: stands.consent, then };
  if (then.at !== "account") return then;
  const opened = await open(ask, then.vault);
  if (opened.ok) return shown(opened.vault);
  if (opened.why === "signed-out") return { at: "signed-out" };
  return { at: "trouble", why: opened.why === "offline" ? "offline" : opened.why === "busy" ? "busy" : "server" };
}

/** The screens laid over another, each a step of the browser's history, and the screens each may be laid over. */
const LAID = { devices: ["new", "open"], import: ["open"], ledger: ["open"], worth: ["open"], coming: ["open"], sort: ["open"], review: ["open"], overview: ["open"], privacy: ["open"], budgets: ["open"], goals: ["open"], trips: ["open"], rules: ["open"], report: ["open"], more: ["open"], feedback: ["open"], owner: ["open"], survey: ["open"], erase: ["open"], "doc-terms": ["consent", "open"], "doc-privacy": ["consent", "open"], "doc-disclaimers": ["consent", "open"] } as const;
type Laid = keyof typeof LAID;
/** Which laid screen a step of the browser's history is, if it is one: any of `LAID`, so that a screen added there is one here too. */
const laidOf = (state: unknown): Laid | null => {
  const said = typeof state === "object" && state !== null ? (state as { moneylens?: unknown }).moneylens : undefined;
  return typeof said === "string" && Object.hasOwn(LAID, said) ? (said as Laid) : null;
};
const laysOver = (laid: Laid, at: string): boolean => (LAID[laid] as readonly string[]).includes(at);
/** How many laid steps the browser stands on: none on the page's own step (the navigation's home goes back this many). */
const depthOf = (state: unknown): number => {
  if (!laidOf(state)) return 0;
  const depth = (state as { depth?: unknown }).depth;
  return typeof depth === "number" && Number.isInteger(depth) && depth > 0 ? depth : 1;
};

/**
 * What a laid step of the browser's history keeps besides its screen, so that the page loaded again on it (a phone
 * does that to a tab left behind), or "forward" to it, shows the same: the category a ledger was opened for
 * (`share`), the month an overview showed (`month`). No amounts, only which.
 */
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const shareIn = (state: unknown): LedgerPick | null => {
  const kept = typeof state === "object" && state !== null ? (state as { share?: unknown }).share : undefined;
  if (typeof kept !== "object" || kept === null) return null;
  if ("ask" in kept && typeof kept.ask === "string") return { ask: kept.ask };
  const merchant = (kept as Record<string, unknown>).merchant;
  if (merchant !== undefined) {
    const currency = (kept as Record<string, unknown>).currency;
    const month = (kept as Record<string, unknown>).month;
    return typeof merchant === "string" && merchant.trim().length > 0 && merchant.length <= 200 && typeof currency === "string" && /^[A-Z]{3}$/.test(currency)
      && (month === undefined || (typeof month === "string" && MONTH.test(month)))
      ? { merchant, currency, ...(typeof month === "string" ? { month } : {}) } : null;
  }
  const { month, currency, category, kind } = kept as Record<string, unknown>;
  return typeof month === "string" && MONTH.test(month) && typeof currency === "string" && /^[A-Z]{3}$/.test(currency) && (category === null || (typeof category === "string" && category.length <= 100))
    && (kind === undefined || kind === "income")
    ? { month, currency, category, ...(kind === "income" ? { kind } : {}) } : null;
};
const monthIn = (state: unknown): string | undefined => {
  const month = typeof state === "object" && state !== null ? (state as { month?: unknown }).month : undefined;
  return typeof month === "string" && MONTH.test(month) ? month : undefined;
};

/** The report's place, kept on its own history step so Back survives a reloaded ledger too. */
const reportIn = (state: unknown): ReportPosition | undefined => {
  const kept = typeof state === "object" && state !== null ? (state as { report?: unknown }).report : undefined;
  if (typeof kept !== "object" || kept === null) return undefined;
  const { year, top, left, open, table, tax, asked } = kept as Record<string, unknown>;
  const scroll = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
  if (typeof year !== "string" || !/^\d{4}$/.test(year) || !scroll(top) || typeof left !== "object" || left === null || Array.isArray(left)) return undefined;
  const positions = Object.entries(left);
  if (!positions.every(([currency, n]) => /^[A-Z]{3}$/.test(currency) && scroll(n))) return undefined;
  return { year, top, left: Object.fromEntries(positions) as Record<string, number>, ...(typeof open === "string" && open.length <= 80 ? { open } : {}), ...(typeof table === "boolean" ? { table } : {}), ...(typeof tax === "boolean" ? { tax } : {}), ...(asked === true ? { asked } : {}) };
};

/** The one way this page asks the server anything. Made once: a new one at every drawing would start the page over each time. */
const SERVER = askOver();

export function App({ ask: baseAsk = SERVER }: { ask?: Ask }) {
  const [owner, setOwner] = useState(false);
  const ask = useCallback<Ask>(async (action, body, parting) => {
    const answer = await baseAsk(action, body, parting);
    if (action === "vault") setOwner(answer?.status === 200 && answer.json.owner === true);
    if (answer?.status === 401) setOwner(false);
    return answer;
  }, [baseAsk]);
  useEffect(() => { rememberSource(); }, []);
  useLang();
  const [view, setView] = useState<View>({ at: "starting" });
  useEffect(() => view.at === "open" ? warmTabs(TABS) : undefined, [view.at]);
  const signedIn = view.at === "open" || view.at === "new" || view.at === "consent";
  useEffect(() => signedIn ? beginUsage(ask) : undefined, [signedIn, ask]);
  useEffect(() => { if (view.at === "open") countUsage("vault-opened"); }, [view.at]);
  /**
   * The consent screen's boxes, kept here so that a document read over it leaves them ticked (Consent.tsx), and emptied
   * whenever the page stands anywhere else: signed out, the next account meets them unticked (CON-1).
   */
  const [consentTicks, setConsentTicks] = useState<ConsentItem[]>([]);
  useEffect(() => {
    if (view.at !== "consent") setConsentTicks([]);
  }, [view.at]);
  /** MoneyLens is closing, from when (ADM-5), as the server said when the page last asked where it stands. */
  const [closing, setClosing] = useState<number | null>(null);
  const start = useCallback(() => {
    setView({ at: "starting" });
    void arrive(ask, setClosing).then(setView);
  }, [ask]);
  useEffect(start, [start]);
  // The trip to changle.ca can leave the installed window behind. Check its own session
  // once on return. A missing cookie must never start another trip.
  useEffect(() => {
    if (view.at !== "signed-out" || !standalone()) return;
    const returned = () => { if (document.visibilityState === "visible") start(); };
    document.addEventListener("visibilitychange", returned);
    return () => document.removeEventListener("visibilitychange", returned);
  }, [view.at, start]);
  /** Asks again where things stand, for a screen whose vault the server says is gone or not the one held now: a vault gone is said to be. */
  const startOver = useCallback(() => {
    // Reopening must also leave the screen that discovered a stale vault/session. Unlike the old locked screen,
    // an automatically opened vault would otherwise still allow that history step (for example Import) over it.
    const depth = depthOf(history.state);
    setLaid(null);
    if (depth > 0) history.go(-depth);
    setView({ at: "starting" });
    void arrive(ask, setClosing).then((next) => setView(next.at === "new" ? { at: "new", note: "newGone" } : next));
  }, [ask]);

  // A screen laid over the one a signed-in person is on, which stays as it is behind it (an open vault stays open, and
  // the session still ends at its server time limits). The browser's own "back" closes it, as it closes a sheet on changle.ca: opening it is
  // one step of the browser's history, and closing it is going back that step. Whether it is shown is whether the step
  // the browser stands on is that step: so a page that is loaded again on it shows it again, and "back" never needs
  // pressing twice.
  const [laid, setLaid] = useState<Laid | null>(() => laidOf(history.state));
  useEffect(() => { if (view.at === "open" && laid === "review") countUsage("review-opened"); else if (view.at === "open" && laid === "report") countUsage("report-opened"); }, [laid, view.at]);
  // which account the transactions screen shows first (none: all of them); not a step of its own, so a page loaded
  // again on that screen shows all of them
  const [ledgerAccount, setLedgerAccount] = useState<string | null>(null);
  // the month the review laid over tells first (none: the latest gone by)
  const [reviewMonth, setReviewMonth] = useState<string | undefined>(undefined);
  const review = (month?: string): void => {
    setReviewMonth(month);
    lay("review");
  };
  // (and the card it was opened from in the wallet, which its screen keeps at its head: Accounts.tsx)
  const [ledgerCard, setLedgerCard] = useState<Lifted | null>(null);
  // (or the category of the overview's "where the money went" it was opened from, only its lines; and the month the
  // person chose on the overview, which it shows again when they come back to it from a screen laid over it)
  // (both kept with their step of the history too: `shareIn`, `monthIn`)
  const [ledgerShare, setLedgerShare] = useState<LedgerPick | null>(() => laidOf(history.state) === "ledger" ? shareIn(history.state) : null);
  const [overviewMonth, setOverviewMonth] = useState<string | undefined>(() => laidOf(history.state) === "overview" ? monthIn(history.state) : undefined);
  /** The month the overview shows, kept with its step of the history as well. */
  const keepMonth = (month: string): void => {
    setOverviewMonth(month);
    if (laidOf(history.state) === "overview") history.replaceState({ ...(history.state as object), month }, "");
  };
  const [reportPosition, setReportPosition] = useState<ReportPosition | undefined>(() => reportIn(history.state));
  const keepReport = (position: ReportPosition): void => {
    setReportPosition(position);
    if (laidOf(history.state) === "report") history.replaceState({ ...(history.state as object), report: position }, "");
  };
  const [budgetPosition, setBudgetPosition] = useState<BudgetPosition>();
  /** The trip its screen tells, by one of its lines (none: the latest). */
  const [trip, setTrip] = useState<string>();
  const [ledgerPosition, setLedgerPosition] = useState<LedgerPosition | undefined>(() => ledgerPositionIn(history.state));
  const keepLedger = (position: LedgerPosition): void => {
    setLedgerPosition(position);
    // (kept at every keystroke of a search: Safari refuses more than about 100 a short while with an error, and a kept
    // place is worth less than the screen, so a refusal only leaves the step as it last was)
    try {
      if (laidOf(history.state) === "ledger") history.replaceState({ ...(history.state as object), ledger: position }, "");
    } catch { /* (the step keeps its last place) */ }
  };
  /** The overview, on the month the home shows (kept with its step of the history), or on the latest. */
  const overview = (month?: string) => { setOverviewMonth(month); lay("overview", month === undefined ? undefined : { month }); };
  const motion = useNavigation(view.at === "open" ? view.vault.id : null, depthOf(history.state));
  const spent = (share: LedgerPick): void => {
    if (!("ask" in share)) countUsage("lines-opened");
    setLedgerPosition(undefined); setLedgerAccount(null); setLedgerCard(null); setLedgerShare(share); lay("ledger", { share });
  };
  /** What is for a year's tax return, on its report: kept with its step, as the report's own place is. */
  const taxes = (year: string): void => {
    const report: ReportPosition = { year, top: 0, left: {}, tax: true, asked: true };
    setReportPosition(report);
    lay("report", { report });
  };
  const lay = useCallback((what: Laid, kept?: { share?: LedgerPick; month?: string; coming?: CalendarAt; report?: ReportPosition }) => {
    askedLast.laid();
    history.pushState({ moneylens: what, depth: depthOf(history.state) + 1, ...kept }, "");
    motion.travel(what, depthOf(history.state), () => setLaid(what));
  }, [motion]);
  /** A laid screen in place of the one laid now, on the same step: "back" from it goes where that one went back to. */
  const relay = useCallback(
    (what: Laid) => {
      if (!laidOf(history.state)) return lay(what);
      history.replaceState({ moneylens: what, depth: depthOf(history.state) }, "");
      motion.travel(what, depthOf(history.state), () => setLaid(what));
    },
    [lay],
  );
  const unlay = useCallback(() => {
    // (when the browser does not stand on that step, there is nothing to go back from, and going back would leave the page)
    if (laidOf(history.state)) history.back();
    else setLaid(null);
  }, []);
  /**
   * A place chosen in the navigation: the home is every laid step gone back over at once; another place takes the
   * place of the screen laid now, so that "back" from any of them is the home, whichever were visited on the way.
   */
  const go = useCallback((place: Place | "erase", tab = false) => {
    askedLast.drop();
    const depth = depthOf(history.state);
    if (place === "home") {
      if (depth > 0) { motion.home(); history.go(-depth); }
      else setLaid(null);
      return;
    }
    if (place === "ledger") (setLedgerPosition(undefined), setLedgerAccount(null), setLedgerCard(null), setLedgerShare(null));
    if (place === "overview") setOverviewMonth(undefined);
    if (place === "report") setReportPosition(undefined);
    if (place === "budgets") setBudgetPosition(undefined);
    if (place === "trips") setTrip(undefined);
    if (laidOf(history.state)) history.replaceState({ moneylens: place, depth }, "");
    else history.pushState({ moneylens: place, depth: 1 }, "");
    motion.travel(place, depthOf(history.state), () => setLaid(place), tab);
  }, [motion]);
  useEffect(() => {
    // (back from that step closes it, and forward to it again opens it again)
    const moved = (event: PopStateEvent): void => {
      if (lineSheetStep()) return; // (the line action sheet's own step: nothing on the screen changes)
      const laid = laidOf(event.state);
      motion.travel(laid, depthOf(event.state), () => {
        setLaid(laid);
        if (laid === "report") setReportPosition(reportIn(event.state));
        if (laid === "ledger") { setLedgerShare(shareIn(event.state)); setLedgerPosition(ledgerPositionIn(event.state)); setLedgerAccount(null); setLedgerCard(null); }
        const month = laid === "overview" ? monthIn(event.state) : undefined;
        if (month !== undefined) setOverviewMonth(month);
      }, false, true);
    };
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, []);

  // A step is its screen only while a screen it may be laid over is behind it. Come to from any other (signed out
  // meanwhile; "forward" on the recovery code's screen; the vault erased, or opened, under it), the page goes back off
  // it, as "back" would: nothing is laid over a later screen that nobody asked for then, and the step is not left
  // behind as one more "back" to press before the page is left. (A page that is still starting is no screen yet.) Done
  // as the screen is drawn, not some time after it; once for each coming to the step, because `laid` is put out with it.
  useLayoutEffect(() => {
    if (!laid || laysOver(laid, view.at) || view.at === "starting") return;
    setLaid(null);
    if (laidOf(history.state)) history.back();
  }, [laid, view.at]);

  const signedOut = (): void => {
    setView({ at: "signed-out" });
    if (!standalone()) location.assign("/enter");
  };
  /** Ends the session on the server. Only when the server says it is over is this browser said to be signed out. */
  const signOut = useCallback(async (): Promise<boolean> => {
    const over = await leave(ask);
    if (over) setView({ at: "signed-out", note: "outLeft" });
    return over;
  }, [ask]);
  const over = laid !== null && laysOver(laid, view.at) ? laid : null;
  // (the navigation of an open vault: not over erasing, which asks for all of the person's attention)
  // (the quick sort files transactions: while it is shown, the transactions are the place it belongs to)
  const at: Place | null = view.at !== "open" || over === "erase" ? null : over === null || over === "worth" || over === "coming" ? "home" : over.startsWith("doc-") ? "privacy" : over === "sort" ? "ledger" : over === "review" ? "overview" : over === "feedback" || over === "owner" || over === "survey" ? "more" : (over as Place);
  const leaving = () => <SignOut signOut={signOut} quiet />;
  return (
    <SyncRecovery.Provider value={() => relay("privacy")}><WaysTo.Provider value={(place, coming) => { if (typeof place === "object") return "trip" in place ? (setTrip(place.trip), lay("trips")) : taxes(place.tax); if (place === "budgets") setBudgetPosition(undefined); lay(place, coming && { coming }); }}><div class={at ? "page page-nav" : "page"} data-at={at ? over ?? at : undefined}>
      <TopBar language={!over && (view.at === "signed-out" || view.at === "consent")} />
      {at && <Nav at={at} go={(place) => go(place, true)} signOut={leaving} feedback={() => lay("feedback")} survey={() => lay("survey")} owner={owner ? () => lay("owner") : undefined} />}
      <main class="main" key={over && over !== "worth" && over !== "coming" ? "devices" : view.at}>
        {/* (asked again when the screen behind it changes: a vault that locked itself meanwhile is not shown as open) */}
        {over === "devices" && <Devices key={view.at} ask={ask} back={unlay} signedOut={() => signedOut()} />}
        {over === "import" && view.at === "open" && <Import ask={ask} vault={view.vault} read={(document) => lay(`doc-${document}`)} back={unlay} sort={() => relay("sort")} locked={startOver} gone={startOver} signedOut={() => signedOut()} />}
        {over === "ledger" && view.at === "open" && <Ledger key={JSON.stringify(ledgerShare)} at={ledgerPosition} remember={keepLedger} spent={spent} vault={view.vault} account={ledgerAccount} card={ledgerCard} share={ledgerShare} all={(position) => {
          setLedgerPosition(position);
          // (all the lines again: a page loaded again on this step shows them all too)
          if (laidOf(history.state) === "ledger") history.replaceState({ ...(history.state as object), share: undefined }, "");
          setLedgerShare(null);
        }} back={unlay} locked={startOver} gone={startOver} signedOut={() => signedOut()} sort={() => lay("sort")} />}
        {over === "sort" && view.at === "open" && <Sort vault={view.vault} back={unlay} locked={startOver} gone={startOver} signedOut={() => signedOut()} />}
        {over === "budgets" && view.at === "open" && <Budgets vault={view.vault} at={budgetPosition} remember={setBudgetPosition} spent={spent} back={unlay} locked={startOver} gone={startOver} signedOut={() => signedOut()} />}
        {over === "goals" && view.at === "open" && <Goals vault={view.vault} back={unlay} importing={() => lay("import")} locked={startOver} gone={startOver} signedOut={() => signedOut()} />}
        {over === "trips" && view.at === "open" && <Trips vault={view.vault} trip={trip} picked={setTrip} spent={spent} back={unlay} locked={startOver} gone={startOver} signedOut={() => signedOut()} />}
        {over === "rules" && view.at === "open" && <RulesNames vault={view.vault} back={unlay} locked={startOver} gone={startOver} signedOut={() => signedOut()} />}
        {over === "report" && view.at === "open" && <Report vault={view.vault} Year={Year} at={reportPosition} remember={keepReport} spent={spent} back={unlay} review={review} locked={startOver} gone={startOver} signedOut={() => signedOut()} />}
        {over === "overview" && view.at === "open" && <Overview vault={view.vault} at={overviewMonth} chosen={keepMonth} back={unlay} report={() => (setReportPosition(undefined), lay("report"))} review={review} spent={spent} locked={startOver} gone={startOver} signedOut={() => signedOut()} />}
        {over === "review" && view.at === "open" && <Review vault={view.vault} month={reviewMonth} picked={setReviewMonth} spent={spent} back={unlay} locked={startOver} gone={startOver} signedOut={() => signedOut()} />}
        {over === "privacy" && view.at === "open" && <Privacy vault={view.vault} ask={ask} survey={() => lay("survey")} read={(document) => lay(`doc-${document}`)} back={unlay} erase={() => lay("erase")} locked={startOver} gone={startOver} signedOut={() => signedOut()} />}
        {over === "more" && view.at === "open" && <More back={unlay} go={go} signOut={leaving} erase={() => go("erase")} feedback={() => lay("feedback")} survey={() => lay("survey")} owner={owner ? () => lay("owner") : undefined} />}
        {over === "feedback" && view.at === "open" && <Feedback ask={ask} back={unlay} signedOut={signedOut} />}
        {over === "survey" && view.at === "open" && <Survey ask={ask} back={unlay} signedOut={signedOut} research={() => lay("privacy")} />}
        {over === "owner" && view.at === "open" && owner && <Owner ask={ask} back={unlay} signedOut={signedOut} />}
        {over === "erase" && view.at === "open" && <EraseNow ask={ask} vault={view.vault.id} open={view.vault} back={unlay} erased={startOver} elsewhere={startOver} signedOut={() => signedOut()} />}
        {(over === "doc-terms" || over === "doc-privacy" || over === "doc-disclaimers") && <LegalDoc key={over} document={over === "doc-terms" ? "terms" : over === "doc-privacy" ? "privacy" : "disclaimers"} back={unlay} />}
        {!over && view.at === "starting" && <Starting />}
        {!over && view.at === "signed-out" && <SignedOut note={view.note} />}
        {!over && view.at === "trouble" && <Trouble why={view.why} again={start} />}
        {!over && view.at === "consent" && <Consent ask={ask} needed={view.needed} opening={view.then.at !== "new"} done={() => (setConsentTicks([]), start())} signedOut={() => signedOut()} signOut={signOut} read={(document) => lay(`doc-${document}`)} ticked={consentTicks} setTicked={setConsentTicks} />}
        {/* (MoneyLens closing: every signed-in screen says so, and how to export first; no new vault is begun: ADM-5) */}
        {!over && closing !== null && (view.at === "open" || view.at === "consent") && <ClosingNotice at={closing} open={view.at === "open"} exportData={() => lay("privacy")} />}
        {!over && view.at === "new" && closing !== null && <ClosingNoNew at={closing} out={<SignOut signOut={signOut} quiet />} />}
        {!over && view.at === "new" && closing === null && <NewVault ask={ask} note={view.note} opened={(vault) => void shown(vault).then(setView)} again={start} signedOut={signedOut} signOut={signOut} />}
        {/* (the server no longer counts this device as having the vault open: locked from another tab, or erased elsewhere; where things stand is asked again) */}
        {(!over || over === "worth" || over === "coming") && view.at === "open" && <Home ask={ask} worth={() => lay("worth")} balanceBack={over === "worth" ? unlay : undefined} calendar={() => lay("coming")} calendarBack={over === "coming" ? unlay : undefined} survey={() => lay("survey")} vault={view.vault} note={view.note} locked={startOver} gone={startOver} signedOut={() => signedOut()} importing={() => over === "worth" || over === "coming" ? lay("import") : go("import")} ledger={(account, card) => {
          if (account !== null || card) countUsage("lines-opened");
          if (over === "worth" || over === "coming") { setLedgerPosition(undefined); setLedgerShare(null); lay("ledger"); } else go("ledger");
          setLedgerAccount(account); setLedgerCard(card ?? null);
        }} overview={overview} privacy={() => lay("privacy")} budgets={() => (setBudgetPosition(undefined), lay("budgets"))} goals={() => lay("goals")} sort={() => lay("sort")} review={review} spent={spent} taxes={taxes} />}
      </main>
      <footer class="foot">
        <a href="/licences.txt" target="_blank" rel="noopener noreferrer">{t("licences")}</a>
      </footer>
    </div></WaysTo.Provider></SyncRecovery.Provider>
  );
}

/**
 * The way out. It says "signed out" only once the server has said the session is over; when nothing came back, it
 * says so, and the session is still there.
 */
function SignOut({ signOut, quiet = false }: { signOut: () => Promise<boolean>; quiet?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  const go = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    const over = await signOut();
    // (signed out, this screen is gone, and there is nothing left to say on it)
    if (over || !alive.current) return;
    setBusy(false);
    setFailed(true);
  };
  return (
    <>
      <button type="button" class={quiet ? "link-btn" : "btn btn-quiet"} onClick={go} disabled={busy}>
        {t(busy ? "signingOut" : "signOut")}
      </button>
      {failed && <Note tone="error">{t("signOutFailed")}</Note>}
    </>
  );
}

function Starting() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 2000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <section class="hero" aria-busy="true">
      <p class="lead" role="status">
        {t(slow ? "slow" : "starting")}
      </p>
      <div class="skeleton" aria-hidden="true" />
      <div class="skeleton skeleton-short" aria-hidden="true" />
    </section>
  );
}

/** What it does, for whoever is here for the first time. */
const OFFERS = [["outImport", "outImportWhy", MARK.export], ["outSee", "outSeeWhy", signOf("investing")], ["outSafe", "outSafeWhy", MARK.lock]] as const;

function SignedOut({ note }: { note?: Key }) {
  return (
    <section class="hero door">
      <DoorArt />
      <div class="door-words">
        <Title>{t("outTitle")}</Title>
        <p class="lead">{t("outLead")}</p>
        {note && <Note tone={note === "outLeft" ? "plain" : "warn"}>{t(note)}</Note>}
        <a class="btn btn-primary btn-lg btn-block" href="/enter">
          {t("signIn")}
        </a>
        {standalone() && onIPhone() && <p class="hint">{t("signInSafari")}</p>}
        {/* (it is by invitation still: anyone can look at the demo, made-up figures, in this tab) */}
        <a class="btn btn-quiet btn-lg btn-block" href="/demo">{t("dashSeeDemo")}</a>
        <p class="hint">{t("outBeta")}</p>
      </div>
      <ul class="points">
        {OFFERS.map(([what, why, sign]) => <li key={what}><Sign d={sign} /><div><strong>{t(what)}</strong><small>{t(why)}</small></div></li>)}
      </ul>
    </section>
  );
}

function Trouble({ why, again }: { why: "offline" | "server" | "busy"; again: () => void }) {
  return (
    <section class="hero">
      <Title>{t(why === "offline" ? "offlineTitle" : why === "busy" ? "busyTitle" : "serverTitle")}</Title>
      <p class="lead">{t(why === "offline" ? "offlineBody" : why === "busy" ? "busy" : "serverBody")}</p>
      <button type="button" class="btn btn-primary btn-lg" onClick={again}>
        {t("retry")}
      </button>
    </section>
  );
}

/** Consent is the only step. Keep one draft for retrying a request whose reply was lost. */
function NewVault({ ask, note, opened, again, signedOut, signOut }: { ask: Ask; note?: Key; opened: (vault: OpenVault) => void; again: () => void; signedOut: () => void; signOut: () => Promise<boolean> }) {
  const made = useRef<AccountDraft | null>(null);
  const running = useRef(false);
  const alive = useRef(true);
  const ends = useRef({ opened, again, signedOut });
  ends.current = { opened, again, signedOut };
  const [problem, setProblem] = useState<Key | null>(null);
  const create = async (): Promise<void> => {
    if (running.current) return;
    running.current = true;
    setProblem(null);
    try {
      if (!made.current) {
        await forgetCache();
        made.current = await draftAccount();
      }
      const result = await keep(ask, made.current);
      if (!alive.current) return;
      if (result === "ok") { countUsage("signup"); return ends.current.opened(made.current.vault); }
      if (result === "signed-out") return ends.current.signedOut();
      if (result === "another" || result === "consent") return ends.current.again();
      setProblem(result === "offline" ? "offlineBody" : result === "busy" ? "busy" : "serverBody");
    } catch {
      if (alive.current) setProblem("serverBody");
    } finally {
      running.current = false;
    }
  };
  useEffect(() => { void create(); return () => { alive.current = false; }; }, [ask]);
  return <section class="hero" aria-busy={!problem}>
    <Title>{t("newTitle")}</Title>
    <p class="lead" role="status">{t("accountMaking")}</p>
    {note && <Note>{t(note)}</Note>}
    {problem && <><Note tone="error">{t(problem)}</Note><button type="button" class="btn btn-primary" onClick={() => void create()}>{t("retry")}</button></>}
    <SignOut signOut={signOut} quiet />
  </section>;
}

type Room = { cache: "ok" | "taken" | "none" | "broken"; sync: "syncing" | "done" | "offline" | { pending: number } | { why: string }; accounts: Held[] };
/** An account the vault holds, as the open vault lists it. */
type Held = { id: string; name: string; kind: AccountKind; currency: string; lines: number; last?: string };

function heldOf(store: Store): Held[] {
  const done = imports(store);
  return accounts(store)
    .filter((a) => !a.closed)
    .map((a) => {
      const last = done.filter((i) => i.account === a.id).map((i) => i.at).sort().at(-1);
      return { id: a.id, name: a.name, kind: a.kind, currency: a.currency, lines: txns(store, a.id).length, ...(last ? { last } : {}) };
    });
}

/** The vault this page has asked the server about: until then, one with nothing in it may only be on its way. */
let heard = "";

/** The first room behind the door: the vault is open, its records are read from this device's cache, and brought into line with the server once. */
function Home({ ask, worth, balanceBack, calendar, calendarBack, survey, vault, note, locked, gone, signedOut, importing, ledger, overview, privacy, budgets, goals, sort, review, spent, taxes }: { ask: Ask; worth: () => void; balanceBack?: () => void; calendar: () => void; calendarBack?: () => void; survey: () => void; vault: OpenVault; note?: Key; locked: () => void; gone: () => void; signedOut: () => void; ledger: (account: string | null, card?: Lifted) => void; overview: (month?: string) => void; privacy: () => void; budgets: () => void; goals: () => void; importing: () => void; sort: () => void; review: (month: string) => void; spent: (share: LedgerPick) => void; taxes: (year: string) => void }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const ends = useRef({ locked, signedOut });
  ends.current = { locked, signedOut };
  const left = useRef(false);
  /** After this screen changed the vault: shown at once, kept on this device, and sent. */
  const changed = async (): Promise<void> => {
    if (!store || !room) return;
    const { cache } = room;
    setRoom({ cache, sync: "syncing", accounts: heldOf(store) });
    const remote = new HttpRemote();
    let result: Awaited<ReturnType<Store["sync"]>> | null;
    try {
      await store.flush();
      result = await store.sync(remote);
    } catch {
      result = null;
    }
    if (left.current) return;
    if (remote.signedOut !== null) return ends.current.signedOut();
    if (remote.locked) return ends.current.locked();
    const { pending } = store.status();
    setRoom({ cache, sync: result === null ? { why: "device" } : result.ok ? (pending > 0 ? { pending } : "done") : result.why === "offline" ? "offline" : { why: result.why }, accounts: heldOf(store) });
  };
  useEffect(() => {
    let over = false;
    left.current = false;
    let release: (() => void) | null = null;
    void (async () => {
      try {
        const opened = await openRoom(vault);
        if (over) return void (opened !== "taken" && opened.release());
        if (opened === "taken") return setRoom({ cache: "taken", sync: "done", accounts: [] });
        release = opened.release;
        const { store, cache } = opened;
        setStore(store);
        setRoom({ cache, sync: "syncing", accounts: heldOf(store) });
        const remote = new HttpRemote();
        const result = await store.sync(remote);
        heard = vault.id;
        if (over) return;
        // Optional statistics never hold up the wallet. Ignore a late module if its room has closed.
        if (result.ok) void import("../../../src/app/research")
          .then(({ contributeResearch }) => over ? undefined : contributeResearch(store, ask))
          .catch(() => undefined);
        if (remote.signedOut !== null) return ends.current.signedOut();
        if (remote.locked) return ends.current.locked();
        const { pending } = store.status();
        setRoom({ cache, sync: result.ok ? (pending > 0 ? { pending } : "done") : result.why === "offline" ? "offline" : { why: result.why }, accounts: heldOf(store) });
      } catch {
        // this device's copy cannot be opened or written (a full disk, a browser that refuses): said, not left "working"
        if (!over) setRoom({ cache: "broken", sync: "done", accounts: [] });
      }
    })();
    return () => {
      over = true;
      left.current = true;
      release?.();
    };
  }, [vault, ask]);

  if (room?.cache === "taken" || room?.cache === "broken")
    return (
      <section class="hero">
        <Title home>{homeHeading()}</Title>
        <Note tone={room.cache === "taken" ? "warn" : "error"}>{t(room.cache === "taken" ? "cacheTaken" : "roomBroken")}</Note>

      </section>
    );
  const sync = room?.sync;
  const balances = balanceBack && store ? netWorth(store, todayHere()) : null;
  if (calendarBack) return <Shell back={calendarBack} heading="comingTitle">
    <SyncLine sync={!sync || sync === "syncing" ? "working" : sync} />
    {room?.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {store && <Coming store={store} open={(merchant, currency) => spent({ merchant, currency })} />}
  </Shell>;
  if (balanceBack) return <Shell back={balanceBack} heading="worthTitle" aside={balances && <WorthInfo data={balances} />}>
    <SyncLine sync={!sync || sync === "syncing" ? "working" : sync} />
    {room?.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {store && balances && <Worth data={balances} store={store} changed={() => void changed()} ledger={ledger} importing={importing} />}
  </Shell>;
  return (
    <section class="hero" aria-busy={room === null || sync === "syncing"}>
      <div class="home-head">
        <Title quiet home>{homeHeading()}</Title>
        <p class="hint">{homeDay()}</p>
        {store && <HomeWays store={store} vault={vault} spent={spent} changed={() => void changed()} />}
      </div>
      {store && <AppNotices store={store} sync={changed} />}
      {note && <Note tone="done">{t(note)}</Note>}
      {sync === undefined || sync === "syncing" ? (
        <SyncLine sync="working" />
      ) : sync === "done" ? (
        <SyncLine sync="done" open />
      ) : sync === "offline" ? (
        <Note tone="warn">{t("syncOffline")}</Note>
      ) : "pending" in sync ? (
        <Note tone="warn">{t("syncPending", { n: sync.pending })}</Note>
      ) : (
        <SyncLine sync={sync} />
      )}
      {room?.cache === "none" && <Note>{t("cacheNone")}</Note>}
      {store && <SameCards store={store} changed={() => void changed()} ledger={() => ledger(null)} />}
      {store && <UnsureMoves store={store} changed={() => void changed()} />}
      {/* (payments the phone told of since: only where the person has turned that on, and once this device has what the others have) */}
      {store && heard === vault.id && store.list("inbox").length > 0 && <Heard ask={ask} store={store} vault={vault.id} changed={changed} look={() => ledger(null)} />}
      <Dashboard invite={store && <SurveyInvite ask={ask} imports={imports(store).length} answer={survey} signedOut={signedOut} />} vault={vault} worth={worth} store={store} coming={sync === "syncing" && heard !== vault.id} importing={importing} ledger={ledger} overview={overview} privacy={privacy} budgets={budgets} goals={goals} sort={sort} review={review} spent={spent} calendar={calendar} taxes={taxes} />
    </section>
  );
}

// The prompts need only matches to render. Ledger warms the edits at idle.
// A tap can get there first, but must never edit a room the person has left.
function useLedgerAction() {
  const [busy, setBusy] = useState(false);
  const active = useRef(true);
  useLayoutEffect(() => () => { active.current = false; }, []);
  function run(act: (ledger: typeof import("../../../src/app/transactions")) => void, failed: () => void) {
    if (busy) return;
    setBusy(true);
    void import("../../../src/app/transactions").then(
      (ledger) => { if (active.current) { setBusy(false); act(ledger); } },
      () => { if (active.current) { setBusy(false); failed(); } },
    );
  }
  return { busy, run };
}

/**
 * Two lines that could be one move between the person's own accounts, but only one reads like one (`unsureMoves`): asked
 * one pair at a time. Same money: paired, neither income nor spending, and with it every pair worded the same, which is
 * said. Not the same: never asked again. Later: not on this visit.
 */
function UnsureMoves({ store, changed }: { store: Store; changed: () => void }) {
  useLang();
  const { busy, run } = useLedgerAction();
  const [later, setLater] = useState(false);
  const [failed, setFailed] = useState(false);
  const [taught, setTaught] = useState(0);
  if (later) return null;
  const pairs = unsureMoves(store);
  const first = pairs[0];
  const said = taught > 0 && <Note tone="done">{t("moveTaught", { n: taught })}</Note>;
  if (!first) return said || null;
  const held = new Map(accounts(store).map((a) => [a.id, a]));
  const lines = new Map(txns(store).map((l) => [l.id, l]));
  const today = todayHere();
  const answer = (same: boolean) => run(({ answerMove }) => {
    const done = answerMove(store, first.out, first.in, same);
    setFailed(!done.ok);
    setTaught(done.ok ? done.more ?? 0 : 0);
    if (done.ok) changed();
  }, () => setFailed(true));
  return (
    <section class="panel unsure-moves" aria-labelledby="unsure-moves">
      {said}
      <h2 class="sub" id="unsure-moves">{t("moveTitle")}</h2>
      <p>{t("moveWhy")}</p>
      <ul class="list">
        {[first.out, first.in].map((id) => {
          const line = lines.get(id)!;
          const account = held.get(line.account)!;
          return (
            <li class="list-item" key={id}>
              <span class="list-main">{amountText(line.amount, account.currency)} · {account.name}</span>
              <span class="list-sub">{dayText(line.posted, today)} · {line.memo ? `${line.description} · ${line.memo}` : line.description}</span>
            </li>
          );
        })}
      </ul>
      {pairs.length > 1 && <p class="hint">{t("moveMore", { n: pairs.length - 1 })}</p>}
      {failed && <Note tone="error">{t("moveFailed")}</Note>}
      <div class="row">
        <button type="button" class="btn btn-primary" disabled={busy} onClick={() => answer(true)}>{t("moveYes")}</button>
        <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => answer(false)}>{t("moveNo")}</button>
        <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => setLater(true)}>{t("moveLater")}</button>
      </div>
    </section>
  );
}

/**
 * Cards that look like one account kept several times (ledger.ts, `sameAccounts`): said over the wallet, and
 * merged at one press. Before a file's number alone was enough to find its account, each statement of one card became
 * a card of its own. Every line is kept; a day two of the statements both held then shows as copies, which the
 * transactions screen takes out.
 */
function SameCards({ store, changed, ledger }: { store: Store; changed: () => void; ledger: () => void }) {
  const { busy, run } = useLedgerAction();
  const [state, setState] = useState<"ask" | "failed" | "later" | { copies: () => number }>("ask");
  const groups = sameAccounts(store);
  if (typeof state === "object") {
    const copies = state.copies();
    return (
      <section class="panel same-cards">
        <Note tone="done">{t("sameDone")}</Note>
        {copies > 0 && <p>{t("sameCopies", { n: copies })}</p>}
        {copies > 0 && <div class="row"><button type="button" class="btn btn-quiet btn-small" onClick={ledger}>{t("sameSee")}</button></div>}
      </section>
    );
  }
  if (groups.length === 0 || state === "later") return null;
  const merge = () => run(({ mergeAccounts, twice, nearTwice }) => {
    // (each account's cards all at once or not at all; one that could not be merged leaves the others merged)
    const done = groups.map((group) => mergeAccounts(store, group[0]!.id, group.slice(1).map((a) => a.id)).ok);
    setState(done.every(Boolean) ? { copies: () => twice(store).length + nearTwice(store).length } : "failed");
    if (done.some(Boolean)) changed();
  }, () => setState("failed"));
  return (
    <section class="panel same-cards" aria-labelledby="same-cards">
      <h2 class="sub" id="same-cards">{t("sameTitle")}</h2>
      <p>{t("sameWhy")}</p>
      <ul class="list">
        {groups.map((group) => {
          const ids = new Set(group.map((a) => a.id));
          return (
            <li class="list-item" key={group[0]!.id}>
              <span class="list-main">{group[0]!.name}</span>
              <span class="list-sub">{t("sameGroup", { n: group.length, lines: txns(store).filter((l) => ids.has(l.account)).length })}</span>
            </li>
          );
        })}
      </ul>
      {state === "failed" && <Note tone="error">{t("sameFailed")}</Note>}
      <div class="row">
        <button type="button" class="btn btn-primary" disabled={busy} onClick={merge}>{t("sameMerge")}</button>
        <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => setState("later")}>{t("sameLater")}</button>
      </div>
    </section>
  );
}
