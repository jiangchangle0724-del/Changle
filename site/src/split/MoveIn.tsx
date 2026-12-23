/**
 * 从 Splitwise 搬过来, from the sheet that starts a ledger: how to get the file out of there, then the ledger it
 * becomes, before anything is kept: its name with its little world, and everyone's face with what they stand at (the
 * same as there), so it can be seen to be right. One tap says which of them you are, one more moves it in, and its
 * page comes up with the invitation open, for everybody else. What the file says is worked out in splitwise.ts.
 */
import { Check, CircleAlert, FileUp } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { track } from "../lib/track";
import { savedName, saveName } from "../online/config";
import { go } from "../router";
import type { FxState } from "../tools/fx";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { balances, expensesOf, MAX_MEMBERS, spent, transfersOf } from "./core";
import { brief, currencyName, money } from "./format";
import { justStarted } from "./invites";
import { abroad, LINES_MOST, movedLedger, readSplitwise, textOf, type MovedIn } from "./splitwise";
import { LEDGER_NAME_MAX, tidy } from "./ops";
import { Face, TodaysRates } from "./parts";
import { toneOf } from "./People";
import { newId, useSaved } from "./store";
import { openLedger } from "./syncing";
import { turn } from "./turns";
import { say } from "./words";
import { WorldPicture } from "./World";
import { worldFor } from "./worldname";

/** A group's file is a few hundred KB at the most: anything far bigger is something else, chosen by mistake. */
const BIGGEST = 5_000_000;

/** Which of them this phone's owner is, by the name they go by here: the same, or the only one whose first name it is. */
function meAmong(people: string[], known: string): number | null {
  const [me, ...all] = [known, ...people].map((n) => n.trim().toLowerCase());
  if (!me) return null;
  const same = all.indexOf(me);
  const first = all.flatMap((n, i) => (n.split(" ")[0] === me.split(" ")[0] ? [i] : []));
  return same >= 0 ? same : first.length === 1 ? first[0] : null;
}

