/**
 * 代付 (Steve, 2026-12-25; 2026-12-30: 点了代付后里面只会有一个谁替他付的选项), in place on the sheet it is opened from: a transfer
 * still to be made, or somebody's statement (cover.ts has the sums). One question, who pays for them, and one tap on
 * whoever does: you first, then who pays the same people; whoever it is to can let it go. From then on the two are one here,
 * and what that comes to is said over the button before it is saved. Two who came as one in another of this phone's
 * ledgers are ticked to begin with. And of two who are one, whose is what, and splitting them up again (Together).
 */
import { Check, HandCoins, Split } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";
import { comesTo, said } from "./Adjust";
import { coverOf, headOf, oneWith, ownParts, settlement, type Ledger } from "./core";
import { afterCover, cameAsOne, coverLine, owes, takersOf } from "./cover";
import { money } from "./format";
import { dueNow } from "./interest";
import { inList, nameFor, oneName, personStands } from "./lines";
import { Face, OneFace } from "./parts";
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
        {/* what comes of it, over the button: the list may be longer than the screen */}
        <p className="split-adjust-is" role="status">
          {comes ? (
            <>
              <strong>{result}</strong>
              <span>{say(lang, "coverOne", { who: oneName(comes.ledger, comes.who, me, lang) })}</span>
              {comes.around.length > 0 && <span>{comes.around.length > 2 ? say(lang, "adjustAroundMany", { n: comes.around.length }) : say(lang, "adjustAround", { lines: said(comes.around, comes.ledger, me, lang, now) })}</span>}
            </>
          ) : (
            <span>{say(lang, "coverPick")}</span>
          )}
        </p>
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
