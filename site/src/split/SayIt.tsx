/**
 * 一句话 at the ledger's foot (2026-12-22): an expense said in a line, typed or with the keyboard's microphone, and
 * under it the very row it will be in the list, changing with each word. 记好了 records it there and then, and it can be
 * taken back from the toast; 改一改 takes it to 记一笔 to be looked over first. Several at once, a line each, as a list
 * copied out of a chat is: a row each, and what the list says they come to is held against what they do. One that says who
 * owes whom from something else (之前欠小美 20, 2026-12-25) is no expense: it is the line 改金额 makes (offset.ts).
 *
 * What is read, and how: sentence.ts. On 记一笔 itself a sentence only fills the form in: Sentence.tsx.
 */
import { Check, SquarePen } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import type { FxState } from "../tools/fx";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { applyChange, type Change } from "./changes";
import { nextRot, spent, toMinor, type Expense, type Ledger } from "./core";
import { abroad, blankDraft, newExpense, saying, withSaid, type Draft } from "./draft";
import { decimalsOf, localDay, money } from "./format";
import { dayLabel, offsetLine, saidParts } from "./lines";
import { owedLine } from "./offset";
import { TodaysRates, useKeyboardUp } from "./parts";
import { ExpenseRow } from "./Row";
import { readLines } from "./sentence";
import { byFinger } from "./share";
import { newId } from "./store";
import { record } from "./syncing";
import { say } from "./words";

type Props = {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  me: string | undefined;
  lang: Lang;
  /** the field: whoever opens the sheet puts the cursor in it, in the tap itself (a phone's keyboard comes up for nothing less) */
  field: RefObject<HTMLTextAreaElement | null>;
  /** recorded: all there was, in the order it was said; which of it are bills, and where each of those had its row on the screen */
  onSaved: (ids: string[], bills: string[], from: DOMRect[]) => void;
  /** 改一改: what was read, for 记一笔 to start from */
  onEdit: (draft: Draft) => void;
};

