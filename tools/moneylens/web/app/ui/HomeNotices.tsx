// Home may need these notices without visiting either full screen.
import { useEffect, useRef, useState } from "preact/hooks";
import type { Failed } from "../../../src/app/devices";
import type { Ask } from "../../../src/app/door";
import { erasing, keepVault, type Pending } from "../../../src/app/erase";
import { t, type Key } from "../first-words";
import { Note, dateText, sentences, useLang } from "./common";

export const NOT_DONE: Record<Failed, Key> = { offline: "endOffline", busy: "endBusy", server: "endServer" };

/** What an erasing asked for is, in a line: when it will be, and when and from where it was asked for. */
const sayPending = (pending: Pending): string => sentences(t("erasingDue", { due: dateText(pending.due) }), t("erasingAsked", { asked: dateText(pending.asked), who: t(pending.here ? "whoHere" : "whoOther") }));

const DAY = 24 * 3_600_000;
/** How long an erasing asked for waits when nobody is kept out meanwhile (VAULT-7; the server's `ERASE_DELAY`). */
const DELAY = 7 * DAY;
/** At most this many days are drawn (an erasing put off for longer is drawn as this many). */
const DRAWN = 31;

/**
 * An erasing asked for, said: when it is due and who asked; how long is left to call it off, in words and as a line of
 * its days, those gone by in warning; and, when it was put off because someone was kept out meanwhile (here, or at
 * changle.ca), the day it was first to be, so that a day that moved is not a puzzle.
 */
function PendingNote({ pending }: { pending: Pending }) {
  const first = pending.asked + DELAY;
  const now = Date.now();
  const days = Math.min(DRAWN, Math.max(1, Math.round((pending.due - pending.asked) / DAY)));
  const gone = Math.min(days, Math.max(0, Math.floor(((now - pending.asked) / (pending.due - pending.asked)) * days)));
  const left = pending.due - now;
  return (
    <>
      <Note tone="warn">{sayPending(pending)}</Note>
      {left > 0 && (
        <div class="erase-days">
          <span class="erase-track" aria-hidden="true">
            {Array.from({ length: days }, (_, i) => (
              <span key={i} class={i < gone ? "is-gone" : ""} />
            ))}
          </span>
          <span class="erase-left">{left <= DAY ? t("erasingUnderDay") : t("erasingDaysLeft", { n: Math.ceil(left / DAY) })}</span>
        </div>
      )}
      {pending.due > first && <p class="hint">{t("erasingPutOff", { was: dateText(first) })}</p>}
    </>
  );
}

/**
 * The notice on the open vault while an erasing asked for before C39 (12 December 2026) still waits: nothing asks for
 * one now, but one already asked for is done or called off as before. Asked of the server when the vault changes.
 */
export function ErasingNotice({ ask, vault, signedOut, startOver }: { ask: Ask; vault: string; signedOut: () => void; startOver: () => void }) {
  useLang();
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "error"; key: Key } | null>(null);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  const ends = useRef({ signedOut, startOver });
  ends.current = { signedOut, startOver };

  useEffect(() => {
    void (async () => {
      const got = await erasing(ask);
      if (!alive.current) return;
      if (got.ok) setPending(got.pending);
      else if (got.why === "signed-out") ends.current.signedOut();
    })();
  }, [ask, vault]);

  const keep = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setSaid(null);
    const done = await keepVault(ask, vault);
    if (!alive.current) return;
    setBusy(false);
    if (done === "signed-out") return ends.current.signedOut();
    if (done === "gone" || done === "another") return ends.current.startOver();
    // ("none": called off already, from another device, or done; either way it is not asked for any more)
    if (done === "ok" || done === "none") {
      setPending(null);
      return setSaid({ tone: "done", key: "erasingKept" });
    }
    setSaid({ tone: "error", key: done === "locked" ? "erasingKeepLocked" : NOT_DONE[done] });
  };

  if (!pending) return said ? <Note tone={said.tone}>{t(said.key)}</Note> : null;
  return (
    <div class="erasing">
      <PendingNote pending={pending} />
      <button type="button" class="btn btn-quiet" onClick={() => void keep()} disabled={busy}>
        {t(busy ? "erasingKeeping" : "erasingKeep")}
      </button>
      {said && <Note tone={said.tone}>{t(said.key)}</Note>}
    </div>
  );
}

export function SurveyInvite({ask, imports, answer, signedOut}: {ask: Ask; imports: number; answer: () => void; signedOut: () => void}) {
  useLang();
  const [show,setShow] = useState(false), [busy,setBusy] = useState(false), [failed,setFailed] = useState(false);
  useEffect(() => { let live = true; void ask("survey",{imports}).then(result => { if(live && result?.status === 200) setShow(result.json.invite === true); }); return () => {live=false;}; },[ask,imports]);
  const choose = async (choice: "answer" | "later" | "never") => {
    if(busy) return;
    setBusy(true);setFailed(false);
    const result = await ask("survey/invite",{choice});
    setBusy(false);
    if(result?.status === 401) return signedOut();
    if(result?.status !== 200 || !result.json.ok) return setFailed(true);
    setShow(false);
    if(choice === "answer") answer();
  };
  if(!show) return null;
  return <section class="panel survey-invite" aria-labelledby="survey-invite-title">
    <h2 class="sub" id="survey-invite-title">{t("surveyTitle")}</h2><p>{t("surveyInvite")}</p>
    <div class="row">{(["answer","later","never"] as const).map(c => <button class="btn btn-quiet" key={c} disabled={busy} onClick={() => void choose(c)}>{t(c === "answer" ? "surveyAnswer" : c === "later" ? "surveyLater" : "surveyNever")}</button>)}</div>
    {failed && <Note tone="error">{t("surveyFailed")}</Note>}
  </section>;
}
