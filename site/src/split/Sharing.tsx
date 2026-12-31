/**
 * 记一笔's two rows of faces (2026-12-21): who paid, one of them lit; and right under it who shares it,
 * everyone lit until a tap puts one out, with what each one bears under their face as the amount is
 * typed. A column is a person, in the order of the ledger's table (Seats.tsx): you first.
 *
 * On the left the same is said in words, and pressing them opens the sheet with the rest: several who
 * paid, shares, amounts, by the receipt. Shared one of those ways, a face opens that sheet too, since
 * there a tap can't say enough. The empty place at the end takes someone who isn't in the ledger yet.
 *
 * It took the place of two lines of words (谁付的 你 ›, 分给谁 全部 4 人平分 ›), each a sheet away from
 * being changed.
 */
import { CircleAlert, Plus, Wallet } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { MAX_MEMBERS, type Ledger, type Member } from "./core";
import { freshNames } from "./familiar";
import { money } from "./format";
import { Known } from "./Known";
import { nameFor, seated } from "./lines";
import { NAME_MAX, tidy } from "./ops";
import { Face, Tick, useLong } from "./parts";
import { newId } from "./store";
import { record } from "./syncing";
import { say } from "./words";

/** One row's words: what it is, what it says now, and whether something about it doesn't add up yet. */
type Said = { label: string; now: string; off: boolean };

