/**
 * changle.ca/split/<id>: one ledger. Two views of it, 账目 (what was paid, and where you stand) and
 * 结清 (who pays whom), with one button at the thumb for each. 记一笔 takes the whole screen while it
 * is open, and the phone's back button closes it like a sheet.
 *
 * While the page is open the ledger listens for what other phones record (syncing.ts). It says
 * nothing about that while all is well: only when something recorded here hasn't gone up, or
 * didn't stick.
 *
 * A ledger this phone doesn't hold opens from an invitation: its address with the ledger's key
 * after the # (invite.ts). The ledger is read from the server, the key comes off the address, and
 * the page asks which of the people in the ledger this phone's owner is.
 */
import { ArrowRightLeft, Camera, ChevronRight, CircleAlert, CloudOff, CornerUpRight, Ellipsis, FileQuestion, Link2, Link2Off, Lock, MessageSquareText, Plus, ReceiptText, Search, Send, Stamp, WifiOff, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { useAccount } from "../account/AccountContext";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { pageY, scrollPage, scrollPageBy } from "../lib/ownScroll";
import { track } from "../lib/track";
import { back, go, mark, useBackCloses } from "../router";
import { useStore } from "../store";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { Tabs } from "../ui/Tabs";
import { useToast } from "../ui/Toast";
import { AddExpense } from "./AddExpense";
import { OffsetSheet } from "./Adjust";
import { ClaimSheet } from "./Claim";
import { balances, daysLate, expensesOf, graceDay, settlement, spent, transfersOf, type Entry, type Expense, type Ledger, type Member, type Transfer } from "./core";
import { CountIn, countedSaid } from "./Everyone";
import { earlier } from "./everyone";
import { remember } from "./fly";
import { localDay, money, signedMoney } from "./format";
import { Checklist, useFirstSteps } from "./FirstTime";
import { OneMore } from "./FromTable";
import { ImportButton, ImportSheet, useImports } from "./Import";
import { keyFrom } from "./invite";
import { doneStarting, invitePicked, wasStarted } from "./invites";
import { draftLike, keptKey, pickUp, startedFrom, type Draft, type Kept } from "./draft";
import { WhoStep } from "./Join";
import { balanceLabel, byDay, calledOf, dayLabel, inList, lostLine, mine, partOf, paysLine, spentOn, syncLine, transferLine, whereYouAre } from "./lines";
import { CarriedSheet, CarryNudge, useSendBack } from "./Carry";
import { endsOf, tellMoves } from "./carrying";
import { dayCounted, lateDays, rateDay, rateYear } from "./interest";
import { useDay } from "./Late";
import { LookSheet } from "./Look";
import { lookAgain, startedHere, thankSoon, useBookOpen } from "./mailbook";
import { MailSheet } from "./Mails";
import { OwnMailRow, OwnMailSheet } from "./OwnMail";
import { mayAsk, toldKnown, useOwnMail } from "./ownMail";
import { PaidSheet, useTakeBack } from "./Paid";
import { Bar, bringIntoSight, useKeyboardUp, useRolling } from "./parts";
import { PersonSheet } from "./People";
import { staying } from "./ops";
import { outlayOf } from "./people";
import { PhotoPicker } from "./Photos";
import { MomentSheet } from "./MomentSheet";
import { PictureSheet } from "./PictureSheet";
import { reviewOf } from "./review";
import { ReviewPage } from "./ReviewPage";
import { ExpenseRow, RowValue } from "./Row";
import { Receipts, RECEIPTS_MAX } from "./Receipts";
import { change, timings } from "./reveal";
import { Seats } from "./Seats";
import { SayItSheet } from "./SayIt";
import { SettleView, soonLine } from "./SettleView";
import { tellList } from "./Ledgers";
import { LedgerMenu } from "./Sheets";
import { monthlyDue, renewed, settleTime, soloExpenses, type Bill } from "./smart";
import { leaveSolo, soloLeft } from "./solo";
import { turn } from "./turns";
import { SwipeRow } from "./SwipeRow";
import { useSpoken } from "./spoken";
import { heldOf, useSaved } from "./store";
import { shown, type Held } from "./sync";
import { dismissLost, iAm, joinLedger, record, useBack, useHeard, useMine, useSync, watch, type Joined } from "./syncing";
import { seatHere, seatTaken } from "./table";
import { takeBeside } from "./tables";
import { matches, SEARCH_FROM } from "./search";
import { ViewLinkSheet } from "./ViewLink";
import { TurningWorld } from "./TurningWorld";
import { useWorldLight, WorldSheet } from "./World";
import { worldOf } from "./worldname";
import { say } from "./words";

type View = "list" | "settle";
/** The button of the mail about tomorrow's automatic reminders leads to 结清 (#settle: tools/split, tellComing; the site's router drops what comes after a "?"). Read once, then off the address: this page opened again is this page. */
const toSettle = () => window.location.hash === "#settle";
const settleTaken = () => toSettle() && window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
const NONE: readonly string[] = [];

/** Longest a ledger's page waits to hear who its reader was here before. */
const PATIENCE_MS = 4000;
/** The shape of the page it is about to be: where you stand, then a few rows. */
const Arriving = ({ lang }: { lang: Lang }) => (
  <div className="split-arriving">
    <Skeleton lang={lang} shape="block" />
    <Skeleton lang={lang} lines={3} slowText={say(lang, "slow")} />
  </div>
);

export function LedgerPage({ id }: { id: string }) {
  const { lang } = useStore();
  const toast = useToast();
  const { me: user, status, openSignIn } = useAccount();
  const account = status === "in" && user ? user.id : null;
  const saved = useSaved();
  const at = saved.held.findIndex((h) => h.server.id === id);
  const ledger: Ledger | undefined = saved.ledgers[at];
  const held: Held | undefined = saved.held[at];
  const me = saved.me[id];
  const sync = useSync(id);
  // open on the screen: what others record arrives by itself, until the page is left
  // (watched again once the phone holds it: a ledger just opened from an invitation)
  const here = !!held;
  useEffect(() => (here ? watch(id) : undefined), [id, here]);

  // An invitation: this address, with the ledger's key after the #. A phone that doesn't hold the
  // ledger reads it from the server with that key. One that does shows what it has meanwhile, and
  // takes the invitation's key if it is another one that opens the ledger (its owner changed the
  // key). Either way the key then comes off the address, so it isn't in what the phone's browser
  // shares or remembers of this page.
  // (come from 约时间's ticket, which knows who this is and whether they came to pay: table.ts)
  const [seat] = useState(() => seatHere(id));
  useEffect(() => seatTaken(), []);
  useSpoken(seat?.lang);
  const [arrival, setArrival] = useState<"joining" | Exclude<Joined, "in"> | null>(() => (keyFrom(window.location.hash) && !heldOf(id) ? "joining" : null));
  const arrive = useCallback(() => {
    const key = keyFrom(window.location.hash);
    if (!key) return;
    const done = () => window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    const had = !!heldOf(id);
    if (!had) setArrival("joining");
    void joinLedger(id, key, seat?.me).then((how) => {
      if (how !== "in") return setArrival(how);
      // (this phone's first time in it: counted, as a friend who opened a link. No name, no ledger: lib/track.ts)
      if (!had) track("open", "split", "net");
      // (and with a seat from a ticket they've said who they are already: Join.tsx)
      if (!had && seat) track("fill", "split", "net");
      done();
    });
  }, [id, seat]);
  useEffect(() => {
    arrive();
    window.addEventListener("hashchange", arrive);
    return () => window.removeEventListener("hashchange", arrive);
  }, [arrive]);
  // (recorded from a gathering's ticket that has a ledger already: this one stays beside it, and says so)
  useEffect(() => {
    if (takeBeside(id)) toast(say(lang, "tableOther"));
  }, [id, lang, toast]);
  /** "which one are you?" is asked when the page opens, and not again until it is opened again */
  const [asking, setAsking] = useState(true);
  // Someone who was here before is known somewhere: to their account, or, on a phone that lost what it
  // kept, to the spare of its ledgers. Neither "not on this phone" nor "which one are you?" is said
  // before it has been heard from (or there is nothing to hear from; or it is taking too long).
  const lost = useBack();
  const heard = useHeard(account);
  const theirs = useMine();
  const [patient, setPatient] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setPatient(false), PATIENCE_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const failed = theirs.account === account && theirs.state === "failed";
  const unheard = patient && (status === "loading" || (account ? !heard && !failed : lost === "looking"));
  const onTheWay = patient && (status === "loading" || (account ? theirs.account !== account || theirs.state === "looking" : lost === "looking"));
  const [view, setView] = useState<View>(() => (seat?.view === "settle" || toSettle() ? "settle" : "list"));
  useEffect(() => void settleTaken(), []);
  /** 再记一笔, tapped on the ticket: 记一笔 and nothing else, then the ticket again (FromTable.tsx) */
  const [more, setMore] = useState(seat?.view === "add");
  const graphPage = useRef({});
  // which side the view on show came in from (the tab's side), for its way in; none at first
  const was = useRef(view);
  const cameFrom = useRef<"start" | "end" | null>(null);
  // (with faces on their way from one view to the other, the view coming in stays where it is and only they travel)
  const flew = useRef(false);
  if (was.current !== view) {
    cameFrom.current = view === "settle" ? "end" : "start";
    was.current = view;
  }
  /** 记一笔 is open: for a new expense (null), or to change the one with this id */
  // (a new one can start with what 一句话 has read so far)
  const [entry, setEntry] = useState<{ edit: string | null; like?: string; told?: Draft } | null>(null);
  /** 一句话's sheet is open (SayIt.tsx) */
  const [saying, setSaying] = useState(false);
  const sayField = useRef<HTMLTextAreaElement>(null);
  // 记一笔 closed unsaved after something was changed: what was typed, kept here (in memory only,
  // for as long as the page is open) for a new expense, one like another and each one being changed,
  // to start from when it is opened again soon (draft.ts, Kept). Saving or deleting lets it go.
  const kept = useRef(new Map<string, Kept>());
  /** 重新来: the same 记一笔 again, started afresh */
  const [fresh, setFresh] = useState(0);
  // 账本回顾, taking the whole screen as 记一笔 does
  const [reviewing, setReviewing] = useState(false);
  /** 一起认领: the expense kept with its receipt's lines whose claiming sheet is open (Claim.tsx) */
  const [claiming, setClaiming] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  /** 导入之前的账单: open, on this ledger (none: the last one used), and whether it came up by itself. And the entry that was brought, opened */
  const [importing, setImporting] = useState<{ from?: string; came?: boolean } | null>(null);
  const [carried, setCarried] = useState<string | null>(null);
  /** an amount changed between two people (Adjust.tsx), open: its line's id */
  const [offset, setOffset] = useState<string | null>(null);
  /** an expense open to read, in a locked ledger */
  const [looking, setLooking] = useState<string | null>(null);
  /** 换小世界's sheet is open */
  const [worlds, setWorlds] = useState(false);
  /** the invitation's sheet: to send it, or (its owner) to change it. A ledger just started comes up with it open */
  const [inviting, setInviting] = useState<"send" | "change" | null>(() => (wasStarted(id) ? "send" : null));
  useEffect(() => doneStarting(id), [id]);
  /** 成员 is open; a person's id: on their line */
  const [people, setPeople] = useState<boolean | string>(false);
  /** a friend who came by the link and wasn't on the list: whether they are in on what is there (Everyone.tsx, CountIn) */
  const [newHere, setNewHere] = useState<Member[] | null>(null);
  /** 大家的邮箱 is open, from 结清 or from 成员 (Mails.tsx) */
  const [mails, setMails] = useState(false);
  useBookOpen(account);
  // 朋友自己留的邮箱 (OwnMail.tsx): a friend's own, for whoever started the ledger; and, where that is this phone's owner, the server told so
  const settled = !!held?.made && !held.next;
  const own = useOwnMail(id, settled ? held?.key : undefined, me, !!held && !held.owner);
  const [owning, setOwning] = useState<"ask" | "change" | null>(null);
  const startedIt = !!account && !!held?.owner && settled;
  useEffect(() => {
    if (startedIt) startedHere(id);
  }, [id, startedIt]);
  /** a payment open (已转), from its row in the list */
  const [paid, setPaid] = useState<string | null>(null);
  const takeBack = useTakeBack(ledger, lang);
  const sendBack = useSendBack(ledger, lang);
  const imports = useImports(ledger, me, { mine: !!held?.owner, made: !!held?.made });
  const [picture, setPicture] = useState(false);
  /** 两清时刻's picture is open (squared ledgers only) */
  const [moment, setMoment] = useState(false);
  const [viewLink, setViewLink] = useState(false);
  /** the expenses recorded a moment ago: their rows land (one of the three motions) */
  const [landed, setLanded] = useState<readonly string[]>(NONE);
  const clearLanding = useCallback(() => setLanded(NONE), []);
  /** where their rows were on 一句话's sheet: they come into the list from there */
  const landFrom = useRef<DOMRect[] | null>(null);
  // 搜索账目: what is typed over the list (search.ts)
  const [query, setQuery] = useState("");
  const { searching, setSearching, searchField, openSearch } = useSearching();
  /** what you were owed (or owed) when 记一笔 opened: the figure rolls on from there when it closes */
  const rollFrom = useRef<number | null>(null);
  useBackCloses(!!entry, () => setEntry(null));
  useBackCloses(reviewing, () => setReviewing(false));
  // 几张小票: the photos chosen, an expense each, on a page of their own (the phone's back closes it)
  const [receipts, setReceipts] = useState<File[] | null>(null);
  useBackCloses(!!receipts, () => setReceipts(null));
  // Where each view was left (T3 report, S1): back from 记一笔, 回顾 or 几张小票, which take the whole
  // screen, and back on a view from the other, the page is where it was, not wherever a shorter page
  // left it. (An expense just recorded then comes into sight from there: ExpenseList's landing.)
  const adding = more && !!ledger && ledger.locked === undefined;
  const covered = adding || !!entry || reviewing || !!receipts;
  // (a phone that had the ledger already and never said whose it is: the ticket knows)
  const seated = ledger && !mine(ledger, me) ? mine(ledger, seat?.me) : undefined;
  useEffect(() => {
    if (seated) iAm(id, seated);
  }, [id, seated]);
  const choosing = !!ledger && asking && !mine(ledger, me) && !seated;
  const left = useRef<Record<View, number>>({ list: 0, settle: 0 });
  // (the browser's own putting back of the page, as the entry 记一笔 made in the history comes off,
  // would undo an expense just recorded coming into sight: while a ledger is open, it says itself)
  useLayoutEffect(() => {
    const was = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = was;
    };
  }, []);
  // (both before paint: the scroll a shorter page makes as it comes is never taken for where it was left)
  useLayoutEffect(() => {
    if (covered || choosing) return;
    const keep = () => {
      left.current[view] = pageY();
    };
    window.addEventListener("scroll", keep, { passive: true });
    return () => window.removeEventListener("scroll", keep);
  }, [covered, choosing, view]);
  useLayoutEffect(() => {
    if (choosing) {
      // The invitation's name list has its own scroll. Picking a name or skipping starts at the title.
      left.current.list = 0;
    } else if (covered) {
      setLanded(NONE); // don't replay a glow interrupted by opening another expense
    } else {
      scrollPage(left.current[view]);
      rollFrom.current = null; // consumed on mount, never reuse it after opening a different sheet
    }
  }, [covered, choosing, view]);
  const receiptPicker = useRef<HTMLInputElement>(null);
  // friends picked when the ledger started are invited once the server has it (and someone is signed in to invite them)
  const made = !!held?.made;
  useEffect(() => {
    if (made && account) void invitePicked(id, lang);
  }, [made, account, id, lang]);
  // what came from another ledger before it kept the transfers it stands for is told them (carrying.ts), once the server is
  // heard from: nobody did anything, so nothing is left waiting on the phone for it
  useEffect(() => {
    if (sync.live && ledger && ledger.locked === undefined) tellMoves(ledger);
  }, [ledger, sync.live]);
  // who pays whom: worked out again only when the ledger itself has changed
  const plan = useMemo(() => (ledger ? settlement(ledger) : null), [ledger]);
  const hasExpenses = !!ledger && expensesOf(ledger).length > 0;
  const monthly = useMonthly(ledger, id);
  const steps = useFirstSteps(id, held, hasExpenses, view === "settle");
  // a friend is asked by itself until they have answered once: over the ledger they are in already, a moment after it is there
  // (or after whatever they opened meanwhile), and not where nobody has anything to transfer any more
  const free = !choosing && !covered && !owning;
  const wanted = free && !!own?.wanted && mayAsk(id, me) && !!ledger && ledger.locked === undefined && (!hasExpenses || !!plan?.steps.some((s) => !s.paid));
  useEffect(() => {
    if (!wanted) return;
    const timer = window.setInterval(() => {
      if (document.querySelector("dialog[open]")) return;
      window.clearInterval(timer);
      setOwning("ask");
    }, 500);
    return () => window.clearInterval(timer);
  }, [wanted, id]);
  // 导入之前的账单 comes up by itself in the same way, on a ledger just started, over 账目 (Import.tsx, useImports)
  const came = free && view === "list" && !importing && !searching && !query ? imports.comes?.from.id : undefined;
  useEffect(() => {
    if (!came) return;
    const timer = window.setInterval(() => {
      if (document.querySelector("dialog[open]")) return;
      window.clearInterval(timer);
      setImporting({ from: came, came: true });
    }, 500);
    return () => window.clearInterval(timer);
  }, [came]);
  // (one who left theirs for the same person before isn't: it is there by itself, and they are told)
  const known = free && own?.known ? own.from : "";
  useEffect(() => {
    if (known && toldKnown(id)) toast(say(lang, "ownKnown", { from: known }));
  }, [known, id]);
  // the ledger's little world lights the room, and gives the page its colour
  const world = ledger && worldOf(ledger);
  const page = useWorldLight(world);
  const pageClass = `split-page${world ? ` is-world-${world}` : ""}`;

  // ‹ goes to the page before when that was this site's (the list of ledgers); a ledger opened
  // straight from its address goes to the list instead of leaving 两清. Which of the two it was is
  // read once, as the page opens: later an open sheet has an entry of its own on top of the page's.
  const fromSite = useRef(!!mark()?.inSite && !mark()?.sheet);
  const toList = () => turn("back", () => (fromSite.current ? back() : go({ kind: "split" }, true)), true);

  if (!ledger || !held || !plan) {
    const toMine = { label: say(lang, "myLedgers"), onClick: () => go({ kind: "split" }, true) };
    return (
      <div className="split-page">
        <Bar lang={lang} onBack={toList} title={say(lang, "name")} />
        {arrival === "joining" || (arrival === null && onTheWay) ? (
          <Arriving lang={lang} />
        ) : arrival === "away" ? (
          <EmptyState tone="error" icon={WifiOff} title={say(lang, "joinAway")} body={say(lang, "joinAwayBody")} action={{ label: say(lang, "retry"), onClick: arrive }} />
        ) : arrival === "key" ? (
          <EmptyState tone="error" icon={Link2Off} title={say(lang, "joinKey")} body={say(lang, "joinKeyBody")} action={toMine} />
        ) : arrival === "gone" ? (
          <EmptyState tone="error" icon={FileQuestion} title={say(lang, "joinGone")} body={say(lang, "joinGoneBody")} action={toMine} />
        ) : (
          <EmptyState icon={FileQuestion} title={say(lang, "missing")} body={say(lang, "missingBody")} action={toMine} />
        )}
      </div>
    );
  }

  // a phone that came in by an invitation doesn't know yet which of these people its owner is: asked first
  if (choosing)
    return (
      <div className={pageClass} ref={page}>
        <Bar lang={lang} onBack={toList} title={ledger.name} />
        {unheard ? <Arriving lang={lang} /> : <WhoStep ledger={ledger} lang={lang} onSkip={() => setAsking(false)} onCame={(who) => setNewHere([who])} />}
      </div>
    );

  if (adding)
    return (
      <OneMore
        ledger={ledger}
        me={me}
        day={seat?.day}
        lang={lang}
        onStay={(saved) => {
          setMore(false);
          if (saved) setLanded([saved]);
        }}
      />
    );

  if (receipts)
    return (
      <Receipts
        ledger={ledger}
        me={me}
        files={receipts}
        lang={lang}
        onClose={() => setReceipts(null)}
        onSaved={(ids) => {
          setReceipts(null);
          setView("list");
          setQuery("");
          setLanded(ids);
        }}
      />
    );

  if (reviewing)
    return (
      <ReviewPage
        ledger={ledger}
        me={me}
        lang={lang}
        onClose={() => setReviewing(false)}
        onSettle={() => {
          setReviewing(false);
          setView("settle");
        }}
      />
    );

  // Both ways into the receipt picker return to the same balance and landing animation.
  function openReceipts(chosen: File[]) {
    if (chosen.length > RECEIPTS_MAX) toast(say(lang, "receiptsMax", { n: RECEIPTS_MAX }));
    setEntry(null);
    setReceipts(chosen.slice(0, RECEIPTS_MAX));
  }
  const openEntry = (edit: string | null, like?: string, told?: Draft) =>
    turn("up", () => {
      rollFrom.current = me ? (balances(ledger)[me] ?? 0) : 0;
      setSaying(false);
      setEntry({ edit, like, told });
    });
  // (the sheet up and the cursor in its field within the tap, as 搜索账目 does: an iPhone's keyboard comes for nothing less.
  // The list behind stays where it was: the sheet comes to the keyboard, nothing has to scroll to the field)
  const openSaying = () => {
    flushSync(() => setSaying(true));
    sayField.current?.focus({ preventScroll: true });
  };
  // deleted (from 记一笔, or from its row slid aside): said, with 撤销 to bring it back
  function deleted(goneId: string) {
    toast(say(lang, "expenseDeleted"), { action: { label: say(lang, "undo"), onClick: () => record(id, { do: "back", entry: goneId }) } });
  }
  const deleteRow = (goneId: string) => {
    // (brought from another ledger: it goes back there; where this phone can't, what can be done is said, opened)
    const e = ledger.entries.find((x) => x.id === goneId);
    if (e?.kind === "expense" && e.carried) return typeof endsOf(e, ledger) === "string" ? setCarried(goneId) : sendBack(e);
    takeOut(goneId);
  };
  const takeOut = (goneId: string) => {
    if (record(id, { do: "out", entry: goneId, at: Date.now() })) {
      kept.current.delete(keptKey(id, goneId));
      deleted(goneId);
    }
    else toast(say(lang, "notSaved"), { tone: "warning" });
  };
  if (entry) {
    const editing = entry.edit ? ledger.entries.find((e): e is Expense => e.id === entry.edit && e.kind === "expense") : undefined;
    const like = entry.like ? ledger.entries.find((e): e is Expense => e.id === entry.like && e.kind === "expense") : undefined;
    const keptAs = keptKey(id, entry.edit, entry.like);
    // (one closed unsaved a moment ago, from what is still there as it was: picked up; else let go)
    // (what 一句话 read is what it starts from, whatever was left unsaved before it)
    const back = entry.told ? null : pickUp(kept.current.get(keptAs), startedFrom(editing ?? like), Date.now());
    if (!back) kept.current.delete(keptAs);
    return (
      <AddExpense
        // (another expense, or a new one like it, or 重新来: 记一笔 starts afresh)
        key={`${keptAs}|${fresh}`}
        ledger={ledger}
        me={me}
        editing={editing}
        like={like}
        told={entry.told}
        kept={back}
        onKeep={(k) => (k ? kept.current.set(keptAs, k) : kept.current.delete(keptAs))}
        onFresh={() => {
          kept.current.delete(keptAs);
          setFresh((n) => n + 1);
        }}
        lang={lang}
        onAgain={(e) => openEntry(null, e.id)}
        onClose={() =>
          turn("down", () => {
            rollFrom.current = null;
            setEntry(null);
          })
        }
        onSaved={(savedId) =>
          turn("down", () => {
            kept.current.delete(keptAs);
            setEntry(null);
            setView("list");
            setQuery("");
            setLanded([savedId]);
          })
        }
        onDeleted={(goneId) => {
          kept.current.delete(keptAs);
          turn("down", () => setEntry(null));
          deleted(goneId);
        }}
        onSeveral={openReceipts}
      />
    );
  }

  // locked by its owner: everything on the page can be read, and nothing on it changes the ledger
  const locked = ledger.locked !== undefined;
  const invite = () => setInviting("send");
  const line = syncLine({ made: held.made, waiting: held.waiting, locked, mine: !!held.owner }, sync, lang);
  // a row opens its expense; one kept with its receipt's lines opens on who had what, which is what everyone else is there for
  const openRow = (id: string) => {
    const e = ledger.entries.find((x) => x.id === id);
    if (e?.kind === "expense" && e.carried) setCarried(id);
    else if (e?.kind === "expense" && e.offset) setOffset(id);
    else if (e?.kind === "expense" && e.items) setClaiming(id);
    else openEntry(id);
  };
  // (locked: the same to read, nothing in it changes the ledger)
  const readRow = (id: string) => {
    const e = ledger.entries.find((x) => x.id === id);
    if (e?.kind !== "expense") return;
    if (e.carried) setCarried(id);
    else if (e.offset) setOffset(id);
    else setLooking(id);
  };

  return (
    <div className={pageClass} ref={page}>
      <Bar lang={lang} onBack={toList} title={ledger.name} right={<Button tone="icon" icon={Ellipsis} label={say(lang, "more")} onClick={() => setMenu(true)} />} />
      <ViewTabs
        lang={lang}
        view={view}
        onChange={(v) => {
          // (the faces on this view go to where they are on the other: fly.ts)
          flew.current = remember(page.current);
          setLanded(NONE);
          setView(v);
          // (a friend may have left their email since)
          if (v === "settle") lookAgain();
        }}
      />
      <SyncNote ledger={ledger} lost={held.lost} line={line} lang={lang} />
      {view === "list" ? (
        <section className={`split-panel${cameFrom.current ? ` is-from-${cameFrom.current}${flew.current ? " is-flying" : ""}` : ""}`} id="split-list" role="tabpanel" aria-labelledby="split-list-tab">
          <Hero ledger={ledger} me={me} lang={lang} rollFrom={rollFrom.current} landed={landed.at(-1) ?? null} mayChange={!locked} onWorld={locked ? undefined : () => setWorlds(true)} />
          {!locked && <CarryNudge carries={imports.due} lang={lang} onSee={(from) => setImporting({ from })} onLeave={imports.asked} />}
          {/* (one of the two at a time: a bill to record is no time to settle) */}
          {!locked &&
            hasExpenses &&
            (monthly.bill ? (
              <MonthlyNudge bill={monthly.bill} ledger={ledger} lang={lang} onAdd={(draft) => openEntry(null, undefined, draft)} onLeave={monthly.leave} />
            ) : (
              <SettleNudge ledger={ledger} me={me} clear={plan.clear} lang={lang} onSee={() => { setLanded(NONE); setView("settle"); }} />
            ))}
          {!locked && <SoloNudge ledger={ledger} me={me} lang={lang} />}
          <Seats ledger={ledger} me={me} lang={lang} landed={landed.at(-1)} mayChange={!locked} onInvite={locked ? undefined : invite} onEdit={locked ? undefined : setPeople} onAll={() => setPeople(true)} />
          {steps.show && !locked && (
            <Checklist
              lang={lang}
              expense={{ done: hasExpenses, act: () => openEntry(null) }}
              invite={{ done: steps.invited, act: invite }}
              settle={{ done: steps.settled, act: () => setView("settle") }}
            />
          )}
          {(searching || query) && <ExpenseSearch field={searchField} value={query} onChange={(text) => { setLanded(NONE); setQuery(text); }} onDone={() => setSearching(false)} lang={lang} />}
          <ExpenseList
            ledger={ledger}
            me={me}
            lang={lang}
            landed={landed}
            from={landFrom}
            onLanded={clearLanding}
            onOpen={locked ? readRow : openRow}
            onAgain={locked ? undefined : (again) => openEntry(null, again)}
            onDelete={locked ? undefined : deleteRow}
            onPaid={locked ? undefined : setPaid}
            onUndoPaid={locked ? undefined : takeBack}
            query={query}
            onSearch={searching || query ? undefined : openSearch}
          />
        </section>
      ) : (
        <section className={`split-panel${cameFrom.current ? ` is-from-${cameFrom.current}${flew.current ? " is-flying" : ""}` : ""}`} id="split-settle" role="tabpanel" aria-labelledby="split-settle-tab">
          <SettleView ledger={ledger} me={me} lang={lang} plan={plan} graphPage={graphPage.current} made={saved.pictures?.[id]} ledgerKey={held.key} onServer={held.made && !held.next} signedIn={!!account} owner={!!held.owner} onMails={() => setMails(true)} ownMail={own && (own.left || (own.wanted && plan.steps.some((s) => !s.paid && s.from === me))) ? <OwnMailRow own={own} lang={lang} onOpen={() => setOwning("change")} /> : null} onReview={() => setReviewing(true)} />
        </section>
      )}
      {/* with nothing recorded there is no plan to send: both views lead to the first expense (and a locked ledger takes none: the page has no button then) */}
      {view === "list" || !hasExpenses ? (
        !locked && (
          <div className="split-dock">
            <div className="split-dock-row">
              {/* ways to record: photos of receipts, one or several, an expense each (signed in: they go to the server); a sentence; the keypad. And what an earlier ledger has left */}
              <button type="button" className="split-dock-way split-receipts-button" onClick={() => (status === "in" ? receiptPicker.current?.click() : openSignIn())}>
                <Camera aria-hidden="true" />
                <span>{say(lang, "wayReceipt")}</span>
              </button>
              <button type="button" className="split-dock-way" onClick={openSaying}>
                <MessageSquareText aria-hidden="true" />
                <span>{say(lang, "waySentence")}</span>
              </button>
              {imports.any && <ImportButton dot={imports.dot} lang={lang} onOpen={() => setImporting({})} />}
              <Button size="lg" block icon={Plus} onClick={() => openEntry(null)}>
                {say(lang, "addExpense")}
              </Button>
            </div>
            <PhotoPicker
              input={receiptPicker}
              onPick={(chosen) => {
                rollFrom.current = me ? (balances(ledger)[me] ?? 0) : 0;
                openReceipts(chosen);
              }}
            />
          </div>
        )
      ) : (
        <div className="split-dock">
          <div className="split-dock-row">
            {/* 查看链接: the group can look at the ledger too, and change nothing (ViewLink.tsx) */}
            <button type="button" className="split-day-button split-view-button" onClick={() => setViewLink(true)}>
              <Link2 aria-hidden="true" />
              <span className="split-view-label">{say(lang, "viewLink")}</span>
            </button>
            {/* squared: not the plan any more, but the poster that says so (两清时刻, MomentSheet.tsx) */}
            {plan.clear ? (
              <Button size="lg" block icon={Stamp} onClick={() => setMoment(true)}>
                {say(lang, "momentSend")}
              </Button>
            ) : (
              <Button size="lg" block icon={Send} onClick={() => setPicture(true)}>
                {say(lang, "sendPicture")}
              </Button>
            )}
          </div>
        </div>
      )}
      <SayItSheet
        open={saying && !locked}
        onClose={() => setSaying(false)}
        ledger={ledger}
        me={me}
        lang={lang}
        field={sayField}
        onEdit={(draft) => openEntry(null, undefined, draft)}
        onSaved={(ids, from) => {
          landFrom.current = from;
          setSaying(false);
          setQuery("");
          setLanded(ids);
          // (nobody looked it over on 记一笔 first: taking it back is a tap away)
          toast(ids.length > 1 ? say(lang, "receiptsSaved", { n: ids.length }) : say(lang, "sayDone"), {
            action: { label: say(lang, "undo"), onClick: () => ids.forEach((gone) => record(id, { do: "out", entry: gone, at: Date.now() })) },
          });
        }}
      />
      <PictureSheet open={picture} onClose={() => setPicture(false)} ledger={ledger} plan={plan} lang={lang} />
      <MomentSheet open={moment && plan.clear} onClose={() => setMoment(false)} ledger={ledger} plan={plan} lang={lang} />
      <ClaimSheet
        open={!!claiming}
        onClose={() => setClaiming(null)}
        ledger={ledger}
        entry={claiming}
        me={me}
        lang={lang}
        onEdit={() => {
          const id = claiming;
          setClaiming(null);
          if (id) openEntry(id);
        }}
      />
      <ViewLinkSheet
        open={viewLink}
        onClose={() => setViewLink(false)}
        ledger={ledger}
        ledgerKey={held.key}
        made={held.made}
        changing={!!held.next}
        away={sync.away || !!sync.trouble}
        lang={lang}
      />
      <WorldSheet open={worlds} onClose={() => setWorlds(false)} ledger={ledger} lang={lang} />
      <PaidSheet ledger={ledger} id={paid} me={me} lang={lang} mayChange={!locked} onClose={() => setPaid(null)} />
      <ImportSheet
        open={!!importing}
        came={!!importing?.came}
        from={importing?.from ?? null}
        imports={imports}
        onClose={() => setImporting(null)}
        ledger={ledger}
        me={me}
        lang={lang}
        onCarried={({ entry, hub }) => {
          setView("list");
          setQuery("");
          setLanded([entry]);
          /** the ledger as it is at that moment: somebody may have come along with it */
          const now = () => shown(heldOf(id) ?? held);
          const e = now().entries.find((x): x is Expense => x.id === entry && x.kind === "expense");
          const undo = (e: Expense) => {
            sendBack(e);
            // (and everyone paying one person, which came with it, unless somebody has picked another way since)
            if (hub && now().hub === hub) record(id, { do: "hub", member: null });
          };
          toast(hub ? say(lang, "carryDoneHub", { who: inList(now(), hub, me, lang) }) : say(lang, "carryDone"), e ? { action: { label: say(lang, "undo"), onClick: () => undo(e) } } : undefined);
        }}
      />
      <OffsetSheet ledger={ledger} id={offset} me={me} lang={lang} mayChange={!locked} onRemove={takeOut} onClose={() => setOffset(null)} />
      <LookSheet ledger={ledger} id={looking} me={me} lang={lang} photos onClose={() => setLooking(null)} />
      <CarriedSheet
        ledger={ledger}
        id={carried}
        me={me}
        lang={lang}
        mayChange={!locked}
        onRemove={takeOut}
        // (it came to this phone's owner: whoever made it is thanked by mail, as for any other, SettleView.tsx)
        onPaid={(t) => {
          const soon = account && held.made && !held.next && t.to === me ? thankSoon(ledger, t, lang) : null;
          return soon ? soonLine(soon, lang) : undefined;
        }}
        onClose={() => setCarried(null)}
      />
      <MailSheet open={mails} onClose={() => setMails(false)} ledger={ledger} me={me} lang={lang} />
      <OwnMailSheet open={!!owning} ask={owning === "ask"} onClose={() => setOwning(null)} ledger={ledger} me={me} own={own} lang={lang} />
      <CountIn
        ledger={ledger}
        people={newHere && !locked && earlier(ledger, newHere.map((m) => m.id)).all.length ? newHere : null}
        me={me}
        lang={lang}
        onClose={() => setNewHere(null)}
        onLater={() => setNewHere(null)}
        onCount={(who, both) => {
          setNewHere(null);
          for (const c of both.go) record(id, c);
          toast(countedSaid(who, both, me, lang), { action: { label: say(lang, "undo"), onClick: () => both.back.forEach((c) => record(id, c)) } });
        }}
      />
      <LedgerMenu
        open={menu}
        onClose={() => setMenu(false)}
        ledger={ledger}
        me={me}
        lang={lang}
        status={line}
        inviteKey={held.key}
        made={held.made}
        owner={!!held.owner}
        changing={!!held.next}
        // (a ledger the server can't make now, whatever the reason, has no invitation to show either)
        away={sync.away || !!sync.trouble}
        mine={!!account && held.acct === account}
        onDeleted={(erased) => {
          if (erased) tellList("erased");
          toList();
        }}
        inviting={inviting}
        onInviting={(how) => how === "send" ? invite() : setInviting(how)}
        people={people}
        onPeople={setPeople}
        onMails={account && held.made && ledger.members.some((m) => m.id !== me) ? () => setMails(true) : undefined}
        ownMail={own && (own.left || own.wanted) ? own : null}
        onOwnMail={() => setOwning("change")}
        onWorlds={() => setWorlds(true)}
        onReview={reviewOf(ledger) ? () => setReviewing(true) : undefined}
        onCarry={!locked && imports.left.length ? () => setImporting({}) : undefined}
        onInviteSent={steps.onSent}
      />
    </div>
  );
}

