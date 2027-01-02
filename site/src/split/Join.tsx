/**
 * Getting someone else into a ledger, both ends of it. The one who is in sends an invitation: a QR
 * code to scan across the table, the link to paste into the group chat (invite.ts), the ticket as a
 * picture for it (ticket.ts), or a tap on a friend from changle.ca (Friends.tsx). The one who opens it is asked one thing, once: which of the people in
 * the ledger they are.
 */
import { Check, ChevronRight, Copy, Eye, ImageDown, Share2 } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { Lang } from "../i18n";
import { withLink } from "../lib/passOn";
import { track } from "../lib/track";
import { savedName } from "../online/config";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { FriendsToInvite } from "./Friends";
import { MAX_MEMBERS, type Ledger, type Member } from "./core";
import { inviteLink, inviteText, qrPath } from "./invite";
import { NAME_MAX, nameTaken, tidy } from "./ops";
import { lookOf, paintTicket } from "./paint";
import { copyText, Face, FacePile, Sentences } from "./parts";
import { PosterSheet } from "./PosterSheet";
import { newId } from "./store";
import { iAm, record } from "./syncing";
import { ticketOf } from "./ticket";
import { say } from "./words";
import { WorldPicture } from "./World";
import { worldOf } from "./worldname";

type InviteProps = {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  /** which of them this phone's owner is: whose invitation it is */
  me?: string;
  /** the key that opens the ledger */
  inviteKey: string;
  /** the server has the ledger (one started with no signal can't be joined until it has) */
  ready: boolean;
  lang: Lang;
  /** opened by the ledger's owner to change the key, which makes every invitation sent so far stop working: asked about first */
  change?: boolean;
  /** a new key is on its way to the server: until it is there, there is no link to show */
  changing?: boolean;
  /** nothing has answered lately (so the new key is waiting for a signal) */
  away?: boolean;
  onRekey?: () => void;
  /** the invitation really went out (copied, or shared and not cancelled): a new ledger's checklist ticks it */
  onSent?: () => void;
  /** to the link that can only be looked at, for whoever isn't to change anything (ViewLink.tsx) */
  onLookOnly?: () => void;
};

/**
 * What is held out across the table: a ticket to the ledger (2026-12-21). Its little world stands on
 * it, with its name and who is in it already; under the perforation, the code to scan.
 */
function Ticket({ ledger, qr, lang }: { ledger: Ledger; qr: { size: number; d: string } | null; lang: Lang }) {
  const world = worldOf(ledger);
  return (
    <div className={`split-ticket is-world-${world}`}>
      <div className="split-ticket-top">
        <WorldPicture world={world} />
        <div>
          <strong>{ledger.name}</strong>
          <FacePile ledger={ledger} most={5} />
        </div>
      </div>
      <div className="split-ticket-stub">
        {qr && (
          <div className="split-qr">
            <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label={say(lang, "qrLabel")} shapeRendering="crispEdges">
              <path d={qr.d} />
            </svg>
          </div>
        )}
        <p>
          <Sentences text={say(lang, "inviteHow")} lang={lang} />
        </p>
      </div>
    </div>
  );
}

/** 邀请图, in a sheet (ticket.ts says what is on it, paint.ts draws it): made each time it opens. */
function TicketSheet({ open, onClose, ledger, me, inviteKey, lang, onSent }: { open: boolean; onClose: () => void; ledger: Ledger; me?: string; inviteKey: string; lang: Lang; onSent?: () => void }) {
  const ticket = useMemo(() => ticketOf(ledger, me, inviteLink(window.location.origin, ledger.id, inviteKey, "qr"), lang), [ledger, me, inviteKey, lang]);
  return (
    <PosterSheet
      open={open}
      onClose={onClose}
      lang={lang}
      title={say(lang, "ticketTitle")}
      failed="ticketFailed"
      content={JSON.stringify(ticket)}
      make={async () => ({ canvas: await paintTicket(ticket, lookOf(ticket.world)), text: ticket.text })}
      onSent={onSent}
    >
      <p className="split-invite-who">{say(lang, "ticketWho")}</p>
    </PosterSheet>
  );
}

/**
 * The invitation, to show and to send: the ticket first, with the code to scan; friends on changle.ca
 * under it, each a tap away; the link at the foot. Its owner can also open this sheet to change the link: that is
 * asked about first (it shuts out everyone who came in by the old one until they have the new),
 * then the sheet waits for the server, and shows the new code and link, ready to send.
 */
