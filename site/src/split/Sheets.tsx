/**
 * The ledger's ⋯ sheet: everything that isn't one of the three screens. Whether the ledger is in
 * step with the server; inviting someone, the people (who is who, adding and renaming) and 账本回顾,
 * which it is opened for most, as three tiles; then the ledger's name and its little world, its
 * record, exporting it, and signed in the account's photo storage (signed out, signing in); its owner's: locking it and opening
 * it again, and a new invitation; the language; and last what can't be taken back: taking the ledger
 * off this phone (signed in: off my ledgers), and its owner deleting it for everyone.
 */
import { BookDown, BookOpenText, ChevronRight, CircleAlert, CloudCheck, CloudOff, FileSpreadsheet, HardDrive, History, Hourglass, ListX, Lock, LockOpen, LogIn, Orbit, RefreshCw, Sparkles, Trash2, UserPlus, Users } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAccount } from "../account/AccountContext";
import { LangTab } from "../components/TopBar";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import type { Ledger } from "./core";
import { EveryoneSheet } from "./Everyone";
import { ExportSheet } from "./ExportSheet";
import { toGuide } from "./FirstTime";
import { HistorySheet } from "./HistorySheet";
import { InviteSheet } from "./Join";
import { MailRow } from "./Mails";
import { OwnMailRow } from "./OwnMail";
import type { OwnMail } from "./ownMail";
import { LEDGER_NAME_MAX, tidy } from "./ops";
import { StorageSheet } from "./StorageSheet";
import { canGoBack, sendAllBack } from "./carrying";
import { eraseLedger, lockLedger, record, rekeyLedger, removeLedger } from "./syncing";
import { WORLD_WORD } from "./lines";
import { say } from "./words";
import { worldOf } from "./worldname";

type MenuProps = {
  /** one of the examples (sample.ts): on this phone and nowhere else, and in nobody's list */
  example?: boolean;
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  me: string | undefined;
  lang: Lang;
  /** what there is to say about the ledger and the server (lines.ts, syncLine); null when the two are in step */
  status: { text: string; loud: boolean; lock?: true } | null;
  /** the key that opens the ledger, for the invitation; and whether the server has the ledger yet */
  inviteKey: string;
  made: boolean;
  /** this phone started the ledger: it can lock it, and change the invitation's key */
  owner: boolean;
  /** a new key for the invitation is on its way to the server */
  changing: boolean;
  /** nothing has answered lately */
  away: boolean;
  /** signed in, and the ledger is in the account's ledgers: taking it off this phone takes it off those */
  mine: boolean;
  /** off this phone; `erased`: deleted for everyone */
  onDeleted: (erased?: boolean) => void;
  /** the invitation's sheet, up: to send it, or (its owner) to change it. The ledger's page opens it too (its 邀请), so the page keeps whether it is up */
  inviting: "send" | "change" | null;
  onInviting: (how: "send" | "change" | null) => void;
  /** the invitation really went out (InviteSheet's onSent) */
  onInviteSent?: () => void;
  onLookOnly?: () => void;
  /** the people's sheet, up (the page opens it too, from the faces: a person's id, with their line open) */
  people: boolean | string;
  onPeople: (open: boolean) => void;
  /** 大家的邮箱, while an account is signed in to keep them (Mails.tsx): the page opens it in the people's place */
  onMails?: () => void;
  /** a friend's own email, for whoever started the ledger (OwnMail.tsx) */
  ownMail?: OwnMail | null;
  onOwnMail?: () => void;
  /** 换小世界: its sheet (the page's, which a tap on the world opens too) */
  onWorlds: () => void;
  /** 账本回顾, once there is a story to tell (review.ts): the page opens it in its place */
  onReview?: () => void;
  /** 把没转的带过来, while another ledger on this phone has something to bring (Carry.tsx) */
  onCarry?: () => void;
};

/** Something asked in a row's place before it is done: at the foot of ⋯ it would open under the fold, its two buttons out of sight. */
function Ask({ children }: { children: ReactNode }) {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // (in braces: a browser that has scrolling answer with a promise would have an effect's way out be that)
    at.current?.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
  }, []);
  return (
    <div className="split-ask" role="alert" ref={at}>
      {children}
    </div>
  );
}

