/**
 * 结清: who pays whom, in the fewest transfers. A row opens one transfer: the amount to copy, and
 * marking it as paid (or taking that back). The list holds still while people pay one by one
 * (core/ledger.ts, settlement), and when the last one is paid the page is stamped 两清. When the
 * 结清图 this phone last made says other transfers than these, the page says it is out of date
 * (picture.ts). Under the plan, 每个人: what everyone paid, what their share came to and where that
 * leaves them, a row each that opens their statement (people.ts). At its foot, 总结: what the ledger
 * came to (summary.ts).
 */
import { Check, Circle, CircleAlert, CircleCheck, Copy, ImageOff, Mail, MessageCircle, Scale, Sparkles } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref, type RefObject } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sound";
import { sfx } from "../lib/sfx";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { expensesOf, type Ledger, type Member, type Settlement } from "./core";
import { money, percent } from "./format";
import { byKind } from "./kinds";
import { whenText } from "./history";
import { CATEGORY_WORD, dayLabel, nameFor, paysLine, personLine, personStands, spentOn, summaryLines } from "./lines";
import { GRAPH, graphOf, nameUnder } from "./graph";
import { change, timings } from "./reveal";
import { markOf, peopleOf, statementOf, tonesOf } from "./people";
import { paidId, PAY_MAX, tidy } from "./ops";
import { copyText, Face, keepInSight, KindMark, SendLink, Tick, tokenMs, useKeyboardUp } from "./parts";
import { doneLeaves, enterGoesTo } from "./keys";
import { PayCodeSet, PayCodeShow } from "./PaymentCode";
import { remindNet } from "./net";
import { contactOf, isEmail, isPhone, keepContact, mailHref, markReminded, remindedAt, reminderText, smsHref, type Contact } from "./remind";
import { makeViewLink } from "./ViewLink";
import { HubChoice } from "./Hub";
import { localDay } from "./format";
import { isStale, type Made } from "./picture";
import { record } from "./syncing";
import { say, W, type Word } from "./words";

/** One transfer on the screen: a step of the plan, or one already made that the plan no longer holds. */
type Line = { from: string; to: string; amount: number; paid?: string };

