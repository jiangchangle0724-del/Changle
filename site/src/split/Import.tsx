/**
 * 导入之前的账单 (Steve, 2026-12-25: 记一笔的旁边应该要有一个导入之前账单的选项，点进去之后就可以选择那些未结清的账单). What it is,
 * and what it does to the two ledgers, is carry.ts and carrying.ts; here it is chosen:
 *  - ImportButton, beside 记一笔 once this phone has another ledger; a dot on it when an earlier one has something for this.
 *  - ImportSheet, from there or from ⋯: which ledger; who is who, asked wherever the names don't say (kevn 是上次的 Kevin 吗?
 *    alike.ts); and which of its transfers. That ledger's latest is asked for first (somebody may have paid since this phone
 *    last looked), and with no signal it waits.
 *  - useImports: what a ledger's page knows of all this, and when the sheet comes up by itself: on a new ledger, for whoever
 *    started it, when an earlier one has something still to be paid between people who are here, or may be. Once for the same
 *    people. Everybody else has a quiet line over the list (Carry.tsx, CarryNudge).
 */
import { BookDown, Check, ChevronDown, CircleCheck, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sound";
import type { FxState } from "../tools/fx";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { called, duesOf, fromBefore, hubAfter, isNew, leftIn, lookOver, stepKey, type Ask, type Carry, type How, type Told } from "./carry";
import { PassedOn } from "./Carry";
import { carryOver, otherLedgers, type Brought } from "./carrying";
import { convert, expensesOf, MAX_MEMBERS, type Ledger, type Step } from "./core";
import { decimalsOf, money } from "./format";
import { inList, nameFor, paysLine } from "./lines";
import { addMember, nameTaken } from "./ops";
import { Face, Tick, TodaysRates } from "./parts";
import { tonesOf } from "./people";
import { Pick, Picks } from "./Picks";
import { todaysRate } from "./rates";
import { meOf, newId, useSaved } from "./store";
import { hearNow } from "./syncing";
import { say } from "./words";
import { tiny } from "./worldart";
import { worldOf } from "./worldname";

// ---------- two names, one person? ----------

/** What tells two names apart (alike.ts), and what was said of them before; `keep` remembers what is said now. */
type Names = Required<Pick<How, "same" | "alike">> & { keep: (a: string, b: string, one: boolean) => void };
const DEAF: Names = { same: () => false, alike: () => 0, keep: () => undefined };

/** Fetched once there are names to compare. What was said of them is as it was then, whatever is said meanwhile: `again` looks anew. */
function useNames(wanted: boolean, again: number): Names | null {
  const [names, setNames] = useState<Names | null>(null);
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    void import("./alike")
      .then(async ({ likeness, loadSounds, recall, remember }) => {
        const sounds = await loadSounds();
        const said = recall();
        const once = new Map<string, number>();
        const alike = (a: string, b: string) => {
          if (said(a, b) === false) return 0;
          const pair = `${a}\n${b}`;
          if (!once.has(pair)) once.set(pair, likeness(a, b, sounds));
          return once.get(pair)!;
        };
        return { alike, same: (a: string, b: string) => said(a, b) === true, keep: remember };
      })
      // (not to be had without a signal: whoever has another name here is one who isn't, and can be pointed out by hand)
      .catch(() => DEAF)
      .then((found) => live && setNames(found));
    return () => {
      live = false;
    };
  }, [wanted, again]);
  return wanted ? names : DEAF;
}

// ---------- what a ledger's page knows ----------

