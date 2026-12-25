/**
 * 大家的邮箱 on the screens (Steve, 2026-12-24; how it works is mailbook.ts):
 *  - MailRow, on 结清 under the list, while there is money coming to this phone's owner: how many are written down. It opens
 *  - MailSheet, which 成员 opens too: everyone's email, typed once, and the switch for thanking whoever pays by itself.
 *  - useMails, MailLine and MailLook: the lines on it and the mail to look at, which 提醒还没转的人 has too (RemindAll.tsx).
 *  - useMail and MailField: one person's, on an open transfer (Reminder.tsx) and on a payment (Thanked).
 *  - Thanked, on a payment that came in (Paid.tsx): what became of its thank-you, or the way to send one.
 */
import { Check, ChevronDown, ChevronRight, CircleAlert, Clock, Mail } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useAccount } from "../account/AccountContext";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { Switch } from "../ui/Switch";
import { useToast } from "../ui/Toast";
import { settlement, type Ledger, type Member, type Transfer } from "./core";
import { money } from "./format";
import { whenText } from "./history";
import { dueNow } from "./interest";
import { enterGoesTo, doneLeaves } from "./keys";
import { emailFor, lookAgain, thankNow, useBook, useThanks, writeDown } from "./mailbook";
import { Face, keepInSight, Sentences, useKeyboardUp } from "./parts";
import { addressOf, contactOf, isEmail, keepContact, signedBy, thanksOf, tidyEmail, type Address } from "./remind";
import { heldOf } from "./store";
import { say, type Word } from "./words";

/** The line about it on 结清. */
export function MailRow({ ledger, me, lang, onOpen }: { ledger: Ledger; me: string | undefined; lang: Lang; onOpen: () => void }) {
  const book = useBook();
  const n = book ? ledger.members.filter((m) => m.id !== me && addressOf(book.people, ledger.id, m.id, m.name)).length : 0;
  return (
    <button type="button" className="split-mails-row" onClick={onOpen}>
      <Mail aria-hidden="true" />
      <span className="split-row-text">
        <strong>{say(lang, "mails")}</strong>
        <span>{n ? say(lang, book?.on ? "mailsSome" : "mailsOff", { n }) : say(lang, "mailsNone")}</span>
      </span>
      <ChevronRight aria-hidden="true" />
    </button>
  );
}

/** Where an address in a field is from, when this phone's owner didn't write it down for this very person of this ledger; "" when they did. */
const FROM: Record<"name" | "phone" | "pay", Word> = { name: "mailFromName", phone: "mailFromPhone", pay: "mailFromPay" };
const fromWhere = ({ from, self }: Pick<ReturnType<typeof emailFor>, "from" | "self">, who: string, lang: Lang): string => {
  const word: Word | null = from === "book" ? (self ? "mailFromSelf" : null) : from === "name" && self ? "mailFromSelfThen" : from && FROM[from];
  return word ? say(lang, word, { who }) : "";
};

/** Several people's emails as they are typed, a field each (大家的邮箱 here, and RemindAll.tsx). `open`: the sheet they are on; each time it opens they start from what is kept. */
export function useMails(ledger: Ledger, who: Member[], open: boolean) {
  const book = useBook();
  /** what was typed, by person; everyone else's stands as it is kept */
  const [typed, setTyped] = useState<Record<string, string>>({});
  /** whose isn't an email (said once the cursor has left it) */
  const [wrong, setWrong] = useState<string[]>([]);
  const fields = useRef<Record<string, HTMLInputElement | null>>({});
  useEffect(() => {
    if (!open) return;
    setTyped({});
    setWrong([]);
    lookAgain();
  }, [open]);
  const valueOf = (m: Member) => typed[m.id] ?? emailFor(ledger, m, book).email;
  const isWrong = (m: Member) => !!tidyEmail(valueOf(m)) && !isEmail(tidyEmail(valueOf(m)));
  return {
    ledger,
    who,
    book,
    fields,
    typed,
    valueOf,
    /** theirs, when it is one a mail can go to; or "" */
    goodOf: (m: Member) => (isWrong(m) ? "" : tidyEmail(valueOf(m))),
    /** what isn't an email, once it has been left */
    badOf: (m: Member) => wrong.includes(m.id) && isWrong(m),
    set: (m: Member, value: string) => setTyped((t) => ({ ...t, [m.id]: value })),
    left: (m: Member) => {
      if (typed[m.id] !== undefined) setTyped((t) => ({ ...t, [m.id]: tidyEmail(t[m.id] ?? "") }));
      setWrong((w) => (isWrong(m) ? [...new Set([...w, m.id])] : w.filter((x) => x !== m.id)));
    },
    /** What there is to write down: what was typed, and (`all`, by the button) what was only offered too. */
    news: (all: boolean): Address[] =>
      who.flatMap((m) => {
        const was = emailFor(ledger, m, book);
        const email = tidyEmail(valueOf(m));
        const kept = was.from === "book" || was.from === "name";
        if (isWrong(m) || (kept ? email === was.email : !email) || (typed[m.id] === undefined && !all)) return [];
        return [{ ledger: ledger.id, member: m.id, name: m.name, email }];
      }),
    /** One that isn't an email: said, and the cursor goes to the first of them. False when they are all fine. */
    lookAgain: () => {
      const bad = who.filter(isWrong);
      if (!bad.length) return false;
      setWrong(bad.map((m) => m.id));
      fields.current[bad[0].id]?.focus();
      return true;
    },
  };
}
export type ManyMails = ReturnType<typeof useMails>;

