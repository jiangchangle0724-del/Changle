import { SurveyPrivacy } from "./Survey";
import { Research } from "./Research";
import { dropContributions } from "../../../src/app/research";
import { countUsage } from "./usage";
import { useEffect, useRef, useState } from "preact/hooks";
import { consents, type Given } from "../../../src/app/consent";
import { askOver, type Ask } from "../../../src/app/door";
import { exportName, settingsJson, transactionsCsv } from "../../../src/app/export";
import { noteExport } from "../../../src/app/erase";
import { recordExport, type ExportKind } from "../../../src/app/exports";
import { accounts, bookOf, imports, txns } from "../../../src/app/ledger";
import { putImportBack, removeImport } from "../../../src/app/transactions";
import type { ImportRecord, Txn } from "../../../src/core/model";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { DOCUMENTS, TEXTS, partsOf, type Document } from "../legal";
import { dateText, giveFile, IconBin } from "./aside";
import { Note, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { WayIn } from "./Dashboard";
import { MARK } from "./glyphs";
import { heldName } from "./MerchantName";
import { spanText } from "./span";
import { isDemo, openRoom, renewing, roomRemote, type Room } from "./room";

type Undo = { removed: Txn[]; record: ImportRecord };
/** How many imports the page lists before it is asked for the rest. */
const FEW = 6;

/**
 * Makes one export file for the person and, once they have it, notes that it was made (src/app/exports.ts), and tells the
 * server, which keeps a line of it in the account's record (SEC-17, card C30): not waited for, and a failure stops nothing.
 * "put-away": they let go of it again (`giveFile`); "failed": it could not be made. Nothing is noted or told then. That the
 * note could not be kept does not stop the file: it is the person's already. What it holds is remembered while the vault is
 * open (src/app/erase.ts).
 */
export async function makeExport(vault: OpenVault, store: Store, kind: ExportKind): Promise<"kept" | "put-away" | "failed"> {
  try {
    const today = todayHere(), remember = noteExport(vault, store, kind);
    if (!(await giveFile(kind === "transactions" ? transactionsCsv(store, getLang()) : settingsJson(store, today), exportName(kind, today), kind === "transactions" ? "text/csv;charset=utf-8" : "application/json;charset=utf-8"))) return "put-away";
    remember();
  } catch {
    return "failed";
  }
  countUsage("export-done");
  recordExport(store, kind);
  if (!isDemo()) void askOver()("vault/exported", { what: kind });
  return "kept";
}

/** The two export buttons, as the Privacy page and the erase screen both have them. */
export function ExportButtons({ onExport }: { onExport: (kind: ExportKind) => void }) {
  useLang();
  return <>
    <button type="button" class="btn btn-quiet" onClick={() => onExport("transactions")}>{t("privacyCsv")}</button>
    <button type="button" class="btn btn-quiet" onClick={() => onExport("settings")}>{t("privacyJson")}</button>
  </>;
}

export function Privacy({ vault, ask, survey, read, back, erase, locked, gone, signedOut }: { vault: OpenVault; ask?: Ask; survey?: () => void; read?: (document: Document) => void; back: () => void; erase: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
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
  const [allImports, setAllImports] = useState(false);
  const [undos, setUndos] = useState<Undo[]>([]);
  const [problem, setProblem] = useState<Key | null>(null);
  const [needsRecovery, setNeedsRecovery] = useState(false);
  const [choice, setChoice] = useState<"put" | "export" | "take" | null>(null);
  const [recoverBusy, setRecoverBusy] = useState(false);
  const resolving = useRef(false);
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
      if (synced && !synced.ok && synced.why === "server-older") setNeedsRecovery(true);
      setSync(synced === null ? { why: "device" } : !synced.ok ? synced.why === "offline" ? "offline" : { why: synced.why } : pending === 0 ? "done" : { pending });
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
  const resolve = async (takeServer: boolean): Promise<void> => {
    if (resolving.current) return;
    resolving.current = true;
    setRecoverBusy(true);
    setProblem(null);
    ++round.current;
    const remote = roomRemote();
    dropContributions(store); // (what the home was still sending would note itself in the records as they are after this)
    try {
      const result = await renewing(takeServer ? store.useServer(remote) : store.putBack(remote));
      if (!alive.current) return;
      if (takeServer) setUndos([]);
      if (remote.signedOut !== null) return ends.current.signedOut();
      if (remote.locked) return ends.current.locked();
      if (!result.ok && result.why === "wrong-vault") return ends.current.gone();
      // 重新打开也运行账本的关系校验，并丢掉旧屏幕的撤销状态。 Reopening reconciles relationships and drops stale undo state.
      if (result.ok) return location.reload();
      setSync(result.why === "offline" ? "offline" : { why: result.why });
      setChoice(null);
    } catch {
      if (alive.current) setSync({ why: "device" });
    } finally {
      resolving.current = false;
      if (alive.current) { setRecoverBusy(false); setVersion((v) => v + 1); }
    }
  };
  const held = accounts(store);
  const lines = txns(store);
  const history = imports(store).sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
  const importCounts = new Map<string, number>();
  for (const line of lines) if (line.importId !== undefined) importCounts.set(line.importId, (importCounts.get(line.importId) ?? 0) + 1);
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
  const exportFile = async (kind: ExportKind): Promise<void> => {
    const came = await makeExport(vault, store, kind);
    if (!alive.current) return;
    setProblem(came === "failed" ? "privacyExportFailed" : null);
    if (came !== "kept") return;
    if (needsRecovery) {
      // 提供导出不能默默选择恢复或写回账本。 Offering an export must not implicitly choose recovery or push records.
      void store.flush().catch(() => alive.current && setProblem("syncWhyDevice"));
      setVersion((v) => v + 1);
    } else keep(store); // (the record of this export goes to the server with the rest)
  };
  return <Shell back={recoverBusy ? () => undefined : back} heading="privacyTitle">
    {!isDemo() && <SyncLine sync={recoverBusy ? "working" : sync} recovery />}
    {!isDemo() && room.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {problem && <Note tone="error">{t(problem)}</Note>}
    {needsRecovery && <section class="panel privacy-section" aria-labelledby="sync-recovery">
      <h2 class="sub" id="sync-recovery">{t("syncResolve")}</h2>
      <div class="privacy-section" inert={recoverBusy}>
        <p>{t("syncPutCopy")}</p>
        <button type="button" class="btn btn-primary" onClick={() => setChoice("put")}>{t("syncPut")}</button>
        <p>{t("syncTakeCopy")}</p>
        <button type="button" class="btn btn-quiet" onClick={() => setChoice("export")}>{t("syncTake")}</button>
        {choice === "export" && <div class="privacy-section">
          <p>{t("syncExportFirst")}</p>
          <ExportButtons onExport={(kind) => void exportFile(kind)} />
          <button type="button" class="btn btn-quiet" onClick={() => setChoice("take")}>{t("syncExportOffered")}</button>
        </div>}
        {(choice === "put" || choice === "take") && <div class="privacy-section">
          <p role="status">{t(choice === "put" ? "syncPutConfirm" : "syncTakeConfirm")}</p>
          <div class="row">
            <button type="button" class={choice === "take" ? "btn btn-danger" : "btn btn-primary"} onClick={() => void resolve(choice === "take")}>{t(choice === "put" ? "syncPutYes" : "syncTakeYes")}</button>
            <button type="button" class="btn btn-quiet" onClick={() => setChoice(null)}>{t("syncCancel")}</button>
          </div>
        </div>}
      </div>
    </section>}
    <section class="panel privacy-section" aria-labelledby="privacy-stored" inert={recoverBusy}>
      <h2 class="sub" id="privacy-stored">{t("privacyStored")}</h2>
      <Stored store={store} live />
      {!isDemo() && <p>{t("privacyStorageCopy")}</p>}
    </section>
    <section class="panel privacy-section" aria-labelledby="privacy-export" inert={recoverBusy}>
      <h2 class="sub" id="privacy-export">{t("privacyExport")}</h2>
      <ExportButtons onExport={(kind) => void exportFile(kind)} />
      <p>{t("privacyExportCopy")}</p>
    </section>
    {/* (what the person chose to share stands before the long list of imports) */}
    {ask && !isDemo() && <div inert={recoverBusy}><Research ask={ask} store={store} signedOut={signedOut} /></div>}
    {ask && !isDemo() && <SurveyPrivacy ask={ask} signedOut={signedOut} edit={survey} />}
    <section class="panel privacy-section" aria-labelledby="privacy-imports" inert={recoverBusy}>
      <h2 class="sub" id="privacy-imports">{t("privacyImports")}</h2>
      {history.length === 0 && <p class="hint">{t("privacyNoImports")}</p>}
      {/* (each import on two lines, its bin at the row's end; the latest few, and the rest when asked for) */}
      <ul class="list">{(allImports ? history : history.slice(0, FEW)).map((r) => {
        const n = importCounts.get(r.id) ?? 0;
        return <li class="list-item privacy-import" key={r.id}>
          <span class="list-main">{heldName(held.find((a) => a.id === r.account)?.name ?? t("privacyUnknownAccount"))}</span>
          <span class="list-sub">{r.from && r.to ? spanText(r) : dateText(Date.parse(r.at))}{"\u00a0· "}<span>{t("privacyLines", { n })}</span></span>
          {confirm === r.id ? <div class="privacy-section">
            <p role="status">{t("privacyConfirm", { n })}</p>
            <div class="row"><button type="button" class="btn btn-danger" onClick={() => take(r.id)}>{t("privacyDeleteConfirm")}</button><button type="button" class="btn btn-quiet" onClick={() => setConfirm(null)}>{t("privacyKeep")}</button></div>
          </div> : <button type="button" class="privacy-import-delete" aria-label={t("privacyDelete")} title={t("privacyDelete")} onClick={() => setConfirm(r.id)}><IconBin /></button>}
        </li>;
      })}</ul>
      {!allImports && history.length > FEW && <button type="button" class="btn btn-quiet" onClick={() => setAllImports(true)}>{t("privacyAllImports", { n: history.length })}</button>}
      {undos.map((u) => <div class="privacy-section" key={u.record.id}><Note>{t("privacyRemoved", { n: u.removed.length })}</Note><button type="button" class="btn btn-quiet" onClick={() => undo(u)}>{t("privacyUndo")}</button></div>)}
    </section>
    <section class="panel privacy-section" aria-labelledby="privacy-correct" inert={recoverBusy}>
      <h2 class="sub" id="privacy-correct">{t("privacyCorrect")}</h2>
      <p>{t("privacyCorrectCopy")}</p>
    </section>
    <section class="panel privacy-section" aria-labelledby="privacy-ai" inert={recoverBusy}>
      <h2 class="sub" id="privacy-ai">{t("privacyAiTitle")}</h2>
      <p>{t("privacyAiCopy")}</p>
    </section>
    {read && <section class="panel privacy-section" aria-labelledby="privacy-legal" inert={recoverBusy}>
      <h2 class="sub" id="privacy-legal">{t("privacyLegal")}</h2>
      <p>{t("privacyLegalCopy")}</p>
      <div class="ways">
        {DOCUMENTS.map((document) => {
          const agreed = given.find((one) => one.item === document);
          return <WayIn key={document} sign={MARK.agreed} said={partsOf(TEXTS[document][lang]).title} why={agreed ? t("privacyAgreed", { date: dateText(agreed.at), v: agreed.version }) : t("privacyRead")} go={() => read(document)} />;
        })}
      </div>
    </section>}
    {!isDemo() && <section class="panel privacy-section" aria-labelledby="privacy-erase" inert={recoverBusy}>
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
