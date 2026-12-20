// A question never becomes a search string on the Transactions history step.
// Like recent searches, it lives only as long as this device holds the open vault.
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { ask, closest, suggestionData, type AskFigure, type AskResult } from "../../../src/app/ask";
import { recentSearches } from "../../../src/app/query";
import type { Store } from "../../../src/vault/sync";
import type { OpenVault } from "../../../src/vault/crypto";
import { getLang, t } from "../i18n";
import { amountText, todayHere, useLang } from "./common";
import { monthText } from "./charts";
import { MARK } from "./glyphs";
import { answerLines, type LedgerPick } from "./ledger-shared";
import { MerchantName } from "./MerchantName";
import { ownNames, shownName } from "../../../src/app/names";
import { attachSheet } from "./sheet";
import { countUsage } from "./usage";

const recents = new WeakMap<OpenVault, string[]>();
let serial = 0;
type Answer = Extract<AskResult, { status: "answer" }>;

function ideas(store: Store, today: string) {
  const { category, merchant, subscription } = suggestionData(store, today, getLang());
  return [
    category ? t("askDining", { category }) : t("askPrompt"),
    merchant ? t("askMerchant", { merchant }) : t("askCountMonth"),
    t("askSubscriptions"),
    subscription ? t("askAnnual", { merchant: subscription }) : t("askTrend"),
    t("askForecast"),
  ];
}

const period = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s) ? monthText(s) : s;

function caption(answer: Answer, f: AskFigure, own: ReadonlySet<string>): string {
  switch (answer.intent) {
    case "count": return t(f.count === 1 ? "askOne" : "askCount");
    case "forecast": return t("askEstimate");
    case "yearly": return t("askYear");
    case "extreme": return t(f.least ? "askSmallest" : "askLargest", {
      label: f.extreme === "month" ? period(f.label!) : f.extreme === "merchant" ? shownName(f.label!, getLang(), own) : f.label!,
    });
    case "compare": {
      const change = f.value - f.baseline!;
      return t(change === 0 ? "askEqual" : change > 0 ? "askMore" : "askLess", {
        period: period(f.bars[0]!.label), diff: amountText(Math.abs(change), f.currency),
      });
    }
    case "average": return f.months ? t("askMonthly", { n: f.months }) : t("askMean", { n: f.count });
    default: return t(answer.income ? "askReceived" : "askSpent", { n: f.count });
  }
}

// Give refunds their own side of zero. Amounts and names stay readable without the bars.
function Breakdown({ figure, own }: { figure: AskFigure; own: ReadonlySet<string> }) {
  const { bars, chart, currency } = figure;
  if (!bars.length) return null;
  const low = Math.min(0, ...bars.map(b => b.value));
  const range = Math.max(0, ...bars.map(b => b.value)) - low || 1;
  return <ul class="ask-bars">{bars.map(({ label, value }, i) =>
    <li key={i}>
      <span>{chart === "merchants" ? <MerchantName name={label} own={own} /> : period(label)}</span>
      <strong>{amountText(value, currency)}</strong>
      <svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <rect width={100} height={6} class="spend-track" />
        <rect x={(Math.min(0, value) - low) * 100 / range} width={Math.abs(value) * 100 / range} height={6} />
      </svg>
    </li>)}</ul>;
}

function Questions({ items, run }: { items: string[]; run: (text: string) => void }) {
  return <ul class="ask-questions">{items.map(q => <li key={q}>
    <button type="button" onClick={() => run(q)}>
      <span>{q}</span>
      <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M7 6h11v11" /></svg>
    </button>
  </li>)}</ul>;
}

