/**
 * 过几天没转，自动提醒一次 (Steve, 2026-12-24; when each goes: autoplan.ts; what the server keeps of it: autos.ts). Two pieces on 结清,
 * for whoever is signed in and has somebody to remind:
 *  - AutoRow, right under 提醒还没转的人: off, what it is; on, the day the next one goes and to whom. It opens
 *  - AutoSheet: after how many days, with a − and a +, and the day that comes to in this very ledger; who gets one, each with
 *    their email to fill in and a switch to leave them out; that the account hears of it the day before; the mail to look at.
 * Off until 打开 is tapped. Nothing is sent from here: the server sends them, on the day, whether anybody has the page open or not.
 */
import { CalendarClock, ChevronRight, CircleAlert, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { Switch } from "../ui/Switch";
import { useToast } from "../ui/Toast";
import { afresh, AUTO_BEST, autoplan, autoTime, nextLook, toldNow, type Coming, type Marks } from "./autoplan";
import { setAuto, useAfter, useAuto, type Known } from "./autos";
import { bcDay, changedAt, type Ledger, type Member } from "./core";
import { dayCounted } from "./interest";
import { DAYS } from "./Late";
import { useBook, writeDown } from "./mailbook";
import { MailLine, MailLook, useMails } from "./Mails";
import { reminderOf, type Owing } from "./owing";
import { keepInSight, useKeyboardUp } from "./parts";
import { addressOf, mailOf, signedBy } from "./remind";
import { partsOf, SumOf } from "./RemindAll";
import { remindedWhen } from "./Reminder";
import { say } from "./words";

type Props = {
  ledger: Ledger;
  /** everyone there is to remind (owing.ts, stillOwing) */
  all: Owing[];
  me: string;
  lang: Lang;
  /** the time, for what is late */
  now: number;
  /** changes when somebody was reminded from here: how it stands is asked again */
  sent: number;
  /** how it stands was heard: the list says who was reminded when */
  onHeard: () => void;
};

/** A day, as these say it: today, tomorrow, or its date, never broken in two. (On a phone elsewhere, where the hour is said to be Vancouver's, always its date.) */
function dayIn(day: number, lang: Lang, weekday = false): string {
  const now = Date.now();
  if (here(day) && day === bcDay(now)) return say(lang, "autoToday");
  if (here(day) && day === bcDay(now) + 1) return say(lang, "autoTomorrow");
  return dayCounted(day, now, lang, weekday).replaceAll(" ", "\u00a0");
}
/** Is this phone on B.C.'s time that day (UTC-7)? */
const here = (day: number) => new Date(autoTime(day)).getTimezoneOffset() === 7 * 60;
const hourIn = (day: number, lang: Lang) => say(lang, here(day) ? "autoHour" : "autoHourBc");

/** Up to three by name; of more, the first two, and how many others. */
function named(who: Member[], lang: Lang): string {
  const some = who.length > 3 ? who.slice(0, 2) : who;
  const names = some.map((m) => m.name).join(say(lang, "nameAnd"));
  return who.length > some.length ? say(lang, "autoOnMore", { who: names, n: who.length - some.length }) : names;
}

export function AutoRow(props: Props) {
  const { ledger, all, me, lang, sent, onHeard } = props;
  const { me: account } = useAccount();
  const state = useAuto(account?.id, ledger.id, sent);
  const book = useBook();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (state) onHeard();
  }, [state]);
  const on = state !== "old" && state?.days ? state : null;
  const { coming, gone } = on ? autoplan(ledger, all.filter((o) => !on.skip.includes(o.who.id)), on.days!, on.marks, nextLook(Date.now())) : { coming: [], gone: [] };
  // (until the emails are here, nobody is said to have none)
  const bare = coming.filter((c) => book && !addressOf(book.people, ledger.id, c.who.id, c.who.name)).map((c) => c.who);
  const next = coming.filter((c) => !bare.includes(c.who));
  const day = next[0]?.day;
  useAfter(day, account?.id, ledger.id);
  if (state === "old" || !account) return null;
  const refused = gone.filter((g) => g.no).map((g) => g.who);
  const went = gone.filter((g) => !g.no);
  const last = Math.max(...went.map((g) => bcDay(g.at)));
  const [title, ...said] =
    day !== undefined
      ? [say(lang, "autoOnDay", { day: dayIn(day, lang) }), say(lang, "autoOnWho", { hour: hourIn(day, lang), who: named(next.filter((c) => c.day === day).map((c) => c.who), lang) })]
      : went.length && !bare.length
        ? [say(lang, "autoGone"), say(lang, "autoGoneWho", { day: dayIn(last, lang), who: named(went.filter((g) => bcDay(g.at) === last).map((g) => g.who), lang) })]
        : [say(lang, "autoRow"), ...(on ? (bare.length || refused.length ? [] : [say(lang, "autoOnNobody")]) : [say(lang, "autoRowOff")])];
  return (
    <>
      <button type="button" className={`split-auto-row${on ? " is-on" : ""}`} onClick={() => setOpen(true)}>
        <CalendarClock aria-hidden="true" />
        <span className="split-row-text">
          <strong>{title}</strong>
          {said.map((line) => (
            <span key={line}>{line}</span>
          ))}
          {bare.length > 0 && <span>{say(lang, "autoOnBare", { who: named(bare, lang) })}</span>}
          {refused.length > 0 && <span>{say(lang, "autoNo", { who: named(refused, lang) })}</span>}
        </span>
        {state && !on && <span className="split-late-off">{say(lang, "lateOff")}</span>}
        <ChevronRight aria-hidden="true" />
      </button>
      <AutoSheet {...props} state={state} account={account} open={open} onClose={() => setOpen(false)} me={me} />
    </>
  );
}