/** Whom of an earlier ledger's this phone has been asked about in this one: their ids; "1", from before they were kept, everybody. */
const askedKey = (into: string, from: string) => `changle.split.carry.${into}.${from}`;
/** (also here, for a phone that keeps nothing: what comes up by itself never comes up again) */
const askedNow = new Map<string, string>();
const askedOf = (into: string, from: string): string => {
  const key = askedKey(into, from);
  try {
    return askedNow.get(key) ?? localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const isAsked = (into: string, c: Carry): boolean => {
  const was = askedOf(into, c.from.id);
  return was === "1" || c.may.who.every((id) => was.split(" ").includes(id));
};
function setAsked(into: string, c: Carry) {
  const was = askedOf(into, c.from.id);
  if (was === "1") return;
  const now = [...new Set([...was.split(" ").filter(Boolean), ...c.may.who])].join(" ");
  askedNow.set(askedKey(into, c.from.id), now);
  try {
    localStorage.setItem(askedKey(into, c.from.id), now);
  } catch {
    // This visit only, on a phone that can't keep it.
  }
}

/** A ledger heard this short a while ago needn't be asked for again: just before the sheet came up by itself. */
const JUST_MS = 4_000;
const heardAt = new Map<string, number>();
const justHeard = (id: string) => performance.now() - (heardAt.get(id) ?? -Infinity) < JUST_MS;
async function hear(id: string): Promise<boolean> {
  if (justHeard(id)) return true;
  const ok = await hearNow(id);
  if (ok) heardAt.set(id, performance.now());
  return ok;
}

/** As many of the earlier ledgers as are asked for before the sheet comes up by itself. */
const MOST = 3;

export type Imports = {
  /** this phone has another ledger with something recorded in it */
  any: boolean;
  /** its ledgers with something still to be paid, the last used first */
  left: Carry[];
  /** an earlier one has something for this one, between people who are here or may be */
  dot: boolean;
  /** of those, the ones the page's own line speaks of: not put away yet, and the sheet doesn't come up for them by itself */
  due: Carry[];
  /** the one the sheet comes up for by itself, now */
  comes: Carry | undefined;
  names: Names;
  /** the sheet, or the line over the list, was put away */
  asked: () => void;
  /** this ledger is on the server. Before that nothing goes to it: ticked in the old one, everybody else would be told it went to a ledger nobody can open */
  made: boolean;
};

/** `mine`: this phone started the ledger. `made`: the server has it. */
export function useImports(ledger: Ledger | undefined, me: string | undefined, { mine, made }: { mine: boolean; made: boolean }): Imports {
  const saved = useSaved();
  const [again, setAgain] = useState(0);
  const others = useMemo(() => (ledger && ledger.locked === undefined ? otherLedgers(ledger.id) : []), [ledger, saved]);
  const by = useMemo(() => (ledger ? leftIn(ledger, others, me) : []), [ledger, others, me]);
  const names = useNames(by.some((c) => c.ask.length > 0), again);
  const left = useMemo(() => (ledger && names && names !== DEAF ? leftIn(ledger, others, me, names) : by), [ledger, others, me, names, by]);
  const due = useMemo(() => (ledger ? fromBefore(ledger, left) : []), [ledger, left]);
  // it comes up by itself only for what is still so: that ledger's latest is heard first
  const asks = ledger && mine && made && names && isNew(ledger) ? due.filter((c) => !isAsked(ledger.id, c)).slice(0, MOST) : [];
  const [heard, setHeard] = useState<readonly string[]>([]);
  const unheard = asks.map((c) => c.from.id).filter((id) => !heard.includes(id));
  const wanted = unheard.join(" ");
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    for (const id of wanted.split(" ")) void hear(id).then((ok) => live && ok && setHeard((was) => (was.includes(id) ? was : [...was, id])));
    return () => {
      live = false;
    };
  }, [wanted]);
  const asked = useCallback(() => {
    if (ledger) for (const c of due) setAsked(ledger.id, c);
    setAgain((n) => n + 1);
  }, [ledger, due]);
  return {
    any: useMemo(() => others.some((o) => expensesOf(o.ledger).length > 0), [others]),
    left,
    dot: due.length > 0,
    due: ledger ? due.filter((c) => !asks.includes(c) && !isAsked(ledger.id, c)) : [],
    comes: asks.find((c) => heard.includes(c.from.id)),
    names: names ?? DEAF,
    asked,
    made,
  };
}

/** Beside 记一笔. `dot`: an earlier ledger has something for this one. */
export function ImportButton({ dot, lang, onOpen }: { dot: boolean; lang: Lang; onOpen: () => void }) {
  return (
    <button type="button" className="split-dock-way split-import-button" onClick={onOpen}>
      <span className="split-import-icon">
        <BookDown aria-hidden="true" />
        {dot && <i aria-hidden="true" />}
      </span>
      <span>{say(lang, "wayImport")}</span>
      {dot && <span className="ui-visually-hidden">{say(lang, "importDot")}</span>}
    </button>
  );
}