export function SettleView({
  ledger,
  me,
  lang,
  plan,
  graphPage,
  made,
  viewing,
  ledgerKey,
  onServer,
  signedIn,
  onReview,
}: {
  ledger: Ledger;
  me: string | undefined;
  lang: Lang;
  plan: Settlement;
  graphPage?: object;
  made?: Made;
  viewing?: boolean;
  /** the ledger's key, and whether the server has it: a reminder then carries the 查看链接 */
  ledgerKey?: string;
  onServer?: boolean;
  /** a changle.ca account is signed in here: with the ledger on the server, the site sends a reminder's email */
  signedIn?: boolean;
  /** 账本回顾: the page opens it (a 查看链接 has none) */
  onReview?: () => void;
}) {
  const toast = useToast();
  const [open, setOpen] = useState<Line | null>(null);
  // the transfer the sheet shows, kept while the sheet slides away so it doesn't empty on its way out
  const last = useRef<Line | null>(null);
  if (open) last.current = open;
  const line = open ?? last.current;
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
  // 催一下: a transfer still to come to this phone's owner can be reminded of (remind.ts); the
  // 查看链接 goes with the reminder once the server has it, and a reminder sent shows on its row
  const reminding = !!line && !viewing && !line.paid && line.to === me && line.from !== me;
  const [link, setLink] = useState<string | null>(null);
  useEffect(() => {
    if (!reminding || !ledgerKey || !onServer) return;
    let live = true;
    void makeViewLink(ledger.id, ledgerKey).then((got) => live && setLink(got));
    return () => {
      live = false;
    };
  }, [reminding, ledgerKey, onServer, ledger.id]);
  const [, setReminded] = useState(0);
  // A paid row can move to "already paid" immediately when the core replans. At scrollY=0
  // there's no room to scroll back, and removing a middle row can put either neighbour under
  // the finger. Keep local ticks in their slots for this visit, just like ordinary paid steps.
  const [ticks, setTicks] = useState<TickSlot[]>([]);
  const shown = useMemo(() => withTicks(plan, ticks), [plan, ticks]);
  const active = ticks.filter((t) => shown.steps.some((s) => s.paid === t.id));
  const latest = active.at(-1);
  const area = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ index: number; top: number } | null>(null);
  // (each time a transfer is opened its reminder starts afresh: what came of an email sent before isn't said again)
  const [opened, setOpened] = useState(0);
  // the keyboard up for a field on the transfer: 标成已转 steps aside meanwhile, so it doesn't sit
  // over the field on the little of the sheet the keyboard leaves (Steve, 2026-11-27), and the field
  // scrolls back into sight (parts.tsx: useKeyboardUp, keepInSight)
  const keyboard = useKeyboardUp(!!open);
  // the stamp lands only when the last transfer is marked while this page is open; a ledger opened
  // already square just shows it
  const { graph, picture, square, stamping } = useGraph(shown, graphPage);
  usePlanLayout(area, graph, picture, square, ledger.hub);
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
    if (next) window.scrollBy(0, next.getBoundingClientRect().top - saved.top);
    anchor.current = null;
  }, [shown, latest]);
  // 两清时刻: as the seal comes down, a thud you hear and feel, then a ding as it settles (the site's
  // sounds, off when sound is off; the phone's vibration where it has one). It lands about two thirds
  // of the way through its fall (split.css, split-stamp, which overshoots and settles back).
  const landsAt = () => Math.round(tokenMs("--dur-emphasis") * 0.65);
  useEffect(() => {
    if (!stamping) return;
    const lands = window.setTimeout(() => {
      sfx.slam(0.8);
      haptic([24, 40, 12]);
    }, landsAt());
    const settles = window.setTimeout(() => sfx.settle(), landsAt() + 220);
    return () => {
      window.clearTimeout(lands);
      window.clearTimeout(settles);
    };
  }, [stamping]);

  if (!expensesOf(ledger).length) return <EmptyState icon={Scale} title={say(lang, "noSettle")} body={say(lang, "noSettleBody")} />;

  const left = plan.steps.filter((s) => !s.paid).length;
  // 标成已转 from the row itself (the touch round, T3 report C1; Steve, 2026-12-12): a ring at its
  // start, ticked with one tap, as a list of things to do is; 撤销 in the toast that says so. The row
  // still opens the transfer, for its amount to copy, how to pay and a reminder. (A locked ledger and a
  // 查看链接 can't mark one: no rings there.)
  const markPaid = (r: Line) => {
    const rows = [...area.current!.querySelectorAll(".split-due")];
    const index = shown.steps.indexOf(r);
    const next = shown.steps.findIndex((s, i) => i > index && !s.paid);
    const target = next < 0 ? index : next;
    const top = rows[target].getBoundingClientRect().top;
    const heights = rows.slice(0, index + 1).map((row) => row.getBoundingClientRect().height);
    // (the same id on the phone of the one who paid and of the one paid: marked on both, it counts once)
    const id = paidId(ledger, r);
    if (!record(ledger.id, { do: "transfer", transfer: { id, at: Date.now(), from: r.from, to: r.to, amount: r.amount } })) {
      toast(say(lang, "notSaved"), { tone: "warning" });
      return;
    }
    // (a tick you feel; the last one's seal comes with a thud of its own)
    haptic(12);
    anchor.current = { index: target, top };
    setTicks([...active, { id, index, heights }]);
    toast(say(lang, "paidMarked"), { action: { label: say(lang, "undo"), onClick: () => record(ledger.id, { do: "out", entry: id, at: Date.now() }) } });
  };
  // (each one's ring in the colour of their curve in the picture above, 2026-12-20)
  const tones = tonesOf(ledger.members);
  // 转入、转出 (Steve, 2026-12-20): what still comes to you in the colour of what you are owed, what you
  // still pay in the colour of what you owe; others' transfers, and paid ones, as they were
  const way = (r: Line): string => (r.paid || !me ? "" : r.to === me ? " is-owed" : r.from === me ? " is-owing" : "");
  const row = (r: Line, key: string) => (
    <li key={key} className={mayChange ? "split-due" : undefined}>
      {mayChange &&
        (r.paid ? (
          <span className={`split-due-ring is-paid${r.paid === ticks.at(-1)?.id ? " is-fresh" : ""}`} aria-hidden="true">
            <CircleCheck />
          </span>
        ) : (
          <button type="button" className={`split-due-ring is-tone-${tones[r.from] ?? 0}`} aria-label={say(lang, "markPaidFor", { line: paysLine(ledger, r.from, r.to, me, lang), amount: money(r.amount, ledger.currency, lang) })} onClick={() => markPaid(r)}>
            <Circle aria-hidden="true" />
            <Tick />
          </button>
        ))}
      <button
        type="button"
        className="split-row"
        onClick={() => {
          setCopied(null);
          setOpened((n) => n + 1);
          setOpen(r);
        }}
      >
        <span className="split-row-text">
          <strong>{paysLine(ledger, r.from, r.to, me, lang)}</strong>
          <span className={r.paid ? "is-paid" : undefined}>
            {r.paid && !mayChange && <Check aria-hidden="true" />}
            {say(lang, r.paid ? "paid" : "notPaid")}
            {/* (reminded from this phone: when) */}
            {!r.paid && !viewing && r.to === me && remindedWhen(ledger.id, r.from, lang)}
          </span>
        </span>
        <span className={`split-row-amount${way(r)}`}>{money(r.amount, ledger.currency, lang)}</span>
      </button>
    </li>
  );

  return (
    <>
      {/* the picture this phone last sent the group: out of date once who pays whom, or how much, has changed.
          Once everyone is square there's no plan to send again: the seal comes first (U8 #15) */}
      {!square && made && isStale(made, plan) && (
        <div className="split-stale">
          <p className="split-sync is-loud">
            <ImageOff aria-hidden="true" />
            {say(lang, "pictureStale")}
          </p>
          <p className="split-stale-body">{say(lang, "pictureStaleBody", { when: whenText(made.at, Date.now(), lang) })}</p>
        </div>
      )}
      {square && (
        <div className={`split-square${stamping ? " is-stamping" : ""}`}>
          <p className="split-seal" aria-hidden="true">
            <span lang="zh-CN">{W.name.zh}</span>
            <span lang="en">{W.name.en}</span>
          </p>
          <h2>{say(lang, "allSquare")}</h2>
          <p>{say(lang, "allSquareBody")}</p>
        </div>
      )}
      {/* The picture at the very top of 结清 (Steve, 2026-12-20), then how to settle (都转给一个人, or the
          fewest transfers: anyone in the ledger picks, for everyone), then the list it says */}
      <div className="split-plan" ref={area}>
        {!square && <SettleGraph graph={graph} ledger={ledger} plan={picture} me={me} lang={lang} />}
        {!square && <HubChoice ledger={ledger} me={me} lang={lang} plan={plan} mayChange={mayChange} />}
        {!square && (
          <header className="split-plan-head">
            <h2>{shown.steps.length === 1 ? say(lang, "transferOne") : say(lang, "transfers", { n: shown.steps.length })}</h2>
            <p>{left < shown.steps.length ? say(lang, "remaining", { n: left }) : say(lang, ledger.members.some((m) => m.id === ledger.hub) ? "followList" : "fewest")}</p>
          </header>
        )}
        {shown.steps.length > 0 && <ul className="split-rows">{shown.steps.map((s, i) => row(s, `${s.from}-${s.to}-${i}`))}</ul>}
      </div>
      {shown.others.length > 0 && (
        <>
          <h3 className="split-subhead">{say(lang, "alreadyPaid")}</h3>
          <ul className="split-rows">{shown.others.map((t) => row({ from: t.from, to: t.to, amount: t.amount, paid: t.id }, t.id))}</ul>
        </>
      )}
      <People ledger={ledger} me={me} lang={lang} />
      <Summary ledger={ledger} me={me} lang={lang} onReview={onReview} />
      <Sheet
        open={!!open}
        onClose={() => setOpen(null)}
        lang={lang}
        category="tool"
        title={line ? paysLine(ledger, line.from, line.to, me, lang) : ""}
        footer={
          // (a locked ledger keeps its transfers as they are, and a 查看链接 can't mark one: the amount can still be copied)
          !keyboard &&
          line &&
          ledger.locked === undefined &&
          !viewing &&
          (line.paid ? (
            <Button
              tone="quiet"
              block
              onClick={() => {
                const id = line.paid;
                if (id) record(ledger.id, { do: "out", entry: id, at: Date.now() });
                setOpen(null);
              }}
            >
              {say(lang, "undoPaid")}
            </Button>
          ) : (
            <Button
              size="lg"
              block
              icon={Check}
              onClick={() => {
                // (the same id on the phone of the one who paid and of the one paid: marked on both, it counts once)
                const done = record(ledger.id, { do: "transfer", transfer: { id: paidId(ledger, line), at: Date.now(), from: line.from, to: line.to, amount: line.amount } });
                // (a tick you feel: it is marked; the last one's seal comes with a thud of its own)
                if (done) haptic(12);
                setOpen(null);
                // (the sheet is closing, so the page can say it)
                if (!done) toast(say(lang, "notSaved"), { tone: "warning" });
              }}
            >
              {say(lang, "markPaid")}
            </Button>
          ))
        }
      >
        {line && (
          <div className="split-step" onFocus={(e) => e.target instanceof HTMLInputElement && keepInSight(e.target)}>
            <p className={`split-figure ${sizeClass(money(line.amount, ledger.currency, lang))}${way(line)}`}>{money(line.amount, ledger.currency, lang)}</p>
            <Button
              tone="quiet"
              size="sm"
              icon={copied === "done" ? Check : Copy}
              onClick={async () => {
                // the bare number, as a banking app's amount field takes it
                const done = await copyText(money(line.amount, ledger.currency, lang).replace(/[^0-9.]/g, ""));
                setCopied(done ? "done" : "failed");
              }}
            >
              {say(lang, copied === "done" ? "copied" : copied === "failed" ? "copyFailed" : "copyAmount")}
            </Button>
            {/* said aloud once; the button keeps a name of its own */}
            <span className="ui-visually-hidden" role="status">
              {copied ? say(lang, copied === "done" ? "copied" : "copyFailed") : ""}
            </span>
            {/* 催一下: whoever owes this phone's owner, reminded by text or email from this phone (first: on this phone it is what this transfer is for) */}
            {reminding && (
              <Remind
                key={opened}
                ledger={ledger}
                line={line}
                me={me}
                lang={lang}
                link={link}
                mailKey={signedIn && onServer ? ledgerKey : undefined}
                onSent={() => setReminded((n) => n + 1)}
              />
            )}
            {/* 收款方式: how whoever is paid takes money (a 查看链接 never has it); with only a 收款码, that is how, and nothing says one is missing */}
            {!viewing && receiver && !line.paid && (receiver.pay || !receiver.code) && (
              <PayFor ledger={ledger} member={receiver} me={me} lang={lang} mayChange={mayChange} />
            )}
            {/* 收款码: theirs to scan or open (yours too, to show someone face to face); none of yours yet, the way to put it on */}
            {!viewing && receiver && !line.paid && (receiver.code ? <PayCodeShow member={receiver} me={me} lang={lang} /> : receiver.id === me && mayChange && <PayCodeSet ledger={ledger} member={receiver} me={me} lang={lang} invite />)}
            {/* (a locked ledger can't be told a transfer was made, nor can a 查看链接: it says why, in place of how) */}
            <p className="split-note">{say(lang, line.paid ? "paid" : ledger.locked !== undefined ? "locked" : viewing ? "viewOnlyPaid" : "noMoney")}</p>
          </div>
        )}
      </Sheet>
    </>
  );
}

