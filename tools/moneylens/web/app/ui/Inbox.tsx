// The inbox on the Import screen (assessment 1.33; src/app/inbox.ts): statements sent by email or from the iPhone share
// sheet, waiting to be imported; turning it on, its address, the Shortcut's steps, a new address, turning it off. And how
// to have an iPhone pass on its notices of payments, which the home writes down (1.39; Heard.tsx).
import type { ComponentChildren, Ref } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { addressOf, deafTo, deleteDrops, hearingWith, inboxOf, listDrops, nameOf, openWaiting, setDeaf, setHearing, startInbox, stopInbox, type Drop, type Failed } from "../../../src/app/inbox";
import { listNotes } from "../../../src/app/heard";
import type { DropHead } from "../../../src/core/inbox-seal";
import type { Ask } from "../../../src/app/door";
import type { Store } from "../../../src/vault/sync";
import { t, type Key } from "../i18n";
import { dateText } from "./aside";
import { Note } from "./common";
import { Chevron, Sign } from "./glyphs";
import { MARK } from "./marks";
import { roomRemote } from "./room";

const FAILED: Record<Failed, Key> = { offline: "inboxOffline", locked: "inboxLocked", busy: "busy", server: "inboxServer" };
/** At most so many waiting statements are opened ahead, to show their names and senders. */
const AHEAD = 10;
/** An email takes a minute or two: it is looked for this often, for so long after the person last did something here (ms). */
const OFTEN = 8_000, LONG = 5 * 60_000;

/** A value to copy: in a text field (the one thing on a page that can be selected), with a button that copies it. */
function CopyField({ id, label, value }: { id: string; label: Key; value: string }) {
  const [copied, setCopied] = useState<Key | null>(null);
  return (
    <div class="field inbox-copy">
      <label class="field-label" for={id}>{t(label)}</label>
      <div class="inbox-copy-row">
        <input id={id} value={value} readOnly autoComplete="off" spellcheck={false} onFocus={(e) => e.currentTarget.select()} />
        <button type="button" class="btn btn-quiet btn-small" onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied("inboxCopied");
          } catch {
            setCopied("inboxCopyFailed");
          }
        }}>{t("inboxCopy")}</button>
      </div>
      <p class="hint" role="status">{copied ? t(copied) : ""}</p>
    </div>
  );
}

/**
 * Having an iPhone write payments down as they are made: turned on by itself, since it needs a secret of its own (1.39);
 * then the steps, whether anything has come (asked only when they are looked at), and what is not to be written down.
 * `show`: they were asked for, and open by themselves. `on`: the server takes them; `turn`: on or off.
 */
