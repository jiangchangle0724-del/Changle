/**
 * 查看链接, both ends of it (Steve, 2026-11-23: on 结清, besides the picture, a link for everyone to
 * come in and see the details). Someone in the ledger sends it to the group (ViewLinkSheet); whoever
 * opens it sees the ledger as its people do, the expenses and who pays whom, and can change nothing
 * (Viewing). Its key is made from the ledger's own (invite.ts, viewKeyOf), so it is the same link
 * whoever in the ledger sends it, and the server lets it read the ledger and do nothing else
 * (tools/split/src/room/protocol.ts). Changing the ledger's key turns it off.
 */
import { Check, ChevronDown, Copy, Eye, FileQuestion, RotateCw, Share2, WifiOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { withLink } from "../lib/passOn";
import { haptic } from "../lib/sound";
import { track } from "../lib/track";
import { go } from "../router";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Sheet } from "../ui/Sheet";
import { Skeleton } from "../ui/Skeleton";
import { Tabs } from "../ui/Tabs";
import { OffsetSheet } from "./Adjust";
import { CarriedSheet } from "./Carry";
import { settlement, type Ledger } from "./core";
import { viewAsFrom, viewKeyOf, viewLink, viewText } from "./invite";
import { ExpenseList, ExpenseSearch, Hero, useSearching } from "./LedgerPage";
import { rollOf } from "./lines";
import { LookSheet } from "./Look";
import { lookAs, lookedAs } from "./looking";
import { viewNet } from "./net";
import { Bar, copyText, Face, Sentences, Tick } from "./parts";
import { Seats } from "./Seats";
import { SettleView } from "./SettleView";
import { say } from "./words";
import { useWorldLight } from "./World";
import { worldOf } from "./worldname";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  /** the ledger's key, which the link's own is made from */
  ledgerKey: string;
  /** the server has the ledger (one started with no signal has no link until it has) */
  made: boolean;
  /** the ledger's key is being changed: the link waits for the new one (the old one's is about to stop working) */
  changing: boolean;
  /** nothing has answered lately */
  away: boolean;
  lang: Lang;
};

/**
 * The 查看链接, to send: what it is, then the buttons to copy it or (where the phone has one) send
 * it with the phone's own share sheet. As it opens the sheet tells the server about the link (again
 * the same link changes nothing there), and the buttons are there once the server has it, so a link
 * that is sent always opens.
 */
/** The 查看链接 of a ledger, once the server knows it (the same link every time it is asked), or null when the server can't be told now. */
export async function makeViewLink(ledger: Ledger, key: string): Promise<string | null> {
  const view = await viewKeyOf(key);
  const got = await viewNet.make(ledger.id, key, view);
  return got.data ? viewLink(window.location.origin, ledger.id, view, worldOf(ledger)) : null;
}

export function ViewLinkSheet({ open, onClose, ledger, ledgerKey, made, changing, away, lang }: SheetProps) {
  /** the link, once the server has it, for the key it was made from (a new key makes another) */
  const [ready, setReady] = useState<{ key: string; link: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const link = ready?.key === ledgerKey ? ready.link : null;
  useEffect(() => {
    if (!open || !made || changing) return;
    let live = true;
    setFailed(false);
    void (async () => {
      const link = await makeViewLink(ledger, ledgerKey);
      if (!live) return;
      if (link) setReady({ key: ledgerKey, link });
      else setFailed(true);
    })();
    return () => {
      live = false;
    };
  }, [open, made, changing, ledgerKey, ledger.id, tries]);

  // "copied" is said on the button itself: a toast would sit behind the open sheet
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const copy = async () => {
    if (!link) return;
    const done = await copyText(viewText(ledger.name, link, lang));
    if (done) track("share", "split");
    setCopied(done ? "done" : "failed");
  };
  const share = async () => {
    if (!link) return;
    try {
      await navigator.share(withLink(say(lang, "viewLine", { name: ledger.name }), link));
      track("share", "split");
    } catch {
      // the share sheet was closed
    }
  };
  const copyWord = say(lang, copied === "done" ? "copied" : copied === "failed" ? "copyNot" : "copyLink");
  /** what the sheet says while there is no link to send */
  const waiting = !made ? (away ? "viewLinkNotYet" : "viewLinkMaking") : failed && !link ? "viewLinkAway" : !link ? "viewLinkMaking" : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "viewLink")}
      footer={
        link ? (
          canShare ? (
            // a phone's own share sheet reaches the chat app in one step; copying is the other way
            <div className="split-pair">
              <Button tone="quiet" icon={copied === "done" ? Check : Copy} onClick={() => void copy()}>
                {copyWord}
              </Button>
              <Button icon={Share2} onClick={() => void share()}>
                {say(lang, "sendViewLink")}
              </Button>
            </div>
          ) : (
            <Button size="lg" block icon={copied === "done" ? Check : Copy} onClick={() => void copy()}>
              {copyWord}
            </Button>
          )
        ) : waiting === "viewLinkAway" ? (
          <Button tone="quiet" block icon={RotateCw} onClick={() => setTries((n) => n + 1)}>
            {say(lang, "retry")}
          </Button>
        ) : undefined
      }
    >
      <div className="split-invite split-view-link">
        <p>
          <Sentences text={say(lang, "viewLinkLead")} lang={lang} />
        </p>
        {waiting ? (
          <p className="split-invite-who" role="status">
            {say(lang, waiting)}
          </p>
        ) : (
          <p className="split-invite-who">{say(lang, "viewLinkNote")}</p>
        )}
        {/* said aloud once; the button keeps a name of its own */}
        <span className="ui-visually-hidden" role="status">
          {copied ? say(lang, copied === "done" ? "copied" : "copyFailed") : ""}
        </span>
      </div>
    </Sheet>
  );
}