/** " · 今天 18:38 提醒过": when this phone last reminded someone of the ledger, or nothing. */
function remindedWhen(ledger: string, member: string, lang: Lang): string {
  const at = remindedAt(ledger, member);
  if (at === null) return "";
  const when = whenText(at, Date.now(), lang);
  return ` · ${say(lang, "remindedOn", { when: lang === "en" ? when.charAt(0).toLowerCase() + when.slice(1) : when })}`;
}

/** What the server said no to a reminder by mail with (net.ts, remindNet), as the reminder says it; anything else didn't go out. */
const MAIL_NO: Record<string, Word> = { again: "remindAgain", limit: "remindLimit", today: "remindToday", settled: "remindSettled", to: "remindTo" };

/**
 * 催一下 (remind.ts): on a transfer still to come to this phone's owner, a friendly reminder to whoever
 * owes it: their phone and email (kept on this phone only, by name), the buttons to send it by text
 * from this phone, by email, or to copy it for any other app, and what it will say. With `mailKey`
 * (signed in, the ledger on the server: its key), the site sends the email itself, from
 * hello@changle.ca with the reply coming to this account's email (Steve, 2026-11-27); then what came
 * of it is said under the buttons, and when it didn't go, the phone's own Mail is offered instead.
 * Without, the email goes from the phone's own Mail.
 */
