/**
 * changle.ca/split: the ledgers on this phone, and starting a new one (Start.tsx), which nobody has
 * to sign in for. Signed in, the list is the account's ledgers (the ones on this phone kept here
 * only are among them until they reach the account); signed out, the ones kept on this phone only,
 * with a line under them on having them everywhere.
 */
import { CircleAlert, CloudOff, LogIn, Lock, Plus, WifiOff } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { BiTitle, LangTab } from "../components/TopBar";
import type { Lang } from "../i18n";
import { navigate } from "../router";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import { balances, expensesOf, spent, transfersOf, type Ledger } from "./core";
import { change, timings } from "./reveal";
import { FirstTime, HowTo, toGuide } from "./FirstTime";
import { money, signedMoney } from "./format";
import { lastChange, overall } from "./glance";
import { whereYouAre } from "./lines";
import { turn } from "./turns";
import { Invitations, useInvitations } from "./Friends";
import { Bar, FacePile } from "./parts";
import { Practice } from "./Sample";
import { useStartLedger } from "./Start";
import { everyHeld, isKept, useSaved } from "./store";
import type { Held } from "./sync";
import { askAgain, browse, listed, syncMine, useBack, useMine, useSync } from "./syncing";
import { say, W, type Word } from "./words";
import { WorldPicture } from "./World";
import { worldOf } from "./worldname";

/**
 * Something for the list to say when it comes up, said by the page that sends you there (a ledger
 * deleted for everyone). Going from a ledger to the list puts 两清 up afresh, so it waits here.
 */
let news: Word | null = null;
export const tellList = (word: Word) => {
  news = word;
};

/** So much recorded in this phone's own ledgers, and they are worth having on more than this phone. */
const WORTH_KEEPING = 3;

// The list remounts on every trip back from a ledger. Only the first visit gets an entrance.
let arrived = false;

