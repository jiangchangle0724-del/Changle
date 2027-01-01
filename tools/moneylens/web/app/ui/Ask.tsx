// Ask: a question in the person's own words, answered from their own records on this device (src/app/ask.ts). The sheet
// holds the question, its answer (Answer.tsx) and what is worth asking next. A question never becomes a search string on
// the Transactions history step. Like recent searches, it lives only as long as this device holds the open vault.
import { useContext, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { ask, closest, ideasOf, inTurn, respelled, withoutRest, type AskResult } from "../../../src/app/ask";
import { accounts, bookOf } from "../../../src/app/ledger";
import { ownNames } from "../../../src/app/names";
import { recentSearches } from "../../../src/app/query";
import { parseAmount } from "../../../src/core/amounts";
import { moneyOf } from "../../../src/app/onemoney";
import { telling, type Said } from "../../../src/app/say";
import type { Store } from "../../../src/vault/sync";
import type { OpenVault } from "../../../src/vault/crypto";
import { getLang, t } from "../i18n";
import { Answer } from "./Answer";
import { WAYS } from "./ask-ways";
import { ideaText, nextOf, tidied } from "./asked";
import { amountText, todayHere, useLang, WaysTo } from "./common";
import { Enter } from "./Dashboard";
import { SIGN, Sign, signOf } from "./glyphs";
import { answerLines, askedLast, type LedgerPick } from "./ledger-shared";
import { MARK } from "./marks";
import { useKeys } from "./keys";
import { useSheet } from "./sheet";
import { countUsage } from "./usage";

const recents = new WeakMap<OpenVault, string[]>();
let serial = 0;

/** Each idea by what it is about. */
const SIGNS = {
  waiting: MARK.back, tax: MARK.agreed, left: SIGN.balance, where: signOf("investing"), why: signOf("interest"), bills: MARK.month, kept: SIGN.kept, subscriptions: SIGN.recurring,
  have: signOf("pay"), largest: signOf("shopping"), often: signOf("dining"), payday: signOf("pay"), budget: signOf("fees"),
  end: signOf("interest"), endNext: signOf("interest"), christmas: signOf("gifts"), lunar: signOf("gifts"), save: MARK.look, trips: signOf("travel"),
} as const;

/** `note`: how one differs from what was asked. */
function Questions({ items, run }: { items: { text: string; sign?: string; note?: string }[]; run: (text: string) => void }) {
  return <ul class="ask-questions">{items.map(({ text, sign, note }) => <li key={text}>
    <button type="button" onClick={() => run(text)}>
      {sign && <Sign d={sign} />}
      <span>{text}{note && <small>{note}</small>}</span>
      <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M7 6h11v11" /></svg>
    </button>
  </li>)}</ul>;
}

type Asked = {
  vault: OpenVault; store: Store; back: () => void; spent: (pick: LedgerPick) => void;
  /** A question to open with: the one whose lines the person has just come back from. */
  first?: string;
};
/** `changed`: something was written down from here (「昨天火锅 86.5」 asks nothing, and can be kept: Say.tsx). */
export function Ask({ changed, ...asked }: Asked & { changed: () => void }) {
  const [told, setTold] = useState<string | null>(null), going = useRef(false);
  return told !== null ? <Enter store={asked.store} told={told} back={asked.back} changed={changed} />
    : <AskSheet {...asked} back={() => { if (!going.current) asked.back(); }} write={(text, close) => { going.current = true; close(() => setTold(text)); }} />;
}

/** `write`: what was said is to be written down: this sheet goes, and that one comes. */
function AskSheet({ vault, store, first = "", back, spent, write }: Asked & { write: (text: string, close: (then: () => void) => void) => void }) {
  useLang();
  const to = useContext(WaysTo);
  const today = todayHere(), lang = getLang(), { main } = moneyOf(store);
  const ideas = useMemo(() => ideasOf(store, today).map(({ idea }) => ({ text: ideaText(idea), sign: SIGNS[idea] })), [store, store.changes, today, lang]);
  const words = useMemo(() => {
    const categories = new Map(bookOf(store).categories.map((c) => [c.id, c[lang]]));
    return { today, own: ownNames(store), categoryText: (id: string | null) => (id === null ? undefined : categories.get(id)) ?? t("overviewUnsorted") };
  }, [store, store.changes, today, lang]);
  const held = useMemo(() => accounts(store).filter((a) => !a.closed).map((a) => a.id), [store, store.changes]);
  const [recent, setRecent] = useState(() => recents.get(vault) ?? []);
  const [text, setText] = useState(first);
  const [result, setResult] = useState<AskResult | null>(() => (first ? ask(first, store, today) : null));
  /** What it says something came to, where it asks nothing: that can be written down. */
  const tells = useMemo(() => (result ? telling(text, today) : []), [result]);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const said = useRef<HTMLParagraphElement>(null);
  /** The question answered last, for one that follows on from it ("那上个月呢"). */
  const last = useRef<string | undefined>(first || undefined);
  // (the evidence opens on its own step of the history, once this sheet's is gone)
  const close = useSheet(dialog, back, () => {
    // (a phone's keyboard would cover what can be asked with a tap: it comes when the field is pressed)
    if (first || matchMedia("(pointer: coarse)").matches) title.current?.focus({ preventScroll: true });
    else input.current?.focus({ preventScroll: true });
    if (!first) countUsage("ask");
  });
  useKeys(dialog);
  // What a screen reader hears of an answer: its words and its figure, once, and none of the picture.
  useEffect(() => {
    const cards = [...dialog.current!.querySelectorAll(".ask-card")].map((card) =>
      [...card.querySelectorAll(":scope > .month-name, :scope > .ask-word, :scope > .wallet-amount .sr-only, :scope > .month-story")].map((e) => e.textContent).join(" "));
    said.current!.textContent = cards.join(" ") || (dialog.current!.querySelector(".ask-lost")?.textContent ?? "");
  }, [result, lang]);

  function see({ ids, parts }: { ids: readonly string[]; parts?: Map<string, number> }) {
    const selections = answerLines.get(vault) ?? new Map();
    const id = performance.timeOrigin + "-" + ++serial;
    selections.set(id, { question: text, ids: new Set(ids), parts });
    if (selections.size > 10) selections.delete(selections.keys().next().value!);
    answerLines.set(vault, selections);
    onward(() => spent({ ask: id }));
  }
  /** Off to what is behind the answer, which Back from there finds again. */
  function onward(go: () => void) {
    close(() => { askedLast.keep(vault, text); go(); });
  }
  function run(question: string) {
    const q = inTurn(question.trim(), last.current, store, today);
    if (!q) return;
    const answer = ask(q, store, today);
    setText(q);
    setResult(answer);
    if (answer.status === "answer" || answer.status === "told") {
      last.current = q;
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
  const unknown = result?.status === "unknown", answered = result?.status === "answer" || result?.status === "told" ? result : null;
  /** What is offered in its place: the question with a slip in its spelling put right, or without what was not understood, and the closest of all that Ask can answer, in the language it was asked in; where none is close, of what is offered anyway. */
  const near = useMemo(() => {
    if (!unknown || result.help) return null;
    const own = /\p{Script=Han}/u.test(text) ? 0 : /[a-z]/i.test(text) ? 1 : lang === "zh" ? 0 : 1, close = closest(text, WAYS.map((w) => w[own]), 0.28);
    const kept = close.map((way) => ({ text: way, sign: SIGNS[WAYS.find((w) => w[own] === way)![2]] })), other = closest(text, ideas.map((i) => i.text));
    const mended = respelled(text, store, today), bare = mended ? null : withoutRest(text, store, today), lost = bare?.words ?? (result.word ? [result.word] : []), quoted = lost.join(lang === "zh" ? "」「" : "”, “");
    return { lost: quoted, items: [...(mended ? [{ text: tidied(mended.question), sign: MARK.look, note: t("askMend") }] : []), ...(bare ? [{ text: tidied(bare.question), sign: MARK.look, note: t("askBare", { word: quoted }) }] : []), ...[...kept, ...ideas.filter((i) => other.includes(i.text) && !close.includes(i.text))].slice(0, 3)] };
  }, [result]);
  return <dialog class="ask-sheet" aria-labelledby="ask-title" ref={dialog}
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div class="ask-content">
      <div class="sheet-handle" aria-hidden="true" />
      <div class="hero-head">
        <div>
          <h2 id="ask-title" ref={title} tabIndex={-1}>{t("askTitle")}</h2>
          <p class="hint"><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={MARK.lock} /></svg>{t("askPrivate")}</p>
        </div>
        <button type="button" class="btn btn-quiet" aria-label={t("askClose")} onClick={() => close()}>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <form class="field ask-form" autoComplete="off" onSubmit={e => { e.preventDefault(); run(text); }}>
        <input ref={input} type="text" aria-label={t("askField")} placeholder={t("askExample")} maxLength={100}
          enterKeyHint="go" autoComplete="off" autoCorrect="off" spellcheck={false} value={text}
          onInput={e => { setText(e.currentTarget.value); setResult(null); }} />
        <button type="submit" class="btn btn-primary" aria-label={t("askTitle")} disabled={!text.trim()}>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4M5 11l7-7 7 7" /></svg>
        </button>
      </form>
      <p class="sr-only" role="status" ref={said} />
      {tells.length > 0 && <section class="ask-tells">
        <h2 class="sub">{t("askTells")}</h2>
        <ul>{tells.map((one: Said, i) => <li key={i}><span>{one.what}</span><strong>{amountText(parseAmount(one.amount!, one.currency ?? main) ?? 0, one.currency ?? main)}</strong></li>)}</ul>
        <button type="button" class="btn btn-primary btn-block" onClick={() => write(text, close)}>{t("askTellsGo")}</button>
      </section>}
      {unknown && !tells.length && <p class="ask-lost">{result.help ? t("askHelp") : near?.lost ? t("askUnknownWord", { word: near.lost }) : t("askUnknown")}</p>}
      {number && !tells.length && <div class="ask-which">
        <p class="ask-lost">{t(month ? "askWhich" : "askUnit", { number })}</p>
        <div class="chips">
          {[month, "$" + number].filter(Boolean).map(unit =>
            <button key={unit} type="button" class="btn chip" onClick={() => clarify(unit)}>{unit}</button>)}
        </div>
      </div>}
      {answered && <Answer key={text} result={answered} accounts={held} words={words} ways={{ see, to: (place, at) => onward(() => to(place, at)), spent: (pick) => onward(() => spent(pick)) }} />}
      {answered && <section class="ask-next">
        <h2 class="sub">{t("askNext")}</h2>
        <div class="chips">{nextOf(answered, text, words.categoryText, today).map((q) => <button key={q} type="button" class="btn btn-small chip" onClick={() => run(q)}>{q}</button>)}</div>
        {answered.chips.length > 1 && <div class="chips ask-chips" role="group" aria-label={t("askTake")}>
          {answered.chips.map(({ text: label, without }, i) => <button key={i} type="button" class="btn chip btn-small"
            aria-label={t("ledgerRemoveFilter", { text: label })} onClick={() => run(without)}>
            {label}<span aria-hidden="true">×</span>
          </button>)}
        </div>}
      </section>}
      {!answered && !unknown && recent.length > 0 && <section>
        <div class="ask-recent">
          <h2 class="sub">{t("askRecent")}</h2>
          <button type="button" class="link-btn" onClick={() => { recents.delete(vault); setRecent([]); }}>{t("askClear")}</button>
        </div>
        <Questions items={recent.map((text) => ({ text }))} run={run} />
      </section>}
      {!answered && <section class="ask-suggestions">
        {(!unknown || tells.length > 0) && <h2 class="sub">{t("askIdeas")}</h2>}
        <Questions items={(!tells.length && near?.items) || ideas} run={run} />
      </section>}
    </div>
  </dialog>;
}
