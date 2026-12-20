/**
 * changle.ca/split: the ledgers on this phone, and starting a new one. Signed in, the list is the
 * account's ledgers (the ones on this phone kept here only are among them until they reach the
 * account); signed out, the ones kept on this phone only. Starting one needs a sign-in.
 */
import { CircleAlert, CloudOff, LogIn, Lock, Plus, WifiOff } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { BiTitle, LangTab } from "../components/TopBar";
import type { Lang } from "../i18n";
import { savedName } from "../online/config";
import { go, navigate } from "../router";
import { useStore } from "../store";
import { CURRENCIES } from "../tools/money";
import { Avatar } from "../account/Avatar";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Pill } from "../ui/Pill";
import { RosterChip } from "../ui/RosterChip";
import { Sheet } from "../ui/Sheet";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import { balances, expensesOf, MAX_MEMBERS, spent, transfersOf, type Ledger } from "./core";
import { change, timings } from "./reveal";
import { FirstTime } from "./FirstTime";
import { SAMPLE } from "./sample";
import { money, signedMoney } from "./format";
import { balanceLabel, lastChange, ledgerHue } from "./glance";
import { mine } from "./lines";
import { LEDGER_NAME_MAX, NAME_MAX, startLedger, tidy } from "./ops";
import { turn } from "./turns";
import { Invitations, PickFriends, useInvitations } from "./Friends";
import { enterGoesTo } from "./keys";
import { justStarted, pickFriends } from "./invites";
import { Bar, FacePile } from "./parts";
import { markOf, TONES } from "./people";
import type { Person } from "./shape";
import { isKept, newId, useSaved } from "./store";
import type { Held } from "./sync";
import { browse, listed, openLedger, syncMine, useMine, useSync } from "./syncing";
import { say, W, type Word } from "./words";

/** A friend's face in the chips of the others: the size of a small chip's face (src/ui/RosterChip.css, .ui-roster-sm). */
const FACE = 32;

/**
 * Something for the list to say when it comes up, said by the page that sends you there (a ledger
 * deleted for everyone). Going from a ledger to the list puts 两清 up afresh, so it waits here.
 */
let news: Word | null = null;
export const tellList = (word: Word) => {
  news = word;
};

/** Both the list and the example start an entirely new ledger through the same sign-in. */
export function useStartLedger(lang: Lang) {
  const { me: user, status, openSignIn, signInOpen } = useAccount();
  const account = status === "in" && user ? user.id : null;
  const [starting, setStarting] = useState(false);
  // Signed out, the button signs in first, and once that is done the sheet it was pressed for opens.
  // Pressed while the page is still finding out who is signed in, it waits to know. The sign-in
  // closed without signing in, it was never pressed.
  const wants = useRef<"no" | "wait" | "signin">("no");
  useEffect(() => {
    if (wants.current === "no") return;
    if (account) {
      wants.current = "no";
      setStarting(true);
    } else if (wants.current === "wait" && status === "out") {
      wants.current = "signin";
      openSignIn();
    } else if (wants.current === "signin" && !signInOpen) wants.current = "no";
  }, [account, status, signInOpen, openSignIn]);
  const start = () => {
    if (account) return setStarting(true);
    wants.current = status === "loading" ? "wait" : "signin";
    if (status !== "loading") openSignIn();
  };
  const sheet = <StartLedger open={starting} onClose={() => setStarting(false)} lang={lang} />;
  return { account, status, start, sheet };
}

// The list remounts on every trip back from a ledger. Only the first visit gets an entrance.
let arrived = false;

