/**
 * 结清: who pays whom, in the fewest transfers. At its top the picture (Flow.tsx), where an amount
 * pushed across to whoever it is for is marked as paid; under it the same as a list, yours first, a
 * ring to tick on each. A row opens one transfer: how to pay it or a reminder to send, changing its amount
 * (改金额, Adjust.tsx), and marking it; one made already, when that was and taking it back (Paid.tsx). The list holds still while people pay
 * one by one (core/ledger.ts, settlement), and when the last one is paid the ledger's little world is
 * stamped 两清 over the picture, with the way back beside it. When the 结清图 this phone last made says other transfers than these, the page says
 * it is out of date (picture.ts). Under the plan, 每个人: what everyone paid, what their share came to
 * and where that leaves them, a row each that opens their statement (people.ts). At its foot, 总结:
 * what the ledger came to (summary.ts).
 */
import { Check, Circle, CircleCheck, CornerUpRight, Copy, ImageOff, Lock, Scale, Sparkles, Undo2 } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { scrollPageBy } from "../lib/ownScroll";
import { haptic } from "../lib/sound";
import { sfx } from "../lib/sfx";
import { track } from "../lib/track";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { AdjustButton, Changed, useAdjusting } from "./Adjust";
import { CoverButton, useCovering } from "./Cover";
import { CATEGORY_GEL } from "./categories";
import { applyChange } from "./changes";
import { alongside, daysLate, expensesOf, graceDay, headOf, hubOf, lateOn, settlement, sinceSquare, type Ledger, type Settlement } from "./core";
import { mineFirst, pictured, SettleGraph, stepKey, useGraph, usePlanLayout, type Line } from "./Flow";
import { money, percent } from "./format";
import { byKind } from "./kinds";
import { whenText } from "./history";
import { dayCounted, dueNow, lateDays } from "./interest";
import { AutoRow } from "./AutoRemind";
import { LateRow, useDay } from "./Late";
import { CATEGORY_WORD, changedText, inList, movedOf, partOf, stepLine, summaryLines } from "./lines";
import { thankSoon, useThanks, type Soon } from "./mailbook";
import { MailRow } from "./Mails";
import { tonesOf } from "./people";
import { changedOn, sidesOf } from "./offset";
import { paidId } from "./ops";
import { stillOwing } from "./owing";
import { PaidSheet, useTakeBack } from "./Paid";
import { copyText, FromTo, keepInSight, KindMark, Tick, tokenMs, useKeyboardUp } from "./parts";
import { PayCodeSet, PayCodeShow } from "./PaymentCode";
import { PayFor, People } from "./People";
import { makeViewLink } from "./ViewLink";
import { forOne } from "./viewKey";
import { HubChoice } from "./Hub";
import { isStale, type Made } from "./picture";
import { Remind, remindedWhen } from "./Reminder";
import { RemindAllRow, worthAll } from "./RemindAll";
import { change, timings } from "./reveal";
import { throwLights } from "./lights";
import { lockLedger, record } from "./syncing";
import { TurningWorld } from "./TurningWorld";
import { worldOf } from "./worldname";
import { say, W } from "./words";
import { whoseSum } from "./worked";
import { WorkedOut } from "./Worked";

/** A tap on a tick this soon after the one that made it does nothing. */
const AGAIN_MS = 1000;