function Remind({ ledger, line, me, lang, link, mailKey, onSent }: { ledger: Ledger; line: Line; me: string | undefined; lang: Lang; link: string | null; mailKey?: string; onSent: () => void }) {
  const debtor = ledger.members.find((m) => m.id === line.from);
  const name = debtor?.name ?? "";
  const [contact, setContact] = useState<Contact>(() => contactOf(name));
  /** the phone's 下一项 goes to the email; the email's 完成 only puts the keyboard away (a reminder is sent by its own buttons) */
  const emailField = useRef<HTMLInputElement>(null);
  useEffect(() => setContact(contactOf(name)), [name]);
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  // the site's email: on its way, gone to an address, or what the server said no with ("" for no answer)
  const [mailed, setMailed] = useState<"busy" | { to: string } | { no: string } | null>(null);
  if (!debtor) return null;
  const pay = ledger.members.find((m) => m.id === me)?.pay;
  const text = reminderText({ who: name, ledger: ledger.name, amount: money(line.amount, ledger.currency, lang), pay, link }, lang);
  const change = (to: Partial<Contact>) => {
    const next = { ...contact, ...to };
    setContact(next);
    keepContact(name, next);
    // (another address: what came of the last one is said no more)
    if (to.email !== undefined && mailed !== "busy") setMailed(null);
  };
  const sent = () => {
    markReminded(ledger.id, debtor.id, Date.now());
    onSent();
  };
  const email = contact.email.trim();
  const byPhone = mailHref(email, say(lang, "remindSubject", { ledger: ledger.name }), text);
  const mail = async () => {
    if (!mailKey || mailed === "busy") return;
    setMailed("busy");
    const got = await remindNet(ledger.id, mailKey, debtor.id, email, lang);
    if (got.status === 200) {
      sent();
      setMailed({ to: email });
    } else setMailed({ no: got.status ? (got.error ?? "") : "" });
  };
  const said = mailed === null || mailed === "busy" ? null : "to" in mailed ? say(lang, "remindSentTo", { to: mailed.to }) : say(lang, MAIL_NO[mailed.no] ?? "remindFailed", { who: name });
  const failed = mailed !== null && mailed !== "busy" && "no" in mailed;
  return (
    <section className="split-remind" aria-labelledby="split-remind-head">
      <h3 className="split-subhead" id="split-remind-head">
        {say(lang, "remindTitle", { who: name })}
      </h3>
      <label className="split-field">
        <span>{say(lang, "remindPhone")}</span>
        <input type="tel" inputMode="tel" autoComplete="off" value={contact.phone} maxLength={30} placeholder={say(lang, "remindPhoneHint")} onChange={(e) => change({ phone: e.target.value })} enterKeyHint="next" onKeyDown={enterGoesTo(() => emailField.current)} />
      </label>
      <label className="split-field">
        <span>{say(lang, "remindEmail")}</span>
        <input ref={emailField} type="email" inputMode="email" autoComplete="off" autoCapitalize="off" spellCheck={false} value={contact.email} maxLength={120} placeholder={say(lang, "remindEmailHint")} onChange={(e) => change({ email: e.target.value })} enterKeyHint="done" onKeyDown={doneLeaves} />
      </label>
      <div className="split-remind-send">
        {isPhone(contact.phone) ? (
          <SendLink href={smsHref(contact.phone, text)} icon={MessageCircle} onSend={sent}>
            {say(lang, "remindSms")}
          </SendLink>
        ) : (
          <Button tone="quiet" size="sm" icon={MessageCircle} disabled>
            {say(lang, "remindSms")}
          </Button>
        )}
        {isEmail(email) && !mailKey ? (
          <SendLink href={byPhone} icon={Mail} onSend={sent}>
            {say(lang, "remindMail")}
          </SendLink>
        ) : (
          <Button tone="quiet" size="sm" icon={Mail} disabled={!isEmail(email)} busy={mailed === "busy"} onClick={mail}>
            {say(lang, "remindMail")}
          </Button>
        )}
        <Button
          tone="quiet"
          size="sm"
          icon={copied === "done" ? Check : Copy}
          onClick={async () => {
            const done = await copyText(text);
            setCopied(done ? "done" : "failed");
            if (done) sent();
          }}
        >
          {say(lang, copied === "done" ? "copied" : copied === "failed" ? "copyFailed" : "remindCopy")}
        </Button>
      </div>
      {/* what came of the site's email (read out as it comes; with nothing to say, there for that and out of the way) */}
      <p className={said ? `split-note ${failed ? "is-off" : "is-good"}` : "ui-visually-hidden"} role="status">
        {said && (failed ? <CircleAlert aria-hidden="true" /> : <Check aria-hidden="true" />)}
        {said ?? ""}
      </p>
      {/* it didn't go: the phone's own Mail instead (unless there is nothing to remind them of) */}
      {failed && mailed.no !== "settled" && isEmail(email) && (
        <div className="split-remind-send">
          <SendLink href={byPhone} icon={Mail} onSend={sent}>
            {say(lang, "remindByPhone")}
          </SendLink>
        </div>
      )}
      <p className="split-note">{say(lang, "remindWill")}</p>
      <p className="split-remind-text">{text}</p>
      <p className="split-note">{say(lang, mailKey ? "remindNoteSite" : "remindNote")}</p>
    </section>
  );
}

