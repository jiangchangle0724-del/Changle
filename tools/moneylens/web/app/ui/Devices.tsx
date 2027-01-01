// The devices signed in to this account, and what has happened on it. What is asked of the server
// and how its answers are read is src/app/devices.ts; this file is what a person sees of it.
//
// It is the screen on which the owner of an account finds out that somebody else is in it, so it
// is reachable from every screen a signed-in person has (with a vault or without, open or locked),
// and the wrong tries that versions before the account key recorded stand apart from everything else, at the end.
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { deviceOf, endDevice, endOthers, listing, openedBy, openedOf, outcomeOf, partsOf, restOf, wrongOf, type Device, type Failed, type Kind, type Line, type Listing, type Opened, type Trouble } from "../../../src/app/devices";
import type { Ask } from "../../../src/app/door";
import { t, type Key } from "../i18n";
import { dateText, timeText } from "./aside";
import { dayHere, Head, Note, todayHere, useLang } from "./common";
import { Sign } from "./glyphs";
import { MARK } from "./marks";
import { dayText } from "./meters";

/** Translate recognized device labels and display any other label as received. */
function named(label: string): string {
  const parts = partsOf(label);
  if (!parts) return label;
  if (parts.browser && parts.system) return t("deviceOn", { browser: parts.browser, system: parts.system });
  return parts.browser ?? parts.system ?? t("deviceBrowser");
}

/** A device's sign, from what it says of itself: a phone, a tablet, a computer, or only a browser (devices, passkeys). */
function deviceMark(label: string | null): string {
  const system = label === null ? null : (partsOf(label)?.system ?? null);
  return system === "iPhone" || system === "Android" ? MARK.phone : system === "iPad" ? MARK.tablet : system ? MARK.computer : MARK.browser;
}

const HAPPENED: Record<Kind, Key> = {
  "sign-in": "evSignIn",
  "sign-out": "evSignOut",
  "session-ended": "evSessionEnded",
  "sessions-ended": "evSessionsEnded",
  "vault-started": "evVaultStarted",
  "email-changed": "evEmailChanged",
  unlocked: "evUnlocked",
  "unlock-failed": "evUnlockFailed",
  "erase-asked": "evEraseAsked",
  "erase-cancelled": "evEraseCancelled",
  "vault-erased": "evVaultErased",
  "exported-transactions": "evExportedTransactions",
  "exported-settings": "evExportedSettings",
  "inbox-on": "evInboxOn",
  "inbox-off": "evInboxOff",
  "hearing-on": "evHearingOn",
  "hearing-off": "evHearingOff",
  "passphrase-changed": "evPassphraseChanged",
  "recovery-changed": "evRecoveryChanged",
  "passkey-added": "evPasskeyAdded",
  "passkey-removed": "evPasskeyRemoved",
  "consent-given": "evConsentGiven",
  other: "evOther",
};
/** Each kind of record's sign, beside its words; a wrong passphrase or recovery code in danger ink. */
const MARKED: Record<Kind, string> = {
  "sign-in": MARK.in,
  "sign-out": MARK.out,
  "session-ended": MARK.out,
  "sessions-ended": MARK.out,
  "vault-started": MARK.made,
  "email-changed": MARK.mail,
  unlocked: MARK.open,
  "unlock-failed": MARK.wrong,
  "erase-asked": MARK.erase,
  "erase-cancelled": MARK.kept,
  "vault-erased": MARK.erase,
  "exported-transactions": MARK.export,
  "exported-settings": MARK.export,
  "passphrase-changed": MARK.key,
  "recovery-changed": MARK.key,
  "passkey-added": MARK.key,
  "passkey-removed": MARK.key,
  "consent-given": MARK.agreed,
  "inbox-on": MARK.mail,
  "inbox-off": MARK.mail,
  "hearing-on": MARK.phone,
  "hearing-off": MARK.phone,
  other: MARK.dot,
};

/** The list could not be read; and: what was asked for was not done. */
const UNREAD: Record<Failed, Key> = { offline: "listOffline", busy: "busy", server: "listServer" };
const NOT_DONE: Record<Failed, Key> = { offline: "endOffline", busy: "endBusy", server: "endServer" };

/** A moment, said as a time too, for whoever does not read it off the screen. */
function When({ at }: { at: number }) {
  return <time dateTime={new Date(at).toISOString()}>{dateText(at)}</time>;
}

/** Which device a line is about, in words: one that has signed out by the name the line kept, when it kept one. */
function where(line: Line, devices: readonly Device[]): string | null {
  const on = deviceOf(line, devices);
  if (on.at === "gone") return on.label ? t("onGoneNamed", { device: named(on.label) }) : t("onGone");
  return on.at === "here" ? t("deviceHere") : on.at === "listed" ? named(on.label) : null;
}

/** How many records are shown before the rest are asked for. */
const FEW = 10;