export function SettleView({
  ledger,
  me,
  lang,
  plan: whole,
  graphPage,
  made,
  viewing,
  example,
  ledgerKey,
  onServer,
  signedIn,
  owner,
  ownMail,
  onMails,
  onReview,
}: {
  ledger: Ledger;
  me: string | undefined;
  lang: Lang;
  plan: Settlement;
  graphPage?: object;
  made?: Made;
  viewing?: boolean;
  /** one of the examples (sample.ts): nobody in it is anybody, so nothing of a reminder goes out */
  example?: boolean;
  /** the ledger's key, and whether the server has it: a reminder then carries the 查看链接 */
  ledgerKey?: string;
  onServer?: boolean;
  /** a changle.ca account is signed in here: with the ledger on the server, the site sends a reminder's email, and a thank-you's */
  signedIn?: boolean;
  /** this phone's owner started the ledger: they can remind everyone in it (RemindAll.tsx), and keep the way everyone settles (Hub.tsx) */
  owner?: boolean;
  /** a friend's own email, left for whoever started the ledger: its line (OwnMail.tsx) */
  ownMail?: ReactNode;
  /** 大家的邮箱: the page opens it (Mails.tsx) */
  onMails?: () => void;
  /** 账本回顾: the page opens it (a 查看链接 has none) */
  onReview?: () => void;
}) {
  const toast = useToast();
  // (what is late grows by the day: 过几天没转加利息, Late.tsx)
  const now = useDay();
  /** you, or whoever pays for you here (代付): whose transfers are yours */
  const you = me === undefined ? undefined : headOf(ledger, me);
  // (your own transfers first; the picture, the list and the ticks all count in this order)
  const plan = useMemo(() => mineFirst(whole, you), [whole, you]);
  /** a transfer still to be made, open */
  const [open, setOpen] = useState<Line | null>(null);
  /** a payment made, open: what it was, and taking it back (Paid.tsx) */
  const [paid, setPaid] = useState<string | null>(null);
  const takeBack = useTakeBack(ledger, lang);
  /** the last one marked here, and when */
  const just = useRef<{ id: string; at: number } | null>(null);
  // the transfer the sheet shows, kept while the sheet slides away so it doesn't empty on its way out
  const last = useRef<Line | null>(null);
  if (open) last.current = open;
  // (as the plan has it now, whichever way it goes: a change to its amount can be taken off on the sheet itself. One paid
  // since, or gone, stays as it was)
  const was = open ?? last.current;
  const line = was && (plan.steps.find((s) => !s.paid && s.from === was.from && s.to === was.to) ?? plan.steps.find((s) => !s.paid && s.from === was.to && s.to === was.from) ?? was);
  // "copied" is said on the button itself: a toast would sit behind the open sheet
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  // who is to be paid on the open transfer: their 收款方式, to copy, or the way to add yours
  const receiver = line ? ledger.members.find((m) => m.id === line.to) : undefined;
  const mayChange = ledger.locked === undefined && !viewing;
  // the keyboard up for a field on the transfer: 标成已转 steps aside meanwhile, so it doesn't sit
  // over the field on the little of the sheet the keyboard leaves (Steve, 2026-11-27), and the field
  // scrolls back into sight (parts.tsx: useKeyboardUp, keepInSight)
  const keyboard = useKeyboardUp(!!open);
  // 改金额 (Adjust.tsx): on the transfer's sheet, in place of the rest of it
  const sides = useMemo(() => (line && !line.paid && mayChange ? sidesOf(ledger, line, me) : null), [ledger, line, me, mayChange]);
  const adjusting = useAdjusting({ ledger, sides, me, lang, now, keyboard, onSaved: () => setOpen(null) });
  // 代付 (Cover.tsx): the same way
  const whose = useMemo(() => (line && !line.paid && mayChange ? { who: line.from, to: line.to } : null), [line?.from, line?.to, line?.paid, mayChange]);
  const covering = useCovering({ ledger, whose, me, lang, now, onSaved: () => setOpen(null) });
  // 催一下: a transfer still to come to this phone's owner can be reminded of (remind.ts); the
  // 查看链接 goes with the reminder once the server has it, and a reminder sent shows on its row
  const reminding = !!line && !viewing && line.to === me && line.from !== me;
  const [link, setLink] = useState<string | null>(null);
  useEffect(() => {
    if (!reminding || !ledgerKey || !onServer) return;
    let live = true;
    void makeViewLink(ledger, ledgerKey).then((got) => live && setLink(got));
    return () => {
      live = false;
    };
  }, [reminding, ledgerKey, onServer, ledger.id]);
  const [, setReminded] = useState(0);
  /** how often somebody was reminded from here: how the automatic ones stand is asked again (AutoRemind.tsx) */
  const [sent, setSent] = useState(0);
  const onSent = () => {
    setReminded((n) => n + 1);
    setSent((n) => n + 1);
  };
  // A paid row can move to "already paid" immediately when the core replans. At scrollY=0
  // there's no room to scroll back, and removing a middle row can put either neighbour under
  // the finger. Keep local ticks in their slots for this visit, just like ordinary paid steps.
  const [ticked, setTicks] = useState<{ hub: string | undefined; slots: TickSlot[] }>({ hub: ledger.hub, slots: [] });
  // (while the way stays: ticks made paying one person have no place in the plan through another. Steve's picture, 2026-12-24)
  const ticks = ticked.hub === ledger.hub ? ticked.slots : NO_TICKS;
  const shown = useMemo(() => withTicks(plan, ticks), [plan, ticks]);
  const active = ticks.filter((t) => shown.steps.some((s) => s.paid === t.id));
  const latest = active.at(-1);
  const area = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ index: number; top: number } | null>(null);
  // (each time a transfer is opened its reminder starts afresh: what came of an email sent before isn't said again)
  const [opened, setOpened] = useState(0);
  // the last one, marked here a moment ago: its 撤销 stands under the seal, with the thank-you that is on its way
  const [lastPaid, setLastPaid] = useState<string | null>(null);
  const [locking, setLocking] = useState(false);
  /** whose statement is up, from 每个人 or from their face in the picture */
  const [person, setPerson] = useState<string | null>(null);
  const [lastSoon, setLastSoon] = useState<Soon | null>(null);
  // 收到钱，发邮件谢谢 (mailbook.ts): only money that comes to this phone's owner, and in a ledger the server has
  const mails = !!signedIn && !!onServer && !viewing;
  const thanked = useThanks(ledger.id, mails && !!me && ledger.entries.some((e) => e.kind === "transfer" && !e.gone && !e.moved && e.to === me));
  const keepMail = useRef<(() => void) | null>(null);
  // 提醒还没转的人, in one go; then a line of the list needn't say it can be tapped for that
  const asks = useMemo(() => (me && !viewing ? stillOwing(ledger, me, !!owner) : []), [ledger, me, viewing, owner]);
  const askAll = worthAll(asks, me);
  // the stamp lands only when the last transfer is marked while this page is open; a ledger opened
  // already square just shows it
  // (with whoever has paid already in it, whether that was one of the plan's own transfers or not)
  const drawn = useMemo(() => pictured(shown, ledger), [shown, ledger]);
  const { graph, pushed, picture, square, stamping } = useGraph(drawn, graphPage);
  // (whom everyone pays, and who is one with whom: another picture, with a footprint of its own)
  usePlanLayout(area, graph, picture, [hubOf(ledger), ...ledger.members.map((m) => headOf(ledger, m.id))].join());
  useLayoutEffect(() => {
    // A different pair of names can wrap onto fewer lines above a tick. At the top of
    // the page scrolling alone can't compensate. Undo releases the measured row heights.
    const rows = area.current?.querySelectorAll<HTMLElement>(".split-due");
    rows?.forEach((row, i) => {
      const height = latest?.heights[i];
      row.style.minHeight = height ? `${height}px` : "";
    });
    // Compensate before paint if the heading, graph or sync line changed above the next row.
    const saved = anchor.current;
    if (!saved) return;
    const next = rows?.[saved.index];
    if (next) scrollPageBy(next.getBoundingClientRect().top - saved.top);
    anchor.current = null;
  }, [shown, latest]);
  // The picture stays when everyone is square, all of it paid (Steve, 2026-12-22): it moves down as the seal comes
  // in over it, with everything under it, and back up when the last one is taken back. Whoever marked the last one
  // from further down the page is taken up to it.
  const seal = useRef<HTMLDivElement>(null);
  const tall = useRef<number | null>(null);
  useLayoutEffect(() => {
    const was = tall.current;
    const now = seal.current?.offsetHeight ?? 0;
    tall.current = now;
    if (was === null || was === now) return;
    const { emphasis, enter, out } = timings();
    for (let el: Element | null = area.current; el; el = el.nextElementSibling) change(el, [{ transform: `translateY(${was - now}px)` }, { transform: "none" }], now ? emphasis : enter, out);
    if (lastPaid && seal.current && seal.current.getBoundingClientRect().top < 0) seal.current.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
  }, [square]);
  // 两清时刻: as the seal comes down, a thud you hear and feel, then a ding as it settles (the site's
  // sounds, off when sound is off; the phone's vibration where it has one). It lands about two thirds
  // of the way through its fall (split.css, split-stamp, which overshoots and settles back).
  const landsAt = () => Math.round(tokenMs("--dur-emphasis") * 0.65);
  const burst = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!stamping) return;
    // (an example is nobody's: nothing was settled)
    if (!example) track("set", "split");
    const lands = window.setTimeout(() => {
      sfx.slam(0.8);
      haptic([24, 40, 12]);
      if (burst.current) throwLights(burst.current, Object.values(tonesOf(ledger.members)));
    }, landsAt());
    const settles = window.setTimeout(() => sfx.settle(), landsAt() + 220);
    return () => {
      window.clearTimeout(lands);
      window.clearTimeout(settles);
    };
  }, [stamping]);

  if (!expensesOf(ledger).length) return <EmptyState icon={Scale} title={say(lang, "noSettle")} body={say(lang, "noSettleBody")} />;

  const left = plan.steps.filter((s) => !s.paid).length;
  // (square because what was left went on to another ledger: it says so under the seal)
  const wentTo = sinceSquare(ledger).filter((t) => t.moved).at(-1)?.moved?.name;
  const done = shown.steps.length - shown.steps.filter((s) => !s.paid).length + alongside(ledger, shown).length;
  // 标成已转, from its ring in the list (the touch round, T3 report C1; Steve, 2026-12-12), pushed across
  // in the picture, or from its sheet; 撤销 in the toast that says so. The last one says it with the
  // seal instead, and its 撤销 is under that: a toast lay right over the seal as it came down (2026-12-21).
  // (A locked ledger and a 查看链接 can't mark one: no rings there, and nothing to push.)
  const markPaid = (r: Line, from: "ring" | "picture" | "sheet", let_off = false): boolean => {
    const index = shown.steps.findIndex((s) => !s.paid && stepKey(s) === stepKey(r));
    const rows = [...(area.current?.querySelectorAll(".split-due") ?? [])];
    const next = shown.steps.findIndex((s, i) => i > index && !s.paid);
    const target = next < 0 ? index : next;
    const top = rows[target]?.getBoundingClientRect().top ?? 0;
    const heights = rows.slice(0, index + 1).map((row) => row.getBoundingClientRect().height);
    // (the same id on the phone of the one who paid and of the one paid: marked on both, it counts once)
    const id = paidId(ledger, r);
    // (with the interest it had come to, as the row said it, unless whoever is paid lets it off)
    const late = let_off ? 0 : lateOn(ledger, r, now);
    if (!record(ledger.id, { do: "transfer", transfer: { id, at: Date.now(), from: r.from, to: r.to, amount: r.amount, ...(late ? { late } : {}) } })) {
      toast(say(lang, "notSaved"), { tone: "warning" });
      return false;
    }
    // (a tick you feel; the last one's seal comes with a thud of its own, and one pushed has had its own)
    if (from !== "picture") haptic(12);
    // (a finger on a ring: the next one comes to where this one was, whatever closes up above it)
    if (from === "ring") anchor.current = { index: target, top };
    if (index >= 0) setTicks({ hub: ledger.hub, slots: [...active, { id, index, heights }] });
    just.current = { id, at: performance.now() };
    const soon = mails && r.to === me ? thankSoon(ledger, { id, from: r.from }, lang) : null;
    if (left === 1) {
      setLastPaid(id);
      setLastSoon(soon);
    } else toast(soon ? soonLine(soon, lang) : say(lang, "paidMarked"), { action: { label: say(lang, "undo"), onClick: () => record(ledger.id, { do: "out", entry: id, at: Date.now() }) } });
    return true;
  };
  const lockUp = async () => {
    setLocking(true);
    const locked = await lockLedger(ledger.id, true);
    setLocking(false);
    toast(say(lang, locked ? "lockedNow" : "lockFailed"), locked ? { action: { label: say(lang, "undo"), onClick: () => void lockLedger(ledger.id, false) } } : { tone: "warning" });
  };
  const unmark = (id: string) => {
    // (a second tap right after the one that marked it is the same finger again, not a change of mind)
    if (just.current?.id === id && performance.now() - just.current.at < AGAIN_MS) return;
    haptic(6);
    takeBack(id);
  };
  const openLine = (r: Line) => {
    if (r.paid) return setPaid(r.paid);
    setCopied(null);
    adjusting.stop();
    covering.stop();
    setOpened((n) => n + 1);
    setOpen(r);
  };
  // the open transfer: what is to be paid now, the interest in it, and the last day with none
  const late = line ? lateOn(ledger, line, now) : 0;
  const due = line ? line.amount + late : 0;
  const free = graceDay(ledger);
  // (each one's ring in the colour of their curve in the picture above, 2026-12-20)
  const tones = tonesOf(ledger.members);
  // 转入、转出 (Steve, 2026-12-20): what still comes to you in the colour of what you are owed, what you
  // still pay in the colour of what you owe; others' transfers, and paid ones, as they were
  const way = (r: Line): string => (r.paid || !you ? "" : r.to === you ? " is-owed" : r.from === you ? " is-owing" : "");
  // Under a transfer still to be made, what opening it is for: how to pay yours, or when you last
  // reminded whoever owes you (还没转 on every line said nothing; someone who only looks is told it, and on
  // theirs that it says how it adds up).
  const hint = (r: Line): string => {
    const went = movedOf(ledger, r.paid);
    if (went) return say(lang, "movedTo", { name: went.name });
    const whole = partOf(ledger, r.paid);
    if (whole) return say(lang, "paidPart", { name: whole });
    if (r.paid) return say(lang, thanked?.[r.paid]?.state === "sent" ? "paidThanked" : "paid");
    if (viewing || !me) return say(lang, you && (r.from === you || r.to === you) ? "rowWhy" : "notPaid");
    // (代付: yours too, and somebody else's to make, or to get)
    if (you !== me && r.from === you) return say(lang, "coverMover", { who: inList(ledger, r.from, me, lang) });
    if (you !== me && r.to === you) return say(lang, "coverGetter", { who: inList(ledger, r.to, me, lang) });
    if (r.to === me) return remindedWhen(ledger.id, r.from, lang) || (askAll ? "" : say(lang, "rowRemind"));
    if (r.from !== me) return owner ? remindedWhen(ledger.id, r.from, lang) : "";
    const to = ledger.members.find((m) => m.id === r.to);
    return to?.pay || say(lang, to?.code ? "rowScan" : "rowPay");
  };
  const row = (r: Line, key: string) => (
    <li key={key} className={mayChange ? "split-due" : undefined}>
      {/* (ticked, another tap takes the tick away again, as on any list: Steve, 2026-12-22, 有时候我可能会标错) */}
      {mayChange && (
        <button
          type="button"
          className={`split-due-ring ${r.paid ? `is-paid${r.paid === ticks.at(-1)?.id ? " is-fresh" : ""}` : `is-tone-${tones[r.from] ?? 0}`}`}
          aria-label={movedOf(ledger, r.paid) ? stepLine(ledger, r, me, lang) : say(lang, r.paid ? "unmarkPaidFor" : "markPaidFor", { line: stepLine(ledger, r, me, lang), amount: money(dueNow(ledger, r, now), ledger.currency, lang) })}
          // (one taken to another ledger opens instead: it comes back with the rest of what went, and is asked about first)
          onClick={() => (movedOf(ledger, r.paid) ? openLine(r) : r.paid ? unmark(r.paid) : markPaid(r, "ring"))}
        >
          {movedOf(ledger, r.paid) ? (
            <CornerUpRight aria-hidden="true" />
          ) : r.paid ? (
            <CircleCheck aria-hidden="true" />
          ) : (
            <>
              <Circle aria-hidden="true" />
              <Tick />
            </>
          )}
        </button>
      )}
      <button
        type="button"
        className="split-row"
        onClick={() => openLine(r)}
      >
        <span className="split-row-text">
          <strong>{stepLine(ledger, r, me, lang)}</strong>
          {hint(r) && (
            <span className={r.paid ? "is-paid" : undefined}>
              {r.paid && !mayChange && <Check aria-hidden="true" />}
              {hint(r)}
            </span>
          )}
          {/* (改金额, 代付: how much of it was changed, or is somebody else's, so whoever else looks can tell why it isn't what
              the expenses come to. Under the names, where it can wrap: beside the amount, two long names in it left these no
              room at all. Steve's picture, 2027-01-02) */}
          {!r.paid && changedText(ledger, r, me, lang) && <span>{changedText(ledger, r, me, lang)}</span>}
        </span>
        <span className={`split-row-amount${way(r)}`}>
          {money(dueNow(ledger, r, now), ledger.currency, lang)}
          {lateOn(ledger, r, now) > 0 && <small>{say(lang, "lateIn", { amount: money(lateOn(ledger, r, now), ledger.currency, lang) })}</small>}
        </span>
      </button>
    </li>
  );

  return (
    <>
      {/* the picture this phone last sent the group: out of date once who pays whom, or how much, has changed.
          Once everyone is square there's no plan to send again: the seal comes first (U8 #15) */}
      {!square && made && isStale(made, plan, ledger.late) && (
        <div className="split-stale">
          <p className="split-sync is-loud">
            <ImageOff aria-hidden="true" />
            {say(lang, "pictureStale")}
          </p>
          <p className="split-stale-body">{say(lang, "pictureStaleBody", { when: whenText(made.at, Date.now(), lang) })}</p>
        </div>
      )}
      {square && (
        <div className={`split-square${stamping ? " is-stamping" : ""}`} ref={seal}>
          <div className="split-square-world" ref={burst}>
            <TurningWorld world={worldOf(ledger)} big turnFor={stamping} />
            <p className="split-seal" aria-hidden="true">
              <span lang="zh-CN">{W.name.zh}</span>
              <span lang="en">{W.name.en}</span>
            </p>
          </div>
          <h2>{say(lang, "allSquare")}</h2>
          <p>{wentTo ? say(lang, "movedAll", { name: wentTo }) : lastPaid && lastSoon && mayChange ? (thanked?.[lastPaid]?.state === "sent" ? say(lang, "thanksSent", { who: lastSoon.who }) : soonLine(lastSoon, lang)) : say(lang, "allSquareBody")}</p>
          {mayChange && (lastPaid || (owner && onServer)) && (
            <div className="split-square-ways">
              {lastPaid && (
                <Button tone="quiet" size="sm" icon={Undo2} onClick={() => (record(ledger.id, { do: "out", entry: lastPaid, at: Date.now() }), setLastPaid(null))}>
                  {say(lang, "undoLast")}
                </Button>
              )}
              {/* nothing is left to change: whoever started it can close it, so that it stays so (Steve, 2027-01-02: 并且还能进行编辑，这是不对的) */}
              {owner && onServer && (
                <Button tone="quiet" size="sm" icon={Lock} disabled={locking} onClick={() => void lockUp()}>
                  {say(lang, locking ? "locking" : "lockIt")}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {/* The picture at the very top of 结清 (Steve, 2026-12-20), then how to settle (都转给一个人, or the
          fewest transfers: anyone in the ledger picks, for everyone), then the list it says */}
      <div className="split-plan" ref={area}>
        <SettleGraph
          graph={graph}
          pushed={pushed}
          ledger={ledger}
          plan={picture}
          me={me}
          lang={lang}
          now={now}
          live={mayChange}
          onPush={(r) => markPaid(r, "picture")}
          onTap={openLine}
          onPerson={setPerson}
        />
        {!square && <HubChoice ledger={ledger} me={me} lang={lang} plan={plan} mayChange={mayChange} owner={owner} />}
        {!square && (
          <header className="split-plan-head">
            <h2>{shown.steps.length === 1 ? say(lang, "transferOne") : say(lang, "transfers", { n: shown.steps.length })}</h2>
            <p>{done ? say(lang, "remaining", { done, n: left }) : say(lang, hubOf(ledger) ? "followList" : "fewest")}</p>
          </header>
        )}
        {shown.steps.length > 0 && <ul className="split-rows">{shown.steps.map((s, i) => row(s, `${s.from}-${s.to}-${i}`))}</ul>}
        {!square && me && !viewing && !example && (
          <RemindAllRow
            ledger={ledger}
            all={asks}
            me={me}
            lang={lang}
            now={now}
            ledgerKey={onServer ? ledgerKey : undefined}
            mails={!!signedIn && !!onServer}
            onSent={onSent}
          />
        )}
        {!square && mails && mayChange && me && asks.length > 0 && <AutoRow ledger={ledger} all={asks} me={me} lang={lang} now={now} sent={sent} onHeard={() => setReminded((n) => n + 1)} />}
        {!square && <LateRow ledger={ledger} plan={plan} me={me} lang={lang} now={now} mayChange={mayChange} />}
        {!square && mails && mayChange && onMails && shown.steps.some((s) => s.to === me) && <MailRow ledger={ledger} me={me} lang={lang} onOpen={onMails} />}
        {!square && ownMail}
      </div>
      {shown.others.length > 0 && (
        <>
          <h3 className="split-subhead">{say(lang, "alreadyPaid")}</h3>
          <ul className="split-rows">{shown.others.map((t) => row({ from: t.from, to: t.to, amount: t.amount, paid: t.id, late: t.late }, t.id))}</ul>
        </>
      )}
      <People ledger={ledger} me={me} lang={lang} mayChange={mayChange} open={person} onOpen={setPerson} />
      <Summary ledger={ledger} me={me} lang={lang} onReview={onReview} />
      <PaidSheet ledger={ledger} id={paid} me={me} lang={lang} mayChange={mayChange} onClose={() => setPaid(null)} />
      <Sheet
        open={!!open}
        onClose={() => setOpen(null)}
        lang={lang}
        category="tool"
        title={line ? stepLine(ledger, line, me, lang) : ""}
        footer={
          // (a locked ledger keeps its transfers as they are, and a 查看链接 can't mark one: the amount can still be copied)
          !keyboard &&
          line &&
          ledger.locked === undefined &&
          !viewing &&
          (adjusting.ends ?? covering.ends ?? (
            <Button
              size="lg"
              block
              icon={Check}
              onClick={() => {
                // (their email as it stands on the sheet, before it closes; then the page can say what came of it)
                if (line.to === me) keepMail.current?.();
                setOpen(null);
                markPaid(line, "sheet");
              }}
            >
              {say(lang, line.to === me ? "receivedIt" : line.from === me ? "sentIt" : "markPaid")}
            </Button>
          ))
        }
      >
        {adjusting.body}
        {covering.body}
        {line && !adjusting.on && !covering.on && (
          <div className="split-step" onFocus={(e) => e.target instanceof HTMLInputElement && keepInSight(e.target)}>
            <FromTo ledger={ledger} from={line.from} to={line.to} />
            <p className={`split-figure ${sizeClass(money(due, ledger.currency, lang))}${way(line)}`}>{money(due, ledger.currency, lang)}</p>
            {/* 过几天没转加利息: what of it is interest, and letting it off (whoever is paid decides); or by when there is none */}
            {late > 0 ? <p className="split-note">{say(lang, "latePart", { amount: money(line.amount, ledger.currency, lang), late: money(late, ledger.currency, lang), days: lateDays(daysLate(ledger, now), lang) })}</p> : free !== null && !daysLate(ledger, now) && <p className="split-note">{say(lang, "lateUntil", { day: dayCounted(free, now, lang) })}</p>}
            {late > 0 && line.to === me && mayChange && (
              <Button
                tone="quiet"
                size="sm"
                onClick={() => {
                  keepMail.current?.();
                  setOpen(null);
                  markPaid(line, "sheet", true);
                }}
              >
                {say(lang, "lateWaive", { amount: money(line.amount, ledger.currency, lang) })}
              </Button>
            )}
            <Changed
              ledger={ledger}
              told={changedOn(ledger, line)}
              amount={line.amount}
              on={[line.from, line.to]}
              me={me}
              lang={lang}
              mayChange={mayChange}
              onOff={(e) => {
                // (without it the two have nothing between them: there is no transfer to stand on)
                const left = applyChange(ledger, { do: "out", entry: e.id, at: Date.now() });
                if (left && !settlement(left).steps.some((s) => !s.paid && [s.from, s.to].includes(line.from) && [s.from, s.to].includes(line.to))) setOpen(null);
              }}
            />
            {/* 怎么算出来的 (Steve, 2027-01-02): shut here, where what to do comes first; open at the foot for everybody else */}
            {reminding && <WorkedOut key={`sum-${opened}`} ledger={ledger} id={whoseSum(ledger, line)} me={me} lang={lang} on={{ step: line, of: plan.steps, now }} folded />}
            {(!reminding || mayChange) && (
              <div className="split-step-ways">
                {!reminding && (
                  <>
                    <Button
                      tone="quiet"
                      size="sm"
                      icon={copied === "done" ? Check : Copy}
                      onClick={async () => {
                        // the bare number, as a banking app's amount field takes it
                        const done = await copyText(money(due, ledger.currency, lang).replace(/[^0-9.]/g, ""));
                        setCopied(done ? "done" : "failed");
                      }}
                    >
                      {say(lang, copied === "done" ? "copied" : copied === "failed" ? "copyFailed" : "copyAmount")}
                    </Button>
                    {/* said aloud once; the button keeps a name of its own */}
                    <span className="ui-visually-hidden" role="status">
                      {copied ? say(lang, copied === "done" ? "copied" : "copyFailed") : ""}
                    </span>
                  </>
                )}
                {/* 改金额: this one pays less, or more, for something else between the two (Steve, 2026-12-25) */}
                {sides && (
                  <AdjustButton
                    lang={lang}
                    onClick={() => {
                      keepMail.current?.();
                      adjusting.begin();
                    }}
                  />
                )}
                {/* 代付: somebody else pays this one, and everything else of theirs (Steve, 2026-12-25, 12-30) */}
                {whose && (
                  <CoverButton
                    lang={lang}
                    onClick={() => {
                      keepMail.current?.();
                      covering.begin();
                    }}
                  />
                )}
              </div>
            )}
            {/* 催一下: whoever owes this phone's owner, reminded by text or email from this phone (first: on this phone it is what this transfer is for) */}
            {reminding && (
              <Remind
                key={opened}
                example={example}
                ledger={ledger}
                line={line}
                me={me}
                lang={lang}
                now={now}
                // (the same for everyone in the ledger, and here for the one it is sent to: it opens on what is theirs)
                link={link && forOne(link, line.from)}
                mailKey={signedIn && onServer ? ledgerKey : undefined}
                onSent={onSent}
                keepMail={keepMail}
              />
            )}
            {/* 收款方式: how whoever is paid takes money (a 查看链接 never has it); with only a 收款码, that is how, and nothing says one is missing */}
            {!viewing && receiver && (receiver.pay || !receiver.code) && (
              <PayFor ledger={ledger} member={receiver} me={me} lang={lang} mayChange={mayChange} />
            )}
            {/* 收款码: theirs to scan or open (yours too, to show someone face to face); none of yours yet, the way to put it on */}
            {!viewing && receiver && (receiver.code ? <PayCodeShow member={receiver} me={me} lang={lang} /> : receiver.id === me && mayChange && <PayCodeSet ledger={ledger} member={receiver} me={me} lang={lang} invite />)}
            {/* (a locked ledger can't be told a transfer was made, nor can a 查看链接: it says why, in place of how) */}
            <p className="split-note">{say(lang, ledger.locked !== undefined ? "locked" : viewing ? "viewOnlyPaid" : "noMoney")}</p>
            {!reminding && <WorkedOut ledger={ledger} id={whoseSum(ledger, line)} me={me} lang={lang} on={{ step: line, of: plan.steps, now }} />}
          </div>
        )}
      </Sheet>
    </>
  );
}

/** The thank-you on its way for a payment just marked: to whom; and at which address, when that is only by their name, from another ledger. */
export const soonLine = (soon: Soon, lang: Lang) => (soon.borrowed ? say(lang, "receivedThanksTo", { who: soon.who, to: soon.email }) : say(lang, "receivedThanks", { who: soon.who }));

/** 总结: what the ledger came to, a line each (lines.ts, summaryLines): its name, the sum, and what it is over; then the way into 账本回顾. */
function Summary({ ledger, me, lang, onReview }: { ledger: Ledger; me: string | undefined; lang: Lang; onReview?: () => void }) {
  const lines = summaryLines(ledger, me, lang);
  const kinds = byKind(ledger);
  const all = kinds.reduce((sum, k) => sum + k.amount, 0);
  if (!lines.length) return null;
  return (
    <>
      <h3 className="split-subhead">{say(lang, "summary")}</h3>
      <dl className="split-summary">
        {lines.map((x) => (
          <div key={x.term}>
            <dt>{x.term}</dt>
            <dd>
              {x.value}
              <small>{x.more}</small>
            </dd>
          </div>
        ))}
      </dl>
      {/* 按分类 (kinds.ts): each kind's sum and its share of all that was spent, a bar under it; one kind alone says nothing new */}
      {kinds.length > 1 && (
        <>
          <h4 className="split-subhead">{say(lang, "byKind")}</h4>
          <ul className="split-kinds-spent">
            {kinds.map((k) => (
              <li key={k.kind} className={CATEGORY_GEL[k.kind]}>
                <KindMark kind={k.kind} />
                <span className="split-kinds-spent-name">
                  {say(lang, CATEGORY_WORD[k.kind])}
                  <small>{k.count === 1 ? say(lang, "summaryCountOne") : say(lang, "summaryCount", { n: k.count })}</small>
                </span>
                <span className="split-kinds-spent-sum">
                  {money(k.amount, ledger.currency, lang)}
                  <small>{percent(k.amount, all, lang)}</small>
                </span>
                <svg className="split-kinds-spent-bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
                  <rect width="100" height="4" />
                  <rect width={(k.amount / all) * 100} height="4" />
                </svg>
              </li>
            ))}
          </ul>
        </>
      )}
      {onReview && (
        <Button tone="quiet" block icon={Sparkles} onClick={onReview}>
          {say(lang, "reviewOpen")}
        </Button>
      )}
    </>
  );
}

type TickSlot = { id: string; index: number; heights: number[] };
const NO_TICKS: TickSlot[] = [];

/** Only move actual payments. Undo removes the id, so the live step comes back in its place.
 * The transfer in storage, plan for the poster and order of outstanding payments never change. */
function withTicks(plan: Settlement, ticks: TickSlot[]): Settlement {
  if (!ticks.length || !plan.others.length) return plan;
  const steps = [...plan.steps];
  const slots = new Map(ticks.map((t) => [t.id, t.index]));
  const pinned = plan.others.filter((t) => slots.has(t.id));
  pinned.sort((a, b) => slots.get(a.id)! - slots.get(b.id)!);
  for (const t of pinned) steps.splice(slots.get(t.id)!, 0, { from: t.from, to: t.to, amount: t.amount, paid: t.id, late: t.late });
  return { ...plan, steps, others: plan.others.filter((t) => !slots.has(t.id)) };
}