function AutoSheet({ ledger, all, me, lang, now, state, account, open, onClose }: Props & { state: Exclude<Known, "old"> | null; account: { id: string; name: string }; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const on = !!state?.days;
  // (those who have had theirs go under the rest; one it couldn't go to stays, there is an email to put right)
  const went = on ? autoplan(ledger, all, state.days!, state.marks, nextLook(Date.now())).gone.flatMap((g) => (g.no ? [] : [g.who.id])) : [];
  const still = all.filter((o) => !went.includes(o.who.id));
  const had = all.filter((o) => went.includes(o.who.id));
  const who = [...still, ...had].map((o) => o.who);
  const mails = useMails(ledger, who, open);
  const [days, setDays] = useState<number>(AUTO_BEST);
  /** the switches somebody moved, by person */
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<"on" | "off" | null>(null);
  const [failed, setFailed] = useState(false);
  const [look, setLook] = useState(false);
  const keyboard = useKeyboardUp(open);
  const isOpen = useRef(open);
  isOpen.current = open;
  // (every time it opens, it opens at how it is; also when that is heard only then)
  const heard = !!state;
  useEffect(() => {
    if (!open) return;
    setDays(state?.days ?? AUTO_BEST);
    setPicked({});
    setFailed(false);
    setLook(false);
  }, [open, heard]);

  const skipped = state?.skip ?? [];
  const isOut = (o: Owing) => !(picked[o.who.id] ?? !skipped.includes(o.who.id));
  const skip = [...skipped.filter((id) => !who.some((m) => m.id === id)), ...all.filter(isOut).map((o) => o.who.id)];
  // As the server will have it once this is saved (tools/split, ThanksDO.autoOn): switched on, it counts afresh; whoever is due
  // by tomorrow counts as told of, by this very page; and another email for somebody the last one was no good for is a new start.
  const clock = Date.now();
  const kept: Marks = on ? state.marks : afresh(state?.marks ?? {});
  const marks: Marks = Object.fromEntries(Object.entries(kept).map(([id, { no, ...m }]) => [id, no === undefined || mails.news(false).some((a) => a.member === id && a.email) ? m : { ...m, no }]));
  const plan = (told: string[]) => autoplan(ledger, all.filter((o) => !isOut(o)), days, { ...marks, ...Object.fromEntries(told.map((id) => [id, { ...marks[id], told: clock }])) }, nextLook(clock));
  const asIs = plan([]);
  // (what was typed is written down, and so is one that was only offered, for whoever it is to go to)
  const news = mails.news(true).filter((a) => mails.typed[a.member] !== undefined || asIs.coming.some((c) => c.who.id === a.member));
  const changed = !on || days !== state.days || [...skip].sort().join() !== [...skipped].sort().join() || news.length > 0;
  const { coming, gone } = changed ? plan(toldNow(asIs.coming, clock)) : asIs;
  const next = coming.filter((c) => mails.goodOf(c.who));
  const first: Coming | undefined = next[0] ?? coming[0];

  const signed = signedBy(ledger.members.find((m) => m.id === me)?.name ?? "", account.name);
  const about = first ?? all[0];
  // (as it will read on the day: what is owed by then, and how many days that has been)
  const mail = about && mailOf({ ...reminderOf(ledger, about, me, signed, first ? autoTime(first.day) : now, lang), from: signed, after: first ? first.day - bcDay(changedAt(ledger)) : days }, lang);

  const done = (ok: boolean, said: string) => {
    setBusy(null);
    if (!ok) {
      setFailed(true);
      if (!isOpen.current) toast(say(lang, "autoNot"), { tone: "warning" });
      return;
    }
    haptic(10);
    onClose();
    toast(said);
  };
  const save = async () => {
    if (mails.lookAgain()) return;
    setFailed(false);
    setBusy("on");
    const said = next.length ? say(lang, "autoIsOn", { day: dayIn(next[0].day, lang), hour: hourIn(next[0].day, lang) }) : say(lang, coming.length ? "autoIsOnBare" : "autoIsOnGone");
    done((!news.length || (await writeDown(news))) && (await setAuto(account.id, ledger.id, { days, skip }, lang)), said);
  };
  const turnOff = async () => {
    setFailed(false);
    setBusy("off");
    done(await setAuto(account.id, ledger.id, null, lang), say(lang, "autoIsOff"));
  };
  // closed without saving, what was typed is kept all the same (as on 大家的邮箱)
  const leave = () => {
    const now = busy ? [] : mails.news(false);
    onClose();
    if (now.length) void writeDown(now).then((ok) => (ok ? toast(say(lang, "mailsKept")) : toast(say(lang, "mailsAway"), { tone: "warning" })));
  };

  const fewer = [...DAYS].reverse().find((d) => d < days);
  const more = DAYS.find((d) => d > days);
  const set = (to: number | undefined) => {
    if (to === undefined) return;
    haptic(6);
    setDays(to);
  };
  const line = (o: Owing) => {
    const { id, name } = o.who;
    const past = gone.find((g) => g.who.id === id);
    const its = coming.find((c) => c.who.id === id);
    const good = !!mails.goodOf(o.who);
    // (one whose day is another than the one said over the list: reminded by hand since, most likely)
    const when = its && first && its.day !== first.day && good ? remindedWhen(ledger.id, id, lang) : null;
    const said = past ? say(lang, past.no ? "autoSentNo" : "autoSent", { day: dayIn(bcDay(past.at), lang) }) : when === null ? "" : when ? say(lang, "autoLater", { when, day: dayIn(its!.day, lang) }) : say(lang, "autoThen", { day: dayIn(its!.day, lang) });
    return (
      <MailLine
        key={id}
        mails={mails}
        m={o.who}
        lang={lang}
        className={isOut(o) ? "is-out" : undefined}
        sum={<SumOf ledger={ledger} o={o} me={me} now={now} lang={lang} />}
        beside={
          past ? null : (
            <Switch
              on={!isOut(o) && good}
              disabled={!!busy || !good}
              onChange={(next) => {
                haptic(6);
                setPicked((p) => ({ ...p, [id]: next }));
              }}
            >
              <span className="ui-visually-hidden">{say(lang, "remindTitle", { who: name })}</span>
            </Switch>
          )
        }
        also={partsOf(ledger, o, me, now, lang)}
        said={said}
        tone={past ? (past.no ? "off" : "good") : undefined}
      />
    );
  };
  return (
    <Sheet
      open={open}
      onClose={leave}
      lang={lang}
      category="tool"
      title={say(lang, "autoRow")}
      footer={
        // (with the keyboard up it would stand over the field on the little that is left: 大家的邮箱 does the same)
        !keyboard &&
        (on ? (
          <div className="split-pair">
            <Button tone="quiet" size="lg" busy={busy === "off"} disabled={busy === "on"} onClick={() => void turnOff()}>
              {say(lang, "lateTurnOff")}
            </Button>
            <Button size="lg" busy={busy === "on"} disabled={!changed || busy === "off"} onClick={() => void save()}>
              {say(lang, "lateSave")}
            </Button>
          </div>
        ) : (
          <Button size="lg" block busy={busy === "on"} disabled={!coming.length} onClick={() => void save()}>
            {say(lang, "lateTurnOn")}
          </Button>
        ))
      }
    >
      <div className="split-form split-mails split-auto" onFocus={(e) => e.target instanceof HTMLInputElement && keepInSight(e.target)}>
        <p className="split-note">{say(lang, "autoBody")}</p>
        <div className="split-late-set">
          <div>
            <span className="split-row-text">
              <strong id="split-auto-days">{say(lang, "autoDays")}</strong>
            </span>
            <span className="split-stepper" role="group" aria-labelledby="split-auto-days">
              <Button tone="icon" icon={Minus} label={say(lang, "lateFewer")} disabled={fewer === undefined} onClick={() => set(fewer)} />
              <output aria-live="polite">{days === 1 ? say(lang, "lateDaysOne") : say(lang, "lateDaysMany", { n: days })}</output>
              <Button tone="icon" icon={Plus} label={say(lang, "lateMore")} disabled={more === undefined} onClick={() => set(more)} />
            </span>
          </div>
        </div>
        {still.length > 0 && (
          <div>
            {first && (
              <h3 className="split-auto-day" aria-live="polite">
                {say(lang, "autoGoes", { day: dayIn(first.day, lang, true), hour: hourIn(first.day, lang) })}
              </h3>
            )}
            <ul className="split-mails-list split-all-list">{still.map(line)}</ul>
          </div>
        )}
        {first && <p className="split-note">{say(lang, first.tell === null ? "autoToldSoon" : "autoTold")}</p>}
        {had.length > 0 && (
          <div>
            <h3 className="split-auto-day">{say(lang, "autoGone")}</h3>
            <ul className="split-mails-list split-all-list">{had.map(line)}</ul>
          </div>
        )}
        <p className={failed ? "split-note is-off" : "ui-visually-hidden"} role="status">
          {failed && <CircleAlert aria-hidden="true" />}
          {failed ? say(lang, "autoNot") : ""}
        </p>
        {mail && <MailLook id="split-auto-look" open={look} onOpen={setLook} mail={mail} lang={lang} note={say(lang, "askLook")} />}
      </div>
    </Sheet>
  );
}
