/**
 * 提醒还没转的人 (Steve, 2026-12-24, 一键提醒所有还没转的人). Two pieces on 结清:
 *  - RemindAllRow, right under the list, once there is more than one person to remind (one alone is reminded from their own
 *    transfer: Reminder.tsx), or money that is for somebody else. Whoever started the ledger has everyone who hasn't paid in
 *    it; anyone else, those who owe them (owing.ts). It opens
 *  - RemindAllSheet: each of them, what they have left to transfer and their email (大家的邮箱: typed once and kept), with a
 *    switch to leave one out; then one button, and the site mails each of them their own part. What came of each stands on
 *    their line, unless it all went: then the sheet closes and says so. Under that, the same said once for the group chat.
 *    That is all there is to it when nobody is signed in: the site has nobody to send for.
 */
import { BellRing, Check, ChevronDown, ChevronRight, CircleAlert, Copy, LogIn, Mail, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { track } from "../lib/track";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { Switch } from "../ui/Switch";
import { useToast } from "../ui/Toast";
import { bcDay, type Ledger } from "./core";
import { money } from "./format";
import { whenInLine } from "./history";
import { dueNow } from "./interest";
import { askText, nameFor } from "./lines";
import { remindAll, writeDown } from "./mailbook";
import { MailLine, MailLook, useMails } from "./Mails";
import { leftOf, reminderOf, type Owing } from "./owing";
import { copyText, keepInSight, Sentences, useKeyboardUp } from "./parts";
import { mailOf, mailsAgain, markReminded, remindedAt, signedBy } from "./remind";
import { remindedWhen } from "./Reminder";
import type { ReminderCame } from "./shape";
import { makeViewLink } from "./ViewLink";
import { say, type Word } from "./words";

/** Is it for this: more than one person, or money that isn't this phone's owner's? (One who owes them is reminded from the transfer itself.) */
export const worthAll = (all: Owing[], me: string | undefined) => all.length > 1 || all.some((o) => o.steps.some((s) => s.to !== me));

/** Whom one of them has to pay, when that isn't me, or not me alone: each with their part, when there are several. */
export function partsOf(ledger: Ledger, o: Owing, me: string, now: number, lang: Lang): string {
  if (o.steps.every((s) => s.to === me)) return "";
  const to = o.steps.map((s) => {
    const payee = s.to === me ? say(lang, "youInList") : nameFor(ledger, s.to, me, lang);
    return o.steps.length > 1 ? `${payee}\u00a0${money(dueNow(ledger, s, now), ledger.currency, lang)}` : payee;
  });
  return say(lang, "askPart", { to: to.join(say(lang, "nameAnd")) });
}
/** What one of them has left to transfer, beside their name: in the colour of what is owed to me, when it all is. */
export const SumOf = ({ ledger, o, me, now, lang }: { ledger: Ledger; o: Owing; me: string; now: number; lang: Lang }) => (
  <b className={o.steps.every((s) => s.to === me) ? "is-owed" : undefined}>{money(leftOf(ledger, o, now), ledger.currency, lang)}</b>
);

/** Reminded on this phone today, by B.C.'s day: the server reminds each person once in one (tools/split, dayHere). */
const today = (ledger: string, member: string) => {
  const at = remindedAt(ledger, member);
  return at !== null && bcDay(at) === bcDay(Date.now());
};

type Props = {
  ledger: Ledger;
  /** everyone there is to remind (owing.ts, stillOwing) */
  all: Owing[];
  me: string;
  lang: Lang;
  /** the time, for what is late */
  now: number;
  /** the ledger's key when the server has it: a link to look at the ledger goes with it */
  ledgerKey?: string;
  /** signed in, and the ledger on the server: the site sends the mails */
  mails: boolean;
  /** somebody was reminded: the list says when */
  onSent: () => void;
};

export function RemindAllRow(props: Props) {
  const { ledger, all, me, lang } = props;
  const [open, setOpen] = useState(false);
  // (nobody left to remind while it is open: there is nothing more to it)
  useEffect(() => {
    if (open && !all.length) setOpen(false);
  }, [open, all.length]);
  const done = all.filter((o) => today(ledger.id, o.who.id)).length;
  const worth = worthAll(all, me);
  const said = !props.mails ? say(lang, "askGroup") : !done ? say(lang, "askHow") : done === all.length ? say(lang, "askDone") : say(lang, "askSome", { n: done, left: all.length - done });
  return (
    <>
      {worth && (
        <button type="button" className="split-all-row" onClick={() => setOpen(true)}>
          <BellRing aria-hidden="true" />
          <span className="split-row-text">
            <strong>{all.length === 1 ? say(lang, "remindTitle", { who: all[0].who.name }) : say(lang, "askAll", { n: all.length })}</strong>
            <span>{said}</span>
          </span>
          <ChevronRight aria-hidden="true" />
        </button>
      )}
      <RemindAllSheet {...props} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** What the server said no to one with, as their line says it. */
const NO: Record<Exclude<ReminderCame, "sent">, Word> = { again: "remindAgain", limit: "remindLimit", today: "remindToday", settled: "askSettled", to: "remindTo", mail: "remindFailed" };

function RemindAllSheet({ ledger, all, me, lang, now, ledgerKey, mails: can, onSent, open, onClose }: Props & { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const { me: account, openSignIn } = useAccount();
  const who = useMemo(() => all.map((o) => o.who), [all]);
  const mails = useMails(ledger, who, open);
  /** the switches somebody moved, by person */
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  /** what came of each, and at which address (another one typed since: nothing is known of that) */
  const [came, setCame] = useState<Record<string, { to: string; is: ReminderCame }>>({});
  /** with no mails left: from when one can go again */
  const [again, setAgain] = useState("");
  /** none of it went: nothing answered, or the server said no */
  const [none, setNone] = useState<Word | null>(null);
  const [busy, setBusy] = useState(false);
  const [look, setLook] = useState(false);
  const [group, setGroup] = useState(false);
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const keyboard = useKeyboardUp(open);
  const isOpen = useRef(open);
  isOpen.current = open;
  useEffect(() => {
    if (!open) return;
    setPicked({});
    setCame({});
    setNone(null);
    setLook(false);
    setGroup(false);
    setCopied(null);
  }, [open]);
  useEffect(() => {
    if (!open || !ledgerKey) return;
    let live = true;
    void makeViewLink(ledger, ledgerKey).then((got) => live && setLink(got));
    return () => {
      live = false;
    };
  }, [open, ledgerKey, ledger.id]);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const cameOf = (o: Owing) => (came[o.who.id]?.to === mails.goodOf(o.who) ? came[o.who.id].is : undefined);
  /** Will theirs go? When there is somewhere to send it, unless it was switched off; one who has been reminded today, or whom the server said no to, only once it is switched on. */
  const goes = (o: Owing) => {
    const is = cameOf(o);
    return !!mails.goodOf(o.who) && is !== "sent" && (picked[o.who.id] ?? ((is === undefined || is === "mail") && !today(ledger.id, o.who.id)));
  };
  const to = all.filter(goes);
  const signed = signedBy(ledger.members.find((m) => m.id === me)?.name ?? "", account?.name ?? "");
  const first = to[0] ?? all[0];
  const mail = first && mailOf({ ...reminderOf(ledger, first, me, signed, now, lang), from: signed }, lang);
  const words = askText(ledger, all.flatMap((o) => o.steps), lang, now, link);

  const send = async () => {
    if (mails.lookAgain() || !to.length) return;
    setNone(null);
    setBusy(true);
    const people = to.map((o) => ({ member: o.who.id, to: mails.goodOf(o.who) }));
    // (what was typed is written down, and so is one that was only offered, once it is gone by)
    const kept = mails.news(true).filter((a) => mails.typed[a.member] !== undefined || people.some((p) => p.member === a.member));
    if (kept.length) void writeDown(kept);
    const got = await remindAll(ledger.id, people, lang);
    setBusy(false);
    if (typeof got === "string") {
      const why = got === "away" ? "askAway" : "remindFailed";
      setNone(why);
      if (!isOpen.current) toast(say(lang, why), { tone: "warning" });
      return;
    }
    const { came: is, more } = got;
    const sent = to.filter((o) => is[o.who.id] === "sent");
    // (reminded today already, from another phone: that is as good as known here now)
    for (const o of to) if (is[o.who.id] === "sent" || (is[o.who.id] === "again" && !today(ledger.id, o.who.id))) markReminded(ledger.id, o.who.id, Date.now());
    onSent();
    setPicked({});
    setAgain(whenInLine(mailsAgain(more, Date.now()), Date.now(), lang));
    setCame((was) => ({ ...was, ...Object.fromEntries(people.map((p) => [p.member, { to: p.to, is: is[p.member] ?? "mail" }])) }));
    if (sent.length) haptic(12);
    if (sent.length === to.length) {
      onClose();
      toast(sent.length === 1 ? say(lang, "askSentOne", { who: sent[0].who.name }) : say(lang, "askSent", { n: sent.length }));
    } else if (!isOpen.current) toast(say(lang, "askPartly", { n: sent.length, left: to.length - sent.length }), { tone: "warning" });
  };
  // closed without sending, what was typed is kept all the same (as on 大家的邮箱)
  const leave = () => {
    const now = can && !busy ? mails.news(false) : [];
    onClose();
    if (now.length) void writeDown(now).then((ok) => (ok ? toast(say(lang, "mailsKept")) : toast(say(lang, "mailsAway"), { tone: "warning" })));
  };

  const copy = async () => {
    const done = await copyText(words);
    if (done) track("share", "split");
    setCopied(done ? "done" : "failed");
  };
  const share = async () => {
    try {
      await navigator.share({ text: words });
      track("share", "split");
    } catch (e) {
      // (closed without sending: nothing to say; refused by the phone: copied instead)
      if (!(e instanceof DOMException && e.name === "AbortError")) await copy();
    }
  };
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const inTheGroup = (
    <>
      <p className="split-remind-text">
        {words.split("\n").map((line, i) => (
          <span key={i} className={/https?:\/\//.test(line) ? "is-link" : undefined}>
            {line}
          </span>
        ))}
      </p>
      <div className="split-pair">
        {canShare && (
          <Button tone={can ? "quiet" : "primary"} block icon={Send} onClick={() => void share()}>
            {say(lang, "askShare")}
          </Button>
        )}
        <Button tone={can || canShare ? "quiet" : "primary"} block icon={copied === "done" ? Check : Copy} onClick={() => void copy()}>
          {say(lang, copied === "done" ? "copied" : copied === "failed" ? "copyFailed" : "remindCopy")}
        </Button>
      </div>
    </>
  );
  const line = (o: Owing) => {
    const { id, name } = o.who;
    const is = cameOf(o);
    const on = goes(o);
    const said = is === "sent" ? say(lang, "remindSentTo", { to: came[id].to }) : is ? say(lang, NO[is], { who: name, when: again }) : today(ledger.id, id) ? remindedWhen(ledger.id, id, lang) : "";
    return (
      <MailLine
        key={id}
        mails={mails}
        m={o.who}
        lang={lang}
        // (left out: quieter; one with no email yet isn't, there is something to fill in)
        className={on || is === "sent" || !mails.goodOf(o.who) ? undefined : "is-out"}
        sum={<SumOf ledger={ledger} o={o} me={me} now={now} lang={lang} />}
        beside={
          is === "sent" ? null : (
            <Switch
              on={on}
              disabled={busy || !mails.goodOf(o.who)}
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
        tone={is === "sent" ? "good" : is && is !== "again" ? "off" : undefined}
      />
    );
  };
  // (some didn't go, and there is nothing more to send: the button is the way out)
  const over = !to.length && Object.keys(came).length > 0;
  const went = Object.values(came).filter((x) => x.is === "sent").length;
  // (what came of each is on their line; read out, it is said in one go)
  const heard = none ? say(lang, none) : Object.keys(came).length ? say(lang, "askPartly", { n: went, left: Object.keys(came).length - went }) : "";
  return (
    <Sheet
      open={open}
      onClose={leave}
      lang={lang}
      category="tool"
      title={all.length === 1 ? say(lang, "remindTitle", { who: all[0].who.name }) : say(lang, "askTitle")}
      footer={
        // (with the keyboard up it would stand over the field on the little that is left: 大家的邮箱 does the same)
        can &&
        !keyboard && (
          <Button size="lg" block icon={over ? Check : Mail} busy={busy} disabled={!to.length && !over} onClick={() => (over ? leave() : void send())}>
            {over ? say(lang, "ok") : to.length > 1 ? say(lang, "askSend", { n: to.length }) : to.length ? say(lang, "askSendOne", { who: to[0].who.name }) : say(lang, who.some((m) => mails.goodOf(m)) ? "remindMail" : "askNone")}
          </Button>
        )
      }
    >
      <div className="split-form split-mails" onFocus={(e) => e.target instanceof HTMLInputElement && keepInSight(e.target)}>
        {can ? (
          <>
            <p className="split-note">
              <Sentences text={say(lang, "askWhy")} lang={lang} />
            </p>
            <ul className="split-mails-list split-all-list">{all.map(line)}</ul>
            <p className={none ? "split-note is-off" : "ui-visually-hidden"} role="status">
              {none && <CircleAlert aria-hidden="true" />}
              {heard}
            </p>
            {mail && <MailLook id="split-all-look" open={look} onOpen={setLook} mail={mail} lang={lang} note={say(lang, "askLook")} />}
            <div>
              <button type="button" className="split-field split-more" aria-expanded={group} aria-controls="split-all-group" onClick={() => setGroup(!group)}>
                <span>{say(lang, "askGroup")}</span>
                <ChevronDown aria-hidden="true" />
              </button>
              <div id="split-all-group" className="split-mails-look" hidden={!group}>
                {inTheGroup}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="split-mails-look">{inTheGroup}</div>
            {!account && (
              <div className="split-all-signin">
                <p className="split-note">{say(lang, "askSignIn")}</p>
                <Button
                  tone="quiet"
                  size="sm"
                  icon={LogIn}
                  onClick={() => {
                    onClose();
                    openSignIn();
                  }}
                >
                  {say(lang, "signIn")}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
