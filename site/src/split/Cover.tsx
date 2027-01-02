/**
 * 代付 (Steve, 2026-12-25; 2026-12-30: 点了代付后里面只会有一个谁替他付的选项), in place on the sheet it is opened from: a transfer
 * still to be made, or somebody's statement (cover.ts has the sums). One question, who pays for them, and one tap on
 * whoever does: you first, then who pays the same people; whoever it is to can let it go. From then on the two are one here,
 * and what that comes to is said over the button before it is saved. Two who came as one in another of this phone's
 * ledgers are ticked to begin with. And of two who are one, whose is what, and splitting them up again (Together).
 *
 * From the ledger's own page it is asked the other way round (CoverSheet): who pays, you to begin with, and whom for.
 */
import { Check, HandCoins, Split } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Button } from "../ui/Button";
import { Pill } from "../ui/Pill";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { comesTo, said } from "./Adjust";
import { coverOf, headOf, oneWith, ownParts, settlement, type Ledger } from "./core";
import { afterCover, cameAsOne, coverLine, coverSeveral, owes, payableBy, seatsOf, takersOf, type Comes } from "./cover";
import { money } from "./format";
import { dueNow } from "./interest";
import { useDay } from "./Late";
import { inList, nameFor, oneName, personStands, seated } from "./lines";
import { Face, OneFace, Tick, useLong } from "./parts";
import { tonesOf } from "./people";
import { Pick, Picks } from "./Picks";
import { newId, useSaved } from "./store";
import { record } from "./syncing";
import { say } from "./words";

/** What it is opened from: whose, and the one of their transfers, when it is one. */
export type Whose = { who: string; to?: string };

const named = (l: Ledger, id: string) => l.members.find((m) => m.id === id)?.name.trim().toLowerCase() ?? "";

/** Whether there is anything of theirs somebody else could pay. */
export const canCover = (l: Ledger, { who }: Whose): boolean => owes(l, who) && takersOf(l, who).length > 0;

