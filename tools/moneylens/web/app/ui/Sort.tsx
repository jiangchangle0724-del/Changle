// Filing what nothing has filed, one line at a time (src/app/sorting.ts): the line on a card of its own, the categories
// under it (its likeliest kind first), one press to file it (CLS-2: a correction takes one tap); then the rule it could
// become, shown first for which earlier lines it would change, kept or not; a step undone, a line skipped. Each change
// is the ledger's own (`choose`, `makeRule`, `takeBack`) and is kept and sent as the ledger's are. Vault lifetime
// follows Goals and Budgets.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { bookOf } from "../../../src/app/ledger";
import { ownNames, shownName } from "../../../src/app/names";
import { tidyName } from "../../../src/core/tidyname";
import { filedBy, offeredFor, unsorted } from "../../../src/app/sorting";
import { choose, makeRule, offerRule, ruleWords, shownOf, takeBack, type Offer, type Shown } from "../../../src/app/transactions";
import type { CategoryKind, Rule } from "../../../src/core/classify";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { categoryClass } from "./category";
import { moneyText, Note, Shell, SyncLine, useLang, type Sync } from "./common";
import { Glyph } from "./glyphs";
import { dayName } from "./Ledger";
import { moveTo } from "./move";
import { isDemo, openRoom, roomRemote, type Room } from "./room";

/** The line shown, filed now or not; at "rule", filed by hand a moment ago, with the rule it could become. */
type Step = { at: "pick"; first?: string } | { at: "rule"; id: string; category: string; offer: Offer };
/** A step that can be undone: a line filed by hand (given back to the rules), or a rule made (taken back). */
type Undo = { kind: "choice"; id: string } | { kind: "rule"; rule: Rule };
type Said = { key: Key; values?: Record<string, string | number> };

const KIND: Record<CategoryKind, Key> = { expense: "sortKindExpense", income: "sortKindIncome", transfer: "sortKindTransfer" };
/** At most this many of the earlier lines a rule would change are listed; the rest are counted. */
const LISTED = 4;

/** The pass's waiting lines and its still-unfiled skips, in the current language. */
export function sortCounter(n: number, skipped: number): string {
  return skipped > 0 ? t("sortLeftSkipped", { n, skipped }) : t("sortLeft", { n });
}

