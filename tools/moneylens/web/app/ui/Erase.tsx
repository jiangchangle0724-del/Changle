// Erasing the vault, as a person sees it (VAULT-5, VAULT-7). Three things. With the vault open, a
// screen that erases it at once, once the word is typed. Without it, from the screen that asks
// for the passphrase, a screen for someone who has lost both the passphrase and the recovery
// code: it asks for the vault to be erased in seven days. And while an erasing is asked for, a
// notice on the screens of every signed-in device, which says when and from where, and how to
// call it off: with the vault open, a button; without it, by opening it (a right proof calls it
// off, src/server/erase.ts). What each asks of the server is src/app/erase.ts.
import { useEffect, useRef, useState } from "preact/hooks";
import type { Failed } from "../../../src/app/devices";
import type { Ask } from "../../../src/app/door";
import { eraseLater, eraseNow, erasing, keepVault, type Pending } from "../../../src/app/erase";
import type { ExportKind } from "../../../src/app/exports";
import type { OpenVault } from "../../../src/vault/crypto";
import { t, type Key } from "../i18n";
import { IconBack, Note, Title, dateText, sentences, useLang } from "./common";
import { ExportButtons, makeExport, Stored } from "./Privacy";
import { openRoom, roomRemote, type Room } from "./room";

const NOT_DONE: Record<Failed, Key> = { offline: "endOffline", busy: "endBusy", server: "endServer" };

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
 * The notice on a screen of a signed-in device while an erasing is asked for. `open`: this device has `vault` open,
 * and can call it off here. Asked of the server when the screen comes up, and again whenever `stamp` changes (the
 * screen asking for the passphrase, after each try: an erasing can be put off meanwhile), so that it says how things
 * stand now. A question that is not answered shows nothing: the screen around it says what it can. `turnedAway`: every
 * proof is being turned away just now, which the person is told puts the erasing off. `startOver`: the vault is gone,
 * or another is there now, and the page asks again where things stand.
 */
export function ErasingNotice({ ask, vault, open, signedOut, startOver, stamp = 0, turnedAway = false }: { ask: Ask; vault: string; open: boolean; signedOut: () => void; startOver: () => void; stamp?: number; turnedAway?: boolean }) {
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
  }, [ask, stamp]);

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
      {open ? (
        <button type="button" class="btn btn-quiet" onClick={() => void keep()} disabled={busy}>
          {t(busy ? "erasingKeeping" : "erasingKeep")}
        </button>
      ) : (
        <p class="hint">{t(pending.here ? "erasingOpenHint" : "erasingIfNotYou")}</p>
      )}
      {!open && turnedAway && <Note tone="warn">{t("erasingHeld")}</Note>}
      {said && <Note tone={said.tone}>{t(said.key)}</Note>}
    </div>
  );
}

/**
 * Erasing, at once, the vault this device has open. Done only once the word is typed: a press alone does not delete
 * everything. `erased`: it is gone (erased now, or there was none any more). `elsewhere`: the account holds another
 * vault now, and the page has to start over to say so.
 */
