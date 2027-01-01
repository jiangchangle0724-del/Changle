// 收款对账 (Steve's "继续", 2026-12-12; /tuan/my/s/<shop>/pay), for a shop's people, helpers too: they
// paste what the bank sent for the e-Transfers that came in (the emails, their subject lines, or rows
// from online banking), and each payment is matched to an order by the code its buyer put in the
// message and by the amount (src/engine/reconcile.ts). The ones that agree are ticked already, the
// ones to check are said why, and one button marks the ticked ones paid, keeping each payment together, the
// way the bulk move on a group buy's orders does (their buyers' phones told). The pasted text is read
// on the phone and never sent anywhere. Only the merchant's pages download it.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { CheckedPayment, PaymentsPage, PayOrder } from "../../api";
import { BASE } from "../../base";
import { matchNotices, PASTE_MAX, readNotices, type Match, type Notice } from "../../engine/reconcile";
import { ApiFail, getMyPayments, moveOrders } from "../api";
import { saidAt, t } from "../i18n";
import { IconCheck, IconNext, money, Toast, Skeleton, useLang, useTitle } from "./common";
import { useWide } from "./Frame";
import { sold } from "./ding";
import { BackLink, changedBy, ShopName, useMerchant, onReturn, troubleOf, TroublePanel, type Trouble } from "./My";
import { useSoundReady } from "./sound";

/** The most codes one bulk move takes (the server's own limit). */
const BULK_MAX = 200;

/** What to paste, made up, the way a bank's email reads (the bank's own words are English or French). */
const EXAMPLE = `INTERAC e-Transfer: You've received $45.00 from JANE DOE and it has been automatically deposited.
Hi Maple Kitchen,

Funds Deposited!
$45.00

Message:
K7M2QX

Reference Number: C1AxPq7mNd2k
Sent From: JANE DOE
Amount: $45.00`;

/** A payment notice with what it matched. */
interface Found {
  notice: Notice;
  matches: Match[];
}

/** The sole automatic selection rule for the tick, green feedback and sound. */
function isSure(match: Match): match is Match & { kind: "sure"; code: string } {
  return match.kind === "sure" && !!match.code;
}