/** One of them: their face and name, the field under it, and what there is to say about what is in it. `sum`: beside the name. `beside`: at the end of the line. `also`: said first. `said`: instead of where the address is from, and whether that is good news. */
export function MailLine({ mails, m, lang, sum, beside, also, said, tone, className }: { mails: ManyMails; m: Member; lang: Lang; sum?: ReactNode; beside?: ReactNode; also?: string; said?: string; tone?: "good" | "off"; className?: string }) {
  const { ledger, who, book, fields } = mails;
  // (of its own: 大家的邮箱 and 提醒还没转的人 are both on the page, whichever is open)
  const id = useId();
  const i = who.indexOf(m);
  const next = who[i + 1];
  const was = emailFor(ledger, m, book);
  const bad = mails.badOf(m);
  const about = bad ? say(lang, "mailWrong") : said || (mails.typed[m.id] === undefined ? fromWhere(was, m.name, lang) : "");
  const how = bad ? "off" : said ? tone : undefined;
  return (
    <li className={className}>
      <label className="split-mail">
        <Face name={m.name} ledger={ledger} id={m.id} />
        <span className="split-mail-name">
          {m.name}
          {sum}
        </span>
        <input
          ref={(el) => {
            fields.current[m.id] = el;
          }}
          type="email"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={120}
          placeholder={say(lang, "remindEmailHint")}
          value={mails.valueOf(m)}
          aria-label={say(lang, "mailOf", { who: m.name })}
          aria-invalid={bad || undefined}
          aria-describedby={about ? id : undefined}
          onChange={(e) => mails.set(m, e.target.value)}
          onBlur={() => mails.left(m)}
          enterKeyHint={next ? "next" : "done"}
          onKeyDown={next ? enterGoesTo(() => fields.current[next.id]) : doneLeaves}
        />
      </label>
      {beside}
      {also && <p className="split-note">{also}</p>}
      {about && (
        <p id={id} className={`split-note${how ? ` is-${how}` : ""}`}>
          {how === "off" && <CircleAlert aria-hidden="true" />}
          {how === "good" && <Check aria-hidden="true" />}
          {about}
        </p>
      )}
    </li>
  );
}

