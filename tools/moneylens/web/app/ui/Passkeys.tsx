// Passkeys (ARCH-7; assessment 1.21): a screen laid over the Privacy page, as changing the passphrase is. It lists the
// vault's passkeys, adds one and takes one away. Both ask for the passphrase or the recovery code first, even with the
// vault open: someone at a device left open, who knows neither, cannot add a passkey of their own, or take the owner's
// away. Adding is two taps: browsers make a passkey only straight after the person taps (Safari above all), so the
// proof is shown on the first and the passkey is made on the second. A passkey made and then not added is one the
// browser is told to forget (src/app/passkey.ts, `forgetPasskey`).
import { useEffect, useRef, useState } from "preact/hooks";
import { add, passkeyWay, proveFor, removePasskey, standing, type Addition, type Ask, type Passkey, type PasskeyResult, type Proved } from "../../../src/app/door";
import { askPasskey, forgetPasskey, labelHere, makePasskey, passkeysHere } from "../../../src/app/passkey";
import type { OpenVault, Secret } from "../../../src/vault/crypto";
import { readRecovery } from "../../../src/vault/recovery";
import { t, type Key } from "../i18n";
import { Note, SecretField, Shell, dateText, named, sayOf, useLang } from "./common";
import { MARK, Sign, deviceMark } from "./glyphs";

type Said = { key: Key; values?: Record<string, number | string>; more?: { key: Key; values?: Record<string, number> } };
type Step = { at: "list" } | { at: "prove" } | { at: "make"; proved: Proved } | { at: "send"; addition: Addition; credential: string } | { at: "remove"; passkey: Passkey };
type Failed = Exclude<PasskeyResult, { ok: true }>;

/** The answers after which the same change may be sent again: it was not done, or it is not known whether it was. */
const AGAIN: Partial<Record<Failed["why"], Key>> = { offline: "secretsOffline", server: "secretsServer", unknown: "secretsUnknown", busy: "busy" };

/** What to say of a proof turned away, or of what the server sent that this version cannot use, as opening says it. */
function saidOf(result: Failed, byCode: boolean): Said {
  if (result.why === "wrong-secret" || result.why === "too-many") return sayOf(result, byCode);
  if (result.why === "no-secret" || result.why === "unsupported") return sayOf({ ok: false, why: result.why }, byCode);
  return { key: "serverBody" };
}