export function SayItSheet({ open, onClose, ledger, me, lang, field, onSaved, onEdit }: Props) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [fx, setFx] = useState<FxState | null>(null);
  const list = useRef<HTMLUListElement>(null);
  // (over a phone's keyboard there is little of the screen left: the sheet draws its title in, for the row to be in sight)
  const typing = useKeyboardUp(open);
  useEffect(() => {
    if (open) setText("");
  }, [open]);
  // (several in one breath run over a line or two on a phone: the field grows with them, two lines at least, six at most)
  const [lines, setLines] = useState(2);
  useLayoutEffect(() => {
    const el = field.current;
    if (!open || !el) return;
    const was = el.rows;
    el.rows = 1;
    const { lineHeight, paddingTop, paddingBottom } = getComputedStyle(el);
    const takes = Math.round((el.scrollHeight - parseFloat(paddingTop) - parseFloat(paddingBottom)) / parseFloat(lineHeight));
    el.rows = was;
    setLines(Math.min(6, Math.max(2, text ? takes || 0 : 0)));
  }, [text, open, field]);

  const now = Date.now();
  const today = localDay(now);
  const { each, total, unread } = readLines(text, ledger.members, me, new Date(now).getDay(), today);
  const drafts = each.map(({ said }) => ({ said, draft: withSaid(blankDraft(ledger, me, now), said, ledger, fx?.rates, now) }));
  /** What was said as expenses, one after another, each with the turn for its odd cents; null for one that isn't an expense yet. */
  const made = (id: (i: number) => string, at: number) => {
    let l = ledger;
    return drafts.map(({ said, draft }, i): Change | null => {
      const to = saying(draft, l);
      if (!to) return null;
      const as = { id: id(i), at: at + i, rot: nextRot(l) };
      const change: Change = { do: "expense", expense: said.owed ? owedLine(to, as) : newExpense(to, as) };
      l = applyChange(l, change) ?? l;
      return change;
    });
  };
  const rows = made((i) => `said-${i}`, now).map((c) => (c?.do === "expense" ? (c.expense as Expense) : null));
  const shown = rows.filter((e) => e !== null);
  const ready = rows.length > 0 && shown.length === rows.length;
  const away = drafts.some(({ draft }) => abroad(draft, ledger));

  const save = () => {
    if (!ready) return;
    const at = [...(list.current?.children ?? [])].map((row) => row.getBoundingClientRect());
    const done = made(() => newId(), Date.now()).flatMap((c, i) => (c?.do === "expense" && record(ledger.id, c) ? [{ e: c.expense, at: at[i] }] : []));
    // (refused only when the ledger changed under this sheet: someone on another phone got there first)
    if (!done.length) return toast(say(lang, "notSaved"), { tone: "warning" });
    haptic(12);
    const bills = done.filter((x) => !x.e.offset);
    onSaved(done.map((x) => x.e.id), bills.map((x) => x.e.id), bills.map((x) => x.at));
  };
  // (on a computer Enter records it; a phone's Enter starts the next line, 记好了 stands right over its keyboard)
  const onKey = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || byFinger()) return;
    e.preventDefault();
    save();
  };

  const others = ledger.members.filter((m) => m.id !== me).map((m) => m.name);
  const other = others[0] ?? "";
  // (what a list says it comes to is what was spent)
  const sum = shown.reduce((a, e) => a + (e.offset ? 0 : e.amount), 0);
  const said = total === undefined ? null : toMinor(total, decimalsOf(ledger.currency));
  const alone = drafts.length === 1 && !shown.length ? drafts[0] : null;
  const owed = drafts.length === 1 && !!drafts[0].said.owed;
  /** what is still in the way, and what is worth knowing, a line each */
  const notes = !text.trim()
    ? [say(lang, "sayHow"), say(lang, "sayMany", { a: others[0] ?? say(lang, "sayMe"), b: others[1] ?? say(lang, "sayMe") }), other && spent(ledger) > 0 && say(lang, "sayOwes", { who: other })].filter((n) => !!n)
    : [
        !ready && away && !fx?.rates && say(lang, fx?.error ? "sayNoRate" : "sayRate"),
        alone && !alone.said.amount && say(lang, Object.keys(alone.said).length ? "sayAmount" : "sentenceNothing"),
        said !== null && ready && say(lang, said === sum ? "saySumRight" : "saySumOff", { sum: money(sum, ledger.currency, lang), total: money(said, ledger.currency, lang) }),
        unread.length && say(lang, "sayUnread", { what: unread.join(say(lang, "nameAnd")) }),
      ].filter((n) => !!n);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "sentenceOpen")}
      footer={
        <div className="split-dock-row">
          {/* (记一笔 is for what was spent: who owes whom is as it reads here) */}
          {drafts.length < 2 && !owed && (
            <button type="button" className="split-dock-way" disabled={!drafts.length} onClick={() => onEdit(drafts[0].draft)}>
              <SquarePen aria-hidden="true" />
              <span>{say(lang, "sayEdit")}</span>
            </button>
          )}
          <Button size={typing ? "md" : "lg"} block icon={Check} disabled={!ready} onClick={save}>
            {drafts.length > 1 ? say(lang, "sayDoneMany", { n: drafts.length }) : say(lang, "done")}
          </Button>
        </div>
      }
    >
      {away && <TodaysRates onChange={setFx} />}
      <label className={`field split-sentence-field${typing ? " is-typing" : ""}`}>
        <span className="ui-visually-hidden">{say(lang, "sentenceField")}</span>
        <textarea
          ref={field}
          rows={lines}
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          placeholder={say(lang, "sentenceExample", { who: other })}
          autoComplete="off"
          autoCapitalize="sentences"
        />
      </label>
      <div role="status">
        {!!shown.length && (
          <ul className="split-say-rows" ref={list}>
            {shown.map((e) => (
              <li key={e.id} className="split-row is-still">
                <ExpenseRow e={e} ledger={ledger} me={me} lang={lang} day={e.date && e.date !== today ? dayLabel(e.date, today, lang) : undefined} />
              </li>
            ))}
          </ul>
        )}
        {alone && (
          <ul className="split-sentence-parts">
            {owed ? (
              <li>{offsetLine({ payer: alone.draft.payer, split: { how: "equal", among: alone.draft.among.slice(0, 1) } }, ledger, me, lang)}</li>
            ) : (
              saidParts(blankDraft(ledger, me, now), alone.said, ledger, me, lang, fx?.rates, now).map((p) => <li key={p.part}>{p.text}</li>)
            )}
          </ul>
        )}
        {notes.map((n) => (
          <p key={n as string} className="split-note split-say-note">
            {n}
          </p>
        ))}
      </div>
    </Sheet>
  );
}