export function MailSheet({ open, onClose, ledger, me, lang }: { open: boolean; onClose: () => void; ledger: Ledger; me: string | undefined; lang: Lang }) {
  const toast = useToast();
  const { me: account } = useAccount();
  const others = ledger.members.filter((m) => m.id !== me);
  const mails = useMails(ledger, others, open);
  const { book } = mails;
  const [busy, setBusy] = useState(false);
  const [look, setLook] = useState(false);
  const keyboard = useKeyboardUp(open);
  useEffect(() => {
    if (!open) return;
    setBusy(false);
    setLook(false);
  }, [open]);
  const save = async () => {
    if (mails.lookAgain()) return;
    const now = mails.news(true);
    if (!now.length && book?.is !== "away") return onClose();
    setBusy(true);
    const ok = await writeDown(now);
    setBusy(false);
    // (no answer: the sheet stays, and says so)
    if (!ok) return;
    haptic(10);
    onClose();
    toast(say(lang, "mailsKept"));
  };
  // closed any other way, what was typed is kept all the same
  const leave = () => {
    const now = mails.news(false);
    onClose();
    if (now.length) void writeDown(now).then((ok) => (ok ? toast(say(lang, "mailsKept")) : toast(say(lang, "mailsAway"), { tone: "warning" })));
  };
  // (what it says, on a payment that is really to come here, or on one of $20)
  const mail = useMemo(() => {
    const step = settlement(ledger).steps.find((s) => s.to === me);
    const who = ledger.members.find((m) => m.id !== me && (!step || m.id === step.from));
    const from = ledger.members.find((m) => m.id === me)?.name ?? "";
    return who && thanksOf({ who: who.name, from: signedBy(from || say(lang, "you"), account?.name ?? ""), ledger: ledger.name, amount: money(step ? dueNow(ledger, step, Date.now()) : 2000, ledger.currency, lang), square: true }, lang);
  }, [ledger, me, lang, account?.name]);
  return (
    <Sheet
      open={open}
      onClose={leave}
      lang={lang}
      category="tool"
      title={say(lang, "mails")}
      footer={
        // (with the keyboard up it would stand over the field on the little that is left: SettleView does the same)
        !keyboard && (
          <Button size="lg" block icon={Check} busy={busy} onClick={() => void save()}>
            {say(lang, "mailsSave")}
          </Button>
        )
      }
    >
      <div className="split-form split-mails" onFocus={(e) => e.target instanceof HTMLInputElement && keepInSight(e.target)}>
        <p className="split-note">
          <Sentences text={say(lang, "mailsWhy")} lang={lang} />
        </p>
        <div className="split-mails-switch">
          <Switch
            block
            on={book?.on ?? true}
            onChange={(on) => {
              haptic(6);
              void writeDown([], on);
            }}
          >
            {say(lang, "mailsOn")}
          </Switch>
          <p className="split-note">
            <Sentences text={say(lang, "mailsHow")} lang={lang} />
          </p>
        </div>
        {book?.is === "away" && (
          <p className="split-note is-off" role="alert">
            <CircleAlert aria-hidden="true" />
            {say(lang, "mailsAway")}
          </p>
        )}
        <ul className="split-mails-list">
          {others.map((m) => (
            <MailLine key={m.id} mails={mails} m={m} lang={lang} />
          ))}
        </ul>
        {mail && <MailLook id="split-mails-look" open={look} onOpen={setLook} mail={mail} lang={lang} note={say(lang, "mailsFrom")} />}
      </div>
    </Sheet>
  );
}

/** 看看邮件怎么写的: folded, the mail word for word, and something to know about it (`note`). */
export function MailLook({ id, open, onOpen, mail, lang, note }: { id: string; open: boolean; onOpen: (open: boolean) => void; mail: { subject: string; text: string }; lang: Lang; note: string }) {
  return (
    <div>
      <button type="button" className="split-field split-more" aria-expanded={open} aria-controls={id} onClick={() => onOpen(!open)}>
        <span>{say(lang, "mailsLook")}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      <div id={id} className="split-mails-look" hidden={!open}>
        <p className="split-remind-text">
          <strong>{mail.subject}</strong>
          {`\n\n${mail.text}`}
        </p>
        <p className="split-note">{note}</p>
      </div>
    </div>
  );
}

/** One person's email as it is being typed, and keeping it: in the account (`kept`), or on this phone alone when nobody is signed in. */
export function useMail(ledger: Ledger, m: Member, kept: boolean) {
  const now = useBook();
  const book = kept ? now : null;
  const [typed, setTyped] = useState<string | null>(null);
  const was = emailFor(ledger, m, book);
  const value = typed ?? was.email;
  const email = tidyEmail(value);
  const good = isEmail(email);
  /** Written down, if there is anything new in it: what was typed; or, `offered`, one that was only offered (mailbook.ts, emailFor), once somebody goes by it. */
  const keep = (offered = false) => {
    const there = was.from === "book" || was.from === "name";
    if ((typed === null && !offered) || (email && !good) || (there || !kept ? email === was.email : !email)) return;
    if (kept) void writeDown([{ ledger: ledger.id, member: m.id, name: m.name, email }]);
    else keepContact(m.name, { ...contactOf(m.name), email });
  };
  const latest = useRef(keep);
  latest.current = keep;
  // (a moment after the last letter, and as the field goes away)
  useEffect(() => {
    if (typed === null) return;
    const timer = window.setTimeout(() => latest.current(), 900);
    return () => window.clearTimeout(timer);
  }, [typed]);
  useEffect(() => () => latest.current(), []);
  return { value, email, good, book, keep, set: setTyped, from: typed === null ? was : null };
}
type OneMail = ReturnType<typeof useMail>;