/** `begin` starts it; while it is on, `body` and `ends` stand in for the sheet's own and its footer. Saved, the sheet closes (`onSaved`) and the toast says what it came to, with 撤销. */
export function useCovering({ ledger, whose, me, lang, now, onSaved }: { ledger: Ledger; /** null: nothing here can be */ whose: Whose | null; me: string | undefined; lang: Lang; now: number; onSaved: () => void }): { on: boolean; begin: () => void; stop: () => void; body: ReactNode; ends: ReactNode } {
  const toast = useToast();
  const saved = useSaved();
  const [at, setAt] = useState<{ taker?: string } | null>(null);
  const who = whose?.who;
  const to = whose?.to;
  const taker = at?.taker;
  /** Those who came as one with them before first, whoever paid then. */
  const before = useMemo(() => {
    const pairs = who && at ? cameAsOne(saved.ledgers.filter((l) => l.id !== ledger.id)) : new Set<string>();
    return (id: string) => !!who && pairs.has(`${named(ledger, id)}|${named(ledger, who)}`);
  }, [saved, ledger, who, !at]);
  const takers = useMemo(() => (who && at ? [...takersOf(ledger, who, to, me)].sort((a, b) => Number(before(b)) - Number(before(a))) : []), [ledger, who, to, me, before, !at]);
  const comes = useMemo(() => {
    const line = who && taker ? coverLine(ledger, { from: taker, to: who }, { id: "?", at: now }) : null;
    const then = line && afterCover(ledger, line);
    return then && { line, ...then };
  }, [ledger, who, taker, now]);
  const on = !!who && !!at;
  // (what was tapped to get here, or back, is gone: a screen reader goes on from what took its place)
  const back = useRef(false);
  useEffect(() => {
    if (on || back.current) document.querySelector<HTMLElement>(`dialog[open] ${on ? ".split-cover [role=radio]" : ".split-cover-open button"}`)?.focus({ preventScroll: true });
    back.current = false;
  }, [on]);
  const stop = () => setAt(null);
  const begin = () => {
    if (!who) return;
    // (the two who came as one before: ticked already)
    const pairs = cameAsOne(saved.ledgers.filter((l) => l.id !== ledger.id));
    setAt({ taker: takersOf(ledger, who, to, me).find((id) => pairs.has(`${named(ledger, id)}|${named(ledger, who)}`)) });
  };
  if (!who || !at) return { on: false, begin, stop, body: null, ends: null };

  const title = say(lang, "coverWho", { who: oneName(ledger, who, me, lang, true) });
  const tones = tonesOf(ledger.members);
  const steps = settlement(ledger).steps.filter((s) => !s.paid);
  const theirs = steps.filter((s) => s.from === who);
  const result = comes ? comesTo({ who: comes.who }, comes, me, lang, now) : "";
  const save = () => {
    if (!comes?.line) return;
    const id = newId();
    if (!record(ledger.id, { do: "expense", expense: { ...comes.line, id, at: Date.now() } })) return toast(say(lang, "notSaved"), { tone: "warning" });
    haptic(12);
    toast(say(lang, "coverDone", { line: result }), { action: { label: say(lang, "undo"), onClick: () => record(ledger.id, { do: "out", entry: id, at: Date.now() }) } });
    stop();
    onSaved();
  };
  return {
    on: true,
    begin,
    stop,
    body: (
      <div className="split-cover">
        <h3 className="split-subhead">{title}</h3>
        <Picks label={title} one>
          {takers.map((id) => {
            const own = steps.filter((s) => s.from === id);
            const small = before(id) ? say(lang, "coverAgain") : id === to || theirs.every((s) => s.to === id) ? say(lang, "coverSelf") : own.length ? say(lang, "coverNow", { amount: money(own.reduce((all, s) => all + dueNow(ledger, s, now), 0), ledger.currency, lang) }) : undefined;
            return (
              <Pick
                key={id}
                one
                on={taker === id}
                tone={tones[id]}
                face={<OneFace ledger={ledger} id={id} />}
                line={oneName(ledger, id, me, lang)}
                small={small}
                onTap={() => {
                  haptic();
                  setAt({ taker: id });
                }}
              />
            );
          })}
        </Picks>
      </div>
    ),
    ends: (
      <div className="split-cover-ends">
        <WhatComes comes={comes} empty={say(lang, "coverPick")} me={me} lang={lang} now={now} />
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
          <Button size="lg" block icon={Check} disabled={!comes} onClick={save}>
            {say(lang, "coverSave")}
          </Button>
        </div>
      </div>
    ),
  };
}

/** What comes of it, over the button: the list may be longer than the screen. `first`: what is being done, where that isn't plain from the sheet. */
function WhatComes({ comes, empty, first, me, lang, now }: { comes: Comes | null; /** nobody picked yet: what to tap */ empty: string; first?: string; me: string | undefined; lang: Lang; now: number }) {
  const then = comes && comesTo({ who: comes.who }, comes, me, lang, now);
  return (
    <p className="split-adjust-is" role="status">
      {comes ? (
        <>
          <strong>{first ?? then}</strong>
          {first && <span>{then}</span>}
          <span>{say(lang, "coverOne", { who: oneName(comes.ledger, comes.who, me, lang) })}</span>
          {comes.around.length > 0 && <span>{comes.around.length > 2 ? say(lang, "adjustAroundMany", { n: comes.around.length }) : say(lang, "adjustAround", { lines: said(comes.around, comes.ledger, me, lang, now) })}</span>}
        </>
      ) : (
        <span>{empty}</span>
      )}
    </p>
  );
}

/** Whether somebody here could pay for somebody else: there is something to pay that isn't yours. */
export const canPayFor = (l: Ledger, me: string | undefined): boolean => payableBy(l, seatsOf(l, l.members, me), me === undefined ? undefined : headOf(l, me)).length > 0 && seatsOf(l, l.members, me).length > 1;

/** From this many who owe, 全选 is offered: 这顿我请. */
const ALL_FROM = 3;

/**
 * 替别人付 (Steve, 2027-01-01, on the ledger's page: 这个上面应该要有一个替别人支付的选项): who pays, a row of faces with you lit to
 * begin with; whom for, as many as they like, each with what they have to pay; and over the button what comes of it. From
 * then on they are one with whoever pays, as from 代付 on their own sheet.
 */