export function Ledgers({ onBack }: { onBack: () => void }) {
  const { lang } = useStore();
  const saved = useSaved();
  const { account, status, start, sheet } = useStartLedger(lang);
  const toast = useToast();
  // each card says where you stand after what others recorded: the server is asked while the list is up
  useEffect(() => browse(), []);
  useEffect(() => {
    if (!news) return;
    toast(say(lang, news), { tone: "success" });
    news = null;
  }, [toast, lang]);
  const shown = saved.ledgers.flatMap((l, i) => (listed(saved.held[i], account) ? [{ ledger: l, held: saved.held[i] }] : []));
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
  const finding = !shown.length && (status === "loading" || (!!account && (mine.account !== account || mine.state === "looking" || mine.state === "idle")));
  const unfound = !!account && !shown.length && mine.account === account && mine.state === "failed";
  const empty = !finding && !unfound && !shown.length && !invitations.waiting.length;
  const kept = isKept();
  const loaded = !!account && mine.account === account && mine.state === "done";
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
        <EmptyState tone="error" icon={WifiOff} title={say(lang, "ledgersUnfound")} body={say(lang, "ledgersUnfoundBody")} action={{ label: say(lang, "ledgersRetry"), onClick: () => void syncMine() }} />
      ) : shown.length ? (
        <ul className="split-ledgers" ref={cards}>
          {shown.map(({ ledger: l, held }) => (
            <li key={l.id}>
              <LedgerCard ledger={l} held={held} me={saved.me[l.id]} lang={lang} now={now} />
            </li>
          ))}
        </ul>
      ) : (
        empty && <FirstTime lang={lang} />
      )}
      {(!kept || (loaded && shown.length > 0)) && (
        <p className="split-fine" role={kept ? undefined : "alert"}>
          {say(lang, kept ? "keptOnline" : "notKept")}
        </p>
      )}
      <div className={empty ? "split-first-actions" : "split-dock"}>
        {/* (while the page is still finding out who is signed in, it says what it will do, and does it once it knows) */}
        <Button tone={unfound ? "quiet" : "primary"} size="lg" block icon={account || status === "loading" ? Plus : LogIn} onClick={start}>
          {say(lang, account || status === "loading" ? "start" : "startSignIn")}
        </Button>
        {empty && (
          <Button tone="quiet" block onClick={() => turn("next", () => go({ kind: "split", id: SAMPLE }), true)}>
            {say(lang, "trySample")}
          </Button>
        )}
      </div>
      {sheet}
    </div>
  );
}

/**
 * One ledger in the list: its name, how many people and how much spent, where you stand. And one
 * more line only when something recorded on this phone hasn't reached the server, or didn't stick.
 */
function LedgerCard({ ledger, held, me, lang, now }: { ledger: Ledger; held: Held; me: string | undefined; lang: Lang; now: number }) {
  const sync = useSync(ledger.id);
  const when = lastChange(ledger, now, lang);
  // The clock can move without doing the sums again. The seal is for everyone being square.
  const { status, tone, square, total } = useMemo(() => {
    const nets = balances(ledger);
    const hasEntries = expensesOf(ledger).length > 0 || transfersOf(ledger).length > 0;
    const who = mine(ledger, me);
    const net = who ? nets[who] : 0;
    const { words, tone } = balanceLabel(net, lang);
    const line = net ? `${words} ${money(net, ledger.currency, lang)}` : words;
    return {
      status: !hasEntries ? say(lang, "nothingYet") : who ? line : "",
      tone,
      square: hasEntries && Object.values(nets).every((n) => n === 0),
      total: signedMoney(spent(ledger), ledger.currency, lang),
    };
  }, [ledger, me, lang]);
  // (one thing at most: what didn't stick, then what hasn't gone up, then that the ledger is locked)
  const flag = held.lost.length ? "cardLost" : (held.waiting.length || !held.made) && (sync.away || sync.trouble) ? "cardUnsent" : ledger.locked !== undefined ? "cardLocked" : null;
  return (
    <a
      className={`split-ledger ${ledgerHue(ledger.id)}${square ? " is-square" : ""}`}
      href={`/split/${ledger.id}`}
      onClick={(e) => {
        // (a new tab, a new window: the browser's own)
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        turn("next", () => navigate(`/split/${ledger.id}`), true);
      }}
    >
      <span className="split-ledger-card">
        <span className="split-ledger-text">
          <strong>{ledger.name}</strong>
          <span className="split-ledger-meta">
            {say(lang, "people", { n: ledger.members.length })} · {say(lang, "spent", { amount: total })}
            {when && <span className="split-ledger-time"> · {when}</span>}
          </span>
          {status && <span className={`split-ledger-standing ${tone}`}>{status}</span>}
          {flag && (
            <span className={`split-ledger-flag${flag === "cardLost" ? " is-loud" : ""}`}>
              {flag === "cardLost" ? <CircleAlert aria-hidden="true" /> : flag === "cardLocked" ? <Lock aria-hidden="true" /> : <CloudOff aria-hidden="true" />}
              {say(lang, flag)}
            </span>
          )}
        </span>
        {/* who is in it, as their faces (named by the line above) */}
        <FacePile ledger={ledger} most={3} />
        {square && (
          <span className="split-ledger-seal" aria-hidden="true">
            {W.name.zh}
          </span>
        )}
      </span>
    </a>
  );
}