// ---------- the sheet ----------

/** What has been said on the sheet of one ledger: who is who, and what stays. */
type Said = { told: ReadonlyMap<string, Told>; leave: ReadonlySet<string> };
const NOTHING: Said = { told: new Map(), leave: new Set() };

/** A sum in one money as one in another, at a rate; none for the same money. */
const acrossTo = (from: string, to: string, rate: string) => (from === to ? undefined : (n: number) => convert(n, decimalsOf(from), rate, decimalsOf(to)) ?? 0);

/** 那本是大家都转给你，导入以后这本也一样: said where it will be so (carry.ts, hubAfter). `there`: this ledger with whoever comes along in it. */
function SameWay({ c, ledger, there, rate, me, lang }: { c: Carry; ledger: Ledger; there: Ledger; rate: string; me: string | undefined; lang: Lang }) {
  const hub = useMemo(() => hubAfter(c, ledger, acrossTo(c.from.currency, ledger.currency, rate)), [c, ledger, rate]);
  return hub ? <p className="split-note">{say(lang, "carryHub", { who: inList(there, hub, me, lang) })}</p> : null;
}

/** `from`: the ledger to begin with, null for the last one used. `came`: it came up by itself. */
export function ImportSheet({ open, came, from, imports, onClose, ledger, me, lang, onCarried }: { open: boolean; came: boolean; from: string | null; imports: Imports; onClose: () => void; ledger: Ledger; me: string | undefined; lang: Lang; onCarried: (brought: Brought) => void }) {
  const toast = useToast();
  // (what it showed stays while the sheet slides away)
  const shown = useRef({ imports, came });
  if (open) shown.current = { imports, came };
  const { left, names, made } = shown.current.imports;
  const [picked, setPicked] = useState<string | null>(null);
  const [said, setSaid] = useState<Record<string, Said>>({});
  /** those who aren't here, one by one */
  const [sorting, setSorting] = useState(false);
  useEffect(() => {
    if (!open) return;
    setPicked(null);
    setSaid({});
    setSorting(false);
  }, [open]);
  const base = left.find((c) => c.from.id === (picked ?? from)) ?? left[0];
  const id = base?.from.id;
  const { told, leave } = (id && said[id]) || NOTHING;
  const c = useMemo(() => base && (lookOver(base.from, ledger, { old: meOf(base.from.id), into: me }, Date.now(), { ...names, told, leave }) ?? undefined), [base, ledger, me, names, told, leave]);

  const [fx, setFx] = useState<FxState | null>(null);
  /** that ledger's latest: being asked for, heard, or nothing answered */
  const [heard, setHeard] = useState<"looking" | "heard" | "away">("looking");
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!open || !id) return;
    let live = true;
    setHeard(justHeard(id) ? "heard" : "looking");
    void hear(id).then((ok) => live && setHeard(ok ? "heard" : "away"));
    return () => {
      live = false;
    };
  }, [open, id, again]);

  const tell = (who: string, what: Told | undefined) => {
    if (!id) return;
    const next = new Map(told);
    if (what) next.set(who, what);
    else next.delete(who);
    haptic(6);
    setSaid({ ...said, [id]: { told: next, leave } });
  };
  const put = (s: Step) => {
    if (!id) return;
    const next = new Set(leave);
    if (!next.delete(stepKey(s))) next.add(stepKey(s));
    haptic(6);
    setSaid({ ...said, [id]: { told, leave: next } });
  };
  /** put away, or done: what was said of two names is kept, and nothing of this comes up by itself again */
  const close = () => {
    for (const x of left)
      for (const [who, what] of said[x.from.id]?.told ?? []) {
        const [was, now] = [x.from.members.find((m) => m.id === who), ledger.members.find((m) => m.id === ("is" in what ? what.is : "not" in what ? what.not : ""))];
        if (was && now) names.keep(now.name, was.name, "is" in what);
      }
    imports.asked();
    onClose();
  };

  const title = say(lang, shown.current.came ? "importCame" : "carryTitle");
  if (!base || !c)
    return (
      <Sheet open={open} onClose={close} lang={lang} category="tool" title={title} footer={<Button tone="quiet" size="lg" block onClick={close}>{say(lang, "gotIt")}</Button>}>
        <EmptyState icon={CircleCheck} title={say(lang, "importNone")} body={say(lang, "importNoneBody")} />
      </Sheet>
    );

  const abroad = c.from.currency !== ledger.currency;
  const rate = abroad ? todaysRate(fx?.rates, c.from.currency, ledger.currency) : "";
  const across = acrossTo(c.from.currency, ledger.currency, rate);
  const ready = made && heard === "heard" && c.amount > 0 && (!abroad || !!rate);
  const amount = across && rate ? across(c.amount) : c.amount;
  // (whoever comes along is in it already, as the lines say them)
  const there = c.join.reduce((l, m) => addMember(l, m), ledger);
  const tones = tonesOf(there.members);
  const rows = c.all.filter((s) => c.who.has(s.from) && c.who.has(s.to));
  const nameThere = (x: string) => c.from.members.find((m) => m.id === x)?.name ?? "";
  /** called something else there; not said of this phone's owner, who knows */
  const other = (x: string) => c.who.get(x) !== me && !c.join.some((m) => m.id === c.who.get(x)) && called(nameThere(x)) !== called(there.members.find((m) => m.id === c.who.get(x))?.name ?? "");
  // everybody the names don't settle, in one order whatever is said of them: those who may be somebody here, and those who aren't here
  const asks: Ask[] = [...base.ask, ...[...told.keys()].filter((x) => !base.ask.some((a) => a.id === x)).map((x) => ({ id: x, name: nameThere(x) }))];
  const maybe = asks.filter((a) => a.maybe);
  const gone = asks.filter((a) => !a.maybe);
  const listed = sorting || (!rows.length && !maybe.length) || gone.some((a) => told.has(a.id));
  const free = (a: Ask) => ledger.members.filter((m) => m.id !== me && m.id !== a.maybe && ![...c.who].some(([was, now]) => now === m.id && was !== a.id));
  const stays = c.stay.filter((s) => gone.some((a) => !told.has(a.id) && (a.id === s.from || a.id === s.to)));
  // (someone who wasn't at the last one is told of it by being here: said before, not after)
  // (but for those it is still being asked about)
  const strangers = rows.length ? ledger.members.filter((m) => m.id !== me && ![...c.who.values()].includes(m.id) && !maybe.some((a) => a.maybe === m.id && !told.has(a.id))).map((m) => nameFor(ledger, m.id, me, lang)) : [];
  const listOf = (all: string[]) => all.join(say(lang, "nameAnd"));

  const bring = () => {
    const brought = carryOver(c, ledger, say(lang, "carriedTitle", { name: c.from.name }), across);
    if (!brought) return toast(say(lang, "notSaved"), { tone: "warning" });
    haptic(12);
    close();
    onCarried(brought);
  };
  const later = shown.current.came && (
    <Button tone="quiet" size="lg" onClick={close}>
      {say(lang, "ownNo")}
    </Button>
  );
  const go =
    heard === "away" ? (
      <Button tone={later ? "primary" : "quiet"} size="lg" block={!later} icon={RotateCcw} onClick={() => setAgain((n) => n + 1)}>
        {say(lang, "retry")}
      </Button>
    ) : (
      <Button size="lg" block={!later} disabled={!ready} onClick={bring}>
        {c.amount ? say(lang, "carryDo", { amount: money(amount, abroad && !rate ? c.from.currency : ledger.currency, lang) }) : say(lang, "importPick")}
      </Button>
    );
  return (
    <Sheet open={open} onClose={close} lang={lang} category="tool" title={title} footer={later ? <div className="split-pair">{later}{go}</div> : go}>
      {abroad && <TodaysRates onChange={setFx} />}
      <div className="split-carry">
        {shown.current.came && <p className="split-note">{say(lang, "importCameBody")}</p>}
        <Books left={left} picked={c.from.id} lang={lang} onPick={setPicked} />
        {maybe.map((a) => (
          <WhoIs key={a.id} ledger={ledger} me={me} c={c} a={a} told={told.get(a.id)} free={free(a)} lang={lang} onTell={(what) => tell(a.id, what)} />
        ))}
        {rows.length > 0 && (
          <Picks label={say(lang, "carriedTitle", { name: c.from.name })}>
            {rows.map((s) => {
              const [a, b] = [c.who.get(s.from)!, c.who.get(s.to)!];
              const aka = [s.from, s.to].filter(other);
              // (taken for the same without being asked, for it was said before: it can be said they aren't)
              const taken = aka.find((x) => !told.has(x) && !maybe.some((m) => m.id === x));
              return (
                <Pick
                  key={stepKey(s)}
                  on={!leave.has(stepKey(s))}
                  tone={tones[a]}
                  line={paysLine(there, a, b, me, lang)}
                  small={aka.length ? say(lang, "importAka", { name: c.from.name, there: listOf(aka.map(nameThere)) }) : undefined}
                  amount={money(s.amount + (s.late ?? 0), c.from.currency, lang)}
                  way={leave.has(stepKey(s)) ? "" : b === me ? "is-owed" : a === me ? "is-owing" : ""}
                  under={
                    taken && (
                      <button type="button" className="split-pick-under" onClick={() => tell(taken, { not: c.who.get(taken)! })}>
                        {say(lang, "importNotThem")}
                      </button>
                    )
                  }
                  onTap={() => put(s)}
                />
              );
            })}
          </Picks>
        )}
        {gone.length > 0 &&
          (listed ? (
            <ul className="split-absent">
              {gone.map((a) => (
                <Absent key={a.id} ledger={ledger} me={me} c={c} a={a} told={told.get(a.id)} free={free(a)} lang={lang} onTell={(what) => tell(a.id, what)} />
              ))}
            </ul>
          ) : (
            <div className="split-absent-line">
              <p className="split-note">{say(lang, "carryStay", { who: listOf(gone.map((a) => a.name)), n: stays.length })}</p>
              <Button size="sm" tone="quiet" onClick={() => setSorting(true)}>
                {say(lang, "importSort")}
              </Button>
            </div>
          ))}
        <PassedOn moves={c.steps.map((s) => ({ ...s, from: c.who.get(s.from)!, to: c.who.get(s.to)! }))} ledger={there} me={me} currency={c.from.currency} lang={lang} />
        {rows.length > 0 && <p className="split-note">{say(lang, "importBody")}</p>}
        {(!abroad || rate) && <SameWay c={c} ledger={ledger} there={there} rate={rate} me={me} lang={lang} />}
        {c.late && <p className="split-note">{say(lang, "carryLate")}</p>}
        {strangers.length > 0 && <p className="split-note">{say(lang, "carrySeen", { who: listOf(strangers) })}</p>}
        {abroad && <p className="split-note">{rate ? say(lang, "carryRate", { from: c.from.currency, rate, to: ledger.currency }) : say(lang, "carryNoRate")}</p>}
        {shown.current.came && <p className="split-note">{say(lang, "importLater")}</p>}
        <p className="split-note" role="status">
          {heard === "looking" ? say(lang, "carryLooking") : heard === "away" ? say(lang, "carryAway") : made ? "" : say(lang, "notMade")}
        </p>
      </div>
    </Sheet>
  );
}