/**
 * One person's 收款方式 on a transfer to them (or on their statement): what they said, to copy. When
 * they haven't said and they are this phone's owner, a field to say it (the ledger takes it like a
 * name: changes.ts, pay); when it is someone else, that they haven't.
 */
function PayFor({ ledger, member, me, lang, mayChange }: { ledger: Ledger; member: Member; me: string | undefined; lang: Lang; mayChange: boolean }) {
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const [typed, setTyped] = useState("");
  const mine = member.id === me;
  const of = mine ? say(lang, "payOfYou") : say(lang, "payOf", { who: member.name });
  if (member.pay)
    return (
      <div className="split-pay">
        <span className="split-pay-label">{of}</span>
        <span className="split-pay-line">
          <strong>{member.pay}</strong>
          <Button
            tone="quiet"
            size="sm"
            icon={copied === "done" ? Check : Copy}
            onClick={async () => setCopied((await copyText(member.pay ?? "")) ? "done" : "failed")}
          >
            {say(lang, copied === "done" ? "copied" : copied === "failed" ? "copyFailed" : "copyPay")}
          </Button>
        </span>
      </div>
    );
  if (!mine || !mayChange) return <p className="split-note">{say(lang, "payMissing", { who: nameFor(ledger, member.id, me, lang) })}</p>;
  const pay = tidy(typed, PAY_MAX);
  return (
    <form
      className="split-pay"
      onSubmit={(e) => {
        e.preventDefault();
        if (pay) record(ledger.id, { do: "pay", member: member.id, pay });
      }}
    >
      <label className="split-pay-label" htmlFor="split-pay-mine">
        {say(lang, "payAddMine")}
      </label>
      <span className="field">
        <input id="split-pay-mine" value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={PAY_MAX} placeholder={say(lang, "payHint")} inputMode="email" autoComplete="email" enterKeyHint="done" />
        <Button tone="quiet" size="sm" type="submit" disabled={!pay}>
          {say(lang, "paySave")}
        </Button>
      </span>
    </form>
  );
}

/**
 * 每个人: a row each, in the roster's order: their name and what they paid and shared (and sent and
 * received), and on the right where that leaves them. A row opens that person's statement: the sums
 * as a sum, then every expense they paid or share in and every transfer they made or got.
 */
