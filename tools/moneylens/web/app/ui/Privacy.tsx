import { useEffect, useRef, useState } from "preact/hooks";
import { consents, type Given } from "../../../src/app/consent";
import { askOver, type Ask } from "../../../src/app/door";
import { exportName, settingsJson, transactionsCsv } from "../../../src/app/export";
import { recordExport, type ExportKind } from "../../../src/app/exports";
import { accounts, bookOf, imports, txns } from "../../../src/app/ledger";
import { putImportBack, removeImport } from "../../../src/app/transactions";
import type { ImportRecord, Txn } from "../../../src/core/model";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { DOCUMENTS, TEXTS, partsOf, type Document } from "../legal";
import { dateText, downloadText, Note, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { isDemo, openRoom, roomRemote, type Room } from "./room";

type Undo = { removed: Txn[]; record: ImportRecord };

/**
 * Makes one export file for the person and notes that it was made (src/app/exports.ts), and tells the server, which
 * keeps a line of it in the account's record (SEC-17, card C30): not waited for, and a failure stops nothing. False when
 * the file could not be made (nothing is noted or told then). That the note could not be kept does not stop the file:
 * it is the person's already.
 */
export function makeExport(store: Store, kind: ExportKind): boolean {
  try {
    const today = todayHere();
    downloadText(kind === "transactions" ? transactionsCsv(store, getLang()) : settingsJson(store, today), exportName(kind, today), kind === "transactions" ? "text/csv;charset=utf-8" : "application/json;charset=utf-8");
  } catch {
    return false;
  }
  recordExport(store, kind);
  if (!isDemo()) void askOver()("vault/exported", { what: kind });
  return true;
}

/** The two export buttons, as the Privacy page and the erase screen both have them. */
export function ExportButtons({ onExport }: { onExport: (kind: ExportKind) => void }) {
  useLang();
  return <>
    <button type="button" class="btn btn-quiet" onClick={() => onExport("transactions")}>{t("privacyCsv")}</button>
    <button type="button" class="btn btn-quiet" onClick={() => onExport("settings")}>{t("privacyJson")}</button>
  </>;
}

export function Privacy({ vault, ask, read, back, erase, secrets, locked, gone, signedOut }: { vault: OpenVault; ask?: Ask; read?: (document: Document) => void; back: () => void; erase: () => void; secrets?: (what: "passphrase" | "recovery" | "passkeys") => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  const lang = useLang();
  /** What the account agreed to, and when (CON-4): read once, for the terms and notices (DOC-5). */
  const [given, setGiven] = useState<Given[]>([]);
  useEffect(() => {
    if (!ask || isDemo()) return;
    let over = false;
    void consents(ask).then((said) => !over && said.ok && setGiven(said.given));
    return () => void (over = true);
  }, [ask]);
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [, setVersion] = useState(0);
  const [sync, setSync] = useState<Sync>("working");
  const [confirm, setConfirm] = useState<string | null>(null);
  const [undos, setUndos] = useState<Undo[]>([]);
  const [problem, setProblem] = useState<Key | null>(null);
  const alive = useRef(true);
  const round = useRef(0);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };
  const keep = (store: Store): void => {
    setVersion((v) => v + 1);
    setSync("working");
    const n = ++round.current;
    void (async () => {
      const remote = roomRemote();
      let synced: Synced | null;
      try {
        await store.flush();
        synced = await store.sync(remote);
      } catch {
        synced = null;
      }
      if (!alive.current) return;
      if (remote.signedOut !== null) return ends.current.signedOut();
      if (remote.locked) return ends.current.locked();
      if (synced && !synced.ok && synced.why === "wrong-vault") return ends.current.gone();
      setVersion((v) => v + 1);
      if (n !== round.current) return;
      const pending = store.status().pending;
      setSync(synced === null ? { why: "device" } : pending === 0 ? "done" : synced.ok ? { pending } : synced.why === "offline" ? "offline" : { why: synced.why });
    })();
  };
  useEffect(() => {
    alive.current = true;
    let held: Room | null = null;
    void (async () => {
      try {
        const opened = await openRoom(vault);
        if (!alive.current) return void (opened !== "taken" && opened.release());
        if (opened === "taken") return setRoom("taken");
        held = opened;
        setRoom(opened);
        keep(opened.store);
      } catch {
        if (alive.current) setRoom("broken");
      }
    })();
    return () => { alive.current = false; held?.release(); };
  }, [vault]);
  if (room === "taken" || room === "broken") return <Shell back={back} heading="privacyTitle"><Note tone={room === "taken" ? "warn" : "error"}>{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note></Shell>;
  if (room === null) return <Shell back={back} heading="privacyTitle"><p class="hint" role="status">{t("working")}</p></Shell>;
  const { store } = room;
  const held = accounts(store);
  const lines = txns(store);
  const history = imports(store).sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
  const importCounts = new Map<string, number>();
  for (const line of lines) if (line.importId !== undefined) importCounts.set(line.importId, (importCounts.get(line.importId) ?? 0) + 1);
  const book = bookOf(store);
  const take = (id: string): void => {
    const result = removeImport(store, id);
    if (!result.ok) return setProblem(result.why === "full" ? "privacyFull" : "privacyFailed");
    setProblem(null);
    setConfirm(null);
    setUndos((all) => [...all, result]);
    keep(store);
  };
  const undo = (item: Undo): void => {
    const result = putImportBack(store, item.removed, item.record);
    if (!result.ok) return setProblem(result.why === "full" ? "privacyFull" : "privacyFailed");
    setProblem(null);
    setUndos((all) => all.filter((u) => u !== item));
    keep(store);
  };
  const exportFile = (kind: ExportKind): void => {
    if (!makeExport(store, kind)) return setProblem("privacyExportFailed");
    setProblem(null);
    keep(store); // (the record of this export goes to the server with the rest)
  };
  return <Shell back={back} heading="privacyTitle">
    {!isDemo() && <SyncLine sync={sync} />}
    {!isDemo() && room.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {problem && <Note tone="error">{t(problem)}</Note>}
    <section class="panel privacy-section" aria-labelledby="privacy-stored">
      <h2 class="sub" id="privacy-stored">{t("privacyStored")}</h2>
      <Stored store={store} live />
      {!isDemo() && <p>{t("privacyStorageCopy")}</p>}
    </section>
    <section class="panel privacy-section" aria-labelledby="privacy-export">
      <h2 class="sub" id="privacy-export">{t("privacyExport")}</h2>
      <ExportButtons onExport={exportFile} />
      <p>{t("privacyExportCopy")}</p>
    </section>
    <section class="panel privacy-section" aria-labelledby="privacy-correct">
      <h2 class="sub" id="privacy-correct">{t("privacyCorrect")}</h2>
      <p>{t("privacyCorrectCopy")}</p>
    </section>
    <section class="panel privacy-section" aria-labelledby="privacy-imports">
      <h2 class="sub" id="privacy-imports">{t("privacyImports")}</h2>
      {history.length === 0 && <p class="hint">{t("privacyNoImports")}</p>}
      <ul class="list">{history.map((r) => {
        const n = importCounts.get(r.id) ?? 0;
        return <li class="list-item privacy-import" key={r.id}>
          <span class="list-main">{held.find((a) => a.id === r.account)?.name ?? t("privacyUnknownAccount")}</span>
          <span class="list-sub">{r.from && r.to ? t("privacyPeriod", { from: r.from, to: r.to }) : dateText(Date.parse(r.at))}</span>
          <span class="list-sub">{t("privacyLines", { n })}</span>
          {confirm === r.id ? <div class="privacy-section">
            <p role="status">{t("privacyConfirm", { n })}</p>
            <div class="row"><button type="button" class="btn btn-danger" onClick={() => take(r.id)}>{t("privacyDeleteConfirm")}</button><button type="button" class="btn btn-quiet" onClick={() => setConfirm(null)}>{t("privacyKeep")}</button></div>
          </div> : <button type="button" class="btn btn-quiet" onClick={() => setConfirm(r.id)}>{t("privacyDelete")}</button>}
        </li>;
      })}</ul>
      {undos.map((u) => <div class="privacy-section" key={u.record.id}><Note>{t("privacyRemoved", { n: u.removed.length })}</Note><button type="button" class="btn btn-quiet" onClick={() => undo(u)}>{t("privacyUndo")}</button></div>)}
    </section>
    <section class="panel privacy-section" aria-labelledby="privacy-ai">
      <h2 class="sub" id="privacy-ai">{t("privacyAiTitle")}</h2>
      <p>{t("privacyAiCopy")}</p>
    </section>
    {!isDemo() && secrets && <section class="panel privacy-section" aria-labelledby="privacy-secrets">
      <h2 class="sub" id="privacy-secrets">{t("privacySecrets")}</h2>
      <p>{t("privacySecretsCopy")}</p>
      <div class="row">
        <button type="button" class="btn btn-quiet" onClick={() => secrets("passphrase")}>{t("secretsPassphraseTitle")}</button>
        <button type="button" class="btn btn-quiet" onClick={() => secrets("recovery")}>{t("secretsCodeTitle")}</button>
        <button type="button" class="btn btn-quiet" onClick={() => secrets("passkeys")}>{t("passkeysTitle")}</button>
      </div>
    </section>}
    {read && <section class="panel privacy-section" aria-labelledby="privacy-legal">
      <h2 class="sub" id="privacy-legal">{t("privacyLegal")}</h2>
      <p>{t("privacyLegalCopy")}</p>
      <ul class="list">
        {DOCUMENTS.map((document) => {
          const agreed = given.find((one) => one.item === document);
          return <li class="list-item" key={document}>
            <span class="list-main">{partsOf(TEXTS[document][lang]).title}</span>
            {agreed && <span class="list-sub">{t("privacyAgreed", { date: dateText(agreed.at), v: agreed.version })}</span>}
            <button type="button" class="btn btn-quiet btn-small" onClick={() => read(document)}>{t("privacyRead")}</button>
          </li>;
        })}
      </ul>
    </section>}
    {!isDemo() && <section class="panel privacy-section" aria-labelledby="privacy-erase">
      <h2 class="sub" id="privacy-erase">{t("privacyErase")}</h2>
      <button type="button" class="btn btn-danger" onClick={erase}>{t("privacyEraseLink")}</button>
      <p>{t("privacyEraseCopy")}</p>
    </section>}
  </Shell>;
}

/**
 * What the vault holds, counted: accounts, transactions (and of them, those entered by hand), imports, rules and
 * names. On this page; and on the erasing screen, as what goes. `live`: said again when it changes (an import taken
 * out, here).
 */
export function Stored({ store, live = false }: { store: Store; live?: boolean }) {
  const lines = txns(store);
  const book = bookOf(store);
  const counted = [
    ["privacyAccounts", accounts(store).length],
    ["privacyTransactions", lines.length],
    ["privacyManual", lines.filter((l) => l.importId === undefined).length],
    ["privacyImports", imports(store).length],
    ["privacyRules", book.rules.length],
    ["privacyAliases", book.aliases.length],
  ] as const;
  return (
    <dl class="privacy-counts" aria-live={live ? "polite" : undefined}>
      {counted.map(([key, n]) => (
        <div key={key}>
          <dt>{t(key)}</dt>
          <dd>{n}</dd>
        </div>
      ))}
    </dl>
  );
}
