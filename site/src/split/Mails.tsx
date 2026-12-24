/**
 * 大家的邮箱 on the screens (Steve, 2026-12-24; how it works is mailbook.ts). Four pieces:
 *  - MailRow, on 结清 under the list, while there is money coming to this phone's owner: how many are written down. It opens
 *  - MailSheet, which 成员 opens too: everyone's email, typed once, and the switch for thanking whoever pays by itself.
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
import { emailFor, thankNow, useBook, useThanks, writeDown } from "./mailbook";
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

/** Where an address in a field is from, when it wasn't written down for this very person of this ledger. */
const FROM: Record<"name" | "phone" | "pay", Word> = { name: "mailFromName", phone: "mailFromPhone", pay: "mailFromPay" };

export function MailSheet({ open, onClose, ledger, me, lang }: { open: boolean; onClose: () => void; ledger: Ledger; me: string | undefined; lang: Lang }) {
  const toast = useToast();
  const { me: account } = useAccount();
  const book = useBook();
  /** what was typed, by person; everyone else's stands as it is kept */
  const [typed, setTyped] = useState<Record<string, string>>({});
  /** whose isn't an email (said once the cursor has left it) */
  const [wrong, setWrong] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [look, setLook] = useState(false);
  const fields = useRef<(HTMLInputElement | null)[]>([]);
  const keyboard = useKeyboardUp(open);
  useEffect(() => {
    if (!open) return;
    setTyped({});
    setWrong([]);
    setBusy(false);
    setLook(false);
  }, [open]);
  const others = ledger.members.filter((m) => m.id !== me);
  const valueOf = (m: Member) => typed[m.id] ?? emailFor(ledger, m, book).email;
  const isWrong = (m: Member) => !!tidyEmail(valueOf(m)) && !isEmail(tidyEmail(valueOf(m)));
  /** What there is to write down: what was typed, and (`all`, by the button) what was only offered too. */
  const news = (all: boolean): Address[] =>
    others.flatMap((m) => {
      const was = emailFor(ledger, m, book);
      const email = tidyEmail(valueOf(m));
      const kept = was.from === "book" || was.from === "name";
      if (isWrong(m) || (kept ? email === was.email : !email) || (typed[m.id] === undefined && !all)) return [];
      return [{ ledger: ledger.id, member: m.id, name: m.name, email }];
    });
  const save = async () => {
    const bad = others.find(isWrong);
    if (bad) {
      setWrong(others.filter(isWrong).map((m) => m.id));
      return fields.current[others.indexOf(bad)]?.focus();
    }
    const now = news(true);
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
    const now = news(false);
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
          {others.map((m, i) => {
            const was = emailFor(ledger, m, book);
            const bad = wrong.includes(m.id) && isWrong(m);
            const note = bad ? say(lang, "mailWrong") : typed[m.id] === undefined && was.from && was.from !== "book" ? say(lang, FROM[was.from], { who: m.name }) : "";
            return (
              <li key={m.id}>
                <label className="split-mail">
                  <Face name={m.name} ledger={ledger} id={m.id} />
                  <span className="split-mail-name">{m.name}</span>
                  <input
                    ref={(el) => {
                      fields.current[i] = el;
                    }}
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={120}
                    placeholder={say(lang, "remindEmailHint")}
                    value={valueOf(m)}
                    aria-label={say(lang, "mailOf", { who: m.name })}
                    aria-invalid={bad || undefined}
                    aria-describedby={note ? `split-mail-${m.id}` : undefined}
                    onChange={(e) => setTyped({ ...typed, [m.id]: e.target.value })}
                    onBlur={() => {
                      if (typed[m.id] !== undefined) setTyped((t) => ({ ...t, [m.id]: tidyEmail(t[m.id] ?? "") }));
                      setWrong((w) => (isWrong(m) ? [...new Set([...w, m.id])] : w.filter((x) => x !== m.id)));
                    }}
                    enterKeyHint={i < others.length - 1 ? "next" : "done"}
                    onKeyDown={i < others.length - 1 ? enterGoesTo(() => fields.current[i + 1]) : doneLeaves}
                  />
                </label>
                {note && (
                  <p id={`split-mail-${m.id}`} className={`split-note${bad ? " is-off" : ""}`}>
                    {bad && <CircleAlert aria-hidden="true" />}
                    {note}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        {mail && (
          <div>
            <button type="button" className="split-field split-more" aria-expanded={look} aria-controls="split-mails-look" onClick={() => setLook(!look)}>
              <span>{say(lang, "mailsLook")}</span>
              <ChevronDown aria-hidden="true" />
            </button>
            <div id="split-mails-look" className="split-mails-look" hidden={!look}>
              <p className="split-remind-text">
                <strong>{mail.subject}</strong>
                {`\n\n${mail.text}`}
              </p>
              <p className="split-note">{say(lang, "mailsFrom")}</p>
            </div>
          </div>
        )}
      </div>
    </Sheet>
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
  return { value, email, good, book, keep, set: setTyped, from: typed === null ? was.from : null };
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
            {mail.from && mail.from !== "book" && <span className="split-sentence">{`${say(lang, FROM[mail.from], { who })} `}</span>}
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
