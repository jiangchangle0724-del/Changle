// Who this phone is in a gathering: saying it (last, once the times are filled in), changing it,
// and taking it along to one's other phone.
import { Smartphone } from "lucide-preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Person } from "../../engine";
import { t } from "../i18n";
import { showField } from "../keys";
import { CopyButton, Qr, Sheet, useLang } from "./common";
import { Face } from "./Faces";

/**
 * 你是谁: a name for the row, the last thing before it's saved. Someone on the host's list taps
 * their name and types nothing. `tone`: the color their seat will have.
 */
export function NameSheet({ first, name, waiting, tone, busy, stuck = false, onName, onClose, onMove }: { /** saying it for the first time here */ first: boolean; name: string; waiting: readonly string[]; tone: number; busy: boolean; /** no signal: it isn't saved yet, and goes on trying by itself */ stuck?: boolean; onName: (name: string) => void; onClose: () => void; onMove?: () => void }) {
  useLang();
  const [typed, setTyped] = useState(name);
  const [asked, setAsked] = useState(false);
  // the names to tap stay as they are while one is being saved: the sheet keeps its shape under the finger
  const list = useRef({ names: waiting, tone });
  if (!busy) list.current = { names: waiting, tone };
  const listed = first && list.current.names.length > 0;
  // most saves are over before there's anything to say about them
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) return setSlow(false);
    const timer = setTimeout(() => setSlow(true), 500);
    return () => clearTimeout(timer);
  }, [busy]);
  const clean = typed.trim();
  const problem = asked && !clean ? "nameNeeded" : stuck && !busy ? "saveFailed" : null;
  // a line more, and maybe a keyboard under it: the field and its button stay in sight
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => showField(form.current!.closest<HTMLElement>(".sheet-body")!), [problem]);
  const send = (event: Event) => {
    event.preventDefault();
    if (!clean) return setAsked(true);
    onName(clean);
  };
  return (
    <Sheet title={t(first ? "whoTitle" : "rename")} onClose={onClose} class="sheet-name">
      {listed && (
        <div class="who-list" role="group" aria-label={t("whoPick")}>
          {list.current.names.map((who, i) => (
            <button key={who} type="button" class="who" disabled={busy} onClick={() => onName(who)}>
              <Face name={who} tone={list.current.tone + i} size={44} />
              {who}
            </button>
          ))}
        </div>
      )}
      <form class="who-form" ref={form} onSubmit={send} noValidate>
        <label class="field">
          <span class="field-label">{t(listed ? "whoOther" : "nameLabel")}</span>
          <input
            type="text"
            data-autofocus={listed ? undefined : ""}
            value={typed}
            maxLength={16}
            placeholder={t("namePlaceholder")}
            autocomplete="nickname"
            enterkeyhint="done"
            aria-invalid={asked && !clean}
            onInput={(event) => (setTyped(event.currentTarget.value), setAsked(false))}
          />
        </label>
        {problem && (
          <p class="problem" role="alert">
            {t(problem)}
          </p>
        )}
        <button type="submit" class="btn btn-ink btn-block btn-lg" disabled={busy} aria-busy={busy}>
          {slow ? t("saving") : t(first ? "whoSit" : "nameSave")}
        </button>
      </form>
      {onMove && (
        <button type="button" class="row-btn row-icon" onClick={onMove}>
          <Smartphone size={22} strokeWidth={2} aria-hidden="true" focusable="false" />
          <span>
            <b>{t("moveOpen")}</b>
          </span>
        </button>
      )}
    </Sheet>
  );
}

/**
 * 换手机也能改 (the way Rallly's personal links and Crab Fit's name-and-password do it): a link and
 * its code carry this phone's key for the gathering to the person's other phone or browser, which
 * then edits the same row. For their eyes only: whoever has it edits the row, and a host's runs the
 * gathering too.
 */
export function MoveSheet({ link, host, onClose }: { link: string; host: boolean; onClose: () => void }) {
  useLang();
  return (
    <Sheet title={t("moveTitle")} onClose={onClose} footer={<CopyButton text={link} label={t("moveCopy")} kind="ink" />}>
      <p>{t("moveHint")}</p>
      <Qr text={link} label={t("moveQr")} />
      <p class="note" role="note">
        {t(host ? "moveWarnHost" : "moveWarn")}
      </p>
    </Sheet>
  );
}

/** A link brought someone's key to a phone with a row of its own: which row this phone edits from now on. */
export function MoveAskSheet({ here, there, onYes, onClose }: { here: string; there: string; onYes: () => void; onClose: () => void }) {
  useLang();
  return (
    <Sheet title={t("moveAskTitle")} onClose={onClose}>
      <p>{t("moveAsk", { here, there })}</p>
      <button type="button" class="btn btn-ink btn-block" onClick={onYes}>
        {t("moveYes", { name: there })}
      </button>
      <button type="button" class="btn btn-quiet btn-block" onClick={onClose}>
        {t("moveNo", { name: here })}
      </button>
    </Sheet>
  );
}

/** The line that says who this phone fills in as, with the way to change it. */
export function YouAre({ me, tone, onOpen }: { me: Person; tone: number; onOpen: () => void }) {
  useLang();
  return (
    <button type="button" class="you" onClick={onOpen} aria-label={`${t("youAre")} ${me.name}, ${t("rename")}`}>
      <Face name={me.name} tone={tone} size={28} />
      <span>
        <i class="you-are">{t("youAre")} </i>
        <b>{me.name}</b>
      </span>
    </button>
  );
}