export function CoverSheet({ open, onClose, ledger, me, lang }: { open: boolean; onClose: () => void; ledger: Ledger; me: string | undefined; lang: Lang }) {
  const toast = useToast();
  const saved = useSaved();
  const now = useDay();
  const you = me === undefined ? undefined : headOf(ledger, me);
  const [payer, setPayer] = useState(you);
  const [whom, setWhom] = useState<string[]>([]);
  // (each time it opens: you pay, for nobody yet)
  useLayoutEffect(() => {
    if (!open) return;
    setPayer(you);
    setWhom([]);
  }, [open]);
  const strip = useRef<HTMLDivElement>(null);
  const long = useLong(strip, [ledger.members, lang, open]);
  const seats = seatsOf(ledger, seated(ledger, me), me);
  const before = useMemo(() => {
    const pairs = open ? cameAsOne(saved.ledgers.filter((l) => l.id !== ledger.id)) : new Set<string>();
    return (id: string) => payer !== undefined && pairs.has(`${named(ledger, payer)}|${named(ledger, id)}`);
  }, [saved, ledger, payer, open]);
  const can = open ? payableBy(ledger, seats, payer, before) : [];
  // (somebody who was picked may have paid meanwhile, or be the one who pays now)
  const picked = can.filter((id) => whom.includes(id));
  const comes = useMemo(() => (open && payer !== undefined && picked.length ? coverSeveral(ledger, payer, picked, now) : null), [open, ledger, payer, picked.join(), now]);
  const steps = settlement(ledger).steps.filter((s) => !s.paid);
  /** what somebody has to transfer as things are, with any interest */
  const due = (id: string) => steps.reduce((sum, s) => (s.from === id ? sum + dueNow(ledger, s, now) : sum), 0);
  const sum = (n: number) => money(n, ledger.currency, lang);
  const tones = tonesOf(ledger.members);
  const save = () => {
    const made = payer === undefined ? null : coverSeveral(ledger, payer, picked, Date.now(), () => newId());
    const ids = made ? made.lines.flatMap((e) => (record(ledger.id, { do: "expense", expense: e }) ? [e.id] : [])) : [];
    // (refused only when the ledger changed under this sheet: someone on another phone got there first)
    if (!made || !ids.length) return toast(say(lang, "notSaved"), { tone: "warning" });
    haptic(12);
    toast(say(lang, "coverDone", { line: doing }), { action: { label: say(lang, "undo"), onClick: () => ids.forEach((entry) => record(ledger.id, { do: "out", entry, at: Date.now() })) } });
    onClose();
  };
  /** 你替小美、阿杰付 $100.00 */
  const doing =
    payer === undefined || !picked.length
      ? ""
      : say(lang, payer === me || oneWith(ledger, payer).length > 1 ? "coverForUs" : "coverForOne", {
          who: oneName(ledger, payer, me, lang),
          whom: picked.length > 2 ? say(lang, "coverMany", { n: picked.length }) : picked.map((id) => oneName(ledger, id, me, lang, true)).join(say(lang, "nameAnd")),
          amount: sum(picked.reduce((all, id) => all + due(id), 0)),
        });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "coverFor")}
      footer={
        <div className="split-cover-ends">
          <WhatComes comes={comes} empty={say(lang, payer === undefined ? "coverPick" : "coverForPick")} first={doing} me={me} lang={lang} now={now} />
          <Button size="lg" block icon={Check} disabled={!comes} onClick={save}>
            {say(lang, "coverSave")}
          </Button>
        </div>
      }
    >
      <div className="split-cover">
        <h3 className="split-subhead">{say(lang, "coverPayer")}</h3>
        <div className={`split-strip split-cover-payers${long ? " is-long" : ""}`} ref={strip}>
          <div className="split-cells is-payers" role="radiogroup" aria-label={say(lang, "coverPayer")}>
            {seats.map((id) => (
              <button
                key={id}
                type="button"
                className="split-cell"
                role="radio"
                aria-checked={id === payer}
                onClick={() => {
                  if (id !== payer) haptic();
                  setPayer(id);
                }}
              >
                <span className={`split-cell-face${id === payer ? " is-lit" : ""}`}>
                  <OneFace ledger={ledger} id={id} />
                </span>
                <span className="split-cell-name">{oneName(ledger, id, me, lang)}</span>
                <Tick />
              </button>
            ))}
          </div>
        </div>
        <div className="split-cover-head">
          <h3 className="split-subhead">
            {say(lang, "coverWhom")} <small>{say(lang, "coverWhomHint")}</small>
          </h3>
          {can.length >= ALL_FROM && (
            <Pill
              kind="toggle"
              tone={picked.length === can.length ? "tool" : "neutral"}
              selected={picked.length === can.length}
              onToggle={(on) => {
                haptic();
                setWhom(on ? can : []);
              }}
            >
              {say(lang, "everyone")}
            </Pill>
          )}
        </div>
        {can.length ? (
          <Picks label={say(lang, "coverWhom")}>
            {can.map((id) => (
              <Pick
                key={id}
                on={picked.includes(id)}
                tone={tones[id]}
                face={<OneFace ledger={ledger} id={id} />}
                line={oneName(ledger, id, me, lang)}
                small={before(id) ? say(lang, "coverAgain") : undefined}
                amount={sum(due(id))}
                way="is-owing"
                onTap={() => {
                  haptic();
                  setWhom((was) => (was.includes(id) ? was.filter((x) => x !== id) : [...was, id]));
                }}
              />
            ))}
          </Picks>
        ) : (
          <p className="split-note">{say(lang, "coverNobody")}</p>
        )}
      </div>
    </Sheet>
  );
}