/** At most this many changes that didn't stick are named one by one; the rest are counted. */
const LOST_NAMED = 3;

/**
 * What the page says about the server, above both views, and only when there is something to say.
 * A change that didn't stick is named, with why and what to do, until its owner says 知道了. Under
 * it, one line when what was recorded here hasn't gone up (quiet: it will) or can't (in the page's
 * strong voice, with a mark). Neither takes the light: that is for the one button and what is chosen.
 */
function SyncNote({ ledger, lost, line, lang }: { ledger: Ledger; lost: Held["lost"]; line: ReturnType<typeof syncLine>; lang: Lang }) {
  return (
    <>
      {lost.length > 0 && (
        <div className="split-ask split-lost" role="alert">
          <p className="split-lost-head">
            <CircleAlert aria-hidden="true" />
            {lost.length === 1 ? say(lang, "lostOne") : say(lang, "lostMany", { n: lost.length })}
          </p>
          <ul>
            {lost.slice(0, LOST_NAMED).map((s) => (
              <li key={s.id}>{lostLine(ledger, s, lang)}</li>
            ))}
            {lost.length > LOST_NAMED && <li>{say(lang, "lostMore", { n: lost.length - LOST_NAMED })}</li>}
          </ul>
          <p className="split-lost-why">{say(lang, "lostWhy")}</p>
          <Button tone="quiet" size="sm" onClick={() => dismissLost(ledger.id, lost.map((s) => s.id))}>
            {say(lang, "gotIt")}
          </Button>
        </div>
      )}
      {line && (
        <p className={`split-sync${line.loud ? " is-loud" : ""}`}>
          {line.lock ? <Lock aria-hidden="true" /> : line.loud ? <CircleAlert aria-hidden="true" /> : <CloudOff aria-hidden="true" />}
          {line.text}
        </p>
      )}
      {/* read out when it changes; the line itself comes and goes */}
      <span className="ui-visually-hidden" role="status">
        {line?.text ?? ""}
      </span>
    </>
  );
}

