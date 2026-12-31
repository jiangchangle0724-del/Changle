/**
 * The ledger's ⋯ sheet: everything that isn't one of the three screens. Whether the ledger is in
 * step with the server; inviting someone, the people (who is who, adding and renaming) and 账本回顾,
 * which it is opened for most, as three tiles; then the ledger's name and its little world, its
 * record, exporting it, and signed in the account's photo storage (signed out, signing in); its owner's: locking it and opening
 * it again, and a new invitation; the language; and last what can't be taken back: taking the ledger
 * off this phone (signed in: off my ledgers), and its owner deleting it for everyone.
 */
import { BookDown, BookOpenText, ChevronRight, CircleAlert, CloudCheck, CloudOff, FileSpreadsheet, HardDrive, History, Hourglass, ListX, Lock, LockOpen, LogIn, Orbit, Pencil, RefreshCw, Sparkles, Trash2, UserPlus, Users, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAccount } from "../account/AccountContext";
import { LangTab } from "../components/TopBar";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { Face } from "./parts";
import { PayCodeSet } from "./PaymentCode";
import { MAX_MEMBERS, type Ledger } from "./core";
import { ExportSheet } from "./ExportSheet";
import { toGuide } from "./FirstTime";
import { FriendsToInvite } from "./Friends";
import { HistorySheet } from "./HistorySheet";
import { freshNames } from "./familiar";
import { InviteSheet } from "./Join";
import { Known } from "./Known";
import { MailRow } from "./Mails";
import { OwnMailRow } from "./OwnMail";
import type { OwnMail } from "./ownMail";
import { LEDGER_NAME_MAX, NAME_MAX, PAY_MAX, inAnyEntry, nameTaken, tidy } from "./ops";
import { Sentences } from "./parts";
import { StorageSheet } from "./StorageSheet";
import { newId } from "./store";
import { canGoBack, sendAllBack } from "./carrying";
import { eraseLedger, iAm, lockLedger, record, rekeyLedger, removeLedger } from "./syncing";
import { WORLD_WORD } from "./lines";
import { say } from "./words";
import { worldOf } from "./worldname";

