// The app, as far as it goes yet: the door. Signing in, making a vault (a passphrase, then the
// recovery code to keep), opening one, and a first room behind it that says the vault is open.
// What each step does is src/app/door.ts; this file is what a person sees of it. Over the screen
// a signed-in person is on, one more can be laid: the devices and what has happened (Devices.tsx),
// from every such screen; importing a statement and erasing the vault at once, from the open vault
// (Import.tsx, Erase.tsx); and starting over, from the screen that asks for the passphrase.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { askOver, codeIn, draft, enter, keep, leave, lock, open, standing, type Ask, type Draft, type Entered, type Passkey } from "../../../src/app/door";
import { askPasskey } from "../../../src/app/passkey";
import type { ConsentItem } from "../../../src/core/consent";
import { Consent, LegalDoc } from "./Consent";
import { WalletArt } from "./art";
import { listing } from "../../../src/app/devices";
import { browserClock, watchIdle } from "../../../src/app/idle";
import type { OpenVault } from "../../../src/vault/crypto";
import { weakness } from "../../../src/vault/passphrase";
import { accounts, imports, txns } from "../../../src/app/ledger";
import type { AccountKind } from "../../../src/core/model";
import { readRecovery } from "../../../src/vault/recovery";
import type { Store } from "../../../src/vault/sync";
import { forgetCache } from "../../../src/web/idbcache";
import { HttpRemote } from "../../../src/web/remote";
import { t, type Key } from "../i18n";
import { IconLock, IconOpen, Note, SecretField, Title, TopBar, WEAK, dateText, isWeak, sayOf, useLang } from "./common";
import { FirstSteps, Matches, PassphraseGauge, RecoveryCard } from "./first";
import { More, Nav, type Place } from "./Nav";
import { Passkeys } from "./Passkeys";
import { Secrets } from "./Secrets";
import { canMove, moveTo } from "./move";
import type { Lifted } from "./Wallet";
import { Devices } from "./Devices";
import { EraseNow, ErasingNotice, ResetVault } from "./Erase";
import { ClosingNoNew, ClosingNotice } from "./Closing";
import { Import } from "./Import";
import { Ledger } from "./Ledger";
import { Sort } from "./Sort";
import { Review } from "./Review";
import { Overview } from "./Overview";
import { Privacy } from "./Privacy";
import { openRoom } from "./room";
import { Budgets } from "./Budgets";
import { Goals } from "./Goals";
import { Report } from "./Report";
import { arriveQuietly, Dashboard, walletDrawn } from "./Dashboard";

/** The vault locks itself after this long with nothing pressed (VAULT-3). */
export const IDLE_MS = 15 * 60_000;

type View =
  | { at: "starting" }
  | { at: "signed-out"; note?: Key }
  | { at: "trouble"; why: "offline" | "server" | "busy" }
  | { at: "new"; note?: Key }
  | { at: "code"; draft: Draft }
  | { at: "locked"; vault: string; note?: Key; passkeys?: Passkey[] }
  | { at: "open"; vault: OpenVault; note?: Key }
  /** What the account has still to agree to (CON-1, 1.22), before making a vault or, for one already made, opening it. */
  | { at: "consent"; needed: ConsentItem[]; then: { at: "new" } | { at: "locked"; vault: string; passkeys: Passkey[] } };

const ENTERED: Partial<Record<Entered, Key>> = { code: "outCode", "not-admitted": "outNotAdmitted", closed: "outClosed", "too-many": "outTooMany", "slow-down": "busy", "try-again": "outTryAgain" };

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
  if (stands.at === "no-vault" || stands.at === "vault") closing(stands.closing);
  if (stands.at === "trouble") return stands;
  if (stands.at === "signed-out") return { at: "signed-out", note: stands.why === "not-admitted" ? "outNotAdmitted" : stands.why === "closed" ? "outClosed" : undefined };
  const then = stands.at === "no-vault" ? ({ at: "new" } as const) : ({ at: "locked", vault: stands.vault, passkeys: stands.passkeys } as const);
  // (while MoneyLens is closing no vault is begun, so there is nothing to agree to before one: ADM-5)
  if (stands.at === "no-vault" && stands.closing !== null) return then;
  return stands.consent.length > 0 ? { at: "consent", needed: stands.consent, then } : then;
}

