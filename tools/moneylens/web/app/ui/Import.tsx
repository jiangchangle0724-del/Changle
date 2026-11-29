// Importing a statement (IMP-1 to IMP-6, ACC-2, ACC-3): laid over the open vault. Which account it is for first (the
// readers need its kind and currency), then the file, read on this device; what the file leaves open is asked; then the
// preview, which saves nothing; then saving, sealed, and sending it to the server. What each step asks of the readers is
// src/app/importing.ts, and of the vault src/app/ledger.ts. The screen holds this device's copy of the vault while it is
// shown, as the open vault's screen does (room.ts); when the vault locks, the screen goes, and whatever it read with it.
// Statement text is shown as text only, and none of it is kept anywhere but in the vault (the reviews' obligations).
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import { flipped, layoutOf, mayImport, questionsOf, withDateOrder, type Picks, type Question } from "../../../src/app/answers";
import type { Hints, Reading, Refusal, Table } from "../../../src/app/importing";
import { accounts, bookOf, preview, save, type Preview } from "../../../src/app/ledger";
import { afterSaving } from "../../../src/app/saving";
import type { Account, AccountKind, CsvLayout, ParsedStatement } from "../../../src/core/model";
import { MAX_FILE_BYTES } from "../../../src/core/sniff";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { pdfPages } from "../../../src/web/pdf";
import { endPdfReader, pdfReader } from "../../../src/web/pdfload";
import { endReader, readIn } from "../../../src/web/readerload";
import { getLang, t, type Key } from "../i18n";
import { IconBack, moneyText, Note, Title, useLang } from "./common";
import { isDemo, openRoom, roomRemote, sampleStatement, type Room } from "./room";

const KINDS: readonly AccountKind[] = ["chequing", "savings", "credit"];
const KIND_KEY: Record<AccountKind, Key> = { chequing: "kindChequing", savings: "kindSavings", credit: "kindCredit" };
const CURRENCIES = ["CAD", "USD"] as const;
/** The kind of an account, in words. */
export const kindText = (kind: AccountKind): string => t(KIND_KEY[kind]);

/** The account a file goes into: one the vault holds, or a new one to make. */
type Target = { held: Account & { layout?: unknown } } | { fresh: { name: string; kind: AccountKind; currency: string } };
const kindOf = (target: Target): AccountKind => ("held" in target ? target.held.kind : target.fresh.kind);
const currencyOf = (target: Target): string => ("held" in target ? target.held.currency : target.fresh.currency);
const nameOf = (target: Target): string => ("held" in target ? target.held.name : target.fresh.name);

/** Where the screen is. Each step carries what the next needs; nothing of the file is kept anywhere else. */
type Step =
  | { at: "account" }
  | { at: "file"; target: Target; why?: Refusal }
  | { at: "reading"; target: Target; pdf: boolean }
  | { at: "unclear"; target: Target; text: string; table: Table }
  | { at: "which"; target: Target; read: Reading & { is: "read" } }
  | { at: "ask"; target: Target; text: string; layout: CsvLayout; statement: ParsedStatement; questions: Question[] }
  | { at: "preview"; target: Target; statement: ParsedStatement; layout?: CsvLayout; shown: Preview; alsoNew: number[]; why?: string }
  | { at: "saving"; target: Target }
  | { at: "saved"; added: number; skipped: number; sent: Key; why?: string };