/** One of the others in a ledger being started: a name typed, or a friend on changle.ca picked (by their name there). */
type Other = { name: string; friend?: Person };

/**
 * The sheet that starts a ledger: its name, you, the others (typed, or friends on changle.ca
 * picked, who get an invitation as it starts), and the currency it settles in. Once started, the
 * ledger comes up with its invitation open, for everyone else.
 */
function StartLedger({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: Lang }) {
  const [name, setName] = useState("");
  const [me, setMe] = useState(() => tidy(savedName(), NAME_MAX));
  const [others, setOthers] = useState<Other[]>([]);
  const [next, setNext] = useState("");
  const [currency, setCurrency] = useState("CAD");
  /** a friend picked whose name is already someone's here: said under the friends */
  const [clash, setClash] = useState<"nameTaken" | "full" | null>(null);
  /** where the keyboard's 下一项 goes: 账本名, then 你的名字, then 还有谁 (which adds with its own form) */
  const meField = useRef<HTMLInputElement>(null);
  const elseField = useRef<HTMLInputElement>(null);

  const fresh = tidy(next, NAME_MAX);
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const taken = !!fresh && (same(fresh, tidy(me, NAME_MAX)) || others.some((o) => same(o.name, fresh)));
  const full = others.length + 1 >= MAX_MEMBERS;
  const addOther = () => {
    if (!fresh || taken || full) return;
    setOthers([...others, { name: fresh }]);
    setNext("");
  };
  // a name typed but not added yet still counts: people forget the Add button
  const everyoneElse: Other[] = fresh && !taken && !full ? [...others, { name: fresh }] : others;
  const ready = !!tidy(name, LEDGER_NAME_MAX) && !!tidy(me, NAME_MAX) && everyoneElse.length > 0 && !everyoneElse.some((o) => same(o.name, tidy(me, NAME_MAX)));
  const picked = new Set(others.flatMap((o) => (o.friend ? [o.friend.id] : [])));
  /** A friend picked, or picked again to take back. A name typed that is theirs becomes them; one that is someone else's here can't be had twice. */
  const pick = (friend: Person) => {
    setClash(null);
    if (picked.has(friend.id)) return setOthers(others.filter((o) => o.friend?.id !== friend.id));
    const theirs = tidy(friend.name, NAME_MAX);
    const typed = others.findIndex((o) => !o.friend && same(o.name, theirs));
    if (typed >= 0) return setOthers(others.map((o, i) => (i === typed ? { ...o, friend } : o)));
    if (!theirs || same(theirs, tidy(me, NAME_MAX)) || others.some((o) => same(o.name, theirs))) return setClash("nameTaken");
    if (full) return setClash("full");
    setOthers([...others, { name: theirs, friend }]);
  };

  const start = () => {
    if (!ready) return;
    const mine = newId();
    const people = everyoneElse.map((o) => ({ ...o, id: newId() }));
    const ledger = startLedger(newId(), name, currency, [{ id: mine, name: me }, ...people.map(({ id, name: n }) => ({ id, name: n }))]);
    // (it is held on this phone from here on, and made on the server as soon as that can be reached)
    openLedger(ledger, mine);
    // the friends picked are invited once the server has it, as the person made for each
    pickFriends(ledger.id, people.flatMap((p) => (p.friend ? [{ to: p.friend.id, name: p.friend.name, member: p.id }] : [])));
    justStarted(ledger.id);
    turn("next", () => go({ kind: "split", id: ledger.id }), true);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "start")}
      footer={
        <Button size="lg" block disabled={!ready} onClick={start}>
          {say(lang, "startIt")}
        </Button>
      }
    >
      <div className="split-form split-start">
        <label>
          <span className="field-label">{say(lang, "ledgerName")}</span>
          <span className="field">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={LEDGER_NAME_MAX} placeholder={say(lang, "ledgerNameHint")} enterKeyHint="next" onKeyDown={enterGoesTo(() => meField.current)} autoComplete="off" />
          </span>
        </label>
        <label>
          <span className="field-label">{say(lang, "yourName")}</span>
          <span className="field">
            <input ref={meField} value={me} onChange={(e) => setMe(e.target.value)} maxLength={NAME_MAX} placeholder={say(lang, "nameHint")} enterKeyHint="next" onKeyDown={enterGoesTo(() => elseField.current)} autoComplete="off" />
          </span>
        </label>
        <div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addOther();
            }}
          >
            <label htmlFor="split-who-else" className="field-label">
              {say(lang, "whoElse")}
            </label>
            <span className="field">
              <input ref={elseField} id="split-who-else" value={next} onChange={(e) => setNext(e.target.value)} maxLength={NAME_MAX} placeholder={say(lang, "whoElseHint")} enterKeyHint="done" autoComplete="off" aria-describedby="split-who-else-note" />
              <Button tone="quiet" size="sm" type="submit" disabled={!fresh || taken || full}>
                {say(lang, "add")}
              </Button>
            </span>
          </form>
          <p className="split-note" id="split-who-else-note" role="status">
            {taken ? say(lang, "nameTaken") : full ? say(lang, "full", { n: MAX_MEMBERS }) : say(lang, "moreLater")}
          </p>
          {others.length > 0 && (
            <ul className="split-chips">
              {others.map((o, i) => (
                // (a name added by hand shows the face it will have in the ledger: its colour, after
                // yours, and its mark, 小王's 王, as the members sheet and the picture show it)
                <li key={o.name} className={o.friend ? undefined : `is-tone-${(i + 1) % TONES}`}>
                  {/* a friend picked shows their face on changle.ca */}
                  <RosterChip
                    name={o.name}
                    lang={lang}
                    size="sm"
                    face={o.friend ? <Avatar uid={o.friend.id} name={o.friend.name} av={o.friend.av} ac={o.friend.ac} size={FACE} /> : markOf(o.name)}
                    onRemove={() => setOthers(others.filter((x) => x !== o))}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        <PickFriends lang={lang} open={open} picked={picked} onPick={pick} note={clash && say(lang, clash, { n: MAX_MEMBERS })} />
        <fieldset className="split-choice">
          <legend className="field-label">{say(lang, "settleIn")}</legend>
          <div className="split-pills">
            {CURRENCIES.map((c) => (
              // the light is on the one that is chosen, and only there
              <Pill key={c.code} kind="toggle" tone={currency === c.code ? "tool" : "neutral"} selected={currency === c.code} onToggle={() => setCurrency(c.code)}>
                {lang === "zh" ? c.zh : c.code}
              </Pill>
            ))}
          </div>
        </fieldset>
      </div>
    </Sheet>
  );
}