function PhoneNotes({ ask, store, busy, on, turn, changed, show }: { ask: Ask; store: Store; busy: boolean; on: boolean; turn: (on: boolean) => void; changed: () => void; show: number }) {
  const [last, setLast] = useState<{ at: number | null; kept: boolean } | null>(null), steps = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (show && steps.current) { steps.current.open = true; steps.current.scrollIntoView({ block: "start" }); } }, [show]);
  const look = async (): Promise<void> => { const waiting = await listNotes(ask); if (waiting) setLast({ at: waiting.last, kept: waiting.kept }); };
  // (on here and there, as the inbox is: one without the other is put right by turning it on again)
  const inbox = inboxOf(store), deaf = deafTo(inbox), secret = on ? hearingWith(inbox) : null;
  // (and each time the person comes back: from the Shortcut they have just tried)
  useEffect(() => {
    const back = (): void => { if (secret && steps.current?.open && document.visibilityState === "visible") void look(); };
    back();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [secret]);
  return (
    <details class="chart-details inbox-shortcut" ref={steps} onToggle={(e) => { if (e.currentTarget.open && secret) void look(); }}>
      <summary>{t("heardSetTitle")}</summary>
      <div class="inbox-phone">
      <p class="hint">{t("heardSetWhat")}</p>
      {!secret ? <>
        <p class="hint">{t("heardSetOnly")}</p>
        <div class="inbox-ways"><button type="button" class="btn btn-quiet" disabled={busy} onClick={() => turn(true)}>{t("heardTurnOn")}</button></div>
      </> : <>
      {last && <Note tone={last.at !== null && last.kept ? "done" : "plain"}>{last.at === null ? t("heardNever") : t(last.kept ? "heardLast" : "heardLastNone", { when: dateText(last.at) })}</Note>}
      <ol class="inbox-steps">
        <li>{t("heardSet1")}<CopyField id="note-url" label="inboxUrl" value={`${location.origin}/inbox/note`} /></li>
        <li>{t("heardSet2")}<CopyField id="note-secret" label="inboxHeader" value={secret} /></li>
        <li>{t("heardSet3")}</li>
        <li>{t("heardSetTry")}</li>
        <li>{t("heardSet4")}</li>
        <li>{t("heardSet5")}</li>
      </ol>
      <p class="hint">{t("heardSetOnly")}</p>
      <h3 class="field-label">{t("heardSetOlder")}</h3>
      <p class="hint">{t("heardSetTap")}</p>
      {deaf.length > 0 && <>
        <h3 class="field-label">{t("heardSilent")}</h3>
        <div class="inbox-ways">{deaf.map((key) => <button type="button" class="btn btn-quiet btn-small" key={key} onClick={() => { if (setDeaf(store, key, true)) changed(); }}>{t("heardAgain", { name: key.replace(/^(?:card|no|app) /, "") })}</button>)}</div>
      </>}
      <div class="inbox-ways"><button type="button" class="btn btn-quiet btn-small" disabled={busy} onClick={() => turn(false)}>{t("heardTurnOff")}</button></div>
      </>}
      </div>
    </details>
  );
}

/** One of the ways in the import's box: a row like those that lead somewhere (WayIn, Dashboard.tsx), which opens where it is. */
export function Way({ sign, said, why, class: name = "", at, children }: { sign: string; said: string; why?: string; class?: string; at?: Ref<HTMLDetailsElement>; children: ComponentChildren }) {
  return <details class={`drop-way ${name}`} ref={at}>
    <summary class="sort-prompt"><Sign d={sign} /><span class="sort-prompt-text"><span>{said}</span>{why && <span>{why}</span>}</span><Chevron /></summary>
    {children}
  </details>;
}

const sizeText = (bytes: number): string => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/**
 * `take`: what waits goes into the import as chosen files do, one or all of it (one that cannot be opened comes without
 * its file); once saved, the screen deletes it from the server (Import.tsx). Turning the inbox on or off is synced at
 * once, so that the record of its key reaches the person's other devices.
 */
