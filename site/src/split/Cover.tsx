/**
 * 替别人付 (Steve, 2026-12-25), in place on the sheet it is opened from: a transfer still to be made, or somebody's statement
 * (cover.ts has the sums). Either way round: they pay for others too (whose, as many as there are), or somebody else pays
 * for them (who, one of everybody else; whoever it is to can let it go). What comes of it is said over the button before
 * it is saved. Two who came as one in another of this phone's ledgers are ticked to begin with.
 */
import { Check, HandCoins } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Button } from "../ui/Button";
import { Tabs } from "../ui/Tabs";
import { useToast } from "../ui/Toast";
import { comesTo, said } from "./Adjust";
import { balances, settlement, type Ledger, type Step } from "./core";
import { afterCover, cameAsOne, coverLines, othersOf, takersOf } from "./cover";
import { money } from "./format";
import { dueNow } from "./interest";
import { nameFor, paysLine } from "./lines";
import { Face } from "./parts";
import { tonesOf } from "./people";
import { Pick, Picks } from "./Picks";
import { newId, useSaved } from "./store";
import { record } from "./syncing";
import { say } from "./words";

/** They pay for others, or somebody else pays for them. */
type Way = "others" | "by";
/** What it is opened from: whose transfers, and the one of them, when it is one. */
export type Whose = { who: string; to?: string };

const keyOf = (s: Pick<Step, "from" | "to">) => `${s.from}>${s.to}`;
const named = (l: Ledger, id: string) => l.members.find((m) => m.id === id)?.name.trim().toLowerCase() ?? "";

/** Whether anything can be paid for anybody, from here. */
export function canCover(l: Ledger, { who }: Whose): boolean {
  return othersOf(l, who).length > 0 || (balances(l)[who] ?? 0) < 0;
}