/** 代付, the button that starts it. */
export const CoverButton = ({ lang, onClick }: { lang: Lang; onClick: () => void }) => (
  <span className="split-cover-open">
    <Button tone="quiet" size="sm" icon={HandCoins} onClick={onClick}>
      {say(lang, "cover")}
    </Button>
  </span>
);

/** Takes the line that makes somebody one with whoever pays for them out again: each on their own, with 撤销 to have it back. */
export function useSplitUp(ledger: Ledger, lang: Lang): (who: string) => void {
  const toast = useToast();
  return (who) => {
    const e = coverOf(ledger, who);
    if (!e) return;
    if (!record(ledger.id, { do: "out", entry: e.id, at: Date.now() })) return toast(say(lang, "notSaved"), { tone: "warning" });
    haptic(6);
    toast(say(lang, "coverApartDone"), { action: { label: say(lang, "undo"), onClick: () => record(ledger.id, { do: "back", entry: e.id }) } });
  };
}

/** Those who are one here, on their sheet: what of it is each one's own, who makes the transfers, and splitting one off again. Nothing for somebody on their own. */
export function Together({ ledger, id, me, lang, mayChange, onApart }: { ledger: Ledger; id: string; me: string | undefined; lang: Lang; mayChange?: boolean; /** one split off: its sheet can go, with what was done and 撤销 on the page behind it */ onApart?: () => void }) {
  const split = useSplitUp(ledger, lang);
  const all = oneWith(ledger, id);
  if (all.length < 2) return null;
  const own = ownParts(ledger);
  const head = headOf(ledger, id);
  return (
    <div className="split-one">
      <h3 className="ui-visually-hidden">{say(lang, "coverParts")}</h3>
      <ul>
        {all.map((x) => {
          const stands = personStands({ net: own[x] });
          return (
            <li key={x}>
              <Face name={ledger.members.find((m) => m.id === x)?.name ?? ""} ledger={ledger} id={x} />
              <span className="split-one-who">
                <strong>{nameFor(ledger, x, me, lang)}</strong>
                <small>
                  {say(lang, stands.word)}
                  {stands.amount !== null && ` ${money(stands.amount, ledger.currency, lang)}`}
                </small>
              </span>
              {x !== head && mayChange && (
                <Button
                  tone="quiet"
                  size="sm"
                  icon={Split}
                  onClick={() => {
                    split(x);
                    onApart?.();
                  }}
                >
                  <span aria-hidden="true">{say(lang, "coverApart")}</span>
                  <span className="ui-visually-hidden">{say(lang, "coverApartWho", { who: inList(ledger, x, me, lang) })}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="split-note">{say(lang, "coverBetween")}</p>
    </div>
  );
}