/** The screens laid over another, each a step of the browser's history, and the screens each may be laid over. */
const LAID = { devices: ["new", "locked", "open"], import: ["open"], ledger: ["open"], sort: ["open"], review: ["open"], overview: ["open"], privacy: ["open"], budgets: ["open"], goals: ["open"], report: ["open"], more: ["open"], passphrase: ["open"], recovery: ["open"], passkeys: ["open"], erase: ["open"], reset: ["locked"], "doc-terms": ["consent", "open"], "doc-privacy": ["consent", "open"], "doc-disclaimers": ["consent", "open"] } as const;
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

/** The one way this page asks the server anything. Made once: a new one at every drawing would start the page over each time. */
const SERVER = askOver();

export function App({ ask = SERVER }: { ask?: Ask }) {
  useLang();
  const [view, setView] = useState<View>({ at: "starting" });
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
  /** Asks again where things stand, for a screen whose vault the server says is gone or not the one held now: a vault gone is said to be. */
  const startOver = useCallback(() => {
    setView({ at: "starting" });
    void arrive(ask, setClosing).then((next) => setView(next.at === "new" ? { at: "new", note: "newGone" } : next));
  }, [ask]);

  /**
   * The key is dropped here whatever the server says; the server is told so that it stops counting this session as
   * unlocked. `parting`: the page is going away, and the browser is asked to send that word even so.
   */
  const locking = useRef<Promise<void>>(Promise.resolve());
  const lockUp = useCallback(
    (note?: Key, parting = false) => {
      setView((now) => (now.at === "open" ? { at: "locked", vault: now.vault.id, note } : now));
      locking.current = lock(ask, parting);
    },
    [ask],
  );
  /**
   * How the list of devices asks: after a lock that is on its way has reached the server (or has failed to). Else a
   * list read in the moment a vault locks itself could be told, by a server about to hear otherwise, that this device
   * holds the vault open.
   */
  const askSettled = useCallback<Ask>(
    async (action, body, parting) => {
      await locking.current;
      return ask(action, body, parting);
    },
    [ask],
  );
  // Fifteen minutes with nothing pressed, and the vault locks; and it locks when the page is left (VAULT-3). A vault
  // that is made and not yet kept (the recovery code's screen) has a key in memory too: after the same fifteen minutes
  // the key and the code are dropped and the person starts over. Nothing of it was on the server.
  const held = view.at === "open" ? "open" : view.at === "code" ? "made" : null;
  useEffect(() => {
    if (!held) return;
    const quiet = (): void => (held === "open" ? lockUp("autoLocked") : setView((now) => (now.at === "code" ? { at: "new", note: "newTimedOut" } : now)));
    const watch = watchIdle(IDLE_MS, quiet, browserClock);
    const pressed = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    for (const name of pressed) window.addEventListener(name, watch.touch, { passive: true });
    // (seen again after the browser was put away or the machine slept: the timer may have stood still meanwhile)
    const seen = (): void => {
      if (document.visibilityState === "visible") watch.look();
    };
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("focus", watch.look);
    window.addEventListener("pageshow", watch.look);
    // (the tab is closed, or the page is left for another: a page that comes back from the browser's own keeping comes
    // back locked. A vault not yet kept has nothing on the server to lock; the fifteen minutes still run for it.)
    const left = (): void => {
      if (held === "open") lockUp(undefined, true);
    };
    window.addEventListener("pagehide", left);
    return () => {
      watch.stop();
      for (const name of pressed) window.removeEventListener(name, watch.touch);
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("focus", watch.look);
      window.removeEventListener("pageshow", watch.look);
      window.removeEventListener("pagehide", left);
    };
  }, [held, lockUp]);

  // A screen laid over the one a signed-in person is on, which stays as it is behind it (an open vault stays open, and
  // its fifteen minutes run on). The browser's own "back" closes it, as it closes a sheet on changle.ca: opening it is
  // one step of the browser's history, and closing it is going back that step. Whether it is shown is whether the step
  // the browser stands on is that step: so a page that is loaded again on it shows it again, and "back" never needs
  // pressing twice.
  const [laid, setLaid] = useState<Laid | null>(() => laidOf(history.state));
  // which account the transactions screen shows first (none: all of them); not a step of its own, so a page loaded
  // again on that screen shows all of them
  const [ledgerAccount, setLedgerAccount] = useState<string | null>(null);
  // the month the review laid over tells first (none: the latest gone by)
  const [reviewMonth, setReviewMonth] = useState<string | undefined>(undefined);
  const review = (month?: string): void => {
    setReviewMonth(month);
    lay("review");
  };
  // (and the card it was opened from in the wallet, which its screen keeps at its head: Wallet.tsx)
  const [ledgerCard, setLedgerCard] = useState<Lifted | null>(null);
  const lay = useCallback((what: Laid) => {
    history.pushState({ moneylens: what, depth: depthOf(history.state) + 1 }, "");
    setLaid(what);
  }, []);
  /** A laid screen in place of the one laid now, on the same step: "back" from it goes where that one went back to. */
  const relay = useCallback(
    (what: Laid) => {
      if (!laidOf(history.state)) return lay(what);
      history.replaceState({ moneylens: what, depth: depthOf(history.state) }, "");
      setLaid(what);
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
  const go = useCallback((place: Place | "erase") => {
    const depth = depthOf(history.state);
    if (place === "home") {
      if (depth > 0) history.go(-depth);
      else setLaid(null);
      return;
    }
    if (place === "ledger") (setLedgerAccount(null), setLedgerCard(null));
    if (laidOf(history.state)) history.replaceState({ moneylens: place, depth }, "");
    else history.pushState({ moneylens: place, depth: 1 }, "");
    setLaid(place);
  }, []);
  useEffect(() => {
    // (back from that step closes it, and forward to it again opens it again)
    const moved = (event: PopStateEvent): void => setLaid(laidOf(event.state));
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

  // No vault on the server: this device's copy of one goes too (it was erased, here or elsewhere; idbcache.ts).
  useEffect(() => {
    if (view.at === "new") void forgetCache();
  }, [view.at]);

  const signedOut = (note?: Key): void => setView({ at: "signed-out", note });
  /** Ends the session on the server. Only when the server says it is over is this browser said to be signed out. */
  const signOut = useCallback(async (): Promise<boolean> => {
    const over = await leave(ask);
    if (over) setView({ at: "signed-out", note: "outLeft" });
    return over;
  }, [ask]);
  const over = laid !== null && laysOver(laid, view.at) ? laid : null;
  // (the navigation of an open vault: not over erasing, which asks for all of the person's attention)
  // (the quick sort files transactions: while it is shown, the transactions are the place it belongs to)
  const at: Place | null = view.at !== "open" || over === "erase" ? null : over === null ? "home" : over === "passphrase" || over === "recovery" || over === "passkeys" || over.startsWith("doc-") ? "privacy" : over === "sort" ? "ledger" : over === "review" ? "overview" : (over as Place);
  const locks = (): void => lockUp();
  const leaving = () => <SignOut signOut={signOut} quiet />;
  return (
    <div class={at ? "page page-nav" : "page"} data-at={over === "sort" || over === "review" ? over : at ?? undefined}>
      <TopBar />
      {at && <Nav at={at} go={(place) => moveTo(() => go(place))} lock={locks} signOut={leaving} />}
      <main class="main" key={over ? "devices" : view.at}>
        {/* (asked again when the screen behind it changes: a vault that locked itself meanwhile is not shown as open) */}
        {over === "devices" && <Devices key={view.at} ask={askSettled} back={unlay} signedOut={() => signedOut()} />}
        {over === "import" && view.at === "open" && <Import ask={ask} vault={view.vault} read={(document) => lay(`doc-${document}`)} back={unlay} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} />}
        {over === "ledger" && view.at === "open" && <Ledger vault={view.vault} account={ledgerAccount} card={ledgerCard} back={unlay} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} sort={() => lay("sort")} />}
        {over === "sort" && view.at === "open" && <Sort vault={view.vault} back={unlay} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} />}
        {over === "budgets" && view.at === "open" && <Budgets vault={view.vault} back={unlay} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} />}
        {over === "goals" && view.at === "open" && <Goals vault={view.vault} back={unlay} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} />}
        {over === "report" && view.at === "open" && <Report vault={view.vault} back={unlay} review={review} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} />}
        {over === "overview" && view.at === "open" && <Overview vault={view.vault} back={unlay} report={() => lay("report")} review={review} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} />}
        {over === "review" && view.at === "open" && <Review vault={view.vault} month={reviewMonth} back={unlay} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} />}
        {over === "privacy" && view.at === "open" && <Privacy vault={view.vault} ask={ask} read={(document) => lay(`doc-${document}`)} back={unlay} erase={() => lay("erase")} secrets={(what) => lay(what)} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} />}
        {over === "more" && view.at === "open" && <More back={unlay} go={(place) => moveTo(() => go(place))} lock={locks} signOut={leaving} erase={() => go("erase")} />}
        {(over === "passphrase" || over === "recovery") && view.at === "open" && <Secrets key={over} what={over} ask={ask} vault={view.vault} back={unlay} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} passkeys={() => relay("passkeys")} />}
        {over === "passkeys" && view.at === "open" && <Passkeys ask={ask} vault={view.vault} back={unlay} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} />}
        {over === "erase" && view.at === "open" && <EraseNow ask={ask} vault={view.vault.id} open={view.vault} back={unlay} erased={() => setView({ at: "new", note: "newErased" })} elsewhere={startOver} signedOut={() => signedOut()} />}
        {(over === "doc-terms" || over === "doc-privacy" || over === "doc-disclaimers") && <LegalDoc key={over} document={over === "doc-terms" ? "terms" : over === "doc-privacy" ? "privacy" : "disclaimers"} back={unlay} />}
        {over === "reset" && view.at === "locked" && <ResetVault ask={ask} vault={view.vault} back={unlay} elsewhere={startOver} signedOut={() => signedOut()} />}
        {!over && view.at === "starting" && <Starting />}
        {!over && view.at === "signed-out" && <SignedOut note={view.note} />}
        {!over && view.at === "trouble" && <Trouble why={view.why} again={start} />}
        {!over && view.at === "consent" && <Consent ask={ask} needed={view.needed} opening={view.then.at === "locked"} making={view.then.at === "new"} done={() => (setConsentTicks([]), view.then.at === "new" ? moveTo(() => setView(view.then), "step") : setView(view.then))} later={view.then.at === "locked" ? () => (setConsentTicks([]), setView(view.then)) : undefined} signedOut={() => signedOut()} signOut={signOut} read={(document) => lay(`doc-${document}`)} ticked={consentTicks} setTicked={setConsentTicks} />}
        {/* (MoneyLens closing: every signed-in screen says so, and how to export first; no new vault is begun: ADM-5) */}
        {!over && closing !== null && (view.at === "locked" || view.at === "open" || view.at === "consent") && <ClosingNotice at={closing} open={view.at === "open"} exportData={() => lay("privacy")} />}
        {!over && view.at === "new" && closing !== null && <ClosingNoNew at={closing} out={<SignOut signOut={signOut} quiet />} />}
        {!over && view.at === "new" && closing === null && <NewVault note={view.note} made={(made) => moveTo(() => setView({ at: "code", draft: made }), "step")} signOut={signOut} devices={() => lay("devices")} />}
        {!over && view.at === "code" && <RecoveryCode ask={ask} draft={view.draft} done={() => moveTo(() => setView((now) => (now.at === "code" && now.draft === view.draft ? { at: "open", vault: now.draft.vault } : now)), "step")} another={start} signedOut={() => signedOut()} />}
        {!over && view.at === "locked" && <Unlock ask={ask} vault={view.vault} note={view.note} passkeys={view.passkeys} opened={(vault, calledOff) => {
          const open = (): void => setView({ at: "open", vault, ...(calledOff ? { note: "erasingCalledOff" as const } : {}) });
          if (!canMove()) return open();
          // (opened: the locked card on this screen becomes the month's card, the cards behind it the accounts'; the page
          // stays as it was until the home has drawn them, a little under a second at most)
          arriveQuietly();
          moveTo(async () => {
            const drawn = walletDrawn(900);
            open();
            await drawn;
          }, "opening");
        }} gone={startOver} signedOut={() => signedOut()} signOut={signOut} devices={() => lay("devices")} reset={() => lay("reset")} />}
        {/* (the server no longer counts this device as having the vault open: locked from another tab, or erased elsewhere; where things stand is asked again) */}
        {!over && view.at === "open" && <Home ask={ask} vault={view.vault} note={view.note} lock={() => lockUp()} locked={() => (lockUp(), startOver())} gone={startOver} signedOut={() => signedOut()} importing={() => go("import")} ledger={(account, card) => moveTo(() => (go("ledger"), setLedgerAccount(account), setLedgerCard(card ?? null)))} overview={() => lay("overview")} privacy={() => lay("privacy")} budgets={() => lay("budgets")} goals={() => lay("goals")} sort={() => lay("sort")} review={review} />}
      </main>
      <footer class="foot">
        <a href="/licences.txt">{t("licences")}</a>
      </footer>
    </div>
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

