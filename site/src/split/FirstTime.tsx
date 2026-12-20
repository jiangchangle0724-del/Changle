import { ArrowRightLeft, Check, ChevronRight, CircleCheck, Copy, NotebookPen, QrCode, Share2 } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { track } from "../lib/track";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { balances, type Ledger } from "./core";
import { FriendsToInvite } from "./Friends";
import { money } from "./format";
import { balanceLabel } from "./glance";
import { askedOf, pickedOf, useInvites } from "./invites";
import { inviteLink, inviteText, qrPath } from "./invite";
import { copyText, FacePile, Sentences } from "./parts";
import { change, timings } from "./reveal";
import { SAMPLE_ME, sampleLedger } from "./sample";
import type { Held } from "./sync";
import { say, W } from "./words";

/** A preview, never a link to a held ledger. The figure comes from the very trip you can open. */
export function FirstTime({ lang }: { lang: Lang }) {
  const trip = useMemo(() => sampleLedger(lang, Date.now()), [lang]);
  const net = balances(trip)[SAMPLE_ME];
  const { words, tone } = balanceLabel(net, lang);
  const seal = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!seal.current) return;
    const { enter, emphasis, pop } = timings();
    const stamp = change(seal.current, [{ opacity: 0, scale: 1.8 }, { opacity: 1, scale: 1 }], enter, pop, enter + emphasis, true);
    return () => stamp?.cancel();
  }, []);

  return (
    <section className="split-first">
      <span className="ui-visually-hidden">{say(lang, "noLedgers")}</span>
      <div className="split-preview" aria-hidden="true">
        <div className="split-ledger-card">
          <div className="split-ledger-text">
            <strong>{trip.name}</strong>
            <span className={`split-ledger-standing ${tone}`}>{words} {money(net, trip.currency, lang)}</span>
          </div>
          <FacePile ledger={{ ...trip, members: trip.members.slice(0, 3) }} most={3} />
          <span ref={seal} className="split-ledger-seal" lang="zh-CN">{W.name.zh}</span>
        </div>
      </div>
      <h2>{say(lang, "firstTitle")}</h2>
      <ol>
        <li><NotebookPen aria-hidden="true" />{say(lang, "firstStep1")}</li>
        <li><QrCode aria-hidden="true" />{say(lang, "firstStep2")}</li>
        <li><ArrowRightLeft aria-hidden="true" />{say(lang, "firstStep3")}</li>
      </ol>
    </section>
  );
}

// The roster already has at least two names at creation. Only a later addition, a successful
// invitation, or coming in as a guest is evidence of company. Keep progress on this phone only.
type Progress = { people: number; invited: boolean; settled: boolean };

function readSteps(key: string): Progress | null {
  try {
    const p = JSON.parse(localStorage.getItem(key) ?? "null");
    if (p && Number.isInteger(p.people) && typeof p.invited === "boolean" && typeof p.settled === "boolean") return p;
  } catch { /* storage is optional */ }
  return null;
}

// The invitation sheet can also send straight to a friend. Consult the recipients from this
// phone's invitation record, and let askedOf check that an invitation is still valid.
function sentToFriend(id: string) {
  try {
    const record = JSON.parse(localStorage.getItem("changle.split.invites.v1") ?? "{}")[id];
    return Object.keys(record?.asked ?? {}).some((friend) => {
      const state = askedOf(id, friend);
      return state === "in" || state === "sent";
    });
  } catch { return false; }
}

export function useFirstSteps(id: string, held: Held | undefined, hasExpenses: boolean, settling: boolean) {
  const key = `changle.split.steps.${id}`;
  const [progress, setProgress] = useState(() => readSteps(key));
  const [shared, setShared] = useState(false);
  const [picked] = useState(() => pickedOf(id));
  const invitations = useInvites();
  const active = !!held && held.server.locked === undefined && (!hasExpenses || !!progress);
  const sent = useMemo(() => active && (sentToFriend(id) || picked.some(({ to }) => {
    const state = askedOf(id, to);
    return state === "sent" || state === "in";
  })), [active, id, picked, invitations]);
  const count = held?.server.members.length ?? 0;
  const people = progress?.people ?? count;
  const invited = !!progress?.invited || shared || sent || !held?.owner || count > people;
  const settled = !!progress?.settled || settling;
  // A trip already underway when opened needs no introduction.
  const show = active && !(hasExpenses && invited);
  useEffect(() => {
    if (!show && !progress) return;
    const next = show ? { people, invited, settled } : null;
    if (next && progress?.invited === invited && progress.settled === settled) return;
    setProgress(next);
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch { /* keep the steps for this visit */ }
  }, [key, show, people, invited, settled, progress]);
  return { show, invited, settled, onSent: () => setShared(true) };
}