export function Ledgers({ onBack }: { onBack: () => void }) {
  const { lang } = useStore();
  const saved = useSaved();
  const { me: user, status, openSignIn } = useAccount();
  const account = status === "in" && user ? user.id : null;
  const { start, sheet } = useStartLedger(lang);
  const toast = useToast();
  // each card says where you stand after what others recorded: the server is asked while the list is up
  useEffect(() => browse(), []);
  useEffect(() => {
    if (!news) return;
    toast(say(lang, news), { tone: "success" });
    news = null;
  }, [toast, lang]);
  const shown = saved.ledgers.flatMap((l, i) => (listed(saved.held[i], account) ? [{ ledger: l, held: saved.held[i] }] : []));
  // Signed in from the line under the ledgers: once they are the account's, the page says so.
  const keeping = useRef(false);
  useEffect(() => {
    if (!keeping.current || !account) return;
    keeping.current = false;
    void syncMine().then(() => everyHeld().some((h) => h.acct === account) && toast(say(lang, "keptAll"), { tone: "success" }));
  }, [account, toast, lang]);
  const worthKeeping = status === "out" && shown.reduce((n, s) => n + s.ledger.entries.filter((e) => e.gone === undefined).length, 0) >= WORTH_KEEPING;
  // One clock for all the cards, refreshed on returning to the list after the phone slept.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!shown.length) return;
    const tick = () => {
      if (!document.hidden) setNow(Date.now());
    };
    tick();
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [shown.length]);
  const invitations = useInvitations(account);
  // Signed in with none on this phone yet (a phone just signed in): the account's are being read, or
  // couldn't be. Said instead of "no ledgers yet", which they may well not be. (With some here, they
  // show at once, and the rest join them as they come.)
  // (while the page is still finding out who is signed in, it may be someone with ledgers: not "none" yet either)
  const mine = useMine();
  // (nobody signed in, on a phone that lost everything it kept, an iPhone after a week away: its own are on their way back)
  const back = useBack();
  const finding = !shown.length && (status === "loading" || (account ? mine.account !== account || mine.state === "looking" || mine.state === "idle" : back === "looking"));
  const unfound = !shown.length && (account ? mine.account === account && mine.state === "failed" : back === "failed");
  const empty = !finding && !unfound && !shown.length && !invitations.waiting.length;
  const kept = isKept();
  const cards = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    if (arrived || finding || unfound) return;
    arrived = true;
    if (!cards.current || document.documentElement.dataset.splitTurn === "back") return;
    const { enter, out } = timings();
    cards.current.querySelectorAll("li:nth-child(-n+6) .split-ledger-card").forEach((card, i) => {
      change(card, [{ opacity: 0, transform: "translateY(var(--space-3))" }, { opacity: 1, transform: "none" }], enter, out, i * enter / 4, true);
    });
  }, [finding, unfound]);
  return (
    <div className="split-page">
      <Bar
        lang={lang}
        hall
        onBack={onBack}
        title={<BiTitle name={W.name} size="sm" />}
        right={
          <span className="split-bar-inset">
            <LangTab />
          </span>
        }
      />
      <Invitations lang={lang} {...invitations} />
      {finding ? (
        // the shape of the list it is about to be: a few cards
        <div className="split-finding">
          <p className="split-finding-text" role="status">
            {say(lang, "findingLedgers")}
          </p>
          <Skeleton lang={lang} shape="block" />
          <Skeleton lang={lang} shape="block" slowText={say(lang, "slow")} />
        </div>
      ) : unfound ? (
        <EmptyState tone="error" icon={WifiOff} title={say(lang, "ledgersUnfound")} body={say(lang, "ledgersUnfoundBody")} action={{ label: say(lang, "ledgersRetry"), onClick: () => (account ? void syncMine() : askAgain()) }} />
      ) : shown.length ? (
        <>
          <Together shown={shown.map((s) => s.ledger)} me={saved.me} lang={lang} />
          <ul className="split-ledgers" ref={cards}>
            {shown.map(({ ledger: l, held }, i) => (
              <li key={l.id}>
                <LedgerCard ledger={l} held={held} me={saved.me[l.id]} lang={lang} now={now} below={i > 4} />
              </li>
            ))}
          </ul>
          {/* (Steve, 2027-01-02, his own phone's list before him: 为什么任何人点进去两清后都能看到这三个账单. Nobody does) */}
          <p className="split-fine">{say(lang, "listYours")}</p>
          {worthKeeping && (
            <div className="split-keep">
              <span>{say(lang, "keepAll")}</span>
              <Button
                tone="quiet"
                size="sm"
                icon={LogIn}
                onClick={() => {
                  keeping.current = true;
                  openSignIn();
                }}
              >
                {say(lang, "signIn")}
              </Button>
            </div>
          )}
          <HowTo lang={lang} />
        </>
      ) : (
        empty && <FirstTime lang={lang} />
      )}
      {!kept && (
        <p className="split-fine" role="alert">
          {say(lang, "notKept")}
        </p>
      )}
      <div className={empty ? "split-first-actions" : "split-dock"}>
        {/* (one main button: with an invitation waiting, that is its 加入) */}
        <Button tone={unfound || invitations.waiting.length ? "quiet" : "primary"} size="lg" block icon={Plus} onClick={start}>
          {say(lang, "start")}
        </Button>
        {empty && (
          <div className="split-first-more">
            <Button tone="quiet" onClick={toGuide}>
              {say(lang, "guide")}
            </Button>
            {/* someone with ledgers already, on a phone that doesn't know them */}
            {status === "out" && (
              <Button tone="quiet" onClick={() => openSignIn()}>
                {say(lang, "signInMine")}
              </Button>
            )}
          </div>
        )}
      </div>
      {/* 先练练手: under the button, where the page goes on. Somebody with ledgers finds them by 怎么用 */}
      {empty && <Practice lang={lang} lesson />}
      {sheet}
    </div>
  );
}

/**
 * Where you stand over all of them (2026-12-21): what you are owed, what you owe, each in the colour it
 * has everywhere in 两清. Only once two of them have something to say (glance.ts, overall).
 */
