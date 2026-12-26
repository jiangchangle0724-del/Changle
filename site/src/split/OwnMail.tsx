/**
 * 朋友自己留的邮箱 on the screens (Steve, 2026-12-24; how it works is ownMail.ts). Two pieces:
 *  - OwnMailSheet: asked once, right after a friend has said which one they are, over the ledger they are already in;
 *    先不用, or putting it away, and it isn't asked again on this phone. What it is for, who sees it, their email (the
 *    phone's keyboard offers it; the usual ends are a tap away), and one button. Later, from its line: to change it, or
 *    take it back.
 *  - OwnMailRow: that line, on 结清 while they still have something to transfer, and at the foot of 成员.
 */
import { Check, ChevronRight, CircleAlert, Mail, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAccount } from "../account/AccountContext";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import type { Ledger } from "./core";
import { declineOwn, endsFor, leaveLater, leaveMine, ownKept, withEnd, type OwnMail } from "./ownMail";
import { Face, keepInSight, Sentences } from "./parts";
import { isEmail, tidyEmail } from "./remind";
import { say } from "./words";

export function OwnMailRow({ own, lang, onOpen }: { own: OwnMail; lang: Lang; onOpen: () => void }) {
  const { from, left, email } = own;
  return (
    <button type="button" className="split-mails-row" onClick={onOpen}>
      <Mail aria-hidden="true" />
      <span className="split-row-text">
        <strong>{say(lang, left ? "ownYours" : "ownRow")}</strong>
        <span>{email ? say(lang, "ownRowLeft", { email, from }) : say(lang, left ? "ownRowThere" : "ownRowHow", { from })}</span>
      </span>
      <ChevronRight aria-hidden="true" />
    </button>
  );
}

/** `ask`: it came up by itself, as they came in. */
export function OwnMailSheet({ open, ask, onClose, ledger, me, own, lang }: { open: boolean; ask: boolean; onClose: () => void; ledger: Ledger; me: string | undefined; own: OwnMail | null; lang: Lang }) {
  const toast = useToast();
  const { me: account } = useAccount();
  // (kept while the sheet slides away, so that it doesn't change on its way out)
  const last = useRef(own);
  if (open && own) last.current = own;
  const from = last.current?.from ?? "";
  const left = useRef(false);
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(false);
  /** one that looks like a slip (gmial.com) was to be left as it is: looked at once more, and it goes the second time */
  const [doubted, setDoubted] = useState(false);
  const [state, setState] = useState<"leaving" | "dropping" | "away" | "failed" | null>(null);
  /** the usual ends have a place: once there were any since it opened, so that nothing moves while one types */
  const [roomy, setRoomy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const type = (now: string) => {
    setTyped(now);
    setWrong(false);
    setDoubted(false);
    if (endsFor(now, lang).length) setRoomy(true);
  };
  // (each time it opens, at the one that is there; or the one left in another ledger; or the one they sign in with)
  useEffect(() => {
    if (!open) return;
    left.current = !!own?.left;
    setState(null);
    setRoomy(false);
    type(own?.email || ownKept().email || account?.email || "");
  }, [open]);
  const mine = ledger.members.find((m) => m.id === me);
  const email = tidyEmail(typed);
  const good = isEmail(email);
  const busy = state === "leaving" || state === "dropping";
  const done = left.current ? "ownSave" : "ownLeave";
  const close = () => {
    if (ask && good && (state === "away" || state === "failed")) leaveLater(ledger.id, email);
    else if (ask) declineOwn(ledger.id, me);
    onClose();
  };
  const send = async (now: string) => {
    if (!me || busy) return;
    setState(now ? "leaving" : "dropping");
    const came = await leaveMine(ledger.id, me, now);
    if (came !== "ok") return setState(came);
    haptic(10);
    onClose();
    toast(now ? say(lang, "ownDone") : say(lang, "ownDropped", { from }));
  };
  const ends = endsFor(typed, lang);
  const near = ends.find((x) => x.near);
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (good && near && !doubted) return setDoubted(true);
    if (good) return void send(email);
    setWrong(true);
    field.current?.focus();
  };
  const said = wrong && !good ? say(lang, "mailWrong") : doubted && near ? say(lang, "ownDoubt", { button: say(lang, done) }) : state === "away" ? say(lang, "ownAway") : state === "failed" ? say(lang, "ownFailed") : "";
  return (
    <Sheet
      open={open}
      onClose={close}
      lang={lang}
      category="tool"
      title={say(lang, left.current ? "ownYours" : "ownTitle")}
      footer={
        <div className="split-pair">
          {left.current ? (
            <Button tone="quiet" size="lg" icon={Trash2} busy={state === "dropping"} disabled={busy} onClick={() => void send("")}>
              {say(lang, "ownDrop")}
            </Button>
          ) : (
            <Button tone="quiet" size="lg" disabled={busy} onClick={close}>
              {say(lang, "ownNo")}
            </Button>
          )}
          <Button size="lg" icon={Check} busy={state === "leaving"} disabled={busy || !email} onClick={() => submit()}>
            {say(lang, done)}
          </Button>
        </div>
      }
    >
      <form className="split-form split-own" onSubmit={submit} onFocus={(e) => e.target instanceof HTMLInputElement && keepInSight(e.target)}>
        <p className="split-note">
          <Sentences text={say(lang, "ownWhy", { from })} lang={lang} />
        </p>
        <div>
          <label className="split-mail">
            <Face name={mine?.name ?? ""} ledger={ledger} id={me} />
            <span className="split-mail-name">{mine?.name}</span>
            <input
              ref={field}
              type="email"
              name="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={120}
              placeholder={say(lang, "remindEmailHint")}
              value={typed}
              aria-label={say(lang, "ownYours")}
              aria-invalid={(wrong && !good) || undefined}
              aria-describedby={said ? "split-own-said" : undefined}
              onChange={(e) => {
                type(e.target.value);
                if (!busy) setState(null);
              }}
              enterKeyHint="done"
            />
          </label>
          {/* (there before a letter is typed, so nothing moves with the first one; a tap leaves the keyboard where it is) */}
          {(roomy || ends.length > 0) && (
            <div className="split-ends" role="group" aria-label={say(lang, "ownEnds")}>
              {ends.map(({ end, on, near }) => (
                <button
                  key={end}
                  type="button"
                  className={near ? "is-near" : undefined}
                  aria-pressed={near ? undefined : on}
                  disabled={!typed.trim() || typed.trim().startsWith("@")}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    type(withEnd(typed, end));
                    haptic(6);
                  }}
                >
                  {near ? say(lang, "ownNear", { end }) : `@${end}`}
                </button>
              ))}
            </div>
          )}
        </div>
        <p id="split-own-said" className={said ? "split-note is-off" : "ui-visually-hidden"} role="status">
          {said && <CircleAlert aria-hidden="true" />}
          {said}
        </p>
        <p className="split-note">
          <Sentences text={say(lang, "ownSeen", { from })} lang={lang} />
        </p>
      </form>
    </Sheet>
  );
}
