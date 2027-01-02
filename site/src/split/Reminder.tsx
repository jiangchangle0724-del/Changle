/**
 * 催一下 (remind.ts): on a transfer still to come to this phone's owner, a friendly reminder to whoever
 * owes it. What it will say comes first, as the message it is, and under it one button that hands it
 * to the phone's own share sheet (WeChat, WhatsApp, Messages, wherever the two of them talk); where a
 * browser has none, it is copied. Under that, their email (Steve, 2026-12-24: 我希望我可以填写每个人的email，并且
 * 系统会记录): typed once and kept (mailbook.ts), it takes this reminder, and the thank-you once their money is in. And
 * 发短信, folded: their phone, kept on this phone only, by name.
 */
import { Check, ChevronDown, CircleAlert, Copy, Mail, MessageCircle, Send } from "lucide-react";
import { useEffect, useState, type RefObject } from "react";
import type { Lang } from "../i18n";
import { Button } from "../ui/Button";
import type { Ledger, Member } from "./core";
import type { Line } from "./Flow";
import { money } from "./format";
import { whenInLine } from "./history";
import { dueNow, lateAsk } from "./interest";
import { doneLeaves } from "./keys";
import { MailField, useMail } from "./Mails";
import { remindNet } from "./net";
import { copyText, SendLink, Sentences } from "./parts";
import { withThem } from "./owing";
import { contactOf, isPhone, keepContact, mailHref, mailsAgain, markReminded, remindedAt, reminderText, smsHref } from "./remind";
import { say, type Word } from "./words";

