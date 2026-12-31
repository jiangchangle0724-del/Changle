/**
 * 改金额 (Steve, 2026-12-25), in place on the sheet it is opened from: a transfer still to be made, or somebody's
 * statement. What they pay is made less, more, or set to a sum, and somebody else makes up the difference (offset.ts has
 * the sums). It says what comes of it before it is saved: what they then pay, and any other transfer that changes with
 * it. Under an amount, what has been changed on it so far, each with a way to take it off (Changed); and its line under
 * 账目, opened (OffsetSheet).
 */
import { Check, Diff, Split, Trash2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { Tabs } from "../ui/Tabs";
import { useToast } from "../ui/Toast";
import { balances, coveredBy, headOf, offsetEnds, lateOn, settlement, toMinor, type Expense, type Ledger, type Step } from "./core";
import { decimalsOf, money, typed as asTyped } from "./format";
import { press, totalOf, type Key } from "./input";
import { dueNow } from "./interest";
import { calledOf, coverSaid, inList, lessOrMore, nameFor, offsetLine, oneName, stepLine } from "./lines";
import { after, offsetOf, WAYS, type Sides, type Told, type Way } from "./offset";
import { NOTE_MAX } from "./ops";
import { FromTo, OneFace, Keypad, keepInSight, useRealKeys } from "./parts";
import { newId } from "./store";
import { record } from "./syncing";
import { say, type Word } from "./words";

const WAY_WORD: Record<Way, Word> = { less: "adjustLess", more: "adjustMore", to: "adjustTo" };
const SIGN: Record<Way, string> = { less: "\u2212", more: "+", to: "" };

/** More transfers than this are said as how many, or as their sum. */
const LINES_MOST = 2;

type Typed = {
  way: Way;
  text: string;
  note: string;
  /** who makes it up: the first of those who can, unless another was picked */
  other?: string;
};
const NOTHING: Typed = { way: "less", text: "", note: "" };

/** Transfers as they are said, with their interest: 老王 给 你 $50.00. */
export const said = (steps: Step[], l: Ledger, me: string | undefined, lang: Lang, now: number) =>
  steps.map((s) => `${stepLine(l, s, me, lang)} ${money(dueNow(l, s, now), l.currency, lang)}`).join(say(lang, "nameAnd"));

/** What becomes of what was changed: the transfer, or all of theirs; nothing left of it; or, of many, what they come to. */
export function comesTo(sides: Pick<Sides, "who" | "on">, comes: { ledger: Ledger; own: Step[] }, me: string | undefined, lang: Lang, now: number): string {
  const { ledger: l, own } = comes;
  if (own.length && own.length <= LINES_MOST) return said(own, l, me, lang, now);
  const who = oneName(l, sides.who, me, lang);
  if (!own.length) return sides.on ? say(lang, "adjustNoneHere") : say(lang, "adjustNone", { who });
  const pays = (balances(l)[sides.who] ?? 0) < 0;
  return say(lang, pays ? "adjustAllPays" : "adjustAllGets", { who, amount: money(own.reduce((sum, s) => sum + dueNow(l, s, now), 0), l.currency, lang) });
}

/**
 * Changing an amount on the sheet it is opened from. `begin` starts it; while it is on, `body` and `ends` stand in for
 * the sheet's own and its footer. Saved, the sheet closes (`onSaved`) and the toast says what it came to, with 撤销.
 */
export function useAdjusting({ ledger, sides, me, lang, now, keyboard, onSaved }: { ledger: Ledger; /** what would be changed; null: nothing can be */ sides: Sides | null; me: string | undefined; lang: Lang; now: number; /** the phone's own keyboard is up, for the why */ keyboard: boolean; onSaved: () => void }): { on: boolean; begin: () => void; stop: () => void; body: ReactNode; ends: ReactNode } {
  const toast = useToast();
  const [at, setAt] = useState<Typed | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const decimals = decimalsOf(ledger.currency);
  const other = sides && at ? (at.other && sides.others.includes(at.other) ? at.other : sides.others[0]) : undefined;
  const comes = useMemo(() => {
    if (!sides || !at?.text || !other) return null;
    const typed = toMinor(totalOf(at.text, decimals), decimals);
    const line = typed === null ? null : offsetOf(ledger, { sides, other, way: at.way, typed }, { id: "?", at: now, note: at.note });
    const then = line && after(ledger, line, sides);
    return then && { line, ...then };
  }, [ledger, sides, at, other, decimals, now]);
  const type = (k: Key) => setAt((a) => a && { ...a, text: press(a.text, k, decimals) });
  const on = !!sides && !!at;
  useRealKeys(on, type);
  // (what was tapped to get here, or back, is gone: a screen reader goes on from what took its place)
  const back = useRef(false);
  useEffect(() => {
    if (on || back.current) document.querySelector<HTMLElement>(`dialog[open] ${on ? ".split-adjust [role=radio]" : ".split-adjust-open button"}`)?.focus({ preventScroll: true });
    back.current = false;
  }, [on]);
  // What comes of it is said over the keys, and grows as it is typed. The sheet grows upwards for it; but in one as tall as
  // the phone already the keys go down, from under the finger on its way to the next one. So the list goes along: the
  // keys stay as far from its foot as they were. (From its foot: an iPhone's sheet is only put back on the screen's
  // edge a moment after it has grown, ui/screenAnchor.ts.)
  // (The screen another height since, a browser's bar come or gone: the list is shorter for that, and nothing has to go along.)
  const stood = useRef<{ over: number; high: number } | null>(null);
  useLayoutEffect(() => {
    const keys = box.current?.querySelector(".split-keys");
    const list = keys?.closest(".ui-sheet-body");
    if (!keys || !list) return void (stood.current = null);
    const over = () => list.getBoundingClientRect().bottom - keys.getBoundingClientRect().top;
    const high = window.innerHeight;
    if (stood.current?.high === high) list.scrollTop += stood.current.over - over();
    stood.current = { over: over(), high };
  });
  const stop = () => setAt(null);
  const begin = () => setAt(NOTHING);
  if (!sides || !at) return { on: false, begin, stop, body: null, ends: null };

  const change = (part: Partial<Typed>) => setAt({ ...at, ...part });
  const save = () => {
    if (!comes?.line) return;
    const id = newId();
    if (!record(ledger.id, { do: "expense", expense: { ...comes.line, id, at: Date.now() } })) return toast(say(lang, "notSaved"), { tone: "warning" });
    haptic(12);
    toast(say(lang, "adjustDone", { line: comesTo(sides, comes, me, lang, now) }), { action: { label: say(lang, "undo"), onClick: () => record(ledger.id, { do: "out", entry: id, at: Date.now() }) } });
    stop();
    onSaved();
  };
  const shown = `${at.text ? SIGN[at.way] : ""}${asTyped(at.text ? totalOf(at.text, decimals) : "0", ledger.currency, lang)}`;
  // (with its interest, as the page has it)
  const was = say(lang, "adjustWas", { amount: money(unpaidOf(ledger, sides).reduce((sum, s) => sum + dueNow(ledger, s, now), 0), ledger.currency, lang) });
  const extra = comes ? comes.own.reduce((sum, s) => sum + lateOn(comes.ledger, s, now), 0) : 0;
  // (all of it on the sheet, nothing to scroll: a key goes in as the finger comes down)
  const still = () => {
    const list = box.current?.closest(".ui-sheet-body");
    return !!list && list.scrollHeight <= list.clientHeight + 1;
  };
  return {
    on: true,
    begin,
    stop,
    body: (
      <div className="split-adjust" ref={box}>
        <Tabs<Way> variant="segmented" label={say(lang, "adjustHow")} value={at.way} onChange={(way) => change({ way })} items={WAYS.map((key) => ({ key, label: say(lang, WAY_WORD[key]) }))} />
        <p className={`split-figure ${sizeClass(shown)}${at.text ? "" : " is-empty"}`}>{shown}</p>
        {/* what comes of it, as it is typed */}
        <div className="split-adjust-is" role="status">
          <strong>{comes ? comesTo(sides, comes, me, lang, now) : was}</strong>
          {comes && <span>{extra ? `${was} · ${say(lang, "lateIn", { amount: money(extra, ledger.currency, lang) })}` : was}</span>}
          {comes && comes.around.length > 0 && <span>{comes.around.length > LINES_MOST ? say(lang, "adjustAroundMany", { n: comes.around.length }) : say(lang, "adjustAround", { lines: said(comes.around, comes.ledger, me, lang, now) })}</span>}
        </div>
        {sides.others.length > 1 && (
          <Tabs
            variant="segmented"
            label={say(lang, "adjustWho")}
            value={other ?? ""}
            onChange={(id) => change({ other: id })}
            items={sides.others.map((id) => ({ key: id, label: id === me ? say(lang, "adjustWhoYou") : say(lang, "adjustWhoThey", { who: nameFor(ledger, id, me, lang) }) }))}
          />
        )}
        {!keyboard && <Keypad decimals={decimals} lang={lang} still={still} onKey={type} />}
        <label className="split-field split-adjust-why">
          <span>{say(lang, "adjustNote")}</span>
          <input type="text" value={at.note} maxLength={NOTE_MAX} placeholder={say(lang, "adjustNoteHint")} enterKeyHint="done" onFocus={(e) => keepInSight(e.target)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} onChange={(e) => change({ note: e.target.value })} />
        </label>
      </div>
    ),
    ends: (
      <div className="split-adjust-ends">
        <Button
          tone="quiet"
          size="lg"
          onClick={() => {
            back.current = true;
            stop();
          }}
        >
          {say(lang, "adjustBack")}
        </Button>
        <Button size="lg" block icon={Check} disabled={!comes?.line} onClick={save}>
          {say(lang, "adjustSave")}
        </Button>
      </div>
    ),
  };
}

const unpaidOf = (l: Ledger, { who, on }: Sides) => settlement(l).steps.filter((s) => !s.paid && (on ? s.from === on[0] && s.to === on[1] : s.from === who || s.to === who));

/** 改金额, the button that starts it. */
export const AdjustButton = ({ lang, onClick }: { lang: Lang; onClick: () => void }) => (
  <span className="split-adjust-open">
    <Button tone="quiet" size="sm" icon={Diff} onClick={onClick}>
      {say(lang, "adjust")}
    </Button>
  </span>
);

/** What was changed on an amount so far, each with a way to take it off; and between whom, where it isn't a transfer between those two themselves. */
export function Changed({ ledger, told, amount, on, me, lang, mayChange, onOff }: { ledger: Ledger; told: Told[]; /** the amount as it is now */ amount: number; /** the transfer it is, from and to; none: all that somebody pays, or gets */ on?: [string, string]; me: string | undefined; lang: Lang; mayChange: boolean; /** one was taken off */ onOff?: (e: Expense) => void }) {
  const toast = useToast();
  // (taken off: the amount above goes back by itself; a toast would sit behind the sheet, so it is only said aloud)
  const [off, setOff] = useState(false);
  // (all there is of it is there for them, or it went the other way before: then between whom, not less or more)
  const plain = amount - told.reduce((sum, t) => sum + t.by, 0) > 0;
  return (
    <>
      <span className="ui-visually-hidden" role="status">
        {off ? say(lang, "adjustedOff") : ""}
      </span>
      {told.length > 0 && (
        <ul className="split-changed">
          {told.map(({ e, by }) => {
            const two = Object.values(offsetEnds(e)).map((id) => headOf(ledger, id));
            const whose = offsetLine(e, ledger, me, lang);
            const line = e.covers ? coverSaid(ledger, [{ who: e.payer, by }], me, lang, headOf(ledger, e.payer) === on?.[1]) : !plain ? `${whose} ${money(e.amount, ledger.currency, lang)}` : on && two.every((id) => on.includes(id)) ? lessOrMore(by, ledger.currency, lang) : `${lessOrMore(by, ledger.currency, lang)} · ${whose}`;
            return (
              <li key={e.id}>
                <span>
                  {line}
                  {e.note && ` · ${e.note}`}
                </span>
                {mayChange && (
                  <button
                    type="button"
                    aria-label={e.covers ? say(lang, "coverApartWho", { who: inList(ledger, e.payer, me, lang) }) : say(lang, "adjustOff", { what: e.note ? `${line} ${e.note}` : line })}
                    onClick={() => {
                      if (!record(ledger.id, { do: "out", entry: e.id, at: Date.now() })) return toast(say(lang, "notSaved"), { tone: "warning" });
                      haptic(6);
                      setOff(true);
                      onOff?.(e);
                    }}
                  >
                    {e.covers ? <Split aria-hidden="true" /> : <X aria-hidden="true" />}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/** A changed amount's line under 账目, opened: between whom, how much, why, and taking it off. */
export function OffsetSheet({ ledger, id, me, lang, mayChange, onRemove, onClose }: { ledger: Ledger; /** the entry open; null: none */ id: string | null; me: string | undefined; lang: Lang; mayChange: boolean; onRemove: (id: string) => void; onClose: () => void }) {
  const found = ledger.entries.find((e): e is Expense => e.id === id && e.kind === "expense" && !!e.offset && e.gone === undefined);
  const last = useRef(found);
  if (found) last.current = found;
  const e = last.current;
  const ends = e && offsetEnds(e);
  // (代付: what it comes to so far)
  const comes = e?.covers ? coveredBy(ledger, e) : null;
  const sum = money(Math.abs(comes ?? e?.amount ?? 0), ledger.currency, lang);
  return (
    <Sheet
      open={!!found}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={e ? (calledOf(e, lang) ?? "") : ""}
      footer={
        e &&
        mayChange && (
          <Button tone="quiet" size="lg" block icon={e.covers ? Split : Trash2} onClick={() => (onClose(), onRemove(e.id))}>
            {say(lang, e.covers ? "coverRemove" : "offsetRemove")}
          </Button>
        )
      }
    >
      {e && ends && (
        <div className="split-step">
          {comes === null ? (
            <FromTo ledger={ledger} from={ends.from} to={ends.to} />
          ) : (
            <span className="split-one-big">
              <OneFace ledger={ledger} id={ends.to} />
            </span>
          )}
          <p className={`split-figure ${sizeClass(sum)}`}>{sum}</p>
          <p className="split-note">{offsetLine(e, ledger, me, lang, comes ?? 0)}</p>
          <p className="split-note">{comes === null ? say(lang, "offsetBody") : say(lang, "coverBody", { who: inList(ledger, headOf(ledger, ends.to), me, lang) })}</p>
        </div>
      )}
    </Sheet>
  );
}