export function InboxPanel({ ask, store, take, show = 0 }: { ask: Ask; store: Store; take: (all: { file: File | null; drop: string }[]) => void; /** how often the steps for the iPhone were asked for from above */ show?: number }) {
  const [state, setState] = useState<{ on: boolean; hears: boolean; drops: Drop[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "error" | "done"; key: Key } | null>(null);
  const [confirming, setConfirming] = useState<"new" | "off" | null>(null);
  // (each waiting statement opened ahead, so that its name and sender show, and its import needs no second fetch)
  const [opened, setOpened] = useState<Record<string, { head: DropHead; file: Uint8Array } | "failed">>({});
  const alive = useRef(true), row = useRef<HTMLDetailsElement>(null);
  const inbox = inboxOf(store);
  useEffect(() => { if (show && row.current) { row.current.open = true; row.current.scrollIntoView({ block: "start" }); } }, [show]);
  /** Whether it is being asked for what has come, and has been since the person asked. */
  const [looked, setLooked] = useState<"now" | "not-yet" | null>(null);

  /** `quiet`: nobody asked for it, and nothing is said when it fails. */
  const refresh = async (quiet = false): Promise<void> => {
    const listed = await listDrops(ask);
    if (!alive.current) return;
    if (typeof listed === "string") return quiet ? undefined : void setSaid({ tone: "error", key: FAILED[listed] });
    setState(listed);
    if (!inbox) return;
    for (const drop of listed.drops.slice(0, AHEAD)) {
      if (opened[drop.id]) continue;
      void openWaiting(inbox, drop.id).then((it) => alive.current && setOpened((was) => ({ ...was, [drop.id]: it ?? "failed" })));
    }
  };
  useEffect(() => {
    alive.current = true;
    void refresh();
    return () => void (alive.current = false);
  }, []);

  const look = async (): Promise<void> => {
    setSaid(null);
    setLooked("now");
    await refresh();
    if (alive.current) setLooked("not-yet");
  };
  // (somebody who has just sent one is waiting for it: back from their mail it is looked for at once, and every few seconds after)
  const latest = useRef(refresh), since = useRef(Date.now());
  latest.current = refresh;
  const isOn = state?.on === true && inbox !== null;
  useEffect(() => {
    if (!isOn) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = (): void => {
      clearTimeout(timer);
      if (document.visibilityState === "visible" && row.current?.open && Date.now() - since.current < LONG) timer = setTimeout(() => void latest.current(true).then(() => alive.current && next()), OFTEN);
    };
    const here = (): void => {
      if (document.visibilityState !== "visible") return clearTimeout(timer);
      since.current = Date.now();
      void latest.current(true).then(() => alive.current && next());
    };
    const at = row.current, opened = (): void => { since.current = Date.now(); next(); };
    next();
    document.addEventListener("visibilitychange", here);
    at?.addEventListener("toggle", opened);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", here); at?.removeEventListener("toggle", opened); };
  }, [isOn]);

  // (on here and on the server: on; the record without the server's half, or the other way round, is put right by turning it on again)
  const waiting = isOn ? state.drops.length : 0;
  // (as soon as something waits in it, it stands open)
  useLayoutEffect(() => { if (waiting && row.current) row.current.open = true; }, [waiting > 0]);

  const run = async (work: () => Promise<"ok" | Failed>, done: Key): Promise<void> => {
    setBusy(true);
    setSaid(null);
    const outcome = await work();
    if (outcome === "ok") await store.sync(roomRemote()).catch(() => undefined);
    if (!alive.current) return;
    setBusy(false);
    setConfirming(null);
    setSaid(outcome === "ok" ? { tone: "done", key: done } : { tone: "error", key: FAILED[outcome] });
    await refresh();
  };

  /** A waiting statement opened, as a file; null when it cannot be. */
  const fileOf = async (drop: Drop): Promise<File | null> => {
    const ahead = opened[drop.id];
    const it = ahead && ahead !== "failed" ? ahead : inbox && (await openWaiting(inbox, drop.id));
    return it ? new File([new Uint8Array(it.file)], nameOf(it.head, it.file)) : null;
  };
  const takeOne = async (drop: Drop): Promise<void> => {
    if (!inbox) return;
    setBusy(true);
    const file = await fileOf(drop);
    if (!alive.current) return;
    setBusy(false);
    if (!file) return void setSaid({ tone: "error", key: "inboxNotOpened" });
    take([{ file, drop: drop.id }]);
  };
  const takeEvery = async (drops: Drop[]): Promise<void> => {
    if (!inbox) return;
    setBusy(true);
    const all: { file: File | null; drop: string }[] = [];
    for (const drop of drops) all.push({ file: await fileOf(drop), drop: drop.id });
    if (alive.current) take(all);
  };

  return (
    <Way class="inbox" at={row} sign={MARK.mail} said={t("inboxTitle")} why={waiting ? t("inboxWaits", { n: waiting }) : t("inboxRow")}>
      <div class="inbox-in">
      {said && <Note tone={said.tone}>{t(said.key)}</Note>}
      {state === null ? <p class="hint" role="status">{t("working")}</p> : !isOn ? (
        <>
          <p class="hint">{t("inboxWhat")}</p>
          <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => void run(() => startInbox(ask, store, true), "inboxTurnedOn")}>{t("inboxTurnOn")}</button>
        </>
      ) : (
        <>
          {state.drops.length > 1 && <button type="button" class="btn btn-primary" disabled={busy} onClick={() => void takeEvery(state.drops)}>{t("inboxImportAll", { n: state.drops.length })}</button>}
          {state.drops.length > 0 && (
            <ul class="list inbox-drops" aria-label={t("inboxWaiting")}>
              {state.drops.map((drop) => {
                const it = opened[drop.id];
                const head = it && it !== "failed" ? it.head : null;
                return <li class="list-item inbox-drop" key={drop.id}>
                  <span class="list-main">{head?.name || t("inboxDropCame", { when: dateText(drop.at) })}</span>
                  <span class="list-sub">
                    {head ? (head.via === "email" ? t("inboxByEmail", { from: head.from ?? "" }) : t("inboxByShortcut")) + " · " : ""}
                    {head?.name ? dateText(drop.at) + " · " : ""}{sizeText(drop.size)}
                    {it === "failed" ? " · " + t("inboxCantOpen") : ""}
                  </span>
                  <span class="inbox-drop-ways">
                    <button type="button" class={state.drops.length > 1 ? "btn btn-quiet btn-small" : "btn btn-primary btn-small"} disabled={busy} onClick={() => void takeOne(drop)}>{t("inboxImport")}</button>
                    <button type="button" class="btn btn-quiet btn-small" disabled={busy} onClick={() => void run(() => deleteDrops(ask, [drop.id]), "inboxDeleted")}>{t("inboxDelete")}</button>
                  </span>
                </li>;
              })}
            </ul>
          )}
          {state.drops.length === 0 && <div class="inbox-none">
            <p class="hint" role="status">{t(looked === "now" ? "inboxLooking" : looked ? "inboxNotYet" : "inboxEmpty")}</p>
            <button type="button" class="btn btn-quiet btn-small" disabled={looked === "now"} onClick={() => void look()}>{t("inboxLook")}</button>
          </div>}
          <CopyField id="inbox-address" label="inboxAddress" value={addressOf(inbox, location.hostname)} />
          <details class="chart-details inbox-shortcut">
            <summary>{t("inboxShortcutTitle")}</summary>
            <ol class="inbox-steps">
              <li>{t("inboxStep1")}</li>
              <li>{t("inboxStep2")}</li>
              <li>
                {t("inboxStep3")}
                <CopyField id="inbox-url" label="inboxUrl" value={`${location.origin}/inbox`} />
              </li>
              <li>{t("inboxStep4")}</li>
              <li>
                {t("inboxStep5")}
                <CopyField id="inbox-header" label="inboxHeader" value={`Bearer ${inbox.token}`} />
              </li>
              <li>{t("inboxStep6")}</li>
            </ol>
          </details>
          <PhoneNotes ask={ask} store={store} busy={busy} show={show} on={state.hears} turn={(on) => void run(() => setHearing(ask, store, on), on ? "heardTurnedOn" : "heardTurnedOff")} changed={() => { setOpened((was) => ({ ...was })); void store.flush().then(() => store.sync(roomRemote())).catch(() => undefined); }} />
          <p class="hint">{t("inboxKeeps")}</p>
          {confirming ? (
            <div class="inbox-confirm" role="group" aria-labelledby="inbox-confirm-said">
              <p id="inbox-confirm-said">{t(confirming === "new" ? "inboxNewSure" : "inboxOffSure")}</p>
              <button type="button" class={`btn btn-small ${confirming === "off" ? "btn-danger" : "btn-primary"}`} disabled={busy}
                onClick={() => void run(() => (confirming === "new" ? startInbox(ask, store, false) : stopInbox(ask, store)), confirming === "new" ? "inboxNewDone" : "inboxTurnedOff")}>
                {t(confirming === "new" ? "inboxNew" : "inboxTurnOff")}
              </button>
              <button type="button" class="btn btn-quiet btn-small" disabled={busy} onClick={() => setConfirming(null)}>{t("inboxCancel")}</button>
            </div>
          ) : (
            <div class="inbox-ways">
              <button type="button" class="btn btn-quiet btn-small" disabled={busy} onClick={() => setConfirming("new")}>{t("inboxNew")}</button>
              <button type="button" class="btn btn-quiet btn-small" disabled={busy} onClick={() => setConfirming("off")}>{t("inboxTurnOff")}</button>
            </div>
          )}
        </>
      )}
      </div>
    </Way>
  );
}
