import { useEffect, useRef, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import { eraseExported, eraseNow } from "../../../src/app/erase";
import type { ExportKind } from "../../../src/app/exports";
import type { OpenVault } from "../../../src/vault/crypto";
import { t, type Key } from "../i18n";
import { Head, Note, useLang } from "./common";
import { NOT_DONE } from "./HomeNotices";
import { ExportButtons, makeExport, Stored } from "./Privacy";
import { openRoom, roomRemote, sendOn, type Room } from "./room";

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
  // (the last export there can be is of everything: what other devices sent comes in first. "part": the server could not
  // be asked, and an export has what is on this device)
  const [whole, setWhole] = useState<"asking" | "all" | "part">("asking");
  /** The person knows that there is more than they exported, or that it can't be known: pressed again, it goes. */
  const told = useRef(false);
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
        const synced = await opened.store.sync(roomRemote()).catch(() => null);
        if (alive.current) setWhole(synced?.ok ? "all" : "part");
      } catch {
        // (no copy to export from here: the Privacy page says why)
      }
    })();
    return () => { alive.current = false; held?.release(); };
  }, [open]);
  const exportFile = async (kind: ExportKind): Promise<void> => {
    if (!room) return;
    const came = await makeExport(open, room.store, kind);
    if (!alive.current) return;
    setProblem(came === "failed" ? "privacyExportFailed" : null);
    if (came !== "kept") return;
    told.current = false;
    // the record is written to this device's copy and sent with the rest; whether that works does not matter here
    void sendOn(room.store);
  };

  const word = t("eraseWord");
  const ready = typed.trim().toLowerCase() === word.toLowerCase();

  const submit = async (event: Event): Promise<void> => {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setProblem(null);
    const remote = roomRemote();
    const done = await (told.current ? eraseNow(ask, vault) : eraseExported(ask, open, room?.store ?? null, remote));
    if (!alive.current) return;
    setBusy(false);
    if (done === "ok" || done === "gone") return erased();
    if (done === "signed-out" || remote.signedOut !== null) return signedOut();
    if (done === "another") return elsewhere();
    if (done === "locked" || remote.locked) return setProblem("eraseLocked");
    if (done !== "newer" && done !== "unsure" && done !== "written") return setProblem(NOT_DONE[done]);
    told.current = true;
    setProblem(done === "newer" ? "eraseNewer" : "eraseUnsure");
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
        {whole === "part" && <p class="hint">{t("eraseExportPart")}</p>}
        {whole === "asking" ? <p class="hint" role="status">{t("working")}</p> : <ExportButtons onExport={(kind) => void exportFile(kind)} />}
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