/** Only while getting started. The ordinary invitation doesn't report the result of the
 * clipboard or native share sheet. Use the same invitation, QR, friends and copy helpers here
 * so a cancelled share or a failure never advances the checklist. Rekeying stays in LedgerMenu. */
export function FirstInvite({ onClose, onSent, ledger, held, lang, away }: {
  onClose: () => void;
  onSent: () => void;
  ledger: Ledger;
  held: Held;
  lang: Lang;
  away: boolean;
}) {
  const ready = held.made && !held.next;
  const link = inviteLink(window.location.origin, ledger.id, held.key);
  const qr = useMemo(() => ready ? qrPath(inviteLink(window.location.origin, ledger.id, held.key, "qr")) : null, [ready, ledger.id, held.key]);
  const [copied, setCopied] = useState<boolean | null>(null);
  useEffect(() => {
    if (copied === null) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const canShare = typeof navigator.share === "function";
  const send = async (share: boolean) => {
    if (share) {
      try {
        await navigator.share({ title: ledger.name, text: say(lang, "inviteLine", { name: ledger.name }), url: link });
      } catch { return; }
    } else {
      const ok = await copyText(inviteText(ledger.name, link, lang));
      setCopied(ok);
      if (!ok) return;
    }
    track("share", "split");
    onSent();
  };
  const copy = (
    <Button tone={canShare ? "quiet" : "primary"} size={canShare ? "md" : "lg"} block={!canShare} icon={copied ? Check : Copy} onClick={() => void send(false)}>
      {say(lang, copied ? "copied" : copied === false ? (canShare ? "copyNot" : "copyFailed") : canShare ? "copyLink" : "copyInvite")}
    </Button>
  );
  return (
    <Sheet open onClose={onClose} lang={lang} category="tool" title={say(lang, "inviteTitle")}
      footer={!ready ? undefined : canShare ? (
        <div className="split-pair">
          {copy}
          <Button icon={Share2} onClick={() => void send(true)}>{say(lang, "sendInvite")}</Button>
        </div>
      ) : copy}
    >
      <div className="split-invite-all">
        <FriendsToInvite ledger={ledger} lang={lang} open ready={ready} onLeave={onClose} />
        <section className="split-invite" aria-labelledby="split-invite-link">
          <h3 id="split-invite-link" className="split-friends-head">{say(lang, "orLink")}</h3>
          {ready ? (
            <>
              {qr && <div className="split-qr">
                <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label={say(lang, "qrLabel")} shapeRendering="crispEdges"><path d={qr.d} /></svg>
              </div>}
              <p><Sentences text={say(lang, "inviteHow")} lang={lang} /></p>
              <p className="split-invite-who">{say(lang, "inviteWho")}</p>
              <span className="ui-visually-hidden" role="status">{copied === null ? "" : say(lang, copied ? "copied" : "copyFailed")}</span>
            </>
          ) : (
            <p className="split-invite-who" role="status">{say(lang, away ? "inviteNotYet" : "inviteMaking")}</p>
          )}
        </section>
      </div>
    </Sheet>
  );
}

type Step = { done: boolean; act: () => void };

export function Checklist({ lang, expense, invite, settle }: { lang: Lang; expense: Step; invite: Step; settle: Step }) {
  const step = (word: "doFirst" | "doInvite" | "doSettle", { done, act }: Step, n: number) => (
    <li>
      <button type="button" onClick={act}>
        {done ? (
          <><CircleCheck aria-hidden="true" /><span className="ui-visually-hidden">{say(lang, "stepDone")}</span></>
        ) : (
          <span className="split-step-number" aria-hidden="true">{n}</span>
        )}
        {say(lang, word)}
        <ChevronRight aria-hidden="true" />
      </button>
    </li>
  );
  return (
    <ol className="split-checklist">
      {step("doFirst", expense, 1)}
      {step("doInvite", invite, 2)}
      {step("doSettle", settle, 3)}
    </ol>
  );
}