export function Passkeys({ ask, vault, back, locked, gone, signedOut }: { ask: Ask; vault: OpenVault; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [keys, setKeys] = useState<Passkey[] | null>(null);
  const [here, setHere] = useState<"yes" | "maybe" | "no">("maybe");
  const [step, setStep] = useState<Step>({ at: "list" });
  const [byCode, setByCode] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const [done, setDone] = useState<Key | null>(null);
  const [lockedOut, setLockedOut] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  const rpId = location.hostname;

  /** The vault's passkeys, asked of the server. False when they could not be read (and what to do about it is done). */
  const load = async (): Promise<boolean> => {
    const now = await standing(ask);
    if (!alive.current) return false;
    if (now.at === "signed-out") return signedOut(), false;
    if (now.at === "no-vault" || (now.at === "vault" && now.vault !== vault.id)) return gone(), false;
    if (now.at === "trouble") return setSaid({ key: now.why === "busy" ? "busy" : now.why === "offline" ? "offlineBody" : "serverBody" }), false;
    setKeys(now.passkeys);
    return true;
  };
  useEffect(() => {
    void load();
    void passkeysHere().then((can) => alive.current && setHere(can));
  }, []);

  const restart = (next: Step = { at: "list" }): void => {
    setStep(next);
    setTyped("");
    setByCode(false);
  };
  const secret = (): Secret | Said => {
    if (!byCode) return { kind: "passphrase", passphrase: typed };
    const read = readRecovery(typed);
    if (!read.ok) return read.why === "wrong-length" ? { key: "codeLength", values: { n: read.symbols } } : { key: read.why === "typo" ? "codeTypo" : "codeMalformed" };
    return { kind: "recovery", code: typed };
  };

  /** A change that did not go: said, and what may follow (sent again, opened again, or nothing). */
  const failed = (result: Failed, made?: string): void => {
    if (result.why === "signed-out") return signedOut();
    if (result.why === "gone" || result.why === "another") return gone();
    const again = AGAIN[result.why];
    if (again) return setSaid({ key: again });
    // (not done, and not to be sent again: the passkey made here opens nothing, so the browser is told to forget it;
    // but "taken" is the vault's own passkey, which opens it)
    if (made && result.why !== "taken") void forgetPasskey(rpId, made);
    if (result.why === "locked") {
      setLockedOut(true);
      return setSaid({ key: "passkeyLocked" });
    }
    restart();
    void load();
    if (result.why === "taken") return setSaid({ key: "passkeyTaken" });
    if (result.why === "full") return setSaid({ key: "passkeyFull" });
    if (result.why === "changed") return setSaid({ key: "secretsChanged" });
    setSaid(saidOf(result, byCode));
  };

  const prove = async (event: Event): Promise<void> => {
    event.preventDefault();
    if (busy || !typed) return;
    const by = secret();
    if (!("kind" in by)) return setSaid(by);
    setBusy(true);
    setSaid(null);
    const result = await proveFor(ask, vault.id, by);
    if (!alive.current) return;
    setBusy(false);
    if (!result.ok) return result.why === "signed-out" ? signedOut() : setSaid(sayOf(result, byCode));
    setTyped("");
    // (the list again, so that the browser is asked not to make a passkey the vault has just had added elsewhere; not
    // read, and nothing is made: what was said of it stands, and the proof can be shown again)
    if (!(await load())) return;
    setStep({ at: "make", proved: result.proved });
  };

  const send = async (addition: Addition, credential: string): Promise<void> => {
    setBusy(true);
    setSaid(null);
    const result = await add(ask, addition);
    if (!alive.current) return;
    setBusy(false);
    if (!result.ok) return failed(result, credential);
    restart();
    setDone(result.calledOff ? "passkeyAddedCalledOff" : "passkeyAdded");
    void load();
  };

  const make = async (proved: Proved): Promise<void> => {
    if (busy || !keys) return;
    setBusy(true);
    setSaid(null);
    /** The passkey made here, until it is sent: forgotten if this goes no further (the screen left, a step that fails). */
    let made: string | null = null;
    let prf: Uint8Array | null = null;
    try {
      const making = await makePasskey(navigator.credentials, { vault: vault.id, rpId, existing: keys.map((one) => one.credential), name: t("passkeyName") });
      if (!making.ok) {
        if (making.credential) made = making.credential;
        if (alive.current) setSaid({ key: making.why === "cancelled" ? "passkeyCancelled" : making.why === "exists" ? "passkeyExists" : making.why === "no-prf" ? "passkeyNoPrf" : "passkeyFailed" });
        return;
      }
      made = making.credential;
      prf = making.prf;
      // (a browser that made the passkey without its PRF's answer is asked for it once: one more look at the face or finger)
      if (!prf && alive.current) {
        const asked = await askPasskey(navigator.credentials, { vault: vault.id, rpId, ids: [made] });
        prf = asked.ok ? asked.prf : null;
      }
      if (!alive.current) return;
      if (!prf) return setSaid({ key: "passkeyNoPrf" });
      const way = await passkeyWay(proved, { prf, credential: made, label: labelHere(navigator.userAgent) });
      if (!alive.current) return;
      if (!way.ok) return setSaid({ key: way.why === "changed" ? "changed" : way.why === "unsupported" ? "unsupported" : "serverBody" });
      const sent = made;
      // (from here it may be added: it is no longer this function's to forget)
      made = null;
      setStep({ at: "send", addition: way.addition, credential: sent });
      await send(way.addition, sent);
    } catch {
      if (alive.current) setSaid({ key: "passkeyFailed" });
    } finally {
      prf?.fill(0);
      if (made) void forgetPasskey(rpId, made);
      if (alive.current) setBusy(false);
    }
  };

  const remove = async (event: Event, passkey: Passkey): Promise<void> => {
    event.preventDefault();
    if (busy || !typed) return;
    const by = secret();
    if (!("kind" in by)) return setSaid(by);
    setBusy(true);
    setSaid(null);
    const result = await removePasskey(ask, vault.id, by, passkey.id);
    if (!alive.current) return;
    setBusy(false);
    if (!result.ok) {
      if (result.why === "wrong-secret" || result.why === "too-many" || result.why === "no-secret") return setSaid(saidOf(result, byCode));
      return failed(result);
    }
    void forgetPasskey(rpId, passkey.credential);
    restart();
    setDone(result.calledOff ? "passkeyRemovedCalledOff" : "passkeyRemoved");
    void load();
  };

  const swap = (): void => {
    setByCode(!byCode);
    setTyped("");
    setSaid(null);
  };
  const problem = said && (
    <Note tone="error">
      {t(said.key, said.values)}
      {said.more && ` ${t(said.more.key, said.more.values)}`}
    </Note>
  );
  const nameOf = (passkey: Passkey): string => (passkey.label ? named(passkey.label) : t("passkeyUnnamed"));
  const secretField = (
    <>
      <SecretField key={byCode ? "code" : "passphrase"} id="passkey-secret" label={byCode ? "secretsCurrentCode" : "secretsCurrent"} value={typed} onInput={setTyped} autoComplete={byCode ? "off" : "current-password"} plain={byCode} invalid={said !== null} focus disabled={busy} />
      <button type="button" class="link-btn" onClick={swap} disabled={busy}>
        {t(byCode ? "usePassphrase" : "useCode")}
      </button>
    </>
  );
  const cancel = (
    <button
      type="button"
      class="btn btn-quiet btn-block"
      disabled={busy}
      onClick={() => {
        // (a passkey sent and not known to be added is left as it is: it may have been; the list says)
        restart();
        setSaid(null);
        void load();
      }}
    >
      {t(step.at === "remove" ? "passkeyKeep" : "passkeyStop")}
    </button>
  );

  if (lockedOut)
    return (
      <Shell back={back} heading="passkeysTitle">
        {problem}
        <button type="button" class="btn btn-primary btn-block" onClick={locked}>
          {t("secretsOpenAgain")}
        </button>
      </Shell>
    );

  if (step.at === "prove")
    return (
      <Shell back={back} heading="passkeyAddTitle">
        <p class="lead">{t("passkeyProveLead")}</p>
        <form class="panel" onSubmit={prove} noValidate>
          {secretField}
          {problem}
          <button type="submit" class="btn btn-primary btn-block" disabled={busy || !typed}>
            {t(busy ? "secretsWorking" : "passkeyNext")}
          </button>
        </form>
        {cancel}
      </Shell>
    );

  if (step.at === "make" || step.at === "send")
    return (
      <Shell back={back} heading="passkeyAddTitle">
        <p class="lead">{t("passkeyMakeLead")}</p>
        {problem}
        <button type="button" class="btn btn-primary btn-lg btn-block" disabled={busy} onClick={() => void (step.at === "make" ? make(step.proved) : send(step.addition, step.credential))}>
          {t(busy ? "secretsWorking" : step.at === "send" ? "secretsAgain" : "passkeyMake")}
        </button>
        {cancel}
      </Shell>
    );

  if (step.at === "remove")
    return (
      <Shell back={back} heading="passkeyRemoveTitle">
        <p class="lead">{t("passkeyRemoveLead", { name: nameOf(step.passkey) })}</p>
        <form class="panel" onSubmit={(event) => void remove(event, step.passkey)} noValidate>
          {secretField}
          {problem}
          <button type="submit" class="btn btn-danger btn-block" disabled={busy || !typed}>
            {t(busy ? "secretsWorking" : "passkeyRemoveDo")}
          </button>
        </form>
        {cancel}
      </Shell>
    );

  return (
    <Shell back={back} heading="passkeysTitle">
      <p class="lead">{t("passkeysLead")}</p>
      {done && <Note tone="done">{t(done)}</Note>}
      {problem}
      {keys === null ? (
        !said && <p class="hint">{t("loading")}</p>
      ) : keys.length === 0 ? (
        <section class="panel passkeys-empty">
          <Sign d={MARK.key} class="passkeys-empty-sign" />
          <h2 class="sub">{t("passkeysNone")}</h2>
          <p>{t(here === "no" ? "passkeysCannot" : "passkeysBenefit")}</p>
          <p class="hint">{t("passkeysNewDevice")}</p>
        </section>
      ) : (
        <ul class="list passkey-list">
          {keys.map((one) => (
            <li class="list-item has-sign" key={one.id}>
              <Sign d={deviceMark(one.label)} />
              <span class="list-main">{nameOf(one)}</span>
              <span class="list-sub">{t("passkeyMade", { at: dateText(one.made) })}</span>
              <button
                type="button"
                class="btn btn-quiet btn-small"
                onClick={() => {
                  setDone(null);
                  setSaid(null);
                  restart({ at: "remove", passkey: one });
                }}
              >
                {t("passkeyRemove")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {here === "no" ? (
        keys?.length !== 0 && <Note>{t("passkeysCannot")}</Note>
      ) : (
        keys !== null && (
          <button
            type="button"
            class="btn btn-primary btn-block"
            onClick={() => {
              setDone(null);
              setSaid(null);
              restart({ at: "prove" });
            }}
          >
            {t("passkeyAdd")}
          </button>
        )
      )}
      <p class="hint">{t("passkeysKeepSecrets")}</p>
    </Shell>
  );
}