export function Ask({ vault, store, back, spent }: {
  vault: OpenVault; store: Store; back: () => void; spent: (pick: LedgerPick) => void;
}) {
  useLang();
  const today = todayHere(), lang = getLang();
  const suggestions = useMemo(() => ideas(store, today), [store, store.changes, today, lang]);
  const own = useMemo(() => ownNames(store), [store, store.changes]);
  const [recent, setRecent] = useState(() => recents.get(vault) ?? []);
  const [text, setText] = useState("");
  const [result, setResult] = useState<AskResult | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const next = useRef<LedgerPick | null>(null);
  const pushed = useRef(false);

  // Close this one history step before opening the evidence on its own step.
  function close() {
    if (pushed.current && history.state?.asking) history.back();
    else finish();
  }
  function finish() {
    pushed.current = false;
    dialog.current?.close();
    back();
    if (next.current) spent(next.current);
  }
  useLayoutEffect(() => {
    const sheet = dialog.current!;
    sheet.showModal();
    input.current?.focus({ preventScroll: true });
    countUsage("ask");
    const detach = attachSheet(sheet, close);
    try {
      history.pushState({ ...history.state, asking: true }, "");
      pushed.current = true;
      window.addEventListener("popstate", finish);
    } catch { /* Safari can rate-limit history. Dismissal still works. */ }
    return () => { detach(); window.removeEventListener("popstate", finish); sheet.close(); };
  }, []);

  function see({ ids, parts }: AskFigure) {
    const selections = answerLines.get(vault) ?? new Map();
    const id = performance.timeOrigin + "-" + ++serial;
    selections.set(id, { question: text, ids: new Set(ids), parts });
    if (selections.size > 10) selections.delete(selections.keys().next().value!);
    answerLines.set(vault, selections);
    next.current = { ask: id };
    close();
  }
  function run(question: string) {
    const q = question.trim();
    if (!q) return;
    const answer = ask(q, store, today);
    setText(q);
    setResult(answer);
    if (answer.status === "answer") {
      const updated = recentSearches(recent, q);
      recents.set(vault, updated);
      setRecent(updated);
    }
    input.current?.blur();
    dialog.current?.scrollTo(0, 0);
  }

  const number = result?.status === "ambiguous" ? result.number : "";
  const month = /^(?:0?[1-9]|1[0-2])$/.test(number)
    ? new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-CA", { month: "long", timeZone: "UTC" })
      .format(Date.UTC(2000, Number(number) - 1, 1)) : "";
  const clarify = (unit: string) => {
    const q = text.normalize("NFKC").trim().replace(/[?!.。]+$/, "").trim().replace(number, () => unit);
    run(q === unit ? t("askShow", { unit }) : q);
  };
  const unknown = result?.status === "unknown";
  return <dialog class="ask-sheet" aria-labelledby="ask-title" ref={dialog}
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div class="ask-content">
      <div class="sheet-handle" aria-hidden="true" />
      <div class="hero-head">
        <div>
          <h2 id="ask-title">{t("askTitle")}</h2>
          <p class="hint"><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={MARK.phone} /></svg>{t("askPrivate")}</p>
        </div>
        <button type="button" class="btn btn-quiet" aria-label={t("askClose")} onClick={close}>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <form class="field" autoComplete="off" onSubmit={e => { e.preventDefault(); run(text); }}>
        <input ref={input} type="text" aria-label={t("askField")} placeholder={t("askField")} maxLength={100}
          enterKeyHint="go" autoComplete="off" autoCorrect="off" spellcheck={false} value={text}
          onInput={e => { setText(e.currentTarget.value); setResult(null); }} />
        <button type="submit" class="btn btn-primary" aria-label={t("askTitle")} disabled={!text.trim()}>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4M5 11l7-7 7 7" /></svg>
        </button>
      </form>
      <div role="status" aria-atomic="true">
        {unknown && <p>{t("askUnknown")}</p>}
        {number && <>
          <p>{t(month ? "askWhich" : "askUnit", { number })}</p>
          <div class="chips">
            {[month, "$" + number].filter(Boolean).map(unit =>
              <button key={unit} type="button" class="btn chip" onClick={() => clarify(unit)}>{unit}</button>)}
          </div>
        </>}
        {result?.status === "answer" && <div class="ask-answer" key={text}>
          {result.chips.length > 0 && <div class="chips ask-chips">
            {result.chips.map(({ text: label, without }, i) => <button key={i} type="button" class="btn chip btn-small"
              aria-label={t("ledgerRemoveFilter", { text: label })} onClick={() => run(without)}>
              {label}<span aria-hidden="true">×</span>
            </button>)}
          </div>}
          {!result.results.length && <p>{t(result.intent === "forecast" ? "askNoForecast" : result.intent === "yearly" ? "askNoRecurring" : "askNoMatch")}</p>}
          {result.results.map(f => <section key={f.currency} class="panel">
            <p class="ask-sentence">
              <strong>{result.intent === "count" ? f.count : amountText(f.value, f.currency)}{(result.intent !== "count" || result.results.length > 1) && <small> {f.currency}</small>}</strong>
              {caption(result, f, own)}
            </p>
            <Breakdown figure={f} own={own} />
            {f.ids.length > 0 && <button type="button" class="btn btn-block btn-primary" onClick={() => see(f)}>{t("askLines")}</button>}
          </section>)}
        </div>}
      </div>
      {!result && recent.length > 0 && <section>
        <div class="ask-recent">
          <h2 class="sub">{t("askRecent")}</h2>
          <button type="button" class="link-btn" onClick={() => { recents.delete(vault); setRecent([]); }}>{t("askClear")}</button>
        </div>
        <Questions items={recent} run={run} />
      </section>}
      <section class="ask-suggestions">
        <h2 class="sub">{t("askIdeas")}</h2>
        <Questions items={unknown ? closest(text, suggestions) : suggestions} run={run} />
      </section>
    </div>
  </dialog>;
}