type MenuProps = {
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

export function LedgerMenu({ open, onClose, ledger, me, lang, status, inviteKey, made, owner, changing, away, mine, onDeleted, inviting, onInviting, onInviteSent, people, onPeople, onMails, ownMail, onOwnMail, onWorlds, onReview, onCarry }: MenuProps) {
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
          {/* the page says nothing while all is well; here, asked for, it says so */}
          <p className={`split-sync${status?.loud ? " is-loud" : ""}`}>
            {!status ? <CloudCheck aria-hidden="true" /> : status.lock ? <Lock aria-hidden="true" /> : status.loud ? <CircleAlert aria-hidden="true" /> : <CloudOff aria-hidden="true" />}
            {/* (the page tells its owner where to open a locked ledger: here, that is the line below) */}
            {!status ? say(lang, "synced") : status.lock && !status.loud ? say(lang, "locked") : status.text}
          </p>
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
          {account === "in" && (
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
          {account === "out" && (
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
          {deleting === "ask" || deleting === "busy" ? (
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
      <Sheet open={!!people} onClose={() => onPeople(false)} lang={lang} category="tool" title={say(lang, "members")}>
        <People ledger={ledger} me={me} lang={lang} start={typeof people === "string" ? people : undefined} open={!!people} made={made} />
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
      </Sheet>
      <InviteSheet open={inviting !== null} onClose={() => onInviting(null)} ledger={ledger} me={me} inviteKey={inviteKey} ready={made} lang={lang} change={inviting === "change"} changing={changing} away={away} onRekey={() => rekeyLedger(ledger.id)} onSent={onInviteSent} />
    </>
  );
}

/**
 * Who is in the ledger. At rest a line is a name, and their 收款方式 under it when they have said.
 * Opened, it is that person's name and 收款方式 to change, "this is me", and taking them off the
 * ledger (only someone no entry names yet, and never the last one).
 * In a locked ledger the people are as they are. A line is still there to tap, for "this is me":
 * that is this phone's own business, and changes nothing in the ledger.
 */
function People({ ledger, me, lang, start, open: up, made }: { ledger: Ledger; me: string | undefined; lang: Lang; /** whose line it comes up with, open */ start?: string; /** the sheet it stands in is open */ open: boolean; /** the server has the ledger: friends can be invited */ made: boolean }) {
  const [next, setNext] = useState("");
  /** whose line is open, and their name and 收款方式 as they are being typed */
  const [open, setOpen] = useState<{ id: string; name: string; pay: string } | null>(null);
  useEffect(() => {
    const m = start ? ledger.members.find((x) => x.id === start) : undefined;
    if (m) setOpen({ id: m.id, name: m.name, pay: m.pay ?? "" });
  }, [start]);
  // (several names at once, as in 开一个账本)
  const here = ledger.members.map((m) => m.name);
  const room = MAX_MEMBERS - here.length;
  const full = room <= 0;
  const fresh = freshNames(next, here, room);
  const taken = !full && !fresh.length && !!tidy(next, NAME_MAX);
  const add = (names: string[]) => {
    for (const name of names) record(ledger.id, { do: "member", member: { id: newId(), name } });
    if (names.length) setNext("");
  };
  /** A friend from the site, put in the ledger as they're invited to it. */
  const addFriend = (name: string) => {
    const known = tidy(name, NAME_MAX);
    if (full || !known) return undefined;
    const id = newId();
    record(ledger.id, { do: "member", member: { id, name: known } });
    return id;
  };
  const locked = ledger.locked !== undefined;
  if (locked)
    return (
      <div className="split-form">
        <ul className="split-people">
          {ledger.members.map((m) => (
            <li key={m.id}>
              {m.id === me ? (
                <div className="split-person is-still">
                  <Face name={m.name} ledger={ledger} id={m.id} />
                  <span className="split-person-name">
                    {m.name}
                    <small>{say(lang, "you")}</small>
                  </span>
                </div>
              ) : (
                <button type="button" className="split-person" onClick={() => iAm(ledger.id, m.id)}>
                  <Face name={m.name} ledger={ledger} id={m.id} />
                  <span className="split-person-name">{m.name}</span>
                  <span className="split-person-part">{say(lang, "thisIsMe")}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
        <p className="split-note">{say(lang, "lockedPeople")}</p>
      </div>
    );
  return (
    <div className="split-form">
      <ul className="split-people">
        {ledger.members.map((m) => {
          if (open?.id !== m.id)
            return (
              <li key={m.id}>
                <button type="button" className="split-person" onClick={() => setOpen({ id: m.id, name: m.name, pay: m.pay ?? "" })}>
                  <Face name={m.name} ledger={ledger} id={m.id} />
                  <span className="ui-visually-hidden">{`${say(lang, "renamePerson")} `}</span>
                  <span className="split-person-text">
                    <span className="split-person-name">
                      {m.name}
                      {m.id === me && <small>{say(lang, "you")}</small>}
                    </span>
                    {m.pay && <span className="split-person-pay">{m.pay}</span>}
                  </span>
                  <Pencil aria-hidden="true" />
                </button>
              </li>
            );
          const to = tidy(open.name, NAME_MAX);
          const clash = !!to && nameTaken(ledger, to, m.id);
          const pay = tidy(open.pay, PAY_MAX);
          // why this one stays on the ledger, when they do (you yourself always stay, and need no telling)
          const stays = m.id === me ? "" : ledger.members.length <= 1 ? say(lang, "lastOne") : inAnyEntry(ledger, m.id) ? say(lang, "hasEntries") : "";
          return (
            <li key={m.id}>
              <form
                className="split-person-edit"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!to || clash) return;
                  // (refused only when another phone took the name a moment ago: the line stays open and says so)
                  const named = to === m.name || record(ledger.id, { do: "rename", member: m.id, name: to });
                  const paid = pay === (m.pay ?? "") || record(ledger.id, { do: "pay", member: m.id, pay });
                  if (named && paid) setOpen(null);
                }}
              >
                <div>
                  <span className="field">
                    <input
                      value={open.name}
                      onChange={(e) => setOpen({ ...open, name: e.target.value })}
                      maxLength={NAME_MAX}
                      aria-label={say(lang, "renamePerson")}
                      aria-describedby="split-rename-note"
                      aria-invalid={clash}
                      enterKeyHint="done"
                      autoComplete="off"
                      // (tapped on its line, the name is what is changed; come from somebody's face, the keyboard waits)
                      autoFocus={open.id !== start}
                    />
                    <Button tone="quiet" size="sm" type="submit" disabled={!to || clash}>
                      {say(lang, "save")}
                    </Button>
                  </span>
                  <p id="split-rename-note" className="split-note split-rename-note" role="status">
                    {clash && say(lang, "nameTaken")}
                  </p>
                </div>
                {/* 收款方式: shown to whoever pays them; anyone in the ledger can put it right, as with a name */}
                <label className="split-person-pay-field">
                  <span>{say(lang, "payLabel")}</span>
                  <input value={open.pay} onChange={(e) => setOpen({ ...open, pay: e.target.value })} maxLength={PAY_MAX} placeholder={say(lang, "payHint")} inputMode="email" autoComplete="off" enterKeyHint="done" />
                </label>
                <p className="split-note">
                  <Sentences text={say(lang, "payNote")} lang={lang} />
                </p>
                {/* 收款码: put on from a picture of it, as anyone in the ledger can put a 收款方式 right */}
                <PayCodeSet ledger={ledger} member={m} me={me} lang={lang} />
                {m.id !== me && (
                  <div className="split-person-acts">
                    <Button
                      tone="quiet"
                      size="sm"
                      onClick={() => {
                        iAm(ledger.id, m.id);
                        setOpen(null);
                      }}
                    >
                      {say(lang, "thisIsMe")}
                    </Button>
                    {!stays && (
                      <Button
                        tone="quiet"
                        size="sm"
                        icon={X}
                        onClick={() => {
                          if (record(ledger.id, { do: "remove", member: m.id })) setOpen(null);
                        }}
                      >
                        {say(lang, "remove", { who: m.name })}
                      </Button>
                    )}
                  </div>
                )}
                {stays && <p className="split-note">{stays}</p>}
              </form>
            </li>
          );
        })}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add(fresh);
        }}
      >
        <label htmlFor="split-add-person" className="field-label">
          {say(lang, "addPerson")}
        </label>
        <span className="field">
          <input id="split-add-person" value={next} onChange={(e) => setNext(e.target.value)} maxLength={NAME_MAX * 8} placeholder={say(lang, "nameHint")} enterKeyHint="done" autoComplete="off" aria-describedby="split-add-person-note" />
          <Button tone="quiet" size="sm" type="submit" disabled={!fresh.length}>
            {say(lang, "add")}
          </Button>
        </span>
        <Known here={here} room={room} ledger={ledger.id} onAdd={add} lang={lang} />
        <p className="split-note" id="split-add-person-note" role="status">
          {taken ? say(lang, "nameTaken") : full ? say(lang, "full", { n: MAX_MEMBERS }) : ""}
        </p>
      </form>
      <FriendsToInvite ledger={ledger} lang={lang} open={up} ready={made} add={addFriend} />
    </div>
  );
}
