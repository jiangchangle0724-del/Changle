// The inbox on the Import screen (assessment 1.33; src/app/inbox.ts): statements sent by email or from the iPhone share
// sheet, waiting to be imported; turning it on, its address, the Shortcut's steps, a new address, turning it off.
import { useEffect, useRef, useState } from "preact/hooks";
import { addressOf, deleteDrops, inboxOf, listDrops, openWaiting, startInbox, stopInbox, type Drop, type Failed } from "../../../src/app/inbox";
import type { DropHead } from "../../../src/core/inbox-seal";
import type { Ask } from "../../../src/app/door";
import type { Store } from "../../../src/vault/sync";
import { t, type Key } from "../i18n";
import { dateText } from "./aside";
import { Note } from "./common";
import { roomRemote } from "./room";

const FAILED: Record<Failed, Key> = { offline: "inboxOffline", locked: "inboxLocked", busy: "busy", server: "inboxServer" };
/** At most so many waiting statements are opened ahead, to show their names and senders. */
const AHEAD = 10;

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

const sizeText = (bytes: number): string => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/**
 * `open`: a waiting statement goes into the import as a chosen file does; once saved, the screen deletes it from the
 * server (Import.tsx). `openAll`: all of them do, together (one that cannot be opened comes without its file). Turning the inbox on or off is synced at once, so that the record of its key reaches the
 * person's other devices.
 */
export function InboxPanel({ ask, store, open, openAll }: { ask: Ask; store: Store; open: (file: File, drop: string) => void; openAll: (all: { file: File | null; drop: string }[]) => void }) {
  const [state, setState] = useState<{ on: boolean; drops: Drop[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "error" | "done"; key: Key } | null>(null);
  const [confirming, setConfirming] = useState<"new" | "off" | null>(null);
  // (each waiting statement opened ahead, so that its name and sender show, and its import needs no second fetch)
  const [opened, setOpened] = useState<Record<string, { head: DropHead; file: Uint8Array } | "failed">>({});
  const alive = useRef(true);
  const inbox = inboxOf(store);

  const refresh = async (): Promise<void> => {
    const listed = await listDrops(ask);
    if (!alive.current) return;
    if (typeof listed === "string") return void setSaid({ tone: "error", key: FAILED[listed] });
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
    return it ? new File([new Uint8Array(it.file)], it.head.name || "statement.pdf", { type: "application/pdf" }) : null;
  };
  const take = async (drop: Drop): Promise<void> => {
    if (!inbox) return;
    setBusy(true);
    const file = await fileOf(drop);
    if (!alive.current) return;
    setBusy(false);
    if (!file) return void setSaid({ tone: "error", key: "inboxNotOpened" });
    open(file, drop.id);
  };
  const takeEvery = async (drops: Drop[]): Promise<void> => {
    if (!inbox) return;
    setBusy(true);
    const all: { file: File | null; drop: string }[] = [];
    for (const drop of drops) all.push({ file: await fileOf(drop), drop: drop.id });
    if (alive.current) openAll(all);
  };

  // (on here and on the server: on; the record without the server's half, or the other way round, is put right by turning it on again)
  const on = state?.on === true && inbox !== null;
  const host = location.hostname;
  return (
    <section class="panel inbox" aria-labelledby="inbox-title">
      <h2 class="sub" id="inbox-title">{t("inboxTitle")}</h2>
      {said && <Note tone={said.tone}>{t(said.key)}</Note>}
      {state === null ? <p class="hint" role="status">{t("working")}</p> : !on ? (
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
                    <button type="button" class={state.drops.length > 1 ? "btn btn-quiet btn-small" : "btn btn-primary btn-small"} disabled={busy} onClick={() => void take(drop)}>{t("inboxImport")}</button>
                    <button type="button" class="btn btn-quiet btn-small" disabled={busy} onClick={() => void run(() => deleteDrops(ask, [drop.id]), "inboxDeleted")}>{t("inboxDelete")}</button>
                  </span>
                </li>;
              })}
            </ul>
          )}
          {state.drops.length === 0 && <p class="hint">{t("inboxEmpty")}</p>}
          <CopyField id="inbox-address" label="inboxAddress" value={addressOf(inbox, host)} />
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
    </section>
  );
}