export function MoveIn({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: Lang }) {
  const { me: user } = useAccount();
  const saved = useSaved();
  const input = useRef<HTMLInputElement>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [moved, setMoved] = useState<MovedIn | null>(null);
  const [name, setName] = useState("");
  const [me, setMe] = useState<number | null>(null);
  const [fx, setFx] = useState<FxState | null>(null);

  const choose = async (file: File) => {
    const got = file.size > BIGGEST ? null : readSplitwise(textOf(await file.arrayBuffer()), file.name);
    if (!got) return setTrouble(say(lang, "moveInNotIt"));
    if (!("name" in got)) return setTrouble(say(lang, "moveInTooBig", { people: got.people, lines: got.lines, most: MAX_MEMBERS, mostLines: LINES_MOST }));
    if (!got.lines.length) return setTrouble(got.strange.length ? say(lang, "moveInAllStrange", { codes: codes(got) }) : say(lang, "moveInNothing"));
    haptic(8);
    setTrouble(null);
    setName(got.name || say(lang, "moveInName"));
    setMe(meAmong(got.people, user?.name || savedName()));
    setMoved(got);
  };

  // the ledger it becomes, everything in it: what the faces say they stand at is what they will. (Its name is only put on at the end, so typing it works nothing out again.)
  const other = moved ? abroad(moved) : [];
  const waiting = other.length > 0 && !fx?.rates;
  const built = useMemo(() => (moved && !waiting ? movedLedger(moved, "-", newId, fx?.rates ?? null) : null), [moved, waiting]);
  const nets = built ? balances(built.filled) : {};
  const called = tidy(name, LEDGER_NAME_MAX);

  const move = () => {
    if (!built || me === null || !called) return;
    const mine = built.ledger.members[me];
    track(saved.held.length ? "again" : "start", "split");
    openLedger({ ...built.ledger, name: called }, mine.id, built.changes);
    if (!user && !savedName().trim()) saveName(mine.name);
    justStarted(built.ledger.id);
    turn("next", () => go({ kind: "split", id: built.ledger.id }), true);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "moveIn")}
      footer={
        moved ? (
          <Button size="lg" block disabled={!built || me === null || !called} busy={waiting && !fx?.error} onClick={move}>
            {say(lang, me === null ? "moveInWhoFirst" : "moveInDo")}
          </Button>
        ) : (
          <Button size="lg" block icon={FileUp} onClick={() => input.current?.click()}>
            {say(lang, "moveInChoose")}
          </Button>
        )
      }
    >
      <input
        ref={input}
        className="ui-visually-hidden"
        type="file"
        accept=".csv,text/csv,text/comma-separated-values,text/plain,application/csv,application/vnd.ms-excel"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const [file] = e.target.files ?? [];
          // (so the same one can be chosen again)
          e.target.value = "";
          if (file) void choose(file);
        }}
      />
      {!moved ? (
        <div className="split-form">
          <p className="split-move-why">{say(lang, "moveInWhy")}</p>
          <ol className="split-steps">
            {(["moveInStep1", "moveInStep2", "moveInStep3"] as const).map((step, i) => (
              <li key={step}>
                <span className="split-step-number" aria-hidden="true">
                  {i + 1}
                </span>
                {say(lang, step)}
              </li>
            ))}
          </ol>
          <div role="alert">
            {trouble && (
              <p className="split-sync is-loud">
                <CircleAlert aria-hidden="true" />
                {trouble}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className={`split-form split-start is-world-${worldFor(name)}`}>
          {other.length > 0 && <TodaysRates onChange={setFx} />}
          <div className="split-start-world is-still">
            <WorldPicture world={worldFor(name)} />
          </div>
          <label>
            <span className="field-label">{say(lang, "ledgerName")}</span>
            <span className="field">
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={LEDGER_NAME_MAX} placeholder={say(lang, "ledgerNameHint")} enterKeyHint="done" onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} autoComplete="off" />
            </span>
          </label>
          <div role="group" aria-labelledby="split-move-who">
            <span className="field-label" id="split-move-who">
              {say(lang, "whoTitle")}
            </span>
            <ul className="split-seats is-picking">
              {moved.people.map((p, i) => {
                const member = built?.filled.members[i];
                const net = member ? (nets[member.id] ?? 0) : 0;
                return (
                  <li key={p}>
                    <button
                      type="button"
                      aria-pressed={me === i}
                      className={`split-seat ${toneOf(net)}`}
                      onClick={() => {
                        haptic(8);
                        setMe(i);
                      }}
                    >
                      <span className="split-seat-face">
                        <Face name={p} ledger={built?.filled} id={member?.id} />
                        {me === i && (
                          <span className="split-seat-next" aria-hidden="true">
                            <Check />
                          </span>
                        )}
                      </span>
                      <span className="split-seat-name">{p}</span>
                      <span className="split-seat-stands">{built ? (net ? `${net > 0 ? "+" : "\u2212"}${brief(net, moved.currency, lang)}` : say(lang, "personSquare")) : "…"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="split-move-sum" role="status">
            {built && (
              <p>
                {say(lang, transfersOf(built.filled).length ? "moveInSumPaid" : "moveInSum", { n: expensesOf(built.filled).length, sum: money(spent(built.filled), moved.currency, lang), m: transfersOf(built.filled).length })}
                {/* (with nothing left behind and nothing turned into another currency) */}
                {!other.length && !moved.strange.length && !moved.odd && say(lang, "moveInSame")}
              </p>
            )}
            {other.length > 0 && <p>{waiting ? say(lang, fx?.error ? "moveInNoRate" : "moveInRateWait") : say(lang, "moveInRate", { codes: other.map((c) => currencyName(c, lang)).join(say(lang, "nameAnd")), currency: currencyName(moved.currency, lang) })}</p>}
            {moved.strange.length > 0 && <p>{say(lang, "moveInStrange", { n: moved.strange.reduce((a, s) => a + s.n, 0), codes: codes(moved) })}</p>}
            {moved.idle > 0 && <p>{say(lang, "moveInIdle", { n: moved.idle })}</p>}
            {moved.odd > 0 && <p>{say(lang, "moveInOdd", { n: moved.odd })}</p>}
          </div>
          <Button tone="quiet" size="sm" onClick={() => input.current?.click()}>
            {say(lang, "moveInOther")}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

const codes = (m: MovedIn) => m.strange.map((s) => s.currency).join(", ");