function SignedOut({ note }: { note?: Key }) {
  return (
    <section class="hero">
      <WalletArt />
      <Title>{t("outTitle")}</Title>
      <p class="lead">{t("outLead")}</p>
      {note && <Note tone={note === "outLeft" ? "plain" : "warn"}>{t(note)}</Note>}
      <a class="btn btn-primary btn-lg btn-block" href="/enter">
        {t("signIn")}
      </a>
      <p class="hint">{t("outBeta")}</p>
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

function NewVault({ note, made, signOut, devices }: { note?: Key; made: (draft: Draft) => void; signOut: () => Promise<boolean>; devices: () => void }) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [problem, setProblem] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (event: Event): Promise<void> => {
    event.preventDefault();
    if (busy) return;
    const weak = weakness(first);
    if (weak) return setProblem(WEAK[weak]);
    if (first !== second) return setProblem("mismatch");
    setProblem(null);
    setBusy(true);
    const result = await draft(first);
    setBusy(false);
    if (result.ok) made(result.draft);
    else setProblem(WEAK[result.why]);
  };
  return (
    <form class="hero" onSubmit={submit} noValidate>
      <FirstSteps at={1} />
      <Title>{t("newTitle")}</Title>
      <p class="lead">{t("newLead")}</p>
      {note && !problem && <Note>{t(note)}</Note>}
      <div class="panel">
        {/* (what was refused is said again only once something changes: the gauge and the line under the second field take over) */}
        <SecretField id="passphrase" label="passphrase" value={first} onInput={(typed) => (setFirst(typed), setProblem(null))} autoComplete="new-password" invalid={problem !== null && problem !== "mismatch"} describedBy="passphrase-hint" disabled={busy} />
        <PassphraseGauge id="passphrase-hint" text={first} told={isWeak(problem)} />
        <SecretField id="passphrase-again" label="passphraseAgain" value={second} onInput={(typed) => (setSecond(typed), setProblem(null))} autoComplete="new-password" invalid={problem === "mismatch"} disabled={busy} />
        <Matches first={first} second={second} />
        {problem && (
          <Note tone="error" quiet={isWeak(problem)}>
            {t(problem)}
          </Note>
        )}
      </div>
      <button type="submit" class="btn btn-primary btn-lg btn-block" disabled={busy || !first || !second}>
        {t(busy ? "makingKey" : "next")}
      </button>
      <div class="ways-out">
        <button type="button" class="link-btn" onClick={devices} disabled={busy}>
          {t("devices")}
        </button>
        <SignOut signOut={signOut} quiet />
      </div>
    </form>
  );
}

function RecoveryCode({ ask, draft: made, done, another, signedOut }: { ask: Ask; draft: Draft; done: () => void; another: () => void; signedOut: () => void }) {
  const [kept, setKept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  const create = async (): Promise<void> => {
    if (busy || !kept) return;
    setBusy(true);
    setProblem(null);
    const said = await keep(ask, made);
    setBusy(false);
    if (said === "ok") done();
    else if (said === "signed-out") signedOut();
    // (agreeing comes before a vault: asked again, from the start; the draft is dropped, as when another vault is there)
    else if (said === "consent") another();
    else setProblem(said === "offline" ? "keepOffline" : said === "another" ? "keepAnother" : said === "busy" ? "keepBusy" : "keepServer");
  };
  return (
    <section class="hero">
      <FirstSteps at={2} />
      <Title>{t("codeTitle")}</Title>
      <p class="lead">{t("codeLead")}</p>
      <RecoveryCard code={made.recoveryCode} />
      <Note tone="warn">{t("codeWarn")}</Note>
      <label class="check">
        <input type="checkbox" checked={kept} onChange={(event) => setKept(event.currentTarget.checked)} disabled={busy} />
        <span>{t("codeKept")}</span>
      </label>
      {problem && <Note tone="error">{t(problem)}</Note>}
      {problem === "keepAnother" ? (
        <button type="button" class="btn btn-primary btn-lg btn-block" onClick={another}>
          {t("openTitle")}
        </button>
      ) : (
        <button type="button" class="btn btn-primary btn-lg btn-block" disabled={!kept || busy} onClick={create}>
          {t(busy ? "keeping" : "codeDone")}
        </button>
      )}
    </section>
  );
}

function Unlock({ ask, vault, note, passkeys, opened, gone, signedOut, signOut, devices, reset }: { ask: Ask; vault: string; note?: Key; passkeys?: Passkey[]; opened: (vault: OpenVault, calledOff: boolean) => void; gone: () => void; signedOut: () => void; signOut: () => Promise<boolean>; devices: () => void; reset: () => void }) {
  const [byCode, setByCode] = useState(false);
  /** The vault's passkeys: told with where things stand, or asked for here when this screen comes after a lock. */
  const [keys, setKeys] = useState<Passkey[] | null>(passkeys ?? null);
  useEffect(() => {
    if (passkeys) return;
    let over = false;
    void standing(ask).then((now) => !over && now.at === "vault" && now.vault === vault && setKeys(now.passkeys));
    return () => void (over = true);
  }, []);
  /**
   * A passkey's proof turned away here: it is not offered again on this screen. A passkey that answers otherwise than
   * when it was added would otherwise spend the account's wrong tries, which the passphrase shares, one tap at a time.
   */
  const [keyTurnedAway, setKeyTurnedAway] = useState(false);
  // (opening with a passkey comes first, where the vault has one and the browser can ask for it: ARCH-7)
  const canAsk = !keyTurnedAway && keys !== null && keys.length > 0 && typeof PublicKeyCredential !== "undefined" && !!navigator.credentials;
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ReturnType<typeof sayOf> | null>(null);
  /** Tries so far, for the notice of an erasing to be asked again (it can be put off meanwhile); and whether the last was turned away. */
  const [tries, setTries] = useState({ n: 0, turnedAway: false });
  /** After a wrong secret: when that way in was last replaced, if it was (the record says so to any signed-in device). */
  const [changed, setChanged] = useState<{ at: number; byCode: boolean; n: number } | null>(null);
  const submit = async (event: Event): Promise<void> => {
    event.preventDefault();
    if (busy || !typed) return;
    setChanged(null);
    if (byCode) {
      // (what is not a code at all is said here, without asking the server anything)
      const read = readRecovery(typed);
      if (!read.ok) return setProblem(read.why === "wrong-length" ? { key: "codeLength", values: { n: read.symbols } } : { key: read.why === "typo" ? "codeTypo" : "codeMalformed" });
    }
    setBusy(true);
    setProblem(null);
    const result = await open(ask, vault, byCode ? { kind: "recovery", code: typed } : { kind: "passphrase", passphrase: typed });
    if (result.ok) return opened(result.vault, result.calledOff === true);
    if (result.why === "signed-out") return signedOut();
    // (no way in of that kind: the vault may be gone, erased elsewhere or by its seven days; then that is what is said)
    if (result.why === "no-way") {
      const now = await standing(ask);
      if (now.at === "no-vault" || (now.at === "vault" && now.vault !== vault)) return gone();
    }
    setBusy(false);
    setTries((was) => ({ n: was.n + 1, turnedAway: result.why === "too-many" }));
    setProblem(sayOf(result, byCode));
    // A wrong secret where that way in was replaced (from another device, perhaps): when, and where to see by which device,
    // so that an old passphrase is not tried again and again (the review of the new passphrase; assessment 1.20).
    if (result.why === "wrong-secret") {
      const kind = byCode ? "recovery-changed" : "passphrase-changed", n = tries.n + 1, asked = byCode;
      void listing(ask).then((said) => {
        const at = said.ok ? said.lines.filter((line) => line.kind === kind).reduce((newest, line) => Math.max(newest, line.at), 0) : 0;
        if (at > 0) setChanged((was) => (was === null || was.n < n ? { at, byCode: asked, n } : was));
      });
    }
  };
  /** Opens with one of the vault's passkeys: the browser asks the person, and its PRF's answer is the secret (passkey.ts). */
  const withPasskey = async (): Promise<void> => {
    if (busy || !keys || keys.length === 0) return;
    setChanged(null);
    setProblem(null);
    setBusy(true);
    const got = await askPasskey(navigator.credentials, { vault, rpId: location.hostname, ids: keys.map((one) => one.credential) });
    if (!got.ok) {
      setBusy(false);
      // (the person said no, or let it pass: nothing to say, the passphrase is right there)
      if (got.why !== "cancelled") setProblem({ key: got.why === "no-prf" ? "passkeyOpenNoPrf" : "passkeyOpenFailed" });
      return;
    }
    const way = keys.find((one) => one.credential === got.credential)!;
    let result: Awaited<ReturnType<typeof open>>;
    try {
      result = await open(ask, vault, { kind: "passkey", prf: got.prf }, way.id);
    } catch {
      setBusy(false);
      return setProblem({ key: "passkeyOpenFailed" });
    } finally {
      got.prf.fill(0);
    }
    if (result.ok) return opened(result.vault, result.calledOff === true);
    if (result.why === "signed-out") return signedOut();
    if (result.why === "no-way") {
      const now = await standing(ask);
      if (now.at === "no-vault" || (now.at === "vault" && now.vault !== vault)) return gone();
      if (now.at === "vault") setKeys(now.passkeys);
      setBusy(false);
      return setProblem({ key: "passkeyOpenGone" });
    }
    setBusy(false);
    setTries((was) => ({ n: was.n + 1, turnedAway: result.why === "too-many" }));
    const said = sayOf(result, false);
    if (result.why === "wrong-secret") setKeyTurnedAway(true);
    setProblem(result.why === "wrong-secret" ? { key: "passkeyOpenWrong", ...(said.more ? { more: said.more } : {}) } : said);
  };
  const swap = (): void => {
    setByCode(!byCode);
    setTyped("");
    setProblem(null);
    setChanged(null);
  };
  return (
    <form class="hero" onSubmit={submit} noValidate>
      <WalletArt locked small />
      <Title>{t("openTitle")}</Title>
      <p class="lead">{t(byCode ? "openLeadCode" : canAsk ? "openLeadPasskey" : "openLead")}</p>
      <ErasingNotice ask={ask} vault={vault} open={false} signedOut={signedOut} startOver={gone} stamp={tries.n} turnedAway={tries.turnedAway} />
      {note && !problem && <Note>{t(note)}</Note>}
      {canAsk && (
        <>
          <button type="button" class="btn btn-primary btn-lg btn-block" onClick={() => void withPasskey()} disabled={busy}>
            {t(busy ? "opening" : "openPasskey")}
          </button>
          <p class="or-line">{t("openOr")}</p>
        </>
      )}
      <div class="panel">
        <SecretField key={byCode ? "code" : "passphrase"} id="secret" label={byCode ? "codeLabel" : "passphrase"} value={typed} onInput={setTyped} autoComplete={byCode ? "off" : "current-password"} plain={byCode} invalid={problem !== null} focus={!canAsk} disabled={busy} />
        {problem && (
          <Note tone="error">
            {t(problem.key, problem.values)}
            {problem.more && ` ${t(problem.more.key, problem.more.values)}`}
          </Note>
        )}
        {problem && changed && changed.byCode === byCode && <Note>{t(byCode ? "openCodeChanged" : "openPassphraseChanged", { at: dateText(changed.at) })}</Note>}
      </div>
      <button type="submit" class={`btn ${canAsk ? "btn-quiet" : "btn-primary"} btn-lg btn-block`} disabled={busy || !typed}>
        {t(busy && !canAsk ? "opening" : "openDo")}
      </button>
      <button type="button" class="link-btn" onClick={swap} disabled={busy}>
        {t(byCode ? "usePassphrase" : "useCode")}
      </button>
      <div class="ways-out">
        <button type="button" class="link-btn" onClick={devices} disabled={busy}>
          {t("devices")}
        </button>
        <button type="button" class="link-btn" onClick={reset} disabled={busy}>
          {t("resetLink")}
        </button>
        <SignOut signOut={signOut} quiet />
      </div>
    </form>
  );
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

/** The first room behind the door: the vault is open, its records are read from this device's cache, and brought into line with the server once. */
function Home({ ask, vault, note, lock: lockNow, locked, gone, signedOut, importing, ledger, overview, privacy, budgets, goals, sort, review }: { ask: Ask; vault: OpenVault; note?: Key; lock: () => void; locked: () => void; gone: () => void; signedOut: () => void; ledger: (account: string | null, card?: Lifted) => void; overview: () => void; privacy: () => void; budgets: () => void; goals: () => void; importing: () => void; sort: () => void; review: (month: string) => void }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const ends = useRef({ locked, signedOut });
  ends.current = { locked, signedOut };
  useEffect(() => {
    let over = false;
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
        if (over) return;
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
      release?.();
    };
  }, [vault, ask]);

  if (room?.cache === "taken" || room?.cache === "broken")
    return (
      <section class="hero">
        <Title>{t("homeTitle")}</Title>
        <Note tone={room.cache === "taken" ? "warn" : "error"}>{t(room.cache === "taken" ? "cacheTaken" : "roomBroken")}</Note>
        <button type="button" class="btn btn-quiet" onClick={lockNow}>
          <IconLock />
          {t("lockNow")}
        </button>
      </section>
    );
  const sync = room?.sync;
  return (
    <section class="hero" aria-busy={room === null || sync === "syncing"}>
      <Title quiet>
        <IconOpen />
        {t("homeTitle")}
      </Title>
      {note && <Note tone="done">{t(note)}</Note>}
      <ErasingNotice ask={ask} vault={vault.id} open signedOut={signedOut} startOver={gone} />
      {sync === undefined || sync === "syncing" ? (
        <p class="hint" role="status">
          {t("working")}
        </p>
      ) : sync === "done" ? (
        <p class="hint" role="status">
          {t("syncDone")}
        </p>
      ) : sync === "offline" ? (
        <Note tone="warn">{t("syncOffline")}</Note>
      ) : "pending" in sync ? (
        <Note tone="warn">{t("syncPending", { n: sync.pending })}</Note>
      ) : (
        <Note tone="warn">{t("syncTrouble", { why: sync.why })}</Note>
      )}
      {room?.cache === "none" && <Note>{t("cacheNone")}</Note>}
      <Dashboard store={store} importing={importing} ledger={ledger} overview={overview} privacy={privacy} budgets={budgets} goals={goals} sort={sort} review={review} />
    </section>
  );
}