/** 只算了你自己的 (smart.ts, soloExpenses): what was recorded before the others came in, shared with them in one tap, or left as it is. */
function SoloNudge({ ledger, me, lang }: { ledger: Ledger; me: string | undefined; lang: Lang }) {
  const [no, setNo] = useState(false);
  const alone = soloExpenses(ledger, me);
  // (left once, here or where somebody was added: solo.ts)
  if (no || !alone.length || soloLeft(ledger.id)) return null;
  const share = () => {
    const among = staying(ledger);
    for (const e of alone) record(ledger.id, { do: "edit", entry: e.id, to: { payer: e.payer, amount: e.amount, note: e.note, split: { how: "equal", among } } });
  };
  const leave = () => {
    setNo(true);
    leaveSolo(ledger.id);
  };
  return (
    <div className="split-settle-nudge">
      <p>{alone.length === 1 ? say(lang, "soloOnlyOne") : say(lang, "soloOnly", { n: alone.length })}</p>
      <Button size="sm" tone="quiet" onClick={share}>{say(lang, "soloShare")}</Button>
      <Button tone="icon" icon={X} label={say(lang, "close")} onClick={leave} />
    </div>
  );
}

/** The first bill that is due again (smart.ts, monthlyDue) and wasn't left for this month on this phone. */
function useMonthly(ledger: Ledger | undefined, id: string) {
  const key = `changle.split.monthly.${id}`;
  // (each with the day it was due when it was left: its next month asks again)
  const [left, setLeft] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "{}") ?? {};
    } catch {
      return {};
    }
  });
  const today = localDay(Date.now());
  const bill = useMemo(() => (ledger ? monthlyDue(ledger, today) : []), [ledger, today]).find((b) => left[b.bill] !== b.due);
  const leave = () => {
    if (!bill) return;
    const next = { ...left, [bill.bill]: bill.due };
    setLeft(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // This visit only, on a phone that can't keep it.
    }
  };
  return { bill, leave };
}