export function Sharing({
  ledger,
  me,
  lang,
  paid,
  shared,
  payers,
  next,
  sharers,
  parts,
  even,
  onPaid,
  onShared,
  onPayer,
  onSharer,
  onAdd,
}: {
  ledger: Ledger;
  me: string | undefined;
  lang: Lang;
  paid: Said;
  shared: Said;
  /** whose money it was: one id, or several (then a face opens the sheet, where each one's amount is typed) */
  payers: string[];
  /** whoever should pay next has the purse on their face, while somebody else is lit */
  next: string | undefined;
  /** who bears some of it */
  sharers: string[];
  /** what each bears, in the ledger's currency; empty before there is an amount */
  parts: Record<string, number>;
  /** shared equally: a tap takes someone out, or in */
  even: boolean;
  onPaid: () => void;
  onShared: () => void;
  onPayer: (id: string) => void;
  onSharer: (id: string) => void;
  onAdd: () => void;
}) {
  const people = seated(ledger, me);
  const alone = people.length === 1;
  const several = payers.length !== 1;
  const strip = useRef<HTMLDivElement>(null);
  const long = useLong(strip, [ledger.members, lang, parts]);
  // more people than fit: whoever paid is brought into sight, picked here or in the sheet
  const payer = payers[0];
  useLayoutEffect(() => {
    const el = strip.current;
    const face = payer && el?.querySelector<HTMLElement>(`[data-payer="${CSS.escape(payer)}"]`);
    if (!el || !face) return;
    const [from, to] = [face.offsetLeft, face.offsetLeft + face.offsetWidth];
    if (from < el.scrollLeft || to > el.scrollLeft + el.clientWidth) el.scrollLeft = from - (el.clientWidth - face.offsetWidth) / 2;
  }, [payer]);
  // someone just added from here: their face, at the end of the row, comes into sight
  const count = useRef(people.length);
  useLayoutEffect(() => {
    if (people.length > count.current && strip.current) strip.current.scrollLeft = strip.current.scrollWidth;
    count.current = people.length;
  }, [people.length]);
  const amounts = Object.fromEntries(people.map((m) => [m.id, parts[m.id] ? money(parts[m.id], ledger.currency, lang) : ""]));
  // (an amount longer than a face is wide: every column takes the room, so the rows stay lined up)
  const wide = Math.max(0, ...Object.values(amounts).map((a) => a.length)) > 8;
  const head = (said: Said, open: () => void) => (
    <button type="button" className="split-field split-head" onClick={open}>
      <span>{said.label}</span>
      <strong>
        {said.off && <CircleAlert aria-hidden="true" />}
        <span>{said.now}</span>
      </strong>
    </button>
  );
  const cell = (m: Member, lit: boolean, under: ReactNode, mark?: ReactNode) => (
    <>
      <span className={`split-cell-face${lit ? " is-lit" : ""}`}>
        <Face name={m.name} ledger={ledger} id={m.id} />
        {mark}
      </span>
      {under}
      <Tick />
    </>
  );
  return (
    <div className={`split-sharing${alone ? " is-alone" : ""}`}>
      <div className="split-heads">
        {!alone && head(paid, onPaid)}
        {head(shared, onShared)}
      </div>
      <div className={`split-strip${long ? " is-long" : ""}${wide ? " is-wide" : ""}`} ref={strip}>
        {!alone && (
          <div className="split-cells is-payers" role={several ? "group" : "radiogroup"} aria-label={paid.label}>
            {people.map((m) => {
              const lit = payers.includes(m.id);
              const turn = m.id === next && !lit;
              return (
                <button
                  key={m.id}
                  type="button"
                  className="split-cell"
                  data-payer={m.id}
                  {...(several ? {} : { role: "radio", "aria-checked": lit })}
                  onClick={() => {
                    if (several) return onPaid();
                    if (!lit) haptic();
                    onPayer(m.id);
                  }}
                >
                  {cell(
                    m,
                    lit,
                    <span className="split-cell-name">{nameFor(ledger, m.id, me, lang)}</span>,
                    turn && (
                      <span className="split-seat-next" aria-hidden="true">
                        <Wallet />
                      </span>
                    ),
                  )}
                  {turn && <span className="ui-visually-hidden">{say(lang, "nextTag")}</span>}
                </button>
              );
            })}
          </div>
        )}
        <div className="split-cells is-sharers" role="group" aria-label={shared.label}>
          {people.map((m) => {
            const lit = sharers.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                className="split-cell"
                {...(even ? { role: "checkbox", "aria-checked": lit } : {})}
                onClick={() => {
                  if (!even) return onShared();
                  haptic();
                  onSharer(m.id);
                }}
              >
                <span className="ui-visually-hidden">{nameFor(ledger, m.id, me, lang)} </span>
                {cell(m, lit, <span className="split-cell-part">{lit ? amounts[m.id] : say(lang, "outOfIt")}</span>)}
              </button>
            );
          })}
          {people.length < MAX_MEMBERS && (
            <button type="button" className="split-cell is-empty" onClick={onAdd}>
              <span className="split-cell-face">
                <Plus aria-hidden="true" />
              </span>
              <span className="split-cell-name">{say(lang, "addOne")}</span>
              <Tick />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** 加一个人: a name, and they are in the ledger and in on this expense. */
export const AddPersonSheet = ({ open, onClose, ledger, lang, onAdded }: { open: boolean; onClose: () => void; ledger: Ledger; lang: Lang; onAdded: (ids: string[]) => void }) => (
  <Sheet open={open} onClose={onClose} lang={lang} category="tool" title={say(lang, "addPerson")}>
    <AddPerson
      open={open}
      ledger={ledger}
      lang={lang}
      onAdded={(ids) => {
        onAdded(ids);
        onClose();
      }}
    />
  </Sheet>
);

/** The same, on a sheet that is open already (分给谁). Several names at once come in together; those the ledger wouldn't have are left out. */
export function AddPerson({ open, ledger, lang, onAdded }: { open: boolean; ledger: Ledger; lang: Lang; onAdded: (ids: string[]) => void }) {
  const [name, setName] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    setName("");
    field.current?.focus();
  }, [open]);
  const here = ledger.members.map((m) => m.name);
  const room = MAX_MEMBERS - here.length;
  const fresh = freshNames(name, here, room);
  const taken = !fresh.length && !!tidy(name, NAME_MAX);
  const add = (names: string[]) => {
    const people = names.map((one) => ({ id: newId(), name: one })).filter((member) => record(ledger.id, { do: "member", member }));
    if (people.length) onAdded(people.map((m) => m.id));
  };
  const said = useId();
  return (
    <form
      className="split-form"
      onSubmit={(e) => {
        e.preventDefault();
        add(fresh);
      }}
    >
      <span className="field">
        <input ref={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX * 8} placeholder={say(lang, "nameHint")} aria-label={say(lang, "addPerson")} aria-describedby={said} enterKeyHint="done" autoComplete="off" />
        <Button size="sm" type="submit" disabled={!fresh.length}>
          {say(lang, "add")}
        </Button>
      </span>
      <Known here={here} room={room} ledger={ledger.id} onAdd={add} lang={lang} />
      <p className={`split-note${taken ? " is-off" : ""}`} id={said} role="status">
        {say(lang, taken ? "nameTaken" : "addHere")}
      </p>
    </form>
  );
}
