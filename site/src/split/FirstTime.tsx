import { ArrowRightLeft, ChevronRight, CircleCheck, NotebookPen, QrCode } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { balances } from "./core";
import { money } from "./format";
import { balanceLabel } from "./glance";
import { askedOf, pickedOf, useInvites } from "./invites";
import { FacePile } from "./parts";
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
      {/* (a headline breaks between its phrases, never inside one: 一起出去玩， / 钱的事交给两清) */}
      <h2>
        {say(lang, "firstTitle")
          .split(/(?<=[，,？?！!])\s*/)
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