/**
 * 每月的账: the rent and its like, come round again. 记上 takes it to 记一笔 as it was last time, on the day it was due (put
 * down late, it is still the first's: the next one's day doesn't slip), to be looked over.
 */
function MonthlyNudge({ bill, ledger, lang, onAdd, onLeave }: { bill: Bill; ledger: Ledger; lang: Lang; onAdd: (draft: Draft) => void; onLeave: () => void }) {
  const { last, due, name } = bill;
  const add = () => {
    const draft = draftLike(last, ledger, Date.now());
    onAdd({ ...draft, note: renewed(draft.note, spentOn(last), due), date: due });
  };
  return (
    <div className="split-settle-nudge">
      <p>
        <strong>{say(lang, "monthlyDue", { name })}</strong>
        <small>{say(lang, "monthlyLast", { day: dayLabel(spentOn(last), localDay(Date.now()), lang), amount: money(last.amount, ledger.currency, lang) })}</small>
      </p>
      <Button size="sm" tone="quiet" onClick={add}>{say(lang, "monthlyAdd")}</Button>
      <Button tone="icon" icon={X} label={say(lang, "close")} onClick={onLeave} />
    </div>
  );
}

/**
 * Two days with nothing new: time to settle? With 过几天没转加利息 on (Late.tsx), it says from the first day by when there is no
 * interest, and again once there is, to whoever still pays or is still paid. Only the editable list shows this, never the
 * view link that shares Standing.
 */
