// What the home asks over the wallet when it comes upon it: are these cards one account, are these two lines the same money?
// Most people never see either, so the code and the words come only when there is something to ask (App.tsx, `asksSame`).
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { accounts, sameAccounts, txns } from "../../../src/app/ledger";
import { unsureMoves } from "../../../src/app/moves";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { amountText, Note, todayHere, useLang } from "./common";
import { dayText } from "./meters";

export function Same({ store, changed, ledger }: { store: Store; changed: () => void; ledger: () => void }) {
  useLang();
  return <>
    <SameCards store={store} changed={changed} ledger={ledger} />
    <UnsureMoves store={store} changed={changed} />
  </>;
}

// The prompts need only matches to render. Ledger warms the edits at idle.
// A tap can get there first, but must never edit a room the person has left.
function useLedgerAction() {
  const [busy, setBusy] = useState(false);
  const active = useRef(true);
  useLayoutEffect(() => () => { active.current = false; }, []);
  function run(act: (ledger: typeof import("../../../src/app/transactions")) => void, failed: () => void) {
    if (busy) return;
    setBusy(true);
    void import("../../../src/app/transactions").then(
      (ledger) => { if (active.current) { setBusy(false); act(ledger); } },
      () => { if (active.current) { setBusy(false); failed(); } },
    );
  }
  return { busy, run };
}

/**
 * Two lines that could be one move between the person's own accounts, but only one reads like one (`unsureMoves`): asked
 * one pair at a time. Same money: paired, neither income nor spending, and with it every pair worded the same, which is
 * said. Not the same: never asked again. Later: not on this visit.
 */
function UnsureMoves({ store, changed }: { store: Store; changed: () => void }) {
  const { busy, run } = useLedgerAction();
  const [later, setLater] = useState(false);
  const [failed, setFailed] = useState(false);
  const [taught, setTaught] = useState(0);
  if (later) return null;
  const pairs = unsureMoves(store);
  const first = pairs[0];
  const said = taught > 0 && <Note tone="done">{t("moveTaught", { n: taught })}</Note>;
  if (!first) return said || null;
  const held = new Map(accounts(store).map((a) => [a.id, a]));
  const lines = new Map(txns(store).map((l) => [l.id, l]));
  const today = todayHere();
  const answer = (same: boolean) => run(({ answerMove }) => {
    const done = answerMove(store, first.out, first.in, same);
    setFailed(!done.ok);
    setTaught(done.ok ? done.more ?? 0 : 0);
    if (done.ok) changed();
  }, () => setFailed(true));
  return (
    <section class="panel unsure-moves" aria-labelledby="unsure-moves">
      {said}
      <h2 class="sub" id="unsure-moves">{t("moveTitle")}</h2>
      <p>{t("moveWhy")}</p>
      <ul class="list">
        {[first.out, first.in].map((id) => {
          const line = lines.get(id)!;
          const account = held.get(line.account)!;
          return (
            <li class="list-item" key={id}>
              <span class="list-main">{amountText(line.amount, account.currency)} · {account.name}</span>
              <span class="list-sub">{dayText(line.posted, today)} · {line.memo ? `${line.description} · ${line.memo}` : line.description}</span>
            </li>
          );
        })}
      </ul>
      {pairs.length > 1 && <p class="hint">{t("moveMore", { n: pairs.length - 1 })}</p>}
      {failed && <Note tone="error">{t("moveFailed")}</Note>}
      <div class="row">
        <button type="button" class="btn btn-primary" disabled={busy} onClick={() => answer(true)}>{t("moveYes")}</button>
        <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => answer(false)}>{t("moveNo")}</button>
        <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => setLater(true)}>{t("moveLater")}</button>
      </div>
    </section>
  );
}

/**
 * Cards that look like one account kept several times (ledger.ts, `sameAccounts`): said over the wallet, and
 * merged at one press. Before a file's number alone was enough to find its account, each statement of one card became
 * a card of its own. Every line is kept; a day two of the statements both held then shows as copies, which the
 * transactions screen takes out.
 */
function SameCards({ store, changed, ledger }: { store: Store; changed: () => void; ledger: () => void }) {
  const { busy, run } = useLedgerAction();
  const [state, setState] = useState<"ask" | "failed" | "later" | { copies: () => number }>("ask");
  const groups = sameAccounts(store);
  if (typeof state === "object") {
    const copies = state.copies();
    return (
      <section class="panel same-cards">
        <Note tone="done">{t("sameDone")}</Note>
        {copies > 0 && <p>{t("sameCopies", { n: copies })}</p>}
        {copies > 0 && <div class="row"><button type="button" class="btn btn-quiet btn-small" onClick={ledger}>{t("sameSee")}</button></div>}
      </section>
    );
  }
  if (groups.length === 0 || state === "later") return null;
  const merge = () => run(({ mergeAccounts, twice, nearTwice }) => {
    // (each account's cards all at once or not at all; one that could not be merged leaves the others merged)
    const done = groups.map((group) => mergeAccounts(store, group[0]!.id, group.slice(1).map((a) => a.id)).ok);
    setState(done.every(Boolean) ? { copies: () => twice(store).length + nearTwice(store).length } : "failed");
    if (done.some(Boolean)) changed();
  }, () => setState("failed"));
  return (
    <section class="panel same-cards" aria-labelledby="same-cards">
      <h2 class="sub" id="same-cards">{t("sameTitle")}</h2>
      <p>{t("sameWhy")}</p>
      <ul class="list">
        {groups.map((group) => {
          const ids = new Set(group.map((a) => a.id));
          return (
            <li class="list-item" key={group[0]!.id}>
              <span class="list-main">{group[0]!.name}</span>
              <span class="list-sub">{t("sameGroup", { n: group.length, lines: txns(store).filter((l) => ids.has(l.account)).length })}</span>
            </li>
          );
        })}
      </ul>
      {state === "failed" && <Note tone="error">{t("sameFailed")}</Note>}
      <div class="row">
        <button type="button" class="btn btn-primary" disabled={busy} onClick={merge}>{t("sameMerge")}</button>
        <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => setState("later")}>{t("sameLater")}</button>
      </div>
    </section>
  );
}