/** "今天 18:38 提醒过": when this phone last reminded someone of the ledger, or nothing. */
export function remindedWhen(ledger: string, member: string, lang: Lang): string {
  const at = remindedAt(ledger, member);
  if (at === null) return "";
  const said = say(lang, "remindedOn", { when: whenInLine(at, Date.now(), lang) });
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** What the server said no to a reminder by mail with (net.ts, remindNet), as the reminder says it; anything else didn't go out. */
const MAIL_NO: Record<string, Word> = { again: "remindAgain", limit: "remindLimit", today: "remindToday", settled: "remindSettled", to: "remindTo" };

type RemindProps = {
  ledger: Ledger;
  line: Line;
  me: string | undefined;
  lang: Lang;
  /** the time, for what is late */
  now: number;
  link: string | null;
  mailKey?: string;
  onSent: () => void;
  /** written down by the page as the payment is marked: the email in the field, also one only offered so far */
  keepMail?: RefObject<(() => void) | null>;
  /** in an example: what it would say, to look at. (小美 there is nobody, and may be somebody's name in this phone's own book) */
  example?: boolean;
};

export function Remind(props: RemindProps) {
  const debtor = props.ledger.members.find((m) => m.id === props.line.from);
  return !debtor ? null : props.example ? <Reminder {...props} debtor={debtor} /> : <Reminding {...props} debtor={debtor} />;
}

/** What a reminder says, word for word. */
const textOf = ({ ledger, line, me, lang, now, link, debtor }: RemindProps & { debtor: Member }) =>
  reminderText(
    {
      who: debtor.name,
      ledger: ledger.name,
      amount: money(dueNow(ledger, line, now), ledger.currency, lang),
      with: withThem(ledger, [line], lang),
      late: lateAsk(ledger, line, now, lang),
      pay: ledger.members.find((m) => m.id === me)?.pay,
      link,
    },
    lang,
  );

/** The message as it is sent; only its long link is shown on one line, cut short. */
const Message = ({ text }: { text: string }) => (
  <p className="split-remind-text">
    {text.split("\n").map((line, i) => (
      <span key={i} className={/https?:\/\//.test(line) ? "is-link" : undefined}>
        {line}
      </span>
    ))}
  </p>
);

function Reminder(props: RemindProps & { debtor: Member }) {
  const { lang, debtor } = props;
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  const text = textOf(props);
  return (
    <section className="split-remind" aria-label={say(lang, "remindTitle", { who: debtor.name })}>
      <Message text={text} />
      <Button tone="quiet" block icon={copied === "done" ? Check : Copy} onClick={async () => setCopied((await copyText(text)) ? "done" : "failed")}>
        {say(lang, copied === "done" ? "copied" : copied === "failed" ? "copyFailed" : "remindCopy")}
      </Button>
      <p className="split-note">{say(lang, "sampleRemind")}</p>
    </section>
  );
}

/**
 * The reminder on an open transfer. With `mailKey` (signed in, the ledger on the server: its key), their
 * email is kept in the account, and the site sends the email itself, from hello@changle.ca with the reply
 * coming to this account's email (Steve, 2026-11-27); then what came of it is said under the button, and
 * when it didn't go, the phone's own Mail is offered instead. Without, the email is kept on this phone, and
 * goes from its own Mail.
 */
function Reminding(props: RemindProps & { debtor: Member }) {
  const { ledger, lang, mailKey, onSent, keepMail, debtor } = props;
  const name = debtor.name;
  const mailTo = useMail(ledger, debtor, !!mailKey);
  useEffect(() => {
    if (!keepMail) return;
    keepMail.current = () => mailTo.keep(true);
    return () => {
      keepMail.current = null;
    };
  });
  const [phone, setPhone] = useState(() => contactOf(name).phone);
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  // (open from the start for someone texted before: that is how it goes to them)
  const [more, setMore] = useState(() => !!phone);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  // the site's email to the address in the field: on its way, gone, or what the server said no with ("" for no answer),
  // and from when it can go, with no mails left. (another address typed since: what came of the last one is said no more)
  const [sending, setSending] = useState<{ to: string; is: "busy" | "gone" } | { to: string; no: string; when: string } | null>(null);
  const text = textOf(props);
  const sent = () => {
    markReminded(ledger.id, debtor.id, Date.now());
    onSent();
  };
  const { email } = mailTo;
  const mailed = sending?.to === email ? sending : null;
  const busy = !!mailed && "is" in mailed && mailed.is === "busy";
  const byPhone = mailHref(email, say(lang, "remindSubject", { ledger: ledger.name }), text);
  const mail = async () => {
    if (!mailKey || busy) return;
    mailTo.keep(true);
    setSending({ to: email, is: "busy" });
    const got = await remindNet(ledger.id, mailKey, debtor.id, email, lang);
    if (got.status === 200) {
      sent();
      setSending({ to: email, is: "gone" });
    } else setSending({ to: email, no: got.status ? (got.error ?? "") : "", when: whenInLine(mailsAgain(got.more, Date.now()), Date.now(), lang) });
  };
  const failed = !!mailed && "no" in mailed;
  const said = !mailed || busy ? null : failed ? say(lang, MAIL_NO[mailed.no] ?? "remindFailed", { who: name, when: mailed.when }) : say(lang, "remindSentTo", { to: mailed.to });
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const share = async () => {
    try {
      await navigator.share({ text });
      sent();
    } catch (e) {
      // (closed without sending: nothing to say; refused by the phone: copied instead)
      if (!(e instanceof DOMException && e.name === "AbortError")) await copy();
    }
  };
  const copy = async () => {
    const done = await copyText(text);
    setCopied(done ? "done" : "failed");
    if (done) sent();
  };
  const copyWord = say(lang, copied === "done" ? "copied" : copied === "failed" ? "copyFailed" : "remindCopy");
  return (
    <section className="split-remind" aria-label={say(lang, "remindTitle", { who: name })}>
      <Message text={text} />
      <div className="split-pair">
        {canShare && (
          <Button tone="quiet" block icon={Send} onClick={share}>
            {say(lang, "remindShare", { who: name })}
          </Button>
        )}
        <Button tone="quiet" block icon={copied === "done" ? Check : Copy} onClick={copy}>
          {copyWord}
        </Button>
      </div>
      <div>
        <MailField
          mail={mailTo}
          who={name}
          lang={lang}
          hint={!mailKey ? <Sentences text={say(lang, "mailHere", { who: name })} lang={lang} /> : mailTo.book?.on === false ? say(lang, "mailKept") : <Sentences text={say(lang, "mailThanks", { who: name })} lang={lang} />}
        />
        <div className="split-remind-send">
          {mailTo.good && !mailKey ? (
            <SendLink href={byPhone} icon={Mail} onSend={sent}>
              {say(lang, "remindMail")}
            </SendLink>
          ) : (
            <Button tone="quiet" size="sm" icon={Mail} disabled={!mailTo.good} busy={busy} onClick={mail}>
              {say(lang, "remindMail")}
            </Button>
          )}
          {/* it didn't go: the phone's own Mail instead (unless there is nothing to remind them of) */}
          {failed && mailed.no !== "settled" && mailTo.good && (
            <SendLink href={byPhone} icon={Mail} onSend={sent}>
              {say(lang, "remindByPhone")}
            </SendLink>
          )}
        </div>
        {/* what came of the site's email (read out as it comes; with nothing to say, there for that and out of the way) */}
        <p className={`split-remind-said ${said ? `split-note ${failed ? "is-off" : "is-good"}` : "ui-visually-hidden"}`} role="status">
          {said && (failed ? <CircleAlert aria-hidden="true" /> : <Check aria-hidden="true" />)}
          {said ?? ""}
        </p>
      </div>
      <button type="button" className="split-field split-more" aria-expanded={more} aria-controls="split-remind-more" onClick={() => setMore(!more)}>
        <span>{say(lang, "remindMore")}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      <div id="split-remind-more" className="split-remind-more" hidden={!more}>
        <label className="split-field">
          <span>{say(lang, "remindPhone")}</span>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="off"
            value={phone}
            maxLength={30}
            placeholder={say(lang, "remindPhoneHint")}
            onChange={(e) => {
              setPhone(e.target.value);
              keepContact(name, { ...contactOf(name), phone: e.target.value });
            }}
            enterKeyHint="done"
            onKeyDown={doneLeaves}
          />
        </label>
        <div className="split-remind-send">
          {isPhone(phone) ? (
            <SendLink href={smsHref(phone, text)} icon={MessageCircle} onSend={sent}>
              {say(lang, "remindSms")}
            </SendLink>
          ) : (
            <Button tone="quiet" size="sm" icon={MessageCircle} disabled>
              {say(lang, "remindSms")}
            </Button>
          )}
        </div>
        <p className="split-note">{say(lang, "remindNote")}</p>
      </div>
    </section>
  );
}