export function Payments({ slug }: { slug: string }) {
  useLang();
  useTitle(t("reconTitle"));
  const { page, setPage, trouble: readTrouble, load } = useMerchant(`/my/shops/${slug}/payments`, () => getMyPayments(slug));
  const [markTrouble, setTrouble] = useState<Trouble | null>(null);
  const trouble = markTrouble ?? readTrouble;
  const [text, setText] = useState("");
  // what was matched (null: nothing yet), and the orders ticked to mark paid
  const [found, setFound] = useState<Found[] | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(() => new Set());
  // Keep the amounts for manual picks too. Once stale, a match needs a fresh round.
  const matched = useRef(new Map<string, CheckedPayment>());
  const [changed, setChanged] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [example, setExample] = useState(false);
  const wide = useWide();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // (just marked: the orders that turned paid, which tick themselves)
  const [marked, setMarked] = useState<ReadonlySet<string>>(() => new Set());
  // 对上收款, one of the plan's four moments: the ones that agree tick themselves one by one, then a
  // till's ring (each matching a round of its own, so the ticks play again; the sound, the
  // merchant's to turn off, ding.tsx)
  const [round, setRound] = useState(0);
  const [popped, setPopped] = useState<ReadonlyMap<string, number>>(() => new Map());
  const ring = useRef<ReturnType<typeof setTimeout>>();
  useSoundReady();
  useEffect(() => () => clearTimeout(ring.current), []);

  // A stale member blocks the entire payment, even across group buys.
  function check(orders: readonly PayOrder[], conflicts: ReadonlyMap<string, string> = new Map()) {
    const current = new Map(orders.map((order) => [order.code, order]));
    const stale = new Map([...changed, ...conflicts]);
    const groups = new Set<number>();
    for (const [code, row] of matched.current) {
      const order = current.get(code);
      if (!stale.has(code) && (order?.state !== "unpaid" || order.unweighed || order.rev !== row.expectedRev || order.due !== row.expectedDue)) {
        stale.set(code, order ? t("reconChanged", { before: money(row.expectedDue), after: money(order.due) }) : t("reconAgainCheck"));
      }
      if (stale.has(code) && row.group !== undefined) groups.add(row.group);
    }
    for (const [code, row] of matched.current) {
      if (row.group !== undefined && groups.has(row.group) && !stale.has(code)) stale.set(code, t("reconAgainCheck"));
    }
    if (stale.size) {
      clearTimeout(ring.current);
      setChanged(stale);
      setChosen((had) => new Set([...had].filter(code => !stale.has(code))));
    }
    return stale;
  }

  // Marking always checks the amounts against a new server answer, never the kept one.
  async function readForMark(): Promise<PaymentsPage | null> {
    try {
      const got = await getMyPayments(slug, true);
      setPage(got);
      setTrouble(null);
      return got;
    } catch (e) {
      setTrouble(troubleOf(e));
      return null;
    }
  }
  useEffect(() => {
    if (page && !busy) check(page.orders);
  }, [page]);
  useEffect(() => onReturn(load), [load]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const byCode = useMemo(() => new Map((page?.orders ?? []).map((order) => [order.code, order])), [page]);

  /** The text read against these orders: each notice with its matches; the ones that agree ticked. */
  function match(orders: readonly PayOrder[], pasted: string): void {
    const notices = readNotices(pasted, new Set(orders.map((order) => order.code)));
    const matches = matchNotices(notices, orders);
    const list: Found[] = notices.map((notice, at) => ({ notice, matches: matches.filter((one) => one.notice === at) }));
    matched.current.clear();
    // Never tick an estimate, or a transfer which also covers an estimate.
    // A previously marked amount needs a deliberate check, even for an exact deposit (unless it's known what they had paid, T204: then it's the rest that has come).
    for (const payment of list) {
      const rows = payment.matches.flatMap(m => {
        const order = m.code && byCode.get(m.code);
        return order && (m.kind === "sure" || m.kind === "look") ? [{ m, order }] : [];
      });
      const blocked = rows.length > BULK_MAX || rows.some(({ order }) => order.unweighed || order.rev == null);
      const manual = blocked || rows.some(({ order }) => order.amountChanged && order.had === undefined);
      for (const { m, order } of rows) {
        if (manual) m.kind = "look";
        if (!blocked && order.rev != null) matched.current.set(order.code, { code: order.code, expectedRev: order.rev, expectedDue: order.due, group: m.notice });
      }
    }
    setChanged(new Map());
    setFound(list);
    const sure = matches.filter(isSure).map(one => one.code);
    setChosen(new Set(sure));
    setMarked(new Set());
    setRound((n) => n + 1);
    setPopped(new Map(sure.map((code, n) => [code, n])));
    clearTimeout(ring.current);
    // (once the last tick is in: each a fifth of a second after the one before)
    if (sure.length) ring.current = setTimeout(sold, (sure.length - 1) * 200 + 400);
  }

  function resetMatches() {
    clearTimeout(ring.current);
    matched.current.clear();
    setChanged(new Map());
    setFound(null);
    setChosen(new Set());
    setMarked(new Set());
    setPopped(new Map());
  }

  async function mark() {
    if (!page || !chosen.size) return;
    setBusy(true);
    const fresh = await readForMark();
    if (!fresh) {
      setBusy(false);
      return;
    }
    const stale = check(fresh.orders);
    const was = new Set([...chosen].filter((code) => !stale.has(code)));
    const left = chosen.size - was.size;
    if (!was.size) {
      setToast(t("reconLeftOut", { n: left }));
      setBusy(false);
      return;
    }
    // Pack whole notices, never splitting one payment at a request boundary.
    const batches: CheckedPayment[][] = [];
    const conflicts = new Map<string, string>();
    for (const { matches } of found ?? []) {
      const rows = matches.flatMap(m => {
        const row = m.code && was.has(m.code) && matched.current.get(m.code);
        return row && row.group === m.notice ? [row] : [];
      });
      if (!rows.length) continue;
      const last = batches.at(-1);
      if (last && last.length + rows.length <= BULK_MAX) last.push(...rows);
      else batches.push(rows);
    }
    let done = 0;
    let passed = 0;
    let failed = false;
    for (const rows of batches) {
      try {
        const moved = await moveOrders(byCode.get(rows[0].code)!.offerId, "paid", rows.map(row => row.code), rows, true);
        done += moved.done;
        passed += moved.passed;
        for (const row of moved.changed ?? []) {
          conflicts.set(row.code, t("reconChanged", { before: money(row.expectedDue), after: money(row.due) }));
        }
      } catch (e) {
        failed = true;
        if (e instanceof ApiFail && e.code === "signin") setTrouble("signin");
      }
    }
    // the ones that turned paid say so where they are (matched again from scratch, one found by its
    // amount alone would find no unpaid order of that amount any more)
    const got = await readForMark();
    if (got) {
      // (still ticked: only what is still unpaid; one cancelled meanwhile says so, one gone is let go)
      const now = new Map(got.orders.map((one) => [one.code, one.state]));
      const paid = new Set([...was].filter((code) => now.get(code) === "paid" && !conflicts.has(code)));
      const cancelled = new Set([...was].filter((code) => now.get(code) === "cancelled"));
      for (const code of paid) matched.current.delete(code);
      setMarked(paid);
      setFound((list) => list && list.map((one) => ({ ...one, matches: one.matches.map((m): Match => (m.code && paid.has(m.code) ? { ...m, kind: "already" } : m.code && cancelled.has(m.code) ? { ...m, kind: "cancelled" } : m)) })));
      setChosen(new Set([...was].filter((code) => now.get(code) === "unpaid")));
    } else {
      setChosen(new Set());
    }
    check(got?.orders ?? fresh.orders, new Map([...stale, ...conflicts]));
    const result = failed && !done ? t("failed") : passed || failed ? t("reconMarkedSome", { n: done, m: was.size - done }) : t("reconMarked", { n: done });
    setToast(left ? result + " · " + t("reconLeftOut", { n: left }) : result);
    setBusy(false);
  }

  const counts = found && {
    // (marked here a moment ago: what it was all for)
    done: new Set(found.flatMap((one) => one.matches.flatMap((m) => (m.code && marked.has(m.code) ? [m.code] : [])))).size,
    sure: found.filter((one) => one.matches.some(m => isSure(m) && chosen.has(m.code))).length,
    look: found.filter((one) => one.matches.some((m) => m.kind === "look")).length,
    none: found.filter((one) => one.matches.every((m) => m.kind === "none")).length,
  };

  // (我付好了, T150: whoever said they've paid, and none of what was pasted is theirs)
  const claims = (page?.orders ?? []).filter((order) => order.claimed && order.state === "unpaid" && !found?.some((one) => one.matches.some((m) => m.code === order.code))).sort((a, b) => a.claimed! - b.claimed!);

  return (
    <div class={chosen.size ? "page page-grouped page-wide page-with-dock" : "page page-grouped page-wide"}>
      <header class="bar">
        <BackLink or={`${BASE}/my/shop`} />
      </header>
      <section class="hero">
        <ShopName slug={slug} name={page?.name} none={!!trouble} />
        <h1>{t("reconTitle")}</h1>
        <p>{t("reconLead")}</p>
      </section>
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={() => { setTrouble(null); load(); }} />
      ) : !page ? (
        <Skeleton />
      ) : (
        <div class="beside">
          <div>
          <section class="panel">
            <label class="field">
              <span class="field-label">{t("reconPaste")}</span>
              <textarea name="paste" rows={found ? 4 : 8} maxLength={PASTE_MAX} spellcheck={false} autocomplete="off" placeholder={t("reconPasteHint")} value={text} disabled={busy} onInput={(event) => {
                // (matches read from other words go, ticks with them: match again)
                setText(event.currentTarget.value);
                if (found) resetMatches();
              }} />
            </label>
            <p class="hint pay-private">{t("reconPrivate")}</p>
            <div class="row">
              <button type="button" class="btn btn-primary grow" disabled={!text.trim() || busy} onClick={() => match(page.orders, text)}>
                {t("reconGo")}
              </button>
              {found && (
                <button
                  type="button"
                  class="btn btn-quiet"
                  disabled={busy}
                  onClick={() => {
                    setText("");
                    resetMatches();
                  }}
                >
                  {t("reconAgain")}
                </button>
              )}
            </div>
            {!found && !wide && (
              <details class="pay-example" open={example} onToggle={(event) => setExample(event.currentTarget.open)}>
                <summary>{t("reconExample")}</summary>
                <p class="hint">{t("reconExampleLine")}</p>
                <pre>{EXAMPLE}</pre>
              </details>
            )}
          </section>

          {page.orders.filter(order => order.amountChanged && order.state === "unpaid" && !matched.current.has(order.code)).map(order => (
            <p class="problem" key={order.code}>
              {changedBy(order.had, order.due)} · {t("reconOrderLine", { seq: order.seq, name: order.name, due: money(order.due), title: order.title || t("shopGoods") })}
            </p>
          ))}
          </div>
          <div>
          {/* (beside the paste on a computer, in reach before anything is matched) */}
          {!found && wide && (
            <section class="panel pay-example">
              <h2 class="panel-title">{t("reconExample")}</h2>
              <p class="hint">{t("reconExampleLine")}</p>
              <pre>{EXAMPLE}</pre>
            </section>
          )}
          {found && counts && (
            <section class="panel" aria-live="polite">
              {found.length === 0 ? (
                <p class="hint">{t("reconNone")}</p>
              ) : (
                <>
                  <p class="pay-counts">
                    {counts.done > 0 && <span class="chip chip-good">{t("reconCountDone", { n: counts.done })}</span>}
                    {counts.sure > 0 && <span class="chip chip-good">{t("reconCountSure", { n: counts.sure })}</span>}
                    {counts.look > 0 && <span class="chip chip-new">{t("reconCountLook", { n: counts.look })}</span>}
                    {counts.none > 0 && <span class="chip">{t("reconCountNone", { n: counts.none })}</span>}
                  </p>
                  <ul class="pay-list">
                    {found.map((one, at) => (
                      <NoticeRow key={`${round}-${at}`} found={one} byCode={byCode} chosen={chosen} changed={changed} checked={matched.current} marked={marked} popped={popped} busy={busy} onPick={(code, on) => setChosen((had) => {
                        const next = new Set(had);
                        // An exact multi-order payment is one selection.
                        for (const m of one.matches) {
                          if (!m.code || (m.code !== code && !isSure(m) && !(m.kind === "look" && !m.why))) continue;
                          if (on) next.add(m.code);
                          else {
                            next.delete(m.code);
                            if (popped.has(m.code)) clearTimeout(ring.current);
                          }
                        }
                        return next;
                      })} />
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}
          {claims.length > 0 && (
            <section class="panel">
              <h2 class="panel-title">
                {t("reconClaims")} <span class="wb-part-n">{claims.length}</span>
              </h2>
              <ul class="pay-list">
                {claims.map((order) => (
                  <li key={order.code}>
                    <a class="pay-claim" href={`${BASE}/my/t/${order.offerId}?order=${order.code}`}>
                      <span class="pay-match-words">
                        <span>{t("reconOrderLine", { seq: order.seq, name: order.name, due: money(order.due), title: order.title || t("shopGoods") })}</span>
                        <span class="pay-why">{t("wbClaimed", { when: saidAt(order.claimed!) })}</span>
                      </span>
                      <IconNext />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          </div>
        </div>
      )}
      {chosen.size > 0 && (
        <div class="dock">
          <button type="button" class="btn btn-primary grow" aria-busy={busy} disabled={busy} onClick={() => void mark()}>
            {t("reconMark", { n: chosen.size })}
          </button>
        </div>
      )}
      <Toast text={toast} />
    </div>
  );
}

/** One payment: who paid what and their message, then each order it matched with a tick, or why it needs a look. */
function NoticeRow({ found, byCode, chosen, changed, checked, marked, popped, busy, onPick }: { found: Found; byCode: ReadonlyMap<string, PayOrder>; chosen: ReadonlySet<string>; changed: ReadonlyMap<string, string>; checked: ReadonlyMap<string, CheckedPayment>; marked: ReadonlySet<string>; popped: ReadonlyMap<string, number>; busy: boolean; onPick: (code: string, on: boolean) => void }) {
  const { notice, matches } = found;
  const sure = matches.some(one => isSure(one) && chosen.has(one.code));
  const look = matches.some((one) => one.kind === "look");
  return (
    <li class={`pay-row${sure ? " pay-row-sure" : look ? " pay-row-look" : ""}`}>
      <div class="pay-who">
        <strong>{t("reconFrom", { name: notice.name || t("reconNoName"), amount: notice.amount === null ? t("reconNoAmount") : money(notice.amount) })}</strong>
        {notice.memo && <span class="hint">{t("reconMemo", { memo: notice.memo })}</span>}
      </div>
      {matches.map((one, at) => {
        const order = one.code ? byCode.get(one.code) : undefined;
        const line = order ? t("reconOrderLine", { seq: order.seq, name: order.name, due: money(order.due), title: order.title || t("shopGoods") }) : null;
        if (one.code && changed.has(one.code)) {
          return <p key={at} class="pay-match"><span class="pay-match-words">{line || one.code}<span class="pay-why">{changed.get(one.code)}</span>{order?.amountChanged && <span class="pay-why">{changedBy(order.had, order.due)}</span>}</span></p>;
        }
        if ((one.kind === "sure" || one.kind === "look") && order) {
          if (!checked.has(order.code)) {
            return <p key={at} class="pay-match"><span class="pay-match-words">{line}<span class="pay-why">{order.unweighed ? t("statWeigh") : t("reconAgainCheck")}</span></span></p>;
          }
          return (
            <label key={at} class="pay-match">
              <span class={popped.has(order.code) ? "cust-pick pay-pop" : "cust-pick"} style={popped.has(order.code) ? { "--n": popped.get(order.code) } : undefined}>
                <input type="checkbox" checked={chosen.has(order.code)} disabled={busy} aria-label={t("reconPickLabel", { n: order.seq, name: order.name })} onChange={(event) => onPick(order.code, event.currentTarget.checked)} />
                <span class="tick" aria-hidden="true">
                  <IconCheck size={14} />
                </span>
              </span>
              <span class="pay-match-words">
                <span>{line}</span>
                <span class={isSure(one) && chosen.has(one.code) ? "pay-why pay-why-ok" : "pay-why"}>{whyOf(one, notice, order)}</span>
              </span>
            </label>
          );
        }
        return (
          <p key={at} class={`pay-match${order && marked.has(order.code) ? " pay-match-done" : ""}`}>
            {order && marked.has(order.code) && (
              <span class="pay-done" aria-hidden="true">
                <IconCheck size={14} />
              </span>
            )}
            <span class="pay-match-words">
              {line && <span>{line}</span>}
              <span class="pay-why">{whyOf(one, notice, order)}</span>
            </span>
          </p>
        );
      })}
    </li>
  );
}

/** Why a match is what it is, in a line. */
function whyOf(match: Match, notice: Notice, order: PayOrder | undefined): string {
  const together = match.together && match.together > 1 ? ` · ${t("reconTogether", { n: match.together })}` : "";
  switch (match.kind) {
    case "sure":
      return t("reconSure") + together;
    case "look":
      if (order?.amountChanged) return changedBy(order.had, order.due) + together;
      if (!match.why) return t("reconAgainCheck") + together;
      if (match.why === "unconfirmed") return t("reconUnconfirmed") + together;
      return (
        (match.why === "amount" && order && notice.amount !== null
          ? t("reconLookAmount", { got: money(notice.amount), due: money(order.due) })
          : match.why === "noamount"
            ? t("reconLookNoAmount")
            : match.why === "name"
              ? t("reconLookName")
              : match.why === "mixed"
                ? t("reconLookMixed")
                : t("reconLookOnly")) + together
      );
    case "already":
      return t("reconAlready");
    case "cancelled":
      return t("reconCancelled");
    case "superseded":
      return t("reconSuperseded");
    case "twice":
      return t("reconTwice");
    case "none":
      return notice.amount === null ? t("reconNoneNoAmount") : match.same ? t("reconNoneSame", { n: match.same }) : t("reconNoneZero");
  }
}
