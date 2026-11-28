// The transactions screen (流水), laid over the open vault: the vault's transactions, newest first, searched; each with
// its category and where that came from (CLS-2); a category chosen for one with one press (CLS-1), and given back to
// the rules; a rule made from one, shown first for what it would change, and taken back (UX-6); a note. What it does
// to the vault is src/app/transactions.ts, tested there; the words a file brought are written as text only.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { accounts, bookOf } from "../../../src/app/ledger";
import { choose, listed, makeRule, noteOn, NOTE_MAX, offerRule, PHRASE_MAX, ruleWords, takeBack, type Offer, type Shown } from "../../../src/app/transactions";
import type { Classified, Rule } from "../../../src/core/classify";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { HttpRemote } from "../../../src/web/remote";
import { getLang, t, type Key } from "../i18n";
import { IconBack, moneyText, Note, Title, useLang } from "./common";
import { kindText } from "./Import";
import { openRoom, type Room } from "./room";

/** How many lines are drawn at first, and added at each "more". */
const PAGE = 100;

const SOURCE: Record<Classified["source"], Key> = { user: "sourceUser", pair: "sourcePair", rule: "sourceRule", alias: "sourceAlias", dictionary: "sourceDictionary", ai: "sourceAi", none: "sourceNone" };

type Sync = "working" | "done" | "offline" | { pending: number } | { why: string };
/** What the person can take back: the last category chosen, or the last rule made. */
type Undo = { kind: "choice"; id: string; was: string | null; now: string | null } | { kind: "rule"; rule: Rule; changed: number };

