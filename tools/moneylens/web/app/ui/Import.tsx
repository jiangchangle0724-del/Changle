import { countUsage } from "./usage";
// Importing a statement (IMP-1 to IMP-6, ACC-2, ACC-3): file first, with its account suggested from its contents.
// What the file leaves open is asked about the data, then the
// preview, which saves nothing; then saving, sealed, and sending it to the server. What each step asks of the readers is
// src/app/importing.ts, and of the vault src/app/ledger.ts. Several statements at once (a month's files, a file with more
// than one account in it, all that waits in the inbox) are a list, and those with nothing to ask go in together with one
// press (Many.tsx, src/app/batch.ts). The screen holds this device's copy of the vault while it is
// shown, as the open vault's screen does (room.ts); when the vault locks, the screen goes, and whatever it read with it.
// Statement text is shown as text only, and none of it is kept anywhere but in the vault (the reviews' obligations).
import { unsorted } from "../../../src/app/sorting";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import { flipped, layoutOf, mayImport, questionsOf, withDateOrder, type Picks, type Question } from "../../../src/app/answers";
import { spentPetals } from "../../../src/app/bloom";
import { currencyOf, finishedDrops, isOpen, isPlain, kindOf, nameOf, ready, readyAgain, savedItem, saveTogether, type Item, type Target } from "../../../src/app/batch";
import type { Answers, Hints, Reading, Refusal, Table } from "../../../src/app/importing";
import { sameLayout } from "../../../src/app/layouts";
import { whose } from "../../../src/app/whose";
import { accounts, bookOf, txns } from "../../../src/app/ledger";
import { preview, save, takes, type Preview } from "../../../src/app/incoming";
import { lineTitle, type Share } from "../../../src/app/overview";
import { duesOf, isPaid } from "../../../src/app/dues";
import { afterSaving, cameIn, type Came } from "../../../src/app/saving";
import { parted } from "./sentence";
import { unconfirmed, type Account, type AccountKind, type CsvLayout, type ParsedStatement, type Txn } from "../../../src/core/model";
import type { Pasted } from "../../../src/core/pasted";
import type { PdfPage } from "../../../src/core/pdftext";
import { keyOf, putRight } from "../../../src/core/shots";
import { repeatsName } from "../../../src/core/tidyname";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { endPdfReader } from "../../../src/web/pdfload";
import { endReader, readIn } from "../../../src/web/readerload";
import { getLang, t, type Key } from "../i18n";
import { amountText, Head, kindText, moneyText, Note, sentences, Title, todayHere, useLang } from "./common";
import { currencyName } from "./rates";
import { StepBar } from "./pickers";
import { Sign, SIGN, Swatch } from "./glyphs";
import { EnterEntry, WayIn } from "./Dashboard";
import { isDemo, openRoom, roomRemote, sampleStatement, sendOn, type Room } from "./room";
import { InboxPanel } from "./Inbox";
import { dayText } from "./meters";
import { CardBill, CardBills } from "./CardBill";
import { Many } from "./Many";
import { MaybeHeld } from "./MaybeHeld";
import { asWorded, heldName, MerchantName, merchantText, wording } from "./MerchantName";
import { LoneFlower } from "./LoneFlower";
import { SavedMark } from "./SavedMark";
import { isPicture, notesOf, pagesRead, readPictures, type Went } from "./pictures";
import { better, type Keys, readPasted, readWhole, type Whole } from "./reading";
import { bringing, type Brought, clipboard, shutOut, takeBrought } from "./brought";
import { MARK } from "./marks";
import { ShotLine, ShotsEntry, ShotsFacts, ShotsReading, ShotsSum } from "./Shots";
import { Statements, StatementsLeft } from "./Statements";
import { isZip, Locked, unzipped } from "./Unzip";
import { deleteDrops } from "../../../src/app/inbox";

export { bringing } from "./brought";

const KINDS: readonly AccountKind[] = ["chequing", "savings", "credit"];
const CURRENCIES = ["CAD", "USD"] as const;

/** Where the screen is. Each step carries what the next needs; nothing of the file is kept anywhere else. */
type Step =
  | { at: "file"; why?: Refusal }
  | { at: "reading"; pdf: boolean }
  /** Pictures of a payment app's bill being read: how far along that is, once there is something to show. */
  | { at: "shots"; now: Went | null }
  /** A zip, or a PDF, that asks for its password (Unzip.tsx). */
  | { at: "locked"; pdf?: boolean; name: string; wrong: boolean; tries: number; give: (password: string | null) => void }
  | { at: "unclear"; text: string; table: Table }
  | { at: "which"; target?: Target; read: Reading & { is: "read" } }
  /** Several at once. `reading`: which of them is being read, while they are. `done`: what of them is in so far. */
  | { at: "many"; items: Item[]; reading?: { n: number; of: number }; done?: Done }
  /** What a file leaves open. A CSV is read again with its layout changed, a PDF with its pages and what was said of them (`pdfSaid`). */
  | { at: "ask"; target: Target; text?: string; layout?: CsvLayout; statement: ParsedStatement; questions: Question[] }
  | { at: "preview"; target: Target; statement: ParsedStatement; layout?: CsvLayout; text?: string; shown: Preview; alsoNew: number[]; without: number[]; keepHeard?: boolean; editing?: boolean; why?: string }
  | { at: "saving" }
  | ({ at: "saved"; sent: Key; why?: string; unread?: Refusal[]; came: Came } & Done);

/** What was saved, from one statement or several: `imports`, the records of it in the vault. */
/** `noted`: the imports whose day to be paid by was all there was to note. */
export type Done = { statements: number; added: number; skipped: number; filled: number; imports: string[]; noted: string[] };

/** What of it was spent, by category, the largest first: in the currency most of it is in. */
function spentOf(came: Came, isSpending: (category: string) => boolean): Share[] {
  const out = came.filter((p) => p.amount < 0 && (p.category === null || isSpending(p.category))).sort((a, b) => a.amount - b.amount);
  return out.filter((p) => p.currency === out[0]!.currency).map(({ category, amount }) => ({ category, amount: -amount }));
}

/** Two savings as one. */
const together = (a: Done, b: Done): Done => ({ statements: a.statements + b.statements, added: a.added + b.added, skipped: a.skipped + b.skipped, filled: a.filled + b.filled, imports: [...a.imports, ...b.imports], noted: [...a.noted, ...b.noted] });
/** What became of what was saved: saving.ts's words for it. */
type Said = { sent: Key; why?: string };
const NOTHING_YET: Done = { statements: 0, added: 0, skipped: 0, filled: 0, imports: [], noted: [] };