/** The records, the most recent first, under the day each was: a day is said once. */
function Lines({ lines, devices }: { lines: readonly Line[]; devices: readonly Device[] }) {
  const [all, setAll] = useState(false);
  const today = todayHere();
  const days: { day: string; lines: Line[] }[] = [];
  for (const line of all ? lines : lines.slice(0, FEW)) {
    const day = dayHere(line.at);
    if (days.at(-1)?.day === day) days.at(-1)!.lines.push(line);
    else days.push({ day, lines: [line] });
  }
  return (
    <>
      {days.map(({ day, lines }, n) => (
        <section key={n} class="record-day" aria-label={dayText(day, today)}>
          <h3 class="record-head" aria-hidden="true">{dayText(day, today)}</h3>
          <ul class="list">
            {lines.map((line, at) => {
              const on = where(line, devices);
              return (
                <li key={at} class="list-item has-sign">
                  <Sign d={MARKED[line.kind]} class={line.kind === "unlock-failed" ? "is-danger" : ""} />
                  {/* (a vault erased in no session's name was erased by its seven days) */}
                  <span class="list-main">{t(line.kind === "vault-erased" && line.session === null ? "evVaultErasedLater" : HAPPENED[line.kind])}</span>
                  <span class="list-sub facts">
                    <time dateTime={new Date(line.at).toISOString()}>{timeText(line.at)}</time>
                    {on && <span>{on}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {!all && lines.length > FEW && <button type="button" class="btn btn-quiet" onClick={() => setAll(true)}>{t("eventsAll", { n: lines.length })}</button>}
    </>
  );
}

/**
 * The vault opened by other sign-ins, one entry for each kind of device: how many sign-ins, the most recent opening,
 * and each sign-in's time on request. The owner's own sign-ins are a few entries however many there were, and another
 * kind of device stands on its own (the review of the erasing, finding 4).
 */
function OpenedList({ opened }: { opened: readonly Opened[] }) {
  const [each, setEach] = useState<string | null>(null);
  return (
    <ul class="list">
      {opened.map((one, at) => {
        const key = one.label ?? "";
        const shown = each === key;
        const panel = `opened-${at}`;
        return (
          <li key={key} class="list-item has-sign">
            <Sign d={deviceMark(one.label)} />
            <span class="list-main">{one.label === null ? t("openedGone") : named(one.label)}</span>
            <span class="list-sub facts">
              <span>{t("openedTimes", { n: one.times.length })}</span>
              <span>
                {t("openedLast")} <When at={one.times[0]!} />
              </span>
            </span>
            {one.times.length > 1 && (
              <button type="button" class="btn btn-quiet btn-small" aria-expanded={shown} aria-controls={shown ? panel : undefined} onClick={() => setEach(shown ? null : key)}>
                {t(shown ? "openedEachHide" : "openedEach")}
              </button>
            )}
            {shown && (
              <p class="list-sub facts" id={panel}>
                {one.times.map((time, i) => (
                  <When key={i} at={time} />
                ))}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Devices({ ask, back, signedOut }: { ask: Ask; back: () => void; signedOut: () => void }) {
  useLang();
  const [state, setState] = useState<Listing | null>(null);
  /** What is being done: the id of the device being signed out, or "others". */
  const [doing, setDoing] = useState<string | null>(null);
  /** What came of the last press: done, or not done. */
  const [said, setSaid] = useState<{ tone: "done" | "error"; key: Key; values?: Record<string, number> } | null>(null);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  const ends = useRef(signedOut);
  ends.current = signedOut;
  // (what came of a press is said above the list it changed; with a long list that may be off the screen, so it is brought into sight)
  const saidAt = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (said) saidAt.current?.scrollIntoView({ block: "nearest" });
  }, [said]);

  /** The list as the server has it now. Null: this screen is gone, or is going (not signed in any more). */
  const load = useCallback(async (): Promise<Listing | null> => {
    const got = await listing(ask);
    if (!alive.current) return null;
    // (no longer signed in, or no longer let in: the screen behind this one says which)
    if (!got.ok && got.why === "signed-out") {
      ends.current();
      return null;
    }
    setState(got);
    return got;
  }, [ask]);
  useEffect(() => void load(), [load]);

  const again = (): void => {
    setState(null);
    // (what was done stays said; what went wrong is asked again)
    setSaid((now) => (now?.tone === "done" ? now : null));
    void load();
  };
  /** After a device (its id), or all the others ("others"), were asked to be signed out: the list as the server now has it, and what came of the asking (devices.ts, `outcomeOf`). */
  const settle = async (asked: string, result: "ok" | "gone" | Trouble | { ended: number }): Promise<void> => {
    if (!alive.current) return;
    if (result === "signed-out") return ends.current();
    const now = await load();
    if (!now || !alive.current) return;
    setDoing(null);
    const came = outcomeOf(asked, result, now);
    if (came.said === "one") setSaid({ tone: "done", key: "endedOne" });
    else if (came.said === "others") setSaid({ tone: "done", key: "endedOthers", values: { n: came.ended } });
    else if (came.said === "none") setSaid({ tone: "done", key: "endedNone" });
    // ("nothing": the list as it now stands says it all, or could not be read and says that)
    else setSaid(came.said === "not-done" ? { tone: "error", key: NOT_DONE[came.why] } : null);
  };
  const endOne = async (id: string): Promise<void> => {
    if (doing) return;
    setDoing(id);
    setSaid(null);
    await settle(id, await endDevice(ask, id));
  };
  const endRest = async (): Promise<void> => {
    if (doing) return;
    setDoing("others");
    setSaid(null);
    const done = await endOthers(ask);
    await settle("others", done.ok ? { ended: done.ended } : done.why);
  };

  const top = (
    <>
      <Head back={back}>{t("devices")}</Head>
    </>
  );
  if (state === null)
    return (
      <section class="hero" aria-busy="true">
        {top}
        <p class="hint" role="status">
          {t("working")}
        </p>
        <div class="skeleton" aria-hidden="true" />
        <div class="skeleton skeleton-short" aria-hidden="true" />
      </section>
    );
  if (!state.ok)
    return (
      <section class="hero">
        {top}
        {said?.tone === "done" && <Note tone="done">{t(said.key, said.values)}</Note>}
        <Note tone="warn">{t(UNREAD[state.why === "signed-out" ? "server" : state.why])}</Note>
        <button type="button" class="btn btn-primary btn-lg" onClick={again}>
          {t("retry")}
        </button>
      </section>
    );

  const wrong = wrongOf(state.lines);
  const opened = openedOf(state.lines);
  const rest = restOf(state.lines);
  const others = state.devices.filter((device) => !device.here).length;
  // (without a vault, no device is said to hold one open or to have opened it)
  const vault = state.vault;
  return (
    <section class="hero">
      {top}
      <p class="lead">{t("devicesLead")}</p>

      {/* (said where another device has opened the vault, listed or signed out since: whether it is the person's own is theirs to know) */}
      {(opened.length > 0 || (vault && state.devices.some((device) => !device.here && (device.opened || device.before)))) && (
        <section class="panel" aria-labelledby="opened-title">
          <h2 class="sub" id="opened-title">
            {t("otherOpenedTitle")}
          </h2>
          <p class="hint">{t("openedHint")}</p>
          {opened.length > 0 && <OpenedList opened={openedBy(state.lines, state.devices)} />}
        </section>
      )}

      <section class="panel" aria-labelledby="devices-title">
        <h2 class="sub" id="devices-title">
          {t("devicesTitle")}
        </h2>
        {said && (
          <div ref={saidAt}>
            <Note tone={said.tone}>{t(said.key, said.values)}</Note>
          </div>
        )}
        <ul class="list">
          {/* (the one in hand first, the others as the server lists them) */}
          {[...state.devices].sort((a, b) => Number(b.here) - Number(a.here)).map((device) => (
            <li key={device.id} class="list-item device has-sign">
              <Sign d={deviceMark(device.label)} />
              <span class="list-main">
                {named(device.label)}
                {device.here && <span class="badge">{t("deviceHere")}</span>}
              </span>
              {/* (what the server knows of it and the vault: "locked" is never said, for that is only the device's word;
                  this device's own last use is now, and goes without saying) */}
              {vault && <span class="list-sub">{t(device.unlocked ? "deviceOpen" : device.opened ? "deviceOpened" : device.before ? "deviceBefore" : "deviceNotOpened")}</span>}
              <span class="list-sub facts">
                {!device.here && <span>{t("deviceSeen")} <When at={device.seen} /></span>}
                <span>{t("deviceMade")} <When at={device.made} /></span>
              </span>
              {!device.here && (
                <button type="button" class="btn btn-quiet btn-small" onClick={() => void endOne(device.id)} disabled={doing !== null}>
                  {t(doing === device.id ? "signingOut" : "deviceEnd")}
                </button>
              )}
            </li>
          ))}
        </ul>
        {others > 0 && (
          <button type="button" class="btn btn-quiet" onClick={() => void endRest()} disabled={doing !== null}>
            {t(doing === "others" ? "signingOut" : "othersEnd")}
          </button>
        )}
      </section>

      <section class="panel" aria-labelledby="events-title">
        <h2 class="sub" id="events-title">
          {t("eventsTitle")}
        </h2>
        {rest.length > 0 ? <Lines lines={rest} devices={state.devices} /> : <p class="hint">{t("eventsEmpty")}</p>}
      </section>

      {/* (only versions before the account key recorded wrong tries: kept as their record, after everything current) */}
      {(state.wrong > 0 || wrong.length > 0) && (
        <section class="panel" aria-labelledby="wrong-title">
          <h2 class="sub" id="wrong-title">
            {t("wrongTitle")}
          </h2>
          {/* (said as a count, with its sign, and never by a color alone) */}
          {state.wrong > 0 ? <Note tone="warn">{t("wrongToday", { n: state.wrong })}</Note> : <Note>{t("wrongNone")}</Note>}
          <p class="hint">{t("wrongAdvice")}</p>
          <Lines lines={wrong} devices={state.devices} />
        </section>
      )}
    </section>
  );
}
