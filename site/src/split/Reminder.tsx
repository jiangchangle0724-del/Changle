/**
 * 催一下 (remind.ts): on a transfer still to come to this phone's owner, a friendly reminder to whoever
 * owes it. What it will say comes first, as the message it is, and under it one button that hands it
 * to the phone's own share sheet (WeChat, WhatsApp, Messages, wherever the two of them talk); where a
 * browser has none, it is copied. 发短信或邮件 is folded under that: their phone and email (kept on
 * this phone only, by name), and the two ways to send it to them.
 */
import { Check, ChevronDown, CircleAlert, Copy, Mail, MessageCircle, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { Button } from "../ui/Button";
import type { Ledger } from "./core";
import type { Line } from "./Flow";
import { money } from "./format";
import { whenText } from "./history";
import { dueNow, lateAsk } from "./interest";
import { doneLeaves, enterGoesTo } from "./keys";
import { remindNet } from "./net";
import { copyText, SendLink } from "./parts";
import { contactOf, isEmail, isPhone, keepContact, mailHref, markReminded, remindedAt, reminderText, smsHref, type Contact } from "./remind";
import { say, type Word } from "./words";

/** "今天 18:38 提醒过": when this phone last reminded someone of the ledger, or nothing. */
export function remindedWhen(ledger: string, member: string, lang: Lang): string {
  const at = remindedAt(ledger, member);
  if (at === null) return "";
  const said = say(lang, "remindedOn", { when: whenText(at, Date.now(), lang).replace(/^./, (c) => (lang === "en" ? c.toLowerCase() : c)) });
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** What the server said no to a reminder by mail with (net.ts, remindNet), as the reminder says it; anything else didn't go out. */
const MAIL_NO: Record<string, Word> = { again: "remindAgain", limit: "remindLimit", today: "remindToday", settled: "remindSettled", to: "remindTo" };

/**
 * The reminder on an open transfer. With `mailKey` (signed in, the ledger on the server: its key), the
 * site sends the email itself, from hello@changle.ca with the reply coming to this account's email
 * (Steve, 2026-11-27); then what came of it is said under the buttons, and when it didn't go, the
 * phone's own Mail is offered instead. Without, the email goes from the phone's own Mail.
 */
export function Remind({ ledger, line, me, lang, now, link, mailKey, onSent }: { ledger: Ledger; line: Line; me: string | undefined; lang: Lang; /** the time, for what is late */ now: number; link: string | null; mailKey?: string; onSent: () => void }) {
  const debtor = ledger.members.find((m) => m.id === line.from);
  const name = debtor?.name ?? "";
  const [contact, setContact] = useState<Contact>(() => contactOf(name));
  /** the phone's 下一项 goes to the email; the email's 完成 only puts the keyboard away (a reminder is sent by its own buttons) */
  const emailField = useRef<HTMLInputElement>(null);
  useEffect(() => setContact(contactOf(name)), [name]);
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  // (open from the start for someone texted or emailed before: that is how it goes to them)
  const [more, setMore] = useState(() => !!(contact.phone || contact.email));
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  // the site's email: on its way, gone to an address, or what the server said no with ("" for no answer)
  const [mailed, setMailed] = useState<"busy" | { to: string } | { no: string } | null>(null);
  if (!debtor) return null;
  const pay = ledger.members.find((m) => m.id === me)?.pay;
  const text = reminderText({ who: name, ledger: ledger.name, amount: money(dueNow(ledger, line, now), ledger.currency, lang), late: lateAsk(ledger, line, now, lang), pay, link }, lang);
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
      {/* (word for word what is sent; only its long link is shown on one line, cut short) */}
      <p className="split-remind-text">
        {text.split("\n").map((line, i) => (
          <span key={i} className={/https?:\/\//.test(line) ? "is-link" : undefined}>
            {line}
          </span>
        ))}
      </p>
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
      <button type="button" className="split-field split-more" aria-expanded={more} aria-controls="split-remind-more" onClick={() => setMore(!more)}>
        <span>{say(lang, "remindMore")}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      <div id="split-remind-more" className="split-remind-more" hidden={!more}>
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
        <p className="split-note">{say(lang, mailKey ? "remindNoteSite" : "remindNote")}</p>
      </div>
    </section>
  );
}