export function Ledger({ vault, account, back, locked, gone, signedOut }: { vault: OpenVault; account: string | null; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [, setVersion] = useState(0);
  const [filter, setFilter] = useState<string>(account ?? "");
  const [search, setSearch] = useState("");
  const [most, setMost] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const [sync, setSync] = useState<Sync>("working");
  const [undo, setUndo] = useState<Undo | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const alive = useRef(true);
  const round = useRef(0);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };

  /** Keeps what changed on this device and sends it; and redraws, since a sync may bring lines from another device. */
  const keep = (store: Store): void => {
    setVersion((v) => v + 1);
    setSync("working");
    const n = ++round.current;
    void (async () => {
      const remote = new HttpRemote();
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

  // This device's copy of the vault, in step with the server first (another device may have brought lines in).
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
    return () => {
      alive.current = false;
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
  const book = bookOf(store);
  const held = accounts(store);
  const shown = listed(store, { ...(filter ? { account: filter } : {}), search, most });
  const categoryText = (id: string | null): string => {
    const found = id ? book.categories.find((c) => c.id === id) : undefined;
    return found ? (getLang() === "zh" ? found.zh : found.en) : t("uncategorized");
  };
  const did = (outcome: { ok: true } | { ok: false; why: string }): boolean => {
    setFailed(outcome.ok ? null : outcome.why);
    if (outcome.ok) keep(store);
    return outcome.ok;
  };

  // the lines, by month
  const months: { month: string; rows: Shown[] }[] = [];
  for (const row of shown.rows) {
    const month = row.txn.posted.slice(0, 7);
    if (months.at(-1)?.month !== month) months.push({ month, rows: [] });
    months.at(-1)!.rows.push(row);
  }

  return (
    <Shell back={back}>
      <SyncLine sync={sync} />
      {room.cache === "none" && <Note>{t("cacheNone")}</Note>}
      <div class="field">
        <label class="field-label" for="ledger-account">
          {t("ledgerAccount")}
        </label>
        <select id="ledger-account" value={filter} onChange={(e) => (setFilter((e.currentTarget as HTMLSelectElement).value), setMost(PAGE), setOpen(null))}>
          <option value="">{t("ledgerAll")}</option>
          {held.map((a) => (
            <option value={a.id} key={a.id}>
              {a.name} · {kindText(a.kind)}
              {a.closed ? ` · ${t("ledgerClosed")}` : ""}
            </option>
          ))}
        </select>
      </div>
      <div class="field">
        <label class="field-label" for="ledger-search">
          {t("ledgerSearch")}
        </label>
        <input id="ledger-search" type="search" value={search} maxLength={100} autoComplete="off" onInput={(e) => (setSearch((e.currentTarget as HTMLInputElement).value), setMost(PAGE))} aria-describedby="ledger-count" />
      </div>
      <p class="hint" id="ledger-count" role="status">
        {shown.total === 0 ? t(search ? "ledgerNoMatch" : "ledgerNone") : t("ledgerCount", { n: shown.total })}
      </p>
      {failed && <Note tone="error">{t("ledgerFailed", { why: failed })}</Note>}
      {undo && (
        <div class="row">
          <Note tone="done">{undo.kind === "choice" ? t("ledgerChosen", { category: categoryText(undo.now) }) : t("ledgerRuleMade", { n: undo.changed })}</Note>
          <button
            type="button"
            class="btn btn-quiet btn-small"
            onClick={() => {
              if (did(undo.kind === "choice" ? choose(store, undo.id, undo.was) : takeBack(store, undo.rule.id))) setUndo(null);
            }}
          >
            {t("ledgerUndo")}
          </button>
        </div>
      )}
      {months.map(({ month, rows }) => (
        <section class="month" key={month} aria-labelledby={`month-${month}`}>
          <h2 class="sub" id={`month-${month}`}>
            {month}
          </h2>
          <ul class="list lines">
            {rows.map((row) => (
              <Line
                key={row.txn.id}
                row={row}
                all={!filter}
                open={open === row.txn.id}
                toggle={() => setOpen(open === row.txn.id ? null : row.txn.id)}
                categoryText={categoryText}
                categories={book.categories.filter((c) => !c.hidden)}
                store={store}
                did={did}
                made={setUndo}
              />
            ))}
          </ul>
        </section>
      ))}
      {shown.total > shown.rows.length && (
        <button type="button" class="btn btn-quiet btn-block" onClick={() => setMost(most + PAGE)}>
          {t("ledgerMore", { n: Math.min(PAGE, shown.total - shown.rows.length), total: shown.total })}
        </button>
      )}
    </Shell>
  );
}

/** One transaction: a line that opens to what can be done with it. */
function Line({ row, all, open, toggle, categoryText, categories, store, did, made }: {
  row: Shown;
  all: boolean;
  open: boolean;
  toggle: () => void;
  categoryText: (id: string | null) => string;
  categories: ReturnType<typeof bookOf>["categories"];
  store: Store;
  did: (outcome: { ok: true } | { ok: false; why: string }) => boolean;
  made: (undo: Undo) => void;
}) {
  const { txn, account, classified } = row;
  const [note, setNote] = useState(txn.note ?? "");
  const [words, setWords] = useState<string | null>(null);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [noWords, setNoWords] = useState(false);
  const panel = `line-${txn.id}`;
  const current = classified.category;
  const pick = (category: string | null): void => {
    const was = txn.category ?? null;
    if (!did(choose(store, txn.id, category))) return;
    made({ kind: "choice", id: txn.id, was, now: category ?? null });
    // a category chosen by hand: offered as a rule for the lines like it
    if (category !== null) setWords(ruleWords(txn));
    setOffer(null);
  };
  return (
    <li class="list-item line">
      <button type="button" class="pick line-head" aria-expanded={open} aria-controls={panel} onClick={toggle}>
        <span class="list-main">
          <span class="amount">{moneyText(txn.amount, account.currency)}</span>
          <span>{txn.description}</span>
        </span>
        <span class="list-sub facts">
          <span>{txn.posted}</span>
          <span>{categoryText(current)}</span>
          {classified.source !== "none" && <span>{t(SOURCE[classified.source])}</span>}
          {all && <span>{account.name}</span>}
        </span>
        {txn.note && <span class="list-sub">{txn.note}</span>}
      </button>
      {open && (
        <div class="editor" id={panel}>
          <p class="hint">{why(classified, store)}</p>
          <fieldset class="choices">
            <legend class="field-label">{t("ledgerCategory")}</legend>
            <div class="chips">
              {categories.map((c) => (
                <button type="button" class="btn btn-small chip" aria-pressed={c.id === current && classified.source === "user"} key={c.id} onClick={() => pick(c.id)}>
                  {getLang() === "zh" ? c.zh : c.en}
                </button>
              ))}
            </div>
          </fieldset>
          {classified.source === "user" && (
            <button type="button" class="link-btn" onClick={() => pick(null)}>
              {t("ledgerBackToRules")}
            </button>
          )}
          {words !== null && current !== null && !offer && (
            <div class="field">
              <label class="field-label" for={`${panel}-words`}>
                {t("ledgerRuleWords")}
              </label>
              <input id={`${panel}-words`} value={words} maxLength={PHRASE_MAX} autoComplete="off" onInput={(e) => (setWords((e.currentTarget as HTMLInputElement).value), setNoWords(false))} aria-invalid={noWords} />
              {noWords && <Note tone="error">{t("ledgerRuleNoWords")}</Note>}
              <button
                type="button"
                class="btn btn-quiet btn-small"
                onClick={() => {
                  const offered = offerRule(store, words, current);
                  setNoWords(offered === null);
                  setOffer(offered);
                }}
              >
                {t("ledgerRuleOffer", { words, category: categoryText(current) })}
              </button>
            </div>
          )}
          {offer && (
            <div class="panel">
              <p>{offer.changes.length ? t("ledgerRuleChanges", { n: offer.changes.length }) : t("ledgerRuleNone")}</p>
              {offer.changes.length > 0 && (
                <ul class="list">
                  {offer.changes.slice(0, 5).map((c) => (
                    <li class="list-sub" key={c.txn.id}>
                      {t("ledgerRuleChange", { day: c.txn.posted, words: c.txn.description, from: categoryText(c.from.category), to: categoryText(c.to.category) })}
                    </li>
                  ))}
                </ul>
              )}
              <div class="row">
                <button
                  type="button"
                  class="btn btn-primary btn-small"
                  onClick={() => {
                    if (!did(makeRule(store, offer.rule))) return;
                    made({ kind: "rule", rule: offer.rule, changed: offer.changes.length });
                    setOffer(null);
                    setWords(null);
                  }}
                >
                  {t("ledgerRuleMake")}
                </button>
                <button type="button" class="btn btn-quiet btn-small" onClick={() => setOffer(null)}>
                  {t("ledgerRuleCancel")}
                </button>
              </div>
            </div>
          )}
          <div class="field">
            <label class="field-label" for={`${panel}-note`}>
              {t("ledgerNote")}
            </label>
            <input id={`${panel}-note`} value={note} maxLength={NOTE_MAX} autoComplete="off" onInput={(e) => setNote((e.currentTarget as HTMLInputElement).value)} />
            <button type="button" class="btn btn-quiet btn-small" onClick={() => did(noteOn(store, txn.id, note))} disabled={note === (txn.note ?? "")}>
              {t("ledgerNoteSave")}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Where a category came from, in a sentence (CLS-2). */
function why(classified: Classified, store: Store): string {
  switch (classified.source) {
    case "user":
      return t("whyUser");
    case "pair":
      return t("whyPair");
    case "rule": {
      const rule = store.list("rule").find((r) => r.id === classified.by) as Rule | undefined;
      return t("whyRule", { words: rule?.text ?? "" });
    }
    case "alias":
    case "dictionary":
      return t("whyMerchant", { name: classified.merchant ?? "" });
    case "ai":
      return t("whyAi", { pct: Math.round((classified.confidence ?? 0) * 100) });
    default:
      return t("whyNone");
  }
}

function SyncLine({ sync }: { sync: Sync }) {
  if (sync === "working")
    return (
      <p class="hint" role="status">
        {t("working")}
      </p>
    );
  if (sync === "done")
    return (
      <p class="hint" role="status">
        {t("syncDone")}
      </p>
    );
  if (sync === "offline") return <Note tone="warn">{t("syncOffline")}</Note>;
  return "pending" in sync ? <Note tone="warn">{t("syncPending", { n: sync.pending })}</Note> : <Note tone="warn">{t("syncTrouble", { why: sync.why })}</Note>;
}

function Shell({ back, children }: { back: () => void; children: ComponentChildren }) {
  return (
    <section class="hero">
      <button type="button" class="link-btn back" onClick={back}>
        <IconBack />
        {t("back")}
      </button>
      <Title>{t("ledgerTitle")}</Title>
      {children}
    </section>
  );
}
