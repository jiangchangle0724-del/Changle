import { useEffect, useRef, useState } from "preact/hooks";
import type { Failed } from "../../../src/app/devices";
import type { Ask } from "../../../src/app/door";
import { eraseNow } from "../../../src/app/erase";
import type { ExportKind } from "../../../src/app/exports";
import type { OpenVault } from "../../../src/vault/crypto";
import { t, type Key } from "../i18n";
import { Head, Note, useLang } from "./common";
import { ExportButtons, makeExport, Stored } from "./Privacy";
import { openRoom, roomRemote, type Room } from "./room";

const NOT_DONE: Record<Failed, Key> = { offline: "endOffline", busy: "endBusy", server: "endServer" };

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
      <Head back={back}>{t("eraseTitle")}</Head>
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