const REFUSED: Record<Refusal, Key> = {
  empty: "refusedEmpty",
  "too-big": "refusedTooBig",
  "not-a-statement": "refusedNotStatement",
  "pdf-not-yet": "refusedMalformed",
  "no-parser": "refusedNoParser",
  "layout-unclear": "refusedUnclear",
  malformed: "refusedMalformed",
  "too-long": "refusedTooLong",
  "no-accounts": "refusedNoAccounts",
  "no-lines": "refusedNoLines",
  "too-slow": "refusedTooSlow",
  locked: "refusedLocked",
  "no-text": "refusedNoText",
  "no-pdf-reader": "refusedNoPdfReader",
  "no-reader": "refusedNoReader",
};

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function Import({ ask, vault, back, locked, gone, signedOut }: { ask: Ask; vault: OpenVault; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [step, setStep] = useState<Step>({ at: "account" });
  const alive = useRef(true);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };

  // This device's copy of the vault, in step with the server first: a line another device brought in is one this file may repeat (ACC-3).
  useEffect(() => {
    alive.current = true;
    let held: Room | null = null;
    void (async () => {
      try {
        const opened = await openRoom(vault);
        if (!alive.current) return void (opened !== "taken" && opened.release());
        if (opened === "taken") return setRoom("taken");
        held = opened;
        const remote = roomRemote();
        await opened.store.sync(remote);
        if (!alive.current) return;
        if (remote.signedOut !== null) return ends.current.signedOut();
        if (remote.locked) return ends.current.locked();
        setRoom(opened);
      } catch {
        // this device's copy cannot be opened or written (a full disk, a browser that refuses): said, not left "working"
        if (alive.current) setRoom("broken");
      }
    })();
    return () => {
      alive.current = false;
      // (a file still being read goes with the screen, and its worker: the vault locked, or the person left)
      endReader();
      endPdfReader();
      held?.release();
    };
  }, [vault]);

  if (room === "taken" || room === "broken")
    return (
      <Shell back={back}>
        <Note tone={room === "taken" ? "warn" : "error"}>{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note>
      </Shell>
    );
  if (room === null)
    return (
      <Shell back={back}>
        <p class="hint" role="status">
          {t("working")}
        </p>
      </Shell>
    );
  const store = room.store;

  const hintsFor = (target: Target): Hints => ({
    kind: kindOf(target),
    currency: currencyOf(target),
    today: today(),
    ...("held" in target && target.held.layout ? { layout: target.held.layout as CsvLayout } : {}),
  });

  /** A file read: what comes next. */
  const went = (target: Target, reading: Reading): void => {
    if (!alive.current) return;
    if (reading.is === "refused") return setStep({ at: "file", target, why: reading.why });
    if (reading.is === "unclear") return setStep({ at: "unclear", target, text: reading.text, table: reading.table });
    if (reading.is === "pdf") return setStep({ at: "file", target, why: "malformed" });
    if (reading.statements.length > 1) return setStep({ at: "which", target, read: reading });
    took(target, reading, reading.statements[0]!);
  };

  /** One statement of a file: asked about, or shown. */
  const took = (target: Target, reading: Reading & { is: "read" }, statement: ParsedStatement): void => {
    const questions = questionsOf(statement);
    if (questions.length && reading.layout && reading.text !== undefined) return setStep({ at: "ask", target, text: reading.text, layout: reading.layout, statement, questions });
    show(target, statement, reading.from === "csv" ? reading.layout : undefined);
  };

  const show = (target: Target, statement: ParsedStatement, layout?: CsvLayout): void => {
    // (a new account holds nothing: the preview is made for no account, so that no line is taken for one it already has)
    const shown = preview(store, statement, "held" in target ? target.held.id : "");
    setStep({ at: "preview", target, statement, ...(layout ? { layout } : {}), shown, alsoNew: [] });
  };

  const choose = async (target: Target, file: File): Promise<void> => {
    // (a file past the readers' limit is refused before a byte of it is read: a video of a few gigabytes would end the page)
    if (file.size > MAX_FILE_BYTES) return went(target, { is: "refused", why: "too-big" });
    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch {
      return went(target, { is: "refused", why: "malformed" });
    }
    if (!alive.current) return;
    const hints = hintsFor(target);
    // (read in the readers' worker, with a clock: a file made to be slow keeps no page from answering; readerload.ts)
    const first = await readIn({ op: "file", bytes, hints });
    if (first.is !== "pdf") return went(target, first);
    if (!alive.current) return;
    setStep({ at: "reading", target, pdf: true });
    let lib;
    try {
      lib = await pdfReader();
    } catch {
      return went(target, { is: "refused", why: "no-pdf-reader" });
    }
    // (the screen went while PDF.js was coming up: the file is not handed to a worker nobody waits for)
    if (!alive.current) return;
    const pages = await pdfPages(lib, bytes);
    if (!pages.ok) {
      // (one that ran past its time may still be busy with the file, and would keep the next one waiting: IMP-4)
      if (pages.error === "too-slow") endPdfReader();
      return went(target, { is: "refused", why: pages.error });
    }
    went(target, await readIn({ op: "pages", pages: pages.pages, hints }));
  };

  const keep = async (now: Step & { at: "preview" }): Promise<void> => {
    setStep({ at: "saving", target: now.target });
    await mayImport();
    // (the vault locked, or the person left, while it was asked: the copy is let go of, and nothing is written into it)
    if (!alive.current) return;
    const target = now.target;
    const saved = save(store, now.shown, { account: "held" in target ? target.held.id : { name: target.fresh.name, kind: target.fresh.kind }, alsoNew: now.alsoNew, ...(now.layout ? { layout: now.layout } : {}) });
    if (!saved.ok) return setStep({ ...now, why: saved.why });
    const counted = { added: saved.added, skipped: saved.skipped };
    // This device's copy may refuse to be written (a full disk, a browser that refuses). Since a copy is on record before
    // it leaves (sync.ts), nothing is sent then either, and the lines are only in this page's memory: the screen says
    // they may not be saved, and how to tell. Only a sync that sent everything says otherwise.
    const remote = roomRemote();
    let kept = true;
    try {
      await store.flush();
    } catch {
      kept = false;
    }
    let synced: Synced | null;
    try {
      synced = await store.sync(remote);
    } catch {
      synced = null;
    }
    if (!alive.current) return;
    if (remote.signedOut !== null) return ends.current.signedOut();
    // (what is said is saving.ts's: tested there, every case)
    const said = afterSaving({ kept, synced, pending: store.status().pending, locked: remote.locked, keeps: room.cache === "ok" });
    setStep({ at: "saved", ...counted, ...said, ...(isDemo() && said.sent === "savedSent" ? { sent: "demoSaved" as const } : {}) });
  };

  /** Done, and back where the person came from; a vault that locked or went meanwhile is asked about again. */
  const done = (sent: Key): void => (sent === "savedLocked" ? ends.current.locked() : sent === "savedGone" ? ends.current.gone() : back());

  switch (step.at) {
    case "account":
      return (
        <Shell back={back}>
          <AccountStep held={accounts(store).filter((a) => !a.closed)} next={(target) => setStep({ at: "file", target })} />
        </Shell>
      );
    case "file":
    case "reading":
      return (
        <Shell back={back}>
          <p class="lead">{t("importInto", { name: nameOf(step.target) })}</p>
          {step.at === "file" && step.why && <Note tone="error">{t(REFUSED[step.why])}</Note>}
          {step.at === "reading" ? (
            <p class="hint" role="status">
              {t(step.pdf ? "importReadingPdf" : "importReading")}
            </p>
          ) : (
            <FilePicker
              again={step.why !== undefined}
              chosen={(file) => {
                const target = step.target;
                setStep({ at: "reading", target, pdf: false });
                void choose(target, file).catch(() => went(target, { is: "refused", why: "malformed" }));
              }}
            />
          )}
          {isDemo() && step.at === "file" && <button type="button" class="btn btn-quiet btn-block" onClick={() => {
            const target = step.target;
            setStep({ at: "reading", target, pdf: false });
            void choose(target, sampleStatement()).catch(() => went(target, { is: "refused", why: "malformed" }));
          }}>{t("demoSample")}</button>}
          {/* (not while a file is being read: a second reading would share its worker, and its clock; the review of the readers' worker, finding 1) */}
          {step.at === "file" && (
            <button type="button" class="link-btn" onClick={() => setStep({ at: "account" })}>
              {t("importOtherAccount")}
            </button>
          )}
        </Shell>
      );
    case "unclear":
      return (
        <Shell back={back}>
          <Columns
            table={step.table}
            read={(layout) => {
              const { target, text } = step;
              setStep({ at: "reading", target, pdf: false });
              void readIn({ op: "again", text, layout, hints: hintsFor(target) }).then((again) => {
                if (!alive.current) return;
                // (read as the person said: nothing is left to ask, and the layout they gave is the one kept)
                if (again.is === "read" && again.statements.length === 1) return show(target, again.statements[0]!, layout);
                went(target, again);
              });
            }}
          />
        </Shell>
      );
    case "which":
      return (
        <Shell back={back}>
          <h2 class="sub">{t("whichTitle")}</h2>
          <p class="hint">{t("whichLead", { name: nameOf(step.target) })}</p>
          <ul class="list">
            {step.read.statements.map((statement, i) => (
              <li key={i}>
                <button type="button" class="list-item pick" onClick={() => took(step.target, step.read, statement)}>
                  <span class="list-main">{statementName(statement)}</span>
                  <span class="list-sub">{t("whichLines", { n: statement.lines.length, from: statement.from ?? statement.lines[0]?.posted ?? "", to: statement.to ?? statement.lines.at(-1)?.posted ?? "" })}</span>
                </button>
              </li>
            ))}
          </ul>
        </Shell>
      );
    case "ask":
      return (
        <Shell back={back}>
          <Asking
            question={step.questions[0]!}
            statement={step.statement}
            answer={(layout) => {
              // (one question at a time: "as read" keeps the layout, an answer changes it and the file is read again with it)
              const rest = step.questions.slice(1);
              if (!layout) return rest.length ? setStep({ ...step, questions: rest }) : show(step.target, step.statement, step.layout);
              const now = step;
              setStep({ at: "reading", target: now.target, pdf: false });
              void readIn({ op: "again", text: now.text, layout, hints: hintsFor(now.target) }).then((again) => {
                if (!alive.current) return;
                if (again.is !== "read" || again.statements.length !== 1) return went(now.target, again);
                if (rest.length) return setStep({ ...now, layout, statement: again.statements[0]!, questions: rest });
                show(now.target, again.statements[0]!, layout);
              });
            }}
            layout={step.layout}
          />
        </Shell>
      );
    case "preview":
      return (
        <Shell back={back}>
          <PreviewView
            step={step}
            book={bookOf(store)}
            toggle={(i) => setStep({ ...step, alsoNew: step.alsoNew.includes(i) ? step.alsoNew.filter((n) => n !== i) : [...step.alsoNew, i] })}
            keep={() => void keep(step)}
            cancel={back}
          />
        </Shell>
      );
    case "saving":
      return (
        <Shell back={back}>
          <p class="hint" role="status">
            {t("saving")}
          </p>
        </Shell>
      );
    case "saved":
      return (
        <section class="hero">
          <Title>{t(step.sent === "savedGone" || step.sent === "savedNowhere" ? "notSavedTitle" : step.sent === "savedUnsure" ? "unsureTitle" : "savedTitle")}</Title>
          {step.sent !== "savedGone" && step.sent !== "savedNowhere" && step.sent !== "savedUnsure" && <p class="lead">{t("saved", { added: step.added, skipped: step.skipped })}</p>}
          <Note tone={(step.sent === "savedSent" || step.sent === "demoSaved") ? "done" : "warn"}>{t(step.sent, { why: step.why ?? "" })}</Note>
          <button type="button" class="btn btn-primary btn-block" onClick={() => done(step.sent)}>
            {t("importDone")}
          </button>
        </section>
      );
  }
}

/** The screen's frame: a way back, and its title. */
function Shell({ back, children }: { back: () => void; children: ComponentChildren }) {
  return (
    <section class="hero">
      <button type="button" class="link-btn back" onClick={back}>
        <IconBack />
        {t("back")}
      </button>
      <Title>{t("importTitle")}</Title>
      {children}
    </section>
  );
}

const statementName = (statement: ParsedStatement): string =>
  [statement.account.kind ? t(KIND_KEY[statement.account.kind]) : t("kindUnknown"), statement.account.currency, statement.account.last4 ? `····${statement.account.last4}` : ""].filter(Boolean).join(" · ");

function AccountStep({ held, next }: { held: Account[]; next: (target: Target) => void }) {
  const [picked, setPicked] = useState<string>(held[0]?.id ?? "new");
  const [kind, setKind] = useState<AccountKind>("chequing");
  const [currency, setCurrency] = useState<string>("CAD");
  const [name, setName] = useState("");
  const fresh = picked === "new";
  const named = name.trim() || t(KIND_KEY[kind]);
  return (
    <form
      class="panel"
      onSubmit={(e) => {
        e.preventDefault();
        const account = held.find((a) => a.id === picked);
        next(account ? { held: account } : { fresh: { name: named.slice(0, 60), kind, currency } });
      }}
    >
      <fieldset class="choices">
        <legend class="field-label">{t("importWhich")}</legend>
        {held.map((a) => (
          <label class="check" key={a.id}>
            <input type="radio" name="account" checked={picked === a.id} onChange={() => setPicked(a.id)} />
            <span>
              {a.name} · {t(KIND_KEY[a.kind])} · {a.currency}
            </span>
          </label>
        ))}
        <label class="check">
          <input type="radio" name="account" checked={fresh} onChange={() => setPicked("new")} />
          <span>{t("importNew")}</span>
        </label>
      </fieldset>
      {fresh && (
        <>
          <fieldset class="choices">
            <legend class="field-label">{t("importKind")}</legend>
            {KINDS.map((k) => (
              <label class="check" key={k}>
                <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
                <span>{t(KIND_KEY[k])}</span>
              </label>
            ))}
          </fieldset>
          <fieldset class="choices">
            <legend class="field-label">{t("importCurrency")}</legend>
            {CURRENCIES.map((c) => (
              <label class="check" key={c}>
                <input type="radio" name="currency" checked={currency === c} onChange={() => setCurrency(c)} />
                <span>{c}</span>
              </label>
            ))}
          </fieldset>
          <div class="field">
            <label class="field-label" for="account-name">
              {t("importName")}
            </label>
            <input id="account-name" value={name} maxLength={60} placeholder={t(KIND_KEY[kind])} onInput={(e) => setName(e.currentTarget.value)} autoComplete="off" />
            <p class="hint">{t("importNameHint")}</p>
          </div>
        </>
      )}
      <button type="submit" class="btn btn-primary btn-block">
        {t("importNext")}
      </button>
    </form>
  );
}

function FilePicker({ chosen, again }: { chosen: (file: File) => void; again: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div class="panel">
      <p class="hint">{t("importFileHint")}</p>
      <input
        ref={input}
        id="statement-file"
        class="file"
        type="file"
        accept=".csv,.ofx,.qfx,.pdf,.txt,text/csv,application/pdf"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          // (the same file can be chosen again after a refusal)
          e.currentTarget.value = "";
          if (file) chosen(file);
        }}
      />
      <label class="btn btn-primary btn-block" for="statement-file">
        {t(again ? "importAnother" : "importChooseFile")}
      </label>
    </div>
  );
}

