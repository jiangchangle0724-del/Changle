/**
 * 所有人 (Steve, 2026-12-30: 这里应该可以点进去看所有参与的人，可以一键删除，和手动添加新的玩家。并且会弹出一个选项问你是不是要apply 到所有的
 * 账单里面): everybody in the ledger on one sheet, opened from the line over their faces (Seats.tsx) and from ⋯ (成员).
 *
 * On top, somebody new: a name, several at once, whoever is on your other ledgers (a friend from the site: at the foot).
 * Under it everyone, with where they stand: a tap opens their name and 收款方式 to change, and the bin at the end takes them
 * off, at once when nothing has their name on it. When there is something, one question comes up over the sheet: what of the
 * expenses there are already (everyone.ts). What was done is said at the sheet's foot, with 撤销.
 *
 * In a locked ledger the people are as they are. A line is still there to tap, for "this is me": that is this phone's own
 * business, and changes nothing in the ledger.
 */
import { ChevronRight, Pencil, Trash2, Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import type { Change } from "./changes";
import { headOf, MAX_MEMBERS, ownParts, sinceSquare, type Ledger, type Member } from "./core";
import { bears, cameIn, countIn, earlier, madeOf, takeOff, tiesOf, type Both, type Ties } from "./everyone";
import { FriendsToInvite } from "./Friends";
import { freshNames } from "./familiar";
import { localDay, money } from "./format";
import { Known } from "./Known";
import { calledOf, dayLabel, inList, personStands, rollOf, spentOn } from "./lines";
import { inAnyEntry, NAME_MAX, nameTaken, PAY_MAX, tidy } from "./ops";
import { Face, Sentences } from "./parts";
import { PayCodeSet } from "./PaymentCode";
import { Pick, Picks } from "./Picks";
import { leaveSolo } from "./solo";
import { newId } from "./store";
import { iAm, record } from "./syncing";
import { say } from "./words";

/** A few people by name; of more than three, how many. */
const called = (people: { name: string }[], lang: Lang) => (people.length > 3 ? say(lang, "thesePeople", { n: people.length }) : people.map((m) => m.name).join(say(lang, "nameAnd")));

/** What was done a moment ago, and how to take it back. */
type Done = { text: string; back: Change[] };

export function EveryoneSheet({
  open,
  start,
  onClose,
  ledger,
  me,
  lang,
  made,
  children,
}: {
  open: boolean;
  /** whose line it comes up with, open */
  start?: string;
  onClose: () => void;
  ledger: Ledger;
  me: string | undefined;
  lang: Lang;
  /** the server has the ledger: friends can be invited */
  made: boolean;
  /** what else belongs with the people: their mailboxes (Mails.tsx, OwnMail.tsx) */
  children?: ReactNode;
}) {
  const [done, setDone] = useState<Done | null>(null);
  /** who just came in, while it is asked whether they are in on what is there */
  const [came, setCame] = useState<Member[] | null>(null);
  /** who is to go, while it is asked what of what is there */
  const [going, setGoing] = useState<string | null>(null);
  useEffect(() => {
    if (open) setDone(null);
  }, [open]);
  const locked = ledger.locked !== undefined;
  const make = (changes: Change[], said: Done) => {
    for (const c of changes) record(ledger.id, c);
    haptic(10);
    setDone(said);
  };
  const cameSaid = (people: Member[]): Done => ({ text: say(lang, "addedThem", { who: called(people, lang) }), back: cameIn(people) });
  /** Somebody new, in the ledger at once; then, where there is something they could be in on, the question. */
  const add = (names: string[]): Member[] => {
    const people = names.map((name) => ({ id: newId(), name })).filter((member) => record(ledger.id, { do: "member", member }));
    if (!people.length) return people;
    haptic(10);
    setDone(cameSaid(people));
    const next = madeOf(ledger, people.map((member): Change => ({ do: "member", member })));
    if (earlier(next, people.map((m) => m.id)).all.length) setCame(people);
    return people;
  };
  const go = (m: Member) => {
    const off = takeOff(ledger, m.id);
    // (nothing has their name on it: no question)
    if (off && !off.n) return make(off.go, { text: say(lang, "tookOff", { who: m.name }), back: off.back });
    setGoing(m.id);
  };
  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        lang={lang}
        category="tool"
        title={say(lang, "members")}
        footer={
          done && !locked ? (
            <div className="split-roll-done" role="status">
              <strong>{done.text}</strong>
              <Button
                tone="quiet"
                size="sm"
                icon={Undo2}
                onClick={() => {
                  for (const c of done.back) record(ledger.id, c);
                  haptic(6);
                  setDone(null);
                }}
              >
                {say(lang, "undo")}
              </Button>
            </div>
          ) : undefined
        }
      >
        {locked ? <Still ledger={ledger} me={me} lang={lang} /> : <Roll ledger={ledger} me={me} lang={lang} start={start} open={open} made={made} add={add} go={go} counted={(m) => make([{ do: "away", member: m.id, away: false }], { text: say(lang, "countedAgain", { who: m.name }), back: [{ do: "away", member: m.id, away: true }] })} />}
        {children}
      </Sheet>
      <CountIn
        ledger={ledger}
        people={came}
        me={me}
        lang={lang}
        onClose={() => setCame(null)}
        onCount={(people, both) => {
          setCame(null);
          make(both.go, { text: countedSaid(people, both, me, lang), back: cameIn(people, both) });
        }}
        onLater={() => {
          setCame(null);
          // (what was only yours so far stays yours: nobody asks again)
          leaveSolo(ledger.id);
        }}
      />
      <Going
        ledger={ledger}
        who={going}
        lang={lang}
        onClose={() => setGoing(null)}
        onMake={(changes, said) => {
          setGoing(null);
          make(changes, said);
        }}
      />
    </>
  );
}