function SettleNudge({ ledger, me, clear, lang, onSee }: { ledger: Ledger; me: string | undefined; clear: boolean; lang: Lang; onSee: () => void }) {
  const key = `changle.split.settle.${ledger.id}`;
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  });
  const now = useDay();
  const last = graceDay(ledger);
  const days = !clear && ledger.late && last !== null && (!me || balances(ledger)[me]) ? daysLate(ledger, now) : null;
  const nudge = settleTime(ledger, Date.now(), clear);
  const wait = days === null ? nudge?.wait : 0;
  const mark = nudge && `${nudge.expenses}${days === null ? "" : days ? " late" : " soon"}`;
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(() => refresh((n) => n + 1), Math.min(wait, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [wait]);
  if (!mark || wait || dismissed === mark) return null;
  const dismiss = () => {
    setDismissed(mark);
    try {
      localStorage.setItem(key, mark);
    } catch {
      // This visit only, on a phone that can't keep it.
    }
  };
  return (
    <div className="split-settle-nudge">
      {days === null || last === null || !ledger.late ? (
        <p>{say(lang, "settleTime")}</p>
      ) : (
        <p>
          <strong>{days ? say(lang, "lateNow", { days: lateDays(days, lang) }) : say(lang, "lateUntil", { day: dayCounted(last, now, lang) })}</strong>
          <small>{say(lang, days ? "lateEach" : "lateAfter", { rate: rateDay(ledger.late.rate), year: rateYear(ledger.late.rate) })}</small>
        </p>
      )}
      <Button size="sm" tone="quiet" onClick={onSee}>{say(lang, "settleSee")}</Button>
      <Button tone="icon" icon={X} label={say(lang, "close")} onClick={dismiss} />
    </div>
  );
}