/** The ledgers with something left, each its little world, its name and how much: a row that slides when there are several. One alone is only said. */
function Books({ left, picked, lang, onPick }: { left: Carry[]; picked: string; lang: Lang; onPick: (id: string) => void }) {
  const inside = (c: Carry) => (
    <>
      <img src={tiny(worldOf(c.from))} alt="" draggable={false} />
      <span>
        <strong>{c.from.name}</strong>
        <small>{say(lang, "importLeft", { amount: money(c.left, c.from.currency, lang) })}</small>
      </span>
    </>
  );
  if (left.length < 2) return <div className="split-book">{inside(left[0])}</div>;
  return (
    <ul className="split-books" aria-label={say(lang, "carryWhich")}>
      {left.map((c) => {
        const on = c.from.id === picked;
        return (
          <li key={c.from.id}>
            <button
              type="button"
              className={`split-book${on ? " is-on" : ""}`}
              aria-pressed={on}
              onClick={(e) => {
                // (one half out of sight at the edge comes in whole)
                e.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest", behavior: reduced() ? "auto" : "smooth" });
                onPick(c.from.id);
              }}
            >
              {inside(c)}
              {on && <Check aria-hidden="true" />}
              <Tick />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** What is between them and the others there, still to be paid: TA 上次还欠你 $15. */
function dueLine(c: Carry, id: string, me: string | undefined, lang: Lang): string {
  const dues = duesOf(c, id);
  const amount = money(dues.reduce((sum, s) => sum + s.amount + (s.late ?? 0), 0), c.from.currency, lang);
  const [s] = dues;
  if (dues.length > 1) return say(lang, "dueMany", { n: dues.length, amount });
  if (me && s && c.who.get(s.to) === me) return say(lang, "dueYou", { amount });
  if (me && s && c.who.get(s.from) === me) return say(lang, "dueThem", { amount });
  const name = (x: string) => nameFor(c.from, x, undefined, lang);
  return s ? (s.from === id ? say(lang, "dueTo", { who: name(s.to), amount }) : say(lang, "dueFrom", { who: name(s.from), amount })) : "";
}

type WhoProps = { ledger: Ledger; me: string | undefined; c: Carry; a: Ask; told: Told | undefined; /** who of this ledger's they can still be */ free: Ledger["members"]; lang: Lang; onTell: (what: Told | undefined) => void };

/** kevn 是《上一本》里的 Kevin 吗？TA 上次还欠你 $15，要不要也加进来？ Either answer can be changed for the other as long as the sheet is up. */
function WhoIs(props: WhoProps) {
  const { ledger, me, c, a, told, lang, onTell } = props;
  const here = ledger.members.find((m) => m.id === a.maybe);
  const yes = !!told && "is" in told && told.is === a.maybe;
  const no = !!told && !yes;
  if (!here) return null;
  const title = say(lang, "importSame", { here: here.name, name: c.from.name, there: a.name });
  const answer = (on: boolean, word: "importSameYes" | "importSameNo", what: Told) => (
    <button type="button" className={on ? "is-on" : undefined} aria-pressed={on} onClick={() => onTell(what)}>
      {on && <Check aria-hidden="true" />}
      {say(lang, word)}
      <Tick />
    </button>
  );
  return (
    <section className={`split-same${told ? "" : " is-open"}`} aria-label={title}>
      <Face name={here.name} ledger={ledger} id={here.id} />
      <div>
        <strong>{title}</strong>
        <small>{say(lang, "importSameToo", { due: dueLine(c, a.id, me, lang) })}</small>
        <div className="split-same-answers">
          {answer(yes, "importSameYes", { is: here.id })}
          {answer(no, "importSameNo", { not: here.id })}
        </div>
        {no && <WhoElse {...props} onTell={(what) => onTell(what ?? { not: here.id })} />}
      </div>
    </section>
  );
}

/** Somebody who isn't here under any name like it: left there, brought along, or pointed out. */
function Absent(props: WhoProps) {
  const { me, c, a, lang } = props;
  return (
    <li>
      <span className="split-absent-who">
        <strong>{a.name}</strong>
        <small>{dueLine(c, a.id, me, lang)}</small>
      </span>
      <WhoElse {...props} />
    </li>
  );
}

function WhoElse({ ledger, c, a, told, free, lang, onTell }: WhoProps) {
  const joins = !!told && "join" in told;
  const mayJoin = joins || (!nameTaken(ledger, a.name) && ledger.members.length + c.join.length < MAX_MEMBERS);
  return (
    <>
      <label className="split-else">
        <span className="ui-visually-hidden">{say(lang, "importWho", { who: a.name })}</span>
        <select
          value={joins ? "+" : told && "is" in told ? told.is : ""}
          onChange={(e) => {
            const v = e.target.value;
            onTell(v === "+" ? { join: newId() } : v ? { is: v } : undefined);
          }}
        >
          <option value="">{say(lang, "importLeave")}</option>
          {mayJoin && <option value="+">{say(lang, "importJoin")}</option>}
          {free.map((m) => (
            <option key={m.id} value={m.id}>
              {say(lang, "importIs", { name: m.name })}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" />
      </label>
      {joins && <small className="split-else-why">{say(lang, "importJoinWhy", { who: a.name })}</small>}
    </>
  );
}