export function InviteSheet({ open, onClose, ledger, me, inviteKey, ready, lang, change, changing, away, onRekey, onSent, onLookOnly }: InviteProps) {
  // (a chat shows a picture with the link: the ledger's little world. The code, which nobody sees a picture with, is the shorter for going without)
  const link = inviteLink(window.location.origin, ledger.id, inviteKey, "friend", worldOf(ledger));
  /** the ledger's key when the owner said yes to changing it, on this sheet: once the key is another one, it is done */
  const [was, setWas] = useState<string | null>(null);
  /** the ticket as a picture is up, in this sheet's place; closed, the invitation is back */
  const [picture, setPicture] = useState(false);
  // Each time it opens it starts over: nothing said yes to, nothing just done. (Before it is
  // drawn, so last time's doesn't show for a moment; and not when it closes, so what it says
  // doesn't change while it slides away.)
  useLayoutEffect(() => {
    if (!open) return;
    setWas(null);
    setPicture(false);
  }, [open]);
  /** "change the link?" is on the sheet, in place of the invitation, until its owner has answered */
  const asking = !!change && was === null;
  const changed = was !== null && !changing && inviteKey !== was;
  // (drawn when the sheet is first wanted, not with every ledger page)
  const qr = useMemo(() => (open && ready ? qrPath(inviteLink(window.location.origin, ledger.id, inviteKey, "qr")) : null), [open, ready, ledger.id, inviteKey]);
  // "copied" is said on the button itself: a toast would sit behind the open sheet
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async () => {
    const done = await copyText(inviteText(ledger.name, link, lang));
    if (done) {
      track("share", "split");
      onSent?.();
    }
    setCopied(done ? "done" : "failed");
  };
  const share = async () => {
    try {
      await navigator.share(withLink(say(lang, "inviteLine", { name: ledger.name }), link));
      track("share", "split");
      onSent?.();
    } catch {
      // the share sheet was closed
    }
  };
  const copyWord = (plain: "copyInvite" | "copyLink") => say(lang, copied === "done" ? "copied" : copied === "failed" ? (plain === "copyLink" ? "copyNot" : "copyFailed") : plain);

  return (
    <>
      <Sheet
        open={open && !picture}
        onClose={onClose}
        lang={lang}
        category="tool"
        title={say(lang, asking || changing ? "rekey" : "inviteTitle")}
        footer={
          ready && !asking && !changing && (
            <>
              {/* who this link lets in, and the other one, which changes nothing (Steve, 2027-01-02: 并且还能进行编辑，这是不对的) */}
              <div className="split-invite-who">
                <span>{say(lang, "inviteWho")}</span>
                {onLookOnly && (
                  <button type="button" onClick={onLookOnly}>
                    <Eye aria-hidden="true" />
                    {say(lang, "inviteLook")}
                  </button>
                )}
              </div>
              {/* (the link, or the ticket as a picture: a group in WeChat opens the code in one with a long press) */}
              <div className="split-dock-row">
                {canShare && (
                  <button type="button" className="split-dock-way" onClick={() => void copy()}>
                    {copied === "done" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    {copyWord("copyLink")}
                  </button>
                )}
                <button type="button" className="split-dock-way" onClick={() => setPicture(true)}>
                  <ImageDown aria-hidden="true" />
                  {say(lang, "asPicture")}
                </button>
                {canShare ? (
                  <Button size="lg" icon={Share2} onClick={() => void share()}>
                    {say(lang, "sendInvite")}
                  </Button>
                ) : (
                  <Button size="lg" icon={copied === "done" ? Check : Copy} onClick={() => void copy()}>
                    {copyWord("copyInvite")}
                  </Button>
                )}
              </div>
            </>
          )
        }
      >
        {changing ? (
          <p className="split-invite-who" role="status">
            {say(lang, away ? "rekeyWaiting" : "rekeying")}
          </p>
        ) : asking ? (
          <div className="split-ask" role="alert">
            <p>
              <Sentences text={say(lang, "rekeyAsk")} lang={lang} />
            </p>
            <div className="split-pair">
              <Button tone="quiet" onClick={onClose}>
                {say(lang, "rekeyNo")}
              </Button>
              <Button
                onClick={() => {
                  setWas(inviteKey);
                  onRekey?.();
                }}
              >
                {say(lang, "rekeyYes")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="split-invite-all">
            {ready ? (
              <>
                <Ticket ledger={ledger} qr={qr} lang={lang} />
                {changed && (
                  <p className="split-invite-done" role="status">
                    <Check aria-hidden="true" />
                    {say(lang, "rekeyDone")}
                  </p>
                )}
                {/* said aloud once; the button keeps a name of its own */}
                <span className="ui-visually-hidden" role="status">
                  {copied ? say(lang, copied === "done" ? "copied" : "copyFailed") : ""}
                </span>
              </>
            ) : (
              // (a ledger just started is on its way to the server for a moment: only with no signal is that worth more than a word)
              <p className="split-invite-who" role="status">
                {say(lang, away ? "inviteNotYet" : "inviteMaking")}
              </p>
            )}
            <FriendsToInvite ledger={ledger} lang={lang} open={open} ready={ready} onLeave={onClose} />
          </div>
        )}
      </Sheet>
      <TicketSheet open={open && picture} onClose={() => setPicture(false)} ledger={ledger} me={me} inviteKey={inviteKey} lang={lang} onSent={onSent} />
    </>
  );
}

/**
 * "Which one are you?", asked of a phone that holds a ledger and doesn't know (it came in by an
 * invitation). It is the page the invitation opens on, before the ledger itself: one tap on a
 * name answers it, and someone the ledger doesn't have yet adds themselves. Whoever only wants a
 * look can have one; the question is asked again the next time the ledger is opened.
 */
export function WhoStep({ ledger, lang, onSkip, onCame }: { ledger: Ledger; lang: Lang; onSkip: () => void; /** they weren't on the list, and added themselves */ onCame: (who: Member) => void }) {
  // the name this phone's owner goes by on the site, unless someone in the ledger has it: then it is probably them, a tap away
  const [name, setName] = useState(() => {
    const known = tidy(savedName(), NAME_MAX);
    return known && !nameTaken(ledger, known) ? known : "";
  });
  const fresh = tidy(name, NAME_MAX);
  const taken = !!fresh && nameTaken(ledger, fresh);
  const full = ledger.members.length >= MAX_MEMBERS;
  // (a locked ledger takes nobody new: whoever is in it can still say which one they are)
  const locked = ledger.locked !== undefined;
  const mine = (id: string) => {
    iAm(ledger.id, id);
    track("fill", "split", "net");
  };
  return (
    <div className="split-who">
      {/* (the ledger's little world: what you are being let into) */}
      <WorldPicture world={worldOf(ledger)} />
      <header className="split-plan-head">
        <h2>{say(lang, "whoTitle")}</h2>
        <p>
          <Sentences text={say(lang, "whoBody")} lang={lang} />
        </p>
      </header>
      <ul className="split-people">
        {ledger.members.map((m) => (
          <li key={m.id}>
            <button type="button" className="split-person" onClick={() => mine(m.id)}>
              <Face name={m.name} ledger={ledger} id={m.id} />
              <span className="split-person-name">{m.name}</span>
              <ChevronRight aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {locked && <p className="split-note">{say(lang, "whoLocked")}</p>}
      <form
        hidden={locked}
        onSubmit={(e) => {
          e.preventDefault();
          if (!fresh || taken || full || locked) return;
          const member = newId();
          // (refused only when another phone took the name or the last place a moment ago: the note under the field says which)
          if (!record(ledger.id, { do: "member", member: { id: member, name: fresh } })) return;
          mine(member);
          onCame({ id: member, name: fresh });
        }}
      >
        <label htmlFor="split-add-me" className="field-label">
          {say(lang, "whoNotListed")}
        </label>
        <span className="field">
          <input id="split-add-me" value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder={say(lang, "nameHint")} enterKeyHint="done" autoComplete="off" aria-describedby="split-add-me-note" />
          <Button tone="quiet" size="sm" type="submit" disabled={!fresh || taken || full}>
            {say(lang, "addMe")}
          </Button>
        </span>
        <p className="split-note" id="split-add-me-note" role="status">
          {taken ? say(lang, "nameListed") : full ? say(lang, "full", { n: MAX_MEMBERS }) : ""}
        </p>
      </form>
      <Button tone="quiet" size="sm" onClick={onSkip}>
        {say(lang, "justLook")}
      </Button>
    </div>
  );
}