/** `begin` starts it; while it is on, `body` and `ends` stand in for the sheet's own and its footer. Saved, the sheet closes (`onSaved`) and the toast says what it came to, with 撤销. */
export function useCovering({ ledger, whose, me, lang, now, onSaved }: { ledger: Ledger; /** null: nothing here can be */ whose: Whose | null; me: string | undefined; lang: Lang; now: number; onSaved: () => void }): { on: boolean; begin: () => void; stop: () => void; body: ReactNode; ends: ReactNode } {
  const toast = useToast();
  const saved = useSaved();
  const [at, setAt] = useState<{ way: Way; whose: ReadonlySet<string>; taker?: string } | null>(null);
  const who = whose?.who;
  const to = whose?.to;
  const list = useMemo(() => {
    if (!who || !at) return null;
    const pairs = cameAsOne(saved.ledgers.filter((l) => l.id !== ledger.id));
    const before = (payer: string, other: string) => pairs.has(`${named(ledger, payer)}|${named(ledger, other)}`);
    const first = <T,>(all: T[], is: (x: T) => boolean) => [...all.filter(is), ...all.filter((x) => !is(x))];
    return {
      before,
      others: first(othersOf(ledger, who), (s) => before(who, s.from)),
      takers: first(takersOf(ledger, who, to), (id) => before(id, who)),
      // (what of theirs somebody else would pay: the one transfer it was opened from, or all of them)
      theirs: settlement(ledger).steps.filter((s) => !s.paid && s.from === who && (to === undefined || s.to === to)),
    };
  }, [ledger, who, to, !at, saved]);
  const way: Way = !list?.theirs.length ? "others" : !list.others.length ? "by" : (at?.way ?? "others");
  const payer = way === "others" ? who : at?.taker;
  const comes = useMemo(() => {
    if (!list || !at || !payer) return null;
    const picked = way === "others" ? list.others.filter((s) => at.whose.has(keyOf(s))) : list.theirs;
    const lines = coverLines(ledger, payer, picked, () => ({ id: `?${picked.length}${Math.random()}`, at: now }));
    const then = afterCover(ledger, lines, payer);
    return then && { lines, ...then };
  }, [ledger, list, at, payer, way, now]);
  const on = !!list;
  // (what was tapped to get here, or back, is gone: a screen reader goes on from what took its place)
  const back = useRef(false);
  useEffect(() => {
    if (on || back.current) document.querySelector<HTMLElement>(`dialog[open] ${on ? ".split-cover :is([role=radio], button)" : ".split-cover-open button"}`)?.focus({ preventScroll: true });
    back.current = false;
  }, [on]);
  const stop = () => setAt(null);
  const begin = () => {
    if (!who) return;
    // (the two who came as one before: ticked already)
    const pairs = cameAsOne(saved.ledgers.filter((l) => l.id !== ledger.id));
    const theirs = othersOf(ledger, who).filter((s) => pairs.has(`${named(ledger, who)}|${named(ledger, s.from)}`));
    const taker = theirs.length ? undefined : takersOf(ledger, who, to).find((id) => pairs.has(`${named(ledger, id)}|${named(ledger, who)}`));
    setAt({ way: taker ? "by" : "others", whose: new Set(theirs.map(keyOf)), taker });
  };
  if (!who || !at || !list) return { on: false, begin, stop, body: null, ends: null };

  const change = (part: Partial<NonNullable<typeof at>>) => {
    haptic();
    setAt({ ...at, ...part });
  };
  const name = nameFor(ledger, who, me, lang);
  const tones = tonesOf(ledger.members);
  const face = (id: string) => <Face name={ledger.members.find((m) => m.id === id)?.name ?? ""} ledger={ledger} id={id} />;
  const sum = (s: Step) => money(dueNow(ledger, s, now), ledger.currency, lang);
  const free = comes ? [...new Set(comes.lines.map((e) => e.payer))].filter((id) => !balances(comes.ledger)[id]) : [];
  const result = comes && payer ? comesTo({ who: payer }, comes, me, lang, now) : "";
  const save = () => {
    if (!comes) return;
    const made = comes.lines.map((e) => ({ ...e, id: newId(), at: Date.now() }));
    if (!made.every((expense) => record(ledger.id, { do: "expense", expense }))) return toast(say(lang, "notSaved"), { tone: "warning" });
    haptic(12);
    toast(say(lang, "coverDone", { line: result }), { action: { label: say(lang, "undo"), onClick: () => made.forEach((e) => record(ledger.id, { do: "out", entry: e.id, at: Date.now() })) } });
    stop();
    onSaved();
  };
  return {
    on: true,
    begin,
    stop,
    body: (
      <div className="split-cover">
        {list.theirs.length > 0 && list.others.length > 0 && (
          <Tabs<Way>
            variant="segmented"
            label={say(lang, "coverHow")}
            value={way}
            onChange={(next) => change({ way: next })}
            items={[
              { key: "others", label: who === me ? say(lang, "coverOthersYou") : say(lang, "coverOthers", { who: name }) },
              { key: "by", label: who === me ? say(lang, "coverByYou") : say(lang, "coverBy", { who: name }) },
            ]}
          />
        )}
        <h3 className="split-subhead">{say(lang, way === "others" ? "coverWhose" : "coverWho")}</h3>
        {way === "others" ? (
          <Picks label={say(lang, "coverWhose")}>
            {list.others.map((s) => {
              const key = keyOf(s);
              const ticked = at.whose.has(key);
              return <Pick key={key} on={ticked} tone={tones[s.from]} face={face(s.from)} line={paysLine(ledger, s.from, s.to, me, lang)} small={list.before(who, s.from) ? say(lang, "coverAgain") : undefined} amount={sum(s)} onTap={() => change({ whose: new Set(ticked ? [...at.whose].filter((k) => k !== key) : [...at.whose, key]) })} />;
            })}
          </Picks>
        ) : (
          <Picks label={say(lang, "coverWho")} one>
            {list.takers.map((id) => {
              const own = settlement(ledger).steps.filter((s) => !s.paid && s.from === id);
              const small = list.before(id, who) ? say(lang, "coverAgain") : id === to || list.theirs.every((s) => s.to === id) ? say(lang, "coverSelf") : own.length ? say(lang, "coverNow", { amount: money(own.reduce((all, s) => all + dueNow(ledger, s, now), 0), ledger.currency, lang) }) : undefined;
              return <Pick key={id} one on={at.taker === id} tone={tones[id]} face={face(id)} line={nameFor(ledger, id, me, lang)} small={small} onTap={() => change({ taker: id })} />;
            })}
          </Picks>
        )}
        <p className="split-note">{say(lang, "coverBetween")}</p>
      </div>
    ),
    ends: (
      <div className="split-cover-ends">
        {/* what comes of it, over the button: the list may be longer than the screen */}
        <p className="split-adjust-is" role="status">
          {comes ? (
            <>
              <strong>{result}</strong>
              {free.length > 0 && <span>{say(lang, "coverFree", { who: free.map((id) => (id === me ? say(lang, "youInList") : nameFor(ledger, id, me, lang))).join(say(lang, "nameAnd")) })}</span>}
              {comes.around.length > 0 && <span>{say(lang, "adjustAround", { lines: said(comes.around, comes.ledger, me, lang, now) })}</span>}
            </>
          ) : (
            <span>{say(lang, way === "others" ? "coverPick" : "coverPickOne")}</span>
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