const REFUSED: Record<Refusal, Key> = {
  empty: "refusedEmpty",
  "too-big": "refusedTooBig",
  "not-a-statement": "refusedNotStatement",
  "locked-sheet": "refusedLockedSheet",
  archive: "refusedArchive",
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
  "long-scan": "refusedLongScan",
  "no-pdf-reader": "refusedNoPdfReader",
  "no-reader": "refusedNoReader",
  "for-others": "refusedForOthers",
  "not-a-bill": "refusedNotABill",
  "a-receipt": "refusedReceipt",
  "no-payments": "refusedNoPayments",
  "no-picture": "refusedNoPicture",
  "no-picture-reader": "refusedNoPictureReader",
  "nothing-pasted": "refusedNothingPasted",
};

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function Import({ ask, vault, read, back, sort, locked, gone, signedOut }: { ask: Ask; vault: OpenVault; read?: (document: "terms") => void; back: () => void; sort?: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [step, setStep] = useState<Step>({ at: "file" });
  // (how often the steps for having an iPhone write payments down were asked for: they open, down in the inbox's panel)
  const [phoned, setPhoned] = useState(0);
  const alive = useRef(true);
  const pdfSource = useRef<readonly PdfPage[] | null>(null);
  const pdfSaid = useRef<Answers>({});
  /** What opened a PDF with a password, for the next one: in this screen's memory, and gone with it. */
  const opened = useRef<string[]>([]);
  // (the inbox's statement being imported, if it came from there: deleted on the server once saved; Inbox.tsx)
  const fromDrop = useRef<string | null>(null);
  // (several at once: the list as it stands, what of it is in so far, and which of them is open to be looked at)
  const many = useRef<{ items: Item[]; done: Done; said?: Said } | null>(null);
  const [, redraw] = useState(0);
  const looking = useRef<number | null>(null);
  const keys = useRef(0);
  /** Each choice of files is a turn: what an earlier one still reads is let go of. */
  const turn = useRef(0);
  /** How many passwords were given for zips: each one asks anew. */
  const tries = useRef(0);
  /** Puts away what reads pictures, while it does. */
  const stop = useRef<(() => void) | null>(null);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };
  const at = useRef(step.at);
  at.current = step.at;
  /** One has just been saved, and nothing else is to be done about it: the next can be chosen. */
  const through = useRef(false);
  through.current = step.at === "saved" && step.sent !== "savedLocked" && step.sent !== "savedGone";
  /** Going back over the step a look took, by the page itself: what is shown has changed already. */
  const quiet = useRef(false);
  /** The list, and one of it, as the screen last drew them: for the page's history, which asks later. */
  const ways = useRef({ list: (): void => undefined, look: (_key: number): void => undefined });

  // (the cities' lists of shops, by which the lines are told before any is saved: drawn again with them when they come)
  useEffect(() => {
    const again = (): void => redraw((n) => n + 1);
    window.addEventListener("rates", again);
    void import("./later").then(({ placesSoon }) => placesSoon()).catch(() => undefined);
    return () => window.removeEventListener("rates", again);
  }, []);

  // (the bar's own 导入账单, pressed when one has just been saved: the next one is to be chosen)
  useEffect(() => {
    const next = (): void => { if (through.current) setStep({ at: "file" }); };
    addEventListener("again", next);
    return () => removeEventListener("again", next);
  }, []);

  // What was brought to any page (brought.ts) is taken once this one is ready, or as it comes; not while another is in hand.
  const begin = useRef<(what: Brought) => void>(() => undefined), stands = !!room && typeof room === "object", takes = step.at === "file" || through.current;
  useEffect(() => {
    const come = (): void => {
      const what = stands && takes ? takeBrought() : null;
      if (what) begin.current(what);
    };
    shutOut(!takes);
    come();
    addEventListener("brought", come);
    return () => { shutOut(false); removeEventListener("brought", come); };
  }, [stands, takes]);
  // (here on a phone too, where no other page takes anything)
  useEffect(() => bringing(() => undefined), []);

  // One of the list being looked at is a step of the page's history: the phone's Back leads to the list, with all that
  // was read still in it. Any other step is App's or the demo's to follow.
  useEffect(() => {
    const moved = (event: PopStateEvent): void => {
      const next = event.state as { moneylens?: string; moneylensDemo?: string; looking?: number } | null;
      if (!many.current || (next?.moneylens !== "import" && next?.moneylensDemo !== "import")) return;
      event.stopImmediatePropagation();
      if (quiet.current) return void (quiet.current = false);
      if (next.looking === undefined && looking.current !== null) ways.current.list();
      else if (next.looking !== undefined && at.current === "many") ways.current.look(next.looking);
      window.dispatchEvent(new Event("stayed")); // (a page swiped away is put back: motion.ts)
    };
    window.addEventListener("popstate", moved, true);
    return () => window.removeEventListener("popstate", moved, true);
  }, []);

  // What comes next is read from its top, by its heading; back in the list, from the statement that was looked at.
  const was = useRef<{ at: Step["at"]; key: number | null }>({ at: step.at, key: null });
  useLayoutEffect(() => {
    const { at: before, key } = was.current;
    was.current = { at: step.at, key: looking.current };
    if (before === step.at || step.at === "saved" || step.at === "saving" || step.at === "reading") return;
    const row = step.at === "many" && key !== null ? document.querySelector<HTMLElement>(`[data-statement="${key}"]`) : null;
    if (row) return row.focus();
    const heading = document.querySelector<HTMLElement>("main h2");
    if (heading) (heading.tabIndex = -1), heading.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: "instant" });
  }, [step.at]);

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
      stop.current?.();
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

  const hintsFor = (target?: Target): Hints => ({
    ...(target ? { kind: kindOf(target) } : {}),
    currency: target ? currencyOf(target) : "CAD",
    today: today(),
  });

  const suggest = (statement: ParsedStatement, layout?: CsvLayout, crowd?: boolean): Target => {
    const found = whose(store, statement, layout, crowd);
    if (found.to === "existing") return { held: found.account, because: found.because };
    // Generate the default in this page's language, checking translated names for collisions too.
    const account = found.account;
    const kind = account.institution && getLang() === "en" ? kindText(account.kind).toLowerCase() : kindText(account.kind, account.wallet);
    const label = account.currency === "CAD" || account.wallet ? kind : getLang() === "zh" ? `${currencyName(account.currency)}${kind}` : `${account.currency} ${kind}`;
    const base = t("importAutoName", { institution: account.institution ? `${account.institution} ` : "", kind: label, number: account.last4 ? ` ·${account.last4}` : "" });
    let n = account.institution || account.last4 || account.wallet ? 0 : 1;
    let name = `${base}${n ? ` ${n}` : ""}`;
    while (accounts(store).some((held) => held.name.toLocaleLowerCase() === name.toLocaleLowerCase())) name = `${base} ${++n}`;
    return { fresh: { ...account, name }, because: found.because, ...(found.maybe ? { maybe: found.maybe } : {}) };
  };

  /** A file read: what comes next. */
  const went = (target: Target | undefined, reading: Reading): void => {
    if (!alive.current) return;
    // (one of several: what became of it is said in the list, and the others stay)
    if (looking.current !== null && !target && reading.is === "read" && reading.statements.length > 1) return void swap({ reading });
    if (looking.current !== null && (reading.is === "refused" || reading.is === "pdf")) return void swap({ reading: { is: "refused", why: reading.is === "pdf" ? "malformed" : reading.why } });
    if (reading.is === "refused") return setStep({ at: "file", why: reading.why });
    if (reading.is === "unclear") {
      // A known header can rescue even a table that the general reader could not settle.
      const signature = { delimiter: reading.table.delimiter, width: reading.table.width, header: reading.table.names !== null, names: reading.table.names ?? undefined };
      const matches = accounts(store).filter((account) => !account.closed && sameLayout((account as Account & { layout?: unknown }).layout, signature));
      if (!target && matches.length === 1) {
        const held = matches[0]! as Account & { layout: CsvLayout };
        setStep({ at: "reading", pdf: false });
        void choose(new File([reading.text], "statement.csv"), { held, because: "layout" }, held.layout);
        return;
      }
      return setStep({ at: "unclear", text: reading.text, table: reading.table });
    }
    if (reading.is === "pdf") return setStep({ at: "file", why: "malformed" });
    // (more than one account in it: both are in the list. Only one read again for another account is asked which it is)
    if (reading.statements.length > 1) return target ? setStep({ at: "which", target, read: reading }) : void takeAll([{ whole: { reading, ...(pdfSource.current ? { pages: pdfSource.current } : {}) }, ...(fromDrop.current ? { drop: fromDrop.current } : {}) }]);
    void took(reading, reading.statements[0]!, target);
  };

  /** Reuse a uniquely matched account's confirmed layout before asking any questions. */
  const took = async (reading: Reading & { is: "read" }, statement: ParsedStatement, chosen?: Target): Promise<void> => {
    const target = chosen ?? suggest(statement, reading.layout);
    // (an account found by its number or its balance may have been read from another layout, a bank's new export say: its kept layout
    // is used only for a file laid out the same way; otherwise the file is read as itself, and still goes to that account)
    if (!chosen && reading.from === "csv" && reading.text !== undefined && "held" in target && target.held.layout
      && (target.because === "layout" || (reading.layout !== undefined && sameLayout(target.held.layout, reading.layout)))) {
      setStep({ at: "reading", pdf: false });
      return choose(new File([reading.text], "statement.csv"), target, target.held.layout as CsvLayout, statement);
    }
    // (found so, and the file does not say what kind of account it is: read again as that account's kind,
    // since a card's export and a bank account's give money out opposite signs)
    if (!chosen && reading.from === "csv" && reading.text !== undefined && "held" in target && statement.account.kind !== target.held.kind) {
      setStep({ at: "reading", pdf: false });
      return choose(new File([reading.text], "statement.csv"), target, undefined, statement);
    }
    const questions = questionsOf(statement);
    if (questions.length && (reading.from === "pdf" ? pdfSource.current : reading.layout && reading.text !== undefined)) return setStep({ at: "ask", target, text: reading.text, layout: reading.layout, statement, questions });
    show(target, statement, reading.from === "csv" ? reading.layout : undefined, reading.text);
  };

  const show = (target: Target, statement: ParsedStatement, layout?: CsvLayout, text?: string, why?: string): void => {
    const corrected = { ...statement, account: { ...statement.account, currency: currencyOf(target) } };
    // (a new account holds nothing: the preview is made for no account, so that no line is taken for one it already has)
    const shown = preview(store, corrected, "held" in target ? target.held.id : "");
    setStep({ at: "preview", target, why, statement: corrected, layout, text, shown, alsoNew: [], without: [] });
  };

  /** A line read off a picture, put right by the person: the preview is made again with it, on what else they chose. */
  const amend = (now: Step & { at: "preview" }, statement: ParsedStatement): void => {
    const shown = preview(store, statement, "held" in now.target ? now.target.held.id : "");
    // (one of several: the list has it as it is now, if the person goes back to it)
    if (many.current && looking.current !== null) many.current.items = many.current.items.map((item) => (item.key === looking.current && item.at === "found" ? { ...item, statement, shown, read: { ...item.read, statement } } : item));
    setStep({ ...now, why: undefined, statement, shown, alsoNew: now.alsoNew.filter((i) => shown.rows[i]?.status === "likely") });
  };

  /** Pictures of a payment app's bill or of a bank's statement, read on this device; what is on them is then a statement like any other. */
  const takePictures = async (files: readonly File[], here: () => boolean, went: (now: Went) => void): Promise<Whole[]> => {
    stop.current?.();
    const job = readPictures(files, hintsFor(), here, went);
    stop.current = job.stop;
    return (await job.done) ?? [{ reading: { is: "refused", why: "no-picture-reader" } }];
  };

  /** Pictures read while the person looks on; then whatever is on them. `own`: of a scan's pages, what its own words made. */
  const watch = (pictures: readonly File[], own?: Whole): void => {
    const now = ++turn.current, here = (): boolean => alive.current && now === turn.current;
    pdfSource.current = null;
    setStep({ at: "shots", now: null });
    void takePictures(pictures, here, (now) => setStep({ at: "shots", now })).then((read) => {
      if (!here()) return;
      const wholes = own ? better(read, own) : read;
      if (wholes.length > 1) return void takeAll(wholes.map((whole) => ({ whole })));
      pdfSource.current = wholes[0]!.pages ?? null, pdfSaid.current = {};
      went(undefined, wholes[0]!.reading);
    });
  };

  /** What was copied off a bank's own page, read as a file with the same in it is. */
  const paste = async (pasted: Pasted): Promise<void> => {
    const now = ++turn.current;
    many.current = null;
    fromDrop.current = null;
    pdfSource.current = null, pdfSaid.current = {};
    setStep({ at: "reading", pdf: false });
    const whole = await readPasted(pasted, hintsFor(), () => alive.current && now === turn.current);
    if (!whole) return;
    pdfSource.current = whole.pages ?? null;
    went(undefined, whole.reading);
  };
  begin.current = (what) => ("files" in what ? start(what.files) : void paste(what.pasted));

  /** The zips among them opened first, each with the password the person gives for it. Null: the screen has gone on without them. */
  const openZips = async (files: readonly File[]): Promise<File[] | null> => {
    const now = ++turn.current, here = (): boolean => alive.current && now === turn.current;
    setStep({ at: "reading", pdf: false });
    return unzipped(files, here, (name, wrong) => new Promise((give) => setStep({ at: "locked", name, wrong, tries: ++tries.current, give })));
  };
  const startZips = async (files: File[]): Promise<void> => {
    const all = await openZips(files);
    if (all?.length) start(all, true);
    else if (all) setStep({ at: "file" });
  };

  /**
   * What waits in the inbox, as chosen files are: a zip among it opened first, and each file in one still the inbox's
   * own, which goes once all of it is in. A zip the person has no password for now is left where it is.
   */
  const takeWaiting = async (waiting: { file: File | null; drop: string }[]): Promise<void> => {
    many.current = null;
    const all: { file: File | null; drop: string }[] = [];
    for (const { file, drop } of waiting) {
      const own = file && isZip(file) ? await openZips([file]) : [file];
      if (!own) return;
      all.push(...own.map((file) => ({ file, drop })));
    }
    const [one] = all;
    if (!one) return setStep({ at: "file" });
    if (all.length > 1 || !one.file) return takeAll(all);
    fromDrop.current = one.drop;
    setStep({ at: "reading", pdf: false });
    void choose(one.file).catch(() => went(undefined, { is: "refused", why: "malformed" }));
  };

  /** What was chosen, or dropped: one file, several, pictures, zips, or some of each. */
  const start = (files: File[], opened = false): void => {
    many.current = null;
    fromDrop.current = null;
    if (!opened && files.some(isZip)) return void startZips(files);
    const pictures = files.filter(isPicture), rest = files.filter((file) => !isPicture(file));
    if (pictures.length && !rest.length) return watch(pictures);
    if (files.length > 1) return void takeAll([...rest.map((file) => ({ file })), ...(pictures.length ? [{ pictures }] : [])]);
    setStep({ at: "reading", pdf: false });
    void choose(files[0]!).catch(() => went(undefined, { is: "refused", why: "malformed" }));
  };

  /** A PDF's text read again as another kind of account or currency: the same statement of it. */
  const parsePdf = async (pages: readonly PdfPage[], hints: Hints, target: Target, selected: ParsedStatement): Promise<void> => {
    const reading = await pagesRead(pages, { ...hints, ...pdfSaid.current });
    if (!alive.current) return;
    const same = reading.is === "read" ? reading.statements.filter((item) => item.account.last4 === selected.account.last4) : [];
    if (reading.is === "read" && same.length === 1) return void took(reading, same[0]!, target);
    went(target, reading);
  };

  /** How the person is asked for a PDF's password; `then`: what is shown once they have answered. */
  const keysFor = (then: () => void): Keys => {
    let tries = 0;
    return { had: opened.current, ask: (name, wrong) => new Promise((give) => setStep({ at: "locked", pdf: true, name, wrong, tries: ++tries, give: (password) => (then(), give(password)) })) };
  };

  const choose = async (file: File, target?: Target, layout?: CsvLayout, selected?: ParsedStatement): Promise<void> => {
    pdfSource.current = null, pdfSaid.current = {};
    const whole = await readWhole(file, { ...hintsFor(target), ...(layout ? { layout } : {}) }, () => alive.current, () => setStep({ at: "reading", pdf: true }), keysFor(() => setStep({ at: "reading", pdf: true })));
    if (!whole) return;
    // (a scan: its pages are pictures, and are read as those are)
    if (whole.pictures) return watch(whole.pictures, whole);
    pdfSource.current = whole.pages ?? null;
    const { reading } = whole;
    const same = reading.is === "read" && selected ? reading.statements.find((item) => item.account.last4 === selected.account.last4 && item.account.currency === selected.account.currency) : undefined;
    if (reading.is === "read" && same) return void took(reading, same, target);
    went(target, reading);
  };

  // ---- several at once (C80)

  const again = async (text: string, as: { kind: AccountKind; currency: string; layout?: CsvLayout }): Promise<Reading> =>
    (await readWhole(new File([text], "statement.csv"), { ...as, today: today() }, () => alive.current))?.reading ?? { is: "refused", why: "no-reader" };

  /** The list as it stands, shown. */
  const list = (items: Item[], reading?: { n: number; of: number }): void => {
    const { done = NOTHING_YET, said } = many.current ?? {};
    many.current = { items, done, ...(said ? { said } : {}) };
    setStep({ at: "many", items, ...(reading ? { reading } : {}), done });
  };

  /** What one file is in the list: a statement for each account in it, a table to be told of, or why it was not read. */
  const itemsOf = async (whole: Whole, base: { key: number; drop?: string; name?: string }, here: () => boolean): Promise<Item[] | null> => {
    let { reading } = whole;
    if (reading.is === "refused") return [{ ...base, at: "refused", why: reading.why }];
    if (reading.is === "unclear") {
      // (laid out as one account's files are: read as that account's)
      const { text, table } = reading;
      const known = accounts(store).filter((account) => !account.closed && sameLayout((account as Account & { layout?: unknown }).layout, { delimiter: table.delimiter, width: table.width, header: table.names !== null, names: table.names ?? undefined }));
      const held = known.length === 1 ? (known[0]! as Account & { layout: CsvLayout }) : null;
      if (held) reading = await again(text, { kind: held.kind, currency: held.currency, layout: held.layout });
      if (!here()) return null;
      if (reading.is !== "read") return [{ ...base, at: "unclear", text, table }];
    }
    if (reading.is !== "read") return [{ ...base, at: "refused", why: "malformed" }];
    const { from, layout, text } = reading;
    const made: Item[] = [];
    for (const statement of reading.statements) {
      const found = await ready(store, { from, statement, ...(layout ? { layout } : {}), ...(text !== undefined ? { text } : {}), ...(whole.pages ? { pages: whole.pages } : {}) }, suggest, again);
      if (!here()) return null;
      made.push({ ...base, ...(made.length ? { key: ++keys.current } : {}), at: "found", ...found });
    }
    return made;
  };

  /** Each file read in its turn and shown as it comes. */
  const takeAll = async (chosen: { file?: File | null; pictures?: File[]; whole?: Whole; drop?: string }[]): Promise<void> => {
    const now = ++turn.current;
    const here = (): boolean => alive.current && now === turn.current;
    // (a file's name is said in the list, where it could not be read, and is in no record: ledger.ts)
    const places = chosen.map(({ file, pictures, drop }) => ({ key: ++keys.current, ...(drop ? { drop } : {}), ...(file ? { name: file.name } : pictures ? { name: pictures[0]!.name } : {}) }));
    let items: Item[] = places.map((place) => ({ ...place, at: "reading" }));
    many.current = null;
    looking.current = null;
    fromDrop.current = null;
    for (const [n, one] of chosen.entries()) {
      const show = (): void => list(items, { n: n + 1, of: chosen.length });
      show();
      const read = one.file ? await readWhole(one.file, hintsFor(), here, undefined, keysFor(show)) : null;
      if (one.file && !read) return;
      // (pictures can be of several statements; a scan's pages are pictures)
      const pictures = one.pictures ?? read?.pictures, shown = pictures ? await takePictures(pictures, here, () => undefined) : [], wholes = read?.pictures ? better(shown, read) : shown;
      const whole: Whole = one.whole ?? wholes[0] ?? read ?? { reading: { is: "refused", why: "malformed" } };
      const made = here() ? await itemsOf(whole, places[n]!, here) : null;
      if (!made) return;
      for (const more of wholes.slice(1)) {
        const also = await itemsOf(more, { ...places[n]!, key: ++keys.current }, here);
        if (!also) return;
        made.push(...also);
      }
      items = items.flatMap((item) => (item.key === places[n]!.key ? made : [item]));
    }
    // (all of them read: what they say of each other, too)
    items = await readyAgain(store, items, suggest, again);
    if (here()) list(items);
  };

  /** One of the list, opened to be looked at: its question, its columns, or its lines; saved from there, or gone back from. */
  const look = (item: Item, step = true): void => {
    looking.current = item.key;
    if (step) {
      const { state } = history;
      try { history.pushState({ ...state, depth: (Number(state?.depth) || 0) + 1, looking: item.key }, ""); }
      catch { /* (Safari may refuse one too many: "back to the list" is still there) */ }
    }
    pdfSource.current = item.at === "found" ? item.read.pages ?? null : null, pdfSaid.current = {};
    if (item.at === "unclear") return setStep({ at: "unclear", text: item.text, table: item.table });
    if (item.at !== "found") return;
    const { target, statement, layout, shown, questions, read } = item;
    if (questions.length) return setStep({ at: "ask", target, text: read.text, layout, statement, questions });
    setStep({ at: "preview", target, statement, layout, text: read.text, shown, alsoNew: [], without: [] });
  };
  const showList = (): void => {
    looking.current = null;
    list(many.current?.items ?? []);
  };
  /** The page's history off the look's own step, if it still stands on it: nothing more is shown for it. */
  const stepOff = (): void => {
    if ((history.state as { looking?: number } | null)?.looking === undefined) return;
    quiet.current = true;
    history.back();
  };
  const toList = (): void => {
    showList();
    stepOff();
  };
  ways.current = {
    list: showList,
    look: (key) => {
      const item = many.current?.items.find((one) => one.key === key);
      if (item && (item.at === "found" || item.at === "unclear")) look(item, false);
    },
  };

  /** The one being looked at turned out to be something else: that takes its place in the list. */
  const swap = async (whole: Whole): Promise<void> => {
    const items = many.current?.items ?? [], was = items.find((item) => item.key === looking.current);
    if (!was) return toList();
    const made = await itemsOf(whole, { key: was.key, ...(was.drop ? { drop: was.drop } : {}), ...(was.name ? { name: was.name } : {}) }, () => alive.current);
    if (!made) return;
    const now = await readyAgain(store, items.flatMap((item) => (item === was ? made : [item])), suggest, again);
    if (!alive.current) return;
    many.current = { ...many.current!, items: now };
    toList();
  };

  /** The person said which account some of them are of, or that it is a new one: they are made ready for that. */
  const settle = async (of: readonly Item[], into: string): Promise<void> => {
    const keys = new Set(of.map((item) => item.key));
    const items = await readyAgain(store, (many.current?.items ?? []).map((item) => (item.at === "found" && keys.has(item.key) ? { ...item, read: { ...item.read, into } } : item)), suggest, again);
    if (!alive.current) return;
    list(items);
    readOn(`[data-statement="${of[0]!.key}"]`);
  };

  /** All that have nothing to ask, saved together. */
  const keepAll = async (): Promise<void> => {
    setStep({ at: "saving" });
    await mayImport();
    if (!alive.current) return;
    const { items, saved } = await saveTogether(store, many.current?.items ?? [], suggest, again, () => alive.current);
    if (!alive.current) return;
    const counts = new Map(items.flatMap((item) => (item.at === "saved" ? [[item.key, item] as const] : [])));
    await sent(items, saved.map((item) => { const { added, skipped, filled, importId, noted } = counts.get(item.key)!; return { statements: 1, added, skipped, filled, imports: importId ? [importId] : [], noted: noted ? [noted] : [] }; }).reduce(together, NOTHING_YET));
  };

  const changeTarget = async (now: Step & { at: "preview" }, target: Target): Promise<void> => {
    if (pdfSource.current && (kindOf(target) !== kindOf(now.target) || currencyOf(target) !== currencyOf(now.target))) {
      setStep({ at: "reading", pdf: true });
      await parsePdf(pdfSource.current, hintsFor(target), target, now.statement);
    } else if (now.text !== undefined && (kindOf(target) !== kindOf(now.target) || currencyOf(target) !== currencyOf(now.target))) {
      // Changing the kind re-infers CSV signs and balances from its original text.
      setStep({ at: "reading", pdf: false });
      await choose(new File([now.text], "statement.csv"), target, kindOf(target) === kindOf(now.target) ? now.layout : undefined, now.statement);
    } else show(target, now.statement, now.layout, now.text);
  };

  const keep = async (now: Step & { at: "preview" }): Promise<void> => {
    setStep({ at: "saving" });
    await mayImport();
    // (the vault locked, or the person left, while it was asked: the copy is let go of, and nothing is written into it)
    if (!alive.current) return;
    const target = now.target;
    const saved = save(store, now.shown, { account: "held" in target ? target.held.id : { name: target.fresh.name, kind: target.fresh.kind }, alsoNew: now.alsoNew, without: now.without, ...(now.keepHeard ? { keepHeard: true } : {}), ...(now.layout ? { layout: now.layout } : {}) });
    if (!saved.ok && saved.why === "changed-account") return show(suggest(now.statement, now.layout), now.statement, now.layout, now.text, saved.why);
    if (!saved.ok) return setStep({ ...now, why: saved.why });
    const counted: Done = { statements: 1, added: saved.added, skipped: saved.skipped, filled: saved.filled, imports: saved.importId ? [saved.importId] : [], noted: saved.noted ? [saved.noted] : [] };
    // (one of several: it is in, and the rest are made ready for the vault with it in)
    const key = looking.current, items = many.current?.items;
    looking.current = null;
    if (key === null || !items) return sent(null, counted);
    const rest = await readyAgain(store, items.map((item) => (item.key === key ? savedItem(item, saved.account, now.statement, saved) : item)), suggest, again);
    if (alive.current) await sent(rest, counted);
  };

  /** What was just saved here is written on this device and sent; then the screen says what became of it, or goes back to what is left of the list. */
  const sent = async (items: Item[] | null, counted: Done): Promise<void> => {
    // (statements from the inbox, saved: they wait on the server no more; a delete that fails leaves them to their 30 days)
    const drops = items ? finishedDrops(items) : fromDrop.current ? [fromDrop.current] : [];
    if (drops.length) void deleteDrops(ask, drops);
    fromDrop.current = null;
    const all = together(many.current?.done ?? NOTHING_YET, counted);
    if (items) many.current = { items: items.map((item) => (item.drop && drops.includes(item.drop) ? { ...item, drop: undefined } : item)), done: all };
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
    if (kept) for (let n = 0; n < counted.statements; n++) countUsage("import-saved");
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
    // (some of the list is still to be looked at: back to it, unless what was saved is itself in doubt)
    const words: Said = { ...said, ...(isDemo() && said.sent === "savedSent" ? { sent: "demoSaved" as const } : {}) };
    if (many.current) many.current.said = words;
    const well = said.sent === "savedSent" || said.sent === "savedPending" || said.sent === "savedQuota" || said.sent === "savedFull";
    if (items && well && items.some((item) => isOpen(item) || isPlain(item))) return toList();
    told(all, words);
  };

  /** The last word on what was saved, and which files were not read. */
  const told = (all: Done, words: Said): void => {
    const unread = (many.current?.items ?? []).flatMap((item) => (item.at === "refused" ? [item.why] : []));
    setStep({ at: "saved", ...all, ...words, came: cameIn(store, new Set(all.imports)), ...(unread.length ? { unread } : {}) });
    stepOff();
  };

  /** Done with the list: what was saved is said, and what is in the vault already waits in the inbox no more. */
  const finish = (): void => {
    const now = many.current, drops = now ? finishedDrops(now.items) : [];
    if (drops.length) void deleteDrops(ask, drops);
    if (now?.said) told(now.done, now.said);
    else back();
  };

  /** The person's word on something of theirs, kept and sent. */
  const noted = (): void => { redraw((n) => n + 1); void sendOn(store); };

  /** Done, and back where the person came from; a vault that locked or went meanwhile is asked about again. */
  const done = (sent: Key): void => (sent === "savedLocked" ? ends.current.locked() : sent === "savedGone" ? ends.current.gone() : back());

  /** How many more of the list are the new account's that the one being looked at is of: they go where it goes. */
  const follows = (): number => {
    const all = many.current?.items ?? [], own = all.find((item) => item.key === looking.current), name = own?.at === "found" && "fresh" in own.target ? nameOf(own.target) : null;
    return name === null ? 0 : all.filter((item) => item !== own && item.at === "found" && "fresh" in item.target && nameOf(item.target) === name).length;
  };

  /** The way back from a statement being looked at: to the list it is one of, or out. */
  const leave = looking.current === null ? back : toList;

  switch (step.at) {
    case "file":
    case "reading":
      return (
        <Shell back={leave} at={0}>
          {step.at === "file" && step.why && <Note tone="error">{t(REFUSED[step.why])}</Note>}
          {step.at === "reading" ? (
            <p class="hint" role="status">{t(step.pdf ? "importReadingPdf" : "importReading")}</p>
          ) : (
            <>
            <FilePicker again={step.why !== undefined} terms={isDemo() ? undefined : () => read?.("terms")} chosen={start} />
            {step.at === "file" && <Statements store={store} changed={noted} />}
            {step.at === "file" && <section class="panel todo">
              <ShotsEntry chosen={start} />
              <PasteEntry take={begin.current} />
              <EnterEntry store={store} changed={() => void sendOn(store)} row={{ said: t("enterNoStatement"), why: t("enterNoStatementWhy") }} />
              {!isDemo() && <WayIn sign={TELLS} said={t("heardEntry")} why={t("heardEntryWhy")} go={() => setPhoned((n) => n + 1)} />}
            </section>}
            {step.at === "file" && !isDemo() && <InboxPanel ask={ask} store={store} take={(all) => void takeWaiting(all)} show={phoned} />}
            </>
          )}
          {isDemo() && step.at === "file" && <button type="button" class="btn btn-quiet btn-block" onClick={() => {
            setStep({ at: "reading", pdf: false });
            void choose(sampleStatement()).catch(() => went(undefined, { is: "refused", why: "malformed" }));
          }}>{t("demoSample")}</button>}
        </Shell>
      );
    case "locked":
      return (
        <Shell back={back} at={0}>
          <Locked name={step.name} {...(step.pdf ? { pdf: true } : {})} wrong={step.wrong} tries={step.tries} give={step.give} />
        </Shell>
      );
    case "shots":
      return (
        <Shell back={back} at={0}>
          <ShotsReading now={step.now} stop={() => {
            turn.current++;
            stop.current?.();
            setStep({ at: "file" });
          }} />
        </Shell>
      );
    case "many":
      return (
        <Shell back={back} at={1}>
          <Many items={step.items} {...(step.reading ? { reading: step.reading } : {})} done={step.done ?? NOTHING_YET} store={store} refused={REFUSED}
            look={look} settle={(of, into) => void settle(of, into)} keep={() => void keepAll()} finish={finish} other={() => setStep({ at: "file" })} />
        </Shell>
      );
    case "unclear":
      return (
        <Shell back={leave} at={1}>
          <Columns
            table={step.table}
            read={(layout) => {
              const { text } = step;
              setStep({ at: "reading", pdf: false });
              void readIn({ op: "again", text, layout, hints: hintsFor() }).then((again) => {
                if (!alive.current) return;
                // (read as the person said: nothing is left to ask, and the layout they gave is the one kept)
                if (again.is === "read" && again.statements.length === 1) return show(suggest(again.statements[0]!, layout), again.statements[0]!, layout, text);
                went(undefined, again);
              });
            }}
          />
          {looking.current !== null && <button type="button" class="btn btn-quiet btn-block" onClick={toList}>{t("manyBack")}</button>}
        </Shell>
      );
    case "which":
      return (
        <Shell back={leave} at={1}>
          <h2 class="sub">{t("whichTitle")}</h2>
          <p class="hint">{t("whichLead")}</p>
          <ul class="list">
            {step.read.statements.map((statement, i) => (
              <li key={i}>
                <button type="button" class="list-item pick" onClick={() => void took(step.read, statement, step.target)}>
                  <span class="list-main">{statementName(statement)}</span>
                  <span class="list-sub">{t("whichLines", { n: statement.lines.length, from: dayOf(statement.from ?? statement.lines[0]?.posted), to: dayOf(statement.to ?? statement.lines.at(-1)?.posted) })}</span>
                </button>
              </li>
            ))}
          </ul>
        </Shell>
      );
    case "ask":
      return (
        <Shell back={leave} at={1}>
          <Asking
            question={step.questions[0]!}
            statement={step.statement}
            dayFirst={step.layout?.dateStyle === "DMY"}
            answer={(right) => {
              // (one question at a time: "as read" keeps what was read, another answer has the file read again with it)
              const rest = step.questions.slice(1), date = step.questions[0] === "date-order", now = step, pages = pdfSource.current;
              if (!now.layout) pdfSaid.current = { ...pdfSaid.current, ...(date ? { days: right ? "MDY" : "DMY" } : { turned: !right }) };
              if (right) return rest.length ? setStep({ ...step, questions: rest }) : show(step.target, step.statement, step.layout, step.text);
              const layout = now.layout && (date ? withDateOrder(now.layout, now.layout.dateStyle === "DMY" ? "MDY" : "DMY") : (flipped(now.layout) ?? now.layout)), hints = hintsFor(now.target);
              setStep({ at: "reading", pdf: !layout });
              void (layout ? readIn({ op: "again", text: now.text ?? "", layout, hints }) : pagesRead(pages ?? [], { ...hints, ...pdfSaid.current })).then((again) => {
                if (!alive.current) return;
                // (of a PDF with several accounts in it, the one that was asked about)
                const all = again.is === "read" ? again.statements : [], one = all.length === 1 ? all[0] : all.find(({ account, lines }) => account.last4 === now.statement.account.last4 && lines.length === now.statement.lines.length);
                if (!one) return went(now.target, again);
                if (rest.length) return setStep({ ...now, layout, statement: one, questions: rest });
                show(now.target, one, layout, now.text);
              });
            }}
          />
          {looking.current !== null && <button type="button" class="btn btn-quiet btn-block" onClick={toList}>{t("manyBack")}</button>}
        </Shell>
      );
    case "preview":
      return (
        <Shell back={leave} at={1}>
          {step.editing ? <AccountStep
            held={accounts(store).filter((account) => !account.closed && (account.currency === step.statement.account.currency || (step.statement.parser !== "ofx" && !account.wallet)) && account.wallet === step.statement.account.wallet)}
            target={step.target}
            next={(target) => void changeTarget(step, target)}
            cancel={() => setStep({ ...step, editing: false })}
          /> : <PreviewView
            store={store}
            step={step}
            follow={follows()}
            change={() => setStep({ ...step, editing: true })}
            into={(said) => {
              const held = accounts(store).find((account) => account.id === said), { target } = step;
              if (held) void changeTarget(step, { held });
              else if ("fresh" in target) setStep({ ...step, target: { fresh: target.fresh, because: "file" } });
              readOn(".import-destination > p");
            }}
            book={bookOf(store)}
            toggle={(i, list = "alsoNew") => setStep({ ...step, [list]: step[list].includes(i) ? step[list].filter((n) => n !== i) : [...step[list], i] })}
            amend={(statement) => amend(step, statement)}
            leave={(keepHeard) => setStep({ ...step, keepHeard })}
            held={"held" in step.target ? txns(store, step.target.held.id).filter((line) => !unconfirmed(line)) : []}
            keep={() => void keep(step)}
            cancel={leave}
            listed={looking.current !== null}
          />}
        </Shell>
      );
    case "saving":
      return (
        <Shell back={back} at={2}>
          <p class="hint" role="status">
            {t("saving")}
          </p>
        </Shell>
      );
    case "saved": {
      const kept = step.sent !== "savedGone" && step.sent !== "savedNowhere" && step.sent !== "savedUnsure";
      const shown = step.came.slice(0, 5);
      const book = bookOf(store);
      const left = kept && sort ? unsorted(store).length : 0;
      // (what the statements just saved ask for, and by when: the one thing of them that will not wait)
      const bills = kept ? duesOf(store, todayHere()).filter((d) => (!isPaid(d) || d.settled) && (step.imports.includes(d.id) || step.noted.includes(d.id))) : [];
      const spent = kept ? spentOf(step.came, (id) => book.categories.find((c) => c.id === id)?.kind === "expense") : [];
      return (
        <section class="hero">
          <div class={spent.length ? "saved-said has-flower" : "saved-said"}>
            {kept && <SavedMark />}
            <Title>{t(step.sent === "savedGone" || step.sent === "savedNowhere" ? "notSavedTitle" : step.sent === "savedUnsure" ? "unsureTitle" : "savedTitle")}</Title>
            {kept && step.noted.length > 0 && step.filled === 0 && step.added === 0 ? <p class="lead">{parted(t("savedNoted"))}</p> : kept && step.filled > 0 && step.added === 0 ? <p class="lead">{parted(t("savedFilled", { n: step.filled }))}</p> : kept && <p class="lead">{parted(t(step.skipped === 0 ? (step.statements > 1 ? "savedManyNew" : "savedNew") : step.statements > 1 ? "savedMany" : "saved", { n: step.statements, added: step.added, skipped: step.skipped }))}{step.filled > 0 && <> {parted(t("savedFilledToo", { n: step.filled }))}</>}</p>}
            {spent.length > 0 && <LoneFlower class="saved-flower" petals={spentPetals(spent)} />}
          </div>
          {bills.length > 1 ? <CardBills dues={bills} today={todayHere()} />
            : bills[0] && <CardBill store={store} due={bills[0]} today={todayHere()} named changed={() => { redraw((n) => n + 1); void store.flush().catch(() => undefined); }} />}
          {kept && shown.length > 0 && (
            <section class="panel saved-came" aria-labelledby="saved-came">
              <h2 class="sub" id="saved-came">{t("savedCame")}</h2>
              <ul class="saved-parts">
                {shown.map((part) => (
                  <li key={`${part.currency} ${part.category ?? ""}`} class="saved-part">
                    <Swatch category={part.category} />
                    <span class="saved-part-name">{categoryName(book, part.category)}</span>
                    <span class="saved-part-lines">{part.lines === 1 ? t("savedOneLine") : t("savedLines", { n: part.lines })}</span>
                    <span class={part.amount > 0 ? "amount saved-part-amount is-in" : "amount saved-part-amount"}>{moneyText(part.amount, part.currency)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Note tone={(step.sent === "savedSent" || step.sent === "demoSaved") ? "done" : "warn"}>{t(step.sent, { why: step.why ?? "" })}</Note>
          {step.unread && <Note tone="warn">{sentences(t("manyUnread", { n: step.unread.length }), ...[...new Set(step.unread)].map((why) => t(REFUSED[why])))}</Note>}
          {/* (lines left to sort: sorting them is what makes the charts tell the truth, so it is the way on; done is quiet) */}
          {kept && left > 0 && sort ? <>
            <button type="button" class="btn btn-primary btn-block" onClick={sort}>{t("importSortNow", { n: left })}</button>
            <button type="button" class="btn btn-quiet btn-block" onClick={() => done(step.sent)}>{t("importDone")}</button>
          </> : <button type="button" class="btn btn-primary btn-block" onClick={() => done(step.sent)}>
            {t("importDone")}
          </button>}
          {kept && through.current && <StatementsLeft store={store} next={() => setStep({ at: "file" })} changed={noted} />}
        </section>
      );
    }
  }
}

/** A category's name in the page's language, or "not sorted". */
function categoryName(book: ReturnType<typeof bookOf>, id: string | null): string {
  const found = id ? book.categories.find((c) => c.id === id) : undefined;
  return found ? (getLang() === "zh" ? found.zh : found.en) : t("uncategorized");
}

/** Importing's three steps: the file, checking what it holds, saving it. */
const IMPORT_STEPS = ["importStepFile", "importStepCheck", "importStepSave"] as const;

/** The screen's frame: a way back, its title, and, while a statement is on its way in, the step it is at. */
function Shell({ back, at, children }: { back: () => void; at?: 0 | 1 | 2; children: ComponentChildren }) {
  return (
    <section class="hero">
      <Head back={back}>{t("importTitle")}</Head>
      {at !== undefined && <StepBar names={IMPORT_STEPS} at={at} label="importStepsLabel" />}
      {children}
    </section>
  );
}

const statementName = (statement: ParsedStatement): string =>
  [statement.account.kind ? kindText(statement.account.kind, statement.account.wallet) : t("kindUnknown"), statement.account.currency, statement.account.last4 ? `····${statement.account.last4}` : ""].filter(Boolean).join(" · ");

function AccountStep({ held, target, next, cancel }: { held: Account[]; target: Target; next: (target: Target) => void; cancel: () => void }) {
  const [picked, setPicked] = useState<string>("held" in target ? target.held.id : "new");
  const [kind, setKind] = useState<AccountKind>(kindOf(target));
  const [currency, setCurrency] = useState<string>(currencyOf(target));
  const [name, setName] = useState(nameOf(target));
  const fresh = picked === "new", { wallet } = "held" in target ? target.held : target.fresh;
  const named = name.trim() || kindText(kind, wallet);
  return (
    <form
      class="panel import-account-editor"
      onSubmit={(e) => {
        e.preventDefault();
        const account = held.find((a) => a.id === picked);
        next(account ? { held: account } : { fresh: { ...("fresh" in target ? target.fresh : {}), name: named.slice(0, 60), kind, currency } });
      }}
    >
      <fieldset class="choices">
        <legend class="field-label">{t("importWhich")}</legend>
        {held.map((a) => (
          <label class="check" key={a.id}>
            <input type="radio" name="account" checked={picked === a.id} onChange={() => setPicked(a.id)} />
            <span>
              {heldName(a.name)}{!a.wallet && <> · {kindText(a.kind)}</>} · {a.currency}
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
          {/* (a payment app's is what it is, in the currency it says) */}
          {!wallet && <><fieldset class="choices">
            <legend class="field-label">{t("importKind")}</legend>
            {KINDS.map((k) => (
              <label class="check" key={k}>
                <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
                <span>{kindText(k)}</span>
              </label>
            ))}
          </fieldset>
          <fieldset class="choices">
            <legend class="field-label">{t("importCurrency")}</legend>
            {Array.from(new Set([...CURRENCIES, currencyOf(target)])).map((c) => (
              <label class="check" key={c}>
                <input type="radio" name="currency" checked={currency === c} onChange={() => setCurrency(c)} />
                <span>{c}</span>
              </label>
            ))}
          </fieldset></>}
          <div class="field">
            <label class="field-label" for="account-name">
              {t("importName")}
            </label>
            <input id="account-name" value={name} maxLength={60} placeholder={kindText(kind, wallet)} onInput={(e) => setName(e.currentTarget.value)} autoComplete="off" />
            <p class="hint">{t("importNameHint")}</p>
          </div>
        </>
      )}
      <button type="submit" class="btn btn-primary btn-block">
        {t("importApply")}
      </button>
      <button type="button" class="btn btn-quiet btn-block" onClick={cancel}>{t("importKeepTarget")}</button>
    </form>
  );
}

/** The kinds of file read, as the picker names them. */
const KINDS_READ = ["CSV", "Excel", "OFX", "QFX", "PDF"] as const;

/** What was copied off a bank's page, or out of a sheet, on a computer: asked of the clipboard, or brought with the keys. */
function PasteEntry({ take }: { take: (what: Brought) => void }) {
  const [said, say] = useState<Key>("pasteEntryWhy");
  // (a phone's bank app lets nothing be copied: a screenshot is its way)
  if (window.screen.width < 700) return null;
  return <WayIn sign={MARK.paste} said={t("pasteEntry")} why={t(said)} go={() => void clipboard().then((what) => (what === "asked" ? say("pasteKeys") : take(what ?? { pasted: { text: "", html: "" } })))} />;
}

/** The file: chosen, or dropped on any page, or pasted (brought.ts). */
function FilePicker({ chosen, again, terms }: { chosen: (files: File[]) => void; again: boolean; terms?: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div class="panel drop">
      <span class="drop-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M7 3.5h7l4.5 4.5v12.5H7z" />
          <path d="M14 3.5V8h4.5M12.75 11v6M10 14.5l2.75 2.75 2.75-2.75" />
        </svg>
      </span>
      <p class="drop-title">{t(again ? "importDropAgain" : "importDropTitle")}</p>
      <p class="drop-or">{t("importDropOr")}</p>
      <p class="drop-many">{t("importDropMany")}</p>
      <ul class="drop-kinds" aria-label={t("importDropKinds")}>
        {KINDS_READ.map((kind) => (
          <li key={kind}>{kind}</li>
        ))}
      </ul>
      <input
        ref={input}
        id="statement-file"
        class="file"
        type="file"
        multiple
        accept=".csv,.tsv,.xlsx,.xls,.ofx,.qfx,.qbo,.aso,.qif,.pdf,.txt,.zip,text/csv,application/pdf,application/zip,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        onChange={(e) => {
          const files = [...(e.currentTarget.files ?? [])];
          // (the same file can be chosen again after a refusal)
          e.currentTarget.value = "";
          if (files.length) chosen(files);
        }}
      />
      <label class="btn btn-primary btn-block" for="statement-file">
        {t(again ? "importAnother" : "importChooseFile")}
      </label>
      {/* (whose accounts may be imported, said again beside the button that does it: CON-3, CON-6) */}
      {terms && <p class="hint drop-private">
        {t("importWhose")}{" "}
        <button type="button" class="link-btn" onClick={terms}>{t("importWhoseTerms")}</button>
      </p>}
      <p class="hint drop-private">{t("importFileHint")}</p>
      {/* (the hardest step is before this one: finding the bank's own download. No bank is named: every bank is welcome) */}
      <details class="chart-details drop-help">
        <summary>{t("importHelpTitle")}</summary>
        <ol class="drop-help-steps">
          {(["importHelp1", "importHelp2", "importHelp3", "importHelp4"] as const).map((step) => <li key={step}>{t(step)}</li>)}
        </ol>
      </details>
      <details class="chart-details drop-help">
        <summary>{t("importPaperTitle")}</summary>
        <ol class="drop-help-steps">
          {(["importPaper1", "importPaper2", "importPaper3", "importPaper4"] as const).map((step) => <li key={step}>{t(step)}</li>)}
        </ol>
      </details>
      <details class="chart-details drop-help">
        <summary>{t("importAppsTitle")}</summary>
        <ol class="drop-help-steps">
          {(["importApps1", "importApps2", "importApps3", "importApps4"] as const).map((step) => <li key={step}>{t(step)}</li>)}
        </ol>
      </details>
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

/** A day of a statement, in words; nothing where the file has none. */
const dayOf = (day: string | undefined): string => (day ? dayText(day, todayHere()) : "");

/** What a statement brings, said without what it does not: none already here, or nothing else. */
/** A phone that says something: the way to having it write payments down. */
const TELLS = "M6.5 2.5h6a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2ZM8.5 18h2M17.5 9.2a4.6 4.6 0 0 1 0 5.6M20 7a8 8 0 0 1 0 10";

function countsText({ fresh, exact, likely }: { fresh: number; exact: number; likely: number }): string {
  if (exact + likely === 0) return t("previewAllNew", { n: fresh });
  if (fresh + likely === 0) return t("previewAllHeld", { n: exact });
  const zh = getLang() === "zh";
  const parts = ([["previewFresh", fresh], ["previewHeld", exact], ["previewLikely", likely]] as const).filter(([, n]) => n > 0).map(([key, n]) => t(key, { n }));
  return parts.join(zh ? "，" : ", ") + (zh ? "。" : ".");
}

/** One thing the file leaves open, asked with a few of its lines as they were read. */
function Asking({ question, statement, dayFirst, answer }: { question: Question; statement: ParsedStatement; dayFirst: boolean; answer: (right: boolean) => void }) {
  const lines = statement.lines.slice(0, 5);
  return (
    <div class="panel">
      <h2 class="sub">{t(question === "date-order" ? "askDateTitle" : "askSignTitle")}</h2>
      <p class="hint">{t(question === "date-order" ? (dayFirst ? "askDateDay" : "askDateMonth") : "askSign")}</p>
      <ul class="list">
        {lines.map((line, i) => (
          <li class="list-item" key={i}>
            <span class="list-main">
              <span class="amount">{moneyText(line.amount, statement.account.currency)}</span>
              {lineTitle(line)}
            </span>
            <span class="list-sub">{dayOf(line.posted)}</span>
          </li>
        ))}
      </ul>
      <div class="row">
        <button type="button" class="btn btn-primary" onClick={() => answer(true)}>
          {t("askRight")}
        </button>
        <button type="button" class="btn btn-quiet" onClick={() => answer(false)}>
          {t(question === "date-order" ? (dayFirst ? "askDateOtherBack" : "askDateOther") : "askSignWrong")}
        </button>
      </div>
    </div>
  );
}

/** Where the statement goes. The account's name is whole on a line if it fits one, with the quotation marks a new one has. */
/** The answer pressed goes away with its question: reading goes on from what came of it. */
const readOn = (where: string): number => requestAnimationFrame(() => {
  const next = document.querySelector<HTMLElement>(where);
  if (next && next.tabIndex < 0) next.tabIndex = -1;
  next?.focus({ preventScroll: true });
});

/** How each way of finding the account is said beside its name. */
const INTO = { number: "importIntoNumber", layout: "importIntoLayout", balance: "importIntoBalance", lines: "importIntoLines" } as const;

function Into({ said, name }: { said: "importInto" | "importIntoNew" | (typeof INTO)[keyof typeof INTO]; name: string }) {
  const [, before, open, close, after] = /^(.*?)([「“]?)\n([」”]?)(.*)$/.exec(t(said, { name: "\n" }))!;
  return <p>{before}<span class="import-name">{open}{name}{close}</span>{after}</p>;
}

/** Lines of the file nobody could read: how many, and what the first few say, to look them up by. `adds`: the sums agree without them. */
function Unread({ statement: { unread, unreadWords = [] }, adds }: { statement: ParsedStatement; adds: boolean }) {
  return <div class="unread">
    <Note tone={adds ? "plain" : "warn"}>{t(adds ? "previewUnreadAdds" : "previewUnread", { n: unread })}</Note>
    {unreadWords.length > 0 && <ul class="unread-words">{unreadWords.map((words, i) => <li key={i}>{words}</li>)}</ul>}
  </div>;
}

function PreviewView({ store, step, book, toggle, amend, leave, held, keep, cancel, change, into, listed, follow }: {
  store: Store; /** how many of the list go where this one goes (kin.ts) */ follow: number;
  /** which account it is, by its id, or that it is a new one (MaybeHeld.tsx) */ into: (said: string) => void; change: () => void; /** one of several: the way out is back to the list */ listed: boolean; step: Step & { at: "preview" }; book: ReturnType<typeof bookOf>;
  toggle: (i: number, list?: "alsoNew" | "without") => void; amend: (statement: ParsedStatement) => void; /** what the phone wrote down and the statement does not have: kept, or not */ leave: (keep: boolean) => void; /** the account's lines so far */ held: readonly Txn[]; keep: () => void; cancel: () => void;
}) {
  const { shown, statement } = step;
  const currency = statement.account.currency;
  const taken = shown.rows.filter((_, i) => takes(shown, i, step)), taking = taken.length;
  // (read from pictures: said beside each line, and checked against what the app itself says)
  const shots = notesOf.get(statement.lines), bill = shots?.bill, unsure = shots && !bill ? [...shots.where.values()].filter((one) => one.unsure).length : 0, moves = new Set<string | null>(book.categories.filter((c) => c.kind === "transfer").map((c) => c.id));
  const r = shown.reconciliation;
  const own = new Set(book.aliases.map((alias) => alias.name));
  // (what the phone wrote down as it was paid, and the statement tells of now: settle.ts)
  const heard = new Set([...(shown.heard?.by.keys() ?? [])].filter((i) => shown.rows[i]!.status === "fresh")), gone = shown.heard?.gone ?? [];
  const fills = new Map(shown.fills.map((fill) => [fill.id, fill.category]));
  const category = (id: string | null): string => {
    const found = id ? book.categories.find((c) => c.id === id) : undefined;
    return found ? (getLang() === "zh" ? found.zh : found.en) : t("uncategorized");
  };
  return (
    <div class="panel">
      <div class="import-destination">
        <Into said={"fresh" in step.target ? "importIntoNew" : statement.account.wallet ? "importInto" : INTO[step.target.because as keyof typeof INTO] ?? "importInto"} name={nameOf(step.target)} />
        <button type="button" class="btn btn-quiet btn-small" onClick={change}>{t("importOtherAccount")}</button>
        <MaybeHeld target={step.target} say={into} />
        {follow > 0 && <p class="hint">{t("previewFollow", { n: follow })}</p>}
      </div>
      <h2 class="sub">{t("previewTitle")}</h2>
      {statement.from && statement.to && <p class="facts"><span>{t("previewPeriod", { from: dayOf(statement.from), to: dayOf(statement.to) })}</span>
        {statement.account.wallet && <ShotsSum store={store} spent={taken.filter(({ line, classified }) => !(line.amount >= 0 || moves.has(classified.category))).map((row) => row.line)} />}</p>}
      {"held" in step.target && step.target.because !== "number" && step.target.held.last4 && statement.account.last4 && step.target.held.last4 !== statement.account.last4 && (
        <Note tone="warn">{t("previewOtherNumber", { file: statement.account.last4, name: heldName(step.target.held.name), held: step.target.held.last4 })}</Note>
      )}
      {bill ? (
        <ShotsFacts statement={statement} notes={shots!} bill={bill} lines={[...held, ...taken.map((row) => row.line)]} />
      ) : statement.off !== undefined ? (
        <Note tone={statement.off ? "warn" : "done"}>{t(statement.off ? "previewSumsOff" : "previewSums", { amount: amountText(statement.off, currency) })}</Note>
      ) : r.status === "reconciled" ? (
        <Note tone="done">{t("previewReconciled")}</Note>
      ) : r.status === "mismatch" ? (
        <Note tone="warn">{t(shots ? "shotsMismatch" : "previewMismatch", { amount: amountText(Math.abs(r.difference), currency) })}</Note>
      ) : (
        <Note>{t(shots ? "shotsUnchecked" : "previewUnchecked")}</Note>
      )}
      {unsure > 0 && <Note tone="warn">{t("shotsDoubt", { n: unsure })}</Note>}
      {statement.unread > 0 && !bill && <Unread statement={statement} adds={r.status === "reconciled"} />}
      {statement.warnings.includes("pending-left-out") && <p class="hint">{t("previewPending")}</p>}
      {statement.warnings.includes("investment-left-out") && <p class="hint">{t("previewInvestment")}</p>}
      {/* (what a card's statement asks for, to check before it is relied on) */}
      {statement.due && statement.closing !== undefined && statement.closing < 0 && <p class="facts"><span>{t("cardPay", { day: dayText(statement.due, todayHere()), amount: amountText(-statement.closing, currency) })}</span>{statement.least !== undefined && <span>{t("billLeast", { amount: amountText(statement.least, currency) })}</span>}</p>}
      {taking === 0 && shown.fills.length === 0 && shown.due && <Note tone="done">{t("previewDue")}</Note>}
      <p class="hint">{sentences(countsText(shown.counts), ...(taking > 0 && shown.fills.length > 0 ? [t("previewFillsToo", { n: shown.fills.length })] : []))}</p>
      {/* (this file says what kind of merchant each is, which the lines here already did not have) */}
      {taking === 0 && shown.fills.length > 0 && <Note tone="done">{t("previewFills", { n: shown.fills.length })}</Note>}
      {heard.size > 0 && <p class="hint">{t("previewHeard", { n: heard.size })}</p>}
      {gone.length > 0 && <div>
        <p class="hint">{t("previewHeardGone", { n: gone.length })}</p>
        <ul class="list">{gone.slice(0, 5).map((line) => <li class="list-sub facts" key={line.id}><span>{dayOf(line.posted)}</span><span>{asWorded(line.description)}</span><span>{moneyText(line.amount, currency)}</span></li>)}</ul>
        <label class="check"><input type="checkbox" checked={step.keepHeard === true} onChange={(e) => leave(e.currentTarget.checked)} /><span>{t("previewHeardKeep")}</span></label>
      </div>}
      {shots && <p class="hint">{t("shotsTap")}</p>}
      {/* (a year of a payment app's bill is thousands of rows: only those near the screen are laid out) */}
      <ul class={shown.rows.length > 150 ? "list lines is-long" : "list lines"}>
        {/* (under the name it will have among the transactions; the statement's own words after it, where they say more: what stands beside the name alone, where the name is theirs) */}
        {shown.rows.map((row, i) => {
          const said = row.classified.merchant ?? lineTitle(row.line), words = said === row.line.description && row.line.memo ? row.line.memo : wording(row.line), fill = row.held === undefined ? undefined : fills.get(row.held), left = step.without.includes(i);
          return <li class={`list-item line preview-line line-${row.status}${left ? " is-left" : ""}`} key={i}>
            {row.status === "fresh" || fill ? <Swatch category={fill ?? row.classified.category} class="line-key" /> : <Sign d={row.status === "exact" ? SIGN.held : SIGN.maybe} class="line-key" />}
            <span class="list-main">
              <span><MerchantName name={said} own={own} /></span>
            </span>
            <span class={row.line.amount > 0 ? "amount line-amount is-in" : "amount line-amount"}>{moneyText(row.line.amount, currency)}</span>
            {![said, merchantText(said, own)].some((name) => repeatsName(words, name)) && <span class="list-sub line-words">{words}</span>}
            <span class="list-sub facts">
              <span>{dayOf(row.line.posted)}</span>
              <span>{left ? t("shotLeft") : row.status === "fresh" ? category(row.classified.category) : fill ? t("rowFills", { category: category(fill) }) : t(row.status === "exact" ? "rowExact" : "rowLikely")}</span>
              {heard.has(i) && !left && <span>{t("rowHeard")}</span>}
            </span>
            {row.status === "likely" && (
              <label class="check">
                <input type="checkbox" checked={step.alsoNew.includes(i)} onChange={() => toggle(i)} />
                <span>{t("rowAlsoNew")}</span>
              </label>
            )}
            {shots && row.status !== "exact" && <ShotLine line={row.line} at={keyOf(row.line, i)} currency={currency} name={merchantText(said, own)} notes={shots} left={left} leave={() => toggle(i, "without")} put={(to) => {
              const right = putRight({ statement, where: shots.where }, i, to);
              notesOf.set(right.statement.lines, { ...shots, where: right.where });
              amend(right.statement);
            }} />}
          </li>;
        })}
      </ul>
      {step.why && <Note tone="error">{t(step.why === "changed-account" ? "saveChangedAccount" : step.why === "wrong-account" ? "saveWrongAccount" : step.why === "nothing-new" ? "previewNothing" : step.why === "too-big" ? "saveTooBig" : "saveAgain")}</Note>}
      {taking === 0 && shown.fills.length === 0 && !shown.due ? (
        <Note>{t("previewNothing")}</Note>
      ) : (
        <div class="import-go"><button type="button" class="btn btn-primary btn-block" onClick={keep}>
          {taking > 0 ? t("previewSave", { n: taking }) : shown.fills.length > 0 ? t("previewFill", { n: shown.fills.length }) : t("previewDueKeep")}
        </button></div>
      )}
      <button type="button" class="btn btn-quiet btn-block" onClick={cancel}>
        {t(listed ? "manyBack" : "previewCancel")}
      </button>
    </div>
  );
}