/** Locked: who is in it, and "this is me". */
function Still({ ledger, me, lang }: { ledger: Ledger; me: string | undefined; lang: Lang }) {
  return (
    <div className="split-form">
      <ul className="split-people">
        {rollOf(ledger).map((m) => (
          <li key={m.id}>
            {m.id === me ? (
              <div className="split-person is-still">
                <Face name={m.name} ledger={ledger} id={m.id} />
                <span className="split-person-name">
                  {m.name}
                  <small>{say(lang, "you")}</small>
                </span>
              </div>
            ) : (
              <button type="button" className="split-person" onClick={() => iAm(ledger.id, m.id)}>
                <Face name={m.name} ledger={ledger} id={m.id} />
                <span className="split-person-name">{m.name}</span>
                <span className="split-person-part">{say(lang, "thisIsMe")}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="split-note">{say(lang, "lockedPeople")}</p>
    </div>
  );
}

function Roll({ ledger, me, lang, start, open: up, made, add, go, counted }: { ledger: Ledger; me: string | undefined; lang: Lang; start?: string; open: boolean; made: boolean; add: (names: string[]) => Member[]; go: (m: Member) => void; counted: (m: Member) => void }) {
  const [next, setNext] = useState("");
  /** whose line is open, and their name and 收款方式 as they are being typed */
  const [open, setOpen] = useState<{ id: string; name: string; pay: string } | null>(null);
  useEffect(() => {
    const m = start ? ledger.members.find((x) => x.id === start) : undefined;
    setOpen(m ? { id: m.id, name: m.name, pay: m.pay ?? "" } : null);
  }, [start]);
  // (several names at once, as in 开一个账本)
  const here = ledger.members.map((m) => m.name);
  const room = MAX_MEMBERS - here.length;
  const full = room <= 0;
  const fresh = freshNames(next, here, room);
  const taken = !full && !fresh.length && !!tidy(next, NAME_MAX);
  const put = (names: string[]) => {
    if (add(names).length) setNext("");
  };
  /** A friend from the site, put in the ledger as they're invited to it. */
  const addFriend = (name: string) => {
    const known = tidy(name, NAME_MAX);
    return full || !known ? undefined : add([known])[0]?.id;
  };
  const own = ownParts(ledger);
  const people = rollOf(ledger);
  const away = people.filter((m) => m.away);
  const row = (m: Member) => {
    // why the bin isn't there: you yourself always stay, and so does the last one; and somebody who isn't counted any more and is held by what is there has nothing left to ask
    const stays = m.id === me || people.length <= 1 || (!!m.away && !!tiesOf(ledger, m.id));
    if (open?.id === m.id) return <Edit key={m.id} m={m} ledger={ledger} me={me} lang={lang} focus={m.id !== start} open={open} setOpen={setOpen} />;
    const stands = personStands({ net: own[m.id] });
    const head = headOf(ledger, m.id);
    const small = [
      inAnyEntry(ledger, m.id) ? `${say(lang, stands.word)}${stands.amount === null ? "" : ` ${money(stands.amount, ledger.currency, lang)}`}` : say(lang, "personNothing"),
      ...(head === m.id ? [] : [m.id === me ? say(lang, "coverYou", { who: inList(ledger, head, me, lang) }) : say(lang, "paysForThem", { who: inList(ledger, head, me, lang) })]),
      ...(m.pay ? [m.pay] : []),
    ];
    return (
      <li key={m.id} className="split-roll-row">
        <button type="button" className="split-person" onClick={() => setOpen({ id: m.id, name: m.name, pay: m.pay ?? "" })}>
          <Face name={m.name} ledger={ledger} id={m.id} />
          <span className="ui-visually-hidden">{`${say(lang, "renamePerson")} `}</span>
          <span className="split-person-text">
            <span className="split-person-name">
              {m.name}
              {m.id === me && <small>{say(lang, "you")}</small>}
            </span>
            <span className="split-person-pay">{small.join(" \u00b7 ")}</span>
          </span>
          {!m.away && <Pencil aria-hidden="true" />}
        </button>
        {m.away && (
          <Button tone="quiet" size="sm" onClick={() => counted(m)}>
            <span aria-hidden="true">{say(lang, "countAgain")}</span>
            <span className="ui-visually-hidden">{say(lang, "countAgainWho", { who: m.name })}</span>
          </Button>
        )}
        {stays ? !m.away && <span className="split-roll-none" aria-hidden="true" /> : <Button tone="icon" icon={Trash2} label={say(lang, "remove", { who: m.name })} onClick={() => go(m)} />}
      </li>
    );
  };
  return (
    <div className="split-form">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          put(fresh);
        }}
      >
        <label htmlFor="split-add-person" className="field-label">
          {say(lang, "addPerson")}
        </label>
        <span className="field">
          <input id="split-add-person" value={next} onChange={(e) => setNext(e.target.value)} maxLength={NAME_MAX * 8} placeholder={say(lang, "nameHint")} enterKeyHint="done" autoComplete="off" aria-describedby="split-add-person-note" />
          <Button size="sm" type="submit" disabled={!fresh.length}>
            {say(lang, "add")}
          </Button>
        </span>
        <Known here={here} room={room} ledger={ledger.id} onAdd={put} lang={lang} />
        <p className="split-note" id="split-add-person-note" role="status">
          {taken ? say(lang, "nameTaken") : full ? say(lang, "full", { n: MAX_MEMBERS }) : ""}
        </p>
      </form>
      <h3 className="split-subhead">{say(lang, "people", { n: people.length - away.length })}</h3>
      <ul className="split-people split-roll">{people.filter((m) => !m.away).map(row)}</ul>
      {away.length > 0 && (
        <>
          <h3 className="split-subhead">{say(lang, "notCounted")}</h3>
          <ul className="split-people split-roll">{away.map(row)}</ul>
        </>
      )}
      <FriendsToInvite ledger={ledger} lang={lang} open={up} ready={made} add={addFriend} />
    </div>
  );
}

/** One person's line, open: their name and 收款方式 to change, and "this is me". */
function Edit({ m, ledger, me, lang, focus, open, setOpen }: { m: Member; ledger: Ledger; me: string | undefined; lang: Lang; /** tapped on its line, the name is what is changed; come from somebody's face, the keyboard waits */ focus: boolean; open: { id: string; name: string; pay: string }; setOpen: (o: { id: string; name: string; pay: string } | null) => void }) {
  const to = tidy(open.name, NAME_MAX);
  const clash = !!to && nameTaken(ledger, to, m.id);
  const pay = tidy(open.pay, PAY_MAX);
  const at = useRef<HTMLLIElement>(null);
  // (come from their face, their line may be far down a long table)
  useEffect(() => {
    if (!focus) at.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <li ref={at}>
      <form
        className="split-person-edit"
        onSubmit={(e) => {
          e.preventDefault();
          if (!to || clash) return;
          // (refused only when another phone took the name a moment ago: the line stays open and says so)
          const named = to === m.name || record(ledger.id, { do: "rename", member: m.id, name: to });
          const paid = pay === (m.pay ?? "") || record(ledger.id, { do: "pay", member: m.id, pay });
          if (named && paid) setOpen(null);
        }}
      >
        <div>
          <span className="field">
            <input
              value={open.name}
              onChange={(e) => setOpen({ ...open, name: e.target.value })}
              maxLength={NAME_MAX}
              aria-label={say(lang, "renamePerson")}
              aria-describedby="split-rename-note"
              aria-invalid={clash}
              enterKeyHint="done"
              autoComplete="off"
              autoFocus={focus}
            />
            <Button tone="quiet" size="sm" type="submit" disabled={!to || clash}>
              {say(lang, "save")}
            </Button>
          </span>
          <p id="split-rename-note" className="split-note split-rename-note" role="status">
            {clash && say(lang, "nameTaken")}
          </p>
        </div>
        {/* 收款方式: shown to whoever pays them; anyone in the ledger can put it right, as with a name */}
        <label className="split-person-pay-field">
          <span>{say(lang, "payLabel")}</span>
          <input value={open.pay} onChange={(e) => setOpen({ ...open, pay: e.target.value })} maxLength={PAY_MAX} placeholder={say(lang, "payHint")} inputMode="email" autoComplete="off" enterKeyHint="done" />
        </label>
        <p className="split-note">
          <Sentences text={say(lang, "payNote")} lang={lang} />
        </p>
        {/* 收款码: put on from a picture of it, as anyone in the ledger can put a 收款方式 right */}
        <PayCodeSet ledger={ledger} member={m} me={me} lang={lang} />
        {m.id !== me && (
          <div className="split-person-acts">
            <Button
              tone="quiet"
              size="sm"
              onClick={() => {
                iAm(ledger.id, m.id);
                setOpen(null);
              }}
            >
              {say(lang, "thisIsMe")}
            </Button>
          </div>
        )}
      </form>
    </li>
  );
}

/** One of a question's answers: what it does, and what comes of it under it. A tap is the answer. */
function Answer({ main, on, label, note, onClick }: { main?: boolean; /** opens more rather than answering */ on?: boolean; label: string; note?: string; onClick: () => void }) {
  return (
    <button type="button" className={`split-answer${main ? " is-main" : ""}`} onClick={onClick}>
      <span>
        <strong>{label}</strong>
        {note && <small>{note}</small>}
      </span>
      {on && <ChevronRight aria-hidden="true" />}
    </button>
  );
}

/** What was done, said once whoever came in is counted in on `both`'s expenses. */
export const countedSaid = (people: Member[], both: Both, me: string | undefined, lang: Lang): string => {
  const n = both.go.length;
  if (people.length === 1 && people[0].id === me) return say(lang, n === 1 ? "countedInOneYou" : "countedInYou", { n });
  return say(lang, n === 1 ? "countedInOne" : "countedIn", { who: called(people, lang), n });
};

/**
 * 前面的账也算上 TA 吗: whether whoever just came in shares what was bought before too: all that is everybody's, none of it, or
 * just the ones picked. Asked of whoever added them (EveryoneSheet), and of a friend who came by the link and wasn't on the
 * list, about themselves (LedgerPage.tsx).
 */
export function CountIn({ ledger: now, people, me, lang, onClose, onCount, onLater }: { ledger: Ledger; people: Member[] | null; me: string | undefined; lang: Lang; onClose: () => void; onCount: (people: Member[], both: Both) => void; onLater: () => void }) {
  // (it slides away as it was answered)
  const last = useRef<{ who: Member[]; ledger: Ledger } | null>(null);
  if (people) last.current = { who: people, ledger: now };
  const { who, ledger } = last.current ?? { who: [], ledger: now };
  /** picking which: those ticked */
  const [picked, setPicked] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (people) setPicked(null);
  }, [people]);
  const ids = who.map((m) => m.id);
  const { all, typed } = useMemo(() => (who.length ? earlier(ledger, ids) : { all: [], typed: 0 }), [ledger, who]);
  const ours = all.filter((x) => x.ours).map((x) => x.entry.id);
  const name = called(who, lang);
  const you = who.length === 1 && ids[0] === me;
  const comes = (which: string[]) => money(Math.abs(bears(madeOf(ledger, countIn(ledger, which, ids).go), ids) - bears(ledger, ids)), ledger.currency, lang);
  const today = localDay(Date.now());
  const notes = [...(sinceSquare(ledger).length ? [say(lang, "countInMoved")] : []), ...(typed ? [say(lang, typed === 1 ? "countInTypedOne" : "countInTyped", { n: typed })] : [])];
  return (
    <Sheet
      open={!!people}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={you ? say(lang, "countInAskYou") : say(lang, "countInAsk", { who: name })}
      footer={
        picked ? (
          <div className="split-adjust-ends">
            <Button tone="quiet" size="lg" onClick={() => setPicked(null)}>
              {say(lang, "back")}
            </Button>
            <Button size="lg" block disabled={!picked.size} onClick={() => onCount(who, countIn(ledger, [...picked], ids))}>
              {picked.size === 1 ? say(lang, "countInTheseOne") : say(lang, "countInThese", { n: picked.size })}
            </Button>
          </div>
        ) : undefined
      }
    >
      {picked ? (
        <>
          <p className="split-note split-ask-sum" role="status">
            {!picked.size ? say(lang, "countInNone") : you ? say(lang, "countInComesYou", { amount: comes([...picked]) }) : say(lang, "countInComes", { who: name, amount: comes([...picked]) })}
          </p>
          <Picks label={say(lang, "countInPick")}>
            {all.map(({ entry: e }) => (
              <Pick
                key={e.id}
                on={picked.has(e.id)}
                line={calledOf(e, lang) ?? say(lang, "noNote")}
                small={dayLabel(spentOn(e), today, lang)}
                amount={money(e.amount, ledger.currency, lang)}
                onTap={() => {
                  haptic();
                  setPicked((p) => {
                    const next = new Set(p);
                    if (!next.delete(e.id)) next.add(e.id);
                    return next;
                  });
                }}
              />
            ))}
          </Picks>
        </>
      ) : (
        <div className="split-answers">
          {ours.length > 0 && (
            <Answer
              main
              label={say(lang, "countInAll")}
              note={you ? say(lang, ours.length === 1 ? "countInAllOneYou" : "countInAllNoteYou", { n: ours.length, amount: comes(ours) }) : say(lang, ours.length === 1 ? "countInAllOne" : "countInAllNote", { n: ours.length, who: name, amount: comes(ours) })}
              onClick={() => onCount(who, countIn(ledger, ours, ids))}
            />
          )}
          <Answer main={!ours.length} label={say(lang, "countInLater")} note={say(lang, "countInLaterNote")} onClick={onLater} />
          <Answer on label={say(lang, "countInPick")} note={say(lang, all.length === 1 ? "countInPickOne" : "countInPickNote", { n: all.length })} onClick={() => setPicked(new Set(ours))} />
        </div>
      )}
      {notes.length > 0 && !picked && (
        <p className="split-note split-ask-note">
          <Sentences text={notes.join(lang === "en" ? " " : "")} lang={lang} />
        </p>
      )}
    </Sheet>
  );
}

/** What holds somebody, in words after their name: at most three things. */
function heldBy(t: Ties, lang: Lang): string {
  const named = (x: { note: string }[], one: "heldPaid" | "heldTyped" | "heldAlone", many: "heldPaidMany" | "heldTypedMany" | "heldAloneMany") => (x.length === 1 ? [say(lang, one, { what: calledOf(x[0] as Parameters<typeof calledOf>[0], lang) ?? say(lang, "noNote") })] : x.length ? [say(lang, many, { n: x.length })] : []);
  const all = [
    ...named(t.paid, "heldPaid", "heldPaidMany"),
    ...(t.moved ? [say(lang, "heldMoved")] : []),
    ...named(t.typed, "heldTyped", "heldTypedMany"),
    ...named(t.alone, "heldAlone", "heldAloneMany"),
    ...(t.changed ? [say(lang, "heldChanged")] : []),
    ...(t.brought ? [say(lang, "heldBrought")] : []),
  ].slice(0, 3);
  return all.length > 1 ? all.slice(0, -1).join(say(lang, "heldComma")) + say(lang, "heldAnd") + all.at(-1) : (all[0] ?? "");
}

/** 去掉 TA: what of the expenses there are. The others share them, or they stay as they are and only what comes next goes without them. */
function Going({ ledger, who, lang, onClose, onMake }: { ledger: Ledger; who: string | null; lang: Lang; onClose: () => void; onMake: (changes: Change[], said: Done) => void }) {
  // (kept while it slides away)
  const last = useRef<{ m: Member; off: ReturnType<typeof takeOff>; ties: Ties | null; net: number } | null>(null);
  const m = who === null ? undefined : ledger.members.find((x) => x.id === who);
  if (m) last.current = { m, off: takeOff(ledger, m.id), ties: tiesOf(ledger, m.id), net: ownParts(ledger)[m.id] };
  const it = last.current;
  if (!it) return null;
  const { off, ties, net } = it;
  const name = it.m.name;
  const sum = (n: number) => money(n, ledger.currency, lang);
  const later = () => onMake([{ do: "away", member: it.m.id, away: true }], { text: say(lang, "leftOut", { who: name }), back: [{ do: "away", member: it.m.id, away: false }] });
  const stands = net < 0 ? say(lang, "goingOwes", { who: name, amount: sum(-net) }) : net > 0 ? say(lang, "goingGets", { who: name, amount: sum(net) }) : say(lang, "countInLaterNote");
  return (
    <Sheet open={!!m} onClose={onClose} lang={lang} category="tool" title={say(lang, "goingAsk", { who: name })}>
      <p className="split-note split-ask-sum">
        <Sentences text={off ? say(lang, off.n === 1 ? "goingInOne" : "goingIn", { who: name, n: off.n, amount: sum(off.amount) }) : ties ? say(lang, "goingHeld", { who: name, why: heldBy(ties, lang) }) : ""} lang={lang} />
      </p>
      <div className="split-answers">
        {off && <Answer main label={say(lang, "goingAll")} note={say(lang, off.n === 1 ? "goingAllOne" : "goingAllNote", { n: off.n })} onClick={() => onMake(off.go, { text: say(lang, "tookOff", { who: name }), back: off.back })} />}
        {!it.m.away && <Answer main={!off} label={say(lang, off ? "goingLater" : "goingOnly", { who: name })} note={stands} onClick={later} />}
      </div>
      {!off && ties && <p className="split-note split-ask-note">{say(lang, "goingHint")}</p>}
    </Sheet>
  );
}