/** The field itself, with what it does said under it (`hint`), or what is wrong with it. */
export function MailField({ mail, who, lang, hint }: { mail: OneMail; who: string; lang: Lang; hint: ReactNode }) {
  const id = useId();
  const [left, setLeft] = useState(false);
  const wrong = left && !!mail.email && !mail.good;
  const away = mail.book?.is === "away";
  return (
    <div className="split-mail-one">
      <label>
        <span className="split-mail-name">{say(lang, "mailOf", { who })}</span>
        <input
          type="email"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={120}
          placeholder={say(lang, "remindEmailHint")}
          value={mail.value}
          aria-invalid={wrong || undefined}
          aria-describedby={id}
          onFocus={() => setLeft(false)}
          onChange={(e) => mail.set(e.target.value)}
          onBlur={() => {
            setLeft(true);
            if (mail.email !== mail.value) mail.set(mail.email);
            mail.keep();
          }}
          enterKeyHint="done"
          onKeyDown={doneLeaves}
        />
      </label>
      <p id={id} className={`split-note${wrong || away ? " is-off" : ""}`} role="status">
        {(wrong || away) && <CircleAlert aria-hidden="true" />}
        {wrong ? (
          say(lang, "mailWrong")
        ) : away ? (
          say(lang, "mailsAway")
        ) : (
          <>
            {mail.from && fromWhere(mail.from, who, lang) && <span className="split-sentence">{`${fromWhere(mail.from, who, lang)} `}</span>}
            {hint}
          </>
        )}
      </p>
    </div>
  );
}

const STANDS: Record<"waiting" | "later" | "sent", Word> = { waiting: "thanksWaiting", later: "thanksLater", sent: "thanksSent" };

/** On a payment that came to this phone's owner: what became of its thank-you, or their email and the button that sends one now. */
export function Thanked({ ledger, t, lang }: { ledger: Ledger; t: Transfer; lang: Lang }) {
  const { status } = useAccount();
  const h = heldOf(ledger.id);
  const can = status === "in" && !!h?.made && !h.next;
  const payer = ledger.members.find((m) => m.id === t.from);
  return can && payer ? <ThankedNow ledger={ledger} t={t} payer={payer} lang={lang} /> : null;
}
function ThankedNow({ ledger, t, payer, lang }: { ledger: Ledger; t: Transfer; payer: Member; lang: Lang }) {
  const all = useThanks(ledger.id, true);
  const now = all?.[t.id];
  const mail = useMail(ledger, payer, true);
  const [is, setIs] = useState<"busy" | "failed" | null>(null);
  const who = payer.name;
  // (not known yet: nothing, rather than a button that turns into "sent")
  if (!all) return null;
  if (now && now.state !== "failed") {
    const Icon = now.state === "sent" ? Check : now.state === "later" ? Clock : Mail;
    return (
      <p className={`split-note split-thanked${now.state === "sent" ? " is-good" : ""}`} role="status">
        <Icon aria-hidden="true" />
        {say(lang, STANDS[now.state], { who, when: whenText(now.due, Date.now(), lang) })}
      </p>
    );
  }
  const send = async () => {
    mail.keep(true);
    setIs("busy");
    const got = await thankNow(ledger.id, t.id, lang);
    setIs(got === null || got === "failed" ? "failed" : null);
  };
  return (
    <section className="split-remind" aria-label={say(lang, "thanksSend", { who })}>
      <MailField mail={mail} who={who} lang={lang} hint={is === "failed" || now ? "" : say(lang, "mailKept")} />
      <Button tone="quiet" block icon={Mail} disabled={!mail.good} busy={is === "busy"} onClick={() => void send()}>
        {say(lang, "thanksSend", { who })}
      </Button>
      <p className={is === "failed" || (now && is !== "busy") ? "split-note is-off" : "ui-visually-hidden"} role="status">
        {(is === "failed" || (now && is !== "busy")) && (
          <>
            <CircleAlert aria-hidden="true" />
            {say(lang, "thanksFailed")}
          </>
        )}
      </p>
    </section>
  );
}