function Together({ shown, me, lang }: { shown: Ledger[]; me: Record<string, string>; lang: Lang }) {
  const sums = useMemo(() => overall(shown.map((ledger) => ({ ledger, me: me[ledger.id] }))), [shown, me]);
  if (!sums.length) return null;
  const side = (word: "youGet" | "youOwe", tone: string, of: "get" | "give") => {
    const some = sums.filter((s) => s[of]);
    if (!some.length) return null;
    return (
      <div className={tone}>
        <span>{say(lang, word)}</span>
        {some.map((s) => (
          <strong key={s.currency}>{money(s[of], s.currency, lang)}</strong>
        ))}
      </div>
    );
  };
  return (
    <section className="split-together" aria-labelledby="split-together">
      <h2 id="split-together">{say(lang, "overallHead")}</h2>
      <div className="split-together-sums">
        {side("youGet", "is-owed", "get")}
        {side("youOwe", "is-owing", "give")}
      </div>
    </section>
  );
}

/**
 * One ledger in the list: its little world, its name, where you stand, how much was spent and who is
 * in it. And one more line only when something recorded on this phone hasn't reached the server, or
 * didn't stick.
 */
export function LedgerCard({ ledger, held, me, lang, now, below, tag }: { ledger: Ledger; held: Held; me: string | undefined; lang: Lang; now: number; /** further down than a phone shows at first */ below: boolean; /** said before what it came to: an example (Sample.tsx) */ tag?: string }) {
  const world = worldOf(ledger);
  const sync = useSync(ledger.id);
  const when = lastChange(ledger, now, lang);
  // The clock can move without doing the sums again. The seal is for everyone being square.
  const { status, tone, square, total } = useMemo(() => {
    const nets = balances(ledger);
    const hasEntries = expensesOf(ledger).length > 0 || transfersOf(ledger).length > 0;
    const at = whereYouAre(ledger, me, lang);
    return {
      status: !hasEntries ? say(lang, "nothingYet") : at ? `${at.words}${at.net ? ` ${money(at.net, ledger.currency, lang)}` : ""}` : "",
      tone: at?.tone ?? "",
      square: hasEntries && Object.values(nets).every((n) => n === 0),
      total: signedMoney(spent(ledger), ledger.currency, lang),
    };
  }, [ledger, me, lang]);
  // (one thing at most: what didn't stick, then what hasn't gone up, then that the ledger is locked)
  const flag = held.lost.length ? "cardLost" : (held.waiting.length || !held.made) && (sync.away || sync.trouble) ? "cardUnsent" : ledger.locked !== undefined ? "cardLocked" : null;
  return (
    <a
      className={`split-ledger is-world-${world}${square ? " is-square" : ""}`}
      href={`/split/${ledger.id}`}
      onClick={(e) => {
        // (a new tab, a new window: the browser's own)
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        turn("next", () => navigate(`/split/${ledger.id}`), true);
      }}
    >
      <span className="split-ledger-card">
        <WorldPicture world={world} lazy={below} />
        <span className="split-ledger-text">
          <strong>{ledger.name}</strong>
          {status && <span className={`split-ledger-standing ${tone}`}>{status}</span>}
          <span className="split-ledger-meta">
            {tag && `${tag} · `}
            {say(lang, "spent", { amount: total })}
            {/* (an example's last change is nobody's) */}
            {when && !tag && <span className="split-ledger-time"> · {when}</span>}
          </span>
          {/* who is in it, as their faces, and read out as how many */}
          <span className="split-ledger-who">
            <FacePile ledger={ledger} most={5} />
            <span className="ui-visually-hidden">{say(lang, "people", { n: ledger.members.length })}</span>
          </span>
          {flag && (
            <span className={`split-ledger-flag${flag === "cardLost" ? " is-loud" : ""}`}>
              {flag === "cardLost" ? <CircleAlert aria-hidden="true" /> : flag === "cardLocked" ? <Lock aria-hidden="true" /> : <CloudOff aria-hidden="true" />}
              {say(lang, flag)}
            </span>
          )}
        </span>
        {square && (
          <span className="split-ledger-seal" aria-hidden="true">
            {W.name.zh}
          </span>
        )}
      </span>
    </a>
  );
}
