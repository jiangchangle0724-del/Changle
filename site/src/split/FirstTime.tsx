import { ArrowRightLeft, BookOpenText, ChevronRight, CircleCheck, NotebookPen, QrCode } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { go } from "../router";
import { GUIDE } from "./manualAt";
import { askedOf, pickedOf, useInvites } from "./invites";
import type { Held } from "./sync";
import { firstWorlds } from "./season";
import { turn } from "./turns";
import { say } from "./words";
import { WorldPicture } from "./World";

/** How long each world stays on the first page's turntable. */
const TURN_MS = 3200;

/**
 * The first page: the turntable, turning from one ledger's little world to the next (a snowy weekend,
 * a hotpot, a shared house…; in December a Christmas dinner first: season.ts), and what this is for in one
 * line and three pictures. With less motion asked for, the first one stays.
 */
export function FirstTime({ lang }: { lang: Lang }) {
  const [at, setAt] = useState(0);
  const [worlds] = useState(() => firstWorlds());
  useEffect(() => {
    if (reduced()) return;
    const timer = window.setInterval(() => !document.hidden && setAt((n) => n + 1), TURN_MS);
    return () => window.clearInterval(timer);
  }, []);
  const now = at % worlds.length;
  // (the one on show, the one leaving, and the next, which is fetched before its turn)
  const near = [at - 1, at, at + 1].filter((n) => n >= 0);
  return (
    <section className="split-first">
      <span className="ui-visually-hidden">{say(lang, "noLedgers")}</span>
      <div className={`split-show is-world-${worlds[now][0]}`} aria-hidden="true">
        {near.map((n) => (
          <div key={n} className={`split-show-one${n === at ? " is-on" : n < at ? " is-off" : ""}`}>
            <WorldPicture world={worlds[n % worlds.length][0]} />
            <strong>{worlds[n % worlds.length][1][lang]}</strong>
          </div>
        ))}
      </div>
      {/* (a headline breaks between its phrases, never inside one: 一起出去玩， / 钱的事交给两清) */}
      <h2>
        {say(lang, "firstTitle")
          .replace(/([，,？?！!])\s*(?=.)/g, "$1\n")
          .split("\n")
          .map((phrase, i) => (
            <span key={i} className="split-phrase">
              {phrase}
            </span>
          ))}
      </h2>
      <ol>
        <li><NotebookPen aria-hidden="true" />{say(lang, "firstStep1")}</li>
        <li><QrCode aria-hidden="true" />{say(lang, "firstStep2")}</li>
        <li><ArrowRightLeft aria-hidden="true" />{say(lang, "firstStep3")}</li>
      </ol>
    </section>
  );
}

/** To the manual (Manual.tsx). */
export const toGuide = () => turn("next", () => go({ kind: "split", id: GUIDE }), true);

/** 怎么用, quiet, under whatever a new hand is looking at: their ledgers, a ledger with nothing in it yet. (The first page has it among its buttons: Ledgers.tsx) */
export function HowTo({ lang }: { lang: Lang }) {
  return (
    <button type="button" className="split-howto" onClick={toGuide}>
      <BookOpenText aria-hidden="true" />
      {say(lang, "guide")}
    </button>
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
  // Only until the first expense: from then on the ledger itself says what it is for (someone who keeps
  // the accounts alone had the steps over the list for good, 2026-12-21).
  const show = active && !hasExpenses;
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
    <>
      <ol className="split-checklist">
        {step("doFirst", expense, 1)}
        {step("doInvite", invite, 2)}
        {step("doSettle", settle, 3)}
      </ol>
      <HowTo lang={lang} />
    </>
  );
}