/** How often an open 查看链接 reads the ledger again while it is in front (it has no live socket: the server lets it read and nothing else). */
export const LOOK_EVERY = 30_000;

type View = "list" | "settle";
type Seen = { ledger: Ledger } | "loading" | "away" | "gone";

/**
 * A 查看链接, opened: the ledger's two views as its people see them, with nothing that changes it.
 * It asks which of them is looking as it opens for the first time (or the link says, in a reminder to
 * somebody), and is theirs from then on, every expense with their part of it; 先看看 leaves it
 * nobody's. An expense opens to read (Look.tsx).
 * The phone keeps who they said they are, and nothing else of it: the key stays in the address (so the same link, or the browser's
 * history, opens it again), and the ledger is read from the server as the page opens, every
 * LOOK_EVERY while it is in front, and as it comes back in front. Once read, the page keeps showing
 * it through a lost signal; a link that stops working (the key was changed, or the ledger deleted)
 * says so in its place.
 */
export function Viewing({ id, view }: { id: string; view: string }) {
  const { lang } = useStore();
  const [seen, setSeen] = useState<Seen>("loading");
  const [tab, setTab] = useState<View>("list");
  const [query, setQuery] = useState("");
  const { searching, setSearching, searchField, openSearch } = useSearching();
  // who is looking: who this phone said last time, or whom the link was for, in a reminder to somebody (which isn't kept:
  // passed on, the link says it to others too)
  const [as, setAs] = useState(() => lookedAs(id) || (viewAsFrom(window.location.hash) ?? lookedAs(id)));
  const [asking, setAsking] = useState(false);
  /** an expense open to read, and one brought from another ledger, or between two people */
  const [reading, setReading] = useState<{ kind: "look" | "carried" | "offset"; id: string } | null>(null);
  /** the latest read asked for: an earlier one that answers after it is let go */
  const asked = useRef(0);
  const look = useCallback(async () => {
    const mine = ++asked.current;
    const got = await viewNet.look(id, view);
    if (mine !== asked.current) return;
    if (got.data) setSeen({ ledger: got.data.ledger });
    // 403: the key opens nothing (changed, or never made); 404: no ledger; 400: no such key at all (a link cut short)
    else if (got.status === 403 || got.status === 404 || got.status === 400) setSeen("gone");
    else setSeen((was) => (typeof was === "object" ? was : "away"));
  }, [id, view]);
  useEffect(() => {
    void look();
    const inFront = () => document.visibilityState === "visible";
    const timer = window.setInterval(() => inFront() && void look(), LOOK_EVERY);
    const onFront = () => inFront() && void look();
    document.addEventListener("visibilitychange", onFront);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onFront);
      asked.current++;
    };
  }, [look]);
  const ledger = typeof seen === "object" ? seen.ledger : null;
  const plan = useMemo(() => (ledger ? settlement(ledger) : null), [ledger]);
  const me = ledger?.members.some((m) => m.id === as) ? as : undefined;
  // (asked once, as the ledger comes up; whoever only looks isn't asked again)
  const here = !!ledger;
  useEffect(() => {
    if (ledger && !me && as !== "" && ledger.members.length > 1) setAsking(true);
  }, [here]);
  const iAm = (who: string) => {
    haptic();
    lookAs(id, who);
    setAs(who);
    setAsking(false);
  };
  const open = (entry: string) => {
    const e = ledger?.entries.find((x) => x.id === entry);
    if (e?.kind === "expense") setReading({ kind: e.carried ? "carried" : e.offset ? "offset" : "look", id: entry });
  };
  const readingNow = (kind: "look" | "carried" | "offset") => (reading?.kind === kind ? reading.id : null);
  const closeReading = () => setReading(null);
  const toList = () => go({ kind: "split" }, true);
  const page = useWorldLight(ledger ? worldOf(ledger) : undefined);

  if (!ledger || !plan)
    return (
      <div className="split-page">
        <Bar lang={lang} onBack={toList} title={say(lang, "name")} />
        {seen === "loading" ? (
          <div className="split-arriving">
            <Skeleton lang={lang} shape="block" />
            <Skeleton lang={lang} lines={3} slowText={say(lang, "slow")} />
          </div>
        ) : seen === "away" ? (
          <EmptyState
            tone="error"
            icon={WifiOff}
            title={say(lang, "joinAway")}
            body={say(lang, "joinAwayBody")}
            action={{
              label: say(lang, "retry"),
              onClick: () => {
                setSeen("loading");
                void look();
              },
            }}
          />
        ) : (
          <EmptyState tone="error" icon={FileQuestion} title={say(lang, "viewGone")} body={say(lang, "viewGoneBody")} action={{ label: say(lang, "myLedgers"), onClick: toList }} />
        )}
      </div>
    );

  return (
    <div className={`split-page split-viewing is-world-${worldOf(ledger)}`} ref={page}>
      <Bar lang={lang} onBack={toList} title={ledger.name} />
      <Tabs<View>
        label={say(lang, "views")}
        value={tab}
        onChange={setTab}
        items={[
          { key: "list", label: say(lang, "expenses"), panelId: "split-list" },
          { key: "settle", label: say(lang, "settle"), panelId: "split-settle" },
        ]}
      />
      <div className="split-viewing-line">
        <p className="split-sync">
          <Eye aria-hidden="true" />
          {say(lang, "viewOnly")}
        </p>
        {ledger.members.length > 1 && (
          <button type="button" className={`split-viewing-as${me ? "" : " is-nobody"}`} onClick={() => setAsking(true)}>
            {me && <Face name={ledger.members.find((m) => m.id === me)?.name ?? ""} ledger={ledger} id={me} />}
            <span>{me ? say(lang, "viewAs", { who: ledger.members.find((m) => m.id === me)?.name ?? "" }) : say(lang, "viewPick")}</span>
            {me && <span className="ui-visually-hidden">{say(lang, "viewAsChange")}</span>}
            <ChevronDown aria-hidden="true" />
          </button>
        )}
      </div>
      {tab === "list" ? (
        <section className="split-panel" id="split-list" role="tabpanel" aria-labelledby="split-list-tab">
          <Hero ledger={ledger} me={me} lang={lang} rollFrom={null} />
          <Seats ledger={ledger} me={me} lang={lang} />
          {(searching || query) && <ExpenseSearch field={searchField} value={query} onChange={setQuery} onDone={() => setSearching(false)} lang={lang} />}
          <ExpenseList ledger={ledger} me={me} lang={lang} query={query} onOpen={open} onSearch={searching || query ? undefined : openSearch} />
        </section>
      ) : (
        <section className="split-panel" id="split-settle" role="tabpanel" aria-labelledby="split-settle-tab">
          <SettleView ledger={ledger} me={me} lang={lang} plan={plan} viewing />
        </section>
      )}
      <LookSheet ledger={ledger} id={readingNow("look")} me={me} lang={lang} onClose={closeReading} />
      <CarriedSheet ledger={ledger} id={readingNow("carried")} me={me} lang={lang} mayChange={false} onRemove={closeReading} onClose={closeReading} />
      <OffsetSheet ledger={ledger} id={readingNow("offset")} me={me} lang={lang} mayChange={false} onRemove={closeReading} onClose={closeReading} />
      <WhoLooks open={asking} onClose={() => (me ? setAsking(false) : iAm(""))} ledger={ledger} me={me} lang={lang} onPick={iAm} />
    </div>
  );
}

/** 你是哪一位: everyone's face on one sheet, a tap on your own and the ledger is as you see it. Closed without one, you are only looking. */
function WhoLooks({ open, onClose, ledger, me, lang, onPick }: { open: boolean; onClose: () => void; ledger: Ledger; me: string | undefined; lang: Lang; onPick: (who: string) => void }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "whoTitle")}
      footer={
        <Button tone="quiet" size="lg" block onClick={me ? () => onPick("") : onClose}>
          {say(lang, "justLook")}
        </Button>
      }
    >
      <p className="split-note split-looks-why">{say(lang, "viewWhy")}</p>
      <ul className="split-looks">
        {rollOf(ledger).map((m) => (
          <li key={m.id}>
            <button type="button" className={`split-looks-one${m.id === me ? " is-on" : ""}`} aria-pressed={m.id === me} onClick={() => onPick(m.id)}>
              <Face name={m.name} ledger={ledger} id={m.id} />
              <span>{m.name}</span>
              <Tick />
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