export function Sort({ vault, back, locked, gone, signedOut }: { vault: OpenVault; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [version, setVersion] = useState(0);
  const [sync, setSync] = useState<Sync>("working");
  const [step, setStep] = useState<Step>({ at: "pick" });
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [undos, setUndos] = useState<Undo[]>([]);
  const [said, setSaid] = useState<Said | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // how many were left when the screen first read the vault (the most there have been since): what the bar counts from
  const most = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const ask = useRef<HTMLHeadingElement>(null);
  // where the focus goes once the screen has changed: the next line's name, or the question of the rule
  const focusOn = useRef<"line" | "ask" | null>(null);
  const alive = useRef(true);
  const round = useRef(0);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };

  /** Keeps what changed on this device and sends it; and redraws, since a sync may bring records from another device. */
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

  // This device's copy of the vault, in step with the server first (another device may have filed some meanwhile).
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

  // the next line's name, or the rule's question, takes the focus once it is there, so that it is read out (not on the
  // screen's first drawing): the button pressed is gone by then
  useEffect(() => {
    const on = focusOn.current;
    if (!on) return;
    focusOn.current = null;
    (on === "ask" ? ask : heading).current?.focus();
  });
  // (read afresh only when the vault changed: every line is looked at to find them)
  const left = useMemo(() => (room && typeof room === "object" ? unsorted(room.store) : []), [room, version]);

  if (room === "taken" || room === "broken")
    return (
      <Shell back={back} heading="sortTitle">
        <Note tone={room === "taken" ? "warn" : "error"}>{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note>
      </Shell>
    );
  if (room === null)
    return (
      <Shell back={back} heading="sortTitle">
        <p class="hint" role="status">
          {t("working")}
        </p>
      </Shell>
    );

  const store = room.store;
  const book = bookOf(store);
  const own = ownNames(store);
  const nameOf = (id: string): string => {
    const found = book.categories.find((c) => c.id === id);
    return found ? (getLang() === "zh" ? found.zh : found.en) : t("uncategorized");
  };
  most.current = Math.max(most.current, left.length);
  const total = most.current;
  const queue = left.filter((row) => !skipped.has(row.txn.id));
  // (a line undone comes back first, wherever its day puts it)
  const pinned = step.at === "pick" && step.first ? queue.find((row) => row.txn.id === step.first) : undefined;
  const current: Shown | null = step.at === "rule" ? shownOf(store, step.id) : (pinned ?? queue[0] ?? null);
  const filed = total - left.length;
  const rules = undos.filter((u) => u.kind === "rule").length;

  /** On to the next line (or the end), moved where the browser can: this card leaves, the next one comes in. */
  const onward = (next: Step, words: Said | null, also?: () => void): void => {
    focusOn.current = "line";
    moveTo(() => {
      also?.();
      setStep(next);
      setSaid(words);
    }, "sort");
  };
  /**
   * Whether a change took. Kept and sent (`keep`, which redraws with the vault as it is now) only as the screen moves on,
   * so that the card that leaves is the one that was filed, not already the next.
   */
  const took = (outcome: { ok: true } | { ok: false; why: string }): boolean => {
    setFailed(outcome.ok ? null : outcome.why);
    return outcome.ok;
  };
  const pick = (row: Shown, category: string): void => {
    if (!took(choose(store, row.txn.id, category))) return;
    setUndos((was) => [...was, { kind: "choice", id: row.txn.id }]);
    const offer = offerRule(store, ruleWords(row.txn), category);
    const words: Said = { key: "sortFiled", values: { category: nameOf(category) } };
    // (words a rule can be made of: it is offered, with what it would change; none, and it is filed and gone)
    if (!offer) return onward({ at: "pick" }, words, () => keep(store));
    focusOn.current = "ask";
    setStep({ at: "rule", id: row.txn.id, category, offer });
    setSaid(words);
    keep(store);
  };
  const remember = (offer: Offer): void => {
    if (!took(makeRule(store, offer.rule))) return;
    setUndos((was) => [...was, { kind: "rule", rule: offer.rule }]);
    const n = filedBy(offer);
    onward({ at: "pick" }, n > 0 ? { key: "sortRuleFiled", values: { n } } : { key: "sortRuleMade" }, () => keep(store));
  };
  const skip = (row: Shown): void => onward({ at: "pick" }, null, () => setSkipped((was) => new Set([...was, row.txn.id])));
  const undo = (): void => {
    const last = undos.at(-1);
    if (!last) return;
    if (!took(last.kind === "rule" ? takeBack(store, last.rule.id) : choose(store, last.id, null))) return;
    setUndos((was) => was.slice(0, -1));
    // (a line given back comes back first, and out of what was skipped)
    onward(last.kind === "choice" ? { at: "pick", first: last.id } : { at: "pick" }, { key: "sortUndone" }, () => {
      keep(store);
      if (last.kind === "choice") setSkipped((was) => new Set([...was].filter((id) => id !== last.id)));
    });
  };

  const undoButton = undos.length > 0 && (
    <button type="button" class="btn btn-quiet btn-small" onClick={undo}>
      {t("sortUndo")}
    </button>
  );
  const status = (
    <p class="hint sort-status" role="status">
      {said && <span>{t(said.key, said.values)}</span>}
      {current && <span>{sortCounter(queue.length, left.length - queue.length)}</span>}
    </p>
  );

  return (
    <Shell back={back} heading="sortTitle">
      {!isDemo() && <SyncLine sync={sync} />}
      {!isDemo() && room.cache === "none" && <Note>{t("cacheNone")}</Note>}
      {failed && <Note tone="error">{t("ledgerFailed", { why: failed })}</Note>}
      {current ? (
        <>
          <div class="sort-progress">
            {status}
            <progress class="sort-bar" value={filed} max={Math.max(1, total)} aria-hidden="true" />
          </div>
          <SortCard row={current} chosen={step.at === "rule" ? step.category : null} own={own} heading={heading} chosenName={step.at === "rule" ? nameOf(step.category) : ""} />
          <div class="sort-ways">
            {step.at === "pick" && (
              <button type="button" class="btn btn-quiet btn-small" onClick={() => skip(current)}>
                {t("sortSkip")}
              </button>
            )}
            {undoButton}
          </div>
          {step.at === "rule" ? (
            <section class="panel sort-rule" aria-labelledby="sort-rule-ask">
              <h3 class="sub" id="sort-rule-ask" ref={ask} tabIndex={-1}>
                {t("sortRuleAsk", { words: step.offer.rule.text ?? "", category: nameOf(step.category) })}
              </h3>
              <p>{step.offer.changes.length ? t("ledgerRuleChanges", { n: step.offer.changes.length }) : t("ledgerRuleNone")}</p>
              {step.offer.changes.length > 0 && (
                <ul class="sort-changes">
                  {step.offer.changes.slice(0, LISTED).map((c) => (
                    <li class="list-sub" key={c.txn.id}>
                      {t("ledgerRuleChange", { day: c.txn.posted, words: c.txn.description, from: c.from.category === null ? t("uncategorized") : nameOf(c.from.category), to: nameOf(step.category) })}
                    </li>
                  ))}
                  {step.offer.changes.length > LISTED && <li class="list-sub">{t("sortRuleMore", { n: step.offer.changes.length - LISTED })}</li>}
                </ul>
              )}
              <div class="row">
                <button type="button" class="btn btn-primary" onClick={() => remember(step.offer)}>
                  {t("sortRuleYes")}
                </button>
                <button type="button" class="btn btn-quiet" onClick={() => onward({ at: "pick" }, said)}>
                  {t("sortRuleNo")}
                </button>
              </div>
            </section>
          ) : (
            <fieldset class="sort-choices">
              <legend class="field-label">{t("ledgerCategory")}</legend>
              {offeredFor(store, current.txn.amount).map((group) => (
                <div class="sort-group" role="group" aria-label={t(KIND[group.kind])} key={group.kind}>
                  <p class="sort-group-name" aria-hidden="true">
                    {t(KIND[group.kind])}
                  </p>
                  <div class="chips">
                    {group.categories.map((c) => (
                      <button type="button" class="btn btn-small chip chip-category" key={c.id} onClick={() => pick(current, c.id)}>
                        <span class={`chip-sign ${categoryClass(c.id)}`} aria-hidden="true">
                          <Glyph category={c.id} />
                        </span>
                        <span>{getLang() === "zh" ? c.zh : c.en}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </fieldset>
          )}
        </>
      ) : (
        <div class="sort-done">
          {filed > 0 && (
            <span class="saved-mark" aria-hidden="true">
              <svg viewBox="0 0 48 48" focusable="false">
                <circle class="saved-ring" cx={24} cy={24} r={20} pathLength={1} />
                <path class="saved-tick" d="M15 24.5l6.5 6.5L33.5 18" pathLength={1} />
              </svg>
            </span>
          )}
          <h2 class="sub" ref={heading} tabIndex={-1}>
            {t(left.length > 0 ? "sortPausedTitle" : filed > 0 ? "sortDoneTitle" : "sortNoneTitle")}
          </h2>
          <p class="lead" role="status">
            {filed > 0 ? (rules > 0 ? t("sortDone", { n: filed, rules }) : t("sortDoneNoRules", { n: filed })) : t(left.length > 0 ? "sortNoneFiled" : "sortNone")}
          </p>
          {/* (what is left was skipped: it can be gone over again) */}
          {left.length > 0 && (
            <>
              <p class="hint">{t("sortSkippedLeft", { n: left.length })}</p>
              <button type="button" class="btn btn-quiet" onClick={() => onward({ at: "pick" }, null, () => setSkipped(new Set()))}>
                {t("sortSkippedAgain")}
              </button>
            </>
          )}
          <div class="row">
            <button type="button" class="btn btn-primary" onClick={back}>
              {t("sortBack")}
            </button>
            {undoButton}
          </div>
        </div>
      )}
    </Shell>
  );
}

/** The line being filed, on a card of its own: its day and account, what it is, its amount; once filed, its category's light. */
function SortCard({ row, chosen, chosenName, own, heading }: { row: Shown; chosen: string | null; chosenName: string; own: ReadonlySet<string>; heading: { current: HTMLHeadingElement | null } }) {
  const { txn, account, classified } = row;
  const name = classified.merchant !== undefined ? shownName(classified.merchant, getLang(), own) : tidyName(txn.description);
  const glow = chosen ? categoryClass(chosen) : "is-plain";
  return (
    <article class="sort-card" aria-labelledby="sort-what">
      <svg class="sort-light" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <circle class={glow} cx={94} cy={4} r={44} />
        <circle class={glow} cx={62} cy={-12} r={26} />
      </svg>
      <p class="sort-when">
        <span>{dayName(txn.posted)}</span>
        <span>{account.name}</span>
      </p>
      <h2 class="sort-what" id="sort-what" ref={heading} tabIndex={-1}>
        {name}
      </h2>
      {name !== txn.description && <p class="sort-words">{txn.description}</p>}
      <p class={txn.amount > 0 ? "sort-amount is-in" : "sort-amount"}>{moneyText(txn.amount, account.currency)}</p>
      {txn.note && <p class="hint">{txn.note}</p>}
      {chosen && (
        <p class="sort-chosen">
          <span class={`chip-sign ${categoryClass(chosen)}`} aria-hidden="true">
            <Glyph category={chosen} />
          </span>
          <span>{chosenName}</span>
        </p>
      )}
    </article>
  );
}