export function LedgerMenu({ example = false, open, onClose, ledger, me, lang, status, inviteKey, made, owner, changing, away, mine, onDeleted, inviting, onInviting, onInviteSent, onLookOnly, people, onPeople, onMails, ownMail, onOwnMail, onWorlds, onReview, onCarry }: MenuProps) {
  const { openSignIn, status: account } = useAccount();
  const [history, setHistory] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [storage, setStorage] = useState(false);
  const [name, setName] = useState(ledger.name);
  /** taking it off: being asked about, on its way to the server, or the last time nothing answered */
  const [deleting, setDeleting] = useState<"ask" | "busy" | "failed" | null>(null);
  /** the owner deleting it for everyone: the same */
  const [erasing, setErasing] = useState<"ask" | "busy" | "failed" | null>(null);
  /** locking or opening: asked and not answered yet; or the last time it was asked, nothing answered */
  const [locking, setLocking] = useState<"busy" | "failed" | null>(null);
  // every time it opens, it opens with the ledger's current name and nothing half-decided
  useEffect(() => {
    if (!open) return;
    setName(ledger.name);
    setDeleting(null);
    setErasing(null);
    setLocking(null);
  }, [open, ledger.name]);
  const remove = async () => {
    setDeleting("busy");
    if (await removeLedger(ledger.id)) onDeleted();
    else setDeleting("failed");
  };
  const erase = async () => {
    setErasing("busy");
    if (!(await eraseLedger(ledger.id))) return setErasing("failed");
    // (what had been brought here is unpaid again where it came from: Carry.tsx)
    sendAllBack(ledger);
    onDeleted(true);
  };

  const renamed = tidy(name, LEDGER_NAME_MAX);
  const locked = ledger.locked !== undefined;
  const lock = async () => {
    setLocking("busy");
    // (said in the sheet itself when it didn't happen: a toast would sit behind it)
    setLocking((await lockLedger(ledger.id, !locked)) ? null : "failed");
  };
  return (
    <>
      <Sheet open={open} onClose={onClose} lang={lang} category="tool" title={ledger.name}>
        <div className="split-form">
          {/* the page says nothing while all is well; here, asked for, it says so (an example is nowhere but here) */}
          {!example && (
            <p className={`split-sync${status?.loud ? " is-loud" : ""}`}>
              {!status ? <CloudCheck aria-hidden="true" /> : status.lock ? <Lock aria-hidden="true" /> : status.loud ? <CircleAlert aria-hidden="true" /> : <CloudOff aria-hidden="true" />}
              {/* (the page tells its owner where to open a locked ledger: here, that is the line below) */}
              {!status ? say(lang, "synced") : status.lock && !status.loud ? say(lang, "locked") : status.text}
            </p>
          )}
          {/* what it is opened for most: three taps side by side */}
          <div className="split-menu-tiles">
            <button
              type="button"
              onClick={() => {
                onClose();
                onInviting("send");
              }}
            >
              <UserPlus aria-hidden="true" />
              {say(lang, "invite")}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onPeople(true);
              }}
            >
              <Users aria-hidden="true" />
              {say(lang, "members")}
              <span className="ui-visually-hidden">{say(lang, "people", { n: ledger.members.length })}</span>
            </button>
            {onReview && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReview();
                }}
              >
                <Sparkles aria-hidden="true" />
                {say(lang, "reviewTitle")}
              </button>
            )}
          </div>
          {/* (a locked ledger keeps its name) */}
          {!locked && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (renamed && renamed !== ledger.name) record(ledger.id, { do: "title", name: renamed });
              }}
            >
              <label htmlFor="split-rename" className="field-label">
                {say(lang, "rename")}
              </label>
              <span className="field">
                <input id="split-rename" value={name} onChange={(e) => setName(e.target.value)} maxLength={LEDGER_NAME_MAX} enterKeyHint="done" autoComplete="off" />
                <Button tone="quiet" size="sm" type="submit" disabled={!renamed || renamed === ledger.name}>
                  {say(lang, "save")}
                </Button>
              </span>
            </form>
          )}
          {!locked && (
            <button
              type="button"
              className="split-field split-menu-row"
              onClick={() => {
                onClose();
                onWorlds();
              }}
            >
              <Orbit aria-hidden="true" />
              <strong>{say(lang, "worldPick")}</strong>
              <span>{say(lang, WORLD_WORD[worldOf(ledger)])}</span>
              <ChevronRight aria-hidden="true" />
            </button>
          )}
          {/* (only while another ledger on this phone has something to bring) */}
          {onCarry && (
            <button
              type="button"
              className="split-field split-menu-row"
              onClick={() => {
                onClose();
                onCarry();
              }}
            >
              <BookDown aria-hidden="true" />
              <strong>{say(lang, "carryRow")}</strong>
              <span>{say(lang, "carryRowHint")}</span>
              <ChevronRight aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="split-field split-menu-row"
            onClick={() => {
              onClose();
              setHistory(true);
            }}
          >
            <History aria-hidden="true" />
            <strong>{say(lang, "history")}</strong>
            <span>{say(lang, "historyHint")}</span>
            <ChevronRight aria-hidden="true" />
          </button>
          <button
            type="button"
            className="split-field split-menu-row"
            onClick={() => {
              onClose();
              setExporting(true);
            }}
          >
            <FileSpreadsheet aria-hidden="true" />
            <strong>{say(lang, "export")}</strong>
            <span>{say(lang, "exportHint")}</span>
            <ChevronRight aria-hidden="true" />
          </button>
          <button type="button" className="split-field split-menu-row" onClick={toGuide}>
            <BookOpenText aria-hidden="true" />
            <strong>{say(lang, "guide")}</strong>
            <span>{say(lang, "guideHint")}</span>
            <ChevronRight aria-hidden="true" />
          </button>
          {/* (an account's room: photos are sent signed in) */}
          {account === "in" && !example && (
            <button
              type="button"
              className="split-field split-menu-row"
              onClick={() => {
                onClose();
                setStorage(true);
              }}
            >
              <HardDrive aria-hidden="true" />
              <strong>{say(lang, "storage")}</strong>
              <span>{say(lang, "storageHint")}</span>
              <ChevronRight aria-hidden="true" />
            </button>
          )}
          {/* nobody signed in: the ledger is this phone's, until someone does (this sheet gives way: the site's sign-in is drawn under any sheet still open) */}
          {account === "out" && !example && (
            <button
              type="button"
              className="split-field split-menu-row"
              onClick={() => {
                onClose();
                openSignIn();
              }}
            >
              <LogIn aria-hidden="true" />
              <strong>{say(lang, "signIn")}</strong>
              <span>{say(lang, "signInHint")}</span>
              <ChevronRight aria-hidden="true" />
            </button>
          )}
          {/* the owner's. One tap locks, and the same line opens it again; changing the link is asked about first, on the invitation's own sheet */}
          {owner && made && (
            <>
              {/* while the server is asked: says so, with a still mark (nothing here turns), and can't be pressed again */}
              <button
                type="button"
                className={`split-field split-menu-row${locking === "busy" ? " is-busy" : ""}`}
                disabled={locking === "busy"}
                aria-busy={locking === "busy" || undefined}
                onClick={() => void lock()}
              >
                {locking === "busy" ? <Hourglass aria-hidden="true" /> : locked ? <LockOpen aria-hidden="true" /> : <Lock aria-hidden="true" />}
                <strong>{say(lang, locking === "busy" ? (locked ? "unlocking" : "locking") : locked ? "unlockIt" : "lockIt")}</strong>
                {locking !== "busy" && <span>{say(lang, locked ? "unlockItHint" : "lockItHint")}</span>}
              </button>
              {locking === "failed" && <p className="split-note">{say(lang, locked ? "unlockFailed" : "lockFailed")}</p>}
              <span className="ui-visually-hidden" role="status">
                {locking === "failed" ? say(lang, locked ? "unlockFailed" : "lockFailed") : locking === "busy" ? say(lang, locked ? "unlocking" : "locking") : ""}
              </span>
              <button
                type="button"
                className="split-field split-menu-row"
                onClick={() => {
                  onClose();
                  onInviting("change");
                }}
              >
                <RefreshCw aria-hidden="true" />
                <strong>{say(lang, "rekey")}</strong>
                <ChevronRight aria-hidden="true" />
              </button>
            </>
          )}
          <div className="split-setting">
            <span className="field-label">{say(lang, "language")}</span>
            <LangTab />
          </div>
          {/* (an example isn't on any list: 重新来过, over its page, is all there is to take off) */}
          {example ? null : deleting === "ask" || deleting === "busy" ? (
            <Ask>
              <p>{say(lang, mine ? "removeMineAsk" : "deleteAsk")}</p>
              {owner && <p>{say(lang, mine ? "removeMineOwner" : "deleteOwner")}</p>}
              <div className="split-pair">
                <Button tone="quiet" onClick={() => setDeleting(null)}>
                  {say(lang, "keep")}
                </Button>
                <Button tone="danger" busy={deleting === "busy"} onClick={() => void remove()}>
                  {say(lang, mine ? "removeMineYes" : "deleteYes")}
                </Button>
              </div>
            </Ask>
          ) : (
            <button type="button" className="split-field split-menu-row" onClick={() => setDeleting("ask")}>
              {/* (off a list, this phone's or the account's: the bin is for deleting it, for everyone) */}
              <ListX aria-hidden="true" />
              <strong>{say(lang, mine ? "removeMine" : "deleteLedger")}</strong>
            </button>
          )}
          {deleting === "failed" && <p className="split-note">{say(lang, "removeFailed")}</p>}
          <span className="ui-visually-hidden" role="status">
            {deleting === "failed" ? say(lang, "removeFailed") : ""}
          </span>
          {owner && made && (
            <>
              {erasing === "ask" || erasing === "busy" ? (
                <Ask>
                  <p>{say(lang, "eraseAsk")}</p>
                  {[...new Set(canGoBack(ledger).map((x) => x.name))].map((name) => (
                    <p key={name}>{say(lang, "eraseSendsBack", { name })}</p>
                  ))}
                  <div className="split-pair">
                    <Button tone="quiet" onClick={() => setErasing(null)}>
                      {say(lang, "keep")}
                    </Button>
                    <Button tone="danger" busy={erasing === "busy"} onClick={() => void erase()}>
                      {say(lang, "eraseYes")}
                    </Button>
                  </div>
                </Ask>
              ) : (
                <button type="button" className="split-field split-menu-row" onClick={() => setErasing("ask")}>
                  <Trash2 aria-hidden="true" />
                  <strong>{say(lang, "eraseIt")}</strong>
                  <span>{say(lang, "eraseItHint")}</span>
                </button>
              )}
              {erasing === "failed" && <p className="split-note">{say(lang, "eraseFailed")}</p>}
              <span className="ui-visually-hidden" role="status">
                {erasing === "failed" ? say(lang, "eraseFailed") : ""}
              </span>
            </>
          )}
        </div>
      </Sheet>
      <HistorySheet open={history} onClose={() => setHistory(false)} ledger={ledger} me={me} lang={lang} />
      <ExportSheet open={exporting} onClose={() => setExporting(false)} ledger={ledger} lang={lang} />
      <StorageSheet open={storage} onClose={() => setStorage(false)} ledger={ledger.id} lang={lang} />
      <EveryoneSheet open={!!people} start={typeof people === "string" ? people : undefined} onClose={() => onPeople(false)} ledger={ledger} me={me} lang={lang} made={made}>
        {onMails && (
          <MailRow
            ledger={ledger}
            me={me}
            lang={lang}
            onOpen={() => {
              onPeople(false);
              onMails();
            }}
          />
        )}
        {ownMail && onOwnMail && (
          <OwnMailRow
            own={ownMail}
            lang={lang}
            onOpen={() => {
              onPeople(false);
              onOwnMail();
            }}
          />
        )}
      </EveryoneSheet>
      <InviteSheet open={inviting !== null} onClose={() => onInviting(null)} ledger={ledger} me={me} inviteKey={inviteKey} ready={made} lang={lang} change={inviting === "change"} changing={changing} away={away} onRekey={() => rekeyLedger(ledger.id)} onSent={onInviteSent} onLookOnly={onLookOnly} />
    </>
  );
}