/**
 * The top of a ledger: its little world (worlds.ts) on the turntable, and beside it where you stand
 * and what you pay in all. With nothing recorded yet, a word to begin with.
 */
export function Hero({ ledger, me, lang, rollFrom, landed, mayChange, onWorld }: { ledger: Ledger; me: string | undefined; lang: Lang; rollFrom: number | null; /** an expense just recorded: its world turns once for it */ landed?: string | null; /** not a locked ledger, nor one opened to look at */ mayChange?: boolean; /** 换小世界: a tap on it (nothing, where it can't be changed) */ onWorld?: () => void }) {
  const started = expensesOf(ledger).length > 0 || transfersOf(ledger).length > 0;
  return (
    <div className="split-hero">
      {onWorld ? (
        <button type="button" className="split-hero-world" aria-label={say(lang, "worldPick")} onClick={onWorld}>
          <TurningWorld world={worldOf(ledger)} turnFor={landed} />
        </button>
      ) : (
        <span className="split-hero-world">
          <TurningWorld world={worldOf(ledger)} turnFor={landed} />
        </span>
      )}
      {started ? (
        <div className="split-hero-said">
          <Standing ledger={ledger} me={me} lang={lang} rollFrom={rollFrom} />
          <MyTotal ledger={ledger} me={me} lang={lang} mayChange={mayChange} />
        </div>
      ) : (
        <div className="split-standing">
          <p className="split-standing-lead">{say(lang, "heroNew")}</p>
          <p className="split-standing-sub">{say(lang, "heroNewBody")}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Where you stand, then how much everyone spent. A viewer sees only the total; somebody who is paid for (代付), who pays,
 * and how much of it is theirs.
 */
function Standing({ ledger, me, lang, rollFrom }: { ledger: Ledger; me: string | undefined; lang: Lang; rollFrom: number | null }) {
  const at = whereYouAre(ledger, me, lang);
  const who = mine(ledger, me);
  const total = say(lang, "spent", { amount: signedMoney(spent(ledger), ledger.currency, lang) });
  // (one person alone owes nobody: what it came to, and that the others are to come in)
  const alone = ledger.members.length === 1;
  return (
    <div className="split-standing">
      {alone ? (
        <>
          <p className="split-standing-lead">{total}</p>
          <p className="split-standing-sub">{say(lang, "aloneSub")}</p>
        </>
      ) : at?.by ? (
        <>
          <p className="split-standing-words">{at.words}</p>
          <p className={`split-figure ${sizeClass(money(at.net, ledger.currency, lang))}`}>{money(at.net, ledger.currency, lang)}</p>
          <p className="split-standing-sub">{total}</p>
        </>
      ) : who ? (
        <>
          <Balance key={who} net={balances(ledger)[who] ?? 0} from={rollFrom} currency={ledger.currency} lang={lang} />
          <p className="split-standing-sub">{total}</p>
        </>
      ) : (
        <p className="split-standing-lead">{total}</p>
      )}
    </div>
  );
}

/** Only this small subtree redraws each frame. A sign change counts through zero, never from the old magnitude. */
function Balance({ net, from, currency, lang }: { net: number; from: number | null; currency: string; lang: Lang }) {
  const shown = useRolling(net, from);
  const { words, tone } = balanceLabel(shown, lang);
  const amount = money(net, currency, lang);
  const current = money(shown, currency, lang);
  // A large outgoing amount must still fit when the destination has only a few digits.
  const widest = current.length > amount.length ? current : amount;
  return (
    <>
      <p aria-hidden="true" className={shown ? "split-standing-words" : "split-standing-lead"}>
        <Shift value={tone}>{words}</Shift>
      </p>
      {/* square, there's no number to show: 你两清了 says it all (a count down to zero ends there).
          A count up from zero has its line from the first frame: the list under it doesn't move
          after the expense just recorded was brought into sight (it slid behind the dock, 2026-12-20) */}
      {(shown !== 0 || net !== 0) && (
        <p aria-hidden="true" className={`split-figure ${widest.length > 15 ? "is-wide" : sizeClass(widest)} ${tone}`}>
          {current}
        </p>
      )}
      <span className="ui-visually-hidden" role="status" aria-atomic="true">{net ? `${balanceLabel(net, lang).words} ${amount}` : balanceLabel(net, lang).words}</span>
    </>
  );
}

/** Only the current words take space or are read out. Keep each outgoing layer keyed until it
 * fades: if its turn comes round again in the meantime, the same element can turn back in place. */
function Shift({ value, children }: { value: string; children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const last = useRef({ value, children });
  const [leaving, setLeaving] = useState<(typeof last.current)[]>([]);
  const changed = last.current.value !== value && !reduced();
  const past = changed ? [...leaving.filter((item) => item.value !== value), last.current] : leaving;
  useLayoutEffect(() => {
    const old = last.current;
    last.current = { value, children };
    if (!changed || !box.current) return;
    const incoming = box.current.lastElementChild!;
    const outgoing = incoming.previousElementSibling!;
    const { enter, out } = timings();
    const still = { opacity: 1, transform: "none" };
    const away = change(outgoing, [still, { opacity: 0, transform: "translateY(calc(var(--space-3) / -2))" }], enter, out);
    change(incoming, [{ opacity: 0, transform: "translateY(calc(var(--space-3) / 2))" }, still], enter, out);
    if (!away) return setLeaving([]);
    setLeaving(past);
    away.finished.then(() => setLeaving((items) => items.filter((item) => item !== old)), () => {});
  });
  return (
    <span className="split-shift" ref={box}>
      {[...past, { value, children }].map((item) => (
        <span key={item.value} aria-hidden={item.value === value ? undefined : true}>{item.children}</span>
      ))}
    </span>
  );
}

/**
 * 你一共付了多少 (people.ts, outlayOf; Steve, 2026-12-30: 改成我总共付了多少钱，记得也要加入替别人支付的金额), under where you stand:
 * everything you pay for this ledger, and of what it is made up when it isn't only your own part. A tap opens your
 * statement, with every line of it. (It took the place of 下一笔该谁付, which is still said where 谁付的 is picked.)
 */
function MyTotal({ ledger, me, lang, mayChange }: { ledger: Ledger; me: string | undefined; lang: Lang; mayChange?: boolean }) {
  const [open, setOpen] = useState(false);
  const who = mine(ledger, me);
  const all = useMemo(() => (who ? outlayOf(ledger, who) : null), [ledger, who]);
  if (!who || !all) return null;
  const sum = (n: number) => money(n, ledger.currency, lang);
  const { total, left, own, others, brought, lent } = all;
  const parts = [
    // (some of it paid already, some still to come)
    ...(left && total > left ? [say(lang, "outlayPaid", { amount: sum(total - left) })] : []),
    ...(others.length || brought || lent
      ? [
          ...(own ? [say(lang, "outlayOwn", { amount: signedMoney(own, ledger.currency, lang) })] : []),
          ...others.map((o) => say(lang, "outlayFor", { who: inList(ledger, o.id, me, lang), amount: sum(o.amount) })),
          ...(brought ? [say(lang, "outlayBrought", { amount: sum(brought) })] : []),
          ...(lent ? [say(lang, "outlayLent", { amount: sum(lent) })] : []),
        ]
      : []),
  ];
  return (
    <>
      <button type="button" className="split-outlay" onClick={() => setOpen(true)}>
        <strong>{say(lang, left ? "outlayDue" : "outlay", { amount: sum(total) })}</strong>
        <ChevronRight aria-hidden="true" />
        {parts.length > 0 && (
          <span>
            {parts.map((part, i) => (
              <span key={i} className="split-part">
                {i > 0 && <i>{" \u00b7 "}</i>}
                {part}
              </span>
            ))}
          </span>
        )}
      </button>
      <PersonSheet ledger={ledger} who={open ? who : null} onClose={() => setOpen(false)} me={me} lang={lang} mayChange={mayChange} />
    </>
  );
}

/**
 * The expenses by the day they were spent, the latest day first, under its name (今天, 昨天, 11月12日周三);
 * in a day, the latest recorded first. Each says what it was, who paid and how it was shared, how
 * much. A row opens the expense to change it; in a locked ledger (no `onOpen`) a row is only a row.
 * The one just recorded lands (one of the three motions).
 */
/** 搜索账目, put away until it is asked for: its field comes up with the keyboard (which a phone only gives a field focused in the tap itself). */
export function useSearching() {
  const [searching, setSearching] = useState(false);
  const searchField = useRef<HTMLInputElement>(null);
  const openSearch = () => {
    flushSync(() => setSearching(true));
    searchField.current?.focus();
  };
  return { searching, setSearching, searchField, openSearch };
}

/**
 * 搜索账目: a field over the list (search.ts says what it finds), opened by the glass beside the first
 * day, from SEARCH_FROM expenses on. Its own clear button empties it; the keyboard's search key puts
 * the keyboard away; left empty, it is put away too.
 */
export function ExpenseSearch({ field, value, onChange, onDone, lang }: { field: RefObject<HTMLInputElement | null>; value: string; onChange: (v: string) => void; onDone: () => void; lang: Lang }) {
  const done = useRef(onDone);
  done.current = onDone;
  const top = useRef<number | null>(null);
  const searching = !!value.trim();
  const typing = useKeyboardUp(true);
  const change = (text: string) => {
    if (!!text.trim() !== searching) top.current = field.current?.getBoundingClientRect().top ?? null;
    onChange(text);
  };
  // Let the field rise as the summary folds away. When it returns, keep the cursor under the finger.
  useLayoutEffect(() => {
    if (!field.current || top.current === null) return;
    scrollPageBy(field.current.getBoundingClientRect().top - Math.max(0, top.current));
    top.current = null;
  }, [searching]);
  return (
    <label className={`split-search${searching ? " is-searching" : ""}${typing ? " is-typing" : ""}`}>
      <Search aria-hidden="true" />
      <input
        ref={field}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={60}
        value={value}
        placeholder={say(lang, "searchHint")}
        aria-label={say(lang, "search")}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        // (left with nothing in it: put away, once the tap that left it has landed where it was aimed)
        onBlur={(e) => {
          const el = e.currentTarget;
          if (!el.value.trim()) window.setTimeout(() => el.isConnected && document.activeElement !== el && done.current(), 300);
        }}
      />
      {value && (
        <button
          type="button"
          className="split-search-clear"
          aria-label={say(lang, "searchClear")}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            field.current?.focus({ preventScroll: true });
            change("");
          }}
        >
          <X aria-hidden="true" />
        </button>
      )}
    </label>
  );
}

export function ExpenseList({
  ledger,
  me,
  lang,
  landed = NONE,
  from,
  onLanded,
  onOpen,
  onAgain,
  onDelete,
  onPaid,
  onUndoPaid,
  query = "",
  onSearch,
}: {
  ledger: Ledger;
  me: string | undefined;
  lang: Lang;
  /** those recorded just now, in the order they were */
  landed?: readonly string[];
  /** where each of those was on the screen before it was recorded: read once, and its row goes from there to its place */
  from?: RefObject<DOMRect[] | null>;
  onLanded?: () => void;
  onOpen?: (id: string) => void;
  /** a row slid aside: 再记一笔 (a new expense like it) and 删除 behind it (SwipeRow.tsx); without them, rows don't slide */
  onAgain?: (id: string) => void;
  onDelete?: (id: string) => void;
  /** a payment's row opened (已转, Paid.tsx), or slid aside and taken back */
  onPaid?: (id: string) => void;
  onUndoPaid?: (id: string) => void;
  /** what 搜索账目 holds: only the expenses it finds are listed (search.ts) */
  query?: string;
  /** opens 搜索账目: a glass beside the first day, once there is enough to search */
  onSearch?: () => void;
}) {
  const every = expensesOf(ledger);
  // Interleave real payments in recording order. Search and swipe actions still belong to expenses.
  const kept = new Set<Entry>([...every, ...transfersOf(ledger)]);
  const rows = query.trim() ? every.filter((e) => matches(e, ledger, query, me, lang)) : ledger.entries.filter((e) => kept.has(e));
  const days = byDay(rows);
  // Only the first editable row shows the swipe hint, even when a payment precedes it.
  let firstExpense: Entry | undefined;
  for (const [, entries] of days) {
    firstExpense = entries.find((e) => e.kind === "expense");
    if (firstExpense) break;
  }
  const today = localDay(Date.now());
  // (of several, the last: it is on top)
  const last = landed.at(-1);
  useEffect(() => {
    if (!last) return;
    const rows = landed.map((id) => document.getElementById(`split-e-${id}`));
    bringIntoSight(rows);
    const were = from?.current;
    if (from) from.current = null;
    if (were) {
      const { emphasis, out } = timings();
      const at = rows.map((row) => row?.getBoundingClientRect());
      rows.forEach((row, i) => row && at[i] && were[i] && change(row, [{ opacity: 1, transform: `translate(${were[i].left - at[i].left}px, ${were[i].top - at[i].top}px)` }, { opacity: 1, transform: "none" }], emphasis, out));
    }
    if (reduced() || !rows.at(-1)) onLanded?.();
  }, [last, onLanded]);
  // Editable ledgers have the checklist. In locked ledgers and view links a row only opens to read (Look.tsx).
  if (!kept.size) return onAgain ? null : <EmptyState icon={ReceiptText} title={say(lang, "noExpenses")} />;
  return (
    <>
      {/* what a search found, said once as it changes */}
      {query.trim() && (
        <p className="split-found" role="status">
          {!rows.length ? say(lang, "searchNone") : rows.length === 1 ? say(lang, "searchFoundOne") : say(lang, "searchFound", { n: rows.length })}
        </p>
      )}
      {days.map(([day, spent], i) => (
        <section key={day} className="split-day">
          <div className="split-day-top">
            <h3 className="split-day-head">{dayLabel(day, today, lang, true)}</h3>
            {i === 0 && onSearch && every.length >= SEARCH_FROM && <Button tone="icon" icon={Search} label={say(lang, "search")} onClick={onSearch} />}
          </div>
          <ul className="split-rows">
            {spent.map((e) => (
              // the landing is over when the wash of light on the row has faded (split.css): the mark comes off, so the row never lands twice
              <li key={e.id} id={landed.includes(e.id) ? `split-e-${e.id}` : undefined} className={landed.includes(e.id) ? "is-landing" : undefined} onAnimationEnd={e.id === last ? (ev) => ev.animationName === "split-lit" && onLanded?.() : undefined}>
                {e.kind === "transfer" ? (
                  onPaid && onUndoPaid ? (
                    <SwipeRow what={transferLine(ledger, e, me, lang)} lang={lang} reset={`${query}|${kept.size}`} undo onDelete={() => onUndoPaid(e.id)}>
                      <button type="button" className="split-row" onClick={() => onPaid(e.id)}>
                        <PaymentRow e={e} ledger={ledger} me={me} lang={lang} />
                      </button>
                    </SwipeRow>
                  ) : (
                    <div className="split-row is-still">
                      <PaymentRow e={e} ledger={ledger} me={me} lang={lang} />
                    </div>
                  )
                ) : onOpen && onAgain && onDelete ? (
                  <SwipeRow what={calledOf(e, lang) ?? say(lang, "noNote")} lang={lang} hint={e === firstExpense} reset={`${query}|${every.length}`} undo={!!e.carried} onAgain={e.carried || e.offset ? undefined : () => onAgain(e.id)} onDelete={() => onDelete(e.id)}>
                    <button type="button" className="split-row" onClick={() => onOpen(e.id)}>
                      <ExpenseRow e={e} ledger={ledger} me={me} lang={lang} />
                    </button>
                  </SwipeRow>
                ) : onOpen ? (
                  <button type="button" className="split-row" onClick={() => onOpen(e.id)}>
                    <ExpenseRow e={e} ledger={ledger} me={me} lang={lang} />
                  </button>
                ) : (
                  <div className="split-row is-still">
                    <ExpenseRow e={e} ledger={ledger} me={me} lang={lang} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** A payment, as its row in the list says it. */
function PaymentRow({ e, ledger, me, lang }: { e: Transfer; ledger: Ledger; me: string | undefined; lang: Lang }) {
  return (
    <>
      <span className="split-kind-mark is-neutral" aria-hidden="true">{e.moved ? <CornerUpRight /> : <ArrowRightLeft />}</span>
      <span className="split-row-text">
        <strong>{e.moved ? paysLine(ledger, e.from, e.to, me, lang) : transferLine(ledger, e, me, lang)}</strong>
        <span>{e.moved ? say(lang, "movedTo", { name: e.moved.name }) : partOf(ledger, e.id) ? say(lang, "paidPart", { name: partOf(ledger, e.id)! }) : say(lang, "paid")}</span>
      </span>
      <RowValue e={e} ledger={ledger} me={me} lang={lang} />
    </>
  );
}

/**
 * 账目 and 结清: the site's tabs, with a line under the one on show that slides to the other as it
 * changes (the tabs' own line jumps). The two are as wide as each other, so split.css knows where it
 * goes and nothing has to be measured as a tab is tapped.
 */
export function ViewTabs({ lang, view, onChange }: { lang: Lang; view: View; onChange: (v: View) => void }) {
  return (
    <div className="split-tabs">
      <Tabs
        label={say(lang, "views")}
        value={view}
        onChange={onChange}
        items={[
          { key: "list", label: say(lang, "expenses"), panelId: "split-list" },
          { key: "settle", label: say(lang, "settle"), panelId: "split-settle" },
        ]}
      />
      <span className={`split-tab-ink${view === "settle" ? " is-settle" : ""}`} aria-hidden="true" />
    </div>
  );
}