export function EraseNow({ ask, vault, open, back, erased, elsewhere, signedOut }: { ask: Ask; vault: string; open: OpenVault; back: () => void; erased: () => void; elsewhere: () => void; signedOut: () => void }) {
  useLang();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  // this device's copy of the vault, for the exports offered before the word is typed (not there: no buttons, and
  // erasing does not wait for it)
  const [room, setRoom] = useState<Room | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    let held: Room | null = null;
    void (async () => {
      try {
        const opened = await openRoom(open);
        if (opened === "taken") return;
        if (!alive.current) return opened.release();
        held = opened;
        setRoom(opened);
      } catch {
        // (no copy to export from here: the Privacy page says why)
      }
    })();
    return () => { alive.current = false; held?.release(); };
  }, [open]);
  const exportFile = (kind: ExportKind): void => {
    if (!room) return;
    if (!makeExport(room.store, kind)) return setProblem("privacyExportFailed");
    setProblem(null);
    // the record is written to this device's copy and sent with the rest; whether that works does not matter here
    void (async () => { try { await room.store.flush(); await room.store.sync(roomRemote()); } catch { /* (the next sync sends it) */ } })();
  };

  const word = t("eraseWord");
  const ready = typed.trim().toLowerCase() === word.toLowerCase();

  const submit = async (event: Event): Promise<void> => {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setProblem(null);
    const done = await eraseNow(ask, vault);
    if (!alive.current) return;
    setBusy(false);
    if (done === "ok" || done === "gone") return erased();
    if (done === "signed-out") return signedOut();
    if (done === "another") return elsewhere();
    setProblem(done === "locked" ? "eraseLocked" : NOT_DONE[done]);
  };

  return (
    <form class="hero" onSubmit={submit} noValidate>
      <button type="button" class="link-btn back" onClick={back}>
        <IconBack />
        {t("back")}
      </button>
      <Title>{t("eraseTitle")}</Title>
      <p class="lead">{t("eraseLead")}</p>
      <p class="hint">{t("eraseAfter")}</p>
      {room && <section class="panel privacy-section erase-what" aria-labelledby="erase-what">
        <h2 class="sub" id="erase-what">{t("eraseWhat")}</h2>
        <Stored store={room.store} />
      </section>}
      {room && <section class="panel privacy-section" aria-labelledby="erase-export">
        <h2 class="sub" id="erase-export">{t("eraseExportFirst")}</h2>
        <ExportButtons onExport={exportFile} />
      </section>}
      <div class="field">
        <label class="field-label" for="erase-word">
          {t("eraseConfirm", { word })}
        </label>
        <input id="erase-word" type="text" value={typed} onInput={(event) => setTyped((event.target as HTMLInputElement).value)} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellcheck={false} disabled={busy} aria-describedby={problem ? "erase-problem" : undefined} />
      </div>
      {problem && (
        <div id="erase-problem">
          <Note tone="error">{t(problem)}</Note>
        </div>
      )}
      <button type="submit" class="btn btn-danger btn-lg btn-block" disabled={!ready || busy}>
        {t(busy ? "erasingNow" : "eraseNow")}
      </button>
    </form>
  );
}

/**
 * For someone who cannot open the vault: what losing both secrets means (VAULT-5), and asking for the vault to be
 * erased in seven days. Once it is asked for, the same screen says when. `elsewhere`: the account holds another vault,
 * or none, and the page has to start over to say so.
 */
export function ResetVault({ ask, vault, back, elsewhere, signedOut }: { ask: Ask; vault: string; back: () => void; elsewhere: () => void; signedOut: () => void }) {
  useLang();
  /** The erasing asked for: being read (undefined), none (null), or one. */
  const [pending, setPending] = useState<Pending | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  const ends = useRef({ elsewhere, signedOut });
  ends.current = { elsewhere, signedOut };

  useEffect(() => {
    void (async () => {
      const got = await erasing(ask);
      if (!alive.current) return;
      if (got.ok) return got.vault === vault ? setPending(got.pending) : ends.current.elsewhere();
      if (got.why === "signed-out") return ends.current.signedOut();
      // (not read: the button is there all the same, and asking again is harmless: an erasing asked for stays as it was)
      setPending(null);
    })();
  }, [ask, vault]);

  const askIt = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const done = await eraseLater(ask, vault);
    if (!alive.current) return;
    setBusy(false);
    if (done.ok) return setPending(done.pending);
    if (done.why === "signed-out") return signedOut();
    if (done.why === "gone" || done.why === "another") return elsewhere();
    setProblem(NOT_DONE[done.why]);
  };

  return (
    <section class="hero" aria-busy={pending === undefined}>
      <button type="button" class="link-btn back" onClick={back}>
        <IconBack />
        {t("back")}
      </button>
      <Title>{t("resetTitle")}</Title>
      <p class="lead">{t("resetLead")}</p>
      <p class="hint">{sentences(t("resetHow"), t("erasingHolds"))}</p>
      {pending ? (
        <PendingNote pending={pending} />
      ) : (
        <button type="button" class="btn btn-danger btn-lg btn-block" onClick={() => void askIt()} disabled={busy || pending === undefined}>
          {t(busy ? "resetAsking" : "resetAsk")}
        </button>
      )}
      {problem && <Note tone="error">{t(problem)}</Note>}
    </section>
  );
}