/** What the person says of a table's columns, when the reader could not tell (`layoutOf`). */
function Columns({ table, read }: { table: Table; read: (layout: CsvLayout) => void }) {
  const [date, setDate] = useState("");
  const [order, setOrder] = useState<Picks["dateStyle"]>("YMD");
  const [description, setDescription] = useState("");
  const [money, setMoney] = useState<"signed" | "split">("signed");
  const [amount, setAmount] = useState("");
  const [out, setOut] = useState<"minus" | "plus">("minus");
  const [outColumn, setOutColumn] = useState("");
  const [inColumn, setInColumn] = useState("");
  const [balance, setBalance] = useState("");
  const [bad, setBad] = useState(false);
  const columns = Array.from({ length: table.width }, (_, c) => ({ c, name: table.names?.[c] || t("columnN", { n: c + 1 }) }));
  const pick = (id: string, label: Key, value: string, set: (v: string) => void, optional = false) => (
    <div class="field">
      <label class="field-label" for={id}>
        {t(label)}
      </label>
      <select id={id} value={value} onChange={(e) => set(e.currentTarget.value)}>
        <option value="">{t(optional ? "columnNone" : "columnPick")}</option>
        {columns.map(({ c, name }) => (
          <option value={String(c)} key={c}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <form
      class="panel"
      onSubmit={(e) => {
        e.preventDefault();
        const n = (v: string): number => (v === "" ? -1 : Number(v));
        const layout = layoutOf(table, {
          date: n(date),
          dateStyle: order,
          description: n(description),
          money: money === "signed" ? { kind: "signed", column: n(amount), out } : { kind: "split", out: n(outColumn), in: n(inColumn) },
          ...(balance !== "" ? { balance: n(balance) } : {}),
        });
        setBad(layout === null);
        if (layout) read(layout);
      }}
    >
      <h2 class="sub">{t("columnsTitle")}</h2>
      <p class="hint">{t("columnsLead")}</p>
      <div class="table-wrap" tabIndex={0} role="region" aria-label={t("columnsSample")}>
        <table class="sample">
          {table.names && (
            <thead>
              <tr>
                {table.names.map((name, c) => (
                  <th key={c}>{name}</th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {table.rows.slice(0, 6).map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pick("column-date", "columnDate", date, setDate)}
      <fieldset class="choices">
        <legend class="field-label">{t("columnDateOrder")}</legend>
        {(["YMD", "MDY", "DMY"] as const).map((o) => (
          <label class="check" key={o}>
            <input type="radio" name="order" checked={order === o} onChange={() => setOrder(o)} />
            <span>{t(o === "YMD" ? "orderYMD" : o === "MDY" ? "orderMDY" : "orderDMY")}</span>
          </label>
        ))}
      </fieldset>
      {pick("column-description", "columnDescription", description, setDescription)}
      <fieldset class="choices">
        <legend class="field-label">{t("columnMoney")}</legend>
        <label class="check">
          <input type="radio" name="money" checked={money === "signed"} onChange={() => setMoney("signed")} />
          <span>{t("moneySigned")}</span>
        </label>
        <label class="check">
          <input type="radio" name="money" checked={money === "split"} onChange={() => setMoney("split")} />
          <span>{t("moneySplit")}</span>
        </label>
      </fieldset>
      {money === "signed" ? (
        <>
          {pick("column-amount", "columnAmount", amount, setAmount)}
          <fieldset class="choices">
            <legend class="field-label">{t("columnSign")}</legend>
            <label class="check">
              <input type="radio" name="out" checked={out === "minus"} onChange={() => setOut("minus")} />
              <span>{t("signOutMinus")}</span>
            </label>
            <label class="check">
              <input type="radio" name="out" checked={out === "plus"} onChange={() => setOut("plus")} />
              <span>{t("signOutPlus")}</span>
            </label>
          </fieldset>
        </>
      ) : (
        <>
          {pick("column-out", "columnOut", outColumn, setOutColumn)}
          {pick("column-in", "columnIn", inColumn, setInColumn)}
        </>
      )}
      {pick("column-balance", "columnBalance", balance, setBalance, true)}
      {bad && <Note tone="error">{t("columnsBad")}</Note>}
      <button type="submit" class="btn btn-primary btn-block">
        {t("columnsRead")}
      </button>
    </form>
  );
}

/** One thing the file leaves open, asked with a few of its lines as they were read. `answer(null)`: as read. */
function Asking({ question, statement, layout, answer }: { question: Question; statement: ParsedStatement; layout: CsvLayout; answer: (layout: CsvLayout | null) => void }) {
  const lines = statement.lines.slice(0, 5);
  const monthFirst = layout.dateStyle !== "DMY";
  return (
    <div class="panel">
      <h2 class="sub">{t(question === "date-order" ? "askDateTitle" : "askSignTitle")}</h2>
      <p class="hint">{t(question === "date-order" ? (monthFirst ? "askDateMonth" : "askDateDay") : "askSign")}</p>
      <ul class="list">
        {lines.map((line, i) => (
          <li class="list-item" key={i}>
            <span class="list-main">
              <span class="amount">{moneyText(line.amount, statement.account.currency)}</span>
              {line.description}
            </span>
            <span class="list-sub">{line.posted}</span>
          </li>
        ))}
      </ul>
      <div class="row">
        <button type="button" class="btn btn-primary" onClick={() => answer(null)}>
          {t("askRight")}
        </button>
        <button
          type="button"
          class="btn btn-quiet"
          onClick={() => answer(question === "date-order" ? withDateOrder(layout, monthFirst ? "DMY" : "MDY") : (flipped(layout) ?? layout))}
        >
          {t(question === "date-order" ? (monthFirst ? "askDateOther" : "askDateOtherBack") : "askSignWrong")}
        </button>
      </div>
    </div>
  );
}

function PreviewView({ step, book, toggle, keep, cancel }: { step: Step & { at: "preview" }; book: ReturnType<typeof bookOf>; toggle: (i: number) => void; keep: () => void; cancel: () => void }) {
  const { shown, statement } = step;
  const currency = statement.account.currency;
  const taking = shown.counts.fresh + step.alsoNew.length;
  const r = shown.reconciliation;
  const category = (id: string | null): string => {
    const found = id ? book.categories.find((c) => c.id === id) : undefined;
    return found ? (getLang() === "zh" ? found.zh : found.en) : t("uncategorized");
  };
  return (
    <div class="panel">
      <h2 class="sub">{t("previewTitle")}</h2>
      <p class="facts">
        <span>{t("importInto", { name: nameOf(step.target) })}</span>
        {statement.from && statement.to && <span>{t("previewPeriod", { from: statement.from, to: statement.to })}</span>}
      </p>
      {"held" in step.target && step.target.held.last4 && statement.account.last4 && step.target.held.last4 !== statement.account.last4 && (
        <Note tone="warn">{t("previewOtherNumber", { file: statement.account.last4, name: step.target.held.name, held: step.target.held.last4 })}</Note>
      )}
      {r.status === "reconciled" ? (
        <Note tone="done">{t("previewReconciled")}</Note>
      ) : r.status === "mismatch" ? (
        <Note tone="warn">{t("previewMismatch", { amount: moneyText(Math.abs(r.difference), currency) })}</Note>
      ) : (
        <Note>{t("previewUnchecked")}</Note>
      )}
      <p class="hint">{t("previewCounts", { fresh: shown.counts.fresh, exact: shown.counts.exact, likely: shown.counts.likely })}</p>
      <ul class="list lines">
        {shown.rows.map((row, i) => (
          <li class={`list-item line line-${row.status}`} key={i}>
            <span class="list-main">
              <span class="amount">{moneyText(row.line.amount, currency)}</span>
              {row.line.description}
            </span>
            <span class="list-sub facts">
              <span>{row.line.posted}</span>
              <span>{row.status === "fresh" ? category(row.classified.category) : t(row.status === "exact" ? "rowExact" : "rowLikely")}</span>
            </span>
            {row.status === "likely" && (
              <label class="check">
                <input type="checkbox" checked={step.alsoNew.includes(i)} onChange={() => toggle(i)} />
                <span>{t("rowAlsoNew")}</span>
              </label>
            )}
          </li>
        ))}
      </ul>
      {step.why && <Note tone="error">{t(step.why === "wrong-account" ? "saveWrongAccount" : step.why === "nothing-new" ? "previewNothing" : step.why === "too-big" ? "saveTooBig" : "saveAgain")}</Note>}
      {taking === 0 ? (
        <Note>{t("previewNothing")}</Note>
      ) : (
        <button type="button" class="btn btn-primary btn-block" onClick={keep}>
          {t("previewSave", { n: taking })}
        </button>
      )}
      <button type="button" class="link-btn" onClick={cancel}>
        {t("previewCancel")}
      </button>
    </div>
  );
}
