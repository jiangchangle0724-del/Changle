import { countUsage } from "./usage";
// Filing what nothing has filed, one line at a time (src/app/sorting.ts): the line on a card of its own, the categories
// under it (its likeliest kind first), one press to file it (CLS-2: a correction takes one tap); then the rule it could
// become, shown first for which earlier lines it would change, kept or not; a step undone, a line skipped. Each change
// is the ledger's own (`choose`, `makeRule`, `takeBack`) and is kept and sent as the ledger's are. Vault lifetime
// follows Goals and Budgets.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { linePetals } from "../../../src/app/bloom";
import { bookOf, txns } from "../../../src/app/ledger";
import { ownNames } from "../../../src/app/names";
import { heldName, MerchantName, merchantText, wording } from "./MerchantName";
import { SavedMark } from "./SavedMark";
import type { Guess } from "../../../src/app/suggest";
import { offered, payBack } from "../../../src/app/paidback";
import { queryIndex } from "../../../src/app/query";
import { lineTitle } from "../../../src/app/overview";
import { filedBy, offeredFor, queued, sortSure, undoSure, type SortBatch, type Waiting } from "../../../src/app/sorting";
import { usualOf, type Usual } from "../../../src/app/usual";
import { choose, chooseAndLearn, makeRule, shownOf, takeBack, type Offer, type Shown } from "../../../src/app/transactions";
import { classify, type Rule } from "../../../src/core/classify";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { categoryClass } from "./category";
import { CategoryPick } from "./CategoryPick";
import { moneyText, Note, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { Glyph } from "./glyphs";
import { dayName } from "./Ledger";
import { LoneFlower } from "./LoneFlower";
import { OwedRows } from "./PaidBack";
import { dayText } from "./meters";
import { moveTo } from "./move";
import { isDemo, openRoom, roomRemote, type Room } from "./room";

/** The line shown, filed now or not; at "rule", filed by hand a moment ago, with the rule it could become. */
type Step = { at: "pick"; first?: string } | { at: "rule"; id: string; category: string; offer: Offer };
/** A step that can be undone: a line filed by hand (given back to the rules), or a rule made (taken back). */
type Done = { kind: "choice"; id: string } | { kind: "back"; id: string } | { kind: "rule"; rule: Rule } | { kind: "learned"; id: string; rule: Rule };
type Undo = Done | { kind: "batch"; batch: SortBatch };
type Said = { key: Key; values?: Record<string, string | number> };

/** At most this many of the earlier lines a rule would change are listed; the rest are counted. */
const LISTED = 4;
const CONFIDENCE = { sure: "sortSure", likely: "sortLikely", maybe: "sortMaybe" } as const;

function explanation({ by, reason }: Guess, category: string): string {
  if (reason.kind === "list") return t("sortByList", { category });
  if (reason.kind === "hint") return t("sortGuess", { words: by, category });
  if (reason.kind === "recurring") return t("sortByBill", { words: by, rhythm: t(`rhythm_${reason.rhythm}`) });
  const places = reason.places > 1;
  return t(places ? "sortByPlace" : "sortByLine", { n: places ? reason.places : reason.lines, words: by, category });
}

function Preview({ reviewed, nameOf }: { reviewed: Waiting[]; nameOf: (category: string) => string }) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const groups = new Map<string, Shown[]>();
  for (const { row, guesses } of reviewed) {
    const id = guesses[0]!.category;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(row);
  }
  const example = ({ txn, account }: Shown) => (
    <p class="row list-sub sort-example" key={txn.id}>
      <span>{merchantText(lineTitle(txn))}</span>
      <span class="amount">{moneyText(txn.amount, account.currency)}</span>
    </p>
  );
  return (
    <ul class="list">
      {[...groups].map(([id, rows]) => (
        <li class="list-item" key={id}>
          <p class="list-main">
            <span class={`chip-sign ${categoryClass(id)}`} aria-hidden="true"><Glyph category={id} /></span>
            <span>{nameOf(id)}</span>
            <span class="hint amount">{t("sortCount", { n: rows.length })}</span>
          </p>
          {rows.slice(0, 2).map(example)}
          {rows.length > 2 && (
            <details onToggle={(event) => {
              const open = event.currentTarget.open;
              setExpanded((previous) => {
                const next = new Set(previous);
                if (open) next.add(id);
                else next.delete(id);
                return next;
              });
            }}>
              <summary class="list-sub">{t("sortRuleMore", { n: rows.length - 2 })}</summary>
              {expanded.has(id) && rows.slice(2).map(example)}
            </details>
          )}
        </li>
      ))}
    </ul>
  );
}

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
  const [review, setReview] = useState<Waiting[] | null>(null);
  const [undos, setUndos] = useState<Undo[]>([]);
  const [said, setSaid] = useState<Said | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // how many were left when the screen first read the vault (the most there have been since): what the bar counts from
  const most = useRef(0);
  const completed = useRef(false);
  const usual = useRef<Usual | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const ask = useRef<HTMLHeadingElement>(null);
  // where the focus goes once the screen has changed: the next line's name, or the question of the rule
  const focusOn = useRef<"line" | "ask" | "review" | null>(null);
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
    (on === "ask" ? ask.current : on === "review" ? reviewButton.current ?? heading.current : heading.current)?.focus();
  });
  // (read afresh only when the vault changed: every line is looked at to find them)
  // (the merchant with the most unfiled lines first: one choice files them all)
  const waiting = useMemo(() => (room && typeof room === "object" ? queued(room.store) : []), [room, version]);
  const left = waiting.map((w) => w.row);
  // (the lines of this pass as petals: from the heart out in the order they were filed, those that wait round the outside)
  const pass = useRef<{ seen: Set<string>; filed: string[] }>({ seen: new Set(), filed: [] });
  const petals = useMemo(() => {
    if (!room || typeof room !== "object") return [];
    const { seen, filed } = pass.current, still = new Set(waiting.map((w) => w.row.txn.id)), book = bookOf(room.store);
    for (const id of still) seen.add(id);
    const of = new Map(txns(room.store).filter((txn) => seen.has(txn.id) && !still.has(txn.id)).map((txn) => [txn.id, classify(txn, book).category]));
    const more = [...of.keys()].filter((id) => !filed.includes(id)).sort((a, b) => (of.get(a) ?? "").localeCompare(of.get(b) ?? ""));
    const now = pass.current.filed = [...filed.filter((id) => of.has(id)), ...more];
    return linePetals([...now.map((id) => of.get(id)!), ...waiting.map(() => null)]);
  }, [room, waiting]);
  useEffect(() => {
    if (room && typeof room === "object" && most.current > 0 && !completed.current && step.at === "pick" && waiting.every((w) => skipped.has(w.row.txn.id))) {
      completed.current = true; countUsage("sort-done");
    }
  }, [room, waiting, skipped, step]);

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
  usual.current ??= usualOf(queryIndex(store).rows, book.categories);
  const total = most.current;
  const queue = left.filter((row) => !skipped.has(row.txn.id));
  // (a line undone comes back first, wherever its day puts it)
  const pinned = step.at === "pick" && step.first ? queue.find((row) => row.txn.id === step.first) : undefined;
  const current: Shown | null = step.at === "rule" ? shownOf(store, step.id) : (pinned ?? queue[0] ?? null);
  const filed = total - left.length;
  const rules = undos.filter((u) => u.kind === "rule" || u.kind === "learned").length;
  const now = current && step.at === "pick" ? waiting.find((w) => w.row.txn.id === current.txn.id) : undefined;
  const alike = now?.alike ?? 0;
  const guesses = now?.guesses ?? [];
  const guess = guesses[0];
  const friends = current && step.at === "pick" ? offered(store, current) : [];
  const sure = step.at === "pick" ? waiting.filter((w) => w.guesses[0]?.confidence === "sure" && !skipped.has(w.row.txn.id)) : [];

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
    const result = chooseAndLearn(store, row.txn.id, category);
    if (!took(result) || !result.ok) return;
    // (learned for its merchant without a question, where that moves nothing: on to the next, the lines like it gone with it)
    if (result.learned) {
      const { rule, filed: more } = result.learned;
      setUndos((was) => [...was, { kind: "learned", id: row.txn.id, rule }]);
      return onward({ at: "pick" }, { key: more > 0 ? "sortLearnedMore" : "sortLearned", values: { category: nameOf(category), words: rule.text ?? "", n: more } }, () => keep(store));
    }
    setUndos((was) => [...was, { kind: "choice", id: row.txn.id }]);
    const words: Said = { key: "sortFiled", values: { category: nameOf(category) } };
    // (a rule that would move lines out of another category is asked about, with what it would change; none to make, and the line is filed and gone)
    const { offer } = result;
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
  /** It is what a friend sent for their part of something: off that, and on to the next. */
  const paid = (row: Shown, owed: Shown): void => {
    if (!took(payBack(store, row.txn.id, owed.txn.id))) return;
    setUndos((was) => [...was, { kind: "back", id: row.txn.id }]);
    const { category } = owed.classified;
    onward({ at: "pick" }, category === null ? { key: "backNoted" } : { key: "backDone", values: { category: nameOf(category), amount: moneyText(row.txn.amount, row.account.currency).replace(/^\+/, "") } }, () => keep(store));
  };
  const skip = (row: Shown): void => onward({ at: "pick" }, null, () => setSkipped((was) => new Set([...was, row.txn.id])));
  const confirm = (): void => {
    if (!review) return;
    const result = sortSure(store, review);
    if (!took(result) || !result.ok) {
      focusOn.current = "line";
      setReview(null);
      setVersion((v) => v + 1);
      return;
    }
    setUndos((was) => [...was, { kind: "batch", batch: result.batch }]);
    onward({ at: "pick" }, { key: "sortGuessedAll", values: { n: result.batch.length } }, () => {
      setReview(null);
      keep(store);
    });
  };
  /** One step taken back: what was learned from a choice goes back with it. */
  const back1 = (last: Done): boolean => last.kind === "back" ? took(payBack(store, last.id, null)) : (last.kind === "choice" || took(takeBack(store, last.rule.id))) && (last.kind === "rule" || took(choose(store, last.id, null)));
  const undo = (): void => {
    const last = undos.at(-1);
    if (!last) return;
    if (last.kind === "batch" ? !took(undoSure(store, last.batch)) : !back1(last)) return keep(store);
    setUndos((was) => was.slice(0, -1));
    const given = last.kind === "choice" || last.kind === "learned" || last.kind === "back" ? [last.id] : [];
    // (a line given back comes back first, and out of what was skipped)
    onward(given.length ? { at: "pick", first: given[0]! } : { at: "pick" }, { key: "sortUndone" }, () => {
      keep(store);
      if (given.length) setSkipped((was) => new Set([...was].filter((id) => !given.includes(id))));
    });
  };

  if (review) {
    const cancel = () => {
      focusOn.current = "review";
      setReview(null);
    };
    return (
      <Shell back={cancel} heading="sortTitle">
        <section class="panel sort-preview" aria-labelledby="sort-check">
          <h2 class="sub" id="sort-check" ref={heading} tabIndex={-1}>{t("sortCheck", { n: review.length })}</h2>
          <p class="hint">{t("sortCheckHint")}</p>
          <Preview reviewed={review} nameOf={nameOf} />
          <button type="button" class="btn btn-primary sort-confirm" onClick={confirm}>{t("sortConfirm", { n: review.length })}</button>
          <button type="button" class="btn btn-quiet btn-small sort-cancel" onClick={cancel}>{t("sortCancel")}</button>
        </section>
      </Shell>
    );
  }

  const undoButton = undos.length > 0 && (
    <button type="button" class="btn btn-quiet btn-small sort-undo" onClick={undo}>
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
            <LoneFlower class="sort-bloom" petals={petals} without={<progress class="sort-bar" value={filed} max={Math.max(1, total)} aria-hidden="true" />} />
          </div>
          <SortCard row={current} chosen={step.at === "rule" ? step.category : null} own={own} heading={heading} suggested={guess?.category} chosenName={step.at === "rule" ? nameOf(step.category) : ""} alike={alike} />
          <div class="sort-ways">
            {guess && <span class="sort-confidence">{t(CONFIDENCE[guess.confidence])}</span>}
            {step.at === "pick" && (
              <button type="button" class="btn btn-quiet btn-small" onClick={() => skip(current)}>
                {t("sortSkip")}
              </button>
            )}
            {undoButton}
          </div>
          {friends.length > 0 && current && (
            <section class="panel sort-friends" aria-labelledby="sort-back">
              <h3 class="sub" id="sort-back">{t("backAsk")}</h3>
              <p class="hint">{t("backAskHint")}</p>
              <OwedRows owed={friends} came={current} today={todayHere()} own={own} pick={(owed) => paid(current, owed)} />
            </section>
          )}
          {guess && (
            <div class="sort-guess">
              <div class="chips">
                {guesses.map((g, index) => (
                  <button type="button" key={g.category} class={`btn btn-small chip-category ${index === 0 ? "btn-primary sort-guess-take" : "chip"}`}
                    aria-label={t("sortGuessTake", { category: nameOf(g.category) })}
                    aria-describedby={index === 0 ? "sort-reason" : undefined} onClick={() => pick(current, g.category)}>
                    <span class={`chip-sign ${categoryClass(g.category)}`} aria-hidden="true"><Glyph category={g.category} /></span>
                    <span>{nameOf(g.category)}</span>
                  </button>
                ))}
              </div>
              <p id="sort-reason" class="list-sub sort-reason">{explanation(guess, nameOf(guess.category))}</p>
            </div>
          )}
          {sure.length > 0 && (
            <button type="button" class="btn btn-small chip sort-review" ref={reviewButton} onClick={() => {
              focusOn.current = "line";
              setReview(sure);
            }}>
              {sure.length === 1 ? t("sortGuessOne") : t("sortGuessAll", { n: sure.length })}
            </button>
          )}
          {step.at === "rule" ? (
            <section class="panel" aria-labelledby="sort-rule-ask">
              <h3 class="sub" id="sort-rule-ask" ref={ask} tabIndex={-1}>
                {t("sortRuleAsk", { words: step.offer.rule.text ?? "", category: nameOf(step.category) })}
              </h3>
              <p>{step.offer.changes.length ? t("ledgerRuleChanges", { n: step.offer.changes.length }) : t("ledgerRuleNone")}</p>
              {step.offer.changes.length > 0 && (
                <ul class="sort-changes">
                  {step.offer.changes.slice(0, LISTED).map((c) => (
                    <li class="list-sub" key={c.txn.id}>
                      {t("ledgerRuleChange", { day: dayText(c.txn.posted, todayHere()), words: wording(c.txn), from: c.from.category === null ? t("uncategorized") : nameOf(c.from.category), to: nameOf(step.category) })}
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
            <CategoryPick legend={t(guess ? "sortGuessOther" : "ledgerCategory")} usual={current.txn.amount < 0 ? usual.current.out : usual.current.in} groups={offeredFor(store, current.txn.amount)} pick={(category) => pick(current, category)} />
          )}
        </>
      ) : (
        <div class="sort-done">
          {filed > 0 && <LoneFlower class="sort-bouquet" petals={petals} without={<SavedMark />} />}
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
function SortCard({ row, chosen, chosenName, own, heading, alike = 0, suggested }: { row: Shown; suggested?: string; chosen: string | null; chosenName: string; own: ReadonlySet<string>; heading: { current: HTMLHeadingElement | null }; alike?: number }) {
  const { txn, account, classified } = row;
  const said = classified.merchant ?? lineTitle(txn), name = merchantText(said, own);
  const colour = chosen ?? suggested;
  const glow = colour ? categoryClass(colour) : "is-plain";
  return (
    <article class="sort-card" aria-labelledby="sort-what">
      <span class={`sort-light ${glow}`} aria-hidden="true" />
      <p class="sort-when">
        <span>{dayName(txn.posted)}</span>
        <span>{heldName(account.name)}</span>
      </p>
      <h2 class="sort-what" id="sort-what" ref={heading} tabIndex={-1}>
        <MerchantName name={said} own={own} />
      </h2>
      {name !== wording(txn) && <p class="sort-words">{wording(txn)}</p>}
      <p class={txn.amount > 0 ? "sort-amount is-in" : "sort-amount"}>{moneyText(txn.amount, account.currency)}</p>
      {txn.note && <p class="hint">{heldName(txn.note)}</p>}
      {/* (one choice files its merchant's other unfiled lines too) */}
      {alike > 0 && !chosen && <p class="sort-alike">{t("sortAlike", { n: alike })}</p>}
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