function People({ ledger, me, lang }: { ledger: Ledger; me: string | undefined; lang: Lang }) {
  const people = peopleOf(ledger);
  const [open, setOpen] = useState<string | null>(null);
  // the person the sheet shows, kept while it slides away so it doesn't empty on its way out
  const last = useRef<string | null>(null);
  if (open) last.current = open;
  const who = open ?? last.current;
  const person = people.find((p) => p.id === who);
  const statement = who ? statementOf(ledger, who) : null;
  const sum = (n: number) => money(n, ledger.currency, lang);
  // (owed in the colour of 借出, owing in the colour of 借入, square quiet: as the rows of 账目 say it)
  const toneOf = (p: { net: number }) => (p.net > 0 ? "is-owed" : p.net < 0 ? "is-owing" : "is-even");
  const stands = (p: { net: number }) => {
    const s = personStands(p);
    return (
      <span className={`split-row-amount ${toneOf(p)}`}>
        <small>{say(lang, s.word)}</small>
        {s.amount !== null && sum(s.amount)}
      </span>
    );
  };
  // each one's balance as a bar from the middle, against the biggest: owed to the right, owing to the
  // left, so who is furthest out reads down the list at a glance (2026-12-20)
  const most = Math.max(1, ...people.map((p) => Math.abs(p.net)));
  const today = localDay(Date.now());
  const paidCount = statement?.expenses.filter((x) => x.paid > 0).length ?? 0;
  const shareCount = statement?.expenses.filter((x) => x.share > 0).length ?? 0;
  const counted = (n: number) => (n === 1 ? say(lang, "personCountOne") : say(lang, "personCount", { n }));
  return (
    <>
      <h3 className="split-subhead">{say(lang, "eachPerson")}</h3>
      <ul className="split-rows split-people">
        {people.map((p) => {
          const reach = (Math.abs(p.net) / most) * 100;
          return (
            <li key={p.id}>
              <button type="button" className="split-row is-person" onClick={() => setOpen(p.id)}>
                <Face name={ledger.members.find((m) => m.id === p.id)?.name ?? ""} ledger={ledger} id={p.id} />
                <span className="split-row-text">
                  <strong>{nameFor(ledger, p.id, me, lang)}</strong>
                  {/* (it breaks between its parts, never inside one: 已收 stays one word, its dot at the line's end) */}
                  <span className="split-person-line">
                    {personLine(p, ledger.currency, lang)
                      .split(" · ")
                      .map((part, i, all) => (
                        <span key={i} className="split-part">
                          {part}
                          {i < all.length - 1 && " · "}
                        </span>
                      ))}
                  </span>
                </span>
                {stands(p)}
                {/* (under the words and the amount, every row's bar as long as the next one's, so their
                    middles line up down the list) */}
                <svg className={`split-balance ${toneOf(p)}`} viewBox="-100 0 200 4" preserveAspectRatio="none" aria-hidden="true">
                  <rect x={-100} width={200} height={4} />
                  {reach > 0 && <rect x={p.net < 0 ? -reach : 0} width={reach} height={4} />}
                  <rect x={-0.6} width={1.2} height={4} />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
      <Sheet open={!!open} onClose={() => setOpen(null)} lang={lang} category="tool" title={who ? nameFor(ledger, who, me, lang) : ""}>
        {person && statement && (
          <div className="split-statement">
            <dl className="split-summary">
              <div>
                <dt>{say(lang, "personPaid")}</dt>
                <dd>
                  {sum(person.paid)}
                  {paidCount > 0 && <small>{counted(paidCount)}</small>}
                </dd>
              </div>
              <div>
                <dt>{say(lang, "personShare")}</dt>
                <dd>
                  {sum(person.share)}
                  {shareCount > 0 && <small>{counted(shareCount)}</small>}
                </dd>
              </div>
              {person.sent > 0 && (
                <div>
                  <dt>{say(lang, "personSent")}</dt>
                  <dd>{sum(person.sent)}</dd>
                </div>
              )}
              {person.received > 0 && (
                <div>
                  <dt>{say(lang, "personReceived")}</dt>
                  <dd>{sum(person.received)}</dd>
                </div>
              )}
              <div className="is-total">
                <dt>{say(lang, personStands(person).word)}</dt>
                <dd>{sum(Math.abs(person.net))}</dd>
              </div>
            </dl>
            <p className="split-note">{say(lang, "personHow")}</p>
            {/* (a 查看链接's ledger has nobody's: the server keeps it back) */}
            {(() => {
              const m = ledger.members.find((x) => x.id === person.id);
              return m?.pay ? <PayFor ledger={ledger} member={m} me={me} lang={lang} mayChange={false} /> : null;
            })()}
            {statement.expenses.length > 0 && (
              <>
                <h3 className="split-subhead">{say(lang, "statementExpenses")}</h3>
                <ul className="split-rows">
                  {statement.expenses.map(({ expense: e, paid, share }) => (
                    <li key={e.id}>
                      <div className="split-row is-still">
                        <span className="split-row-text">
                          <strong className={e.note || e.merchant ? undefined : "is-quiet"}>{e.note || e.merchant || say(lang, "noNote")}</strong>
                          <span>
                            {dayLabel(spentOn(e), today, lang)}
                            {/* (a refund: what they got back, and their part of it, back to them) */}
                            {paid > 0 && ` · ${say(lang, e.refund ? "refundGot" : "personPaid")} ${sum(paid)}`}
                          </span>
                        </span>
                        <span className="split-row-amount">
                          {share > 0 ? (
                            <>
                              <small>{say(lang, e.refund ? "refundBack" : "personShare")}</small>
                              {sum(share)}
                            </>
                          ) : (
                            <small>{say(lang, "personNoShare")}</small>
                          )}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {statement.transfers.length > 0 && (
              <>
                <h3 className="split-subhead">{say(lang, "statementTransfers")}</h3>
                <ul className="split-rows">
                  {statement.transfers.map((t) => (
                    <li key={t.id}>
                      <div className="split-row is-still">
                        <span className="split-row-text">
                          <strong>{paysLine(ledger, t.from, t.to, me, lang)}</strong>
                          <span>{dayLabel(localDay(t.at), today, lang)}</span>
                        </span>
                        <span className="split-row-amount">{sum(t.amount)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}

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
              <li key={k.kind}>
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

// A ledger's page survives tab switches and full-screen sheets. A view link keeps its page element.
const drawn = new WeakSet<object>();
const stepKey = (s: Line) => JSON.stringify([s.from, s.to, s.amount]);

type TickSlot = { id: string; index: number; heights: number[] };

/** Only move actual payments. Undo removes the id, so the live step comes back in its place.
 * The transfer in storage, plan for the poster and order of outstanding payments never change. */
function withTicks(plan: Settlement, ticks: TickSlot[]): Settlement {
  if (!ticks.length || !plan.others.length) return plan;
  const steps = [...plan.steps];
  const slots = new Map(ticks.map((t) => [t.id, t.index]));
  const pinned = plan.others.filter((t) => slots.has(t.id));
  pinned.sort((a, b) => slots.get(a.id)! - slots.get(b.id)!);
  for (const t of pinned) steps.splice(slots.get(t.id)!, 0, { from: t.from, to: t.to, amount: t.amount, paid: t.id });
  return { ...plan, steps, others: plan.others.filter((t) => !slots.has(t.id)) };
}

/** The picture's footprint, from graphOf's viewBox, and its names a size up where it is drawn
 * narrower than it was made. */
function usePlanLayout(area: RefObject<HTMLDivElement | null>, graph: RefObject<SVGSVGElement | null>, picture: Settlement, square: boolean, way: string | undefined) {
  const hasGraph = !square && picture.steps.length >= 2 && picture.steps.length <= GRAPH.most;
  useLayoutEffect(() => {
    const box = area.current;
    const svg = graph.current;
    if (!box || !svg) return;
    // Even the remaining payees can change after a tick. Keep the drawing's footprint
    // while the new curves fit themselves inside it, including when scrollY is already zero.
    const { width: units, height } = svg.viewBox.baseVal;
    svg.style.aspectRatio = `${units} / ${height}`;
    // (the picture stays first, even where the list then starts under the dock: Steve, 2026-12-20)
    // (its names a size up where it is drawn smaller than it was laid out: a narrow phone, or a box
    // widened for big amounts through one person)
    const fit = () => box.classList.toggle("is-narrow", svg.getBoundingClientRect().width < units);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
    // (a new way to settle is a new picture: its own footprint, not the old one's, 2026-12-20)
  }, [area, graph, hasGraph, way]);
}

/** A server acknowledgement can replace the ledger while the phone's own payment is leaving.
 * The same ordered transfers still belong to the same animation. */
function samePlan(a: Settlement, b: Settlement) {
  return a === b || (
    a.clear === b.clear && a.steps.length === b.steps.length && a.others.length === b.others.length &&
    a.steps.every((s, i) => s.paid === b.steps[i].paid && stepKey(s) === stepKey(b.steps[i])) &&
    a.others.every((t, i) => t.id === b.others[i].id)
  );
}

/** After an expense edit settlement() can replan and move a payment straight into others.
 * In that case draw its exit on the old curves. An older payment can have the very same amount
 * and endpoints, so only a new transfer id counts. Never change the plan used by the rows. */
function paymentFrame(plan: Settlement, before: Settlement | null) {
  if (!before || !plan.others.length || before.steps.length < 2 || before.steps.length > GRAPH.most) return plan;
  const known = new Set(before.others.map((t) => t.id));
  const paid = new Map(plan.others.filter((t) => !known.has(t.id)).map((t) => [stepKey(t), t.id]));
  if (!paid.size || !before.steps.some((s) => !s.paid && paid.has(stepKey(s)))) return plan;
  const steps = before.steps.map((s) => paid.has(stepKey(s)) ? { ...s, paid: paid.get(stepKey(s)) } : s);
  return { ...plan, steps };
}

/** The rows change immediately. Keep the graph only until the final stroke is gone. An undo
 * cancels that stroke (and its stamp), even if the payment arrived from another phone. */
function useGraph(current: Settlement, page?: object) {
  const graph = useRef<SVGSVGElement>(null);
  const accepted = useRef(current);
  const plan = useMemo(() => samePlan(accepted.current, current) ? accepted.current : current, [current]);
  const last = useRef<Settlement | null>(null);
  const [seal, setSeal] = useState<"open" | "stamp" | "still">(plan.clear ? "still" : "open");
  const [exited, setExited] = useState<Settlement | null>(null);
  const picture = useMemo(() => plan === exited ? plan : paymentFrame(plan, last.current), [plan, exited]);
  useLayoutEffect(() => {
    accepted.current = plan;
    const before = last.current;
    last.current = picture;
    const svg = graph.current;
    let exit: Animation | undefined;
    if (svg) {
      const owner = page ?? svg.closest(".split-page") ?? svg;
      const first = !drawn.has(owner);
      drawn.add(owner);
      if (!reduced() && (first || before !== picture)) exit = draw(svg, picture, before, first);
    }
    if (!plan.clear) setSeal("open");
    const done = () => {
      if (picture !== plan && last.current === picture) setExited(plan);
      if (before && !before.clear && plan.clear && last.current?.clear) setSeal("stamp");
    };
    if (exit) exit.finished.then(done, () => {});
    else done();
  }, [plan, picture, page]);
  return { graph, picture, square: plan.clear && seal !== "open", stamping: plan.clear && seal === "stamp" };
}

function draw(svg: SVGSVGElement, plan: Settlement, before: Settlement | null, first: boolean) {
  const { enter, exit, emphasis, out, pop } = timings();
  const nodes = [...svg.querySelectorAll(".split-graph-node")];
  if (first) {
    nodes.sort((a, b) => Number(a.classList.contains("is-payee")) - Number(b.classList.contains("is-payee")));
    nodes.forEach((node, i) => {
      change(node, [{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "none" }], enter, out, i * enter / 5, true);
    });
  }
  // With many faces the two waves overlap: at most 300 + 5 × 90 + 400 = 1150ms.
  const start = Math.min(enter + (nodes.length - 1) * enter / 5, enter * 1.5);
  const edges = svg.querySelectorAll(".split-graph-edge");
  const tips = svg.querySelectorAll(".split-graph-tip");
  const labels = svg.querySelectorAll(".split-graph-label");
  const previous = new Map(before?.steps.map((s) => [stepKey(s), !!s.paid]));
  if (before?.others.length) {
    const kept = new Set(plan.others.map((t) => t.id));
    for (const t of before.others) if (!kept.has(t.id)) previous.set(stepKey(t), true);
  }
  let leaving: Animation | undefined;
  plan.steps.forEach((s, i) => {
    const wasPaid = previous.get(stepKey(s));
    if (s.paid && wasPaid === false) {
      leaving = change(edges[i], [{ strokeDashoffset: 0 }, { strokeDashoffset: 1 }], exit, out);
      change(tips[i], [{ opacity: 1 }, { opacity: 0 }], exit, out);
      change(labels[i], [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "none" }], exit, out);
      const ring = nodes.find((n) => n.getAttribute("data-member") === s.to)?.querySelector(".split-graph-pulse");
      if (ring) change(ring, [
        { opacity: 0, transform: "scale(1)" },
        { opacity: 0.85, transform: "scale(1.08)" },
        { opacity: 0, transform: "scale(1.28)" },
      ], exit, out);
    } else if (!s.paid && (first || wasPaid)) {
      const delay = first ? start + Math.min(i, 5) * enter * 0.45 : 0;
      const arrival = delay + emphasis - enter;
      change(edges[i], [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], emphasis, out, delay, first);
      change(tips[i], [{ opacity: 0 }, { opacity: 1 }], enter, out, arrival, first);
      change(labels[i], [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], enter, pop, arrival, first);
    }
  });
  return leaving;
}

/** 结清关系图 (graph.ts lays it out). Paid paths stay put, fully retracted, ready for undo.
 * The list says the same in words, so the picture isn't read out. */
function SettleGraph({ graph, ledger, plan, me, lang }: { graph: Ref<SVGSVGElement>; ledger: Ledger; plan: Settlement; me: string | undefined; lang: Lang }) {
  const amounts = plan.steps.map((s) => money(s.amount, ledger.currency, lang));
  // (an amount's pill as wide as its figures, in the picture's small bold type)
  const g = graphOf(
    plan,
    ledger.members.map((m) => m.id),
    (i) => 18 + [...amounts[i]].length * 7.2,
  );
  if (!g) return null;
  const tones = tonesOf(ledger.members);
  const member = (id: string) => ledger.members.find((m) => m.id === id);
  return (
    <svg ref={graph} className="split-graph" viewBox={`0 0 ${g.width} ${g.height}`} aria-hidden="true">
      {/* each one's curve, its arrowhead and its amount in the colour of the face it leaves (2026-12-20),
          so a line can be followed by its colour where several cross */}
      {g.edges.map((e) => (
        <g key={stepKey(plan.steps[e.step])} className={`split-graph-flow is-tone-${tones[plan.steps[e.step].from]}`}>
          <path d={e.path} pathLength={1} className={`split-graph-edge${e.paid ? " is-paid" : ""}`} />
          {/* A marker-end would show at the far end even before the stroke reaches it. */}
          <path d={`M ${e.to.x - GRAPH.r - 4} ${e.to.y} l -14 -7 v 14 z`} className={`split-graph-tip${e.paid ? " is-paid" : ""}`} />
        </g>
      ))}
      {g.nodes.map((n) => (
        <g key={`${n.side}${n.id}`} className={`split-graph-node${n.side === "to" ? " is-payee" : ""}`} data-member={n.id}>
          {n.side === "to" && <circle cx={n.x} cy={n.y} r={GRAPH.r} className="split-graph-pulse" />}
          <circle cx={n.x} cy={n.y} r={GRAPH.r} className={`split-graph-dot is-tone-${tones[n.id]}`} />
          <text x={n.x} y={n.y} className="split-graph-mark">
            {markOf(member(n.id)?.name ?? "")}
          </text>
          <text x={n.x} y={n.y + GRAPH.r + 12} className="split-graph-name">
            {nameUnder(nameFor(ledger, n.id, me, lang))}
          </text>
        </g>
      ))}
      {g.edges.map((e) => (
        <g key={stepKey(plan.steps[e.step])} className={`split-graph-label is-tone-${tones[plan.steps[e.step].from]}${e.paid ? " is-paid" : ""}`}>
          <rect x={e.label.x - e.label.w / 2} y={e.label.y - GRAPH.labelH / 2} width={e.label.w} height={GRAPH.labelH} rx={GRAPH.labelH / 2} />
          <text x={e.label.x} y={e.label.y}>
            {amounts[e.step]}
          </text>
        </g>
      ))}
    </svg>
  );
}
